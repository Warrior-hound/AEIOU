"""VoiceEngine: per-hop (10 ms) vocal presence, loudness, pitch, voicing and vowels.

push(stereo_block, t_arrival) accepts audio at the device rate; it is resampled to 16 kHz
(soxr streaming, ~1 ms delay), split into 10 ms hops, and each hop produces one feature dict
passed to on_frame(frame).  The isolated vocal and the mono mix are kept in in-memory ring
buffers (30 s) for the ASR worker.  Nothing is written to disk.
"""
from __future__ import annotations

import json
import math
import os
import threading
import time
from collections import deque

import numpy as np

from . import dsp
from .dsp import HOP, SR, VOWELS

HERE = os.path.dirname(os.path.abspath(__file__))
PRESENCE_MODEL = os.path.join(HERE, "presence_model.json")

FEAT_TAU = 0.03       # feature smoothing before the presence model (tools/fit_presence.py)
PRES_ATTACK = 0.02    # presence attack; release 0.25 s
FEATURE_NAMES = ["voc_db", "centre", "harm", "band", "low_db", "voicing", "f0ok", "jitter",
                 "flux", "mod", "voc_rel_db", "tcorr", "air_db"]


class Ring:
    """Fixed-size float32 ring buffer with a running sample counter."""

    def __init__(self, n):
        self.buf = np.zeros(n, np.float32)
        self.n = n
        self.w = 0
        self.total = 0
        self.lock = threading.Lock()

    def write(self, x):
        x = np.asarray(x, np.float32)
        with self.lock:
            k = len(x)
            if k >= self.n:
                self.buf[:] = x[-self.n:]
                self.w = 0
            else:
                e = self.w + k
                if e <= self.n:
                    self.buf[self.w:e] = x
                else:
                    a = self.n - self.w
                    self.buf[self.w:] = x[:a]
                    self.buf[:k - a] = x[a:]
                self.w = e % self.n
            self.total += k

    def read(self, start, end):
        """Samples [start, end) by absolute index (clipped to what is still buffered)."""
        with self.lock:
            start = max(start, self.total - self.n, 0)
            end = min(end, self.total)
            if end <= start:
                return np.zeros(0, np.float32), start
            k = end - start
            i0 = (self.w - (self.total - start)) % self.n
            if i0 + k <= self.n:
                return self.buf[i0:i0 + k].copy(), start
            a = self.n - i0
            return np.concatenate([self.buf[i0:], self.buf[:k - a]]), start


def _ema(prev, x, dt, tau):
    a = 1.0 - math.exp(-dt / tau)
    return prev + a * (x - prev)


class PresenceModel:
    """Logistic model over smoothed features; weights fitted by tools/fit_presence.py."""

    def __init__(self, path=PRESENCE_MODEL):
        self.mu = np.zeros(len(FEATURE_NAMES))
        self.sd = np.ones(len(FEATURE_NAMES))
        # hand-set fallback (used until a fitted model exists)
        w = dict(voc_db=0.9, centre=0.5, harm=0.4, voicing=0.9, f0ok=0.5, jitter=0.4, flux=0.3,
                 mod=0.4, voc_rel_db=0.5, tcorr=0.6, low_db=-0.3)
        self.w = np.array([w.get(n, 0.0) for n in FEATURE_NAMES])
        self.b = -1.0
        self.mu = np.array([-30, 0.5, 0.5, 0.5, -6, 0.5, 0.5, 0.3, 2.0, 2.0, -15, 0.5, -20.0])
        self.sd = np.array([10, 0.2, 0.2, 0.2, 5, 0.2, 0.5, 0.3, 1.0, 1.0, 8, 0.2, 8.0])
        self.fitted = False
        try:
            with open(path) as f:
                m = json.load(f)
            if m.get("features") == FEATURE_NAMES:
                self.mu = np.array(m["mu"])
                self.sd = np.array(m["sd"])
                self.w = np.array(m["w"])
                self.b = float(m["b"])
                self.fitted = True
        except FileNotFoundError:
            pass

    def __call__(self, f):
        z = (f - self.mu) / self.sd
        return 1.0 / (1.0 + math.exp(-(float(np.dot(self.w, np.clip(z, -6, 6))) + self.b)))


