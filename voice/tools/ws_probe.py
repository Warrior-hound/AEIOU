"""Connect to the running voice service, collect messages for N seconds, report rates, presence /
theme statistics, the server-side capture->send latency, and check that no text leaks on the
party streams.  Usage: python tools/ws_probe.py [seconds] [--asr]"""
import asyncio
import json
import sys
import time

import numpy as np


async def main(sec, want_asr):
    import websockets
    async with websockets.connect("ws://localhost:8768", max_size=None) as ws:
        streams = ["voice", "theme", "status"] + (["asr"] if want_asr else [])
        await ws.send(json.dumps({"type": "subscribe", "streams": streams}))
        t0 = time.perf_counter()
        cnt, lat, pres, voiced, vowels, onsets, themes, status, leaks, asr = {}, [], [], 0, {}, 0, [], None, [], []
        hello = None
        cpus = []
        while time.perf_counter() - t0 < sec:
            try:
                raw = await asyncio.wait_for(ws.recv(), timeout=1.0)
            except asyncio.TimeoutError:
                continue
            m = json.loads(raw)
            ty = m.get("type")
            cnt[ty] = cnt.get(ty, 0) + 1
            if ty == "hello":
                hello = m
            elif ty == "voice":
                lat.append((time.perf_counter() - m["t"]) * 1000)
                pres.append(m["presence"])
                voiced += m["voiced"]
                if m["vowel"]:
                    vowels[m["vowel"]] = vowels.get(m["vowel"], 0) + 1
                onsets += m["onset"]
            elif ty == "theme":
                themes.append(m)
            elif ty == "status":
                status = m
                cpus.append(m.get("cpu_pct") or 0)
            elif ty == "asr":
                asr.append(m)
            if ty in ("voice", "theme", "status") and any(k in m for k in ("text", "words", "hypothesis")):
                leaks.append(ty)
        el = time.perf_counter() - t0
        print("rates (msg/s):", {k: round(v / el, 1) for k, v in cnt.items()})
        if lat:
            print(f"capture->client latency ms: p50 {np.median(lat):.1f}  p99 {np.percentile(lat, 99):.1f}")
            print(f"presence mean {np.mean(pres):.3f}  frac>0.5 {np.mean(np.array(pres) > 0.5):.3f}  voiced frames {voiced}  onsets {onsets}  vowels {vowels}")
        if themes:
            last = themes[-1]
            print("themes top:", last["top"], "max score", max(last["scores"].values()), "conf", last["confidence"])
        print("text leaks on party streams:", leaks or "none")
        if asr:
            print("asr messages:", len(asr))
        if cpus:
            print(f"process CPU % (100 = one core): mean {np.mean(cpus):.1f}  p90 {np.percentile(cpus, 90):.1f}  max {np.max(cpus):.1f}")
        if status:
            print("status:", json.dumps({k: status.get(k) for k in ("cpu_pct", "rss_mb", "vram_self_mb", "vram_used_mb", "gpu_util",
                                                                     "proc_ms_p50", "proc_ms_p99", "capture_to_send_ms_p50",
                                                                     "capture_to_send_ms_p99", "asr", "separator")}))


if __name__ == "__main__":
    sec = float(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("-") else 20
    asyncio.run(main(sec, "--asr" in sys.argv))
