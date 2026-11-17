# aeiou AI engine — WebSocket protocol (v1)

Endpoint: `ws://<host>:9765` (port set with `--port`). Any number of clients may connect.
A client can be a viewer (receives frames), a frame source (sends frames), a controller, or all at once.

Two kinds of WebSocket messages are used:

* **Binary** messages are always **one complete JPEG image**.
  * server → client: the newest AI output frame (model resolution, e.g. 512×512).
  * client → server: an input frame to be restyled (used when the engine runs with `--source ws`).
* **Text** messages are always **one JSON object** with a `type` field.

## Server → client

### `hello` (always the first message; also in reply to `{"type":"get","what":"styles"}`)
```json
{"type":"hello","server":"aeiou-ai","protocol":1,"model":"stabilityai/sd-turbo","size":[512,512],"phase":"party",
 "styles":[{"index":0,"name":"neon line art","calm":false,"kind":"main","phase":"party","allowed":true,
            "palette":["#ff2bd6","#36f3ff"]}, ...],
 "params":{"dominance":0.35,"bass_gain":0.25,"layer_mode":"always","steps":1, ...}}
```
Check `server == "aeiou-ai"`: other programs on this machine use nearby ports. `kind` is `main`, `peak`
or `calm`. `allowed:false` means the style is gathering-only and the current phase is `party`.

### `status` (≈4 Hz)
```json
{"type":"status","fps":23.8,"gen_ms":41.0,"frame":1234,
 "style":"laser wireframe","style_index":1,"style_count":29,"kind":"main","phase":"party",
 "palette":["#00ff6a","#d8ffe8"],"calm":false,
 "dominance":0.76,"base_dominance":0.35,"strength":0.83,"seed":12345,"frozen":false,"ai":true,
 "layer_mode":"always","opacity":1.0,"burst_remaining":0.0,
 "source":"ws (live)","model":"stabilityai/sd-turbo","size":[512,512],
 "audio":{"bass":0.82,"mid":0.4,"high":0.3,"level":0.62,"onset":true,"drop":false,"quiet":false,
          "bpm":128.0,"source":"browser"},
 "audio_reactive":true}
```
`audio.source` is `browser` while features are being pushed over WS. Otherwise it is the local source
(`device:<name>`, `synthetic`, `none`). `fps` is 0 while the layer is idle in triggered mode.

### `layer` (whenever the AI layer opacity changes; about 20 messages per fade)
```json
{"type":"layer","opacity":0.62,"mode":"triggered"}
```
**Composite the AI frame with this opacity.** It is 1 in `always` mode. In `triggered` mode it is 0
when idle (no frames are generated or sent), ramps up over `fade_beats` when a burst starts, holds,
and ramps down again.

### `event` (as they happen)
```json
{"type":"event","event":"style","reason":"drop|manual|breakdown|energy back|auto|custom|reload|start|phase|burst",
 "style":"lava lines","kind":"main","palette":["#ff2a00","#ffa000"],"index":12}
{"type":"event","event":"drop"}
{"type":"event","event":"burst","seconds":15.0,"fade":0.94}
{"type":"event","event":"phase","phase":"party","styles":[...]}
```

### Frames
Binary JPEG. Frames are sent "latest wins": a slow client simply gets fewer frames, never a backlog.
Browser: `ws.binaryType='blob'; createImageBitmap(ev.data)` then draw to a canvas / upload as a WebGL texture
(`gl.texImage2D(..., bitmap)`).

### Others
`{"type":"pong","t":...}`, `{"type":"error","error":"..."}`

## Client → server

### Input frames (for `--source ws`)
Send a **binary** JPEG (recommended: 512×512 or any size — it is center-cropped/resized, quality ~0.8).
From WebGL: `canvas.toBlob(b => ws.send(b), 'image/jpeg', 0.8)`. Send at most ~ the engine fps
(15–30/s); sending faster only wastes bandwidth. If no frame arrives for 3 s the engine falls back to its
built-in test input (`--pattern`, default dark neon lines). Alternative (slower): `{"type":"frame","data":"data:image/jpeg;base64,..."}`.

### Audio features (share one analysis between visualizer and AI)
```json
{"type":"audio","bass":0.8,"mid":0.4,"high":0.2,"level":0.6,"beat":true,"drop":false,"quiet":false,"bpm":128}
```
All fields optional; values 0..1. `beat`/`onset` and `drop` are edge events (send `true` once per event).
`level` defaults to 0.6·bass+0.25·mid+0.15·high. While these keep arriving (≥1/s) they override the
engine's own audio input; send at 20–60 Hz.

