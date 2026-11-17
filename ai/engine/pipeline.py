"""Fast few-step img2img for SD-Turbo-class models.

Two backends:
  * "fast"     - hand-rolled loop (text-embed cache, fixed per-seed noise, TAESD,
                 no CFG). Works for SD 1.x / 2.x UNets (sd-turbo, sd 1.5 LCM/turbo
                 merges, etc.). This is the default and the fastest path.
  * "diffusers" - generic AutoPipelineForImage2Image fallback (used for SDXL models
                 such as stabilityai/sdxl-turbo). Slower, but works for anything
                 diffusers knows.

Temporal-stability tricks (these matter more than raw FPS on a projector):
  * the noise tensor is fixed per seed, so a static input gives a static output;
  * a "seed nudge" slerps the noise a little toward a new seed instead of jumping;
  * prompt changes crossfade the text embeddings over N frames.
"""
from __future__ import annotations

import math
import os
import threading

import numpy as np
import torch
import torch.nn.functional as F

DEVICE = "cuda"
DTYPE = torch.float16


def _slerp(a: torch.Tensor, b: torch.Tensor, t: float) -> torch.Tensor:
    af, bf = a.flatten().float(), b.flatten().float()
    dot = torch.clamp((af / af.norm()) @ (bf / bf.norm()), -1.0, 1.0)
    omega = torch.acos(dot)
    if omega.abs() < 1e-4:
        out = (1 - t) * a.float() + t * b.float()
    else:
        so = torch.sin(omega)
        out = (torch.sin((1 - t) * omega) / so) * a.float() + (torch.sin(t * omega) / so) * b.float()
    return out.to(a.dtype)


def is_sdxl(model_id: str) -> bool:
    return "xl" in model_id.lower()


