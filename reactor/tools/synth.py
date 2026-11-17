"""Synthetic test-track generator with exact ground truth.

Renders a set of genre-style tracks (house/EDM 128, techno with tempo ramp + jump,
DnB 174, dubstep 140 half-time, swung pop 100, swung hip-hop 90, pumping house 122,
silence + track change) and writes for each:
    <name>.wav   48 kHz mono PCM16
    <name>.json  ground truth: beats, downbeats, kick/snare/hat onset times,
                 sections [start, end, label], drops, builds, tempo map

Usage:  python tools/synth.py [outdir]
"""
import json
import math
import os
import sys

import numpy as np
from scipy import signal

SR = 48000
RNG = np.random.default_rng(1234)


# ----------------------------------------------------------------------------- one-shots
def _env(n, tau, attack=0.0015):
    t = np.arange(n) / SR
    e = np.exp(-t / tau)
    a = int(attack * SR)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def mk_kick(click=True):
    n = int(0.42 * SR)
    t = np.arange(n) / SR
    f = 46 + (170 - 46) * np.exp(-t / 0.032)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * _env(n, 0.26, 0.001)
    if click:
        c = RNG.standard_normal(int(0.003 * SR))
        c = signal.sosfilt(signal.butter(2, [1500, 6000], "bandpass", fs=SR, output="sos"), c)
        x[: len(c)] += 0.35 * c * np.linspace(1, 0, len(c))
    return x * 0.9


def mk_snare():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    tone = 0.45 * np.sin(2 * np.pi * 190 * t) * _env(n, 0.05)
    nz = RNG.standard_normal(n)
    nz = signal.sosfilt(signal.butter(2, [1200, 9000], "bandpass", fs=SR, output="sos"), nz)
    return (tone + 0.55 * nz * _env(n, 0.11)) * 0.8


def mk_clap():
    n = int(0.35 * SR)
    nz = RNG.standard_normal(n)
    nz = signal.sosfilt(signal.butter(2, [900, 6000], "bandpass", fs=SR, output="sos"), nz)
    e = np.zeros(n)
    for k, d in enumerate([0.0, 0.009, 0.018]):
        i = int(d * SR)
        e[i:] += _env(n - i, 0.007 if k < 2 else 0.13, 0.0005) * (0.8 if k < 2 else 1.0)
    return nz * e * 0.7


def mk_hat(open_=False):
    n = int((0.35 if open_ else 0.08) * SR)
    nz = RNG.standard_normal(n)
    nz = signal.sosfilt(signal.butter(4, 7500, "highpass", fs=SR, output="sos"), nz)
    return nz * _env(n, 0.18 if open_ else 0.022, 0.0005) * 0.35


def mk_crash():
    n = int(2.0 * SR)
    nz = RNG.standard_normal(n)
    nz = signal.sosfilt(signal.butter(2, 3500, "highpass", fs=SR, output="sos"), nz)
    return nz * _env(n, 0.7, 0.001) * 0.3


def mk_pluck(freq):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * freq * h * t) / h for h in (1, 2, 3, 4))
    return x * _env(n, 0.12, 0.003) * 0.25


SAMPLES = None


def samples():
    global SAMPLES
    if SAMPLES is None:
        SAMPLES = dict(kick=mk_kick(), snare=mk_snare(), clap=mk_clap(), hat=mk_hat(False),
                       ohat=mk_hat(True), crash=mk_crash())
    return SAMPLES


def place(buf, s, t, gain=1.0):
    i = int(round(t * SR))
    if i >= len(buf) or i < 0:
        return
    m = min(len(s), len(buf) - i)
    buf[i:i + m] += gain * s[:m]


# ----------------------------------------------------------------------------- timing
def beat_grid(bpm_per_bar, start=0.0):
    """bpm_per_bar: list of (bpm_start, bpm_end) per bar (4 beats). Returns beat times
    (len = 4*bars + 1, the last one is the end)."""
    times = [start]
    for (b0, b1) in bpm_per_bar:
        for k in range(4):
            bpm = b0 + (b1 - b0) * (k / 4.0)
            times.append(times[-1] + 60.0 / bpm)
    return np.array(times)


