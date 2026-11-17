# aeiou voice protocol (v1)

One port serves both: **`ws://localhost:8768`** (JSON over WebSocket, one message per text
frame) and **`http://localhost:8768/`** (the operator monitor, `monitor.html`). `GET /stats`
returns the current `status` message as JSON.

**Party rule:** no text or lyrics are ever displayed. The service never sends words on the
`voice`, `theme` or `status` streams. Recognised text exists only on the operator-only `asr` stream,
which is **off** unless the service is started with `--debug-text` (alias `--asr-text`), and
a client must subscribe to it explicitly. Never connect a projector or visualizer client to `asr`.

## Clock

All times are seconds on the server clock `time.perf_counter()` (Windows QPC, system-wide). This is
the same clock as the music reactor on port 8766, so the two services' timestamps can be compared.
* `ts`: when the server sent the message.
* `t`: when the newest audio that the message describes was **captured** (the arrival time of the
  WASAPI packet, minus the hops still queued). The features describe audio from about 40 ms before `t`.
  `algorithmic_delay_ms` in `hello` gives the *measured* median time from a real vocal onset until the
  output shows it, which includes the evidence build-up (see README).

Clock sync (browser): send `{"type":"ping","id":n,"t0":performance.now()/1000}`. The reply is
`{"type":"pong","id":n,"t0":…,"server_t":…}`, and `offset = server_t − (t0 + recv)/2` (this is the
same method as the reactor; `js/reactor.js` already implements it).

## Streams and subscription

A new connection gets `hello`, then the `voice`, `theme` and `status` streams. To change that, send
`{"type":"subscribe","streams":["voice","theme","status"]}`. Add `"asr"` only from operator tools:
if the server is in party mode it answers with `{"type":"error",...}` and leaves `asr` off.

| stream | messages | rate |
|---|---|---|
| `voice`  | `voice`, `phrase` | 100 Hz by default (`--voice-hz 50` sends every 2nd hop; flags are OR-ed, so none are lost) |
| `theme`  | `theme` | 1 Hz |
| `status` | `status` | 1 Hz |
| `asr`    | `asr` (operator only, needs `--debug-text`) | when words are committed (about 1 Hz while someone sings) |

## Client → server

