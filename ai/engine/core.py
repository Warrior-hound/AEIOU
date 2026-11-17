"""The render loop: source -> (audio-driven params) -> diffusion -> outputs.

Two layer modes:
  always    - the AI layer runs continuously (layer opacity 1)
  triggered - the AI layer is idle (GPU free for the visualizer, opacity 0) until a "burst":
              on a drop (if burst_on_drop) or a {"cmd":"burst","bars":8} command it fades in,
              holds for N bars and fades out again. HeavyM-style shows use this: the AI is a
              special-moment layer, not the baseline.

"Dominance" (0..1) is the single knob for how much the style overrides the input:
  strength  = strength_lo + (strength_hi - strength_lo) * dominance  (+ per-style offset)
  pre-grade = dominance            (input recoloured with the style palette before diffusion)
  post-grade= post_grade * dominance
  desat     = desat * dominance    (input's own hues neutralised)
Music: dominance = base + bass_gain*bass + decaying drop boost; calm styles sit lower.
"""
from __future__ import annotations

import random
import threading
import time
from collections import deque

import cv2
import numpy as np

from .audio import AudioState
from .pipeline import TurboPipeline
from .sources import PushedFrames, center_crop_resize
from .styles import StyleBook


class Params:
    """Live-tunable parameters (all settable over WebSocket with {"cmd":"set"})."""

    def __init__(self, **kw):
        # --- style dominance ---
        self.dominance = 0.35        # base dominance 0..1 (where breakdowns / quiet parts sit)
        self.bass_gain = 0.25        # dominance added at full bass
        self.drop_boost = 0.45       # dominance added on a drop, decays over drop_boost_bars
        self.drop_boost_bars = 8.0
        self.calm_offset = -0.2      # dominance offset while a calm style is active
        self.strength_lo = 0.55      # img2img strength at dominance 0 (sd-turbo: input clearly kept)
        self.strength_hi = 0.92      # img2img strength at dominance 1 (prompt dominates)
        self.post_grade = 0.45       # palette grade on the output at dominance 1
        self.desat = 0.6             # input desaturation at dominance 1
        self.black = 0.04            # crush blacks on the output (projectors: black = off)
        # --- generation ---
        self.steps = 1               # UNet calls per frame (1 = fastest; 2 = a bit cleaner, ~half fps)
        self.feedback = 0.1          # previous AI output mixed into the next input (continuity)
        self.beat_nudge = 0.06       # seed slerp amount per beat (0 = off)
        # --- music behaviour ---
        self.audio_reactive = True
        self.drop_switch = True      # drops -> next style + new seed
        self.peak_every = 3          # every Nth drop picks a "peak" (wild) style
        self.calm_on_quiet = True    # breakdowns -> calm styles
        self.auto_advance = 75.0     # seconds without a drop before advancing style (0 = off)
        self.fade_frames = 8         # prompt/palette crossfade length on style change
        # --- layer / bursts ---
        self.layer_mode = "always"   # "always" | "triggered"
        self.burst_on_drop = True    # in triggered mode, drops start a burst
        self.burst_bars = 8.0        # default burst length in bars (4 beats)
        self.fade_beats = 2.0        # fade in/out length in beats
        self.bpm = 128.0             # used for bars when the audio BPM estimate is missing
        self.jpeg_quality = 85
        for k, v in kw.items():
            if v is not None and hasattr(self, k):
                setattr(self, k, v)

    def as_dict(self):
        return dict(self.__dict__)


