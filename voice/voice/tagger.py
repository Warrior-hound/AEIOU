"""Neural vocal gate: AST AudioSet tagger (MIT/ast-finetuned-audioset-10-10-0.4593, 87M params,
fp16 on the GPU) on the last ~1 s of the mix, run at 4 Hz.  It answers "is there singing or speech?"
far more reliably than the DSP features on real music (guitars, synth leads and pads fool the DSP),
but it is slow (~0.5 s), so the service multiplies the fast DSP presence by a gate derived from it:

    presence = dsp_presence * (floor + (1 - floor) * gate)

gate: attack immediately to the tagger probability, hold 2 s, then release with tau = 2.5 s.
With floor = 0.45 an instrumental passage can never push presence above 0.45 (< the 0.5 threshold),
while confirmed vocals pass at full speed (10 ms features).
"""
from __future__ import annotations

import math
import os
import threading
import time
from collections import deque

import numpy as np

MODEL = "MIT/ast-finetuned-audioset-10-10-0.4593"
VOCAL_CLASSES = [0, 1, 2, 3, 5, 7, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37]   # speech + singing family


class VocalTagger:
    def __init__(self, window=1.0, device="cuda"):
        self.window = window
        self.device = device
        self.ready = False
        self.err = None

    def load(self):
        import torch
        from transformers import ASTFeatureExtractor, ASTForAudioClassification
        self.torch = torch
        self.fe = ASTFeatureExtractor.from_pretrained(MODEL)
        m = ASTForAudioClassification.from_pretrained(MODEL)
        if self.device == "cuda":
            m = m.half().cuda()
        self.m = m.eval()
        self.idx = torch.tensor(VOCAL_CLASSES, device=self.device)
        self.prob(np.zeros(16000, np.float32))
        self.ready = True

    def prob(self, mono16k):
        torch = self.torch
        x = self.fe(mono16k, sampling_rate=16000, return_tensors="pt")["input_values"]
        x = x.to(self.device)
        if self.device == "cuda":
            x = x.half()
        with torch.inference_mode():
            lg = self.m(input_values=x).logits[0]
        return float(torch.sigmoid(lg[self.idx].float()).max())


def gate_track(tv, dt=0.01, hold=2.0, rel=2.5):
    """Offline version of TaggerGate.update over a per-hop series of tagger probabilities."""
    out = np.zeros_like(tv)
    g, held = 0.0, 0.0
    a = math.exp(-dt / rel)
    for i, x in enumerate(tv):
        x = min(1.0, x * 1.6)              # tagger probs are under-confident on mixed music
        if x >= g:
            g, held = x, hold
        elif held > 0:
            held -= dt
        else:
            g = x + (g - x) * a
        out[i] = g
    return out


class TaggerGate:
    """Background thread: every `hop` s run the tagger on the newest `window` s of the mix ring."""

    def __init__(self, engine, window=1.0, hop=0.25, floor=0.45, log=print, device="cuda"):
        self.engine = engine
        self.window, self.hop, self.floor = window, hop, floor
        self.tagger = VocalTagger(window, device)
        self.log = log
        self.prob = 0.0
        self.gate = 0.0
        self.held = 0.0
        self.t_last = None
        self.ms = deque(maxlen=200)
        self.state = "loading"
        self.err = None
        self.running = True

    def start(self):
        threading.Thread(target=self._run, daemon=True, name="tagger").start()
        return self

    def stop(self):
        self.running = False

    def factor(self, dt=0.01):
        """Called per hop by the engine: returns the multiplier for the DSP presence."""
        if self.state != "ready":
            return 1.0                     # tagger unavailable -> DSP only
        x = min(1.0, self.prob * 1.6)
        if x >= self.gate:
            self.gate, self.held = x, 2.0
        elif self.held > 0:
            self.held -= dt
        else:
            self.gate = x + (self.gate - x) * math.exp(-dt / 2.5)
        return self.floor + (1.0 - self.floor) * self.gate

    def status(self):
        return dict(state=self.state, prob=round(self.prob, 3), gate=round(self.gate, 3), err=self.err,
                    infer_ms_p50=(round(float(np.median(self.ms)), 1) if self.ms else None))

    def _run(self):
        try:
            t0 = time.perf_counter()
            self.tagger.load()
            self.state = "ready"
            self.log(f"[tagger] AST vocal gate ready in {(time.perf_counter() - t0) * 1000:.0f} ms")
        except Exception as e:
            self.err = f"{type(e).__name__}: {e}"
            self.state = "error"
            self.log("[tagger] unavailable, DSP presence only:", self.err)
            return
        ring = self.engine.mix_ring
        n = int(self.window * 16000)
        while self.running:
            t = time.perf_counter()
            x, _ = ring.read(ring.total - n, ring.total)
            if len(x) >= n // 2 and float(np.abs(x).max()) > 1e-5:
                try:
                    self.prob = self.tagger.prob(x)
                except Exception as e:
                    self.err = f"{type(e).__name__}: {e}"
                self.ms.append((time.perf_counter() - t) * 1000)
            else:
                self.prob = 0.0
            d = self.hop - (time.perf_counter() - t)
            time.sleep(max(0.02, d))
