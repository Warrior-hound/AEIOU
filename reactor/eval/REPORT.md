# aeiou reactor - evaluation report card

Generated 2026-11-16 23:17 by `eval/run_eval.py` + `eval/make_report.py` (re-run: `run_eval.bat`).
Strict causal streaming: audio fed in 10 ms chunks, beats scored at their committed (predicted) times, the neural activation delivered 12 ms late as in the live worker. Ground-truth level is stated per row.
Split: tuning was done on the **dev** split (md5(name)%10<3); the **test** split was not looked at while tuning.

## Overall by suite (test split)

| group | GT level | n | beat F | CMLt | AMLt | octave err | err mean ms | jitter ms | F @200ms lead | lock s | downbeat F | kick F±25ms | drop P | drop R | drop |err| ms | false drops/h | build lead bars | change F ±1bar | change F ±1beat | BPM=label | BPM=label (oct ok) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ballroom | human-annotated | 65 | 0.850 | 0.725 | 0.859 | 20% | +3.4 | 16.9 | – | 3.0 | 0.300 | – | 0.00 | – | – | 7.2 | – | – | – | – | – |
| free | teacher-validated (+ artist BPM) | 25 | 0.842 | 0.780 | 0.809 | 4% | +13.1 | 16.9 | – | 21.1 | 0.279 | – | 0.26 | 0.20 | 53 | 13.8 | 27.6 | – | – | 100% | 100% |
| gtzan | human-annotated | 73 | 0.726 | 0.550 | 0.801 | 38% | -4.2 | 21.2 | – | 2.8 | 0.305 | – | 0.00 | – | – | 6.6 | – | – | – | – | – |
| synthetic | synthetic (exact) | 8 | 0.920 | 0.849 | 0.902 | 12% | +2.4 | 3.3 | 0.893 | 2.9 | 0.634 | 0.980 | 0.80 | 0.67 | 5 | 3.3 | 13.4 | 0.51 | 0.44 | – | – |

## Overall by suite (dev split)

| group | GT level | n | beat F | CMLt | AMLt | octave err | err mean ms | jitter ms | F @200ms lead | lock s | downbeat F | kick F±25ms | drop P | drop R | drop |err| ms | false drops/h | build lead bars | change F ±1bar | change F ±1beat | BPM=label | BPM=label (oct ok) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ballroom | human-annotated | 35 | 0.872 | 0.759 | 0.864 | 17% | +1.6 | 17.2 | – | 2.8 | 0.266 | – | 0.00 | – | – | 3.3 | – | – | – | – | – |
| free | teacher-validated (+ artist BPM) | 12 | 0.806 | 0.746 | 0.746 | 0% | +4.3 | 19.7 | – | 17.2 | 0.426 | – | 0.00 | 0.00 | – | 12.5 | 78.6 | – | – | 100% | 100% |
| gtzan | human-annotated | 27 | 0.774 | 0.582 | 0.832 | 37% | -6.7 | 21.1 | – | 2.9 | 0.251 | – | 0.00 | – | – | 4.4 | – | – | – | – | – |
| synthetic | synthetic (exact) | 3 | 0.916 | 0.893 | 0.893 | 67% | +2.3 | 6.3 | 0.913 | 2.9 | 0.451 | 0.971 | 1.00 | 1.00 | 7 | 0.0 | 15.3 | 0.41 | 0.33 | – | – |

## By genre (all splits)

