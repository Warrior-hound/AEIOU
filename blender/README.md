# AEIOU 3D: live neon show in Blender

These are real 3D neon models, inspired by the browser visualizer's generators. A director and camera rigs follow the music the same way the browser show does.
Everything is in one script, [aeiou3d.py](aeiou3d.py), and it renders with EEVEE on the GPU.

## Run it

1. *(optional, for real music)* Start the reactor: `reactor\run_reactor.bat`. The first run sets up its Python environment. Then play music on the laptop, for example in Spotify.
2. Double-click **`blender\run_show.bat`**. Blender opens with the show filling the window.
   - If the reactor is running on `ws://localhost:8766`, the show follows what the laptop plays.
   - If it isn't, a built-in **demo song** drives the show: 142/128/134 BPM, 32-bar phrases (groove → breakdown → build → DROP), and a "track change" every 2 phrases. The show switches between the reactor and the demo automatically.
   - **F11** (Window → Toggle Window Fullscreen) makes it full screen.
   - **Ctrl+Alt+Space** brings back the normal Blender UI.

## Live keys (switch designs while it plays)

| key | action |
|---|---|
| **→ / ←** (or PgDn / PgUp) | next / previous world |
| **↑ / ↓** | jump to the first world of the previous / next group: classic, designs, objects, props |
| **1–9, 0** | worlds 1–10; **Shift**+digit for 11–20, **Ctrl**+digit for 21–25 |
| **Space** | random world |
| **A** | auto director on/off. Off means only you change worlds; drops still flash, punch and dolly-zoom |
| **C** | new camera path |
| **V** | variation of the current world + a new palette |
| **Enter** or **D** | fire a drop now |
| **H** | hide / show the on-screen text |
| **F1** or **/** | show / hide the key list (shown for 10 s at start) |
| **Ctrl+Alt+Space** | back to the normal Blender UI |

- A manual pick cuts to that world immediately with a new camera path.
- While the auto director is on, it pauses for 16 bars after a manual pick, then takes over again.
- The world name and number appear bottom-left for about 3 seconds, then fade out.

## Worlds

| world | inspired by | moves with the music |
|---|---|---|
| TUNNEL | TUNNEL, LINETUNNEL | flies forward one ring per beat; a kick pulse rushes down the tube; bass squashes the rings; hats light the odd rings |
| MANDALA | MANDALA, FLOWER, YANTRA | 5 petal layers of 8–32 petals; each layer follows its own band (sub → highs) and counter-rotates; snare widens the petals; the camera orbits and dives during builds |
| CUBEFIELD | CUBEFIELD, BARGRID | an 18×18 city of wire cubes; column heights follow the spectrum by distance from the centre; kicks ripple outward |
| POLYHEDRA | POLYHEDRA, METATRON | 4 nested solids on different spin axes; faces push apart on the kick and shatter on drops |
| LASERS | LASERFAN, MOVINGHEADS | 20 beams with 4 patterns (fan, scan, cross, cone), switched on downbeat kicks; sweeps over the bar; a wire floor lights where the beat hits |
| TERRAIN | TERRAIN, GRID | a wireframe valley flown over at beat speed; a synthwave sun ring pulses on the kick |
| SPECTRUM | SPECTRUM, RINGS | the live 48-band spectrum as 3 mirrored halos of bars |

### More designs ([worlds_more.py](worlds_more.py))

| world | inspired by | moves with the music |
|---|---|---|
| KNOT | KNOTWORK, TORUS | 3 interleaved (p,q) torus knots (the shape changes with each variation); a light pulse races the loop every beat; bass swells it |
| HELIX | MYCELIUM, organic | a DNA double helix twisting a stepped 1/8 turn per beat; rungs light in a chase up the spine |
| TESSERACT | POLYHEDRA in 4D | a hypercube turning inside out a quarter turn per bar (xw rotation), projected to 3D, plus a counter-rotating inner one; 4th-dimension edges flash on the kick |
| ATTRACTOR | scenes19 attractors | Lorenz-attractor trails of 8 particles; bass bends the attractor (rho), energy speeds it up |
| GALAXY | VORTEX, GALAXY | 700 star streaks in 3 log-spiral arms with differential rotation (inner stars faster); a kick shock ring runs out from the core |
| RIBBONS | RIBBONS | 8 flowing light ribbons; waves travel one wavelength per bar; a kick flash runs along them |
| ORB | SPECTRUM, PLASMAORB | a sphere whose latitude rings each bulge with their own spectrum band; one turn per phrase |
| RIPPLES | RINGS, INKWATER | each kick drops a stone into a neon pool; crest rings lift the wire water; drops throw a giant ring |
| GYRO | gyroscope, stargate | 5 nested gimbal rings, each flipping a quarter turn on its own grid (beat, bar, 2/4/8 bars), around a spinning core |
| CRYSTALS | CRYSTALCAVE, SHARDS | a cluster of hexagonal quartz points that grow with energy and build; the snare lights a new handful |

### Real-life objects

| world | what it is | moves with the music |
|---|---|---|
| DJ DECKS | 2 turntables + a 3-channel mixer | records turn once per bar (33⅓ rpm at ~128 BPM) with strobe dots; faders ride bass/mids/highs; VU meters, knobs, an 8-bar crossfader swing; the right deck speeds up during builds |
| SOUND SYSTEM | a 4×3 speaker wall | sub cones punch with sub + kick, mid woofers with the bass, horn tweeters with the hats; every kick fires a pressure ring at the camera |
| DISCO BALL | a mirror ball + dance floor | one turn per 2 bars; beams sweep the room and land as spots; the beam set reshuffles every half beat; facets glitter on the hats; all beams on after a drop |
| FERRIS WHEEL | a festival wheel | ticks forward each beat (one turn per 8 bars); cabins hang upright and sway on the kick; a light chase runs round the spokes; the rims twinkle |
| JELLYFISH | 3 glowing jellies | each bell contracts on its own beat and swims up; tentacles trail with a lag, curl with the bass and sparkle with the hats |

### Party props with physics ([props.py](props.py))

These are **high-quality smooth models** ([prop_models.py](prop_models.py)):
- spline profiles turned at 48–64 segments;
- rounded boxes, extruded fins and leaves, and swept tubes;
- smooth shading that keeps crisp edges at caps and lips.

Details: a ridged bottle cap, label and liquid level; a cigarette filter, gold print ring, ash and ember ring; a ringed hookah stem, tray, clay bowl, coals and a hose with a mouthpiece; a serrated leaf with veins; a twisted joint tip; rocket fins and stick; a firecracker fuse.

Each prop is its own Blender object sharing its kind's mesh. Per frame only its transform and colour change, so the GPU draws the detail and Python costs about 1 ms per frame.

The models are **solid neon glass**. They use the `AEIOU_SOLID` material:
- each body is filled with its glow colour;
- it burns brightest and turns white-hot at the silhouette (facing-ratio rim), like lit acrylic;
- shapes are smooth-shaded, with closed ends and real tubes for the hoses and strings.

To go back to the wire look, pass `solid=False` to `PropSet`. The props are:
cigarette, cigar, vape pen, liquor bottle, shot glass, hookah (with hose), joint, cannabis leaf, edible brownie, firework rocket, firecracker and nitrous canister (balloons were removed).

Each model has three light zones:
- **body**;
- **accent**: labels, bands, the leaf;
- **hot**: embers, LEDs, rocket nozzles. These pulse with the kick.

Lit tips leave glowing smoke or exhaust trails.

**Realistic physics** lives in [prop_physics.py](prop_physics.py). Units are 1 unit = 10 cm, with real gravity (98 u/s²). Time runs at `TIME_SCALE` = 0.75, slightly slowed for a cinematic look.

- **Rigid bodies.**
  - Each prop's collision shape is a few capsules and spheres that follow its real form. The bottle has a heavy body, a thin neck and a flat base ring, so it can stand, tip over and roll; the hookah has a vase, stem, tray and bowl.
  - Mass, centre of mass and the full inertia tensor come from those shapes and a density per material.
  - Rotation carries angular momentum through each step, so long objects tumble and precess like real ones, stably.
- **Contacts** are impulses at the contact point, with restitution and Coulomb friction per material: glass, paper, metal, rubber, leaf. Off-centre hits spin things; they slide, roll and settle, and slow contacts don't bounce.
- **Air.**
  - Quadratic drag against the local wind, so light things are carried first.
  - The leaf is a flat plate: strong drag along its normal and a centre of pressure ahead of its centre, so it flutters and glides.
  - Rockets fly on thrust; their fins turn them into the airflow, gravity bends them into arcs, and canted motors corkscrew.
- **Soft parts.**
  - The hookah hose is a Verlet rope (distance and bending constraints, gravity, drag, floor). It swings, wiggles and drapes.
  - The leaf mesh bends with the air load on it and flutters.
- **Music as forces.**
  - Kicks bump the floor: an impulse at each resting contact point.
  - Builds spin up a tornado wind (light props lift first, bottles last).
  - Drops are blasts (impulse ∝ exposed area ÷ distance).
  - In zero G, kicks are pressure pulses and the bass drives an air swirl.
  - Firecrackers are real little blasts that throw their neighbours.

Earlier, simpler physics notes (still true for sparks and trails):
- gravity and drag;
- spin (rotation integration);
- bounces off the floor and walls;
- sphere collisions between props, which bounce and add spin;
- **crashes**: fast hits throw spark bursts and make the props flash.

| world | what happens |
|---|---|
| PARTY RAIN | props rain from above, tumble, bounce and smash into each other; the dance floor hops them on every kick; builds lift everything into a tornado; the drop blasts them outward in a shower of sparks |
| ZERO G | a weightless swarm that drifts, spins and ricochets; kicks breathe it outward, the bass swirls it, snares spin random props, builds crush it into a ball, the drop blows it apart |
| FIREWORKS | rockets launch from random points all around the scene and fly through it in every direction (across, diagonal, climbing, diving; 1 in 4 corkscrews); each bursts into a spark shell when its fuse runs out; new ones launch on the kicks (one per bar in breakdowns); firecrackers bang and jump on the snare; the drop bursts every rocket and fires a fresh volley |

### Liquor bottle pack (optional)

The model is "20 Liquor bottles" by Yannick Deharo (Sketchfab, **CC BY-SA 4.0**; see [assets/CREDITS.md](assets/CREDITS.md)). To use it:
1. Download it from Sketchfab (free account needed).
2. Save it as `blender/assets/liquor_bottles.glb` (or `.gltf`, `.fbx`, `.obj`).

At startup, [external_models.py](external_models.py) does the rest:
- splits the pack into individual bottles (glass, cap and liquid pieces are grouped by footprint);
- keeps only the geometry and welds the seams;
- normalises the sizes and stands each bottle on its base;
- lights it as neon glass (liquid / glass / metal cap) and subdivides it;
- builds each bottle's physics shape from its measured outline (body, neck, flat base).

Each run picks a fresh random set: 3 different bottles in party rain, 2 in zero G. Without the file, the show uses its own bottle.

Each scene has a **small cast that belongs together** (`RAIN_CAST`, `ZEROG_CAST` in `props.py`), so a frame reads clearly:
- **party rain**: a night out. 12 props: 3 different bottles, 2 shots, cigarette, cigar, joint, vape, hookah, edible, leaf.
- **zero G**: a smoke lounge. 2 bottles, hookah, joint, cigarette, vape, leaf and the nitrous canister.
- **fireworks**: just fireworks. 6 rockets, at most 3 in the air at once, 3 firecrackers.

The props are shown larger and the spark bursts are smaller.

The director picks among all 25 worlds by flavor (psy / techno / peak) and calmness, exactly as before.

## Director

The director follows the same rules as `js/main.js`:
- **drop or kick_return**: hard cut to a high-energy world, with a flash, a camera punch and a new palette;
- **kick_out or breakdown**: a calm world on the next bar;
- **timbre, bass or layer changes**: a variation of the current world (new shape mode, seed and palette);
- **track change**: a new world and palette;
- **otherwise**: a gentle change every 16 bars, fading through dark over 2 beats, but never during a build.

**Flavor** comes from the reactor (psy / techno / peak): it picks the palettes and weights the choice of world.

## Camera (`CameraRig`): synced to the music, built from math

The camera never moves on wall-clock time. It runs on a **music clock B**, measured in beats:
- B runs at the current tempo and gently phase-locks to the reported beat position.
- On a jump (a track change or the reactor re-anchoring), it realigns to the phrase grid and blends the old and new timelines over 1 bar.

**Paths.** Each path is a function of B. They are closed loops, so the camera passes the same pose on the same beat of every phrase.

| path | math | lock |
|---|---|---|
| `step` | azimuth = 2π · stepped(B)/64; each beat holds, then glides (smootherstep) | 1 revolution per 16 bars, 64 beat steps |
| `lissajous` | θ = 2π·B/32: sideways sin 3θ, height sin(2θ+π/4), distance 1+.12 sin 4θ | one 3:2 loop per 8-bar phrase |
| `pendulum` | s = cos(πB/4), height ∝ s² (arc), banks into the swing | turning points exactly on downbeats |
| `golden` | holds; glides by the golden angle (137.5°) during beat 1 of each bar | never repeats a view |
| `rose` | r = cos(3θ), θ = 2π·B/64 | a 6-petal flower over 2 phrases |

**Orbit vs. fly.**
- Orbit worlds (mandala, cubes, polyhedra, spectrum): the path drives azimuth, elevation and distance around the model.
- Fly worlds (tunnel, lasers, terrain): the path drives sideways, height and surge in the camera's own frame.

**Physical layers on top of the path.**
- **kick**: a punch in, using a critically damped spring (no wobble).
- **snare**: a roll flick, alternating sides on beats 2 and 4.
- **bass**: the field of view breathes.
- **energy**: scales how far everything moves; breakdowns move less.
- **build**: spirals in. The turn accelerates with build % squared, the camera rises, and the roll oscillates on the half-bar.
- **drop**: a **dolly zoom (vertigo)** over 2 beats, then a new path. The distance halves while the focal length follows it (f ∝ d), so the subject keeps its size and the space stretches around it.

**When the path changes.**
- At each phrase boundary there's a 50 % chance of a new path, cross-faded over 1 bar.
- Variations and world changes pick a new path too.
- After a world change the start angle steps by the golden angle.

## Other modes

```
blender -b --python blender/aeiou3d.py -- still OUT_DIR                     one PNG per world
blender -b --python blender/aeiou3d.py -- render OUT_DIR [sec] [fps] [start] frames of the demo song
blender -b --python blender/aeiou3d.py -- build                            save blender/aeiou_show.blend to inspect the models
```

## Adding a world

Subclass `World3D` in `aeiou3d.py`:
- build the geometry in `__init__` with `wire_mesh_object`;
- in `update(F, D, cam, now)`, set the vertices and per-vertex glow (rgb + strength) with `MeshDriver.push`, and move the camera with `look_at`;
- add the class to `WORLDS`, or to `MORE_WORLDS` in `worlds_more.py`.

Helpers in `worlds_more.py`:
- `TubeLines(name, coll, K, N, closed=)` draws K polylines as neon tubes, for curves, beams and trails.
- `Geo()` is a tiny modelling kit (`box`, `ngon`, `cyl`, grouped into named parts) for real objects. You move or light each part at runtime through its mask.
- `kick_on_beat(self, D, F)` fires once on every beat that has a kick.

`F` holds the music features (`kick_env`, `bass`, `beat_phase`, `spectrum`, `state`, `build`, and so on). `D` is the director: `D.pal` is the palette and `D.punch` the drop impact.
