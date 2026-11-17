"""Synthetic test material with exact ground truth (all generated here, no copyright).

  * sung vowels: glottal source + cascade formant filter, Hillenbrand (1995) men/women/child
    formant means (a different source than the classifier's reference table), pitches
    100-650 Hz, vibrato, jitter, breath noise.
  * instrumental beds: techno 130 and psytrance 145 (kick, rolling/offbeat bass, hats, claps,
    centred saw/acid leads and wide supersaw pads as hard negatives for vocal presence).

Functions are imported by tools/make_testdata.py and tools/evaluate.py.
"""
from __future__ import annotations

import math

import numpy as np
from scipy import signal

SR = 44100

# Hillenbrand et al. 1995 means (F1, F2, F3) Hz.  E uses /e/ ("say") and /ɛ/ ("bed").
HILLENBRAND = {
    "men":   {"A": (768, 1333, 2522), "E": (476, 2089, 2691), "Eh": (580, 1799, 2605),
              "I": (342, 2322, 3000), "O": (497, 910, 2459), "U": (378, 997, 2343)},
    "women": {"A": (936, 1551, 2815), "E": (536, 2530, 3047), "Eh": (731, 2058, 2979),
              "I": (437, 2761, 3372), "O": (555, 1035, 2828), "U": (459, 1105, 2735)},
    "child": {"A": (1002, 1688, 2950), "E": (564, 2656, 3323), "Eh": (749, 2267, 3310),
              "I": (452, 3081, 3702), "O": (597, 1137, 2987), "U": (494, 1345, 2988)},
}


def glottal(f0_track, sr=SR, rng=None, oq=0.6):
    """Band-limited-ish glottal flow derivative from a time-varying f0 (Rosenberg-like)."""
    rng = rng or np.random.default_rng(0)
    ph = np.cumsum(f0_track / sr)
    frac = ph - np.floor(ph)
    # Rosenberg pulse derivative
    t = frac / oq
    g = np.where(frac < oq, 0.5 * (1 - np.cos(np.pi * t)) * (t < 1), 0.0)
    dg = np.diff(g, prepend=g[0])
    b, a = signal.butter(2, min(0.95, 7000 / (sr / 2)))
    dg = signal.lfilter(b, a, dg)
    noise = rng.standard_normal(len(f0_track)) * 0.02 * np.abs(dg).mean() * 10
    return dg + noise * g


def formant_filter(x, formants, sr=SR, bws=None):
    y = x
    fl = list(formants) + [3500 if formants[-1] < 3300 else formants[-1] + 600]
    for i, f in enumerate(fl):
        bw = (bws[i] if bws else 50 + 0.07 * f)
        r = math.exp(-math.pi * bw / sr)
        th = 2 * math.pi * f / sr
        a = [1, -2 * r * math.cos(th), r * r]
        b = [1 - r]  # roughly unity peak scaling
        y = signal.lfilter([sum(a)], a, y)
    return y


def sung_vowel(vowel, f0, dur, speaker="women", sr=SR, rng=None, vibrato=True):
    rng = rng or np.random.default_rng(int(f0 * 7) + hash(vowel) % 97)
    n = int(dur * sr)
    t = np.arange(n) / sr
    vib = (0.35 * np.sin(2 * np.pi * 5.5 * t + rng.uniform(0, 6))) if vibrato else 0.0  # semitones
    jit = np.cumsum(rng.standard_normal(n)) / math.sqrt(sr) * 0.6
    jit -= np.linspace(jit[0], jit[-1], n)
    f0t = f0 * 2 ** ((vib + jit * 0.3) / 12)
    src = glottal(f0t, sr, rng)
    y = formant_filter(src, HILLENBRAND[speaker][vowel], sr)
    env = np.minimum(1, t / 0.06) * np.minimum(1, (dur - t) / 0.08)
    y = y * env
    return (y / (np.abs(y).max() + 1e-9) * 0.5).astype(np.float32)


# ----------------------------------------------------------------------------- beds
def _env(n, tau, sr=SR, att=0.002):
    t = np.arange(n) / sr
    e = np.exp(-t / tau)
    k = int(att * sr)
    if k:
        e[:k] *= np.linspace(0, 1, k)
    return e


def kick(sr=SR):
    n = int(0.35 * sr)
    t = np.arange(n) / sr
    f = 48 + 140 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / sr) * _env(n, 0.22, sr)


def hat(rng, sr=SR, tau=0.03):
    n = int(0.12 * sr)
    x = rng.standard_normal(n)
    b, a = signal.butter(2, 7000 / (sr / 2), "high")
    return signal.lfilter(b, a, x) * _env(n, tau, sr, 0.0005) * 0.3


def clap(rng, sr=SR):
    n = int(0.2 * sr)
    x = rng.standard_normal(n)
    b, a = signal.butter(2, [900 / (sr / 2), 3000 / (sr / 2)], "band")
    e = _env(n, 0.06, sr)
    for d in (0.0, 0.011, 0.022):
        k = int(d * sr)
        e[k:k + 80] += 1.0
    return signal.lfilter(b, a, x) * e * 0.4


