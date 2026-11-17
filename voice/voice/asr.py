"""Streaming, presence-gated ASR with faster-whisper (CTranslate2) on the GPU.

* Gating: nothing is transcribed unless the vocal presence (from the DSP engine) has been above
  `gate_on` recently.  Instrumental music and silence never reach Whisper -> no hallucinated words.
* Segments: a vocal segment opens when presence rises, and closes after `close_s` of low presence
  or at `max_seg_s`.  Every `step_s` the whole open segment (<= max_seg_s audio) is re-transcribed.
* LocalAgreement-2: a word is committed only when two consecutive hypotheses agree on it
  (or at segment close, if its probability is high).  Committed words with probability below
  `min_prob` are dropped.  Known Whisper hallucination phrases are filtered.
* Text never leaves this process except through the operator-only `asr` stream (server --debug-text).
Audio is read from the engine's in-memory ring buffers; nothing is written to disk.
"""
from __future__ import annotations

import os
import re
import threading
import time
from collections import deque

import numpy as np

SR = 16000
HALLUCINATIONS = [
    "thank you", "thanks for watching", "thank you for watching", "please subscribe", "subscribe",
    "like and subscribe", "see you next time", "bye", "you", "music", "applause", "laughter",
    "subtitles by", "amara.org", "transcribed by", "copyright", "the end", "so", "oh", "uh", "um", "hmm",
]
_HALL = {re.sub(r"[^a-z' ]", "", h) for h in HALLUCINATIONS}


def norm_word(w):
    return re.sub(r"[^a-z0-9']", "", w.lower())


