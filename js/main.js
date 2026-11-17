// aeiou visualizer - controller: DIRECTOR (combinatorial auto-VJ), UI, keyboard, MIDI,
// multi-window sync, room layouts, auto quality, main loop.
(function(){
const A = window.AEIOU;
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const wpick = (items, wf) => { let s = 0; const w = items.map(x => { const v = Math.max(0, wf(x)); s += v; return v; }); if(s <= 0) return items[0]; let r = Math.random() * s; for(let i = 0; i < items.length; i++){ r -= w[i]; if(r <= 0) return items[i]; } return items[items.length - 1]; };
const Q = new URLSearchParams(location.search);
const IS_OUTPUT = Q.has('output');
const CH_NAME = 'aeiou-vj';
const absNow = () => performance.timeOrigin + performance.now();   // shared across windows (ms)

// ------------------------------------------------------------------ palettes (cosine)
const PALETTES = [
  { name: 'NEON',    p: [[.5, .5, .5], [.5, .5, .5], [1, 1, 1], [.0, .33, .67]] },
  { name: 'MAGENTA/CYAN', p: [[.55, .4, .65], [.45, .4, .35], [1, 1, 1], [.80, .15, .30]] },
  { name: 'ACID',    p: [[.5, .55, .35], [.5, .45, .45], [1, 1, .5], [.8, .9, .3]] },
  { name: 'FIRE',    p: [[.65, .32, .15], [.45, .32, .15], [.8, .8, .8], [.0, .05, .12]] },
  { name: 'ICE',     p: [[.35, .5, .7], [.3, .35, .35], [1, 1, 1], [.55, .6, .65]] },
  { name: 'SUNSET',  p: [[.5, .5, .5], [.5, .5, .5], [1, .7, .4], [0, .15, .2]] },
  { name: 'UV',      p: [[.45, .25, .7], [.4, .3, .35], [1, 1, 1], [.65, .9, .2]] },
  { name: 'TOXIC',   p: [[.4, .6, .4], [.45, .45, .4], [1.2, 1, .8], [.3, .1, .6]] },
  { name: 'GOLD',    p: [[.6, .5, .3], [.45, .4, .3], [.6, .6, .6], [.05, .1, .25]] },
  { name: 'RAVE',    p: [[.5, .5, .5], [.5, .5, .5], [2, 1, 0], [.5, .2, .25]] },
  { name: 'BLACKLIGHT', p: [[.5, .5, .5], [.5, .5, .5], [1, 1, 1], [.75, .5, .0625]] },
  duo('UV/LIME', [.5, .05, 1], 0, [.55, 1, 0]),
  duo('UV', [.45, .05, 1], .55),
  duo('MAGENTA/CYAN', [1, 0, .7], 0, [0, .85, 1]),
  duo('TECHNO WHITE', [.92, .94, 1], 1),
  duo('TECHNO RED', [1, .03, .02], .25),
  duo('TECHNO ICE', [.55, .8, 1], .6),
  duo('TECHNO AMBER', [1, .45, 0], .3)
];
function duo(name, acc, hiMix, acc2){
  const hi = acc2 || acc.map(v => v + (1 - v) * hiMix);
  return { name, p: [acc.map((v, i) => (v + hi[i]) / 2), acc.map((v, i) => (hi[i] - v) / 2), [1, 1, 1], [.5, .5, .5]] };
}
const FLAVOR_PALS = { psy: [10, 11, 12, 13, 6, 7, 2], techno: [14, 15, 16, 17], peak: [0, 9, 3, 1, 5, 8, 13] };
// ------------------------------------------------------------------ FLAVOR (psy / techno / peak)
const FL = { score: .5, cur: 'techno', lastChange: 0 };
function flavorUpdate(dt){
  const F = audio.F;
  let target;
  if(F.flavorHint === 'psy') target = 1; else if(F.flavorHint === 'techno') target = 0;
  else {
    const sig = x => 1 / (1 + Math.exp(-x));
    target = .5 * sig((F.bpm - 138) / 3) + .35 * clamp((F.offbass - .35) / .4, 0, 1) + .15 * F.acid;
  }
  { const sg = A.CVJ && A.CVJ.on() && A.CVJ.songInfo; if(sg && sg.flavor === 'psy') target = Math.min(1, target + .25); else if(sg && sg.flavor === 'techno') target = Math.max(0, target - .25); }   // song profile: soft flavor bias
  if(!isFinite(FL.score)) FL.score = .5;
  if(isFinite(target)) FL.score += (target - FL.score) * (1 - Math.exp(-dt / 15));
}
// only called at phrase boundaries / drops, so flavors never flip mid-phrase
function chooseFlavor(isDrop){
  if(S.flavor && S.flavor !== 'auto') return (FL.cur = S.flavor);
  { const cd = A.CVJ && A.CVJ.bias(); if(cd && cd.flavor) return (FL.cur = cd.flavor); }   // Claude direction (bias, ttl)
  if(isDrop && Math.random() < .5) return 'peak';
  if(FL.score > .56) FL.cur = 'psy'; else if(FL.score < .44) FL.cur = 'techno';
  else if(FL.cur === 'peak') FL.cur = FL.score >= .5 ? 'psy' : 'techno';
  return FL.cur;
}
const CALM_PALS = [4, 6, 1, 8], HARD_PALS = [0, 2, 3, 9, 1, 7];
const XF_NAMES = ['plain', 'kaleido', 'mirror', 'polar', 'tile', 'swirl', 'fisheye'];
const BLEND_NAMES = ['add', 'screen', 'lighten', 'difference', 'fill-dark', 'modulate'];
const OVERLAY = { WARP: 1, LASERS: 1, SPECTRUM: 1, AEIOU: 1, RIDGES: 1 };
const G = A.GENS; let NG = G.length;          // grows at runtime (Claude VJ hot-adds generators)
const gi = name => G.findIndex(g => g.name === name);

// ------------------------------------------------------------------ settings
const DEFAULTS = { cfgV: 2, scale: 1, autoQ: true, layout: 'span', view: 'full', gain: 1, intensity: 1, flashAmt: 0.35,
  trails: true, roomFx: false, autoPal: true, auto: true, phrase: 32, deviceId: '', visLat: 30, reactor: true, echoBeats: 1, debug: false, flavor: 'auto', show: 'gathering', ember: true, smart: true, journeys: 'rare', cvj: true, voiceForm: true, ai: false, aiEvery: 2, vib: 1, bright: 1 };
let S = Object.assign({}, DEFAULTS);
const SKEY = IS_OUTPUT ? 'aeiou-out' : A.SIM_MODE ? 'aeiou-sim-settings' : 'aeiou-settings';
try {
  const saved = JSON.parse(localStorage.getItem(SKEY) || '{}');
  // settings v2 migration: full resolution by default (RTX 5080) and the external reactor auto-connects
  if(!(saved.cfgV >= 2)){ delete saved.scale; delete saved.reactor; saved.cfgV = 2; }
  Object.assign(S, saved);
} catch(e){}
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch(e){} };
if(IS_OUTPUT){ S.view = Q.get('role') || S.view || 'full'; S.layout = 'span'; }
if(Q.has('reactor')) S.reactor = Q.get('reactor') !== '0';
if(A.SIM_MODE){ S.layout = 'span'; S.view = 'full'; }
if(IS_OUTPUT && !Q.has('debug')) S.debug = false;
let strobeOn = false;          // never persisted: always OFF at start (photosensitivity)

// ------------------------------------------------------------------ core objects
const canvas = $('gl');
let R;
try { R = new A.Renderer(canvas); }
catch(e){ $('err').textContent = String(e.message || e); $('err').style.display = 'block'; throw e; }
const audio = new A.AudioEngine();
audio.visualLatency = S.visLat / 1000;
const reactor = new A.ReactorClient((() => { const u = Q.get('reactor'); return u && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(u) ? u : 'ws://localhost:8766'; })());   // ?reactor= for test replays
audio.reactor = reactor;
reactor.onStatus = s => { const el = $('reactorSt'); if(el) el.textContent = s; };

// ------------------------------------------------------------------ DIRECTOR
// screen coverage per generator (share of the wall that is lit), measured offline -> js/coverage.js
const cov = i => { const g = G[i]; if(!g) return .2; const c = (A.COVER || {})[g.name]; if(c !== undefined) return c;
  return g.strokes || g.monster || g.showpiece || g.physics3d ? .1 : .25; };
// neon version of a dense generator (approved by eye, measured): { m: 1 contour | 2 highlights, c: its coverage }
const neonOf = i => G[i] && (A.NEON || {})[G[i].name];
// hand-made neon twins (generator with neonOf: 'ORIGINAL'): played during the song, the original arrives at the drop
let TWIN = null;
// stage-light beam family (lasers, fans, scanners): an accent, not a constant overlay
const isBeam = i => G[i] && /LASER|FANS?$|BEAM|SCAN|SPOT|STROBEGEO/.test(G[i].name);
const twinOf = i => { if(!TWIN){ TWIN = {}; G.forEach((g, k) => { if(g.neonOf) TWIN[g.neonOf] = k; }); } const t = G[i] && TWIN[G[i].name]; return t === undefined ? -1 : t; };
// coverage the director can get from this generator right now: its neon version when it would not fit the room
const covFit = (i, room) => { if(cov(i) <= room) return cov(i); const t = twinOf(i); if(t >= 0) return Math.min(cov(i), cov(t)); const n = neonOf(i); return n ? Math.min(cov(i), n.c) : cov(i); };
// coverage budget: a slow memory (~40 s) of how much of the room has been lit; drops get a big allowance, the rest of the
// song stays mostly black, and if the room has been bright for a while the allowance shrinks until it has been dark again
const CB = A.CB = { ema: .15,
  room(mood, peak){
    const sinceDrop = performance.now() / 1000 - (CH.lastDropT || -999);
    const T = peak ? .45 : sinceDrop < 20 ? .26 : mood === 'calm' ? .14 : .2;
    return clamp(T + 1.2 * (T - this.ema), .06, .75);
  },
  tick(dt){
    if(!D.A || D.A.cov === undefined) return;
    const c = D.B && D.B.cov !== undefined ? D.A.cov * (1 - D.mix) + D.B.cov * D.mix : D.A.cov;
    this.ema += (c - this.ema) * (1 - Math.exp(-dt / 40));
  } };
// mood: 'calm' | 'mid' | 'hard'
const MOOD_E = { calm: .25, mid: .6, hard: .95 };
// every scene change is reported to the Claude VJ log (operator diagnostics: song time, beat, on a real downbeat?, transition)
function sceneReport(kind, from, to, dur){
  try {
    if(!A.CVJ || !A.CVJ.send) return;
    const nm = c => c ? c.L.map(L => L && G[L.g].name + (L.neon ? '~n' : '') + (L.twinOf !== undefined ? '~twin' : '')).filter(Boolean).join('+') : '';
    const b = audio.lastBeatInt;
    A.CVJ.send({ type: 'plan_event', ev: kind, what: (from ? nm(from) + ' -> ' : '') + nm(to) + (kind === 'fade' ? ' [' + TRANS_NAMES[D.trans] + ' ' + (+dur).toFixed(1) + 's]' : ''),
      pos: +planPos().toFixed(1), beat: b, down: CH.onsetNow ? 'onset' : toDownbeat(b), ph: +(audio.F.beat || 0).toFixed(2), sec: planSec() ? planSec().label : '', why: (CH.log || []).slice(-1)[0] || '' });
  } catch(e){}
}
const D = {
  A: null, B: null, mix: 0, dur: 1, trans: 0,
  hist: [], genHist: [], back: [],
  hold: 0, lastNewBeat: 0, lastNewT: 0, sinceAEIOU: 99,
  qualityHeavyOk: true,
  mood: 'mid',

  makeLayer(g, primary, mood, flavor){
    const gen = G[g];
    const xfw = gen.xf.slice();
    if(!primary){ xfw[3] *= .3; xfw[4] *= .5; }
    if(mood === 'calm'){ xfw[1] *= 1.5; xfw[5] *= 1.5; }
    const sm = S.smart && A.SMART ? i => Math.exp(A.SMART.score(A.SMART.XF[i]) * 2.5) : () => 1;
    const xf = wpick([0, 1, 2, 3, 4, 5, 6], i => (xfw[i] || 0) * sm(i));
    const dn = S.smart && A.SMART ? A.SMART.D.v[3] : .5;
    const xn = xf === 1 ? (dn > .65 ? pick([8, 10, 12, 16]) : dn < .35 ? pick([3, 4, 5, 6]) : pick([5, 6, 6, 8, 8])) : xf === 2 ? rnd(0, 1) : xf === 3 ? pick([1, 2, 2, 3]) :
               xf === 4 ? pick([2, 2, 3, 4]) : xf === 5 ? rnd(1, 4) : xf === 6 ? rnd(1, 3) : 1;
    return {
      g, tex: gen.tex && A.TEX ? A.TEX.pick(S.show, flavor || FL.cur, gen.need) : null,
      pool: gen.strokes && A.STROKES && A.STROKES.ready() ? A.STROKES.pickPool(S.show === 'gathering' ? 'gathering' : (flavor || FL.cur), 12) : null,
      seed: Math.random(), speed: mood === 'calm' ? rnd(.5, .75) : mood === 'hard' ? rnd(.9, 1.15) : rnd(.75, 1),
      xf, xn, xrot0: (xf === 1 || xf >= 4) ? rnd(0, 6.28) : (gen.orient ? 0 : rnd(-.3, .3)), xrotSpd: xf === 1 || xf === 5 ? rnd(-.12, .12) : (gen.orient && xf !== 4 && xf !== 6 ? 0 : rnd(-.03, .03)),
      xzoom: xf === 4 ? rnd(.8, 1.3) : rnd(.85, 1.15), punch: primary ? rnd(.6, 1.2) : rnd(.3, .8),
      route: {
        kick: wpick(['kick', 'bass', 'snare'], k => ({ kick: 6, bass: 2, snare: 1.5 })[k]),
        bass: wpick(['bass', 'lowmid', 'level'], k => ({ bass: 5, lowmid: 2, level: 1.5 })[k]),
        mid: wpick(['mid', 'snare', 'lowmid', 'hat', 'acid'], k => ({ mid: 4, snare: 2, lowmid: 1, hat: 1, acid: flavor === 'psy' ? 5 : .3 })[k]),
        high: wpick(['high', 'hat', 'mid'], k => ({ high: 3, hat: 4, mid: 1 })[k])
      }
    };
  },

  make(mood, forceGen, flavor){
    mood = mood || 'mid';
    if(forceGen === undefined && A.CVJ){ const sg = A.CVJ.takeShowcase(); if(sg >= 0) forceGen = sg; }   // fresh Claude generator gets the next slot
    flavor = flavor || FL.cur;
    const E = MOOD_E[mood];
    let best = null;
    for(let attempt = 0; attempt < 6; attempt++){
      const fit = g => Math.exp(-Math.pow((g.energy - E) / .35, 2));
      // anti-repeat: strong penalty for the last few generators, softer for the rest of the history window
      const recent = i => { const k = this.genHist.lastIndexOf(i); if(k < 0) return 1; const ago = this.genHist.length - k; return ago <= 4 ? .03 : ago <= 10 ? .25 : .6; };
      const brand = i => G[i].name === 'AEIOU' && this.sinceAEIOU > 2 ? 4 : 1;
      const ok = i => R.genOk(i) && (S.show === 'gathering' || !G[i].text) && !G[i].world && (!G[i].tex || (A.TEX && A.TEX.count(S.show) > 0)) && (!G[i].strokes || (A.STROKES && A.STROKES.ready()));
      const GATHER = ['MANDALA', 'RINGS', 'SQUARES', 'RIDGES', 'HEX', 'SPECTRUM', 'WARP', 'YANTRA', 'METATRON', 'GRID', 'RINGMANDALA', 'TORUS', 'RIBBONS', 'FLOWER', 'RADAR'];
      const psyP = i => Math.max(.02, (G[i].flv || {})[flavor] === undefined ? .5 : G[i].flv[flavor]);
      const gatherG = () => Math.random() < .2 && gi('AEIOU') >= 0 && recent(gi('AEIOU')) > .5 ? gi('AEIOU') : wpick(GATHER.map(gi).filter(i => i >= 0 && ok(i)), i => recent(i) + .2);
      const SM = A.SMART, cands0 = [...Array(NG).keys()].filter(i => ok(i) && (this.qualityHeavyOk || G[i].cost < 3));
      // patterns are the priority: neon object drawings are rare accents
      // monster masks: occasional showpieces (never two within the last 8 picks); other neon drawings: rare accents
      const isShow = g => g && (g.monster || g.showpiece);
      const monsterRecent = this.genHist.slice(-8).some(k => isShow(G[k]));
      // total showpiece share stays roughly what 12 monsters had, however many showpieces exist
      const nShow = this._nShow || (this._nShow = Math.max(1, G.filter(isShow).length));
      const showW = Math.log(.22 * Math.min(1, 12 / nShow) + 1e-6);
      const rarity = i => isShow(G[i]) ? (monsterRecent ? Math.log(.002) : showW) : G[i].strokes ? Math.log(.08) : 0;
      // COVERAGE BUDGET: most of the time the room stays mostly black; full-wall patterns are for drops/peaks,
      // and the longer the room has been bright, the sparser the next picks (choice only - colours are never dimmed)
      const psNow = planSec(), peakSec = psNow && /chorus|drop/.test(psNow.label);
      const room = CB.room(mood, this.peakPick) + (peakSec && !this.peakPick ? .1 : 0);   // a chorus gets a little more room; only the real drop gets the full wall
      const beamRecent = audio.lastBeatInt - (this.beamBeat || -999) < 64;
      // beams get an explicit rate: ~12% of scenes as the main layer, ~6% as an overlay, never twice within 16 bars
      const beamMain = !beamRecent && Math.random() < .12, beamOver = !beamRecent && !beamMain && Math.random() < .06;
      const beamW = i => 0;
      const cands = cands0.filter(i => beamMain ? isBeam(i) : !isBeam(i)).length ? cands0.filter(i => beamMain ? isBeam(i) : !isBeam(i)) : cands0;
      const covPen = i => -7 * Math.max(0, covFit(i, room) - room);
      const ps = planSec(), psG = ps && ps.gens ? ps.gens : null, motif = ps ? PLAN.motif[ps.label] : undefined;
      // the song's plan is a strong preference; the chorus look is MEANT to return, so it is exempt from anti-repeat + novelty
      const planB = i => (psG && psG.indexOf(G[i].name) >= 0 ? 1.8 : 0) +
        (motif === i ? 2.4 - .5 * Math.log(recent(i)) + .45 * Math.log1p((this.played || {})[i] || 0) : 0);
      const smartScore = i => planB(i) + SM.score(SM.GEN[G[i].name] || [.5, .5, .5, .5, .5, .5, .5, .5]) + rarity(i) + covPen(i) + beamW(i) - .2 * Math.log1p((this.played || {})[i] || 0) + (this.peakPick ? 1.6 * (G[i].energy - .5) + 2.2 * Math.min(cov(i), .45) : 0) + .35 * Math.log(psyP(i) + .05) + .5 * Math.log(recent(i)) + (mood === 'calm' ? -.6 * Math.abs(G[i].energy - .3) : mood === 'hard' ? -.6 * Math.abs(G[i].energy - .9) : 0) + (A.CVJ && A.CVJ.bias() ? A.CVJ.bias().bias * (G[i].energy - .5) * 1.2 : 0) + (A.CVJ && A.CVJ.on() && A.CVJ.songInfo && A.CVJ.songInfo.energy ? (A.CVJ.songInfo.energy - .5) * (G[i].energy - .5) * .8 : 0);
      let g1;
      if(forceGen !== undefined) g1 = forceGen;
      else if(S.show === 'gathering') g1 = gatherG();
      else if(S.smart){ const pk = SM.pick(cands, smartScore, .55, cands.length); g1 = pk.i; this.lastScore = SM.score(SM.GEN[G[g1].name] || []); }
      else g1 = wpick(cands, i => G[i].prim * fit(G[i]) * recent(i) * psyP(i) * Math.exp(covPen(i) + beamW(i)));
      // a second layer only when there is coverage left after the primary
      const left = room - covFit(g1, room);
      const solo = G[g1].strokes || G[g1].showpiece || G[g1].monster;   // drawings & showpieces are never blended with a 2nd pattern
      const pSec = { calm: .35, mid: .6, hard: .75 }[mood] * (flavor === 'techno' ? .5 : flavor === 'peak' ? 1.15 : 1) * clamp(left / .12, 0, 1);
      let g2 = -1;
      if(!solo && Math.random() < (S.show === 'gathering' ? .3 : pSec)){
        const c = [...Array(NG).keys()].filter(i => i !== g1 && ok(i) && !G[g1].world && (!G[i].text || S.show === 'gathering') && (S.show !== 'gathering' || G[i].style !== 'psy') && G[i].sec > 0 && !(G[i].cost >= 2 && G[g1].cost >= 2) && !(G[i].cost >= 3));
        { const cb = c.filter(i => beamOver ? isBeam(i) : !isBeam(i)); if(cb.length) c.splice(0, c.length, ...cb); }
        if(c.length) g2 = S.smart && S.show !== 'gathering' ? A.SMART.pick(c, i => A.SMART.score(A.SMART.GEN[G[i].name] || []) + .5 * Math.log(G[i].sec + .05) + .5 * Math.log(recent(i)) + .3 * Math.log(psyP(i) + .05) + (G[i].strokes ? Math.log(.12) : 0)  - 7 * Math.max(0, covFit(i, left) - left) - .45 * Math.log1p((this.played || {})[i] || 0), .55, c.length).i : wpick(c, i => G[i].sec * (G[i].strokes ? .12 : 1) * (.3 + fit(G[i])) * recent(i) * psyP(i) * 1 * Math.exp(-7 * Math.max(0, covFit(i, left) - left)));
      }
      const L1 = this.makeLayer(g1, true, mood, flavor);
      const L2 = g2 >= 0 ? this.makeLayer(g2, false, mood, flavor) : null;
      const neonize = (L, budget) => {
        if(this.peakPick || cov(L.g) <= budget) return;
        const t = twinOf(L.g); if(t >= 0 && R.genOk(t)){ L.twinOf = L.g; L.g = t; return; }
        const n = neonOf(L.g); if(n){ L.neon = n.m; L.neonAmt = 1; } };
      neonize(L1, room); if(L2) neonize(L2, Math.max(.04, left));
      const lcov = L => L.neon ? neonOf(L.g).c : cov(L.g);   // a twin layer already carries the twin's own generator
      const ov = g2 >= 0 && OVERLAY[G[g2].name];
      const blend = g2 < 0 ? 0 : ov ? wpick([0, 1, 2, 3, 4, 5], b => [4, 4, 2, .7, .5, .4][b]) : wpick([0, 1, 2, 3, 4, 5], b => [1, 1.5, 1, 2, 2, 2.5][b]);
      const pg = G[g1];
      const combo = {
        L: [L1, L2], blend, amt2: g2 < 0 ? 0 : rnd(.6, 1),
        fb: clamp(pg.fb + rnd(-.12, .12) + (mood === 'calm' ? .1 : 0), 0, .88),
        fbZoom: pg.zoom + rnd(-.004, .008), fbRot: Math.random() < .3 ? rnd(-.006, .006) : 0, fbHue: Math.random() < .5 ? rnd(0, .04) : 0,
        fx: {
          edge: Math.random() < (mood === 'hard' ? .15 : .08) && pg.name !== 'AEIOU' ? rnd(.5, .9) : 0,
          sort: Math.random() < .1 ? rnd(.4, .8) : 0, sortAng: pick([Math.PI / 2, -Math.PI / 2, 0, Math.PI]),
          glitch: rnd(.6, 1), sparkle: rnd(.5, 1), invertOnDrop: Math.random() < .35
        },
        pal: S.smart ? A.SMART.pick([...PALETTES.keys()], i => A.SMART.score(A.SMART.PAL[PALETTES[i].name] || [.5, .5, .5, .5, .5, .5, .5, .5]) + (FLAVOR_PALS[flavor].indexOf(i) >= 0 ? .4 : -.8), .15, 4).i
             : wpick([...PALETTES.keys()], i => FLAVOR_PALS[flavor].indexOf(i) >= 0 ? 4 : ((mood === 'calm' ? CALM_PALS : HARD_PALS).indexOf(i) >= 0 && flavor === 'peak' ? 2 : .05)),
        mood, flavor, show: S.show, score: this.lastScore || 0
      };
      { const cd = A.CVJ && A.CVJ.bias(); if(cd && cd.pal >= 0 && Math.random() < .75) combo.pal = cd.pal; }
      { const ps = planSec(), sig = this.peakPick || (ps && /chorus|drop/.test(ps.label));
        if(SONG.idx >= 0 && SONG.active && Math.random() < (sig ? .6 : .2)) combo.pal = SONG.idx; }   // song colours = signature moments; otherwise varied
      if(S.smart){ const SD = A.SMART.D.v; if(combo.fx.edge) combo.fx.edge *= A.SMART.score(A.SMART.FX.edge) > 0 ? 1 : 0; if(combo.fx.sort) combo.fx.sort *= A.SMART.score(A.SMART.FX.sort) > .2 ? 1 : 0; }
      if(S.show === 'gathering'){ L1.speed *= .6; if(L2) L2.speed *= .6; combo.fx.edge = 0; combo.fx.sort = 0; combo.fx.glitch *= .3; }
      if(flavor === 'techno'){ combo.fx.edge = 0; combo.fx.sort = 0; combo.fbHue = 0; combo.fb = Math.min(combo.fb, .45); }
      if(lcov(L1) > .3 && mood !== 'hard') combo.fb = Math.min(combo.fb, .35);                // trails smear dense patterns into full-wall wash
      combo.cov = clamp(lcov(L1) + (L2 ? .6 * combo.amt2 * lcov(L2) : 0) + .12 * combo.fb, 0, 1);
      const sig = g1 + '-' + g2 + '-' + L1.xf;
      combo.sig = sig;
      best = combo;
      if(this.hist.indexOf(sig) < 0) break;
    }
    { const ps = planSec(); if(best && ps && /chorus|drop/.test(ps.label) && PLAN.motif[ps.label] === undefined) PLAN.motif[ps.label] = best.L[0].g; }   // remember the chorus look
    this.peakPick = false;
    if(best && best.L.some(L => L && isBeam(L.g))) this.beamBeat = audio.lastBeatInt;
    return best;
  },

  describe(c){
    if(!c) return '';
    const l = L => G[L.g].name + (L.neon ? (L.neon === 1 ? '~contour' : '~glow') : '') + (L.twinOf !== undefined ? '(neon twin)' : '') + (L.xf ? '(' + XF_NAMES[L.xf] + (L.xf === 1 ? L.xn : '') + ')' : '');
    return l(c.L[0]) + (c.L[1] ? ' ' + BLEND_NAMES[c.blend] + ' ' + l(c.L[1]) : '') +
      (c.fx.edge ? ' +edge' : '') + (c.fx.sort ? ' +sort' : '') + '  [' + PALETTES[c.pal].name + ']';
  },

  _push(c){
    this.hist.push(c.sig); if(this.hist.length > 12) this.hist.shift();
    this.genHist.push(c.L[0].g); if(c.L[1]) this.genHist.push(c.L[1].g);
    this.played = this.played || {}; this.played[c.L[0].g] = (this.played[c.L[0].g] || 0) + 1; if(c.L[1]) this.played[c.L[1].g] = (this.played[c.L[1].g] || 0) + .5;
    while(this.genHist.length > 16) this.genHist.shift();
    this.sinceAEIOU = (G[c.L[0].g].name === 'AEIOU' || (c.L[1] && G[c.L[1].g].name === 'AEIOU')) ? 0 : this.sinceAEIOU + 1;
    this.lastNewBeat = audio.lastBeatInt; this.lastNewT = performance.now() / 1000;
    if(this.A){ this.back.push(this.A); if(this.back.length > 20) this.back.shift(); }
    setPalette(c.pal, false);
    toast(this.describe(c));
  },
  // drops / kick returns / party slam: HARD CUT on the beat (the only thing allowed to interrupt a transition)
  // Beat-quantised: if we're just past a beat (detection lag) cut now, otherwise wait for the next beat.
  cut(c, now){
    const ph = audio.F ? audio.F.beat : 0, b = audio.lastBeatInt, dn = toDownbeat(b);
    if(now || (dn === 0 && ph < .12) || (dn === 1 && ph > .97)){ this._cutNow(c); return; }
    this.cq = { c, beat: b + (dn || 4) };                 // on the next bar "1"
  },
  _cutNow(c){
    this.cq = null; this.q = null;
    if(!(this.pending && this.pending.opt && this.pending.opt.manual)) this.pending = null;   // a manual pick survives automatic cuts
    this._push(c); setPalette(c.pal, true); this.A = c; this.B = null; this.mix = 0;
    this.lockUntil = audio.lastBeatInt + 4;                 // (fresh scenes are protected by the pressure model)
    sceneReport('cut', null, c); CP.t0 = performance.now() / 1000; CP.p = 0; CP.urgent = false;
  },
  // every other change: queued (never pops), snapped to a downbeat, long + eased, transition chosen from the pair
  fade(c, dur, trans, opt){
    opt = opt || {};
    const manual = !!opt.manual;   // only real operator actions (keys / dropdown) start instantly - never judged by duration
    if(!manual && !opt.force && this.cq) return;                                   // a beat-quantised cut is about to happen
    if(!manual && !opt.force && audio.lastBeatInt < (this.lockUntil || 0)) return; // let a fresh drop scene breathe
    if(this.pending && this.pending.opt && this.pending.opt.manual && !opt.manual) return;   // never overwrite the operator's pick
    if(this.B || this.q){ this.pending = { c, dur, trans, opt }; return; }       // keep only the latest pending change
    if(!manual && !opt.exact) dur = musicalDur(c);
    const b = audio.lastBeatInt;
    this.q = { c, dur: Math.max(.05, dur), trans, opt, startBeat: manual ? b : b + toDownbeat(b) };   // start on a REAL downbeat
  },
  _start(q){
    if(!q.opt.vary) this._push(q.c);
    this.B = q.c; this.mix = 0; this.dur = q.dur;
    this.trans = q.trans === undefined ? (this.nextTrans !== undefined ? this.nextTrans : pickTrans(this.A, q.c)) : q.trans; this.nextTrans = undefined;
    palDur = Math.max(.5, q.dur * .9); setPalette(q.c.pal, false);
    if(!q.opt.vary){ sceneReport('fade', this.A, q.c, q.dur); CP.t0 = performance.now() / 1000; }
  },
  // small musical variation on phrase boundaries - same layers, new flavour
  vary(){
    const src = this.B || this.A;
    if(!src) return;
    const c = structuredClone(src);
    const r = Math.random();
    const L = c.L[0];
    const oldXf = L.xf;
    if(r < .3){ const nl = this.makeLayer(L.g, true, c.mood, c.flavor); L.xf = nl.xf; L.xn = nl.xn; L.xrotSpd = nl.xrotSpd; toast('vary: ' + XF_NAMES[L.xf]); }
    else if(r < .5){ const fp = FLAVOR_PALS[c.flavor || 'peak']; c.pal = fp[(fp.indexOf(c.pal) + 1 + ((Math.random() * (fp.length - 1)) | 0)) % fp.length]; setPalette(c.pal, false); toast('vary: palette ' + PALETTES[c.pal].name); }
    else if(r < .65){ L.route = this.makeLayer(L.g, true, c.mood).route; if(c.L[1]) c.L[1].route = this.makeLayer(c.L[1].g, false, c.mood).route; toast('vary: modulation re-routed'); }
    else if(r < .8){ c.fx.edge = c.fx.edge ? 0 : rnd(.4, .8); toast('vary: outline ' + (c.fx.edge ? 'on' : 'off')); }
    else if(c.L[1]){ c.blend = (c.blend + 1 + ((Math.random() * 5) | 0)) % 6; toast('vary: blend ' + BLEND_NAMES[c.blend]); }
    else { L.xn = L.xf === 1 ? pick([3, 4, 6, 8, 12]) : L.xn; L.seed = Math.random(); toast('vary: reseed'); }
    const fam = x => (x === 1 || x === 2 || x === 3) ? x : 0;
    const tr = L.xf !== oldXf || L.xn !== src.L[0].xn ? (fam(L.xf) && fam(L.xf) === fam(oldXf) ? 7 : 4) : (L.seed !== src.L[0].seed ? 4 : 0);
    this.fade(c, (1 + Math.round(Math.random())) * 4 * beatSec(), tr, { vary: true, exact: true });
  },
  // DROP BLOOM: the neon version of the current scene opens up into its full wild version (same scene, no cut)
  startBloom(){
    const c = this.A; if(!c) return false;
    if(c.L.some(L => L && L.twinOf !== undefined)){            // twin -> original: a fast liquid morph on the drop
      const full = L => L && Object.assign({}, L, L.twinOf !== undefined ? { g: L.twinOf, twinOf: undefined } : {}, { neon: 0, neonAmt: 1 });
      const c2 = Object.assign({}, c, { L: c.L.map(full) });
      c2.cov = clamp(cov(c2.L[0].g) + (c2.L[1] ? .6 * c2.amt2 * cov(c2.L[1].g) : 0) + .12 * c2.fb, 0, 1);
      this.fade(c2, clamp(beatSec() * 1, .3, 1.2), 4, { force: true, exact: true });
      if(this.q && this.q.c === c2) this.q.startBeat = audio.lastBeatInt;   // start on this beat, not the next bar
      this.lockUntil = audio.lastBeatInt + 16;
      return true;
    }
    this.bloomS = { c, t0: performance.now() / 1000, dur: clamp(beatSec() * 1, .3, 1.2) };
    c.cov = clamp(cov(c.L[0].g) + (c.L[1] ? .6 * c.amt2 * cov(c.L[1].g) : 0) + .12 * c.fb, 0, 1);
    this.lockUntil = audio.lastBeatInt + 16;          // let the bloomed scene breathe like any drop scene
    return true;
  },
  _bloomTick(){
    const b = this.bloomS; if(!b) return;
    if(this.A !== b.c || this.B){ this.bloomS = null; return; }
    const k = clamp((performance.now() / 1000 - b.t0) / b.dur, 0, 1), e = k * k * k * (k * (k * 6 - 15) + 10);
    for(const L of b.c.L) if(L && L.neon) L.neonAmt = 1 - e;
    if(k >= 1){ for(const L of b.c.L) if(L){ L.neon = 0; L.neonAmt = 1; } this.bloomS = null; }
  },
  update(dt){
    this._bloomTick();
    { const b = audio.lastBeatInt;                                  // safety: no beat-based lock may point absurdly far ahead
      if((this.lockUntil || 0) > b + 64) this.lockUntil = b + 16;
      if((this.hold || 0) > b + 256) this.hold = b;
      for(const k of ['lastMedium', 'lastSmall', 'lastAny', 'lastKickRet']) if((CH[k] || 0) > b) CH[k] = b - 16;
      for(const k of ['lastAny', 'lastVaryFallback']) if(b - (CH[k] || 0) > 512) CH[k] = b;   // counter jumped on sync: not 'a thousand bars without change'
      if((this.beamBeat || 0) > b) this.beamBeat = -999;
      if((SONG.dropUntil || 0) > b + 64) SONG.dropUntil = b; }
    if(this.cq && audio.lastBeatInt >= this.cq.beat){ this._cutNow(this.cq.c); return; }
    if(this.cq) return;                                     // a beat-quantised cut is pending: don't start fades meanwhile
    if(this.pending && this.pending.opt && this.pending.opt.manual && !this.B && !this.q){ const p = this.pending; this.pending = null; this.fade(p.c, p.dur, p.trans, p.opt); }
    if(this.q && audio.lastBeatInt >= this.q.startBeat){ const q = this.q; this.q = null; this._start(q); }
    if(this.B){
      this.mix += dt / this.dur;
      if(this.mix >= 1){
        this.A = this.B; this.B = null; this.mix = 0;
        if(this.pending){ const p = this.pending; this.pending = null; this.fade(p.c, p.dur, p.trans, p.opt); }
      }
    }
  }
};

let palIdx = 0, palFrom = PALETTES[0].p, palMix = 1, palDur = 2.5;
const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };   // smootherstep
function setPalette(i, instant){
  palFrom = instant ? PALETTES[i].p : currentPalette();
  palIdx = i; palMix = instant ? 1 : 0;
}
function currentPalette(){
  const t = ease(palMix), to = PALETTES[palIdx].p;
  return [0, 1, 2, 3].map(k => [0, 1, 2].map(c => lerp(palFrom[k][c], to[k][c], t)));
}

