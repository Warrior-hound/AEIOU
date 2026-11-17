# aeiou reactor protocol (v1)

One port serves both: **`ws://localhost:8766`** (JSON over WebSocket, one message per text
frame) and **`http://localhost:8766/`** (the live monitor page). `GET /stats` returns service
stats as JSON.

## Clock

All times are **seconds on the server clock `time.perf_counter()`** (Windows
QueryPerformanceCounter, system-wide, sub-µs resolution). Field names:

* `ts`: when the server sent the message.
* `t`: when the analysed audio was captured (the onset or event time in the audio).
* `at`: when a visual should fire. This is already compensated: `at = t_beat − offset`.
* `t_beat`: the predicted beat time on the audio (loopback) timeline, before compensation.

**Clock sync (browser):** send `{"type":"ping","id":n,"t0":performance.now()/1000}`. The reply is
`{"type":"pong","id":n,"t0":…,"server_t":…}`. Then `offset = server_t − (t0 + recv)/2`; keep
the sample with the smallest RTT (`recv − t0`), and `local = server − offset`. On localhost the RTT is
about 0.2–0.3 ms, so the estimate is good to under 0.2 ms. `js/reactor.js` in the visualizer already does
exactly this.

## Latency compensation

`offset_ms` (config.json, monitor slider, `--offset-ms`, or `{"type":"set","offset_ms":x}`):
how many ms **earlier** than the loopback beat time visuals should fire. Set it to
*(display/projector lag + render lag) − (audio output lag after the loopback tap)*. It applies
to all predictive outputs: `beat`/`beat_schedule` `at`, frame `beat_phase`/`bar_phase`
(evaluated at `ts + offset`), `next_beat`, `next_downbeat`, `drop_eta`, `phrase.at`, and OSC.
Onset events (kick/snare/hat) cannot be predicted. They are pushed immediately with their real
timestamps, plus `kick_expected` on beat messages for four-on-the-floor music (see below).
The monitor's calibration tools measure the value; see the README.

## Streams and subscription

New connections get `frame` and `event` messages. To change that, send
`{"type":"subscribe","streams":["frame","event","ai","teacher"]}`.

| stream | messages |
|---|---|
| `frame` | `frame` at `fps` (default 100 Hz) |
| `event` | kick/snare/hat, beat_schedule, beat, phrase, change, state, drop, breakdown, build_start, silence, track_change, downbeat_fix, descriptors (1 Hz), tags (CLAP), stats (1 Hz) |
| `ai` | compact `ai` message at 30 Hz |
| `teacher` | `teacher` (shadow teacher beats; only with `--teacher`) |

## Messages (server → client)

### `hello` (on connect)
`{type, protocol:1, ts, clock:"perf_counter", device, sr, hop, frame_hop, offset_ms, lead_ms, fps, teacher, nn, session, spectrum_freqs[48]}`

### `frame` (~100 Hz)
| field | range | meaning |
|---|---|---|
| `ts`, `seq`, `audio_t` | s | send time, counter, capture time of the newest analysed sample |
| `level` | 0..1 | overall level, fast attack / ~100 ms release, auto-gain |
| `energy` | 0..1 | slow overall intensity (0.25 s attack / 0.8 s release, 30 dB window) |
| `sub` `bass` `lowmid` `mid` `high` | 0..1 | bands 20–60 / 20–200 / 200–800 / 800–3500 / 3.5k–16k Hz. Each has a fast attack and 100–140 ms release, plus **long-term auto-gain** (ceiling follows peaks, decays 0.6 dB/s, 24 dB window), so quiet and loud songs both use the full range |
| `centroid`, `brightness` | 0..1 | spectral centroid (log 100 Hz–10 kHz), and the high-band share |
| `loudness_db` | dBFS | raw RMS level (not normalised) |
| `kick_env` `snare_env` `hat_env` | 0..1 | flash envelopes: jump to the onset strength, decay τ = 120 ms |
| `spectrum` | 48 × 0..1 | log-spaced 30 Hz–16 kHz (centres in `hello.spectrum_freqs`), global AGC with a 50 dB range |
| `bpm` | | current tempo (0 until locked) |
| `beat_phase` | 0..1 | phase within the beat **at display time** (`ts + offset`) |
| `beat_count` | int | index of the current beat |
| `bar_beat` | 0..3 | position in the bar (0 = downbeat) |
| `bar_phase` | 0..1 | (bar_beat + beat_phase)/4 |
| `bar_count`, `bar_in_phrase` | int | bar counter; bar index within the 32-bar phrase (`%8`, `%16` for 8/16-bar). Re-anchored on drops and track changes |
| `downbeat` | bool | true during the first quarter of beat 1 |
| `tempo_conf`, `downbeat_conf` | 0..1 | stability of tempo/phase (gate big visual moves on > 0.5) and of the bar position |
| `next_beat`, `next_beat_index` | s, int | fire time of the next beat (compensated, server clock) |
| `next_downbeat` | s | fire time of the next bar start |
| `state` | str | `silence` `intro` `normal` `build` `drop` `breakdown` `lift` (energy lift without an EDM set-up, e.g. a pop chorus; up to 16 bars) |
| `build` | 0..1 | build-up progress (riser, roll density and phrase position) |
| `drop_eta` | s or null | predicted drop time (next 8-bar phrase boundary) while in `build` |
| `novelty` | 0..1 | magnitude of the last bar-level change |
| `acid` | 0..1 | resonant-squelch envelope (peaky 300 Hz–3.5 kHz energy) |
| `flavor`, `flavor_conf` | str, 0..1 | `psy` / `techno` / `other`, smoothed over ~16 bars |
| `silence` | bool | |
| `offset_ms` | | current compensation |
| `waveform` | 64 × −1..1 | only with `"waveform": true` in config.json |

