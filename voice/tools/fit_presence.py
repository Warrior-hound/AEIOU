"""Fit the vocal-presence model on testdata/cache/presence_train.npz and evaluate on
presence_test.npz (disjoint beds, singers, TTS lines and songs).  Writes voice/presence_model.json.
Usage: python tools/fit_presence.py [--eval-only]"""
import argparse
import json
import math
import os

import numpy as np

from common import ROOT, TESTDATA
from presence_data import LAG_HOPS

CACHE = os.path.join(TESTDATA, "cache")


FEAT_TAU = 0.03      # must match engine.FEAT_TAU
ATTACK = 0.02        # must match engine.PRES_ATTACK


def smooth(p, dt=0.01, att=ATTACK, rel=0.25):
    out = np.zeros_like(p)
    s = 0.0
    aa, ar = 1 - math.exp(-dt / att), 1 - math.exp(-dt / rel)
    for i, x in enumerate(p):
        s += (aa if x > s else ar) * (x - s)
        out[i] = s
    return out


def predict(model, F):
    z = np.clip((F - np.array(model["mu"])) / np.array(model["sd"]), -6, 6)
    return 1 / (1 + np.exp(-(z @ np.array(model["w"]) + model["b"])))


def evaluate(model, d, label="test"):
    from sklearn.metrics import f1_score, roc_auc_score
    F, y, g, kinds = d["F"], d["y"], d["g"], d["kinds"]
    pres = np.zeros(len(y))
    for gi in np.unique(g):
        m = g == gi
        pr = predict(model, F[m])
        pr[np.abs(F[m][:, 0]) < -1e9] = 0
        pres[m] = smooth(pr)
    ok = y >= 0
    yy, pp = y[ok], pres[ok]
    res = dict(set=label, frames=int(ok.sum()), acc=float(np.mean((pp > 0.5) == (yy == 1))),
               f1=float(f1_score(yy, pp > 0.5)), auc=float(roc_auc_score(yy, pp)),
               recall=float(np.mean(pp[yy == 1] > 0.5)), false_pos_rate=float(np.mean(pp[yy == 0] > 0.5)))
    groups = {}
    lat = []
    for gi in np.unique(g):
        m = (g == gi)
        k = str(kinds[gi])
        cat = ("instrumental" if k.startswith("instr") else "jamendo_real_songs" if k.startswith("jamendo")
               else "mix_vbr" + k.split("_vbr")[1].split("_")[0] + "dB")
        yg, pg = y[m], pres[m]
        okg = yg >= 0
        e = groups.setdefault(cat, [0, 0, 0, 0, 0, 0])
        e[0] += int(np.sum((pg[okg] > 0.5) == (yg[okg] == 1)))
        e[1] += int(okg.sum())
        e[2] += int(np.sum(pg[yg == 0] > 0.5))
        e[3] += int(np.sum(yg == 0))
        e[4] += int(np.sum(pg[yg == 1] > 0.5))
        e[5] += int(np.sum(yg == 1))
        # onset latency: label goes 0/-1 -> 1 after >= 0.5 s without voice
        lab1 = (yg == 1)
        last1 = -10 ** 9
        for i in range(1, len(yg)):
            if lab1[i] and not lab1[i - 1] and i - last1 > 50:
                j = np.nonzero(pg[i:i + 150] > 0.5)[0]
                lat.append((j[0] if len(j) else 150) * 10 + LAG_HOPS * 10)
            if lab1[i]:
                last1 = i
    res["by_category"] = {c: dict(acc=round(e[0] / max(1, e[1]), 3), false_pos=round(e[2] / max(1, e[3]), 3),
                                  recall=round(e[4] / max(1, e[5]), 3), seconds=round(e[1] / 100))
                          for c, e in sorted(groups.items())}
    lat = np.array(lat)
    res["onset_latency_ms"] = dict(n=int(len(lat)), p50=float(np.median(lat)) if len(lat) else None,
                                   p90=float(np.percentile(lat, 90)) if len(lat) else None,
                                   detected_within_1s=float(np.mean(lat < 1000 + LAG_HOPS * 10)) if len(lat) else None)
    # instrumental: seconds per minute with presence > 0.5
    return res


def main():
    from sklearn.linear_model import LogisticRegression
    ap = argparse.ArgumentParser()
    ap.add_argument("--eval-only", action="store_true")
    a = ap.parse_args()
    from voice.engine import FEATURE_NAMES
    from tune_smoothing import ema
    te = dict(np.load(os.path.join(CACHE, "presence_test.npz")))
    te["F"] = ema(te["R"], te["g"], FEAT_TAU)
    path = os.path.join(ROOT, "voice", "presence_model.json")
    if not a.eval_only:
        tr = dict(np.load(os.path.join(CACHE, "presence_train.npz")))
        tr["F"] = ema(tr["R"], tr["g"], FEAT_TAU)
        F, y = tr["F"], tr["y"]
        ok = y >= 0
        X, Y = F[ok], y[ok]
        mu, sd = X.mean(0), X.std(0) + 1e-6
        Z = np.clip((X - mu) / sd, -6, 6)
        # balance classes so the bias is not set by the vocal/instrumental ratio of the mixes
        clf = LogisticRegression(C=0.3, max_iter=3000, class_weight="balanced").fit(Z, Y)
        model = dict(features=FEATURE_NAMES, mu=mu.tolist(), sd=sd.tolist(), w=clf.coef_[0].tolist(),
                     b=float(clf.intercept_[0]))
        # bias tweak: require a bit more evidence (instrumental false positives are worse than misses)
        model["b"] -= 0.5
        json.dump(model, open(path, "w"), indent=1)
        print("weights:", {n: round(w, 2) for n, w in zip(FEATURE_NAMES, model["w"])})
        print(json.dumps(evaluate(model, tr, "train"), indent=1))
    model = json.load(open(path))
    r = evaluate(model, te, "test")
    print(json.dumps(r, indent=1))
    os.makedirs(os.path.join(ROOT, "eval_results"), exist_ok=True)
    json.dump(r, open(os.path.join(ROOT, "eval_results", "presence.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
