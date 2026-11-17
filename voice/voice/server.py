"""aeiou voice reactor service.

    python -m voice.server                       # default output device via WASAPI loopback
    python -m voice.server --list-devices
    python -m voice.server --device "USB Audio"  # DJ mixer via USB interface (index or name part)
    python -m voice.server --file song.wav       # file input, played into the engine in real time
    python -m voice.server --debug-text          # operator only: allow the `asr` text stream

One port (default 8768) serves ws://localhost:8768 (JSON, see PROTOCOL.md) and
http://localhost:8768/ (monitor.html).  Captured audio stays in memory (rolling buffers).
"""
from __future__ import annotations

import argparse
import asyncio
import functools
import json
import math
import os
import queue
import sys
import threading
import time
from collections import deque

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PROTOCOL_VERSION = 1
print = functools.partial(print, flush=True)  # noqa: A001


def r3(v):
    return None if v is None else round(float(v), 3)


def set_low_priority(threads=2):
    for k in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
        os.environ.setdefault(k, str(threads))
    try:
        import psutil
        psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    except Exception as e:
        print("[voice] could not lower priority:", e)


class GpuMon:
    def __init__(self):
        self.ok = False
        try:
            import pynvml
            pynvml.nvmlInit()
            self.nv = pynvml
            self.h = pynvml.nvmlDeviceGetHandleByIndex(0)
            self.ok = True
        except Exception:
            pass

    def sample(self):
        if not self.ok:
            return {}
        nv = self.nv
        out = {}
        try:
            u = nv.nvmlDeviceGetUtilizationRates(self.h)
            m = nv.nvmlDeviceGetMemoryInfo(self.h)
            out = dict(gpu_util=u.gpu, vram_used_mb=int(m.used / 2**20), vram_total_mb=int(m.total / 2**20))
            pid = os.getpid()
            for fn in ("nvmlDeviceGetComputeRunningProcesses_v3", "nvmlDeviceGetComputeRunningProcesses"):
                f = getattr(nv, fn, None)
                if f is None:
                    continue
                for p in f(self.h):
                    if p.pid == pid and p.usedGpuMemory:
                        out["vram_self_mb"] = int(p.usedGpuMemory / 2**20)
                break
        except Exception:
            pass
        return out


