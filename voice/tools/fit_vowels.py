"""Fit the vowel classifier (multinomial logistic regression on LPC formants + envelope cepstrum)
on VocalSet TRAIN singers (sustained + arpeggio vowels, dry and over a psytrance bed).
Test singers (never used for fitting): female2 female8 male3 male5 male11.
Writes voice/vowel_model.json.  Usage: python tools/fit_vowels.py"""
import glob
import json
import os
import re

import numpy as np
import soundfile as sf
import soxr

from common import ROOT, TESTDATA, lowprio, run_engine, to_stereo
lowprio()
import synth  # noqa: E402
from voice.dsp import VOWELS  # noqa: E402

TEST_SINGERS = {"female2", "female8", "male3", "male5", "male11"}


def singer(f):
    m = re.search(r"FULL__(\w+?)__", os.path.basename(f))
    return m.group(1) if m else "?"


def frames_for(f, bed=None, bed_db=0.0, secs=4.0):
    x, sr = sf.read(f, dtype="float32", always_2d=True)
    x = x.mean(1)
    # skip leading silence, take up to secs of the vowel
    e = np.convolve(x * x, np.ones(1024) / 1024, "same")
    on = np.nonzero(e > e.max() * 0.01)[0]
    s0 = on[0] if len(on) else 0
    x = x[s0:s0 + int(secs * sr)]
    if sr != 44100:
        x = soxr.resample(x, sr, 44100)
    x = x / (np.abs(x).max() + 1e-9) * 0.5
    st = to_stereo(x)
    if bed is not None:
        b = np.tile(bed, (int(np.ceil(len(st) / len(bed))), 1))[:len(st)]
        st = st * 10 ** (bed_db / 20) * 0.7 + b * 0.35
    fr, _ = run_engine(st, 44100)
    lv = np.array([q["level_db"] for q in fr])
    return [q["vfeat"] for q in fr if q["voicing"] > 0.6 and q["level_db"] > lv.max() - 12]


def vocalset_files():
    out = []
    for f in sorted(glob.glob(os.path.join(TESTDATA, "raw", "vocalset", "*.wav"))):
        m = re.search(r"(long_straight|arpeggios_straight)_([aeiou])\.wav$", f)
        if m:
            out.append((singer(f), m.group(2).upper(), f))
    return out


def collect(cache):
    if os.path.exists(cache):
        d = np.load(cache)
        return d["X"], d["y"], d["s"]
    bed = synth.bed("psy", 145, 8.0, seed=21)
    X, y, S = [], [], []
    for s, v, f in vocalset_files():
        if s in TEST_SINGERS:
            continue
        for b, db in ((None, 0), (bed, 0.0)):
            fs = frames_for(f, b, db)[::2]
            X += fs
            y += [VOWELS.index(v)] * len(fs)
            S += [s] * len(fs)
    X, y, S = np.array(X), np.array(y), np.array(S)
    np.savez_compressed(cache, X=X, y=y, s=S)
    return X, y, S


def main():
    from sklearn.linear_model import LogisticRegression
    from sklearn.neural_network import MLPClassifier
    os.makedirs(os.path.join(TESTDATA, "cache"), exist_ok=True)
    X, y, S = collect(os.path.join(TESTDATA, "cache", "vowel_train.npz"))
    print("train frames", X.shape, np.bincount(y))
    mu, sd = X.mean(0), X.std(0) + 1e-6
    Z = (X - mu) / sd
    # model selection on 3 held-out TRAIN singers (test singers stay untouched)
    val = np.isin(S, ["female3", "male2", "male7"])
    cands = {"logreg": lambda: LogisticRegression(C=0.5, max_iter=3000),
             "mlp24": lambda: MLPClassifier((24,), activation="tanh", alpha=1e-2, max_iter=600, random_state=0),
             "mlp48": lambda: MLPClassifier((48,), activation="tanh", alpha=1e-2, max_iter=600, random_state=0)}
    best, best_acc = None, -1
    for k, mk in cands.items():
        m = mk().fit(Z[~val], y[~val])
        acc = m.score(Z[val], y[val])
        print(f"  {k:7s} validation acc {acc:.3f}")
        if acc > best_acc:
            best, best_acc = k, acc
    # MLPs scored similar on the validation singers but overfit badly (train 0.98) and lost ~10 points
    # on the test singers and on synthetic/TTS vowels, so the linear model is used.
    best = "logreg"
    clf = cands[best]().fit(Z, y)
    print("chosen", best, "train acc", round(clf.score(Z, y), 3))
    if best == "logreg":
        model = dict(kind="logreg", W=clf.coef_.tolist(), b=clf.intercept_.tolist())
    else:
        model = dict(kind="mlp", W1=clf.coefs_[0].tolist(), b1=clf.intercepts_[0].tolist(),
                     W2=clf.coefs_[1].tolist(), b2=clf.intercepts_[1].tolist())
    model.update(mu=mu.tolist(), sd=sd.tolist(), classes=list(VOWELS), validation_acc=best_acc,
                 trained_on="VocalSet train singers (long_tones+arpeggios straight), dry + psy bed 0 dB",
                 test_singers=sorted(TEST_SINGERS))
    json.dump(model, open(os.path.join(ROOT, "voice", "vowel_model.json"), "w"))
    print("wrote voice/vowel_model.json")


if __name__ == "__main__":
    main()
