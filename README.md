# aeiou — live audio-reactive visualizer + projection mapping

Everything is generated live in the browser (raw WebGL2, no libraries, no build step, works offline).
The current build has 37 shader generators. Text (AEIOU) appears only in Gathering mode.
The visuals combine 21 shader generators, space transforms, blend modes, post FX and palettes.
A music-aware **director** assembles them and changes them on musical events: drops, kick-out/kick-return, timbre and bass changes, and track changes.
A HeavyM-style **projection mapper** lights door frames, windows and tables with beat-locked chases and fills.
A **room simulator** previews the whole show in 3D.

```
index.html        main app (controller + output windows + simulator via ?sim)
sim.html          shortcut to the 3D room simulator (index.html?sim)
start.bat         starts a local server (python) + Chrome with the right flags
css/style.css
js/scenes.js      generator library (37 GLSL generators) + flavor weights
js/smart.js       SMART mode: music descriptors, affinity profiles, CLAP-tag table, matcher
js/ailayer.js     optional AI img2img layer client (ws://localhost:9765)
js/post.js        compositor (layer blend, transitions, feedback), FX, bloom, final
js/renderer.js    WebGL2 pipeline, multi-view, GPU timer
js/audio.js       analysis -> one FEATURES object (bands, kick/snare/hat, BPM, phase, drop, novelty...)
js/reactor.js     optional external analyser client (ws://localhost:8766) + MAPPING SECTION
js/mapping.js     projection mapping: shapes, effects, sequencer, editor, corner-pin
js/simroom.js     simulated room geometry + projectors (also used by tools/make-sim-mapping.js)
js/sim.js         3D simulator renderer (projective texturing + shadows)
js/main.js        director, flavors, show mode, UI, keys, MIDI, multi-window sync, auto quality
mappings/sim-room.json   ready-made mapping for the simulated room
tools/make-sim-mapping.js  regenerates it (node tools/make-sim-mapping.js)
```

## Quick start

1. Double-click **start.bat**. It starts `python -m http.server 8000` (in a minimized window) and opens Chrome at
   http://localhost:8000. It uses a dedicated Chrome profile with background-throttling disabled.
   You need the local server: microphone and system-audio capture only work on `localhost`/https, not on `file://`.
2. Click **System audio (Spotify)**. In Chrome's dialog:
   - choose **Entire screen**, click the screen, and switch on **"Also share system audio"**;
   - click **Share**, then **Hide** on Chrome's sharing bar.

   The app shows these steps on screen, and warns you if no audio arrived.
3. Press **F** for fullscreen and **H** to hide the UI. With no input connected it runs on a 120 BPM demo beat.

The app starts in **GATHERING** mode. When the party should start, press **G** or **START PARTY**: a countdown runs to the next bar's downbeat, then it slams into PARTY mode.

## Audio routing options

| Situation | Use |
|---|---|
| Music plays on this laptop (Spotify, browser) | **System audio**: Entire screen + "Also share system audio". Tab-only also works ("Share tab audio"). |
| DJ mixer in the room (best) | Mixer **REC/BOOTH OUT** into a USB audio interface or the laptop line-in, then **Line-in / Mic** with that device selected. Echo cancel, noise suppression and AGC are disabled. |
| No cable | **Line-in / Mic** with the laptop mic (works, but is less tight). |
| Loopback without screen-share | Enable **Stereo Mix** (Sound settings > Recording) or install **VB-Cable**, then pick it as the input. |
| Testing | **File...** plays a local audio file. |

Set **Gain** so the meter bars move well without pinning. The analysis is AGC-normalised, so the level is not critical.

### External reactor (optional, more accurate)

A separate Python analyser (`reactor/`, run `reactor\run_reactor.bat`) streams features over `ws://localhost:8766`.
Tick **External reactor** in the panel:
- Its beats are predicted on its own clock. A ping/pong exchange estimates the clock offset, so beat-locked visuals fire at *predicted beat time minus the visual latency*.
- Its kick/snare/hat, drop/breakdown, phrase and `change` events take over from the in-browser analysis.
- If it stops sending for 0.5 s, the app falls back to in-browser analysis automatically and reconnects every 3 s.
- All protocol-specific code is in the clearly marked **MAPPING SECTION** at the top of `js/reactor.js`. It is aligned with the reactor's protocol v1, read from `reactor/reactor/server.py`.