| group | GT level | n | beat F | CMLt | AMLt | octave err | err mean ms | jitter ms | F @200ms lead | lock s | downbeat F | kick F±25ms | drop P | drop R | drop |err| ms | false drops/h | build lead bars | change F ±1bar | change F ±1beat | BPM=label | BPM=label (oct ok) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ballroom-ChaChaCha | human-annotated | 11 | 0.929 | 0.915 | 0.915 | 0% | +3.5 | 9.7 | – | 2.9 | 0.199 | – | 0.00 | – | – | 21.2 | – | – | – | – | – |
| ballroom-Jive | human-annotated | 11 | 0.903 | 0.753 | 0.902 | 18% | +5.4 | 11.2 | – | 2.6 | 0.418 | – | – | – | – | 0.0 | – | – | – | – | – |
| ballroom-Quickstep | human-annotated | 11 | 0.675 | 0.104 | 0.849 | 82% | +1.6 | 19.1 | – | 3.0 | 0.323 | – | – | – | – | 0.0 | – | – | – | – | – |
| ballroom-Rumba-American | human-annotated | 7 | 0.933 | 0.929 | 0.929 | 0% | +9.9 | 18.5 | – | 2.8 | 0.683 | – | – | – | – | 0.0 | – | – | – | – | – |
| ballroom-Rumba-International | human-annotated | 10 | 0.787 | 0.681 | 0.832 | 20% | +1.7 | 14.4 | – | 3.1 | 0.323 | – | 0.00 | – | – | 11.9 | – | – | – | – | – |
| ballroom-Rumba-Misc | human-annotated | 10 | 0.857 | 0.730 | 0.785 | 30% | -0.3 | 15.8 | – | 3.0 | 0.382 | – | 0.00 | – | – | 11.3 | – | – | – | – | – |
| ballroom-Samba | human-annotated | 10 | 0.917 | 0.879 | 0.879 | 0% | +4.7 | 10.4 | – | 3.0 | 0.311 | – | 0.00 | – | – | 11.9 | – | – | – | – | – |
| ballroom-Tango | human-annotated | 10 | 0.948 | 0.941 | 0.941 | 0% | +0.0 | 19.8 | – | 2.8 | 0.164 | – | – | – | – | 0.0 | – | – | – | – | – |
| ballroom-VienneseWaltz | human-annotated | 10 | 0.877 | 0.773 | 0.828 | 10% | +4.3 | 21.8 | – | 2.9 | 0.079 | – | – | – | – | 0.0 | – | – | – | – | – |
| ballroom-Waltz | human-annotated | 10 | 0.781 | 0.764 | 0.764 | 20% | -1.6 | 30.4 | – | 11.1 | 0.108 | – | – | – | – | 0.0 | – | – | – | – | – |
| free-psy | teacher-validated (+ artist BPM) | 28 | 0.825 | 0.750 | 0.775 | 4% | +11.9 | 19.0 | – | 22.2 | 0.339 | – | 0.19 | 0.13 | 45 | 13.9 | 42.5 | – | – | 100% | 100% |
| free-techno/prog | teacher-validated (+ artist BPM) | 9 | 0.846 | 0.828 | 0.828 | 0% | +5.1 | 14.2 | – | 9.3 | 0.290 | – | 0.22 | 0.20 | 141 | 11.7 | 40.4 | – | – | 100% | 100% |
| gtzan-blues | human-annotated | 10 | 0.632 | 0.544 | 0.677 | 40% | +8.8 | 28.8 | – | 5.1 | 0.225 | – | 0.00 | – | – | 12.0 | – | – | – | – | – |
| gtzan-classical | human-annotated | 10 | 0.436 | 0.299 | 0.513 | 40% | -10.2 | 33.5 | – | 2.9 | 0.125 | – | 0.00 | – | – | 12.0 | – | – | – | – | – |
| gtzan-country | human-annotated | 10 | 0.854 | 0.619 | 0.904 | 30% | -2.5 | 20.9 | – | 2.8 | 0.235 | – | – | – | – | 0.0 | – | – | – | – | – |
| gtzan-disco | human-annotated | 10 | 0.891 | 0.789 | 0.987 | 20% | +2.2 | 10.7 | – | 2.9 | 0.448 | – | – | – | – | 0.0 | – | – | – | – | – |
| gtzan-hiphop | human-annotated | 10 | 0.921 | 0.842 | 0.922 | 10% | -17.7 | 8.5 | – | 2.9 | 0.583 | – | 0.00 | – | – | 12.0 | – | – | – | – | – |
| gtzan-jazz | human-annotated | 10 | 0.580 | 0.433 | 0.649 | 60% | -12.0 | 30.4 | – | 5.3 | 0.156 | – | 0.00 | – | – | 12.0 | – | – | – | – | – |
| gtzan-metal | human-annotated | 10 | 0.725 | 0.576 | 0.774 | 30% | -1.3 | 28.4 | – | 2.7 | 0.098 | – | – | – | – | 0.0 | – | – | – | – | – |
| gtzan-pop | human-annotated | 10 | 0.767 | 0.380 | 0.909 | 60% | -6.9 | 10.6 | – | 2.6 | 0.351 | – | – | – | – | 0.0 | – | – | – | – | – |
| gtzan-reggae | human-annotated | 10 | 0.883 | 0.695 | 0.970 | 30% | -2.8 | 13.5 | – | 2.7 | 0.414 | – | 0.00 | – | – | 12.0 | – | – | – | – | – |
| gtzan-rock | human-annotated | 10 | 0.704 | 0.410 | 0.791 | 60% | -5.3 | 26.7 | – | 6.8 | 0.272 | – | – | – | – | 0.0 | – | – | – | – | – |
| synth-crossfade | synthetic (exact) | 1 | 0.897 | 0.886 | 0.886 | 100% | +0.7 | 7.8 | 0.893 | 2.8 | 0.237 | 0.938 | – | – | – | 0.0 | – | 0.22 | 0.00 | – | – |
| synth-dnb | synthetic (exact) | 1 | 0.536 | 0.000 | 0.423 | 100% | +2.3 | 2.9 | 0.531 | 21.0 | 0.283 | 0.986 | 1.00 | 1.00 | 4 | 0.0 | 47.9 | 0.57 | 0.57 | – | – |
| synth-dubstep | synthetic (exact) | 1 | 0.873 | 0.864 | 0.864 | 0% | -2.4 | 1.7 | 0.869 | 16.3 | 0.444 | 0.958 | 0.00 | 0.00 | – | 36.7 | 8.9 | 0.60 | 0.40 | – | – |
| synth-edm | synthetic (exact) | 1 | 0.998 | 0.997 | 0.997 | 0% | +1.7 | 3.2 | 0.997 | 2.8 | 0.795 | 0.982 | 1.00 | 1.00 | 8 | 0.0 | 15.8 | 0.50 | 0.50 | – | – |
| synth-hiphop | synthetic (exact) | 1 | 0.963 | 0.950 | 0.950 | 0% | +3.0 | 0.5 | 0.963 | 8.0 | 0.918 | 0.996 | – | – | – | 0.0 | – | – | – | – | – |
| synth-house | synthetic (exact) | 1 | 0.998 | 0.995 | 0.995 | 0% | +2.1 | 3.0 | 0.995 | 3.0 | 0.804 | 0.996 | 1.00 | 1.00 | 7 | 0.0 | 15.3 | 0.50 | 0.50 | – | – |
| synth-pop | synthetic (exact) | 1 | 0.998 | 0.995 | 0.995 | 0% | +1.6 | 2.8 | 0.995 | 3.0 | 0.729 | 0.921 | – | – | – | 0.0 | – | 0.33 | 0.33 | – | – |
| synth-psy | synthetic (exact) | 1 | 0.998 | 0.995 | 0.995 | 0% | +1.1 | 1.0 | 0.998 | 2.9 | 0.575 | 0.997 | 1.00 | 1.00 | 4 | 0.0 | 7.8 | 0.46 | 0.46 | – | – |
| synth-techno | synthetic (exact) | 1 | 0.998 | 0.995 | 0.995 | 0% | +3.7 | 3.5 | 0.998 | 2.8 | 0.641 | 0.998 | 1.00 | 1.00 | 6 | 0.0 | 15.8 | 0.45 | 0.45 | – | – |
| synth-techno_tempo | synthetic (exact) | 1 | 0.996 | 0.992 | 0.992 | 0% | +8.4 | 11.1 | 0.793 | 2.9 | 0.685 | 0.998 | – | – | – | 0.0 | – | 0.67 | 0.33 | – | – |
| synth-trackchange | synthetic (exact) | 1 | 0.855 | 0.798 | 0.798 | 100% | +4.1 | 8.0 | 0.851 | 2.9 | 0.310 | 0.978 | – | – | – | 0.0 | – | 0.50 | 0.50 | – | – |

