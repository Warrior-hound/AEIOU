"""Build vocal-presence ground-truth mixes and extract engine features.

Mixes (30 s) = synthetic psytrance/techno bed (kick, rolling bass, hats, centred acid lead,
wide supersaw pads) + 4-7 dry vocal clips at a per-mix vocal-to-bed ratio of -12/-6/0/+6 dB,
half of them with a stereo ping-pong delay + reverb-ish tail (psy-style FX), some as short
rhythmic "chops".  Vocal clips: VocalSet excerpts (sung songs + spoken), VocalSet arpeggios,
SAPI TTS speech lines.  Also real songs: JamendoLyrics (CC) with word-level timings.

Labels per 10 ms hop: 1 vocal active, 0 not, -1 ignore (+-150 ms around boundaries, FX tails).
Splits are disjoint: TRAIN uses bed seeds 0-3, VocalSet train singers, even TTS lines, Jamendo songs
0-4; TEST uses bed seeds 10-13, test singers, odd TTS lines, Jamendo songs 5-9.
Writes testdata/cache/presence_{train,test}.npz.  Usage: python tools/presence_data.py [train|test]
"""
import csv
import glob
import os
import re
import sys

import numpy as np
import soundfile as sf
import soxr
from scipy.signal import fftconvolve

from common import TESTDATA, lowprio, run_engine
lowprio()
import synth  # noqa: E402
from fit_vowels import TEST_SINGERS, singer  # noqa: E402

SR = 44100
LAG_HOPS = 4          # features describe audio ~40 ms in the past (OLA + window centre)
CACHE = os.path.join(TESTDATA, "cache")


def load_mono(f, sr=SR):
    x, s = sf.read(f, dtype="float32", always_2d=True)
    x = x.mean(1)
    if s != sr:
        x = soxr.resample(x, s, sr)
    return x


def vocal_sources(split):
    srcs = []
    for f in sorted(glob.glob(os.path.join(TESTDATA, "raw", "vocalset", "*.wav"))):
        if not re.search(r"(excerpts__(straight|spoken|vibrato)|arpeggios_straight_[aeiou])", f):
            continue
        is_test = singer(f) in TEST_SINGERS
        if is_test == (split == "test"):
            srcs.append(f)
    for f in sorted(glob.glob(os.path.join(TESTDATA, "tts", "*_*_[mf].wav"))):
        if os.path.basename(f).startswith("vowel"):
            continue
        idx = int(os.path.basename(f).split("_")[1])
        if (idx % 2 == 1) == (split == "test"):
            srcs.append(f)
    return srcs


def fx_delay(x, sr=SR, rng=None):
    """Stereo ping-pong delay + diffuse tail: returns [n, 2] wet signal."""
    d = int(sr * rng.choice([0.155, 0.207, 0.31]))
    n = len(x) + 6 * d
    L = np.zeros(n)
    R = np.zeros(n)
    g = 0.45
    for k in range(1, 6):
        tgt = L if k % 2 else R
        tgt[k * d:k * d + len(x)] += x * g ** k
    # crude diffuse reverb: decorrelated noise-convolved tail
    ir_n = int(1.2 * sr)
    t = np.arange(ir_n) / sr
    for ch in (L, R):
        ir = rng.standard_normal(ir_n) * np.exp(-t / 0.35) * 0.02
        ch[:] += fftconvolve(np.pad(x, (0, n - len(x))), ir)[:n]
    return np.stack([L, R], 1)


