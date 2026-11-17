// aeiou visualizer - SMART MODE: music descriptors + affinity profiles + matching
// Axes (0..1): energy, bright (dark->bright), rough (smooth->gritty), dense (minimal->dense),
//              perc (melodic->percussive), acid, sinister (euphoric->sinister), organic (geometric->organic)
window.AEIOU = window.AEIOU || {};

AEIOU.SMART = (function(){
const AX = ['energy', 'bright', 'rough', 'dense', 'perc', 'acid', 'sinister', 'organic'];
const W = [1.2, 1, .8, .8, .8, .7, 1, 1];          // axis weights for the match

// ---------------------------------------------------------------- affinity profiles
const GEN = {
  TUNNEL: [.8, .5, .4, .6, .6, .3, .5, .2], FRACTAL: [.5, .4, .4, .9, .3, .6, .6, .8], GRID: [.5, .6, .2, .4, .6, .2, .3, 0],
  FLUID: [.4, .4, .3, .8, .2, .5, .5, 1], WARP: [.9, .7, .3, .7, .6, .3, .3, .3], CELLS: [.5, .5, .5, .6, .6, .3, .5, .5],
  PLASMA: [.4, .7, .2, .7, .2, .4, .2, .8], AEIOU: [.6, .7, .3, .3, .7, .1, .3, 0], CUBEFIELD: [.9, .6, .5, .8, .7, .3, .4, .1],
  LASERS: [.9, .7, .4, .4, .8, .3, .4, 0], SPECTRUM: [.6, .6, .3, .5, .6, .3, .3, .2], RIDGES: [.4, .4, .3, .6, .4, .4, .5, .5],
  HEX: [.6, .5, .4, .6, .7, .2, .4, .2], STRIPES: [.7, .6, .5, .4, .9, .2, .5, 0], SQUARES: [.7, .5, .5, .4, .8, .3, .6, 0],
  RINGS: [.5, .5, .2, .2, .8, .2, .3, .2], TILES: [.6, .5, .5, .6, .9, .2, .4, 0], MANDALA: [.5, .7, .1, .6, .3, .4, .2, .7],
  METATRON: [.5, .7, .2, .7, .4, .3, .3, .4], YANTRA: [.4, .6, .1, .5, .3, .3, .3, .6], DMT: [.7, .5, .4, .8, .4, .7, .6, .8],
  FLOWER: [.5, .7, .1, .6, .3, .4, .2, .9], ZOOMFRACTAL: [.6, .5, .3, .7, .4, .6, .6, .6], POLYHEDRA: [.6, .6, .3, .4, .5, .4, .4, .2],
  RINGMANDALA: [.4, .6, .1, .5, .3, .3, .2, .7], LINETUNNEL: [.7, .4, .5, .3, .8, .2, .7, 0], LASERFAN: [.9, .7, .5, .4, .8, .3, .5, 0],
  SCANLINES: [.5, .4, .6, .2, .8, .2, .7, 0], BARGRID: [.5, .4, .4, .3, .7, .2, .5, 0], RADAR: [.3, .4, .3, .2, .5, .2, .6, .1],
  CONSQUARES: [.6, .5, .4, .3, .8, .2, .6, 0], TERRAIN: [.6, .4, .4, .6, .5, .4, .6, .6], VORTEX: [.7, .6, .3, .8, .5, .5, .4, .7],
  TORUS: [.5, .6, .2, .5, .4, .4, .3, .5], SHARDS: [.7, .5, .8, .6, .7, .3, .7, .3], PILLARS: [.7, .4, .5, .5, .6, .2, .6, .1],
  RIBBONS: [.4, .6, .1, .4, .2, .5, .2, .8]
};
const PAL = {
  'NEON': [.8, .9, .3, .6, .5, .4, .1, .4], 'MAGENTA/CYAN': [.7, .8, .3, .5, .5, .4, .3, .3], 'ACID': [.7, .7, .5, .6, .5, 1, .4, .6],
  'FIRE': [.8, .6, .7, .6, .7, .3, .6, .4], 'ICE': [.4, .6, .2, .4, .5, .2, .4, .2], 'SUNSET': [.5, .8, .2, .5, .4, .3, .1, .6],
  'UV': [.6, .5, .3, .6, .4, .6, .5, .7], 'TOXIC': [.6, .4, .6, .7, .4, .8, .8, .9], 'GOLD': [.5, .7, .3, .5, .4, .3, .2, .5],
  'RAVE': [.9, .9, .5, .8, .6, .5, .2, .4], 'BLACKLIGHT': [.7, .6, .3, .7, .4, .7, .4, .8], 'UV/LIME': [.7, .6, .4, .7, .4, .8, .5, .8],
  'TECHNO WHITE': [.6, .6, .4, .3, .8, .2, .4, 0], 'TECHNO RED': [.8, .3, .8, .4, .8, .3, .9, 0], 'TECHNO ICE': [.5, .5, .3, .3, .7, .2, .5, 0],
  'TECHNO AMBER': [.6, .5, .6, .4, .7, .3, .6, .1]
};
// transforms: plain, kaleido, mirror, polar, tile, swirl, fisheye
const XF = [[.5, .5, .5, .3, .6, .3, .5, .3], [.5, .6, .2, .8, .3, .5, .3, .8], [.5, .5, .4, .5, .6, .3, .4, .4], [.8, .5, .4, .7, .5, .5, .5, .5],
            [.6, .5, .5, .9, .8, .3, .5, .1], [.5, .5, .2, .6, .2, .9, .5, .9], [.7, .5, .4, .5, .5, .4, .5, .5]];
const FX = { edge: [.6, .4, .8, .5, .7, .3, .7, 0], sort: [.6, .4, .8, .6, .6, .3, .8, .2] };
const ROOM = {   // room-space travelling effects
  SWEEP: [.7, .5, .4, .3, .8, .2, .5, .1], ORBS: [.6, .6, .2, .3, .3, .4, .3, .8], CORNER: [.7, .4, .5, .5, .6, .3, .6, .2],
  ANAMORPH: [.8, .6, .3, .4, .5, .3, .4, 0], SWARM: [.6, .5, .3, .8, .4, .5, .4, .9]
};
// CLAP-style semantic tags -> descriptor targets
const TAGS = {
  'dark forest psytrance': [.75, .2, .55, .85, .5, .5, .9, .9],
  'uplifting full-on psytrance': [.85, .85, .3, .8, .5, .5, .1, .6],
  'progressive psytrance': [.65, .6, .3, .6, .5, .4, .4, .6],
  'goa trance': [.7, .7, .3, .7, .4, .7, .3, .7],
  'hard industrial techno': [.9, .3, .95, .6, .9, .2, .95, 0],
  'hypnotic minimal techno': [.45, .35, .3, .2, .8, .2, .6, .1],
  'melodic techno': [.55, .6, .15, .5, .3, .3, .4, .6],
  'acid techno': [.75, .5, .6, .6, .7, 1, .6, .3],
  'peak time techno': [.9, .6, .6, .6, .85, .3, .5, .1],
  'deep dub techno': [.4, .3, .2, .4, .6, .1, .6, .4],
  'ambient breakdown': [.15, .5, .1, .2, .1, .2, .3, .8]
};
// voice-reactor lyric themes -> descriptor targets [energy, bright, rough, dense, perc, acid, sinister, organic]
const THEMES = {
  fire: [.85, .7, .6, .6, .6, .3, .4, .6], water: [.4, .6, .1, .5, .3, .3, .3, .9], space: [.5, .3, .2, .5, .4, .4, .6, .3],
  love: [.5, .8, .1, .4, .3, .2, .1, .8], night: [.4, .2, .3, .4, .5, .3, .7, .4], light: [.6, .95, .1, .5, .4, .2, .1, .5],
  nature: [.4, .6, .2, .6, .3, .2, .3, 1], machine: [.7, .4, .8, .5, .9, .3, .7, 0], spirit: [.4, .7, .1, .6, .2, .4, .3, .8],
  dance: [.9, .8, .4, .7, .8, .3, .2, .4], mind: [.5, .5, .3, .8, .4, .7, .5, .7], storm: [.9, .3, .8, .7, .8, .3, .8, .4],
  gold: [.6, .8, .3, .5, .5, .2, .2, .4], electric: [.85, .7, .7, .6, .8, .6, .4, .1]
};
const tagVec = (name) => {
  const n = String(name).toLowerCase();
  if(TAGS[n]) return TAGS[n];
  let best = null, bs = 0;
  for(const k in TAGS){ const words = k.split(' '); const s = words.filter(w => n.includes(w)).length / words.length; if(s > bs){ bs = s; best = TAGS[k]; } }
  return bs >= .5 ? best : null;
};

// ---------------------------------------------------------------- music descriptor (smoothed)
const D = { v: [.5, .5, .3, .5, .6, .2, .5, .4], tags: [], src: 'dsp' };
function update(F, dt, rx, themes){
  const clamp = x => Math.max(0, Math.min(1, x));
  // DSP estimate
  const energy = clamp(.45 * (F.energy || .5) + .35 * (F.level || 0) + .2 * (F.dense || 0));
  const bright = clamp(F.bright === undefined ? .5 : F.bright);
  const rough = clamp(F.rough === undefined ? .3 : F.rough);
  const dense = clamp(F.dense === undefined ? .5 : F.dense);
  const acid = clamp(F.acid || 0);
  const perc = clamp(.35 + .5 * dense + .3 * (F.kick || 0) - .4 * acid - .2 * (1 - rough) * (F.breakdown ? 1 : 0));
  const sinister = clamp(.65 * (1 - bright) + .45 * rough - .1);
  const organic = clamp(.45 * (1 - rough) + .35 * Math.min(1, (F.offbass || 0) / 0.8) + .2 * (1 - perc));
  let t = [energy, bright, rough, dense, perc, acid, sinister, organic];
  D.src = 'dsp';
  // reactor descriptors / semantic tags take priority where present
  if(rx){
    if(rx.desc) t = t.map((v, i) => rx.desc[AX[i]] !== undefined ? clamp(rx.desc[AX[i]]) : v);
    if(rx.tags && rx.tags.length){
      let acc = [0, 0, 0, 0, 0, 0, 0, 0], ws = 0;
      for(const tg of rx.tags){ const v = tagVec(tg.tag); if(!v) continue; const w = Math.max(0, tg.score); acc = acc.map((a, i) => a + v[i] * w); ws += w; }
      if(ws > 0){ t = t.map((v, i) => v * .4 + acc[i] / ws * .6); D.src = 'reactor+tags'; }
      D.tags = rx.tags.slice().sort((a, b) => b.score - a.score).slice(0, 3);
    } else if(rx.desc) D.src = 'reactor';
  }
  if(themes){                                                     // lyric themes: soft pull towards their look
    let acc = [0, 0, 0, 0, 0, 0, 0, 0], ws = 0;
    for(const k in themes){ const v = THEMES[k], s = +themes[k] || 0; if(v && s > .05){ acc = acc.map((a, i) => a + v[i] * s); ws += s; } }
    if(ws > 0){ const w = Math.min(.5, ws * .6); t = t.map((v, i) => v * (1 - w) + acc[i] / ws * w); D.themeW = w; } else D.themeW = 0;
  }
  const k = 1 - Math.exp(-dt / 4);
  D.v = D.v.map((v, i) => v + (t[i] - v) * k);
  return D;
}
// weighted cosine on centred vectors, scaled by how "decided" the music vector is
function score(aff, m){
  m = m || D.v;
  let d = 0, na = 0, nm = 0;
  for(let i = 0; i < 8; i++){ const a = (aff[i] - .5) * W[i], b = (m[i] - .5) * W[i]; d += a * b; na += a * a; nm += b * b; }
  if(na < 1e-6 || nm < 1e-6) return 0;
  return d / Math.sqrt(na * nm) * Math.min(1, Math.sqrt(nm) * 3);
}
// sample from the top-K by softmax(score / T)
function pick(items, scoreFn, T, K){
  const sc = items.map(i => ({ i, s: scoreFn(i) })).filter(x => isFinite(x.s)).sort((a, b) => b.s - a.s).slice(0, K || 6);
  if(!sc.length) return { i: items[0], s: 0 };
  const mx = sc[0].s, ws = sc.map(x => Math.exp((x.s - mx) / (T || .15)));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for(let j = 0; j < sc.length; j++){ r -= ws[j]; if(r <= 0) return sc[j]; }
  return sc[0];
}
return { AX, GEN, PAL, XF, FX, ROOM, TAGS, THEMES, D, update, score, pick, tagVec };
})();
