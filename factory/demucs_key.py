"""Offline ANSWER-KEY material for drop detection: every track separated ONCE by Demucs (GPU, whole file, look-ahead allowed),
then saved as NUMBERS only (no audio) to factory/keys/<name>.npz, per 10 ms:
  stems : kick (25-150 Hz of the drum stem), snare (150-5 kHz), hats (6-18 kHz) dB; bass / other / vocals dB
  raw   : the RAW MIX readings the live detector uses (same as stems.py: 1024-pt Hann FFT per 10 ms -> sub/kick/lowmid/mid/
          high/air dB, centroid Hz, flux)
usage: .venv-demucs python factory/demucs_key.py [glob of audio files]   (skips tracks already done)"""
import glob, os, sys, time
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from demucs.pretrained import get_model
from demucs.apply import apply_model
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "factory" / "keys"; OUT.mkdir(exist_ok=True)
files = sorted(glob.glob(sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "reactor/eval/music/**/*.mp3"), recursive=True))
dev = "cuda" if torch.cuda.is_available() else "cpu"
model = get_model("htdemucs"); model.to(dev).eval(); SR = model.samplerate; SRC = list(model.sources)
STEP = int(SR * .01)

def band_db(x, lo, hi):                                  # FFT band mask on the whole signal -> dB per 10 ms
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0
    y = np.fft.irfft(X, len(x)); k = len(y) // STEP
    return (10 * np.log10((y[:k * STEP].reshape(k, STEP) ** 2).mean(1) + 1e-12)).astype(np.float32)
def rms_db(x):
    k = len(x) // STEP; return (10 * np.log10((x[:k * STEP].reshape(k, STEP) ** 2).mean(1) + 1e-12)).astype(np.float32)
RAWB = (("sub", 25, 90), ("kick", 40, 150), ("lowmid", 150, 400), ("mid", 400, 2000), ("high", 2000, 6000), ("air", 6000, 16000))
def raw_features(mix):                                   # identical method to reactor/stems.py raw_features (causal frames)
    N = 1024; f = np.fft.rfftfreq(N, 1 / SR); win = np.hanning(N); k = len(mix) // STEP
    frames = np.lib.stride_tricks.sliding_window_view(np.r_[np.zeros(N - STEP), mix], N)[::STEP][:k]
    mag = np.abs(np.fft.rfft(frames * win, axis=1)); pw = mag ** 2
    out = {b: (10 * np.log10(pw[:, (f >= lo) & (f < hi)].mean(1) + 1e-12)).astype(np.float32) for b, lo, hi in RAWB}
    out["centroid"] = ((pw * f).sum(1) / (pw.sum(1) + 1e-12)).astype(np.float32)
    out["flux"] = np.r_[0, np.maximum(mag[1:] - mag[:-1], 0).sum(1)].astype(np.float32)
    return out

for fn in files:
    name = Path(fn).stem; dst = OUT / (name + ".npz")
    if dst.exists(): continue
    t0 = time.perf_counter()
    x, sr = sf.read(fn, dtype="float32", always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    xt = torch.from_numpy(x.T.copy())
    if sr != SR: xt = torch.nn.functional.interpolate(xt[None], size=int(xt.shape[-1] * SR / sr), mode="linear", align_corners=False)[0]
    with torch.no_grad():
        y = apply_model(model, xt[None].to(dev), device=dev, split=True, overlap=.25, progress=False)[0].float().cpu().numpy()
    mix = xt.mean(0).numpy(); d = y[SRC.index("drums")].mean(0)
    rec = dict(kick=band_db(d, 25, 150), snare=band_db(d, 150, 5000), hats=band_db(d, 6000, 18000),
               bass=rms_db(y[SRC.index("bass")].mean(0)), other=rms_db(y[SRC.index("other")].mean(0)), vocals=rms_db(y[SRC.index("vocals")].mean(0)))
    rec.update({"raw_" + k: v for k, v in raw_features(mix).items()})
    n = min(len(v) for v in rec.values()); np.savez_compressed(dst, **{k: v[:n] for k, v in rec.items()})
    print(f"{name[:50]:50s} {n / 100:6.0f} s audio  {time.perf_counter() - t0:5.1f} s", flush=True)
print("done")
