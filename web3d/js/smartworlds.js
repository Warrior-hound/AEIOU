// AEIOU 3D (web) - SMART affinity profiles for the 3D worlds and palettes (the 2D show's SMART mode, main branch js/smart.js).
// Same 8 axes as the 2D patterns (0..1):
//   energy, bright (dark->bright), rough (smooth->gritty), dense (minimal->dense), perc (melodic->percussive), acid,
//   sinister (euphoric->sinister), organic (geometric->organic)
// The live music descriptor (AEIOU.SMART.D.v, from the same engine features + the reactor's descriptors / tags) is matched
// against these by SMART.score (weighted cosine), exactly as the 2D director matches its patterns and palettes.
// Worlds whose name matches a 2D pattern reuse the 2D vector; a world missing here falls back to its calm + flavors.
import { clamp } from './util.js';

const GEN2D = (window.AEIOU && window.AEIOU.SMART && window.AEIOU.SMART.GEN) || {};

const WORLD_AFF = {
  // ---- designs (worlds.js / worlds2.js)
  TUNNEL: GEN2D.TUNNEL, CUBEFIELD: GEN2D.CUBEFIELD, POLYHEDRA: GEN2D.POLYHEDRA, LASERS: GEN2D.LASERS, TERRAIN: GEN2D.TERRAIN,
  SPECTRUM: GEN2D.SPECTRUM, MANDALA: GEN2D.MANDALA, RIBBONS: GEN2D.RIBBONS,
  KNOT:        [.5, .6, .2, .5, .3, .5, .4, .7],
  GALAXY:      [.5, .6, .2, .8, .2, .4, .3, .8],
  HELIX:       [.6, .6, .3, .5, .5, .4, .3, .6],
  TESSERACT:   [.6, .6, .4, .5, .6, .4, .5, .1],
  ATTRACTOR:   [.5, .5, .3, .8, .3, .6, .5, .8],
  ORB:         [.6, .6, .3, .5, .6, .3, .4, .3],
  RIPPLES:     [.6, .5, .3, .4, .8, .2, .4, .4],
  GYRO:        [.7, .6, .4, .6, .7, .3, .4, .2],
  CRYSTALS:    [.5, .8, .4, .6, .4, .3, .3, .4],
  // ---- math worlds
  STRANGE:     [.6, .5, .5, .8, .4, .6, .6, .7],
  KURAMOTO:    [.6, .5, .3, .7, .8, .3, .4, .5],
  PENDULA:     [.6, .6, .3, .5, .8, .2, .3, .3],
  BIFURCATION: [.7, .5, .6, .8, .6, .5, .6, .4],
  WINDING:     [.4, .6, .1, .5, .3, .4, .3, .6],
  HARMONICS:   [.5, .7, .1, .5, .4, .3, .2, .5],
  CHLADNI:     [.6, .6, .4, .6, .7, .3, .4, .4],
  HARMONOGRAPH:[.3, .7, .1, .4, .2, .3, .2, .7],
  EPICYCLES:   [.5, .6, .2, .5, .5, .3, .3, .4],
  STRINGS:     [.4, .6, .2, .4, .4, .3, .3, .5],
  NECKLACE:    [.7, .6, .4, .5, .9, .2, .4, .2],
  'TIMES TABLE': [.5, .7, .2, .7, .4, .4, .3, .4],
  PHYLLOTAXIS: [.4, .7, .1, .7, .3, .3, .2, .9],
  HYPERCELL:   [.6, .5, .4, .6, .6, .4, .5, .1],
  'FORD SPHERES': [.4, .6, .2, .6, .4, .3, .3, .4],
  HELICOID:    [.5, .6, .2, .5, .4, .4, .4, .5],
  RIEMANN:     [.4, .6, .2, .6, .3, .5, .4, .6],
  POLES:       [.6, .5, .4, .5, .6, .4, .5, .3],
  PSEUDOSPHERE:[.5, .5, .3, .5, .4, .5, .5, .5],
  LOXODROME:   [.7, .6, .3, .5, .5, .5, .3, .5],
  TONNETZ:     [.4, .6, .2, .5, .3, .3, .3, .3],
  MOBIUS:      [.3, .6, .1, .3, .3, .4, .3, .5],
  HOPF:        [.5, .6, .2, .7, .3, .5, .3, .7],
  KLEIN:       [.5, .5, .3, .5, .4, .5, .5, .5],
  BRAID:       [.6, .5, .4, .5, .7, .3, .4, .5],
  // ---- nature worlds
  'SHOOTING STARS': [.7, .7, .3, .7, .7, .3, .3, .7],
  'SEA NETTLE':   [.4, .6, .1, .5, .2, .4, .3, 1],
  'SOLAR SYSTEM': [.4, .6, .2, .5, .4, .3, .3, .6],
  CLOUDSCAPE:     [.4, .7, .2, .6, .2, .2, .2, .9],
  AURORA:         [.4, .7, .1, .5, .2, .4, .2, .9],
  NEURONS:        [.7, .5, .5, .9, .7, .5, .5, .9],
  REEF:            [.5, .7, .2, .8, .4, .4, .2, 1],
  THUNDERSTORM:    [.9, .4, .8, .7, .8, .3, .8, .6],
  'NEON CITY':     [.85, .8, .5, .7, .9, .3, .5, 0],
  'BLACK HOLE':    [.7, .5, .4, .6, .5, .6, .8, .4],
  'ICE CAVE':      [.4, .9, .3, .5, .4, .2, .3, .5],
  VOLCANO:         [.9, .6, .9, .7, .8, .4, .8, .6],
  'FIREFLY FOREST':[.3, .5, .1, .6, .3, .3, .2, 1],
};

// a profile for any world: its own entry, or one derived from its calm (energy) and flavor weights
export function worldAff(w) {
  const v = WORLD_AFF[w.name] || WORLD_AFF[String(w.name).toUpperCase()];
  if (v) return v;
  const f = w.flavors || {}, ps = f.psy ?? 1, te = f.techno ?? 1, pk = f.peak ?? 1, e = clamp(1 - (w.calm ?? .5));
  const tilt = clamp(.5 + .25 * (te - ps));                         // techno-leaning = percussive / geometric
  return [e, clamp(.5 + .2 * (pk - 1)), clamp(.3 + .3 * e * tilt), .5, tilt, clamp(.2 + .2 * (ps - 1)), clamp(.3 + .3 * tilt), clamp(1 - tilt)];
}

// the 3D palettes (util.js PALETTES[flavor][i]) on the same axes
export const PAL_AFF = {
  psy:    [[.6, .7, .3, .6, .4, .5, .4, .7], [.7, .7, .5, .6, .5, .6, .5, .6], [.7, .8, .5, .7, .5, .9, .4, .6]],
  techno: [[.8, .5, .7, .4, .9, .3, .8, 0], [.5, .7, .3, .4, .7, .2, .4, .1], [.7, .6, .6, .4, .8, .3, .6, .1]],
  peak:   [[.8, .9, .3, .6, .6, .4, .1, .4], [.8, .8, .4, .6, .6, .4, .3, .3], [.9, .8, .5, .7, .6, .4, .3, .3]],
};
