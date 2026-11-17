"""WebSocket server (see PROTOCOL.md). Runs an asyncio loop in a background thread."""
from __future__ import annotations

import asyncio
import json
import threading
import time

import websockets

try:  # websockets >= 13
    from websockets.asyncio.server import serve
except ImportError:  # pragma: no cover
    from websockets import serve


class Client:
    def __init__(self, ws):
        self.ws = ws
        self.frames = True          # receive AI output frames
        self.status = True          # receive status JSON
        self.max_fps = 0.0          # 0 = unlimited
        self.last_sent = 0.0
        self.new_frame = asyncio.Event()


class WSServer:
    def __init__(self, engine, host="0.0.0.0", port=9765, status_hz=4.0):
        self.engine = engine
        self.host, self.port = host, port
        self.status_hz = status_hz
        self.clients: set[Client] = set()
        self.loop: asyncio.AbstractEventLoop | None = None
        self.ready = threading.Event()
        engine.listeners.append(self._on_frame)
        engine.event_listeners.append(self._on_event)

    # called from the engine thread
    def _on_frame(self, fid):
        if self.loop:
            self.loop.call_soon_threadsafe(self._wake)

    def _wake(self):
        for c in self.clients:
            c.new_frame.set()

    def _on_event(self, ev):
        if self.loop:
            asyncio.run_coroutine_threadsafe(self._broadcast_json(ev), self.loop)

    async def _broadcast_json(self, obj):
        txt = json.dumps(obj)
        for c in list(self.clients):
            try:
                await c.ws.send(txt)
            except Exception:
                pass

    def hello(self):
        e = self.engine
        return {"type": "hello", "server": "aeiou-ai", "protocol": 1,
                "model": e.pipe.model_id, "size": [e.w, e.h], "phase": e.styles.phase,
                "styles": e.styles.names(), "params": e.p.as_dict()}

    async def _sender(self, c: Client):
        while True:
            await c.new_frame.wait()
            c.new_frame.clear()
            if not c.frames:
                continue
            if c.max_fps > 0:
                wait = c.last_sent + 1.0 / c.max_fps - time.time()
                if wait > 0:
                    await asyncio.sleep(wait)
            with self.engine.lock:
                jpg = self.engine.out_jpeg
            if jpg:
                await c.ws.send(jpg)         # awaits drain -> slow clients just skip frames
                c.last_sent = time.time()

    async def _status_loop(self):
        while True:
            await asyncio.sleep(1.0 / self.status_hz)
            if not self.clients:
                continue
            txt = json.dumps(self.engine.status())
            for c in list(self.clients):
                if c.status:
                    try:
                        await c.ws.send(txt)
                    except Exception:
                        pass

    async def _handler(self, ws, *args):
        c = Client(ws)
        peer = getattr(ws, "remote_address", None)
        sender = None
        try:
            await ws.send(json.dumps(self.hello()))       # always the first message
            self.clients.add(c)
            print(f"[ws] client connected {peer} ({len(self.clients)} total)")
            sender = asyncio.create_task(self._sender(c))
            async for msg in ws:
                if isinstance(msg, (bytes, bytearray)):
                    self.engine.pushed.push_jpeg(bytes(msg))
                    continue
                try:
                    m = json.loads(msg)
                except Exception:
                    await ws.send(json.dumps({"type": "error", "error": "invalid json"}))
                    continue
                await self._dispatch(c, m)
        except websockets.ConnectionClosed:
            pass
        finally:
            if sender:
                sender.cancel()
            self.clients.discard(c)
            print(f"[ws] client disconnected {peer} ({len(self.clients)} total)")

    async def _dispatch(self, c: Client, m: dict):
        t = m.get("type")
        if t == "control":
            self.engine.command(m)
        elif t == "audio":
            self.engine.audio.push_external(m)
        elif t == "frame":
            # JSON-wrapped frame: {"type":"frame","data":"<base64 jpeg>"} (binary is preferred)
            import base64
            data = m.get("data", "")
            if "," in data[:64]:
                data = data.split(",", 1)[1]
            self.engine.pushed.push_jpeg(base64.b64decode(data))
        elif t == "subscribe":
            c.frames = bool(m.get("frames", c.frames))
            c.status = bool(m.get("status", c.status))
            c.max_fps = float(m.get("max_fps", c.max_fps) or 0)
        elif t == "get":
            what = m.get("what", "status")
            if what == "styles" or what == "hello":
                await c.ws.send(json.dumps(self.hello()))
            else:
                await c.ws.send(json.dumps(self.engine.status()))
        elif t == "ping":
            await c.ws.send(json.dumps({"type": "pong", "t": m.get("t")}))
        else:
            await c.ws.send(json.dumps({"type": "error", "error": f"unknown type {t!r}"}))

    def _make_socket(self):
        """Dual-stack (IPv4+IPv6) listening socket. On Windows SO_EXCLUSIVEADDRUSE stops other
        programs from binding 127.0.0.1/::1 on the same port and silently shadowing us."""
        import socket
        if self.host in ("0.0.0.0", "::", ""):
            s = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
            s.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
            addr = ("::", self.port)
        else:
            fam = socket.AF_INET6 if ":" in self.host else socket.AF_INET
            s = socket.socket(fam, socket.SOCK_STREAM)
            addr = (self.host, self.port)
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            s.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        s.bind(addr)
        s.listen(16)
        s.setblocking(False)
        return s

    async def _main(self):
        self.loop = asyncio.get_running_loop()
        try:
            kw = {"sock": self._make_socket()}
        except OSError as e:
            print(f"[ws] exclusive dual-stack bind failed ({e}); falling back to plain bind")
            kw = {"host": self.host, "port": self.port}
        async with serve(self._handler, max_size=16 * 1024 * 1024,
                         compression=None, ping_interval=20, **kw):
            print(f"[ws] listening on ws://{self.host}:{self.port}")
            self.ready.set()
            await self._status_loop()

    @staticmethod
    def port_busy(port: int) -> bool:
        """True if something already accepts connections on localhost:port. (On Windows a 0.0.0.0
        bind can succeed even when another app owns 127.0.0.1:port - local clients would then
        silently talk to the other app.)"""
        import socket
        for fam, addr in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
            try:
                with socket.socket(fam, socket.SOCK_STREAM) as s:
                    s.settimeout(0.3)
                    if s.connect_ex((addr, port)) == 0:
                        return True
            except OSError:
                pass
        return False

    def start(self):
        start_port = self.port
        while self.port_busy(self.port) and self.port < start_port + 20:
            print(f"[ws] WARNING: port {self.port} is already used by another program, trying {self.port + 1}")
            self.port += 1
        if self.port != start_port:
            print(f"[ws] *** serving on port {self.port} instead of {start_port}: open "
                  f"viewer.html?ws=ws://localhost:{self.port} and point the visualizer there ***")

        def run():
            try:
                asyncio.run(self._main())
            except OSError as e:
                print(f"[ws] could not start server on port {self.port}: {e}")
                self.ready.set()
        threading.Thread(target=run, daemon=True, name="ws").start()
        self.ready.wait(10)