// ------------------------------------------------------------------ show state
let voiceSwell = 0, vfAmt = 0, vfR = [.2, .1], vfTilt = 0;
let mtLvl = .8, mt = 0, flash = 0, flashCol = [1, 1, 1], master = 1, blackout = false, seq = 0, calm = 0, invertPulse = 0;
let midiMaster = 1, midiFb = 1, midiAmt2 = 1, midiGlitch = 1, midiEdge = -1, midiHue = 0;
let lastState = null;
const beatSec = () => 60 / audio.bpm;
// the music's REAL bar grid (reactor downbeat tracking); falls back to the beat counter without it
const mod = (a, n) => ((a % n) + n) % n;
const gridOk = () => audio.F && audio.F.downAnchor !== undefined;   // the held grid (audio.js) - never an arbitrary count
const toDownbeat = b => gridOk() ? mod(audio.F.downAnchor - b, 4) : mod(-b, 4);            // 0 = b is a downbeat
const barOf = b => Math.floor(mod(b - (gridOk() && audio.F.phraseAnchor !== undefined ? audio.F.phraseAnchor : 0), 32) / 4);

function handleEvents(){
  const F = audio.F;
  for(const ev of F.events){
    if(ev === 'beat'){
      const b = audio.lastBeatInt;
      if(SHOW.countAt >= 0){
        const left = SHOW.countAt - b;
        if(left <= 0) startParty('countdown'); else if(left <= 4) toast('PARTY IN ' + left);
      }
      // CONDUCTOR cues (Claude plans, we execute on the beat): next_phrase / after_bars:N on a downbeat
      if(S.auto && b >= D.hold && toDownbeat(b) === 0 && A.CVJ){
        const cc = A.CVJ.dueCue(b, S.phrase);
        if(cc){ D.fade(cc, beatSec() * 8, cc._cueTrans, { exact: false }); CH.lastNew = b; CH.lastVaryFallback = b; CH.lastAny = b; }
      }
      // FALLBACK when the music doesn't change: vary on every phrase, and move to a NEW combo
      // (smooth fade, on the phrase boundary) if nothing has changed the picture for 2 phrases.
      if(false && S.auto && b >= D.hold && toDownbeat(b) === 0 && barOf(b) % (S.phrase / 4) === 0 && b - CH.lastVaryFallback >= S.phrase - 2){   // replaced by scene staleness (pressure model)   // on the music's REAL phrase start
        CH.lastVaryFallback = b;
        const quietFor = b - Math.max(CH.lastAny, CH.lastNew || 0);
        if(quietFor >= S.phrase * 2 && !(A.CVJ && A.CVJ.holding())){
          CH.lastNew = b;
          const fl = (D.B || D.A || {}).flavor || FL.cur, mood = audio.F.breakdown ? 'calm' : (audio.F.energy > .55 ? 'hard' : 'mid');
          D.fade(D.make(mood, undefined, fl), beatSec() * (fl === 'psy' ? 8 : 4));
          CH.note('evolve: new combo (' + Math.round(quietFor / 4) + ' bars without a change)');
        } else if(b - CH.lastAny >= S.phrase){ D.vary(); CH.note('evolve: variation'); }
      }
      if(S.autoPal && b % 16 === 8 && !(D.A && D.A.mood === 'calm')) { /* palette stays tied to combo; gentle drift */ }
    } else if(ev === 'kick'){
      flash = Math.max(flash, S.flashAmt * 0.05 * F.kick * (1 - calm * .7));   // tiny coloured lift only
      flashCol = SONG.active && SONG.acc.length ? SONG.acc[(audio.lastBeatInt >> 2) % SONG.acc.length].slice() : currentPalette()[0].slice();
    } else if(ev === 'drop'){
      if(S.show === 'gathering'){ if(SHOW.armDrop){ startParty('drop'); } else if(S.auto){ D.fade(D.make('mid'), beatSec() * 4); } }
      else triggerDrop(true);
    } else if(ev === 'breakdown'){
      planConfirm('breakdown');
      CH.kickAway = true; CH.tension = true; DR.armed = true;
      const riser = audio.reactor && audio.reactor.latest && audio.reactor.latest.state === 'build';
      if(S.auto && audio.lastBeatInt >= D.hold && !riser){
        const cb = A.CVJ && A.CVJ.take('next_breakdown', 'calm');
        D.fade(cb || D.make('calm', undefined, FL.cur === 'peak' ? chooseFlavor(false) : FL.cur), beatSec() * (FL.cur === 'psy' ? 16 : 8), cb && cb._cueTrans !== undefined ? cb._cueTrans : 1);
      }
      toast('BREAKDOWN');
    } else if(ev === 'return'){
      if(!blackout) master = 1;                       // punch back in
      const qd = F.lastQuietDur || 0;
      if(qd > .4 && qd <= 2.5){ CH.tension = true; DR.armed = true; }          // a short stop-time before a drop: the next drop may slam
      if(S.show === 'gathering'){ if(S.auto && qd > 2.5) D.cut(D.make('mid')); }
      else if(qd > 2.5 && S.auto){
        // music back after a real pause = ONE beat-locked slam into a new scene; it holds 4 bars,
        // and the drop / kick-return / track-change detections that follow for the same moment are absorbed
        onsetHit('music back after a pause', true);               // the music's first hit IS the moment: slam now, it becomes bar 1
        CH.tension = false; CH.kickAway = false;          // this slam consumed the pause's tension
        CH.lastMedium = audio.lastBeatInt; CH.lastKickRet = audio.lastBeatInt; CH.lastAny = audio.lastBeatInt;
        CH.note('music back: new scene');
      }
      else if(S.auto) triggerDrop(true);                // pre-drop stop-time -> explode out of the dark
    } else if(ev === 'change'){
      onChange(audio.lastChange);
    } else if(ev === 'reactor-on'){ toast('External reactor: LIVE'); }
    else if(ev === 'reactor-off'){ if(S.reactor) toast('Reactor silent - using in-browser analysis'); }
  }
}