def saw(f, n, sr=SR, detune=0.0, rng=None):
    t = np.arange(n) / sr
    ph = (f * (1 + detune)) * t + (rng.uniform() if rng is not None else 0)
    return 2 * (ph - np.floor(ph + 0.5))


def bed(style="psy", bpm=145, dur=30.0, seed=0, lead=True, pads=True):
    """Stereo instrumental bed [n, 2] float32 at 44.1 kHz."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    L = np.zeros(n)
    R = np.zeros(n)
    beat = 60.0 / bpm
    k = kick()
    nb = int(dur / beat)
    root = rng.choice([41.2, 43.65, 46.25, 49.0])        # E1..G1
    for i in range(nb):
        s = int(i * beat * SR)
        e = min(n, s + len(k))
        L[s:e] += 0.9 * k[:e - s]
        R[s:e] += 0.9 * k[:e - s]
        # hats on the offbeat (+ 16ths for psy)
        for j in ((2,) if style == "techno" else (1, 2, 3)):
            hs = s + int(j * beat / 4 * SR)
            h = hat(rng, tau=0.05 if j == 2 else 0.02)
            e2 = min(n, hs + len(h))
            if hs < n:
                pan = 0.5 + 0.3 * (j - 2)
                L[hs:e2] += h[:e2 - hs] * (1 - pan) * 1.4
                R[hs:e2] += h[:e2 - hs] * pan * 1.4
        if i % 2 == 1 and style == "techno":
            c = clap(rng)
            e3 = min(n, s + len(c))
            L[s:e3] += c[:e3 - s]
            R[s:e3] += c[:e3 - s]
        # bass: psy = rolling 3 notes per beat (16ths 2,3,4); techno = offbeat
        steps = (1, 2, 3) if style == "psy" else (2,)
        for j in steps:
            bs = s + int(j * beat / 4 * SR)
            bl = int(beat / 4 * SR * 0.9)
            if bs + bl > n:
                continue
            f = root * (2 if (style == "psy" and rng.uniform() < 0.1) else 1)
            x = saw(f, bl)
            b_, a_ = signal.butter(2, 300 / (SR / 2))
            x = signal.lfilter(b_, a_, x) * _env(bl, 0.07)
            L[bs:bs + bl] += 0.5 * x
            R[bs:bs + bl] += 0.5 * x
    t = np.arange(n) / SR
    if lead:
        # centred acid / saw lead, 16th notes on a scale: the hard negative for vocal presence
        scale = np.array([0, 3, 5, 7, 10, 12, 15]) + 36 + rng.integers(0, 5)
        step = beat / 4
        cut = 600 + 2200 * (0.5 + 0.5 * np.sin(2 * np.pi * t / (beat * 16)))
        lead_sig = np.zeros(n)
        for i in range(int(dur / step)):
            if rng.uniform() < 0.35:
                continue
            s = int(i * step * SR)
            ln = int(step * SR * 0.85)
            if s + ln > n:
                break
            f = 440 * 2 ** ((rng.choice(scale) - 57) / 12) * 2
            x = saw(f, ln) * _env(ln, 0.09)
            lead_sig[s:s + ln] += x
        # time-varying low-pass (block-wise)
        out = np.zeros(n)
        B = 2048
        zi = np.zeros(4)
        for s in range(0, n, B):
            fc = min(0.45, cut[s] / (SR / 2))
            b_, a_ = signal.butter(4, fc)
            if s == 0:
                zi = signal.lfilter_zi(b_, a_) * 0
            out[s:s + B], zi = signal.lfilter(b_, a_, lead_sig[s:s + B], zi=zi)
        mask = (np.floor(t / (beat * 32)) % 2) == 1     # lead plays in alternate 8-bar blocks
        L += 0.22 * out * mask
        R += 0.22 * out * mask
    if pads:
        # wide detuned supersaw pad chord (sustained, harmonic, stereo)
        chord = [root * 8, root * 8 * 1.189, root * 8 * 1.498]
        pl = np.zeros(n)
        pr = np.zeros(n)
        for f in chord:
            for d in (-0.011, -0.004, 0.004, 0.011):
                x = saw(f, n, detune=d, rng=rng)
                if d < 0:
                    pl += x
                else:
                    pr += x
        b_, a_ = signal.butter(2, 2500 / (SR / 2))
        pm = (np.floor(t / (beat * 32) + 0.5) % 2) == 1
        swell = 0.5 - 0.5 * np.cos(2 * np.pi * (t % (beat * 32)) / (beat * 32))
        L += 0.025 * signal.lfilter(b_, a_, pl) * pm * swell
        R += 0.025 * signal.lfilter(b_, a_, pr) * pm * swell
    y = np.stack([L, R], 1)
    y /= np.abs(y).max() + 1e-9
    return (0.8 * y).astype(np.float32)
