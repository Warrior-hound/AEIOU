"""Neural beat activation in a separate process (no GIL contention with the onset path).

madmom's RNNBeatProcessor(online=True) = causal unidirectional LSTM ensemble trained for
beat tracking (Böck et al.).  The worker receives audio blocks, resamples to 44.1 kHz,
keeps a 4096-sample buffer and emits one activation (0..1) per 10 ms frame, stamped with
the input sample index it corresponds to.  The engine blends it with the DSP flux
(ext_odf_weight) for tempo + phase estimation only; onsets stay DSP (lower latency).

Cost: ~4 ms CPU per 10 ms frame on this laptop (one core ~40 %).
"""
from __future__ import annotations

import multiprocessing as mp
import threading
import time

import numpy as np


def _worker(qin, qout, sr_in):
    try:
        from madmom.audio.signal import Signal
        from madmom.features.beats import RNNBeatProcessor
        import soxr
    except Exception as e:  # pragma: no cover
        qout.put(("error", str(e)))
        return
    proc = RNNBeatProcessor(online=True)
    rs = soxr.ResampleStream(sr_in, 44100, 1, dtype="float32") if sr_in != 44100 else None
    buf = np.zeros(4096, np.float32)
    pend = np.zeros(0, np.float32)
    n44 = 0          # resampled samples consumed
    first = True
    qout.put(("ready", None))
    while True:
        item = qin.get()
        if item is None:
            break
        x, n_in_end = item
        y = rs.resample_chunk(x) if rs is not None else x
        pend = np.concatenate([pend, y.astype(np.float32)])
        out = []
        while len(pend) >= 441:
            buf = np.concatenate([buf[441:], pend[:441]])
            pend = pend[441:]
            n44 += 441
            a = proc(Signal(buf, sample_rate=44100, num_channels=1), reset=first)
            first = False
            # input-domain sample index of this frame's last sample
            n_in = n44 * sr_in / 44100.0
            out.append((n_in, float(np.asarray(a).ravel()[-1])))
        if out:
            qout.put(("act", out))


class NNOdf:
    def __init__(self, sr, on_act, log=print):
        self.sr = sr
        self.on_act = on_act  # callback(list[(n_in, act)])
        ctx = mp.get_context("spawn")
        self.qin = ctx.Queue(maxsize=2000)
        self.qout = ctx.Queue()
        self.p = ctx.Process(target=_worker, args=(self.qin, self.qout, sr), daemon=True)
        self.ready = False
        self.err = None
        self.log = log
        self.dropped = 0
        self.lat = []

    def start(self):
        self.p.start()
        threading.Thread(target=self._reader, daemon=True, name="nn-reader").start()
        return self

    def push(self, x, n_total):
        try:
            self.qin.put_nowait((x, n_total))
        except Exception:
            self.dropped += 1

    def _reader(self):
        while True:
            kind, v = self.qout.get()
            if kind == "ready":
                self.ready = True
                self.log("[nn] madmom online beat RNN running in a separate process")
            elif kind == "error":
                self.err = v
                self.log("[nn] unavailable: " + v)
                return
            else:
                self.on_act(v)

    def stop(self):
        try:
            self.qin.put_nowait(None)
        except Exception:
            pass
