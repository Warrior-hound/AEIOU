# Integration notes — shape-aware projection mapping

The new mapping code works **without** changing any file the coordinator owns. These patches are optional
improvements; everything is feature-detected.

## 1. index.html: load the shape-FX scripts explicitly (optional)

At the moment `js/mapping.js` injects these five scripts itself (ordered, `async=false`), when they are not already loaded.
Loading them statically is cleaner and makes them available before `mapping.init`:

```html
<script src="js/simroom.js"></script>
<script src="js/sim.js"></script>
<script src="js/ailayer.js"></script>
<script src="js/shapeclass.js"></script>   <!-- NEW -->
<script src="js/shapefx.js"></script>      <!-- NEW -->
<script src="js/shapefx_lib.js"></script>  <!-- NEW -->
<script src="js/shapefx_lib2.js"></script> <!-- NEW -->
<script src="js/shapefx_lib3.js"></script> <!-- NEW: shape-as-object effects -->
<script src="js/mapping.js"></script>
<script src="js/main.js"></script>
```

## 2. main.js: nothing is required

- The shape director runs inside `A.mapping.direct(st, F, D)` (already called every controller frame). Its state is
  attached as `st.map.sfx`, so the existing `broadcast(st)` carries it to the output windows.
- Music signals used: `st.kick/snare/hat/build/drop/energy/beat/beatPos/beatCount/flavor/show/master/ember`, plus `F.bass`,
  `F.acid`, `F.mid`, `F.high` and `F.events` ('drop', 'breakdown') and the change objects already forwarded through
  `A.mapping.onChange(c)`.
- Party start is detected from the change in `st.show` (gathering -> party) and handled like a drop (hard cut, unified look, white flash).
- The spectrum along edges uses the renderer's `R.fftTex`, if it exists. If it doesn't, the effects fall back to a
  synthetic spectrum driven by bass, kick, snare and hat.
- AI textures: the `tex` effects use `A.TEX` (js/texlib.js) when it exists and has loaded textures. Otherwise they are never selected.

## 3. README (coordinator-owned): suggested section
"Shape-aware mapping: every mapped shape is classified (strip, frame, tall/wide panel, square, round, irregular, large surface, small accent;
the tag or the editor's class dropdown overrides it). A per-shape director picks one of 174 effects for each shape by class fit,
SMART music match, flavor and variety. Shapes share one palette, groups sync, and drops, breakdowns and builds bring unified or
travelling looks across the room. In the editor you get a class dropdown, an effect lock, Preview next and Suggest. The console has
`AEIOU.SHAPEFX.test('drop' | 'breakdown' | 'psy' | 'techno' | 'travel:<id>' | 'fx:<id>' | 'unfreeze')`."

## 4. Mapping JSON
New optional per-shape fields: `cls` (class override) and `fxLock` (effect id). New optional top-level fields: `shapeFx` (false = classic
renderer only), `simRev` and `userEdited`. Old mappings load unchanged. Shapes with a manual fill or border, and masks, keep the classic renderer.

## 5. Optional: debug overlay
`A.mapping.debug()` now appends one line: `shapefx <compiled>/<total> fx  pal <name>  mode <mode>  travel <id>`.

## 6. Phase 2: the shape as the protagonist (nothing required)
- js/shapefx_lib3.js adds 30 shape-as-object effects: echo, depth, clone, morph, shatter, spin, connect, ghost, glitch, scan, breath and drawing host. Many of them draw beyond the object onto the wall. mapping.js widens each shape's scissor to the size A.SHAPEFX.margin() returns (a factor of the object size, the whole output for 'region' effects, or the distance to the linked shape).
- Drawing host: uses AEIOU.STROKES (js/strokes.js, already in index.html) after the shape pass via A.SHAPEFX.flushStrokes(...). If STROKES isn't ready, the effect shows only its dim backdrop. Drawings whose names suggest text, letters, digits or hand gestures are filtered out.
- Diversity engine: every effect is tagged with a motion grammar, a density and a colour usage. The selector never repeats a grammar on the same shape, prefers grammars that have been off screen, and allows at most 2 shapes per grammar (relaxed only when nothing else fits).
- Transitions: 14 styles chosen per event type, avoiding the last 2 used. Big changes start on the downbeat, small ones on the next beat, drops cut on the beat.
- Console: AEIOU.SHAPEFX.simulate(10, 140) (grammar histogram), AEIOU.SHAPEFX.testTrans(xm) + AEIOU.SHAPEFX.SD.forceXT = t (scrub a transition).
- Not used yet: R.waveTex (waveform history). The waveform edge effect still reads R.fftTex, with a synthetic fallback.
## 7. Room Studio + shape stream (nothing required)
- studio.html + js/studio.js are standalone. They embed the real show in an iframe: index.html?sim&studio&noui in Simulator mode, or index.html?studio&noui in Live mode via studio.html?mode=live.
  - Extra query params pass through to the show, e.g. studio.html?reactor=0.
  - Optional: a link or button in index.html's panel to studio.html.
- In Simulator mode, mapping.js keeps the Studio's workspace in localStorage['aeiou-mapping-studio']. **Export to show** writes localStorage['aeiou-mapping'] and posts {type:'mapping'} on BroadcastChannel('aeiou-vj'), so a running show and its output windows update live. It keeps the show's room model and corner pins.
- New optional mapping JSON fields:
  - per shape: content ('pattern' | 'pattern+edge' | 'fx' | 'drawing' | 'black'), winSrc ('mixed' | 'own' | 'shared'), winGen (generator index), drawing (STROKES index), hidden;
  - top level: winSrc, solo, and stream {mode: auto|on|off, variant: ring|spiral|window|river, kind: geo|user|drawings, path: [[s, y], ...]}.
- Polygons can now have up to 48 vertices (MAXV), so freehand shapes and ellipses come out smooth.
- Window budget: at most 8 independent window generators (at most 3 heavy ones), each rendered at a reduced resolution. Further windows show the shared world.
## 8. Monster face + venue alignment (nothing required)
- **Monster face**: a rare room-wide moment, at most once per ~10 min. It happens on big drops (more likely after a long build) or assembles during a long build and then roars on the drop. Studio "Monster face" Auto / Face! / Off sets mapping.monster.
  - **Director key L** (free in main.js): mapping.onKey handles it when the mapping editor is closed. Please add "L = monster face on/off" to the README key table.
- **Alignment view**: the Studio sends {type:'align', mode:'align'|'grid'|'live', outputs, sel, vsel, draft, cursor, cornerOut, cornerSel} on BroadcastChannel('aeiou-vj') every animation frame while it changes, plus a 1 s heartbeat. Output windows (?output) draw ALIGN or GRID over the show with a 2D canvas. They fall back to LIVE when no message arrives for 5 s, or when the Studio closes.
- **Studio keys**: S select, V toggles the projectors between ALIGN and LIVE, K corner-pin tool (the projectors show GRID; drag or arrow-nudge the 4 corners), Tab next shape, arrows nudge 1 px (Shift 10).
- **"Project to screens"** opens index.html?output=1&role=left|right&map=0|1 on the external screens (Window Management API when allowed), then tells the user to click each window once for fullscreen.