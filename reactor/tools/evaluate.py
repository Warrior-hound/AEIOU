"""Offline evaluation of the reactor engine against ground truth.

    python tools/evaluate.py [dir_or_wav ...] [--lead 0.05] [--json out.json] [--quiet]

Ground truth JSON next to each wav (from tools/synth.py or tools/reference_beats.py):
beats, downbeats, [kick, snare, hat, drops, builds, sections, track_changes].
Audio is fed in 10 ms blocks, exactly like the live WASAPI path.
"""
import argparse
import glob
import json
import os
import sys
import time

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import mir_eval  # noqa: E402
from reactor.engine import Engine  # noqa: E402


_A2B = None


def _teacher():
    global _A2B
    if _A2B is None:
        import torch
        from beat_this.inference import Audio2Beats
        _A2B = Audio2Beats(checkpoint_path="final0", device="cuda" if torch.cuda.is_available() else "cpu", dbn=False)
    return _A2B


def run_engine(x, sr, lead, block_ms=10.0, nn=None, nn_lag=0.012, teacher=False, **cfg):
    """nn: None = DSP only; True = compute madmom's causal activation and deliver it to the
    engine nn_lag seconds late (like the live worker process)."""
    eng = Engine(sr, lead=lead, **cfg)
    act_t = act_v = None
    if nn:
        from tools.nn_odf import activation
        act_v = activation(x, sr)
        act_t = (np.arange(len(act_v)) + 1) / 100.0
        k = 0
    B = int(sr * block_ms / 1000)
    evs = []
    states = []
    tproc = []
    next_teacher, last_td = 10.0, -1.0
    t0 = time.perf_counter()
    for i in range(0, len(x), B):
        a = time.perf_counter()
        e = eng.process(x[i:i + B])
        tproc.append(time.perf_counter() - a)
        if teacher and eng.t >= next_teacher:
            # live-equivalent shadow teacher: last 24 s only, results >= 4 s old
            next_teacher += 3.0
            n1 = i + B
            n0 = max(0, n1 - int(24 * sr))
            if n1 - n0 > 8 * sr:
                _, dd = _teacher()(x[n0:n1], sr)
                t_end = n1 / sr
                dd = [float(d) + n0 / sr for d in dd]
                dd = [d for d in dd if n0 / sr + 1.0 <= d < t_end - 4.0 and d >= last_td]
                if dd:
                    last_td = dd[-1] + 0.05
                    eng.teacher_downbeats(dd)
        if act_t is not None:
            j = int(np.searchsorted(act_t, eng.t - nn_lag, side="right"))
            if j > k:
                eng.push_nn(act_t[k:j].tolist(), act_v[k:j].tolist())
                k = j
        for ev in e:
            ev["emit_t"] = eng.t
        evs.extend(e)
        states.append((eng.t, eng.state, eng.build))
    wall = time.perf_counter() - t0
    hops = eng.n / eng.hop
    return eng, evs, states, dict(wall=wall, hops=hops, per_hop_us=wall / hops * 1e6,
                                  block_ms=block_ms, block_p50_ms=float(np.median(tproc) * 1000),
                                  block_p99_ms=float(np.percentile(tproc, 99) * 1000),
                                  block_max_ms=float(np.max(tproc) * 1000),
                                  rtf=wall / (len(x) / sr))


def onset_eval(ref, est, win):
    ref = np.array(sorted(ref))
    est = np.array(sorted(est))
    if len(ref) == 0:
        return dict(f=float("nan"), p=float("nan"), r=float("nan"), n_ref=0, n_est=len(est))
    if len(est) == 0:
        return dict(f=0.0, p=0.0, r=0.0, n_ref=len(ref), n_est=0)
    f, p, r = mir_eval.onset.f_measure(ref, est, window=win)
    m = mir_eval.util.match_events(ref, est, win)
    d = [est[j] - ref[i] for i, j in m]
    return dict(f=f, p=p, r=r, n_ref=len(ref), n_est=len(est),
                delay_ms=float(np.median(d) * 1000) if d else float("nan"),
                delay_p90_ms=float(np.percentile(d, 90) * 1000) if d else float("nan"))


