"""aeiou reactor evaluation harness (strict causal streaming, 10 ms chunks).

    python eval/run_eval.py                       # everything available, writes eval/REPORT.md + results JSON
    python eval/run_eval.py --suite synthetic     # synthetic | ballroom | gtzan | free | teacher
    python eval/run_eval.py --split dev           # tune on dev, report on test (default: both)
    python eval/run_eval.py --limit 60            # cap tracks per human dataset

Ground-truth levels (shown on every metric in the report):
  synthetic (exact)        - tools/synth.py renders audio from the score, timing is exact
  human-annotated          - Ballroom (Krebs/Böck beat annotations), GTZAN (Marchand et al.)
  teacher-validated        - Beat This! labels on free tracks; teacher accuracy measured on
                             the human datasets and quoted next to it
  artist-labelled BPM      - per-track BPM published by the netlabel (Ektoplazm)
"""
import argparse
import glob
import hashlib
import json
import os
import re
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
import mir_eval  # noqa: E402
import soundfile as sf  # noqa: E402
from tools.evaluate import run_engine  # noqa: E402

RESULTS = os.path.join(HERE, "results")
LABELS = os.path.join(HERE, "labels")


def split_of(name):
    return "dev" if int(hashlib.md5(name.encode()).hexdigest(), 16) % 10 < 3 else "test"


# =============================================================================== metrics
def octave_class(ref_beats, est_beats):
    if len(est_beats) < 4 or len(ref_beats) < 4:
        return "none"
    r = np.median(np.diff(est_beats)) / np.median(np.diff(ref_beats))
    for name, q in (("ok", 1.0), ("double", 0.5), ("half", 2.0), ("3:2", 2 / 3), ("2:3", 1.5)):
        if abs(r / q - 1) < 0.06:
            return name
    return "other"


def lock_time(ref, est, start=None, win=0.07, run=8):
    if len(ref) == 0 or len(est) == 0:
        return None
    start = ref[0] if start is None else start
    e = est[est >= start - 0.5]
    ok = np.array([np.min(np.abs(ref - b)) < win for b in e])
    for i in range(len(ok) - run + 1):
        if ok[i:i + run].all():
            return float(e[i] - start)
    return None


def onset_scores(ref, est, win):
    ref, est = np.array(sorted(ref)), np.array(sorted(est))
    if len(ref) == 0:
        return None
    if len(est) == 0:
        return dict(f=0.0, p=0.0, r=0.0)
    f, p, r = mir_eval.onset.f_measure(ref, est, window=win)
    return dict(f=f, p=p, r=r)


