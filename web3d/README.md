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

## Music sync (main branch's algorithms)

- **The analysis:** the same engine as main's 2D show (`js/aeiou2d/audio.js`, unchanged), fed by main's **reactor** (`reactor/`, ws://localhost:8766) whenever it runs.
  - The reactor captures what the PC plays (WASAPI loopback of the default output).
  - It streams predicted, latency-compensated beats, downbeats, phrase position, kicks / snares / hats, build / drop / breakdown and change events at about 100 Hz.
  - Every `start_*.bat` starts it if it is installed and not already running. Without it, the page analyses browser capture itself, as before.
- **Beat-locked motion:** the director's beat clock catches the engine's corrections in about 0.1 s.
- **VR:** any page that hears real music (browser capture, or the reactor) sends it to the headset automatically, and the headset follows with its own display timing (see Beat timing in VR).

## Themes (one at a time)

The show runs one theme at a time. The director, the world list, the keys and the VR trigger all use only that theme's worlds.

| | Theme 1: math meshes | Theme 2: 3D worlds | Theme 1 + 2: patterns in worlds |
|---|---|---|---|
| Start | `start_theme1_math.bat` (`?theme=math`) | `start_theme2_worlds.bat` (`?theme=worlds`) | `start_theme12_combo.bat` (`?theme=combo`) |
| What you see | one math world at a time (42) | one nature world at a time (13), seen from inside | you are inside a nature world (Theme 2), and Theme 1's math patterns float around inside it |

**Theme 1 + 2 in detail:**
- **The place:** the director (main branch's director and music sync) picks the nature world. You see it from inside, and it morphs into the next one on the music.
- **Floating patterns:** 5 by default and never fewer than 4 (**Floating patterns** slider, 4-6), scattered at different distances and heights round the world, chosen by SMART from Theme 1. Each runs its own full music sync.
  - They drift on a slowly turning ring through the open space the camera is in, at different heights, bobbing once per 8 bars, with their best side facing you.
  - Each is sized from what it really draws, so a big pattern doesn't swamp the place.
  - They fade when the camera flies close.
- **Changes on the music:**
  - Every phrase, on the bar's "1", the oldest pattern dissolves into a new one in the same spot.
  - A drop renews the whole set together with the new world.
  - A breakdown thins it to 4 patterns, and the rest return after.
- **VR:** the headset mirrors the PC's world, morphs, colours and floating patterns.

- **Morphs:** every change morphs one world into the next, and the music picks the morph at random, weighted by the moment:
  - calm and breakdowns: slow liquid and shape-registration morphs;
  - normal groove: mostly the registration morph (shapes transform into each other) and the 3D particle morph;
  - hot moments and drops: mostly the 3D particle morph (the world dissolves into streaks that fly and re-form as the next one).
  - In VR it is always the 3D particle morph.
- **Worlds around you:** the multi-world layout is off by default. The **Worlds around** slider turns it back on.
- **Panel:** **Theme** dropdown in the DIRECTOR section (saved; `start_web3d.bat` opens the last theme used).
- **VR:** the headset follows the PC's theme while **Send music to VR** is ticked.

## Same music sync and director as the 2D show (main branch)

- **Analysis**: `js/aeiou2d/` holds the 2D show's own `audio.js`, `reactor.js`, `stembars.js`, `smart.js`, `musicstudy.js` and `stemdrop.js`, copied **unchanged** from `main`.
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
  | Smart | on by default, as in main (**Smart** box in the panel). The music gets a live 8-axis character: energy, brightness, grit, density, percussion, acid, sinister vs euphoric, organic vs geometric. It comes from the engine, plus the reactor's descriptors and tags when it runs. Every world (`js/smartworlds.js`) and palette has a profile on the same axes, and the director samples the best fits: hard techno brings CUBEFIELD / LASERS / TUNNEL, ambient brings RIBBONS / GALAXY / CLOUDSCAPE. Any world can still be chosen |
- **Optional drop detectors** (the same URL flags as the 2D show, off by default):
  - `?try=drops`: the MUSIC STUDY detector is the only drop source. A drop's size is ranked against the song's own drops.
  - `?try=stems`: the stem service (`reactor/stems.py`, :8771) vetoes a drop unless there was a build and the drums cut; it also fires drops the director missed.
  - `?try=classic`: the reactor's classical drop detector. A build in a vacuum holds the scene until its drop, the dip and pick-up move the hype, and the drop's depth sets its size.
- **Pace** (panel): **2D show** (default, exactly as above) or **Smooth (trance)**: 30-60 s scenes, 2.5x longer blends, and drops become a fast 1-bar morph.
- **Transitions** are picked from the pair of scenes, and both worlds keep moving during the blend:
  - **Register** (the backbone): the 2D show's MORPH, ported from main's `post.js` / `renderer.js`. Both world renders become small brightness maps, a "demons" image registration refines a smooth warp field 8 steps per frame, and A's shapes are pushed onto B's while B relaxes out of A's. The shapes transform into each other without the meshes having to match.
  - **Fly-through → fly-through**: zoom (a shared forward flight) or register.
  - **Orbit → orbit**: register, sometimes the 3D particle morph or luma.
  - **Fly-through ↔ orbit**: register or liquid, in screen space only, so the camera never travels between the two framings.
  - Breakdowns use liquid.
  - The **camera path stays steady through a blend**; the new path eases in only after it.

## VR on the Meta Quest (WebXR)

The whole show runs in the Quest's built-in browser, with no app and no install. The PC captures and analyses the music, then streams the analysis to the headset over your Wi-Fi.

1. **Start the server on the PC:** `node serve.js` (or `start_web3d.bat`). It prints two addresses:
   - `http://localhost:8010/` for the PC;
   - `https://<PC-IP>:8443/` for the headset. VR needs a secure page, so the server creates a self-signed certificate in `certs/` the first time. It uses Git's openssl and remakes the certificate when the PC's IP changes.

   The first time Windows asks, allow Node on **private networks**.
2. **On the PC:** open `http://localhost:8010/` and start the music (System audio, Line-in or File). Tick **Send music to VR** in the panel's VR section.
   - Keep that window visible, not minimised. Chrome pauses hidden tabs, and then nothing is sent.
3. **On the Quest:** open `https://<PC-IP>:8443/` in the Quest browser (the headset and PC must be on the same Wi-Fi). You'll get a certificate warning: choose *Advanced → Proceed*.
4. **Enter VR:** press **ENTER VR**. The VR section shows *PC music N/s* when the music is arriving. Without it the headset runs the built-in demo beat.

**In VR:**
- **Looking around:** your head does the looking. The show camera (director, drone, dives) becomes the path a comfortable rig carries you along. It only ever turns you around the vertical axis, with no roll, pitch or shake.
- **Comfort modes:** set in the panel, or press the **grip** button to cycle:
  - *still*: you stand at a viewpoint and jump to a new one at scene cuts;
  - *glide*: you drift along the camera path (the default);
  - *fly*: closely follows the camera's dives and orbits (intense).
- **Trigger or pinch:** jumps to a new world.
- **Scale:** `?vrscale=2` makes you 2× bigger, so the worlds feel smaller. The default 1 means 1 unit = 1 m, so the worlds are huge.
- **Transitions:** scene changes cross-fade.
- **No glow:** bloom (the screen-space glow) is off in VR.

**Worlds all around you:**
- **Satellites:** besides the main world, up to 8 more worlds float on a big sphere around it, so a pattern is in view whichever way you look and wherever the camera goes. Most sit near your horizon, a few above and below. Set the number with **Worlds around** in the VR section; 0 means one world at a time.
- **In sync:** every satellite runs the normal music update every frame (beat, kick, spectrum, pressure, drops), a little dimmer than the main world. Each slowly orbits on the beat clock, so you see it from changing sides.
- **Choice:** satellites are chosen by SMART, like the director's worlds. Every phrase, on the bar's "1", the one that has been there longest fades out and a new one fades in.
- **Transitions:** when the director picks a satellite, it flies in to the middle while the old main world flies out into the free spot, both in step with the camera blend. A new world from outside fades in as before, and the old one still flies out to a spot. On a drop cut, the old world flies out in 1.5 s.
- **Frame rate:** if the headset's frame rate sags, one satellite is dropped at a time (never below 2). They come back when there's headroom.
- **On the PC:** `?many` shows the satellites there too, for testing.

**Colour in VR:**
- **The headset matches the PC:** the headset gets an sRGB-format layer, and every shader writes linear colour. The GPU blends in linear and converts after blending, the same maths as the PC's final OutputPass.
- **Why:** without this, three.js converted only its own materials, and every world was 3-8 times darker in the headset.
- **Check:** the VR log line shows `colour sRGB layer`. If a browser refuses the format, it falls back to three's default (`colour default`).

**Beat timing in VR:**
- **Clock sync:** every packet from the PC carries its send time. The headset measures the PC-to-headset clock offset by ping/pong through the server, keeping the round trip with the smallest delay. It then knows each packet's exact age and rebuilds the beat for the moment its own display shows the frame.
- **Display delay:** the headset uses its own predicted display time from WebXR, plus the **VR timing** trim in the panel. The PC's *Visual latency* only applies to the PC screen.
- **Drops:** the headset uses the PC director's drops, so both show a drop on the same kick.
- **Measured:** with 20-50 ms of simulated Wi-Fi delay, the headset's beat was 2.5 ms off the PC's on average, with 11 ms at worst. Copying each packet as-is had been 41 ms late, with 78 ms at worst.
- **Status:** the VR line shows the round-trip time and the display lead.

## FPV drone and dives (same as the Blender show)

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
  - panel 3D section: **FPV drone** and **Dives** checkboxes;
  - keys: **G** drone on/off, **I** dive now (**Shift+I** auto on/off).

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

## What's in it (55 worlds)

- **Classic (7):** TUNNEL, MANDALA, CUBEFIELD, POLYHEDRA, LASERS, TERRAIN, SPECTRUM
- **Designs (10):** KNOT, GALAXY, HELIX, TESSERACT, ATTRACTOR, RIBBONS, ORB, RIPPLES, GYRO, CRYSTALS

- **Math (25, browser only):** live 3D mathematics with the music mapped onto the math parameters, five fields:
  - *Harmonic analysis / acoustics* (`js/math/harmonic.js`): HARMONICS (spherical harmonics, spectrum = coefficients), CHLADNI (drum-membrane Bessel modes picked by the loudest overtone), HARMONOGRAPH (just-intonation chords, detuned by tension), EPICYCLES (3D Fourier chain, radii = spectrum), STRINGS (48 strings that ring when the music contains their harmonic series)
  - *Topology / music theory* (`js/math/topology.js`): TONNETZ (pitch-class torus, P/L/R chord moves on beats), MOBIUS (Tymoczko two-note chord space), HOPF (linked fibres, one group per band), KLEIN (Klein bottle in 4D / figure-8 / Boy's surface), BRAID (5 voices as strands of the braid group B5)
  - *Chaos / dynamical systems* (`js/math/chaos.js`): STRANGE (Thomas / Halvorsen / Aizawa, energy = chaos parameter), KURAMOTO (oscillators that sync on the bar), PENDULA (double/triple pendulums kicked on the beat), BIFURCATION (logistic map cascade walked up by the build), WINDING (torus flow at bar ratios 3:2, 4:3... closed when calm, dense at the drop)
  - *Surfaces / complex analysis* (`js/math/surfaces.js`): HELICOID (catenoid-helicoid bending once per bar), RIEMANN (sheets of z^(1/n) / log z), POLES (|f(z)| landscape, zeros and poles placed by the spectrum), PSEUDOSPHERE (Dini / breather / Kuen, K = -1), LOXODROME (Mobius flow on the Riemann sphere, one step per beat)
  - *Number theory / rhythm* (`js/math/rhythm.js`): NECKLACE (Euclidean rhythms E(k,n)), TIMES TABLE (i -> m*i mod N), PHYLLOTAXIS (golden angle locking to Fibonacci rows on downbeats), HYPERCELL (600-cell / 120-cell / 24-cell turned by icosians, 5-against-4), FORD SPHERES (Ford spheres over Gaussian / Eisenstein integers, lit by harmonic ratios)

- **Nature (13, `js/nature/`):** high-resolution GPU worlds in the same neon theme, all synced to the music.
  - **High definition:** every nature world was rebuilt as smooth, lit 3D forms: real creatures, trees, terrain, buildings and skies instead of line sketches.
  - **Built for the Quest:** they are GPU-animated and instanced, with 5-20 draw calls per world, and look right without bloom.
  - **Drops:** most worlds stage their own drop flash (`static ownDrop`).
  - **SHOOTING STARS:** an 89k-star field with meteors launched on the kicks, showers in builds and a radiant burst on the drop.
  - **SEA NETTLE:** a Pacific sea nettle with a gold bell, red tentacles and cream oral arms. It swims by pulsing on the beat. Variations: mother with babies, swarm, giant, ring. Around the jellies is a whole ocean (`js/nature/ocean.js`):
    - **Light:** water glowing from the surface above, sun shafts, and a sandy seafloor with moving caustics. Bass and kicks brighten the light, and kicks send a light ring across the sand.
    - **Kelp:** a forest round the edges that sways with the bass, with lights running up it on the kick.
    - **Fish schools:** four of them. They pull tight on the kick, turn round on the snare, glow by spectrum band (bass to highs) and scatter on the drop.
    - **Other creatures:** two manta rays with one wing beat per bar, rainbow comb jellies that ripple with the hats, and bubbles that stream up in builds and drops.
  - **SOLAR SYSTEM:** the Sun and all 8 planets with procedural surfaces, Saturn's ring gaps, the asteroid belt, orbits on the beat clock and a coronal mass ejection on the drop.
  - **CLOUDSCAPE:** a 200k-particle cloudscape with glowing edges and lightning on the kicks and snares. Variations: storm cell, sunset sea, cloud tunnel, cyclone.
  - **AURORA:** folding curtains of rays (the spectrum sets their height) over a mirror lake. Variations: great curtain, arcs, overhead corona, ring.
  - **NEURONS:** a dense brain network of ~420 neurons (dendrite trees, curved axons, glitter beads, somas) running a real spiking simulation: spikes race down the axons and set off cascades. Kicks fire clusters at a wandering focus, each spectrum band fires its height layer (bass at the bottom), snares scatter spikes, builds raise excitability, the drop sends a firing wave through the whole brain, vacuums suck the network in. Variations: network, deep inside, round the giant hub neuron, whole brain.
  - **REEF:** a bioluminescent coral reef at night: staghorn corals, sea fans, tube sponges, anemones, kelp and two fish schools. Kicks snap the anemones open and send a ring of light through the reef. Bass sways the kelp, hats sparkle the plankton, snares turn a fish school, and the spectrum lights the corals by height. The drop is a bioluminescent flash wave with the fish scattering. Variations: from above, among the corals, anemone garden, reef wall.
  - **THUNDERSTORM:** inside a storm cell: towers of cloud, slanted rain and branching lightning bolts that light the clouds from inside. Each kick is a strike (the bar's "1" is a big ground strike close by), snares are sheet lightning, and builds bring heavier rain and closer strikes. The drop is a giant bolt right next to you with a thunder shockwave. Variations: inside the cell, below the clouds, above the anvil, supercell.
  - **NEON CITY:** a synthwave grid city with edge-lit towers, lit windows, light-trail traffic, an elevated train, searchlights and EQ facades. Tower heights follow the spectrum, kicks send a ring of light through the streets, snares flip billboards, and builds raise the towers. The drop flashes the skyline. Breakdowns turn most lights off and bring rain. Variations: downtown, the plaza, rooftops, skyline.
  - **BLACK HOLE:** an accretion disk with real lensing in the shaders (the far side arcs over and under the shadow), a photon ring, polar jets and infalling streams. Bass sets the disk's glow, kicks send hot clumps round the disk and knots up the jets, and snares ripple the disk. The drop is a white-hot flare, full-length jets and a shockwave. Variations: classic, edge-on, inside the disk, down a jet.
  - **ICE CAVE:** a faceted crystal chamber with frost growing over the walls, icicles and crystal clusters. The crystals ring like chimes, one spectrum band each (long = bass, short = highs). Kicks send light across the walls, and builds grow the frost and lengthen the crystals. On the drop every crystal shatters into shards and then regrows. Variations: chamber, crystal garden, icicle ceiling, cavern.
  - **VOLCANO:** a wireframe cone with a crater lava lake, lava rivers and a cracked lava plain. Bass pulses lava through the cracks, kicks are ember bursts (lava bombs on the bar's "1"), and builds bring tremors and a swelling crater. The drop is an eruption: a lava fountain, a shockwave and a lava surge down every river. Variations: orbit, on the lava field, over the crater, panorama.
  - **FIREFLY FOREST:** a night clearing with neon trees, grass, ferns, glowing mushrooms and 9,000 fireflies. Kicks send a synchronized blink wave through the swarm, the spectrum lights the fireflies by height, and the swarm gathers into a rising spiral in builds. The drop bursts it outward into a sphere of light. Variations: in the clearing, on the ground, in the canopy, the whole forest.
  - These seven stage their own drop, so the director keeps its global drop flash light for them (`static ownDrop`).

Also included:
- the music-clock camera rig from the Blender version.

Patterns only: the real-life objects (DJ DECKS, SOUND SYSTEM, DISCO BALL, FERRIS WHEEL, JELLYFISH) and the physics props (PARTY RAIN, ZERO G, FIREWORKS) were removed from the show. Their code is still in `js/worlds2.js` (`OBJECTS`) and `js/props.js` but nothing loads it.

## Files

| file | what it does |
|---|---|
| `index.html` | page, control panel, key list |
| `css/style.css` | panel style (from the 2D show) |
| `js/main.js` | app, keys, on-screen text, render loop |
| `js/aeiou2d/` | the 2D show's analysis engine and detectors (audio.js, reactor.js, stembars.js, smart.js, musicstudy.js, stemdrop.js), unchanged from `main` |
| `js/smartworlds.js` | SMART profiles (8 axes) for every 3D world and palette |
| `js/music.js` | runs that engine and renames its features for the 3D worlds |
| `js/director.js` | the 2D show's director ported to 3D + the music-clock camera rig |
| `js/gfx.js` | renderer, bloom, neon lines, solid neon-glass material, rope tubes |
| `js/worlds.js` | classic worlds + KNOT, GALAXY |
| `js/worlds2.js` | the other designs + the real-life objects |
| `js/nature/` | the 13 nature worlds (stars, jelly, solar, clouds, aurora, neurons, reef, storm, city, black hole, ice cave, volcano, fireflies; `index.js` collects them) |
| `js/constellation.js` | VR: the satellite worlds around you, the fly-in / fly-out swaps, adaptive count |
| `js/vr.js` | WebXR rig (comfort modes, controllers) + the PC-to-headset music relay client |
| `serve.js` | static server + HTTPS for the headset + the `/relay` websocket |
| `js/enclosure.js` | the big superformula shell around every world (not used: removed from the show) |
| `js/math/` | the 25 math worlds, one file per field (`index.js` collects them) |
| `js/transitions.js` | blend shader (liquid / luma / dissolve / zoom) + 3D particle morph |
| `js/props.js` | props, physics, prop worlds (not used: patterns only) |
| `assets/props.glb` | prop models (not loaded any more) |
| `vendor/three/` | three.js r170 (MIT) |

**Re-exporting the props** after changing `blender/prop_models.py`: run `blender -b --python blender/export_web_props.py`. Blender is needed only for that, never to view the show.