def step_time(beats, bar, step, swing=0.5):
    """16 steps per bar. swing applies to odd 8ths (steps 2,6,10,14) when swing8, or odd
    16ths when given as ('16', s)."""
    b = bar * 4 + step // 4
    sub = step % 4
    frac = sub / 4.0
    if isinstance(swing, tuple):  # 16th swing
        s = swing[1]
        frac = {0: 0.0, 1: s * 0.5, 2: 0.5, 3: 0.5 + s * 0.5}[sub]
    elif swing != 0.5:
        frac = {0: 0.0, 1: swing * 0.5, 2: swing, 3: swing + (1 - swing) * 0.5}[sub]
    return beats[b] + frac * (beats[b + 1] - beats[b])


NOTES = {"A1": 55.0, "F1": 43.65, "C2": 65.41, "G1": 49.0, "D2": 73.42, "E1": 41.2, "B1": 61.74}
PROG = ["A1", "F1", "C2", "G1"]


# ----------------------------------------------------------------------------- track builder
class Track:
    def __init__(self, name, sections, swing=0.5, master_db=-1.0, sr=SR, tail=2.0, pre=0.0):
        """sections: list of dicts with keys bars, label, bpm (float or (a,b)), and element
        flags. Label is the ground-truth structure label."""
        self.name, self.sections, self.swing, self.master_db = name, sections, swing, master_db
        self.tail, self.pre = tail, pre

    def render(self):
        S = samples()
        # tempo map
        bpb = []
        sec_bar = []
        for s in self.sections:
            bpm = s["bpm"]
            b0, b1 = (bpm, bpm) if not isinstance(bpm, tuple) else bpm
            for k in range(s["bars"]):
                if s.get("gap"):
                    pass
                a = b0 + (b1 - b0) * k / s["bars"]
                c = b0 + (b1 - b0) * (k + 1) / s["bars"]
                bpb.append((a, c))
                sec_bar.append(s)
        # silence gaps between sections (track change): insert by shifting a second grid
        beats_all = []
        bar_start_secidx = []
        t = self.pre
        idx = 0
        segs = []
        for si, s in enumerate(self.sections):
            if s.get("silence_before"):
                t += s["silence_before"]
            g = beat_grid(bpb[idx:idx + s["bars"]], start=t)
            segs.append(g)
            t = g[-1]
            idx += s["bars"]
        total = t + self.tail
        n = int(total * SR)
        drums = np.zeros(n)
        music = np.zeros(n)
        gt = dict(name=self.name, sr=SR, beats=[], downbeats=[], kick=[], snare=[], hat=[],
                  sections=[], drops=[], builds=[], tempo=[], track_changes=[])
        for si, (s, g) in enumerate(zip(self.sections, segs)):
            bars = s["bars"]
            sw = s.get("swing", self.swing)
            lvl = 10 ** (s.get("gain_db", 0.0) / 20)
            gt["sections"].append([float(g[0]), float(g[-1]), s["label"]])
            if s["label"] == "drop":
                gt["drops"].append(float(g[0]))
            if s["label"] == "build":
                gt["builds"].append([float(g[0]), float(g[-1])])
            if s.get("silence_before") and si > 0:
                gt["track_changes"].append(float(g[0]))
            for b in range(bars):
                gt["downbeats"].append(float(g[b * 4]))
                for k in range(4):
                    gt["beats"].append(float(g[b * 4 + k]))
                gt["tempo"].append([float(g[b * 4]), 240.0 / (g[b * 4 + 4] - g[b * 4])])
            beats = g
            bass_on = np.zeros(n, bool)
            for b in range(bars):
                if s.get("gap_last_bar") and b == bars - 1:
                    continue
                kpat = s.get("kick")
                if callable(kpat):
                    kpat = kpat(b)
                for st in (kpat or []):
                    tt = step_time(beats, b, st, sw)
                    place(drums, S["kick"], tt, s.get("kick_gain", 1.0) * lvl)
                    gt["kick"].append(tt)
                spat = s.get("snare")
                if callable(spat):
                    spat = spat(b)
                for st in (spat or []):
                    st_ = st
                    if isinstance(st, float):  # fractional step for 32nds
                        b_ = b * 4 + int(st // 4)
                        tt = beats[b_] + (st % 4) / 4.0 * (beats[b_ + 1] - beats[b_])
                    else:
                        tt = step_time(beats, b, st_, sw)
                    g_ = s.get("snare_gain", 0.9)
                    if callable(g_):
                        g_ = g_(b)
                    place(drums, S[s.get("snare_kind", "clap")], tt, g_ * lvl)
                    gt["snare"].append(tt)
                for st in (s.get("hat") or []):
                    tt = step_time(beats, b, st, sw)
                    place(drums, S["hat"], tt, s.get("hat_gain", 0.6) * lvl)
                    gt["hat"].append(tt)
                for st in (s.get("ohat") or []):
                    tt = step_time(beats, b, st, sw)
                    place(drums, S["ohat"], tt, 0.5 * lvl)
                    gt["hat"].append(tt)
                if s.get("crash_every") and b % s["crash_every"] == 0:
                    place(drums, S["crash"], beats[b * 4], 0.8 * lvl)
                if s.get("pluck"):
                    for st in range(0, 16, 2):
                        f = [440, 523, 659, 587, 494, 659, 392, 523][(b * 8 + st // 2) % 8]
                        place(music, mk_pluck(f), step_time(beats, b, st, sw), 0.9 * lvl)
            i0, i1 = int(g[0] * SR), int(g[-1] * SR)
            seg_n = i1 - i0
            tseg = np.arange(seg_n) / SR + g[0]
            # bar index per sample
            bar_idx = np.clip(np.searchsorted(g[::4], tseg, side="right") - 1, 0, bars - 1)
            beat_idx = np.clip(np.searchsorted(g, tseg, side="right") - 1, 0, len(g) - 2)
            t_since_beat = tseg - g[beat_idx]
            if s.get("bass"):
                notes = np.array([NOTES[PROG[(b // s.get("chord_bars", 1)) % 4]] for b in range(bars)])
                f = notes[bar_idx]
                ph = 2 * np.pi * np.cumsum(f) / SR
                saw = 2 * ((ph / (2 * np.pi)) % 1.0) - 1
                x = 0.5 * np.sin(ph) + 0.35 * saw
                if s.get("wobble"):
                    # LFO filter-ish wobble: amplitude modulation at 1/8 notes
                    bl = 60.0 / s["bpm"] if not isinstance(s["bpm"], tuple) else 60.0 / s["bpm"][0]
                    x = x * (0.55 + 0.45 * np.sin(2 * np.pi * tseg / (bl / 2)))
                x = signal.sosfilt(signal.butter(2, s.get("bass_lp", 500), "lowpass", fs=SR, output="sos"), x)
                if s.get("bass_hp"):  # low-end removal (build)
                    x = signal.sosfilt(signal.butter(4, s["bass_hp"], "highpass", fs=SR, output="sos"), x)
                pump = s.get("pump", 0.0)
                if pump:
                    x = x * (1 - pump * np.exp(-t_since_beat / 0.11))
                music[i0:i1] += x * s.get("bass_gain", 0.6) * lvl
            if s.get("rollbass"):
                # psytrance rolling bass: a short plucked note on 16ths 2,3,4 of every beat
                note = NOTES[s.get("roll_note", "E1")] * 1.0
                nlen = int(0.085 * SR)
                tt = np.arange(nlen) / SR
                ph = 2 * np.pi * note * tt
                saw = 2 * ((note * tt) % 1.0) - 1
                pl = (0.7 * np.sin(ph) + 0.3 * saw) * np.exp(-tt / 0.05)
                pl[:int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
                pl = signal.sosfilt(signal.butter(2, 900, "lowpass", fs=SR, output="sos"), pl)
                for b in range(bars):
                    for st in range(16):
                        if st % 4 == 0:
                            continue
                        place(music, pl, step_time(beats, b, st, sw), s.get("bass_gain", 0.55) * lvl)
            if s.get("acid"):
                # 303-style acid line: 16th saw notes through a sweeping resonant band-pass
                for b in range(bars):
                    for st in range(16):
                        if (b * 16 + st) % 3 == 2:
                            continue
                        f = [110, 110, 220, 165, 110, 130.8, 220, 146.8][(b * 16 + st) % 8]
                        nlen = int(0.09 * SR)
                        tt = np.arange(nlen) / SR
                        saw = 2 * ((f * tt) % 1.0) - 1
                        prog = (b + st / 16) / bars
                        fc = 500 + 2500 * (0.5 + 0.5 * math.sin(2 * math.pi * prog * 2))
                        bq, aq = signal.iirpeak(fc, 6, fs=SR)
                        y = signal.lfilter(bq, aq, saw) * np.exp(-tt / 0.06) * 0.6
                        place(music, y, step_time(beats, b, st, sw), s.get("acid_gain", 0.5) * lvl)
            if s.get("filter_synth"):
                # techno filter build: saw chord whose low-pass cutoff rises over the section
                roots = np.array([NOTES[PROG[(b // 2) % 4]] * 4 for b in range(bars)])
                f0 = roots[bar_idx]
                xx = np.zeros(seg_n)
                for mult in (1.0, 1.5, 2.0):
                    ph = 2 * np.pi * np.cumsum(f0 * mult) / SR
                    xx += 2 * ((ph / (2 * np.pi)) % 1.0) - 1
                out = np.zeros(seg_n)
                zi = None
                Bk = 1024
                lo, hi = s.get("filter_from", 300), s.get("filter_to", 9000)
                for k in range(0, seg_n, Bk):
                    fc = lo * (hi / lo) ** (k / seg_n)
                    sos = signal.butter(2, min(fc, 20000), "lowpass", fs=SR, output="sos")
                    if zi is None:
                        zi = np.zeros((sos.shape[0], 2))
                    out[k:k + Bk], zi = signal.sosfilt(sos, xx[k:k + Bk], zi=zi)
                music[i0:i1] += out * 0.06 * lvl
            if s.get("pad"):
                roots = np.array([NOTES[PROG[(b // s.get("chord_bars", 1)) % 4]] * 4 for b in range(bars)])
                f0 = roots[bar_idx]
                x = np.zeros(seg_n)
                for mult in (1.0, 1.26, 1.5, 2.0):
                    for det in (0.997, 1.003):
                        ph = 2 * np.pi * np.cumsum(f0 * mult * det) / SR
                        x += 2 * ((ph / (2 * np.pi)) % 1.0) - 1
                x = signal.sosfilt(signal.butter(2, s.get("pad_lp", 1800), "lowpass", fs=SR, output="sos"), x)
                t_since_bar = tseg - g[::4][bar_idx]
                x *= 1 - np.exp(-t_since_bar / 0.06)
                pump = s.get("pad_pump", 0.0)
                if pump:
                    x = x * (1 - pump * np.exp(-t_since_beat / 0.13))
                music[i0:i1] += x * 0.05 * s.get("pad_gain", 1.0) * lvl
            if s.get("riser"):
                nz = RNG.standard_normal(seg_n)
                out = np.zeros(seg_n)
                zi = None
                B = 1024
                for k in range(0, seg_n, B):
                    p = k / seg_n
                    fc = 300 * (9000 / 300) ** p
                    sos = signal.butter(2, [fc * 0.6, min(fc * 1.6, 20000)], "bandpass", fs=SR, output="sos")
                    if zi is None:
                        zi = np.zeros((sos.shape[0], 2))
                    out[k:k + B], zi = signal.sosfilt(sos, nz[k:k + B], zi=zi)
                amp = 10 ** ((-30 + 24 * (np.arange(seg_n) / seg_n)) / 20)
                music[i0:i1] += out * amp * 2.0 * lvl
            if s.get("gap_last_bar"):
                gi = int(g[(bars - 1) * 4] * SR)
                fade = np.linspace(1, 0.05, i1 - gi)
                music[gi:i1] *= fade
        x = drums + music
        peak = np.max(np.abs(x)) + 1e-9
        x = x / peak * 10 ** (self.master_db / 20)
        x += RNG.standard_normal(len(x)) * 1e-5  # tiny noise floor
        gt["kick"] = sorted(gt["kick"])
        gt["snare"] = sorted(gt["snare"])
        gt["hat"] = sorted(gt["hat"])
        gt["duration"] = len(x) / SR
        return x.astype(np.float32), gt


FOUR = [0, 4, 8, 12]
BACK = [4, 12]
H8 = [2, 6, 10, 14]
H16 = list(range(16))


def roll(b):  # 16-bar snare roll: 4 bars quarters, 4 bars 8ths, 4 bars 16ths, 3 bars 32nds
    if b < 4:
        return [0, 4, 8, 12]
    if b < 8:
        return list(range(0, 16, 2))
    if b < 12:
        return list(range(16))
    return [i * 0.5 for i in range(32)]


def roll8(b):
    if b < 2:
        return [0, 4, 8, 12]
    if b < 4:
        return list(range(0, 16, 2))
    if b < 6:
        return list(range(16))
    return [i * 0.5 for i in range(32)]


def tracks():
    T = []
    # 1. full EDM arrangement 128
    T.append(Track("edm128_full", [
        dict(bars=16, label="intro", bpm=128, kick=FOUR, hat=H8, gain_db=-10),
        dict(bars=16, label="normal", bpm=128, kick=FOUR, snare=BACK, hat=H8, ohat=[2, 6, 10, 14], bass=1, pump=0.8,
             pad=1, crash_every=8),
        dict(bars=8, label="breakdown", bpm=128, pad=1, pluck=1, pad_gain=1.3),
        dict(bars=16, label="build", bpm=128, kick=lambda b: FOUR if b < 12 else [], snare=roll,
             snare_kind="snare", snare_gain=lambda b: 0.35 + 0.5 * b / 15, riser=1, bass=1, bass_hp=350, pad=1,
             gap_last_bar=1),
        dict(bars=16, label="drop", bpm=128, kick=FOUR, snare=BACK, hat=H16, bass=1, pump=0.85, pad=1, crash_every=8,
             bass_gain=0.8),
        dict(bars=8, label="normal", bpm=128, kick=FOUR, hat=H8),
    ]))
    # 2. techno with tempo ramp and an abrupt tempo jump
    T.append(Track("techno_tempo", [
        dict(bars=24, label="normal", bpm=124, kick=FOUR, hat=H8, ohat=[2, 6, 10, 14], bass=1, pump=0.6),
        dict(bars=8, label="normal", bpm=(124, 132), kick=FOUR, hat=H8, ohat=[2, 6, 10, 14], bass=1, pump=0.6),
        dict(bars=16, label="normal", bpm=132, kick=FOUR, snare=BACK, hat=H16, bass=1, pump=0.6, pad=1),
        dict(bars=16, label="normal", bpm=138, kick=FOUR, snare=BACK, hat=H8, bass=1, pump=0.6),
    ]))
    # 3. drum & bass 174
    dnb_k = [0, 10]
    T.append(Track("dnb174", [
        dict(bars=8, label="intro", bpm=174, hat=H8, pad=1, chord_bars=2),
        dict(bars=32, label="normal", bpm=174, kick=dnb_k, snare=BACK, snare_kind="snare", hat=H16, hat_gain=0.4,
             bass=1, bass_lp=300, pad=1, chord_bars=2, crash_every=8),
        dict(bars=8, label="breakdown", bpm=174, kick=[0], snare=[8], snare_kind="snare", pad=1, chord_bars=2),
        dict(bars=8, label="build", bpm=174, snare=roll8, snare_kind="snare", riser=1, pad=1, chord_bars=2,
             gap_last_bar=1),
        dict(bars=16, label="drop", bpm=174, kick=dnb_k, snare=BACK, snare_kind="snare", hat=H16, hat_gain=0.4,
             bass=1, bass_lp=300, bass_gain=0.8, crash_every=8),
    ]))
    # 4. dubstep 140 half-time
    T.append(Track("dubstep140", [
        dict(bars=8, label="intro", bpm=140, hat=H8, pad=1, chord_bars=2),
        dict(bars=8, label="build", bpm=140, snare=roll8, snare_kind="snare", riser=1, pad=1, chord_bars=2,
             kick=lambda b: FOUR if b < 4 else [], gap_last_bar=1),
        dict(bars=16, label="drop", bpm=140, kick=[0, 7], snare=[8], snare_kind="snare", hat=H8, bass=1, wobble=1,
             bass_gain=0.9, crash_every=8, chord_bars=2),
        dict(bars=8, label="breakdown", bpm=140, pad=1, pluck=1, chord_bars=2),
        dict(bars=16, label="drop", bpm=140, kick=[0, 7], snare=[8], snare_kind="snare", hat=H8, bass=1, wobble=1,
             bass_gain=0.9, crash_every=8, chord_bars=2),
    ]))
    # 5. swung pop 100
    T.append(Track("pop100_swing", [
        dict(bars=16, label="intro", bpm=100, kick=[0, 8], snare=BACK, snare_kind="snare", hat=H8[:0] + [0, 2, 4, 6, 8, 10, 12, 14],
             gain_db=-8, pad=1, chord_bars=2),
        dict(bars=16, label="normal", bpm=100, kick=[0, 6, 8], snare=BACK, hat=[0, 2, 4, 6, 8, 10, 12, 14], bass=1, pad=1,
             crash_every=8, chord_bars=2),
        dict(bars=8, label="normal", bpm=100, kick=[0, 8], snare=BACK, snare_kind="snare", hat=[0, 2, 4, 6, 8, 10, 12, 14],
             gain_db=-6, pad=1, chord_bars=2),
        dict(bars=16, label="normal", bpm=100, kick=[0, 6, 8], snare=BACK, hat=[0, 2, 4, 6, 8, 10, 12, 14], bass=1, pad=1,
             crash_every=8, chord_bars=2),
    ], swing=0.62))
    # 6. swung hip-hop 90, quiet master (-22 dBFS peak) for auto-gain
    T.append(Track("hiphop90_quiet", [
        dict(bars=32, label="normal", bpm=90, kick=[0, 3, 7, 10], snare=BACK, snare_kind="snare", hat=H16, hat_gain=0.4,
             bass=1, pad=1, chord_bars=2, swing=("16", 0.6)),
    ], master_db=-22))
    # 7. pumping house 122 with half-time breakdown
    T.append(Track("house122_pump", [
        dict(bars=16, label="normal", bpm=122, kick=FOUR, snare=BACK, hat=H8, bass=1, pump=0.9, pad=1, pad_pump=0.9),
        dict(bars=8, label="breakdown", bpm=122, pad=1, pad_pump=0.9, pad_gain=1.4),
        dict(bars=8, label="breakdown", bpm=122, kick=[0], snare=[8], pad=1, pad_pump=0.9),
        dict(bars=8, label="build", bpm=122, snare=roll8, snare_kind="snare", riser=1, pad=1, bass=1, bass_hp=350,
             gap_last_bar=1),
        dict(bars=16, label="drop", bpm=122, kick=FOUR, snare=BACK, hat=H16, bass=1, pump=0.9, pad=1, pad_pump=0.9,
             crash_every=8),
    ]))
    # 9. psytrance 145: kick on every beat + rolling 16th bass (kick-bass-bass-bass)
    T.append(Track("psy145", [
        dict(bars=16, label="intro", bpm=145, kick=FOUR, rollbass=1, hat=H8, gain_db=-4),
        dict(bars=32, label="normal", bpm=145, kick=FOUR, rollbass=1, hat=H8, ohat=[2, 6, 10, 14], acid=1,
             snare=lambda b: BACK if b >= 16 else [], crash_every=8),
        dict(bars=16, label="breakdown", bpm=145, acid=1, pad=1, chord_bars=2, acid_gain=0.6),
        dict(bars=8, label="build", bpm=145, snare=roll8, snare_kind="snare", riser=1, acid=1, gap_last_bar=1),
        dict(bars=32, label="drop", bpm=145, kick=FOUR, rollbass=1, hat=H16, hat_gain=0.4, acid=1, crash_every=8,
             snare=BACK),
    ]))
    # 10. techno 130: layer build-up, kick-out breakdown, filter build, kick return
    T.append(Track("techno130", [
        dict(bars=16, label="intro", bpm=130, kick=FOUR, hat=[2, 6, 10, 14]),
        dict(bars=16, label="normal", bpm=130, kick=FOUR, hat=[2, 6, 10, 14], bass=1, bass_lp=200, pump=0.7),
        dict(bars=16, label="normal", bpm=130, kick=FOUR, hat=H16, hat_gain=0.35, ohat=[2, 6, 10, 14], bass=1,
             bass_lp=200, pump=0.7, snare=BACK),
        dict(bars=16, label="breakdown", bpm=130, hat=[2, 6, 10, 14], pad=1, chord_bars=2),
        dict(bars=16, label="build", bpm=130, hat=H16, hat_gain=0.35, filter_synth=1),
        dict(bars=32, label="drop", bpm=130, kick=FOUR, hat=H16, hat_gain=0.35, ohat=[2, 6, 10, 14], bass=1,
             bass_lp=200, pump=0.7, snare=BACK, filter_synth=1, filter_from=9000, filter_to=9000),
    ]))
    # 8. silence + track change
    T.append(Track("trackchange", [
        dict(bars=16, label="normal", bpm=126, kick=FOUR, snare=BACK, hat=H8, bass=1, pump=0.7, pad=1),
        dict(bars=16, label="normal", bpm=96, kick=[0, 6, 8], snare=BACK, hat=[0, 2, 4, 6, 8, 10, 12, 14], bass=1,
             pad=1, chord_bars=2, silence_before=3.0),
    ]))
    return T


def crossfade_track():
    """DJ-style 16-bar crossfade from a 128 BPM techno groove into a 145 BPM psy groove."""
    A = Track("xa", [dict(bars=40, label="normal", bpm=128, kick=FOUR, hat=[2, 6, 10, 14], bass=1, bass_lp=200,
                          pump=0.7, snare=BACK)], tail=0.0)
    B = Track("xb", [dict(bars=48, label="normal", bpm=145, kick=FOUR, rollbass=1, hat=H8, acid=1)], tail=2.0)
    xa, ga = A.render()
    xb, gb = B.render()
    xf = 16 * 4 * 60 / 128.0
    off = len(xa) / SR - xf
    n = int(off * SR) + len(xb)
    y = np.zeros(n, np.float32)
    fa = np.ones(len(xa), np.float32)
    k0 = int(off * SR)
    fa[k0:] = np.linspace(1, 0, len(xa) - k0)
    y[:len(xa)] += xa * fa
    fb = np.ones(len(xb), np.float32)
    fb[:len(xa) - k0] = np.linspace(0, 1, len(xa) - k0)
    y[k0:k0 + len(xb)] += xb * fb
    mid = off + xf / 2
    gt = dict(name="crossfade128_145", sr=SR, duration=n / SR, crossfades=[[off, off + xf]], track_changes=[mid])
    for k in ("beats", "downbeats", "kick", "snare", "hat"):
        gt[k] = sorted([t for t in ga[k] if t < mid] + [t + off for t in gb[k] if t + off >= mid])
    gt["sections"] = [[0.0, off, "normal"], [off, off + xf, "normal"], [off + xf, n / SR, "normal"]]
    gt["drops"], gt["builds"] = [], []
    y = y / (np.abs(y).max() + 1e-9) * 0.89
    return y, gt


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "testdata", "synthetic")
    os.makedirs(out, exist_ok=True)
    import soundfile as sf
    items = [(tr.name, tr.render) for tr in tracks()] + [("crossfade128_145", crossfade_track)]
    for name, fn in items:
        x, gt = fn()
        for k in ("kick", "snare", "hat"):  # de-duplicate simultaneous hits (hat + open hat)
            v = sorted(gt[k])
            gt[k] = [t for i, t in enumerate(v) if i == 0 or t - v[i - 1] > 0.005]
        tr = type("T", (), {"name": name})
        sf.write(os.path.join(out, tr.name + ".wav"), x, SR, subtype="PCM_16")
        with open(os.path.join(out, tr.name + ".json"), "w") as f:
            json.dump(gt, f)
        print(f"{tr.name:18s} {gt['duration']:6.1f}s beats={len(gt['beats'])} kicks={len(gt['kick'])} "
              f"snares={len(gt['snare'])} hats={len(gt['hat'])}")


if __name__ == "__main__":
    main()
