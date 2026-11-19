"""REGRESSION TEST for the classical drop detector: every recorded session (raw readings, numbers only) is replayed through the
EXACT live code, and its drops must match the known drops - none lost, none added. Run before every change:
    reactor\\.venv\\Scripts\\python reactor\\eval\\classic_regress.py
Detector A = the user-approved 'perfection' rules; B = the twin that drives ?try=classic (perfection + fake-out + full-build
relaxation). A must keep every drop it had; B must catch every known drop. Exit code 1 if anything fails."""
import json, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "reactor"))
from reactor.classic_drop import ClassicDrop

TOL = 0.35   # seconds
# known drops (wall-clock HH:MM:SS.ss of the slam) per recording: from the user's ears and the Demucs stems
CASES = [
    dict(file="factory/stems_log/20261118-160222.jsonl", what="Papi (user: 2:09 / 3:29 / 4:02) + song 2 + song 3",
         A=["16:04:49.4", "16:06:10.1", "16:06:42.4", "16:09:57.8", "16:10:44.9", "16:13:43.9", "16:14:57.9"],
         B=["16:04:49.4", "16:06:10.1", "16:06:42.4", "16:09:57.8", "16:10:44.9", "16:13:43.9", "16:14:57.9"]),
    dict(file="factory/classic_log/20261118-200612.jsonl", what="Indian Spirit through AirPods (shallow 9-11 dB vacuums)",
         A=[], B=["20:08:21", "20:08:47", "20:09:14"]),
    dict(file="factory/classic_log/20261118-183311.jsonl", what="mixed session 18:33",
         A=["18:37:14"], B=["18:37:14"]),
]
SIL = dict(sub=-120., kick=-120., mid=-120., high=-120., air=-120., centroid=0., flux=0.)

def wall(s):
    h, m, x = s.split(":"); return int(h) * 3600 + int(m) * 60 + float(x)

def replay(path):
    rows = [json.loads(l) for l in open(os.path.join(ROOT, path), encoding="utf-8")]
    A, B = ClassicDrop(44100), ClassicDrop(44100, fakeout=True); t = 0.0; prev = None; out = {"A": [], "B": []}
    for r in rows:
        if "raw" not in r: continue
        if prev is not None and r["t"] - prev > 1.5:
            for _ in range(int(min(r["t"] - prev, 30) * 100)): A.step(SIL, t, []); B.step(SIL, t, []); t += .01
            A.on_gap(r["t"] - prev); B.on_gap(r["t"] - prev)
        prev = r["t"]; R = r["raw"]
        for j in range(len(R["sub"])):
            f = {k: R[k][j] for k in ("sub", "kick", "mid", "high", "air", "centroid", "flux")}
            lt = time.localtime(r["t"] - .5 + j * .01); w = lt.tm_hour * 3600 + lt.tm_min * 60 + lt.tm_sec + ((r["t"] - .5 + j * .01) % 1)
            for D, nm in ((A, "A"), (B, "B")):
                ev = []; D.step(f, t, ev); out[nm] += [w for e in ev if e["type"] == "classic_drop"]
            t += .01
    return out

ok = True
for c in CASES:
    if not os.path.exists(os.path.join(ROOT, c["file"])): print("SKIP (missing)", c["file"]); continue
    got = replay(c["file"])
    for nm in ("A", "B"):
        want = [wall(x) for x in c[nm]]; have = got[nm]
        lost = [x for x in want if not any(abs(x - h) <= TOL + 1 for h in have)]
        extra = [h for h in have if not any(abs(x - h) <= TOL + 1 for x in want)]
        res = "PASS" if not lost and not extra else "FAIL"; ok &= res == "PASS"
        fmt = lambda v: time.strftime("%H:%M:%S", time.gmtime(v))
        print(f"{res} {nm} {c['what']}: {len(have)} drops" + (f" | LOST {[fmt(x) for x in lost]}" if lost else "") + (f" | EXTRA {[fmt(x) for x in extra]}" if extra else ""))
print("ALL PASS" if ok else "REGRESSION")
sys.exit(0 if ok else 1)
