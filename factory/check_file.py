"""Free (no API) quality check for hand-written generator files.

  .venv\\Scripts\\python check_file.py ..\\js\\scenes5.js [--out shots_dir] [--only NAME,NAME]

Renders every generator in the file with the REAL shared prelude under rest / kick / drop (headless Chrome on the GPU),
runs the automatic gates (compiles, not blank, not too bright, reacts to music, fast enough), saves one PNG per generator
(3 rows: rest, kick, drop) and prints a report. Needs the visualizer web server on http://localhost:8000.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from run_factory import Renderer, auto_gate, metrics


def generators(js: str):
    """Yield (name, src) for each generator entry: { name: 'X', ... src: `...` } or Wv('X', {...}, `...`)."""
    for m in re.finditer(r"[\"']?name[\"']?\s*:\s*[\"']([A-Z0-9_]+)[\"'].*?src:\s*`(.*?)`", js, re.S):
        yield m.group(1), m.group(2)
    for m in re.finditer(r"Wv\('([A-Z0-9_]+)'.*?`(.*?)`", js, re.S):
        yield m.group(1), m.group(2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--out", default=None, help="folder for PNGs (default: factory/checks/<file stem>)")
    ap.add_argument("--only", default="", help="comma-separated names to check")
    a = ap.parse_args()
    path = Path(a.file).resolve()
    out = Path(a.out) if a.out else Path(__file__).resolve().parent / "checks" / path.stem
    out.mkdir(parents=True, exist_ok=True)
    only = {s.strip() for s in a.only.split(",") if s.strip()}
    gens = [(n, s) for n, s in generators(path.read_text(encoding="utf-8")) if not only or n in only]
    if not gens:
        print("no generators found"); return 1
    rnd = Renderer()
    rows, fails = [], 0
    try:
        for name, src in gens:
            png = out / f"{name}.png"
            r = rnd.render(src, png)
            problem = auto_gate(r)
            m = metrics(r) if r.get("ok") else {}
            rows.append({"name": name, "pass": problem is None, "problem": problem, **m, "png": str(png)})
            fails += problem is not None
            print(f"{'PASS' if problem is None else 'FAIL'} {name:<14} {json.dumps(m) if m else ''} {'' if problem is None else '-> ' + problem[:300]}", flush=True)
    finally:
        rnd.close()
    (out / "report.json").write_text(json.dumps(rows, indent=1), encoding="utf-8")
    print(f"\n{len(gens) - fails}/{len(gens)} pass the automatic gates. PNGs in {out} (rows: rest / kick / drop). "
          "LOOK at every PNG yourself - the gates only catch technical problems, not taste.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
