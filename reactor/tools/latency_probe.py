"""End-to-end latency probe (needs the reactor running on the default loopback).

Plays N short kick-like thumps through the default output device (quietly), and measures
for each thump, on the shared QueryPerformanceCounter clock:
    t_cb    : when PortAudio asked for the output buffer containing the thump
    t_dac   : PortAudio's estimate of when that sample reaches the DAC
    t_recv  : when the 'kick' event arrived at this WebSocket client
    t_det   : the reactor's own capture-time stamp of the onset ('t' field)
Reports  recv - dac  (sound leaving the PC -> event at client; negative means the loopback
tap is ahead of the DAC), recv - det (reactor internal capture->client latency), and
det - dac (Windows mix/loopback position vs DAC).

    python tools/latency_probe.py [n=12] [gain_db=-18]
"""
import asyncio
import json
import sys
import threading
import time

import numpy as np


def thump(sr, gain):
    n = int(0.25 * sr)
    t = np.arange(n) / sr
    f = 50 + 120 * np.exp(-t / 0.03)
    x = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t / 0.12)
    return (x * gain).astype(np.float32)


def player(n, gain_db, marks, done):
    import pyaudiowpatch as pa
    p = pa.PyAudio()
    info = p.get_default_output_device_info()
    w = p.get_host_api_info_by_type(pa.paWASAPI)
    info = p.get_device_info_by_index(w["defaultOutputDevice"])
    sr = int(info["defaultSampleRate"])
    ch = int(min(2, info["maxOutputChannels"]))
    s = thump(sr, 10 ** (gain_db / 20))
    period = int(0.6 * sr)
    state = dict(pos=0, k=0)
    start = int(1.0 * sr)

    def cb(in_data, frames, ti, status):
        t_cb = time.perf_counter()
        out = np.zeros(frames, np.float32)
        p0 = state["pos"]
        for i in range(frames):
            pass
        # thump starts at sample start + j*period
        for j in range(n):
            st = start + j * period
            a, b = max(st, p0), min(st + len(s), p0 + frames)
            if a < b:
                out[a - p0:b - p0] += s[a - st:b - st]
                if a == st:
                    marks.append(dict(j=j, t_cb=t_cb, t_dac=ti["output_buffer_dac_time"] + (st - p0) / sr,
                                      t_cb_off=(st - p0) / sr, stream_time=ti["current_time"]))
        state["pos"] += frames
        if state["pos"] > start + n * period + sr:
            done.set()
        return (np.repeat(out[:, None], ch, 1).tobytes(), pa.paContinue)

    st = p.open(format=pa.paFloat32, channels=ch, rate=sr, output=True, output_device_index=info["index"],
                frames_per_buffer=256, stream_callback=cb)
    # clock sanity: PortAudio stream time vs perf_counter (both QPC on Windows)
    marks.append(dict(clock_check=st.get_time() - time.perf_counter(), device=info["name"]))
    st.start_stream()
    done.wait(60)
    st.stop_stream()
    st.close()
    p.terminate()


async def main(n, gain_db):
    from websockets.asyncio.client import connect
    marks, done = [], threading.Event()
    kicks = []
    async with connect("ws://localhost:8766", ping_interval=None) as ws:
        await ws.send(json.dumps({"type": "subscribe", "streams": ["event"]}))
        th = threading.Thread(target=player, args=(n, gain_db, marks, done), daemon=True)
        th.start()
        while not done.is_set():
            try:
                raw = await asyncio.wait_for(ws.recv(), 0.2)
            except asyncio.TimeoutError:
                continue
            now = time.perf_counter()
            m = json.loads(raw)
            if m.get("type") == "kick":
                kicks.append((now, m["t"], m.get("lat_ms")))
    info = marks[0]
    print("output device:", info["device"], " portaudio-vs-perf_counter clock delta (s):", round(info["clock_check"], 6))
    rows = []
    for mk in marks[1:]:
        c = [k for k in kicks if -0.2 < k[0] - mk["t_dac"] < 0.5]
        if not c:
            print(f"thump {mk['j']}: no kick event")
            continue
        r, det, _ = min(c, key=lambda k: abs(k[0] - mk["t_dac"]))
        rows.append((r - mk["t_dac"], r - det, det - mk["t_dac"], r - (mk["t_cb"] + mk["t_cb_off"])))
    if not rows:
        print("no detections - is the reactor running on the default output's loopback, and volume unmuted?")
        return
    a = np.array(rows) * 1000
    print(f"detected {len(rows)}/{n}")
    for name, col in (("recv - dac_time   (PC sound out -> client event)", 0),
                      ("recv - det        (reactor capture stamp -> client)", 1),
                      ("det  - dac_time   (loopback tap vs DAC estimate)", 2),
                      ("recv - write-time (sample handed to Windows -> client)", 3)):
        print(f"  {name}: median {np.median(a[:, col]):7.2f} ms  min {a[:, col].min():7.2f}  max {a[:, col].max():7.2f}")


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 12
    g = float(sys.argv[2]) if len(sys.argv) > 2 else -18
    asyncio.run(main(n, g))
