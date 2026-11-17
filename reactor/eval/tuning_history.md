## Tuning history (before → after, measured during development)

| step | change | measured effect | GT level |
|---|---|---|---|
| v1 | first DSP engine (flux ODF, ACF tempo, comb phase, PLL) | synthetic (8 tracks) beat F 0.863, CMLt 0.79; DnB locked at a 2:3 level; beat offset +14…19 ms; snare F 0.76 | synthetic (exact) |
| v2 | ODF delay calibration (17 ms), pulse-salience metrical choice, DnB / sub-80 conventions, snare noise test (flatness > 0.25), kick max-reference + body-band rejection | synthetic (11 tracks) beat F 0.927, offset ±1 ms; kick F±25 ms 0.977; snare F 0.90; psy rolling-bass kick precision 0.82 → 1.00 | synthetic (exact) |
| v3 | **madmom causal RNN activation** blended into tempo/phase (worker process) | Ballroom dev beat F **0.687 → 0.857** (DSP-only vs blend) | human-annotated |
| v3 | structure before gating | false drops/h on human datasets: Ballroom 30.7, GTZAN 29.6 | human-annotated (any drop is false) |
| v4 | drop = build ≥ 5 bars (or > 9 s) + progress ≥ 0.4, or ≥ 4-bar kick-less breakdown after a groove; otherwise `lift` | false drops/h: Ballroom **0.0**, GTZAN **0–4.4** | human-annotated |
| v4 | kick-locked PLL with self-calibrated kick bias; candidate set incl. 4:5 / 3:4 ratios | psy "Cenotes – Gnomadelic": tempo lock at 118.4 (4:5 of 148) fixed; 20-s segment F mostly 0.2–0.6 → mostly 0.97–1.0 | teacher-validated + artist BPM |
| v5 | flywheel: no phase jumps / tempo pulls while the kick is out of a four-on-the-floor track | synthetic techno130 breakdown+build F 0.0 → 1.0 (track F 0.795 → ~0.99); psy145 breakdown 0.0–0.4 → 1.0 | synthetic (exact) |
| v5 | drops confirmed by the next kick when not unambiguous; sustained bass = 10th percentile (kick tails ≠ bass) | synthetic drops 4/8 → 7/8 detected, false drops 4 → 1 | synthetic (exact) |
| v5 | teacher-assisted bar alignment (`--teacher`) | downbeat F on 8 free dev tracks 0.40 → 0.54 (vs teacher labels) | teacher-validated |
