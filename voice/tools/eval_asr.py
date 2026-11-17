"""End-to-end ASR + theme evaluation through the real pipeline (engine -> presence gate ->
streaming AsrWorker -> ThemeEngine), with simulated real time (the ring buffers advance in
100 ms chunks, the worker ticks every 1.0 s of audio; measured inference time is added to the
word latency).

Test sets (all legally free):
  tts     SAPI speech lines (14 theme lines + 6 neutral lines, 2 voices) over psy/techno beds
          at vocal-to-bed ratios +6/0/-6 dB, with 3-6 s gaps
  row     VocalSet "Row, row, row your boat" sung a cappella (5 singers) over a psy bed at 0 dB
  jamendo JamendoLyrics real CC songs (60 s excerpts) -> WER vs the annotated lyrics
  neg     instrumental beds only (psy + techno, 60 s) and 30 s digital silence -> must give no words
Usage: python tools/eval_asr.py [--sets tts,row,jamendo,neg] [--model large-v3-turbo] [--source mix]
"""
import argparse
import csv
import glob
import json
import os
import re
import time

import numpy as np
import soundfile as sf
import soxr

from common import ROOT, TESTDATA, lowprio
lowprio()
import synth  # noqa: E402
from voice.engine import VoiceEngine  # noqa: E402

SR = 44100
ROW = "row row row your boat gently down the stream merrily merrily merrily merrily life is but a dream"


def norm(t):
    t = t.lower().replace("-", " ")
    return " ".join(re.sub(r"[^a-z0-9' ]", " ", t).split())


def wer(ref, hyp):
    import jiwer
    if not ref.strip():
        return float("nan")
    return jiwer.wer(ref, hyp if hyp.strip() else "<empty>")


class Pipeline:
    def __init__(self, model, source, min_prob, use_sep=True, worker_cache={}):
        from voice.asr import AsrWorker
        from voice.separator import SeparatorGate
        from voice.themes import ThemeEngine
        self.eng = VoiceEngine(SR)
        self.sep = None
        if use_sep:
            if "sep" not in worker_cache:
                sg = SeparatorGate(self.eng)
                sg.load()
                sg.state = "ready"
                worker_cache["sep"] = sg
            self.sep = worker_cache["sep"]
            from voice.engine import Ring
            self.sep.engine = self.eng
            self.sep.vocal_ring = Ring(int(30 * 16000))
            self.sep.hist.clear()
            self.sep.nn_db = -40.0
            self.eng.gate = self.sep
        self.words = []
        self.hits = []
        self.lat = []
        key = model
        if key not in worker_cache:
            w = AsrWorker(self.eng, self._on_words, model=model, source=source, min_prob=min_prob)
            w.load()
            worker_cache[key] = w
            worker_cache["themes"] = ThemeEngine(os.path.join(ROOT, "themes.yaml"), bpm=145.0)
        self.w = worker_cache[key]
        self.w.engine = self.eng
        self.w.sep = self.sep
        self.w.on_words = self._on_words
        self.w.source = source
        self.w.seg_start, self.w.prev_hyp, self.w.committed = None, [], 0
        self.w.word_lat.clear()
        self.th = worker_cache["themes"]
        self.th.scores[:] = 0
        self.th.conf = 0
        self.th.hit_log.clear()
        self.audio_t = 0.0

    def _on_words(self, good, info):
        ms = info.get("infer_ms", 0.0)
        for w, p, end_idx in good:
            lag = (self.eng.vocal_ring.total - end_idx) / 16000 * 1000 + ms
            self.lat.append(lag)
            self.words.append((w, p, end_idx / 16000))
        hits = self.th.analyse(good)
        for i, s, kind in hits:
            self.hits.append((self.audio_t, self.th.names[i], s, kind))

    def run(self, stereo):
        step = int(0.1 * SR)
        next_tick = 1.0
        for i in range(0, len(stereo), step):
            if self.sep is not None:          # the newest 0.1 s is only known to the separator 1 call later
                self.sep.process(stereo[max(0, i - SR):i] if i > 0 else np.zeros((step, 2), np.float32), SR, step)
            self.eng.push(stereo[i:i + step])
            self.audio_t = (i + step) / SR
            if self.audio_t >= next_tick:
                self.w.tick()
                next_tick += self.w.step_s
        for _ in range(3):          # drain: feed 3 s of silence so open segments close
            if self.sep is not None:
                self.sep.process(np.zeros((SR, 2), np.float32), SR, SR)
            self.eng.push(np.zeros((SR, 2), np.float32))
            self.audio_t += 1.0
            self.w.tick()
        return self