## Teacher validation (Beat This! vs human annotations)

| group | GT level | n | beat F | CMLt | AMLt | octave err | downbeat F |
|---|---|---|---|---|---|---|---|
| ballroom-ChaChaCha | human-annotated | 11 | 0.995 | 0.990 | 0.990 | 0% | 0.990 |
| ballroom-Jive | human-annotated | 11 | 0.995 | 0.990 | 0.990 | 0% | 0.997 |
| ballroom-Quickstep | human-annotated | 11 | 0.996 | 0.992 | 0.992 | 0% | 0.989 |
| ballroom-Rumba-American | human-annotated | 7 | 0.997 | 0.995 | 0.995 | 0% | 0.988 |
| ballroom-Rumba-International | human-annotated | 10 | 0.993 | 0.988 | 0.988 | 0% | 0.986 |
| ballroom-Rumba-Misc | human-annotated | 10 | 0.990 | 0.977 | 0.977 | 0% | 1.000 |
| ballroom-Samba | human-annotated | 10 | 0.998 | 0.995 | 0.995 | 0% | 0.995 |
| ballroom-Tango | human-annotated | 10 | 0.996 | 0.996 | 0.996 | 0% | 0.989 |
| ballroom-VienneseWaltz | human-annotated | 10 | 0.992 | 0.988 | 0.988 | 0% | 0.992 |
| ballroom-Waltz | human-annotated | 10 | 0.957 | 0.992 | 0.992 | 0% | 0.983 |
| gtzan-blues | human-annotated | 10 | 0.887 | 0.860 | 0.860 | 10% | 0.514 |
| gtzan-classical | human-annotated | 10 | 0.685 | 0.522 | 0.714 | 50% | 0.572 |
| gtzan-country | human-annotated | 10 | 0.958 | 0.892 | 0.987 | 10% | 0.946 |
| gtzan-disco | human-annotated | 10 | 0.928 | 0.796 | 0.978 | 20% | 0.826 |
| gtzan-hiphop | human-annotated | 10 | 0.984 | 0.979 | 0.979 | 0% | 0.901 |
| gtzan-jazz | human-annotated | 10 | 0.804 | 0.634 | 0.823 | 30% | 0.542 |
| gtzan-metal | human-annotated | 10 | 0.773 | 0.742 | 0.891 | 10% | 0.658 |
| gtzan-pop | human-annotated | 10 | 0.995 | 0.990 | 0.990 | 0% | 0.980 |
| gtzan-reggae | human-annotated | 10 | 0.959 | 0.888 | 0.986 | 10% | 0.670 |
| gtzan-rock | human-annotated | 10 | 0.885 | 0.790 | 0.945 | 20% | 0.627 |
| ALL | human-annotated | 200 | 0.938 | 0.900 | 0.953 | 8% | 0.857 |

