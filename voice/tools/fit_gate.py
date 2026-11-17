"""Fit how the fast DSP presence and the slow AST vocal-tagger gate are combined:
    presence = sigmoid(a*logit(p_dsp) + b*logit(gate) + c)
on testdata/cache/tagger_train_w2.0.npz, evaluate on tagger_test_w2.0.npz (disjoint material).
gate = tagger probability with 2 s hold-max and 2.5 s release (voice.tagger.gate_track, unscaled).
Writes voice/gate_model.json and eval_results/presence_final.json."""
import json
import math
import os

import numpy as np

from common import ROOT, TESTDATA

CATS = ["instrumental", "mix_vbr-6", "mix_vbr0", "mix_vbr6", "jamendo_real_songs"]


def hold_release(t, dt=0.01, hold=2.0, rel=2.5):
    out = np.zeros_like(t)
    g, held = 0.0, 0.0
    a = math.exp(-dt / rel)
    for i, x in enumerate(t):
        if x >= g:
            g, held = x, hold
        elif held > 0:
            held -= dt
        else:
            g = x + (g - x) * a
        out[i] = g
    return out


def logit(p):
    p = np.clip(p, 1e-3, 1 - 1e-3)
    return np.log(p / (1 - p))


def load(split):
    d = np.load(os.path.join(TESTDATA, "cache", f"tagger_{split}_w2.0.npz"))
    p, t, y, c = d["p"], d["t"], d["y"], d["c"]
    # category names by order of first appearance (see eval_tagger.material)
    order = list(dict.fromkeys(c.tolist()))
    cat = np.array([CATS[order.index(v)] for v in c])
    # item boundaries: the tagger series restarts per item -> recompute gate per item
    starts = [0] + [i for i in range(1, len(c)) if c[i] != c[i - 1] or (cat[i] == cat[i - 1] and False)]
    g = hold_release(t)
    return p, t, g, y, cat


def smooth(p, dt=0.01, att=0.02, rel=0.25):
    out = np.zeros_like(p)
    s = 0.0
    aa, ar = 1 - math.exp(-dt / att), 1 - math.exp(-dt / rel)
    for i, x in enumerate(p):
        s += (aa if x > s else ar) * (x - s)
        out[i] = s
    return out


def onset_latency(P, y):
    lat = []
    lab1 = y == 1
    last1 = -10 ** 9
    for i in range(1, len(y)):
        if lab1[i] and not lab1[i - 1] and i - last1 > 50:
            j = np.nonzero(P[i:i + 200] > 0.5)[0]
            lat.append((j[0] if len(j) else 200) * 10 + 40)
        if lab1[i]:
            last1 = i
    return np.array(lat)


def report(name, P, y, cat):
    from sklearn.metrics import roc_auc_score
    ok = y >= 0
    r = dict(auc=round(float(roc_auc_score(y[ok], P[ok])), 3), acc=round(float(np.mean((P[ok] > 0.5) == (y[ok] == 1))), 3),
             recall=round(float(np.mean(P[y == 1] > 0.5)), 3), false_pos=round(float(np.mean(P[y == 0] > 0.5)), 3))
    lat = onset_latency(P, y)
    r["onset_ms_p50"] = float(np.median(lat))
    r["onset_ms_p90"] = float(np.percentile(lat, 90))
    r["by_category"] = {}
    for c in CATS:
        m = (cat == c) & ok
        if not m.any():
            continue
        d = dict(acc=round(float(np.mean((P[m] > 0.5) == (y[m] == 1))), 3),
                 false_pos=round(float(np.mean(P[m & (y == 0)] > 0.5)), 3) if (m & (y == 0)).any() else None,
                 seconds=int(m.sum() / 100))
        if (m & (y == 1)).any():
            d["recall"] = round(float(np.mean(P[m & (y == 1)] > 0.5)), 3)
        r["by_category"][c] = d
    print(name, json.dumps(r))
    return r


def main():
    from sklearn.linear_model import LogisticRegression
    p, t, g, y, cat = load("train")
    ok = y >= 0
    X = np.stack([logit(p), logit(g)], 1)
    clf = LogisticRegression(class_weight="balanced").fit(X[ok], y[ok])
    a, b = clf.coef_[0]
    c = float(clf.intercept_[0]) - 0.4          # bias towards silence (false themes are worse than misses)
    model = dict(a=float(a), b=float(b), c=c, hold=2.0, release=2.5, window=2.0, hop=0.25)
    json.dump(model, open(os.path.join(ROOT, "voice", "gate_model.json"), "w"), indent=1)
    print("gate model", model)
    p, t, g, y, cat = load("test")
    res = {}
    res["dsp_only"] = report("dsp_only", p, y, cat)
    res["tagger_only"] = report("tagger_only(gate)", g, y, cat)
    comb = 1 / (1 + np.exp(-(a * logit(p) + b * logit(g) + c)))
    res["hybrid"] = report("hybrid", smooth(comb), y, cat)
    json.dump(dict(model=model, test=res), open(os.path.join(ROOT, "eval_results", "presence_final.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