def place(bed, clips, rng, vbr_db):
    n = len(bed)
    voc = np.zeros(n)
    spans = []
    t = 1.5
    for c, meta in clips:
        s = int(t * SR)
        if s + len(c) > n - 2 * SR:
            break
        voc[s:s + len(c)] += c
        spans.append((t, t + len(c) / SR, meta))
        t += len(c) / SR + rng.uniform(3.0, 6.0)
    act = np.abs(voc) > 1e-4
    vr = np.sqrt(np.mean(voc[act] ** 2)) if act.any() else 1
    br = np.sqrt(np.mean(bed ** 2))
    mix = bed + (br / vr * 10 ** (vbr_db / 20)) * voc[:, None]
    mix = mix / (np.abs(mix).max() + 1e-9) * 0.8
    return mix.astype(np.float32), spans


def load(f):
    x, s = sf.read(f, dtype="float32", always_2d=True)
    x = x.mean(1)
    return soxr.resample(x, s, SR) if s != SR else x


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sets", default="tts,row,jamendo,neg")
    ap.add_argument("--model", default="large-v3-turbo")
    ap.add_argument("--source", default="mix")
    ap.add_argument("--min-prob", type=float, default=0.5)
    ap.add_argument("--no-sep", action="store_true")
    ap.add_argument("--out", default=os.path.join(ROOT, "eval_results", "asr.json"))
    a = ap.parse_args()
    sets = a.sets.split(",")
    lines = json.load(open(os.path.join(ROOT, "tools", "tts_lines.json")))
    alll = lines["theme_lines"] + lines["neutral_lines"]
    rng = np.random.default_rng(5)
    report = {}

    if "tts" in sets:
        files = sorted(glob.glob(os.path.join(TESTDATA, "tts", "*_*_[mf].wav")))
        files = [f for f in files if not os.path.basename(f).startswith("vowel")]
        res = []
        for vbr in (6, 0, -6):
            for k, style in enumerate(("psy", "techno")):
                order = rng.permutation(len(files))[:10]
                clips = []
                for i in order:
                    f = files[i]
                    idx = int(os.path.basename(f).split("_")[1])
                    clips.append((load(f) * 0.5, idx))
                bed = synth.bed(style, 145 if style == "psy" else 132, 75.0, seed=40 + k + int(vbr))
                mix, spans = place(bed, clips, rng, vbr)
                P = Pipeline(a.model, a.source, a.min_prob, not a.no_sep).run(mix)
                hyp_all = norm(" ".join(w for w, _, _ in P.words))
                ref_all = norm(" ".join(alll[m][0] for _, _, m in spans))
                # per line: words whose end time falls within the line span (+0.5 s)
                th_ok = th_tot = neutral_false = neutral_tot = 0
                for (t0, t1, m) in spans:
                    expect = alll[m][1]
                    hits = {h[1] for h in P.hits if t0 <= h[0] <= t1 + 3.5}
                    if expect:
                        th_tot += 1
                        th_ok += int(expect[0] in hits)
                    else:
                        neutral_tot += 1
                        neutral_false += int(bool(hits))
                res.append(dict(vbr=vbr, style=style, wer=wer(ref_all, hyp_all), theme_recall=th_ok / max(1, th_tot),
                                theme_lines=th_tot, neutral_false_rate=neutral_false / max(1, neutral_tot),
                                neutral_lines=neutral_tot, lat_p50=float(np.median(P.lat)) if P.lat else None,
                                lat_p90=float(np.percentile(P.lat, 90)) if P.lat else None, words=len(P.words),
                                infer_ms_p50=float(np.median(P.w.ms)) if P.w.ms else None))
                r = res[-1]
                print(f"tts vbr={vbr:+d} {style:6s} WER={r['wer']:.3f} theme_recall={r['theme_recall']:.2f} ({th_tot}) "
                      f"neutral_false={r['neutral_false_rate']:.2f} ({neutral_tot}) word_lat p50={r['lat_p50']} p90={r['lat_p90']}")
        report["tts"] = res

    if "row" in sets:
        res = []
        fs = sorted(glob.glob(os.path.join(TESTDATA, "raw", "vocalset", "*row_straight.wav")))[:6]
        for f in fs:
            v = load(f)
            bed = synth.bed("psy", 145, len(v) / SR + 6, seed=50)
            mix, spans = place(bed, [(v * 0.5, 0)], rng, 0)
            P = Pipeline(a.model, a.source, a.min_prob, not a.no_sep).run(mix)
            hyp = norm(" ".join(w for w, _, _ in P.words))
            res.append(dict(file=os.path.basename(f), wer=wer(ROW, hyp), hyp_words=len(hyp.split()),
                            lat_p50=float(np.median(P.lat)) if P.lat else None))
            print(f"row {os.path.basename(f)[:40]:40s} WER={res[-1]['wer']:.2f} words={len(hyp.split())}")
        report["row"] = res

    if "jamendo" in sets:
        res = []
        jdir = os.path.join(TESTDATA, "raw", "jamendolyrics")
        for wcsv in sorted(glob.glob(os.path.join(jdir, "*.words.csv")))[5:10]:
            stem = wcsv[:-len(".words.csv")]
            txt = open(stem + ".txt", encoding="utf8", errors="replace").read().split()
            rows = list(csv.DictReader(open(wcsv)))
            ws = [(float(r["word_start"]), float(r["word_end"])) for r in rows]
            if len(txt) != len(ws):
                n = min(len(txt), len(ws))
                txt, ws = txt[:n], ws[:n]
            t0 = max(0.0, ws[0][0] - 5)
            t1 = t0 + 60.0
            x, s = sf.read(stem + ".mp3", dtype="float32", always_2d=True)
            if s != SR:
                x = soxr.resample(x, s, SR)
            seg = x[int(t0 * SR):int(t1 * SR)]
            ref = norm(" ".join(w for w, (a_, b_) in zip(txt, ws) if t0 <= a_ and b_ <= t1 - 1.0))
            P = Pipeline(a.model, a.source, a.min_prob, not a.no_sep).run(seg)
            hyp = norm(" ".join(w for w, _, _ in P.words))
            res.append(dict(song=os.path.basename(stem), wer=wer(ref, hyp), ref_words=len(ref.split()),
                            hyp_words=len(hyp.split()), lat_p50=float(np.median(P.lat)) if P.lat else None,
                            themes=sorted({h[1] for h in P.hits})))
            print(f"jamendo {os.path.basename(stem)[:36]:36s} WER={res[-1]['wer']:.3f} ref={len(ref.split())} hyp={len(hyp.split())} "
                  f"themes={res[-1]['themes']}")
        report["jamendo"] = res

    if "neg" in sets:
        res = []
        for style, bpm, seed in (("psy", 145, 60), ("techno", 132, 61), ("psy", 150, 62)):
            bed = synth.bed(style, bpm, 60.0, seed=seed)
            P = Pipeline(a.model, a.source, a.min_prob, not a.no_sep).run(bed)
            pres = None
            res.append(dict(kind=f"instrumental_{style}{seed}", words=len(P.words), theme_hits=len(P.hits),
                            asr_runs=P.w.runs))
            print(f"neg {style}{seed}: words={len(P.words)} theme_hits={len(P.hits)}")
        P = Pipeline(a.model, a.source, a.min_prob, not a.no_sep).run(np.zeros((30 * SR, 2), np.float32))
        res.append(dict(kind="silence", words=len(P.words), theme_hits=len(P.hits)))
        print(f"neg silence: words={len(P.words)} theme_hits={len(P.hits)}")
        report["neg"] = res

    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(report, open(a.out, "w"), indent=1)
    print("wrote", a.out)


if __name__ == "__main__":
    main()