Note: Beat This! was trained on Ballroom (optimistic); GTZAN was a held-out test set in its paper.

## Live Spotify tests (ground truth: teacher-live, validated on human datasets above)

| track | beat F | AMLt | octave | err mean ms | jitter ms | reactor BPM | teacher BPM | lock s | downbeat F | drops (reactor/teacher) | false drops | states |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Queen - Bohemian Rhapsody (user was playing; passive run, before final tuning) | 0.439 | 0.382 | other | +7.5 | 28.9 | 106.2 | 107.1 | 13.0 | 0.160 | 1/2 | 1 | intro→silence→build→drop |
| Coldplay - Viva La Vida (first ~50 s; playback was paused externally) | 0.989 | 0.968 | ok | +2.7 | 10.8 | 138.1 | 136.4 | 1.5 | 0.875 | 0/0 | 0 | normal→silence |
| Shakira - Whenever, Wherever (user was playing it) | 0.944 | 0.929 | ok | -2.9 | 13.6 | 107.7 | 107.1 | 0.0 | 0.065 | 1/0 | 1 | intro→normal→build→drop |

## Latency (measured on this laptop, RTX 5080 / Win 11, default output = Bluetooth AirPods)

| stage | measured | how |
|---|---|---|
| capture callback size | 128 frames = 2.7 ms @ 48 kHz (WASAPI shared-mode loopback) | `--frames 128` default |
| analysis per 10 ms audio block | p50 0.4–0.7 ms, p99 1.5–3 ms (live, idle machine) | server `stats.proc_*` |
| kick detection (algorithmic) | median 8.5–9 ms after true onset, p90 ~12 ms | synthetic, exact GT |
| hat detection | median ~2 ms | synthetic |
| snare/clap | onset found ~3.5 ms, event sent after a 3-hop (8 ms) confirmation, about 11 ms total | synthetic |
| capture timestamp → event received by a WS client | **4.4 ms** (128 frames) / 9.8 ms (256 frames) | `tools/latency_probe.py` |
| test thump handed to Windows → kick event at client | median 50 ms (44–53) | latency_probe; mostly the Windows render path before the loopback tap, which delays the heard sound too |
| WebSocket send → receive (localhost, TCP_NODELAY) | 0.3–0.5 ms; ping RTT 0.2–0.3 ms | `tools/ws_probe.py` |
| beat messages | **predicted**: committed 60 ms (+offset) ahead, sent by a high-resolution timer at `at` (send→recv < 1 ms) | |
| cost of predicting 200 ms ahead | synthetic beat F 0.920 → 0.893, error mean +2.4 → +2.6 ms | eval `beat_F_lead200` |

