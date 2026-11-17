"""Record a test session: the reactor's ANALYSIS stream (beats, energy, drops, sections - numbers only, never audio)
plus the Claude VJ song / plan / song-clock messages. Replayed later by replay.py into a test copy of the visualizer.

  .venv\Scripts\python replay\record.py NAME [--minutes 6]
"""
import argparse, asyncio, json, time
from pathlib import Path
import websockets

HERE = Path(__file__).resolve().parent


async def reactor(out, stop):
    async with websockets.connect("ws://localhost:8766", max_size=2 ** 22) as ws:
        await ws.send(json.dumps({"type": "subscribe", "streams": ["frame", "event"]}))
        while not stop.is_set():
            try:
                raw = await asyncio.wait_for(ws.recv(), 1)
            except asyncio.TimeoutError:
                continue
            out.write(json.dumps({"w": time.perf_counter(), "src": "reactor", "m": json.loads(raw)}) + "\n")


async def cvj(out, stop):
    async with websockets.connect("ws://localhost:8769", max_size=2 ** 22) as ws:
        while not stop.is_set():
            try:
                raw = await asyncio.wait_for(ws.recv(), 1)
            except asyncio.TimeoutError:
                continue
            m = json.loads(raw)
            if m.get("type") in ("song", "plan", "songpos", "plan_clear", "cues"):
                out.write(json.dumps({"w": time.perf_counter(), "src": "cvj", "m": m}) + "\n")


async def main(name, minutes):
    path = HERE / f"{name}.jsonl"
    stop = asyncio.Event()
    with open(path, "w", encoding="utf-8") as out:
        tasks = [asyncio.create_task(reactor(out, stop)), asyncio.create_task(cvj(out, stop))]
        print(f"recording to {path} for {minutes} min (Ctrl+C to stop early)", flush=True)
        try:
            await asyncio.sleep(minutes * 60)
        finally:
            stop.set()
            await asyncio.gather(*tasks, return_exceptions=True)
    n = sum(1 for _ in open(path, encoding="utf-8"))
    print(f"saved {n} messages", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("name"); ap.add_argument("--minutes", type=float, default=6)
    a = ap.parse_args()
    asyncio.run(main(a.name, a.minutes))
