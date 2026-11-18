"""Plot a recorded stems log (numbers only): each lane's loudness over the whole song, smoothed to 0.25 s, dB relative to its own peak."""
import json, sys, glob
import numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
path = sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob('factory/stems_log/*.jsonl'))[-1]
out = sys.argv[2] if len(sys.argv) > 2 else 'stems_plot.png'
rows = [json.loads(l) for l in open(path, encoding='utf-8')]
lanes = {k: [] for k in ['drums', 'kick', 'snare', 'hats', 'bass', 'vocals', 'other']}
for r in rows:
    for k in ['drums', 'bass', 'vocals', 'other']: lanes[k] += r['stems'][k]['db']
    for k in ['kick', 'snare', 'hats']: lanes[k] += r['drumparts'][k]
t = np.arange(len(lanes['drums'])) * .01
fig, ax = plt.subplots(len(lanes), 1, figsize=(18, 11), sharex=True)
for a, (k, v) in zip(ax, lanes.items()):
    v = np.array(v); p = 10 ** (v / 10); w = 25
    sm = 10 * np.log10(np.convolve(p, np.ones(w) / w, 'same') + 1e-12)
    a.fill_between(t, -60, np.maximum(sm - sm.max(), -60), color='C0' if k in ('drums', 'kick', 'snare', 'hats') else 'C1')
    a.set_ylim(-60, 2); a.set_ylabel(k, rotation=0, ha='right'); a.grid(alpha=.3)
ax[-1].set_xlabel('seconds'); ax[-1].set_xticks(np.arange(0, t[-1], 10))
plt.tight_layout(); plt.savefig(out, dpi=70); print(out, len(t) * .01, 's')
