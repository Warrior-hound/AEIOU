"""ONE pattern by Claude Opus 5.5, written for the song that is playing right now.

  .venv\\Scripts\\python opus_one.py [--song "Artist - Title"] [--listen 20] [--revisions 2] [--budget 1.5]

1. Reads the song from the Spotify window title (or --song) and listens to the reactor (ws://localhost:8766)
   for --listen seconds: tempo, energy curve, bands, acid, flavor, structure states, CLAP tags.
   Aborts before any API call if no music is playing.
2. Opus writes a generator (a seeded "genome" family) for that song + measured data.
3. It is rendered on the GPU with 3 different genes (rest/kick/drop rows each); Opus SEES its renders plus
   the automatic gate results and revises (up to --revisions times).
4. The final pattern is saved to factory/opus/NAME.json and js/gen_opus.js (loaded by index.html),
   so it joins the show after a page reload. Spend is recorded in spend.json (mode "test").
"""
import argparse
import asyncio
import base64
import json
import statistics
import sys
import time
from pathlib import Path

import anthropic
import websockets

from core import GEN_SCHEMA, ROOT, Ledger, build_system, existing_names, global_spent, GLOBAL_CAP_USD, PARTY_RESERVE_USD, to_js_entry
from keys import load_key
from run_factory import Renderer, auto_gate, metrics
import songs

HERE = Path(__file__).resolve().parent
OUT = HERE / "opus"
OUTJS = ROOT / "js" / "gen_opus.js"
MODEL = "claude-opus-5-5"
GENES = (0.37, 0.71, 0.13)

GENOME = """
GENOME (required): this pattern is a FAMILY, not a single picture. The uniform `u_gene` (0..1) is fixed for one appearance
and new every time the director picks the pattern. Decode it with hashes into >= 4 independent discrete/continuous axes
(e.g. symmetry order, motif type, density, motion mode, line vs dotted vs filled, layer count, palette mapping) so that
different genes look like clearly different cousins - not just a tint or a speed change. Use u_seed only for smooth phase
offsets, never for floor()/step() choices (it drifts slowly). Discrete choices come only from u_gene.
"""


async def listen(secs: float) -> dict:
    frames, events, tags, desc = [], [], None, None
    async with websockets.connect("ws://localhost:8766", max_size=2 ** 22) as ws:
        t_end = time.time() + secs
        while time.time() < t_end:
            try:
                m = json.loads(await asyncio.wait_for(ws.recv(), timeout=1.0))
            except asyncio.TimeoutError:
                continue
            t = m.get("type")
            if t == "frame":
                frames.append(m)
            elif t == "tags":
                tags = m
            elif t == "descriptors":
                desc = m
            elif t in ("kick", "snare", "hat", "drop", "build_start", "breakdown", "change", "lift", "silence", "track_change"):
                events.append(t)
    if not frames:
        return {"ok": False, "why": "no frames from the reactor"}
    f = frames[::5]                                  # 20 Hz is plenty

    def stat(k):
        v = [float(x.get(k) or 0) for x in f]
        return {"mean": round(statistics.fmean(v), 2), "max": round(max(v), 2)}
    bpms = [x["bpm"] for x in f if x.get("bpm")]
    states = {}
    for x in f:
        states[x.get("state", "?")] = states.get(x.get("state", "?"), 0) + 1
    energy = statistics.fmean(float(x.get("energy") or 0) for x in f)
    silent = sum(1 for x in f if x.get("silence")) > len(f) * 0.5
    spec = [round(statistics.fmean(x["spectrum"][i] for x in f if x.get("spectrum")), 2) for i in range(0, 48, 4)] if f[0].get("spectrum") else []
    ev = {k: events.count(k) for k in set(events)}
    out = {
        "ok": (not silent) and energy > 0.06 and bool(bpms),
        "seconds": secs, "bpm": round(statistics.median(bpms), 1) if bpms else 0,
        "energy": stat("energy"), "level": stat("level"), "sub": stat("sub"), "bass": stat("bass"), "lowmid": stat("lowmid"),
        "mid": stat("mid"), "high": stat("high"), "brightness": stat("brightness"), "centroid": stat("centroid"),
        "acid": stat("acid"), "build": stat("build"), "novelty": stat("novelty"),
        "flavor": f[-1].get("flavor"), "flavor_conf": round(float(f[-1].get("flavor_conf") or 0), 2),
        "states_share": {k: round(v / len(f), 2) for k, v in states.items()},
        "events_per_10s": {k: round(v * 10 / secs, 1) for k, v in ev.items()},
        "spectrum_12band_30Hz_to_16kHz": spec,
    }
    if tags:
        out["clap_tags"] = {k: v for k, v in tags.items() if k not in ("type", "ts", "t")}
    if desc:
        out["descriptors"] = {k: v for k, v in desc.items() if k not in ("type", "ts", "t")}
    if not out["ok"]:
        out["why"] = "silence / no tempo lock / too quiet"
    return out