Keep a browser audio source running too (System audio or Line-in), so the fallback has real audio.
If the reactor applies its own visual lead (`lead_ms`), set the **Visual latency** slider to about 0 so the lead isn't counted twice.

## Latency (sync is everything)

- Rendering happens directly in `requestAnimationFrame` with the newest analyser window or reactor message. Nothing is queued.
- Envelopes have instant attack. Flashes fire on the event itself.
- The **Visual latency** slider (ms, saved) fires beat-locked visuals early to cancel render + projector delay. Tune it with tap tempo or a metronome track until the flashes look on the beat. 30–80 ms is typical for projectors.
- Auto quality uses a GPU timer to keep frame time under budget.
- **D** shows the debug overlay: FPS, frame/GPU ms, the latest musical changes, flavor, and reactor offset/RTT.
- At the venue:
  - put the projectors in **Game / low-latency mode**;
  - turn off their frame interpolation, noise reduction and keystone processing (use our corner-pin instead);
  - in the GPU control panel, disable "triple buffering"/"low-latency off" settings that add frames;
  - use a wired connection (HDMI/DP); wireless casting adds 100+ ms.

## Show structure

- **GATHERING** (default at start; saved): calm, slower visuals. AEIOU typography with the vowels pulsing on the beat, sacred geometry and gentle wave/chase patterns on the mapped frames.
- **PARTY**: the full director. **No letters or text ever.** The AEIOU generator is excluded from rotation, drops, mapping fills and manual cycling. Forcing it is refused, and a safety check swaps it out if it ever appears.
- Gathering → Party, three ways:
  - **START PARTY** / **G**: countdown to the next bar's "1", then a hard cut, flash and drop impact.
  - **on next drop**: arm it, and the first detected drop starts the party.
  - Press START PARTY twice to go immediately.
- G in Party mode goes back to Gathering. The mode is synced to output windows.

## How the director works

- **Flavors** (auto-detected, phrase-stable; lock with **U** or the panel):
  - **PSY**: BPM > ~138, rolling off-beat bass, acid resonance. Fractals, mandalas, Metatron's cube, yantra, DMT tunnel. UV/blacklight palettes, long fades, mandala and snake-chase mapping.
  - **TECHNO**: minimal lines, grids, lasers, stripes, tiles. Monochrome white/red/ice palettes, hard cuts on the kick, half/quarter/blink border steps on the mapping.
  - **PEAK**: cube field, starfield, tunnel at full blast. Chosen often on drops.
- **Changes follow the music, not a timer.** Every bar is fingerprinted: 8 bands, centroid, kick/snare/hat presence, off-beat bass and acid. Novelty against the previous bars classifies the change, and the reactor's `change` events are preferred when connected. Responses:
  - layer in/out → small variation;
  - timbre/bass change → new combo in the same flavor;
  - kick_out → calm breakdown;
  - kick_return / drop → hard cut + impact on the "1";
  - track_change → new combo, possibly a new flavor.

  Cooldowns stop medium changes from firing within 3 bars of each other. With no change for 4 phrases, the director only evolves gently. Each change is shown as a toast and in the debug overlay.
- **Combinatorial engine**:
  - each combo = 1–2 generators;
  - space transforms (kaleidoscope N-fold, mirror, polar, tiling, swirl, fisheye);
  - blend modes (add, screen, lighten, difference, fill-dark, modulate);
  - feedback trails, FX (snare glitch, pixel-sort, edges, hat sparkle, invert hits), chromatic aberration and bloom;
  - per-layer modulation routing (kick/bass/snare/hat/acid → punch/body/flow/air).

  A history check avoids repeats.

### Generators (37)

