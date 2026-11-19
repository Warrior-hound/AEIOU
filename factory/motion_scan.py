"""Find the patterns that barely MOVE: every generator of every scenes file the show loads (index.html order) is rendered in
a groove at t, one beat later and 4 beats (2 s) later (same beat phase) by the factory harness; motion = mean |luminance
change| / mean luminance. Prints the stillest patterns first and writes factory/checks/motion.json.
usage: .venv/Scripts/python motion_scan.py [--limit N]     (needs the harness server: HARNESS_URL or http://localhost:8000)"""
import argparse, json, re, sys
from pathlib import Path
from run_factory import Renderer
from check_file import generators

ROOT = Path(__file__).resolve().parents[1]

class MotionRenderer(Renderer):
    def motion(self, src):
        with self.lock:
            self.n += 1
            self.p.stdin.write(json.dumps({"id": self.n, "src": src, "png": "", "mode": "motion"}) + "\n"); self.p.stdin.flush()
            return json.loads(self.p.stdout.readline())

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--limit", type=int, default=50); a = ap.parse_args()
    files = re.findall(r'src="(js/scenes[^"]*\.js)"', (ROOT / "index.html").read_text(encoding="utf-8"))
    rnd = MotionRenderer(); rows = []
    try:
        for f in files:
            for name, src in generators((ROOT / f).read_text(encoding="utf-8")):
                r = rnd.motion(src)
                if r.get("ok"): rows.append({"name": name, "file": f, "beat": r["beat"], "drift": r["drift"]})
                else: print("ERR", name, str(r.get("error"))[:120], flush=True)
    finally:
        rnd.close()
    rows.sort(key=lambda x: x["beat"] + x["drift"])
    (ROOT / "factory" / "checks").mkdir(exist_ok=True)
    (ROOT / "factory" / "checks" / "motion.json").write_text(json.dumps(rows, indent=1), encoding="utf-8")
    print(f"{len(rows)} patterns measured. Stillest first (beat = change over one beat, drift = over 4 beats / 2 s):")
    for x in rows[:a.limit]: print(f"  {x['name']:22s} beat {x['beat']:.3f}  drift {x['drift']:.3f}   {x['file']}")

if __name__ == "__main__":
    sys.exit(main())