### Onsets: `kick` / `snare` / `hat`
`{type:"kick", ts, t, strength:0..1, lat_ms}`. These are pushed immediately when detected. `lat_ms` =
send time − capture time (typically 4–10 ms). The detectors (see RESEARCH.md §3) are
tuned so a psytrance rolling bassline does not fire `kick`.

### Beats
* `beat_schedule`: sent about `lead_ms + max(offset,0)` (default 60 ms) **before** the beat:
  `{type, ts, index, t_beat, at, bar_beat, downbeat, bar, bpm, conf, kick_expected, bar_in_phrase?}`.
  Schedule your flash for `at` (convert it to the local clock). This is the most precise path.
* `beat`: the same fields, sent **at** `at` by a high-resolution timer (lateness p50 below 1 ms, see
  stats `beat_late_*`). Use it if you don't want to schedule.
* `kick_expected: true` means the last 8 beats all had kicks on the beat (4/4). You may flash
  the "kick" visual on `beat_schedule.at` to get zero-latency kicks.

### Structure and changes
* `state` `{state, t}`: on every state change.
* `drop` `{t, how:"kick"|"bass"}`: `kick` fires on the first full-strength kick after a ≥4-bar build or
  breakdown (no added latency). `bass` is the beat-level fallback (`t` is back-dated; arrives ~1
  beat late).
* `lift` `{t, jump_db}`: an energy lift without a drop set-up (chorus, swell, layer stack). Use it for "peak" visuals instead of drop visuals.
* `build_start`, `breakdown`, `silence`, `track_change {gap}` (sound after more than 1.5 s of silence resets tempo
  and structure), `downbeat_fix {source?}` (the bar position was re-aligned on a drop, or by the teacher when `source:"teacher"`).
* `phrase` `{t, t_beat, at, bars:8|16|32, bar}`: on downbeats that start an 8/16/32-bar phrase.
* **`change`** `{t, at, kind, kinds[], magnitude:0..1, bar?, fast?}` (`at` = `t − offset`, display clock): a musical change, for pattern switches.
  `kind` is one of:
  `kick_out` (fast: ~1 beat after the first missing kick), `kick_return` (fast: on the
  returning kick; this is the techno/psy "drop"), `kick_in`, `layer_in`, `layer_out` (hats/snare/acid
  entering or leaving), `bass_change`, `timbre_change`, `track_change` (big novelty plus a tempo
  jump, as in a DJ transition). Bar-level changes are snapped to the bar's downbeat (`t`) and arrive about
  1 bar later. Use `fast` changes and `drop`/`phrase` for on-the-beat cuts.

### `descriptors` (1 Hz, smoothed over several bars)
`{type, ts, energy, intensity, brightness, darkness, roughness, density, melodic, percussive, organic,
harmonic_ratio, acid, mood:"major"|"minor", mood_conf, key, tempo_class:"slow|mid|fast|psy-fast|very-fast", bpm,
flavor, flavor_conf, onset_rate, state, novelty, tags?:{prompt:prob}, tags_relative?, top_tags?}`.
`percussive` = 1 − `melodic`. `darkness` = 0.6·(1 − brightness) + 0.4·(minor-mode confidence). `organic` =
melodic·(1 − roughness) is a crude proxy. Values are 0..1, adaptively normalised over
~2 minutes. `melodic` comes from a median-filter HPSS ratio. Mood/key are a Krumhansl profile match on an
8 s chroma (low confidence on drum-heavy music). `tags` is the latest CLAP result when the server runs
with `--clap`.

### `tags` (CLAP, every ~3 s, with `--clap`)
`{type:"tags", tags:{prompt:prob}, scores:{…same…}, relative:{prompt:prob}, top:[3], top_relative:[3], ms}`.
`relative` removes each prompt's running-mean logit (CLAP strongly prefers "hard industrial techno" for any
dense electronic music). Use it for "what changed", and `tags` for absolute labels. Prompts are in `clap_prompts.json`.
Model: `laion/clap-htsat-unfused` via transformers, on the GPU, in a separate process. It embeds the last
7 s from an in-memory buffer (never written to disk). It takes about 70–100 ms per call on the RTX 5080.

