"""Optional: push the compact 'ai' feature message to another WebSocket server (e.g. the
img2img engine at ws://localhost:8765).  Reconnects quietly; drops messages while
disconnected (only the latest state matters)."""
from __future__ import annotations

import asyncio
import json


class AiPush:
    def __init__(self, url, loop):
        self.url = url
        self.loop = loop
        self.ws = None
        self.latest = None
        self.ev = asyncio.Event()
        loop.create_task(self._run())

    def push(self, msg):
        self.latest = msg
        self.loop.call_soon_threadsafe(self.ev.set)

    async def _run(self):
        from websockets.asyncio.client import connect
        while True:
            try:
                async with connect(self.url, open_timeout=3, ping_interval=None) as ws:
                    print(f"[ai-push] connected to {self.url}")
                    while True:
                        await self.ev.wait()
                        self.ev.clear()
                        if self.latest is not None:
                            await ws.send(json.dumps(dict(self.latest, type="audio_features", source="aeiou-reactor")))
            except Exception:
                await asyncio.sleep(3.0)
