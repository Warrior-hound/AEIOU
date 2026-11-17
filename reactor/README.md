# aeiou reactor

The reactor is a real-time music analysis service for the **aeiou** party visuals. It captures what the PC
plays (Spotify via WASAPI loopback) or a DJ mixer's booth/rec output (USB interface or
line-in). It streams beats (predicted ahead, latency-compensated), kick/snare/hat onsets,
band envelopes, spectrum, bar/phrase position, build/drop/breakdown state, change events and
slow descriptors over **ws://localhost:8766** at about 100 Hz.

* Protocol: [PROTOCOL.md](PROTOCOL.md)
* Design and sources: [RESEARCH.md](RESEARCH.md)
* Measured quality: [eval/REPORT.md](eval/REPORT.md)

## Quick start (Spotify on this laptop)

```bat
cd d:\aeiou\reactor
setup.bat            :: first time only (creates .venv, installs from wheels)
run_reactor.bat      :: starts the service and opens http://localhost:8766/ (the monitor)
```

Then play anything in Spotify. The monitor shows BPM, beat and bar phase, kick/snare/hat lights,
meters, the spectrum, state and build progress, and a 6 s timeline. The default **output** device is
captured, whatever it is (speakers, headphones, HDMI). If you switch output devices in Windows,
the reactor follows the new default automatically within about 3 s.

Options (append to `run_reactor.bat`):

| flag | |
|---|---|
| `--list-devices` | list inputs and loopbacks with their indices |
| `--device "name part"` or `--device 35` | a specific loopback or input (e.g. the DJ mixer interface) |
| `--offset-ms 40` | latency compensation (saved to config.json) |
| `--teacher` | also run the Beat This! shadow teacher on the GPU (in-memory only). It shows the teacher's beats on the monitor timeline and **re-aligns bar/downbeat position** from its delayed estimate (disable with `--no-teacher-assist`) |
| `--clap` | CLAP semantic tags ("dark forest psytrance", …) every 3 s on the GPU |
| `--session NAME` | log events and timestamps (never audio) to `eval/live_sessions/` |
| `--osc 127.0.0.1:PORT` | OSC output (e.g. HeavyM). See PROTOCOL.md |
| `--ai-push ws://localhost:8765` | push compact features to the img2img engine |
| `--no-nn` | disable the neural beat activation (DSP only, lower CPU) |
| `--file x.wav` | analyse a file in real time instead of a device |

Setup variants: `setup.bat` installs the core. `setup.bat teacher` adds PyTorch (CUDA 12.8),
Beat This!, transformers/CLAP, mir_eval and mirdata. The optional neural beat activation
needs madmom built from git: `.venv\Scripts\pip install cython && .venv\Scripts\pip install --no-build-isolation git+https://github.com/CPJKU/madmom`
(setup.bat teacher does this).

## DJ mixer input (later)

1. Connect the mixer's **booth** or **rec** out to a USB audio interface (or the laptop's line-in).
   Booth/rec out does not follow the master fader, which is good: the level stays stable.
2. `run_reactor.bat --list-devices`, then pick the interface's **Windows WASAPI** entry:
   `run_reactor.bat --device "USB Audio CODEC"` (any unique part of the name works). It is saved in
   config.json for next time.
3. Gain: aim for peaks around −12 to −6 dBFS. The auto-gain handles the rest, but clipping the
   interface ruins onset detection.
4. Latency is different from Spotify. The PA plays the mixer directly, so the reactor hears the music
   *after* the crowd does (interface buffer). Run the calibration again (below); the offset will
   usually be larger.

## Latency calibration

`offset_ms` = how much earlier than the reactor's beat time the visuals must fire.
It equals *(display/projector + render lag) − (audio output lag after the loopback tap)*.

In the monitor (Latency compensation panel):

1. **Visual tap test.** Open the monitor **on the projector/screen you will use**. Press "1. visual tap
   test" and tap **F** on every white flash (16 flashes). This measures display lag plus your reaction.
