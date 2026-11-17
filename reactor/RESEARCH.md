# aeiou reactor — research notes and design decisions

Date: November 2026. Target: Windows 11 laptop (RTX 5080), Python 3.12, live input from WASAPI
loopback (Spotify) and later a DJ mixer's booth/rec output. The music is mostly **psytrance
(138–150 BPM) and techno (125–140 BPM)**. The goal is visuals that land exactly on the music:
accuracy, low latency and robustness come before novelty.

Every claim below was checked against a live source during this session (links at the end of
each section). Where a fact could not be confirmed, the text says so.

---

## 1. Beat / downbeat tracking: what exists and what installs

| System | Type | Reported accuracy | Installs on Win + Py 3.12? | Verdict |
|---|---|---|---|---|
| **BeatNet** (Heydari 2021) | CRNN + particle filter, online | GTZAN F ≈ 75.4 at 20 ms latency (from the TISMIR 2024 comparison table) | Pure-Python wheel, but needs madmom and PyAudio. The README warns madmom 0.16.1 breaks on Python ≥3.10 and NumPy ≥1.24 | Not used. Accuracy is close to the simpler options, and the dependency stack is heavy |
| **BeatNet+** (TISMIR 2024) | Two-stage, causal joint beat+downbeat | Beats all online methods on beat/downbeat F1 per its authors; ~2× lower latency than BEAST | Source install, depends on madmom | Not used (dependency risk, no Windows wheel) |
| **BEAST** (ICASSP 2024) | Streaming Transformer | GTZAN beat F1 80.0, downbeat 46.8 at 46 ms latency | Research code | Not used: downbeat accuracy is low and latency is higher |
| **Zero-latency PLP tracker** (Meier, Chiu, Müller, TISMIR Oct 2024) | Predominant local pulse with **beat lookahead** | F1 74.7 at **0 ms**; lookahead costs −0.4 points at 116 ms and −2.3 at 581 ms | Concept | **Adopted as a concept**: predict beats ahead with a pulse model, and gate visuals on stability |
| **madmom** (CPJKU) | RNN beat activation + DBN; online (causal LSTM) mode | Reference online tracker | The PyPI 0.16.1 release is broken on 3.12. **`pip install --no-build-isolation git+https://github.com/CPJKU/madmom` (0.17.dev0) built and ran here on 3.12** | Optional neural activation (see §8). Costs about 4 ms CPU per 10 ms frame |
| **Beat This!** (Foscarin et al., ISMIR 2024) | Offline transformer, no DBN | State of the art offline; GTZAN was a held-out test set | `pip install beat_this`. Runs on **torch 2.11 + cu128 on the RTX 5080** | Used as the **teacher** (offline labels plus a live in-memory shadow evaluation). Not causal, so not on the live beat path |
| **aubio** | Classic DSP tempo/onset | Older; used by LedFx | Official wheels are not guaranteed on Win/3.12; the `aubio-ledfx` fork ships cp312 win wheels | Not needed. Our own DSP does the same job with better control |
| **Essentia** | Big C++ library | — | **No Windows wheels on PyPI** (Linux/macOS only); docs recommend WSL | Disqualified |
| **BTrack** | C++ real-time tracker | — | No maintained Python wheel | Not used |

**Decision:** a custom causal DSP tracker (numpy/scipy) built on ideas from this literature:
SuperFlux-style onset strength, autocorrelation tempo with octave handling, a comb-filter phase
estimate driving a **2nd-order PLL that owns a beat clock**, and **predictive commits** of beats
`lead` seconds ahead (the PLP-lookahead idea). On top of that it adds an **optional neural
activation** (madmom online RNN) as the onset-strength source when CPU allows. Beat This!
runs only as the teacher. Everything installs from wheels on Python 3.12, except madmom, which
is optional and builds from git.