class VoiceServer:
    def __init__(self, args):
        self.args = args
        self.clients = {}            # ws -> set(streams)
        self.loop = None
        self.running = True
        self.q = queue.Queue(maxsize=400)
        self.seq = 0
        self.decim = max(1, int(round(100 / max(1, args.voice_hz))))
        self.pending_flags = dict(onset=False, syllable=False)
        self.send_lat = deque(maxlen=2000)
        self.proc_lat = deque(maxlen=2000)
        self.last_frame = None
        self.gpu = GpuMon()
        self.asr = None
        self.themes = None
        self.phrase_events = 0
        self.started = time.time()
        try:
            import psutil
            self.ps = psutil.Process()
            self.ps.cpu_percent(None)
        except Exception:
            self.ps = None

    # ------------------------------------------------------------- audio in
    def open_source(self):
        from .capture import FileSource, LiveCapture, resolve_device
        if self.args.file:
            src = FileSource(self.args.file, self.on_block, realtime=not self.args.fast, loop=self.args.loop)
            self.device_name = src.info["name"]
        else:
            dev = resolve_device(self.args.device)
            src = LiveCapture(dev, self.on_block, frames_per_buffer=self.args.frames_per_buffer)
            self.device_name = dev["name"]
        self.src = src
        self.sr = int(src.sr)
        return src

    def on_block(self, x, t, n_total):
        try:
            self.q.put_nowait((x, t))
        except queue.Full:
            pass

    def silence_filler(self):
        """WASAPI loopback delivers no packets while nothing plays: feed digital silence."""
        while self.running:
            time.sleep(0.1)
            src = self.src
            la = getattr(src, "last_arrival", None)
            now = time.perf_counter()
            if la is not None and now - la > 0.3:
                base = max(getattr(self, "_fill_until", la), la)
                n = int((now - base) * self.sr)
                if n > 0:
                    self.q.put((np.zeros((n, 2), np.float32), now))
                    self._fill_until = now

    # ------------------------------------------------------------- analysis
    def analysis_loop(self):
        from .engine import VoiceEngine
        self.engine = VoiceEngine(self.sr)
        self.resamp_delay = 0.0015
        k = 0
        while self.running:
            try:
                x, t_arr = self.q.get(timeout=0.5)
            except queue.Empty:
                continue
            t0 = time.perf_counter()
            frames = self.engine.push(x)
            for fr in frames:
                k += 1
                self.pending_flags["onset"] |= fr["onset"]
                self.pending_flags["syllable"] |= fr["syllable"]
                # capture time of the newest input sample that this hop's output reflects
                fr["t"] = t_arr - fr["hops_behind"] * 0.01 - self.resamp_delay
                self.last_frame = fr
                if fr["onset"]:
                    self.phrase_events += 1
                    self.emit(dict(type="phrase", ts=r3(time.perf_counter()), t=r3(fr["t"]),
                                   presence=r3(fr["presence"]), loudness=r3(fr["loudness"]),
                                   vowel=fr["vowel"]), "voice")
                if k % self.decim == 0:
                    self.emit(self.voice_msg(fr), "voice")
            if self.asr is not None and frames:
                self.asr.notify()
            self.proc_lat.append((time.perf_counter() - t0) * 1000)

    def voice_msg(self, fr):
        from .dsp import VOWELS
        self.seq += 1
        f0 = fr["f0"]
        vs = fr["vowels"]
        m = dict(type="voice", seq=self.seq, ts=round(time.perf_counter(), 4), t=round(fr["t"], 4),
                 presence=r3(fr["presence"]), loudness=r3(fr["loudness"]),
                 voiced=fr["voiced"], voicing=r3(fr["voicing"]),
                 f0=round(f0, 1) if f0 > 0 else 0, note=round(69 + 12 * math.log2(f0 / 440.0), 2) if f0 > 0 else None,
                 pitch=r3(min(1.0, max(0.0, math.log2(f0 / 80.0) / math.log2(1000 / 80.0)))) if f0 > 0 else None,
                 vowel=fr["vowel"], vowels={v: round(float(vs[i]), 3) for i, v in enumerate(VOWELS)},
                 onset=self.pending_flags["onset"], syllable=self.pending_flags["syllable"],
                 phrase=fr["in_phrase"])
        if self.args.formants:
            m["F1"], m["F2"] = int(fr["F1"]), int(fr["F2"])
        self.pending_flags = dict(onset=False, syllable=False)
        return m

    # ------------------------------------------------------------- output
    def emit(self, msg, stream):
        if self.loop is None or not self.clients:
            return
        data = json.dumps(msg, separators=(",", ":"))
        self.loop.call_soon_threadsafe(self._broadcast, data, stream, msg.get("t"))

    def _broadcast(self, data, stream, t):
        for ws, streams in list(self.clients.items()):
            if stream in streams:
                try:
                    ws.send_nowait(data) if hasattr(ws, "send_nowait") else asyncio.ensure_future(ws.send(data))
                except Exception:
                    pass
        if t is not None and stream == "voice":
            self.send_lat.append((time.perf_counter() - t) * 1000)

    def hello(self):
        from .dsp import VOWELS
        return dict(type="hello", protocol=PROTOCOL_VERSION, service="aeiou-voice", ts=r3(time.perf_counter()),
                    clock="perf_counter", device=self.device_name, sr=self.sr, analysis_sr=16000, hop_ms=10,
                    voice_hz=round(100 / self.decim, 1), vowels=list(VOWELS),
                    themes=(self.themes.names if self.themes else []),
                    party_mode=not self.args.debug_text, asr=(self.asr.status() if self.asr else None),
                    separator=(self.sep.status() if getattr(self, "sep", None) else None),
                    theme_hints=(self.themes.hints if self.themes else {}),
                    algorithmic_delay_ms=dict(presence=130, pitch=100, vowel=110, loudness=45))

    def status_msg(self):
        def pct(d, q):
            return round(float(np.percentile(d, q)), 2) if len(d) else None
        st = dict(type="status", ts=r3(time.perf_counter()), uptime=round(time.time() - self.started),
                  device=self.device_name, clients=len(self.clients),
                  proc_ms_p50=pct(self.proc_lat, 50), proc_ms_p99=pct(self.proc_lat, 99),
                  capture_to_send_ms_p50=pct(self.send_lat, 50), capture_to_send_ms_p99=pct(self.send_lat, 99),
                  queue=self.q.qsize(), phrases=self.phrase_events,
                  presence_model=("fitted" if self.engine.model.fitted else "default") if hasattr(self, "engine") else None)
        if self.ps is not None:
            st["cpu_pct"] = round(self.ps.cpu_percent(None), 1)
            st["rss_mb"] = int(self.ps.memory_info().rss / 2**20)
        st.update(self.gpu.sample())
        if self.asr:
            st["asr"] = self.asr.status()
        if getattr(self, "sep", None):
            st["separator"] = self.sep.status()
        return st

    async def handler(self, ws):
        self.clients[ws] = {"voice", "theme", "status"}
        try:
            await ws.send(json.dumps(self.hello()))
            async for raw in ws:
                try:
                    m = json.loads(raw)
                except Exception:
                    continue
                typ = m.get("type")
                if typ == "subscribe":
                    req = set(m.get("streams", []))
                    if "asr" in req and not self.args.debug_text:
                        req.discard("asr")
                        await ws.send(json.dumps(dict(type="error", error="asr text stream disabled (party mode); "
                                                      "start the service with --debug-text")))
                    self.clients[ws] = req & {"voice", "theme", "status", "asr"}
                elif typ == "ping":
                    await ws.send(json.dumps(dict(type="pong", id=m.get("id"), t0=m.get("t0"),
                                                  server_t=time.perf_counter())))
                elif typ == "set" and self.themes is not None and m.get("bpm"):
                    self.themes.set_bpm(float(m["bpm"]))      # e.g. forwarded from the music reactor
                elif typ == "hello":
                    await ws.send(json.dumps(self.hello()))
        except Exception:
            pass
        finally:
            self.clients.pop(ws, None)

    def process_request(self, connection, request):
        if request.headers.get("Upgrade", "").lower() == "websocket":
            return None
        from websockets.datastructures import Headers
        from websockets.http11 import Response
        path = request.path.split("?")[0]
        if path in ("/", "/monitor", "/monitor.html"):
            try:
                body = open(os.path.join(ROOT, "monitor.html"), "rb").read()
            except FileNotFoundError:
                body = b"monitor.html missing"
            return Response(200, "OK", Headers([("Content-Type", "text/html; charset=utf-8"),
                                                ("Cache-Control", "no-store"), ("Content-Length", str(len(body)))]), body)
        if path == "/stats":
            body = json.dumps(self.status_msg()).encode()
            return Response(200, "OK", Headers([("Content-Type", "application/json"), ("Content-Length", str(len(body)))]), body)
        body = b"aeiou voice: connect via WebSocket, or open / for the monitor"
        return Response(404, "Not Found", Headers([("Content-Type", "text/plain"), ("Content-Length", str(len(body)))]), body)

    async def periodic(self):
        while self.running:
            await asyncio.sleep(1.0)
            if not hasattr(self, "engine"):
                continue
            st = self.status_msg()
            self.emit(st, "status")
            if self.themes is not None:
                self.emit(self.themes.theme_msg(), "theme")
            if self.args.verbose:
                f = self.last_frame or {}
                print(f"[{time.strftime('%H:%M:%S')}] pres={f.get('presence', 0):.2f} f0={f.get('f0', 0):6.1f} "
                      f"vowel={f.get('vowel')} proc p99={st['proc_ms_p99']}ms send p50={st['capture_to_send_ms_p50']}ms "
                      f"cpu={st.get('cpu_pct')}% vram_self={st.get('vram_self_mb')}MB"
                      + (f" asr={st['asr'].get('state')}" if self.asr else ""))

    def emit_asr(self, msg):
        """Operator-only recognised text (never sent unless --debug-text and subscribed)."""
        if self.args.debug_text:
            self.emit(msg, "asr")

    async def main(self):
        from websockets.asyncio.server import serve
        self.loop = asyncio.get_running_loop()
        self.open_source()
        threading.Thread(target=self.analysis_loop, daemon=True, name="analysis").start()
        while not hasattr(self, "engine"):
            await asyncio.sleep(0.01)
        self.sep = None
        if not self.args.no_sep:
            from .separator import SeparatorGate
            self.sep = SeparatorGate(self.engine, device=self.args.sep_device, log=print).start()
            self.engine.gate = self.sep
        if not self.args.no_asr:
            from .themes import ThemeEngine
            self.themes = ThemeEngine(os.path.join(ROOT, "themes.yaml"), log=print,
                                      bpm=self.args.bpm)
            from .asr import AsrWorker
            self.asr = AsrWorker(self.engine, self.on_words, sep=self.sep, model=self.args.asr_model,
                                 device=self.args.asr_device, source=self.args.asr_source, log=print,
                                 language=None if self.args.asr_language == "auto" else self.args.asr_language,
                                 min_prob=self.args.asr_min_prob)
            self.asr.start()
        self.src.start()
        if not self.args.file:
            threading.Thread(target=self.silence_filler, daemon=True, name="silence").start()
        async with serve(self.handler, self.args.host, self.args.port, process_request=self.process_request,
                         compression=None, max_queue=64, ping_interval=None):
            print(f"aeiou voice: input = {self.device_name} @ {self.sr} Hz")
            print(f"  WebSocket : ws://localhost:{self.args.port}")
            print(f"  Monitor   : http://localhost:{self.args.port}/")
            print(f"  mode      : {'DEBUG TEXT (operator only)' if self.args.debug_text else 'party (no text leaves the service)'}")
            asyncio.create_task(self.periodic())
            if self.args.duration:
                await asyncio.sleep(self.args.duration)
            elif self.args.file and not self.args.loop:
                while not getattr(self.src, "done", False):
                    await asyncio.sleep(0.2)
                await asyncio.sleep(3.0)
            else:
                await asyncio.Future()
        self.running = False
        if self.asr:
            self.asr.stop()
        self.src.stop()

    def on_words(self, words, info):
        """Called by the ASR worker with confident committed words [(word, prob, t)]."""
        if self.themes is not None:
            self.themes.add_words(words, info)
        if words or info.get("hypothesis"):
            self.emit_asr(dict(type="asr", ts=r3(time.perf_counter()), text=" ".join(w for w, _, _ in words),
                               words=[dict(w=w, p=round(p, 2)) for w, p, _ in words],
                               confidence=r3(info.get("confidence")), hypothesis=info.get("hypothesis"),
                               latency_ms=info.get("latency_ms"), source=info.get("source"),
                               themes_hit=self.themes.last_hits if self.themes else None))


