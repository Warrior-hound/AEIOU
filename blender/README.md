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
| **↑ / ↓** | jump to the first world of the previous / next group: classic, designs |
| **1–9, 0** | worlds 1–10; **Shift**+digit for 11–17 |
| **Space** | random world |
| **A** | auto director on/off. Off means only you change worlds; drops still flash, punch and dolly-zoom |
| **C** | new camera path |
| **M** | camera motion strength: x0.5 / x1 / x1.5 / x2 / off (paths only) |
| **E** | the enclosure morphs to a new shape now; **Shift+E** turns it on/off |
| **F** | FPV drone camera on/off (on by default; off = the smooth cinema camera) |
| **I** | dive into the current model now; **Shift+I** turns automatic dives on/off |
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

### The enclosure ([enclosure.py](enclosure.py))

Every world sits inside one huge patterned shell, about 70 units across, and the camera always stays inside it. The shell is built from the **3D superformula** (Gielis): two 2D superformulas multiplied give a closed shape around the centre, such as a sphere, urchin, rounded cube, flower, star, crown, gem, gear barrel or lantern.

- **Shape changes:** it morphs to a new shape when the inner world changes and every 8 bars (over 2 bars), and quickly on a drop (2 beats). The two shapes' radius fields are blended, so the morph is seamless.
- **Music:**
  - energy sharpens the spikes;
  - bass makes the whole shell breathe;
  - every kick rolls a bright ring across it from pole to pole, once per beat;
  - the spectrum ripples and lights its latitude bands (lows at the equator, highs at the poles);
  - a build twists its rows into spirals;
  - hi-hats sparkle on it;
  - the beat clock turns it slowly.
- **Brightness:** dimmer than the inner model, so the model stays the subject.
- **Containment:** its radius never drops below 55 % of full size, and the camera is clamped to 80 % of the smallest radius, so it can't leave. In tests the camera never got past 27 %.
- **Inner worlds:** the shell keeps going while they change, and glides to centre on each new one.

### Removed: objects and props

The show is patterns only. The real-life objects (DJ DECKS, SOUND SYSTEM, DISCO BALL, FERRIS WHEEL, JELLYFISH) and the party props with physics (PARTY RAIN, ZERO G, FIREWORKS, the liquor bottle pack) are no longer built or shown. Their code is still in `worlds_more.py`, `props.py`, `prop_models.py`, `prop_physics.py` and `external_models.py`, but `aeiou3d.py` does not load it.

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

**Music motion (strength set by the M key).**
- **Rotation speed**: energy, bass and how busy the rhythm is (hats, snares, kicks) set how fast the camera circles. It drifts in breakdowns (about 13 deg/s) and spins at peaks (about 40 deg/s). A drop reverses the direction, and some new phrases do too.
- **Beat turns**: on every beat the camera takes an extra quick eased turn, twice as big on the bar's 1, so the rotation visibly steps with the rhythm.
- **Height from the frequencies**: the spectral centroid (where the sound sits) sets the angle. Bright, hat-heavy music lifts the camera to look down; bass-heavy music drops it low to look up.
- **Bass** pulls the camera closer, and every beat gives a small downward dip.
- **Fly worlds** (tunnel, lasers, terrain): the camera corkscrews around the flight axis with the spin. In the tunnel it barrel-rolls a quarter turn on strong downbeats; worlds with a horizon tilt instead of rolling over.
- The console prints the live spin speed every 5 s (spin=..deg/s).

**Dives into the models.** At irregular moments, with gaps of 3 to 44 beats that never settle into a fixed rhythm, the camera flies into the model and out again. Each dive uses one of four styles:
- **through**: straight in, lingering at the centre, then out the far side;
- **graze**: skims through the outer shell;
- **spiral**: corkscrews in around the centre, then out the far side;
- **float**: drifts in, hangs inside looking all around for a full turn, then drifts out.

The music chooses the style: breakdowns start a long float, builds spiral in, and peaks punch straight through. A drop bursts the camera back out. Inside a model the lens widens and the beat-turns drop away, so the motion becomes a slow drift. On the way out the camera turns round to watch the model it flew through. In tunnel-type worlds it slides out through the tunnel wall (or rises into the sky, or sinks under the terrain) and comes back in. The console prints every dive.

**FPV drone (key F, on by default).** Everything above is the drone's flight plan. The camera itself is a drone that chases the plan with momentum:
- the nose points where it flies (so a dive looks straight into the model), but never more than 55° away from the subject and never nose-first away from it;
- it banks into turns, dips its nose when accelerating and lifts it when braking;
- it flies closer to the models than the cinema camera, with a wide FPV lens (12–18 mm) that widens with speed;
- propeller buzz rattles harder with the hi-hats, plus slow air turbulence.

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
