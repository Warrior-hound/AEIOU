"""aeiou effect factory core: Claude writes GLSL generators in the visualizer's exact format and reviews renders.

Shared by the offline factory (run_factory.py) and the live "Claude VJ" server (live_server.py).
Cost-minimised: Claude Haiku 5.5 + a large, frozen, cached system prompt; short structured outputs.
"""
from __future__ import annotations

import base64
import json
import re
import threading
from dataclasses import dataclass, field
from pathlib import Path

import anthropic

from keys import load_key

ROOT = Path(__file__).resolve().parent.parent          # d:\aeiou
MODEL = "claude-haiku-5-5"              # cheapest: judge, conductor, live direction
WRITER_MODEL = "claude-sonnet-5-5"      # stronger shader author (higher acceptance rate)
# $ per token: (input, output, cache write = 1.25x input, cache read)
PRICES = {
    "claude-haiku-5-5": (0.10 / 1e6, 0.50 / 1e6, 0.125 / 1e6, 0.01 / 1e6),
    "claude-sonnet-5-5": (2.00 / 1e6, 10.00 / 1e6, 2.50 / 1e6, 0.10 / 1e6),
    "claude-opus-5-5": (4.00 / 1e6, 20.00 / 1e6, 5.00 / 1e6, 0.20 / 1e6),
}
# models that get server-side refusal fallbacks (recommended for Sonnet 5.5 / Opus 5.5)
FALLBACK_MODELS = {"claude-sonnet-5-5", "claude-opus-5-5"}

# ---------------------------------------------------------------- prompt material (frozen per run -> cacheable)
def _between(text: str, start: str, end: str) -> str:
    i = text.index(start) + len(start)
    return text[i:text.index(end, i)]


def _example(path: Path, name: str) -> str:
    t = path.read_text(encoding="utf-8")
    m = re.search(r"(\{ ?name: '" + name + r"'.*?`\})", t, re.S) or re.search(r"(Wv\('" + name + r"'.*?`\))", t, re.S)
    return m.group(1) if m else ""


def existing_names() -> list[str]:
    names = set()
    for f in sorted((ROOT / "js").glob("*.js")):
        t = f.read_text(encoding="utf-8", errors="ignore")
        names.update(re.findall(r"name: '([A-Z0-9_]+)'", t))
        names.update(re.findall(r"Wv\('([A-Z0-9_]+)'", t))
    return sorted(names)


RULES = """
You write ONE new visual generator for "aeiou", a live audio-reactive projection visualizer for a psytrance + techno party.
Two projectors span a 32:9 wall (3840x1080). Every frame is computed live on an RTX 5080 from the music.

WHAT YOU WRITE: GLSL ES 3.00 code that defines `vec3 gen(vec2 p)` (plus any helper functions ABOVE it).
`p` is centred: y in -0.5..0.5, x in about -1.78..1.78 (= +-u_aspect/2). Return linear HDR colour (tonemapped later; 0..1.5 typical).
It is appended after the shared prelude below (uniforms + helpers) and followed by the shared main(). NEVER redeclare
uniforms or the prelude helpers (rot, hash11, hash21, hash22, noise, fbm, pal, guv, gp, fftAt, waveAt, bpulse, xformN, xform).
Prefix every helper you add with a short unique tag (e.g. `qz_line`) so names never clash.

ART DIRECTION (strict, the client is very picky and loves the current library):
- NEON ON BLACK. The frame is mostly black; light is crisp neon lines, outlines, dots, bands, or solid neon fills on SOME parts.
- Crisp anti-aliased edges: use fwidth() for AA widths; tight glow (crisp core + short exp halo). No mush, no fog walls, no full-frame noise.
- SMOOTH CURVES: circles, spheres, arcs and orbits must be analytic (distance to a true circle/ellipse/sphere), never visibly
  built from straight polygon segments. If you must use a polyline, use >= 96 segments so no facets or steps are visible.
- Playful flat neon geometry is welcome (Bauhaus/Memphis-like rings, half-circles, bars, dots arranged in rhythm).
- Colour ONLY via pal(t) (the director's palette, 1-3 hues). Not too bright: large bright areas forbidden except brief drop moments.
- Abstract-but-designed: clear structure, focal point, rhythm, negative space. Composed for the ultra-wide 32:9 frame (use the width).
- Never text, letters, digits or glyph-like shapes. Never realistic/photographic shading.
- It must visibly REACT to music: u_kick = punch (scale/flash/thickness), u_snare = cracks/glitch/cuts, u_hat = sparkle/flicker of fine detail,
  u_bass = body/size/glow, u_mid = flow/warp (acid line in psy), u_high = air/fine detail, u_build 0..1 = rising tension (speed, density, tightness),
  u_drop 0..1 = explosion/new state, u_calm = breakdown (slow, deep, sparse), u_beat = beat phase 0..1 (bpulse(k) = exp(-u_beat*k)),
  u_beatCount/u_beatPos = beat counter (step things on the beat), u_mtime = motion time (use for animation instead of u_time), u_seed 0..1 = variation.
PERFORMANCE (hard): must cost < 1.5 ms at 1920x540 on the GPU. Loops <= 48 iterations (raymarch <= 64 steps), constant bounds,
no nested loops above ~200 total iterations, no texture reads except fftAt()/waveAt(). No recursion. Float literals need a dot (1. not 1).
OUTPUT: a JSON object exactly matching the schema. Fields:
 name: UPPERCASE A-Z/0-9, <= 12 chars, not in the existing list; concept: one sentence;
 style: "psy" or "graphic"; flavor: {psy, techno, peak} weights 0..1.5 (where it fits best);
 energy 0..1 (calm..intense); cost 1 (cheap) .. 3 (heavy raymarch); orient: true if it must stay upright (no rotation drift);
 aff: 8 numbers 0..1 = [energy, bright, rough, dense, percussive, acid, sinister, organic];
 xf: 7 weights for space transforms the director may apply [none, kaleido, mirror, polar, tile, swirl, fisheye] (0 = never; use 0 for things that must not be warped);
 fb: feedback trail amount 0..0.8; zoom: feedback zoom 0.99..1.03; src: the GLSL code.
"""