def make_mix(bed, clips, rng, vbr_db, fx):
    n = len(bed)
    voc = np.zeros(n)
    wet = np.zeros((n, 2))
    lab = np.zeros(n // 441, np.int8)      # per 10 ms at 44.1 kHz
    ign = np.zeros_like(lab, bool)
    t = rng.uniform(0.8, 2.5)
    for c in clips:
        if rng.uniform() < 0.25:
            # rhythmic chop: 3-6 repeats of a 120-400 ms slice on 1/8 notes
            sl = int(rng.uniform(0.12, 0.4) * SR)
            s0 = rng.integers(0, max(1, len(c) - sl))
            piece = c[s0:s0 + sl] * np.hanning(sl) ** 0.2
            step = int(SR * 60 / 145 / 2)
            c = np.zeros(step * rng.integers(3, 7) + sl)
            for k in range(0, len(c) - sl, step):
                c[k:k + sl] += piece
        else:
            c = c[: int(rng.uniform(1.5, 4.5) * SR)]
        s = int(t * SR)
        if s + len(c) >= n - SR:
            break
        voc[s:s + len(c)] += c
        if fx:
            w = fx_delay(c, SR, rng)
            e = min(n, s + len(w))
            wet[s:e] += w[:e - s]
        # labels from the dry clip's 30 ms energy (active = within 30 dB of its peak)
        hop = 441
        k0 = s // hop
        eh = np.array([np.mean(c[i:i + 1323] ** 2) for i in range(0, len(c) - hop, hop)])
        if len(eh):
            act = eh > eh.max() * 10 ** (-30 / 10)
            lab[k0:k0 + len(act)] = np.maximum(lab[k0:k0 + len(act)], act.astype(np.int8))
            ign[max(0, k0 - 15):k0 + 15] = True
            e_ = k0 + len(act)
            ign[max(0, e_ - 15):e_ + (60 if fx else 15)] = True
        t += len(c) / SR + rng.uniform(1.0, 4.0)
    # level: vocal RMS (active part) vs bed RMS
    va = voc[np.repeat(lab, 441)[:n].astype(bool)] if lab.any() else voc
    vr = np.sqrt(np.mean(va ** 2) + 1e-12)
    br = np.sqrt(np.mean(bed ** 2) + 1e-12)
    gain = br / vr * 10 ** (vbr_db / 20)
    mix = bed + gain * (voc[:, None] * np.array([[1.0, 1.0]]) + 0.6 * wet)
    mix /= np.abs(mix).max() + 1e-9
    lab = lab.astype(np.int8)
    lab[ign[:len(lab)]] = -1
    return (0.8 * mix).astype(np.float32), lab


def jamendo(split):
    jdir = os.path.join(TESTDATA, "raw", "jamendolyrics")
    songs = sorted(glob.glob(os.path.join(jdir, "*.words.csv")))
    out = []
    for i, w in enumerate(songs):
        if (i >= 5) != (split == "test"):
            continue
        mp3 = w.replace(".words.csv", ".mp3")
        if not os.path.exists(mp3):
            continue
        rows = list(csv.DictReader(open(w)))
        ws = np.array([[float(r["word_start"]), float(r["word_end"])] for r in rows])
        out.append((os.path.basename(mp3), mp3, ws))
    return out


def jamendo_labels(ws, n_hops, t0):
    lab = np.zeros(n_hops, np.int8)
    ign = np.zeros(n_hops, bool)
    # merge words with gaps < 0.35 s into phrases
    ph = []
    for s, e in ws:
        if ph and s - ph[-1][1] < 0.35:
            ph[-1][1] = e
        else:
            ph.append([s, e])
    for s, e in ph:
        a, b = int((s - t0) * 100), int((e - t0) * 100)
        if b < 0 or a >= n_hops:
            continue
        lab[max(0, a):max(0, b)] = 1
        ign[max(0, a - 15):max(0, a + 15)] = True
        ign[max(0, b - 15):max(0, b + 30)] = True
    lab[ign] = -1
    return lab


def extract(stereo, lab):
    fr, _ = run_engine(stereo, SR)
    F = np.array([f["feat_s"] for f in fr])
    R = np.array([f["feat"] for f in fr])
    n = min(len(F), len(lab) + LAG_HOPS)
    y = np.full(len(F), -1, np.int8)
    y[LAG_HOPS:n] = lab[: n - LAG_HOPS]
    return F, R, y, np.array([f["presence"] for f in fr])


def main():
    split = sys.argv[1] if len(sys.argv) > 1 else "train"
    rng = np.random.default_rng(1 if split == "train" else 2)
    os.makedirs(CACHE, exist_ok=True)
    srcs = vocal_sources(split)
    print(split, "vocal sources:", len(srcs))
    clips = [load_mono(f) for f in srcs]
    clips = [c / (np.abs(c).max() + 1e-9) for c in clips if len(c) > SR]
    seeds = (0, 1, 2, 3) if split == "train" else (10, 11, 12, 13)
    Fs, Rs, ys, groups, kinds, pres = [], [], [], [], [], []
    g = 0
    for seed in seeds:
        for style, bpm in (("psy", 145), ("techno", 132)):
            bed = synth.bed(style, bpm, 30.0, seed=seed * 7 + (style == "techno"))
            # instrumental-only (hard negative)
            F, R, y, p = extract(bed, np.zeros(len(bed) // 441, np.int8))
            Fs.append(F); Rs.append(R); ys.append(y); groups.append(np.full(len(y), g)); kinds.append(f"instr_{style}{seed}"); pres.append(p); g += 1
            for vbr in (-12, -6, 0, 6):
                pick = rng.choice(len(clips), 7, replace=False)
                fx = bool(rng.uniform() < 0.5)
                mix, lab = make_mix(bed, [clips[i] for i in pick], rng, vbr, fx)
                F, R, y, p = extract(mix, lab)
                Fs.append(F); Rs.append(R); ys.append(y); groups.append(np.full(len(y), g)); kinds.append(f"mix_{style}{seed}_vbr{vbr}{'_fx' if fx else ''}"); pres.append(p); g += 1
            print(" bed", style, seed, "done")
    for name, mp3, ws in jamendo(split):
        x, s = sf.read(mp3, dtype="float32", always_2d=True)
        if s != SR:
            x = soxr.resample(x, s, SR)
        t0 = max(0.0, ws[0, 0] - 20.0)                 # include the instrumental intro
        seg = x[int(t0 * SR): int((t0 + 75.0) * SR)]
        lab = jamendo_labels(ws, len(seg) // 441, t0)
        F, R, y, p = extract(seg, lab)
        Fs.append(F); Rs.append(R); ys.append(y); groups.append(np.full(len(y), g)); kinds.append("jamendo_" + name); pres.append(p); g += 1
        print(" jamendo", name, "done")
    np.savez_compressed(os.path.join(CACHE, f"presence_{split}.npz"), F=np.concatenate(Fs), R=np.concatenate(Rs),
                        y=np.concatenate(ys), g=np.concatenate(groups), kinds=np.array(kinds), p=np.concatenate(pres))
    print("saved", sum(len(y) for y in ys), "hops")


if __name__ == "__main__":
    main()
