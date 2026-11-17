"""Build eval/REPORT.md (+ eval/results/report.json) from eval/results/eval_*.json and
live_results.json.

    python eval/make_report.py --current eval_final --before eval_baseline
"""
import argparse
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from eval.run_eval import agg, KEYS  # noqa: E402

R = os.path.join(HERE, "results")

COLS = [("n", "n", "{:d}"), ("beat_F", "beat F", "{:.3f}"), ("CMLt", "CMLt", "{:.3f}"), ("AMLt", "AMLt", "{:.3f}"),
        ("octave_err_rate", "octave err", "{:.0%}"), ("err_mean_ms", "err mean ms", "{:+.1f}"),
        ("err_std_ms", "jitter ms", "{:.1f}"), ("beat_F_lead200", "F @200ms lead", "{:.3f}"),
        ("lock_s_median", "lock s", "{:.1f}"), ("downbeat_F", "downbeat F", "{:.3f}"),
        ("kick_F25", "kick F±25ms", "{:.3f}"), ("drop_P", "drop P", "{:.2f}"), ("drop_R", "drop R", "{:.2f}"),
        ("drop_err_ms_median", "drop |err| ms", "{:.0f}"), ("false_drops_per_hour", "false drops/h", "{:.1f}"),
        ("build_lead_bars_median", "build lead bars", "{:.1f}"), ("change_F_bar", "change F ±1bar", "{:.2f}"),
        ("change_F_beat", "change F ±1beat", "{:.2f}"), ("bpm_label_acc", "BPM=label", "{:.0%}"),
        ("bpm_label_acc_octave", "BPM=label (oct ok)", "{:.0%}")]

LEVEL = {"synthetic": "synthetic (exact)", "ballroom": "human-annotated", "gtzan": "human-annotated",
         "free": "teacher-validated (+ artist BPM)"}


def fmt(v, f):
    if v is None or (isinstance(v, float) and np.isnan(v)):
        return "–"
    try:
        return f.format(int(v)) if f == "{:d}" else f.format(v)
    except Exception:
        return str(v)


def table(groups):
    used = [c for c in COLS if any(c[0] in g[1] for g in groups)]
    head = "| group | GT level | " + " | ".join(c[1] for c in used) + " |"
    sep = "|---|---|" + "---|" * len(used)
    lines = [head, sep]
    for name, a, lvl in groups:
        lines.append(f"| {name} | {lvl} | " + " | ".join(fmt(a.get(c[0]), c[2]) for c in used) + " |")
    return "\n".join(lines)


