"""aeiou reactor service.

    python -m reactor.server                      # default output device via WASAPI loopback
    python -m reactor.server --list-devices
    python -m reactor.server --device "Focusrite"  # DJ mixer via USB interface (by name/index)
    python -m reactor.server --file song.wav       # file input (real-time playback into engine)
    python -m reactor.server --teacher             # + in-memory Beat This! shadow teacher
    python -m reactor.server --session NAME        # log events (never audio) to eval/live_sessions

WebSocket + HTTP on one port (default 8766):
    ws://localhost:8766          JSON protocol (PROTOCOL.md)
    http://localhost:8766/       live monitor (monitor.html)
"""
from __future__ import annotations

import argparse
import functools
import asyncio
import heapq
import http
import json
import math
import os
import socket
import sys
import threading
import time
from collections import deque

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CONFIG_PATH = os.path.join(ROOT, "config.json")
SESSIONS = os.path.join(ROOT, "eval", "live_sessions")
PROTOCOL_VERSION = 1

DEFAULT_CONFIG = dict(offset_ms=0.0, lead_ms=60.0, fps=100, device=None, frames_per_buffer=128,
                      ai_fps=30, spectrum=True, waveform=False, osc=None)


def load_config():
    cfg = dict(DEFAULT_CONFIG)
    try:
        with open(CONFIG_PATH) as f:
            cfg.update(json.load(f))
    except FileNotFoundError:
        pass
    except Exception as e:
        print("config.json unreadable, using defaults:", e)
    return cfg


def save_config(cfg):
    tmp = CONFIG_PATH + ".tmp"
    with open(tmp, "w") as f:
        json.dump({k: cfg[k] for k in cfg if k in DEFAULT_CONFIG}, f, indent=1)
    os.replace(tmp, CONFIG_PATH)


def r3(v):
    return None if v is None else round(float(v), 3)


def r4(v):
    return None if v is None else round(float(v), 4)


class Stats:
    def __init__(self):
        self.proc = deque(maxlen=2000)      # ms per audio block
        self.queue = deque(maxlen=2000)     # ms from arrival to processing start
        self.onset_out = deque(maxlen=500)  # ms from block arrival to WS send (onset events)
        self.sent = 0
        self.beat_late = deque(maxlen=200)  # ms the beat message was sent after its fire time

    @staticmethod
    def pct(d, q):
        return round(float(np.percentile(d, q)), 2) if len(d) else None


