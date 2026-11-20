"""Audio input: WASAPI loopback (default), any WASAPI/MME input device, or a file.

Uses PyAudioWPatch (PortAudio fork with WASAPI loopback).  Blocks are delivered to a
callback as (mono float32 ndarray, arrival_time perf_counter, n_frames_total_after_block).
No audio is ever written to disk here.

macOS (a DJ's Mac running the reactor next to the music; the show renders elsewhere with ?rxhost=): macOS has no
loopback, so the music is routed into the free BlackHole virtual device (Audio MIDI Setup: a Multi-Output Device =
the DJ's output + BlackHole). Capture there uses `sounddevice` (bundles PortAudio, pip-only); the default device is
the first input whose name contains "BlackHole". Windows behaviour is unchanged.
"""
from __future__ import annotations

import sys
import threading
import time

import numpy as np

MAC = sys.platform == "darwin"


def _mac_devices():
    import sounddevice as sd
    out = []
    for i, d in enumerate(sd.query_devices()):
        if d["max_input_channels"] > 0:
            out.append(dict(index=i, name=d["name"], defaultSampleRate=float(d["default_samplerate"]),
                            maxInputChannels=int(d["max_input_channels"])))
    return out


def _mac_resolve(spec):
    devs = _mac_devices()
    if spec is None or spec == "" or str(spec).lower() in ("default", "loopback"):
        spec = "blackhole"
    s = str(spec)
    for d in devs:
        if (s.isdigit() and d["index"] == int(s)) or (not s.isdigit() and s.lower() in d["name"].lower()):
            return d
    raise SystemExit(f"No input device matches {spec!r}. On a Mac install BlackHole and route the music into it "
                     f"(see the README), or pass --device. Inputs: {[d['name'] for d in devs]}")


def _pa():
    import pyaudiowpatch as pyaudio
    return pyaudio


def list_devices():
    if MAC:
        return [dict(d, api="CoreAudio", channels=d["maxInputChannels"], rate=int(d["defaultSampleRate"]),
                     loopback=False, default_loopback="blackhole" in d["name"].lower(), default_input=False)
                for d in _mac_devices()]
    pyaudio = _pa()
    p = pyaudio.PyAudio()
    out = []
    try:
        wasapi = p.get_host_api_info_by_type(pyaudio.paWASAPI)
        try:
            dflt_lb = p.get_default_wasapi_loopback()["index"]
        except Exception:
            dflt_lb = None
        for i in range(p.get_device_count()):
            d = p.get_device_info_by_index(i)
            if d["maxInputChannels"] <= 0:
                continue
            api = p.get_host_api_info_by_index(d["hostApi"])["name"]
            out.append(dict(index=i, name=d["name"], api=api, channels=d["maxInputChannels"],
                            rate=int(d["defaultSampleRate"]), loopback=bool(d.get("isLoopbackDevice")),
                            default_loopback=(i == dflt_lb),
                            default_input=(i == wasapi.get("defaultInputDevice"))))
    finally:
        p.terminate()
    return out


def print_devices():
    devs = list_devices()
    print("Input devices (use --device <index> or --device \"part of name\"):")
    print("  idx  api              ch   rate   name")
    for d in devs:
        tag = " [DEFAULT LOOPBACK]" if d["default_loopback"] else (" [default input]" if d["default_input"] else "")
        print(f"  {d['index']:3d}  {d['api'][:15]:15s}  {d['channels']:2d}  {d['rate']:5d}  {d['name']}{tag}")
    print("\nLoopback devices capture what the PC plays (Spotify etc.). For a DJ mixer, pick the"
          "\nUSB interface / line-in (prefer the 'Windows WASAPI' entry).")


def resolve_device(spec):
    """spec: None -> default WASAPI loopback; int/str index; or substring of the name
    (WASAPI entries preferred, loopback preferred when the name says so)."""
    if MAC:
        return _mac_resolve(spec)
    pyaudio = _pa()
    p = pyaudio.PyAudio()
    try:
        if spec is None or spec == "" or str(spec).lower() in ("default", "loopback"):
            return p.get_default_wasapi_loopback()
        s = str(spec)
        if s.isdigit():
            return p.get_device_info_by_index(int(s))
        s_l = s.lower()
        cands = []
        for i in range(p.get_device_count()):
            d = p.get_device_info_by_index(i)
            if d["maxInputChannels"] > 0 and s_l in d["name"].lower():
                api = p.get_host_api_info_by_index(d["hostApi"])["name"]
                score = (2 if "WASAPI" in api else 0) + (1 if d.get("isLoopbackDevice") == ("loopback" in s_l) else 0)
                cands.append((score, i, d))
        if not cands:
            raise SystemExit(f"No input device matches {spec!r}. Run with --list-devices.")
        cands.sort(key=lambda c: -c[0])
        return cands[0][2]
    finally:
        p.terminate()


