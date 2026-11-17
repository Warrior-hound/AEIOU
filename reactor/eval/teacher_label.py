"""Offline teacher labels with Beat This! (CPJKU, ISMIR 2024) on the GPU.

    python eval/teacher_label.py <audio files or dirs> [--out eval/labels]

Writes one JSON per file: beats, downbeats (teacher), bpm (median IBI), plus heuristic
structure candidates (drop = sustained-bass / energy return after a >= 2-bar low-end gap,
computed per teacher bar; lift = energy step without the gap).  Structure candidates are
flagged needs_review=True - they are NOT human-verified.
Labels are cached by file name + size, so re-runs are cheap.
"""
import argparse
import glob
import hashlib
import json
import os
import sys
import time

import numpy as np
import soundfile as sf

AUDIO_EXT = (".wav", ".mp3", ".flac", ".ogg", ".au", ".aiff")


def files_from(paths):
    out = []
    for p in paths:
        if os.path.isdir(p):
            for root, _, fs in os.walk(p):
                out += [os.path.join(root, f) for f in fs if f.lower().endswith(AUDIO_EXT)]
        elif p.lower().endswith(AUDIO_EXT):
            out.append(p)
    return sorted(out)


def key(path):
    st = os.stat(path)
    return hashlib.md5(f"{os.path.basename(path)}|{st.st_size}".encode()).hexdigest()[:12]


def load_mono(path):
    x, sr = sf.read(path, dtype="float32", always_2d=True)
    return x.mean(1), sr


def structure(x, sr, downs):
    from scipy import signal as sg
    low = sg.sosfilt(sg.butter(2, [30, 150], "bandpass", fs=sr, output="sos"), x)
    L, B, T = [], [], []
    for a, b in zip(downs[:-1], downs[1:]):
        i0, i1 = int(a * sr), int(b * sr)
        if i1 - i0 < sr * 0.4 or i1 > len(x):
            continue
        hop = int(0.02 * sr)
        m = (i1 - i0) // hop * hop
        e = (low[i0:i0 + m].reshape(-1, hop) ** 2).mean(1)
        B.append(10 * np.log10(np.percentile(e, 30) + 1e-12))
        L.append(10 * np.log10(np.mean(x[i0:i1] ** 2) + 1e-12))
        T.append(float(a))
    L, B = np.array(L), np.array(B)
    out = []
    if len(L) < 8:
        return out
    ratio = B - L
    med = np.median(ratio)
    for i in range(2, len(L) - 2):
        gap = ratio[max(0, i - 2):i].max() < med - 8
        ret = ratio[i:i + 2].min() > med - 4
        jump = L[i:i + 2].mean() - L[max(0, i - 4):i].mean()
        if gap and ret and jump > 2.0:
            out.append(dict(t=T[i], kind="drop", needs_review=True, jump_db=round(float(jump), 1)))
        elif jump > 4.0 and not gap and (not out or T[i] - out[-1]["t"] > 8):
            out.append(dict(t=T[i], kind="lift", needs_review=True, jump_db=round(float(jump), 1)))
    # breakdowns: low-end gone for >= 2 bars after being present
    for i in range(2, len(L) - 2):
        if ratio[i - 2:i].min() > med - 4 and ratio[i:i + 2].max() < med - 8:
            out.append(dict(t=T[i], kind="breakdown", needs_review=True))
    return sorted(out, key=lambda d: d["t"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "labels"))
    ap.add_argument("--device", default=None)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    import torch
    from beat_this.inference import Audio2Beats
    dev = a.device or ("cuda" if torch.cuda.is_available() else "cpu")
    a2b = Audio2Beats(checkpoint_path="final0", device=dev, dbn=False)
    fs = files_from(a.paths)
    print(f"teacher: Beat This! final0 on {dev}; {len(fs)} files")
    for f in fs:
        outp = os.path.join(a.out, os.path.splitext(os.path.basename(f))[0] + "." + key(f) + ".json")
        if os.path.exists(outp) and not a.force:
            continue
        try:
            x, sr = load_mono(f)
        except Exception as e:
            print("  skip (decode):", f, e)
            continue
        t0 = time.perf_counter()
        beats, downs = a2b(x, sr)
        dt = time.perf_counter() - t0
        beats, downs = np.asarray(beats, float), np.asarray(downs, float)
        bpm = float(60 / np.median(np.diff(beats))) if len(beats) > 4 else None
        rec = dict(file=os.path.abspath(f), teacher="beat_this final0", device=dev, duration=len(x) / sr,
                   beats=beats.tolist(), downbeats=downs.tolist(), bpm=bpm, infer_s=round(dt, 3),
                   structure=structure(x, sr, downs))
        json.dump(rec, open(outp, "w"))
        print(f"  {os.path.basename(f)[:60]:60s} bpm={bpm and round(bpm, 1)}  {dt:.2f}s  "
              f"drops?={[round(s['t'], 1) for s in rec['structure'] if s['kind'] == 'drop']}")


if __name__ == "__main__":
    sys.exit(main())