// ------------------------------------------------------------------ JOURNEYS (3D world generators, tagged world:true, e.g. js/worlds.js)
// Patterns are main; journeys are rare special moments: never layer 2, <= ~10% screen time, one per ~8-10 min,
// 1-3 phrases long, at fitting moments (breakdown -> build, the occasional big drop, a psy track change), then back.
const W = { active: false, until: 0, last: -1e9, worldSec: 0, t0: performance.now() / 1000, reason: '' };
const worldGens = () => G.map((g, i) => g.world ? i : -1).filter(i => i >= 0 && R.genOk(i));
function worldUpdate(dt){
  if(W.active){ W.worldSec += dt; if(audio.lastBeatInt >= W.until){ W.active = false; D.fade(D.make((D.A || {}).mood || 'mid'), beatSec() * 16, 4); CH.note('journey: back to patterns'); } }
}
function maybeWorld(reason, force){
  const ws = worldGens();
  if(!ws.length || W.active || S.show !== 'party' && !force) return false;
  const mode = S.journeys || 'rare';
  if(!force){
    if(mode === 'off') return false;
    const now = performance.now() / 1000, gap = mode === 'more' ? 240 : 540, share = mode === 'more' ? .2 : .1;
    if(now - W.last < gap || W.worldSec / Math.max(60, now - W.t0) > share) return false;
    if(Math.random() > (mode === 'more' ? .8 : .5)) return false;
  }
  const pk = A.SMART.pick(ws, i => A.SMART.score(A.SMART.GEN[G[i].name] || [.5, .5, .5, .5, .5, .5, .5, .5]) + Math.random() * .3, .2, 4);
  const c = D.make(reason === 'drop' ? 'hard' : 'mid', pk.i, (D.B || D.A || {}).flavor);
  c.L[1] = null; c.amt2 = 0;
  if(reason === 'drop') D.cut(c); else D.fade(c, beatSec() * 8, 4, { exact: true });
  W.active = true; W.last = performance.now() / 1000; W.reason = reason; MOM.t.journey = W.last;
  W.until = audio.lastBeatInt + S.phrase * (1 + Math.floor(Math.random() * 3)) + 8;
  CH.note('journey: ' + G[pk.i].name + ' (' + reason + ')');
  return true;
}
// ------------------------------------------------------------------ TRANSITIONS
// 0 soft OKLab crossfade, 1 wide noise dissolve, 2 iris, 3 luma reveal, 4 liquid morph, 5 feedback melt, 6 dip through dark, 7 symmetry morph
const TRANS_NAMES = ['crossfade', 'dissolve', 'iris', 'luma', 'liquid', 'melt', 'dip', 'symmetry'];
function musicalDur(c){
  const fl = S.show === 'gathering' ? 'gathering' : (c.flavor || 'peak');
  const bars = fl === 'gathering' ? 6 + Math.round(Math.random() * 4) : fl === 'psy' ? 2 + Math.round(Math.random() * 2) : 1 + Math.round(Math.random());   // felt on the bar, still smooth
  return bars * 4 * beatSec();
}
function pickTrans(A, B){
  if(!A || !B) return 0;
  const fam = x => (x === 1 || x === 2 || x === 3) ? x : 0;
  const ga = G[A.L[0].g], gb = G[B.L[0].g];
  const symOK = fam(A.L[0].xf) && fam(A.L[0].xf) === fam(B.L[0].xf);
  const dE = Math.abs(ga.energy - gb.energy), busy = x => (x.style === 'psy' ? .7 : .4) + (x.cost - 1) * .1;
  if(symOK && Math.random() < .7) return 7;
  if(B.mood === 'calm' && (dE > .35 || Math.abs(busy(ga) - busy(gb)) > .25)) return 6;   // dip-through-dark only into a calm breakdown
  const fl = S.show === 'gathering' ? 'gathering' : (B.flavor || 'peak');
  const W = { psy: [1, 0, 0, 0, 6, 3, .2, 0], techno: [3, .5, 0, 0, 3, 0, .2, 0], gathering: [2, 0, 0, 0, 5, 3, .2, 0], peak: [2, .3, 0, 0, 5, 1, .2, 0] }[fl];   // smooth types only (liquid morph, OKLab crossfade, melt)   // dip-to-dark rare (reads as random blackouts)
  return wpick([0, 1, 2, 3, 4, 5, 6, 7], i => W[i] * (ga.style === gb.style || i !== 4 ? 1 : .5));
}
// symmetry morph: both scenes' transforms glide through the same N / rotation (fractional kaleido N is blended in the shader)
function symMorph(Ls, m){
  if(m < 0 || !Ls[0] || !Ls[2]) return Ls;
  const a = Ls[0], b = Ls[2], xn = a.xn + (b.xn - a.xn) * m, xr = a.xrot + (b.xrot - a.xrot) * m;
  const fix = L => L && Object.assign({}, L, { xn: L.xf === 1 ? xn : L.xn, xrot: xr });
  return [fix(a), Ls[1], fix(b), Ls[3]];
}
// ------------------------------------------------------------------ ROOM-SPACE travelling effects (need the mapping room model)
const ROOM_MODES = ['SWEEP', 'ORBS', 'CORNER', 'ANAMORPH', 'SWARM'];
const RS = { mode: -1, amt: 0, tgt: 0, dir: 1, n: 1, seed: .3, until: -1, why: '' };
function roomPick(kind){
  const fl = (D.B || D.A || {}).flavor || FL.cur;
  const bias = { techno: { SWEEP: .5, CORNER: .4 }, psy: { ORBS: .5, SWARM: .5 }, peak: { ANAMORPH: .5, ORBS: .3 } }[fl] || {};
  const allowed = kind === 'build' ? ['SWEEP', 'ORBS', 'CORNER'] : kind === 'drop' ? ['ORBS', 'SWARM', 'ANAMORPH', 'SWEEP'] : ROOM_MODES;
  // full-screen particle effects (SWARM / ORBS) are rare treats
  const busy = n => (n === 'SWARM' || n === 'ORBS') ? -1.2 : 0;
  const pk = A.SMART.pick(allowed.map(n => ROOM_MODES.indexOf(n)), i => (S.smart ? A.SMART.score(A.SMART.ROOM[ROOM_MODES[i]]) : 0) + (bias[ROOM_MODES[i]] || 0) + busy(ROOM_MODES[i]) + Math.random() * .2 - (i === RS.mode ? .3 : 0), .15, 4);
  return pk.i;
}
function roomStart(kind, beats){
  MOM.pendingRoom = true;
  const nm = roomPick(kind);
  if(RS.amt > .05 && nm !== RS.mode && kind !== 'drop'){ RS.next = { kind, beats }; RS.tgt = 0; return; }
  RS.next = null; RS.mode = nm; RS.seed = Math.random(); RS.why = kind;
  MOM.t['room_' + ROOM_MODES[nm].toLowerCase()] = performance.now() / 1000;
  RS.n = kind === 'drop' ? 3 + (Math.random() < .5 ? 1 : 0) : 1;
  RS.tgt = kind === 'drop' ? 1 : kind === 'build' ? .5 : .8;
  RS.until = audio.lastBeatInt + (beats || 32);
}
function roomUpdate(dt, F){
  const b = audio.lastBeatInt;
  if(S.show === 'gathering'){ if(RS.why === 'gathering' || RS.why === ''){ RS.tgt = 0; } }   // no particle layer while people gather
  else {
    if(RS.why === 'gathering'){ RS.tgt = 0; RS.why = ''; }
    if(F.build > .3 && RS.why !== 'build' && RS.why !== 'drop' && !RS.buildSkip){ RS.buildSkip = Math.random() > .25; if(!RS.buildSkip) roomStart('build', 64); if(S.auto && F.breakdown && performance.now() / 1000 - audio.breakdownAt > 20) maybeWorld('breakdown into build'); }
    if(F.build < .05) RS.buildSkip = false;                // next build gets a fresh 25% chance
    if(RS.why === 'build') RS.tgt = .35 + .65 * F.build;
    if(b >= RS.until && RS.why !== 'build') RS.tgt = 0;
    if(RS.why === 'build' && F.build < .05 && !F.breakdown) RS.tgt = 0;
  }
  if(RS.nextMode && RS.amt < .02){ const n = RS.nextMode; RS.nextMode = null; roomStartMode(n.m, n.beats); }
  if(RS.next && RS.amt < .02){ const n = RS.next; RS.next = null; RS.amt = 0; roomStart(n.kind, n.beats); }
  RS.amt += (RS.tgt - RS.amt) * (1 - Math.exp(-dt / (RS.tgt > RS.amt ? (RS.why === 'drop' ? .08 : 1.5) : 1.5)));
}
const SONG = { idx: -1, active: false, members: {}, cols: {}, acc: [], accP: null, live: null, target: null, section: 'main', dropUntil: -1, snap: false };
const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h)); return m ? [0, 2, 4].map(k => parseInt(m[1].slice(k, k + 2), 16) / 255) : null; };
// fit colours into the cosine palette form: exact for 3 colours, least squares (first harmonic) for more
function fitPal(cols){
  const n = cols.length, a = [], b = [], d = [];
  for(let ch = 0; ch < 3; ch++){
    let mean = 0, re = 0, im = 0;
    cols.forEach((c, k) => { const tt = k / n; mean += c[ch] / n; re += c[ch] * Math.cos(6.2831853 * tt) * 2 / n; im += c[ch] * Math.sin(6.2831853 * tt) * 2 / n; });
    a.push(mean); b.push(Math.hypot(re, im)); d.push(Math.atan2(-im, re) / 6.2831853);
  }
  return [a, b, [1, 1, 1], d];
}
function hueRot(c, ang){                    // rotate a colour around the grey axis (keeps saturation)
  const k = .57735, ca = Math.cos(ang), sa = Math.sin(ang), dt = k * (c[0] + c[1] + c[2]);
  const cr = [k * (c[2] - c[1]), k * (c[0] - c[2]), k * (c[1] - c[0])];
  return c.map((v, i) => clamp(v * ca + cr[i] * sa + k * dt * (1 - ca), 0, 1));
}
function songSet(hexes, fam){
  const base = (hexes || []).map(hexRgb).filter(Boolean);
  const sec = n => { const c = fam && Array.isArray(fam[n]) ? fam[n].map(hexRgb).filter(Boolean) : []; return c.length >= 2 ? c : null; };
  const main = sec('main') || (base.length >= 2 ? base.slice(0, 3) : null);
  if(!main){ SONG.active = false; return -1; }
  SONG.cols = { main, build: sec('build') || main, drop: sec('drop') || main, breakdown: sec('breakdown') || main };
  SONG.acc = (fam && Array.isArray(fam.accents) ? fam.accents.map(hexRgb).filter(Boolean) : []).slice(0, 3);
  if(!SONG.acc.length) SONG.acc = base.slice(3, 4).length ? base.slice(3, 4) : [main[0]];
  SONG.accP = fitPal(SONG.acc.length >= 2 ? SONG.acc.concat([main[0]]) : [SONG.acc[0], main[0], main[1]]);
  // static members (for cues naming a specific section palette)
  for(const n of ['main', 'build', 'drop', 'breakdown']){
    const name = 'SONG_' + n.toUpperCase(), pal = { name, song: true, p: fitPal(SONG.cols[n]) };
    const i = PALETTES.findIndex(p => p.name === name);
    if(i < 0){ PALETTES.push(pal); SONG.members[n] = PALETTES.length - 1; } else { PALETTES[i] = pal; SONG.members[n] = i; }
  }
  const live = { name: 'SONG', song: true, p: fitPal(SONG.cols.main) };
  if(SONG.idx < 0){ PALETTES.push(live); SONG.idx = PALETTES.length - 1; } else PALETTES[SONG.idx].p = live.p;
  SONG.live = PALETTES[SONG.idx].p.map(r => r.slice()); SONG.active = true; SONG.section = 'main';
  const cur = D.B || D.A;
  if(cur){ cur.pal = SONG.idx; setPalette(SONG.idx, false); }     // glide the running scene into the new song
  return SONG.idx;
}
// per frame: section member + per-phrase variation -> smooth glide of the live 'SONG' palette
function songVariant(sec, ph){
  let cols = SONG.cols[sec].slice(0, 3);
  while(cols.length < 3) cols.push(cols[cols.length - 1]);
  const r = ((ph % 3) + 3) % 3; cols = cols.slice(r).concat(cols.slice(0, r));          // rotate colour roles
  if(ph % 2 === 1 && SONG.acc.length) cols[2] = SONG.acc[(ph >> 1) % SONG.acc.length];  // accent as the third colour
  const drift = .05 * Math.sin(ph * 1.7);                                                 // small hue drift
  return cols.map(c => hueRot(c, drift));
}
function songUpdate(dt, F){
  if(!SONG.active || SONG.idx < 0) return;
  const b = audio.lastBeatInt, ph = Math.floor(b / S.phrase);
  const ps = planSec(), pl = ps ? ({ chorus: 'drop', drop: 'drop', build: 'build', prechorus: 'build', breakdown: 'breakdown', bridge: 'breakdown', outro: 'breakdown' })[ps.label] : null;
  let sec = b < SONG.dropUntil ? 'drop' : pl ? pl : (F.breakdown || calm > .5) ? 'breakdown' : 'main';
  let cols = songVariant(sec, ph);
  if(sec === 'main' && F.build > .3){                                  // glide towards the build colours as the build rises
    const w = clamp((F.build - .3) / .5, 0, 1), bc = songVariant('build', ph);
    cols = cols.map((c, i) => c.map((v, k) => v + (bc[i][k] - v) * w));
    if(w > .5) sec = 'build';
  }
  SONG.section = sec;
  const tgt = fitPal(cols), L = SONG.live, k = SONG.snap ? 1 : 1 - Math.exp(-dt / 1.6);
  SONG.snap = false;
  for(let r = 0; r < 4; r++) for(let c = 0; c < 3; c++) L[r][c] += (tgt[r][c] - L[r][c]) * k;
  PALETTES[SONG.idx].p = L;
}
// ------------------------------------------------------------------ MOMENTS (special room moments, cueable by the Claude conductor)
const MOM = { t: {}, pendingRoom: false };
const MOM_SPACING = { monster_face: 360, journey: 300, room_swarm: 180, room_orbs: 180 };      // minimum seconds between uses
function roomStartMode(m, beats){
  if(RS.amt > .05 && RS.mode !== m){ RS.nextMode = { m, beats }; RS.tgt = 0; return; }
  RS.next = null; RS.mode = m; RS.seed = Math.random(); RS.why = 'claude'; RS.n = ROOM_MODES[m] === 'ORBS' ? 3 : 1;
  RS.tgt = .85; RS.until = audio.lastBeatInt + (beats || 32);
  MOM.t['room_' + ROOM_MODES[m].toLowerCase()] = performance.now() / 1000;
}
function momentsAvailable(){
  const out = [], SF = A.SHAPEFX;
  const hasShapes = A.mapping && A.mapping.data && A.mapping.data.outputs && A.mapping.data.outputs.some(o => o.shapes && o.shapes.length);
  if(SF && SF.monsterToggle && SF.SD && SF.SD.lastSt && hasShapes) out.push('monster_face');
  if(SF && SF.startStream && SF.SD && SF.SD.lastSt) out.push('shape_stream');
  if(S.roomFx) out.push('room_sweep', 'room_corner', 'room_orbs', 'room_swarm');   // room overlays only when Room FX is on
  if(worldGens().length && (S.journeys || 'rare') !== 'off') out.push('journey');
  return out;
}
function momentsLast(){
  const now = performance.now() / 1000, o = {};
  const SF = A.SHAPEFX; if(SF && SF.SD && SF.SD.lastMonsterT !== undefined) MOM.t.monster_face = Math.max(MOM.t.monster_face || -1e9, SF.SD.lastMonsterT);
  for(const k in MOM.t) if(MOM.t[k] > -1e8) o[k] = Math.round(now - MOM.t[k]);
  return o;
}
// a Claude-cued moment may bypass the random-chance gates but never the minimum spacing or the user's settings
function triggerMoment(name, bars){
  const now = performance.now() / 1000;
  if(momentsAvailable().indexOf(name) < 0) return { ok: false, reason: name + ' not available now' };
  if(S.show !== 'party' && (name === 'journey' || name === 'monster_face')) return { ok: false, reason: 'not in gathering mode' };
  momentsLast();
  const gap = MOM_SPACING[name], last = MOM.t[name];
  if(gap && last !== undefined && now - last < gap) return { ok: false, reason: name + ' used ' + Math.round(now - last) + ' s ago (min ' + gap + ' s)' };
  const beats = Math.max(4, Math.min(256, (+bars || 8) * 4));
  if(name === 'monster_face'){
    const SF = A.SHAPEFX; if(SF.SD.monster) return { ok: false, reason: 'monster face already on' };
    const on = SF.monsterToggle(); if(!on) return { ok: false, reason: 'monster face did not start' };
    MOM.t.monster_face = now; toast('MONSTER FACE (Claude)'); return { ok: true, reason: 'monster face on' };
  }
  if(name === 'shape_stream'){ const s = A.SHAPEFX.startStream(undefined, undefined, beats); MOM.t.shape_stream = now; return { ok: !!s, reason: s ? 'stream for ' + beats + ' beats' : 'stream did not start' }; }
  if(name.startsWith('room_')){
    const m = ROOM_MODES.indexOf(name.slice(5).toUpperCase()); if(m < 0) return { ok: false, reason: 'unknown room moment' };
    roomStartMode(m, beats); return { ok: true, reason: ROOM_MODES[m] + ' for ' + beats + ' beats' };
  }
  if(name === 'journey'){
    if(W.active) return { ok: false, reason: 'journey already running' };
    const ok = maybeWorld('claude cue', true); return { ok, reason: ok ? 'journey started' : 'journey did not start' };
  }
  return { ok: false, reason: 'unknown moment' };
}
// ------------------------------------------------------------------ SHOW MODE (gathering intro <-> party)
// Gathering: atmospheric, slower, AEIOU typography allowed. Party: full director, NEVER any text.
const SHOW = { countAt: -1, armDrop: false };
function setShowUi(){
  const el = $('showSt'); if(el) el.textContent = S.show === 'gathering' ? (SHOW.countAt >= 0 ? 'GATHERING - countdown running' : SHOW.armDrop ? 'GATHERING - party on next drop' : 'GATHERING (intro, text allowed)') : 'PARTY (no text)';
  document.body.classList.toggle('gathering', S.show === 'gathering');
}
function armCountdown(){
  if(S.show === 'party') return;
  const b = audio.lastBeatInt;
  SHOW.countAt = (Math.floor(b / 4) + 2) * 4;        // the "1" of the bar after next
  toast('PARTY IN ' + (SHOW.countAt - b)); setShowUi();
}
function startParty(why){
  SHOW.countAt = -1; SHOW.armDrop = false;
  S.show = 'party'; save();
  D.back = D.back.filter(c => !c.L.some(L => L && G[L.g].text));
  triggerDrop(why !== 'drop');
  if(A.AI){ A.AI.phase('party'); }
  if(why === 'drop') { D.peakPick = true; const c = D.make('hard', undefined, chooseFlavor(true)); D.cut(c); }
  toast('PARTY!'); setShowUi();
}
function toGathering(){
  SHOW.countAt = -1; SHOW.armDrop = false;
  S.show = 'gathering'; save();
  if(A.AI) A.AI.phase('gathering');
  D.fade(D.make('mid'), beatSec() * 4); setShowUi(); toast('GATHERING mode');
}
// ------------------------------------------------------------------ MUSICAL CHANGES -> director responses
const CH = {
  lastAny: 0, lastMedium: -99, lastSmall: -99, lastVaryFallback: 0, log: [],
  note(txt){ this.log.push(txt); if(this.log.length > 4) this.log.shift(); toast(txt); }
};
function onChange(c){
  if(!c) return;
  if(c.kind === 'lift'){ if(S.show === 'party' && S.auto && !W.active) triggerLift(); CH.lastAny = audio.lastBeatInt; return; }
  if(A.CVJ && A.CVJ.holding() && !/kick_return|kick_in|track_change/.test(c.kind)){ CH.lastAny = audio.lastBeatInt; return; }   // Claude: hold back until the drop
  if(W.active && c.kind !== 'track_change' && c.kind !== 'kick_return'){ CH.lastAny = audio.lastBeatInt; return; }   // let the journey play
  if(c.kind === 'track_change' && S.auto && ((D.B || D.A || {}).flavor === 'psy') && maybeWorld('track change')){ CH.lastAny = audio.lastBeatInt; return; }
  if(S.show === 'gathering' && !/track_change|timbre|bass/.test(c.kind)){ CH.lastAny = audio.lastBeatInt; return; }
  const b = audio.lastBeatInt, F = audio.F;
  CH.lastAny = b;
  const label = c.kind + ' ' + c.mag.toFixed(1) + (c.src === 'reactor' ? ' (reactor)' : '');
  if(!S.auto || b < D.hold){ CH.note('change: ' + label + ' (manual hold)'); return; }
  // every musical change adds pressure in proportion to its size; the pressure model decides what (if anything) happens
  const size = clamp((c.mag - 1) / 4, 0, .6);
  if(c.kind === 'kick_out'){ DR.armed = true; if(!CH.kickAway){ CH.kickAway = true; CH.kickAwayT = performance.now() / 1000; } cpAdd(size * .5, label); }
  else if(c.kind === 'kick_return' || c.kind === 'kick_in'){
    const away = CH.kickAway ? performance.now() / 1000 - (CH.kickAwayT || 0) : 0; CH.kickAway = false;
    cpAdd(size * .5 + clamp(away / 12, 0, .45), label);                       // the longer it was gone, the bigger its return
  }
  else if(c.kind === 'track_change') cpAdd(.9, label);
  else cpAdd(size * .5, label);
  if(A.mapping && A.mapping.onChange) A.mapping.onChange(c);
  RS.dir = -RS.dir;
  if(/timbre|bass|track/.test(c.kind) && c.mag >= 2.2 && RS.amt < .1 && Math.random() < .08) roomStart('change', 32);
  CH.note('change: ' + label);
}