- **Originals**: TUNNEL (raymarched neon tunnel), FRACTAL (Kali-set kaleido), GRID (synthwave horizon), FLUID (domain-warped ink), WARP (starfield burst), CELLS (voronoi), PLASMA, AEIOU (typography, gathering only), CUBEFIELD (raymarched cubes), LASERS, SPECTRUM (FFT ring), RIDGES (spectral mountain lines), HEX.
- **Graphic**: STRIPES, SQUARES (polygon line tunnel), RINGS (kick shockwaves), TILES.
- **Psy**: MANDALA (flower of life), METATRON, YANTRA, DMT (organic hyperspace tunnel), FLOWER (fractal roses), ZOOMFRACTAL (infinite self-similar zoom), POLYHEDRA (morphing icosahedron wireframe), RINGMANDALA.
- **Techno**: LINETUNNEL, LASERFAN, SCANLINES, BARGRID, RADAR (sonar sweep), CONSQUARES (rotating concentric squares).
- **Both**: TERRAIN (wireframe flyover), VORTEX (particle spiral), TORUS (orbiting-lines torus), SHARDS (voronoi crystal facets), PILLARS (raymarched hall), RIBBONS.

Parameters drift slowly over the night (speed, zoom, rotation, seeds), so familiar scenes mutate.

### More generators (scenes2.js, scenes3.js, texgens.js)

- **Expansion II (29)**:
  - psy: LIGHTNING, MANDELBULB, HYPERBOLIC (Poincaré tiling), JULIA (acid-driven), IRIS, MYCELIUM, MERCURY (metaballs), PENROSE, SPIROGRAPH, KNOTWORK, PLASMAORB, BLOOM;
  - techno: BAUHAUS, OSCILLO, MOVINGHEADS, CITY (wireframe flyover), PULSEDOTS, DATAMOSH, STAIRCASE, MONOLITH, SONAR;
  - both/peak: BLACKHOLE (lensing + accretion disk), HYPERSPACE, AURORA, INKWATER, GALAXY, ARC, CRYSTALCAVE, TURING.
- **Abstract designs (16)**, composed "posters in motion" with 2–3 colours and negative space: MOIRE, OPBULGE, SWISSGRID, MOLNAR, TRUCHET, GIRIH, FLOWFIELD, PHYLLOTAXIS, MONOFORM, CONTOUR, LISSAGALLERY, CONSTRUCT, HALFTONE, GEARS, ARCS, SLITBANDS.
- **Texture animators (20, optional)**: TX_KALEIDO, TX_TUNNEL, TX_VORTEX, TX_LIQUID, TX_SLICE, TX_MIRRORZOOM, TX_DROSTE, TX_SMEAR, TX_CELLS, TX_SPHERE, TX_PARALLAX, TX_LINES, TX_TILEFLIP, TX_RIPPLE, TX_POLAR, TX_HEX, TX_SLITSCAN, TX_PRISM, TX_ZOOMPULSE, TX_CUBE.
  - They animate images from `assets/tex/manifest.json`. Images load asynchronously with mipmaps, 16× anisotropic filtering and an LRU VRAM budget.
  - Textures are never magnified: sampling density is at least 1 texel per pixel, and seam-safe gradients keep them sharp.
  - Selection follows Smart affinity and flavor, and gathering-only images never appear in Party.
  - With no manifest or no images, these generators are simply excluded. Test with `?texmanifest=<url>`.

Total wall generators: 102, including 20 optional texture animators. MIDI notes 36–59 force generators 1–24 and notes 72+ force the rest.

### Smooth transitions

- **Eased**: every transition and parameter glide (speed, zoom, trails, rotation, palette) uses smootherstep. Colours mix in OKLab, so blends never pass through grey.
- **Musical**: non-drop changes start on a downbeat and last 8–16 bars (psy and gathering) or 4–8 bars (techno and peak).
  - `vary()` glides over 1–2 bars.
  - Drops, kick returns and the party start are hard cuts on the beat.
  - A change arriving mid-transition is queued (latest wins), so it never pops.
