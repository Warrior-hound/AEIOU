# aeiou voice: integration notes for the visualizer

The voice service (`ws://localhost:8768`, see `PROTOCOL.md`) tells the visuals **that** someone sings,
**how** (loudness, pitch, vowel) and **what about** (lyric themes). It never sends words: the party
rule is that no text is shown, so words only steer imagery. The integration lives in `d:\aeiou\js`
and is done by the visualizer agent and the coordinator. This file only suggests how.

## Connecting

* Use the same pattern as `js/reactor.js`: open a WebSocket, reconnect every 1–2 s, do the ping/pong clock
  sync (same `perf_counter` server clock as the reactor), and ignore unknown message types.
* For the projector client, subscribe to `{"type":"subscribe","streams":["voice","theme"]}`.
  **Never subscribe projector clients to `asr`.**
* Forward the reactor's tempo once in a while: `{"type":"set","bpm":<reactor bpm>}`. The theme decay is
  measured in bars.
* If the service is not running, every voice layer must simply rest (presence = 0). Nothing may depend on it.

## Signal reliability (see README for the full results)

| signal | latency (measured, vocal onset → output) | use it for |
|---|---|---|
| `presence` | ~130 ms median (p90 ~200 ms) | fading layers in and out, gating everything else |
| `loudness` | ~45 ms once presence is up | instant intensity of the voice layer (already presence-gated) |
| `f0` / `pitch` / `note` | ~100 ms | height, hue rotation, scale of the voice form |
| `vowels` / `vowel` | ~110 ms median; 60–77 % framewise accuracy on real singers | shape morph and colour (soft weights) |
| `onset` / `phrase` | ~140 ms | a *gentle* accent, never a full flash |
| `syllable` | ~50 ms inside a phrase | small ripples, good for chopped vocals |
| `theme` | ~1.6–2.2 s after the word was sung | slow bias of palette and generator families, over bars |

Add ~15–20 ms of transport (capture → WebSocket). The voice service cannot be beat-predictive the way
the reactor is, so voice visuals always trail the voice by ~0.1 s. Choose soft, swelling visuals that hide this.

Treat `vowels` as **weights to blend**, not as a hard switch: morph continuously between the five forms
using the probabilities, multiplied by `presence` (when the voice disappears the probabilities relax
to 0.2 each, so the blend rests in a neutral "mixed" form). Smooth on the client with τ ≈ 60–100 ms.

## 1. Vowel → signature form and colour (the "aeiou" layer)

Suggested signature per vowel. The colours match `monitor.html` (`--A`…`--U`):

| vowel | colour | form | motion idea |
|---|---|---|---|
| **A** (ah) | hot red/orange `#ff4d4d` | wide open **triangle / opening fan**, mouth wide open | expands outward, big radius |
| **E** (eh/ay) | yellow/amber `#ffc23d` | **horizontal bars / ellipse stretched wide** | horizontal stretch, shimmer |
| **I** (ee) | acid green/white `#3dff9e` | **thin vertical line / needle / spike star** | tall and thin, fast fine detail |
| **O** (oh) | cyan/blue `#3db8ff` | **perfect circle / ring / torus** | round pulsing ring, slow rotation |
| **U** (oo) | violet/UV `#b36bff` | **small deep tunnel / funnel / pursed point** | contracts inward, depth |

Implementation sketch for a shape-morph layer (for example in `shapefx.js` or a new "voice form" generator):

```js
const w = m.vowels;                     // {A,E,I,O,U} sum to 1
const k = m.presence;                   // 0..1 overall visibility of the voice form
const form = blendSDF({A: triSDF, E: barSDF, I: needleSDF, O: ringSDF, U: funnelSDF}, w);
const hue = mixHue({A: 0.0, E: 0.12, I: 0.40, O: 0.56, U: 0.76}, w);   // circular mean of the hues
const size = 0.25 + 0.6 * m.loudness;   // loudness drives size/brightness
const y = m.pitch != null ? m.pitch : 0.5;   // pitch moves the form up/down or rotates the hue
```

The AEIOU generator in `smart.js` (`GEN.AEIOU`) is the natural home: its letter shapes can morph
by `vowels`. **The letters themselves must not appear as text.** Use the abstract forms above.
If the organisers consider glyph-like letter forms to be "text", stay with abstract geometry.

## 2. Voice presence → "voice form" layer

* Add a dedicated layer whose opacity follows `presence` (with an extra client-side release of about 0.5 s,
  so it does not flicker on chopped vocals), and whose intensity follows `loudness`.
* Content ideas: a breathing aura or halo in the centre (mapped onto the table or the door frame),
  a waveform-like ribbon whose thickness follows `loudness` and whose height follows `pitch`, or the vowel form above.
* When `presence` is high, *reduce* the competition: dim busy background generators by 10–20 % so the
  voice reads clearly, which is the visual equivalent of a vocal sitting on top of the mix.
* Psytrance/techno are mostly instrumental, so this layer will be invisible most of the night. That is
  intended, and it makes the vocal moments special.

## 3. Phrase start → gentle accent