### Control
`{"type":"control","cmd":<cmd>, ...}`

| cmd | extra fields | effect |
|---|---|---|
| `next` / `prev` / `random` | | change style (new seed) |
| `style` | `index` or `name` | jump to a style from prompts.yaml |
| `prompt` | `prompt`, optional `name` | use an ad-hoc prompt (until the next style change) |
| `seed` | optional `seed` | new random seed / specific seed |
| `freeze` | optional `value` (bool) | hold the current frame |
| `unfreeze`, `toggle_freeze` | | |
| `ai` | `value` (bool) | AI on/off (off = pass-through of the input) |
| `toggle` / `toggle_ai` | | |
| `dominance` | `value` 0..1 | base style dominance (how much the style overrides the input) |
| `dominance_up` / `dominance_down` | optional `step` (0.05) | (aliases: `strength_up` / `strength_down`) |
| `burst` | optional `bars` (default 8) or `seconds`, `fade_beats`, `next_style` (bool) | fade the AI layer in for N bars, then out (extends a running burst) |
| `burst_stop` | | fade out now |
| `layer` | optional `mode`: `always` / `triggered` | set or toggle the layer mode |
| `phase` | `value`: `gathering` / `party` | gathering allows letter/typography styles; party excludes them (also from `style`) |
| `toggle_audio` | | audio-reactivity on/off |
| `reload` | | reload prompts.yaml (also happens automatically on file save) |
| `set` | `params`: `{name: value}` | set any live parameter (see below) |

`next`/`prev`/`random` accept an optional `pool`: `main`, `drop`, `calm` or omitted (all allowed styles).
`prompt` accepts an optional `palette` (`["#ff0000","#ffffff"]`).

Live parameters for `set`:
- dominance: `dominance`, `bass_gain`, `drop_boost`, `drop_boost_bars`, `calm_offset`,
  `strength_lo`/`strength_hi` (img2img strength at dominance 0/1, default 0.55/0.92),
  `post_grade`, `desat`, `black`;
- generation: `steps` (UNet calls per frame, 1 = fastest), `feedback` (0–0.5), `beat_nudge`;
- music: `audio_reactive`, `drop_switch`, `peak_every`, `calm_on_quiet`, `auto_advance` (s, 0 = off), `fade_frames`;
- layer: `layer_mode`, `burst_on_drop`, `burst_bars`, `fade_beats`, `bpm` (fallback for bar lengths);
- `jpeg_quality`.

### Subscription / queries
```json
{"type":"subscribe","frames":true,"status":true,"max_fps":0}
{"type":"get","what":"status"}      // or "styles"
{"type":"ping","t":123}
```
A control-only client (e.g. a phone remote) should send `{"type":"subscribe","frames":false}`.

## Music → image mapping (server side)
* dominance = base + `bass_gain`·bass + drop boost (decays over `drop_boost_bars`), minus 0.2 for calm styles.
  It sets the img2img strength (`strength_lo`→`strength_hi`), the palette recolouring of the input,
  the output grade and the input desaturation.
* beat/onset → small noise "nudge" (slerp toward a new seed by `beat_nudge`)
* drop → next main style (every `peak_every`-th drop: a peak style), new seed, quick crossfade, dominance
  boost. In triggered mode with `burst_on_drop`, it also starts a burst of `burst_bars`.
* quiet (sustained low bass > 2 s) → a `calm` style with a slow crossfade; energy back for 6 s → next main style
* no drop for `auto_advance` s → next style

## Minimal integration example (browser)
```js
const ai = new WebSocket('ws://localhost:9765'); ai.binaryType = 'blob';
let aiFrame = null;
ai.onmessage = async e => { if (typeof e.data !== 'string') { aiFrame?.close(); aiFrame = await createImageBitmap(e.data); } };
// each animation frame (throttle to ~20/s):
glCanvas.toBlob(b => ai.readyState === 1 && ai.bufferedAmount < 2e6 && ai.send(b), 'image/jpeg', 0.8);
ai.send(JSON.stringify({type:'audio', bass, mid, high, beat: isBeat, drop: isDrop}));
// draw aiFrame as a texture / overlay; WebGL canvas needs preserveDrawingBuffer:true for toBlob
// ai.onmessage text: {type:'layer', opacity} -> use as the overlay's alpha (0 = hide the AI layer)
// on a drop you can also ask for a burst yourself:
ai.send(JSON.stringify({type:'control', cmd:'burst', bars:8}));
```