JUDGE_RULES = """
You are the art director reviewing a candidate generator for a psytrance/techno projection show.
The image has 3 rows of the same generator under 3 music states: TOP = rest, MIDDLE = kick hit, BOTTOM = drop.
Each row is the full 32:9 wall. The house style: NEON ON BLACK, crisp anti-aliased lines/shapes, mostly black, 1-3 palette hues,
designed abstract compositions, not too bright, never text/letters/digits, never mushy noise or realistic shading.
Score 0-10 each: style (neon-on-black adherence), crisp (sharpness, no mush, AND smooth curves: circles/spheres/arcs that look
faceted, choppy or built from visible straight segments score crisp <= 5), design (composition, fills the wide frame well,
intentional), react (visible but tasteful difference rest -> kick -> drop), novelty (distinct, not a generic screensaver).
CLIENT TASTE (calibrated from their feedback): they LIKE playful flat neon geometry - Bauhaus/Memphis-like scattered rings,
half-circles, bars and dots on black - even when sparse; do not mark these down as "random" or "unfocused". They DISLIKE
choppy/faceted geometry and anything that looks low-poly when it should be round.
hard_fail = true if: blank/near-empty, mostly bright/white, text-like glyphs, broken/garbled rendering, noise mush.
Then overall 0-10 (would the client, who loves the current crisp neon library, be happy to see this on the wall?).
fix_hint: one or two concrete sentences on what to change to make it better (or "" if great).
"""

GEN_SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"}, "concept": {"type": "string"},
        "style": {"type": "string", "enum": ["psy", "graphic"]},
        "flavor": {"type": "object", "properties": {"psy": {"type": "number"}, "techno": {"type": "number"}, "peak": {"type": "number"}},
                   "required": ["psy", "techno", "peak"], "additionalProperties": False},
        "energy": {"type": "number"}, "cost": {"type": "integer", "enum": [1, 2, 3]}, "orient": {"type": "boolean"},
        "aff": {"type": "array", "items": {"type": "number"}},
        "xf": {"type": "array", "items": {"type": "number"}},
        "fb": {"type": "number"}, "zoom": {"type": "number"},
        "src": {"type": "string"},
    },
    "required": ["name", "concept", "style", "flavor", "energy", "cost", "orient", "aff", "xf", "fb", "zoom", "src"],
    "additionalProperties": False,
}
JUDGE_SCHEMA = {
    "type": "object",
    "properties": {k: {"type": "number"} for k in ("style", "crisp", "design", "react", "novelty", "overall")}
    | {"hard_fail": {"type": "boolean"}, "fix_hint": {"type": "string"}},
    "required": ["style", "crisp", "design", "react", "novelty", "overall", "hard_fail", "fix_hint"],
    "additionalProperties": False,
}
CONCEPTS_SCHEMA = {
    "type": "object",
    "properties": {"concepts": {"type": "array", "items": {
        "type": "object",
        "properties": {"idea": {"type": "string"}, "flavor": {"type": "string", "enum": ["psy", "techno", "both"]}},
        "required": ["idea", "flavor"], "additionalProperties": False}}},
    "required": ["concepts"], "additionalProperties": False,
}


