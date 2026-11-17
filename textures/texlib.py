"""Shared model loading / generation helpers for the aeiou texture library.

All models live in D:\\aeiou\\textures\\models (HF cache layout), except
sdxl-turbo which is reused from D:\\aeiou\\ai\\models\\hub (read only).
"""
import os, gc, time
import torch

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, "models")
AI_CACHE = r"D:\aeiou\ai\models\hub"
NF4_DIR = os.path.join(CACHE, "flux-schnell-transformer-nf4")
FLUX_REPO = "unsloth/FLUX.1-schnell"  # Apache-2.0 mirror of black-forest-labs/FLUX.1-schnell

NEG_SDXL = ("text, letters, words, typography, watermark, signature, logo, caption, "
            "blurry, lowres, jpeg artifacts, soft focus, muddy, washed out, grey, "
            "person, face, human, hands, frame, border")


def free():
    gc.collect()
    torch.cuda.empty_cache()


def _flux_transformer_nf4():
    from diffusers import FluxTransformer2DModel, BitsAndBytesConfig
    if os.path.isdir(NF4_DIR):
        return FluxTransformer2DModel.from_pretrained(NF4_DIR, torch_dtype=torch.bfloat16)
    q = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                           bnb_4bit_compute_dtype=torch.bfloat16)
    t = FluxTransformer2DModel.from_pretrained(FLUX_REPO, subfolder="transformer", cache_dir=CACHE,
                                               quantization_config=q, torch_dtype=torch.bfloat16)
    t.save_pretrained(NF4_DIR)
    return t


def load_flux():
    from diffusers import FluxPipeline
    tr = _flux_transformer_nf4()
    pipe = FluxPipeline.from_pretrained(FLUX_REPO, transformer=tr, cache_dir=CACHE,
                                        torch_dtype=torch.bfloat16)
    pipe.enable_model_cpu_offload()   # T5 (9.5 GB) and transformer never both on GPU
    pipe.vae.enable_tiling()
    pipe.set_progress_bar_config(disable=True)
    return pipe


def flux_gen(pipe, prompt, w, h, seed, steps=4):
    g = torch.Generator("cpu").manual_seed(seed)
    return pipe(prompt, width=w, height=h, num_inference_steps=steps, guidance_scale=0.0,
                max_sequence_length=256, generator=g).images[0]


def load_sdxl():
    from diffusers import StableDiffusionXLPipeline, AutoencoderKL, DPMSolverMultistepScheduler
    vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", cache_dir=CACHE,
                                        torch_dtype=torch.float16)
    pipe = StableDiffusionXLPipeline.from_pretrained(
        "stabilityai/stable-diffusion-xl-base-1.0", vae=vae, cache_dir=CACHE,
        torch_dtype=torch.float16, variant="fp16", use_safetensors=True).to("cuda")
    pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config,
                                                             use_karras_sigmas=True)
    pipe.set_progress_bar_config(disable=True)
    return pipe


def sdxl_gen(pipe, prompt, w, h, seed, steps=35, cfg=6.5):
    g = torch.Generator("cuda").manual_seed(seed)
    return pipe(prompt, negative_prompt=NEG_SDXL, width=w, height=h, num_inference_steps=steps,
                guidance_scale=cfg, generator=g).images[0]


def load_turbo():
    from diffusers import AutoPipelineForText2Image
    pipe = AutoPipelineForText2Image.from_pretrained("stabilityai/sdxl-turbo", cache_dir=AI_CACHE,
                                                     torch_dtype=torch.float16, variant="fp16",
                                                     local_files_only=True).to("cuda")
    pipe.set_progress_bar_config(disable=True)
    return pipe


def turbo_gen(pipe, prompt, w, h, seed, steps=4):
    g = torch.Generator("cuda").manual_seed(seed)
    return pipe(prompt, width=w, height=h, num_inference_steps=steps, guidance_scale=0.0,
                generator=g).images[0]


# ---------------------------------------------------------------- upscaling
_UP = None