- **Types**, chosen from the pair:
  - liquid morph: A flows along B's structure;
  - feedback melt;
  - dip through dark: A's darks go first, B rises from its highlights;
  - symmetry morph: kaleidoscope N and rotation glide continuously, with fractional N blended in the shader;
  - wide noise dissolve, OKLab crossfade, iris and luma reveal.
- The debug overlay shows the running transition and the queue.

### Journeys (3D worlds, rare)

Generators tagged `world: true` (from `js/worlds.js`, which must load before `js/main.js`) are special moments, never layer 2.
- **Limits**: about 10% screen time at most, one visit per about 9 minutes, and 1–3 phrases per visit.
- **Triggers**: a long breakdown turning into a build, about 15% of big drops, and psy track changes. Afterwards it glides back to patterns.
- **Controls**: the panel setting Journeys off / rare (default) / more, plus **C** or MIDI note 70 to start one now.

### SMART mode (K, on by default)

Every choice is scored against the music: generator, palette, transform, symmetry count and FX.
- **Music descriptor**: 8 axes (energy, dark↔bright, smooth↔gritty, minimal↔dense, melodic↔percussive, acid, euphoric↔sinister, geometric↔organic). It is computed in the browser from the spectral centroid, spectral flatness, onset density, acid resonance and off-beat bass.
- **Reactor descriptors**: when the reactor sends a `descriptors` message, its values and CLAP tags are used instead. The tag table lives in `js/smart.js`, for example "dark forest psytrance" → fractals/DMT/terrain in toxic green-violet, and "hypnotic minimal techno" → bar grid/scanlines/radar in monochrome.
- **Selection**: a weighted cosine match, plus the flavor and a novelty penalty. The director samples the top 6 candidates with temperature, so choices fit the music but still vary.
- **Continuous tracking**: speed, trails, glitch amount and palette warmth/saturation (boost only) follow the descriptors continuously.
- **Debug**: D shows the descriptors, top tags and the combo's match score.

### Room-space travelling effects (R)

These need the room model in the mapping (the simulator's room works out of the box; for the venue, set it under the editor's **ROOM** section).
- Each output pixel is mapped to its 3D point on the walls, so motion is continuous across both projectors and around the corner.
- Effects:
  - **SWEEP**: a band travelling around the room, one lap per 2 bars, reversing on musical changes;
  - **ORBS**: comets orbiting the room volume and lighting the walls they pass; several on drops;
  - **CORNER**: rings with their vanishing point at the room corner;
  - **ANAMORPH**: illusions for the sweet spot (a rotating icosahedron, boxes receding into or protruding from the walls, a floor grid continuing through the walls);
  - **SWARM**: particles grazing the walls.
- The director starts them on builds (intensity follows build progress), on drops, and sometimes on big musical changes, using Smart affinities and flavor. Gathering mode uses a single slow orb.
- The shape-to-shape chase runs in room order (around the perimeter) and lights more shapes as a build rises. Everything slams on the drop.

### When the song goes out, the visuals go out

- **Outros**: master brightness follows a smoothed loudness envelope relative to the recent level, so fading songs fade the visuals. At normal playback it stays at 1.0.
- **Silence**: about 0.4 s of near-silence (adaptive threshold, about 38 dB below the running level) fades to black. A faint "ember" breathes on the mapped frames (panel checkbox).
- **Return**: music comes back IN instantly. After a short stop-time it triggers the drop impact; after a pause or a track gap it gives a new combo (treated as a track change).
- Gathering mode never goes fully black.

### Colour and flashes

- White full-frame flashes are reserved for drops, kick returns and the party start. Normal kicks give a tiny coloured lift.
- **Vibrance** and **Brightness** sliders in the panel (saved) tune the final image live. Colours are never globally dimmed.

### AI layer (optional, ai/run_ai.bat, ws://localhost:9765)