def build_system() -> str:
    scenes = (ROOT / "js" / "scenes.js").read_text(encoding="utf-8")
    common = _between(scenes, "AEIOU.COMMON = `", "`;")
    gmain = _between(scenes, "AEIOU.GEN_MAIN = `", "`;")
    ex = []
    for f, n in (("scenes2.js", "LIGHTNING"), ("scenes2.js", "BAUHAUS"), ("scenes4.js", "WAVELINE"), ("scenes3.js", "TRUCHET")):
        s = _example(ROOT / "js" / f, n)
        if s:
            ex.append(f"// ---- example from the existing library: {n}\n{s}")
    return (RULES + "\n=== SHARED PRELUDE (already present, do not repeat) ===\n" + common
            + "\n=== SHARED MAIN (appended after your code) ===\n" + gmain
            + "\n=== EXAMPLES OF THE HOUSE STYLE (for format and quality; do NOT copy) ===\n" + "\n\n".join(ex))


# ---------------------------------------------------------------- client + cost accounting
# GLOBAL hard cap across EVERYTHING (factory runs, tests, the live party server), persisted on disk.
GLOBAL_CAP_USD = 10.00           # raised from $5 by the user (2026-11-17)
PARTY_RESERVE_USD = 3.00          # factory/test runs may never eat into this; only mode="party" may
SPEND_FILE = Path(__file__).resolve().parent / "spend.json"
_spend_lock = threading.Lock()


def _read_spend() -> dict:
    try:
        return json.loads(SPEND_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"total_usd": 0.0, "by_mode": {}}


def global_spent() -> float:
    return float(_read_spend().get("total_usd", 0.0))


def _record_spend(mode: str, usd: float):
    with _spend_lock:
        s = _read_spend()
        s["total_usd"] = round(float(s.get("total_usd", 0.0)) + usd, 6)
        s.setdefault("by_mode", {})[mode] = round(float(s["by_mode"].get(mode, 0.0)) + usd, 6)
        tmp = SPEND_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(s, indent=1), encoding="utf-8")
        tmp.replace(SPEND_FILE)


@dataclass
class Ledger:
    mode: str = "factory"
    usd: float = 0.0
    calls: int = 0
    tokens: dict = field(default_factory=lambda: {"in": 0, "out": 0, "cw": 0, "cr": 0})
    lock: threading.Lock = field(default_factory=threading.Lock)

    def add(self, u, model: str = MODEL):
        cw = getattr(u, "cache_creation_input_tokens", 0) or 0
        cr = getattr(u, "cache_read_input_tokens", 0) or 0
        pi, po, pcw, pcr = PRICES.get(model, PRICES["claude-sonnet-5-5"])   # unknown model: price conservatively
        cost = u.input_tokens * pi + u.output_tokens * po + cw * pcw + cr * pcr
        with self.lock:
            self.calls += 1
            self.tokens["in"] += u.input_tokens; self.tokens["out"] += u.output_tokens
            self.tokens["cw"] += cw; self.tokens["cr"] += cr
            self.usd += cost
        _record_spend(self.mode, cost)


