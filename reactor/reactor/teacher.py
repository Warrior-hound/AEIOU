"""Shadow teacher: delayed, non-causal reference running next to the real-time engine.

Keeps ONLY an in-memory rolling buffer of the most recent audio (default 24 s); nothing
is written to disk.  Every `step` seconds Beat This! (CPJKU, ISMIR 2024, offline SOTA)
re-analyses the window on the GPU.  Beats/downbeats are finalised once they are at least
`lookahead` seconds older than the newest audio (so every finalised beat had several
seconds of future context), and stitched into one continuous list on the server clock.

A lightweight non-causal structure estimate runs on the same window: per-bar loudness and
sustained-bass levels between teacher downbeats -> drop (bass/energy return after a
low-end gap of >= 2 bars, confirmed by >= 2 following bars) and lift (energy step up
without a low-end gap).  This part is a heuristic, not a learned model.
"""
from __future__ import annotations

import collections
import threading
import time

import numpy as np


class ShadowTeacher:
    def __init__(self, sr, on_result, window=24.0, step=3.0, lookahead=4.0, device=None, log=print):
        self.sr = sr
        self.window = window
        self.step = step
        self.lookahead = lookahead
        self.on_result = on_result  # callback(dict)
        self.log = log
        self.buf = collections.deque()   # (n_end, block) - in memory only
        self.buf_n = 0
        self.max_n = int(window * sr) + sr
        self.lock = threading.Lock()
        self.final_until = None
        self.beats = []
        self.downbeats = []
        self.sections = []
        self.bar_feats = {}  # downbeat time -> (loud_db, bass_db)
        self._stop = False
        self.ready = False
        self.err = None
        self.device = device
        self.run_ms = []
        self.clock = None  # callable n -> server time (set by server)
        self.n_total = 0

    # ---------------------------------------------------------------- audio in
    def push(self, x, n_total):
        with self.lock:
            self.buf.append(x)
            self.buf_n += len(x)
            self.n_total = n_total
            while self.buf_n - len(self.buf[0]) > self.max_n:
                self.buf_n -= len(self.buf.popleft())

    def start(self):
        self.th = threading.Thread(target=self._run, daemon=True, name="teacher")
        self.th.start()
        return self

    def stop(self):
        self._stop = True

    # ---------------------------------------------------------------- model
    def _load(self):
        import torch
        from beat_this.inference import Audio2Beats
        dev = self.device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.a2b = Audio2Beats(checkpoint_path="final0", device=dev, float16=False, dbn=False)
        self.dev = dev
        self.log(f"[teacher] Beat This! loaded on {dev}")

    def _run(self):
        try:
            self._load()
        except Exception as e:  # missing torch / beat_this
            self.err = f"teacher unavailable: {e}"
            self.log("[teacher] " + self.err)
            return
        self.ready = True
        next_t = time.perf_counter() + self.step
        while not self._stop:
            d = next_t - time.perf_counter()
            if d > 0:
                time.sleep(min(d, 0.2))
                continue
            next_t += self.step
            self.run_once()

    def run_once(self):
        with self.lock:
            if self.buf_n < self.sr * 8:
                return
            x = np.concatenate(list(self.buf))
            n_end = self.n_total
        x = x[-int(self.window * self.sr):]
        n0 = n_end - len(x)
        t_start = self.clock(n0)
        t_end = self.clock(n_end)
        a = time.perf_counter()
        try:
            beats, downs = self.a2b(x.astype(np.float32), self.sr)
        except Exception as e:
            self.err = str(e)
            self.log("[teacher] inference error: " + str(e))
            return
        self.run_ms.append((time.perf_counter() - a) * 1000)
        beats = np.asarray(beats) + t_start
        downs = np.asarray(downs) + t_start
        lo = t_start + 1.0 if self.final_until is None else self.final_until
        hi = t_end - self.lookahead
        nb = [float(b) for b in beats if lo <= b < hi]
        nd = [float(b) for b in downs if lo <= b < hi]
        if self.beats and nb and nb[0] - self.beats[-1] < 0.1:
            nb = nb[1:]
        if self.downbeats and nd and nd[0] - self.downbeats[-1] < 0.1:
            nd = nd[1:]
        self.beats += nb
        self.downbeats += nd
        self.final_until = hi
        secs = self._structure(x, t_start, downs, hi)
        del x  # only timestamps survive
        self.on_result(dict(type="teacher", beats=nb, downbeats=nd, until=hi, sections=secs,
                            bpm=(60.0 / float(np.median(np.diff(beats))) if len(beats) > 4 else None),
                            run_ms=round(self.run_ms[-1], 1), device=self.dev))

    # ---------------------------------------------------------------- structure heuristic
    def _structure(self, x, t_start, downs, hi):
        from scipy import signal as sg
        sr = self.sr
        if len(downs) < 4:
            return []
        low = sg.sosfilt(sg.butter(2, [30, 150], "bandpass", fs=sr, output="sos"), x)
        for a, b in zip(downs[:-1], downs[1:]):
            if a in self.bar_feats:
                continue
            i0, i1 = int((a - t_start) * sr), int((b - t_start) * sr)
            if i0 < 0 or i1 > len(x) or i1 - i0 < sr * 0.5:
                continue
            seg = x[i0:i1]
            lseg = low[i0:i1]
            # sustained bass: 30th percentile of 20 ms low-band energy
            m = len(lseg) // 960 * 960
            e = (lseg[:m].reshape(-1, 960) ** 2).mean(1)
            sus = 10 * np.log10(np.percentile(e, 30) + 1e-12)
            loud = 10 * np.log10(np.mean(seg ** 2) + 1e-12)
            self.bar_feats[float(a)] = (loud, sus)
        keys = sorted(self.bar_feats)
        out = []
        known = {round(s["t"], 2) for s in self.sections}
        for i in range(3, len(keys) - 2):
            t = keys[i]
            if t >= hi or round(t, 2) in known:
                continue
            L = np.array([self.bar_feats[k][0] for k in keys])
            B = np.array([self.bar_feats[k][1] for k in keys])
            ratio = B - L
            prev = slice(max(0, i - 4), i)
            nxt = slice(i, i + 2)
            jump_l = L[nxt].mean() - L[prev].mean()
            gap = (ratio[max(0, i - 2):i].max() < np.median(ratio) - 8)
            ret = ratio[nxt].min() > np.median(ratio) - 4
            if gap and ret and jump_l > 2.0:
                out.append(dict(t=t, kind="drop"))
            elif jump_l > 4.0 and not gap:
                out.append(dict(t=t, kind="lift"))
        self.sections += out
        return out