class Reactor:
    def __init__(self, args, cfg):
        from .engine import Engine
        self.args, self.cfg = args, cfg
        self.clients = set()
        self.streams = {}  # ws -> set of stream names
        self.loop = None
        self.stats = Stats()
        self.lock = threading.Lock()
        self.queue = deque()
        self.qev = threading.Event()
        self.sched = []  # heap (fire_time, seq, msg)
        self.sched_lock = threading.Lock()
        self.sched_ev = threading.Event()
        self.seq = 0
        self.last_frame = 0.0
        self.last_ai = 0.0
        self.frame_seq = 0
        self.session = None
        self.session_name = None
        self.teacher = None
        self.osc = None
        self.ai_push = None
        self.offset_hist = deque(maxlen=400)
        self.n_seen = 0
        self.running = True

        # ---------------- source
        if args.file:
            from .capture import FileSource
            self.src = FileSource(args.file, self.on_block, realtime=not args.fast, loop=args.loop)
        else:
            from .capture import LiveCapture, resolve_device
            dev = resolve_device(args.device if args.device is not None else cfg.get("device"))
            self.src = LiveCapture(dev, self.on_block, frames_per_buffer=args.frames or cfg["frames_per_buffer"])
        self.sr = int(self.src.sr if hasattr(self.src, "sr") else self.src.info["defaultSampleRate"])
        self.engine = Engine(self.sr, lead=(cfg["lead_ms"] + max(cfg["offset_ms"], 0.0)) / 1000.0)
        if not getattr(args, "file", None):          # live input: record the classic detector's readings (numbers only) for replays
            from pathlib import Path as _P
            self.engine.classic.start_recording(str(_P(__file__).resolve().parents[2] / "factory" / "classic_log" / time.strftime("%Y%m%d-%H%M%S.jsonl")))
        self.device_name = self.src.info["name"]

        if args.teacher:
            from .procworker import ProcWorker
            self.teacher = ProcWorker("teacher", self.sr, self.on_teacher, log=print)

        self.nn = None
        if not args.no_nn:
            try:
                import madmom  # noqa: F401
                from .nn_odf import NNOdf
                self.nn = NNOdf(self.sr, self.on_nn, log=print)
            except Exception as e:
                print("[nn] madmom not installed - DSP-only beat tracking (setup.bat nn to enable):", e)
        self.desc = None
        self.clap = None

        osc_cfg = args.osc or cfg.get("osc")
        if osc_cfg:
            from .osc_out import OscOut
            self.osc = OscOut(osc_cfg, self)

    # ======================================================================== clock
    def n_to_server(self, n):
        return n / self.sr + self.engine.clock_offset

    @property
    def offset(self):
        return self.cfg["offset_ms"] / 1000.0

    def set_offset_ms(self, ms, persist=True):
        self.cfg["offset_ms"] = float(max(-500.0, min(1000.0, ms)))
        self.engine.lead = (self.cfg["lead_ms"] + max(self.cfg["offset_ms"], 0.0)) / 1000.0
        if persist:
            save_config(self.cfg)

    # ======================================================================== audio path
    def on_block(self, x, t_arr, n_total):
        """Audio thread: only enqueue (never block the capture callback)."""
        self.queue.append((x, t_arr, n_total))
        self.qev.set()

    def analysis_loop(self):
        eng = self.engine
        while self.running:
            if not self.queue:
                self.qev.wait(0.2)
                self.qev.clear()
                continue
            x, t_arr, n_total = self.queue.popleft()
            t_start = time.perf_counter()
            self.stats.queue.append((t_start - t_arr) * 1000)
            # clock mapping: sample n_total was captured at ~t_arr. Arrival jitter only adds
            # delay, so the minimum of (t_arr - n/sr) over the last ~4 s is the best estimate.
            self.offset_hist.append(t_arr - n_total / self.sr)
            co = min(self.offset_hist)
            if self.args.file and not self.args.fast:
                co = self.offset_hist[0]
            with self.lock:
                if eng.n == 0:
                    eng.clock_offset = co
                else:
                    # slew slowly so engine time stays monotonic
                    eng.clock_offset += max(-0.0005, min(0.0005, co - eng.clock_offset))
                evs = eng.process(x)
            if self.teacher:
                self.teacher.push(x, n_total, eng.clock_offset)
            if self.clap is not None:
                self.clap.push(x, n_total, eng.clock_offset)
            if self.nn is not None:
                self.nn.push(x, n_total)
            out = self.translate(evs)
            now = time.perf_counter()
            if out:
                self.send_threadsafe(out)
                for m in out:
                    if m["type"] in ("kick", "snare", "hat"):
                        self.stats.onset_out.append((now - t_arr) * 1000)
            self.stats.proc.append((now - t_start) * 1000)
            if now >= self.last_frame:
                fp = 1.0 / self.cfg["fps"]
                self.last_frame = max(self.last_frame + fp, now - fp)
                self.send_threadsafe([self.make_frame(now)], stream="frame")
            if now - self.last_ai >= 1.0 / self.cfg["ai_fps"]:
                self.last_ai = now
                ai = self.make_ai(now)
                self.send_threadsafe([ai], stream="ai")
                if self.ai_push:
                    self.ai_push.push(ai)

    # ======================================================================== messages
    def translate(self, evs):
        out = []
        now = time.perf_counter()
        off = self.offset
        for e in evs:
            ty = e["type"]
            if ty == "beat_commit":
                fire = e["t_beat"] - off
                kick_exp = self.kick_on_beat_ratio() > 0.8
                base = dict(index=e["index"], t_beat=r4(e["t_beat"]), at=r4(fire), bar_beat=e["bar_beat"],
                            downbeat=e["downbeat"], bar=e["bar"], bpm=e["bpm"], conf=e["conf"],
                            kick_expected=kick_exp)
                if "bar_in_phrase" in e:
                    base["bar_in_phrase"] = e["bar_in_phrase"]
                out.append(dict(type="beat_schedule", ts=r4(now), **base))
                self.schedule(fire, dict(type="beat", **base))
                if self.osc:
                    self.osc.on_beat(fire, base)
                self.log_event(dict(type="beat_commit", ts=now, **base))
            elif ty in ("kick", "snare", "hat"):
                m = dict(type=ty, ts=r4(now), t=r4(e["t"]), strength=e["strength"],
                         lat_ms=round((now - e["t"]) * 1000, 1))
                out.append(m)
                if self.osc and ty == "kick":
                    self.osc.on_kick(e["strength"])
                if ty == "kick":
                    self.log_event(m)
            else:
                m = dict(e)
                m["ts"] = r4(now)
                for k in ("t", "t_beat"):
                    if k in m and m[k] is not None:
                        m[k] = r4(m[k])
                if ty == "phrase" and "t_beat" in m:
                    m["at"] = r4(m["t_beat"] - off)
                if ty == "change" and m.get("t") is not None:
                    m["at"] = r4(m["t"] - off)  # display-clock time of the change (bar start / kick)
                out.append(m)
                if self.osc:
                    self.osc.on_event(ty, m)
                self.log_event(m)
        return out

    def kick_on_beat_ratio(self):
        eng = self.engine
        cm = list(eng.committed)[-9:-1]
        if len(cm) < 4:
            return 0.0
        ks = [t for (t, s) in eng.kick_times]
        hit = sum(1 for (_, tb) in cm if any(abs(k - tb) < 0.04 for k in ks))
        return hit / len(cm)

    def make_frame(self, now):
        eng = self.engine
        off = self.offset
        with self.lock:
            f = eng.frame(now + off)
            spec = eng.spectrum
            wave = eng.wave if self.cfg.get("waveform") else None
        nb = f["next_beat"]
        nd = f["next_downbeat"]
        self.frame_seq += 1
        m = dict(type="frame", ts=r4(now), seq=self.frame_seq, audio_t=r4(eng.t),
                 level=r3(f["level"]), energy=r3(f["energy"]), sub=r3(f["sub"]), bass=r3(f["bass"]),
                 lowmid=r3(f["lowmid"]), mid=r3(f["mid"]), high=r3(f["high"]), centroid=r3(f["centroid"]),
                 brightness=r3(f["brightness"]), loudness_db=round(f["loudness_db"], 1),
                 kick_env=r3(f["kick"]), snare_env=r3(f["snare"]), hat_env=r3(f["hat"]),
                 bpm=round(f["bpm"], 2), beat_phase=r3(f["beat_phase"]), beat_count=int(f["beat_count"]),
                 bar_beat=int(f["bar_beat"]), bar_phase=r3(f["bar_phase"]), bar_count=int(f["bar_count"]),
                 bar_in_phrase=int(f["bar_in_phrase"]), downbeat=bool(f["downbeat"]),
                 tempo_conf=r3(f["tempo_conf"]), downbeat_conf=r3(f["downbeat_conf"]),
                 next_beat=r4(nb - off) if nb is not None else None, next_beat_index=int(f["next_beat_index"]),
                 next_downbeat=r4(nd - off) if nd is not None else None,
                 state=f["state"], build=r3(f["build"]), silence=bool(f["silence"]),
                 drop_eta=r4(f["drop_eta"] - off) if f.get("drop_eta") else None,
                 novelty=r3(f["novelty"]), acid=r3(f["acid"]), flavor=f["flavor"], flavor_conf=f["flavor_conf"],
                 offset_ms=self.cfg["offset_ms"])
        if self.cfg.get("spectrum", True):
            m["spectrum"] = [round(float(v), 3) for v in spec]
        if wave is not None:
            m["waveform"] = [round(float(v), 3) for v in wave]
        if self.session is not None and self.frame_seq % 10 == 0:
            self.log_event(dict(type="frame10", ts=now, bpm=m["bpm"], state=m["state"], build=m["build"],
                                energy=m["energy"], conf=m["tempo_conf"], beat_phase=m["beat_phase"]))
        return m

    def make_ai(self, now):
        eng = self.engine
        with self.lock:
            f = eng.frame(now + self.offset)
        return dict(type="ai", ts=r4(now), e=r3(f["energy"]), l=r3(f["level"]), b=r3(f["bass"]), m=r3(f["mid"]),
                    h=r3(f["high"]), c=r3(f["centroid"]), k=r3(f["kick"]), s=r3(f["snare"]), bpm=round(f["bpm"], 1),
                    bp=r3(f["beat_phase"]), br=r3(f["bar_phase"]), st=f["state"], bu=r3(f["build"]),
                    ph=int(f["bar_in_phrase"]))

    def on_tags(self, res):
        res["ts"] = round(time.perf_counter(), 4)
        res["tags"] = res.get("scores", {})
        self.send_threadsafe([res], stream="event")
        self.log_event(res)

    def on_nn(self, items):
        co = self.engine.clock_offset
        ts = [n / self.sr + co for (n, a) in items]
        with self.lock:
            self.engine.push_nn(ts, [a for (n, a) in items])

    def descriptor_loop(self):
        """~1 Hz slow descriptors (never on the onset path's thread)."""
        while self.running:
            time.sleep(1.0)
            try:
                with self.lock:
                    d = self.engine.descriptors()
                if self.clap is not None and self.clap.latest:
                    d["tags"] = self.clap.latest.get("scores", {})          # {prompt: prob}
                    d["tags_relative"] = self.clap.latest.get("relative", {})
                    d["top_tags"] = self.clap.latest.get("top", [])
                d["type"] = "descriptors"
                d["ts"] = r4(time.perf_counter())
                self.desc = d
                self.send_threadsafe([d], stream="event")
                if self.session is not None:
                    self.log_event(d)
            except Exception as e:
                print("descriptors error:", e)

    # ======================================================================== teacher / session
    def on_teacher(self, res):
        res["ts"] = round(time.perf_counter(), 4)
        if not self.args.no_teacher_assist and res.get("downbeats"):
            with self.lock:
                fixed = self.engine.teacher_downbeats(res["downbeats"])
            if fixed is not None:
                self.send_threadsafe([dict(type="downbeat_fix", ts=r4(time.perf_counter()), source="teacher")])
        self.send_threadsafe([res], stream="teacher")
        self.log_event(res)

    def log_event(self, m):
        if self.session is None:
            return
        try:
            self.session.write(json.dumps(m, default=float) + "\n")
        except Exception:
            pass

    def start_session(self, name=None):
        os.makedirs(SESSIONS, exist_ok=True)
        if self.session:
            self.stop_session()
        name = name or time.strftime("session_%Y%m%d_%H%M%S")
        name = "".join(c for c in name if c.isalnum() or c in "-_.")[:80]
        self.session_name = name
        self.session = open(os.path.join(SESSIONS, name + ".jsonl"), "w", buffering=1)
        self.log_event(dict(type="session_start", ts=time.perf_counter(), wall=time.time(), device=self.device_name,
                            offset_ms=self.cfg["offset_ms"], sr=self.sr, teacher=bool(self.teacher)))
        return name

    def stop_session(self):
        if self.session:
            self.log_event(dict(type="session_stop", ts=time.perf_counter()))
            self.session.close()
            self.session = None

    # ======================================================================== scheduler
    def schedule(self, fire, msg):
        with self.sched_lock:
            self.seq += 1
            heapq.heappush(self.sched, (fire, self.seq, msg))
        self.sched_ev.set()

    def scheduler_loop(self):
        """Sends beat messages at their fire time (time.sleep is ~1 ms accurate on
        Windows with Python >= 3.11 high-resolution timers)."""
        while self.running:
            with self.sched_lock:
                nxt = self.sched[0][0] if self.sched else None
            if nxt is None:
                self.sched_ev.wait(0.05)
                self.sched_ev.clear()
                continue
            d = nxt - time.perf_counter()
            if d > 0.003:
                self.sched_ev.wait(min(d - 0.002, 0.05))
                self.sched_ev.clear()
                continue
            while d > 0:
                d = nxt - time.perf_counter()
            with self.sched_lock:
                fire, _, msg = heapq.heappop(self.sched)
            now = time.perf_counter()
            msg["ts"] = r4(now)
            self.stats.beat_late.append((now - fire) * 1000)
            self.send_threadsafe([msg])

    # ======================================================================== websocket
    def send_threadsafe(self, msgs, stream="event"):
        if self.loop is None:
            return
        try:
            self.loop.call_soon_threadsafe(self._send, msgs, stream)
        except RuntimeError:
            pass

    def _send(self, msgs, stream):
        from websockets.asyncio.server import broadcast
        targets = [c for c in self.clients if stream in self.streams.get(c, ())]
        if not targets:
            return
        for m in msgs:
            broadcast(targets, json.dumps(m, separators=(",", ":")))
            self.stats.sent += 1

    def hello(self):
        return dict(type="hello", protocol=PROTOCOL_VERSION, ts=r4(time.perf_counter()), clock="perf_counter",
                    device=self.device_name, sr=self.sr, hop=self.engine.hop, frame_hop=self.engine.fhop,
                    offset_ms=self.cfg["offset_ms"], lead_ms=self.cfg["lead_ms"], fps=self.cfg["fps"],
                    teacher=bool(self.teacher), session=self.session_name, nn=self.nn is not None,
                    spectrum_freqs=[round(float(f), 1) for f in self.engine.spec_freqs])

    async def handler(self, ws):
        self.clients.add(ws)
        self.streams[ws] = {"frame", "event"}
        try:
            sock = ws.transport.get_extra_info("socket")
            if sock is not None:
                sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        except Exception:
            pass
        try:
            await ws.send(json.dumps(self.hello()))
            async for raw in ws:
                try:
                    m = json.loads(raw)
                except Exception:
                    continue
                reply = self.command(ws, m)
                if reply is not None:
                    await ws.send(json.dumps(reply))
        except Exception:
            pass
        finally:
            self.clients.discard(ws)
            self.streams.pop(ws, None)

    def command(self, ws, m):
        ty = m.get("type")
        eng = self.engine
        if ty == "ping":
            return dict(type="pong", id=m.get("id"), t0=m.get("t0"), server_t=time.perf_counter())
        if ty == "subscribe":
            s = set(m.get("streams") or [])
            self.streams[ws] = s or {"frame", "event"}
            return dict(type="subscribed", streams=sorted(self.streams[ws]))
        if ty == "set":
            if "offset_ms" in m:
                self.set_offset_ms(float(m["offset_ms"]), persist=m.get("persist", True))
            if "lead_ms" in m:
                self.cfg["lead_ms"] = float(m["lead_ms"])
                self.set_offset_ms(self.cfg["offset_ms"], persist=True)
            if "fps" in m:
                self.cfg["fps"] = max(10, min(200, int(m["fps"])))
            return dict(type="config", offset_ms=self.cfg["offset_ms"], lead_ms=self.cfg["lead_ms"], fps=self.cfg["fps"])
        with self.lock:
            if ty == "nudge":
                eng.nudge(float(m.get("ms", 0)))
            elif ty == "tap":
                eng.tap(float(m.get("server_t", time.perf_counter())))
            elif ty == "tempo":
                f = m.get("factor", 1)
                eng.scale_tempo(float(f))
            elif ty == "unlock":
                eng.unlock()
            elif ty == "downbeat":
                t = float(m.get("server_t", time.perf_counter())) + self.offset
                # beat index nearest to t (t is what the user saw/heard)
                ph, idx, _ = eng.phase_at(t)
                eng.set_downbeat(idx if ph < 0.5 else idx + 1)
            elif ty == "resync":
                eng.t_next = None
                eng._set_tempo(eng.bpm or 120.0, eng.t, relock=True)
        if ty == "mark":
            self.log_event(dict(type="mark", ts=time.perf_counter(), kind=m.get("kind"), server_t=m.get("server_t")))
            return None
        if ty == "session":
            if m.get("action") == "start":
                return dict(type="session", name=self.start_session(m.get("name")))
            self.stop_session()
            return dict(type="session", name=None)
        if ty == "log":  # client-side records (taps etc.) appended to the session
            for rec in m.get("records", []):
                self.log_event(dict(rec, type="client_" + str(rec.get("type", "rec"))))
            return None
        if ty == "stats":
            return self.stats_msg()
        return None

    def stats_msg(self):
        s = self.stats
        src = self.src
        return dict(type="stats", ts=r4(time.perf_counter()), clients=len(self.clients),
                    proc_p50_ms=s.pct(s.proc, 50), proc_p99_ms=s.pct(s.proc, 99),
                    queue_p50_ms=s.pct(s.queue, 50), queue_p99_ms=s.pct(s.queue, 99),
                    onset_out_p50_ms=s.pct(s.onset_out, 50), onset_out_p99_ms=s.pct(s.onset_out, 99),
                    beat_late_p50_ms=s.pct(s.beat_late, 50), beat_late_p99_ms=s.pct(s.beat_late, 99),
                    capture_max_gap_ms=round(getattr(src, "max_gap", 0) * 1000, 1),
                    capture_callbacks=getattr(src, "callbacks", None),
                    input_latency_ms=(round(src.input_latency * 1000, 1) if getattr(src, "input_latency", None) else None),
                    teacher=(dict(ready=self.teacher.ready, err=self.teacher.err, results=self.teacher.results,
                                  run_ms=(self.teacher.latest or {}).get("run_ms"), dev=self.teacher.dev)
                             if self.teacher else None),
                    clap=(dict(ready=self.clap.ready, err=self.clap.err, ms=(self.clap.latest or {}).get("ms"),
                               top=(self.clap.latest or {}).get("top")) if self.clap else None),
                    session=self.session_name, device=getattr(self, "device_name", None) or (src.info.get("name") if getattr(src, "info", None) else None),
                    classic=(self.engine.classic.status() if getattr(self.engine, "classic", None) else None),
                    nn=(None if self.nn is None else dict(ready=self.nn.ready, err=self.nn.err, dropped=self.nn.dropped)))

    def process_request(self, connection, request):
        if request.headers.get("Upgrade", "").lower() == "websocket":
            return None
        from websockets.datastructures import Headers
        from websockets.http11 import Response
        path = request.path.split("?")[0]
        files = {"/": "monitor.html", "/monitor.html": "monitor.html", "/monitor": "monitor.html",
                 "/label.html": os.path.join("eval", "label.html")}
        if path in files:
            fp = os.path.join(ROOT, files[path])
            try:
                body = open(fp, "rb").read()
            except FileNotFoundError:
                body = b"not found"
            return Response(200, "OK", Headers([("Content-Type", "text/html; charset=utf-8"),
                                                ("Cache-Control", "no-store"), ("Content-Length", str(len(body)))]), body)
        if path == "/stats":
            body = json.dumps(self.stats_msg()).encode()
            return Response(200, "OK", Headers([("Content-Type", "application/json"), ("Content-Length", str(len(body)))]), body)
        body = b"aeiou reactor: connect via WebSocket, or open / for the monitor"
        return Response(404, "Not Found", Headers([("Content-Type", "text/plain"), ("Content-Length", str(len(body)))]), body)

    async def stats_loop(self):
        while self.running:
            await asyncio.sleep(1.0)
            m = self.stats_msg()
            self._send([m], "event")
            if self.args.verbose:
                f = self.make_frame(time.perf_counter())
                print(f"[{time.strftime('%H:%M:%S')}] bpm={f['bpm']:6.2f} conf={f['tempo_conf']:.2f} "
                      f"state={f['state']:9s} build={f['build']:.2f} lvl={f['level']:.2f} "
                      f"proc p99={m['proc_p99_ms']}ms onset_out p50={m['onset_out_p50_ms']}ms clients={m['clients']}")

    def watchdog_loop(self):
        """Re-open the capture if the device disappears (e.g. Bluetooth headphones switched
        off) or, when following the default output, if Windows' default output changes."""
        from .capture import LiveCapture, resolve_device
        spec = self.args.device if self.args.device is not None else self.cfg.get("device")
        follow_default = spec in (None, "", "default", "loopback")
        last_check = 0.0
        while self.running:
            time.sleep(0.5)
            src = self.src
            now = time.perf_counter()
            # WASAPI loopback delivers NO packets while nothing is playing: keep the engine's
            # clock running with digital silence so silence/track-change logic still works.
            first = src.last_arrival if src.last_arrival is not None else getattr(src, "opened_at", None)
            if first is not None and now - first > 0.3 and (src.last_arrival is None or now - src.last_arrival > 0.3):
                last_fill = getattr(self, "_fill_until", first)
                base = max(last_fill, first)
                n = int((now - base) * self.sr)
                if n > 0:
                    src.n_total += n
                    self.on_block(np.zeros(n, np.float32), now, src.n_total)
                    self._fill_until = now
            never = src.last_arrival is None and now - getattr(src, "opened_at", now) > 6.0   # opened, but not ONE block yet
            # re-open only a device that NEVER delivered: WASAPI loopback sends nothing while the music is paused, which is normal -
            # re-opening on that silence tore down and re-initialised PortAudio and crashed the reactor natively (no traceback)
            stale = never and now - getattr(self, "_last_reopen", 0) > 10.0
            changed = False
            if follow_default and now - last_check > 3.0:
                last_check = now
                try:
                    changed = resolve_device(None)["name"] != src.info["name"]
                except Exception:
                    changed = False
            if not (stale or changed):
                continue
            try:
                dev = resolve_device(spec)
            except BaseException as e:
                print("[capture] device unavailable, retrying:", e)
                continue
            if int(dev["defaultSampleRate"]) != self.sr:
                print("[capture] new device has a different sample rate; restart the reactor to switch")
                continue
            print(f"[capture] {'device changed' if changed else 'never got audio' if never else 'no data for 8 s'} -> reopening on {dev['name']}")
            self._last_reopen = now
            gap = 0
            try:
                src.stop()
            except Exception:
                pass
            new = LiveCapture(dev, self.on_block, frames_per_buffer=src.fpb)
            new.n_total = src.n_total + gap
            if gap > 0:
                self.on_block(np.zeros(gap, np.float32), now, new.n_total)
            try:
                new.start()
            except Exception as e:
                print("[capture] reopen failed:", e)
                continue
            self.src = new
            self.device_name = dev["name"]

    async def main(self):
        from websockets.asyncio.server import serve
        self.loop = asyncio.get_running_loop()
        threading.Thread(target=self.analysis_loop, daemon=True, name="analysis").start()
        threading.Thread(target=self.scheduler_loop, daemon=True, name="scheduler").start()
        if self.teacher:
            self.teacher.start()
        if self.nn is not None:
            self.nn.start()
        threading.Thread(target=self.descriptor_loop, daemon=True, name="descriptors").start()
        if self.args.clap:
            from .procworker import ProcWorker
            self.clap = ProcWorker("clap", self.sr, self.on_tags, log=print).start()
        if self.args.ai_push:
            from .ai_push import AiPush
            self.ai_push = AiPush(self.args.ai_push, self.loop)
        if self.args.session:
            self.start_session(self.args.session)
        self.src.start()
        if not self.args.file:
            threading.Thread(target=self.watchdog_loop, daemon=True, name="watchdog").start()
        host = self.args.host
        async with serve(self.handler, host, self.args.port, process_request=self.process_request,
                         compression=None, max_queue=64, ping_interval=None) as server:
            print(f"aeiou reactor: input = {self.device_name} @ {self.sr} Hz")
            print(f"  WebSocket : ws://localhost:{self.args.port}")
            print(f"  Monitor   : http://localhost:{self.args.port}/")
            print(f"  offset    : {self.cfg['offset_ms']:.0f} ms (beats fire this much before the loopback beat time)")
            if self.teacher:
                print("  teacher   : Beat This! shadow teacher enabled (in-memory only)")
            asyncio.create_task(self.stats_loop())
            if self.args.duration:
                await asyncio.sleep(self.args.duration)
            elif self.args.file and not self.args.loop:
                while not getattr(self.src, "done", False):
                    await asyncio.sleep(0.2)
                await asyncio.sleep(0.5)
            else:
                await asyncio.Future()
        self.running = False
        self.stop_session()
        self.src.stop()


