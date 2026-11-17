"""Optional semantic tags with CLAP (LAION CLAP via Hugging Face transformers) on the GPU.

Audio stays in memory: a rolling buffer of the last `window` seconds is embedded every
`step` seconds in a background thread and scored against text prompts from
clap_prompts.json (editable).  Never touches the beat/onset path.
"""
from __future__ import annotations

import collections
import json
import os
import threading
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
PROMPTS = os.path.join(os.path.dirname(HERE), "clap_prompts.json")
DEFAULT_PROMPTS = [
    "dark forest psytrance", "uplifting full-on psytrance", "progressive psytrance",
    "psychedelic downtempo", "hard industrial techno", "hypnotic minimal techno", "melodic techno",
    "acid techno", "peak-time techno", "ambient breakdown with pads", "vocal section", "silence",
]
MODEL = "laion/clap-htsat-unfused"


def _emb(o):
    """transformers 4.x returns a tensor, 5.x a ModelOutput whose pooler_output is the
    projected embedding."""
    if hasattr(o, "pooler_output") and o.pooler_output is not None:
        return o.pooler_output
    if hasattr(o, "text_embeds"):
        return o.text_embeds
    if hasattr(o, "audio_embeds"):
        return o.audio_embeds
    return o


class ClapTagger:
    def __init__(self, sr, window=7.0, step=3.0, model=MODEL, log=print, temperature=None):
        self.sr = sr
        self.window, self.step = window, step
        self.model_name = model
        self.log = log
        self.buf = collections.deque()
        self.n = 0
        self.lock = threading.Lock()
        self.latest = None
        self.gpu_ms = []
        self.err = None
        self.logit_mean = None
        try:
            self.prompts = json.load(open(PROMPTS))["prompts"]
        except Exception:
            self.prompts = DEFAULT_PROMPTS

    def push(self, x):
        with self.lock:
            self.buf.append(x)
            self.n += len(x)
            while self.n - len(self.buf[0]) > self.window * self.sr:
                self.n -= len(self.buf.popleft())

    def start(self):
        threading.Thread(target=self._run, daemon=True, name="clap").start()
        return self

    def _load(self):
        import torch
        from transformers import ClapModel, ClapProcessor
        self.torch = torch
        self.dev = "cuda" if torch.cuda.is_available() else "cpu"
        self.proc = ClapProcessor.from_pretrained(self.model_name)
        self.model = ClapModel.from_pretrained(self.model_name).to(self.dev).eval()
        with torch.no_grad():
            t = self.proc(text=self.prompts, return_tensors="pt", padding=True)
            t = {k: v.to(self.dev) for k, v in t.items()}
            te = _emb(self.model.get_text_features(**t))
            self.text_emb = torch.nn.functional.normalize(te, dim=-1)
        self.log(f"[clap] {self.model_name} on {self.dev}, {len(self.prompts)} prompts")

    def tag_array(self, x, sr):
        """Score one mono clip (used by the sanity check too)."""
        from scipy.signal import resample_poly
        from math import gcd
        g = gcd(48000, sr)
        y = resample_poly(x, 48000 // g, sr // g).astype(np.float32) if sr != 48000 else x.astype(np.float32)
        torch = self.torch
        a = time.perf_counter()
        with torch.no_grad():
            inp = self.proc(audio=[y], sampling_rate=48000, return_tensors="pt")
            inp = {k: v.to(self.dev) for k, v in inp.items()}
            ae = torch.nn.functional.normalize(_emb(self.model.get_audio_features(**inp)), dim=-1)
            logits = (ae @ self.text_emb.T)[0] * 100.0  # CLAP logit scale
            p = torch.softmax(logits, -1).float().cpu().numpy()
            lg = logits.float().cpu().numpy()
        # CLAP has strong per-prompt priors (e.g. it likes "hard industrial techno" for any
        # dense electronic music).  'relative' removes a slow running mean per prompt, so it
        # shows what is distinctive about the current section versus the last few minutes.
        if self.logit_mean is None:
            self.logit_mean = lg.copy()
        self.logit_mean += (lg - self.logit_mean) * 0.05
        rel = np.exp(lg - self.logit_mean - (lg - self.logit_mean).max())
        rel = rel / rel.sum()
        if self.dev == "cuda":
            torch.cuda.synchronize()
        self.gpu_ms.append((time.perf_counter() - a) * 1000)
        order = np.argsort(-p)
        ro = np.argsort(-rel)
        return dict(scores={self.prompts[i]: round(float(p[i]), 3) for i in order},
                    top=[self.prompts[i] for i in order[:3]],
                    relative={self.prompts[i]: round(float(rel[i]), 3) for i in ro},
                    top_relative=[self.prompts[i] for i in ro[:3]], ms=round(self.gpu_ms[-1], 1))

    def _run(self):
        try:
            self._load()
        except Exception as e:
            self.err = str(e)
            self.log("[clap] unavailable: " + self.err)
            return
        while True:
            time.sleep(self.step)
            with self.lock:
                if self.n < self.sr * 3:
                    continue
                x = np.concatenate(list(self.buf))
            try:
                self.latest = self.tag_array(x, self.sr)
            except Exception as e:
                self.err = str(e)
            del x
