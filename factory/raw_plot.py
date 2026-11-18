"""Plot the CLASSICAL raw-mix readings of a recorded stems log (what the live detector hears): per lane, smoothed to 0.25 s,
each relative to its own song range. usage: raw_plot.py LOG OUT.png [first_row last_row]"""
import json, sys
import numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
if len(sys.argv) > 4: rows = rows[int(sys.argv[3]):int(sys.argv[4])]
L = ['sub', 'kick', 'lowmid', 'mid', 'high', 'air', 'centroid', 'flux']
v = {k: np.concatenate([r['raw'][k] for r in rows]).astype(float) for k in L}
t = np.arange(len(v['sub'])) * .01
fig, ax = plt.subplots(len(L), 1, figsize=(20, 12), sharex=True, facecolor='#0a0a10')
for a, k in zip(ax, L):
    x = v[k]; w = 25; xs = np.convolve(x, np.ones(w) / w, 'same')
    a.plot(t, x, color='#555', lw=.3); a.plot(t, xs, color='#ffcc55' if k not in ('centroid', 'flux') else '#66ddff', lw=1)
    lo, hi = np.percentile(x, 1), np.percentile(x, 99.5); a.set_ylim(lo, hi + (hi - lo) * .05)
    a.set_facecolor('#0a0a10'); a.tick_params(colors='#aaa', labelsize=7); a.set_ylabel(k, color='#ddd', rotation=0, ha='right')
    for s in a.spines.values(): s.set_color('#333')
ax[-1].set_xticks(np.arange(0, t[-1], 8)); ax[-1].set_xlabel('seconds into the clip', color='#aaa')
plt.tight_layout(); plt.savefig(sys.argv[2], dpi=70, facecolor='#0a0a10')
