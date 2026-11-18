"""Plot a recorded stems log the way stems.html draws it: each lane's waveform (min/max per 10 ms), in time chunks."""
import json, sys, glob
import numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
path, outp, chunk = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 64
rows = [json.loads(l) for l in open(path, encoding='utf-8')]
L = ['drums', 'kick', 'snare', 'hats', 'bass', 'vocals', 'other']
COL = {'drums': '#ff5064', 'kick': '#ff7878', 'snare': '#ffbe78', 'hats': '#ffe6a0', 'bass': '#ffa028', 'vocals': '#78dcff', 'other': '#b478ff'}
mn = {k: [] for k in L}; mx = {k: [] for k in L}
for r in rows:
    for k in ['drums', 'bass', 'vocals', 'other']: mn[k] += r['stems'][k]['mn']; mx[k] += r['stems'][k]['mx']
    for k in ['kick', 'snare', 'hats']: a = list(np.sqrt(10 ** (np.array(r['drumparts'][k]) / 10)) * 1.4); mn[k] += [-x for x in a]; mx[k] += a
n = len(mn['drums']); T = n * .01
for c, t0 in enumerate(np.arange(0, T, chunk)):
    a, b = int(t0 * 100), int(min(T, t0 + chunk) * 100)
    fig, ax = plt.subplots(len(L), 1, figsize=(20, 9), sharex=True, facecolor='#09090f')
    for axi, k in zip(ax, L):
        lo, hi = np.array(mn[k][a:b]), np.array(mx[k][a:b]); pk = max(1e-4, np.max(np.abs(np.concatenate([np.array(mn[k]), np.array(mx[k])]))))
        x = np.arange(a, b) * .01
        axi.fill_between(x, lo / pk, hi / pk, color=COL[k], linewidth=0); axi.set_ylim(-1, 1); axi.set_facecolor('#09090f')
        axi.set_yticks([]); axi.set_ylabel(k, rotation=0, ha='right', color=COL[k]); axi.tick_params(colors='#aaa')
        for s in axi.spines.values(): s.set_visible(False)
        axi.set_xticks(np.arange(np.ceil(t0 / 2) * 2, t0 + chunk, 2), minor=True); axi.grid(which='both', axis='x', color='#333', lw=.5)
    ax[-1].set_xticks(np.arange(np.ceil(t0 / 4) * 4, t0 + chunk, 4)); ax[-1].set_xlabel('seconds into the recording', color='#aaa')
    plt.tight_layout(); f = outp.replace('.png', f'_{c}.png'); plt.savefig(f, dpi=62, facecolor='#09090f'); plt.close(); print(f)
