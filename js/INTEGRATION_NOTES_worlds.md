# JOURNEY WORLDS - integration notes (js/worlds.js)

## 1. The one required hook

Add this line to `index.html` **after** `js/scenes.js` and `js/smart.js` (and after scenes2/scenes3/texgens, so world
indices come last), and **before** `js/renderer.js`:

```html
<script src="js/worlds.js"></script>
```

Suggested position: right after `<script src="js/texgens.js"></script>`.

If the file is missing nothing breaks. If it loads before `scenes.js` it does nothing (it checks `AEIOU.GENS` / `AEIOU.COMMON`).
If `smart.js` is loaded it also writes each world's affinity into `AEIOU.SMART.GEN[name]`. Duplicate names are skipped,
so loading it twice is harmless. No other file needs to change.

## 2. What it adds

It adds 15 generators to `AEIOU.GENS`, with names prefixed `W:`. The list of names is also in `AEIOU.WORLDS`.

| name | style | flv psy/techno/peak |
|---|---|---|
| W:MUSHROOM ROAD | psy | 1.4 / .1 / .6 |
| W:CRYSTAL CAVE | psy | 1.1 / .4 / 1.0 |
| W:NEON HIGHWAY | graphic | .3 / .8 / 1.4 |
| W:CONCRETE CORRIDOR | graphic | .1 / 1.5 / .6 |
| W:FAN TUNNEL | graphic | .2 / 1.4 / 1.0 |
| W:SERVER AISLE | graphic | .1 / 1.5 / .5 |
| W:FRACTAL TEMPLE | psy | 1.4 / .6 / .8 |
| W:MANDALA TUNNEL | psy | 1.5 / .2 / .9 |
| W:WORMHOLE | graphic | .8 / .5 / 1.6 |
| W:ASTEROID FIELD | graphic | .5 / .6 / 1.5 |
| W:MONOLITH OCEAN | graphic | .8 / 1.0 / .6 |
| W:LIGHT STAIRS | graphic | .9 / .8 / .9 |
| W:MIX ROAD | psy | 1.2 / .5 / .9 (generative grammar) |
| W:MIX TUNNEL | graphic | .7 / 1.1 / 1.0 (generative grammar) |
| W:MIX VOID | psy | 1.1 / .5 / 1.2 (generative grammar) |

Every world entry has these metadata fields:

```js
{ world: true, cost: 3, prim: .12, sec: 0, orient: true, xf: [10,0,0,0,0,0,0], fb: .14, zoom: 1.003,
  flv: { psy, techno, peak }, aff: [8 SMART axes] }
```

- **`world: true`** is the new tag. "Patterns are main, journeys occasional only", so the director should schedule
  these as rare special moments, e.g. at most one world every N phrases, or only when `S.journeys !== 'off'`.
  The suggested filter in `D.make()` is
  `cands.filter(i => !G[i].world || allowWorldNow)`, with a cooldown since the last world.
- **`prim: .12`** is a low pick weight, about a tenth of a normal generator, for the non-smart path. **Smart mode
  ignores `prim`.** `smartScore` uses the SMART affinity and `flv` only, so in smart mode the `world` gate or
  cooldown above is what actually keeps the worlds rare. Without it they would compete equally on score.
- **`sec: 0`** means a world is never chosen as layer 2. **`cost: 3`** means no other cost ≥ 2 generator is layered
  on top of it (the existing rule). Worlds are also skipped when `qualityHeavyOk` is false (the existing auto-quality rule).
- **`xf`** is always the plain transform. **`orient: true`** keeps the horizon level (no random `xrot`).
  `xzoom` and `punch` still apply and act as a gentle field-of-view breathe and a kick punch.
- `text` is not set. The worlds are text-free.

## 3. Music mapping (all worlds share the engine)

