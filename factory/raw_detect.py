"""CLASSICAL drop detector on the RAW mix readings only (no Demucs), causal, 10 ms resolution - the live detector's logic.
Everything relative to THIS song so far (its stats are refreshed every 0.5 s from the past only):
  LOW     = sub + kick band energy; LOWPK = its peak over the last 0.5 s (kicks pulse, the peak says 'is the low end there').
  PRESENT = the upper level of LOWPK in this song (2-group split); DIP = LOWPK below its own normal range while present
            (5th percentile) - a vacuum, or the low end clearly weakened (a lighter section).
  BUILD   = while (or just before) the low end is in a vacuum, the centroid, the air band or the flux (roll density) go above
            what they ever are while the low end is present (90th percentile) - risers, white noise, rolls.
  KICK    = a slam must ATTACK like a kick: the low end jumping over 30 ms at least as sharply as this song's normal kicks
            (bass entering swells slowly; weak kicks inside a build attack softly).
  DROP    = the first 10 ms frame where LOW is back at the present level with a kick attack after a vacuum of 1 s+ that had a build in it
            (or in the 16 s before it). A vacuum without a build = 'low end back' (a lighter section ending), not a drop.
usage: raw_detect.py LOG [first_row last_row]   (prints times relative to the first row)"""
import json, sys
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
a, b = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, len(rows))
rows = rows[a:b]
cat = lambda k: np.concatenate([r['raw'][k] for r in rows]).astype(float)
P = lambda d: 10 ** (d / 10)
low = 10 * np.log10(P(cat('sub')) + P(cat('kick')) + 1e-12)
cen, air, flux = cat('centroid'), cat('air'), cat('flux')
N = len(low); DT = .01
sm = lambda x, w: np.convolve(x, np.ones(w) / w)[:len(x)]                       # causal moving average
cen_s, air_s, flux_s = sm(cen, 50), sm(air, 50), sm(flux, 50)                    # 0.5 s, past only
lowpk = np.array([low[max(0, i - 49): i + 1].max() for i in range(N)])          # peak of the last 0.5 s
rise = np.r_[np.zeros(3), low[3:] - low[:-3]]                                    # low-end jump over 30 ms: a KICK attacks sharply, a bass swells
risepk = np.array([rise[max(0, i - 49): i + 1].max() for i in range(N)])        # sharpest attack in the last 0.5 s
def two_groups(x):
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2; u, v = x[x < c], x[x >= c]
        if not len(u) or not len(v): break
        lo, hi = u.mean(), v.mean()
    return (lo + hi) / 2, lo, hi
st = None; vac_t = None; back_t = None; tension_t = -1e9; last_drop = -1e9; ev = []
for i in range(N):
    t = i * DT
    if i % 50 == 0 and i >= 2000:                                                # refresh this song's stats every 0.5 s (after 20 s)
        h = lowpk[:i:10]; mid, vlo, vhi = two_groups(h)
        pres = h > mid
        st = dict(mid=np.percentile(h[pres], 5), pres=vhi - 1.0 * h[pres].std(),   # DIP = below the low end's own normal range (5th pct while present)
                  kick=np.percentile(risepk[:i:10][pres], 25),             # a normal kick attack in this song's groove
                  cen=np.percentile(cen_s[:i:10][pres], 90), air=np.percentile(air_s[:i:10][pres], 90), flux=np.percentile(flux_s[:i:10][pres], 90))
    if st is None: continue
    loud = [n for n, x, ref in (('centroid', cen_s[i], st['cen']), ('air', air_s[i], st['air']), ('roll', flux_s[i], st['flux'])) if x > ref]
    if loud: tension_t = t
    if lowpk[i] < st['mid']:                                                    # in a DIP (vacuum / weakened low end)
        if vac_t is None: vac_t = t; vac_why = set(); vac_min = lowpk[i]; vac_ref = st['pres']; in_dip = 0.0
        vac_why |= set(loud); vac_min = min(vac_min, lowpk[i]); in_dip += DT; back_t = None
    elif vac_t is not None:
        depth = vac_ref - vac_min
        real = depth >= 12 or in_dip >= 4       # the low end really gone (>94 % of its power) or weakened for a long stretch; else a fill
        slam = low[i] > st['pres'] and rise[max(0, i - 3): i + 1].max() >= st['kick']   # back at full WITH a kick attack, at THIS frame
        if slam and in_dip >= 1.0 and real and vac_why and t - last_drop > 20:      # ...and the build happened DURING the dip
            ev.append((t, 'DROP', f'low end slams back after {in_dip:.1f} s down ({depth:.0f} dB), build during it: {",".join(sorted(vac_why))}')); last_drop = t; vac_t = None
        else:
            back_t = t if back_t is None else back_t
            if t - back_t >= 2:                                                 # the low end has really been back for 2 s: the dip is over
                if in_dip >= 1.0: ev.append((back_t, 'fill' if not real else 'low back', f'{in_dip:.1f} s down, {depth:.0f} dB' + ('' if vac_why else ', no build during it')))
                vac_t = None
for t, k, w in ev: print(f'{t:7.2f} s  {k:9s} {w}')