The remaining lag (DAC/Bluetooth, projector) is display-chain dependent and is removed with `offset_ms`
(monitor calibration, or the phone slow-motion method in README.md).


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


## Failure cases (beat F < 0.8 or metrical-level error)

| track | suite | genre | beat F | AMLt | octave | drops est |
|---|---|---|---|---|---|---|
| ballroom/Albums-AnaBelen_Veneo-15 | ballroom | ballroom-Rumba-International | 0.000 | 0.980 | ok | 0 |
| gtzan/blues.00001 | gtzan | gtzan-blues | 0.000 | 0.724 | ok | 0 |
| gtzan/classical.00003 | gtzan | gtzan-classical | 0.107 | 0.170 | double | 0 |
| free/15 - Invid Mind - Woogygoo.mp3 | free | free-psy | 0.129 | 0.837 | ok | 1 |
| gtzan/metal.00004 | gtzan | gtzan-metal | 0.138 | 0.458 | ok | 0 |
| gtzan/classical.00005 | gtzan | gtzan-classical | 0.185 | 0.574 | ok | 0 |
| gtzan/classical.00001 | gtzan | gtzan-classical | 0.187 | 0.551 | ok | 1 |
| gtzan/classical.00009 | gtzan | gtzan-classical | 0.222 | 0.357 | other | 0 |
| gtzan/classical.00006 | gtzan | gtzan-classical | 0.275 | 0.350 | ok | 0 |
| gtzan/classical.00007 | gtzan | gtzan-classical | 0.283 | 0.079 | other | 0 |
| gtzan/blues.00006 | gtzan | gtzan-blues | 0.289 | 0.377 | other | 0 |
| ballroom/Media-103615 | ballroom | ballroom-Rumba-Misc | 0.292 | 0.415 | double | 1 |
| gtzan/jazz.00000 | gtzan | gtzan-jazz | 0.297 | 0.302 | ok | 1 |
| gtzan/blues.00009 | gtzan | gtzan-blues | 0.342 | 0.279 | other | 0 |
| gtzan/jazz.00005 | gtzan | gtzan-jazz | 0.370 | 0.438 | other | 0 |
| gtzan/jazz.00002 | gtzan | gtzan-jazz | 0.376 | 0.500 | other | 0 |
| ballroom/Albums-Cafe_Paradiso-11 | ballroom | ballroom-Rumba-International | 0.416 | 0.532 | double | 0 |
| gtzan/jazz.00001 | gtzan | gtzan-jazz | 0.419 | 0.684 | double | 0 |
| gtzan/pop.00005 | gtzan | gtzan-pop | 0.440 | 0.391 | double | 0 |
| gtzan/rock.00008 | gtzan | gtzan-rock | 0.450 | 0.595 | double | 0 |
| free/05 - Trevor McGregor (Kalumet) - Elephant And Castle.mp3 | free | free-techno/prog | 0.456 | 0.457 | ok | 0 |
| gtzan/jazz.00007 | gtzan | gtzan-jazz | 0.469 | 0.473 | double | 0 |
| gtzan/rock.00006 | gtzan | gtzan-rock | 0.472 | 0.896 | double | 0 |
| gtzan/jazz.00004 | gtzan | gtzan-jazz | 0.479 | 0.333 | other | 0 |
| gtzan/blues.00005 | gtzan | gtzan-blues | 0.486 | 0.386 | double | 0 |
| gtzan/rock.00001 | gtzan | gtzan-rock | 0.488 | 0.492 | double | 0 |
| gtzan/metal.00009 | gtzan | gtzan-metal | 0.491 | 0.290 | 3:2 | 0 |
| gtzan/metal.00006 | gtzan | gtzan-metal | 0.520 | 0.520 | ok | 0 |
| dnb174 | synthetic | synth-dnb | 0.536 | 0.423 | half | 1 |
| gtzan/reggae.00008 | gtzan | gtzan-reggae | 0.541 | 0.805 | half | 0 |
| ballroom/Albums-Fire-07 | ballroom | ballroom-Jive | 0.544 | 0.634 | half | 0 |
| ballroom/Albums-Ballroom_Magic-04 | ballroom | ballroom-Waltz | 0.556 | 0.833 | ok | 0 |
| gtzan/disco.00005 | gtzan | gtzan-disco | 0.578 | 0.913 | ok | 0 |
| gtzan/hiphop.00008 | gtzan | gtzan-hiphop | 0.579 | 0.803 | double | 1 |
| gtzan/classical.00000 | gtzan | gtzan-classical | 0.615 | 0.795 | double | 0 |
| gtzan/rock.00005 | gtzan | gtzan-rock | 0.618 | 0.890 | double | 0 |
| gtzan/metal.00000 | gtzan | gtzan-metal | 0.627 | 0.886 | double | 0 |
| ballroom/Albums-Cafe_Paradiso-06 | ballroom | ballroom-ChaChaCha | 0.627 | 0.608 | ok | 1 |
| ballroom/Albums-Ballroom_Classics4-01 | ballroom | ballroom-Waltz | 0.628 | 0.440 | double | 0 |
| gtzan/country.00000 | gtzan | gtzan-country | 0.636 | 0.930 | double | 0 |
| ballroom/Albums-Chrisanne1-12 | ballroom | ballroom-Quickstep | 0.641 | 0.800 | half | 0 |
| gtzan/country.00007 | gtzan | gtzan-country | 0.645 | 0.951 | double | 0 |
| ballroom/Albums-AnaBelen_Veneo-11 | ballroom | ballroom-Quickstep | 0.652 | 0.956 | half | 0 |
| gtzan/pop.00006 | gtzan | gtzan-pop | 0.655 | 0.974 | double | 0 |
| ballroom/Albums-Ballroom_Magic-17 | ballroom | ballroom-Quickstep | 0.656 | 0.976 | half | 0 |
| ballroom/Albums-Ballroom_Classics4-20 | ballroom | ballroom-Quickstep | 0.656 | 0.744 | half | 0 |
| gtzan/blues.00007 | gtzan | gtzan-blues | 0.658 | 0.875 | ok | 1 |
| gtzan/rock.00009 | gtzan | gtzan-rock | 0.660 | 0.968 | double | 0 |
| gtzan/pop.00004 | gtzan | gtzan-pop | 0.660 | 0.970 | double | 0 |
| ballroom/Albums-Ballroom_Magic-16 | ballroom | ballroom-Quickstep | 0.661 | 1.000 | half | 0 |
| gtzan/reggae.00002 | gtzan | gtzan-reggae | 0.662 | 0.977 | half | 0 |
| ballroom/Albums-Ballroom_Classics4-18 | ballroom | ballroom-Quickstep | 0.667 | 0.786 | half | 0 |
| ballroom/Albums-Ballroom_Classics4-19 | ballroom | ballroom-Quickstep | 0.667 | 0.977 | half | 0 |
| ballroom/Albums-Ballroom_Magic-15 | ballroom | ballroom-Quickstep | 0.667 | 1.000 | half | 0 |
| ballroom/Albums-Latin_Jam-11 | ballroom | ballroom-Jive | 0.667 | 1.000 | half | 0 |
| gtzan/country.00008 | gtzan | gtzan-country | 0.667 | 0.982 | double | 0 |
| gtzan/disco.00001 | gtzan | gtzan-disco | 0.667 | 0.980 | half | 0 |
| gtzan/jazz.00011 | gtzan | gtzan-jazz | 0.667 | 1.000 | half | 0 |
| gtzan/metal.00003 | gtzan | gtzan-metal | 0.667 | 0.775 | half | 0 |
| gtzan/pop.00000 | gtzan | gtzan-pop | 0.667 | 0.982 | double | 0 |
