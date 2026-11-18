"""Simulate the INSTANT drop: armed by the stem detector's past (it knows the music only up to ~1.5 s ago), fired on the first FULL
kick heard NOW (raw audio, no delay) if the full kick was absent for 8+ beats and the roll (snare+hats) is not above the groove."""
import json, sys
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
pw = lambda d: 10 ** (np.array(d) / 10); db = lambda p: float(10 * np.log10(p + 1e-12))
def two_groups(x):
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2; u, v = x[x < c], x[x >= c]
        if not len(u) or not len(v): break
        lo, hi = u.mean(), v.mean()
    return (lo + hi) / 2, lo, hi
def fake(i):
    if i == 0: return False
    x, y = np.array(rows[i]['drumparts']['kick']), np.array(rows[i - 1]['drumparts']['kick'])
    return x.std() > 0 and y.std() > 0 and np.corrcoef(x, y)[0, 1] > .97
H, S, ST = [], dict(known=False, run=0, away=0, tension=0, last=-99, nofull=0), []   # ST = stem-side state per hop (armed?)
for i, r in enumerate(rows):
    if fake(i): S.update(known=False, run=0, away=0, tension=0); ST.append(False); continue
    k = max(r['drumparts']['kick']); roll = db(pw(r['drumparts']['snare']).mean() + pw(r['drumparts']['hats']).mean())
    oth, voc = db(pw(r['stems']['other']['db']).mean()), db(pw(r['stems']['vocals']['db']).mean())
    pr = pw(r['drumparts']['snare']) + pw(r['drumparts']['hats']); sq = float(pr.mean() / pr.max())
    H.append(dict(k=k, r=roll, o=oth, v=voc, s=sq)); t = i * .5
    armed_now = False
    if len(H) >= 40:
        ks = np.array([h['k'] for h in H]); c1, _, _ = two_groups(ks); kc0, kweak, _ = two_groups(ks[ks > c1])
        top = ks[ks > kc0]; kfull = top.mean() - 2 * top.std()
        groove = [h for j, h in enumerate(H) if j >= 3 and all(H[j - q]['k'] > kfull for q in range(4))]
        if len(groove) >= 8:
            hi = {q: np.percentile([h[q] for h in groove], 90) for q in 'rovs'}
            med_r = np.median([h['r'] for h in groove]); sil_r = np.percentile([h['r'] for h in H], 5)
            # ---- FAST side (what the raw audio shows NOW): first full kick after 8+ beats without one, roll not above the groove
            stem_armed = len(ST) >= 3 and ST[-3]                                   # the stems' knowledge is 1.5 s old
            if stem_armed and k > kfull and S['nofull'] >= 8 and roll <= hi['r'] and t - S['last'] > 20:
                print(f'{t:6.1f} s  FAST DROP   (roll {roll:.1f} vs groove {hi["r"]:.1f})'); S['last'] = t
            elif stem_armed and k > kfull and S['nofull'] >= 8:
                print(f'{t:6.1f} s  rejected    full kick but roll {roll:.1f} above groove {hi["r"]:.1f}')
            S['nofull'] = 0 if k > kfull else S['nofull'] + 1
            # ---- STEM side (slow): armed = a real build seen (no groove 5 s+, tension)
            S['run'] = S['run'] + 1 if k > kfull else 0
            if S['run'] >= 4: S.update(known=True, away=0, tension=0)
            elif S['known']:
                S['away'] += 1
                audible = roll > (med_r + sil_r) / 2
                if any({'r': roll, 'o': oth, 'v': voc, 's': sq if audible else 0}[q] > hi[q] for q in 'rovs'): S['tension'] += 1
            armed_now = S['known'] and S['away'] >= 10 and S['tension'] >= 2
    ST.append(armed_now)
