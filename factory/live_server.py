"""aeiou LIVE "Claude VJ" server  (ws://localhost:8769)

The browser visualizer connects, streams the musical context every phrase, and receives:
  * 'generator'  - a brand-new GLSL generator written for THIS moment (browser validates + showcases it)
  * 'direction'  - creative steering for the next bars (flavor / mood / energy / palette / journey / hold back)
  * 'status'     - spend so far vs the global cap

Model: Claude Haiku 5.5 (cheapest), cached system prompt. Hard limits: the global $5 cap (factory/spend.json),
plus a per-hour cap. If the internet or the API fails, the show simply runs on its own.

  run_live.bat            (or: .venv\\Scripts\\python live_server.py --gen-every 150 --dir-every 60)
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import time
from collections import deque
from pathlib import Path

import websockets

from core import GLOBAL_CAP_USD, MODEL, WRITER_MODEL, Factory, existing_names, global_spent
import songs

HERE = Path(__file__).resolve().parent
LIVE_DIR = HERE / "live"
LOG = HERE / "live_log.jsonl"

DIRECTION_RULES = """You are the creative director ("Claude VJ") of a live audio-reactive projection show at a psytrance + techno party.
Every minute you get the current musical context and what was shown recently. Steer the next stretch of the night:
keep an arc (warm-up -> build -> peak hours -> late-night deep -> sunrise), contrast (don't stay intense forever, save big
moments for drops), and variety. The local system handles all beat timing; you only bias choices.
Reply with JSON only. flavor: "psy"|"techno"|"peak"|"" (empty = leave automatic). mood: 2-5 evocative words.
energy_bias -1..1. palette_hint: e.g. "deep violet + acid green". journey_now: true only rarely (a 3D fly-through moment, at most
every ~10 minutes, best after a long breakdown or for a huge drop). hold_back: true to keep things calmer to save impact.
ttl_bars 8..64. note: one short sentence for the operator."""

DIR_SCHEMA = {
    "type": "object",
    "properties": {
        "flavor": {"type": "string", "enum": ["psy", "techno", "peak", ""]}, "mood": {"type": "string"},
        "energy_bias": {"type": "number"}, "palette_hint": {"type": "string"}, "journey_now": {"type": "boolean"},
        "hold_back": {"type": "boolean"}, "ttl_bars": {"type": "integer"}, "note": {"type": "string"},
    },
    "required": ["flavor", "mood", "energy_bias", "palette_hint", "journey_now", "hold_back", "ttl_bars", "note"],
    "additionalProperties": False,
}

CONDUCT_RULES = """You are the CONDUCTOR of a live audio-reactive projection show at a psytrance + techno party.
A fast local director executes everything on the exact beat; you plan AHEAD by queueing cues (it takes you seconds to answer,
a phrase lasts 15-30 s, so always think one or two moments ahead). Each cue: when (at), what (scene), and an optional hold.
at: "next_phrase" (the next phrase boundary), "next_drop" (the moment the next real drop slams), "next_breakdown",
or "after_bars:N" (N = 1..32, starts on a downbeat).
scene.gens: 1-2 generator names from the CATALOG (first = main layer, second = optional overlay); prefer patterns; neon object
drawings (strokes) and 3D journeys (world) only rarely and at fitting moments; never text generators in party.
Optional: xf (space transform), palette, trans (transition style), blend - names from the catalog lists only.
Musical sense: save the most spectacular scenes for drops (queue a next_drop cue during builds); breakdowns -> calm, deep,
sparse; techno -> minimal, monochrome, geometric; psy -> organic, fractal, sacred geometry, UV colours; keep contrast with what
is on screen and what was recently shown; build an arc over the night. Queue 0-3 cues; replace=true only to override a plan
that no longer fits. note: one short sentence explaining your plan (operator only).
READ THE DATA FIRST. Judge the musical situation yourself from the numbers: energy near 0, no kick, silence/quiet flags,
or a pause = NO MUSIC -> return an EMPTY cues list (note why). Likewise return no cues when the current plan still fits.
Never invent activity the data does not show.
VARIETY IS MANDATORY (the client found a conservative conductor boring):
- never pick a generator that appears in your recent cues; never repeat a gens combination;
- rotate xf boldly (kaleido, polar, mirror, tile, swirl, fisheye - "none"/plain at most 1 in 4 cues);
- rotate trans (liquid, melt, symmetry, dip, dissolve, iris... - never the same twice in a row) and blend;
- rotate palettes across the whole list, not only white/ice; match flavor (psy -> UV/organic colours, techno -> mono/red/ice).
hold_bars: almost always 0 - the local director keeps evolving the scene between your cues (variations on musical changes).
Only use hold_bars 4-8 to keep tension calm right before an expected drop.
SHOWPIECES & MOMENTS (the night's big spectacles - use them like a headliner uses their best tracks):
- generators flagged |showpiece or |monster (neon dragon, monster masks) and |world (3D journeys): at most one every few minutes,
  best right after a long build into a drop, or to open a new track with a statement. Never two in a row.
- moment cues (field "moment", only names from the MOMENTS list): monster_face = the room's objects become a roaring face -
  save it for the BIGGEST drop of a track (rare); shape_stream = shapes flowing around the room - lovely in breakdowns/grooves;
  room_sweep / room_corner = light travelling around the room - builds; room_orbs / room_swarm = particle spectacles - rare peaks;
  journey = a 3D fly-through - after long breakdowns. Check "last moments" in the context and keep them rare and varied.
- A cue may carry a scene, a moment, or both. Leave moment "" when not using one.
SONG PLAN & LYRICS (when given): you know the song's sections, the current position and the lyrics around now.
- Land changes ON section starts: compute N from the given bars-until-next-section and use at: after_bars:N (N = that bar count,
  rounded to the nearest multiple of 4 when close). A chorus/drop start is the best place for the biggest change.
- Every chorus should return to ONE recognisable visual idea (same generator family / palette part), so the song feels coherent;
  verses quieter and sparser; bridges/breakdowns change colour family; build sections tighten toward the next big moment.
- Let lyric imagery and mood pick generators and palette (e.g. fire/sun -> warm radiant forms, ocean/water -> flowing waves,
  night/stars -> cosmic, love -> soft organic curves, dance/body -> rhythmic geometry). Lyrics are context only: NEVER put text on screen.
- Use BIG MOMENTS for moments/showpieces when they line up with the music data.
BALANCE WITH THE LOCAL DIRECTOR: the director already picks varied patterns that fit the music (it tracks what played tonight).
- gens may be [] : the cue then only sets WHEN (at), and optionally palette/xf/trans/blend, and the director picks the pattern.
  Use that for ordinary changes. Name gens only when a specific look matters (a recurring chorus motif, a lyric image, a showpiece).
- When you do name gens, keep the night varied: avoid the 'Played tonight' list unless it is the song's recurring motif, and
  consider the 'Fresh' options first.
- Moments (room_orbs, room_sweep, shape_stream, room_swarm, ...) are room-wide overlays the client wants RARE: save them for the
  song's one or two biggest peaks, usually leave moment "". Patterns are the main show.
- LESS IS MORE: the local director already changes scenes on the beat at musical changes. Queue at most 1-2 cues per call,
  only for the moments that matter (chorus/drop entries, breakdowns, the song's peaks). Return an empty cue list when the
  director is doing fine. Do not keep replacing your own queued cues."""

BANNED = re.compile(r"\buniform\b|#version|\bvoid\s+main\s*\(|\btexture\s*\(|discard", re.I)


def static_check(src: str) -> str | None:
    if len(src) > 12000:
        return "too long"
    if BANNED.search(src.replace("textureLod", "")):
        return "uses a forbidden construct (uniform/#version/main/texture/discard)"
    if "vec3 gen(" not in src:
        return "missing vec3 gen(vec2 p)"
    for m in re.finditer(r"for\s*\(\s*int\s+\w+\s*=\s*0\s*;\s*\w+\s*<\s*(\d+)", src):
        if int(m.group(1)) > 96:
            return f"loop bound {m.group(1)} too large"
    return None


def summarize(ctx: dict) -> str:
    if not ctx:
        return "No context yet."
    d = ctx.get("desc") or {}
    tags = ", ".join(f"{t.get('tag')} {t.get('score', 0):.2f}" for t in (ctx.get("tags") or [])[:4])
    if ctx.get("silent") or (ctx.get("quiet") or 0) > 1.5:
        return f"NO MUSIC PLAYING (silent for {ctx.get('quiet', 0):.0f}s) - the show is dark; do not plan scenes, wait for music."
    if ctx.get("demo"):
        return "NO REAL MUSIC (demo beat only) - do not plan."
    th = (ctx.get("voice") or {}).get("themes") or {}
    themes = ", ".join(k for k, v in sorted(th.items(), key=lambda kv: -kv[1])[:3] if v > 0.3)
    e = ctx.get("energy", 0) or 0
    bpm_txt = f"{ctx.get('bpm', 0):.0f} BPM" if e >= 0.06 else "tempo unknown (no beat)"
    return (f"{bpm_txt}, flavor {ctx.get('flavor') if e >= 0.06 else 'n/a'}, energy {e:.2f}, build {ctx.get('build', 0):.2f}, "
            f"breakdown {ctx.get('breakdown')}, show {ctx.get('show')}, {ctx.get('nightMinutes', 0):.0f} min into the night. "
            f"Descriptors: " + ", ".join(f"{k} {v:.2f}" for k, v in d.items() if isinstance(v, (int, float)))
            + (f". Style tags: {tags}" if tags else "") + (f". Vocal themes: {themes}" if themes else "")
            + ". Recently shown: " + "; ".join((ctx.get("recent") or [])[-6:]))


class Live:
    def __init__(self, a):
        self.a = a
        # live patterns are shown without an art-director pass, so the stronger model writes them;
        # direction/conducting stays on the cheap model. mode "test" cannot touch the party reserve.
        self.fac = Factory(key_slot=a.key, budget_usd=GLOBAL_CAP_USD, mode=a.mode, writer_model=a.writer)
        self.clients: set = set()
        self.ctx: dict = {}
        self.last_gen = 0.0
        self.last_dir = 0.0
        self.busy_gen = False
        self.busy_dir = False
        self.busy_cond = False
        self.last_cond = 0.0
        self.catalog: dict = {}
        self.cue_hist: deque = deque(maxlen=10)
        self.cue_n = 0
        self.song: dict | None = None          # current song profile
        self.song_key = None
        self.song_cache = songs.load_cache()
        self.pos_acc = 0.0; self.pos_start = None   # playing-time clock of the current song (paused while Spotify is paused)
        self.lyrics = None; self.plan = None; self.sec_idx = -1
        self.ctx_t = 0.0                       # when the last context arrived
        self.enabled = True
        self.dirs: deque = deque(maxlen=6)
        self.hour_window: deque = deque()          # (t, usd) for the per-hour cap
        self.avoid = set(existing_names())
        LIVE_DIR.mkdir(exist_ok=True)

    # ---- spend helpers
    def hour_spend(self) -> float:
        now = time.time()
        while self.hour_window and now - self.hour_window[0][0] > 3600:
            self.hour_window.popleft()
        return sum(u for _, u in self.hour_window)

    def can_spend(self) -> bool:
        return (not self.fac.over_budget()) and self.hour_spend() < self.a.hour_cap

    async def _run(self, fn, *args):
        before = self.fac.ledger.usd
        try:
            return await asyncio.to_thread(fn, *args)
        finally:
            self.hour_window.append((time.time(), self.fac.ledger.usd - before))

    def log(self, rec):
        rec["t"] = time.strftime("%H:%M:%S")
        with LOG.open("a", encoding="utf-8") as f:
            f.write(json.dumps(rec) + "\n")

    async def send_all(self, msg):
        data = json.dumps(msg)
        for ws in list(self.clients):
            try:
                await ws.send(data)
            except Exception:
                self.clients.discard(ws)

    def status(self):
        spent = global_spent()
        return {"type": "status", "enabled": self.enabled and self.can_spend(), "spent_usd": round(spent, 4),
                "cap_usd": GLOBAL_CAP_USD, "remaining_usd": round(GLOBAL_CAP_USD - spent, 4), "model": MODEL,
                "hour_usd": round(self.hour_spend(), 4)}

    # ---- the two jobs
    async def make_generator(self, reason: str):
        if self.busy_gen or not self.can_spend():
            return
        self.busy_gen = True
        try:
            moment = summarize(self.ctx)
            fl = self.ctx.get("flavor") or "both"
            concept = (f"Design a brand-new generator for THIS moment of the night ({reason}). Music right now: {moment}. "
                       f"It should feel made for this exact moment, contrast with what was recently shown, and be a showpiece.")
            extra = ""
            for attempt in range(2):
                cand = await self._run(self.fac.write, concept, fl, sorted(self.avoid), extra)
                problem = static_check(cand.get("src", ""))
                if not problem:
                    break
                extra = f"A previous attempt was rejected: {problem}. Avoid that."
            else:
                self.log({"stage": "gen_reject", "problem": problem}); return
            name = re.sub(r"[^A-Z0-9]", "", cand["name"].upper())[:10] or "LIVE"
            while name in self.avoid:
                name = name[:9] + str(int(time.time()) % 10)
            cand["name"] = name
            self.avoid.add(name)
            gen = {
                "name": name, "style": cand["style"], "energy": cand["energy"], "cost": cand["cost"], "prim": 1.0,
                "sec": 0.0 if cand["cost"] >= 3 else 0.8, "xf": (cand["xf"] + [0] * 7)[:7], "fb": cand["fb"], "zoom": cand["zoom"],
                "orient": cand["orient"], "flv": cand["flavor"], "aff": (cand["aff"] + [0.5] * 8)[:8], "live": True,
                "concept": cand["concept"], "src": cand["src"],
            }
            (LIVE_DIR / f"{name}.json").write_text(json.dumps(cand, indent=1), encoding="utf-8")
            self.log({"stage": "gen_sent", "name": name, "concept": cand["concept"], "usd_total": round(global_spent(), 4)})
            await self.send_all({"type": "generator", "gen": gen})
        except Exception as e:
            self.log({"stage": "gen_error", "error": str(e)[:300]})
        finally:
            self.last_gen = time.time()
            self.busy_gen = False

    # ---- song recognition (Spotify window title) -> one cached Claude song profile per song
    async def song_watch(self):
        while True:
            await asyncio.sleep(3)
            try:
                np = await asyncio.to_thread(songs.spotify_now_playing)
            except Exception:
                np = None
            now = time.time()
            if not np:                                   # paused / stopped: freeze the song clock
                if self.pos_start is not None:
                    self.pos_acc += now - self.pos_start; self.pos_start = None
                continue
            sid = songs.song_id(*np)
            if sid == self.song_key:
                if self.pos_start is None:
                    self.pos_start = now                 # resumed
                continue
            self.song_key = sid
            self.pos_acc, self.pos_start = 1.5, now      # title changes are seen within ~3 s of the song starting
            self.lyrics = None; self.plan = None; self.sec_idx = -1
            await self.send_all({"type": "plan_clear"})
            prof = self.song_cache.get(sid)
            if not prof and self.can_spend():
                try:
                    desc = summarize(self.ctx) if self.ctx else "no audio analysis yet"
                    out = await self._run(self.fac._call, f"Artist: {np[0]}\nTitle: {np[1]}\nLive audio: {desc}",
                                          songs.SONG_SCHEMA, 1500, [{"type": "text", "text": songs.SONG_RULES}])
                    out["palette"] = songs.clean_palette(out.get("palette", []))
                    out["palettes"] = {k: songs.clean_palette(v) for k, v in (out.get("palettes") or {}).items()}
                    prof = {"artist": np[0], "title": np[1], **out}
                    self.song_cache[sid] = prof
                    songs.save_cache(self.song_cache)
                except Exception as e:
                    self.log({"stage": "song_error", "error": str(e)[:200]}); continue
            if not prof:
                continue
            self.song = {"id": sid, **prof}
            asyncio.create_task(self.plan_song(sid, prof))
            self.log({"stage": "song", "title": prof["title"], "artist": prof["artist"], "mood": prof.get("mood"), "palette": prof.get("palette")})
            await self.send_all({"type": "song", "id": sid, "title": prof["title"], "artist": prof["artist"],
                                 "palette": prof["palette"], "palettes": prof.get("palettes", {}), "mood": prof.get("mood", ""), "flavor": prof.get("flavor", ""),
                                 "energy": prof.get("energy", .5)})
            # re-plan with the new song in mind
            if self.a.conduct_every > 0:
                asyncio.create_task(self.conduct("new song"))

    # ---- lyrics + per-song section plan (server side only; never sent to the browser or displayed)
    def song_pos(self) -> float | None:
        if self.song_key is None:
            return None
        return self.pos_acc + (time.time() - self.pos_start if self.pos_start is not None else 0.0)

    async def plan_song(self, sid, prof):
        cached = self.song_cache.get(sid) or {}
        ly = cached.get("lyrics")
        if ly is None:
            ly = await asyncio.to_thread(songs.fetch_lyrics, prof["artist"], prof["title"]) or {}
            if sid in self.song_cache:
                self.song_cache[sid]["lyrics"] = ly; songs.save_cache(self.song_cache)
        if sid != self.song_key:
            return
        self.lyrics = ly
        plan = cached.get("plan")
        if plan and "moments" not in plan:
            plan = None                                   # older plan format: redo with pattern suggestions + moments
        names = [g.get("name") for g in (self.catalog or {}).get("gens", []) if g.get("name") and not g.get("text")]
        if not plan and self.can_spend():
            try:
                dur = ly.get("duration") or "unknown"
                msg = (f"Song: {prof['artist']} - {prof['title']} (duration {dur} s)\n"
                       f"Profile: mood {prof.get('mood')}; themes {', '.join(prof.get('themes', []))}; "
                       f"Catalog (choose gens only from these): {', '.join(names)}" + chr(10) +
                       f"arc: {prof.get('structure')}\nLyrics:\n{songs.lyrics_for_prompt(ly)}")
                plan = await self._run(self.fac._call, msg, songs.PLAN_SCHEMA, 8000, [{"type": "text", "text": songs.PLAN_RULES}], WRITER_MODEL)   # once per song: accuracy matters (Sonnet)
                if sid in self.song_cache:
                    self.song_cache[sid]["plan"] = plan; songs.save_cache(self.song_cache)
            except Exception as e:
                self.log({"stage": "plan_error", "error": str(e)[:200]}); plan = None
        if sid != self.song_key:
            return
        if plan:
            ok = set(names)
            for x in plan.get("sections", []):
                x["gens"] = [g for g in x.get("gens", []) if g in ok][:5]
        self.plan = plan
        if plan:
            await self.send_all({"type": "plan", "id": sid, "sections": plan.get("sections", []), "moments": plan.get("moments", []),
                                 "big_moments": plan.get("big_moments", [])})
            await self.send_songpos()
        self.log({"stage": "song_plan", "title": prof["title"], "lyrics": len((ly or {}).get("synced") or []),
                  "sections": [(round(x["start"]), x["label"]) for x in (plan or {}).get("sections", [])],
                  "moments": [(round(m["t"]), m["kind"]) for m in (plan or {}).get("moments", [])]})

    def _section_at(self, t):
        secs = (self.plan or {}).get("sections") or []
        for i, x in enumerate(secs):
            if x["start"] <= t < x["end"]:
                return i, x
        return -1, None

    async def send_songpos(self):
        pos = self.song_pos()
        if pos is not None:
            await self.send_all({"type": "songpos", "id": self.song_key, "pos": round(pos, 2), "playing": self.pos_start is not None})

    async def section_watch(self):
        """Keep the visualizer's song clock in sync; the local director executes the plan on the music's grid."""
        last_playing = None
        while True:
            await asyncio.sleep(2)
            playing = self.pos_start is not None
            if self.plan and (playing or playing != last_playing):
                await self.send_songpos()
            last_playing = playing

    def lyrics_context(self) -> str:
        pos = self.song_pos()
        if pos is None or not (self.plan or self.lyrics):
            return ""
        bpm = (self.ctx or {}).get("bpm") or 120
        fmt = lambda t: f"{int(t // 60)}:{int(t % 60):02d}"
        out = [f"SONG POSITION: {fmt(pos)}" + (" (paused)" if self.pos_start is None else "") + f"  (1 bar = {240 / bpm:.1f} s at {bpm:.0f} BPM)"]
        if self.plan:
            secs = self.plan.get("sections") or []
            out.append("SECTION PLAN: " + "; ".join(f"{fmt(x['start'])}-{fmt(x['end'])} {x['label']} e{x['energy']:.1f} [{', '.join(x['themes'][:3])}] {x['visual']}" for x in secs))
            i, x = self._section_at(pos)
            if x:
                out.append(f"NOW IN: {x['label']} ({fmt(x['start'])}-{fmt(x['end'])}), mood {x['mood']}")
            nxt = next((y for y in secs if y["start"] > pos), None)
            if nxt:
                dt = nxt["start"] - pos
                out.append(f"NEXT: {nxt['label']} at {fmt(nxt['start'])} = in {dt:.0f} s = about {dt * bpm / 240:.0f} bars -> use at: after_bars:N to land on it")
            bm = [m for m in self.plan.get("big_moments") or [] if pos - 2 < m["t"] < pos + 60]
            if bm:
                out.append("BIG MOMENTS SOON: " + "; ".join(f"{fmt(m['t'])} (in {(m['t'] - pos) * bpm / 240:.0f} bars) {m['why']}" for m in bm))
        syn = (self.lyrics or {}).get("synced") or []
        if syn:
            near = [(t, l) for t, l in syn if pos - 12 <= t <= pos + 25 and l]
            if near:
                out.append("LYRICS AROUND NOW (operator-only, never display): " + " / ".join(f"[{fmt(t)}] {l}" for t, l in near[:8]))
        return "\n".join(out) + "\n"

    # ---- conductor: Claude queues beat-scheduled cues from the catalog
    def _catalog_system(self):
        cat = self.catalog or {}
        gens = [g for g in cat.get("gens", []) if not g.get("text")]
        def flv(g):
            f = g.get("flv") or {}
            return max(f, key=f.get) if f else "?"
        lines = [f"{g['name']}|{g.get('style', '')}|e{float(g.get('energy', .5)):.1f}|{flv(g)}"
                 + ("|world" if g.get("world") else "") + ("|drawing" if g.get("strokes") else "")
                 + ("|monster" if g.get("monster") else "") + ("|showpiece" if g.get("showpiece") else "")
                 + ("|claude" if g.get("live") or g.get("factory") else "") for g in gens]
        txt = (CONDUCT_RULES + "\n\nCATALOG generators (name|style|energy|best flavor|flags):\n" + "\n".join(lines)
               + "\nxfs: " + ", ".join(cat.get("xfs", [])) + "\npalettes: " + ", ".join(cat.get("palettes", []))
               + "\ntransitions: " + ", ".join(cat.get("transitions", [])) + "\nblends: " + ", ".join(cat.get("blends", []))
               + "\nMOMENTS available: " + (", ".join(cat.get("moments", [])) or "(none)"))
        return [{"type": "text", "text": txt, "cache_control": {"type": "ephemeral"}}], [g["name"] for g in gens]

    def music_playing(self) -> bool:
        c = self.ctx or {}
        if c.get("silent") or c.get("demo") or (c.get("quiet") or 0) > 1.5:
            return False
        e = c.get("energy")
        if isinstance(e, (int, float)) and e < 0.06:
            return False
        # stale context (visualizer gone / not sending) = nothing to conduct
        return time.time() - self.ctx_t < 90

    async def conduct(self, reason: str = "scheduled"):
        if self.busy_cond or not self.can_spend() or not self.ctx or not self.catalog:
            return
        if reason != "manual" and not self.music_playing():
            self.last_cond = time.time()          # check again next interval
            return
        self.busy_cond = True
        try:
            system, names = self._catalog_system()
            schema = {"type": "object", "properties": {
                "replace": {"type": "boolean"}, "note": {"type": "string"},
                "cues": {"type": "array", "items": {"type": "object", "properties": {
                    "at": {"type": "string"},
                    "gens": {"type": "array", "items": {"type": "string", "enum": names}},
                    "moment": {"type": "string", "enum": [""] + list((self.catalog or {}).get("moments", []))},
                    "xf": {"type": "string"}, "palette": {"type": "string"}, "trans": {"type": "string"},
                    "blend": {"type": "string"}, "hold_bars": {"type": "integer"}, "note": {"type": "string"}},
                    "required": ["at", "gens", "moment", "xf", "palette", "trans", "blend", "hold_bars", "note"], "additionalProperties": False}}},
                "required": ["replace", "note", "cues"], "additionalProperties": False}
            hist = "\n".join(json.dumps(c) for c in self.cue_hist)
            sp = self.song or {}
            song_txt = (f"SONG PLAYING: '{sp.get('title')}' by {sp.get('artist')} (recognised: {sp.get('known')}). Mood: {sp.get('mood')}. "
                        f"Themes: {', '.join(sp.get('themes', []))}. Arc: {sp.get('structure')}. Fitting motifs: {', '.join(sp.get('pattern_ideas', []))}. "
                        f"Its custom palette is available as 'SONG' - prefer it for most cues during this song.\n") if sp else ""
            content = (song_txt + self.lyrics_context() + f"NOW ({reason}): {summarize(self.ctx)}\nOn screen: {json.dumps(self.ctx.get('scene'))}\n"
                       f"Beats to next phrase: {self.ctx.get('beatsToPhrase')}, seconds since last drop: {self.ctx.get('secondsSinceDrop')}\n"
                       f"Cues still queued: {json.dumps(self.ctx.get('cues'))}\n"
                       f"Played tonight (most first): {', '.join(self.ctx.get('played') or []) or '-'}\n"
                       f"Fresh, not yet played (fit this flavor): {', '.join(self.ctx.get('fresh') or []) or '-'}\n"
                       f"Last moments (seconds ago): {json.dumps(self.ctx.get('lastMoments') or {})}\n"
                       f"Your recent cues (oldest first):\n{hist or '(none)'}")
            out = await self._run(self.fac._call, content, schema, 3000, system)
            self.log({"stage": "conduct_view", "reason": reason, "saw": content[:900], "decided": out.get("note"), "n_cues": len(out.get("cues", []))})
            cues = []
            for i, c in enumerate(out.get("cues", [])[:3]):
                at = str(c.get("at", "next_phrase"))
                if not (at in ("next_phrase", "next_drop", "next_breakdown") or re.fullmatch(r"after_bars:\d{1,2}", at)):
                    at = "next_phrase"
                scene = {"gens": [g for g in c.get("gens", []) if g in names][:2]}
                for k in ("xf", "palette", "trans", "blend"):
                    if c.get(k):
                        scene[k] = c[k]
                moment = c.get("moment") or ""
                if moment not in (self.catalog or {}).get("moments", []):
                    moment = ""
                # gens may be empty: the cue then sets timing/colour/transition and the local director picks the pattern
                # holds freeze the director's own evolution - keep them short and only for pre-drop tension
                hold = int(max(0, min(8, c.get("hold_bars", 0))))
                if at != "next_drop" and not (self.ctx.get("build", 0) > .4):
                    hold = 0
                self.cue_n += 1
                cue = {"id": f"c{self.cue_n}", "at": at, "hold_bars": hold, "note": c.get("note", "")}
                cue["scene"] = scene
                if moment:
                    cue["moment"] = moment
                cues.append(cue)
                self.cue_hist.append({"at": at, "gens": scene["gens"], "moment": moment})
            if cues:
                self.log({"stage": "cues", "reason": reason, "note": out.get("note"), "cues": cues, "usd_total": round(global_spent(), 4)})
                await self.send_all({"type": "cues", "replace": bool(out.get("replace")), "cues": cues, "note": out.get("note", "")})
        except Exception as e:
            self.log({"stage": "conduct_error", "error": str(e)[:300]})
        finally:
            self.last_cond = time.time()
            self.busy_cond = False

    async def make_direction(self):
        if self.busy_dir or not self.can_spend() or not self.ctx:
            return
        self.busy_dir = True
        try:
            hist = "\n".join(json.dumps(d) for d in self.dirs)
            content = f"CONTEXT: {summarize(self.ctx)}\nYOUR RECENT DIRECTIONS (oldest first):\n{hist or '(none)'}"
            d = await self._run(self.fac._call, content, DIR_SCHEMA, 2000, [{"type": "text", "text": DIRECTION_RULES}])
            d["ttl_bars"] = int(max(8, min(64, d.get("ttl_bars", 16))))
            d["energy_bias"] = float(max(-1, min(1, d.get("energy_bias", 0))))
            self.dirs.append(d)
            self.log({"stage": "direction", **d})
            await self.send_all({"type": "direction", **d})
        except Exception as e:
            self.log({"stage": "dir_error", "error": str(e)[:300]})
        finally:
            self.last_dir = time.time()
            self.busy_dir = False

    # ---- loops
    async def ticker(self):
        while True:
            await asyncio.sleep(5)
            if not self.clients or not self.enabled:
                continue
            now = time.time()
            if self.a.gen_every > 0 and now - self.last_gen >= self.a.gen_every and self.ctx:
                asyncio.create_task(self.make_generator("scheduled"))
            if self.a.dir_every > 0 and now - self.last_dir >= self.a.dir_every:
                asyncio.create_task(self.make_direction())
            if self.a.conduct_every > 0 and not self.plan and now - self.last_cond >= self.a.conduct_every:
                asyncio.create_task(self.conduct("scheduled"))
            if int(now) % 15 < 5:
                await self.send_all(self.status())

    async def handler(self, ws):
        self.clients.add(ws)
        try:
            await ws.send(json.dumps(self.status()))
            if self.song:
                s = self.song
                await ws.send(json.dumps({"type": "song", "id": s["id"], "title": s["title"], "artist": s["artist"], "palette": s["palette"], "palettes": s.get("palettes", {}),
                                          "mood": s.get("mood", ""), "flavor": s.get("flavor", ""), "energy": s.get("energy", .5)}))
            if self.plan and self.song:              # a page (re)loaded mid-song gets the current plan + song clock
                await ws.send(json.dumps({"type": "plan", "id": self.song["id"], "sections": self.plan.get("sections", []),
                                          "moments": self.plan.get("moments", []), "big_moments": self.plan.get("big_moments", [])}))
                pos = self.song_pos()
                if pos is not None:
                    await ws.send(json.dumps({"type": "songpos", "id": self.song_key, "pos": round(pos, 2), "playing": self.pos_start is not None}))
            async for raw in ws:
                try:
                    m = json.loads(raw)
                except ValueError:
                    continue
                t = m.get("type")
                if t == "plan_event":
                    self.log({"stage": "plan_event", **{k: v for k, v in m.items() if k != "type"}})
                    continue
                if t == "context":
                    if m.get("lag"):
                        self.log({"stage": "lag", "frames": m["lag"][:60]})
                    prev = self.ctx
                    self.ctx = m
                    self.ctx_t = time.time()
                    # react quickly to musical turning points (still rate-limited)
                    if (self.a.conduct_every > 0 and not self.plan and prev and time.time() - self.last_cond > 12 and
                            ((m.get("build", 0) > .4 and prev.get("build", 0) <= .4) or (m.get("breakdown") and not prev.get("breakdown")))):
                        asyncio.create_task(self.conduct("build" if m.get("build", 0) > .4 else "breakdown"))
                elif t == "catalog":
                    self.catalog = m
                elif t == "cue_done":
                    self.log({"stage": "cue_done", "id": m.get("id"), "ok": m.get("ok"), "reason": m.get("reason")})
                elif t == "conduct_request":
                    asyncio.create_task(self.conduct("manual"))
                elif t == "gen_request":
                    if time.time() - self.last_gen > self.a.min_gap:
                        asyncio.create_task(self.make_generator(m.get("reason", "manual")))
                elif t == "gen_result":
                    self.log({"stage": "gen_result", "name": m.get("name"), "ok": m.get("ok"), "reason": m.get("reason")})
                elif t == "enable":
                    self.enabled = bool(m.get("value", True))
                    await self.send_all(self.status())
        finally:
            self.clients.discard(ws)


async def main_async(a):
    live = Live(a)
    print(f"Claude VJ live server on ws://localhost:{a.port}  model {MODEL}  spent so far ${global_spent():.4f} of ${GLOBAL_CAP_USD:.2f}"
          f"  (hour cap ${a.hour_cap:.2f}, new generator every {a.gen_every}s, direction every {a.dir_every}s)", flush=True)
    async with websockets.serve(live.handler, "127.0.0.1", a.port, max_size=2 ** 20):
        if not a.no_songs:
            asyncio.create_task(live.song_watch())
            asyncio.create_task(live.section_watch())
        await live.ticker()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8769)
    ap.add_argument("--key", type=int, default=1, choices=[1, 2])
    ap.add_argument("--gen-every", type=float, default=0.0, help="seconds between live generators (0 = only on request)")
    ap.add_argument("--dir-every", type=float, default=0.0, help="seconds between legacy direction updates (0 = off; the conductor replaces it)")
    ap.add_argument("--min-gap", type=float, default=45.0, help="min seconds between manual generator requests")
    ap.add_argument("--hour-cap", type=float, default=1.00, help="max USD per rolling hour")
    ap.add_argument("--mode", default="party", choices=["party", "test"], help="'test' never spends the party reserve")
    ap.add_argument("--no-songs", action="store_true", help="disable Spotify song recognition")
    ap.add_argument("--conduct-every", type=float, default=30.0, help="seconds between conductor plans (0 = off); also on builds/breakdowns")
    ap.add_argument("--writer", default=WRITER_MODEL, help="model that writes live generators")
    asyncio.run(main_async(ap.parse_args()))


if __name__ == "__main__":
    main()

