"""Live STEM service: system audio -> Demucs (GPU) -> per-stem waveforms + measurements over a websocket. No audio is written.

   reactor\\.venv-demucs\\Scripts\\python reactor\\stems.py            (ws://127.0.0.1:8771)

Every HOP (0.5 s) the last WIN (6 s) of stereo audio is separated (htdemucs: drums, bass, other, vocals). Only a slice that
ends LOOK (1 s) before "now" is published, so the model always heard a second of what follows it (cleaner separation);
the view therefore runs ~1 s behind the music. Per 10 ms of that slice and per stem: min / max of the waveform, RMS (dB);
the drum stem is split into kick / snare / hats by frequency; the bass / other / vocals stems get a 12-note chroma per hop.
"""
import asyncio, json, threading, time, collections
import numpy as np
import torch
import pyaudiowpatch as pyaudio
import websockets
from demucs.pretrained import get_model
from demucs.apply import apply_model
from stem_parts import parts

PORT, HOP, WIN, LOOK, MSEC = 8771, .5, 6.0, 1.0, .01
from pathlib import Path
REC = Path(__file__).resolve().parents[1] / "factory" / "stems_log" / time.strftime("%Y%m%d-%H%M%S.jsonl")   # MEASUREMENTS only (numbers), never audio
REC.parent.mkdir(parents=True, exist_ok=True)
recf = open(REC, "a", encoding="utf-8")
dev = "cuda" if torch.cuda.is_available() else "cpu"
model = get_model("htdemucs"); model.to(dev).eval()
SR = model.samplerate
SOURCES = list(model.sources)

# ---------------------------------------------------------------- capture (WASAPI loopback of the default output, stereo)
pa = pyaudio.PyAudio()
lb = pa.get_default_wasapi_loopback()
IN_SR, IN_CH = int(lb["defaultSampleRate"]), max(1, min(2, lb["maxInputChannels"]))
ring = collections.deque()                    # (block float32 [n, ch])
ring_n = 0
got = 0                                       # frames received in total (WASAPI loopback sends NOTHING while no app plays)
lock = threading.Lock()
def cb(in_data, frame_count, time_info, status):
    global ring_n, got
    a = np.frombuffer(in_data, dtype=np.float32).reshape(-1, IN_CH)
    with lock:
        ring.append(a.copy()); ring_n += len(a); got += len(a)
        while ring_n - len(ring[0]) > IN_SR * (WIN + 2): ring_n -= len(ring.popleft())
    return (None, pyaudio.paContinue)
stream = pa.open(format=pyaudio.paFloat32, channels=IN_CH, rate=IN_SR, input=True, input_device_index=lb["index"], frames_per_buffer=480, stream_callback=cb)
print(f"capturing: {lb['name']} {IN_SR} Hz {IN_CH} ch -> {dev} {torch.cuda.get_device_name(0) if dev == 'cuda' else ''}", flush=True)

def window():
    with lock:
        if ring_n < IN_SR * WIN: return None
        a = np.concatenate(list(ring))[-int(IN_SR * WIN):]
    if a.shape[1] == 1: a = np.repeat(a, 2, 1)
    x = torch.from_numpy(a.T.copy()).to(dev)
    if IN_SR != SR: x = torch.nn.functional.interpolate(x[None], size=int(x.shape[-1] * SR / IN_SR), mode="linear", align_corners=False)[0]
    return x

# ---------------------------------------------------------------- measurements of one published slice
def bandpass(x, lo, hi):   # FFT mask, mono numpy
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0; return np.fft.irfft(X, len(x))
def chroma(x):
    X = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR)
    m = (f > 55) & (f < 5000); pc = (np.round(69 + 12 * np.log2(f[m] / 440)) % 12).astype(int)
    c = np.bincount(pc, weights=X[m], minlength=12); s = c.sum() or 1; return (c / s).round(4).tolist()
