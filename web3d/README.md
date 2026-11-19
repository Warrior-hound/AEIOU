# AEIOU 3D in the browser (no Blender needed)

This is the 3D neon show from `blender/`, rebuilt as a web page with three.js (WebGL). It runs in Chrome on `http://localhost` and needs no install: three.js is included in `vendor/` and works offline.

## Run it

1. Double-click **`start_web3d.bat`**. It starts a small local server (Python or Node, whichever is installed) and opens **http://localhost:8010/**.
   - Or run `node serve.js` (or `python -m http.server 8010`) in this folder.
2. Choose where the music comes from:
   - **Use the music playing in Chrome**: pick the YouTube Music tab (or Entire screen) and switch on **Share tab audio** / **Also share system audio**.
   - **Use the microphone**.
   - **Demo song**: no audio needed.
3. Optional, for the tightest beat sync: run `reactor\run_reactor.bat`. The page connects to it automatically (`ws://localhost:8766`) and uses its predicted beats, drops and changes. The status line shows **REACTOR**, **BROWSER AUDIO** or **DEMO SONG**.

## Keys

| key | action |
|---|---|
| → / ← | next / previous world |
| ↑ / ↓ | jump group: classic, designs, objects, props |
| 1–9, 0 | world 1–10; Shift+digit for 11–20; Alt+digit for 21–25 |
| Space | random world |
| A | auto director on/off |
| C | new camera path |
| V | variation + palette |
| Enter / D | drop |
| F | fullscreen |
| H | hide text |
| F1 or / | key list |

URL options: `?demo` skips the start screen, `&world=N` holds world N, `&clean` hides the text.

## How the show changes worlds (random, driven by the music)

- **Start:** a random world.
- **Choosing the next world:** a weighted random choice. The weight comes from how well the world fits the music's flavor (psy / techno / peak) and how well its calmness matches the current energy: calm worlds when it's soft, hot ones when it's loud. The last 4 worlds are strongly avoided, so it never walks through them in order.
- **When it changes** (tuned for techno, smooth like trance):
  - a world holds for a random **16–32 bars**;
  - after **16+ bars**: a clear energy shift, or (sometimes) a new phrase;
  - **breakdowns** and **track changes** move on after at least 8 bars;
  - **drops do not hard-cut**: a soft flash and a slow 2-bar dolly push, plus a quick but smooth 1-bar blend (3D morph or luma), and only if the world already ran 8 bars;
  - never in the middle of a build.
- **Transitions are long and soft:** 4 bars for techno, 8 bars for psy/trance. Both worlds keep moving, and the camera glides between them while changing its path over the blend.
  - styles: 3D morph, liquid, luma (zoom rarely); no noise dissolve.
- **The camera is calm:** only slow continuous paths (one loop per 16–32 bars), a soft breath on the kick, a slight sway on the snare, and no per-beat steps or jumps.
- **Colours:** below 138 BPM the techno palettes (white / red / ice); faster music gets the psy ones.
- The arrow and number keys are **manual** picks: they blend over 1 bar and pause the auto director for 16 bars. **A** turns the auto director off or on.

## What's in it (all 25 worlds, like the Blender show)

- **Classic (7):** TUNNEL, MANDALA, CUBEFIELD, POLYHEDRA, LASERS, TERRAIN, SPECTRUM
- **Designs (10):** KNOT, GALAXY, HELIX, TESSERACT, ATTRACTOR, RIBBONS, ORB, RIPPLES, GYRO, CRYSTALS
- **Real-life objects (5):** DJ DECKS, SOUND SYSTEM, DISCO BALL, FERRIS WHEEL, JELLYFISH
- **Props with realistic physics (3):** PARTY RAIN, ZERO G, FIREWORKS. They use the high-quality models exported from Blender (`assets/props.glb`), with capsule shapes, mass and inertia, friction contacts, air, the leaf plate, rocket thrust and fins, the hookah hose rope and leaf flex.

Also included:
- the same director and music-clock camera as the Blender version;
- in-browser audio analysis: bands, kick/snare/hat onsets, tempo by autocorrelation, a beat clock locked to the kicks, kick-out / kick-return detection.

Not yet in the web version: the downloaded liquor bottle pack (Blender only for now).

## Files

| file | what it does |
|---|---|
| `index.html` | page, start screen, key list |
| `js/main.js` | app, keys, on-screen text, render loop |
| `js/music.js` | reactor client (with clock sync), browser audio analyser, demo song |
| `js/director.js` | director + camera rig |
| `js/gfx.js` | renderer, bloom, neon lines, solid neon-glass material, rope tubes |
| `js/worlds.js` | classic worlds + KNOT, GALAXY |
| `js/worlds2.js` | the other designs + the real-life objects |
| `js/transitions.js` | blend shader (liquid / luma / dissolve / zoom) + 3D particle morph |
| `js/props.js` | props, physics, prop worlds |
| `assets/props.glb` | prop models, exported once from Blender (re-export with the script in the notes below) |
| `vendor/three/` | three.js r170 (MIT) |

**Re-exporting the props** after changing `blender/prop_models.py`: run `blender -b --python blender/export_web_props.py`. Blender is needed only for that, never to view the show.
