"""Offline detector v2 on a recorded stems log - at the music's own scale (0.5 s ~ one beat), everything relative to the song."""
import json, sys
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
N = len(rows); t = np.arange(N) * .5
pw = lambda d: 10 ** (np.array(d) / 10)
db = lambda p: 10 * np.log10(p + 1e-12)
kick = np.array([np.max(r['drumparts']['kick']) for r in rows])                       # strongest kick hit in each half second
roll = db(np.array([pw(r['drumparts']['snare']).mean() + pw(r['drumparts']['hats']).mean() for r in rows]))
drums = db(np.array([pw(r['stems']['drums']['db']).mean() for r in rows]))
voc = db(np.array([pw(r['stems']['vocals']['db']).mean() for r in rows]))
def smooth(x, w): return np.convolve(x, np.ones(w) / w, 'same')
def two_groups(x):                                                                       # 1-D 2-means split (the song's own two levels)
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2; a, b = x[x < c], x[x >= c]
        if not len(a) or not len(b): break
        lo, hi = a.mean(), b.mean()
    return (lo + hi) / 2, lo, hi
k2 = smooth(kick, 4)                                                                     # 2 s of beats
kc, klo, khi = two_groups(k2)
strong = k2 > kc
# hysteresis: a change of state must hold 2 s (4 steps)
st = strong.copy()
for i in range(1, N): st[i] = st[i - 1] if strong[max(0, i - 3): i + 1].mean() not in (0, 1) and strong[i] != st[i - 1] else strong[i]
def slope(x, i, w=8):
    a = max(0, i - w + 1); y = x[a: i + 1]
    return 0 if len(y) < 4 else np.polyfit(np.arange(len(y)), y, 1)[0] * w            # dB change over the last 4 s
rc, rlo, rhi = two_groups(roll)
print(f'kick levels in this song: weak {klo:.1f} dB, strong {khi:.1f} dB (split {kc:.1f}); roll levels {rlo:.1f} / {rhi:.1f} dB')
ev, build_run, last_build_end, last_drop = [], 0, -99, -99
for i in range(N):
    rising = (not st[i]) and roll[i] > rc and slope(roll, i) > 0 and (slope(roll, i) > 2 or slope(voc, i) > 3)
    build_run = build_run + 1 if rising else (build_run if (not st[i] and roll[i] > rc) else 0)
    if rising and build_run == 1: ev.append((t[i], 'build?', f'roll +{slope(roll, i):.1f} dB / 4 s, vocals {slope(voc, i):+.1f}'))
    if build_run >= 8: last_build_end = t[i]                                             # a build that rose for 4 s+
    if i >= 4 and (not st[i]) and drums[i] < drums[i - 4: i].mean() - 12 and t[i] - last_build_end < 3: ev.append((t[i], 'gap', f'drums fell {drums[i - 4: i].mean() - drums[i]:.0f} dB'))
    if i and st[i] and not st[i - 1]:
        j = i
        while j > 0 and kick[j - 1] > kc: j -= 1                                       # back up to the first strong hit
        if t[i] - last_build_end < 6 and t[i] - last_drop > 20: ev.append((t[j], 'DROP', f'kick strong after a build (build ended {last_build_end:.1f} s)')); last_drop = t[i]
        else: ev.append((t[j], 'beat in', 'kick strong, no build right before'))
        build_run = 0
    if st[i] and i and not st[i - 1]: pass
for tt, k, w in ev: print(f'{tt:6.1f} s  {k:8s} {w}')
