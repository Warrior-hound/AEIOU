"""Automated live test against the user's own Spotify desktop app (legal: we only *start*
tracks in the user's player and analyse the loopback in memory; no audio is recorded,
nothing is written except event timestamps).

    python eval/spotify_autotest.py                  # default list, 150 s per track
    python eval/spotify_autotest.py --seconds 100 --only viva,tribe

For each track:
  1. opens spotify:track:<id> in the desktop app (os.startfile),
  2. verifies playback by the window title AND by loopback audio actually flowing (reactor
     frames' loudness); presses the media Play key only if audio is NOT flowing,
  3. logs a reactor session with the Beat This! shadow teacher (server started with
     --teacher), then scores it with eval/score_live.py and appends to live_results.json.
At the end playback is paused (if it is playing).  If Spotify is not installed/running or
a track cannot be started, this is reported - nothing is worked around.
"""
import argparse
import functools
import asyncio
import ctypes
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

TRACKS = [
    # (key, spotify track id, label, expected words in window title)
    ("viva", "1mea3bSkSGXuIRvnydlB5b", "Coldplay - Viva La Vida (outlier: orchestral pop)", ["viva"]),
    ("tribe", "3nwUX7DkMuGPcuHrOXN5VM", "Vini Vici - The Tribe (psytrance)", ["tribe"]),
    ("djw", "1fwnEEzbrVq3gLTdYjCEgs", "Astrix - Deep Jungle Walk (psytrance)", ["jungle"]),
    ("insane", "3TI0nhaEKZrBDxA9o9dbT4", "Infected Mushroom - Becoming Insane (psytrance)", ["insane"]),
    ("yourmind", "5NZdurYcFYOg3s2YyzeVgE", "Adam Beyer & Bart Skils - Your Mind (techno)", ["your mind"]),
    ("higher", "2uQWi34NKPHpka4ldYrki4", "Amelie Lens - Higher (techno)", ["higher"]),
    ("powers", "1hNumMXSvopwCGFvwlvx7k", "Stephan Bodzin - Powers of Ten (melodic techno)", ["powers"]),
    ("doppler", "730oDj7RRZBPJraWJjb1H8", "Charlotte de Witte - Doppler (techno)", ["doppler"]),
]

VK_MEDIA_PLAY_PAUSE = 0xB3
print = functools.partial(print, flush=True)  # noqa: A001


def media_play_pause():
    u = ctypes.windll.user32
    u.keybd_event(VK_MEDIA_PLAY_PAUSE, 0, 0, 0)
    u.keybd_event(VK_MEDIA_PLAY_PAUSE, 0, 2, 0)


def spotify_title():
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-Command",
                              "(Get-Process Spotify -ErrorAction SilentlyContinue | Where-Object {$_.MainWindowTitle}).MainWindowTitle"],
                             capture_output=True, text=True, timeout=10).stdout.strip()
        return out or None
    except Exception:
        return None


class Probe:
    """Tiny WS client to the running reactor: loudness, session control."""

    def __init__(self, url="ws://localhost:8766"):
        self.url = url
        self.loud = -120.0
        self.ws = None

    async def connect(self):
        from websockets.asyncio.client import connect
        self.ws = await connect(self.url, ping_interval=None)
        await self.ws.send(json.dumps({"type": "subscribe", "streams": ["frame"]}))
        asyncio.get_running_loop().create_task(self._rx())

    async def _rx(self):
        async for raw in self.ws:
            m = json.loads(raw)
            if m.get("type") == "frame":
                self.loud = m.get("loudness_db", -120.0)

    async def level(self, sec=1.5):
        vals = []
        t = time.time()
        while time.time() - t < sec:
            await asyncio.sleep(0.05)
            vals.append(self.loud)
        return max(vals) if vals else -120.0

    async def cmd(self, **m):
        await self.ws.send(json.dumps(m))