class Factory:
    def __init__(self, key_slot: int = 1, budget_usd: float = 2.0, effort: str = "medium", mode: str = "factory",
                 writer_model: str = MODEL, judge_model: str = MODEL):
        self.client = anthropic.Anthropic(api_key=load_key(key_slot), max_retries=3, timeout=300.0)
        self.system = [{"type": "text", "text": build_system(), "cache_control": {"type": "ephemeral"}}]
        self.ledger = Ledger(mode=mode)
        self.budget = budget_usd
        self.effort = effort
        self.mode = mode
        self.writer_model = writer_model
        self.judge_model = judge_model

    def global_limit(self) -> float:
        return GLOBAL_CAP_USD if self.mode == "party" else GLOBAL_CAP_USD - PARTY_RESERVE_USD

    def over_budget(self) -> bool:
        # small safety margin for the in-flight call
        return self.ledger.usd >= self.budget or global_spent() >= self.global_limit() - 0.01

    def _call(self, content, schema, max_tokens=16000, system=None, model=None):
        if self.over_budget():
            raise RuntimeError("budget reached")
        model = model or MODEL
        kw = dict(model=model, max_tokens=max_tokens, system=system or self.system,
                  messages=[{"role": "user", "content": content}],
                  output_config={"effort": self.effort, "format": {"type": "json_schema", "schema": schema}})
        if model in FALLBACK_MODELS:
            # server-side refusal fallback (routes by refusal category; no model list to maintain)
            r = self.client.beta.messages.create(betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kw)
        else:
            r = self.client.messages.create(**kw)
        self.ledger.add(r.usage, getattr(r, "model", model) or model)
        if r.stop_reason == "refusal":
            raise RuntimeError("refused")
        if r.stop_reason == "max_tokens":
            raise RuntimeError("truncated")
        txt = next((b.text for b in r.content if b.type == "text"), "")
        return json.loads(txt)

    # -- brainstorm concepts (one cheap call -> many ideas)
    def concepts(self, n: int, avoid: list[str], focus: str = "") -> list[dict]:
        msg = (f"Brainstorm {n} distinct, original generator concepts for this show (one line each, concrete visual + how it moves with the music). "
               f"Mix: ~40% psy (sacred geometry, fractal, organic neon, mandala, visionary), ~40% techno (minimal lines, grids, lasers, "
               f"industrial, monochrome rhythm), ~20% both/peak; include composed abstract designs (op-art, Bauhaus, generative design), "
               f"travelling/3D-ish line structures, and waveform/spectrum ideas. Avoid anything like these existing names: {', '.join(avoid)}. {focus}")
        return self._call(msg, CONCEPTS_SCHEMA, max_tokens=8000)["concepts"]

    # -- write one generator for a concept (or a live musical context)
    def write(self, concept: str, flavor: str, avoid: list[str], extra: str = "") -> dict:
        msg = (f"Write a new generator.\nConcept: {concept}\nTarget flavor: {flavor}\n"
               f"Existing names (do not reuse): {', '.join(avoid)}\n{extra}")
        return self._call(msg, GEN_SCHEMA, model=self.writer_model)

    def repair(self, cand: dict, problem: str, avoid: list[str]) -> dict:
        msg = (f"Repair this generator. Keep its concept and name unless the name clashes.\nPROBLEM: {problem}\n"
               f"Existing names (do not reuse): {', '.join(avoid)}\nCURRENT JSON:\n{json.dumps(cand)}")
        return self._call(msg, GEN_SCHEMA, model=self.writer_model)

    # -- review a render (vision) with a small dedicated system prompt
    def judge(self, png_path: Path, cand: dict, metrics: dict) -> dict:
        b64 = base64.standard_b64encode(png_path.read_bytes()).decode()
        content = [
            {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": b64}},
            {"type": "text", "text": f"Candidate '{cand['name']}': {cand.get('concept', '')}\nMeasured: {json.dumps(metrics)}"},
        ]
        return self._call(content, JUDGE_SCHEMA, max_tokens=4000,
                          system=[{"type": "text", "text": JUDGE_RULES}], model=self.judge_model)


def to_js_entry(c: dict) -> str:
    """Serialise an accepted candidate as a generator entry in the visualizer's format."""
    fl = c["flavor"]
    aff = [round(max(0.0, min(1.0, float(x))), 2) for x in (c["aff"] + [0.5] * 8)[:8]]
    xf = [round(max(0.0, float(x)), 2) for x in (c["xf"] + [0] * 7)[:7]]
    src = c["src"].replace("`", "'").replace("${", "$ {")
    meta = {
        "name": c["name"], "style": c["style"], "energy": round(float(c["energy"]), 2), "cost": int(c["cost"]),
        "prim": 1.0, "sec": 0.0 if int(c["cost"]) >= 3 else 0.8, "xf": xf, "fb": round(float(c["fb"]), 2),
        "zoom": round(float(c["zoom"]), 3), "orient": bool(c["orient"]), "factory": True,
        "flv": {"psy": round(float(fl["psy"]), 2), "techno": round(float(fl["techno"]), 2), "peak": round(float(fl["peak"]), 2)},
        "aff": aff,
    }
    return json.dumps(meta)[:-1] + ", src: `\n" + src.strip() + "\n`}"