2. **Tap to the music.** Play music through the real speakers/PA, press "2. tap to the music" and tap **F** on
   the beat, listening rather than watching. This measures audio output lag plus your reaction.
3. The suggested offset is visual − audio. Your reaction time cancels out. Press **apply + save**.
4. Fine-tune with the slider while watching the BEAT light against the music.

The "click+flash grid" is the classic rhythm-game test: a WebAudio click plus a flash shifted by the
slider.

**Measuring the projector's true lag with a phone (most accurate):**
1. Start the click+flash grid with the shift at 0 and the monitor fullscreen **on the projector**.
2. Film the projected image **and** the speaker in the same shot with the phone's slow-motion mode
   (240 fps = 4.2 ms per frame). Putting a finger lightly on the speaker cone or watching a small speaker's cone helps. You can
   also film a phone screen running a flash app next to it.
3. Step through the video frame by frame. Count frames from the click (cone movement, or the sound
   onset in the video's audio track) to the flash on the projection. Lag = frames × (1000/240) ms.
4. Do the same with the laptop's own screen to separate display lag from projector lag. Add the projector
   lag to `offset_ms`.
Bluetooth headphones/speakers add 150–250 ms of *audio* lag, so never calibrate the PA setup
on Bluetooth.

## Tuning

`reactor/engine.py` `Engine.DEFAULTS` holds every threshold (documented inline). The most useful ones:

| key | default | effect |
|---|---|---|
| `kick_inc` / `kick_min_db` / `kick_gate` | 0.15 / 2.5 / 12 | kick sensitivity (lower = more kicks) |
| `kick_body_ratio` | 0.5 | rejects snare bodies and toms in the kick band |
| `snare_flatness` | 0.25 | higher = fewer snare false positives from synths and vocals |
| `tempo_min` / `tempo_max` | 60 / 200 | tempo search range (e.g. 120/160 for a psy-only night) |
| `ext_odf_weight` | 0.8 | weight of the neural beat activation against DSP flux |
| `change_thr` | 0.55 | bar-novelty threshold for `change` events |
| `lead` | from `lead_ms` | how early beats are committed (more = more notice, slightly less accurate) |

Re-run `run_eval.bat` after any change. It rewrites `eval/REPORT.md`.

## Testing without music files

* `.venv\Scripts\python tools\synth.py` renders the synthetic test tracks (exact ground truth).
* `run_eval.bat` runs the evaluation (synthetic + Ballroom + GTZAN + free tracks) and writes the report card.
* `.venv\Scripts\python tools\latency_probe.py` measures true end-to-end latency (plays quiet
  thumps through the default output; the reactor must be running).
* `.venv\Scripts\python eval\spotify_autotest.py` plays a list of tracks in **your** Spotify app
  and scores the reactor against the shadow teacher. It records no audio, only timestamps.

## Troubleshooting

| symptom | fix |
|---|---|
| everything 0, state `silence` | nothing is playing, or the wrong device. Windows only sends loopback data while audio plays. Check `--list-devices` and the `device` shown in the monitor header |
| "No input device matches" | the name part is wrong. Use the index from `--list-devices` |
| BPM is half or double | press `/2` or `x2` in the monitor (it stays locked for 15 s and then re-evaluates), or narrow `tempo_min/max` |
| beat on the off-beat | press "resync", or tap tempo (T) 4–8 times on the beat |
| bar "1" is wrong | press "downbeat now (1)" on the one, or run with `--teacher` |
| visuals consistently early or late | calibrate the offset (above) |
| Bluetooth output | works, but has large and variable lag. Calibrate, or use wired speakers |
| port 8766 in use | another reactor is running. Close it (or `--port 8767` and point the visualizer there) |
| teacher/CLAP "unavailable" | run `setup.bat teacher`. They need the CUDA torch build |
