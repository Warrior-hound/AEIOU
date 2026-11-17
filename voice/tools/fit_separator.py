"""Fit / evaluate the DSP + streaming UMX-L presence combination (see voice/separator.py).
Streaming is simulated exactly: every 0.1 s the newest 1.0 s is separated, the ratio of the newest
0.1 s becomes usable 2 hops (20 ms inference) after the end of that 0.1 s.
Usage: python tools/fit_separator.py            (fit on train material, evaluate on test)"""
import json
import math
import os

import numpy as np

from common import ROOT, TESTDATA, lowprio, run_engine
lowprio()
from eval_tagger import material  # noqa: E402
from fit_gate import onset_latency, smooth  # noqa: E402
from presence_data import LAG_HOPS  # noqa: E402

SR = 44100
CATS = ["instrumental", "mix_vbr-6", "mix_vbr0", "mix_vbr6", "jamendo"]


def lg(p):
    p = np.clip(p, 1e-3, 1 - 1e-3)
    return np.log(p / (1 - p))


def series(split, sep, torch):
    cache = os.path.join(TESTDATA, "cache", f"sep_{split}.npz")
    if os.path.exists(cache):
        d = np.load(cache)
        return d["pr"], d["nn"], d["y"], d["cat"]
    PR, NN, Y, C = [], [], [], []
    for cat, audio, lab in material(split):
        fr, _ = run_engine(audio, SR)
        pr = np.array([f["p_raw"] for f in fr])
        n = len(pr)
        y = np.full(n, -1)
        m = min(len(lab), n - LAG_HOPS)
        y[LAG_HOPS:LAG_HOPS + m] = lab[:m]
        nn = np.full(n, -40.0)
        W, H = int(1.0 * SR), int(0.1 * SR)
        cur = -40.0
        with torch.inference_mode():
            for e in range(H, audio.shape[0] + 1, H):
                x = audio[max(0, e - W):e]
                if np.abs(x).max() < 1e-5:
                    cur = -60.0
                else:
                    v = sep(torch.from_numpy(np.ascontiguousarray(x.T[None])).cuda())[0, 0, :, -H:].cpu().numpy()
                    mm = x[-H:]
                    cur = 10 * math.log10((np.mean(v ** 2) + 1e-10) / (np.mean(mm ** 2) + 1e-10))
                h = e // 441 + 2
                nn[h:h + 10] = cur
        PR.append(pr); NN.append(nn); Y.append(y); C.append(np.full(n, CATS.index(cat)))
        print(split, cat, "done")
    out = dict(pr=np.concatenate(PR), nn=np.concatenate(NN), y=np.concatenate(Y), cat=np.concatenate(C))
    np.savez_compressed(cache, **out)
    return out["pr"], out["nn"], out["y"], out["cat"]


def feats(pr, nn):
    mx = np.array([nn[max(0, i - 49):i + 1].max() for i in range(len(nn))])
    return np.stack([lg(pr), nn, mx], 1)


def report(name, P, y, cat):
    from sklearn.metrics import roc_auc_score
    ok = y >= 0
    r = dict(auc=round(float(roc_auc_score(y[ok], P[ok])), 3), acc=round(float(np.mean((P[ok] > 0.5) == (y[ok] == 1))), 3),
             recall=round(float(np.mean(P[y == 1] > 0.5)), 3), false_pos=round(float(np.mean(P[y == 0] > 0.5)), 3))
    lat = onset_latency(P, y)
    r["onset_ms_p50"], r["onset_ms_p90"] = float(np.median(lat)), float(np.percentile(lat, 90))
    r["by_category"] = {}
    for k, c in enumerate(CATS):
        m = (cat == k) & ok
        if m.any():
            d = dict(acc=round(float(np.mean((P[m] > 0.5) == (y[m] == 1))), 3), seconds=int(m.sum() / 100))
            if (m & (y == 0)).any():
                d["false_pos"] = round(float(np.mean(P[m & (y == 0)] > 0.5)), 3)
            if (m & (y == 1)).any():
                d["recall"] = round(float(np.mean(P[m & (y == 1)] > 0.5)), 3)
            r["by_category"][c] = d
    print(name, json.dumps(r))
    return r


def main():
    import torch
    torch.set_num_threads(2)
    import openunmix
    sep = openunmix.umxl(targets=["vocals"], device="cuda", niter=0, residual=False).eval()
    from sklearn.linear_model import LogisticRegression
    pr, nn, y, cat = series("train", sep, torch)
    X = feats(pr, nn)
    ok = y >= 0
    mu, sd = X[ok].mean(0), X[ok].std(0) + 1e-6
    clf = LogisticRegression(class_weight="balanced").fit((X[ok] - mu) / sd, y[ok])
    model = dict(w=clf.coef_[0].tolist(), b=float(clf.intercept_[0]) - 0.3, mu=mu.tolist(), sd=sd.tolist(),
                 features=["logit(p_dsp_raw)", "nn_db", "nn_db_max_0.5s"], context=1.0, hop=0.1)
    json.dump(model, open(os.path.join(ROOT, "voice", "sep_model.json"), "w"), indent=1)
    print("model", model)
    pr, nn, y, cat = series("test", sep, torch)
    X = feats(pr, nn)
    res = dict(model=model)
    res["dsp_only"] = report("dsp_only", smooth(1 / (1 + np.exp(-lg(pr)))), y, cat)
    z = ((X - np.array(model["mu"])) / np.array(model["sd"])) @ np.array(model["w"]) + model["b"]
    res["dsp+umx"] = report("dsp+umx", smooth(1 / (1 + np.exp(-z))), y, cat)
    json.dump(res, open(os.path.join(ROOT, "eval_results", "presence_final.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