class VoiceEngine:
    def __init__(self, in_sr, on_frame=None, ring_seconds=30.0, presence_model=None):
        import soxr
        self.in_sr = int(in_sr)
        self.rs = soxr.ResampleStream(self.in_sr, SR, 2, dtype="float32", quality="MQ") \
            if self.in_sr != SR else None
        self.on_frame = on_frame
        self.fe = dsp.VocalFrontEnd()
        self.yin = dsp.Yin()
        self.model = presence_model or PresenceModel()
        self.gate = None          # optional TaggerGate (neural vocal gate), set by the server
        self.pending = np.zeros((0, 2), np.float32)
        self.vbuf = np.zeros(1024, np.float64)      # recent isolated vocal (analysis window)
        self.wbuf = np.zeros(1024, np.float64)      # vowel-path signal (gentler mask)
        self.vowel_model = dsp.VowelModel()
        self.vocal_ring = Ring(int(ring_seconds * SR))
        self.mix_ring = Ring(int(ring_seconds * SR))
        self.pres_ring = Ring(int(ring_seconds * SR / HOP))   # presence per hop, for VAD gating
        self.raw_ring = Ring(int(3.0 * self.in_sr) * 2)       # device-rate stereo (interleaved), for the separator
        self.hops = 0
        self.dt = HOP / SR
        # state
        self.feat_s = None
        self.f0_hist = deque(maxlen=12)
        self.env_hist = deque(maxlen=6)
        self.lev_hist = deque(maxlen=50)
        self.ldb_hist = deque(maxlen=10)
        self.presence = 0.0
        self.p_raw = 0.0
        self.loud_ceiling = -30.0
        self.loud_env = 0.0
        self.vow = np.full(5, 0.2)
        self.cur_vowel = None
        self.below_since = 0.0
        self.last_quiet = 10.0
        self.in_phrase = False
        self.phrase_t0 = None
        self.f0_s = 0.0
        self.prev_ldb = -90.0
        self.syl_cool = 0.0
        self.proc_ms = deque(maxlen=1000)
        self.t_last_arrival = None
        self.n_in = 0

    # ------------------------------------------------------------------ input
    def push(self, block, t_arrival=None):
        """block: [n, 2] float32 at in_sr."""
        t0 = time.perf_counter()
        x = np.asarray(block, np.float32)
        self.raw_ring.write(x.reshape(-1))
        if self.rs is not None:
            x = self.rs.resample_chunk(x)
        self.n_in += len(block)
        self.t_last_arrival = t_arrival if t_arrival is not None else t0
        if len(x) == 0:
            return []
        x = np.concatenate([self.pending, x]) if len(self.pending) else x
        nh = len(x) // HOP
        self.pending = x[nh * HOP:]
        frames = []
        for i in range(nh):
            frames.append(self._hop(x[i * HOP:(i + 1) * HOP], nh - 1 - i))
        self.proc_ms.append((time.perf_counter() - t0) * 1000.0)
        return frames

    # ------------------------------------------------------------------ per hop
    def _hop(self, hop, hops_behind):
        dt = self.dt
        v = self.fe.process_hop(hop)
        st = self.fe.last
        self.vbuf[:-HOP] = self.vbuf[HOP:]
        self.vbuf[-HOP:] = v
        self.wbuf[:-HOP] = self.wbuf[HOP:]
        self.wbuf[-HOP:] = self.fe.vowel_out
        self.vocal_ring.write(v)
        self.mix_ring.write(hop.mean(1))
        self.hops += 1

        f0, ap = self.yin(self.vbuf)
        voicing = 1.0 - ap
        voc_e = float(np.mean(self.vbuf[-480:] ** 2)) + 1e-12
        ldb = 10.0 * math.log10(voc_e)
        f0ok = 1.0 if (voicing > 0.55 and 75.0 <= f0 <= 1000.0) else 0.0
        if f0ok:
            self.f0_hist.append(math.log2(f0))
        elif self.f0_hist and voicing < 0.4:
            self.f0_hist.clear()
        if len(self.f0_hist) >= 4:
            d = np.abs(np.diff(np.array(self.f0_hist))) * 12.0       # semitones per hop
            jitter = float(np.clip(np.median(d), 0, 2.0))
            jitter = min(1.0, math.sqrt(jitter / 0.15)) if jitter > 0 else 0.0
        else:
            jitter = 0.0

        env_db, _ = dsp.spectral_envelope(self.vbuf, f0 if f0ok else 0.0)
        etb = env_db[dsp._TB]
        self.env_hist.append(etb - etb.mean())
        flux = float(np.mean(np.abs(self.env_hist[-1] - self.env_hist[0]))) if len(self.env_hist) > 1 else 0.0
        self.lev_hist.append(10 * math.log10(st["e_voc"] + 1e-12))
        mod = float(np.std(self.lev_hist)) if len(self.lev_hist) > 10 else 0.0
        wenv, _ = dsp.spectral_envelope(self.wbuf, f0 if f0ok else 0.0)
        fmts = dsp.formants_lpc(wenv)
        p, F1, F2, vfeat = self.vowel_model(wenv, fmts)
        e_mix = st["e_mix"]
        feat = np.array([
            10 * math.log10(st["voc_ratio"] + 1e-6),
            st["centre_ratio"], st["harm_ratio"], st["band_ratio"],
            10 * math.log10(st["low_ratio"] + 1e-6),
            voicing, f0ok, jitter, min(flux, 12.0), min(mod, 15.0),
            10 * math.log10((st["e_voc"] + 1e-12) / (e_mix + 1e-12)) if e_mix > 1e-9 else -60.0,
            float(np.max([np.dot(dsp._zn(dsp._detilt(etb)), t) for ts in dsp._TEMPLATES_D.values() for t in ts])),
            10 * math.log10(st["air_ratio"] + 1e-6),
        ])
        silent = e_mix < 1e-9          # digital silence / < -90 dBFS: hard zero
        if self.feat_s is None:
            self.feat_s = feat.copy()
        a = 1.0 - math.exp(-dt / FEAT_TAU)
        self.feat_s += a * (feat - self.feat_s)
        pr = 0.0 if silent else self.model(self.feat_s)
        self.p_raw = pr
        if self.gate is not None:
            pr = self.gate.combine(pr, dt)
        # attack 40 ms, release 250 ms
        self.presence = _ema(self.presence, pr, dt, PRES_ATTACK if pr > self.presence else 0.25)
        pres = self.presence
        self.pres_ring.write(np.array([pres], np.float32))

        # loudness: vocal-signal level with an auto-gain ceiling (decays 1 dB/s), gated by presence
        self.loud_ceiling = max(ldb, self.loud_ceiling - 1.0 * dt)
        self.loud_ceiling = max(self.loud_ceiling, -60.0)
        lnorm = float(np.clip((ldb - (self.loud_ceiling - 36.0)) / 36.0, 0.0, 1.0))
        target = lnorm * min(1.0, pres / 0.6)
        self.loud_env = _ema(self.loud_env, target, dt, 0.01 if target > self.loud_env else 0.12)

        voiced = bool(f0ok and pres > 0.3)
        if voiced:
            self.f0_s = f0 if self.f0_s <= 0 or abs(math.log2(f0 / self.f0_s)) > 0.5 else \
                2 ** _ema(math.log2(self.f0_s), math.log2(f0), dt, 0.02)
        else:
            self.f0_s = 0.0 if voicing < 0.4 else self.f0_s

        # vowels (only meaningful while voiced)
        if voiced:
            self.vow += (1.0 - math.exp(-dt / 0.05)) * (p - self.vow)
        else:
            self.vow += (1.0 - math.exp(-dt / 0.15)) * (0.2 - self.vow)
        vs = self.vow / self.vow.sum()
        k = int(np.argmax(vs))
        if not voiced or vs[k] < 0.34:
            if not voiced:
                self.cur_vowel = None
        else:
            if self.cur_vowel is None or VOWELS[k] == self.cur_vowel:
                self.cur_vowel = VOWELS[k]
            elif vs[k] > vs[VOWELS.index(self.cur_vowel)] + 0.08:
                self.cur_vowel = VOWELS[k]

        # vocal phrase onset / end and syllable onsets
        onset = False
        t_audio = self.hops * dt
        if pres < 0.3:
            self.below_since += dt
            if self.in_phrase and self.below_since > 0.6:
                self.in_phrase = False
        else:
            if self.below_since > 0:
                self.last_quiet = self.below_since      # length of the quiet gap before this rise
                self.below_since = 0.0
            if pres > 0.55 and not self.in_phrase:
                if self.last_quiet > 0.35 or self.phrase_t0 is None:
                    onset = True
                self.in_phrase = True
                self.phrase_t0 = t_audio
        syl = False
        self.syl_cool -= dt
        if pres > 0.4 and ldb - self.prev_ldb > 0 and self.syl_cool <= 0:
            rise = ldb - min(self.ldb_hist) if self.ldb_hist else 0.0
            if rise > 9.0:
                syl = True
                self.syl_cool = 0.12
        self.prev_ldb = ldb
        self.ldb_hist.append(ldb)

        fr = dict(
            hop=self.hops, hops_behind=hops_behind,
            presence=pres, p_raw=pr, loudness=self.loud_env, level_db=ldb,
            f0=self.f0_s if voiced else 0.0, f0_raw=f0, voicing=voicing, voiced=voiced,
            vowels=vs, vowel=self.cur_vowel, F1=F1, F2=F2,
            onset=onset, syllable=syl, in_phrase=self.in_phrase, feat=feat, feat_s=self.feat_s.copy(), vfeat=vfeat,
        )
        if self.on_frame:
            self.on_frame(fr)
        return fr

    def vocal_time(self):
        """Absolute 16 kHz sample index of the newest vocal sample."""
        return self.vocal_ring.total