def render_genes(rnd: Renderer, cand: dict, tag: str):
    """Render 3 genes; return (image blocks, report text, first render result)."""
    blocks, lines, first = [], [], None
    for g in GENES:
        png = OUT / f"_{cand['name']}_{tag}_g{int(g * 100)}.png"
        r = rnd.render(f"#define u_gene {g}\n" + cand["src"], png)
        first = first or r
        gate = auto_gate(r)
        if not r.get("ok"):
            return [], f"COMPILE ERROR (gene {g}):\n{gate}", r
        lines.append(f"gene {g}: gate={'PASS' if not gate else gate} metrics={json.dumps(metrics(r))}")
        blocks.append({"type": "text", "text": f"Render, u_gene={g}: rows top->bottom = rest, kick hit, drop. Full 32:9 wall."})
        blocks.append({"type": "image", "source": {"type": "base64", "media_type": "image/png",
                                                   "data": base64.standard_b64encode(png.read_bytes()).decode()}})
    return blocks, "\n".join(lines), first


def build_js():
    items = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(OUT.glob("*.json"))]
    body = ",\n".join(to_js_entry(c).replace('"factory": true', '"opus": true') for c in items)
    OUTJS.write_text(
        "// aeiou visualizer - patterns written by Claude Opus 5.5 for a specific song (factory/opus_one.py).\n"
        "// Regenerated by opus_one.py - edit factory/opus/*.json instead.\n"
        "window.AEIOU = window.AEIOU || {};\n(function(){\nconst NEW = [\n" + body + "\n];\n"
        "NEW.forEach(g => { if(!AEIOU.GENS.some(x => x.name === g.name)){ if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff; AEIOU.GENS.push(g); } });\n})();\n",
        encoding="utf-8")
    return len(items)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--song", default="", help='"Artist - Title" (default: the Spotify window title)')
    ap.add_argument("--listen", type=float, default=20.0)
    ap.add_argument("--revisions", type=int, default=2)
    ap.add_argument("--budget", type=float, default=1.5, help="hard $ cap for this run")
    ap.add_argument("--effort", default="medium")
    ap.add_argument("--key", type=int, default=1)
    a = ap.parse_args()

    if a.song:
        artist, _, title = a.song.partition(" - ")
    else:
        sp = songs.spotify_now_playing()
        if not sp:
            print("No song in the Spotify window title (paused?). Play a song or pass --song \"Artist - Title\".")
            return 1
        artist, title = sp
    print(f"song: {artist} - {title}")
    if global_spent() + a.budget > GLOBAL_CAP_USD - PARTY_RESERVE_USD:
        print(f"Global spend ${global_spent():.2f} + this run ${a.budget:.2f} would eat into the party reserve. Aborting.")
        return 1

    print(f"listening to the reactor for {a.listen:.0f}s ...")
    try:
        music = asyncio.run(listen(a.listen))
    except OSError as e:
        print(f"Reactor not reachable on ws://localhost:8766 ({e}). Start it first.")
        return 1
    print(json.dumps(music, indent=1)[:1500])
    if not music["ok"]:
        print(f"Not writing: {music.get('why')}. (No money spent.)")
        return 1

    OUT.mkdir(exist_ok=True)
    cached = songs.load_cache().get(songs.song_id(artist, title))
    client = anthropic.Anthropic(api_key=load_key(a.key), max_retries=3, timeout=900.0)
    ledger = Ledger(mode="test")
    system = [{"type": "text", "text": build_system(), "cache_control": {"type": "ephemeral"}}]
    avoid = existing_names()

    first_msg = (
        f"Write ONE new generator made specifically for the song playing right now at the party:\n"
        f"SONG: {artist} - {title}\n"
        "Use everything you know about this track and artist (genre, era, mood, structure, sound design, lyrics themes, artwork, "
        "the feeling on a dancefloor) AND the live measurements below (taken from the actual audio just now) to design a visual "
        "that feels like THIS song - something a fan would recognise as its visual twin. Be bold and original; this is the one "
        "showcase piece. Still obey every house rule (neon on black, crisp, smooth curves, no text, reacts to the music, cheap).\n"
        f"LIVE MEASUREMENTS ({music['seconds']:.0f} s of audio):\n{json.dumps(music, indent=1)}\n"
        + (f"Earlier song profile (palette family etc.): {json.dumps(cached)[:1200]}\n" if cached else "")
        + GENOME
        + f"\nExisting names (do not reuse): {', '.join(avoid)}\n"
        "In `concept`, say in one sentence how the visual connects to the song."
    )
    messages = [{"role": "user", "content": first_msg}]
    rnd = Renderer()
    cand, last_report = None, ""
    try:
        for turn in range(a.revisions + 1):
            if ledger.usd >= a.budget:
                print("run budget reached; keeping the last version"); break
            t0 = time.time()
            with client.beta.messages.stream(
                model=MODEL, max_tokens=48000, system=system, messages=messages,
                output_config={"effort": a.effort, "format": {"type": "json_schema", "schema": GEN_SCHEMA}},
                betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            ) as s:
                r = s.get_final_message()
            ledger.add(r.usage, getattr(r, "model", MODEL) or MODEL)
            print(f"turn {turn}: {time.time() - t0:.0f}s, model {r.model}, stop {r.stop_reason}, run ${ledger.usd:.3f}, total ${global_spent():.2f}")
            if r.stop_reason in ("refusal", "max_tokens"):
                print("stopped:", r.stop_reason); break
            txt = next((b.text for b in r.content if b.type == "text"), "")
            new = json.loads(txt)
            new["name"] = "".join(ch for ch in new["name"].upper() if ch.isalnum())[:12] or "OPUSGEN"
            if new["name"] in avoid:
                new["name"] = (new["name"][:10] + "OP")
            messages.append({"role": "assistant", "content": r.content})
            blocks, report, first = render_genes(rnd, new, f"t{turn}")
            print(f"  {new['name']}: {new['concept']}\n  {report}")
            if not first.get("ok") and cand is None and turn == a.revisions:
                print("never compiled; nothing saved"); return 1
            if first.get("ok") and not any(("gate=PASS" not in ln) for ln in report.splitlines()):
                cand, last_report = new, report
            elif first.get("ok") and cand is None:
                cand, last_report = new, report        # keep something even if a gate complains
            if turn == a.revisions:
                break
            messages.append({"role": "user", "content": blocks + [{"type": "text", "text":
                "Here is your generator rendered on the real engine (RTX 5080, shared prelude) with 3 different genes.\n"
                f"Automatic checks:\n{report}\n"
                "Look hard, as the client's art director would: neon on black, crisp, smooth (no facets), fills the 32:9 wall well, "
                "clear composition, genes clearly different, visible but tasteful kick and drop reactions, and does it feel like the song? "
                "Then return the improved generator as the same JSON (keep the name). If it is already excellent, return it unchanged."}]})
    finally:
        rnd.close()

    if not cand:
        print("no usable version; nothing saved"); return 1
    cand["song"] = f"{artist} - {title}"
    (OUT / f"{cand['name']}.json").write_text(json.dumps(cand, indent=1), encoding="utf-8")
    n = build_js()
    print(f"\nSAVED {cand['name']} ({n} Opus patterns in js/gen_opus.js). Run cost ${ledger.usd:.3f}; global ${global_spent():.2f}.")
    print(f"renders: {OUT}\\_{cand['name']}_*.png\nfinal checks:\n{last_report}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
