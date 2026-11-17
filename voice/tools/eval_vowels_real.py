"""Vowel accuracy on recorded/synthesised-by-others vowels:
  * testdata/tts/vowel_<V>_<m|f>.wav  (Windows SAPI voices saying spa/bay/see/go/two ...)
  * testdata/raw/vocalset/*long_straight_<v>.wav, *arpeggios_straight_<v>.wav (VocalSet, CC BY 4.0,
    20 trained singers; sustained and moving-pitch sung vowels a e i o u)
Optional --bed-db X mixes a psytrance bed under the vowel at vocal-to-bed ratio X dB.
Frames used: voicing > 0.6 and vocal level within 12 dB of the file's max (i.e. the vowel nuclei)."""
import argparse
import glob
import os
import re

import numpy as np
import soundfile as sf
import soxr

from common import TESTDATA, lowprio, run_engine, to_stereo
lowprio()
import synth  # noqa: E402
from voice.dsp import VOWELS  # noqa: E402


def files():
    out = []
    for f in sorted(glob.glob(os.path.join(TESTDATA, "tts", "vowel_*.wav"))):
        out.append(("tts", os.path.basename(f).split("_")[1], f))
    for f in sorted(glob.glob(os.path.join(TESTDATA, "raw", "vocalset", "*.wav"))):
        m = re.search(r"(long_straight|arpeggios_straight)_([aeiou])\.wav$", f)
        if m:
            out.append(("vocalset_" + m.group(1).split("_")[0], m.group(2).upper(), f))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bed-db", type=float, default=None)
    ap.add_argument("--max-seconds", type=float, default=6.0)
    ap.add_argument("--set", default=None, help="only this set (tts, vocalset_long, vocalset_arpeggios)")
    ap.add_argument("--all-singers", action="store_true", help="include VocalSet training singers")
    args = ap.parse_args()
    bed = synth.bed("psy", 145, 8.0, seed=11) if args.bed_db is not None else None
    res = {}
    conf = {}
    for setname, v, f in files():
        if args.set and setname != args.set:
            continue
        if setname.startswith("vocalset") and not args.all_singers:
            from fit_vowels import TEST_SINGERS, singer
            if singer(f) not in TEST_SINGERS:
                continue
        x, sr = sf.read(f, dtype="float32", always_2d=True)
        x = x.mean(1)[: int(args.max_seconds * sr)]
        if sr != 44100:
            x = soxr.resample(x, sr, 44100)
        x = x / (np.abs(x).max() + 1e-9) * 0.5
        st = to_stereo(x)
        if bed is not None:
            b = np.tile(bed, (int(np.ceil(len(st) / len(bed))), 1))[:len(st)]
            st = st * 10 ** (args.bed_db / 20) * 0.7 + b * 0.35
        fr, _ = run_engine(st, 44100)
        lv = np.array([q["level_db"] for q in fr])
        sel = [q for q in fr if q["voicing"] > 0.6 and q["level_db"] > lv.max() - 12]
        if not sel:
            continue
        P = np.array([q["vowels"] for q in sel])
        vi = VOWELS.index(v)
        fw = float(np.mean(np.argmax(P, 1) == vi))
        cur = np.mean([q["vowel"] == v for q in sel])
        seg = VOWELS[int(np.argmax(P.mean(0)))]
        res.setdefault(setname, []).append((v, fw, seg == v, cur))
        c = conf.setdefault(setname, np.zeros((5, 5), int))
        for p in P:
            c[vi, int(np.argmax(p))] += 1
    for s, rows in res.items():
        fw = np.mean([r[1] for r in rows])
        sg = np.mean([r[2] for r in rows])
        cu = np.mean([r[3] for r in rows])
        print(f"{s:22s} files={len(rows):3d}  framewise={fw:.3f}  per-file={sg:.3f}  'vowel' field={cu:.3f}")
        for vi, v in enumerate(VOWELS):
            rr = [r[1] for r in rows if r[0] == v]
            c = conf[s][vi]
            print(f"   {v}: framewise {np.mean(rr) if rr else float('nan'):.2f}   frames->A,E,I,O,U {c.tolist()}")


if __name__ == "__main__":
    main()