async def run(args):
    title = spotify_title()
    if title is None:
        print("Spotify desktop app is not running. Trying to launch it via the spotify: URI ...")
        try:
            os.startfile("spotify:")
        except OSError as e:
            print("FAILED: Spotify is not installed or the spotify: protocol is not registered:", e)
            return 2
        time.sleep(8)
        title = spotify_title()
        if title is None:
            print("FAILED: Spotify did not start - aborting (not working around it).")
            return 2
    print("Spotify window:", title)
    server = None
    if not args.no_server:
        cmd = [sys.executable, "-m", "reactor.server", "--teacher"]
        server = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(12)  # teacher + nn worker start-up
    p = Probe()
    for _ in range(20):
        try:
            await p.connect()
            break
        except Exception:
            await asyncio.sleep(1)
    else:
        print("FAILED: cannot connect to the reactor on ws://localhost:8766")
        return 3
    results = []
    sel = [t for t in TRACKS if not args.only or t[0] in args.only.split(",")]
    from eval.score_live import score
    try:
        for key, tid, label, words in sel:
            print(f"\n=== {label}")
            os.startfile(f"spotify:track:{tid}")
            ok_title = False
            for _ in range(10):
                await asyncio.sleep(1.0)
                tt = (spotify_title() or "").lower()
                if any(w in tt for w in words):
                    ok_title = True
                    break
            lvl = await p.level(2.0)
            if lvl < -55:
                print(f"  no audio on the loopback ({lvl:.0f} dBFS) -> pressing media Play")
                media_play_pause()
                await asyncio.sleep(2.5)
                lvl = await p.level(2.0)
                tt = (spotify_title() or "").lower()
                ok_title = ok_title or any(w in tt for w in words)
            if lvl < -55 or not ok_title:
                print(f"  FAILED to start this track (title ok={ok_title}, level {lvl:.0f} dBFS, window '{spotify_title()}') - skipped")
                results.append(dict(label=label, error="could not start track", title=spotify_title()))
                continue
            print(f"  playing ('{spotify_title()}', {lvl:.0f} dBFS); logging {args.seconds:.0f} s ...")
            name = f"auto_{key}_{time.strftime('%Y%m%d_%H%M%S')}"
            await p.cmd(type="session", action="start", name=name)
            t_end = time.time() + args.seconds
            silent = 0.0
            stopped = False
            while time.time() < t_end:
                lv = await p.level(1.0)
                silent = silent + 1.0 if lv < -55 else 0.0
                if silent >= 6.0:
                    stopped = True
                    break
            await p.cmd(type="session", action="stop")
            if stopped:
                # someone (the user?) paused, or the track ended: never fight the user
                print("  playback stopped during the test (paused by the user or Spotify) - aborting the run")
                r = score(os.path.join(HERE, "live_sessions", name + ".jsonl"))
                r.update(label=label, spotify_id=tid, note="playback stopped early")
                results.append(r)
                break
            await asyncio.sleep(0.5)
            r = score(os.path.join(HERE, "live_sessions", name + ".jsonl"))
            r["label"] = label
            r["spotify_id"] = tid
            results.append(r)
            print("  " + json.dumps({k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()
                                     if k in ("beat_F", "AMLt", "octave", "err_mean_ms", "err_std_ms", "teacher_bpm",
                                              "reactor_bpm", "lock_s", "downbeat_F", "reactor_drops", "teacher_drops",
                                              "false_drops", "states")}))
    finally:
        if await p.level(1.0) > -55:
            media_play_pause()  # leave Spotify paused
        if server:
            server.terminate()
    out = os.path.join(HERE, "results", "live_results.json")
    old = json.load(open(out)) if os.path.exists(out) else []
    json.dump(old + results, open(out, "w"), indent=1, default=float)
    print("\nappended to", out)
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seconds", type=float, default=150)
    ap.add_argument("--only", default="")
    ap.add_argument("--no-server", action="store_true", help="use an already running reactor (must have --teacher)")
    a = ap.parse_args()
    sys.exit(asyncio.run(run(a)))


if __name__ == "__main__":
    main()