class AsrWorker:
    def __init__(self, engine, on_words, sep=None, model="large-v3-turbo", device="cuda", compute_type=None,
                 source="mix", language="en", min_prob=0.5, step_s=1.0, max_seg_s=10.0, close_s=0.9,
                 gate_on=0.45, gate_off=0.25, log=print):
        self.engine = engine
        self.sep = sep
        self.on_words = on_words
        self.model_name = model
        self.device = device
        self.compute_type = compute_type or ("int8_float16" if device == "cuda" else "int8")
        self.source = source
        self.language = language
        self.min_prob = min_prob
        self.step_s = step_s
        self.max_seg_s = max_seg_s
        self.close_s = close_s
        self.gate_on = gate_on
        self.gate_off = gate_off
        self.log = log
        self.model = None
        self.err = None
        self.state = "loading"
        self.running = True
        self.ev = threading.Event()
        self.seg_start = None          # absolute 16 kHz sample index
        self.prev_hyp = []
        self.committed = 0             # number of words of the current segment already committed
        self.runs = 0
        self.ms = deque(maxlen=100)
        self.word_lat = deque(maxlen=200)
        self.words_out = 0
        self.dropped_low = 0
        self.dropped_hall = 0
        self.load_ms = None

    # ---------------------------------------------------------------- control
    def start(self):
        self.th = threading.Thread(target=self._run, daemon=True, name="asr")
        self.th.start()
        return self

    def stop(self):
        self.running = False
        self.ev.set()

    def notify(self):
        pass   # the worker polls at step_s; kept for API symmetry

    def status(self):
        return dict(state=self.state, model=self.model_name, compute=self.compute_type, err=self.err,
                    runs=self.runs, words=self.words_out, dropped_low_conf=self.dropped_low,
                    dropped_hallucination=self.dropped_hall,
                    infer_ms_p50=(round(float(np.median(self.ms)), 1) if self.ms else None),
                    word_latency_ms_p50=(round(float(np.median(self.word_lat))) if self.word_lat else None),
                    load_ms=self.load_ms, source=self.source)

    def load(self):
        t0 = time.perf_counter()
        torch_lib = None
        try:   # make the CUDA 12 cuBLAS/cuDNN DLLs from the torch / nvidia wheels visible to CTranslate2
            import torch  # noqa: F401
            torch_lib = os.path.join(os.path.dirname(torch.__file__), "lib")
            os.add_dll_directory(torch_lib)
            os.environ["PATH"] = torch_lib + os.pathsep + os.environ.get("PATH", "")
        except Exception:
            pass
        from faster_whisper import WhisperModel
        self.model = WhisperModel(self.model_name, device=self.device, compute_type=self.compute_type,
                                  cpu_threads=2, num_workers=1)
        # warm-up
        list(self.model.transcribe(np.zeros(SR, np.float32), language=self.language, beam_size=1)[0])
        self.load_ms = round((time.perf_counter() - t0) * 1000)
        self.state = "idle"
        self.log(f"[asr] {self.model_name} ({self.compute_type}, {self.device}) ready in {self.load_ms} ms")

    # ---------------------------------------------------------------- loop
    def _run(self):
        try:
            self.load()
        except Exception as e:
            self.err = f"{type(e).__name__}: {e}"
            self.state = "error"
            self.log("[asr] failed to load:", self.err)
            return
        while self.running:
            t_next = time.perf_counter() + self.step_s
            try:
                self.tick()
            except Exception as e:
                self.err = f"{type(e).__name__}: {e}"
                self.log("[asr] error:", self.err)
            d = t_next - time.perf_counter()
            if d > 0:
                self.ev.wait(d)

    def _presence_tail(self, seconds):
        pr = self.engine.pres_ring
        n = int(seconds * 100)
        x, _ = pr.read(pr.total - n, pr.total)
        return x

    def tick(self):
        eng = self.engine
        now_idx = eng.vocal_ring.total
        if now_idx == 0:
            return
        recent = self._presence_tail(1.2)
        if self.seg_start is None:
            if len(recent) and float(recent.max()) >= self.gate_on:
                # open a segment at the first high-presence hop in the tail, minus 0.3 s
                k = int(np.argmax(recent >= self.gate_on))
                self.seg_start = max(0, now_idx - (len(recent) - k) * 160 - int(0.3 * SR))
                self.prev_hyp, self.committed = [], 0
                self.state = "listening"
            else:
                self.state = "idle"
                return
        seg_len = (now_idx - self.seg_start) / SR
        low = self._presence_tail(self.close_s)
        closing = len(low) and float(low.max()) < self.gate_off
        too_long = seg_len >= self.max_seg_s
        hyp, info = self.transcribe(self.seg_start, now_idx)
        # LocalAgreement-2 over the uncommitted tail
        agree = self.committed
        while agree < min(len(hyp), len(self.prev_hyp)) and \
                norm_word(hyp[agree][0]) == norm_word(self.prev_hyp[agree][0]):
            agree += 1
        new = hyp[self.committed:agree]
        if closing or too_long:
            # flush: also accept unconfirmed words that are individually very confident
            tail = [w for w in hyp[agree:] if w[1] >= max(0.75, self.min_prob)]
            new = new + tail
        self.prev_hyp = hyp
        self.committed = max(self.committed, agree)
        self._emit(new, info, hyp)
        if closing or too_long:
            if too_long and not closing:
                # continue listening: restart the segment near the end, keeping 1 s of context
                self.seg_start = now_idx - SR
            else:
                self.seg_start = None
                self.state = "idle"
            self.prev_hyp, self.committed = [], 0

    def transcribe(self, start, end):
        if self.source == "sep" and self.sep is not None and self.sep.state == "ready":
            # the separated-vocal ring runs on its own counter; align by the distance from "now"
            sr_ = self.sep.vocal_ring
            back = self.engine.vocal_ring.total - start
            audio, _ = sr_.read(sr_.total - back, sr_.total)
            a0 = start
        else:
            ring = self.engine.mix_ring if self.source != "vocal" else self.engine.vocal_ring
            audio, a0 = ring.read(start, end)
        if len(audio) < int(0.5 * SR):
            return [], {}
        peak = float(np.abs(audio).max())
        if peak > 1e-4:
            audio = audio / peak * 0.5
        t0 = time.perf_counter()
        segs, _ = self.model.transcribe(
            audio, language=self.language, beam_size=1, best_of=1, temperature=0.0,
            condition_on_previous_text=False, word_timestamps=True, vad_filter=False,
            no_speech_threshold=0.6, log_prob_threshold=-1.0, compression_ratio_threshold=2.4,
            without_timestamps=False)
        words, lps, nsp = [], [], []
        t_wall_end = time.perf_counter()
        for s in segs:
            if s.no_speech_prob > 0.6 and s.avg_logprob < -0.6:
                continue
            if s.avg_logprob < -1.1 or s.compression_ratio > 2.4:
                continue
            txt = re.sub(r"[^a-z' ]", "", s.text.lower()).strip()
            if txt in _HALL:
                self.dropped_hall += 1
                continue
            lps.append(s.avg_logprob)
            nsp.append(s.no_speech_prob)
            for w in (s.words or []):
                ww = w.word.strip()
                if not norm_word(ww):
                    continue
                words.append((ww, float(w.probability), a0 + int(w.end * SR)))
        ms = (time.perf_counter() - t0) * 1000
        self.ms.append(ms)
        self.runs += 1
        conf = float(np.mean([w[1] for w in words])) if words else 0.0
        return words, dict(infer_ms=ms, confidence=conf, avg_logprob=(float(np.mean(lps)) if lps else None),
                           no_speech=(float(np.mean(nsp)) if nsp else None), t_wall=t_wall_end, end_idx=end)

    def _emit(self, new, info, hyp):
        good = []
        eng = self.engine
        for w, p, end_idx in new:
            if p < self.min_prob:
                self.dropped_low += 1
                continue
            if norm_word(w) in _HALL and len(new) <= 2:
                self.dropped_hall += 1
                continue
            # latency: wall clock now minus the time this word's end was captured
            lag_samples = eng.vocal_ring.total - end_idx
            self.word_lat.append(lag_samples / SR * 1000.0)
            good.append((w, p, end_idx))
        self.words_out += len(good)
        if good or hyp:
            info = dict(info, latency_ms=(round(self.word_lat[-1]) if good else None), source=self.source,
                        hypothesis=" ".join(w for w, _, _ in hyp), confidence=info.get("confidence"))
            self.on_words(good, info)
