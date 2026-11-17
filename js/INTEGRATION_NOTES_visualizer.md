# Visualizer → mapping integration: audio waveform

The visualizer now provides a live, trigger-aligned, auto-gained **audio waveform** with 64 rows of history.
Use it to draw the waveform along shape perimeters and edges.

## What exists

| Where | What |
|---|---|
| `R.waveTex` | WebGL texture, 1024 × 64, `RGBA16F`, LINEAR / CLAMP. One row per analysis frame, in a ring buffer. Per texel: **r** = mono, **g** = left, **b** = right (signed, about −1..1), **a** = stereo width (0 = mono). |
| `R.waveRow` | Index of the newest row (0..63). |
| `R.uploadWave(st)` | Called automatically at the start of `R.render(frames)`. If mapping renders without `R.render`, call it once per frame with the state object. |
| `st.wave` / `st.waveSeq` | The newest row as a `Float32Array(1024 * 4)` plus a sequence number. Present in every window, including output windows via the broadcast state. |
| `AEIOU` (main window) | `__aeiou.audio.F.wave` gives the same data. |

`R` is the Renderer passed to `A.mapping.render(R, frames, st)`. `R.render(frames)` runs before your shape pass, so the row is already uploaded.

## Hook (inside `mapping.render`, shape pass)

```js
R._bind(3, R.waveTex);                                  // any free unit
gl.uniform1i(R._loc(P, 'u_wave'), 3);
gl.uniform1f(R._loc(P, 'u_waveRow'), R.waveRow);
```

## GLSL helper (copy into the shape shader)

```glsl
uniform sampler2D u_wave;
uniform float u_waveRow;
// x 0..1 along the window, k = rows back in history (0 = newest .. 63)
vec4 waveAt(float x, float k){
  return texture(u_wave, vec2(clamp(x, 0., 1.) * (1023. / 1024.) + .5 / 1024., (mod(u_waveRow - k, 64.) + .5) / 64.));
}
```

### Example: waveform running around a perimeter

`per` is the normalized perimeter position (0..1), `e` is the distance to the edge in px, and `bw` is the line width.

```glsl
float w = waveAt(per, 0.).r;            // per 0..1 around the shape
float off = w * bw * 6.;                // displacement in px, outward
float d = abs(e - abs(off));            // or use the signed distance for an inside/outside wave
float line = 1. - smoothstep(bw * .5, bw * .5 + 1., d);
```

Close the seam at `per = 0` / `1` with a taper, `sin(per * 3.14159)`, or wrap the window twice: `waveAt(abs(fract(per * 2.) * 2. - 1.), 0.)`.

---

# Visualizer → mapping integration: neon drawings (stroke API)

`js/strokes.js` exposes `AEIOU.STROKES`, a crisp neon line renderer with a curated library. It holds 430 open-source line drawings, plus anything in `assets/drawings/claude/library.json`; the format is in `assets/drawings/FORMAT.md`.

| Call | What |
|---|---|
| `STROKES.ready()` | True once the library loaded and the program compiled. |
| `STROKES.lib[i]` | `{ id, name, tags, n (segments), nStrokes, strokes }` |
| `STROKES.byTag[tag]` | Drawing indices for a tag: `organic`, `cosmic`, `creature`, `techno`, `object`, `symbol`. |
| `STROKES.pickPool(flavor, n)` | Picks `n` drawing indices by flavor (`psy`, `techno`, `peak` or `gathering`) and avoids recently used ones. |
| `STROKES.begin(fbo, w, h, view, aspect, clear)` | Binds the target and the stroke program, and enables MAX blending. |
| `STROKES.draw(i, opts)` | Draws drawing `i`; options below. |
| `STROKES.drawMorph(ia, ib, m, opts)` | Morphs between two drawings (`m` 0..1). |
| `STROKES.end(R)` | Restores GL state; pass the Renderer so its VAO is rebound. |

`opts` for `draw`:
- `x`, `y`: centre, in global coords (y in -0.5..0.5, x in -aspect/2..aspect/2);
- `s` or `sx`/`sy`: radius in screen-height units;
- `rot`: rotation;
- `col`: `[r, g, b]`;
- `core`, `glow`: px at 1080p;
- `alpha`;
- `rev`: `[s0, s1, soft]`, the arc-length reveal window, 0..1 along the drawing;
- `head`: a bright write-on head;
- `fail`, `failAmt`: dim one stroke index;
- `shatter`, `seed`: the drop-shatter effect.

**Placing a drawing inside a mapped shape** (shape pass, target `G.map`, a region of `rw` × `H` px at x offset `rx`):

```js
const S = AEIOU.STROKES, W = targetWidth, H = targetHeight;
S.begin(G.map.f, W, H, [0, 0, 1, 1], W / H, false);       // no clear: draw on top of what's there
gl.enable(gl.SCISSOR_TEST); gl.scissor(sx, sy, ex - sx, ey - sy);   // optional: clip to the shape's bbox
const px = rx + centerPx[0], py = centerPx[1];             // GL px (y up)
S.draw(S.lib[i] ? i : 0, { x: (px / W - .5) * (W / H), y: py / H - .5, s: (radiusPx / H), col: [0, 1, 1], rev: [0, revealT, .01], head: 1 });
gl.disable(gl.SCISSOR_TEST);
S.end(R);
```

Strokes are blended with MAX, so overlapping tubes never bead. Choose drawings with `pickPool` so the walls and shapes don't repeat each other.
