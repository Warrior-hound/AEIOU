# aeiou voice reactor

This service analyses the vocals in the music live and sends features to the visualizer on
**`ws://localhost:8768`**. It reports vocal presence, loudness, pitch, voicing, **A/E/I/O/U vowels** and
phrase onsets at 100 Hz, plus lyric **themes** at 1 Hz. **No words are ever sent to the visuals.**
Everything runs offline on this laptop. Captured audio stays in memory: the rolling buffers hold 3–30 s.

* Protocol: `PROTOCOL.md`. Visualizer guidance: `INTEGRATION_NOTES.md`. Themes: `themes.yaml`.
* Operator monitor: http://localhost:8768/ (presence, pitch and vowel meters, theme bars, status). Recognised
  words appear only with `--debug-text` and the "operator debug" checkbox.

```
setup.bat                       create .venv (Python 3.12, torch cu128) + download models
run_voice.bat                   start (WASAPI loopback of the default output) + open the monitor
run_voice.bat --list-devices    list inputs;  --device "USB Audio" for the DJ mixer
run_voice.bat --debug-text      operator only: recognised words in the monitor and on the `asr` stream
run_voice.bat --no-asr          DSP + separator only;  --no-sep  DSP presence only (no GPU at all with both)
run_voice.bat --asr-model small.en   lighter ASR (about 1 GB less VRAM, weaker on singing)
```

## How it works