- **Travel is beat-locked.** The camera advances exactly one world segment per beat. It is computed from
  `u_beatCount` and `u_beat` so it keeps full precision even after hours. Each beat starts with a soft surge, which
  scales with energy and is off in breakdowns. A small drift is added on top, `.15 × u_mtime`, so builds and drops
  speed up a little.
- **Kick** (`u_kick`) pulses emissive parts: mushroom caps, light bars, crystals, chase lights, LED surges. The
  existing `u_punch` gives a FOV punch.
- **Snare** flashes secondary elements: laser gates, wall slits, random crystals or rocks, rack flashes, alternating
  light bars.
- **Hats** make particles sparkle and twinkle, and set the server LED blink density.
- **Bass** (`u_bass`) sets fog density (visibility pulses) and drives the travelling ground or floor wave.
- **Acid / mid** (`u_mid`) makes the hue wobble, sends pulses travelling up mushroom stems, and adds fractal edge shimmer.
- **Build** narrows the FOV (the existing `xzoom`), and `u_mtime` makes travel faster.
- **Drop** (`u_drop`) gives a wider FOV, hyperspace streak lines, a hue jump of +0.2 that decays, and an extra roll
  kick in the wormhole.
- **Calm** (breakdown) removes the surge, adds a slow camera bob and a slightly wider FOV, and dims the frame by 20%.

## 4. Look

The look is neon on black. Objects are drawn as glowing outlines:

- Silhouettes come from near-miss detection while the ray is marched.
- Creases come from a Laplacian test on the normal samples.
- Contour, wire and grid lines are anti-aliased using the world-space pixel footprint, and fade to their average
  brightness when the lines get denser than about 3 px. This prevents moiré and crawl.

Fills are dim solid neon at about 0.02 to 0.15. Colours come only from the palette uniforms, via `pal()`, normalised
to saturated neon. The frame is dithered. The camera uses a cylindrical projection, so 32:9 output (3840×1080) has
no stretched edges. A 16:9 output works too.

## 5. Generative / seed

- Continuous parameters morph slowly with the director's seed drift, through `wS(k)`. These include road width, path
  curvature, object sizes and density, cap profile, tunnel radius, building heights and tube radius.
- Discrete choices are fixed per visit, through `floor(u_seed*8)`. These include line style, cap style (contour or
  spots), crystal facet count, mandala fold count and object layout. If the seed crosses a bucket boundary during a
  long visit, the layout changes once. This is rare.
- **WORLD MIX** is a world grammar: path (road / tunnel / void, one per generator) × side-object family (mushroom,
  crystal cluster, monolith, ringed pillar, light tree, pyramid, orb) × sky (stars, ringed planet, grid ceiling,
  aurora lines) × render style (wireframe, contour, fill + rim), plus optional arches. It uses 24 seed buckets.

## 6. Cost (measured, headless Chrome with ANGLE D3D11, RTX 5080 Laptop, 3840×1080, GPU warmed up)

- Generator alone: 1.5 to 6.6 ms. Full pipeline (generator + comp/fx/bloom/final): 2.2 to 10 ms. That is 100 fps
  or more at full resolution.
- Runs before GPU warm-up, or with another browser sharing the GPU, measured up to about 2× slower. Even then the
  worst world (asteroids) stays under 22 ms for the full pipeline.
- **Shader compile:** the 15 worlds add about 15 to 30 s of ANGLE/D3D compile time in total. They compile in
  parallel at `linkProgram`, and the first `genOk()` sweep in `D.make()` waits for them. If startup time matters,
  load `worlds.js` but warm or compile lazily, e.g. call `R.genOk(i)` for world indices from an idle callback after
  the first frame.

## 7. Test page

`worlds_test.html` (owned by the worlds agent) loads `scenes.js`, `smart.js`, `worlds.js`, `post.js` and
`renderer.js` only. It exposes `T.compile()`, `T.shot(name, opts)` and `T.bench(name, n)`. Use `?w=1920&h=540` for
quick shots. It is not linked from the app.