// ------------------------------------------------------------------ SONG SCORE
// Claude's per-song plan (sections from the lyrics/timing + per-section intent). The DIRECTOR executes it on the music's
// real grid: a section boundary becomes a musical-change event (strength = how much the music shifts), landing on a real
// downbeat (snapped to the phrase); pattern/palette choice is biased toward the section's intent and the chorus motif.
const PLAN = { id: null, secs: null, pos0: 0, t0: 0, playing: false, cur: -1, pend: -1, fireBeat: -1, motif: {} };
const planPos = () => PLAN.pos0 + (PLAN.playing ? performance.now() / 1000 - PLAN.t0 : 0);
const planSec = () => PLAN.secs && PLAN.cur >= 0 ? PLAN.secs[PLAN.cur] : null;
function planTick(){
  if(!PLAN.secs || !PLAN.playing || S.show !== 'party') return;
  const pos = planPos(), b = audio.lastBeatInt, bs = beatSec();
  const find = () => PLAN.secs.findIndex(x => pos >= x.start && pos < x.end);
  if(PLAN.cur < 0 || pos < PLAN.secs[PLAN.cur].start - 25 || pos > PLAN.secs[PLAN.cur].end + 25){ PLAN.cur = find(); PLAN.pend = -1; return; }   // (re)sync only on a real skip/seek - never undo what the music confirmed
  let ni = PLAN.cur + 1;
  // an unconfirmed instrumental section never blocks the next VOCAL section (lyric timing is reliable): skip over it
  while(PLAN.secs[ni + 1] && /^(drop|build|breakdown)$/.test(PLAN.secs[ni].label) && pos >= PLAN.secs[ni + 1].start - bs * 6) ni++;
  const nx = PLAN.secs[ni];
  if(!nx) return;
  // build-ups by the MUSIC: a real build starting near a planned build moves the plan there
  if(F_build_prev < .35 && audio.F.build >= .35){ planConfirm('build'); CH.buildSince = performance.now() / 1000; }
  F_build_prev = audio.F.build;
  // drops / builds / breakdowns have no lyrics, so their planned times are guesses: they happen when the reactor hears them
  // (planConfirm), the planned time is only a window - fallback if nothing was heard 20 s after it
  const INSTR = /^(drop|build|breakdown)$/;
  if(INSTR.test(nx.label) && pos < nx.start + 20) return;
  if(PLAN.pend !== ni && pos >= nx.start - bs * 6){
    // the section lands on the NEAREST real downbeat to its (lyric-accurate) time - never moved by more than half a bar
    let tb = b + Math.round(Math.max(0, nx.start - pos) / bs); const dn = toDownbeat(tb); tb += dn <= 2 ? dn : dn - 4;
    if(tb <= b) tb = b + 1;
    PLAN.pend = ni; PLAN.fireBeat = tb;
  }
  if(PLAN.pend === ni && b >= PLAN.fireBeat){ const prev = PLAN.secs[PLAN.cur]; PLAN.cur = ni; PLAN.pend = -1; onSection(prev, nx); }
  // musical moments inside the song (vocals in/out, singer change, breaks, beat in/out, the big line), each on its beat
  const ms = PLAN.moms || [];
  while(PLAN.mi < ms.length && ms[PLAN.mi].t < pos - 2) PLAN.mi++;                    // skipped / already past
  const m = ms[PLAN.mi];
  if(m && m.fire === undefined && pos >= m.t - bs * 2){
    let tb = b + Math.round(Math.max(0, m.t - pos) / bs);
    if(/big_line|beat_in/.test(m.kind)) tb += toDownbeat(tb);
    m.fire = Math.max(b + 1, tb);
  }
  if(m && m.fire !== undefined && b >= m.fire){ PLAN.mi++; onMoment(m); }
}
let brkUntil = 0, brkArm = 0;
function onMoment(m){
  planReport('moment', m.kind);
  CH.note('moment: ' + m.kind);
  switch(m.kind){
    case 'beat_in': case 'beat_out': break;      // the reactor hears the kick come and go (kick_return / kick_out) - the music decides
    case 'break': brkArm = performance.now() / 1000 + 3; break;      // armed: only if the music REALLY drops out (checked every frame)
    case 'big_line': flash = Math.max(flash, .12 + .2 * S.flashAmt); audio.kick = 1; cpAdd(.2, 'big line'); break;
    case 'singer_change': {                                                                       // new voice = new colour role, same scene
      const c = D.B || D.A; if(!c) break;
      const opts = SONG.active ? Object.values(SONG.members).concat([SONG.idx]).filter(i => i !== c.pal) : [...PALETTES.keys()].filter(i => i !== c.pal && FLAVOR_PALS[c.flavor || FL.cur].indexOf(i) >= 0);
      if(opts.length){ c.pal = pick(opts); setPalette(c.pal, false); }
      break;
    }
    case 'vocal_in': case 'vocal_out': case 'solo': cpAdd(.25, m.kind); break;
  }
}
const planReport = (ev, what) => { try { if(A.CVJ && A.CVJ.send) A.CVJ.send({ type: 'plan_event', ev, what, pos: +planPos().toFixed(1), beat: audio.lastBeatInt }); } catch(e){} };
let F_build_prev = 0;
// the music confirmed a drop / build / breakdown: jump the plan to that section if one is planned within ~25 s
function planConfirm(kind){
  if(!PLAN.secs || PLAN.cur < 0) return;
  const pos = planPos();
  for(let k = PLAN.cur + 1; k < Math.min(PLAN.secs.length, PLAN.cur + 4); k++){
    const x = PLAN.secs[k];
    if(x.label === kind && Math.abs(x.start - pos) < 18){
      planReport('confirmed', kind + ' heard at ' + pos.toFixed(0) + 's (planned ' + x.start.toFixed(0) + 's)');
      PLAN.cur = k; PLAN.pend = -1; return true;
    }
  }
  return false;
}
function onSection(prev, sec){
  planReport('section', prev.label + ' -> ' + sec.label);
  CH.note('section: ' + prev.label + ' -> ' + sec.label);
  cpAdd(secStrength(prev, sec), 'section ' + prev.label + '->' + sec.label);
}

