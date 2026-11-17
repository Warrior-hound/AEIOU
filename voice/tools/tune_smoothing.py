"""Re-fit the DSP presence logistic model for several feature-smoothing / attack settings using the
cached RAW features (presence_{train,test}.npz), to trade latency against accuracy."""
import math
import sys

import numpy as np

from fit_presence import CACHE, evaluate
import os


def ema(R, g, tau, dt=0.01):
    out = np.zeros_like(R)
    a = 1 - math.exp(-dt / tau)
    for gi in np.unique(g):
        idx = np.nonzero(g == gi)[0]
        s = R[idx[0]].copy()
        for i in idx:
            s += a * (R[i] - s)
            out[i] = s
    return out


def main():
    from sklearn.linear_model import LogisticRegression
    import fit_presence
    tr = dict(np.load(os.path.join(CACHE, "presence_train.npz")))
    te = dict(np.load(os.path.join(CACHE, "presence_test.npz")))
    for tau in (0.02, 0.03, 0.06):
        for att in (0.02, 0.04):
            Ftr = ema(tr["R"], tr["g"], tau)
            Fte = ema(te["R"], te["g"], tau)
            ok = tr["y"] >= 0
            mu, sd = Ftr[ok].mean(0), Ftr[ok].std(0) + 1e-6
            clf = LogisticRegression(C=0.3, max_iter=3000, class_weight="balanced").fit(np.clip((Ftr[ok] - mu) / sd, -6, 6), tr["y"][ok])
            model = dict(mu=mu.tolist(), sd=sd.tolist(), w=clf.coef_[0].tolist(), b=float(clf.intercept_[0]) - 0.5)
            fit_presence.smooth.__defaults__ = (0.01, att, 0.25)
            r = evaluate(model, dict(te, F=Fte))
            print(f"tau {tau:.2f} attack {att:.2f}: acc {r['acc']:.3f} auc {r['auc']:.3f} fp {r['false_pos_rate']:.3f} "
                  f"recall {r['recall']:.3f} onset p50 {r['onset_latency_ms']['p50']:.0f} p90 {r['onset_latency_ms']['p90']:.0f}  "
                  f"instr_fp {r['by_category']['instrumental']['false_pos']}")


if __name__ == "__main__":
    main()