class Engine:
    def __init__(self, pipe: TurboPipeline, source, audio: AudioState, styles: StyleBook,
                 params: Params, pushed: PushedFrames):
        self.pipe = pipe
        self.source = source
        self.audio = audio
        self.styles = styles
        self.p = params
        self.pushed = pushed            # WS input frames (used when source is ws)
        self.w, self.h = pipe.width, pipe.height
        self.running = False
        self.ready = False
        self.frozen = False
        self.ai_enabled = True
        self.seed = random.randint(0, 1 << 30)
        self.cur_dom = params.dominance
        self.cur_strength = params.strength_lo
        self.boost = 0.0
        self.frame_id = 0
        self.out_rgb: np.ndarray | None = None
        self.out_jpeg: bytes | None = None
        self.in_rgb: np.ndarray | None = None
        self.listeners = []             # callables(frame_id) notified on new frame
        self.event_listeners = []       # callables(dict) for style/drop/layer events
        self.times = deque(maxlen=30)
        self.gen_ms = 0.0
        self.last_drop = time.time()
        self.last_style_change = time.time()
        self.drop_count = 0
        self.in_calm = False
        self.not_quiet_since = None
        self.lock = threading.Lock()
        self.cmd_q = deque()
        # layer state
        self.opacity = 1.0 if params.layer_mode == "always" else 0.0
        self.burst = None               # (t_start, t_end, fade_s)
        self._sent_opacity = -1.0
        self._fb_valid = False
        self._apply_style(fade=1, reason="start")

    # ------------------------------------------------------------- styles
    def _apply_style(self, fade=None, reason=""):
        s = self.styles.current
        prompt, neg = self.styles.prompt_of(s)
        n = self.p.fade_frames if fade is None else fade
        self.pipe.set_prompt(prompt, neg, fade_frames=n)
        self.pipe.set_palette(s.get("palette"), fade_frames=n)
        self.last_style_change = time.time()
        self.in_calm = bool(s.get("calm"))
        print(f"[style] -> {s['name']}  ({reason})")
        self._emit({"type": "event", "event": "style", "reason": reason, "style": s["name"],
                    "kind": self.styles.kind(s),
            "phase": self.styles.phase, "palette": s.get("palette"),
                    "index": self.styles.index if not self.styles.custom else -1})

    def _new_seed(self):
        self.seed = random.randint(0, 1 << 30)

    def _emit(self, ev):
        for fn in list(self.event_listeners):
            try:
                fn(ev)
            except Exception:
                pass

    # ------------------------------------------------------------- bursts
    def beat_seconds(self) -> float:
        bpm = float(self.audio.snapshot().get("bpm") or 0)
        if not 70 <= bpm <= 200:
            bpm = self.p.bpm
        return 60.0 / bpm

    def start_burst(self, bars=None, seconds=None, fade_beats=None):
        b = self.beat_seconds()
        dur = float(seconds) if seconds else float(bars or self.p.burst_bars) * 4 * b
        fade = float(self.p.fade_beats if fade_beats is None else fade_beats) * b
        now = time.time()
        if self.burst and self.burst[1] > now:     # extend a running burst, keep its fade-in
            self.burst = (self.burst[0], max(self.burst[1], now + dur), fade)
        else:
            self.burst = (now, now + dur, fade)
        self._emit({"type": "event", "event": "burst", "seconds": round(dur, 2), "fade": round(fade, 2)})

    def _update_opacity(self):
        if self.p.layer_mode != "triggered":
            self.opacity = 1.0
        elif self.burst is None:
            self.opacity = 0.0
        else:
            t0, t1, fade = self.burst
            now = time.time()
            if now >= t1:
                self.opacity, self.burst = 0.0, None
            else:
                fade = max(fade, 1e-3)
                self.opacity = float(min(1.0, (now - t0) / fade, (t1 - now) / fade))
        if abs(self.opacity - self._sent_opacity) > 0.02 or (self.opacity in (0.0, 1.0) and self.opacity != self._sent_opacity):
            self._sent_opacity = self.opacity
            self._emit({"type": "layer", "opacity": round(self.opacity, 3), "mode": self.p.layer_mode})

    # ------------------------------------------------------------- control
    def command(self, msg: dict):
        """Thread-safe: queue a control message (applied at the start of the next frame)."""
        self.cmd_q.append(msg)

    def _handle(self, m: dict):
        cmd = m.get("cmd")
        p = self.p
        if cmd == "next":
            self.styles.next(m.get("pool")); self._new_seed(); self._apply_style(reason="manual")
        elif cmd == "prev":
            self.styles.prev(m.get("pool")); self._new_seed(); self._apply_style(reason="manual")
        elif cmd == "random":
            self.styles.random(m.get("pool")); self._new_seed(); self._apply_style(reason="manual")
        elif cmd == "style":
            if "index" in m:
                if self.styles.set_index(int(m["index"])) is None:
                    return
            elif "name" in m and self.styles.set_by_name(m["name"]) is None:
                return
            self._apply_style(reason="manual")
        elif cmd == "phase":
            if self.styles.set_phase(m.get("value", "party")):
                self.styles.next("main"); self._new_seed()
                self._apply_style(fade=4, reason="phase")
            self._emit({"type": "event", "event": "phase", "phase": self.styles.phase,
                        "styles": self.styles.names()})
        elif cmd == "prompt" and m.get("prompt"):
            self.styles.set_custom(str(m["prompt"]), m.get("name", "custom"))
            if m.get("palette"):
                self.styles.custom["palette"] = m["palette"]
            self._apply_style(reason="custom")
        elif cmd == "seed":
            if "seed" in m:
                self.seed = int(m["seed"])
            else:
                self._new_seed()
        elif cmd == "freeze":
            self.frozen = bool(m.get("value", True))
        elif cmd == "unfreeze":
            self.frozen = False
        elif cmd == "toggle_freeze":
            self.frozen = not self.frozen
        elif cmd in ("toggle", "toggle_ai"):
            self.ai_enabled = not self.ai_enabled
        elif cmd == "ai":
            self.ai_enabled = bool(m.get("value", True))
        elif cmd in ("dominance_up", "strength_up"):
            p.dominance = min(1.0, p.dominance + float(m.get("step", 0.05)))
        elif cmd in ("dominance_down", "strength_down"):
            p.dominance = max(0.0, p.dominance - float(m.get("step", 0.05)))
        elif cmd == "dominance":
            p.dominance = float(min(1.0, max(0.0, m.get("value", p.dominance))))
        elif cmd == "toggle_audio":
            p.audio_reactive = not p.audio_reactive
        elif cmd == "burst":
            self.start_burst(m.get("bars"), m.get("seconds"), m.get("fade_beats"))
            if m.get("next_style"):
                self.styles.next("drop"); self._new_seed(); self._apply_style(fade=2, reason="burst")
        elif cmd == "burst_stop":
            if self.burst:   # fade out now
                now = time.time()
                fade = self.burst[2]
                self.burst = (now - fade, now + fade, fade)
        elif cmd == "layer":
            mode = m.get("mode")
            if mode in ("always", "triggered"):
                p.layer_mode = mode
            elif p.layer_mode == "always":
                p.layer_mode = "triggered"
            else:
                p.layer_mode = "always"
        elif cmd == "reload":
            self.styles.load(); self._apply_style(reason="reload")
        elif cmd == "set":
            for k, v in (m.get("params") or {}).items():
                if hasattr(p, k) and not k.startswith("_"):
                    cur = getattr(p, k)
                    try:
                        setattr(p, k, bool(v) if isinstance(cur, bool) else type(cur)(v))
                    except Exception:
                        pass
        print(f"[control] {m}")

    # ------------------------------------------------------------- audio map
    def _audio_step(self):
        p = self.p
        f = self.audio.snapshot()
        beats, drops = self.audio.take_events()
        now = time.time()
        bar_s = 4 * self.beat_seconds()
        # drop boost decays linearly over drop_boost_bars
        self.boost = max(0.0, self.boost - p.drop_boost / max(1e-3, p.drop_boost_bars * bar_s) * self._dt)
        if p.audio_reactive:
            if drops:
                self.last_drop = now
                self.drop_count += 1
                self.boost = p.drop_boost
                self._emit({"type": "event", "event": "drop"})
                if p.layer_mode == "triggered" and p.burst_on_drop:
                    self.start_burst()
                if p.drop_switch:
                    peak = p.peak_every > 0 and self.drop_count % p.peak_every == 0
                    if peak:
                        for _ in range(len(self.styles.styles)):
                            if self.styles.next("drop").get("peak"):
                                break
                    else:
                        self.styles.next("main")
                    self._new_seed()
                    self._apply_style(fade=2, reason="drop")
            elif beats and p.beat_nudge > 0:
                self.pipe.nudge_seed(p.beat_nudge)
            quiet = bool(f.get("quiet"))
            if p.calm_on_quiet:
                if quiet and not self.in_calm and now - self.last_style_change > 4:
                    self.styles.next("calm")
                    self._apply_style(fade=30, reason="breakdown")
                if not quiet:
                    self.not_quiet_since = self.not_quiet_since or now
                    if self.in_calm and now - self.not_quiet_since > 6 and now - self.last_style_change > 6:
                        self.styles.next("main")
                        self._apply_style(fade=20, reason="energy back")
                else:
                    self.not_quiet_since = None
            target = p.dominance + p.bass_gain * float(f.get("bass", 0)) + self.boost
        else:
            target = p.dominance
        if self.in_calm:
            target += p.calm_offset
        if p.auto_advance > 0 and now - max(self.last_drop, self.last_style_change) > p.auto_advance:
            self.styles.next("calm" if (self.in_calm and p.calm_on_quiet) else "main")
            self._apply_style(fade=24, reason="auto")
        target = min(1.0, max(0.0, target))
        k = 0.6 if target > self.cur_dom else 0.25        # fast attack, slower release
        self.cur_dom += (target - self.cur_dom) * k
        self._apply_dominance()
        return f

    def _apply_dominance(self):
        p, d = self.p, self.cur_dom
        off = float(self.styles.current.get("strength", 0) or 0)
        self.cur_strength = min(0.98, max(0.3, p.strength_lo + (p.strength_hi - p.strength_lo) * d + off))
        self.pipe.set_grade(pre=d, post=p.post_grade * d, desat=p.desat * d, black=p.black)

    # ------------------------------------------------------------- loop
    def _read_input(self):
        img = self.source.read()
        if img is None:
            return None
        return center_crop_resize(img, self.w, self.h)

    def step(self):
        now = time.perf_counter()
        self._dt = min(0.5, now - getattr(self, "_last_step", now))
        self._last_step = now
        while self.cmd_q:
            try:
                self._handle(self.cmd_q.popleft())
            except Exception as e:
                print(f"[control] error: {e}")
        self._audio_step()
        self._update_opacity()
        if self.p.layer_mode == "triggered" and self.opacity <= 0.0:
            self._fb_valid = False       # idle: leave the GPU to the visualizer
            time.sleep(0.01)
            return
        if self.frozen and self.out_rgb is not None:
            time.sleep(0.03)
            return
        img = self._read_input()
        if img is None:
            time.sleep(0.01)
            return
        self.in_rgb = img
        t0 = time.perf_counter()
        if self.ai_enabled:
            if self.p.feedback > 0 and self._fb_valid and self.out_rgb is not None and self.out_rgb.shape == img.shape:
                img = cv2.addWeighted(img, 1 - self.p.feedback, self.out_rgb, self.p.feedback, 0)
            out = self.pipe.generate(img, strength=self.cur_strength, steps=self.p.steps, seed=self.seed)
            self._fb_valid = True
        else:
            out = img
        self.gen_ms = (time.perf_counter() - t0) * 1000
        ok, jpg = cv2.imencode(".jpg", cv2.cvtColor(out, cv2.COLOR_RGB2BGR),
                               [cv2.IMWRITE_JPEG_QUALITY, int(self.p.jpeg_quality)])
        with self.lock:
            self.out_rgb = out
            self.out_jpeg = jpg.tobytes() if ok else self.out_jpeg
            self.frame_id += 1
            fid = self.frame_id
        self.times.append(time.perf_counter())
        for fn in list(self.listeners):
            try:
                fn(fid)
            except Exception:
                pass

    @property
    def fps(self) -> float:
        if len(self.times) < 2 or time.perf_counter() - self.times[-1] > 1.0:
            return 0.0
        return (len(self.times) - 1) / (self.times[-1] - self.times[0] + 1e-9)

    def status(self) -> dict:
        s = self.styles.current
        return {
            "type": "status",
            "fps": round(self.fps, 1),
            "gen_ms": round(self.gen_ms, 1),
            "frame": self.frame_id,
            "style": s["name"],
            "style_index": self.styles.index if not self.styles.custom else -1,
            "style_count": len(self.styles.styles),
            "kind": self.styles.kind(s),
            "palette": s.get("palette"),
            "calm": self.in_calm,
            "dominance": round(self.cur_dom, 3),
            "base_dominance": round(self.p.dominance, 3),
            "strength": round(self.cur_strength, 3),
            "seed": self.seed,
            "frozen": self.frozen,
            "ai": self.ai_enabled,
            "layer_mode": self.p.layer_mode,
            "opacity": round(self.opacity, 3),
            "burst_remaining": round(max(0.0, self.burst[1] - time.time()), 2) if self.burst else 0.0,
            "source": getattr(self.source, "name", "?") + (
                "" if not isinstance(self.source, PushedFrames) else (" (live)" if self.source.live else " (waiting -> test input)")),
            "model": self.pipe.model_id,
            "size": [self.w, self.h],
            "audio": self.audio.snapshot(),
            "audio_reactive": self.p.audio_reactive,
        }

    def run(self):
        self.running = True
        self._dt = 0.0
        try:
            self.pipe.warmup(self.p.steps)      # in this thread (CUDA graphs are per-thread)
        except Exception as e:
            print(f"[engine] warm-up failed: {e}")
        self.ready = True
        last_reload_check = 0
        while self.running:
            try:
                self.step()
            except Exception as e:
                import traceback
                traceback.print_exc()
                print(f"[engine] frame error: {e}")
                time.sleep(0.2)
            if time.time() - last_reload_check > 1.0:
                last_reload_check = time.time()
                if self.styles.maybe_reload():
                    self._apply_style(reason="prompts.yaml changed")

    def start(self):
        t = threading.Thread(target=self.run, daemon=True, name="engine")
        t.start()
        return t

    def stop(self):
        self.running = False
