"""Offline detector v4 on a recorded stems log, CAUSAL (each beat only sees the past, exactly like the live page).
What the waveforms of real drops show (Animals-like song + Mandala):
  GROOVE  = the kick at this song's strong level on 4+ beats in a row (a fill or a lone hit is not a groove).
  AWAY    = time since the groove last ran. A fill is < 2 bars; a break / build is longer.
  TENSION = during the away stretch something got louder than it ever is in the groove: the roll, the synths (riser) or the
            vocals, each against ITS OWN groove level (90th percentile while the groove runs).
  CUT     = the drums fall near this song's silence (kick and roll both) - the moment before the drop.
  DROP    = after a long away stretch with tension and a cut, the strong kick is back on 2 beats in a row (timestamp = 1st).
usage: python factory/stems_detect4.py LOG [first_row last_row]"""
import json, sys
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
a, b = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, len(rows))
rows = rows[a:b]
pw = lambda d: 10 ** (np.array(d) / 10); db = lambda p: float(10 * np.log10(p + 1e-12))
# old logs contain FAKE stretches (paused audio re-separated): the same slice again -> kick shape correlates ~1 with the last one
def fake(i):
    if i == 0: return False
    x, y = np.array(rows[i]['drumparts']['kick']), np.array(rows[i - 1]['drumparts']['kick'])
    return x.std() > 0 and y.std() > 0 and np.corrcoef(x, y)[0, 1] > .97
def two_groups(x):
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2; u, v = x[x < c], x[x >= c]
        if not len(u) or not len(v): break
        lo, hi = u.mean(), v.mean()
    return (lo + hi) / 2, lo, hi
H, ev = [], []
S = dict(known=False, run=0, away=0, tension=0, cut=-1, last_drop=-99, said_build=False, said_cut=False)
for i, r in enumerate(rows):
    if fake(i): S.update(known=False, run=0, away=0, tension=0, cut=-1, said_build=False, said_cut=False); continue   # paused = live 'idle': a resume is not a drop
    k = max(r['drumparts']['kick']); roll = db(pw(r['drumparts']['snare']).mean() + pw(r['drumparts']['hats']).mean())
    pr = pw(r['drumparts']['snare']) + pw(r['drumparts']['hats']); sq = float(pr.mean() / pr.max())   # SQUEEZE: hits merging into a solid band
    oth, voc = db(pw(r['stems']['other']['db']).mean()), db(pw(r['stems']['vocals']['db']).mean())
    t = (a + i) * .5
    H.append(dict(k=k, r=roll, o=oth, v=voc, s=sq, t=t))
    if len(H) < 40: continue                                    # learning this song (20 s)
    ks = np.array([h['k'] for h in H]); c1, _, _ = two_groups(ks); kc, kweak, _ = two_groups(ks[ks > c1])
    top = ks[ks > kc]; kc = top.mean() - 2 * top.std()        # FULL kick: inside the spread of this song's strong kicks
    strong = k > kc
    S['run'] = S['run'] + 1 if strong else 0
    groove = [h for j, h in enumerate(H) if j >= 3 and all(H[j - q]['k'] > kc for q in range(4))]
    if len(groove) < 8: continue
    hi = {q: np.percentile([h[q] for h in groove], 90) for q in 'rovs'}
    med_r = np.median([h['r'] for h in groove]); sil_k, sil_r = np.percentile(ks, 5), np.percentile([h['r'] for h in H], 5)
    if S['run'] >= 4: S.update(known=True, away=0, tension=0, cut=-1, said_build=False, said_cut=False); continue   # in the groove
    if not S['known']: continue                                 # after a pause / seek: wait for the groove, we don't know where we are
    S['away'] += 1
    audible = roll > (med_r + sil_r) / 2                        # squeeze only means something while the roll is heard
    loud = [q for q in 'rovs' if {'r': roll, 'o': oth, 'v': voc, 's': sq if audible else 0}[q] > hi[q]]
    S['tension'] = S['tension'] + 1 if loud else max(0, S['tension'] - 0) # beats with something louder than the groove ever is
    if S['away'] >= 8 and S['tension'] >= 2 and not S['said_build']:
        ev.append((t, 'BUILD', 'louder than the groove: ' + ','.join({'r': 'roll', 'o': 'synths', 'v': 'vocals', 's': 'roll squeezing'}[q] for q in loud) if loud else 'tension so far')); S['said_build'] = True
    if k < (kweak + sil_k) / 2 and roll < (med_r + sil_r) / 2:
        S['cut'] = t
        if S['said_build'] and not S['said_cut']: ev.append((t, 'drums cut', f'kick {k:.0f} roll {roll:.0f}')); S['said_cut'] = True
    # DROP: strong kick on 2 beats in a row, after a long away stretch that had tension and a cut within the last 8 s
    if S['run'] == 2 and S['away'] >= 8 + 2 and S['tension'] >= 2 and S['cut'] >= t - 8 and t - S['last_drop'] > 20:
        ev.append((t - .5, 'DROP', f"away {S['away'] * .5:.0f} s, tension {S['tension'] * .5:.1f} s, cut {t - S['cut']:.1f} s before")); S['last_drop'] = t
for tt, kind, why in ev: print(f'{tt:6.1f} s  {kind:9s} {why}')
