"""Score the LIVE classical drop detector (reactor/reactor/classic_drop.py, exact code, fed the raw readings recorded in
factory/keys/<track>.npz) against the Demucs answer key (factory/keys/<track>.key.json: DROP + release = positives).
Tracks are split by a hash of their name: TUNE (~2/3) and TEST (~1/3, locked: only for the final score).
usage: python factory/score_classic.py [tune|test|all] [-v]"""
import hashlib, json, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "reactor"))
from reactor.classic_drop import ClassicDrop
KEYS = ROOT / "factory" / "keys"
which = sys.argv[1] if len(sys.argv) > 1 else "tune"; verbose = "-v" in sys.argv
split = lambda name: "test" if int(hashlib.md5(name.encode()).hexdigest(), 16) % 3 == 0 else "tune"
TOL = 0.5                                                     # a hit = within half a second of the key's kick (timing reported too)
tp = fp = fn = 0; hours = 0.0; lat = []; rows = []
for f in sorted(KEYS.glob("*.npz")):
    name = f.stem
    if which != "all" and split(name) != which: continue
    kf = f.with_suffix(".key.json")
    if not kf.exists(): continue
    key = [e["t"] for e in json.load(open(kf))["events"] if e["kind"] in ("DROP", "release")]
    z = np.load(f); d = ClassicDrop(44100); est = []
    n = len(z["raw_sub"])
    cols = {k: z["raw_" + k] for k in ("sub", "kick", "mid", "high", "air", "centroid", "flux")}
    for j in range(n):
        ev = []; d.step({k: float(v[j]) for k, v in cols.items()}, j * .01, ev)
        est += [e["t"] for e in ev if e["type"] == "classic_drop"]
    used = set(); m = 0
    for g in key:
        c = [(abs(t - g), q) for q, t in enumerate(est) if abs(t - g) <= TOL and q not in used]
        if c: _, q = min(c); used.add(q); m += 1; lat.append((est[q] - g) * 1000)
    tp += m; fp += len(est) - m; fn += len(key) - m; hours += n / 100 / 3600
    rows.append((name, key, est, m))
    if verbose: print(f"{name[:40]:40s} key {[round(x, 1) for x in key]}  live {[round(x, 1) for x in est]}  matched {m}")
P_ = tp / max(1, tp + fp); R_ = tp / max(1, tp + fn)
print(f"[{which}] {len(rows)} tracks, {hours * 60:.0f} min: precision {P_:.2f}  recall {R_:.2f}  (hit {tp}, false {fp}, missed {fn}) "
      f"| false/h {fp / max(hours, 1e-9):.1f} | timing vs key: median {np.median(lat) if lat else 0:+.0f} ms, p90 |{np.percentile(np.abs(lat), 90) if lat else 0:.0f}| ms")