// ================================================================== CHANGE PRESSURE
// One natural model instead of special rules (how a VJ thinks): every musical event adds pressure in proportion to how big
// it is (tension during a build makes changes weigh more); unanswered pressure fades; a scene slowly goes stale; a FRESH
// scene needs a big reason to be replaced (the bar relaxes over the following bars). When pressure clears the bar, the
// response matches its size - evolve the pattern / a new scene (bigger = shorter glide) / a hit - on the next downbeat
// (a hit lands on the beat). A bigger planned moment arriving within the bar (lyric-timed chorus) is waited for.
const CP = { p: 0, t0: 0, lastB: -1, urgent: false, why: '' };
function cpAdd(m, why){
  if(!(m > 0)) return;
  const tension = clamp(((audio.F.build || 0) - .3) / .5, 0, 1);              // only a real build-up raises the stakes
  m *= 1 + .6 * tension;
  CP.p = 1 - (1 - CP.p) * (1 - Math.min(m, .99));                          // a burst of events is ONE moment: combine, don't pile up
  if(m >= .8) CP.urgent = true;                                               // only a single BIG moment can become a hit
  CP.why = why;
}
function secStrength(prev, sec){
  if(isFinite(sec.strength)) return sec.strength;                         // Claude's own judgement of this boundary
  const dE = (sec.energy || .5) - (prev.energy || .5);
  const peakArrive = clamp(((sec.energy || .5) - .75) / .25, 0, 1);          // arriving at full energy makes a moment big
  return sec.label !== prev.label ? .45 + 1.0 * Math.max(dE, 0) + .35 * Math.max(-dE, 0) + .35 * peakArrive * (dE > 0 ? 1 : 0) : .2 + .8 * Math.abs(dE);
}
function planAhead(){
  const nx = PLAN.secs && PLAN.secs[PLAN.cur + 1]; if(!nx || !PLAN.playing || PLAN.cur < 0) return 0;
  const dt = nx.start - planPos();
  return dt > 0 && dt <= beatSec() * 4 ? secStrength(PLAN.secs[PLAN.cur], nx) : 0;
}
function cpTick(dt){
  if((audio.F.build || 0) > .35) DR.armed = true;                          // a build arms the next drop
  if(!S.auto || S.show !== 'party' || !D.A || W.active || audio.lastBeatInt < D.hold){ CP.p = Math.min(CP.p, .2); CP.urgent = false; return; }
  const bs = beatSec(), now = performance.now() / 1000, age = now - CP.t0;
  CP.p *= Math.exp(-dt / (8 * bs));                                        // an unanswered moment passes (~2 bars)
  CP.p = Math.min(.99, CP.p + dt / (96 * bs) * .45);                       // a scene slowly goes stale (~+.45 over 24 bars)
  const thr = .45 + .55 * Math.exp(-age / (32 * bs));                      // a fresh scene needs a big reason; relaxes over ~8 bars
  const b = audio.lastBeatInt, newBeat = b !== CP.lastB; CP.lastB = b;
  const hitBar = .8 + .6 * Math.exp(-(now - (CH.lastDropT || -99)) / (32 * bs));   // after a hit, another needs much more (relaxes ~8 bars)
  if(!(newBeat && toDownbeat(b) === 0)) return;                           // everything lands on the bar's "1"
  const building = (audio.F.build || 0) > .35 && !audio.F.silent;
  const hitNow = CP.urgent && CP.p >= Math.max(hitBar, thr) && !building;   // a build is waiting for its drop (onsetHit)
  if(!hitNow && (CP.p < thr || building)) return;                          // a build holds the scene and intensifies it
  if(!hitNow && planAhead() >= CP.p) return;                              // a bigger planned moment lands within the bar: wait for it
  const p = CP.p; CP.p = 0; CP.urgent = false; CP.t0 = now; D.cq = null;
  if(p >= .8 && hitNow) doHit(false, p); else if(p >= .6) newScene(Math.min(p, .79)); else D.vary();
}
function newScene(p){
  const F = audio.F, mood = (F.breakdown || calm > .5) ? 'calm' : F.energy > .55 ? 'hard' : 'mid';
  const c = D.make(mood, undefined, (D.B || D.A).flavor || FL.cur), bars = clamp(Math.round(4 - 3 * (p - .5) / .3), 1, 4);
  D.fade(c, bars * 4 * beatSec(), mood === 'calm' ? 5 : undefined, { force: true, exact: true });
  CH.note('scene (pressure ' + p.toFixed(2) + ': ' + CP.why + ')');
}
const onBeatNow = () => { const ph = audio.F ? audio.F.beat : 0; return ph < .18 || ph > .95; };
function doHit(manual, p){
  const tnow = performance.now() / 1000;
  flash = Math.max(flash, .2 + (.1 + .6 * S.flashAmt) * clamp(p || 1, .8, 1.3)); flashCol = [1, 1, 1];
  if(A.CVJ) A.CVJ.clearHold();
  if(!manual && Math.random() < .15 && maybeWorld('drop')) return;
  if(W.active) W.active = false;
  if(SONG.active){ SONG.dropUntil = audio.lastBeatInt + 16; SONG.snap = true; }
  const cue = A.CVJ && A.CVJ.take('next_drop', 'hard');
  D.peakPick = !cue; const c = cue || D.make('hard', undefined, chooseFlavor(true)); D.peakPick = false;
  const bloom = !cue && D.A && !D.B && !D.cq && D.A.L.some(L => L && (L.neon || L.twinOf !== undefined)) && Math.random() < .75;
  let cd = c;
  if(bloom && D.startBloom()) cd = D.q ? D.q.c : D.A; else D.cut(c, true);
  CH.dropsTonight = (CH.dropsTonight || 0) + 1; CH.lastDropT = tnow; CH.tension = false;
  if(A.AI && S.show === 'party') A.AI.onBigDrop(S.aiEvery);
  if((cd.fx && cd.fx.invertOnDrop) || manual) invertPulse = 1;
  toast('HIT ' + (manual ? '(manual) ' : '(' + CP.why + ') ') + D.describe(cd));
}
// the reactor's drop / lift detections are just big events; the Enter key is an immediate manual hit
// The reactor's drop arrives WITH the drop's first kick (~10 ms): that moment is the hit and it is the bar's "1".
// (Waiting for our beat clock was 0.1-0.4 s late after a kick-less build - the hit landed on beat 2.)
// A drop only exists after the music pulled back (a build, a breakdown, the kick going away, a pause): that pull-back
// ARMS the next hit; a hit disarms. Re-detections inside the same drop section can't fire again.
const DR = { armed: true };
function onsetHit(why, pause){
  if(audio.anchorBar) audio.anchorBar();
  if(!pause && !DR.armed) return;
  if(!S.auto || S.show !== 'party' || !D.A || audio.lastBeatInt < D.hold) return;
  const now = performance.now() / 1000;
  if(now - (CH.lastOnsetT || -99) < 8 * beatSec()) return;                 // the same moment (drop + music back) is hit once
  CH.lastOnsetT = now; CP.p = 0; CP.urgent = false; CP.t0 = now; CP.why = why; D.cq = null;
  DR.armed = false; CH.onsetNow = true; try { doHit(false, 1); } finally { CH.onsetNow = false; }
}
function triggerDrop(auto){ planConfirm('drop'); if(!auto){ if(audio.anchorBar) audio.anchorBar(); audio.drop = 1; doHit(true); return; } onsetHit('drop'); }
function triggerLift(){ cpAdd(.75, 'lift'); }

function srcVal(F, name){
  switch(name){
    case 'kick': return F.kick; case 'bass': return F.bass; case 'lowmid': return F.lowmid; case 'mid': return F.mid;
    case 'high': return F.high; case 'snare': return F.snare; case 'hat': return F.hat; case 'level': return F.level; case 'acid': return F.acid * 1.4;
  }
  return 0;
}
// palette saturation tracks energy, warmth tracks euphoric<->sinister (gentle, keeps the palette's identity)
function smartPal(p, SD, k){
  if(!k) return p;
  const sat = 1 + .15 * Math.max(0, SD[0] - .5) * 2, warm = (.5 - SD[6]) * .04;
  return [p[0].map((v, i) => v + (i === 0 ? warm : i === 2 ? -warm : 0)), p[1].map(v => v * sat), p[2], p[3]];
}
const NIGHT0 = performance.now() / 1000;
function layerPack(L, F, I){
  if(!L) return null;
  const r = n => clamp(srcVal(F, L.route[n]) * I, 0, 1.5);
  const nt = performance.now() / 1000 - NIGHT0, gd = L.g * 1.7;
  return {
    g: L.g, tex: L.tex, pool: L.pool, gene: L.seed, neon: L.neon || 0, neonAmt: L.neonAmt != null ? L.neonAmt : 1, seed: L.seed + nt / 3600 * .13, speed: L.speed * (1 - .4 * calm) * (1 + .18 * Math.sin(nt / 700 + gd)), xf: L.xf, xn: L.xn,
    xrot: L.xrot0 + L.xrotSpd * mt * (1 + 2 * F.build) + (G[L.g].orient && (L.xf === 0 || L.xf === 2) ? 0 : .25 * Math.sin(nt / 1500 + gd)), xzoom: L.xzoom * (1 - .25 * F.build) * (1 + .1 * Math.sin(nt / 1100 + gd)),
    punch: clamp(F.kick * I * L.punch * 1.4, 0, 1.5),
    kick: r('kick'), bass: r('bass'), mid: r('mid'), high: r('high')
  };
}

