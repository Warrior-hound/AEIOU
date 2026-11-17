"""Audio analysis: bass/mid/high energy, onsets (beats), drop & breakdown detection.

Feature sources:
  * LiveAudio      - sounddevice input stream (USB interface / line-in / loopback)
  * SyntheticAudio - fake 128 BPM techno with builds, drops and breakdowns (for tests)
  * external       - features pushed from the browser over WebSocket (AudioState.push_external)

All sources produce the same dict, see AudioState.snapshot().
"""
from __future__ import annotations

import math
import threading
import time
from collections import deque

import numpy as np


def list_devices() -> str:
    try:
        import sounddevice as sd
    except Exception as e:  # pragma: no cover
        return f"sounddevice unavailable: {e}"
    lines = []
    hostapis = sd.query_hostapis()
    for i, d in enumerate(sd.query_devices()):
        if d["max_input_channels"] > 0:
            api = hostapis[d["hostapi"]]["name"]
            lines.append(f"  [{i:2d}] {d['name']}  ({api}, {d['max_input_channels']} in, "
                         f"{int(d['default_samplerate'])} Hz)")
    try:
        default_in = sd.default.device[0]
    except Exception:
        default_in = None
    return "Audio input devices (default=%s):\n" % default_in + "\n".join(lines)


class FeatureExtractor:
    """Turns mono audio blocks into smoothed band energies + events."""

    def __init__(self, samplerate: int = 48000, block: int = 1024):
        self.sr = samplerate
        self.block = block
        self.window = np.hanning(block).astype(np.float32)
        freqs = np.fft.rfftfreq(block, 1.0 / samplerate)
        self.bands = {
            "bass": (freqs >= 20) & (freqs < 150),
            "mid": (freqs >= 150) & (freqs < 2000),
            "high": (freqs >= 2000) & (freqs < 12000),
        }
        self.peak = {k: 1e-3 for k in self.bands}   # adaptive gain (AGC)
        self.smooth = {k: 0.0 for k in self.bands}
        self.prev_spec = None
        self.flux_hist = deque(maxlen=43)            # ~1 s of spectral flux
        self.last_onset = 0.0
        self.short = 0.0                             # ~0.5 s energy
        self.long = 0.0                              # ~8 s energy
        self.last_drop = 0.0
        self.t_start = None
        self.bass_hist = deque()                     # (t, short-term bass) for the last ~10 s
        self.bass_short = 0.0                        # normalized bass, ~0.4 s average
        self.raw_bass = 0.0                          # un-normalized bass, ~0.4 s average
        self.raw_ref = 1e-4                          # long-term (~20 s) average of raw_bass
        self.quiet_since = None
        self.onset_times = deque(maxlen=32)
        self.state = {}

    def process(self, mono: np.ndarray, now: float | None = None) -> dict:
        now = time.time() if now is None else now
        x = mono[-self.block:]
        if len(x) < self.block:
            x = np.pad(x, (self.block - len(x), 0))
        spec = np.abs(np.fft.rfft(x * self.window)).astype(np.float32)
        out = {}
        raw = {}
        for k, m in self.bands.items():
            e = float(np.sqrt(np.mean(spec[m] ** 2))) if m.any() else 0.0
            raw[k] = e
            self.peak[k] = max(e, self.peak[k] * 0.9995, 1e-4)     # slow-decay peak follower
            v = min(1.0, e / self.peak[k])
            a = 0.5 if v > self.smooth[k] else 0.06                # fast attack, ~200 ms release
            self.smooth[k] += (v - self.smooth[k]) * a
            out[k] = self.smooth[k]
        rms = float(np.sqrt(np.mean(x ** 2)))
        # onset: positive spectral flux (low half weighted) vs. adaptive threshold
        logspec = np.log1p(spec * 10)
        if self.prev_spec is None:
            self.prev_spec = logspec
        flux = float(np.sum(np.maximum(logspec - self.prev_spec, 0)[: len(spec) // 2]))
        self.prev_spec = logspec
        self.flux_hist.append(flux)
        thr = np.mean(self.flux_hist) + 1.5 * np.std(self.flux_hist)
        onset = flux > thr and flux > 1.0 and (now - self.last_onset) > 0.18
        if onset:
            self.last_onset = now
            self.onset_times.append(now)
        # drop detector: bass over the last ~0.4 s surges well above the bass level of the
        # preceding 1.5-8 s (build-up / breakdown -> full kick), with a warm-up and an 8 s cooldown.
        if self.t_start is None:
            self.t_start = now
        energy = 0.6 * out["bass"] + 0.25 * out["mid"] + 0.15 * out["high"]
        self.short += (energy - self.short) * 0.08
        self.long += (energy - self.long) * 0.004
        self.bass_short += (out["bass"] - self.bass_short) * 0.05
        # (raw energy, not AGC-normalized: the AGC would adapt to the build-up and hide the surge)
        # windowed means (1 s now vs. 2-8 s ago) so individual kicks do not cause ripple
        self.bass_hist.append((now, raw["bass"] ** 2))
        while self.bass_hist and now - self.bass_hist[0][0] > 8.0:
            self.bass_hist.popleft()
        recent = [b for (t, b) in self.bass_hist if now - t <= 1.5]
        past = [b for (t, b) in self.bass_hist if now - t > 2.0]
        self.raw_bass = float(np.mean(recent)) if recent else 0.0
        if now - self.t_start > 2.0:
            self.raw_ref = self.raw_bass if self.raw_ref <= 1e-4 else self.raw_ref + (self.raw_bass - self.raw_ref) * 0.0005
        past_mean = float(np.mean(past)) if len(past) > 50 else 1e9
        drop = (now - self.t_start > 6.0 and now - self.last_drop > 8.0
                and self.raw_bass > 0.8 * self.raw_ref and self.raw_bass > 3.0 * past_mean + 1e-6)
        if drop:
            self.last_drop = now
        # breakdown: sustained low bass
        if self.bass_short < 0.2 and self.short < 0.3:
            self.quiet_since = self.quiet_since or now
        else:
            self.quiet_since = None
        quiet = self.quiet_since is not None and now - self.quiet_since > 2.0
        bpm = 0.0
        ot = [t for t in self.onset_times if now - t < 8]
        if len(ot) > 4:
            iv = np.diff(ot)
            iv = iv[(iv > 0.25) & (iv < 1.0)]
            if len(iv):
                bpm = 60.0 / float(np.median(iv))
        out.update(level=min(1.0, energy), rms=rms, onset=bool(onset), drop=bool(drop),
                   quiet=bool(quiet), short=self.short, long=self.long, bass_short=self.bass_short, bpm=round(bpm, 1))
        self.state = out
        return out


class AudioState:
    """Thread-safe holder: latest features + latched events (beat/drop) until consumed."""

    def __init__(self):
        self.lock = threading.Lock()
        self.features = dict(bass=0.0, mid=0.0, high=0.0, level=0.0, onset=False, drop=False,
                             quiet=False, bpm=0.0)
        self.source = "none"
        self._beat = 0
        self._drop = 0
        self.external_until = 0.0

    def update(self, f: dict, external: bool = False):
        with self.lock:
            if not external and time.time() < self.external_until:
                return  # browser features take precedence while they are flowing
            if external:
                self.external_until = time.time() + 1.0
            for k in ("bass", "mid", "high", "level", "bpm", "quiet"):
                if k in f:
                    self.features[k] = f[k]
            if f.get("onset") or f.get("beat"):
                self._beat += 1
            if f.get("drop"):
                self._drop += 1

    def push_external(self, f: dict):
        f = dict(f)
        if "level" not in f:
            f["level"] = 0.6 * float(f.get("bass", 0)) + 0.25 * float(f.get("mid", 0)) + 0.15 * float(f.get("high", 0))
        self.update(f, external=True)

    def take_events(self) -> tuple[int, int]:
        with self.lock:
            b, d = self._beat, self._drop
            self._beat = self._drop = 0
            return b, d

    def snapshot(self) -> dict:
        with self.lock:
            s = {k: (round(v, 3) if isinstance(v, float) else v) for k, v in self.features.items()}
            s["source"] = "browser" if time.time() < self.external_until else self.source
            return s


class LiveAudio:
    def __init__(self, state: AudioState, device=None, samplerate: int | None = None, block: int = 1024,
                 channels: int | None = None):
        import sounddevice as sd
        self.sd = sd
        self.state = state
        if isinstance(device, str) and device.isdigit():
            device = int(device)
        info = sd.query_devices(device, "input")
        self.device = device
        self.sr = int(samplerate or info["default_samplerate"])
        self.channels = int(channels or min(2, info["max_input_channels"]))
        self.fx = FeatureExtractor(self.sr, block)
        self.buf = np.zeros(block, np.float32)
        self.stream = sd.InputStream(device=device, channels=self.channels, samplerate=self.sr,
                                     blocksize=block // 2, dtype="float32", callback=self._cb)
        state.source = f"device:{info['name']}"
        print(f"[audio] capturing from '{info['name']}' @ {self.sr} Hz, {self.channels} ch")

    def _cb(self, indata, frames, t, status):
        mono = indata.mean(axis=1)
        self.buf = np.concatenate([self.buf, mono])[-self.fx.block:]
        self.state.update(self.fx.process(self.buf))

    def start(self):
        self.stream.start()

    def stop(self):
        self.stream.stop()
        self.stream.close()


class SyntheticAudio:
    """Fake 128 BPM track, 40 s cycle: 16 s kick-less build (hats, snare roll, riser) -> drop ->
    16 s full kick -> 8 s breakdown (pad only)."""

    def __init__(self, state: AudioState, bpm: float = 128.0, sr: int = 48000, block: int = 1024):
        self.state = state
        self.bpm, self.sr, self.block = bpm, sr, block
        self.fx = FeatureExtractor(sr, block)
        self.running = False
        state.source = "synthetic"

    def _render(self, t0: float, n: int) -> np.ndarray:
        t = t0 + np.arange(n) / self.sr
        cycle = 40.0
        ph = t % cycle
        beat = 60.0 / self.bpm
        bp = (t % beat) / beat
        full = (ph >= 16) & (ph < 32)
        build = ph < 16
        kick_env = np.exp(-bp * 12)
        kick = np.sin(2 * np.pi * (50 + 120 * np.exp(-bp * 30)) * t) * kick_env
        kick *= np.where(full, 1.0, 0.0)          # build-up and breakdown without kick
        hp = lambda: np.diff(np.random.randn(n + 2), 2) * 0.5   # high-passed noise (no bass)
        hat = hp() * np.exp(-((t % (beat / 2)) / (beat / 2)) * 40) * 0.15
        hat *= np.where(ph < 32, 1.0, 0.2)
        snare_roll = np.where(build & (ph > 8), hp() * 0.2 *
                              np.exp(-((t % (beat / 4)) / (beat / 4)) * 20) * (ph - 8) / 8, 0)
        pad = 0.1 * np.sin(2 * np.pi * 220 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.1 * t))
        riser = np.where(build, hp() * 0.05 * ph / 16, 0)
        return (kick * 0.8 + hat + snare_roll + pad + riser).astype(np.float32)

    def _run(self):
        t = 0.0
        hop = self.block // 2
        buf = np.zeros(self.block, np.float32)
        start = time.time()
        while self.running:
            buf = np.concatenate([buf, self._render(t, hop)])[-self.block:]
            t += hop / self.sr
            self.state.update(self.fx.process(buf, now=start + t))
            sleep = start + t - time.time()
            if sleep > 0:
                time.sleep(sleep)

    def start(self):
        self.running = True
        threading.Thread(target=self._run, daemon=True, name="synthetic-audio").start()
        print(f"[audio] synthetic {self.bpm:.0f} BPM track (build/drop/breakdown every 40 s)")

    def stop(self):
        self.running = False
