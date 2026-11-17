"""Run a heavy periodic analyser (CLAP tagger, Beat This! shadow teacher) in a child
process so it can never steal the GIL from the onset / beat path.

The parent sends audio in ~0.25 s chunks (memory only, never disk); the child keeps its
own rolling buffer and posts results back.  Results are dicts, delivered to on_result in a
reader thread of the parent.
"""
from __future__ import annotations

import multiprocessing as mp
import queue
import threading
import time

import numpy as np


def _child(kind, sr, kwargs, qin, qout):
    log = lambda m: qout.put(("log", m))  # noqa: E731
    try:
        if kind == "clap":
            from reactor.clap_tags import ClapTagger
            obj = ClapTagger(sr, log=log, **kwargs)
            obj._load()
            step = obj.step
        elif kind == "teacher":
            from reactor.teacher import ShadowTeacher
            obj = ShadowTeacher(sr, on_result=lambda r: qout.put(("result", r)), log=log, **kwargs)
            obj._load()
            step = obj.step
        else:
            raise ValueError(kind)
    except Exception as e:
        qout.put(("error", f"{type(e).__name__}: {e}"))
        return
    qout.put(("ready", getattr(obj, "dev", None)))
    nxt = time.perf_counter() + step
    while True:
        try:
            item = qin.get(timeout=max(0.01, nxt - time.perf_counter()))
            if item is None:
                return
            x, n_end, clock_offset = item
            if kind == "clap":
                obj.push(x)
            else:
                obj.clock = (lambda n, co=clock_offset: n / sr + co)
                obj.push(x, n_end)
        except queue.Empty:
            pass
        if time.perf_counter() >= nxt:
            nxt += step
            try:
                if kind == "clap":
                    if obj.n >= sr * 3:
                        xx = np.concatenate(list(obj.buf))
                        r = obj.tag_array(xx, sr)
                        del xx
                        qout.put(("result", dict(type="tags", **r)))
                else:
                    obj.run_once()
            except Exception as e:
                qout.put(("log", f"[{kind}] error: {e}"))


class ProcWorker:
    def __init__(self, kind, sr, on_result, log=print, chunk_s=0.25, **kwargs):
        self.kind, self.sr = kind, sr
        self.on_result = on_result
        self.log = log
        ctx = mp.get_context("spawn")
        self.qin = ctx.Queue(maxsize=400)
        self.qout = ctx.Queue()
        self.p = ctx.Process(target=_child, args=(kind, sr, kwargs, self.qin, self.qout), daemon=True)
        self.pend = []
        self.pend_n = 0
        self.chunk = int(chunk_s * sr)
        self.ready = False
        self.err = None
        self.dev = None
        self.latest = None
        self.results = 0

    def start(self):
        self.p.start()
        threading.Thread(target=self._reader, daemon=True, name=f"{self.kind}-reader").start()
        return self

    def push(self, x, n_end=0, clock_offset=0.0):
        self.pend.append(x)
        self.pend_n += len(x)
        if self.pend_n >= self.chunk:
            blk = np.concatenate(self.pend)
            self.pend, self.pend_n = [], 0
            try:
                self.qin.put_nowait((blk, n_end, clock_offset))
            except Exception:
                pass

    def _reader(self):
        while True:
            kind, v = self.qout.get()
            if kind == "ready":
                self.ready, self.dev = True, v
                self.log(f"[{self.kind}] worker ready on {v}")
            elif kind == "error":
                self.err = v
                self.log(f"[{self.kind}] unavailable: {v}")
                return
            elif kind == "log":
                self.log(v)
            else:
                self.latest = v
                self.results += 1
                self.on_result(v)