function buildState(dt){
  const F = audio.F, I = S.intensity;
  flavorUpdate(dt);
  const rxl = reactor.fresh(performance.now() / 1000) ? reactor.latest : null;
  // VOICE reactor (optional): features, phrase-onset swell, vowel form
  const VF = A.VOICE ? A.VOICE.frame(F.bpm) : null;
  F.voice = VF ? { presence: VF.presence, loud: VF.loud, pitch: VF.pitch, vowel: VF.vowel, vowels: VF.vowels, phraseOnset: VF.phraseOnset } : null;
  if(VF && VF.phraseOnset) voiceSwell = 1;
  voiceSwell *= Math.exp(-dt / 1.4);
  const SD = A.SMART.update(F, dt, rxl, A.VOICE && A.VOICE.connected ? A.VOICE.themes : null).v;
  roomUpdate(dt, F);
  worldUpdate(dt);
  const sk = S.smart ? 1 : 0;
  calm += ((F.breakdown ? 1 : 0) - calm) * (1 - Math.exp(-dt / 1.5));
  // pattern speed: the overall level GLIDES (~1.5 s) so builds/breakdowns never make motion jump; only a small bass push
  // and the drop burst stay instantaneous (they are the musical punches)
  // motion pace follows the SONG's pace: tempo (a 90 BPM song moves slower than a 140 BPM one) and the song's planned
  // energy for this section (the reactor energy is normalised, so nearly every loud song reads ~1)
  { const ps = planSec(), songE = ps ? ps.energy : (A.CVJ && A.CVJ.songInfo && A.CVJ.songInfo.energy ? A.CVJ.songInfo.energy : F.energy);
    const tempoK = clamp((audio.bpm || 120) / 128, .55, 1.2);
    const lvl = (0.35 + 0.45 * songE + 0.3 * (F.bassAvg !== undefined ? F.bassAvg : F.bass) * I + 1.1 * F.build) * tempoK * (1 - .45 * calm) * (1 + sk * (SD[0] - .5) * .5);
    mtLvl += (lvl - mtLvl) * (1 - Math.exp(-dt / 1.5));
    mt += dt * (performance.now() / 1000 < brkUntil ? 0 : mtLvl + 0.35 * F.bass * I + 1.2 * F.drop); }   // a break freezes motion
  songUpdate(dt, F);
  if(palMix < 1) palMix = Math.min(1, palMix + dt / palDur);
  const cA = D.A, cB = D.B, m = cB ? ease(D.mix) : 0;
  const soloOf = c => c && c.L[0] && (G[c.L[0].g].strokes || G[c.L[0].g].showpiece || G[c.L[0].g].monster) ? 1 : 0;
  const showSolo = cB ? lerp(soloOf(cA), soloOf(cB), m) : soloOf(cA);   // room overlays step aside for drawings/showpieces
  const melt = cB && D.trans === 5 ? Math.sin(Math.PI * m) : 0;
  const ref = cB && m > .5 ? cB : cA;
  let strobe = 0;
  if(strobeOn && !F.silent && F.beat < 0.07) strobe = 0.9;
  flash *= Math.exp(-dt * 8);
  invertPulse *= Math.exp(-dt * 6);
  // master follows the music: outros dim with loudness, silence fades to black (gathering stays softly visible)
  let mTgt = blackout ? 0 : 1;
  if(!blackout){
    // full brightness for any normal music; only a real outro (sustained quiet) dims, and only a real stop (> .8 s) goes black
    const ld = F.loud === undefined ? 1 : clamp((F.loud - .08) / .3, 0, 1);
    mTgt = (F.quiet || 0) > 0.8 ? 0 : performance.now() / 1000 < brkUntil ? .18 : 1;   // no loudness dimming; a planned break = ember, a real stop = out
    if(S.show === 'gathering') mTgt = Math.max(mTgt, .12);   // gathering: clearly dims, keeps only a faint glow
  }
  // a planned break happens only when the audio confirms it: while armed, a real level drop freezes + embers the room
  if(performance.now() / 1000 < brkArm && (F.level || 0) < .18 && !F.silent) brkUntil = performance.now() / 1000 + .15;
  const inBrk = performance.now() / 1000 < brkUntil;
  if(onMoment.wasBrk && !inBrk){ master = 1; flash = Math.max(flash, .2 + .3 * S.flashAmt); }   // the music returns: slam back
  onMoment.wasBrk = inBrk;
  const mTau = mTgt < master ? ((F.quiet || 0) > 0.8 ? 0.3 : inBrk ? .08 : 2.5) : 0.4;   // 'return' after a real stop still punches back instantly
  master += (mTgt - master) * (1 - Math.exp(-dt / (blackout ? 0.25 : mTau)));
  const fb = lerp(cA.fb, cB ? cB.fb : cA.fb, m);
  const fx = ref.fx;
  const ang = fx.sortAng;
  const st = {
    stamp: absNow(), t: performance.now() / 1000, mt, beat: F.beat, beatPos: F.beatPos, beatCount: F.beatCount,
    kick: clamp(F.kick * I, 0, 1.5), snare: clamp(F.snare * I, 0, 1.5), hat: clamp(F.hat * I, 0, 1.5), level: clamp(F.level * I, 0, 1.5),
    energy: F.energy, drop: F.drop, build: F.build, calm, bpm: F.bpm,
    pal: smartPal(currentPalette(), SD, sk),
    L: symMorph([layerPack(cA.L[0], F, I), layerPack(cA.L[1], F, I), cB ? layerPack(cB.L[0], F, I) : null, cB ? layerPack(cB.L[1], F, I) : null], cB && D.trans === 7 ? m : -1),
    blendA: cA.blend, amtA: cA.amt2 * midiAmt2, blendB: cB ? cB.blend : 0, amtB: cB ? cB.amt2 * midiAmt2 : 0,
    mix: m, trans: D.trans,
    fb: melt > 0 ? Math.max(.88 * melt, clamp(fb * midiFb * (0.85 + 0.15 * F.energy), 0, .93)) : clamp(fb * midiFb * (0.85 + 0.15 * F.energy + .1 * calm) * (1 + sk * ((SD[7] + 1 - SD[4]) / 2 - .5) * .5), 0, .93),
    fbZoom: lerp(cA.fbZoom, cB ? cB.fbZoom : cA.fbZoom, m) + .022 * melt + F.kick * I * 0.012 + F.drop * 0.02 + F.build * 0.025,
    fbRot: lerp(cA.fbRot, cB ? cB.fbRot : cA.fbRot, m) * (1 + 2 * F.build) + .01 * melt,
    fbHue: lerp(cA.fbHue, cB ? cB.fbHue : cA.fbHue, m) + midiHue,
    fx: {
      glitch: clamp(F.snare * I * fx.glitch * midiGlitch * (1 - .8 * calm) * (1 + sk * (SD[2] * .8 + SD[6] * .4 - .6)) + F.drop * .3, 0, 1.2),
      sort: fx.sort, sortDir: [Math.cos(ang), Math.sin(ang)],
      edge: midiEdge >= 0 ? midiEdge : fx.edge,
      sparkle: clamp(F.hat * I * fx.sparkle + F.build * .5, 0, 1.2),
      invert: clamp(invertPulse, 0, 1)
    },
    ca: 0.003 + 0.016 * F.kick * I + 0.02 * F.drop + 0.015 * F.build,
    bloom: (0.8 + 0.6 * F.bass * I + 0.5 * F.drop + 0.4 * F.build) * (1 - .2 * calm),
    flash: Math.min(flash, 0.9), flashCol, strobe, master: (master < 0.002 ? 0 : master) * midiMaster,
    exposure: (1.0 + 0.32 * F.kick * I + 0.3 * F.build - 0.15 * calm) * S.bright, vib: S.vib,   // every pattern thumps with the kick
    // average-luminance cap (GPU side): mostly dark outside drops / peaks
    lumCap: 50,
    ember: S.ember && !blackout ? (1 - master) * .14 * (.55 + .45 * Math.sin(performance.now() / 1000 * 1.1)) : 0,
    fft: F.fft.slice(), wave: F.wave ? F.wave.slice() : null, waveSeq: F.waveSeq || 0, trails: S.trails, flavor: (cB || cA).flavor || FL.cur, strobeOk: strobeOn, show: S.show, aiOn: !!S.ai,
    room: { mode: RS.mode, amt: S.roomFx ? RS.amt * (master < 0.002 ? 0 : master) * (1 - showSolo) : 0, dir: RS.dir, n: RS.n, seed: RS.seed }
  };
  if(F.voice){
    const vo = F.voice, vw = vo.vowels;
    st.voice = { p: vo.presence * vo.loud, v: vo.vowel, mix: [vw[0], vw[1], vw[2], vw[3]], u: vw[4] };
    // vowel shapes (rx, ry): A wide open ellipse, E flat, I thin vertical, O round ring, U small pursed ring
    const SH = [[.34, .19], [.40, .055], [.05, .30], [.21, .21], [.10, .10]];
    let rx = 0, ry = 0; vw.forEach((p, k) => { rx += SH[k][0] * p; ry += SH[k][1] * p; });
    const breathe = 1 + .14 * vo.loud;
    const kk = 1 - Math.exp(-dt / .09);
    vfR[0] += (rx * breathe - vfR[0]) * kk; vfR[1] += (ry * breathe - vfR[1]) * kk;
    vfTilt += (((vo.pitch === null || vo.pitch === undefined ? .5 : vo.pitch) - .5) * .7 - vfTilt) * kk;      // pitch tilts the form
  }
  const vfT = S.voiceForm && F.voice ? clamp(F.voice.presence, 0, 1) * (.35 + .4 * F.voice.loud) : 0;     // subtle: never dominates
  vfAmt += (vfT - vfAmt) * (1 - Math.exp(-dt / (vfT > vfAmt ? .12 : .6)));
  if(vfAmt > .002) st.vf = { amt: vfAmt * (1 + .5 * voiceSwell), rx: vfR[0], ry: vfR[1], tilt: vfTilt, inner: .62 + .2 * (F.voice ? F.voice.loud : 0),
    col: (SONG.active && SONG.acc.length ? SONG.acc[0] : currentPalette()[1].map((v, k) => clamp(currentPalette()[0][k] + v * .8, 0, 1))) };
  if(voiceSwell > .01){ st.bloom += .35 * voiceSwell; st.exposure *= 1 + .05 * voiceSwell; }      // phrase onset: soft swell, not a flash
  if(SONG.active && SONG.accP){
    if(st.L[1] && cA.pal === SONG.idx) st.L[1].pal = SONG.accP;
    if(st.L[3] && cB && cB.pal === SONG.idx) st.L[3].pal = SONG.accP;
    st.fx.sparkCol = SONG.acc[0];
  }
  return st;
}

// ------------------------------------------------------------------ echo (beat-delayed complementary view)
const history = [];
function pushHistory(st){ history.push(st); while(history.length && st.stamp - history[0].stamp > 4000) history.shift(); }
function echoState(st){
  const delay = S.echoBeats * 60000 / st.bpm;
  let e = history[0] || st;
  for(let i = history.length - 1; i >= 0; i--){ if(st.stamp - history[i].stamp >= delay){ e = history[i]; break; } }
  const pal = e.pal.map((v, k) => k === 3 ? v.map(x => x + .5) : v);
  return Object.assign({}, e, { pal, flash: st.flash, flashCol: st.flashCol, strobe: st.strobe, master: st.master });
}

// ------------------------------------------------------------------ multi-window sync
let bc = null;
try { bc = new BroadcastChannel(CH_NAME); } catch(e){ console.warn('BroadcastChannel unavailable', e); }
const outputs = [];
let remote = null, remoteSeq = -1, remoteAt = -10;
function onMsg(d){
  if(!d || typeof d !== 'object') return;
  if(IS_OUTPUT && d.type === 'state'){
    if(d.seq <= remoteSeq && d.seq > remoteSeq - 1000) return;
    remoteSeq = d.seq; remote = d.st; remoteAt = performance.now() / 1000;
    pushHistory(remote);
  } else if(!IS_OUTPUT && d.type === 'key'){ onKey(d, true); }
  else if(!IS_OUTPUT && d.type === 'hello'){ toast('Output window connected'); }
}
if(bc) bc.onmessage = e => onMsg(e.data);
window.addEventListener('message', e => { if(e.origin === location.origin || location.protocol === 'file:') onMsg(e.data); });
function broadcast(st){
  seq++;
  const msg = { type: 'state', seq, st };
  if(bc) bc.postMessage(msg);
  for(let i = outputs.length - 1; i >= 0; i--){
    const w = outputs[i];
    if(!w || w.closed){ outputs.splice(i, 1); continue; }
    if(!bc) try { w.postMessage(msg, '*'); } catch(e){}
  }
}
// output windows: extrapolate the received state to "now" (removes message transit delay)
function extrapolate(st){
  const age = Math.max(0, Math.min(0.1, (absNow() - st.stamp) / 1000));
  if(age <= 0) return st;
  const o = Object.assign({}, st);
  o.t = st.t + age;
  const bp = st.beatPos + age * st.bpm / 60;
  o.beatPos = bp; o.beat = bp - Math.floor(bp); o.beatCount = Math.floor(bp);
  const kd = Math.exp(-7.5 * age);
  o.L = st.L.map(L => L ? Object.assign({}, L, { kick: L.kick * kd, punch: L.punch * kd }) : null);
  return o;
}

function openOutput(role, rect){
  const url = location.pathname + '?output=1&role=' + encodeURIComponent(role || 'full');
  const feat = rect ? `popup=yes,left=${rect.left},top=${rect.top},width=${rect.width},height=${rect.height}` : 'popup=yes,width=960,height=540';
  const w = window.open(url, 'aeiou-out-' + Date.now(), feat);
  if(!w){ toast('Popup blocked - allow popups for this site'); return null; }
  outputs.push(w);
  return w;
}
async function placeOnScreens(){
  const roles = S.layout === 'span' ? ['left', 'right'] : S.layout === 'mirror' ? ['full', 'flip'] : S.layout === 'echo' ? ['full', 'echo'] : ['full', 'full'];
  if(!('getScreenDetails' in window)){ toast('Window Management API unavailable - drag windows manually'); openOutput(roles[0]); return; }
  try {
    const sd = await window.getScreenDetails();
    const others = sd.screens.filter(s => s !== sd.currentScreen).sort((a, b) => a.left - b.left);
    if(!others.length){ toast('Only one screen detected'); openOutput('full'); return; }
    const rl = others.length >= 2 ? roles : ['full'];
    others.slice(0, 2).forEach((s, i) => openOutput(rl[i], { left: s.availLeft, top: s.availTop, width: s.availWidth, height: s.availHeight }));
    toast('Opened ' + Math.min(2, others.length) + ' output(s): click each once, then press F');
  } catch(e){ toast('Screen access denied: ' + e.message); }
}

// ------------------------------------------------------------------ UI
function toast(msg){
  (A.toastLog = A.toastLog || []).push([+(performance.now() / 1000).toFixed(2), audio.lastBeatInt, +(audio.F ? audio.F.beat : 0).toFixed(2), msg]);
  if(A.toastLog.length > 80) A.toastLog.shift();
  const el = $('toast'); if(!el) return;
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 1800);
}
let uiHidden = Q.has('noui') || Q.has('clean'), idleT = performance.now(), helpOn = !Q.has('noui') && !Q.has('clean') && !IS_OUTPUT;
function applyUi(){
  document.body.classList.toggle('uihidden', uiHidden);
  $('help').classList.toggle('on', helpOn && !uiHidden);
  $('debug').classList.toggle('on', !!S.debug);
}
let helpTimer = setTimeout(() => { helpOn = false; applyUi(); }, 12000);
window.addEventListener('mousemove', () => { idleT = performance.now(); document.body.classList.remove('idle'); });
setInterval(() => { if(performance.now() - idleT > 4000 && !document.body.classList.contains('mapping')) document.body.classList.add('idle'); }, 500);

function showCapHelp(on, warn){
  const el = $('capHelp'); if(!el) return;
  el.classList.toggle('on', on); el.classList.toggle('warn', !!warn);
}

function setupControllerUI(){
  const sel = $('sceneSel');
  G.forEach((g, i) => { const o = document.createElement('option'); o.value = i; o.textContent = (i < 12 ? '1234567890-='[i] : ' ') + '  ' + g.name + (g.style === 'psy' ? ' (psy)' : ''); sel.appendChild(o); });
  sel.onchange = () => { forceGen(+sel.value, false); sel.blur(); };
  const bind = (id, key, fmt, cb) => {
    const el = $(id); if(!el) return;
    if(el.type === 'checkbox') el.checked = !!S[key]; else el.value = S[key];
    const show = () => { const v = $(id + 'V'); if(v && fmt) v.textContent = fmt(S[key]); };
    show();
    el.addEventListener('input', () => {
      S[key] = el.type === 'checkbox' ? el.checked : (el.type === 'range' || (el.tagName === 'SELECT' && el.dataset.num) ? +el.value : el.value);
      show(); save(); cb && cb();
    });
    el.addEventListener('change', () => el.blur());
  };
  bind('gain', 'gain', v => (+v).toFixed(2) + 'x', () => audio.setGain(S.gain));
  bind('intensity', 'intensity', v => (+v).toFixed(2));
  bind('flashAmt', 'flashAmt', v => (+v).toFixed(2));
  bind('scale', 'scale', v => Math.round(v * 100) + '%', () => { Qa.cap = S.scale; });
  bind('visLat', 'visLat', v => v + ' ms', () => { audio.visualLatency = S.visLat / 1000; });
  bind('autoQ', 'autoQ'); bind('trails', 'trails'); bind('roomFx', 'roomFx'); bind('autoPal', 'autoPal'); bind('auto', 'auto');
  bind('phrase', 'phrase'); bind('flavor', 'flavor'); bind('ember', 'ember'); bind('smart', 'smart');
  bind('journeys', 'journeys'); bind('voiceForm', 'voiceForm');
  bind('cvj', 'cvj', null, () => { if(A.CVJ){ A.CVJ.enabled = S.cvj; A.CVJ.ui(); } });
  bind('vib', 'vib', v => (+v).toFixed(2)); bind('bright', 'bright', v => (+v).toFixed(2));
  bind('ai', 'ai', null, () => A.AI.enable(S.ai)); bind('aiEvery', 'aiEvery'); bind('layout', 'layout'); bind('view', 'view'); bind('echoBeats', 'echoBeats');
  bind('reactor', 'reactor', null, () => { reactor.enable(S.reactor); });
  audio.setGain(S.gain);
  $('strobe').checked = false;
  $('strobe').addEventListener('input', () => { strobeOn = $('strobe').checked; toast(strobeOn ? 'STROBE ON' : 'strobe off'); });
  $('strobe').addEventListener('change', () => $('strobe').blur());
  document.querySelectorAll('#panel button').forEach(b => b.addEventListener('click', () => b.blur()));

  const fillDevices = async () => {
    try {
      const devs = await audio.listInputs(), ds = $('devSel'), cur = S.deviceId;
      ds.innerHTML = '<option value="">Default input</option>';
      devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || ('Input ' + (i + 1)); ds.appendChild(o); });
      ds.value = devs.some(d => d.deviceId === cur) ? cur : '';
    } catch(e){}
  };
  fillDevices();
  if(navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', fillDevices);
  const err = e => { console.error(e); toast(e.message || String(e)); };
  const startMic = () => audio.useMic(S.deviceId).then(l => { toast(l); fillDevices(); }).catch(err);
  $('devSel').addEventListener('change', () => { S.deviceId = $('devSel').value; save(); $('devSel').blur(); if(audio.mode === 'mic') startMic(); });
  $('btnMic').onclick = startMic;
  $('btnTab').onclick = () => {
    showCapHelp(true);
    audio.useDisplay().then(l => { showCapHelp(false); toast(l + ' - you can click "Hide" on Chrome\'s sharing bar'); })
      .catch(e => { if(e && e.noAudio){ showCapHelp(true, true); } else { showCapHelp(false); err(e); } });
  };
  $('capClose').onclick = () => showCapHelp(false);
  $('btnFile').onclick = () => $('fileIn').click();
  $('fileIn').onchange = () => { const f = $('fileIn').files[0]; if(f) audio.useFile(f).then(toast).catch(err); };
  $('btnDemo').onclick = () => { audio.stop(); toast('DEMO beat (120 BPM)'); };
  $('btnOut').onclick = () => openOutput('full');
  $('btnGather').onclick = toGathering;
  $('btnParty').onclick = () => { if(SHOW.countAt >= 0) startParty('now'); else armCountdown(); };
  $('btnPartyDrop').onclick = () => { if(S.show === 'gathering'){ SHOW.armDrop = !SHOW.armDrop; toast(SHOW.armDrop ? 'Party starts on the next drop' : 'drop-arm off'); setShowUi(); } };
  setShowUi();
  $('btnPlace').onclick = placeOnScreens;
  $('btnFs').onclick = toggleFs;
  if(location.protocol === 'file:') toast('Opened from file:// - mic/capture need http://localhost (run start.bat)');
  if(S.reactor) reactor.enable(true);
}