### `ai` (stream `ai`, 30 Hz): compact features for the img2img engine
`{type:"ai", ts, e:energy, l:level, b:bass, m:mid, h:high, c:centroid, k:kick_env, s:snare_env,
bpm, bp:beat_phase, br:bar_phase, st:state, bu:build, ph:bar_in_phrase}`.
`--ai-push ws://localhost:8765` also pushes these to the AI engine as `type:"audio_features"`
(latest-only, auto-reconnect).

### `teacher` (with `--teacher`)
`{type, ts, beats[], downbeats[], until, sections[{t,kind}], bpm, run_ms, device}`. These are Beat This!
beats finalised with ≥4 s of lookahead, on the server clock.

### `stats` (1 Hz)
`proc_p50/p99_ms` (analysis time per audio block), `queue_p50/p99_ms`, `onset_out_p50/p99_ms`
(block arrival → onset sent), `beat_late_p50/p99_ms`, `capture_max_gap_ms`, `input_latency_ms`,
`clients`, `teacher`, `clap`, `nn`, `session`.

## Messages (client → server)

| message | effect |
|---|---|
| `{"type":"ping","id","t0"}` | → `pong` |
| `{"type":"subscribe","streams":[…]}` | choose streams |
| `{"type":"set","offset_ms":x,"persist":true}` | latency compensation (saved to config.json) |
| `{"type":"set","lead_ms":x}` / `{"type":"set","fps":n}` | beat notice / frame rate |
| `{"type":"nudge","ms":±x}` | shift the beat phase |
| `{"type":"tap","server_t":t}` | tap tempo (≥4 taps lock tempo+phase for 20 s) |
| `{"type":"tempo","factor":2 or 0.5}` | double / halve |
| `{"type":"downbeat","server_t":t}` | "this beat is the 1" |
| `{"type":"resync"}` / `{"type":"unlock"}` | re-lock phase / leave manual lock |
| `{"type":"session","action":"start"/"stop","name"?}` | event logging to `eval/live_sessions/NAME.jsonl` (timestamps only, never audio) |
| `{"type":"mark","kind":"tap/drop/build/breakdown/lift","server_t"}` | optional human markers in the session log |
| `{"type":"stats"}` | → `stats` |

## Mapping for `js/reactor.js`

The visualizer's `mapReactorMessage` already reads `bass`, `lowmid`, `mid`, `high`, `level`, `energy`,
`build`, `bpm`, `beat_phase`, `beat_count`, `ts`, `next_beat`, `next_beat_index`, `spectrum` from
frames. It treats message `type` strings `kick`, `snare`, `hat`, `beat`, `drop`, `breakdown` as events, and it
handles `pong` with `t0` and `server_t`. Its current MAPPING SECTION also handles `phrase`, `build_start`, `descriptors` (energy/brightness/roughness/
density/percussive/acid/darkness/organic + `tags` as `{prompt:prob}`), `flavor`, and `change` (`kind`,
`magnitude`, `at`). The reactor sends exactly those field names. Remaining differences:
* `beat_schedule` (precise future beat with `at`) is not mapped. The mapper fires on `beat` (sent at `at`), which is fine.
* `change.magnitude` is 0..1. The mapper's default when it is missing is 2.5, so scale it if you threshold it.
* `flavor` is `psy`/`techno`/`other`. `other` maps to undefined in the mapper (intended).
* `lift` (a chorus-style energy rise) is not mapped. Treat it as a softer `drop`.
* Bar-level `change` events arrive about 1 bar after `at` (they are snapped to the bar start). Fast ones
  (`kick_out`, `kick_return`) arrive about 1 beat late or instantly.

## OSC output (optional, e.g. HeavyM Pro)

`--osc 127.0.0.1:PORT` or `--osc osc.json` (copy `osc.example.json`). HeavyM's default OSC
port was not verified, so set it to whatever HeavyM's OSC preferences show. All values are floats
0..1. Defaults:

| trigger | address | notes |
|---|---|---|
| each predicted beat | `/tempo/tap` (value 1.0) | sent at `at − osc.offset_ms`, so the tap lands on the beat |
| BPM (off by default) | `/tempo/bpm` | `(bpm − bpm_min)/(bpm_max − bpm_min)`, configurable |
| drop | `/sequences/playnext` | |
| kick | `/sequences/edited/groups/1/opacity/value` | pulse to 0.5–1.0 by strength, exponential decay (120 ms) at 30 Hz |
| bass envelope (off) | `/master/opacity/value` | 30 Hz |
| breakdown (off) | `/autopilot/toggle` | |