Sources: [BeatNet](https://github.com/mjhydri/BeatNet), [BeatNet+ TISMIR](https://transactions.ismir.net/articles/10.5334/tismir.198),
[BEAST arXiv 2312.17156](https://arxiv.org/html/2312.17156), [Zero-latency PLP tracker TISMIR](https://transactions.ismir.net/articles/10.5334/tismir.189),
[Beat This! arXiv 2407.21658](https://arxiv.org/pdf/2407.21658), [beat-this PyPI](https://pypi.org/project/beat-this/),
[madmom](https://github.com/cpjku/madmom), [aubio-ledfx](https://pypi.org/project/aubio-ledfx/),
[Essentia install docs](https://essentia.upf.edu/installing.html).

## 2. Onset detection

* **SuperFlux** (Böck & Widmer, DAFx 2013): spectral flux on a log-filtered spectrogram, with a
  **maximum filter along frequency** applied to the reference frame. It cuts false positives
  from vibrato and tremolo by up to 60% and is causal, so it works in real time. Used here
  for the beat onset-strength function: 64 log bands, max filter ±1 band, lag 2 frames
  (10.7 ms), low-frequency bands weighted ×2.
* Adaptive thresholds: classic median/mean-plus-offset thresholds. We use a hysteresis +
  refractory + ceiling-relative energy rule (see §3), because the drum classes need different
  behaviour.

Sources: [SuperFlux DAFx paper](https://dafx.de/paper-archive/details/0oee-99Z88WL7pSo749gcA),
[CPJKU/SuperFlux](https://github.com/CPJKU/SuperFlux), [madmom onsets](https://madmom.readthedocs.io/en/v0.16/modules/features/onsets.html).

## 3. Kick / snare / hi-hat in real time

The literature splits into (a) band-split onset detection and (b) neural ADT (CNN/CRNN,
per-class onset networks; NMF-based real-time ADT at DAFx 2014). Neural ADT models are
trained on acoustic drum kits and need causal variants. We found no maintained, pip-installable,
causal ADT model for Windows. The DAFx NMF paper also notes that hats coincide with kicks and
snares and get confused.

**Decision: band-split detectors at a 128-sample hop (2.7 ms @ 48 kHz)** with
time-domain IIR filters (no FFT window delay):

* **Kick:** 35–130 Hz band. The reference is the **maximum** of the previous ~26 ms of window energies.
  This makes it immune to bass-waveform ripple and beating (a key failure we measured on
  sustained basses). It fires on a dB rise or on a rise relative to the band's long-term ceiling,
  and **rejects onsets whose rise is mostly 160–400 Hz** (snare bodies, toms, synth stabs). With these
  rules the psytrance rolling bassline (kick-bass-bass-bass) produced **no false kicks** on the
  synthetic psy track.
* **Snare/clap:** 1–5 kHz band. Confirmed 3 hops later: it must be sustained (rejects kick clicks), must not
  be a hat (energy-increment ratio versus the >7 kHz band), and must be **noise-like** (spectral
  flatness in 1–5 kHz above 0.25, which rejects synth chords and vocals).
* **Hat:** >7 kHz, accepted only if the 1–5 kHz band did not rise with it.

## 4. Tempo and phase: predicting beats ahead

* Tempo: autocorrelation of 8 s of onset strength. A harmonic comb plus a penalty for energy at half
  the period, and a broad log-normal prior around 125 BPM. Then a **metrical-level choice**
  among {×1, ×2, ×½, ×1.5, ×⅔} by "pulse salience" (mean onset strength on the best-aligned
  pulse train, which is unbiased towards slow levels). Conventions are applied explicitly: below 80 BPM
  counts double, and 80–96 BPM with a snare on every beat counts double (DnB). A
  hysteresis requires about 1.4 s of consistent evidence before an octave or 3:2 change.
* Phase: a comb-filter phase estimate over 6 s feeds a **2nd-order PLL** (phase gain 0.06,
  frequency gain 0.012 per update at ~47 Hz). Large disagreements re-lock only after
  ~1 bar when kicks are present (faster when the recent kicks themselves agree on a shifted
  grid). Without kicks (breakdowns, off-beat hats) the threshold is ~8 bars: a **flywheel**.
* Prediction: each beat is **committed `lead` seconds before it happens** with its predicted
  time. The server then fires it at `t_beat − offset` on a high-resolution timer and also sends a
  `beat_schedule` message ahead of time, so the browser can schedule to `performance.now()` itself.
  The browser clock is synced by ping/pong (minimum-RTT sample). The evaluation measures the cost of
  committing 200 ms ahead (`beat_F_lead200`).
* **Neural activation (measured, adopted):** madmom's causal online beat RNN runs in a
  separate process (no GIL contention), and its activation is blended 0.8:0.2 with the DSP flux
  for tempo and phase only. On the Ballroom dev split, beat F went from **0.687 (DSP only) to
  0.857** with it. Onsets stay DSP because that path has lower latency.
* **Kick-locked PLL (psy/techno):** when at least 75% of the last 16 beats carry a kick, the PLL phase error
  is taken from the kick onsets themselves. The kick-timing bias is self-calibrated against
  the onset-strength comb per track, because real sub-heavy kicks are detected 10–30 ms later than
  the perceived beat. Tempo changes are blocked while the kick inter-onset interval confirms the tempo,
  and they are held for about 7 s in breakdowns of four-on-the-floor tracks. On the psy track "Cenotes –
  Gnomadelic" this took 20 s-segment F from mostly 0.2–0.6 to mostly 0.97–1.0. The
  failure it fixed was a tempo lock at 4:5 of 148 BPM, caused by the rolling 16th bass.
* **Teacher-assisted bars (optional, `--teacher`):** Beat This! re-analyses the last 24 s every 3 s
  on the GPU. Its downbeats, finalised at least 4 s in the past, vote on the bar position (index mod 4) of
  the reactor's own beats. This is causal, because it only uses past audio. On 8 free dev tracks, downbeat F went from
  0.40 to 0.54 against the teacher's offline labels.
* Bars / downbeats: per-beat evidence (harmonic novelty, crash, kick, sustained-bass change,
  backbeat snare pattern) accumulated per position mod 4 with hysteresis. **Drops force the
  downbeat and anchor the phrase counter.** Phrase counters (bar in 8/16/32) count from that
  anchor, because EDM, psy and techno sections start on 8/16-bar boundaries.

## 5. Structure: build / drop / breakdown / changes

* Drop detection literature: Yadati et al., ISMIR 2014 ("Detecting Drops in EDM"). They found
  drops highly variable and modelled them as a "watershed" moment after a build. rekordbox's phrase
  analysis labels Intro / Up (build) / Down (breakdown) / Chorus / Outro, has a "high mood"
  mode for EDM, and users report it is error-prone and editable.
* **Our model (causal):** per-beat features (sustained bass relative to loudness, i.e. the 30th
  percentile of low-band energy so kicks don't count as bass; kick density; high-band and
  centroid slope = riser; snare-roll density) drive a state machine
  intro / normal / breakdown / build / drop. A **drop fires on the first full-strength kick after a
  ≥4-bar build or breakdown (zero added latency)**, or otherwise from the beat-level bass-return
  test. Build progress combines riser, roll density and the phrase position (builds end on
  8/16-bar boundaries), and `drop_eta` predicts the next phrase boundary.
* **Drop vs lift:** a `drop` requires an EDM-style set-up. That means a build of at least 4 bars with progress
  ≥ 0.4, or a breakdown of at least 4 bars with the kick absent for at least 2 bars after an established groove. Any
  other energy rise (pop chorus, orchestral swell such as "Viva la Vida") becomes `lift`
  (state `lift`), so non-EDM music does not raise false drop alarms.
* For psy/techno, where real drops are rare, the "kick returns" moment is the event: fast
  `change: kick_out` (about 1 beat after the first missing kick) and `change: kick_return`
  (instant, on the returning kick). Per-bar novelty (a fingerprint of loudness, sustained bass,
  hi band, centroid, flatness, per-instrument onset counts, rolling-bass pulses, acid and a
  16-band spectrum, z-scored, distance to the current segment's mean) emits typed `change`
  events at bar starts: layer_in/out, bass_change, timbre_change, track_change.

Sources: [Yadati et al. ISMIR 2014](https://archives.ismir.net/ismir2014/paper/000297.pdf),
[rekordbox phrase analysis guide](https://manuals.plus/rekordbox/alphatheta-phrase-analysis-manual),
[VirtualDJ forum on phrase analysis accuracy](https://virtualdj.com/forums/257055/Wishes_and_new_features/Phrase_Analysis.html).

## 6. What the pro tools expose (and what we copied)

* **Synesthesia** audio uniforms (official docs): per-band `Level` (smoothed 0–1), `Hits`
  (spikes on isolated transients), `Time` (clocks that run faster when a band is loud),
  `Presence`, `OnBeat`, `BeatTime`, `BPM`, `BPMConfidence`, BPM-locked sine/triangle LFOs,
  `FadeInOut`, `Intensity`. → We provide equivalents: band levels with auto-gain, onset
  envelopes, a beat clock and phase, tempo confidence, energy, and a build/state layer that
  Synesthesia lacks.
* **WLED sound-reactive:** the important controls are Squelch, Gain and **AGC**. → Our long-term
  adaptive normaliser (dB-domain ceiling with a 0.6 dB/s decay and a 24 dB range) gives quiet
  and loud tracks the same visual range. The synthetic "quiet" hip-hop track (−22 dBFS peak)
  produces the same meter excursions.
* **LedFx** depends on aubio (its own `aubio-ledfx` fork).
* **Resolume:** FFT-based band levels with gain/fall controls (not re-verified this session;
  no claim relied on it).

Sources: [Synesthesia SSF audio uniforms](https://synesthesia.live/docs/ssf/audio_uniforms.html),
[WLED audio reactive](https://kno.wled.ge/advanced/audio-reactive/), [aubio-ledfx](https://pypi.org/project/aubio-ledfx/).

## 7. Spotify Web API

Spotify's announcement of **27 Nov 2024**: new apps can no longer use Audio Features, **Audio Analysis**,
Recommendations, Related Artists, and so on. Developers still report 403s in 2025. In May 2025
extended access was restricted to large apps, and a Feb 2026 report says new app creation was
paused in Dec 2025 (single source, unconfirmed). **Conclusion: local analysis only.** The
reactor never touches Spotify's API. The autotest only *starts* tracks in the user's own app,
and audio is never recorded.

Sources: [Spotify developer blog 2024-11-27](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api),
[TechCrunch](https://techcrunch.com/2024/11/27/spotify-cuts-developer-access-to-several-of-its-recommendation-features),
[Spotify community 403 reports](https://community.spotify.com/t5/Spotify-for-Developers/Web-API-Get-Track-s-Audio-Features-403-error/td-p/6654507),
[Headphonesty Feb 2026](https://www.headphonesty.com/2026/02/spotify-crackdown-thousands-third-party-music-apps/).

## 8. Windows capture

* **PyAudioWPatch 0.2.12.9** (released Oct 2026): a PortAudio fork with WASAPI loopback, with
  **cp39–cp315 win_amd64 wheels**, plus `get_default_wasapi_loopback()` and a loopback device
  generator. `soundcard` (CFFI) also does loopback. No head-to-head reliability study was
  found, and both use the same WASAPI mechanism. **Chosen: PyAudioWPatch.** It is one dependency
  for both loopback and normal inputs (DJ mixer via USB interface), works in callback mode, and its
  wheel installed cleanly. Known Windows issues are driver-specific (loopback on ARM64, 96 kHz
  exclusive-mode apps).
* Measured on this laptop (`tools/latency_probe.py`): WASAPI loopback delivers audio in
  callbacks of 128 frames (2.7 ms). The **reactor-internal latency from the capture timestamp to a
  WebSocket client receiving the kick event is ≈ 4–10 ms**. From the moment a test thump is
  handed to Windows until the client has the event takes ≈ 50 ms. Most of that is the
  Windows audio engine and output buffering before the loopback tap, which also delays the
  sound you hear by a similar amount, and it is device-dependent (Bluetooth adds far more).
  That is why beats are predicted and a calibrated `offset_ms` is applied.

Sources: [PyAudioWPatch on PyPI](https://pypi.org/project/PyAudioWPatch/),
[soundcard](https://pypi.org/project/soundcard), [Microsoft Q&A, ARM64 loopback](https://learn.microsoft.com/en-us/answers/questions/5694431/coreaudio-wasapi-loopback-on-windows-11-arm-iaudio),
[Audacity forum, 96 kHz loopback error](https://forum.audacityteam.org/t/error-9996-with-wasapi-loopback-only-at-96khz-tidal-exclusive-mode-on-win11-24h2/151840).

## 9. Evaluation data used

* **Synthetic (exact):** `tools/synth.py` renders 13 tracks from a score (EDM 128 full
  arrangement, techno with tempo ramp and jump, DnB 174, dubstep 140, swung pop 100, quiet swung
  hip-hop 90, pumping house 122, **psytrance 145 with rolling bass, acid, breakdown and build**,
  **techno 130 with layer build-up, kick-out breakdown, filter build and kick return**, silence plus
  track change, and a **DJ crossfade 128→145**).
* **Human-annotated:** Ballroom (MTG audio + CPJKU beat/downbeat annotations) and GTZAN
  mini (10 clips per genre) with the GTZAN tempo/beat annotations, via the URLs in `mirdata`'s
  loaders. Stored in `eval/datasets/` as untrusted data.
* **Free music:** Ektoplazm (CC BY-NC-SA psytrance/techno netlabel); "Ektoplazm's Greatest Trips" has
  **artist-published BPM per track**. Reference beats come from Beat This!, whose accuracy is
  measured on the human sets above.
* Live Spotify: `eval/spotify_autotest.py` plus the in-memory shadow teacher. Only timestamps are
  logged.
