"""ANSWER KEY for drops from the Demucs stems (factory/keys/*.npz), OFFLINE with look-ahead (the whole song is known):
per 0.5 s hop, everything relative to THIS song:
  FULL KICK = this song's kick above its weak/strong split (2-group split twice); GROOVE = full kick 4 hops in a row.
  CANDIDATE = the groove starts and HOLDS (full kick on >= 6 of the next 8 hops = really back, not a lone hit / fake-out)
              after >= 4 s without the groove.
  BUILD     = in that gap something louder than the groove ever is (roll, roll squeeze, synths/riser, vocals; song's 90th pct).
  CUT       = in the last 8 s before it, kick and roll near this song's silence.
  -> DROP (build + cut), RELEASE (build, no cut), BEAT IN (no build). Time = the first 10 ms frame of the full kick.
writes factory/keys/<name>.key.json and prints a summary.   usage: python factory/drop_key.py [name filter]"""
import glob, json, os, sys
from pathlib import Path
import numpy as np
KEYS = Path(__file__).resolve().parent / "keys"
P = lambda d: 10 ** (np.asarray(d, float) / 10); DB = lambda p: 10 * np.log10(p + 1e-12)
def two_groups(x):
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2; u, v = x[x < c], x[x >= c]
        if not len(u) or not len(v): break
        lo, hi = u.mean(), v.mean()
    return (lo + hi) / 2, lo, hi
def judge(z):
    n = len(z["kick"]) // 50; H = lambda a: np.asarray(a[:n * 50], float).reshape(n, 50)
    kf = H(z["kick"]); k = kf.max(1)
    pr = P(H(z["snare"])) + P(H(z["hats"])); roll = DB(pr.mean(1)); sq = pr.mean(1) / (pr.max(1) + 1e-30)
    oth, voc = DB(P(H(z["other"])).mean(1)), DB(P(H(z["vocals"])).mean(1))
    c1, _, _ = two_groups(k); kc0, kweak, _ = two_groups(k[k > c1]); kfull = kc0   # PRESENT kick: above the weak/strong split
    # (sections differ in kick level by several dB; bursts and fake-outs are rejected by the look-ahead 'holds' rule below)
    full = k > kfull
    groove = np.array([i >= 3 and full[i - 3:i + 1].all() for i in range(n)])
    g = groove | np.r_[groove[1:], False] | np.r_[groove[2:], False, False] | np.r_[groove[3:], False, False, False]  # hops inside a groove run
    if g.sum() < 8: return [], dict(kfull=kfull)
    hi = dict(r=np.percentile(roll[g], 90), o=np.percentile(oth[g], 90), v=np.percentile(voc[g], 90), s=np.percentile(sq[g], 90))
    medR, silK, silR = np.median(roll[g]), np.percentile(k, 5), np.percentile(roll, 5)
    audible = roll > (medR + silR) / 2
    loud = {"roll": roll > hi["r"], "synths": oth > hi["o"], "vocals": voc > hi["v"], "squeeze": (sq > hi["s"]) & audible}
    cut = (k < (kweak + silK) / 2) & (roll < (medR + silR) / 2)
    ev = []; last_end = None; i = 0                      # last_end = the last hop of the previous groove run
    while i < n:
        start = g[i] and (i == 0 or not g[i - 1]) and full[i] and i + 8 <= n and full[i:i + 8].sum() >= 6
        gap = (i - last_end - 1) if last_end is not None else i
        if start and gap >= 8:
            a = 0 if last_end is None else last_end + 1
            why = [nm for nm, m in loud.items() if m[a:i].sum() >= 2]
            had_cut = bool(cut[max(a, i - 16):i].any())
            kind = "DROP" if why and had_cut else "release" if why else "beat in"
            f0 = (i - 1) * 50; fr = np.asarray(z["kick"][f0:(i + 1) * 50], float)
            j = int(np.argmax(fr > kfull)) if (fr > kfull).any() else 50
            ev.append(dict(t=round((f0 + j) / 100, 2), kind=kind, away=round(gap / 2, 1), build=why, cut=had_cut))
        if g[i]: last_end = i
        i += 1
    return ev, dict(kfull=round(float(kfull), 1))
if __name__ == "__main__":
    flt = sys.argv[1] if len(sys.argv) > 1 else ""
    tot = {}
    for f in sorted(KEYS.glob("*.npz")):
        if flt not in f.name: continue
        z = np.load(f); ev, info = judge(z)
        json.dump(dict(events=ev, **info), open(f.with_suffix(".key.json"), "w"), indent=1)
        for e in ev: tot[e["kind"]] = tot.get(e["kind"], 0) + 1
        print(f"{f.stem[:44]:44s} " + "  ".join(f"{e['kind'][0] if e['kind'] != 'DROP' else 'D'}@{e['t']:.1f}" for e in ev))
    print("totals:", tot)
