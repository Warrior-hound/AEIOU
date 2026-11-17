"""Check a replay run against what each feature is supposed to do.   python replay/analyze.py NAME"""
import json, sys, collections
from pathlib import Path
HERE = Path(__file__).resolve().parent
name = sys.argv[1] if len(sys.argv) > 1 else "session1"
tl = json.load(open(HERE / f"{name}.timeline.json"))
outp = HERE / f"{name}.out.jsonl"
ev = [json.loads(l) for l in open(outp, encoding="utf-8")] if outp.exists() else []
t0 = tl[0]["t"]
rel = lambda s: s["t"] - t0
playing = lambda s: s["src"] == "reactor" and s["quiet"] < .5 and s["energy"] > .08

# scene changes = a transition starts (B appears) or a cut (A changes without B)
changes, prev = [], None
for s in tl:
    if prev:
        started = s["B"] and not prev["B"]
        cut = s["A"] != prev["A"] and not s["B"] and not prev["B"]
        if started or cut:
            changes.append({"t": rel(s), "kind": "fade" if started else "cut", "to": s["B"] or s["A"], "trans": s["trans"],
                            "down": s["down"], "ph": s["ph"], "bar": s["bar"], "sec": s["sec"]})
    prev = s
on_down = sum(1 for c in changes if c["down"] == 0 or (c["down"] == 3 and c["ph"] > .85))
print(f"== {name}: {len(tl)} samples, {rel(tl[-1]):.0f}s")
print(f"scene changes: {len(changes)}  ({len(changes) / max(1, rel(tl[-1]) / 60):.1f}/min); started on a real downbeat: {on_down}/{len(changes)}")
for c in changes:
    print(f"  {c['t']:6.1f}s {c['kind']:4s} -> {c['to'][:34]:34s} {c['trans'] or '':10s} beat-to-down {c['down']} ph {c['ph']:.2f} bar {c['bar']}  [{c['sec']}]")

# holds while music plays
holds, cur, since = [], None, None
for s in tl:
    if s["A"] != cur or s["B"]:
        if cur and since is not None: holds.append((rel(s) - since, cur, since))
        cur, since = s["A"], rel(s)
holds.sort(reverse=True)
print("longest holds:", [(round(h[0]), h[1][:24], round(h[2])) for h in holds[:5]])

# dark while music plays
dark = [s for s in tl if playing(s) and s["master"] < .6]
print(f"dimmed while music plays: {len(dark) * .25:.1f}s", [round(rel(s)) for s in dark[:10]])

# variety
names = collections.Counter(c["to"].split("+")[0] for c in changes)
print(f"distinct main patterns: {len(names)}; most repeated: {names.most_common(5)}")
print("palettes used:", collections.Counter(s["pal"] for s in tl).most_common(8))

# plan / drops / lifts
toasts = [(rel(s), x) for s in tl for x in s["toasts"]]
for t, x in toasts:
    if any(k in x for k in ("HIT", "DROP", "LIFT", "BREAKDOWN", "bloom")): print(f"  toast {t:6.1f}s {x[:90]}")
for e in ev:
    if e["kind"] == "plan_event" and e.get("rel") is not None: print(f"  plan  {e['rel']:6.1f}s {e.get('ev')}: {e.get('what')} (song pos {e.get('pos')})")
lag = [f for e in ev if e["kind"] == "lag" for f in e["lag"]]
print(f"stutters >50ms: {len(lag)}", collections.Counter(f["scene"] for f in lag).most_common(5))
