"""Replay a recorded session into a test copy of the visualizer (no speakers, no Claude calls).

  .venv\Scripts\python replay\replay.py NAME [--from SEC] [--to SEC]
Serves the recorded reactor stream on ws://localhost:8866 and the recorded Claude VJ messages (song/plan/song clock) on
ws://localhost:8879, at the original timing. Clock fields are shifted to now so the page's clock sync works normally.
Messages the page sends back (plan_event, context with stutter reports) are written to replay/NAME.out.jsonl.
"""
import argparse, asyncio, json, time
from pathlib import Path
import websockets

HERE = Path(__file__).resolve().parent
TIME_KEYS = ("ts", "t", "at", "t_beat", "next_beat", "next_downbeat", "audio_t")


def shift(m, d):
    if isinstance(m, dict):
        out = {}
        for k, v in m.items():
            if k in TIME_KEYS and isinstance(v, (int, float)) and v > 1000:
                out[k] = v + d
            elif isinstance(v, (dict, list)):
                out[k] = shift(v, d)
            else:
                out[k] = v
        return out
    if isinstance(m, list):
        return [shift(x, d) for x in m]
    return m


async def main(name, t_from, t_to):
    rows = [json.loads(l) for l in open(HERE / f"{name}.jsonl", encoding="utf-8")]
    w0 = rows[0]["w"]
    hello = next((r["m"] for r in rows if r["src"] == "reactor" and r["m"].get("type") == "hello"), None)
    # the latest song/plan before the window start are delivered on connect
    pre = [r for r in rows if r["src"] == "cvj" and r["w"] - w0 < t_from and r["m"].get("type") in ("song", "plan")]
    rows = [r for r in rows if t_from <= r["w"] - w0 <= t_to]
    reactor_clients, cvj_clients = set(), set()
    out = open(HERE / f"{name}.out.jsonl", "w", encoding="utf-8")
    state = {"start": None}

    async def reactor_handler(ws):
        reactor_clients.add(ws)
        if hello:
            await ws.send(json.dumps(shift(hello, time.perf_counter() - hello.get("ts", 0)) if hello.get("ts") else hello))
        try:
            async for raw in ws:
                m = json.loads(raw)
                if m.get("type") == "ping":
                    await ws.send(json.dumps({"type": "pong", "id": m.get("id"), "t0": m.get("t0"), "server_t": time.perf_counter()}))
        finally:
            reactor_clients.discard(ws)

    async def cvj_handler(ws):
        cvj_clients.add(ws)
        for r in pre[-2:]:
            await ws.send(json.dumps(r["m"]))
        try:
            async for raw in ws:
                m = json.loads(raw)
                t = m.get("type")
                rel = (time.perf_counter() - state["start"]) if state["start"] else None
                if t == "plan_event":
                    out.write(json.dumps({"rel": rel, "kind": "plan_event", **m}) + "\n"); out.flush()
                elif t == "context" and m.get("lag"):
                    out.write(json.dumps({"rel": rel, "kind": "lag", "lag": m["lag"]}) + "\n"); out.flush()
        finally:
            cvj_clients.discard(ws)

    async with websockets.serve(reactor_handler, "127.0.0.1", 8866, max_size=2 ** 22), \
               websockets.serve(cvj_handler, "127.0.0.1", 8879, max_size=2 ** 22):
        print("REPLAY READY: waiting for the test page to connect", flush=True)
        while not reactor_clients or not cvj_clients:
            await asyncio.sleep(.2)
        await asyncio.sleep(3)                                   # let the page sync its clock
        start = time.perf_counter(); state["start"] = start
        base = rows[0]["w"] if rows else w0
        d = start - base
        print("REPLAY START", flush=True)
        for r in rows:
            due = r["w"] + d
            wait = due - time.perf_counter()
            if wait > 0:
                await asyncio.sleep(wait)
            m = r["m"]
            if r["src"] == "reactor":
                msg = json.dumps(shift(m, d))
                for c in list(reactor_clients):
                    try: await c.send(msg)
                    except Exception: pass
            else:
                for c in list(cvj_clients):
                    try: await c.send(json.dumps(m))
                    except Exception: pass
        print("REPLAY DONE", flush=True)
        await asyncio.sleep(2)
    out.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("name"); ap.add_argument("--from", dest="t_from", type=float, default=0)
    ap.add_argument("--to", dest="t_to", type=float, default=1e9)
    a = ap.parse_args()
    asyncio.run(main(a.name, a.t_from, a.t_to))
