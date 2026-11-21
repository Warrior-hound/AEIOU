# AEIOU 3D in the browser (no Blender needed)

This is the 3D neon show from `blender/`, rebuilt as a web page with three.js (WebGL). It runs in Chrome on `http://localhost` and needs no install: three.js is included in `vendor/` and works offline.

## Run it

1. Double-click **`start_web3d.bat`**. It starts a small local server (Python or Node) and opens **http://localhost:8010/**.
   - Or run `node serve.js` (or `python -m http.server 8010`) in this folder.
2. The show starts at once on a 120 BPM demo beat. In the **control panel** (top left, same as the 2D show), under **AUDIO IN**:
   - **System audio**: pick the YouTube Music tab (or Entire screen) and switch on **Also share tab audio / system audio**;
   - **Line-in / Mic** (choose the device in the list), **File...**, or **Demo**.
3. Optional, for the tightest beat sync: run `reactor
un_reactor.bat` and keep **External reactor** ticked (on by default). If it stops, the page falls back to its own analysis.

## Same music sync and director as the 2D show (main branch)

- **Analysis**: `js/aeiou2d/` holds the 2D show's own `audio.js`, `reactor.js` and `stembars.js`, copied **unchanged** from `main`.
  The 3D page hears the music exactly like the 2D one:
  - bands, kick/snare/hat, BPM + beat clock with **visual latency**, tap tempo;
  - drop / breakdown / return / silence;
  - bar fingerprints become `change` events (timbre, bass, kick out/return, track change);
  - the reactor's downbeat and phrase anchors.
  `js/music.js` only renames those features for the 3D worlds.