print = functools.partial(print, flush=True)  # noqa: A001  (unbuffered logs)


def _realtime_process():
    """Windows 11 throttles minimized/background processes (EcoQoS 'efficiency mode'): it parks them on slow cores and
    coarsens their timers, which froze the audio thread for seconds. Opt out, raise priority, keep 1 ms timers."""
    if os.name != "nt":
        return
    try:
        import ctypes
        from ctypes import wintypes
        k32 = ctypes.WinDLL("kernel32", use_last_error=True)
        k32.GetCurrentProcess.restype = wintypes.HANDLE
        k32.SetProcessInformation.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
        k32.SetPriorityClass.argtypes = [wintypes.HANDLE, wintypes.DWORD]

        class PPTS(ctypes.Structure):
            _fields_ = [("Version", wintypes.ULONG), ("ControlMask", wintypes.ULONG), ("StateMask", wintypes.ULONG)]
        # ProcessPowerThrottling = 4; EXECUTION_SPEED (1) + IGNORE_TIMER_RESOLUTION (4) controlled, state 0 = never throttle
        st = PPTS(1, 0x1 | 0x4, 0)
        k32.SetProcessInformation(k32.GetCurrentProcess(), 4, ctypes.byref(st), ctypes.sizeof(st))
        k32.SetPriorityClass(k32.GetCurrentProcess(), 0x00008000)      # ABOVE_NORMAL_PRIORITY_CLASS
        ctypes.WinDLL("winmm").timeBeginPeriod(1)
    except Exception as e:  # never fatal
        print("realtime setup skipped:", e)


