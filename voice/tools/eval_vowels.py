"""Vowel accuracy on synthetic sung vowels (Hillenbrand formants, 3 speaker groups, 6 pitches),
dry and over a psytrance bed.  Usage: python tools/eval_vowels.py [--bed-db -6] [--quick]"""
import argparse
import time

import numpy as np

from common import lowprio, run_engine, to_stereo
lowprio()
import synth  # noqa: E402
from voice.dsp import VOWELS  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bed-db", type=float, default=None, help="vocal-to-bed level in dB (None = dry)")
    ap.add_argument("--e", default="E", help="which E target: E (/e/) or Eh (/ɛ/)")
    args = ap.parse_args()
    bed = synth.bed("psy", 145, 6.0, seed=3) if args.bed_db is not None else None
    pitches = {"men": (100, 150, 220), "women": (200, 300, 440), "child": (260, 400, 600)}
    conf = np.zeros((5, 6))
    rows = []
    for spk, ps in pitches.items():
        for f0 in ps:
            for vi, v in enumerate(VOWELS):
                key = args.e if v == "E" else v
                y = synth.sung_vowel(key, f0, 1.5, spk)
                st = to_stereo(y)
                if bed is not None:
                    st = st * 10 ** (args.bed_db / 20) / 0.5 * 0.35 + bed[:len(st)] * 0.35
                fr, _ = run_engine(st, synth.SR)
                mid = fr[40:-15]
                P = np.array([f["vowels"] for f in mid if f["voicing"] > 0.5])
                cur = [f["vowel"] for f in mid]
                if len(P) == 0:
                    conf[vi, 5] += 1
                    continue
                guess = int(np.argmax(P.mean(0)))
                conf[vi, guess] += 1
                framewise = np.mean([np.argmax(p) == vi for p in P])
                rows.append((spk, f0, v, VOWELS[guess], framewise, np.mean([c == v for c in cur])))
    acc = np.trace(conf[:, :5]) / conf.sum()
    print("confusion (rows=true A E I O U; cols=pred A E I O U none):")
    for vi, v in enumerate(VOWELS):
        print(" ", v, conf[vi].astype(int))
    fw = np.mean([r[4] for r in rows])
    cv = np.mean([r[5] for r in rows])
    print(f"segment accuracy {acc:.3f}  framewise argmax {fw:.3f}  'vowel' field correct {cv:.3f}")
    for spk in pitches:
        print(f"  {spk}: framewise {np.mean([r[4] for r in rows if r[0]==spk]):.3f}")
    bad = [r for r in rows if r[2] != r[3]]
    for r in bad:
        print("   miss", r[:4], f"{r[4]:.2f}")


if __name__ == "__main__":
    main()
