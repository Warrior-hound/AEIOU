"""Harness self-test (no API calls): render known-good library generators and print the automatic-gate verdicts."""
import json
import re

from core import ROOT, _example
from run_factory import REJ, Renderer, auto_gate, metrics

REJ.mkdir(exist_ok=True)
rnd = Renderer()
print("GPU:", rnd.gpu)
for f, n in (("scenes2.js", "BAUHAUS"), ("scenes2.js", "LIGHTNING"), ("scenes3.js", "TRUCHET"), ("scenes.js", "CUBEFIELD")):
    s = _example(ROOT / "js" / f, n)
    m = re.search(r"src: `(.*)`\}", s, re.S)
    if not m:
        print(n, "not found"); continue
    r = rnd.render(m.group(1), REJ / f"_selftest_{n}.png")
    print(n, "gate:", auto_gate(r) or "PASS", json.dumps(metrics(r)) if r.get("ok") else r.get("error", "")[:200])
rnd.close()
