"""Style playlist loaded from prompts.yaml (hot-reloads on file change)."""
from __future__ import annotations

import os
import random

import yaml


class StyleBook:
    def __init__(self, path: str):
        self.path = path
        self.mtime = 0.0
        self.styles: list[dict] = []
        self.suffix = ""
        self.negative = ""
        self.index = 0
        self.custom: dict | None = None  # ad-hoc prompt pushed over WS
        self.pos: dict[str, int] = {}    # last index used in each pool
        self.phase = "party"              # "gathering" | "party" (party excludes phase: gathering)
        self.load()

    def load(self):
        with open(self.path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f) or {}
        d = data.get("defaults", {}) or {}
        styles = [s for s in (data.get("styles") or []) if isinstance(s, dict) and s.get("prompt")]
        if not styles:
            raise ValueError(f"{self.path} has no styles")
        for i, s in enumerate(styles):
            s.setdefault("name", f"style {i}")
        self.styles = styles
        self.suffix = d.get("suffix", "") or ""
        self.negative = d.get("negative", "") or ""
        self.index %= len(self.styles)
        if not self.allowed(self.styles[self.index]):
            self.index = next((i for i, s in enumerate(self.styles) if self.allowed(s)), 0)
        self.mtime = os.path.getmtime(self.path)
        print(f"[styles] loaded {len(styles)} styles from {self.path}")

    def maybe_reload(self) -> bool:
        try:
            m = os.path.getmtime(self.path)
            if m != self.mtime:
                self.load()
                return True
        except Exception as e:
            print(f"[styles] reload failed (keeping old list): {e}")
            self.mtime = os.path.getmtime(self.path) if os.path.exists(self.path) else self.mtime
        return False

    @property
    def current(self) -> dict:
        return self.custom or self.styles[self.index]

    TEXT_NEG = "text, letters, words, typography, watermark, signature"

    def allowed(self, s: dict) -> bool:
        return self.phase == "gathering" or s.get("phase") != "gathering"

    def prompt_of(self, s: dict) -> tuple[str, str]:
        neg = s.get("negative", self.negative) or ""
        if s.get("phase") != "gathering":          # party styles: never ask for text
            missing = [w.strip() for w in self.TEXT_NEG.split(",") if w.strip() not in neg]
            neg = ", ".join([neg] + missing) if neg else ", ".join(missing)
        return s["prompt"] + self.suffix, neg

    def set_phase(self, phase: str) -> bool:
        """Returns True if the current style is no longer allowed (caller should switch)."""
        self.phase = "gathering" if str(phase).lower().startswith("g") else "party"
        print(f"[styles] phase -> {self.phase}")
        return not self.allowed(self.current)

    POOLS = {
        None: lambda s: True,                                    # everything (manual next/prev)
        "calm": lambda s: bool(s.get("calm")),                   # breakdowns
        "main": lambda s: not s.get("calm") and not s.get("peak"),  # auto-advance / energy back
        "drop": lambda s: not s.get("calm"),                     # drops: main + peak styles
    }

    @staticmethod
    def kind(s: dict) -> str:
        return "calm" if s.get("calm") else ("peak" if s.get("peak") else "main")

    def _step(self, delta: int, pool):
        if pool is True:
            pool = "calm"
        elif pool is False:
            pool = "drop"
        self.custom = None
        n = len(self.styles)
        f0 = self.POOLS.get(pool, self.POOLS[None])
        f = lambda s: f0(s) and self.allowed(s)
        # remember where we were in each pool, so drop -> breakdown -> drop keeps walking forward
        for name, g in self.POOLS.items():
            if name is not None and g(self.styles[self.index % n]):
                self.pos[name] = self.index
        start = self.index if pool is None else self.pos.get(pool, self.index)
        for k in range(1, n + 1):
            i = (start + delta * k) % n
            if f(self.styles[i]):
                self.index = i
                return self.current
        self.index = (self.index + delta) % n
        return self.current

    def next(self, pool=None):
        return self._step(1, pool)

    def prev(self, pool=None):
        return self._step(-1, pool)

    def random(self, pool=None):
        f = self.POOLS.get(pool, self.POOLS[None])
        cand = [i for i, s in enumerate(self.styles) if f(s) and self.allowed(s) and i != self.index]
        if cand:
            self.index = random.choice(cand)
        self.custom = None
        return self.current

    def set_index(self, i: int):
        i = int(i) % len(self.styles)
        if not self.allowed(self.styles[i]):
            print(f"[styles] '{self.styles[i]['name']}' is gathering-only; not allowed in the party phase")
            return None
        self.custom = None
        self.index = i
        return self.current

    def set_by_name(self, name: str):
        for i, s in enumerate(self.styles):
            if s["name"].lower() == str(name).lower():
                return self.set_index(i)
        return None

    def set_custom(self, prompt: str, name: str = "custom"):
        self.custom = {"name": name, "prompt": prompt}
        return self.custom

    def names(self) -> list[dict]:
        return [{"index": i, "name": s["name"], "calm": bool(s.get("calm")), "kind": self.kind(s),
                 "phase": s.get("phase", "party"), "allowed": self.allowed(s),
                 "palette": s.get("palette")} for i, s in enumerate(self.styles)]
