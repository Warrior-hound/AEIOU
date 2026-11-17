"""Score a live session log (eval/live_sessions/*.jsonl) - timestamps only, no audio.

    python eval/score_live.py [session.jsonl ...]     (default: newest session)
    python eval/score_live.py --all --append-report

References:
  primary   : shadow teacher (Beat This!, >= 4 s lookahead, in-memory audio)
  secondary : the user's optional beat taps (de-jittered with a local linear fit)
Outputs the report-card metrics and appends them to eval/results/live_results.json.
"""
import argparse
import glob
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import mir_eval  # noqa: E402

SESS = os.path.join(HERE, "live_sessions")
OUT = os.path.join(HERE, "results", "live_results.json")


def load(path):
    recs = []
    for line in open(path):
        try:
            recs.append(json.loads(line))
        except Exception:
            pass
    return recs


def smooth_taps(taps, half=6):
    """Remove human jitter: local linear fit of tap time vs beat index."""
    taps = np.array(sorted(taps))
    if len(taps) < 6:
        return taps
    # assign indices assuming taps are on consecutive beats (gaps > 1.5 IBI count as skips)
    ibi = np.median(np.diff(taps))
    idx = np.concatenate([[0], np.cumsum(np.maximum(1, np.round(np.diff(taps) / ibi)))])
    out = []
    for i in range(len(taps)):
        sl = slice(max(0, i - half), min(len(taps), i + half + 1))
        A = np.vstack([idx[sl], np.ones(len(idx[sl]))]).T
        k, b = np.linalg.lstsq(A, taps[sl], rcond=None)[0]
        out.append(k * idx[i] + b)
    return np.array(out)


def octave(ref, est):
    if len(ref) < 4 or len(est) < 4:
        return "none"
    r = np.median(np.diff(est)) / np.median(np.diff(ref))
    for n, q in (("ok", 1), ("double", 0.5), ("half", 2), ("3:2", 2 / 3), ("2:3", 1.5)):
        if abs(r / q - 1) < 0.06:
            return n
    return "other"


def beat_metrics(ref, est, prefix):
    out = {}
    if len(ref) < 8 or len(est) < 8:
        return out
    out[prefix + "beat_F"] = mir_eval.beat.f_measure(ref, est)
    _, cmlt, _, amlt = mir_eval.beat.continuity(ref, est)
    out[prefix + "CMLt"], out[prefix + "AMLt"] = cmlt, amlt
    out[prefix + "octave"] = octave(ref, est)
    m = mir_eval.util.match_events(ref, est, 0.07)
    d = np.array([est[j] - ref[i] for i, j in m]) * 1000
    if len(d):
        out[prefix + "err_mean_ms"] = float(d.mean())
        out[prefix + "err_median_ms"] = float(np.median(d))
        out[prefix + "err_std_ms"] = float(d.std())
    return out