RAWB = (("sub", 25, 90), ("kick", 40, 150), ("lowmid", 150, 400), ("mid", 400, 2000), ("high", 2000, 6000), ("air", 6000, 16000))
def raw_features(mix, n_out):
    """CLASSICAL readings of the RAW mix (what the live detector can hear instantly): per 10 ms, band energies (dB), spectral
    centroid (Hz) and spectral flux, from a 1024-point Hann FFT per 10 ms step. mix: mono numpy that ENDS where the slice ends
    and starts 1024 samples before it (context for the first frame)."""
    step, N = int(SR * MSEC), 1024; f = np.fft.rfftfreq(N, 1 / SR); win = np.hanning(N)
    masks = {b: (f >= lo) & (f < hi) for b, lo, hi in RAWB}; out = {b: [] for b, _, _ in RAWB}; out["centroid"] = []; out["flux"] = []
    prev = None
    for j in range(n_out):
        e = len(mix) - (n_out - 1 - j) * step; seg = mix[max(0, e - N): e]
        if len(seg) < N: seg = np.pad(seg, (N - len(seg), 0))
        mag = np.abs(np.fft.rfft(seg * win)); pw_ = mag ** 2
        for b in masks: out[b].append(round(float(10 * np.log10(pw_[masks[b]].mean() + 1e-12)), 1))
        out["centroid"].append(round(float((f * pw_).sum() / (pw_.sum() + 1e-12)), 0))
        out["flux"].append(round(float(np.maximum(mag - prev, 0).sum()) if prev is not None else 0.0, 3)); prev = mag
    return out
def measure(stems, mix=None):        # stems: (S, 2, n) slice; mix: raw mono incl. 1024 samples of context before the slice
    n = stems.shape[-1]; step = int(SR * MSEC); k = n // step
    out = {"t": time.time(), "dt": MSEC, "stems": {}, "drumparts": {}, "chroma": {}}
    if mix is not None: out["raw"] = raw_features(mix, k)
    for i, name in enumerate(SOURCES):
        m = stems[i].mean(0)[: k * step].reshape(k, step)
        out["stems"][name] = {"mn": m.min(1).round(4).tolist(), "mx": m.max(1).round(4).tolist(), "db": (10 * np.log10((m ** 2).mean(1) + 1e-12)).round(1).tolist()}
        if name in ("bass", "other", "vocals"): out["chroma"][name] = chroma(stems[i].mean(0))
    d = stems[SOURCES.index("drums")].mean(0)
    for part, lo, hi in (("kick", 25, 150), ("snare", 150, 5000), ("hats", 6000, 18000)):
        b = bandpass(d, lo, hi)[: k * step].reshape(k, step)
        out["drumparts"][part] = (10 * np.log10((b ** 2).mean(1) + 1e-12)).round(1).tolist()
    return out

# ---------------------------------------------------------------- separation loop -> websocket clients
clients = set()
loop = None
def worker():
    global ring_n
    nxt = time.perf_counter(); seen = 0
    while True:
        nxt += HOP; time.sleep(max(0, nxt - time.perf_counter()))
        with lock:
            fresh = got - seen; seen = got
            if fresh < IN_SR * HOP / 2: ring.clear(); ring_n = 0      # nothing playing: drop the old audio (never re-separate it)
        if fresh < IN_SR * HOP / 2:
            if loop and clients: asyncio.run_coroutine_threadsafe(broadcast(json.dumps({"idle": True})), loop)
            continue
        x = window()
        if x is None: continue
        t0 = time.perf_counter()
        with torch.no_grad():
            y = apply_model(model, x[None], device=dev, split=False, progress=False)[0]     # (S, 2, n)
        n = y.shape[-1]; a, b = n - int(SR * (LOOK + HOP)), n - int(SR * LOOK)
        mix = x.mean(0)[max(0, a - 1024): b].float().cpu().numpy()                     # the RAW mix of the same slice (+ FFT context)
        yn = y.float().cpu().numpy()
        msg = measure(yn[..., a:b], mix)
        msg["parts"] = parts(yn, a, b, SOURCES, SR)                                   # finer instruments (stem_parts.py)
        msg["lag"] = round(LOOK + (time.perf_counter() - t0), 3); msg["compute"] = round(time.perf_counter() - t0, 3)
        data = json.dumps(msg)
        if msg["stems"]["drums"]["db"] and max(max(v["db"]) for v in msg["stems"].values()) > -80: recf.write(data + chr(10)); recf.flush()   # only while music plays
        if loop and clients: asyncio.run_coroutine_threadsafe(broadcast(data), loop)
async def broadcast(data):
    for c in list(clients):
        try: await c.send(data)
        except Exception: clients.discard(c)
async def handler(ws):
    clients.add(ws)
    try: await ws.send(json.dumps({"hello": True, "sources": SOURCES, "sr": SR, "hop": HOP, "look": LOOK}))
    except Exception: pass
    try:
        async for _ in ws: pass
    finally: clients.discard(ws)
async def main():
    global loop
    loop = asyncio.get_running_loop()
    threading.Thread(target=worker, daemon=True).start()
    async with websockets.serve(handler, "127.0.0.1", PORT, max_size=2 ** 22):
        print(f"stems on ws://127.0.0.1:{PORT}", flush=True)
        await asyncio.Future()
stream.start_stream()
asyncio.run(main())