- Tick **AI layer**. The engine is put into triggered mode and the show phase (gathering/party) is synced.
- On every N-th drop (selectable), or on **J**, a burst is requested. During a burst, 512×512 JPEG frames of the canvas are pushed at about 22 fps, and the returned frames are blended over the wall layer with the server's opacity (latest frame wins; rendering never waits).
- The analysis features are shared with the engine at about 25 Hz. Output windows connect as viewers.
- If the engine isn't running, nothing changes.

## Keyboard

| Key | Action |
|---|---|
| 1–9 0 - = | force a generator (Shift = cut); the director holds for 2 phrases |
| → / ← | new combo / previous combo |
| N | small variation |
| A | director on/off |
| U | flavor: auto / psy / techno / peak |
| G | gathering ↔ START PARTY (countdown; press again = now) |
| Enter | force a DROP |
| T or Space | tap tempo |
| Backspace | tempo back to auto |
| , and . | nudge beat phase |
| ↑ / ↓ | intensity |
| P / Shift+P | palette |
| X | trails |
| I | invert hit |
| Z | one white flash |
| K | SMART mode on/off |
| R | start a room-space travelling effect |
| L | MONSTER FACE on/off (the mapped shapes become a face: eyes, mouth, teeth; roars on drops) |
| J | AI burst (8 bars) |
| C | journey (3D world) now |
| **S** | **STROBE** (off at every start; photosensitivity warning; max once per beat) |
| B | blackout |
| O | room layout (span / echo / mirror / duplicate) |
| V | this window's view |
| W | open output window |
| Q | place outputs on screens |
| M | mapping editor |
| Y | (simulator) 3D ↔ flat outputs |
| [ ] | resolution scale |
| D | debug overlay |
| F | fullscreen |
| H | hide UI |
| / | help |

**MIDI** (Web MIDI, any controller):
- notes 36–59 force generators 1–24 and notes 72+ force generators 25+;
- 60 drop, 61 tap, 62 blackout, 63 palette, 64 director, 65 strobe, 66 new combo, 67 flash, 68 vary, 69 gathering/party;
- CC1 intensity, CC2 trails, CC3 transform, CC4 layer-2 opacity, CC5 glitch, CC6 outline, CC7 master, CC10 hue drift.

Edit the `MIDI MAP` block in `js/main.js` to match your controller.

## Two projectors

**Option A: one wide window (simplest).** In Windows **Settings > System > Display**:
1. Set **Multiple displays: Extend these displays**.
2. Arrange projector 1 left and projector 2 right, side by side and top-aligned.
3. Use the same resolution for both (1920×1080) and 100% scale.

Then drag the Chrome window across both projectors, maximise it across them (or size it with Win+Arrow), and press F.
In the panel, pick **Room / Output layout**:
- **Span**: one continuous panorama across both walls;
- **Echo**: the right half replays the left one beat later, mirrored, in complementary colours;
- **Mirror** or **Duplicate**.

**Option B: one fullscreen window per projector (recommended with the laptop screen as control).**
1. Click **Place on screens** (or press Q) and allow window management. Chrome opens an output window on each projector.
2. Click each output once and press **F**. In an output window, **R** cycles its view: full / left / right / flip / echo.
3. Without the Window Management API, click **+ Output window**, drag it to the projector and press F.

Outputs receive state over BroadcastChannel and extrapolate it to "now". The controller window can stay on the laptop; set its view to **preview** (V) to save GPU.
Keep start.bat's Chrome flags: they stop Chrome from throttling covered windows.

## Projection mapping (M)

The editor works in any window, including directly on a projector output, with a crosshair cursor.

- **Tools** (toolbar or keys):
  - **Polygon (L)**: click vertices, Enter/double-click to close; Shift aligns with the previous point.
  - **Quad (R)**: drag a rectangle.
  - **Frame (E)**: a rectangle with an inner opening, for door/window trims.
  - **Corner-pin (K)**: drag the 4 corners of each output to keystone the whole projection.
  - **Test card (C)**: projector calibration grid.
