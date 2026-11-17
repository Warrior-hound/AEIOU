"""Optional OSC (UDP) output, e.g. to drive HeavyM Pro.

Enable with  --osc 127.0.0.1:PORT   or  --osc path\\to\\osc.json   (see osc.example.json).
HeavyM's default OSC input port is not verified here - check HeavyM's OSC preferences
and pass that port.  All values are floats 0..1.

Beat-locked messages are sent at (predicted beat time - osc offset), on a precise
timer, so HeavyM effects land on the beat.
"""
from __future__ import annotations

import json
import os
import threading
import time

DEFAULT_MAP = {
    "host": "127.0.0.1",
    "port": 9000,
    "offset_ms": 0.0,           # extra lead for OSC on top of the global offset
    "beat": {"enabled": True, "address": "/tempo/tap", "value": 1.0, "mode": "tap"},
    # mode "bpm": send BPM scaled to 0..1 as (bpm - bpm_min) / (bpm_max - bpm_min)
    "bpm": {"enabled": False, "address": "/tempo/bpm", "bpm_min": 20.0, "bpm_max": 999.0},
    "drop": {"enabled": True, "address": "/sequences/playnext", "value": 1.0},
    "kick": {"enabled": True, "address": "/sequences/edited/groups/1/opacity/value", "pulse": 1.0,
             "rest": 0.0, "decay_ms": 120},
    "bass": {"enabled": False, "address": "/master/opacity/value", "rate_hz": 30},
    "breakdown": {"enabled": False, "address": "/autopilot/toggle", "value": 1.0},
}


def _load(spec):
    m = json.loads(json.dumps(DEFAULT_MAP))
    if os.path.exists(str(spec)):
        user = json.load(open(spec))
        for k, v in user.items():
            if isinstance(v, dict) and isinstance(m.get(k), dict):
                m[k].update(v)
            else:
                m[k] = v
    else:
        host, _, port = str(spec).rpartition(":")
        m["host"] = host or "127.0.0.1"
        m["port"] = int(port)
    return m


class OscOut:
    def __init__(self, spec, reactor):
        from pythonosc.udp_client import SimpleUDPClient
        self.m = _load(spec)
        self.c = SimpleUDPClient(self.m["host"], int(self.m["port"]))
        self.r = reactor
        self.kick_level = 0.0
        self.last_kick = 0.0
        print(f"  OSC       : udp://{self.m['host']}:{self.m['port']}")
        threading.Thread(target=self._loop, daemon=True, name="osc").start()

    def send(self, addr, val):
        try:
            self.c.send_message(addr, float(val))
        except Exception:
            pass

    def on_beat(self, fire, beat):
        b = self.m["beat"]
        at = fire - self.m["offset_ms"] / 1000.0
        if b.get("enabled"):
            threading.Thread(target=self._at, args=(at, b["address"], b.get("value", 1.0)), daemon=True).start()
        p = self.m["bpm"]
        if p.get("enabled") and beat.get("bpm"):
            v = (beat["bpm"] - p["bpm_min"]) / (p["bpm_max"] - p["bpm_min"])
            self.send(p["address"], max(0.0, min(1.0, v)))

    def _at(self, at, addr, val):
        d = at - time.perf_counter()
        if d > 0:
            time.sleep(d)
        self.send(addr, val)

    def on_kick(self, strength):
        k = self.m["kick"]
        if k.get("enabled"):
            self.kick_level = max(self.kick_level, k.get("pulse", 1.0) * (0.5 + 0.5 * strength))
            self.last_kick = time.perf_counter()

    def on_event(self, ty, msg):
        for name in ("drop", "breakdown"):
            if ty == name and self.m[name].get("enabled"):
                self.send(self.m[name]["address"], self.m[name].get("value", 1.0))

    def _loop(self):
        k = self.m["kick"]
        b = self.m["bass"]
        dt = 1.0 / max(10, b.get("rate_hz", 30))
        import math
        last_sent = None
        while True:
            time.sleep(dt)
            if k.get("enabled"):
                el = time.perf_counter() - self.last_kick
                v = k.get("rest", 0.0) + (self.kick_level - k.get("rest", 0.0)) * math.exp(-el / (k["decay_ms"] / 1000.0))
                if last_sent is None or abs(v - last_sent) > 0.01:
                    self.send(k["address"], max(0.0, min(1.0, v)))
                    last_sent = v
            if b.get("enabled"):
                self.send(b["address"], self.r.engine.cur.get("bass", 0.0))