def load_upscaler():
    global _UP
    if _UP is None:
        import spandrel
        from huggingface_hub import hf_hub_download
        p = hf_hub_download("ai-forever/Real-ESRGAN", "RealESRGAN_x4.pth", cache_dir=CACHE)
        _UP = spandrel.ModelLoader().load_from_file(p).cuda().eval().half()
    return _UP


@torch.inference_mode()
def upscale4x(img, tile=512, pad=32, wrap=False):
    """Real-ESRGAN x4 with overlapping tiles. wrap=True pads circularly so
    tileable images stay seamless after upscaling."""
    import numpy as np
    import torch.nn.functional as F
    from PIL import Image
    m = load_upscaler()
    x = torch.from_numpy(np.asarray(img.convert("RGB"))).permute(2, 0, 1)[None].float().div(255)
    x = x.cuda().half()
    H, W = x.shape[2:]
    mode = "circular" if wrap else "reflect"
    xp = F.pad(x, (pad, pad, pad, pad), mode=mode)
    out = torch.zeros(1, 3, H * 4, W * 4, device="cuda", dtype=torch.half)
    for y0 in range(0, H, tile):
        for x0 in range(0, W, tile):
            y1, x1 = min(y0 + tile, H), min(x0 + tile, W)
            t = xp[:, :, y0:y1 + 2 * pad, x0:x1 + 2 * pad]
            o = m(t)
            out[:, :, y0 * 4:y1 * 4, x0 * 4:x1 * 4] = o[:, :, pad * 4:pad * 4 + (y1 - y0) * 4,
                                                         pad * 4:pad * 4 + (x1 - x0) * 4]
    arr = out[0].clamp(0, 1).mul(255).round().byte().permute(1, 2, 0).cpu().numpy()
    return Image.fromarray(arr)


# ---------------------------------------------------------------- gentle FLUX runner
# The laptop is shared with the live visualizer: keep VRAM < ~10 GB and leave GPU
# time slices for the desktop. T5/CLIP run on the CPU (never on the GPU); only the
# NF4 transformer (~6.7 GB) + VAE live on the GPU.
STEP_SLEEP = 0.25   # seconds of GPU idle after every denoising step
IMG_SLEEP = 2.0     # seconds between images


class FluxGen:
    def __init__(self):
        from diffusers import FluxPipeline
        self.enc = FluxPipeline.from_pretrained(FLUX_REPO, transformer=None, vae=None, cache_dir=CACHE,
                                                torch_dtype=torch.bfloat16)  # stays on CPU
        self.pipe = None
        self._emb = {}

    def encode(self, prompts):
        with torch.inference_mode():
            for p in prompts:
                if p not in self._emb:
                    pe, pp, _ = self.enc.encode_prompt(prompt=p, prompt_2=None, device="cpu",
                                                       max_sequence_length=256)
                    self._emb[p] = (pe, pp)
        return self._emb

    def load_gpu(self):
        from diffusers import FluxPipeline
        if self.pipe is None:
            tr = _flux_transformer_nf4()
            self.pipe = FluxPipeline.from_pretrained(FLUX_REPO, transformer=tr, text_encoder=None,
                                                     text_encoder_2=None, tokenizer=None, tokenizer_2=None,
                                                     cache_dir=CACHE, torch_dtype=torch.bfloat16).to("cuda")
            self.pipe.vae.enable_tiling()
            self.pipe.set_progress_bar_config(disable=True)
        return self.pipe

    @staticmethod
    def _yield(pipe, i, t, kw):
        torch.cuda.synchronize(); time.sleep(STEP_SLEEP)
        return kw

    def gen(self, prompt, w, h, seed, steps=4):
        pe, pp = self.encode([prompt])[prompt]
        pipe = self.load_gpu()
        g = torch.Generator("cpu").manual_seed(seed)
        im = pipe(prompt_embeds=pe.cuda(), pooled_prompt_embeds=pp.cuda(), width=w, height=h,
                  num_inference_steps=steps, guidance_scale=0.0, generator=g,
                  callback_on_step_end=self._yield).images[0]
        time.sleep(IMG_SLEEP)
        return im
