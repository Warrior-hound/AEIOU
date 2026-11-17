# aeiou stroke drawing format (`aeiou-strokes-1`)

There are two files with the same layout. The visualizer loads both if present:
- `assets/drawings/library.json`: curated open-source line icons;
- `assets/drawings/claude/library.json`: custom drawings, written by the generator factory. It's optional and loaded at startup (reload the page to pick up new ones).

```json
{
  "version": 1,
  "format": "aeiou-strokes-1",
  "count": 2,
  "drawings": [
    {
      "id": "c:third-eye",           // unique id (prefix: t: tabler, l: lucide, c: claude)
      "name": "third-eye",           // lowercase, a-z 0-9 and '-' only; must not spell text
      "src": "claude",
      "tags": ["psy", "symbol"],     // any of: psy organic cosmic creature mythic techno object symbol party
      "len": 7.84,                   // total stroke length in box units (optional, recomputed)
      "segs": 220,                   // number of segments (optional, recomputed)
      "strokes": [                   // one flat array per pen-down stroke
        [x0, y0, s0,  x1, y1, s1,  ...]
      ]
    }
  ]
}
```

Rules:
- **Coordinates:** x and y lie in [-1, 1], centred, with **y up**. Keep the drawing inside about [-0.95, 0.95].
- **Arc-length parameter `s`:** the position along the **whole drawing**, normalised to 0..1. It increases monotonically across strokes in drawing order, which is the order the neon "writes" itself.
- **Spacing:** resample evenly, about 0.035 units per point. A drawing should stay under 700 segments, and around 150–250 is typical.
- **Strokes:** open or closed polylines. For a closed shape, repeat the first point at the end.
- **No text:** no letters, digits or glyphs that read as text (the show's no-text rule).
- **Style:** line art, drawn as neon tubes. Closed outer contours (tier 0, or any closed stroke enclosing more than about 0.04 square units) can get a solid neon fill at big moments (see *Fills*).
- **Tag meanings:**
  - `psy`, `organic`, `cosmic`, `creature`, `mythic`: picked for the psy flavor;
  - `techno`, `object`, `symbol`, `party`: picked for the techno flavor;
  - `peak`: everything is eligible.


## Optional fields

```json
"tiers": [0, 0, 1, 1, 2],   // per stroke, parallel to "strokes": 0 outer contour, 1 features, 2 detail
"parts": [ ...rig parts... ],
"idle":  [ ...anims for the whole drawing... ],   // optional; avoid it, animate the parts instead
"idlePivot": [0, 0]                               // pivot for "idle" (default [0, 0])
```

### Fills

The renderer ear-clips every closed stroke with `tiers[i] == 0` (or, without tiers, any closed stroke) whose area is at least 0.04, caches the triangles per drawing, and fills them in a palette colour under the lines. The fill follows the animated pose and the trippy deformations. Modes are solid, vertical gradient, radial gradient, wipe-in on the beat and flash on the kick. On drops there is also an inverted mode: a bright fill with black-cut lines. The director turns fills on for about 25–35% of appearances, mostly at big moments. Fills need no extra data, but a clean closed outer contour at tier 0 makes them look good.

## Rig animation (`parts`)

Every drawing is animated before it is drawn, so morphs, fills, deformations and fades all act on the animated pose. The runtime is in `js/strokes.js` (`buildRig` / `poseRig`). The reference preview is `drawings_src/set_a/preview.html`.

```json
"parts": [
  { "name": "bell", "strokes": [0, 4], "pivot": [0, 0.31],
    "anim": [ { "type": "pulse", "amp": -0.1, "rate": "beat", "drive": "kick", "axis": [1, 0] } ] },
  { "name": "t1R", "strokes": [8], "pivot": [0.53, 0.29], "parent": "bell",
    "anim": [ { "type": "wave", "amp": 0.063, "rate": "bar", "drive": "mid", "phase": 0.17, "axis": [1, 0], "k": 1.2, "reach": 0.88 } ] },
  { "name": "fwL", "strokes": [2, 3], "pivot": [-0.06, 0.35], "mirror": "fwR", "anim": [] }
]
```

**Part fields:**

| field | meaning |
|---|---|
| `name` | unique within the drawing |
| `strokes` | stroke indices that belong to this part. A stroke in no part is static (or follows `idle`). |
| `pivot` | `[x, y]` in drawing coordinates (rest pose). Defaults to the part's centroid. |
| `parent` | optional part name. The part's own anims are applied first, then each ancestor's anims about that ancestor's pivot (forward kinematics), so a forearm follows an upper arm and a tentacle follows the bell. Cycles are cut. |
| `mirror` | optional part name. If this part has an empty `anim`, it plays the named part's anims mirrored: rotation and x negated. |
| `anim` | list of anims (at most 8 per part, 64 parts per drawing) |

**Anim fields:**

- `type`: one of the types below.
- `amp`:
  - rotations are in radians;
  - translations are in drawing units (the [-1, 1] box);
  - for pulse, `amp` is a fraction, and a negative value contracts the part.
- `rate`:
  - `"beat"` = 1 beat, `"half"` = 0.5 beat, `"bar"` = 4 beats, `"2bar"` = 8 beats;
  - a number = seconds per cycle;
  - everything is locked to the beat clock.
- `phase`: 0..1, offset within the cycle.
- `drive`: `"time"` (full amplitude) or one of `kick`, `snare`, `hat`, `bass`, `mid`, `build`, `drop`, `calm`. An audio drive scales the amplitude by `.35 + .65 * envelope`.
- `axis`: optional `[x, y]`, normalised.

**Anim types:**

| type | effect |
|---|---|
| `flap` | rotation about the pivot, ±amp, with a fast downstroke on the beat and a slow recovery. With `axis` it becomes a 3D hinge that foreshortens across the axis (both wings of a single outline fold). |
| `sway` | soft rotation, `amp * sin`. |
| `spin` | continuous rotation of `amp` radians per period. |
| `pulse` | scale about the pivot: `1 + amp * env` (audio) or `1 + amp * (.5 + .5 sin)` (time). `axis` restricts it to x or y. |
| `blink` | y-squash about the pivot. With an audio drive it fires on strong hits (env > .7). On time it fires briefly at the start of each cycle. |
| `bob` | translation along `axis` (default up), `amp * sin`. |
| `orbit` | translation on a circle of radius `amp`. |
| `wave` | travelling wave, perpendicular to the pivot→point direction (or along `axis`). It grows with distance from the pivot, normalised by `reach` (default: the farthest rest point of the part and its children). `k` = wavelengths along the reach. Use it for tentacles, flames, hair and tails. A parent's wave also bends its children. |
| `flicker` | neon-tube alpha flicker (off = 20%). An audio drive makes it stutter on the hits. |
| `emit` | stateless particles (small rings by default) from the pivot along `axis`, travelling `2 * amp` over one cycle. Extras: `count` (1–8, default 5), `size` (default 0.014), `shape` `"ring"`, `"dot"` or `"spark"`. |
| `draw` | looped arc-length reveal of the part's strokes over each cycle (beams, trails). |

### Auto-life (drawings without `parts`)

Library icons get heuristic parts, one per stroke, each with its own phase. The largest (preferably closed) stroke becomes the body: a slow outline ripple and sway. Every other stroke hangs off the body:
- closed round strokes pulse on the kick and orbit slightly;
- long open strokes wave from their end nearest the centroid;
- small strokes flicker on the hats and bob;
- other closed strokes pulse and sway.

No whole-image move is used. A few icons (`t:butterfly`, `l:fish`, `t:flame`, `l:bird`) have hand-made fixture rigs in `strokes.js`.

### Performance

Rigs are prepared once per drawing (typed arrays). Each drawing on screen is posed once per frame, and the pose is shared by all of its copies. The pose budget is about 1 ms per frame (`STROKES.poseBudgetMs`); above it, the remaining drawings keep their previous pose for that frame. `STROKES.anim = false` turns animation off.
