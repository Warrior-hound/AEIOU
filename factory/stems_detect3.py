"""Offline detector v3 on a recorded stems log. Per beat (~0.5 s), everything relative to THIS song's groove:
   steady kick = the kick at the song's strong level on consecutive beats; BUILD = the roll louder than the song's groove roll for 4 s+
   while there is no steady kick; GAP = kick and roll both collapse right after a build; DROP = the first strong kick after build (+ gap)."""
import json, sys
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
N = len(rows); t = np.arange(N) * .5
pw = lambda d: 10 ** (np.array(d) / 10); db = lambda p: 10 * np.log10(p + 1e-12)
kick = np.array([np.max(r['drumparts']['kick']) for r in rows])
roll = db(np.array([pw(r['drumparts']['snare']).mean() + pw(r['drumparts']['hats']).mean() for r in rows]))
def two_groups(x):
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2; a, b = x[x < c], x[x >= c]
        if not len(a) or not len(b): break
        lo, hi = a.mean(), b.mean()
    return (lo + hi) / 2, lo, hi
# the song's STRONG kick level: the upper group of the kick hits that are present at all (present = above the silent group)
c1, _, _ = two_groups(kick); present = kick[kick > c1]
kc, kweak, kstrong = two_groups(present)
strong = kick > kc
steady = np.array([strong[i] and strong[max(0, i - 1)] for i in range(N)])               # strong on this beat AND the one before
# the GROOVE's roll: the roll while the kick is steady (this song's normal)
g = roll[steady]; groove_hi = np.percentile(g, 90) if len(g) > 8 else np.percentile(roll, 70)
silent_kick, silent_roll = np.percentile(kick, 10), np.percentile(roll, 10)
print(f'this song: strong kick {kstrong:.1f} dB (split {kc:.1f}), groove roll up to {groove_hi:.1f} dB')
ev, above, build_end, gap_t, last_drop, in_build = [], 0, -99, -99, -99, False
for i in range(N):
    loud_roll = roll[i] > groove_hi and not steady[i]
    above = above + 1 if loud_roll else 0
    if above == 8: ev.append((t[i - 7], 'BUILD', f'roll {roll[i]:.1f} dB, above the groove roll ({groove_hi:.1f}) for 4 s, no steady kick')); in_build = True
    if in_build and above: build_end = t[i]
    collapse = kick[i] < (kweak + silent_kick) / 2 and roll[i] < (groove_hi + silent_roll) / 2
    if in_build and collapse and t[i] - build_end <= 1.5 and gap_t < build_end: gap_t = t[i]; ev.append((t[i], 'gap', f'kick {kick[i]:.0f} dB, roll {roll[i]:.0f} dB'))
    # DROP: the first strong kick after a build (with its gap), or 2 steady beats after a build without a gap
    if in_build and strong[i] and not loud_roll and roll[i] <= groove_hi and t[i] - build_end <= 4 and t[i] - last_drop > 20 and (gap_t >= build_end - .5 or steady[i]):   # only once the build is OVER
        ev.append((t[i], 'DROP', f'strong kick {kick[i]:.1f} dB after the build ({"with" if gap_t >= build_end - .5 else "without"} a gap)')); last_drop = t[i]; in_build = False
    if in_build and t[i] - build_end > 4: in_build = False
    if i and steady[i] and not steady[i - 1] and roll[i] <= groove_hi and not (ev and ev[-1][1] == 'DROP' and ev[-1][0] >= t[i] - 1): ev.append((t[i - 1], 'beat in', 'steady kick, no build before'))
for tt, k, w in ev: print(f'{tt:6.1f} s  {k:8s} {w}')