| stage | what | where | cost |
|---|---|---|---|
| capture | WASAPI loopback (reactor's approach, but stereo kept), silence filler when loopback stalls | `voice/capture.py` | – |
| DSP vocal isolation | 16 kHz, 40 ms STFT / 10 ms hop. Mask = centre-image similarity² × causal HPSS harmonic ratio × vocal band, with overlap-add resynthesis (30 ms delay) | `voice/dsp.py` | ~0.8 ms per hop |
| presence features | vocal/mix ratio, centre and harmonic ratios, YIN voicing, pitch jitter, envelope flux, syllabic modulation, formant-template fit, band ratios → logistic model (fitted) | `voice/engine.py`, `presence_model.json` | – |
| neural presence | **Open-Unmix UMX-L** (vocals) on the newest 1.0 s every 100 ms on the GPU. The vocal/mix energy of the newest 100 ms is combined with the DSP probability by a fitted logistic model | `voice/separator.py`, `sep_model.json` | 11–14 ms per call, ~0.5 GB |
| pitch | YIN (25 ms window, 65–1100 Hz) on the isolated vocal | `dsp.Yin` | – |
| vowels | pitch-adaptive cepstral envelope → **LPC formants (F1, F2, F3)** + 12 envelope cepstra → logistic classifier trained on VocalSet (train singers only), giving soft A/E/I/O/U probabilities and the current vowel with hysteresis | `dsp.VowelModel`, `vowel_model.json` | – |
| ASR | **faster-whisper large-v3-turbo**, int8_float16 on CUDA (Blackwell OK). Gated by vocal presence: no presence means no ASR. A segment is re-transcribed every 1 s, with LocalAgreement-2 commits, a word-probability threshold of 0.5 and a hallucination filter | `voice/asr.py` | 240–320 ms per pass, ~1.3 GB |
| themes | keyword hits + all-MiniLM-L6-v2 (CPU) word/phrase similarity to the themes in `themes.yaml` → scores with an e-folding decay of 12 bars | `voice/themes.py` | ~5 ms per phrase |

Priority: the process runs at BELOW_NORMAL priority with OMP, torch and CTranslate2 limited to 2 threads.

## Measured results (2026-11-17, this laptop, with the texture generator using the GPU at 35–99 %)

All test material is legally free, and train and test sets are disjoint (different singers, beds, TTS lines and songs):
VocalSet (CC BY 4.0, 20 trained singers, using the 15 train / 5 test singer split), JamendoLyrics (CC songs with
word timings), Windows SAPI TTS lines (David and Zira voices), synthetic sung vowels (Hillenbrand formants), and
synthetic psytrance/techno beds (kick, rolling bass, hats, centred acid lead, wide supersaw pads).
Vocals were mixed over the beds at a vocal-to-bed ratio of −12/−6/0/+6 dB, half of them with ping-pong delay and
reverb, and some as rhythmic chops. Raw outputs are in `eval_results/`.

### Vocal presence (`tools/fit_presence.py`, `tools/fit_separator.py`; 10 ms frames, ±150 ms around boundaries ignored)

| test set | DSP only | **DSP + UMX-L (default)** |
|---|---|---|
| all test frames: AUC / accuracy | 0.917 / 0.80 | **0.962 / 0.88** |
| synthetic psy/techno, **instrumental only**: false-positive frames | 7.7 % | **0.8 %** |
| vocals over beds at −6 / 0 / +6 dB: accuracy | 0.89 / 0.91 / 0.90 | 0.90 / 0.92 / 0.91 |
| vocals over beds at −6 / 0 / +6 dB: recall | 0.88 / 0.95 / 0.94 | 0.83 / 0.94 / 0.95 |
| vocals over beds at −6 / 0 / +6 dB: false positives | 10 / 12 / 14 % | 6 / 9 / 12 % |
| real CC pop/rock songs (JamendoLyrics): accuracy, recall | 0.67, 0.98 | 0.81, 1.00 |
| real songs, frames between annotated lyrics: false positives | 80 % | **48 %** |

Notes:
* The streaming UMX-L, in its offline form, separates real songs much better than the DSP mask (per-song AUC
  0.76–0.99, mean 0.92, against DSP 0.62–0.88). The 48 % false positives on real songs are partly label noise:
  JamendoLyrics only annotates lead-vocal words, so backing vocals and ad-libs count as "no voice".
  They are also partly real errors on centred lead instruments.
* An AudioSet tagger (AST) as a slow gate was evaluated and rejected: AUC 0.66–0.87 with 1–2 s windows, and too slow
  (`tools/eval_tagger.py`).

### Latency (`tools/eval_latency.py`: a vowel starts at a known sample over a psy bed at 0 dB, DSP path)

| output | VocalSet singers over bed: median / p90 | same, dry a cappella after digital silence |
|---|---|---|
| `presence` > 0.5 | 130 / 194 ms | 160 / 510 ms |
| `voiced` + correct `f0` | 100 / 132 ms | 140 / 202 ms |
| correct `vowel` | 110 / 308 ms | 190 / 570 ms |
| `onset` (phrase start) | 140 / 204 ms | 170 / 582 ms |

These are times from the true vocal onset to the frame that shows it, and include the 30 ms isolation delay
and the time the features need to build up evidence. Add the transport: **capture → WebSocket send p50 15–18 ms,
p99 36–49 ms** with the GPU workers running (2–3 ms with `--no-asr --no-sep`). The separator result arrives
~55 ms after its audio. The < 100 ms target is met by voicing/f0 and nearly by vowels (median), but not by
presence (130 ms median). Presence trades speed against false triggers on synths. The 20 ms attack and 30 ms
feature smoothing were tuned for this (`tools/tune_smoothing.py`).

### Vowels (`tools/eval_vowels_real.py`, `tools/eval_vowels.py`; 5 classes, chance 20 %)

| material | framewise accuracy | per-file majority |
|---|---|---|
| VocalSet **held-out singers**, sung arpeggios (moving pitch), dry | **0.77** | 0.84 |
| same, over psy bed at 0 dB / −6 dB | 0.74 / 0.71 | 0.84 / 0.84 |
| VocalSet held-out singers, sustained long tones, dry / bed 0 dB | 0.65 / 0.60 | 0.72 / 0.68 |
| SAPI TTS speech (vowel nuclei of spa/bay/see/go/two) | 0.47 | 0.60 |
| synthetic formant vowels (Hillenbrand men/women/children, 100–600 Hz) | 0.59 | 0.60 |

Typical confusions are I↔E, U↔O and A↔O, all between neighbours in formant space. Children's and very high
soprano vowels (> 500 Hz f0) are the weakest. The pure formant-rule classifier scores 0.89 on the synthetic
vowels but only 0.61 on real singers, and the learned model is the opposite. `VOICE_VOWEL_MODE=rule|blend|learned`
switches between them (`learned` is the default). Use `vowels` as blend weights, not as a hard switch.

### ASR + themes (`tools/eval_asr.py`, the full streaming pipeline with presence gate and separator; latency includes inference)

| test | result |
|---|---|
| TTS lines over psy/techno at +6 / 0 / −6 dB (6 mixes, 60 lines) | **WER 1.3–7.7 %**, theme recall **35/35** lines, **0/17** neutral lines produced a theme |
| sung "Row, row, row your boat" (6 VocalSet singers) over psy bed at 0 dB | WER 6–33 % (median ~17 %) |
| real CC songs (JamendoLyrics, 5 × 60 s, full mixes) | WER 16 / 23 / 29 / 46 / 61 % (the 61 % is a fast rap song) |
| **instrumental psy/techno beds (3 × 60 s) and 30 s of silence** | **0 words, 0 theme hits** |
| word latency (word sung → committed) | p50 1.6–1.7 s, p90 2.0–2.2 s |
| theme mapping on perfect transcripts | 14/14 lines and 0/18 neutral or generic pop lines (caveat: the keyword list was written together with these test lines, so treat this as a sanity check, not a benchmark) |

### Resources (live run: `--file` loop of a TTS-over-psy mix, ASR + separator on)

* VRAM: **+1.84 GB** total (Whisper turbo int8_float16 ~1.3 GB + UMX-L ~0.5 GB, including the CUDA context; MiniLM runs on the CPU).
  `--asr-model small.en` saves ~1 GB. `--no-sep` saves ~0.5 GB.
* CPU (100 % = one core): mean 54–73 % while vocals are present, with short peaks up to 2–3 cores during ASR passes
  (Whisper mel and CTranslate2 threads), and ~13 % at idle on silence. The DSP alone uses ~8 %.
* GPU time: UMX-L 11–14 ms every 100 ms (p99 150–200 ms when the texture generator saturates the GPU). Whisper
  runs 240–320 ms per pass, once per second, and only while someone sings.

## What works well

* **Silence and instrumental music stay silent**: no words and no themes. The ASR only runs when presence is high, and
  the hallucination filter, the probability threshold and LocalAgreement keep stray words out.
* Pitch/voicing (~100 ms), phrase onsets, and lyric themes from clear vocals (WER < 8 % on spoken lines over
  heavy beds, every theme line detected, ~1.7 s latency).
* Vowels on real sung material reach 0.6–0.77 framewise, which is plenty for colour/shape blending.

## What is unreliable

* **Presence on real, dense mixes**: centred lead synths, guitars and stacked pads can still score as voice (48 %
  false-positive frames between lyric lines on real songs). Give big voice-only visuals a 300 ms hold.
* Heavily effected vocals (vocoder, formant shifting, pitch-shifted chops) break the vowel and theme stages.
  Pitch, presence and syllables usually still work.
* Fast rap, non-English or non-lexical chants give high WER, and therefore few or no themes. Themes
  then simply stay at 0, which is safe.
* Real psytrance/techno with vocals could not be tested: no CC-licensed psytrance stems were available, so the
  psy/techno beds are synthetic. Please spot-check live with the monitor (Spotify via loopback) and adjust
  `sep_model.json`'s bias (`b`, lower means stricter) if presence triggers on leads.

## Reproducing

```
.venv\Scripts\python tools\fetch_testdata.py                   # JamendoLyrics subset (+ ccMixter, currently 403)
.venv\Scripts\python tools\remote_zip.py https://zenodo.org/api/records/1442513/files/VocalSet11.zip/content get testdata\raw\vocalset "^FULL/.*/(long_tones/straight|arpeggios/straight|excerpts/straight|excerpts/spoken)/[^/]+\.wav$"
powershell -ExecutionPolicy Bypass -File tools\make_tts.ps1    # SAPI speech lines + vowels
cd tools
..\.venv\Scripts\python fit_vowels.py && ..\.venv\Scripts\python eval_vowels_real.py
..\.venv\Scripts\python presence_data.py train && ..\.venv\Scripts\python presence_data.py test
..\.venv\Scripts\python fit_presence.py && ..\.venv\Scripts\python fit_separator.py
..\.venv\Scripts\python eval_latency.py && ..\.venv\Scripts\python eval_asr.py
..\.venv\Scripts\python ws_probe.py 60          # against a running service
```
