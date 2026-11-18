"""Demucs test: speed on this GPU + whether it separates a track whose contents are known (assets/test/study_song.wav).
   reactor\\.venv-demucs\\Scripts\\python reactor\\demucs_test.py
Prints: seconds of compute per 10 s of audio, and each stem's energy per section of the test track (in memory - nothing is
written to disk).
"""
import json, time
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from demucs.pretrained import get_model
from demucs.apply import apply_model

ROOT = Path(__file__).resolve().parents[1]
wav, sr = sf.read(ROOT / "assets" / "test" / "study_song.wav", dtype="float32")
truth = json.loads((ROOT / "assets" / "test" / "study_song.json").read_text())
if wav.ndim == 1: wav = np.stack([wav, wav], 1)
dev = "cuda" if torch.cuda.is_available() else "cpu"
model = get_model("htdemucs"); model.to(dev).eval()
print("device", dev, torch.cuda.get_device_name(0) if dev == "cuda" else "", "| model sources", model.sources, "| model rate", model.samplerate)
x = torch.from_numpy(wav.T.copy()).unsqueeze(0).to(dev)
# speed: separate 10 s chunks (warm up once)
chunk = 7 * sr                                                             # htdemucs processes up to ~7.8 s per pass
with torch.no_grad():
    apply_model(model, x[..., :chunk], device=dev, split=False, progress=False)
    if dev == "cuda": torch.cuda.synchronize()
    t0 = time.perf_counter()
    for k in range(3):
        apply_model(model, x[..., k * chunk:(k + 1) * chunk], device=dev, split=False, progress=False)
    if dev == "cuda": torch.cuda.synchronize()
    per = (time.perf_counter() - t0) / 3
    print(f"speed: {per:.2f} s of compute per 7 s of audio  ->  {7 / per:.1f}x faster than real time")
    # whole track for the quality check
    t0 = time.perf_counter()
    out = apply_model(model, x, device=dev, split=True, overlap=.25, progress=False)[0].cpu().numpy()   # (sources, 2, n)
    print(f"whole {wav.shape[0] / sr:.0f} s track: {time.perf_counter() - t0:.1f} s")
bar = 4 * 60 / truth["bpm"]
print("\nstem energy per section (dB rms; the test track's real contents in brackets):")
want = {"groove": "kick bass hats claps", "break": "pad only", "build": "pad + snare roll + riser", "drop": "kick bass hats claps (louder)", "shortbreak": "pad only (2 bars)", "outro": "kick bass hats claps"}
print("section".ljust(12) + "".join(s.rjust(9) for s in model.sources))
for sec in truth["sections"]:
    a, b = int(sec["t"] * sr), int((sec["t"] + sec["bars"] * bar) * sr)
    row = [10 * np.log10(np.mean(out[i, :, a:b] ** 2) + 1e-12) for i in range(len(model.sources))]
    print(f"{sec['section']:12s}" + "".join(f"{v:9.1f}" for v in row) + f"   [{want.get(sec['section'], '')}]")
