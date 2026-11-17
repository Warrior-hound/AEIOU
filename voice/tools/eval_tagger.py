"""Compare vocal-presence detectors on the TEST material (disjoint from presence training):
  * DSP presence (fast, 10 ms)
  * AST AudioSet tagger (MIT/ast-finetuned-audioset-10-10-0.4593, GPU fp16) on a sliding window,
    max sigmoid over the singing/speech classes, evaluated every 250 ms
  * hybrid = DSP presence x (floor + (1-floor) x tagger gate)   (what the service uses)
Usage: python tools/eval_tagger.py [--window 1.0] [--hop 0.25]"""
import argparse
import json
import os
import time

import numpy as np
import soundfile as sf
import soxr

from common import ROOT, lowprio, run_engine
lowprio()
import synth  # noqa: E402
from presence_data import LAG_HOPS, jamendo, jamendo_labels, load_mono, make_mix, vocal_sources  # noqa: E402

SR = 44100


def material(split="test"):
    rng = np.random.default_rng(2 if split == "test" else 3)
    clips = [load_mono(f) for f in vocal_sources(split)]
    clips = [c / (np.abs(c).max() + 1e-9) for c in clips if len(c) > SR]
    out = []
    for k, (style, bpm) in enumerate((("psy", 145), ("techno", 132), ("psy", 150), ("techno", 128))):
        bed = synth.bed(style, bpm, 30.0, seed=(100 if split == "test" else 200) + k)
        out.append(("instrumental", bed, np.zeros(len(bed) // 441, np.int8)))
        for vbr in (-6, 0, 6):
            mix, lab = make_mix(bed, [clips[i] for i in rng.choice(len(clips), 7, replace=False)], rng, vbr, bool(k % 2))
            out.append((f"mix_vbr{vbr}", mix, lab))
    for name, mp3, ws in jamendo(split):
        x, s = sf.read(mp3, dtype="float32", always_2d=True)
        if s != SR:
            x = soxr.resample(x, s, SR)
        t0 = max(0.0, ws[0, 0] - 20.0)
        seg = x[int(t0 * SR): int((t0 + 75.0) * SR)]
        out.append(("jamendo", seg, jamendo_labels(ws, len(seg) // 441, t0)))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--window", type=float, default=1.0)
    ap.add_argument("--hop", type=float, default=0.25)
    ap.add_argument("--floor", type=float, default=0.45)
    ap.add_argument("--split", default="test")
    a = ap.parse_args()
    dump = dict(p=[], t=[], y=[], c=[])
    from sklearn.metrics import roc_auc_score
    from voice.tagger import VocalTagger, gate_track
    tag = VocalTagger(window=a.window)
    tag.load()
    rows = {}
    FLOORS = (0.3, 0.45, 0.6)
    allp = {"dsp": [], "tagger": [], **{f"hybrid{f}": [] for f in FLOORS}}
    ally = []
    ms = []
    for cat, audio, lab in material(a.split):
        fr, _ = run_engine(audio, SR)
        p_dsp = np.array([f["presence"] for f in fr])
        n = len(p_dsp)
        y = np.full(n, -1)
        m = min(len(lab), n - LAG_HOPS)
        y[LAG_HOPS:LAG_HOPS + m] = lab[:m]
        # tagger on 16 kHz mono, every hop seconds, causal window ending at that time
        mono16 = soxr.resample(audio.mean(1), SR, 16000).astype(np.float32)
        step = int(a.hop * 16000)
        win = int(a.window * 16000)
        tv = np.zeros(n)
        last = 0.0
        for e in range(step, len(mono16) + 1, step):
            t0 = time.perf_counter()
            last = tag.prob(mono16[max(0, e - win):e])
            ms.append((time.perf_counter() - t0) * 1000)
            h = e // 160
            tv[h:h + step // 160] = last
        g = gate_track(tv)
        dump["p"].append(p_dsp); dump["t"].append(tv); dump["y"].append(y); dump["c"].append(np.full(n, hash(cat) % 1000))
        ok = y >= 0
        r = rows.setdefault(cat, {k: [[], []] for k in allp})
        for k, p in [("dsp", p_dsp), ("tagger", tv)] + [(f"hybrid{f}", p_dsp * (f + (1 - f) * g)) for f in FLOORS]:
            r[k][0].append(p[ok])
            r[k][1].append(y[ok])
            allp[k].append(p[ok])
        ally.append(y[ok])
        print(cat, "done")
    np.savez_compressed(os.path.join(ROOT, "testdata", "cache", f"tagger_{a.split}_w{a.window}.npz"),
                        **{k: np.concatenate(v) for k, v in dump.items()})
    Y = np.concatenate(ally)
    res = dict(tagger_ms_p50=float(np.median(ms)), tagger_ms_p99=float(np.percentile(ms, 99)), window=a.window,
               hop=a.hop, floor=a.floor, overall={}, by_category={})
    for k in allp:
        P = np.concatenate(allp[k])
        res["overall"][k] = dict(auc=round(float(roc_auc_score(Y, P)), 3), acc=round(float(np.mean((P > 0.5) == (Y == 1))), 3),
                                 recall=round(float(np.mean(P[Y == 1] > 0.5)), 3), false_pos=round(float(np.mean(P[Y == 0] > 0.5)), 3))
    for cat, r in rows.items():
        res["by_category"][cat] = {}
        for k, (ps, ys) in r.items():
            P, YY = np.concatenate(ps), np.concatenate(ys)
            d = dict(acc=round(float(np.mean((P > 0.5) == (YY == 1))), 3), false_pos=round(float(np.mean(P[YY == 0] > 0.5)), 3) if (YY == 0).any() else None)
            if (YY == 1).any():
                d["recall"] = round(float(np.mean(P[YY == 1] > 0.5)), 3)
                d["auc"] = round(float(roc_auc_score(YY, P)), 3)
            res["by_category"][cat][k] = d
    print(json.dumps(res, indent=1))
    os.makedirs(os.path.join(ROOT, "eval_results"), exist_ok=True)
    json.dump(res, open(os.path.join(ROOT, "eval_results", f"presence_tagger_{a.split}_w{a.window}.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
