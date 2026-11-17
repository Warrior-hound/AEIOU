"""One real conductor round-trip against the running live server (costs ~ $0.002). Prints the cues Claude queues."""
import asyncio
import json

import websockets

CATALOG = {"type": "catalog",
           "gens": [{"name": n, "style": s, "energy": e, "flv": f} for n, s, e, f in [
               ("MANDALA", "psy", .5, {"psy": 1.3, "techno": .3, "peak": .6}), ("CUBEFIELD", "graphic", .85, {"psy": .6, "techno": 1, "peak": 1.2}),
               ("LASERFAN", "graphic", .8, {"psy": .3, "techno": 1.3, "peak": .8}), ("BLACKHOLE", "psy", .9, {"psy": 1, "techno": .4, "peak": 1.4}),
               ("RADAR", "graphic", .4, {"psy": .2, "techno": 1.2, "peak": .3}), ("FRACTAL", "psy", .5, {"psy": 1.4, "techno": .2, "peak": .7}),
               ("WAVELINE", "graphic", .45, {"psy": .8, "techno": 1.3, "peak": .6}), ("ECLIPSE", "graphic", .6, {"psy": .8, "techno": .9, "peak": 1})]],
           "xfs": ["none", "kaleido", "mirror", "polar", "tile", "swirl", "fisheye"],
           "palettes": ["UV/LIME", "TECHNO WHITE", "TECHNO RED", "FIRE", "MAGENTA/CYAN"],
           "transitions": ["crossfade", "liquid", "melt", "dip", "symmetry"], "blends": ["add", "screen", "lighten", "difference"]}
CONTEXT = {"type": "context", "bpm": 191.9, "flavor": "psy", "energy": 0.0, "build": 0.0, "calm": 0, "breakdown": False,
           "desc": {"energy": 0.0, "bright": 0.0, "rough": 0.0, "dense": 0.0, "perc": 0.0, "acid": 0.0, "sinister": 0.0, "organic": 0.0},
           "tags": [{"tag": "dark forest psytrance", "score": .7}], "show": "party", "nightMinutes": 95,
           "recent": ["FRACTAL(kaleido) UV/LIME", "MANDALA FIRE"], "scene": {"desc": "RADAR [TECHNO WHITE]", "gens": ["RADAR"]},
           "beatsToPhrase": 9, "secondsSinceDrop": 140, "dropsTonight": 6, "cues": []}


async def main():
    async with websockets.connect("ws://localhost:8769") as ws:
        print("status:", await ws.recv())
        await ws.send(json.dumps({"type": "hello", "role": "test"}))
        await ws.send(json.dumps(CATALOG))
        await ws.send(json.dumps(CONTEXT))
        await ws.send(json.dumps({"type": "conduct_request"}))
        while True:
            m = json.loads(await asyncio.wait_for(ws.recv(), 60))
            if m.get("type") == "cues":
                print(json.dumps(m, indent=1))
                return


asyncio.run(main())