def octave_class(ref_beats, est_beats):
    if len(est_beats) < 4 or len(ref_beats) < 4:
        return "none", float("nan")
    r = np.median(np.diff(est_beats)) / np.median(np.diff(ref_beats))
    for name, q in (("ok", 1.0), ("double", 0.5), ("half", 2.0), ("3/2", 2 / 3), ("2/3", 1.5)):
        if abs(r / q - 1) < 0.06:
            return name, r
    return "other", r


def evaluate(wav, lead, quiet=False, **cfg):
    x, sr = sf.read(wav, dtype="float32", always_2d=True)
    x = x.mean(1)
    gt = json.load(open(os.path.splitext(wav)[0] + ".json"))
    eng, evs, states, perf = run_engine(x, sr, lead, **cfg)
    res = dict(name=os.path.basename(wav), perf=perf)
    beats = np.array([e["t_beat"] for e in evs if e["type"] == "beat_commit"])
    downs = np.array([e["t_beat"] for e in evs if e["type"] == "beat_commit" and e["downbeat"]])
    ref_b = np.array(gt["beats"])
    rb = mir_eval.beat.trim_beats(ref_b)
    eb = mir_eval.beat.trim_beats(beats)
    res["beat_F"] = mir_eval.beat.f_measure(rb, eb)
    res["P_score"] = mir_eval.beat.p_score(rb, eb)
    cmlc, cmlt, amlc, amlt = mir_eval.beat.continuity(rb, eb)
    res["CMLt"], res["AMLt"] = cmlt, amlt
    res["octave"], res["ibi_ratio"] = octave_class(rb, eb)
    if len(eb) and len(rb):
        m = mir_eval.util.match_events(rb, eb, 0.07)
        d = [eb[j] - rb[i] for i, j in m]
        res["beat_offset_ms"] = float(np.median(d) * 1000) if d else float("nan")
    # time to lock: first time after which 8 consecutive beats are within 70 ms
    ok = np.array([np.min(np.abs(ref_b - b)) < 0.07 if len(ref_b) else False for b in beats])
    lock = None
    for i in range(len(ok) - 8):
        if ok[i:i + 8].all():
            lock = float(beats[i] - (ref_b[0] if len(ref_b) else 0))
            break
    res["lock_s"] = lock
    if gt.get("downbeats"):
        rd = mir_eval.beat.trim_beats(np.array(gt["downbeats"]))
        res["downbeat_F"] = mir_eval.beat.f_measure(rd, mir_eval.beat.trim_beats(downs))
    for k in ("kick", "snare", "hat"):
        if gt.get(k):
            est = [e["t"] for e in evs if e["type"] == k]
            res[k] = dict(w50=onset_eval(gt[k], est, 0.05), w25=onset_eval(gt[k], est, 0.025))
    # structure
    drops = [e["t"] for e in evs if e["type"] == "drop"]
    builds = [e["t"] for e in evs if e["type"] == "build_start"]
    res["drops_gt"] = gt.get("drops", [])
    res["drops_est"] = [round(d, 3) for d in drops]
    res["drop_err_ms"] = [round(1000 * (min(drops, key=lambda d: abs(d - g)) - g), 1) if drops else None
                          for g in gt.get("drops", [])]
    res["builds_gt"] = gt.get("builds", [])
    res["builds_est"] = [round(b, 2) for b in builds]
    tc = [e["t"] for e in evs if e["type"] == "track_change"]
    res["track_changes_est"] = [round(v, 2) for v in tc]
    if gt.get("sections"):
        # frame-wise state accuracy (intro==normal accepted for intro sections)
        agree = 0
        tot = 0
        build_prog_end = []
        for (t, s, b) in states:
            lab = None
            for (a, z, l) in gt["sections"]:
                if a <= t < z:
                    lab = l
            if lab is None:
                continue
            tot += 1
            if s == lab or (lab == "intro" and s in ("intro", "normal")) or (lab == "normal" and s == "drop" and False):
                agree += 1
        res["state_acc"] = agree / tot if tot else float("nan")
        for (a, z) in gt.get("builds", []):
            vals = [b for (t, s, b) in states if z - 0.6 < t < z - 0.1]
            build_prog_end.append(round(max(vals), 2) if vals else None)
        res["build_progress_at_drop"] = build_prog_end
    if not quiet:
        print_result(res)
    return res


