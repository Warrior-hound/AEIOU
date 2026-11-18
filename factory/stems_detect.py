"""Offline drop / build detector on a recorded stems log (numbers only). Everything relative to this song.
   python stems_detect.py LOG   -> prints the builds and drops it finds, with times, and the evidence"""
import json, sys
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
def lane(k, part=False): return np.array(sum((r['drumparts' if part else 'stems'][k] if part else r['stems'][k]['db'] for r in rows), []))
E = {k: lane(k) for k in ['drums', 'bass', 'vocals', 'other']}
E.update({k: lane(k, True) for k in ['kick', 'snare', 'hats']})
HOP = 25                                                     # 0.25 s steps
def per_step(x):                                             # power mean per step -> dB
    n = len(x) // HOP; p = 10 ** (x[: n * HOP].reshape(n, HOP) / 10); return 10 * np.log10(p.mean(1) + 1e-12)
def peaks_per_step(x):                                       # the step's strongest 10 ms (hits)
    n = len(x) // HOP; return x[: n * HOP].reshape(n, HOP).max(1)
S = {k: per_step(v) for k, v in E.items()}
K = peaks_per_step(E['kick'])
N = len(K); t = np.arange(N) * HOP * .01
# each lane relative to ITS OWN song distribution: 0 = its quiet floor (10th pct), 1 = its loud level (90th pct)
def rel(x): lo, hi = np.percentile(x, 10), np.percentile(x, 90); return np.clip((x - lo) / max(1e-6, hi - lo), 0, 1.3)
R = {k: rel(v) for k, v in S.items()}; Kr = rel(K)
roll = (R['snare'] + R['hats']) / 2
# kick IN = a strong steady kick: its hits near the song's loud kick level for >= 1 s (4 steps) - stray single hits don't count
kick_hit = Kr > .7
kick_in = np.array([kick_hit[max(0, i - 3): i + 1].mean() >= .75 for i in range(N)])
# the roll's trend over the last 4 s (16 steps): linear slope, per 4 s
def slope(x, i, w=16):
    a = max(0, i - w + 1); y = x[a: i + 1]
    if len(y) < 6: return 0
    xs = np.arange(len(y)); return np.polyfit(xs, y, 1)[0] * w
events, build_start, last_drop = [], None, -99
for i in range(N):
    rising = slope(roll, i) > .25 or slope(R['vocals'], i) > .3 or slope(R['other'], i) > .3
    building = (not kick_in[i]) and roll[i] > .4 and rising
    if building and build_start is None: build_start = t[i]; events.append((t[i], 'build starts', f'roll {roll[i]:.2f}, roll slope {slope(roll, i):.2f}, vocals slope {slope(R["vocals"], i):.2f}'))
    if not building and build_start is not None and not kick_in[i] and roll[i] < .15:      # the gap: everything drops out
        events.append((t[i], 'gap (pre-drop)', f'roll fell to {roll[i]:.2f}'))
    # the DROP: a steady kick arrives (first step of kick_in) after a build that ended within the last ~4 s
    if i and kick_in[i] and not kick_in[i - 1]:
        first_hit = t[max(0, i - 3)]                                                     # the slam was the first of those 4 steps
        if build_start is not None and t[i] - last_drop > 20:
            events.append((first_hit, 'DROP', f'steady kick in after a build from {build_start:.1f} s'))
            last_drop = t[i]
        else: events.append((first_hit, 'beat in', 'steady kick, no build before'))
        build_start = None
    if kick_in[i] and build_start is not None and t[i] - build_start > 30: build_start = None
for tt, k, why in events: print(f'{tt:6.1f} s  {k:15s} {why}')