class TurboPipeline:
    def __init__(self, model_id: str = "stabilityai/sd-turbo", size: int = 512,
                 vae: str = "taesd", compile=False, backend: str = "auto",
                 height: int | None = None, cfg: float = 0.0):
        if not torch.cuda.is_available():
            raise RuntimeError("CUDA is not available - check the NVIDIA driver and that the "
                               "cu128 PyTorch wheel is installed (see README troubleshooting).")
        self.model_id = model_id
        self.width = size
        self.height = height or size
        self.lock = threading.Lock()
        self._eager = None
        if backend == "auto":
            backend = "diffusers" if is_sdxl(model_id) else "fast"
        self.backend = backend
        torch.backends.cuda.matmul.allow_tf32 = True
        torch.backends.cudnn.allow_tf32 = True
        torch.backends.cudnn.benchmark = True

        from diffusers import AutoencoderTiny, AutoencoderKL

        if backend == "fast":
            from diffusers import UNet2DConditionModel
            from transformers import CLIPTextModel, CLIPTokenizer
            self.tokenizer = CLIPTokenizer.from_pretrained(model_id, subfolder="tokenizer")
            self.text_encoder = CLIPTextModel.from_pretrained(
                model_id, subfolder="text_encoder", torch_dtype=DTYPE, variant="fp16").to(DEVICE)
            self.unet = UNet2DConditionModel.from_pretrained(
                model_id, subfolder="unet", torch_dtype=DTYPE, variant="fp16").to(DEVICE)
            self.unet.to(memory_format=torch.channels_last)
            if vae == "taesd":
                self.vae = AutoencoderTiny.from_pretrained("madebyollin/taesd", torch_dtype=DTYPE).to(DEVICE)
            else:
                self.vae = AutoencoderKL.from_pretrained(
                    model_id, subfolder="vae", torch_dtype=DTYPE, variant="fp16").to(DEVICE)
            self.vae_sf = float(getattr(self.vae.config, "scaling_factor", 1.0))
            from diffusers import EulerDiscreteScheduler
            sch = EulerDiscreteScheduler.from_pretrained(model_id, subfolder="scheduler")
            self.alphas_cumprod = sch.alphas_cumprod.to(DEVICE, torch.float32)
            self.num_train_t = int(sch.config.num_train_timesteps)
            if compile:
                self._compile(compile if isinstance(compile, str) else "max-autotune-no-cudagraphs")
        else:
            from diffusers import AutoPipelineForImage2Image
            self.pipe = AutoPipelineForImage2Image.from_pretrained(
                model_id, torch_dtype=DTYPE, variant="fp16").to(DEVICE)
            self.pipe.set_progress_bar_config(disable=True)
            if vae == "taesd":
                tae = "madebyollin/taesdxl" if is_sdxl(model_id) else "madebyollin/taesd"
                self.pipe.vae = AutoencoderTiny.from_pretrained(tae, torch_dtype=DTYPE).to(DEVICE)
            if compile:
                self.pipe.unet = torch.compile(self.pipe.unet, mode="max-autotune-no-cudagraphs")

        # colour grading (see set_palette / set_grade); LUTs are 256x3 float tensors in 0..1
        self.cur_lut = self.src_lut = self.target_lut = None
        self.grade = {"pre": 0.0, "post": 0.0, "desat": 0.0, "black": 0.0}
        self.cfg = float(cfg)       # >1 enables classifier-free guidance (negative prompts work)
        self.neg_embeds = None
        self.cur_embeds = None      # what we generate with (may be mid-crossfade)
        self.target_embeds = None
        self.src_embeds = None
        self.fade_t = 1.0
        self.fade_frames = 1
        self.prompt = ""
        self.negative = ""
        self._noise_cache: dict[tuple, torch.Tensor] = {}
        self.noise = None
        self.seed = None
        self._embed_cache: dict[str, torch.Tensor] = {}

    # ------------------------------------------------------------------ setup
    def _compile(self, mode):
        """mode: 'default' | 'reduce-overhead' (CUDA graphs) | 'max-autotune-no-cudagraphs' | 'max-autotune'.
        Needs triton-windows. Compiled kernels are cached on disk (TORCHINDUCTOR_CACHE_DIR), so only the
        very first start is slow."""
        try:
            import triton  # noqa: F401
        except Exception as e:
            print(f"[pipeline] triton not installed ({e}) - running without torch.compile")
            return
        self._eager = (self.unet, self.vae.encoder, self.vae.decoder)
        try:
            self.unet = torch.compile(self.unet, mode=mode, fullgraph=False)
            self.vae.decoder = torch.compile(self.vae.decoder, mode=mode)
            self.vae.encoder = torch.compile(self.vae.encoder, mode=mode)
            print(f"[pipeline] torch.compile mode={mode} (first frames are slow while it compiles)")
        except Exception as e:  # pragma: no cover
            print(f"[pipeline] torch.compile unavailable: {e}")

    def disable_compile(self):
        if getattr(self, "_eager", None):
            self.unet, self.vae.encoder, self.vae.decoder = self._eager
            self._eager = None
            print("[pipeline] torch.compile disabled -> eager mode")

    def warmup(self, steps: int = 2, n: int = 3):
        """Run a few frames (triggers compilation). Must be called from the thread that will
        call generate() (CUDA graphs are per-thread). Falls back to eager if compilation fails."""
        img = (np.random.rand(self.height, self.width, 3) * 255).astype(np.uint8)
        t = __import__("time").perf_counter()
        saved = (dict(self.grade), self.cur_lut, self.target_lut)
        try:
            for i in range(n):
                # exercise both the plain and the palette-graded paths so nothing recompiles live
                if self.cur_lut is None:
                    self.cur_lut = self.target_lut = self.palette_lut(["#ff00ff", "#00ffff"])
                self.set_grade(pre=0.5 * (i % 2), post=0.3 * (i % 2), desat=0.3 * (i % 2), black=0.04)
                for st in (0.5, 0.8):
                    self.generate(img, st, steps, seed=0)
        except Exception as e:
            if getattr(self, "_eager", None) is None:
                raise
            print(f"[pipeline] compiled warm-up failed ({type(e).__name__}: {e}); using eager mode")
            self.disable_compile()
            for _ in range(2):
                self.generate(img, 0.5, steps, seed=0)
        self.grade, self.cur_lut, self.target_lut = saved
        torch.cuda.synchronize()
        print(f"[pipeline] warm-up done in {__import__('time').perf_counter() - t:.1f}s")

    @torch.inference_mode()
    def _encode_prompt(self, prompt: str) -> torch.Tensor:
        if prompt in self._embed_cache:
            return self._embed_cache[prompt]
        ids = self.tokenizer(prompt, padding="max_length", max_length=self.tokenizer.model_max_length,
                             truncation=True, return_tensors="pt").input_ids.to(DEVICE)
        emb = self.text_encoder(ids)[0].to(DTYPE)
        if len(self._embed_cache) > 64:
            self._embed_cache.clear()
        self._embed_cache[prompt] = emb
        return emb

    def set_prompt(self, prompt: str, negative: str = "", fade_frames: int = 1):
        """Set prompt. fade_frames>1 crossfades text embeddings over that many frames.
        (Negative prompt is ignored by the fast backend: turbo models run without CFG.)"""
        with self.lock:
            self.prompt, self.negative = prompt, negative
            if self.backend != "fast":
                return
            emb = self._encode_prompt(prompt)
            self.neg_embeds = self._encode_prompt(negative or "")
            if self.cur_embeds is None or fade_frames <= 1:
                self.cur_embeds = self.target_embeds = emb
                self.fade_t = 1.0
            else:
                self.src_embeds = self.cur_embeds
                self.target_embeds = emb
                self.fade_t = 0.0
                self.fade_frames = fade_frames

    # ---------------------------------------------------------- palette
    @staticmethod
    def palette_lut(colors) -> torch.Tensor | None:
        """['#ff3000', '#ffb000'] -> 256x3 gradient map: black -> c1 -> c2 (-> c3).
        Black stays black (good for projectors); 1 colour = black -> colour -> light tint."""
        if not colors:
            return None
        cols = []
        for c in colors:
            if isinstance(c, str):
                c = c.lstrip("#")
                cols.append([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])
            else:
                cols.append([v / 255 for v in c])
        if len(cols) == 1:
            cols.append([0.55 * v + 0.45 for v in cols[0]])
        stops = [[0.0, 0.0, 0.0]] + cols
        pos = np.concatenate([[0.0], np.linspace(0.42, 1.0, len(cols))])
        x = np.linspace(0, 1, 256)
        lut = np.stack([np.interp(x, pos, [s[ch] for s in stops]) for ch in range(3)], -1)
        return torch.tensor(lut, device=DEVICE, dtype=torch.float32)

    def set_palette(self, colors, fade_frames: int = 1):
        lut = self.palette_lut(colors)
        with self.lock:
            if lut is None or self.cur_lut is None or fade_frames <= 1:
                self.cur_lut = self.target_lut = lut
                self.src_lut = None
            else:
                self.src_lut, self.target_lut = self.cur_lut, lut

    def set_grade(self, pre=None, post=None, desat=None, black=None):
        """pre: recolour the INPUT with the palette before diffusion (0..1) - the model then
        paints in the style's colours. post: blend the palette map over the OUTPUT (0..1).
        desat: neutralise the input's own hues (0..1). black: crush blacks (0..0.2)."""
        for k, v in (("pre", pre), ("post", post), ("desat", desat), ("black", black)):
            if v is not None:
                self.grade[k] = float(v)

    @staticmethod
    def _apply_lut(x: torch.Tensor, lut: torch.Tensor) -> torch.Tensor:
        # x: 1x3xHxW float 0..1 -> gradient-mapped by luminance
        lum = (0.299 * x[:, 0] + 0.587 * x[:, 1] + 0.114 * x[:, 2]).clamp(0, 1)
        idx = (lum * 255).long()
        return lut[idx].permute(0, 3, 1, 2)

    def _noise_for(self, seed: int) -> torch.Tensor:
        key = (seed, self.height, self.width)
        n = self._noise_cache.get(key)
        if n is None:
            g = torch.Generator(device=DEVICE).manual_seed(int(seed) & 0x7FFFFFFF)
            n = torch.randn((1, 4, self.height // 8, self.width // 8), generator=g, device=DEVICE, dtype=DTYPE)
            if len(self._noise_cache) > 256:
                self._noise_cache.clear()
            self._noise_cache[key] = n
        return n

    def set_seed(self, seed: int):
        self.seed = int(seed)
        self.noise = self._noise_for(self.seed)

    def nudge_seed(self, amount: float = 0.15, new_seed: int | None = None):
        """Move the noise a bit toward another seed (beat-synced micro variation)."""
        if self.noise is None:
            self.set_seed(0)
        other = self._noise_for(new_seed if new_seed is not None else np.random.randint(1 << 30))
        self.noise = _slerp(self.noise, other, float(amount))

    # ------------------------------------------------------------ inference
    def _to_tensor(self, img: np.ndarray) -> torch.Tensor:
        # img: HxWx3 uint8 RGB
        t = torch.from_numpy(img).to(DEVICE, non_blocking=True)
        t = t.permute(2, 0, 1).unsqueeze(0).to(DTYPE) / 127.5 - 1.0
        if t.shape[-2] != self.height or t.shape[-1] != self.width:
            t = F.interpolate(t, size=(self.height, self.width), mode="bilinear", align_corners=False)
        return t

    def _timesteps(self, strength: float, steps: int) -> list[int]:
        """strength 0..1 -> start timestep; steps = number of UNet calls (1 = fastest).
        Unlike diffusers, the number of UNet calls does not depend on strength, so the frame
        rate stays constant while the music pumps the strength."""
        strength = float(min(max(strength, 0.05), 1.0))
        n = max(1, int(steps))
        t0 = int(round(strength * (self.num_train_t - 1)))
        return [int(round(t0 * (1 - i / n))) for i in range(n)]

    @torch.inference_mode()
    def generate(self, img: np.ndarray, strength: float = 0.5, steps: int = 2,
                 seed: int | None = None) -> np.ndarray:
        """img: HxWx3 uint8 RGB. Returns HxWx3 uint8 RGB at the model resolution."""
        if self.backend != "fast":
            return self._generate_diffusers(img, strength, steps, seed)
        with self.lock:
            if seed is not None and seed != self.seed:
                self.set_seed(seed)
            if self.noise is None:
                self.set_seed(0)
            if self.cur_embeds is None:
                self.cur_embeds = self._encode_prompt(self.prompt)
            if self.fade_t < 1.0:
                self.fade_t = min(1.0, self.fade_t + 1.0 / self.fade_frames)
                s = 0.5 - 0.5 * math.cos(math.pi * self.fade_t)
                self.cur_embeds = torch.lerp(self.src_embeds, self.target_embeds, s)
                if self.src_lut is not None and self.target_lut is not None:
                    self.cur_lut = torch.lerp(self.src_lut, self.target_lut, s)
            elif self.target_lut is not None:
                self.cur_lut = self.target_lut
            emb = self.cur_embeds
            cfg = self.cfg
            if cfg > 1.0:
                neg = self.neg_embeds if self.neg_embeds is not None else self._encode_prompt("")
                emb = torch.cat([neg, emb])
            noise = self.noise
            lut = self.cur_lut
            g = dict(self.grade)

        x = self._to_tensor(img)
        if lut is not None and (g["pre"] > 0 or g["desat"] > 0):
            x01 = x.float() * 0.5 + 0.5
            lum = (0.299 * x01[:, 0:1] + 0.587 * x01[:, 1:2] + 0.114 * x01[:, 2:3])
            x01 = torch.lerp(x01, lum.expand_as(x01), g["desat"])
            if g["pre"] > 0:
                x01 = torch.lerp(x01, self._apply_lut(x01, lut), g["pre"])
            x = (x01 * 2 - 1).to(DTYPE).contiguous()   # keep strides stable for compiled graphs
        if hasattr(self.vae, "encoder") and self.vae.__class__.__name__ == "AutoencoderTiny":
            lat = self.vae.encode(x).latents * self.vae_sf
        else:
            lat = self.vae.encode(x).latent_dist.mean * self.vae_sf
        ts = self._timesteps(strength, steps)
        ac = self.alphas_cumprod
        a = ac[ts[0]]
        x_t = (a.sqrt() * lat.float() + (1 - a).sqrt() * noise.float()).to(DTYPE)
        x0 = lat
        for i, t in enumerate(ts):
            a = ac[t]
            tt = torch.tensor([t], device=DEVICE)
            if cfg > 1.0:   # one batched UNet call for [negative, positive]
                xin = torch.cat([x_t, x_t]).contiguous(memory_format=torch.channels_last)
                e = self.unet(xin, tt.expand(2), encoder_hidden_states=emb, return_dict=False)[0]
                eps = e[0:1] + cfg * (e[1:2] - e[0:1])
            else:
                eps = self.unet(x_t.contiguous(memory_format=torch.channels_last), tt,
                                encoder_hidden_states=emb, return_dict=False)[0]
            x0 = ((x_t.float() - (1 - a).sqrt() * eps.float()) / a.sqrt())
            if i + 1 < len(ts):
                an = ac[ts[i + 1]]
                x_t = (an.sqrt() * x0 + (1 - an).sqrt() * noise.float()).to(DTYPE)
        out = self.vae.decode((x0 / self.vae_sf).to(DTYPE)).sample
        if (lut is not None and g["post"] > 0) or g["black"] > 0:
            o = out.float().clamp(-1, 1) * 0.5 + 0.5
            if lut is not None and g["post"] > 0:
                o = torch.lerp(o, self._apply_lut(o, lut), g["post"])
            if g["black"] > 0:
                o = ((o - g["black"]) / (1 - g["black"])).clamp(0, 1)
            out = o * 2 - 1
        out = ((out.clamp(-1, 1) + 1) * 127.5).round().to(torch.uint8)
        return out[0].permute(1, 2, 0).contiguous().cpu().numpy()

    def _generate_diffusers(self, img, strength, steps, seed):
        from PIL import Image
        pil = Image.fromarray(img).resize((self.width, self.height))
        strength = float(min(max(strength, 0.05), 1.0))
        steps = max(steps, int(math.ceil(1.0 / strength)))
        g = torch.Generator(device=DEVICE).manual_seed(int(seed if seed is not None else (self.seed or 0)))
        with self.lock:
            prompt = self.prompt
        out = self.pipe(prompt=prompt, image=pil, num_inference_steps=steps, strength=strength,
                        guidance_scale=0.0, generator=g, output_type="np").images[0]
        return (out * 255).round().astype(np.uint8)