def groups_for(rows, by="suite", split=None):
    out = []
    rs = [r for r in rows if split is None or r["split"] == split]
    for s in sorted({r[by] for r in rs}):
        x = [r for r in rs if r[by] == s]
        lvl = LEVEL.get(x[0]["suite"], x[0].get("level", ""))
        out.append((s, agg(x, KEYS), lvl))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--current", default="eval_current")
    ap.add_argument("--before", default=None)
    ap.add_argument("--extra", nargs="*", default=[])
    a = ap.parse_args()
    cur = json.load(open(os.path.join(R, a.current + ".json")))
    rows = cur["rows"]
    for e in a.extra:
        rows += json.load(open(os.path.join(R, e + ".json")))["rows"]
    md = [f"# aeiou reactor - evaluation report card", "",
          f"Generated {cur['time']} by `eval/run_eval.py` + `eval/make_report.py` (re-run: `run_eval.bat`).",
          "Strict causal streaming: audio fed in 10 ms chunks, beats scored at their committed (predicted) times, "
          "the neural activation delivered 12 ms late as in the live worker. Ground-truth level is stated per row.",
          "Split: tuning was done on the **dev** split (md5(name)%10<3); the **test** split was not looked at while tuning.", ""]
    md += ["## Overall by suite (test split)", "", table(groups_for(rows, "suite", "test")), ""]
    md += ["## Overall by suite (dev split)", "", table(groups_for(rows, "suite", "dev")), ""]
    md += ["## By genre (all splits)", "", table(groups_for(rows, "genre")), ""]
    if cur.get("teacher"):
        t = cur["teacher"]
        md += ["## Teacher validation (Beat This! vs human annotations)", "",
               table([(g, agg([r for r in t if r["genre"] == g], ["beat_F", "CMLt", "AMLt", "downbeat_F"]), "human-annotated")
                      for g in sorted({r["genre"] for r in t})] +
                     [("ALL", agg(t, ["beat_F", "CMLt", "AMLt", "downbeat_F"]), "human-annotated")]), "",
               "Note: Beat This! was trained on Ballroom (optimistic); GTZAN was a held-out test set in its paper.", ""]
    if a.before:
        b = json.load(open(os.path.join(R, a.before + ".json")))
        md += [f"## Before / after tuning (`{a.before}` → `{a.current}`)", ""]
        for s in sorted({r["suite"] for r in rows}):
            bx = [r for r in b["rows"] if r["suite"] == s]
            cx = [r for r in rows if r["suite"] == s]
            if bx and cx:
                md += [f"**{s}**", "", table([("before", agg(bx, KEYS), LEVEL.get(s, "")), ("after", agg(cx, KEYS), LEVEL.get(s, ""))]), ""]
    live = os.path.join(R, "live_results.json")
    if os.path.exists(live):
        L = [r for r in json.load(open(live)) if "beat_F" in r or "error" in r]
        if L:
            md += ["## Live Spotify tests (ground truth: teacher-live, validated on human datasets above)", "",
                   "| track | beat F | AMLt | octave | err mean ms | jitter ms | reactor BPM | teacher BPM | lock s | downbeat F | drops (reactor/teacher) | false drops | states |",
                   "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
            for r in L:
                if "error" in r:
                    md.append(f"| {r.get('label')} | failed: {r['error']} |||||||||||| ")
                    continue
                md.append("| {} | {} | {} | {} | {} | {} | {} | {} | {} | {} | {}/{} | {} | {} |".format(
                    r.get("label", r["session"]), fmt(r.get("beat_F"), "{:.3f}"), fmt(r.get("AMLt"), "{:.3f}"),
                    r.get("octave"), fmt(r.get("err_mean_ms"), "{:+.1f}"), fmt(r.get("err_std_ms"), "{:.1f}"),
                    fmt(r.get("reactor_bpm"), "{:.1f}"), fmt(r.get("teacher_bpm"), "{:.1f}"), fmt(r.get("lock_s"), "{:.1f}"),
                    fmt(r.get("downbeat_F"), "{:.3f}"), r.get("reactor_drops"), r.get("teacher_drops"), r.get("false_drops"),
                    "→".join(dict.fromkeys(r.get("states", [])))))
            md.append("")
    lt = os.path.join(HERE, "latency.md")
    if os.path.exists(lt):
        md += [open(lt, encoding="utf8").read(), ""]
    th = os.path.join(HERE, "tuning_history.md")
    if os.path.exists(th):
        md += [open(th, encoding="utf8").read(), ""]
    # failure cases
    fails = sorted([r for r in rows if r.get("beat_F", 1) < 0.8 or r.get("octave") not in (None, "ok")],
                   key=lambda r: r.get("beat_F", 0))
    md += ["## Failure cases (beat F < 0.8 or metrical-level error)", "",
           "| track | suite | genre | beat F | AMLt | octave | drops est |", "|---|---|---|---|---|---|---|"]
    for r in fails[:60]:
        md.append(f"| {r['name']} | {r['suite']} | {r['genre']} | {fmt(r.get('beat_F'), '{:.3f}')} | "
                  f"{fmt(r.get('AMLt'), '{:.3f}')} | {r.get('octave')} | {r.get('n_drops_est')} |")
    md.append("")
    open(os.path.join(HERE, "REPORT.md"), "w", encoding="utf8").write("\n".join(md))
    json.dump(dict(current=a.current, before=a.before, by_suite_test=groups_for(rows, "suite", "test"),
                   by_genre=groups_for(rows, "genre")), open(os.path.join(R, "report.json"), "w"), indent=1, default=float)
    print("wrote", os.path.join(HERE, "REPORT.md"))


if __name__ == "__main__":
    main()
