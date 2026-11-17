"""WebSocket smoke test: connects, pushes input frames + audio features, sends controls,
counts received AI frames and saves one.   python test_ws_client.py [--url ws://localhost:9765] [--seconds 10]"""
import argparse
import asyncio
import json
import os
import time

import cv2
import numpy as np
import websockets

HERE = os.path.dirname(os.path.abspath(__file__))


async def main(url, seconds, push, burst=False):
    async with websockets.connect(url, max_size=16 * 1024 * 1024) as ws:
        hello = json.loads(await ws.recv())
        while hello.get("type") != "hello":
            hello = json.loads(await ws.recv())
        if hello.get("server") != "aeiou-ai":
            print(f"WS TEST FAILED: {url} is another program, not the aeiou AI engine: {str(hello)[:200]}")
            return False
        print(f"hello: model={hello['model']} size={hello['size']} styles={len(hello['styles'])}")
        frames, bytes_in, statuses, events, layers = 0, 0, [], [], []
        last_jpg = None
        t0 = time.time()

        async def pusher():
            i = 0
            while time.time() - t0 < seconds:
                if push:
                    img = np.zeros((512, 512, 3), np.uint8)
                    c = (int(255 * (0.5 + 0.5 * np.sin(i / 10))), 80, 200)
                    cv2.circle(img, (256 + int(150 * np.cos(i / 15)), 256), 120, c, -1)
                    cv2.putText(img, "WS", (180, 300), cv2.FONT_HERSHEY_DUPLEX, 4, (255, 255, 255), 8)
                    await ws.send(cv2.imencode(".jpg", img)[1].tobytes())
                bass = 0.5 + 0.5 * np.sin(i / 5)
                await ws.send(json.dumps({"type": "audio", "bass": bass, "mid": 0.4, "high": 0.3,
                                          "beat": i % 10 == 0}))
                if i == 40:
                    await ws.send(json.dumps({"type": "control", "cmd": "next"}))
                if i == 50:
                    await ws.send(json.dumps({"type": "control", "cmd": "phase", "value": "gathering"}))
                    await ws.send(json.dumps({"type": "control", "cmd": "style", "name": "aeiou vowels"}))
                if i == 56:
                    await ws.send(json.dumps({"type": "control", "cmd": "phase", "value": "party"}))
                if i == 60:
                    await ws.send(json.dumps({"type": "control", "cmd": "dominance", "value": 0.6}))
                if i == 80 and burst:
                    await ws.send(json.dumps({"type": "control", "cmd": "burst", "bars": 2}))
                i += 1
                await asyncio.sleep(1 / 20)

        task = asyncio.create_task(pusher())
        while time.time() - t0 < seconds:
            try:
                msg = await asyncio.wait_for(ws.recv(), timeout=2)
            except asyncio.TimeoutError:
                continue
            if isinstance(msg, bytes):
                frames += 1
                bytes_in += len(msg)
                last_jpg = msg
            else:
                m = json.loads(msg)
                if m["type"] == "layer":
                    layers.append(round(m["opacity"], 2))
                else:
                    (statuses if m["type"] == "status" else events).append(m)
        await task
        dt = time.time() - t0
        print(f"received {frames} JPEG frames in {dt:.1f}s = {frames/dt:.1f} fps, "
              f"avg {bytes_in/max(frames,1)/1024:.0f} KB/frame; {len(statuses)} status msgs; events: "
              f"{[e.get('event') + ':' + str(e.get('style', e.get('phase', ''))) for e in events]}")
        if layers:
            print(f"layer opacity messages ({len(layers)}): {layers}")
        if statuses:
            s = statuses[-1]
            print(f"last status: fps={s['fps']} style={s['style']} source={s['source']} "
                  f"audio_source={s['audio']['source']} bass={s['audio']['bass']} dominance={s['dominance']} "
                  f"strength={s['strength']} layer={s['layer_mode']}:{s['opacity']}")
        if last_jpg:
            img = cv2.imdecode(np.frombuffer(last_jpg, np.uint8), cv2.IMREAD_COLOR)
            out = os.path.join(HERE, "samples", "ws_client_received.jpg")
            cv2.imwrite(out, img)
            print(f"decoded last frame {img.shape} -> {out}")
        ok = frames > 0 and statuses
        print("WS TEST", "PASSED" if ok else "FAILED")
        return ok


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="ws://localhost:9765")
    ap.add_argument("--seconds", type=float, default=10)
    ap.add_argument("--no-push", action="store_true")
    ap.add_argument("--burst", action="store_true", help="also send a 2-bar burst command (triggered mode)")
    a = ap.parse_args()
    raise SystemExit(0 if asyncio.run(main(a.url, a.seconds, not a.no_push, a.burst)) else 1)