| message | effect |
|---|---|
| `{"type":"subscribe","streams":[…]}` | choose the streams |
| `{"type":"ping","id":n,"t0":x}` | clock sync → `pong` |
| `{"type":"set","bpm":x}` | tempo for the theme decay, which is measured in bars (forward the reactor's `bpm`; the default comes from `--bpm`, 140) |
| `{"type":"hello"}` | resend `hello` |

## Messages (server → client)

### `hello` (on connect)
```json
{"type":"hello","protocol":1,"service":"aeiou-voice","ts":123.456,"clock":"perf_counter",
 "device":"Speakers (Realtek(R) Audio) [Loopback]","sr":48000,"analysis_sr":16000,"hop_ms":10,
 "voice_hz":100,"vowels":["A","E","I","O","U"],
 "themes":["fire","water","space","love","night","light","nature","machine","spirit","dance","mind","storm","gold","electric"],
 "party_mode":true,"asr":{"state":"idle","model":"large-v3-turbo",...},
 "separator":{"state":"ready",...},"theme_hints":{"fire":"red/orange/yellow palette, ...",...},
 "algorithmic_delay_ms":{"presence":130,"pitch":100,"vowel":110,"loudness":45}}
```

### `voice` (100 Hz)
| field | range | meaning |
|---|---|---|
| `seq` | int | message counter |
| `ts`, `t` | s | send time; capture time of the newest analysed audio |
| `presence` | 0..1 | **vocal presence**: a fitted logistic model on the DSP vocal-isolation features (10 ms), combined with the streaming UMX-L neural separator's vocal energy (every 100 ms), with a 20 ms attack and 250 ms release. Above 0.5 means "a voice is there". It is exactly 0 on digital silence. Measured onset latency is ~130 ms median |
| `loudness` | 0..1 | loudness envelope of the isolated vocal (auto-gain over a 36 dB window, 10 ms attack and 120 ms release), **gated by presence**, so it stays near 0 without vocals |
| `voiced` | bool | a pitched voice is present now (YIN periodicity, and presence > 0.3) |
| `voicing` | 0..1 | raw periodicity (1 − YIN aperiodicity) of the isolated vocal. Not gated |
| `f0` | Hz or 0 | smoothed fundamental, 65–1000 Hz. It is 0 when not voiced |
| `note` | MIDI float or null | `69 + 12·log2(f0/440)` |
| `pitch` | 0..1 or null | `log(f0/80)/log(1000/80)`, convenient for mapping |
| `vowels` | {A,E,I,O,U}: 0..1 | soft vowel probabilities (they sum to 1, smoothed with τ≈50 ms). When not voiced they relax to 0.2 each |
| `vowel` | "A"…"U" or null | current vowel (argmax with hysteresis). It is null when not voiced |
| `onset` | bool | **vocal phrase start** in this message (presence crossed 0.55 after ≥ 350 ms below 0.3) |
| `syllable` | bool | syllable/note onset inside a phrase (vocal level jump > 9 dB, at least 120 ms apart). Useful for chopped vocals |
| `phrase` | bool | inside a vocal phrase (it ends after 600 ms of presence < 0.3) |
| `F1`, `F2` | Hz | only with `--formants` (debug) |

Example:
```json
{"type":"voice","seq":5012,"ts":8123.4561,"t":8123.4519,"presence":0.874,"loudness":0.62,
 "voiced":true,"voicing":0.91,"f0":311.6,"note":63.04,"pitch":0.537,"vowel":"A",
 "vowels":{"A":0.71,"E":0.05,"I":0.02,"O":0.17,"U":0.05},"onset":false,"syllable":false,"phrase":true}
```

### `phrase` (event, on the `voice` stream)
`{"type":"phrase","ts","t","presence","loudness","vowel"}` is sent once at each vocal phrase start,
at the same moment as the `voice` message with `onset:true`.

### `theme` (1 Hz)
```json
{"type":"theme","ts":8124.0,"scores":{"fire":0.62,"water":0.0,"space":0.08,...},
 "top":["fire","night"],"confidence":0.41,"hits":["fire"],"decay_bars":12,"bpm":145}
```
| field | meaning |
|---|---|
| `scores` | 0..1 per theme (from `themes.yaml`). Each confident keyword hit raises a score (`s ← 1−(1−s)(1−0.55·p)`), and weaker hits come from embedding similarity. Scores decay with an e-folding time of `decay_bars` bars, so a theme fades over about 16–32 bars unless the lyrics reinforce it |
| `top` | up to 3 themes with score ≥ 0.15, strongest first. Empty means no lyric theme, so keep the default look |
| `confidence` | 0..1, the decaying mean ASR word probability behind the hits |
| `hits` | the themes hit during the last second. Use them as a "keyword class" pulse (theme names only, never words) |

With no vocals all scores stay 0 and decay to 0. The ASR only runs while vocal presence is high.

### `status` (1 Hz)
`{type, ts, uptime, device, clients, proc_ms_p50, proc_ms_p99, capture_to_send_ms_p50, capture_to_send_ms_p99,
queue, phrases, presence_model, cpu_pct, rss_mb, gpu_util, vram_used_mb, vram_total_mb, vram_self_mb?, asr:{state,
model, compute, runs, words, dropped_low_conf, dropped_hallucination, infer_ms_p50, word_latency_ms_p50, ...}}`.
`separator:{state, calls, fitted, infer_ms_p50, infer_ms_p99, result_lag_ms_p50, nn_db}`.
`capture_to_send_ms` is the time from the WASAPI packet arrival to the WebSocket send. `asr.state` is
`loading | idle | listening | error`. `vram_self_mb` is missing on Windows/WDDM, which does not report
per-process VRAM.

### `asr` (OPERATOR ONLY, needs `--debug-text` and an explicit subscription)
```json
{"type":"asr","ts":8125.1,"text":"fire is burning","words":[{"w":"fire","p":0.98},{"w":"is","p":0.95},{"w":"burning","p":0.97}],
 "confidence":0.93,"hypothesis":"fire is burning higher","latency_ms":1450,"source":"mix","themes_hit":["fire"]}
```
`text`/`words` hold the newly **committed** words (LocalAgreement-2, probability ≥ `--asr-min-prob`),
and `hypothesis` is the current unconfirmed transcript of the open vocal segment. Use it for the
operator's debug view, or for a coordinator process that maps phrases to themes (for example with an
LLM). The visualizer itself must never receive or render it.

## Configuration

* `themes.yaml`: the theme list, keywords, descriptions (for the embeddings) and the decay/threshold settings.
* CLI: `--device`, `--list-devices`, `--file`, `--voice-hz`, `--no-asr`, `--no-sep`, `--asr-model`
  (`large-v3-turbo` by default, or `small.en` for low VRAM), `--asr-source mix|vocal|sep`, `--asr-language`,
  `--asr-min-prob`, `--bpm`, `--debug-text`, `--formants`, `-v`.