def main(argv=None):
    _realtime_process()
    ap = argparse.ArgumentParser(description="aeiou music reactor")
    ap.add_argument("--list-devices", action="store_true")
    ap.add_argument("--device", help="input device index or part of its name (default: default output loopback)")
    ap.add_argument("--file", help="analyse a file instead of a device (played in real time)")
    ap.add_argument("--fast", action="store_true", help="with --file: as fast as possible")
    ap.add_argument("--loop", action="store_true", help="with --file: loop")
    ap.add_argument("--host", default="localhost")
    ap.add_argument("--port", type=int, default=8766)
    ap.add_argument("--offset-ms", type=float, help="latency compensation (saved to config.json)")
    ap.add_argument("--lead-ms", type=float, help="extra beat scheduling notice (default 60)")
    ap.add_argument("--frames", type=int, help="capture frames per buffer (default 256)")
    ap.add_argument("--fps", type=int, help="frame messages per second (default 100)")
    ap.add_argument("--teacher", action="store_true", help="run the Beat This! shadow teacher (GPU, in-memory)")
    ap.add_argument("--session", help="log events/timestamps (never audio) to eval/live_sessions/NAME.jsonl")
    ap.add_argument("--ai-push", help="also push compact 'ai' messages to this WebSocket (e.g. ws://localhost:8765)")
    ap.add_argument("--osc", help="OSC output host:port (or path to osc.json), e.g. 127.0.0.1:9000")
    ap.add_argument("--duration", type=float, help="exit after N seconds")
    ap.add_argument("--no-nn", action="store_true", help="disable the madmom neural beat activation process")
    ap.add_argument("--no-teacher-assist", action="store_true",
                    help="with --teacher: do not let the teacher re-align the bar (pure evaluation)")
    ap.add_argument("--clap", action="store_true", help="semantic tags with CLAP on the GPU (in-memory audio only)")
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args(argv)
    if args.list_devices:
        from .capture import print_devices
        print_devices()
        return
    cfg = load_config()
    if args.offset_ms is not None:
        cfg["offset_ms"] = args.offset_ms
        save_config(cfg)
    if args.lead_ms is not None:
        cfg["lead_ms"] = args.lead_ms
    if args.fps:
        cfg["fps"] = args.fps
    if args.device is not None and not args.file:
        cfg["device"] = args.device
    r = Reactor(args, cfg)
    try:
        asyncio.run(r.main())
    except KeyboardInterrupt:
        r.running = False
        r.stop_session()
        print("bye")


if __name__ == "__main__":
    main()