function setupOutputUI(){
  document.body.classList.add('output');
  $('panel').remove();
  const hint = $('outhint');
  const upd = () => { hint.innerHTML = '<b>aeiou output</b> - view: <b>' + S.view + '</b><br>click / F = fullscreen &middot; R = cycle view (full / left / right / flip / echo) &middot; [ ] = res &middot; other keys go to the controller'; };
  upd(); hint.classList.add('on');
  setupOutputUI.upd = upd;
  window.addEventListener('click', () => { if(!document.fullscreenElement && !document.body.classList.contains('mapping')) toggleFs(); });
  if(bc) bc.postMessage({ type: 'hello' });
  try { if(window.opener) window.opener.postMessage({ type: 'hello' }, '*'); } catch(e){}
  setTimeout(() => hint.classList.remove('on'), 9000);
}
function toggleFs(){
  if(!document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(e => toast('Fullscreen: ' + e.message));
  else document.exitFullscreen();
}

function forceGen(g, cut){
  if(G[g].text && S.show === 'party'){ toast('No text during the party (gathering mode only)'); return; }
  const c = D.make(D.A ? D.A.mood : 'mid', g);
  if(cut) D.cut(c); else D.fade(c, 1.0, undefined, { manual: true });
  D.hold = audio.lastBeatInt + S.phrase * 2;     // manual override: director waits 2 phrases
}

// ------------------------------------------------------------------ keyboard
const VIEWS_OUT = ['full', 'left', 'right', 'flip', 'echo'];
const VIEWS_MAIN = ['full', 'left', 'right', 'preview'];
const LAYOUTS = ['span', 'duplicate', 'mirror', 'echo'];
function setUi(id, v){ const el = $(id); if(!el) return; if(el.type === 'checkbox') el.checked = v; else el.value = v; const t = $(id + 'V'); if(t && typeof v === 'number') t.textContent = id === 'scale' ? Math.round(v * 100) + '%' : v.toFixed(2); }
function onKey(e, remoteKey){
  if(A.mapping && A.mapping.onKey(e, remoteKey)) return true;
  const code = e.code, shift = e.shiftKey;
  if(!remoteKey){
    if(code === 'KeyF'){ toggleFs(); return true; }
    if(code === 'BracketLeft' || code === 'BracketRight'){
      S.scale = clamp(Math.round((S.scale + (code === 'BracketRight' ? .05 : -.05)) * 100) / 100, .5, 1);
      Qa.cap = S.scale; save(); setUi('scale', S.scale); toast('Resolution ' + Math.round(S.scale * 100) + '%'); return true;
    }
    if(code === 'KeyD' && (!IS_OUTPUT || Q.has('debug'))){ S.debug = !S.debug; save(); applyUi(); return true; }
    if(IS_OUTPUT){
      if(code === 'KeyR'){ S.view = VIEWS_OUT[(VIEWS_OUT.indexOf(S.view) + 1) % VIEWS_OUT.length]; save(); setupOutputUI.upd(); $('outhint').classList.add('on'); setTimeout(() => $('outhint').classList.remove('on'), 3000); return true; }
      if(code === 'KeyH'){ $('outhint').classList.toggle('on'); return true; }
      const m = { type: 'key', code, shiftKey: shift };
      if(bc) bc.postMessage(m);
      try { if(window.opener) window.opener.postMessage(m, '*'); } catch(err){}
      return true;
    }
  }
  if(IS_OUTPUT) return false;
  const nums = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
  const ni = nums.indexOf(code);
  if(ni >= 0 && ni < NG){ forceGen(ni, shift); return true; }
  switch(code){
    case 'ArrowRight': { const c = D.make(D.A.mood); shift ? D.cut(c) : D.fade(c, 1, undefined, { manual: true }); D.hold = audio.lastBeatInt + S.phrase; return true; }
    case 'ArrowLeft': { if(S.show === 'party') D.back = D.back.filter(x => !x.L.some(L => L && G[L.g].text)); const c = D.back.pop(); if(c){ D.back.pop; shift ? D.cut(c) : D.fade(c, 1, undefined, { manual: true }); D.back.pop(); D.hold = audio.lastBeatInt + S.phrase; } return true; }
    case 'KeyN': D.vary(); return true;
    case 'KeyC': if(!maybeWorld('manual', true)) toast(worldGens().length ? 'journey already running' : 'no journey worlds loaded (js/worlds.js)'); return true;
    case 'KeyJ': toast(A.AI && A.AI.burst(8) ? 'AI burst (8 bars)' : 'AI layer not connected'); return true;
    case 'KeyR': roomStart(RS.amt > .1 ? 'change' : 'drop', 32); toast('Room effect: ' + ROOM_MODES[RS.mode]); return true;
    case 'KeyK': if(shift){ if(A.CVJ) A.CVJ.request('manual (Shift+K)'); return true; }
      S.smart = !S.smart; setUi('smart', S.smart); save(); toast(S.smart ? 'SMART: choices follow the music' : 'smart off (classic weighting)'); return true;
    case 'ArrowUp': S.intensity = clamp(S.intensity + .1, .2, 2); save(); setUi('intensity', S.intensity); toast('Intensity ' + S.intensity.toFixed(1)); return true;
    case 'ArrowDown': S.intensity = clamp(S.intensity - .1, .2, 2); save(); setUi('intensity', S.intensity); toast('Intensity ' + S.intensity.toFixed(1)); return true;
    case 'KeyA': S.auto = !S.auto; D.hold = 0; setUi('auto', S.auto); save(); toast(S.auto ? 'DIRECTOR ON' : 'director off (manual)'); return true;
    case 'KeyS': strobeOn = !strobeOn; setUi('strobe', strobeOn); toast(strobeOn ? 'STROBE ON' : 'strobe off'); return true;
    case 'KeyH': uiHidden = !uiHidden; applyUi(); return true;
    case 'KeyT': case 'Space': toast('TAP ' + audio.tap().toFixed(1) + ' BPM'); return true;
    case 'Backspace': audio.unlockTempo(); toast('Tempo: auto-detect'); return true;
    case 'Comma': audio.nudge(-0.03); toast('nudge <'); return true;
    case 'Period': audio.nudge(0.03); toast('nudge >'); return true;
    case 'KeyB': blackout = !blackout; toast(blackout ? 'BLACKOUT' : 'blackout off'); return true;
    case 'KeyP': { const c = D.B || D.A; c.pal = (c.pal + (shift ? PALETTES.length - 1 : 1)) % PALETTES.length; setPalette(c.pal, false); toast('Palette: ' + PALETTES[c.pal].name); return true; }
    case 'KeyX': S.trails = !S.trails; setUi('trails', S.trails); save(); toast(S.trails ? 'trails on' : 'trails off'); return true;
    case 'KeyO': S.layout = LAYOUTS[(LAYOUTS.indexOf(S.layout) + 1) % LAYOUTS.length]; setUi('layout', S.layout); save(); toast('Layout: ' + S.layout); return true;
    case 'KeyV': S.view = VIEWS_MAIN[(VIEWS_MAIN.indexOf(S.view) + 1) % VIEWS_MAIN.length]; setUi('view', S.view); save(); toast('this window: ' + S.view); return true;
    case 'KeyW': openOutput('full'); return true;
    case 'KeyQ': placeOnScreens(); return true;
    case 'Enter': triggerDrop(false); return true;
    case 'KeyZ': flash = 0.8; flashCol = [1, 1, 1]; return true;
    case 'KeyG': if(S.show === 'gathering'){ if(SHOW.countAt >= 0) startParty('now'); else armCountdown(); } else toGathering(); return true;
    case 'KeyI': invertPulse = 1; return true;
    case 'KeyU': { const L = ['auto', 'psy', 'techno', 'peak']; S.flavor = L[(L.indexOf(S.flavor || 'auto') + 1) % L.length]; setUi('flavor', S.flavor); save(); toast('Flavor: ' + S.flavor.toUpperCase() + (S.flavor === 'auto' ? '' : ' (locked)')); if(S.flavor !== 'auto'){ const c = D.make((D.A || {}).mood || 'mid', undefined, chooseFlavor(false)); D.cut(c); } return true; }
    case 'Slash': case 'F1': helpOn = !helpOn; clearTimeout(helpTimer); applyUi(); return true;
  }
  return false;
}
window.addEventListener('keydown', e => {
  if(e.target && (e.target.tagName === 'INPUT' && (e.target.type === 'text' || e.target.type === 'number') || e.target.tagName === 'TEXTAREA')) return;
  if(e.repeat && !/^Arrow/.test(e.code)){ if(e.code === 'Space') e.preventDefault(); return; }
  if(e.ctrlKey || e.metaKey || e.altKey){ if(A.mapping && A.mapping.onKey(e, false)) e.preventDefault(); return; }
  const t = e.target;
  if(t && t.tagName === 'SELECT' && /^Arrow/.test(e.code)) t.blur();
  if(onKey(e, false)) e.preventDefault();
});

// ------------------------------------------------------------------ Web MIDI
// ===== MIDI MAP (adjust to your controller) =====
// Notes 36..59 -> force generators 0..23, notes 72.. -> generators 24.. (director holds for 2 phrases)
// Note 60 drop, 61 tap, 62 blackout, 63 next palette, 64 director on/off, 65 strobe, 66 new combo, 67 flash, 68 vary, 69 gathering/party
// CC1 intensity, CC2 trails, CC3 primary transform, CC4 layer-2 opacity, CC5 glitch, CC6 outline, CC7 master, CC10 hue drift
const MIDI = {
  note(n, vel){
    if(n >= 36 && n < 36 + NG && n < 60){ forceGen(n - 36, vel > 100); return; }
    if(n >= 72 && n - 72 + 24 < NG){ forceGen(n - 72 + 24, vel > 100); return; }   // generators 24+ on notes 72..
    if(n === 71){ if(A.CVJ) A.CVJ.request('midi'); return; }
    const k = { 60: 'Enter', 61: 'KeyT', 62: 'KeyB', 63: 'KeyP', 64: 'KeyA', 65: 'KeyS', 66: 'ArrowRight', 67: 'KeyZ', 68: 'KeyN', 69: 'KeyG', 70: 'KeyC' }[n];
    if(k) onKey({ code: k, shiftKey: false }, false);
  },
  cc(c, v){
    const x = v / 127;
    if(c === 1){ S.intensity = .2 + x * 1.8; setUi('intensity', S.intensity); }
    else if(c === 2) midiFb = x * 1.3;
    else if(c === 3){ const L = (D.B || D.A).L[0]; L.xf = Math.min(6, Math.floor(x * 7)); if(L.xf === 1) L.xn = 6; }
    else if(c === 4) midiAmt2 = x * 1.3;
    else if(c === 5) midiGlitch = x * 2;
    else if(c === 6) midiEdge = x < .02 ? -1 : x;
    else if(c === 7) midiMaster = x;
    else if(c === 10) midiHue = x * .1;
  }
};
let midiLast = '';
if(!IS_OUTPUT && navigator.requestMIDIAccess){
  navigator.requestMIDIAccess().then(acc => {
    const bindAll = () => { acc.inputs.forEach(inp => { inp.onmidimessage = ev => {
      const [s, d1, d2] = ev.data, type = s & 0xf0;
      midiLast = (inp.name || 'midi') + ' ' + type.toString(16) + ' ' + d1 + ' ' + d2;
      if(type === 0x90 && d2 > 0) MIDI.note(d1, d2);
      else if(type === 0xb0) MIDI.cc(d1, d2);
    }; }); };
    bindAll(); acc.onstatechange = bindAll;
    if(acc.inputs.size) toast('MIDI: ' + acc.inputs.size + ' input(s)');
  }).catch(() => {});
}

// ------------------------------------------------------------------ meters + debug
const mc = $('meter'), mx = mc ? mc.getContext('2d') : null;
function drawMeter(){
  if(!mx || uiHidden || document.body.classList.contains('idle')) return;
  const W = mc.width, H = mc.height, F = audio.F;
  mx.clearRect(0, 0, W, H);
  mx.fillStyle = 'rgba(255,255,255,.06)'; mx.fillRect(0, 0, W, H);
  mx.fillStyle = 'rgba(160,120,255,.35)';
  for(let i = 0; i < 128; i++){ const v = F.fft[i * 2] / 255; mx.fillRect(i * (W / 128), H - v * H, W / 128 - .5, v * H); }
  const bars = [['B', F.bass, '#ff3d7f'], ['L', F.lowmid, '#ffb13d'], ['M', F.mid, '#3dffb1'], ['H', F.high, '#3db1ff'],
                ['K', F.kick, '#fff'], ['S', F.snare, '#ff8'], ['h', F.hat, '#8ff'], ['E', F.energy, '#c77dff'], ['U', F.build, '#f80'], ['D', F.drop, '#ff2']];
  bars.forEach((b, i) => {
    const x = 4 + i * 14; mx.fillStyle = 'rgba(0,0,0,.5)'; mx.fillRect(x, 6, 10, H - 20);
    mx.fillStyle = b[2]; const h = clamp(b[1], 0, 1) * (H - 20); mx.fillRect(x, 6 + H - 20 - h, 10, h);
    mx.fillStyle = '#aaa'; mx.font = '9px monospace'; mx.fillText(b[0], x + 2, H - 3);
  });
  const bc4 = F.beatCount % 4;
  for(let i = 0; i < 4; i++){ mx.fillStyle = i === bc4 ? `rgba(255,255,255,${1 - F.beat * .7})` : 'rgba(255,255,255,.15)'; mx.beginPath(); mx.arc(156 + i * 14, 14, 5, 0, 7); mx.fill(); }
  mx.fillStyle = '#fff'; mx.font = 'bold 18px monospace'; mx.fillText(F.bpm.toFixed(1), 150, 44);
  mx.font = '10px monospace'; mx.fillStyle = F.tapLock ? '#ff2' : '#aaa';
  mx.fillText(F.tapLock ? 'BPM (TAP)' : 'conf ' + Math.round(F.bpmConf * 100) + '%', 150, 58);
  mx.fillStyle = F.breakdown ? '#3db1ff' : '#666';
  mx.fillText(F.breakdown ? 'BREAKDOWN' : (F.silent && audio.mode !== 'demo' ? 'SILENT' : ''), 222, 14);
  mx.fillStyle = F.source === 'reactor' ? '#3dffb1' : '#777'; mx.fillText(F.source.toUpperCase(), 222, 28);
}
function drawDebug(){
  const el = $('debug'); if(!el || !S.debug || (IS_OUTPUT && !Q.has('debug'))) return;
  const F = audio.F;
  const rs = reactor.enabled ? `${reactor.status} ${reactor.rate.toFixed(0)}msg/s off=${reactor.offset === null ? '-' : reactor.offset.toFixed(4)}s(${reactor.offsetSrc}) rtt=${reactor.rtt === null ? '-' : (reactor.rtt * 1000).toFixed(1)}ms` : 'off';
  el.textContent =
    `FPS ${perf.fps.toFixed(1)}  frame ${perf.avgMs.toFixed(2)}ms (max ${perf.maxMs.toFixed(1)})  refresh ${(perf.minDt * 1000).toFixed(1)}ms\n` +
    `GPU ${R.gpuMs === null ? 'n/a (no timer ext)' : R.gpuMs.toFixed(2) + 'ms'}  budget ${(Math.max(perf.minDt, 1 / 75) * 800).toFixed(1)}ms  scale ${Qa.eff.toFixed(2)} (cap ${S.scale})  ${R.info}\n` +
    `src ${F.source}  bpm ${F.bpm.toFixed(2)} beat ${F.beatCount} ph ${F.beat.toFixed(2)}  visLat ${S.visLat}ms inLat ${(audio.inputLatency * 1000).toFixed(0)}ms\n` +
    `reactor ${rs}\n` +
    `smart ${S.smart ? 'on' : 'off'} [${A.SMART.D.src}] ${A.SMART.AX.map((k, i) => k.slice(0, 4) + ' ' + A.SMART.D.v[i].toFixed(2)).join(' ')}\n` +
    `tags ${A.SMART.D.tags.map(t => t.tag + ' ' + (+t.score).toFixed(2)).join(', ') || '-'}  combo match ${((D.B || D.A || {}).score || 0).toFixed(2)}\n` +
    (A.AI && A.AI.enabled ? `ai ${A.AI.status} opacity ${A.AI.opacity.toFixed(2)} fps ${A.AI.fps} style ${A.AI.style} drops ${A.AI.dropCount}\n` : '') +
    `room ${RS.mode >= 0 ? ROOM_MODES[RS.mode] : '-'} amt ${RS.amt.toFixed(2)} (${RS.why || '-'}) dir ${RS.dir > 0 ? '>' : '<'}\n` +
    `loud ${(F.loud || 0).toFixed(2)} quiet ${(F.quiet || 0).toFixed(1)}s master ${master.toFixed(2)}\n` +
    `E ${F.energy.toFixed(2)} build ${F.build.toFixed(2)} drop ${F.drop.toFixed(2)} calm ${calm.toFixed(2)} ${F.breakdown ? 'BREAKDOWN' : ''}\n` +
    `flavor ${(D.B || D.A || {}).flavor || '-'} (lock ${S.flavor}) score ${FL.score.toFixed(2)} offbass ${(F.offbass || 0).toFixed(2)} acid ${(F.acid || 0).toFixed(2)}${F.flavorHint ? ' hint ' + F.flavorHint : ''}\n` +
    (IS_OUTPUT ? '' : `combo ${D.describe(D.A)}${D.B ? '  ->  ' + D.describe(D.B) : ''}\n`) +
    `changes: ${audio.changeLog.slice(-3).map(c => c.kind + ' ' + c.mag + (c.src === 'reactor' ? 'R' : '')).join('  ') || '-'}  novelty z ${(audio.novelty || 0).toFixed(2)}\n` +
    `journey ${W.active ? 'ON (' + W.reason + ') until beat ' + W.until : 'off'} share ${(W.worldSec / Math.max(1, performance.now() / 1000 - W.t0) * 100).toFixed(1)}% worlds ${worldGens().length}  textures ${A.TEX ? A.TEX.count(S.show) + '/' + A.TEX.items.length : '-'}\n` +
    `transition ${D.B ? TRANS_NAMES[D.trans] + ' ' + Math.round(D.mix * 100) + '% of ' + D.dur.toFixed(1) + 's' : '-'}${D.q ? ' (starts on beat ' + D.q.startBeat + ')' : ''}${D.pending ? ' +1 queued' : ''}\n` +
    (midiLast ? `midi ${midiLast}\n` : '') + (A.mapping ? A.mapping.debug() : '');
}

// ------------------------------------------------------------------ resize
function resize(){
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(window.innerWidth * dpr)), h = Math.max(1, Math.round(window.innerHeight * dpr));
  if(canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }
}
window.addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ auto quality (GPU-budgeted)
const perf = { minDt: 1 / 60, jank: 0, frames: 0, t0: 0, fps: 60, fc: 0, ft: 0, avgMs: 16.7, maxMs: 0, mx: 0, good: 0 };
const Qa = { cap: S.scale, eff: S.scale };
function autoQuality(dt, t){
  perf.minDt = Math.min(perf.minDt * 1.0005 + 0.000002, Math.max(dt, 1 / 250));
  perf.frames++; if(dt > perf.minDt * 1.45) perf.jank++;
  perf.avgMs = perf.avgMs * .95 + dt * 1000 * .05; perf.mx = Math.max(perf.mx, dt * 1000);
  perf.fc++;
  if(t - perf.ft > 0.5){
    perf.fps = perf.fc / (t - perf.ft); perf.fc = 0; perf.ft = t; perf.maxMs = perf.mx; perf.mx = 0;
    const f = $('fps'); if(f) f.textContent = perf.fps.toFixed(0) + ' fps ' + perf.avgMs.toFixed(1) + 'ms ' + (R.gpuMs !== null ? 'gpu ' + R.gpuMs.toFixed(1) + 'ms' : '');
  }
  if(t - perf.t0 > 1.5){
    const budget = Math.max(perf.minDt, 1 / 75) * 1000 * 0.8;
    const over = R.gpuMs !== null ? R.gpuMs > budget : perf.jank / Math.max(1, perf.frames) > 0.2;
    const under = R.gpuMs !== null ? R.gpuMs < budget * 0.5 : perf.jank === 0;
    if(S.autoQ && !document.hidden){
      if(over && Qa.eff > 0.5){ Qa.eff = Math.max(0.5, Qa.eff - 0.1); perf.good = 0; D.qualityHeavyOk = Qa.eff > 0.6; }
      else if(under){ perf.good += t - perf.t0; if(perf.good > (R.gpuMs !== null ? 6 : 20) && Qa.eff < S.scale){ Qa.eff = Math.min(S.scale, Qa.eff + 0.05); perf.good = 0; } }
      else perf.good = 0;
    } else Qa.eff = S.scale;
    Qa.eff = Math.min(Qa.eff, S.scale);
    perf.jank = 0; perf.frames = 0; perf.t0 = t;
  }
}