def score(evs, ref, dur, extra_lead_evs=None):
    """ref: beats, downbeats, [kick, drops, builds, sections, crossfades, bpm_label]"""
    out = {}
    beats = np.array([e["t_beat"] for e in evs if e["type"] == "beat_commit"])
    downs = np.array([e["t_beat"] for e in evs if e["type"] == "beat_commit" and e["downbeat"]])
    rb = np.array(ref.get("beats", []))
    if len(rb) >= 4:
        tr, te = mir_eval.beat.trim_beats(rb), mir_eval.beat.trim_beats(beats)
        out["beat_F"] = mir_eval.beat.f_measure(tr, te)
        out["P_score"] = mir_eval.beat.p_score(tr, te)
        _, cmlt, _, amlt = mir_eval.beat.continuity(tr, te)
        out["CMLt"], out["AMLt"] = cmlt, amlt
        out["octave"] = octave_class(tr, te)
        if len(te) and len(tr):
            m = mir_eval.util.match_events(tr, te, 0.07)
            d = np.array([te[j] - tr[i] for i, j in m]) * 1000
            if len(d):
                out["err_mean_ms"], out["err_median_ms"], out["err_std_ms"] = float(d.mean()), float(np.median(d)), float(d.std())
        out["lock_s"] = lock_time(rb, beats)
        for (a, z) in ref.get("crossfades", []):
            out["lock_after_xfade_s"] = lock_time(rb, beats, start=z)
        if extra_lead_evs is not None:
            b2 = np.array([e["t_beat"] for e in extra_lead_evs if e["type"] == "beat_commit"])
            te2 = mir_eval.beat.trim_beats(b2)
            out["beat_F_lead200"] = mir_eval.beat.f_measure(tr, te2)
            m = mir_eval.util.match_events(tr, te2, 0.07)
            d = np.array([te2[j] - tr[i] for i, j in m]) * 1000
            if len(d):
                out["err_mean_ms_lead200"], out["err_std_ms_lead200"] = float(d.mean()), float(d.std())
    if len(ref.get("downbeats", [])) >= 4:
        out["downbeat_F"] = mir_eval.beat.f_measure(mir_eval.beat.trim_beats(np.array(ref["downbeats"])),
                                                    mir_eval.beat.trim_beats(downs))
    if ref.get("bpm_label"):
        bpms = [e["bpm"] for e in evs if e["type"] == "beat_commit"]
        if bpms:
            est = float(np.median(bpms[len(bpms) // 3:]))
            out["bpm_est"] = est
            r = est / ref["bpm_label"]
            out["bpm_ok"] = bool(abs(r - 1) < 0.04)
            out["bpm_octave_ok"] = bool(any(abs(r / q - 1) < 0.04 for q in (1, 2, 0.5)))
    if ref.get("kick"):
        out["kick25"] = onset_scores(ref["kick"], [e["t"] for e in evs if e["type"] == "kick"], 0.025)
        out["kick50"] = onset_scores(ref["kick"], [e["t"] for e in evs if e["type"] == "kick"], 0.05)
        kd = [e["t"] for e in evs if e["type"] == "kick"]
        if kd:
            m = mir_eval.util.match_events(np.array(sorted(ref["kick"])), np.array(sorted(kd)), 0.05)
            d = [sorted(kd)[j] - sorted(ref["kick"])[i] for i, j in m]
            out["kick_delay_ms"] = float(np.median(d) * 1000) if d else None
    # drops
    drops_est = [(e["t"], e.get("emit_t", e["t"])) for e in evs if e["type"] == "drop"]
    gd = ref.get("drops")
    period = 60.0 / ref["bpm_ref"] if ref.get("bpm_ref") else 0.47
    if gd is not None:
        matched, errs, lat = 0, [], []
        used = set()
        for g in gd:
            c = [(abs(t - g), i) for i, (t, et) in enumerate(drops_est) if abs(t - g) <= period and i not in used]
            if c:
                _, i = min(c)
                used.add(i)
                matched += 1
                errs.append((drops_est[i][0] - g) * 1000)
                lat.append((drops_est[i][1] - g) * 1000)
        out["drop_tp"], out["drop_fp"], out["drop_fn"] = matched, len(drops_est) - matched, len(gd) - matched
        out["drop_err_ms"] = errs
        out["drop_emit_latency_ms"] = lat
        # build lead time: bars between first build_start emission (after previous drop) and the drop
        leads = []
        prev = -1e9
        for g in gd:
            bs = [e.get("emit_t", e["t"]) for e in evs if e["type"] == "build_start" and prev < e.get("emit_t", e["t"]) < g]
            leads.append(round((g - bs[0]) / (4 * period), 2) if bs else None)
            prev = g
        out["build_lead_bars"] = leads
    else:
        out["drop_fp"] = len(drops_est)  # material with no drops (human datasets): all are false
    out["n_drops_est"] = len(drops_est)
    # change / section boundaries
    if ref.get("sections"):
        bnd = sorted({round(s[0], 3) for s in ref["sections"] if s[0] > 1.0})
        ch = sorted(e["t"] for e in evs if e["type"] == "change")
        if bnd:
            for nm, w in (("beat", period), ("bar", 4 * period)):
                if ch:
                    f, p, r = mir_eval.onset.f_measure(np.array(bnd), np.array(ch), window=w)
                else:
                    f = p = r = 0.0
                out[f"change_F_{nm}"], out[f"change_P_{nm}"], out[f"change_R_{nm}"] = f, p, r
    out["dur_s"] = dur
    return out


# =============================================================================== datasets
def synthetic_items():
    for w in sorted(glob.glob(os.path.join(ROOT, "testdata", "synthetic", "*.wav"))):
        gt = json.load(open(w[:-4] + ".json"))
        gt["bpm_ref"] = float(np.median(np.diff(gt["beats"])) and 60 / np.median(np.diff(gt["beats"])))
        name = os.path.basename(w)[:-4]
        yield dict(name=name, path=w, ref=gt, genre="synth-" + re.sub(r"\d.*", "", name), level="synthetic (exact)")


def ballroom_items(limit):
    base = os.path.join(HERE, "datasets", "ballroom")
    wavs = sorted(glob.glob(os.path.join(base, "**", "*.wav"), recursive=True))
    ann = {os.path.basename(p)[:-6]: p for p in glob.glob(os.path.join(base, "**", "*.beats"), recursive=True)}
    items = []
    for w in wavs:
        n = os.path.basename(w)[:-4]
        if n not in ann:
            continue
        a = np.loadtxt(ann[n], ndmin=2)
        beats = a[:, 0]
        downs = a[a[:, 1] == 1, 0] if a.shape[1] > 1 else []
        genre = os.path.basename(os.path.dirname(w))
        items.append(dict(name="ballroom/" + n, path=w, ref=dict(beats=beats.tolist(), downbeats=list(downs),
                                                                 bpm_ref=60 / np.median(np.diff(beats))),
                          genre="ballroom-" + genre, level="human-annotated"))
    return _subsample(items, limit)


def gtzan_items(limit):
    base = os.path.join(HERE, "datasets", "gtzan")
    wavs = sorted(glob.glob(os.path.join(base, "**", "*.wav"), recursive=True))
    beats_files = {os.path.basename(p).split(".beats")[0]: p for p in
                   glob.glob(os.path.join(base, "**", "*.beats"), recursive=True)}
    items = []
    for w in wavs:
        n = os.path.basename(w)[:-4]
        bn = "gtzan_" + n.replace(".", "_")
        if bn not in beats_files:
            continue
        a = np.loadtxt(beats_files[bn], ndmin=2)
        beats = a[:, 0]
        downs = a[a[:, 1] == 1, 0] if a.shape[1] > 1 else []
        genre = n.split(".")[0]
        items.append(dict(name="gtzan/" + n, path=w, ref=dict(beats=beats.tolist(), downbeats=list(downs),
                                                              bpm_ref=60 / np.median(np.diff(beats))),
                          genre="gtzan-" + genre, level="human-annotated"))
    return _subsample(items, limit)


def _subsample(items, limit):
    if limit and len(items) > limit:
        # stratified by genre
        by = {}
        for it in items:
            by.setdefault(it["genre"], []).append(it)
        out = []
        k = 0
        while len(out) < limit:
            added = False
            for g in sorted(by):
                if k < len(by[g]) and len(out) < limit:
                    out.append(by[g][k])
                    added = True
            if not added:
                break
            k += 1
        return out
    return items


def teacher_label_for(path):
    import hashlib as _h
    st = os.stat(path)
    k = _h.md5(f"{os.path.basename(path)}|{st.st_size}".encode()).hexdigest()[:12]
    p = os.path.join(LABELS, os.path.splitext(os.path.basename(path))[0] + "." + k + ".json")
    return json.load(open(p)) if os.path.exists(p) else None


def free_items(limit):
    base = os.path.join(HERE, "music")
    bpm_meta = {}
    for mp in glob.glob(os.path.join(base, "**", "bpm_labels.json"), recursive=True):
        bpm_meta.update(json.load(open(mp)))
    items = []
    for f in sorted(glob.glob(os.path.join(base, "**", "*.mp3"), recursive=True) +
                    glob.glob(os.path.join(base, "**", "*.wav"), recursive=True)):
        lab = teacher_label_for(f)
        if lab is None:
            continue
        n = os.path.basename(f)
        bl = None
        for k, v in bpm_meta.items():
            if k.lower() in n.lower():
                bl = v
        ref = dict(beats=lab["beats"], downbeats=lab["downbeats"], bpm_ref=lab["bpm"], bpm_label=bl,
                   # heuristic, NOT human-verified: bass/energy return after a >= 2-bar low-end gap
                   drops=[x["t"] for x in lab.get("structure", []) if x["kind"] == "drop"])
        g = "free-psy" if bl and bl >= 138 else "free-techno/prog" if bl and bl >= 120 else "free-downtempo/other"
        items.append(dict(name="free/" + n, path=f, ref=ref, genre=g,
                          level="teacher-validated" + (" + artist-labelled BPM" if bl else ""),
                          teacher_structure=lab.get("structure", [])))
    return items[:limit] if limit else items


# =============================================================================== runner
def load(path):
    x, sr = sf.read(path, dtype="float32", always_2d=True)
    return x.mean(1), sr


NN = True


MAX_S = None


def _low_priority():
    """keep the laptop responsive: evaluation workers run at below-normal priority"""
    try:
        import ctypes
        k = ctypes.windll.kernel32
        k.SetPriorityClass(k.GetCurrentProcess(), 0x00004000)  # BELOW_NORMAL_PRIORITY_CLASS
    except Exception:
        try:
            os.nice(10)
        except Exception:
            pass


def run_item(it, lead_variant, nn=True, max_s=None):
    global NN
    NN = nn
    x, sr = load(it["path"])
    if max_s:
        x = x[:int(max_s * sr)]
        ref = dict(it["ref"])
        for k in ("beats", "downbeats", "kick"):
            if ref.get(k):
                ref[k] = [v for v in ref[k] if v < max_s]
        it = dict(it, ref=ref)
    eng, evs, states, perf = run_engine(x, sr, 0.05, nn=NN)
    evs2 = None
    if lead_variant:
        _, evs2, _, _ = run_engine(x, sr, 0.2, nn=NN)
    r = score(evs, it["ref"], len(x) / sr, evs2)
    r.update(name=it["name"], genre=it["genre"], level=it["level"], split=split_of(it["name"]),
             us_per_hop=perf["per_hop_us"], block_p99_ms=perf["block_p99_ms"], rtf=perf["rtf"],
             flavor=eng.flavor)
    if "bpm_label" in it["ref"] and it["ref"]["bpm_label"]:
        r["bpm_label"] = it["ref"]["bpm_label"]
    return r


def teacher_validation(items):
    """Beat This! against human labels (GTZAN was not in Beat This!'s training data;
    Ballroom was - its numbers are optimistic)."""
    import torch
    from beat_this.inference import Audio2Beats
    a2b = Audio2Beats(checkpoint_path="final0", device="cuda" if torch.cuda.is_available() else "cpu", dbn=False)
    res = []
    for it in items:
        x, sr = load(it["path"])
        b, d = a2b(x, sr)
        rb = mir_eval.beat.trim_beats(np.array(it["ref"]["beats"]))
        eb = mir_eval.beat.trim_beats(np.asarray(b))
        r = dict(name=it["name"], genre=it["genre"], beat_F=mir_eval.beat.f_measure(rb, eb),
                 octave=octave_class(rb, eb))
        _, r["CMLt"], _, r["AMLt"] = mir_eval.beat.continuity(rb, eb)
        if len(it["ref"].get("downbeats", [])) >= 4:
            r["downbeat_F"] = mir_eval.beat.f_measure(mir_eval.beat.trim_beats(np.array(it["ref"]["downbeats"])),
                                                      mir_eval.beat.trim_beats(np.asarray(d)))
        res.append(r)
    return res


def agg(rows, keys):
    out = {}
    for k in keys:
        v = [r[k] for r in rows if isinstance(r.get(k), (int, float)) and r.get(k) is not None]
        if v:
            out[k] = float(np.mean(v))
    oc = [r.get("octave") for r in rows if r.get("octave")]
    if oc:
        out["octave_err_rate"] = float(np.mean([o not in ("ok",) for o in oc]))
    k25 = [r["kick25"]["f"] for r in rows if r.get("kick25")]
    if k25:
        out["kick_F25"] = float(np.mean(k25))
    tp = sum(r.get("drop_tp", 0) for r in rows)
    fp = sum(r.get("drop_fp", 0) for r in rows)
    fn = sum(r.get("drop_fn", 0) for r in rows)
    if tp + fp + fn:
        out["drop_P"] = tp / (tp + fp) if tp + fp else None
        out["drop_R"] = tp / (tp + fn) if tp + fn else None
    hours = sum(r.get("dur_s", 0) for r in rows) / 3600
    if hours > 0:
        out["false_drops_per_hour"] = fp / hours
    errs = [e for r in rows for e in r.get("drop_err_ms", [])]
    if errs:
        out["drop_err_ms_median"] = float(np.median(np.abs(errs)))
    leads = [b for r in rows for b in r.get("build_lead_bars", []) if b is not None]
    if leads:
        out["build_lead_bars_median"] = float(np.median(leads))
    locks = [r["lock_s"] for r in rows if r.get("lock_s") is not None]
    if locks:
        out["lock_s_median"] = float(np.median(locks))
        out["lock_fail"] = int(sum(1 for r in rows if r.get("lock_s") is None and "beat_F" in r))
    bo = [r["bpm_ok"] for r in rows if "bpm_ok" in r]
    if bo:
        out["bpm_label_acc"] = float(np.mean(bo))
        out["bpm_label_acc_octave"] = float(np.mean([r["bpm_octave_ok"] for r in rows if "bpm_octave_ok" in r]))
    out["n"] = len(rows)
    return out


KEYS = ["beat_F", "P_score", "CMLt", "AMLt", "downbeat_F", "err_mean_ms", "err_median_ms", "err_std_ms",
        "beat_F_lead200", "err_mean_ms_lead200", "err_std_ms_lead200", "lock_after_xfade_s",
        "change_F_beat", "change_F_bar", "us_per_hop", "block_p99_ms"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--suite", default="all")
    ap.add_argument("--split", default="all", choices=["all", "dev", "test"])
    ap.add_argument("--limit", type=int, default=120)
    ap.add_argument("--tag", default="current")
    ap.add_argument("--no-teacher-val", action="store_true")
    ap.add_argument("--no-nn", action="store_true", help="DSP-only beat tracking")
    ap.add_argument("--jobs", type=int, default=3, help="parallel workers (run at below-normal priority)")
    ap.add_argument("--max-seconds", type=float, default=240, help="truncate long (free) tracks")
    a = ap.parse_args()
    global NN
    NN = not a.no_nn
    os.makedirs(RESULTS, exist_ok=True)
    suites = ["synthetic", "ballroom", "gtzan", "free"] if a.suite == "all" else         [x for x in a.suite.split(",") if x != "teacher"]
    all_rows = []
    t0 = time.time()
    human_items = []
    for s in suites:
        items = list(dict(synthetic=synthetic_items, ballroom=lambda: ballroom_items(a.limit),
                          gtzan=lambda: gtzan_items(a.limit), free=lambda: free_items(None))[s]())
        if s in ("ballroom", "gtzan"):
            human_items += items
        if a.split != "all":
            items = [it for it in items if split_of(it["name"]) == a.split]
        print(f"[{s}] {len(items)} tracks", flush=True)
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(max_workers=a.jobs, initializer=_low_priority) as ex:
            futs = [(it, ex.submit(run_item, it, s == "synthetic", NN, a.max_seconds if s == "free" else None))
                    for it in items]
            for it, fu in futs:
                try:
                    r = fu.result()
                except Exception as e:
                    print("   FAILED", it["name"], e)
                    continue
                r["suite"] = s
                all_rows.append(r)
                print(f"   {it['name'][:58]:58s} F={r.get('beat_F', float('nan')):.3f} AMLt={r.get('AMLt', float('nan')):.3f} "
                      f"oct={r.get('octave')} err={r.get('err_mean_ms', float('nan')):+.1f}+-{r.get('err_std_ms', float('nan')):.1f}ms "
                      f"drops={r.get('n_drops_est')}", flush=True)
    teacher = None
    if not a.no_teacher_val and human_items and a.suite in ("all", "teacher") or a.suite == "teacher":
        if a.suite == "teacher":
            human_items = ballroom_items(a.limit) + gtzan_items(a.limit)
        try:
            teacher = teacher_validation(human_items)
        except Exception as e:
            print("teacher validation failed:", e)
    out = dict(tag=a.tag, time=time.strftime("%Y-%m-%d %H:%M"), rows=all_rows, teacher=teacher,
               runtime_s=time.time() - t0)
    path = os.path.join(RESULTS, f"eval_{a.tag}.json")
    json.dump(out, open(path, "w"), indent=1, default=float)
    print("wrote", path)
    summarize(out)


def summarize(out):
    rows = out["rows"]
    for suite in sorted({r["suite"] for r in rows}):
        sr = [r for r in rows if r["suite"] == suite]
        for split in ("dev", "test"):
            x = [r for r in sr if r["split"] == split]
            if x:
                print(suite, split, json.dumps({k: round(v, 3) if isinstance(v, float) else v for k, v in agg(x, KEYS).items()}))
    if out.get("teacher"):
        print("teacher", json.dumps({k: round(v, 3) if isinstance(v, float) else v for k, v in agg(out["teacher"], ["beat_F", "CMLt", "AMLt", "downbeat_F"]).items()}))


if __name__ == "__main__":
    main()
