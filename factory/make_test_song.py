"""Synthesise a test techno track from scratch (no samples, nobody's music) with a known structure, for the music study.
   .venv\\Scripts\\python make_test_song.py [out.wav]
Structure (bars, 128 bpm): groove 16 | break 8 | build 8 (riser + snare roll) | DROP 16 | short break 2 | groove 12 |
break 8 | build 8 | DROP 16 | groove 8 (outro)  -> 102 bars, ~191 s. Writes a 16-bit mono WAV + the truth as JSON next to it.
"""
import json, sys, wave
from pathlib import Path
import numpy as np

SR, BPM = 44100, 128.0
BEAT = 60.0 / BPM
PLAN = [("groove", 16), ("break", 8), ("build", 8), ("drop", 16), ("shortbreak", 2), ("groove", 12),
        ("break", 8), ("build", 8), ("drop", 16), ("outro", 8)]
rng = np.random.default_rng(7)
bars = sum(n for _, n in PLAN)
N = int(bars * 4 * BEAT * SR) + SR
out = np.zeros(N)


def add(sig, t0, gain=1.0):
    i = int(t0 * SR)
    j = min(N, i + len(sig))
    if i < N:
        out[i:j] += sig[: j - i] * gain


def kick():
    t = np.arange(int(.35 * SR)) / SR
    f = 45 + 75 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def noise_burst(dur, decay, hp=True):
    n = rng.standard_normal(int(dur * SR))
    if hp:
        n = np.diff(n, prepend=0)
    t = np.arange(len(n)) / SR
    return n * np.exp(-t * decay)


def tone(freq, dur, decay=4.0, saw=False):
    t = np.arange(int(dur * SR)) / SR
    ph = (freq * t) % 1.0
    w = (2 * ph - 1) if saw else np.sin(2 * np.pi * freq * t)
    if saw:  # soften: one-pole lowpass
        y = np.zeros_like(w); a = .12
        for k in range(1, len(w)):
            y[k] = y[k - 1] + a * (w[k] - y[k - 1])
        w = y
    env = np.minimum(1, t / .005) * np.exp(-t * decay)
    return w * env


K, HAT, OHAT, CLAP = kick(), noise_burst(.05, 60), noise_burst(.18, 14), noise_burst(.2, 18, hp=False)
BASS = tone(55.0, BEAT * .45, 7, saw=True)
truth, bar0 = [], 0
for name, n in PLAN:
    truth.append({"section": name, "bar": bar0, "bars": n, "t": round(bar0 * 4 * BEAT, 2)})
    for b in range(n):
        tb = (bar0 + b) * 4 * BEAT
        into = b / max(1, n - 1)
        full = name in ("groove", "drop", "outro")
        loud = 1.15 if name == "drop" else (.85 if name == "outro" and b > n / 2 else 1.0)
        for q in range(4):
            t = tb + q * BEAT
            if full:
                add(K, t, .95 * loud)
                add(BASS, t + BEAT / 2, .55 * loud)                       # offbeat bass
                add(OHAT, t + BEAT / 2, .12 * loud)
                for s in range(4):
                    add(HAT, t + s * BEAT / 4, (.06 if s % 2 else .035) * loud)
                if q in (1, 3):
                    add(CLAP, t, .22 * loud)
            if name in ("break", "shortbreak", "build"):
                # pad chord (A minor), soft
                for f in (220.0, 261.6, 329.6):
                    add(tone(f, BEAT, 1.2), t, .05)
            if name == "build":
                # snare roll: quarters -> eighths -> sixteenths
                sub = 1 if into < .35 else 2 if into < .7 else 4
                for s in range(sub):
                    add(CLAP, t + s * BEAT / sub, (.08 + .22 * into))
        if name == "build":                                              # riser: noise rising in pitch + level
            seg = noise_burst(4 * BEAT, 0, hp=True)
            hp = np.diff(seg, prepend=0) * (1 + 3 * into)
            add(hp, tb, .03 + .12 * into)
    bar0 += n
out /= np.max(np.abs(out)) * 1.05
dst = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "assets" / "test" / "study_song.wav")
dst.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(dst), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
dst.with_suffix(".json").write_text(json.dumps({"bpm": BPM, "sections": truth}, indent=1))
print(dst, round(len(out) / SR, 1), "s")