// ------------------------------------------------------------------ layout -> frames
function makeFrames(st){
  const vs = A.mapping && A.mapping.virtualSize ? A.mapping.virtualSize() : null;
  const cw = vs ? vs[0] : canvas.width, ch = vs ? vs[1] : canvas.height;
  const scale = S.view === 'preview' ? 0.3 : Qa.eff;
  const base = { st, scale, trails: st.trails !== false, flip: false, split: 0 };
  const halfView = S.view === 'left' ? [0, 0, .5, 1] : S.view === 'right' ? [.5, 0, .5, 1] : null;
  if(IS_OUTPUT){
    const asp = cw / ch;
    if(S.view === 'echo') return [Object.assign({}, base, { st: echoState(st), rect: [0, 0, cw, ch], view: [0, 0, 1, 1], aspect: asp, flip: true })];
    return [Object.assign({}, base, { rect: [0, 0, cw, ch], view: halfView || [0, 0, 1, 1], aspect: halfView ? asp * 2 : asp, flip: S.view === 'flip' })];
  }
  const L = S.layout;
  if(L === 'duplicate' || L === 'mirror')
    return [Object.assign({}, base, { rect: [0, 0, cw, ch], view: [0, 0, 1, 1], aspect: (cw / 2) / ch, split: L === 'duplicate' ? 1 : 2 })];
  if(L === 'echo'){
    const hw = Math.floor(cw / 2), asp = hw / ch;
    return [Object.assign({}, base, { rect: [0, 0, hw, ch], view: [0, 0, 1, 1], aspect: asp }),
            Object.assign({}, base, { st: echoState(st), rect: [hw, 0, cw - hw, ch], view: [0, 0, 1, 1], aspect: asp, flip: true })];
  }
  return [Object.assign({}, base, { rect: [0, 0, cw, ch], view: halfView || [0, 0, 1, 1], aspect: halfView ? cw / ch * 2 : cw / ch })];
}

// ------------------------------------------------------------------ main loop
let last = performance.now() / 1000, started = false;
function frame(){
  requestAnimationFrame(frame);
  const tnow = performance.now() / 1000;
  const rawDt = tnow - last;
  const dt = clamp(rawDt, 0, 0.1); last = tnow;
  // STUTTER RECORDER: every frame slower than 50 ms is logged with what was on screen (sent to the Claude VJ log)
  if(rawDt > .05 && rawDt < 5 && document.visibilityState === 'visible' && tnow > 15){
    const nm = c => c ? c.L.map(L => L && G[L.g].name).filter(Boolean).join('+') : '';
    const e = { t: +tnow.toFixed(1), ms: Math.round(rawDt * 1000), scene: nm(D.A), next: nm(D.B), mix: +(D.mix || 0).toFixed(2),
                trans: D.B ? TRANS_NAMES[D.trans] : '', room: RS.amt > .05 ? ROOM_MODES[RS.mode] : '', src: audio.F ? audio.F.source : '', res: R.canvas ? R.canvas.width + 'x' + R.canvas.height : '' };
    (A.lagLog = A.lagLog || []).push(e); if(A.lagLog.length > 300) A.lagLog.shift();
    (A.lagNew = A.lagNew || []).push(e); if(A.lagNew.length > 60) A.lagNew.shift();
  }
  let st;
  if(IS_OUTPUT && remote && tnow - remoteAt < 2){
    st = extrapolate(remote);
    if(!(st.fft instanceof Uint8Array)) st.fft = new Uint8Array(st.fft || 256);
  } else {
    audio.update(dt);
    handleEvents();
    D.update(dt); CB.tick(dt); planTick(); cpTick(dt);
    if(S.show === 'party' && D.A && [D.A, D.B].some(c => c && c.L.some(L => L && G[L.g].text))){ D.cut(D.make('hard', undefined, FL.cur)); }
    st = buildState(dt);
    if(!IS_OUTPUT && A.mapping) A.mapping.direct(st, audio.F, D);
    if(!IS_OUTPUT && !A.SIM_MODE){ broadcast(st); }
    pushHistory(st);
  }
  lastState = st;
  if(A.STROKES && A.STROKES.tick) A.STROKES.tick(st);          // drawing rig animation clock
  const frames = makeFrames(st);
  if(A.mapping && A.mapping.active()) A.mapping.render(R, frames, st);
  else { R.render(frames); if(A.AI) A.AI.draw(null, frames.map(f => f.rect)); }
  if(A.AI){
    if(IS_OUTPUT){ if(!!st.aiOn !== A.AI.enabled) A.AI.enable(!!st.aiOn); }
    else { A.AI.pushAudio(audio.F); A.AI.pushFrame(canvas); }
  }
  autoQuality(dt, tnow);
  if(!IS_OUTPUT) drawMeter();
  if((seq & 7) === 0 || IS_OUTPUT){
    drawDebug();
    { const ve = $('voiceSt'); if(ve && A.VOICE) ve.textContent = A.VOICE.statusText(); }
    const stEl = $('status'); if(stEl) stEl.textContent = (audio.F.source === 'reactor' ? 'REACTOR + ' : '') + audio.label;
    const sn = $('sceneName');
    if(sn && D.A) sn.textContent = D.describe(D.B || D.A) + (S.auto ? '' : '  [MANUAL]') + (strobeOn ? '  [STROBE]' : '') + (blackout ? '  [BLACKOUT]' : '');
  }
}

function start(){
  if(IS_OUTPUT) setupOutputUI(); else setupControllerUI();
  applyUi();
  $('loading').textContent = 'compiling shaders...';
  setTimeout(() => {
    R.checkAll();
    if(S.flavor && S.flavor !== 'auto') FL.cur = S.flavor;
    if(Q.has('flavor')) FL.cur = Q.get('flavor');
    D.A = D.make('mid', Q.has('gen') ? clamp(+Q.get('gen') | 0, 0, NG - 1) : undefined, FL.cur);
    if(Q.has('gen2')){ const g2 = +Q.get('gen2'); D.A.L[1] = g2 >= 0 ? D.makeLayer(g2, false, 'mid') : null; D.A.amt2 = g2 >= 0 ? .9 : 0; }
    if(Q.has('xf')){ D.A.L[0].xf = +Q.get('xf'); D.A.L[0].xn = Q.has('xn') ? +Q.get('xn') : 6; }
    if(Q.has('gen')){ S.auto = false; const a = $('auto'); if(a) a.checked = false; }
    if(Q.has('pal')) D.A.pal = clamp(+Q.get('pal') | 0, 0, PALETTES.length - 1);
    setPalette(D.A.pal, true);
    if(A.TEX) A.TEX.init(R.gl, Q.get('texmanifest') || undefined);
    if(A.STROKES) A.STROKES.init(R.gl);
    try { R.warm(buildState(0)); } catch(e){ console.error(e); }
    if(R.errors.length){ $('err').textContent = R.errors.join('\n\n'); $('err').style.display = 'block'; }
    $('loading').remove();
    if(A.mapping) A.mapping.init({ IS_OUTPUT, toast, S, save, bc, renderer: R, gens: G, canvas });
    if(A.AI){ A.AI.init(R.gl, R, IS_OUTPUT); if(S.ai && !IS_OUTPUT) A.AI.enable(true); }
    if(A.CVJ && !IS_OUTPUT){ A.CVJ.enabled = S.cvj !== false; A.CVJ.init(); }
    if(A.VOICE && !IS_OUTPUT) A.VOICE.init();
    started = true;
    requestAnimationFrame(frame);
  }, 30);
}

window.__aeiou = {
  get errors(){ return R.errors.slice(); }, renderer: R, audio, D, S, PALETTES, reactor,
  state: () => lastState, key: code => onKey({ code, shiftKey: false }, false), started: () => started,
  force: (g, g2, xf, xn) => { const c = D.make('mid', g); if(g2 !== undefined){ c.L[1] = g2 >= 0 ? D.makeLayer(g2, false, 'mid') : null; c.amt2 = g2 >= 0 ? .9 : 0; } if(xf !== undefined){ c.L[0].xf = xf; c.L[0].xn = xn || 6; } D.cut(c); },
  perf, Qa, setPalette, FL, chooseFlavor, onChange, CH, RS, roomStart, ROOM_MODES, TRANS_NAMES, ease, W, maybeWorld
};
A.ctl = { audio, D, S, toast, currentPalette, get state(){ return lastState; }, R, toDownbeat, barOf, FL, PALETTES, maybeWorld,
  nightMinutes: () => (performance.now() / 1000 - NIGHT0) / 60,
  // hot-add a validated generator (program P already compiled + linked)
  addGen(g, P){
    R.gens.push(P); A.GENS.push(g); NG = G.length;
    if(A.SMART) A.SMART.GEN[g.name] = g.aff;
    const sel = $('sceneSel'); if(sel){ const o = document.createElement('option'); o.value = NG - 1; o.textContent = '   ' + g.name + ' (Claude)'; sel.appendChild(o); }
    if(A.CVJ) A.CVJ.sendCatalog();
    return NG - 1;
  },
  XF_NAMES, TRANS_NAMES, BLEND_NAMES, G, momentsAvailable, momentsLast, triggerMoment,
  // per-song palette FAMILY: main / build / drop / breakdown (+ accents); 'SONG' is the live member for the current section
  setSongPalette(hexes, fam){ return songSet(hexes, fam); },
  clearSong(){ SONG.active = false; },
  setPlan(m){ if(m.id !== PLAN.id){ PLAN.motif = {}; } PLAN.id = m.id; PLAN.moms = (m.moments || []).filter(x => isFinite(x.t)).map(x => ({ t: +x.t, kind: String(x.kind), note: x.note })).sort((a, b) => a.t - b.t); PLAN.mi = 0; PLAN.secs = (m.sections || []).filter(x => isFinite(x.start) && isFinite(x.end)).sort((a, b) => a.start - b.start); PLAN.cur = -1; PLAN.pend = -1; toast('song plan: ' + PLAN.secs.length + ' sections'); planReport('plan_received', PLAN.secs.length + ' sections, ' + PLAN.moms.length + ' moments'); },
  setSongPos(pos, playing){ PLAN.pos0 = +pos || 0; PLAN.t0 = performance.now() / 1000; PLAN.playing = !!playing; },
  clearPlan(){ PLAN.secs = null; PLAN.id = null; },
  planInfo(){ const x = planSec(); return x ? x.label + ' @' + planPos().toFixed(0) + 's' : ''; },
  songSection(){ return SONG.active ? SONG.section : ''; },
  get dropsTonight(){ return CH.dropsTonight || 0; }, get lastDropT(){ return CH.lastDropT || 0; },
  blocked(){ return !!D.cq || audio.lastBeatInt < (D.lockUntil || 0) || audio.lastBeatInt < D.hold; },
  // build a combo from a Claude cue scene; unknown / disallowed fields are ignored (the director fills them in)
  buildCue(scene, mood){
    scene = scene || {};
    const fl = (D.B || D.A || {}).flavor || FL.cur, used = [], ignored = [];
    const okGen = name => {
      const i = G.findIndex(g => g.name === String(name || '').toUpperCase());
      if(i < 0){ if(name) ignored.push('gen ' + name); return -1; }
      const g = G[i];
      if(g.text && S.show === 'party'){ ignored.push(g.name + ' (text in party)'); return -1; }
      if(g.world && (S.journeys || 'rare') === 'off'){ ignored.push(g.name + ' (journeys off)'); return -1; }
      if(g.tex && !(A.TEX && A.TEX.count(S.show) > 0)){ ignored.push(g.name + ' (no textures)'); return -1; }
      if(g.strokes && !(A.STROKES && A.STROKES.ready())){ ignored.push(g.name + ' (drawings not loaded)'); return -1; }
      if(!R.genOk(i)){ ignored.push(g.name + ' (shader failed)'); return -1; }
      used.push(g.name); return i;
    };
    const gens = Array.isArray(scene.gens) ? scene.gens : [];
    const g1 = okGen(gens[0]), g2 = gens[1] ? okGen(gens[1]) : -1;   // no gens = the director picks (variety + music fit)
    const c = D.make(mood || 'mid', g1 >= 0 ? g1 : undefined, fl);
    if(g2 >= 0 && !(G[g1 >= 0 ? g1 : c.L[0].g].world)){ c.L[1] = D.makeLayer(g2, false, mood || 'mid', fl); c.amt2 = .85; }
    if(scene.blend !== undefined){ const bi = BLEND_NAMES.indexOf(String(scene.blend)); if(bi >= 0 && c.L[1]){ c.blend = bi; used.push('blend ' + scene.blend); } else ignored.push('blend ' + scene.blend); }
    if(scene.xf !== undefined){ const xi = XF_NAMES.indexOf(String(scene.xf)); if(xi >= 0){ c.L[0].xf = xi; if(xi === 1 && !(c.L[0].xn >= 3)) c.L[0].xn = 6; used.push('xf ' + scene.xf); } else ignored.push('xf ' + scene.xf); }
    if(scene.palette !== undefined){ const pi = PALETTES.findIndex(p => p.name === String(scene.palette).toUpperCase()); if(pi >= 0){ c.pal = pi; used.push('palette ' + scene.palette); } else ignored.push('palette ' + scene.palette); }
    if(scene.trans !== undefined){ const ti = TRANS_NAMES.indexOf(String(scene.trans)); if(ti >= 0){ c._cueTrans = ti; used.push('trans ' + scene.trans); } else ignored.push('trans ' + scene.trans); }
    c._cueInfo = { used, ignored };
    return c;
  },
  // showcase a fresh live generator with a smooth musical transition (next phrase boundary)
  showcaseNow(){
    if(!S.auto || audio.lastBeatInt < D.hold || W.active) return;
    const fl = (D.B || D.A || {}).flavor || FL.cur, mood = audio.F.breakdown ? 'calm' : (audio.F.energy > .55 ? 'hard' : 'mid');
    D.fade(D.make(mood, undefined, fl), beatSec() * 8);
    CH.lastNew = audio.lastBeatInt;
  }
};
start();
})();
