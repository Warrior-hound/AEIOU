"""Input frame sources. Every source exposes .read() -> HxWx3 uint8 RGB (or None) and .close().

  webcam  - OpenCV camera index (phones via DroidCam / Phone Link / OBS Virtual Camera too)
  ws      - JPEG frames pushed by the browser visualizer over WebSocket
  screen  - screen capture region via mss
  test    - animated built-in test pattern (no hardware needed)
  video   - a video file, looped
Any failure falls back to the test pattern so the show never stops.
"""
from __future__ import annotations

import math
import threading
import time

import cv2
import numpy as np


class TestPattern:
    name = "test"

    def __init__(self, size=(512, 512)):
        self.w, self.h = size
        self.t0 = time.time()
        yy, xx = np.mgrid[0:self.h, 0:self.w].astype(np.float32)
        self.xx, self.yy = xx / self.w, yy / self.h

    def read(self):
        t = time.time() - self.t0
        xx, yy = self.xx, self.yy
        r = 0.5 + 0.5 * np.sin(6.0 * xx + t * 0.7)
        g = 0.5 + 0.5 * np.sin(5.0 * yy - t * 0.5 + 1.0)
        b = 0.5 + 0.5 * np.sin(4.0 * (xx + yy) + t * 0.9 + 2.0)
        img = (np.stack([r, g, b], -1) * 160).astype(np.uint8)
        for i in range(5):
            a = t * (0.3 + 0.1 * i) + i * 1.3
            cx = int(self.w * (0.5 + 0.32 * math.cos(a)))
            cy = int(self.h * (0.5 + 0.32 * math.sin(a * 1.3)))
            col = [(255, 60, 200), (60, 220, 255), (255, 220, 60), (120, 255, 120), (255, 255, 255)][i]
            cv2.circle(img, (cx, cy), int(self.w * (0.07 + 0.02 * i)), col, -1, cv2.LINE_AA)
        s = self.w / 512
        text = "aeiou"
        (tw, th), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_DUPLEX, 3.2 * s, int(8 * s))
        cv2.putText(img, text, ((self.w - tw) // 2, (self.h + th) // 2), cv2.FONT_HERSHEY_DUPLEX,
                    3.2 * s, (255, 255, 255), int(8 * s), cv2.LINE_AA)
        return img

    def close(self):
        pass


class Webcam:
    name = "webcam"

    def __init__(self, index=0, size=(640, 480)):
        self.cap = cv2.VideoCapture(int(index), cv2.CAP_DSHOW)
        if not self.cap.isOpened():
            self.cap = cv2.VideoCapture(int(index))
        if not self.cap.isOpened():
            raise RuntimeError(f"camera index {index} could not be opened (none connected?)")
        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, size[0])
        self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, size[1])
        self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        ok, _ = self.cap.read()
        if not ok:
            raise RuntimeError(f"camera index {index} opened but returned no frames")
        self.frame = None
        self.running = True
        threading.Thread(target=self._loop, daemon=True, name="webcam").start()

    def _loop(self):  # grab continuously so we always use the newest frame
        while self.running:
            ok, f = self.cap.read()
            if ok:
                self.frame = cv2.cvtColor(f, cv2.COLOR_BGR2RGB)
            else:
                time.sleep(0.01)

    def read(self):
        return self.frame

    def close(self):
        self.running = False
        self.cap.release()


class VideoFile:
    name = "video"

    def __init__(self, path):
        self.cap = cv2.VideoCapture(str(path))
        if not self.cap.isOpened():
            raise RuntimeError(f"cannot open video {path}")
        self.fps = self.cap.get(cv2.CAP_PROP_FPS) or 30
        self.t0 = time.time()
        self.n = 0

    def read(self):
        # play at native speed regardless of AI fps (skip frames as needed)
        target = int((time.time() - self.t0) * self.fps)
        frame = None
        while self.n <= target:
            ok, f = self.cap.read()
            if not ok:
                self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                self.t0, self.n, target = time.time(), 0, 0
                ok, f = self.cap.read()
                if not ok:
                    return None
            frame, self.n = f, self.n + 1
        if frame is None:
            return getattr(self, "_last", None)
        self._last = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        return self._last

    def close(self):
        self.cap.release()


class ScreenCapture:
    name = "screen"

    def __init__(self, region=None, monitor=1):
        import mss
        self.mss = mss.mss()
        mons = self.mss.monitors
        mon = mons[min(int(monitor), len(mons) - 1)]
        if region:  # "x,y,w,h" relative to the chosen monitor
            x, y, w, h = [int(v) for v in str(region).split(",")]
            self.box = {"left": mon["left"] + x, "top": mon["top"] + y, "width": w, "height": h}
        else:
            self.box = dict(mon)
        self.lock = threading.Lock()

    def read(self):
        with self.lock:
            shot = self.mss.grab(self.box)
        return cv2.cvtColor(np.asarray(shot), cv2.COLOR_BGRA2RGB)

    def close(self):
        self.mss.close()


class PushedFrames:
    """Frames that arrive over WebSocket ({"type":"frame"} JSON + binary JPEG, or raw binary)."""
    name = "ws"

    def __init__(self, fallback=None):
        self.frame = None
        self.t = 0.0
        self.fallback = fallback

    def push_jpeg(self, data: bytes):
        arr = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if arr is not None:
            self.frame = cv2.cvtColor(arr, cv2.COLOR_BGR2RGB)
            self.t = time.time()

    def read(self):
        if self.frame is None or time.time() - self.t > 3.0:
            # nothing from the browser yet (or it stopped) -> keep the show going
            return self.fallback.read() if self.fallback else self.frame
        return self.frame

    @property
    def live(self):
        return self.frame is not None and time.time() - self.t <= 3.0

    def close(self):
        pass


def center_crop_resize(img: np.ndarray, w: int, h: int) -> np.ndarray:
    ih, iw = img.shape[:2]
    target = w / h
    if iw / ih > target:
        nw = int(ih * target)
        x = (iw - nw) // 2
        img = img[:, x:x + nw]
    else:
        nh = int(iw / target)
        y = (ih - nh) // 2
        img = img[y:y + nh]
    return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)


def list_cameras(max_index=6) -> list[int]:
    found = []
    for i in range(max_index):
        cap = cv2.VideoCapture(i, cv2.CAP_DSHOW)
        if cap.isOpened():
            ok, _ = cap.read()
            if ok:
                found.append(i)
        cap.release()
    return found


def make_source(kind: str, size, camera=0, video=None, region=None, monitor=1, pattern="neon"):
    from .testinputs import make_test_input
    test = make_test_input(pattern, size)
    try:
        if kind == "webcam":
            return Webcam(camera)
        if kind == "video":
            return VideoFile(video)
        if kind == "screen":
            return ScreenCapture(region, monitor)
        if kind == "ws":
            return PushedFrames(fallback=test)
        return test
    except Exception as e:
        print(f"[source] '{kind}' failed: {e} -> falling back to test pattern")
        return test
