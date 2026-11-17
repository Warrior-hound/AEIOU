"""Algorithmic feature latency: a sung vowel (Hillenbrand formants, women, 220-330 Hz) starts at
exactly t=2.0 s over a psytrance bed (0 dB) or dry; measure when each output first becomes right:
presence > 0.5, voiced, f0 within 50 cents, vowel field correct, onset flag.  Times are audio time
from the vowel start (the hop that produced the frame ends at (hop)*10 ms)."""
import numpy as np

from common import lowprio, run_engine, to_stereo
lowprio()
import synth  # noqa: E402

SR = 44100


def main():
    import glob, os, re, soundfile as sf, soxr
    from common import TESTDATA
    from fit_vowels import TEST_SINGERS, singer
    real = []
    for f in sorted(glob.glob(os.path.join(TESTDATA, "raw", "vocalset", "*long_straight_[aeiou].wav"))):
        if singer(f) in TEST_SINGERS:
            x, s_ = sf.read(f, dtype="float32", always_2d=True)
            x = soxr.resample(x.mean(1), s_, SR)
            e = np.convolve(x * x, np.ones(441) / 441, "same")
            on = np.nonzero(e > e.max() * 0.01)[0][0]
            real.append((re.search(r"_([aeiou])\.wav$", f).group(1).upper(), x[on:on + int(1.5 * SR)]))
    rows = []
    cases = [(v, f0, None) for v, f0 in (("A", 220), ("O", 260), ("I", 330), ("E", 247), ("U", 294))] +             [(v, None, y) for v, y in real]
    for bed_on in (False, True):
        for v, f0, yreal in cases:
            y = synth.sung_vowel(v, f0, 1.5, "women", vibrato=True) if yreal is None else yreal / (np.abs(yreal).max() + 1e-9) * 0.5
            x = np.zeros(int(4.0 * SR), np.float32)
            s = int(2.0 * SR)
            x[s:s + len(y)] = y
            st = to_stereo(x)
            if bed_on:
                st = st * 0.6 + synth.bed("psy", 145, 4.0, seed=77)[:len(st)] * 0.35
            fr, _ = run_engine(st, SR)
            T = lambda k: k * 10.0 - 2000.0   # ms after the vowel start (end of hop k)
            def first(cond):
                for k, f in enumerate(fr):
                    if k * 10 >= 1990 and cond(f):
                        return T(k + 1)
                return None
            r = dict(bed=bed_on, vowel=v,
                     presence=first(lambda f: f["presence"] > 0.5),
                     voiced=first(lambda f: f["voiced"]),
                     src="synth" if yreal is None else "vocalset",
                     f0=first(lambda f: f["f0"] > 0 and abs(1200 * np.log2(f["f0"] / f0)) < 100) if f0 else first(lambda f: f["f0"] > 0),
                     vowel_ok=first(lambda f: f["vowel"] == v),
                     onset=first(lambda f: f["onset"]))
            rows.append(r)
    for src in ("synth", "vocalset"):
        for key in ("presence", "voiced", "f0", "vowel_ok", "onset"):
            for b in (False, True):
                rr = [r for r in rows if r["bed"] == b and r["src"] == src]
                vals = [r[key] for r in rr if r[key] is not None]
                print(f"{src:8s} {key:9s} {'bed' if b else 'dry'}: median {np.median(vals) if vals else None} ms  "
                      f"p90 {np.percentile(vals, 90) if vals else None}  (detected {len(vals)}/{len(rr)})")


if __name__ == "__main__":
    main()
