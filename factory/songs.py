"""Song recognition for the Claude VJ.

1) Spotify desktop on this laptop: the window title is "Artist - Song" while playing (read locally via the Win32 API;
   no network, no Spotify account access).
2) Each new song gets a one-time Claude "song profile" (palette, mood, themes, structure hints), cached in songs.json.
"""
from __future__ import annotations

import ctypes
import ctypes.wintypes as wt
import hashlib
import json
from pathlib import Path

CACHE = Path(__file__).resolve().parent / "songs.json"

_user32 = ctypes.windll.user32
_kernel32 = ctypes.windll.kernel32
_EnumProc = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)


def _proc_name(pid: int) -> str:
    h = _kernel32.OpenProcess(0x1000, False, pid)          # PROCESS_QUERY_LIMITED_INFORMATION
    if not h:
        return ""
    try:
        buf = ctypes.create_unicode_buffer(520)
        n = wt.DWORD(520)
        if _kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(n)):
            return buf.value.rsplit("\\", 1)[-1].lower()
        return ""
    finally:
        _kernel32.CloseHandle(h)


def spotify_now_playing() -> tuple[str, str] | None:
    """Return (artist, title) if the Spotify desktop app is playing, else None."""
    found: list[str] = []

    def cb(hwnd, _):
        if not _user32.IsWindowVisible(hwnd):
            return True
        length = _user32.GetWindowTextLengthW(hwnd)
        if length <= 0:
            return True
        pid = wt.DWORD()
        _user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if _proc_name(pid.value) != "spotify.exe":
            return True
        buf = ctypes.create_unicode_buffer(length + 1)
        _user32.GetWindowTextW(hwnd, buf, length + 1)
        found.append(buf.value)
        return True

    _user32.EnumWindows(_EnumProc(cb), 0)
    for t in found:
        if " - " in t and not t.lower().startswith("spotify"):
            artist, title = t.split(" - ", 1)
            return artist.strip(), title.strip()
    return None


def song_id(artist: str, title: str) -> str:
    return hashlib.sha1(f"{artist.lower()}|{title.lower()}".encode()).hexdigest()[:12]


