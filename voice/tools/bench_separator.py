"""Measure a neural vocal separator (Open-Unmix UMX-L, vocals only) as a real-time option:
latency per hop for a sliding context window on the GPU, VRAM, and (optionally) the presence
AUC of its vocal-energy ratio on a few test mixes vs the DSP presence.
Usage: python tools/bench_separator.py [--auc]"""
import argparse
import os
import subprocess
import time

import numpy as np

from common import lowprio
lowprio()


def vram():
    o = subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"],
                       capture_output=True, text=True).stdout
    return int(o.strip())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--auc", action="store_true")
    ap.add_argument("--model", default="umxl")
    a = ap.parse_args()
    import torch
    torch.set_num_threads(2)
    import openunmix
    v0 = vram()
    sep = getattr(openunmix, a.model)(targets=["vocals"], device="cuda", niter=0, residual=False)
    sep.eval()
    v1 = vram()
    sr = 44100
    for ctx in (0.5, 1.0, 2.0):
        x = torch.randn(1, 2, int(ctx * sr), device="cuda") * 0.1
        with torch.inference_mode():
            for _ in range(3):
                sep(x)
            torch.cuda.synchronize()
            ts = []
            for _ in range(20):
                t = time.perf_counter()
                y = sep(x)
                torch.cuda.synchronize()
                ts.append((time.perf_counter() - t) * 1000)
        print(f"{a.model}: context {ctx:.1f}s -> {np.median(ts):.1f} ms median, {np.max(ts):.1f} ms max per call")
    print(f"VRAM +{v1 - v0} MB at load, now {vram() - v0} MB")
    # Inherent latency: STFT n_fft=4096 hop=1024 at 44.1 kHz -> newest complete frame centre is
    # ~46 ms old, plus the hop granularity (23 ms) and the call time; no future context at the edge.
    if a.auc:
        from sklearn.metrics import roc_auc_score
        import synth
        from common import run_engine
        from presence_data import LAG_HOPS, load_mono, make_mix, vocal_sources
        rng = np.random.default_rng(9)
        clips = [load_mono(f) for f in vocal_sources("test")]
        clips = [c / (np.abs(c).max() + 1e-9) for c in clips if len(c) > sr]
        A_dsp, A_nn = [], []
        for k, (style, vbr) in enumerate((("psy", -6), ("psy", 0), ("techno", -6), ("techno", 0))):
            bed = synth.bed(style, 145, 30.0, seed=90 + k)
            mix, lab = make_mix(bed, [clips[i] for i in rng.choice(len(clips), 7, replace=False)], rng, vbr, k % 2 == 1)
            fr, _ = run_engine(mix, sr)
            p_dsp = np.array([f["presence"] for f in fr])
            with torch.inference_mode():
                y = sep(torch.from_numpy(mix.T[None]).cuda())[0, 0].cpu().numpy()   # [2, n] vocals
            hop = 441
            n = min(len(lab), mix.shape[0] // hop, len(p_dsp) - LAG_HOPS)
            ev = np.array([np.mean(y[:, i * hop:(i + 3) * hop] ** 2) for i in range(n)])
            em = np.array([np.mean(mix[i * hop:(i + 3) * hop] ** 2) for i in range(n)])
            r_nn = 10 * np.log10((ev + 1e-10) / (em + 1e-10))
            ok = lab[:n] >= 0
            A_nn.append(roc_auc_score(lab[:n][ok], r_nn[ok]))
            yd = np.full(len(p_dsp), -1)
            yd[LAG_HOPS:LAG_HOPS + n] = lab[:n]
            okd = yd >= 0
            A_dsp.append(roc_auc_score(yd[okd], p_dsp[okd]))
            print(f"  {style} vbr {vbr:+d}: AUC  UMX-L offline (upper bound) {A_nn[-1]:.3f}   DSP presence {A_dsp[-1]:.3f}")
        from presence_data import jamendo, jamendo_labels
        import soundfile as sf, soxr
        for name, mp3, ws in jamendo("test"):
            x, s_ = sf.read(mp3, dtype="float32", always_2d=True)
            t0 = max(0.0, ws[0, 0] - 20.0)
            mix = x[int(t0 * s_): int((t0 + 75.0) * s_)]
            lab = jamendo_labels(ws, len(mix) // 441, t0)
            fr, _ = run_engine(mix, sr)
            p_dsp = np.array([f["presence"] for f in fr])
            # streaming-style: separate 1.5 s windows every 0.5 s, keep only the newest 0.5 s (no future context)
            hop = 441
            ys = np.zeros((2, mix.shape[0]), np.float32)
            W, S = int(1.5 * sr), int(0.5 * sr)
            with torch.inference_mode():
                for e in range(W, mix.shape[0], S):
                    seg = torch.from_numpy(mix[e - W:e].T[None].copy()).cuda()
                    ys[:, e - S:e] = sep(seg)[0, 0, :, -S:].cpu().numpy()
            n = min(len(lab), mix.shape[0] // hop, len(p_dsp) - LAG_HOPS)
            ev = np.array([np.mean(ys[:, i * hop:(i + 3) * hop] ** 2) for i in range(n)])
            em = np.array([np.mean(mix[i * hop:(i + 3) * hop] ** 2) for i in range(n)])
            r_nn = 10 * np.log10((ev + 1e-10) / (em + 1e-10))
            ok = lab[:n] >= 0
            yd = np.full(len(p_dsp), -1); yd[LAG_HOPS:LAG_HOPS + n] = lab[:n]; okd = yd >= 0
            a_nn, a_d = roc_auc_score(lab[:n][ok], r_nn[ok]), roc_auc_score(yd[okd], p_dsp[okd])
            # false-positive rate at the threshold that gives 90 % recall
            thr = np.percentile(r_nn[ok][lab[:n][ok] == 1], 10)
            fp = np.mean(r_nn[ok][lab[:n][ok] == 0] > thr)
            print(f"  jamendo {name[:30]:30s} AUC UMX-L streaming(1.5 s ctx) {a_nn:.3f} (FP@90%recall {fp:.2f})  DSP {a_d:.3f}")
            A_nn.append(a_nn); A_dsp.append(a_d)
        print(f"mean AUC: UMX-L {np.mean(A_nn):.3f}  DSP {np.mean(A_dsp):.3f}")


if __name__ == "__main__":
    main()
