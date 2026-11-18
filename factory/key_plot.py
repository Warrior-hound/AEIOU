"""Plot one track's Demucs stems + raw low end from factory/keys/<name>.npz, with the answer key (green = DROP, yellow =
release, grey = beat in) and the live detector's drops (red). usage: key_plot.py NAME_PART OUT.png [t0 t1]"""
import json, sys
from pathlib import Path
import numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
ROOT = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT / "reactor"))
from reactor.classic_drop import ClassicDrop
f = next(p for p in sorted((ROOT / "factory/keys").glob("*.npz")) if sys.argv[1] in p.name); z = np.load(f)
key = json.load(open(f.with_suffix(".key.json")))["events"]
d = ClassicDrop(44100); live = []; cols = {k: z["raw_" + k] for k in ("sub", "kick", "mid", "high", "air", "centroid", "flux")}
for j in range(len(cols["sub"])):
    ev = []; d.step({k: float(v[j]) for k, v in cols.items()}, j * .01, ev); live += [e["t"] for e in ev if e["type"] == "classic_drop"]
P = lambda x: 10 ** (x / 10)
lanes = [("kick (stem)", z["kick"]), ("snare+hats (stem)", 10 * np.log10(P(z["snare"]) + P(z["hats"]))), ("bass (stem)", z["bass"]),
         ("synths (stem)", z["other"]), ("vocals (stem)", z["vocals"]), ("RAW low (sub+kick)", 10 * np.log10(P(z["raw_sub"]) + P(z["raw_kick"]))),
         ("RAW centroid", z["raw_centroid"]), ("RAW air", z["raw_air"])]
t = np.arange(len(z["kick"])) * .01; a, b = (float(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 else (0, t[-1])
m = (t >= a) & (t <= b)
fig, ax = plt.subplots(len(lanes), 1, figsize=(20, 12), sharex=True, facecolor='#0a0a10')
for A, (nm, v) in zip(ax, lanes):
    vs = np.convolve(v, np.ones(25) / 25, 'same'); A.plot(t[m], v[m], color='#444', lw=.3); A.plot(t[m], vs[m], color='#ffcc55', lw=.9)
    lo, hi = np.percentile(v[m], 1), np.percentile(v[m], 99.5); A.set_ylim(lo, hi + (hi - lo) * .05)
    A.set_facecolor('#0a0a10'); A.tick_params(colors='#aaa', labelsize=7); A.set_ylabel(nm, color='#ddd', rotation=0, ha='right', fontsize=8)
    for e in key:
        if a <= e['t'] <= b: A.axvline(e['t'], color={'DROP': '#33ff66', 'release': '#ffee33', 'beat in': '#888888'}[e['kind']], lw=1.5)
    for x in live:
        if a <= x <= b: A.axvline(x, color='#ff3344', lw=1.5, ls='--')
ax[-1].set_xticks(np.arange(int(a), b, 10 if b - a > 120 else 4)); ax[-1].set_xlabel(f.stem + '   green=key DROP  yellow=key release  grey=beat in  red dashed=LIVE drop', color='#ccc')
plt.tight_layout(); plt.savefig(sys.argv[2], dpi=65, facecolor='#0a0a10')