* `onset:true` (or the `phrase` event) means a new vocal phrase has started. Trigger a **soft** accent:
  a slow bloom (200–400 ms), a gentle colour lift towards the current vowel colour, or a one-off ripple from
  the voice form. Do not use a strobe or a full flash, because kicks already own those.
* Rate-limit to about one accent per 2 s (chopped vocals can produce several phrases per bar).
* `syllable:true` → tiny ripples or particle puffs inside the voice form.

## 4. Theme → SMART-mode descriptor bias

`theme.scores` is a slow (bars) vector. Use it as a **bias** added to SMART's scores, scaled by the score,
never as an override. Below are suggested biases on SMART's axes
`[energy, bright, rough, dense, perc, acid, sinister, organic]`, plus palettes and generator families
from `smart.js`:

| theme | axis nudges | palettes | generator families |
|---|---|---|---|
| fire | energy +, rough +, bright + | FIRE, TECHNO AMBER, SUNSET | PLASMA, SHARDS, RIDGES, VORTEX (flame/ember FX) |
| water | organic +, perc −, rough − | ICE, MAGENTA/CYAN | FLUID, RIBBONS, TERRAIN (waves), TORUS |
| space | sinister +, dense +, bright − | UV, BLACKLIGHT | TUNNEL, CUBEFIELD, ZOOMFRACTAL, WARP |
| love | bright +, sinister −, organic + | SUNSET, MAGENTA/CYAN, NEON | FLOWER, MANDALA, RINGMANDALA, RIBBONS |
| night | bright −, sinister + | TECHNO ICE, UV, BLACKLIGHT | LINETUNNEL, SCANLINES, RADAR, PILLARS |
| light | bright ++, sinister − | GOLD, TECHNO WHITE, SUNSET | LASERS, LASERFAN, RINGS, WARP |
| nature | organic ++, acid + | TOXIC, UV/LIME, ACID | FRACTAL, FLOWER, TERRAIN, CELLS |
| machine | organic −−, perc +, rough + | TECHNO WHITE, TECHNO RED, TECHNO ICE | GRID, BARGRID, SCANLINES, TILES, HEX, CONSQUARES |
| spirit | organic +, bright +, rough − | GOLD, UV | MANDALA, METATRON, YANTRA, DMT |
| dance | energy +, perc + | RAVE, NEON | STRIPES, SQUARES, LASERS, SPECTRUM |
| mind | acid ++, dense + | ACID, BLACKLIGHT, UV/LIME | DMT, ZOOMFRACTAL, FRACTAL, VORTEX + kaleido/swirl transforms |
| storm | rough +, sinister +, energy + | TECHNO ICE, ICE | SHARDS, LINETUNNEL, (lightning on accents) |
| gold | bright +, sinister − | GOLD, TECHNO AMBER | POLYHEDRA, METATRON, SHARDS (glints) |
| electric | energy +, rough +, perc + | NEON, BLACKLIGHT, MAGENTA/CYAN | LASERS, LASERFAN, PLASMA, CUBEFIELD |

Suggested math (in the SMART update):

```js
// theme bias: up to ±0.15 on an axis, and +0.5 on matching palettes/generators at score 1
for (const [name, s] of Object.entries(theme.scores)) {
  if (s < 0.15) continue;                       // ignore weak evidence
  const t = THEME_BIAS[name];                   // {axes:[...8 deltas], pals:[...], gens:[...]}
  for (let i = 0; i < 8; i++) D.v[i] = clamp01(D.v[i] + 0.15 * s * t.axes[i]);
  // ...and add 0.5*s to the pick score of t.pals / t.gens
}
```

* Act on **`top`** (scores ≥ 0.15). An empty `top` means no lyric theme: leave SMART alone.
* Change scenes only at phrase or section boundaries (the reactor's `phrase` events). A theme should influence
  the *next* pick, not cut the current scene.
* `hits` (the themes hit in the last second) can trigger a small themed sprite or particle burst, for example
  embers for fire or droplets for water, 1–2 s long, at most one every 4 bars.

## 5. Things to avoid

* Do not show any words or letters derived from the lyrics. The service does not send them on
  `voice` or `theme`. Keep it that way: no relaying of `asr` to projector pages.
* Do not use `vowel` as a hard switch on fast cuts: it flickers on consonants and between notes. Blend `vowels`.
* Do not let theme scores drive brightness or strobing directly. They are slow semantic hints.
* `presence` can briefly reach 0.3–0.5 on very vocal-like synth leads and on stacked, centred pads.
  Use 0.5 as the "voice" threshold and give it a 300 ms hold before showing big voice-only content.

## 6. Coordinator / Claude Haiku hook

Started with `--debug-text`, the service emits operator-only `asr` messages (committed words with
probabilities, the current hypothesis, and a confidence). A coordinator process on the laptop may
subscribe to them and send phrases to a cheap LLM to produce richer theme vectors. It should then publish
**theme scores only** to the visualizer, under the same `theme` schema (or merged into it). The local
`themes.yaml` path keeps working offline.
