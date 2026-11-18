"""Stream every labelled free track (10 ms blocks, causal) through reactor.classic_drop and compare with the teacher's drop
labels (heuristic: any low-end return after a >= 2-bar gap - NOT human-verified). Prints per track + totals."""
import glob, json, os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from eval.run_eval import free_items, load, _low_priority
from reactor.classic_drop import ClassicDrop
_low_priority()
TOL = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
tp = fp = fn = 0; hours = 0.0; errs = []
for it in free_items(None):
    x, sr = load(it["path"]); det = ClassicDrop(sr); B = int(sr * .01); evs = []
    for i in range(0, len(x), B):
        evs += [e for e in det.process(x[i:i + B], (i + min(B, len(x) - i)) / sr) if e["type"] == "classic_drop"]
    gt = it["ref"]["drops"]; est = [e["t"] for e in evs]; used = set(); m = 0
    for g in gt:
        c = [(abs(t - g), k) for k, t in enumerate(est) if abs(t - g) <= TOL and k not in used]
        if c: d, k = min(c); used.add(k); m += 1; errs.append((est[k] - g) * 1000)
    tp += m; fp += len(est) - m; fn += len(gt) - m; hours += len(x) / sr / 3600
    print(f"{os.path.basename(it['path'])[:44]:44s} labels {len(gt)} found {len(est)} matched {m} | est {[round(t,1) for t in est]} | labels {[round(g,1) for g in gt]}", flush=True)
print(f"\nTOTAL: precision {tp/max(1,tp+fp):.2f}  recall {tp/max(1,tp+fn):.2f}  (tp {tp} fp {fp} fn {fn}), {fp/hours:.1f} unmatched drops/h, |err| median {np.median(np.abs(errs)) if errs else 0:.0f} ms")