def load_cache() -> dict:
    try:
        return json.loads(CACHE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_cache(c: dict):
    CACHE.write_text(json.dumps(c, indent=1, ensure_ascii=False), encoding="utf-8")


SONG_RULES = """You design the visual identity for one song at a live projection show (neon-on-black visuals; psytrance/techno
party, but guests may play anything). Given the artist and title (and live audio descriptors), use what you know about the
song: its mood, lyrics' imagery, era, artwork, genre and structure. If you don't know it, infer from the name and the audio.
Return JSON: known (did you recognise the song), mood (2-5 words), themes (3-6 visual themes/imagery words, no text on screen),
palettes: a COLOUR FAMILY that evolves through the song - main (normal grooves), build (more tension/saturation), drop (the most
explosive version), breakdown (dreamy, darker), each exactly 3 vivid hex colours that read as neon on black (avoid near-white and
muddy greys; first = dominant), plus accents (2-3 extra pop colours for flashes/details). All must feel like ONE song's identity.
palette: the 3-4 most characteristic colours (summary of the family),
flavor ("psy"|"techno"|"peak"|"" best visual flavor), energy (0..1 overall), structure (one sentence on its arc: where the
big moments are, slow burner vs banger), pattern_ideas (3-6 short phrases of fitting visual motifs)."""

SONG_SCHEMA = {
    "type": "object",
    "properties": {
        "known": {"type": "boolean"}, "mood": {"type": "string"},
        "themes": {"type": "array", "items": {"type": "string"}},
        "palette": {"type": "array", "items": {"type": "string"}},
        "palettes": {"type": "object", "properties": {k: {"type": "array", "items": {"type": "string"}} for k in ("main", "build", "drop", "breakdown", "accents")},
                     "required": ["main", "build", "drop", "breakdown", "accents"], "additionalProperties": False},
        "flavor": {"type": "string", "enum": ["psy", "techno", "peak", ""]},
        "energy": {"type": "number"}, "structure": {"type": "string"},
        "pattern_ideas": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["known", "mood", "themes", "palette", "palettes", "flavor", "energy", "structure", "pattern_ideas"],
    "additionalProperties": False,
}


def clean_palette(p: list) -> list[str]:
    out = []
    for c in p:
        c = str(c).strip()
        if len(c) == 7 and c.startswith("#"):
            try:
                int(c[1:], 16)
                out.append(c.lower())
            except ValueError:
                pass
    return out[:4] or ["#ff2bd6", "#00e5ff", "#7cff3a"]


# ---------------------------------------------------------------- synced lyrics (LRCLIB, free/open) + per-song section plan
# Lyrics are used ONLY by the conductor (server side) to time and theme its cues. They are never sent to the browser
# and never displayed on the projectors.
import re
import urllib.parse
import urllib.request

LRCLIB = "https://lrclib.net/api"
UA = "aeiou-visualizer/1.0 (local projection VJ tool)"
_TS = re.compile(r"\[(\d+):(\d+(?:\.\d+)?)\]")


def _get(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return None


def _clean_title(t: str) -> str:
    t = re.sub(r"\s*[\(\[][^)\]]*(feat|ft\.|remaster|version|edit|mix|live)[^)\]]*[\)\]]", "", t, flags=re.I)
    t = re.sub(r"\s+-\s+.*(remaster|version|edit|mix|live|mono|stereo).*$", "", t, flags=re.I)
    return t.strip()


def parse_lrc(txt: str) -> list[tuple[float, str]]:
    out = []
    for line in (txt or "").splitlines():
        stamps = _TS.findall(line)
        text = _TS.sub("", line).strip()
        for m, s in stamps:
            out.append((round(int(m) * 60 + float(s), 2), text))
    return sorted(out)


def fetch_lyrics(artist: str, title: str) -> dict | None:
    """Return {synced: [(t, line)], plain, duration, instrumental} or None when nothing is found."""
    first_artist = re.split(r",|&| feat\.? | ft\.? ", artist, flags=re.I)[0].strip()
    rec = None
    for a, t in ((artist, title), (first_artist, _clean_title(title))):
        rec = _get(f"{LRCLIB}/get?" + urllib.parse.urlencode({"artist_name": a, "track_name": t}))
        if rec and (rec.get("syncedLyrics") or rec.get("plainLyrics") or rec.get("instrumental")):
            break
        rec = None
    if not rec:
        res = _get(f"{LRCLIB}/search?" + urllib.parse.urlencode({"q": f"{first_artist} {_clean_title(title)}"})) or []
        res = [r for r in res if isinstance(r, dict)]
        rec = next((r for r in res if r.get("syncedLyrics")), None) or next((r for r in res if r.get("plainLyrics")), None)
    if not rec:
        return None
    return {"synced": parse_lrc(rec.get("syncedLyrics") or ""), "plain": rec.get("plainLyrics") or "",
            "duration": rec.get("duration"), "instrumental": bool(rec.get("instrumental"))}


def lyrics_for_prompt(ly: dict, limit: int = 7000) -> str:
    if not ly:
        return "(no lyrics found)"
    if ly.get("instrumental"):
        return "(instrumental track)"
    if ly.get("synced"):
        s = "\n".join(f"[{int(t // 60)}:{t % 60:04.1f}] {x}" for t, x in ly["synced"] if x)
    else:
        s = "(untimed) " + (ly.get("plain") or "")
    return s[:limit]


PLAN_RULES = """You plan the visual arc of ONE song for a live neon-on-black projection show. You get the song, its profile and
its time-stamped lyrics (may be in any language - understand them). Split the WHOLE song into consecutive sections covering
0 .. duration seconds: label each (intro, verse, prechorus, chorus, build, drop, breakdown, bridge, instrumental, outro), with
start/end seconds aligned to the lyric timestamps (estimate instrumental parts from typical structure and the duration),
energy 0..1, mood (2-4 words), themes (2-4 visual imagery words from what the lyrics/music express in that part - no text on
screen ever), and visual: one sentence of intent for the visuals (e.g. 'same motif as every chorus, full colour, wide',
'hold back, sparse and dark, tension', 'explode on the big line at 1:12'). Choruses should share one recognisable visual idea.
For each section give strength 0..1: how big the change INTO that section feels to a listener (0.2 = a subtle continuation,
0.5 = a clear new section, 0.8+ = a hit, like a chorus or drop landing). The visuals change as much as you say.
Also give big_moments: up to 6 timestamps (seconds) where the music/lyrics peak and a visual hit belongs, each with a short why.
For each section also suggest gens: 3-5 generator names FROM THE GIVEN CATALOG that fit that part (imagery, energy, mood);
give every chorus the same first suggestion (the song's recurring chorus look).
Also list moments: the song's musical events with times in seconds, kind one of
  vocal_in (a voice enters after a gap), vocal_out (vocals stop, instrumental continues), singer_change (a different singer / rapper
  takes over, or call-and-response), break (the music stops or drops to near silence for a moment), beat_in (drums/beat come back
  after being out), beat_out (drums/beat drop out), big_line (the hook / title line / most powerful lyric hit), solo (an
  instrumental lead takes the focus).
Use the lyric timestamps and what you know about the recording; only include moments you are reasonably sure about."""

PLAN_SCHEMA = {
    "type": "object",
    "properties": {
        "duration": {"type": "number"},
        "sections": {"type": "array", "items": {"type": "object", "properties": {
            "start": {"type": "number"}, "end": {"type": "number"},
            "label": {"type": "string", "enum": ["intro", "verse", "prechorus", "chorus", "build", "drop", "breakdown", "bridge", "instrumental", "outro"]},
            "energy": {"type": "number"}, "mood": {"type": "string"},
            "themes": {"type": "array", "items": {"type": "string"}}, "visual": {"type": "string"},
            "gens": {"type": "array", "items": {"type": "string"}}, "strength": {"type": "number"}},
            "required": ["start", "end", "label", "energy", "mood", "themes", "visual", "gens", "strength"], "additionalProperties": False}},
        "moments": {"type": "array", "items": {"type": "object", "properties": {
            "t": {"type": "number"},
            "kind": {"type": "string", "enum": ["vocal_in", "vocal_out", "singer_change", "break", "beat_in", "beat_out", "big_line", "solo"]},
            "note": {"type": "string"}}, "required": ["t", "kind", "note"], "additionalProperties": False}},
        "big_moments": {"type": "array", "items": {"type": "object", "properties": {"t": {"type": "number"}, "why": {"type": "string"}},
                                                   "required": ["t", "why"], "additionalProperties": False}},
    },
    "required": ["duration", "sections", "big_moments", "moments"],
    "additionalProperties": False,
}
