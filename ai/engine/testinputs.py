"""Procedural, realistic test inputs (no downloaded images):

  neon   - dark HeavyM / WebGL-visualizer-like frames: black background, neon tunnel rings,
           perspective grid, wireframe shapes, particles; 1-2 colour palette, animated
  crowd  - dim party room: haze, stage light cones, lasers, silhouettes with raised arms
  dark   - near-black, low-energy frame (breakdown / nothing on screen)
  rainbow- the old full-spectrum test pattern (kept for comparison only)
"""
from __future__ import annotations

import math
import time

import cv2
import numpy as np

PALETTES = [((255, 40, 200), (40, 220, 255)),   # magenta / cyan
            ((40, 255, 140), (40, 120, 255)),   # green / blue
            ((255, 120, 20), (255, 255, 255)),  # orange / white
            ((180, 60, 255), (255, 60, 90))]    # violet / red


def _glow(img: np.ndarray, amount: float = 0.8) -> np.ndarray:
    blur = cv2.GaussianBlur(img, (0, 0), img.shape[1] / 90)
    return cv2.addWeighted(img, 1.0, blur, amount, 0)


class NeonFrames:
    """HeavyM-style generative visuals."""
    name = "test:neon"

    def __init__(self, size=(512, 512), palette: int | None = None):
        self.w, self.h = size
        self.t0 = time.time()
        self.fixed_palette = palette
        rng = np.random.default_rng(7)
        self.parts = rng.random((80, 3))

    def frame_at(self, t: float, scene: int | None = None) -> np.ndarray:
        w, h = self.w, self.h
        img = np.zeros((h, w, 3), np.uint8)
        pal = PALETTES[self.fixed_palette if self.fixed_palette is not None else int(t / 8) % len(PALETTES)]
        c1, c2 = pal
        scene = int(t / 4) % 4 if scene is None else scene
        cx, cy = w // 2, h // 2
        lw = max(2, w // 170)
        if scene in (0, 3):   # tunnel of rotating squares / rings
            for i in range(12):
                z = ((i + t * 1.5) % 12) / 12
                r = int((0.05 + z * z) * w * 0.9)
                ang = t * 0.6 + i * 0.25
                col = c1 if i % 2 else c2
                if scene == 0:
                    pts = np.array([[cx + r * math.cos(ang + k * math.pi / 2), cy + r * math.sin(ang + k * math.pi / 2)]
                                    for k in range(4)], np.int32)
                    cv2.polylines(img, [pts], True, col, lw, cv2.LINE_AA)
                else:
                    cv2.circle(img, (cx, cy), r, col, lw, cv2.LINE_AA)
        if scene == 1:        # synthwave perspective grid + horizon sun outline
            hor = int(h * 0.45)
            for i in range(-12, 13):
                cv2.line(img, (cx + i * w // 24, hor), (cx + i * w // 3, h), c1, lw - 1 or 1, cv2.LINE_AA)
            for k in range(10):
                z = ((k + t * 2) % 10) / 10
                y = int(hor + (h - hor) * z * z)
                cv2.line(img, (0, y), (w, y), c1, lw - 1 or 1, cv2.LINE_AA)
            cv2.circle(img, (cx, hor - h // 8), w // 6, c2, lw, cv2.LINE_AA)
        if scene == 2:        # wireframe triangle / mandala of lines
            for k in range(3):
                r = w * (0.18 + 0.12 * k) * (1 + 0.08 * math.sin(t * 4))
                ang = t * (0.4 + 0.3 * k) * (-1) ** k
                pts = np.array([[cx + r * math.cos(ang + j * 2 * math.pi / 3), cy + r * math.sin(ang + j * 2 * math.pi / 3)]
                                for j in range(3)], np.int32)
                cv2.polylines(img, [pts], True, c1 if k % 2 == 0 else c2, lw, cv2.LINE_AA)
            for j in range(16):
                a = j * math.pi / 8 + t * 0.3
                cv2.line(img, (cx, cy), (int(cx + w * math.cos(a)), int(cy + w * math.sin(a))), c2, 1, cv2.LINE_AA)
        # solid shape accent (beat-ish pulse)
        pulse = max(0.0, math.sin(t * 2 * math.pi * 128 / 60)) ** 8
        if pulse > 0.2:
            cv2.circle(img, (cx, cy), int(w * 0.06 * (1 + pulse)), c2, -1, cv2.LINE_AA)
        # particles
        for p in self.parts:
            ang = p[0] * 2 * math.pi + t * 0.2
            rad = ((p[1] + t * 0.15) % 1) * w * 0.7
            x, y = int(cx + rad * math.cos(ang)), int(cy + rad * math.sin(ang))
            cv2.circle(img, (x, y), 1 + int(p[2] * 2), c1 if p[2] > 0.5 else c2, -1, cv2.LINE_AA)
        return _glow(img)   # frames are RGB throughout

    def read(self):
        return self.frame_at(time.time() - self.t0)

    def close(self):
        pass


class CrowdFrame:
    """Dim party room with silhouettes, haze and stage lights (procedural)."""
    name = "test:crowd"

    def __init__(self, size=(512, 512), seed=3):
        self.w, self.h = size
        self.t0 = time.time()
        rng = np.random.default_rng(seed)
        self.people = [(rng.uniform(-0.05, 1.05), rng.uniform(0.0, 1.0), rng.uniform(0.8, 1.25), rng.random() < 0.35,
                        rng.uniform(0, 6.28)) for _ in range(26)]

    def frame_at(self, t: float) -> np.ndarray:
        w, h = self.w, self.h
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        base = np.zeros((h, w, 3), np.float32)
        # haze + stage light cones from the top
        for k, (col, x0) in enumerate((((0.9, 0.2, 0.6), 0.25), ((0.2, 0.5, 1.0), 0.75), ((0.9, 0.9, 1.0), 0.5))):
            a = math.sin(t * 0.7 + k * 2) * 0.35
            dx = xx / w - (x0 + a * yy / h)
            cone = np.exp(-(dx ** 2) / (2 * (0.03 + 0.12 * yy / h) ** 2)) * (0.35 + 0.65 * yy / h) * 0.45
            base += cone[..., None] * np.array(col, np.float32)
        base += 0.04 * np.exp(-((yy / h - 0.15) ** 2) / 0.02)[..., None]   # stage glow
        img = np.clip(base * 255, 0, 255).astype(np.uint8)
        # lasers
        for k in range(4):
            a = math.sin(t * 0.9 + k) * 0.6 + (k - 1.5) * 0.25
            cv2.line(img, (w // 2, 0), (int(w / 2 + math.sin(a) * h * 1.5), int(math.cos(a) * h * 1.5)),
                     (60, 255, 60) if k % 2 else (255, 40, 40), 1, cv2.LINE_AA)
        img = cv2.GaussianBlur(img, (0, 0), 1.2)
        # silhouettes, back rows smaller/higher
        ppl = sorted(self.people, key=lambda p: p[1])
        for (px, depth, sc, arms, ph) in ppl:
            s = (0.5 + 0.7 * depth) * sc * h / 9
            bob = math.sin(t * 2 * math.pi * 128 / 60 + ph) * s * 0.08
            x = int(px * w)
            y = int(h * (0.62 + 0.3 * depth) + bob)
            shade = int(4 + 10 * (1 - depth))
            col = (shade, shade, shade + 3)
            cv2.ellipse(img, (x, y + int(1.9 * s)), (int(s * 0.9), int(s * 1.4)), 0, 0, 360, col, -1, cv2.LINE_AA)
            cv2.circle(img, (x, y), int(s * 0.42), col, -1, cv2.LINE_AA)
            if arms:
                for sgn in (-1, 1):
                    cv2.line(img, (x + sgn * int(s * 0.5), y + int(s * 0.8)),
                             (x + sgn * int(s * 0.9), y - int(s * (1.0 + 0.2 * math.sin(t * 3 + ph)))), col,
                             max(2, int(s * 0.22)), cv2.LINE_AA)
        img[int(h * 0.9):] = img[int(h * 0.9):] // 3
        return img

    def read(self):
        # rendering is ~50 ms, so cache a 10 s loop at 12 fps
        key = int(((time.time() - self.t0) % 10.0) * 12)
        cache = self.__dict__.setdefault("_cache", {})
        if key not in cache:
            cache[key] = self.frame_at(key / 12)
        return cache[key]

    def close(self):
        pass


class DarkFrame:
    """Near-black, low-energy frame with a faint drifting glow."""
    name = "test:dark"

    def __init__(self, size=(512, 512)):
        self.w, self.h = size
        self.t0 = time.time()
        yy, xx = np.mgrid[0:self.h, 0:self.w].astype(np.float32)
        self.xx, self.yy = xx / self.w, yy / self.h
        self.noise = np.random.default_rng(1).normal(0, 2.0, (self.h, self.w, 1)).astype(np.float32)

    def frame_at(self, t: float) -> np.ndarray:
        cx, cy = 0.5 + 0.2 * math.sin(t * 0.2), 0.55 + 0.1 * math.cos(t * 0.15)
        g = np.exp(-((self.xx - cx) ** 2 + (self.yy - cy) ** 2) / 0.05)
        img = g[..., None] * np.array([10, 6, 22], np.float32) + 3 + self.noise
        return np.clip(img, 0, 255).astype(np.uint8)

    def read(self):
        return self.frame_at(time.time() - self.t0)

    def close(self):
        pass


def make_test_input(kind: str, size):
    from .sources import TestPattern
    return {"neon": NeonFrames, "crowd": CrowdFrame, "dark": DarkFrame}.get(kind, TestPattern)(size)