def fmt(v):
    return "  -  " if v is None or (isinstance(v, float) and np.isnan(v)) else f"{v:5.3f}"


def print_result(r):
    p = r["perf"]
    print(f"\n== {r['name']}")
    print(f"  beats  F={fmt(r['beat_F'])} P={fmt(r['P_score'])} CMLt={fmt(r['CMLt'])} AMLt={fmt(r['AMLt'])} "
          f"octave={r['octave']} ({r['ibi_ratio']:.3f}) offset={r.get('beat_offset_ms', float('nan')):+.1f}ms "
          f"lock={r['lock_s']}")
    if "downbeat_F" in r:
        print(f"  downbeat F={fmt(r['downbeat_F'])}")
    for k in ("kick", "snare", "hat"):
        if k in r:
            a, b = r[k]["w50"], r[k]["w25"]
            print(f"  {k:5s} F50={fmt(a['f'])} P={fmt(a['p'])} R={fmt(a['r'])} | F25={fmt(b['f'])}  "
                  f"delay med={a.get('delay_ms', float('nan')):.1f}ms p90={a.get('delay_p90_ms', float('nan')):.1f}ms "
                  f"(ref {a['n_ref']} est {a['n_est']})")
    if r.get("drops_gt") or r.get("drops_est"):
        print(f"  drops gt={[round(x, 2) for x in r['drops_gt']]} est={r['drops_est']} err_ms={r['drop_err_ms']}")
    if r.get("builds_gt") or r.get("builds_est"):
        print(f"  builds gt={[[round(a, 1), round(b, 1)] for a, b in r['builds_gt']]} est={r['builds_est']} "
              f"progress@drop={r.get('build_progress_at_drop')}")
    if "state_acc" in r:
        print(f"  state accuracy {r['state_acc']:.3f}   track_changes={r['track_changes_est']}")
    print(f"  perf: {p['per_hop_us']:.1f} us/hop, 10ms-block p50={p['block_p50_ms']:.2f} p99={p['block_p99_ms']:.2f} "
          f"max={p['block_max_ms']:.2f} ms, RTF={p['rtf']:.3f}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="*")
    ap.add_argument("--lead", type=float, default=0.05)
    ap.add_argument("--json")
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    paths = a.paths or [os.path.join(os.path.dirname(__file__), "..", "testdata", "synthetic")]
    wavs = []
    for p in paths:
        if os.path.isdir(p):
            wavs += sorted(glob.glob(os.path.join(p, "*.wav")))
        else:
            wavs.append(p)
    wavs = [w for w in wavs if os.path.exists(os.path.splitext(w)[0] + ".json")]
    results = [evaluate(w, a.lead, a.quiet) for w in wavs]
    keys = ["beat_F", "P_score", "CMLt", "AMLt", "downbeat_F"]
    print("\n== MEAN over", len(results), "tracks")
    for k in keys:
        v = [r[k] for r in results if k in r]
        print(f"  {k:10s} {np.mean(v):.3f}")
    for k in ("kick", "snare", "hat"):
        for w in ("w50", "w25"):
            v = [r[k][w] for r in results if k in r and r[k][w]["n_ref"]]
            if v:
                print(f"  {k}-{w}  F={np.mean([x['f'] for x in v]):.3f} P={np.mean([x['p'] for x in v]):.3f} "
                      f"R={np.mean([x['r'] for x in v]):.3f}")
    print("  octave:", {r["name"]: r["octave"] for r in results})
    print(f"  per-hop processing {np.mean([r['perf']['per_hop_us'] for r in results]):.1f} us")
    if a.json:
        json.dump(results, open(a.json, "w"), indent=1, default=float)


if __name__ == "__main__":
    main()