- **Director** (`js/director.js`): main's director logic, applied to the 3D worlds.

  | rule | what it does |
  |---|---|
  | Timely change | a scene runs about 10 s and changes on a 2-bar boundary on the bar's "1"; a build waiting for its drop or a hot drop scene holds on (30 s max) |
  | Evolution | up to 2 stages per scene, 2 bars apart, more likely when the music moves; the camera glides to a new path |
  | Musical changes | kick out → calm scene; kick return → drop; track change → new scene (maybe a new flavor); big timbre/bass change → new scene; small ones → a variation. Cooldowns as in main |
  | Drops | **hard cut on the beat** to a hard scene, flash, hype that fades over ~25 s; at least 8 bars apart |
  | Breakdown / silence | breakdown → calm scene with a long liquid blend; a stop goes dark; the music coming back punches in (or counts as a new track after 2.5 s) |
  | Layers and sections | per-bar bass, low-mids, mids, highs, kick, snare and hats. A layer coming in or out changes the scene (bass = wider camera swing, mids = colours move, snare = sway, pads = new camera path, hats = sparkle). 2+ layers changing for 2 bars = a new section and a fresh scene. The kick back after 4+ bars = the drop |
  | Flavor | psy / techno / peak, from BPM, rolling off-beat bass and acid (or the reactor's hint); chosen only at scene changes |
- **Pace** (panel): **2D show** (default, exactly as above) or **Smooth (trance)**: 30-60 s scenes, 2.5x longer blends, and drops become a fast 1-bar morph.
- **Transitions** are picked from the pair of scenes, and both worlds keep moving during the blend:
  - **Register** (the backbone): the 2D show's MORPH, ported from main's `post.js` / `renderer.js`. Both world renders become small brightness maps, a "demons" image registration refines a smooth warp field 8 steps per frame, and A's shapes are pushed onto B's while B relaxes out of A's. The shapes transform into each other without the meshes having to match.
  - **Fly-through → fly-through**: zoom (a shared forward flight) or register.
  - **Orbit → orbit**: register, sometimes the 3D particle morph or luma.
  - **Fly-through ↔ orbit**: register or liquid, in screen space only, so the camera never travels between the two framings.
  - Breakdowns use liquid.
  - The **camera path stays steady through a blend**; the new path eases in only after it.

## Enclosure, FPV drone and dives (same as the Blender show)

- **Enclosure** (`js/enclosure.js`): every world sits inside one huge patterned shell, about 70 units across, built from the 3D superformula, so it can be a sphere, urchin, cube, flower, star, crown, gem, gear or lantern.
  - **Shape changes:** it morphs to a new shape when the world changes and every 8 bars, and quickly on a drop.
  - **Music:** energy sharpens it, bass breathes it, kicks roll rings across it, the spectrum lights its latitude bands, builds twist it into spirals, hats sparkle and pressure waves pass through it.
  - **Containment:** the cameras are always kept inside it.
- **FPV drone camera:** the camera is a drone with momentum.
  - **Flight:** the nose points where it flies, but never more than 55° off the subject. It banks into turns, dips its nose when speeding up and lifts it when braking.
  - **Lens:** wide, 12–18 mm. It flies closer than the old camera.
  - **Shake:** propeller buzz (harder on the hi-hats) and slow turbulence.
- **Music motion:**
  - energy, bass and rhythm density set the rotation speed, and a drop reverses it;
  - every beat adds an eased turn step;
  - the spectral centroid sets the height: bright music is high, bass-heavy music is low;
  - fly worlds corkscrew and barrel-roll.
- **Dives:** at irregular moments the camera flies into the model and out again, in four styles:
  - **through:** in through the centre and out the other side;
  - **graze:** skims through the outer shell;
  - **spiral:** corkscrews in and out the other side;
  - **float:** drifts in, looks all around, drifts out.

  Breakdowns start long floats, builds spiral in, and a drop or scene change bursts back out. Timed scene changes wait for a dive to finish.
- **Controls:**
  - panel 3D section: **FPV drone**, **Dives** and **Enclosure** checkboxes;
  - keys: **G** drone on/off, **I** dive now (**Shift+I** auto on/off), **E** new shell shape (**Shift+E** on/off).

## Air pressure and vacuums

`js/music.js` measures the music's **air pressure**: its loudness against its own average over the last ~2.5 s.
- **Pressure** (−1 to +1): swells, kicks and surges push it up; sidechain dips pull it down.
- **Vacuum** (0 to 1): a sudden hole in the sound, such as a drop-out, the kick taken away, the silence before a drop, or a stop.

Every wire world shows it (`WireMesh.pushPressure` in `js/gfx.js`):
- **Pressure wave:** the last ~0.7 s of pressure travels outward from the world's centre like a real sound wave. Each point is pushed out or pulled in along its ray by the pressure the music had a moment ago, and the front glows.
- **Vacuum:** the pattern is sucked toward the centre and swirls, like air rushing into a hole.
- **Pattern change:** when the sound rushes back in after a vacuum, the world switches to a new form, with a punch and a flash scaled to how long the hole lasted. A strong pressure surge also changes the form (at most once every 16 beats).

The **Pressure** slider in the panel sets the strength (0 = off). The debug overlay (D) shows live pressure and vacuum bars, and `?vac=0.8` holds a vacuum for testing.

## Control panel

| section | controls |
|---|---|
| top | FPS, audio source, current world → next (blend %), flavor, MANUAL / HOLD |
| AUDIO IN | System audio, Demo, input device, Line-in/Mic, File, Gain, External reactor (+ status), the 2D meter (spectrum, B L M H K S h E U D bars, beat dots, BPM, confidence, BREAKDOWN / SILENT, source), **instrument bars** (14 instruments; taught by `reactor/stems.py` on :8771 when it runs), Visual latency |
| DIRECTOR | world picker, Auto, Pace, Flavor, phrase length, Intensity, Brightness, Beat flash, Camera motion |
| 3D | camera path, Variation, Drop, Blackout, Fullscreen |

Settings are saved in the browser. The panel fades after 4 s without mouse movement; **H** hides it, **D** shows the debug overlay (layers, sections, hype, flavor score, queued scene, last changes, director notes).

## Keys

| key | action |
|---|---|
| → / ← | next / previous world (blends over 1 bar; the director resumes after 2 phrases) |
| ↑ / ↓ | jump group: classic, designs, objects, props |
| 1–9, 0 | world 1–10; Shift+digit for 11–20; Alt+digit for 21–25 |
| Space | random world |
| A | auto director on/off |
| U | flavor auto / psy / techno / peak |
| N / V | small variation |
| C | new camera path |
| P | palette |
| Enter | force a DROP |
| T | tap tempo |
| Backspace | tempo back to auto |
| , . | nudge beat phase |
| Z | one flash |
| B | blackout |
| D | debug overlay |
| H | hide UI |
| F | fullscreen |
| F1 or / | key list |

URL options: `&world=N` holds world N, `&wname=HOPF` holds a world by name, `&debug` opens the debug overlay, `&clean` hides the UI, `&pace=smooth`, `&noreactor`.

## What's in it (47 worlds)

- **Classic (7):** TUNNEL, MANDALA, CUBEFIELD, POLYHEDRA, LASERS, TERRAIN, SPECTRUM
- **Designs (10):** KNOT, GALAXY, HELIX, TESSERACT, ATTRACTOR, RIBBONS, ORB, RIPPLES, GYRO, CRYSTALS

- **Math (25, browser only):** live 3D mathematics with the music mapped onto the math parameters, five fields:
  - *Harmonic analysis / acoustics* (`js/math/harmonic.js`): HARMONICS (spherical harmonics, spectrum = coefficients), CHLADNI (drum-membrane Bessel modes picked by the loudest overtone), HARMONOGRAPH (just-intonation chords, detuned by tension), EPICYCLES (3D Fourier chain, radii = spectrum), STRINGS (48 strings that ring when the music contains their harmonic series)
  - *Topology / music theory* (`js/math/topology.js`): TONNETZ (pitch-class torus, P/L/R chord moves on beats), MOBIUS (Tymoczko two-note chord space), HOPF (linked fibres, one group per band), KLEIN (Klein bottle in 4D / figure-8 / Boy's surface), BRAID (5 voices as strands of the braid group B5)
  - *Chaos / dynamical systems* (`js/math/chaos.js`): STRANGE (Thomas / Halvorsen / Aizawa, energy = chaos parameter), KURAMOTO (oscillators that sync on the bar), PENDULA (double/triple pendulums kicked on the beat), BIFURCATION (logistic map cascade walked up by the build), WINDING (torus flow at bar ratios 3:2, 4:3... closed when calm, dense at the drop)
  - *Surfaces / complex analysis* (`js/math/surfaces.js`): HELICOID (catenoid-helicoid bending once per bar), RIEMANN (sheets of z^(1/n) / log z), POLES (|f(z)| landscape, zeros and poles placed by the spectrum), PSEUDOSPHERE (Dini / breather / Kuen, K = -1), LOXODROME (Mobius flow on the Riemann sphere, one step per beat)
  - *Number theory / rhythm* (`js/math/rhythm.js`): NECKLACE (Euclidean rhythms E(k,n)), TIMES TABLE (i -> m*i mod N), PHYLLOTAXIS (golden angle locking to Fibonacci rows on downbeats), HYPERCELL (600-cell / 120-cell / 24-cell turned by icosians, 5-against-4), FORD SPHERES (Ford spheres over Gaussian / Eisenstein integers, lit by harmonic ratios)

- **Nature (6, `js/nature/`):** high-resolution GPU worlds in the same neon theme, all synced to the music.
  - **SHOOTING STARS:** an 89k-star field with meteors launched on the kicks, showers in builds and a radiant burst on the drop.
  - **SEA NETTLE:** a Pacific sea nettle with a gold bell, red tentacles and cream oral arms. It swims by pulsing on the beat. Variations: mother with babies, swarm, giant, ring.
  - **SOLAR SYSTEM:** the Sun and all 8 planets with procedural surfaces, Saturn's ring gaps, the asteroid belt, orbits on the beat clock and a coronal mass ejection on the drop.
  - **CLOUDSCAPE:** a 200k-particle cloudscape with glowing edges and lightning on the kicks and snares. Variations: storm cell, sunset sea, cloud tunnel, cyclone.
  - **AURORA:** folding curtains of rays (the spectrum sets their height) over a mirror lake. Variations: great curtain, arcs, overhead corona, ring.
  - **NEURONS:** a dense brain network of ~420 neurons (dendrite trees, curved axons, glitter beads, somas) running a real spiking simulation: spikes race down the axons and set off cascades. Kicks fire clusters at a wandering focus, each spectrum band fires its height layer (bass at the bottom), snares scatter spikes, builds raise excitability, the drop sends a firing wave through the whole brain, vacuums suck the network in. Variations: network, deep inside, round the giant hub neuron, whole brain.

Also included:
- the music-clock camera rig from the Blender version.

Patterns only: the real-life objects (DJ DECKS, SOUND SYSTEM, DISCO BALL, FERRIS WHEEL, JELLYFISH) and the physics props (PARTY RAIN, ZERO G, FIREWORKS) were removed from the show. Their code is still in `js/worlds2.js` (`OBJECTS`) and `js/props.js` but nothing loads it.

## Files

| file | what it does |
|---|---|
| `index.html` | page, control panel, key list |
| `css/style.css` | panel style (from the 2D show) |
| `js/main.js` | app, keys, on-screen text, render loop |
| `js/aeiou2d/` | the 2D show's analysis engine (audio.js, reactor.js, stembars.js), unchanged from `main` |
| `js/music.js` | runs that engine and renames its features for the 3D worlds |
| `js/director.js` | the 2D show's director ported to 3D + the music-clock camera rig |
| `js/gfx.js` | renderer, bloom, neon lines, solid neon-glass material, rope tubes |
| `js/worlds.js` | classic worlds + KNOT, GALAXY |
| `js/worlds2.js` | the other designs + the real-life objects |
| `js/nature/` | the 5 nature worlds (stars, jelly, solar, clouds, aurora; `index.js` collects them) |
| `js/enclosure.js` | the big superformula shell around every world |
| `js/math/` | the 25 math worlds, one file per field (`index.js` collects them) |
| `js/transitions.js` | blend shader (liquid / luma / dissolve / zoom) + 3D particle morph |
| `js/props.js` | props, physics, prop worlds (not used: patterns only) |
| `assets/props.glb` | prop models (not loaded any more) |
| `vendor/three/` | three.js r170 (MIT) |

**Re-exporting the props** after changing `blender/prop_models.py`: run `blender -b --python blender/export_web_props.py`. Blender is needed only for that, never to view the show.