def main(argv=None):
    ap = argparse.ArgumentParser(description="aeiou voice reactor")
    ap.add_argument("--list-devices", action="store_true")
    ap.add_argument("--device", default=None, help="input device index or name part (default: WASAPI loopback of the default output)")
    ap.add_argument("--file", default=None, help="analyse a file in real time instead of a device")
    ap.add_argument("--fast", action="store_true", help="with --file: as fast as possible")
    ap.add_argument("--loop", action="store_true")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8768)
    ap.add_argument("--voice-hz", type=float, default=100.0, help="voice message rate (100, 50, 33...)")
    ap.add_argument("--frames-per-buffer", type=int, default=480)
    ap.add_argument("--no-asr", action="store_true", help="disable ASR + themes (DSP features only)")
    ap.add_argument("--asr-model", default="large-v3-turbo")
    ap.add_argument("--asr-device", default="cuda")
    ap.add_argument("--asr-source", default="mix", choices=["mix", "vocal", "sep"],
                    help="ASR input: the mix, the DSP-isolated vocal, or the UMX-L separated vocal")
    ap.add_argument("--no-sep", action="store_true", help="disable the neural (UMX-L) presence/separation")
    ap.add_argument("--sep-device", default="cuda")
    ap.add_argument("--bpm", type=float, default=140.0, help="nominal tempo for the theme decay (bars)")
    ap.add_argument("--debug-text", "--asr-text", dest="debug_text", action="store_true",
                    help="operator only: enable the `asr` text stream (never connect projector clients to it)")
    ap.add_argument("--asr-language", default="en", help="Whisper language code, or 'auto'")
    ap.add_argument("--asr-min-prob", type=float, default=0.5, help="drop words below this probability")
    ap.add_argument("--formants", action="store_true", help="include F1/F2 in voice messages")
    ap.add_argument("--duration", type=float, default=None)
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args(argv)
    if args.list_devices:
        from .capture import print_devices
        print_devices()
        return
    set_low_priority(2)
    # the GPU worker threads (separator, ASR) hold the GIL in bursts; a short switch interval keeps the
    # 10 ms analysis thread responsive (measured: capture->send p50 18 ms -> see README)
    sys.setswitchinterval(0.001)
    try:
        asyncio.run(VoiceServer(args).main())
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
