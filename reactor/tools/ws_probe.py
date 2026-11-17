"""Connect to the reactor, sync clocks, print a summary of what arrives.

    python tools/ws_probe.py [seconds] [ws://localhost:8766]
"""
import asyncio
import collections
import json
import sys
import time


async def main(sec, url):
    from websockets.asyncio.client import connect
    cnt = collections.Counter()
    first = {}
    rtts = []
    lat = collections.defaultdict(list)
    async with connect(url, ping_interval=None, compression=None) as ws:
        await ws.send(json.dumps({"type": "subscribe", "streams": ["frame", "event", "teacher", "ai"]}))
        t_end = time.perf_counter() + sec
        nxt_ping = 0
        while time.perf_counter() < t_end:
            if time.perf_counter() > nxt_ping:
                await ws.send(json.dumps({"type": "ping", "id": 1, "t0": time.perf_counter()}))
                nxt_ping = time.perf_counter() + 0.5
            try:
                raw = await asyncio.wait_for(ws.recv(), 0.5)
            except asyncio.TimeoutError:
                continue
            now = time.perf_counter()
            m = json.loads(raw)
            ty = m.get("type")
            cnt[ty] += 1
            first.setdefault(ty, m)
            if ty == "pong":
                rtts.append(now - m["t0"])
            if "ts" in m and isinstance(m["ts"], (int, float)):
                lat[ty].append((now - m["ts"]) * 1000)  # same machine, same QPC clock
    print("message counts:", dict(cnt))
    print(f"rate frame: {cnt['frame'] / sec:.1f}/s")
    if rtts:
        print(f"ws rtt min {min(rtts) * 1000:.2f} ms  median {sorted(rtts)[len(rtts) // 2] * 1000:.2f} ms")
    for k, v in lat.items():
        v = sorted(v)
        print(f"  {k:14s} send->recv p50 {v[len(v) // 2]:.2f} ms  max {v[-1]:.2f} ms")
    for k in ("hello", "frame", "stats"):
        if k in first:
            s = json.dumps(first[k])
            print(k, ":", s[:600])


if __name__ == "__main__":
    sec = float(sys.argv[1]) if len(sys.argv) > 1 else 5
    url = sys.argv[2] if len(sys.argv) > 2 else "ws://localhost:8766"
    asyncio.run(main(sec, url))
