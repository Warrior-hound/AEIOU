"""Neural vocal presence: streaming Open-Unmix UMX-L (vocals target only, GPU) on short windows.

Every `hop` seconds (default 0.1 s) the newest `context` seconds (default 1.0 s) of the stereo mix
are separated; the vocal-to-mix energy ratio (dB) of the newest `hop` seconds is published per
10 ms hop.  There is no future context at the right edge (that is the price of real time), and the
result arrives ~hop + inference (~10-20 ms) + half an STFT window (46 ms) after the audio.

The fast DSP presence (10 ms) and this neural ratio are combined by a fitted logistic model
(voice/sep_model.json, tools/fit_separator.py):
    presence_raw = sigmoid(a*logit(p_dsp) + b*nn_db_norm + c*nn_max_norm + d)
so the DSP gives the speed and the separator removes most false positives (guitars, leads, pads).
Also exposes the separated vocal (16 kHz mono, in-memory ring) for the ASR.
"""
from __future__ import annotations

import json
import math
import os
import threading
import time
from collections import deque

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))


def logit(p):
    p = min(max(p, 1e-3), 1 - 1e-3)
    return math.log(p / (1 - p))


class SepModel:
    def __init__(self, path=os.path.join(HERE, "sep_model.json")):
        self.ok = False
        try:
            m = json.load(open(path))
            self.w = np.array(m["w"])
            self.b = float(m["b"])
            self.mu = np.array(m["mu"])
            self.sd = np.array(m["sd"])
            self.ok = True
        except Exception:
            pass

    def __call__(self, p_dsp, nn_db, nn_max):
        x = (np.array([logit(p_dsp), nn_db, nn_max]) - self.mu) / self.sd
        return 1.0 / (1.0 + math.exp(-(float(self.w @ x) + self.b)))


class SeparatorGate:
    def __init__(self, engine, context=1.0, hop=0.1, device="cuda", log=print):
        self.engine = engine
        self.context, self.hop = context, hop
        self.device = device
        self.log = log
        self.state = "loading"
        self.err = None
        self.running = True
        self.model = SepModel()
        self.nn_db = -40.0
        self.hist = deque(maxlen=50)        # nn_db per hop for the 0.5 s max
        self.ms = deque(maxlen=300)
        self.lag = deque(maxlen=300)
        self.calls = 0
        from .engine import Ring
        self.vocal_ring = Ring(int(30 * 16000))   # separated vocal at 16 kHz (for the ASR)
        self.sep_hops_done = 0

    def start(self):
        threading.Thread(target=self._run, daemon=True, name="separator").start()
        return self

    def stop(self):
        self.running = False

    def status(self):
        return dict(state=self.state, err=self.err, calls=self.calls, fitted=self.model.ok,
                    infer_ms_p50=(round(float(np.median(self.ms)), 1) if self.ms else None),
                    infer_ms_p99=(round(float(np.percentile(self.ms, 99)), 1) if self.ms else None),
                    result_lag_ms_p50=(round(float(np.median(self.lag)), 1) if self.lag else None),
                    nn_db=round(self.nn_db, 1))

    # called by the engine per 10 ms hop
    def combine(self, p_dsp, dt=0.01):
        if self.state != "ready" or not self.model.ok:
            return p_dsp
        self.hist.append(self.nn_db)
        return self.model(p_dsp, self.nn_db, max(self.hist))

    def load(self):
        import torch
        import openunmix
        torch.set_num_threads(2)
        self.torch = torch
        self.sep = openunmix.umxl(targets=["vocals"], device=self.device, niter=0, residual=False).eval()
        with torch.inference_mode():
            self.sep(torch.zeros(1, 2, int(self.context * 44100), device=self.device))

    def process(self, x, sr, new_frames=None):
        """Separate one context window (x: [n, 2] at sr); update nn_db from the newest `hop` s and
        append the newest `new_frames` (input-rate frames since the last call) to the vocal ring."""
        import soxr
        torch = self.torch
        if float(np.abs(x).max()) < 1e-5:
            self.nn_db = -60.0
            nf = new_frames if new_frames is not None else int(self.hop * sr)
            self.vocal_ring.write(np.zeros(int(nf * 16000 / sr), np.float32))
            return
        y = soxr.resample(x, sr, 44100) if sr != 44100 else x
        k_new = int((new_frames if new_frames is not None else int(self.hop * sr)) * 44100 / sr)
        k_new = max(1, min(k_new, len(y)))
        k_hop = int(self.hop * 44100)
        with torch.inference_mode():
            v = self.sep(torch.from_numpy(np.ascontiguousarray(y.T[None])).to(self.device))[0, 0]
            v = v[:, -max(k_new, k_hop):].float().cpu().numpy()
        m = y[-k_hop:]
        vn = v[:, -k_new:]
        v = v[:, -k_hop:]
        ev = float(np.mean(v ** 2))
        em = float(np.mean(m ** 2))
        self.nn_db = 10 * math.log10((ev + 1e-10) / (em + 1e-10))
        self.vocal_ring.write(soxr.resample(vn.mean(0), 44100, 16000).astype(np.float32))

    def _run(self):
        try:
            t0 = time.perf_counter()
            self.load()
            self.state = "ready"
            self.log(f"[separator] UMX-L vocals ready in {(time.perf_counter() - t0) * 1000:.0f} ms")
        except Exception as e:
            self.err = f"{type(e).__name__}: {e}"
            self.state = "error"
            self.log("[separator] unavailable, DSP presence only:", self.err)
            return
        import soxr
        torch = self.torch
        eng = self.engine
        ring = eng.raw_ring
        sr = eng.in_sr
        n_ctx = int(self.context * sr) * 2       # interleaved stereo samples
        n_hop = int(self.hop * sr) * 2
        last_total = ring.total
        while self.running:
            t = time.perf_counter()
            tot = ring.total
            if tot - last_total < n_hop:
                time.sleep(0.005)
                continue
            new_frames = (tot - last_total) // 2
            last_total = tot
            x, _ = ring.read(tot - n_ctx, tot)       # interleaved [n*2]
            x = x.reshape(-1, 2)
            if len(x) < n_ctx // 4:
                continue
            self.process(x, sr, new_frames)
            self.calls += 1
            done = time.perf_counter()
            self.ms.append((done - t) * 1000)
            # age of the newest analysed sample when the result is available (+ half the hop)
            arr = eng.t_last_arrival or done
            self.lag.append((done - arr) * 1000 + self.hop * 500)