class LiveCapture:
    """Opens a device and pushes blocks to on_block(mono, t_arrival, n_total)."""

    def __init__(self, device_info, on_block, frames_per_buffer=256):
        self.info = device_info
        self.on_block = on_block
        self.fpb = frames_per_buffer
        self.sr = int(device_info["defaultSampleRate"])
        self.ch = max(1, int(device_info["maxInputChannels"]))
        self.n_total = 0
        self.stream = None
        self.p = None
        self.arrivals = []
        self.last_arrival = None
        self.max_gap = 0.0
        self.callbacks = 0
        self.status_flags = 0

    def _cb(self, in_data, frame_count, time_info, status):
        t = time.perf_counter()
        x = np.frombuffer(in_data, dtype=np.float32)
        if self.ch > 1:
            x = x.reshape(-1, self.ch).mean(1)
        self.n_total += len(x)
        if self.last_arrival is not None:
            g = t - self.last_arrival
            if g > self.max_gap:
                self.max_gap = g
        self.last_arrival = t
        self.callbacks += 1
        if status:
            self.status_flags |= status
        try:
            self.on_block(x.copy(), t, self.n_total)
        except Exception as e:  # never kill the audio thread
            print("on_block error:", e)
        return None if MAC else (None, _pa().paContinue)

    def _mac_start(self):
        import sounddevice as sd

        def cb(indata, frames, time_info, status):
            self._cb(indata.tobytes(), frames, time_info, 1 if status else 0)
        self.ch = min(2, self.ch)                 # the music is stereo; BlackHole 16ch would otherwise dilute it 8x in the mono mix
        self.stream = sd.InputStream(device=self.info["index"], channels=self.ch, samplerate=self.sr,
                                     blocksize=self.fpb, dtype="float32", callback=cb)
        self.stream.start()
        self.opened_at = time.perf_counter()
        self.input_latency = getattr(self.stream, "latency", None)
        return self

    def start(self):
        if MAC:
            return self._mac_start()
        pyaudio = _pa()
        self.p = pyaudio.PyAudio()
        self.stream = self.p.open(format=pyaudio.paFloat32, channels=self.ch, rate=self.sr, input=True,
                                  input_device_index=self.info["index"], frames_per_buffer=self.fpb,
                                  stream_callback=self._cb)
        self.stream.start_stream()
        self.opened_at = time.perf_counter()          # (a device that never delivers anything is re-opened by the watchdog)
        try:
            self.input_latency = self.stream.get_input_latency()
        except Exception:
            self.input_latency = None
        return self

    def stop(self):
        if MAC:
            if self.stream:
                self.stream.stop()
                self.stream.close()
            return
        try:
            if self.stream:
                self.stream.stop_stream()
                self.stream.close()
        finally:
            if self.p:
                self.p.terminate()


class FileSource:
    """Plays a file into the engine in real time (or as fast as possible)."""

    def __init__(self, path, on_block, realtime=True, block=480, loop=False, play_audio=False):
        import soundfile as sf
        x, sr = sf.read(path, dtype="float32", always_2d=True)
        self.x = x.mean(1)
        self.stereo = x
        self.sr = sr
        self.on_block = on_block
        self.realtime = realtime
        self.block = block
        self.loop = loop
        self.play_audio = play_audio
        self.n_total = 0
        self._stop = False
        self.info = dict(name=f"file:{path}", index=-1, defaultSampleRate=sr, maxInputChannels=1)
        self.input_latency = None

    def start(self):
        self.th = threading.Thread(target=self._run, daemon=True)
        self.th.start()
        return self

    def _run(self):
        t0 = time.perf_counter()
        i = 0
        B = self.block
        while not self._stop:
            if i >= len(self.x):
                if not self.loop:
                    break
                i = 0
            blk = self.x[i:i + B]
            i += B
            self.n_total += len(blk)
            if self.realtime:
                due = t0 + self.n_total / self.sr
                d = due - time.perf_counter()
                if d > 0:
                    time.sleep(d)
            self.on_block(blk, time.perf_counter(), self.n_total)
        self.done = True

    def stop(self):
        self._stop = True