- **Editing**:
  - drag vertices; the magnet snaps to neighbouring vertices so shapes share edges, Alt = free;
  - arrows nudge 1 px (Shift = 10); type numeric X/Y in the side panel;
  - Alt+click an edge to add a vertex, double-click a vertex to remove it;
  - Ctrl+D duplicate, Del delete, Tab next shape, Ctrl+Z undo, Ctrl+S save JSON.
  - Drag the ✚ to move a shape's effect centre (origin for radial/inside/corner effects).
- **Per shape**: name, tag (trim/door/window/pane/table/wall/floor), group, role (auto/border/fill), fill, border, chase order, line width, mask (blacks out what's under it, for hollow shapes), opaque.
- **Fills**: generator (shape-UV mapped; quads use perspective UVs, frames use perimeter UVs), solid, gradient, radial, inside/outside/corner growth, stripes, hypnotic, mosaic, global swipe, glow.
- **Borders**: glow, chase, march, electric, half, quarter, boomerang, yoyo, corners, blink.
- **Sequencer**: chase, ping-pong, random, wave, alternate, kick/snare groups, all, build (more shapes light as the build rises), breathe (breakdowns), hits.
  It is driven by the beat clock and the director. The kick steps chases, the snare flashes edges, hats sparkle borders, and drops slam everything on. Palettes are crisp white plus one accent per moment, by flavor.
- **Wall** (outside the shapes): auto (full room visuals, dimmed in breakdowns, ramping in builds), full, dimmed or black.
- **Outputs**: in the main window, "2 outputs" maps the left and right halves as projector 0 and 1. Output windows use 0 (left/full) or 1 (right/echo/flip), or `?map=N`.
- **Saving**: mappings auto-save to localStorage and sync to every window. Use **Save JSON / Load JSON** to keep copies (`mappings/`). **Clear output** starts over.

**Venue tips** (HeavyM practice):
- draw door/window trims as thin strips (sides + top) tagged *trim*;
- draw openings, panes, door panels and the table top as separate shapes;
- leave black space;
- the director never lights everything except on drops.

## Room simulator

Open **sim.html** (or the "Room simulator" button). It is a 3D room with two walls, one per projector:
- a door with trim and a two-pane window on wall A;
- a window and a table on wall B.

Both projectors throw the live output onto the room with shadows. Drag to orbit, use the wheel to zoom, and press **Y** for flat outputs, where the mapping editor works.
The bundled mapping `mappings/sim-room.json` is generated from the same geometry, so it looks right immediately. Play Spotify via System audio and watch it.

## HeavyM / OBS (optional)

`http://localhost:8000/index.html?clean` hides all UI. To feed another tool:
- use HeavyM's web source;
- or use OBS Window Capture → Spout2 plugin → a HeavyM Spout source (or NDI).

## Performance

- The default resolution scale is 0.8, with auto quality that uses the GPU timer to stay within about 80% of the frame budget (min 0.5).
- Internal rendering is capped at 1080p per view, and the secondary layer renders at half resolution.
- Heavy raymarchers are skipped when quality drops.
- Tested headless on the Intel iGPU (D3D11): about 1–3 ms GPU per frame at about 1900×1000.
- **[ ]** changes the scale manually.

## Night-of checklist

1. Projectors: Game/low-latency mode, keystone off, same resolution, Extend displays.
2. Run start.bat. Check the panel shows no shader error (red box) and that the FPS in the panel title row holds the refresh rate.
3. Audio: mixer REC out → interface → Line-in (or System audio). Check that the meters move and the BPM shows a high conf%. Optionally start the reactor and tick External reactor.
4. Open the outputs (Q), click each, press F. Press M and C to check the test card and corner-pin, and align the mapping shapes. **Save JSON**.
5. Tune **Visual latency** until flashes hit on the beat.
6. Check the show mode reads **GATHERING**. Press H to hide the UI and make sure strobe is OFF unless the venue allows it.
7. When the room is full, press **START PARTY** (or arm "on next drop"). No text is shown from then on.
8. Keep the laptop on mains power and plugged in, with sleep and screensaver off. Disable Windows notifications (Focus assist).