def score(path):
    R = load(path)
    start = next((r for r in R if r["type"] == "session_start"), {})
    t0 = start.get("ts", R[0]["ts"] if R else 0)
    beats = np.array([r["t_beat"] for r in R if r["type"] == "beat_commit"])
    fires = np.array([r["at"] for r in R if r["type"] == "beat_commit"])
    downs = np.array([r["t_beat"] for r in R if r["type"] == "beat_commit" and r.get("downbeat")])
    bpms = [r["bpm"] for r in R if r["type"] == "beat_commit"]
    tb, td, until, tsec = [], [], 0, []
    for r in R:
        if r["type"] == "teacher":
            tb += r["beats"]
            td += r["downbeats"]
            until = max(until, r.get("until", 0))
            tsec += r.get("sections", [])
    tb, td = np.array(sorted(tb)) - t0, np.array(sorted(td)) - t0
    beats, fires, downs = beats - t0, fires - t0, downs - t0
    until -= t0
    for s_ in tsec:
        s_["t"] -= t0
    taps = [r["server_t"] - t0 for r in R if r["type"] == "mark" and r.get("kind") == "tap" and r.get("server_t")]
    marks = [(r["kind"], r["server_t"] - t0) for r in R if r["type"] == "mark" and r.get("kind") != "tap" and r.get("server_t")]
    drops = [r["t"] - t0 for r in R if r["type"] == "drop"]
    changes = [(r.get("kind"), r["t"] - t0) for r in R if r["type"] == "change"]
    states = [(r["state"], r["t"] - t0) for r in R if r["type"] == "state"]
    out = dict(session=os.path.basename(path), device=start.get("device"), offset_ms=start.get("offset_ms"),
               duration_s=(R[-1]["ts"] - t0) if R else 0, n_beats=len(beats))
    if len(tb) > 8:
        lo, hi = tb[0] + 5.0, until
        ref = tb[(tb >= lo) & (tb <= hi)]
        est = beats[(beats >= lo - 0.3) & (beats <= hi + 0.3)]
        out.update(beat_metrics(ref, est, ""))
        # emitted fire times (with compensation) vs teacher, for information
        out.update({k.replace("beat_", "fire_"): v for k, v in
                    beat_metrics(ref, fires[(fires >= lo - 0.3) & (fires <= hi + 0.3)], "fire_").items()
                    if "err" in k})
        tbpm = 60 / np.median(np.diff(ref)) if len(ref) > 4 else None
        rb = float(np.median(bpms[len(bpms) // 3:])) if bpms else None
        out["teacher_bpm"], out["reactor_bpm"] = tbpm, rb
        if tbpm and rb:
            out["bpm_err"] = rb - tbpm
        # time to lock: first of 8 consecutive reactor beats within 70 ms of teacher beats
        ok = [np.min(np.abs(tb - b)) < 0.07 for b in beats]
        for i in range(len(ok) - 8):
            if all(ok[i:i + 8]):
                out["lock_s"] = float(beats[i] - beats[0])
                break
        if len(td) > 4:
            rd = td[(td >= lo) & (td <= hi)]
            ed = downs[(downs >= lo - 0.3) & (downs <= hi + 0.3)]
            if len(rd) > 3:
                out["downbeat_F"] = mir_eval.beat.f_measure(rd, ed)
        tdrops = [s["t"] for s in tsec if s.get("kind") == "drop"]
        bar = 4 * 60 / tbpm if tbpm else 2.0
        out["teacher_drops"] = len(tdrops)
        out["reactor_drops"] = len(drops)
        out["drops_matched"] = sum(1 for d in drops if any(abs(d - g) < bar for g in tdrops))
        out["false_drops"] = len(drops) - out["drops_matched"]
        hours = out["duration_s"] / 3600
        out["false_drops_per_hour"] = out["false_drops"] / hours if hours > 0 else None
        out["teacher_lifts"] = sum(1 for s in tsec if s.get("kind") == "lift")
    if len(taps) >= 8:
        st = smooth_taps(taps)
        out.update(beat_metrics(st, beats[(beats >= st[0] - 0.3) & (beats <= st[-1] + 0.3)], "taps_"))
        if len(tb) > 8:
            out.update({"teacher_vs_taps_" + k: v for k, v in beat_metrics(st, tb[(tb >= st[0] - 0.3) & (tb <= st[-1] + 0.3)], "").items()})
    if marks:
        res = []
        for kind, t in marks:
            if kind == "drop":
                hit = any(abs(d - t) < 2.0 for d in drops)
            elif kind == "build":
                hit = any(s == "build" and abs(tt - t) < 8.0 for s, tt in states)
            elif kind == "breakdown":
                hit = any(s == "breakdown" and abs(tt - t) < 8.0 for s, tt in states) or \
                    any(k == "kick_out" and abs(tt - t) < 4.0 for k, tt in changes)
            else:
                hit = any(abs(tt - t) < 4.0 for k, tt in changes)
            res.append(dict(kind=kind, matched=hit))
        out["marks"] = res
    out["states"] = [s for s, _ in states]
    out["changes"] = len(changes)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--label", default=None, help="track label to store with the result")
    ap.add_argument("--append-report", action="store_true")
    a = ap.parse_args()
    paths = a.paths or sorted(glob.glob(os.path.join(SESS, "*.jsonl")), key=os.path.getmtime)
    if not a.all and not a.paths:
        paths = paths[-1:]
    results = []
    for p in paths:
        r = score(p)
        if a.label:
            r["label"] = a.label
        results.append(r)
        print(json.dumps({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()}, indent=None))
    if a.append_report:
        old = json.load(open(OUT)) if os.path.exists(OUT) else []
        names = {r["session"] for r in results}
        old = [o for o in old if o["session"] not in names] + results
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        json.dump(old, open(OUT, "w"), indent=1, default=float)
    return results


if __name__ == "__main__":
    main()
