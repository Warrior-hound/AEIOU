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
  duo('UV', [.45, .05, 1], .3),
  duo('MAGENTA/CYAN', [1, 0, .7], 0, [0, .85, 1]),
  duo('TECHNO WHITE', [.92, .94, 1], 1),
  duo('TECHNO RED', [1, .03, .02], .25),
  duo('TECHNO ICE', [.55, .8, 1], .3),
  duo('TECHNO AMBER', [1, .45, 0], .3)
];
function duo(name, acc, hiMix, acc2){
  const hi = acc2 || acc.map(v => v + (1 - v) * hiMix);
  return { name, p: [acc.map((v, i) => (v + hi[i]) / 2), acc.map((v, i) => (hi[i] - v) / 2), [1, 1, 1], [.5, .5, .5]] };
}
const FLAVOR_PALS = { psy: [10, 11, 12, 13, 6, 7, 2], techno: [15, 16, 17, 12, 11, 13], peak: [0, 9, 3, 1, 5, 8, 13] };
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
  FL.score += (target - FL.score) * (1 - Math.exp(-dt / 15));
}
// only called at phrase boundaries / drops, so flavors never flip mid-phrase
function chooseFlavor(isDrop){
  if(S.flavor && S.flavor !== 'auto') return (FL.cur = S.flavor);
  if(isDrop && Math.random() < .5) return 'peak';
  if(FL.score > .56) FL.cur = 'psy'; else if(FL.score < .44) FL.cur = 'techno';
  else if(FL.cur === 'peak') FL.cur = FL.score >= .5 ? 'psy' : 'techno';
  return FL.cur;
}
const CALM_PALS = [4, 6, 1, 8], HARD_PALS = [0, 2, 3, 9, 1, 7];
const XF3D = { floor: new Set(['HEX', 'CELLS', 'PENROSE', 'PULSEDOTS', 'STRIPES', 'TURING']),
  globe: new Set(['CELLS', 'FLUID', 'HEX', 'PENROSE', 'PLASMA', 'INKWATER', 'TURING']),
  card: new Set(['MANDALA', 'YANTRA', 'METATRON', 'DMT', 'IRIS', 'HYPERBOLIC', 'RINGMANDALA', 'SPIROGRAPH', 'PLASMAORB', 'SONAR', 'RINGS', 'FLOWER']) };   // curated + render-checked
const XF_NAMES = ['plain', 'kaleido', 'mirror', 'polar', 'tile', 'swirl', 'fisheye', 'floor3d', 'globe3d', 'card3d'];
const BLEND_NAMES = ['add', 'screen', 'lighten', 'difference', 'fill-dark', 'modulate'];
const OVERLAY = { WARP: 1, LASERS: 1, SPECTRUM: 1, AEIOU: 1, RIDGES: 1 };
const G = A.GENS, NG = G.length;
const gi = name => G.findIndex(g => g.name === name);

// ------------------------------------------------------------------ settings
// A/B SWITCHES: ?try=drops,tunnel turns new behaviour on for a comparison; without ?try the show is exactly the approved build
const TRY = new Set((new URLSearchParams(location.search).get('try') || '').split(',').map(x => x.trim()).filter(Boolean));
if(TRY.has('classic')) ['fakeout', 'motion', 'new'].forEach(k => TRY.add(k));   // ?try=classic = perfection + the new behaviours
const DEFAULTS = { scale: 0.8, autoQ: true, layout: 'span', view: 'full', gain: 1, intensity: 1, flashAmt: 0.35,
  trails: true, autoPal: true, auto: true, phrase: 32, deviceId: '', visLat: 30, reactor: false, echoBeats: 1, debug: false, flavor: 'auto', show: 'gathering', ember: true, smart: true, ai: false, aiEvery: 2, vib: 1, bright: 1 };
let S = Object.assign({}, DEFAULTS);
const SKEY = IS_OUTPUT ? 'aeiou-out' : A.SIM_MODE ? 'aeiou-sim-settings' : 'aeiou-settings';
try { Object.assign(S, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch(e){}
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch(e){} };
if(IS_OUTPUT){ S.view = Q.get('role') || S.view || 'full'; S.layout = 'span'; }
if(Q.has('reactor')) S.reactor = Q.get('reactor') !== '0';
if(A.SIM_MODE){ S.layout = 'span'; S.view = 'full'; }
if(IS_OUTPUT && !Q.has('debug')) S.debug = false;
let hype = 0;                 // 0 = normal groove (calm flicker), 1 = drop / peak (full flicker); the drop sets it, it fades over ~25 s
let strobeOn = false;          // never persisted: always OFF at start (photosensitivity)

// ------------------------------------------------------------------ core objects
const canvas = $('gl');
let R;
try { R = new A.Renderer(canvas); }
catch(e){ $('err').textContent = String(e.message || e); $('err').style.display = 'block'; throw e; }
const audio = new A.AudioEngine();
audio.visualLatency = S.visLat / 1000;
const RXHOST = /^(\d{1,3}\.){3}\d{1,3}$|^[A-Za-z0-9-]{1,63}(\.[A-Za-z0-9-]{1,63})*$/.test(Q.get('rxhost') || '') ? Q.get('rxhost') : 'localhost';   // ?rxhost=192.168.1.20: the reactor runs on the laptop that PLAYS the music (only small event messages cross the network; clocks synced by ping)
const reactor = new A.ReactorClient('ws://' + RXHOST + ':' + (/^\d{4,5}$/.test(Q.get('rxport') || '') && Q.get('rxport') !== '8766' ? Q.get('rxport') : 8766));   // ?rxport=8873: a TEST page talks to a test reactor (never fake 8766)
audio.reactor = reactor;
reactor.onStatus = s => { const el = $('reactorSt'); if(el) el.textContent = s; };

// ------------------------------------------------------------------ DIRECTOR
// mood: 'calm' | 'mid' | 'hard'
// the original library the user loves (kaleidoscope fractals, starfield warp, neon cube field...): weighted up
const FAVS = new Set(['TUNNEL', 'FRACTAL', 'GRID', 'FLUID', 'WARP', 'CELLS', 'PLASMA', 'CUBEFIELD', 'LASERS', 'SPECTRUM', 'RIDGES', 'HEX', 'STRIPES',
  'SQUARES', 'RINGS', 'TILES', 'MANDALA', 'METATRON', 'YANTRA', 'DMT', 'FLOWER', 'ZOOMFRACTAL', 'POLYHEDRA', 'RINGMANDALA', 'LINETUNNEL', 'LASERFAN',
  'SCANLINES', 'BARGRID', 'RADAR', 'CONSQUARES', 'TERRAIN', 'VORTEX', 'TORUS', 'SHARDS', 'PILLARS', 'RIBBONS']);
const PLAYED = (() => { let o = null; try { o = JSON.parse(localStorage.getItem('aeiou.played') || 'null'); } catch(e){}
  if(!o || !o.c || Date.now() - (o.t || 0) > 12 * 3600e3) o = { t: Date.now(), c: {} };
  return { c: o.c, n: nm => (o.c[nm] || 0) + (/^(BR|EN|SA|DS|CO|SL)_/.test(nm) ? 3 : 0), add(nm, w){ o.c[nm] = (o.c[nm] || 0) + w; clearTimeout(this._s); this._s = setTimeout(() => { try { localStorage.setItem('aeiou.played', JSON.stringify(o)); } catch(e){} }, 2000); } };
})();
// pattern FAMILIES (name prefix): the director spreads picks across families so no batch clusters (e.g. 20 dancers in a row)
const famOf = nm => { const m = /^(G_T|G_P|G_F|[A-Z0-9]+)_/.exec(nm); return m ? m[1] : 'core'; };   /* every pack is its own family (SA, EN, DS, CO, BR, SL, WW, WD ... used to fall into 'core' with ~150 others and were penalised almost always) */
const FAMH = [], CROWD_T = { t: (() => { try { return +localStorage.getItem('aeiou.crowdT') || -1e12; } catch(e){ return -1e12; } })() };   /* survives reloads */
const famPen = nm => { const f = famOf(nm), n = FAMH.filter(x => x === f).length; return 1.2 * n + (f === 'CR' ? .8 + (Date.now() - CROWD_T.t < 480e3 ? 20 : 0) : 0); };   /* dancers: at most once every 8 minutes */
// SPATIAL JOURNEYS (3D flights, tunnels, warp, flyovers - and any pattern in a 3D camera mode): pure journeys - nothing drawn
// over them (no 2nd pattern, no outlines / slices / sorting), and they get more time (~20 s instead of ~10 s)
const JOURNEY = new Set(['T3_WORMHOLE', 'T3_SHARDS', 'TUNNEL', 'LINETUNNEL', 'HYPERSPACE', 'VORTEX', 'TERRAIN', 'WARP', 'CUBEFIELD', 'STAIRCASE', 'CRYSTALCAVE', 'GALAXY', 'BLACKHOLE', 'CO_NEBULA', 'CO_TEMPLE', 'CO_FOLDCITY', 'SA_GYROID', 'SA_MENGER']);   // (the last 5: fly-throughs among the 50 new, ?try=new)
const isJourneyGen = g => !!g && (/^F3_/.test(g.name) || JOURNEY.has(g.name));
const isJourney = c => !!c && !!c.L[0] && (isJourneyGen(G[c.L[0].g]) || c.L[0].xf >= 7);
const MOOD_E = { calm: .25, mid: .6, hard: .95 };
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
    // 3D camera modes (floor / globe / card): for flat abstract patterns, mostly on the main layer
    // only CURATED patterns get a 3D mode (most look best flat): even tilings -> floor, dense fills -> globe, centred shapes -> card
    const base = xfw.slice(0, 7).reduce((a, b) => a + (b || 0), 0), k3 = primary ? .8 : 0;   /* a 3D-capable pattern goes 3D a bit under half the time - it comes up naturally */
    if(XF3D.floor.has(gen.name)) xfw[7] = base * k3;
    if(XF3D.globe.has(gen.name)) xfw[8] = base * k3 * .7;
    if(XF3D.card.has(gen.name)) xfw[9] = base * k3;
    const xf = wpick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], i => (xfw[i] || 0) * (i < 7 ? sm(i) : 1));
    const dn = S.smart && A.SMART ? A.SMART.D.v[3] : .5;
    const xn = xf === 1 ? (dn > .65 ? pick([8, 10, 12, 16]) : dn < .35 ? pick([3, 4, 5, 6]) : pick([5, 6, 6, 8, 8])) : xf === 2 ? rnd(0, 1) : xf === 3 ? pick([1, 2, 2, 3]) :
               xf === 4 ? pick([2, 2, 3, 4]) : xf === 5 ? rnd(1, 4) : xf === 6 ? rnd(1, 3) : 1;
    return {
      g, tex: gen.tex && A.TEX ? A.TEX.pick(S.show, flavor || FL.cur, gen.need) : null,
      pool: gen.strokes && A.STROKES && A.STROKES.ready() ? A.STROKES.pickPool(S.show === 'gathering' ? 'gathering' : (flavor || FL.cur), 12) : null,
      seed: Math.random(), speed: mood === 'calm' ? rnd(.6, .85) : mood === 'hard' ? rnd(.9, 1.15) : rnd(.8, 1.0),
      xf, xn, xrot0: (xf === 1 || xf >= 4) ? rnd(0, 6.28) : (gen.orient ? 0 : rnd(-.3, .3)), xrotSpd: xf === 1 || xf === 5 ? rnd(-.12, .12) : (gen.orient && xf !== 4 && xf !== 6 ? 0 : rnd(-.03, .03)),
      xzoom: xf === 4 ? rnd(.8, 1.3) : rnd(.85, 1.15), punch: primary ? rnd(.6, 1.2) : rnd(.3, .8),
      route: gen.monster ? { kick: 'kick', bass: 'bass', mid: 'mid', high: 'hat' } : {                // masks: every part on its own true instrument
        kick: wpick(['kick', 'bass', 'snare'], k => ({ kick: 6, bass: 2, snare: 1.5 })[k]),
        bass: wpick(['bass', 'lowmid', 'level'], k => ({ bass: 5, lowmid: 2, level: 1.5 })[k]),
        mid: wpick(['mid', 'snare', 'lowmid', 'hat', 'acid'], k => ({ mid: 4, snare: 2, lowmid: 1, hat: 1, acid: flavor === 'psy' ? 5 : .3 })[k]),
        high: wpick(['high', 'hat', 'mid'], k => ({ high: 3, hat: 4, mid: 1 })[k])
      }
    };
  },

  make(mood, forceGen, flavor){
    mood = mood || 'mid';
    flavor = flavor || FL.cur;
    const E = MOOD_E[mood];
    let best = null;
    for(let attempt = 0; attempt < 6; attempt++){
      const fit = g => Math.exp(-Math.pow((g.energy - E) / .35, 2));
      const recent = i => this.genHist.lastIndexOf(i) >= 0 ? (this.genHist.length - this.genHist.lastIndexOf(i) < 3 ? .1 : .5) : 1;
      const brand = i => G[i].name === 'AEIOU' && this.sinceAEIOU > 2 ? 4 : 1;
      const ok = i => R.genOk(i) && (S.show === 'gathering' || !G[i].text) && !G[i].world && (!G[i].dancer || (A.DANCERS && A.DANCERS.ready(G[i].dancer))) && (!G[i].glyph || (A.OM && A.OM.ready() && flavor === 'psy')) && (!G[i].crowd || (A.CROWD && A.CROWD.ready())) && !G[i].physics3d && (!G[i].tex || (A.TEX && A.TEX.count(S.show) > 0)) && (!G[i].strokes || (A.STROKES && A.STROKES.ready()));
      const GATHER = ['MANDALA', 'RINGS', 'SQUARES', 'RIDGES', 'HEX', 'SPECTRUM', 'WARP', 'YANTRA', 'METATRON', 'GRID', 'RINGMANDALA', 'TORUS', 'RIBBONS', 'FLOWER', 'RADAR'];
      const psyP = i => Math.max(.02, (G[i].flv || {})[flavor] === undefined ? .5 : G[i].flv[flavor]);
      const gatherG = () => Math.random() < .45 && gi('AEIOU') >= 0 ? gi('AEIOU') : wpick(GATHER.map(gi).filter(i => i >= 0 && ok(i)), i => (recent(i) + .2) * Math.pow(1 + PLAYED.n(G[i].name), -1.6));   /* night memory: no same openers after a restart */
      const SM = A.SMART, jOn = journeyOn(), cands0 = [...Array(NG).keys()].filter(i => ok(i) && (this.qualityHeavyOk || G[i].cost < 3) && (!jOn || isJourneyGen(G[i])));
      // try=classic: a DROP picks only from patterns that are rated hard AND fill the screen (smart matching still chooses among them)
      const cover = i => (A.COVER && A.COVER[G[i].name] !== undefined ? A.COVER[G[i].name] : .3);
      const dropRecent = new Set((CH.dropHist || []).slice(-12));                      // the last 12 drop patterns are not used again
      const strong = this.forDrop ? cands0.filter(i => G[i].energy >= .55 && cover(i) >= .1 && !G[i].showpiece && !G[i].monster && !G[i].strokes && !dropRecent.has(G[i].name)) : [];
      let cands = strong.length >= 8 ? strong : cands0;
      if(TRY.has('classic') && this.forDrop && strong.length >= 8){                            // try=classic: a drop is never EMPTIER than the build it replaces
        const known = i => A.COVER && A.COVER[G[i].name] !== undefined ? A.COVER[G[i].name] : .1;   // UNMEASURED = thin until measured (R_COMETS, ~90 others counted as 30 % lit)
        const cA = this.A && this.A.L[0] && G[this.A.L[0].g] ? Math.min(.35, cover(this.A.L[0].g)) : .1, full = strong.filter(i => known(i) >= Math.max(.15, cA));
        if(full.length >= 8) cands = full;
      }
      if(TRY.has('classic')){                                                         // try=classic: never one of the last 24 patterns
        const seen = new Set(this.genHist.slice(-24)), fresh = cands.filter(i => !seen.has(i));
        if(fresh.length >= (this.forDrop ? 8 : 20)) cands = fresh;
      }
      const special = i => (G[i].monster || G[i].showpiece) ? -4 : G[i].strokes ? -2 : 0;
      const smartScore = i => special(i) + SM.score(SM.GEN[G[i].name] || [.5, .5, .5, .5, .5, .5, .5, .5]) + .2 * Math.log(psyP(i) + .05) + .5 * Math.log(recent(i)) - 1.6 * Math.log1p(PLAYED.n(G[i].name)) - famPen(G[i].name) + (FAVS.has(G[i].name) ? .35 : 0) + (mood === 'calm' ? -.6 * Math.abs(G[i].energy - .3) : mood === 'hard' ? -.6 * Math.abs(G[i].energy - .9) : 0) + (this.forDrop ? 2.5 * G[i].energy + 1.5 * Math.min(cover(i), .5) : 0);   /* try=classic drop: the most intense, screen-filling ones win more often */
      let g1;
      if(forceGen !== undefined) g1 = forceGen;
      else if(S.show === 'gathering') g1 = gatherG();
      else if(S.smart){ const pk = SM.pick(cands, smartScore, TRY.has('classic') ? .9 : .45, cands.length);   /* try=classic: samples wider (less predictable) */ g1 = pk.i; this.lastScore = SM.score(SM.GEN[G[g1].name] || []); }   /* every pattern can be chosen; fit only weights it */
      else g1 = wpick(cands, i => G[i].prim * fit(G[i]) * recent(i) * psyP(i) * Math.pow(1 + PLAYED.n(G[i].name), -1.6) * Math.exp(-famPen(G[i].name)));
      // try=classic DROP PORTFOLIO: drops come from a hand-picked set of rich, intense patterns (never one of the last 5 drops)
      if(this.forDrop && forceGen === undefined && S.show !== 'gathering'){
        const lastD = new Set((CH.dropHist || []).slice(-5)), pf = cands0.filter(i => DROP_PF.has(G[i].name) && !lastD.has(G[i].name));
        if(pf.length >= 3 && Math.random() < .25) g1 = pick(pf);          // the hand-picked ones come up a bit more often ...
        this.pfRemix = true;                                               // ... but ANY pattern can be the drop - every drop is remixed
      }
      const pSec = this.forDrop ? 0 : { calm: .15, mid: .3, hard: .45 }[mood] * (flavor === 'techno' ? .5 : flavor === 'peak' ? 1.15 : 1);   /* try=classic drop: usually a 2nd layer on top */
      let g2 = -1;
      const solo = G[g1].strokes || G[g1].showpiece || G[g1].monster || G[g1].crowd || isJourneyGen(G[g1]);    /* drawings & showpieces are never blended with a 2nd pattern */
      if(!solo && Math.random() < (S.show === 'gathering' ? .3 : pSec)){
        const c = [...Array(NG).keys()].filter(i => i !== g1 && ok(i) && (!G[i].text || S.show === 'gathering') && (S.show !== 'gathering' || G[i].style !== 'psy') && G[i].sec > 0 && !(G[i].cost >= 2 && G[g1].cost >= 2) && !(G[i].cost >= 3));
        if(c.length) g2 = S.smart && S.show !== 'gathering' ? A.SMART.pick(c, i => A.SMART.score(A.SMART.GEN[G[i].name] || []) + .5 * Math.log(G[i].sec + .05) + .5 * Math.log(recent(i)) + .3 * Math.log(psyP(i) + .05) - .6 * Math.log1p(PLAYED.n(G[i].name)), .3, c.length).i   /* every overlay can be chosen; shown ones step back */ : wpick(c, i => G[i].sec * (.3 + fit(G[i])) * recent(i) * psyP(i));
      }
      const L1 = this.makeLayer(g1, true, mood, flavor);
      if(this.pfRemix){ this.pfRemix = false;                                         // REMIX: every appearance looks like a different pattern -
        L1.xf = wpick([0, 1, 2, 3, 4, 5, 6], k => [2.5, 1.2, 1.5, 0, 0, .5, .5][k]);   // clean options only (polar often comes out black, tiling carpets the wall)    // a new symmetry (kaleidoscope / mirror / tunnel / tiling / swirl / fisheye),
        L1.xn = L1.xf === 1 ? pick([5, 6, 7, 8, 10, 12]) : L1.xf === 2 ? rnd(0, 1) : L1.xf === 3 ? pick([1, 2, 3]) : L1.xf === 4 ? pick([2, 3, 4]) : L1.xf === 5 ? rnd(1.5, 4) : L1.xf === 6 ? rnd(1.5, 3) : 1;
        L1.xrot0 = rnd(0, 6.28); L1.xrotSpd = rnd(-.2, .2); L1.xzoom = rnd(.7, 1.4); L1.speed = rnd(1, 1.3); L1.punch = rnd(1, 1.4);   // new genome (seed), angle, scale, speed
      }
      const L2 = g2 >= 0 ? this.makeLayer(g2, false, mood, flavor) : null;
      const ov = g2 >= 0 && OVERLAY[G[g2].name];
      const blend = g2 < 0 ? 0 : ov ? wpick([0, 1, 2, 3, 4, 5], b => [4, 4, 2, .7, .5, .4][b]) : wpick([0, 1, 2, 3, 4, 5], b => [1, 1.5, 1, 2, 2, 2.5][b]);
      const pg = G[g1];
      const combo = {
        L: [L1, L2], blend, amt2: g2 < 0 ? 0 : rnd(.6, 1),
        fb: clamp(pg.fb + rnd(-.12, .12) + (mood === 'calm' ? .1 : 0), 0, .78),
        fbZoom: pg.zoom + rnd(-.004, .008), fbRot: Math.random() < .3 ? rnd(-.006, .006) : 0, fbHue: Math.random() < .5 ? rnd(0, .04) : 0,
        fx: {
          edge: Math.random() < (mood === 'hard' ? .15 : .08) && pg.name !== 'AEIOU' ? rnd(.5, .9) : 0,
          sort: Math.random() < .1 ? rnd(.4, .8) : 0, sortAng: pick([Math.PI / 2, -Math.PI / 2, 0, Math.PI]),
          glitch: Math.random() < .2 ? rnd(.3, .6) : 0, sparkle: rnd(.5, 1), invertOnDrop: Math.random() < .35   /* glitch slices: a rare spice, not on every snare of every scene */
        },
        pal: S.smart ? A.SMART.pick([...PALETTES.keys()].filter(i => !/^HARMONY/.test(PALETTES[i].name)), i => A.SMART.score(A.SMART.PAL[PALETTES[i].name] || [.5, .5, .5, .5, .5, .5, .5, .5]) + (FLAVOR_PALS[flavor].indexOf(i) >= 0 ? .4 : -.8) + (PALETTES[i].name === 'TECHNO WHITE' ? -9 : 0) + ((D.B || D.A) && i === (D.B || D.A).pal ? -1.5 : 0) + (D.back.length && i === D.back[D.back.length - 1].pal ? -.6 : 0), .3, 6).i   /* fresh colours each scene */
             : wpick([...PALETTES.keys()].filter(i => !/^HARMONY/.test(PALETTES[i].name)), i => FLAVOR_PALS[flavor].indexOf(i) >= 0 ? 4 : ((mood === 'calm' ? CALM_PALS : HARD_PALS).indexOf(i) >= 0 && flavor === 'peak' ? 2 : .05)),
        mood, flavor, show: S.show, score: this.lastScore || 0
      };
      if(S.show !== 'gathering' && Math.random() < .7) combo.pal = harmonyPalette(mood, flavor);   // colour theory: a fresh harmony (presets stay in the mix)
      if(S.smart){ const SD = A.SMART.D.v; if(combo.fx.edge) combo.fx.edge *= A.SMART.score(A.SMART.FX.edge) > 0 ? 1 : 0; if(combo.fx.sort) combo.fx.sort *= A.SMART.score(A.SMART.FX.sort) > .2 ? 1 : 0; }
      if(S.show === 'gathering'){ L1.speed *= .6; if(L2) L2.speed *= .6; combo.fx.edge = 0; combo.fx.sort = 0; combo.fx.glitch *= .3; }
      if(isJourney(combo)){ combo.L[1] = null; combo.amt2 = 0; combo.fx.edge = 0; combo.fx.sort = 0; combo.fx.glitch = 0; }   // a clean journey
      if(flavor === 'techno'){ combo.fx.edge = 0; combo.fx.sort = 0; combo.fbHue = 0; combo.fb = Math.min(combo.fb, .45); }
      const sig = g1 + '-' + g2 + '-' + L1.xf;
      combo.sig = sig;
      best = combo;
      if(this.hist.indexOf(sig) < 0) break;
    }
    return best;
  },

  describe(c){
    if(!c) return '';
    const l = L => G[L.g].name + (L.xf ? '(' + XF_NAMES[L.xf] + (L.xf === 1 ? L.xn : '') + ')' : '');
    return l(c.L[0]) + (c.L[1] ? ' ' + BLEND_NAMES[c.blend] + ' ' + l(c.L[1]) : '') +
      (c.fx.edge ? ' +edge' : '') + (c.fx.sort ? ' +sort' : '') + '  [' + PALETTES[c.pal].name + ']';
  },

  _push(c){
    if(c.isVar){ delete c.isVar; setPalette(c.pal, false); return; }   // a VARIATION of the same pattern (morph-copy): not a new scene - keeps the scene's timer (it used to reset it, so a pattern stayed ~1 min)
    FAMH.push(famOf(G[c.L[0].g].name)); if(FAMH.length > 15) FAMH.shift();
    if(famOf(G[c.L[0].g].name) === 'CR'){ CROWD_T.t = Date.now(); try { localStorage.setItem('aeiou.crowdT', String(CROWD_T.t)); } catch(e){} }
    PLAYED.add(G[c.L[0].g].name, 1); if(c.L[1]) PLAYED.add(G[c.L[1].g].name, .7);
    try { { const now = performance.now() / 1000;      /* scene log for the operator / diagnostics */
      LOGWS.send({ type: 'plan_event', ev: 'scene', what: c.L.map(L => L && G[L.g].name).filter(Boolean).join('+') + ' [' + PALETTES[c.pal].name + ']',
        held: this.lastNewT ? +(now - this.lastNewT).toFixed(1) : 0, bars: Math.round((audio.lastBeatInt - this.lastNewBeat) / 4), show: S.show, hold: audio.lastBeatInt < this.hold,
        why: (CH.log || []).slice(-1)[0] || '', layers: LY.sig || '', v: 'b38' + (TRY.size ? ' try=' + [...TRY].join(',') : '') }); } } catch(e){}
    this.hist.push(c.sig); if(this.hist.length > 12) this.hist.shift();
    this.genHist.push(c.L[0].g); if(c.L[1]) this.genHist.push(c.L[1].g);
    while(this.genHist.length > (TRY.has('classic') ? 48 : 10)) this.genHist.shift();   // try=classic: a longer memory (no repeats)
    this.sinceAEIOU = (G[c.L[0].g].name === 'AEIOU' || (c.L[1] && G[c.L[1].g].name === 'AEIOU')) ? 0 : this.sinceAEIOU + 1;
    this.lastNewBeat = audio.lastBeatInt; this.lastNewT = performance.now() / 1000;
    if(this.A){ this.back.push(this.A); if(this.back.length > 20) this.back.shift(); }
    setPalette(c.pal, false);
    toast(this.describe(c));
  },
  cut(c){ if(preDrop() && !this.dropping) return; this.q = null; this._push(c); this.A = c; this.B = null; this.mix = 0; },
  // a fade starts on the bar's "1" and never interrupts a running one (the newest request waits for it to finish)
  fade(c, dur, trans, now){
    if(preDrop() && !this.dropping) return;                       // try=classic: a drop is coming - hold the scene for it
    const b = audio.lastBeatInt, F = audio.F;
    if(!now && (b - this.lastNewBeat < 16 || this.B) && this.lastNewT) return;   /* every scene is seen for 4+ bars; drops cut, manual picks pass */
    const toDown = F && F.downAnchor !== undefined ? (((F.downAnchor - b) % 4) + 4) % 4 : (4 - b % 4) % 4;
    this.q = { c, dur: Math.max(.05, dur), trans, beat: now ? b : b + toDown };
    if(now && TRY.has('classic') && this.B && S.auto){ this.q.beat = b; return; }   // try=classic: never jump a running morph - queue right behind it
    if(now){ if(this.B){ this.A = this.B; this.B = null; } const q = this.q; this.q = null; this._startFade(q); }   // operator picks start instantly
  },
  _startFade(q){
    if(!q.evo) this._push(q.c);
    this.B = q.c; this.mix = 0; this.dur = q.dur;
    this.trans = q.trans === undefined ? (Math.random() * 4) | 0 : q.trans;
    // ENTRANCES / EXITS: the new scene travels in while the old one leaves (slide / fly-through / spin / drop)
    this.mt = 0;
    // tunnel -> tunnel: usually the DROP-OFF (fly out onto it), sometimes ONE continuous tunnel - by vibe: the more driving the music, the more drop-offs
    const jj = TRY.has('classic') && !q.evo && isJourney(this.A) && isJourney(q.c);
    const handoff = jj && Math.random() < .4 - .3 * clamp((audio.F.energy || 0) * 1.4 - .3, 0, 1);
    if(journeyOn() && q.c.L[0] && !q.evo){ const F = audio.F, b = audio.lastBeatInt; q.c.L[0].ride = { b0: b + (F.downAnchor !== undefined ? (((F.downAnchor - b) % 4) + 4) % 4 : 0) }; q.c.midDone = true; q.c.L[0].ma = null; this.mt = 2; this.mdir = [1, 0]; this.trans = 0; if(isJourney(this.A)){ this.dur = Math.min(this.dur, beatSec() * 1.5); this.A.exitBoost = true; } }
    else if(handoff){                                              // try=classic: tunnel -> tunnel = ONE continuous tunnel (sometimes):
      this.mt = 0; this.trans = 10; this.dur = Math.max(this.dur, beatSec() * 6); }  // the next starts at this one's vanishing point (no fly-out)
    else if(!q.evo && isJourney(this.A)){ this.mt = 2; this.mdir = [1, 0]; this.trans = 0; this.dur = Math.min(this.dur, beatSec() * (TRY.has('tunnel') ? 4 : 1.5)); this.A.exitBoost = true; }   // leaving a journey: a warp-speed exit
    else if(TRY.has('classic') && q.trans === undefined){         // try=classic: ONE CONTINUOUS JOURNEY - every change MORPHS
      // MORPH / CONVERGE stay the backbone; the showpieces (shatter, shockwave, kaleido, vortex, tile flip, burn, glitch, portal, swarm)
      // are weighted by the music's energy, and the same transition never runs twice in a row
      const hot = clamp((audio.F.energy || 0) * 1.4 - .3, 0, 1), TR = [9, 8, 4, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19];
      const TW = { 9: 4, 8: 2, 4: .5, 7: .5, 11: .6 + hot * 1.6, 12: .6 + hot * 1.4, 13: 1.4 - hot * .6, 14: 1.2 - hot * .4, 15: .5 + hot * 1.2, 16: 1.2 - hot * .5, 17: hot * 1.2, 18: 1.2, 19: 1.3 - hot * .5 };
      this.trans = wpick(TR, k => k === this.lastTrans ? 0 : TW[k]);
      this.dur = Math.max(this.dur, beatSec() * ({ 12: 4, 17: 4, 11: 4, 15: 4 }[this.trans] || 6));   // beat-hit showpieces 1 bar, the flowing ones 1.5 bars
    }
    else if(q.trans === undefined && Math.random() < .33){   /* an extra variation: about a third of transitions travel */
      const orient = q.c.L[0] && G[q.c.L[0].g].orient;
      this.mt = wpick([1, 2, 3, 4], k => [2, 2, orient ? 0 : 1.5, 1][k - 1]);
      this.mdir = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); this.trans = 0;
    }
    if(handoff && journeyOn()){ this.mt = 0; this.A.exitBoost = false; this.trans = 10; this.dur = Math.max(this.dur, beatSec() * 6); }   // journey mode: the same one-tunnel handoff
    this.tseed = Math.random(); this.lastTrans = this.trans;
  },
  // small musical variation on phrase boundaries - same layers, new flavour
  vary(){
    if(preDrop()) return;
    if(TRY.has('classic')){                                       // try=classic: a variation MORPHS in (applied to a copy), never snaps
      if(this.B || !this.A) return;                               // (mid-transition: leave it alone rather than jump)
      const c2 = structuredClone(this.A); this._vary(c2); c2.isVar = true; this.fade(c2, beatSec() * 4, 9, true); return;
    }
    this._vary(this.B || this.A);
  },
  _vary(c){
    if(!c) return;
    const r = Math.random();
    const L = c.L[0];
    if(r < .3){ const nl = this.makeLayer(L.g, true, c.mood, c.flavor); L.xf = nl.xf; L.xn = nl.xn; L.xrotSpd = nl.xrotSpd; toast('vary: ' + XF_NAMES[L.xf]); }
    else if(r < .5){ const fp = FLAVOR_PALS[c.flavor || 'peak']; c.pal = fp[(fp.indexOf(c.pal) + 1 + ((Math.random() * (fp.length - 1)) | 0)) % fp.length]; setPalette(c.pal, false); toast('vary: palette ' + PALETTES[c.pal].name); }
    else if(r < .65){ L.route = this.makeLayer(L.g, true, c.mood).route; if(c.L[1]) c.L[1].route = this.makeLayer(c.L[1].g, false, c.mood).route; toast('vary: modulation re-routed'); }
    else if(r < .8 && !isJourney(c)){ c.fx.edge = c.fx.edge ? 0 : rnd(.4, .8); toast('vary: outline ' + (c.fx.edge ? 'on' : 'off')); }
    else if(c.L[1]){ c.blend = (c.blend + 1 + ((Math.random() * 5) | 0)) % 6; toast('vary: blend ' + BLEND_NAMES[c.blend]); }
    else { L.xn = L.xf === 1 ? pick([3, 4, 6, 8, 12]) : L.xn; L.seed = Math.random(); toast('vary: reseed'); }
  },
  update(dt){
    for(const c of [this.A, this.B]) if(c && c.amt2T !== undefined){ c.amt2 += (c.amt2T - c.amt2) * (1 - Math.exp(-dt / (beatSec() * 2))); if(c.amt2T === 0 && c.amt2 < .02 && c.L[1]){ c.L[1] = null; c.amt2 = 0; c.amt2T = undefined; } }
    if(this.B){
      this.mix += dt / this.dur;
      if(this.mix >= 1){ this.A = this.B; this.B = null; this.mix = 0; }
    }
    if(!this.B && this.q && audio.lastBeatInt >= this.q.beat){ const q = this.q; this.q = null; this._startFade(q); }
  }
};

// ------------------------------------------------------------------ COLOUR THEORY: generated harmony palettes
// A scene's palette is built from a colour-harmony scheme around a base hue: analogous (neighbours: smooth), split-complementary
// (one hue + the two beside its opposite), complementary (opposites: punch) or triadic (three evenly spaced: festive). The base hue
// keeps moving round the colour wheel (never near the last few scenes' hues); calm music leans analogous, peaks complementary /
// triadic; techno keeps to its moodier hues, psy gets the whole wheel. Fully saturated neon - never white.
// The scheme's 3 colours are fitted EXACTLY by the shaders' cosine palette pal(t) = a + b cos(2pi (t + d)) at t = 0, 1/3, 2/3.
const HARM = { hues: [], slot: 0, idx: [PALETTES.length, PALETTES.length + 1] };
PALETTES.push({ name: 'HARMONY', p: PALETTES[0].p }, { name: 'HARMONY', p: PALETTES[0].p });
function hsv(h, s, v){ const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
function harmonyPalette(mood, flavor){
  const hd = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
  const TECH = [0, .025, .07, .5, .54, .6, .7, .78, .84, .92];            // reds, amber, cyans, blues, violets, magentas (no lime/yellow mush)
  let h = 0;
  for(let k = 0; k < 16; k++){
    h = flavor === 'techno' ? TECH[(Math.random() * TECH.length) | 0] + (Math.random() - .5) * .02 : Math.random();
    if(!HARM.hues.some(x => hd(x, h) < .1)) break;                         // a hue far from the last few scenes
  }
  HARM.hues.push(h); if(HARM.hues.length > 5) HARM.hues.shift();
  const hot = mood === 'hard' || hype > .5;
  const scheme = mood === 'calm' ? wpick(['ana', 'split', 'comp'], k => ({ ana: 3, split: 1, comp: .5 })[k])
               : hot ? wpick(['comp', 'tri', 'split', 'ana'], k => ({ comp: 2, tri: 2, split: 1.5, ana: .5 })[k])
               : wpick(['ana', 'split', 'comp', 'tri'], k => ({ ana: 2, split: 1.5, comp: 1.2, tri: 1 })[k]);
  const off = { ana: [0, .07, .14], split: [0, .42, .58], comp: [0, .5, .04], tri: [0, 1 / 3, 2 / 3] }[scheme];
  const cols = off.map((o, k) => hsv((h + o) % 1, k === 1 ? .95 : 1, k === 2 ? .9 : 1));
  const a = [], b = [], d = [];
  for(let ch = 0; ch < 3; ch++){
    const y0 = cols[0][ch], y1 = cols[1][ch], y2 = cols[2][ch];
    const m = (y0 + y1 + y2) / 3, B = y0 - m, C = (y1 - y2) / Math.sqrt(3);
    let amp = Math.hypot(B, C); amp = Math.min(amp, m + .3, 1.25 - m);       // vivid: may dip a little below black between anchors (reads as dark)
    a.push(m); b.push(amp); d.push(-Math.atan2(C, B) / (2 * Math.PI));
  }
  HARM.slot ^= 1; const idx = HARM.idx[HARM.slot];
  PALETTES[idx] = { name: 'HARMONY ' + scheme, p: [a, b, [1, 1, 1], d] };
  return idx;
}
let palIdx = 0, palFrom = PALETTES[0].p, palMix = 1;
function setPalette(i, instant){
  palFrom = instant ? PALETTES[i].p : currentPalette();
  palIdx = i; palMix = instant ? 1 : 0;
}
function currentPalette(){
  const t = palMix * palMix * (3 - 2 * palMix), to = PALETTES[palIdx].p, dr = .04 * Math.sin(performance.now() / 1000 * .045);
  return [0, 1, 2, 3].map(k => [0, 1, 2].map(c => lerp(palFrom[k][c], to[k][c], t) + (k === 3 ? dr : 0)));   // hues drift slowly: colours never freeze
}

// ------------------------------------------------------------------ show state
let mtLvl = .3, mt = 0, flash = 0, flashCol = [1, 1, 1], master = 1, blackout = false, seq = 0, calm = 0, invertPulse = 0;
let midiMaster = 1, midiFb = 1, midiAmt2 = 1, midiGlitch = 1, midiEdge = -1, midiHue = 0;
let lastState = null;
const beatSec = () => 60 / audio.bpm;

function handleEvents(){
  const F = audio.F;
  for(let ev of F.events){
    // A/B ?try=classic,fakeout: the twin detector (Indian Spirit fix) drives the show and the perfection one is ignored; else the reverse
    if(/^classicb_/.test(ev)){ if(!TRY.has('fakeout')) continue; ev = 'classic_' + ev.slice(9); }
    else if(/^classic_/.test(ev) && TRY.has('fakeout')) continue;
    if(ev === 'beat'){
      if(CH.whiteEndB !== undefined && audio.lastBeatInt >= CH.whiteEndB){   // try=classic: the white drop hit is over -> back to colour
        CH.whiteEndB = undefined;
        if(D.A && D.A.pal === 14){ const np = harmonyPalette('hard', D.A.flavor || FL.cur); D.A.pal = np; setPalette(np, false); }
      }
      const b = audio.lastBeatInt;
      { const F0 = audio.F; armTick(b, F0.downAnchor !== undefined ? (((F0.downAnchor - b) % 4) + 4) % 4 : (4 - b % 4) % 4); }
      if(SHOW.countAt >= 0){
        const left = SHOW.countAt - b;
        if(left <= 0) startParty('countdown'); else if(left <= 4) toast('PARTY IN ' + left);
      }
      // TIMELY CHANGE: ~10 s per scene on a 2-bar boundary, longer when the moment is good (max 30 s); drops / sections change it sooner
      { const toDown = F.downAnchor !== undefined ? (((F.downAnchor - b) % 4) + 4) % 4 : (4 - b % 4) % 4;
        if(!D.lastNewT){ D.lastNewT = performance.now() / 1000; D.lastNewBeat = b; }   /* the first scene after a load gets its full time */
        if(S.auto && S.show === 'party' && b >= D.hold && toDown === 0 && !D.B && !D.q &&
           ((TRY.has('classic') && F.phraseAnchor !== undefined ? ((b - F.phraseAnchor) % 16 + 16) % 16 === 0   /* try=classic: on the song's PHRASE boundary (4 bars) */
             : Math.round((b - D.lastNewBeat) / 4) % 2 === 0) || performance.now() / 1000 - D.lastNewT > (isJourney(D.A) ? 40 : TRY.has('classic') ? 14 : 30))){   /* every 2nd bar since the scene began */
          // ~10 s per scene, changing on a 2-bar boundary from its start; a good moment holds on (a build waits for its drop,
          // a drop scene keeps playing while the hype is high) - never longer than 30 s
          const held = performance.now() / 1000 - D.lastNewT, good = TRY.has('classic') ? F.build > .35 && held < 20 : F.build > .35 || hype > .6;   /* try=classic: only a build (waiting for its drop) holds a scene on, and never past 20 s */
          const jr = isJourney(D.A);                                             // a spatial journey gets ~20 s (and up to 40 s when good)
          if(held < (jr ? 19 : 9.5) || (good && held < (jr ? 40 : 30))) { /* keep it */ } else {
          const dens = LY.sig ? [...LY.sig].filter(x => x !== '.').length : 5, mx = Math.max(LY.maxD || 0, dens);
          const mood = F.breakdown ? 'calm' : dens >= mx && F.energy > .5 ? 'hard' : dens <= mx - 3 ? 'calm' : 'mid';
          const sc = mood !== 'calm' && performance.now() / 1000 - (CH.showT || -1e9) > 180 && Math.random() < .12 ? showpieceScene() : null;
          D.fade(sc || D.make(mood, undefined, (D.A || {}).flavor || FL.cur), beatSec() * 8);
          CH.note((sc ? 'showpiece ' + G[sc.L[0].g].name + ' / ' : '') + 'timely change after ' + Math.round((b - D.lastNewBeat) / 4) + ' bars (' + mood + ')');
        } } }
      // EVOLUTION: from its 2nd bar the pattern itself evolves through 2-3 subtle movements, one joining every 2 bars (zoom in,
      // spin, swirl, drift, breathe), each easing in - spread across the ~10 s scene, with a small pulse on every bar's "1"
      { const c = D.A;
        if(S.auto && S.show === 'party' && c && !D.B && !D.q && !c.midDone){
          c.midDone = true;
          const L0 = c.L[0], g0 = G[L0.g];
          if(!(g0.strokes || g0.showpiece || g0.monster || g0.crowd)){
            const flat = !g0.orient && L0.xf === 0, pool = flat ? ['push', 'pull', 'spin', 'tilt', 'swirl', 'twirl', 'drift', 'breathe', 'wobble', 'ripple', 'liquid', 'mirror', 'bulge', 'pinch']
              : ['push', 'pull', 'drift', 'breathe', 'wobble', 'ripple', 'liquid', 'tilt'];
            const calmV = F.energy < .45 && hype < .3, peakV = hype > .5 || F.energy > .8;
            const pool2 = calmV ? pool.filter(k => ['breathe', 'drift', 'pull', 'ripple', 'tilt'].indexOf(k) >= 0) : pool;
            const want = calmV ? 1 : peakV ? 3 : 2;
            const seq = []; while(seq.length < Math.min(pool2.length, want)){ const k = pick(pool2); if(seq.indexOf(k) < 0) seq.push(k); }
            L0.ma = { seq, b0: D.lastNewBeat + 4, dir: Math.random() < .5 ? 1 : -1 };
            if(seq.indexOf('swirl') >= 0 || seq.indexOf('twirl') >= 0){ L0.xf = 5; L0.xn = 0; }
            c.evo = { next: D.lastNewBeat + 8, n: 0 };                    // + 2 evolution stages (see EVOLVE below)
            CH.note('evolves: ' + seq.join(' > '));
          }
        } }
      // EVOLVE: twice per scene, 2 bars apart on the bar's "1", the pattern morphs (liquid / symmetry morph, 2 beats) into its
      // NEXT FORM - same family, a new genome, often more complex (more kaleidoscope folds, or blooming into symmetry)
      { const c = D.A, toD = F.downAnchor !== undefined ? (((F.downAnchor - b) % 4) + 4) % 4 : (4 - b % 4) % 4;
        if(S.auto && S.show === 'party' && c && c.evo && !D.B && !D.q && toD === 0 && b >= c.evo.next && c.evo.n < 2){
          const vibe = .15 + .4 * clamp((F.energy - .4) / .5, 0, 1) + .35 * hype + (b - (CH.layerB || -99) <= 8 ? .3 : 0);
          if(Math.random() > vibe){ c.evo.next = b + 8; c.evo.n++; } else {                // the music isn't moving: keep this form
          const c2 = structuredClone(c), L = c2.L[0], g0 = G[L.g];
          c2.evo = { next: b + 8, n: c.evo.n + 1 };
          L.seed = Math.random();                                         // the next form of the same creature
          if(L.xf === 1) L.xn = Math.min(16, Math.round(L.xn * (Math.random() < .5 ? 2 : 1.5)));
          else if(L.xf === 0 && !g0.orient && Math.random() < .35){ L.xf = 1; L.xn = pick([4, 6, 8]); }
          D.q = { c: c2, dur: beatSec() * (TRY.has('classic') ? 4 : 2), trans: TRY.has('classic') ? 9 : L.xf === 1 ? 7 : 4, beat: b, evo: true };   // try=classic: the next form MORPHS in
          CH.note('evolves: stage ' + (c2.evo.n + 1));
        } } }
      // FALLBACK only: no musical change for 4+ phrases -> gentle evolution (never a full combo jump)
      if(S.auto && b >= D.hold && b % S.phrase === 0 && b - CH.lastAny >= S.phrase * 4 && b - CH.lastVaryFallback >= S.phrase){
        CH.lastVaryFallback = b; D.vary(); CH.note('evolve (no change for ' + Math.round((b - CH.lastAny) / 4) + ' bars)');
      }
      if(S.autoPal && b % 16 === 8 && !(D.A && D.A.mood === 'calm')) { /* palette stays tied to combo; gentle drift */ }
    } else if(ev === 'kick'){
      flash = Math.max(flash, S.flashAmt * 0.05 * F.kick * hype * (1 - calm * .7));   // kick flash only around drops / peaks
      { const dh = danceH(); if(dh > 0) flash = Math.max(flash, (.12 + .3 * S.flashAmt) * dh * F.kick); }   // try=classic: every kick of the drop flashes
      flashCol = currentPalette()[0].slice();
    } else if(ev === 'drop'){
      if(S.show === 'gathering'){ if(SHOW.armDrop){ startParty('drop'); } else if(S.auto){ D.fade(D.make('mid'), beatSec() * 4); } }
      else triggerDrop(true, 'reactor drop');
    } else if(ev === 'classic_dip' || ev === 'classic_back'){       // try=classic: the show BREATHES with the low end between drops
      if(!TRY.has('classic') || IS_OUTPUT || S.show !== 'party') continue;
      const c0 = (audio.reactor && audio.reactor.latest) || {}, c = { classic: TRY.has('fakeout') ? c0.classicb : c0.classic };
      if(ev === 'classic_dip'){ CH.dipOn = true; CH.dipT = performance.now() / 1000; }
      else {
        const depth = +((c.classic && c.classic.depth) || 0), k = clamp(depth / 24, .2, 1);
        CH.dipOn = false; CH.preDropT = 0; CH.backT = performance.now() / 1000; CH.backK = k;          // the beat picks up again: a re-punch sized by the dip
        flash = Math.max(flash, (0.15 + 0.35 * k) * S.flashAmt); flashCol = currentPalette()[0].slice();
        const down = +((c.classic && c.classic.down) || 0);
        if(S.auto && audio.lastBeatInt - D.lastNewBeat >= 4){                          // the beat picks up = a new section: a new pattern ON the kick
          if(down >= 1 || depth >= 8){ D.fade(D.make(hype > .4 ? 'hard' : 'mid', undefined, (D.A || {}).flavor || FL.cur), beatSec() * 3, 8, true); CH.note('pick-up: the new pattern merges in on the kick'); }
          else D.vary();
        }
        CH.note('pick-up after a ' + depth.toFixed(0) + ' dB dip');
      }
      LOGWS.send({ type: 'plan_event', ev: 'classic', src: 'show', k: ev.slice(8) });
    } else if(ev === 'classic_drop' || ev === 'classic_build' || ev === 'classic_reset'){   // the classical raw-mix detector (reactor)
      if(!TRY.has('classic') || IS_OUTPUT) continue;
      const c = (audio.reactor && audio.reactor.latest && (TRY.has('fakeout') ? audio.reactor.latest.classicb : audio.reactor.latest.classic)) || {};
      LOGWS.send({ type: 'plan_event', ev: 'classic', src: 'show', k: ev.slice(8), depth: c.depth, down: c.down, why: c.why });
      if(ev === 'classic_drop') CH.dipOn = false;
      if(ev === 'classic_drop' && S.show === 'party') triggerDrop(true, 'classic: low end slams back after ' + (c.down || '?') + ' s down (' + (c.depth || '?') + ' dB), build: ' + (c.why || '?'), c.depth !== undefined ? clamp((c.depth - 8) / 24, 0, 1) : undefined);
      else if(ev === 'classic_build'){ CH.preDropT = performance.now() / 1000; CH.note('classic: build in the vacuum - holding the scene for the drop'); }
    } else if(ev === 'breakdown'){
      if(S.auto && audio.lastBeatInt >= D.hold) D.fade(D.make('calm', undefined, FL.cur === 'peak' ? chooseFlavor(false) : FL.cur), beatSec() * (FL.cur === 'psy' ? 16 : 8), 1);
      toast('BREAKDOWN');
    } else if(ev === 'return'){
      if(!blackout) master = 1;                       // punch back in
      const qd = F.lastQuietDur || 0;
      if(S.show === 'gathering'){ if(S.auto && qd > 2.5) D.cut(D.make('mid')); }
      else if(qd > 2.5) onChange({ kind: 'track_change', mag: 3, src: 'local', t: performance.now() / 1000 });
      else if(S.auto) triggerDrop(true, 'music back after ' + qd.toFixed(1) + ' s stop');   // pre-drop stop-time -> explode out of the dark
    } else if(ev === 'change'){
      onChange(audio.lastChange);
    } else if(ev === 'reactor-on'){ toast('External reactor: LIVE'); }
    else if(ev === 'reactor-off'){ if(S.reactor) toast('Reactor silent - using in-browser analysis'); }
  }
}

// ------------------------------------------------------------------ ROOM-SPACE travelling effects (need the mapping room model)
const ROOM_MODES = ['SWEEP', 'ORBS', 'CORNER', 'ANAMORPH', 'SWARM'];
const RS = { mode: -1, amt: 0, tgt: 0, dir: 1, n: 1, seed: .3, until: -1, why: '' };
function roomPick(kind){
  const fl = (D.B || D.A || {}).flavor || FL.cur;
  const bias = { techno: { SWEEP: .5, CORNER: .4 }, psy: { ORBS: .5, SWARM: .5 }, peak: { ANAMORPH: .5, ORBS: .3 } }[fl] || {};
  const allowed = kind === 'build' ? ['SWEEP', 'ORBS', 'CORNER'] : kind === 'drop' ? ['ORBS', 'SWARM', 'ANAMORPH', 'SWEEP'] : ROOM_MODES;
  const pk = A.SMART.pick(allowed.map(n => ROOM_MODES.indexOf(n)), i => (S.smart ? A.SMART.score(A.SMART.ROOM[ROOM_MODES[i]]) : 0) + (bias[ROOM_MODES[i]] || 0) + Math.random() * .2 - (i === RS.mode ? .3 : 0), .15, 4);
  return pk.i;
}
function roomStart(kind, beats){
  RS.mode = roomPick(kind); RS.seed = Math.random(); RS.why = kind;
  RS.n = kind === 'drop' ? 3 + (Math.random() < .5 ? 1 : 0) : 1;
  RS.tgt = kind === 'drop' ? 1 : kind === 'build' ? .5 : .8;
  RS.until = audio.lastBeatInt + (beats || 32);
}
function roomUpdate(dt, F){
  const b = audio.lastBeatInt;
  if(S.show === 'gathering'){ if(RS.mode !== 1 || RS.why !== 'gathering'){ RS.mode = 1; RS.n = 1; RS.why = 'gathering'; } RS.tgt = .45; RS.until = b + 999; }
  else {
    if(RS.why === 'gathering'){ RS.tgt = 0; RS.why = ''; }
    if(F.build > .3 && RS.why !== 'build' && RS.why !== 'drop'){ roomStart('build', 64); }
    if(RS.why === 'build') RS.tgt = .35 + .65 * F.build;
    if(b >= RS.until && RS.why !== 'build') RS.tgt = 0;
    if(RS.why === 'build' && F.build < .05 && !F.breakdown) RS.tgt = 0;
  }
  RS.amt += (RS.tgt - RS.amt) * (1 - Math.exp(-dt / (RS.tgt > RS.amt ? .25 : 1.2)));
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
  triggerDrop(why !== 'drop', 'party start');
  if(A.AI){ A.AI.phase('party'); }
  if(why === 'drop') { const c = D.make('hard', undefined, chooseFlavor(true)); D.cut(c); }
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
  if(S.show === 'gathering' && !/track_change|timbre|bass/.test(c.kind)){ CH.lastAny = audio.lastBeatInt; return; }
  const b = audio.lastBeatInt, F = audio.F;
  CH.lastAny = b;
  const label = c.kind + ' ' + c.mag.toFixed(1) + (c.src === 'reactor' ? ' (reactor)' : '');
  if(!S.auto || b < D.hold){ CH.note('change: ' + label + ' (manual hold)'); return; }
  // a scene is seen for at least 8 bars before an ordinary change replaces it; small tweaks at most every 4 bars
  const fresh = b - D.lastNewBeat < 32 || !!D.q, medOk = !fresh && b - CH.lastMedium >= 32, smallOk = b - CH.lastSmall >= 16;
  const mk = (mood, fl) => D.make(mood, undefined, fl || (D.B || D.A).flavor || FL.cur);
  switch(c.kind){
    case 'kick_return': case 'kick_in':
      if(performance.now() / 1000 - audio.lastDrop > 4 && CH.kickAwayB !== undefined && b - CH.kickAwayB >= 8 && b - D.lastNewBeat >= 16){ triggerDrop(true, 'kick return'); }   // the kick was really gone (2+ bars)
      CH.kickAwayB = undefined;
      CH.lastMedium = b; break;
    case 'kick_out':
      if(CH.kickAwayB === undefined) CH.kickAwayB = b;
      if(!fresh && (!F.breakdown || b - CH.lastMedium > 8)){ const fl = (D.B || D.A).flavor; D.fade(mk('calm', fl), beatSec() * (fl === 'psy' ? 16 : 8), 1); CH.lastMedium = b; }
      break;
    case 'track_change': {
      if(b - D.lastNewBeat < 8 || D.q) { CH.lastMedium = b; break; }   /* one new track = one change (silence-return + reactor both report it) */
      const fl = chooseFlavor(false), c2 = mk(F.energy > .55 ? 'hard' : 'mid', fl);
      D.fade(c2, beatSec() * (fl === 'psy' ? 8 : 4));
      CH.lastMedium = b; break;
    }
    case 'bass_change': case 'timbre_change': case 'change':
      if(c.mag >= 2.2 && medOk && LY.warm < 8){
        const fl = (D.B || D.A).flavor || FL.cur, mood = F.breakdown ? 'calm' : (F.energy > .55 ? 'hard' : 'mid'), c2 = mk(mood, fl);
        D.fade(c2, beatSec() * (fl === 'psy' ? 8 : 4));
        CH.lastMedium = b;
      } else if(smallOk){ D.vary(); CH.lastSmall = b; }
      break;
    default:   // layer_in / layer_out / hats_* : small
      if(smallOk){ D.vary(); CH.lastSmall = b; }
  }
  if(A.mapping && A.mapping.onChange) A.mapping.onChange(LY.warm >= 8 && !/track|kick/.test(c.kind) ? { kind: 'layer_in', mag: 1.5 } : c);
  RS.dir = -RS.dir;
  if(/timbre|bass|track/.test(c.kind) && c.mag >= 2.2 && RS.amt < .1 && Math.random() < .35) roomStart('change', 32);
  CH.note('change: ' + label);
}

// SHOWPIECES: giant neon face masks + dragons (drawing engine). Staged alone; rare by default, M key = one now
function showpieceScene(){
  const shows = G.map((g, i) => (g.monster || g.showpiece) && R.genOk(i) && (!g.strokes || (A.STROKES && A.STROKES.ready())) && (!g.dancer || (A.DANCERS && A.DANCERS.ready(g.dancer))) && (!g.glyph || (A.OM && A.OM.ready() && FL.cur === 'psy')) ? i : -1).filter(i => i >= 0);   /* the Om: psychedelic music only */
  if(!shows.length) return null;
  const recent = CH.showLast || -1, cand = shows.filter(i => i !== recent), gi = (cand.length ? cand : shows)[(Math.random() * (cand.length || shows.length)) | 0];
  CH.showLast = gi; CH.showT = performance.now() / 1000;
  const c = D.make('hard', gi, chooseFlavor(true)); c.L[1] = null; c.amt2 = 0; return c;
}
// DROPS FROM THE MUSIC STUDY DETECTOR (try=drops): the same detector as study.html runs inside the show (beat captured from the
// sound, every bar compared with the song's own history); its DROP - the first kick with the low end back after a gap, ranked
// against this song's own gaps - is the ONLY drop source. The reactor's drop, kick-back, kick-return, the return after a stop and
// the energy surge no longer fire drops (they fired several fake drops a minute). Re-entries change nothing.
function armTick(){}
if(TRY.has('drops') && A.MUSICSTUDY && !IS_OUTPUT){
  A.MUSICSTUDY.init();
  A.MUSICSTUDY.onEvent = e => {
    if(e.k === 'release' || e.k === 'track' || e.k === 'section') LOGWS.send(Object.assign({ type: 'plan_event', ev: 'study', src: 'show' }, e));
    if(e.k === 'release' && e.kind === 'DROP' && S.show === 'party') triggerDrop(true, 'study: drop ' + Math.round(e.mag * 100) + '% (release ' + e.score + ', biggest: ' + (e.what || []).join(' ') + ')', e.mag);
  };
}
// try=stems: HYBRID. The director's own detectors still fire drops the instant they hear them (unchanged), but the STEMS judge
// them (js/stemdrop.js, needs reactor/stems.py on :8771): a drop only passes when the stems have heard a real build (armed);
// out of nowhere = vetoed. The stems' own drop (~1.5 s late) confirms it, or fires it if the director missed it.
// Without the stem service the director works exactly as before.
if(TRY.has('classic') && A.STEMBARS && !IS_OUTPUT) A.STEMBARS.start(audio);   // real-time instrument bars in the control panel, under the audio meter
if(TRY.has('stems') && A.STEMDROP && !IS_OUTPUT){
  A.STEMDROP.connect();
  A.STEMDROP.onEvent = e => {
    LOGWS.send(Object.assign({ type: 'plan_event', ev: 'stems', src: 'show' }, e));
    if(e.k === 'drop' && S.show === 'party'){
      const ago = performance.now() / 1000 - (CH.fastDropT || -1e9);
      if(ago < 4){ CH.note('stems: confirmed the drop (' + ago.toFixed(1) + ' s ago)'); CH.fastDropT = -1e9; }
      else triggerDrop(true, 'stems: missed by the director - ' + e.why);
    }
    else if(e.k === 'build' || e.k === 'cut') CH.note('stems: ' + e.k + ' (' + e.why + ')');
  };
  setInterval(() => { if(CH.fastDropT > 0 && performance.now() / 1000 - CH.fastDropT > 4){ CH.note('stems: did NOT confirm the drop at ' + CH.fastDropSrc); LOGWS.send({ type: 'plan_event', ev: 'stems', src: 'show', k: 'unconfirmed', why: CH.fastDropSrc }); CH.fastDropT = -1e9; } }, 500);
}
// BLACK-SCREEN WATCHDOG: once a second, 6 one-pixel rows of the FINISHED frame. If nothing is lit for 4 s while the music plays
// (no manual blackout, not a stop in the song) the cause is logged (scene, master, quiet, mix) and, if the pattern itself is
// dark (master is up), a new scene is cut in. Costs one tiny read-back per second.
const BW = { t: 0, n: 0, buf: null };
function blackWatch(){
  const now = performance.now() / 1000; if(now - BW.t < 1) return; BW.t = now;
  const gl = R.gl; if(!gl) return; const W = gl.drawingBufferWidth, Hh = gl.drawingBufferHeight;
  if(!BW.buf || BW.buf.length !== W * 4) BW.buf = new Uint8Array(W * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let mx = 0;
  for(let r = 1; r <= 6; r++){ gl.readPixels(0, Math.floor(Hh * r / 7), W, 1, gl.RGBA, gl.UNSIGNED_BYTE, BW.buf); for(let i = 0; i < BW.buf.length; i += 4) mx = Math.max(mx, BW.buf[i], BW.buf[i + 1], BW.buf[i + 2]); }
  const F = audio.F || {}, music = !F.silent && !((F.quiet || 0) > .8);
  BW.n = mx < 8 && music && !blackout ? BW.n + 1 : 0;
  if(BW.n !== 4) return;
  const what = D.describe(D.B || D.A), cause = master < .5 ? 'master dimmed (quiet ' + (F.quiet || 0).toFixed(1) + ' s, level ' + (F.level || 0).toFixed(2) + ')' : 'the pattern itself is black';
  LOGWS.send({ type: 'plan_event', ev: 'black', what, cause, master: +master.toFixed(2), mix: +(D.mix || 0).toFixed(2), quiet: +(F.quiet || 0).toFixed(2), level: +(F.level || 0).toFixed(3), maxpx: mx, show: S.show });
  CH.note('BLACK SCREEN 4 s: ' + what + ' - ' + cause);
  if(master >= .5 && S.auto && S.show === 'party') D.cut(D.make('mid', undefined, FL.cur));
}
function triggerDrop(auto, src, mag){
  if(TRY.has('drops') && auto && !/^study:/.test(src || '')) return;          // try=drops: only the study detector fires drops
  if(TRY.has('stems') && auto && !/^stems:/.test(src || '') && A.STEMDROP && A.STEMDROP.connected){   // try=stems: the stems judge
    // a real drop comes after a build AND the drums cutting out (recorded shows: every real drop had a cut within 8 s, the false
    // ones fired mid-build before it). A short cut right before the kick the stems only hear ~1.5 s later, so the live low end
    // going near silent in the last 2.5 s (vs its own level over the last 30 s) counts too - the show hears that instantly.
    const lo = CH.lowHist || [], med = lo.length ? lo.map(x => x[1]).sort((a, b) => a - b)[lo.length >> 1] : 0, nowS = performance.now() / 1000;
    const rawCut = lo.length > 60 && Math.min(...lo.filter(x => nowS - x[0] < 2.5).map(x => x[1])) < .25 * med;
    const why = !A.STEMDROP.armed() ? 'no build heard' : !(A.STEMDROP.cutRecent() || rawCut) ? 'build but the drums never cut' : '';
    if(why){ CH.note('stems vetoed a drop (' + (src || 'auto') + '): ' + why); LOGWS.send({ type: 'plan_event', ev: 'stems', src: 'show', k: 'veto', why: (src || 'auto') + ': ' + why }); return; }
    LOGWS.send({ type: 'plan_event', ev: 'stems', src: 'show', k: 'pass', why: (src || 'auto') + (A.STEMDROP.cutRecent() ? ' (stems heard the cut)' : ' (live low end cut)') });
  }
  const bNow = audio.lastBeatInt;
  const classic = /^classic:/.test(src || '');            // try=classic: the original director + the classical drops ON TOP
  if(TRY.has('classic') && auto && !classic && src !== 'party start'){   // try=classic: while the classical detector is IN a dip / build, the drop is its call.
    const n = performance.now() / 1000;                   // (logs: 24 of 175 classic drops had a director drop 2-12 s BEFORE them, stealing the hit)
    if((CH.dipOn && n - (CH.dipT || 0) < 20) || (CH.preDropT && n - CH.preDropT < 12)){
      CH.note('held for the classic drop (' + (src || 'auto') + ')'); LOGWS.send({ type: 'plan_event', ev: 'classic', src: 'show', k: 'held', why: src || 'auto' }); return; }
  }
  if(auto && !classic && bNow - (CH.lastDropB !== undefined ? CH.lastDropB : -999) < 32){ return; }   // (a classical drop always lands; the reactor spaces those itself)   /* a real drop never follows another within 8 bars */
  if(classic && performance.now() / 1000 - (CH.lastDropT || -1e9) < 2){                 // the director already dropped on this slam:
    CH.hypeMag = Math.max(CH.hypeMag || 0, mag === undefined ? 1 : clamp(.35 + .65 * mag, .35, 1)); CH.hypeT = performance.now() / 1000;   // confirm + size it, no second cut
    CH.danceT = performance.now() / 1000; CH.danceK = mag === undefined ? 1 : clamp(.55 + .45 * mag, .55, 1); flash = Math.max(flash, 1);   // the dance starts
    CH.note('classical drop confirms the drop'); return; }
  CH.lastDropT = performance.now() / 1000;
  if(classic){ CH.danceT = CH.lastDropT; CH.danceK = mag === undefined ? 1 : clamp(.55 + .45 * mag, .55, 1); }   // try=classic: the DROP DANCE
  CH.lastDropB = bNow; CH.note('drop (' + (src || (auto ? 'auto' : 'manual')) + ')');
  if(TRY.has('stems') && auto && !/^stems:/.test(src || '')){ CH.fastDropT = performance.now() / 1000; CH.fastDropSrc = src || 'auto'; }   // waits for the stems' confirmation
  if(A.mapping && A.mapping.hit) A.mapping.hit();
  CH.hypeMag = mag === undefined ? 1 : clamp(.35 + .65 * mag, .35, 1);       // try=drops: a smaller drop = a smaller hit (1 = this song's biggest)
  CH.hypeT = performance.now() / 1000;
  flash = Math.max(flash, (0.3 + 0.6 * S.flashAmt) * CH.hypeMag);
  if(classic) flash = Math.max(flash, 1);                                // a classical drop hits like a wall
  flashCol = [1, 1, 1];
  if(!auto) audio.drop = 1;
  D.forDrop = TRY.has('classic');                          // try=classic: every drop (director's or classical) picks hard, screen-filling
  let c = D.make('hard', undefined, chooseFlavor(true));
  if(TRY.has('drops') || TRY.has('stems') || classic) for(let k = 0; k < 6 && G[c.L[0].g].energy < .55; k++) c = D.make('hard', undefined, c.flavor);   // the drop scene: never a calm pattern
  D.forDrop = false;
  CH.dropHist = (CH.dropHist || []).concat(G[c.L[0].g].name).slice(-24);           // remembers the drop patterns (no repeats)
  // SHOWPIECE MOMENT: some drops (about 1 in 3, at most every 4 min) bring a giant neon face mask or a dragon, alone on stage
  if(auto && S.show === 'party' && !journeyOn() && CH.hypeMag > .8 && !TRY.has('classic') &&   /* try=classic: drops land on beat-locked patterns, never a showpiece */
     performance.now() / 1000 - (CH.showT || -1e9) > 180 && Math.random() < .5){
    const sc = showpieceScene(); if(sc){ c = sc; CH.note('showpiece: ' + G[c.L[0].g].name); } }
  // white is a MOMENT, not a scene colour (user: dark by default, white a rare treat): some drops hit white, never two in a row,
  // and in try=classic the white eases back to a colour after 2 bars (it used to stay up to 40 s, 4 white drops in a row once)
  const goWhite = Math.random() < .35 && !CH.lastDropWhite && !(G[c.L[0].g].monster || G[c.L[0].g].showpiece);
  if(goWhite){ c.pal = 14; if(TRY.has('classic')) CH.whiteEndB = audio.lastBeatInt + 8; }
  CH.lastDropWhite = goWhite;
  if(classic || TRY.has('classic')) CH.preDropT = 0;                     // the drop has landed: the hold is over
  if(S.auto || !auto){
    D.dropping = true;
    if(TRY.has('classic') && auto && !classic){ if(D.B) D.q = { c, dur: beatSec() * 2, trans: 9, beat: audio.lastBeatInt }; else D.fade(c, beatSec() * 2, 9, true); }   // try=classic: the director's own drops MORPH in (only the real, classical drop cuts behind its white hit)
    else D.cut(c);
    D.dropping = false; if(Math.random() < .7 && CH.hypeMag > .6) roomStart('drop', 16); }
  if(A.AI && S.show === 'party') A.AI.onBigDrop(S.aiEvery);
  if(c.fx.invertOnDrop || !auto) invertPulse = 1;
  toast('DROP! ' + D.describe(c));
}

// ------------------------------------------------------------------ LAYERS (the bars): what is playing right now
// Each bar (bass, low-mids, mids, highs, kick, snare, hats) is averaged over every musical bar and compared with how strong
// that layer usually is in this song. A layer coming IN or dropping OUT is the arrangement changing: on the bar's "1" the
// current pattern evolves with it (a layer joins = the pattern gains that part, leaves = it simplifies). The kick coming
// back after 2+ bars away is the drop.
const LY = { keys: ['bass', 'lowmid', 'mid', 'high', 'kick', 'snare', 'hat'], acc: {}, n: 0, ref: {}, on: {}, away: {}, held: {}, lastBar: -1, warm: 0,
  sig: '', sec: null, cand: null, cn: 0, secBars: 0, nSec: 0, maxD: 0, hist: [] };
function layersTick(dt){
  const F = audio.F;
  if(F.silent || (F.quiet || 0) > 2){ LY.warm = 0; LY.n = 0; for(const k of LY.keys) LY.acc[k] = 0; return; }
  for(const k of LY.keys) LY.acc[k] = (LY.acc[k] || 0) + (F[k] || 0) * dt;
  LY.n += dt;
  const b = audio.lastBeatInt, toDown = F.downAnchor !== undefined ? (((F.downAnchor - b) % 4) + 4) % 4 : (4 - b % 4) % 4;
  if(toDown !== 0 || b === LY.lastBar || LY.n < .3) return;
  LY.lastBar = b;
  const ins = [], outs = [], barLen = LY.n;
  for(const k of LY.keys){
    const v = LY.acc[k] / LY.n; LY.acc[k] = 0;
    const r = LY.ref[k] = Math.max(v, (LY.ref[k] || v) * Math.exp(-barLen / 90));     // this layer's usual strength in the song
    const was = !!LY.on[k];
    // a layer only counts as in / out once it held its previous state for 2+ bars (no flicker)
    if(!was && r > .04 && v > .45 * r){ LY.on[k] = true; if((LY.away[k] || 0) >= 2) ins.push([k, LY.away[k]]); LY.away[k] = 0; LY.held[k] = 0; }
    else if(was && v < .18 * r){ LY.on[k] = false; if((LY.held[k] || 0) >= 2) outs.push(k); }
    if(!LY.on[k]) LY.away[k] = (LY.away[k] || 0) + 1; else LY.held[k] = (LY.held[k] || 0) + 1;
  }
  LY.n = 0; LY.warm++;
  if(LY.warm > 4 && (ins.length || outs.length)) layersChanged(ins, outs);
  // ARRANGEMENT over time: which layers play, bar by bar. A new section = 2+ layers differ from the section's mix for 2 bars.
  const sig = LY.keys.map((k, i) => LY.on[k] ? 'BLMHKSh'[i] : '.').join('');
  LY.sig = sig; LY.hist.push(sig); if(LY.hist.length > 64) LY.hist.shift();
  const dist = (a, x) => { let d = 0; for(let i = 0; i < a.length; i++) if(a[i] !== x[i]) d++; return d; };
  if(LY.warm <= 4) return;
  if(LY.sec === null){ LY.sec = sig; LY.secBars = 0; LY.nSec = 1; return; }
  LY.secBars++;
  if(dist(sig, LY.sec) >= 2){
    if(LY.cand && dist(sig, LY.cand) <= 1) LY.cn++; else { LY.cand = sig; LY.cn = 1; }
    if(LY.cn >= 2){ const prev = LY.sec; LY.sec = LY.cand; LY.cand = null; LY.cn = 0; LY.secBars = 0; LY.nSec++; onArrangement(prev, LY.sec, dist); }
  } else { LY.cand = null; LY.cn = 0; }
}
// a new section of the song (from the bars) gets a fresh scene whose intensity follows how full the arrangement is
function onArrangement(prev, sig, dist){
  const c = D.B || D.A, dens = [...sig].filter(x => x !== '.').length;
  LY.maxD = Math.max(LY.maxD, dens);
  CH.note('section (bars): ' + prev + ' -> ' + sig);
  if(A.mapping && A.mapping.onChange) A.mapping.onChange({ kind: 'section', mag: 3 });
  if(!S.auto || S.show !== 'party' || audio.lastBeatInt < D.hold) return;
  if(audio.lastBeatInt - D.lastNewBeat < 16) return;                         // a section change needs the scene to have run 4 bars (layer flips can't churn scenes)
  // every section gets a FRESH scene (recalling earlier looks made techno tracks repeat the same patterns)
  const mood = dens >= LY.maxD ? 'hard' : dens <= Math.max(1, LY.maxD - 3) ? 'calm' : 'mid';
  D.fade(D.make(mood, undefined, (c || {}).flavor || FL.cur), beatSec() * 4);
  toast('new section: ' + sig + ' (' + mood + ')');
}
// a second animation joins a scene on top of its pattern (fades in over ~2 beats); returns its name or null
function addOverlay(c){
  const L0 = c.L[0]; if(c.L[1] || G[L0.g].strokes || G[L0.g].showpiece || G[L0.g].monster || G[L0.g].crowd || isJourney(c)) return null;
  const ok = i => R.genOk(i) && !G[i].text && G[i].sec > 0 && G[i].cost < 2 && i !== L0.g;
  const cand = [...Array(NG).keys()].filter(ok); if(!cand.length) return null;
  const g2 = wpick(cand, i => G[i].sec * (.3 + Math.exp(-Math.pow((G[i].energy - MOOD_E[c.mood || 'mid']) / .35, 2))) * Math.pow(1 + PLAYED.n(G[i].name), -1.6));
  c.L[1] = D.makeLayer(g2, false, c.mood, c.flavor); c.blend = OVERLAY[G[g2].name] ? 0 : wpick([0, 1, 3, 4], b => [3, 2, 1, 1][b]);
  c.amt2 = 0; c.amt2T = rnd(.4, .6); PLAYED.add(G[g2].name, .7);
  return G[g2].name;
}
function layersChanged(ins, outs){
  if(!S.auto || S.show !== 'party' || audio.lastBeatInt < D.hold) return;
  const smooth = TRY.has('classic') && !D.B && D.A && !preDrop();       // try=classic: the layer reaction is made on a COPY that morphs in
  const c = smooth ? structuredClone(D.A) : (D.B || D.A); if(!c) return;
  const kIn = ins.find(x => x[0] === 'kick');
  if(kIn && kIn[1] >= 4 && performance.now() / 1000 - audio.lastDrop > 16){                 // the beat was really gone (4+ bars)
    audio.lastDrop = performance.now() / 1000; triggerDrop(true, 'kick back after ' + kIn[1] + ' bars'); return;
  }
  const L0 = c.L[0], did = [], amt = () => (c.amt2T !== undefined ? c.amt2T : c.amt2);
  for(const [k, away] of ins){
    if(k === 'bass'){                                     // bass joins: a second pattern joins the picture (or the existing one rises)
      if(G[L0.g].strokes || G[L0.g].showpiece || G[L0.g].monster || G[L0.g].crowd){ /* solo pieces stay solo */ }
      else if(!c.L[1]){
        const nm = addOverlay(c); if(nm) did.push('bass in: + ' + nm);
      } else { c.amt2T = Math.min(1, amt() + .35); did.push('bass in: 2nd layer up'); }
      L0.route.bass = 'bass';
    }
    else if(k === 'hat'){                                 // hats: finer detail - more kaleidoscope folds, sparkle
      if(L0.xf === 1 && !c.xnBase){ c.xnBase = L0.xn; L0.xn = Math.min(16, L0.xn * 2); }
      c.fx.sparkle = Math.min(1.2, c.fx.sparkle + .4); L0.route.high = 'hat'; did.push('hats in: finer detail');
    }
    else if(k === 'high'){ c.fx.sparkle = Math.min(1.2, c.fx.sparkle + .3); L0.route.high = 'high'; did.push('highs in: sparkle'); }
    else if(k === 'snare'){ if(!c.fx.edge && !isJourney(c)) c.fx.edge = rnd(.45, .75); L0.route.mid = 'snare'; did.push('snare in: outline'); }
    else if(k === 'mid'){                                 // vocals / leads: the colours move to a sibling palette
      const fp = FLAVOR_PALS[c.flavor || 'peak'] || [...PALETTES.keys()];
      const np = fp[(fp.indexOf(c.pal) + 1 + ((Math.random() * Math.max(1, fp.length - 1)) | 0)) % fp.length];
      if(np !== undefined && np !== c.pal){ c.pal = np; setPalette(np, false); } L0.route.mid = 'mid'; did.push('mids in: colours move');
    }
    else if(k === 'lowmid'){ if(c.fbBase === undefined){ c.fbBase = c.fb; c.fb = Math.min(.78, c.fb + .15); } did.push('pads in: trails'); }
    else if(k === 'kick' && away >= 2){ L0.xrotSpd = -L0.xrotSpd; did.push('kick back: spin flips'); }
  }
  for(const k of outs){
    if(k === 'bass' && c.L[1]){ c.amt2T = 0; did.push('bass out: 2nd layer fades'); }
    else if(k === 'hat'){ if(c.xnBase){ L0.xn = c.xnBase; c.xnBase = 0; } c.fx.sparkle = Math.max(.3, c.fx.sparkle - .4); did.push('hats out'); }
    else if(k === 'high'){ c.fx.sparkle = Math.max(.3, c.fx.sparkle - .3); }
    else if(k === 'snare' && c.fx.edge){ c.fx.edge = 0; did.push('snare out: outline off'); }
    else if(k === 'lowmid' && c.fbBase !== undefined){ c.fb = c.fbBase; c.fbBase = undefined; did.push('pads out'); }
  }
  if(ins.length) CH.layerB = audio.lastBeatInt;
  if(did.length && A.mapping && A.mapping.onChange) A.mapping.onChange({ kind: 'layer_in', mag: 1.5 });
  if(did.length){ toast('layers: ' + did.join(', ')); CH.note('layers: ' + did.join(', ')); }
  if(smooth && did.length){
    if(did.some(s => /finer detail|outline|spin flips|hats out/.test(s))){ c.isVar = true; D.fade(c, beatSec() * 4, 9, true); }   // structural: folds / outline / spin -> MORPH
    else D.A = c;                                                             // small (sparkle, routing, a fading 2nd layer): no transition needed
  }
}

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
// entrance / exit motion during a transition: layers 0-1 leave, 2-3 arrive (u = how far from home)
function midMotion(L, src){
  const ma = src && src.ma; if(!L || !ma || !ma.seq) return;
  const bp = audio.F.beatPos || audio.lastBeatInt;
  ma.seq.forEach((k, j) => {
    const el = bp - (ma.b0 + 8 * j); if(el <= 0) return;                                     // movement j joins 2 bars after the previous one
    const u = el >= 8 ? 1 : (el / 8) * (el / 8) * (3 - 2 * el / 8);
    if(k === 'push') L.xzoom *= 1 - .16 * u;                                                 // the camera pushes in
    else if(k === 'pull') L.xzoom *= 1 + .14 * u;                                            // ... or eases back
    else if(k === 'tilt') L.xrot += .1 * u * Math.sin(el * .13);                             // rocks gently side to side
    else if(k === 'twirl') L.xn = .22 * u;                                                   // a light twist
    else if(k === 'pinch') L.bulge = -.45 * u;                                               // the centre opens out
    else if(k === 'spin') L.xrot += ma.dir * .04 * el * u;                                   // starts turning
    else if(k === 'swirl') L.xn = .4 * u;                                                    // twists into a swirl
    else if(k === 'drift'){ const o = L.xoff || [0, 0]; L.xoff = [o[0] + ma.dir * .09 * u * Math.sin(el * .09), o[1] + .05 * u * Math.cos(el * .07)]; }   // drifts
    else if(k === 'breathe') L.xzoom *= 1 + .08 * u * Math.sin(el * Math.PI / 2);          // breathes on the half-bar
    else if(k === 'wobble' || k === 'ripple' || k === 'liquid' || k === 'mirror'){ const w = L.warp ? L.warp.slice() : [0, 0, 0, 0]; const ix = ['wobble', 'ripple', 'liquid', 'mirror'].indexOf(k); w[ix] = u * [.65, .7, .6, .45][ix]; L.warp = w; }   // bends the pattern
    else if(k === 'bulge') L.bulge = .6 * u;
  });
  const da = audio.F.downAnchor !== undefined ? audio.F.downAnchor : 0;
  if(bp > ma.b0) L.xzoom *= 1 - .025 * Math.exp(-(((bp - da) % 4 + 4) % 4) * 3);           // a small pulse on every bar's "1" (real bar grid)
}
// JOURNEY RIDE (button / ; key): a roller-coaster flight through a spatial journey, 8 bars per lap, on the bar grid:
// climb (2 bars, slow, tilting up) -> crest (1 bar, hangs) -> DROP (2 bars, speed surge, rushing forward, banking) ->
// loop (2 bars, a barrel roll) -> cruise (1 bar), then again. Smooth - no flashes.
function rideShape(el){
  const lap = ((el % 32) + 32) % 32, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const climb = 1 - ss(0, 8, lap), crest = ss(6, 8, lap) * (1 - ss(10, 12, lap)), drop = ss(11, 13, lap) * (1 - ss(18, 22, lap));
  const cruise = ss(26, 30, lap);
  return { speed: .55 * climb + .2 * crest + 3.2 * drop + 1.6 * cruise + (lap >= 20 && lap < 28 ? 1.4 : 0) + .5 * (1 - climb - crest - drop),
           tilt: .12 * climb - .05 * crest, bank: drop * .35 * Math.sin(lap * Math.PI / 4), roll: lap >= 20 ? Math.PI * 2 * ss(20, 28, lap) : 0,
           rush: drop * .28 - crest * .06 };
}
function rideTick(dt){
  if(D.B && D.A && D.A.exitBoost && D.A.L[0]){ const L = D.A.L[0]; L.tOff = (L.tOff || 0) + dt * (TRY.has('tunnel') ? 14 * D.mix * D.mix : 6) * (audio.bpm || 120) / 120; }   // rockets out of the tunnel (try=tunnel: accelerating)
  { const h = Math.min(1, danceH() * 1.4);                                    // try=classic DROP POP-LOCK: the pattern's own clock bursts
    if(h > 0){ const bp = audio.F.beatPos || audio.lastBeatInt || 0, fr = bp - Math.floor(bp);   // forward on every beat and nearly freezes between -
      const rate = fr < .2 ? .2 + 8 * (1 - fr / .2) : .2;                       // same average speed, but every element HITS and holds
      for(const c of [D.A, D.B]){ const L = c && c.L[0]; if(!L || isJourney(c) || L.ride) continue; const g = G[L.g]; if(!g || g.showpiece || g.monster || g.crowd || g.strokes) continue;
        L.tOff = (L.tOff || 0) + dt * (rate - 1) * h; } } }
  const L0 = D.A && D.A.L[0]; if(!L0 || !L0.ride) return;
  const r = rideShape((audio.F.beatPos || audio.lastBeatInt) - L0.ride.b0);
  L0.tOff = (L0.tOff || 0) + dt * (r.speed - 1) * .8 * (audio.bpm || 120) / 120;    // the speed surges ride on top of the music clock
}
function rideApply(L, src){
  if(!L || !src || !src.ride) return;
  const r = rideShape((audio.F.beatPos || audio.lastBeatInt) - src.ride.b0);
  L.xrot += r.tilt + r.bank + r.roll; L.xzoom *= 1 - r.rush;
}
// JOURNEY MODE (button / ; key): for 32 bars the director picks ONLY spatial journeys from the pool, flies from one world into the
// next (fly-through transitions) and every journey rides the roller-coaster. Press again to end it early.
const JR = { until: -1 };
const journeyOn = () => S.show === 'party' && audio.lastBeatInt < JR.until;
function startJourney(){
  if(S.show !== 'party') return toast('Journey mode: start the party first (G)');
  if(journeyOn()){ JR.until = -1; D.hold = 0; toast('Journey mode: off'); return; }
  JR.until = audio.lastBeatInt + 128;
  const c = D.make('hard', undefined, (D.A || {}).flavor || FL.cur);
  D.fade(c, beatSec() * 2, 0, true); D.mt = 2; D.mdir = [1, 0]; D.trans = 0;
  toast('JOURNEY MODE: 32 bars of spatial journeys'); CH.note('journey mode on');
}
// try=classic PRE-DROP HOLD: once the classical detector heard a build in a vacuum, the director holds its scene (no kick-out /
// timed / layer changes) until the drop lands or the vacuum ends (max 30 s), so the drop gets the one big cut.
function preDrop(){ return TRY.has('classic') && CH.preDropT > 0 && performance.now() / 1000 - CH.preDropT < 30; }
// try=classic DROP DANCE: after a classical drop, for ~16 bars (fading over ~20 s, sized by the drop), the pattern hits EVERY beat:
// a bounce + a zoom punch + a rotation snap alternating left / right on each kick, and a liquid wobble in between.
const DROP_PF = new Set(["SL_LASERFANS", "SL_BLOWOUT", "P_ORNATUNNEL", "DS_SQUIDSKIN", "D_WIRETORUS", "G_PKIFS", "P_CHLADNI", "F3_WARP", "F3_VOXELS", "SL_FOLDCHECK", "P_BIPOLAR", "G_FDOPPLER", "SHARDS", "SL_SPIRALJUMP", "G_FSTARGATE", "PS_DMT", "T_ISOBLOCKS", "G_FTWISTRIBBON", "WD_CHROME", "WD_PRISM", "WD_EYE"]);   // try=classic drop portfolio (picked by measured richness + eye)
function danceH(){ if(!TRY.has('classic') || !CH.danceT) return 0; const s = performance.now() / 1000 - CH.danceT; return s < 0 || s > 40 ? 0 : (CH.danceK || 1) * Math.exp(-s / 20); }
function dropDance(L, c){
  const h = danceH(); if(h <= 0 || !L || !c || isJourney(c)) return;
  const g = G[L.g]; if(!g || g.showpiece || g.monster || g.crowd || g.strokes) return;
  const F = audio.F, k = clamp(F.kick || 0, 0, 1), side = (audio.lastBeatInt % 2) ? 1 : -1;
  const w = L.warp ? L.warp.slice() : [0, 0, 0, 0]; w[0] = Math.max(w[0], .55 * h); w[2] = Math.max(w[2], .4 * h); L.warp = w;
  L.bulge = (L.bulge || 0) + .7 * h * k;                      // bounce
  L.xzoom *= 1 + .14 * h * k;                                 // zoom punch
  L.xrot += side * .07 * h * k;                               // rotation snap, alternating each beat
  // CHOREOGRAPHY: the drop pattern doesn't pulse in one place - every bar it does a MOVE (orbit, swing, side-step, dolly,
  // figure-8). Moves step forward ON the beat (eased, no snap) and the next bar's move blends in over its first beat.
  const bp = F.beatPos || audio.lastBeatInt || 0, bi = Math.floor(bp), fr = bp - bi;
  const e = fr < .15 ? 1 - Math.pow(1 - fr / .15, 3) : 1, bs = bi + e, P = Math.PI;   // a hard, fast hit on the beat, then hold
  const bar = Math.floor(bi / 4), sd = Math.floor((CH.danceT || 0) * 7) % 5, dir = (L.seed || 0) > .5 ? 1 : -1;
  const MV = [
    s => [.12 * Math.cos(s * P / 2), .08 * Math.sin(s * P / 2), 0, 1],                    // ORBIT: one circle per bar
    s => [0, .03 * Math.cos(s * P), dir * .45 * Math.sin(s * P / 4), 1],                  // SWING: rocks side to side over 2 bars
    s => [.11 * Math.cos(s * P), .04 * Math.abs(Math.sin(s * P / 2)), 0, 1],              // SIDE-STEP: left / right on every beat
    s => [0, 0, dir * .12 * Math.sin(s * P / 2), 1 + .28 * Math.sin(s * P / 4)],          // DOLLY: rushes in and pulls back over 2 bars
    s => [.13 * Math.sin(s * P / 4), .07 * Math.sin(s * P / 2), 0, 1],                    // FIGURE-8
  ];
  const mvAt = n => MV[((n * 3 + sd) % 5 + 5) % 5](bs);
  const cur = mvAt(bar), prev = mvAt(bar - 1), t = bi % 4 === 0 ? e : 1, m = cur.map((v, i) => prev[i] + (v - prev[i]) * t);
  const o = L.xoff || [0, 0]; L.xoff = [o[0] + m[0] * h, o[1] + m[1] * h];
  if(!g.orient) L.xrot += m[2] * h;
  L.xzoom *= 1 + (m[3] - 1) * h;
}
// try=motion (in try=classic) GROOVE for STILL patterns: the ones the motion scan (factory/motion_scan.py) measured as barely
// moving get layer motion on the beat - a slow turn that SNAPS forward on every beat (not for upright patterns), a zoom punch
// on the kick and a gentle drift. Audio-drawn patterns (waveforms, spectra, text) and journeys are not in the list.
const STILL = new Set(["D_PRISM", "G_TBAUHAUS", "G_TROTSQ", "G_TOUTLINE", "G_TRAINBOWS", "G_FECHO", "T_PRESS", "BR_DAM", "D_LISSITZKY", "D_SUPERNOVA", "G_TSWIPE", "PULSEDOTS", "BR_FREEZE", "IRIS", "RINGS", "P_LABYRINTH", "CO_QUASAR", "AURORA", "EN_SKYLINE", "GRID", "BR_ECLIPSE", "T_LOGIC", "SA_CLIFFORD", "P_DANDELION", "G_TLASERFAN", "D_ORRERY", "D_CAFEWALL", "G_TPOLYRHYTHM", "G_TCONCENTRIC", "T_EUCLID", "BR_BUD", "DS_TUBEWORMS"]);
function stillGroove(L, c){
  if(!TRY.has('motion') || !L || !c || isJourney(c)) return;
  const g = G[L.g]; if(!g || !STILL.has(g.name) || g.showpiece || g.monster || g.crowd || g.strokes) return;
  const F = audio.F, bp = F.beatPos || audio.lastBeatInt || 0, fr = bp - Math.floor(bp), k = clamp(F.kick || 0, 0, 1);
  const ease = fr < .25 ? (fr / .25) * (fr / .25) * (3 - 2 * fr / .25) : 1, bs = Math.floor(bp) + ease;   // one quick snap per beat
  if(!g.orient) L.xrot += (L.seed > .5 ? 1 : -1) * (bs * Math.PI / 24 + .05 * Math.sin(bp * .11));
  L.xzoom *= 1 + .07 * k;                                                                   // punch on the kick
  const o = L.xoff || [0, 0]; L.xoff = [o[0] + .035 * Math.sin(bp * .23), o[1] + .02 * Math.cos(bp * .17)];   // gentle drift
}
// try=classic TRIP CAMERA: no pattern sits still in one place - every layer travels along its own slow path (drift, a turn,
// a zoom that breathes in and out over bars), on the music clock and scaled by the energy. Journeys / masks / dancers excluded.
function tripCam(L, c, k){
  if(!TRY.has('classic') || !L || !c || isJourney(c)) return;
  const g = G[L.g]; if(!g || g.showpiece || g.monster || g.crowd || g.strokes || g.text || L.ride) return;
  const F = audio.F, bp = F.beatPos || audio.lastBeatInt || 0, s = L.seed || .5, P = Math.PI, a = (k || 1) * (.3 + .3 * clamp(F.energy || 0, 0, 1));
  const ph = s * 40, dir = s > .5 ? 1 : -1;
  const o = L.xoff || [0, 0];
  L.xoff = [o[0] + a * (.09 * Math.sin(bp * P / 14 + ph) + .04 * Math.sin(bp * P / 5.5 + ph * 2)), o[1] + a * (.06 * Math.sin(bp * P / 11 + ph * 1.3) + .03 * Math.cos(bp * P / 7 + ph))];
  if(!g.orient) L.xrot += a * (dir * bp * .022 + .18 * Math.sin(bp * P / 16 + ph));       // a steady turn plus a slow sway
  L.xzoom *= 1 + a * (.16 * Math.sin(bp * P / 16 + ph * .7) + .05 * Math.sin(bp * P / 6 + ph));   // dives in and pulls back over 8 bars
  // HOP: when the music is hot (or in a drop) the pattern's centre SNAPS to a new spot on the wall every 2 beats (fast, on the
  // beat) and holds there; calm music lets the hops fade out so it only flows
  if(k === undefined){
    const hot = danceH() > .25 ? 1 : 0;                                   // only in a real drop (the drop dance), not just loud music
    CH.hopA = (CH.hopA || 0) + (hot - (CH.hopA || 0)) * (hot ? .05 : .01);
    if(false && CH.hopA > .01){                                           // (off: the drop choreography alone reads cleaner)
      const SP = [[0, 0], [-.3, 0], [.3, 0], [-.22, .15], [.22, -.15], [.22, .15], [-.22, -.15], [0, .16], [0, -.16]];
      const bi = Math.floor(bp), fr = bp - bi, hn = Math.floor(bi / 2), spot = n => SP[Math.floor(h1(n * 7.13 + s * 91) * SP.length) % SP.length];
      const e = bi % 2 === 0 ? (fr < .08 ? 1 - Math.pow(1 - fr / .08, 3) : 1) : 1, p0 = spot(hn - 1), p1 = spot(hn);
      const o2 = L.xoff; L.xoff = [o2[0] + CH.hopA * (p0[0] + (p1[0] - p0[0]) * e), o2[1] + CH.hopA * (p0[1] + (p1[1] - p0[1]) * e)];
    }
  }
}
// try=classic BEAT SHAPE: when the music is hot (CH.hopA, see tripCam) the pattern changes FORM on the beat - its orientation snaps
// 45 deg on each bar's 1, a kaleidoscope snaps to a new segment count, swirl / fisheye punch; a fly-through's vanishing point hops
// every bar and the tunnel rolls 30 deg every 2 bars. Fast eases on the beat, then hold.
function beatShape(L, c){
  if(!TRY.has('classic') || !L || !c) return;
  if(isJourney(c)){ const hot = danceH() > .25 ? 1 : 0; CH.hopA = (CH.hopA || 0) + (hot - (CH.hopA || 0)) * (hot ? .05 : .01); }   // (tripCam skips journeys)
  const A1 = CH.hopA || 0; if(A1 < .01) return;
  const g = G[L.g]; if(!g || g.showpiece || g.monster || g.crowd || g.strokes || g.text) return;
  const F = audio.F, bp = F.beatPos || audio.lastBeatInt || 0, bi = Math.floor(bp), fr = bp - bi, bar = Math.floor(bi / 4), s = L.gene || L.seed || .5;
  const snap = d => fr < d ? 1 - Math.pow(1 - fr / d, 3) : 1;
  const eBar = bi % 4 === 0 ? snap(.1) : 1, dir = s > .5 ? 1 : -1;
  if(bi % 4 === 0 && fr < .05) CH.rotOn = A1 > .5;                   // the turning switches on / off only on a bar's 1
  const rw = CH.rotOn ? 1 : 0;
  if(isJourney(c)){
    const SPJ = [[0, 0], [-.12, .05], [.12, -.05], [.1, .08], [-.1, -.08]], sp = n => SPJ[Math.floor(h1(n * 3.7 + s * 50) * SPJ.length) % SPJ.length];
    const p0 = sp(bar - 1), p1 = sp(bar), o = L.xoff || [0, 0];
    L.xoff = [o[0] + A1 * (p0[0] + (p1[0] - p0[0]) * eBar), o[1] + A1 * (p0[1] + (p1[1] - p0[1]) * eBar)];
    const b2 = Math.floor(bar / 2), e2 = bar % 2 === 0 ? eBar : 1;
    L.xrot += rw * dir * ((b2 % 12) + e2) * Math.PI / 6;
    return;
  }
  return;                                                               // (normal patterns: off - one clean motion language in drops)
  if(!g.orient) L.xrot += rw * dir * ((bar % 8) + eBar) * Math.PI / 4;   // (8 x 45 deg = a full turn: the wrap is seamless)
  if(L.xf === 1){                                                        // kaleidoscope: a new segment count each bar (fractional N blends)
    const base = Math.max(3, Math.round(L.xn || 6)), NS = [0, 2, -1, 4, 1, -2, 3, 6], n0 = Math.max(3, base + NS[((bar - 1) % 8 + 8) % 8]), n1 = Math.max(3, base + NS[bar % 8]);
    L.xn = (L.xn || 6) + A1 * (n0 + (n1 - n0) * eBar - (L.xn || 6));
  } else if(L.xf === 5 || L.xf === 6){ L.xn = (L.xn || 2) * (1 + A1 * .45 * (1 - snap(.5)) * (bi % 4 === 0 ? 1 : .3)); }
}
function h1(x){ const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function travel(Ls, e){
  rideApply(Ls[0], D.A && D.A.L[0]); if(D.B) rideApply(Ls[2], D.B.L[0]);
  midMotion(Ls[0], D.A && D.A.L[0]); if(D.B) midMotion(Ls[2], D.B.L[0]);
  dropDance(Ls[0], D.A); if(D.B) dropDance(Ls[2], D.B);                  // after the director's own motion, so it isn't overwritten
  stillGroove(Ls[0], D.A); if(D.B) stillGroove(Ls[2], D.B);
  tripCam(Ls[0], D.A); if(D.B) tripCam(Ls[2], D.B); tripCam(Ls[1], D.A, .5); if(D.B) tripCam(Ls[3], D.B, .5);
  beatShape(Ls[0], D.A); if(D.B) beatShape(Ls[2], D.B);
  if(e < 0 || !D.mt) return Ls;
  const d = D.mdir || [1, 0];
  Ls.forEach((L, k) => {
    if(!L) return;
    const out = k < 2, u = out ? e : 1 - e, sg = out ? 1 : -1;
    if(D.mt === 1) L.xoff = [d[0] * u * 2.2 * sg, d[1] * u * 1.2 * sg];                      // slide: out one side, in from the other
    else if(D.mt === 2) L.xzoom *= out ? 1 / (1 + 5 * u) : 1 + 6 * u;                         // fly-through: past the camera / in from far away
    else if(D.mt === 3){ L.xrot += (d[0] || d[1]) * u * 2.6 * sg; L.xzoom *= 1 + (out ? 2 : 3) * u; }   // spin away / spin in
    else if(D.mt === 4) L.xoff = [0, out ? -u * u * 1.3 : u * u * 1.3];                         // drop: the old falls away, the new falls in
  });
  return Ls;
}
function layerPack(L, F, I){
  if(!L) return null;
  const r = n => clamp(srcVal(F, L.route[n]) * I, 0, 1.5);
  const nt = performance.now() / 1000 - NIGHT0, gd = L.g * 1.7;
  return {
    g: L.g, tex: L.tex, pool: L.pool, gene: L.seed, tOff: L.tOff || 0, seed: L.seed + nt / 3600 * .13, speed: L.speed * (1 - .4 * calm) * (1 + .18 * Math.sin(nt / 700 + gd)), xf: L.xf, xn: L.xn,
    xrot: L.xrot0 + L.xrotSpd * mt * (1 + F.build) + .25 * Math.sin(nt / 1500 + gd), xzoom: L.xzoom * (1 - .25 * F.build) * (1 + .1 * Math.sin(nt / 1100 + gd)) * (1 - .07 * clamp(F.bass * I, 0, 1.2)),   /* B: the pattern breathes with the bass */
    punch: clamp(F.kick * I * L.punch, 0, 1.3),
    kick: r('kick'), bass: r('bass'), mid: r('mid'), high: r('high')
  };
}

function buildState(dt){
  const F = audio.F, I = S.intensity;
  rideTick(dt);
  flavorUpdate(dt);
  const rxl = reactor.fresh(performance.now() / 1000) ? reactor.latest : null;
  const SD = A.SMART.update(F, dt, rxl).v;
  roomUpdate(dt, F);
  const sk = S.smart ? 1 : 0;
  calm += ((F.breakdown ? 1 : 0) - calm) * (1 - Math.exp(-dt / 1.5));
  // the bass groove pushes motion on every hit (instant); the energy / build level glides, so speed never jumps on its own
  // motion pushes on every KICK (on the beat - the raw bass level is too jittery and made motion lurch at random);
  // the energy / build level glides, so the pace only changes with the music's real sections
  // YESTERDAY'S GROOVE: motion pumps with the bass on every hit (0.9 x bass, instant). Energy / build now read the music
  // correctly (they were stuck high before), so the same formula runs calmer; a mild tempo factor slows slow songs.
  const tempoK = clamp((audio.bpm || 120) / 128, .75, 1.1);
  mt += dt * (0.45 + 0.9 * F.bass * I + 0.5 * F.energy + 1.4 * F.drop + 1.8 * F.build) * (1 - .45 * calm) * (1 + sk * (SD[0] - .5) * .7) * tempoK;
  if(!isFinite(mtLvl)) mtLvl = .3; if(!isFinite(mt)) mt = 0;           // one bad input must never freeze every pattern black
  if(palMix < 1) palMix = Math.min(1, palMix + dt / 2.5);
  const cA = D.A, cB = D.B, m = cB ? D.mix * D.mix * (3 - 2 * D.mix) : 0;
  const ref = cB && m > .5 ? cB : cA;
  let strobe = 0;
  { const sinceDrop = performance.now() / 1000 - (CH.hypeT || -99);
    let hT = Math.max(Math.exp(-sinceDrop / 25) * (CH.hypeMag === undefined ? 1 : CH.hypeMag), .7 * F.build);
    if(TRY.has('classic') && CH.danceT){                          // try=classic DROP HIT: the screen snaps to full, white, then a slower flash
      const s = performance.now() / 1000 - CH.danceT;
      if(s >= 0 && s < .5){ master = 1; if(s < .08) strobe = Math.max(strobe, .9); flash = Math.max(flash, (CH.danceK || 1) * Math.exp(-s / .3)); }
    }
    if(TRY.has('classic')){                                       // try=classic: the energy follows the low end between drops
      const nowS = performance.now() / 1000;
      if(CH.dipOn && nowS - (CH.dipT || 0) < 20) hT *= .45;                                                   // downhill: ease off
      if(CH.backT) hT = Math.max(hT, (.55 + .4 * (CH.backK || .5)) * Math.exp(-(nowS - CH.backT) / 10));     // pick-up: back up
    }
    hype += (hT - hype) * (1 - Math.exp(-dt / (hT > hype ? .05 : 1.5))); }
  if(strobeOn && !F.silent && F.beat < 0.07) strobe = 0.9;
  flash *= Math.exp(-dt * 8);
  invertPulse *= Math.exp(-dt * 6);
  // master follows the music: outros dim with loudness, silence fades to black (gathering stays softly visible)
  let mTgt = blackout ? 0 : 1;
  if(!blackout){
    mTgt = (F.quiet || 0) > 5 ? .15 : (F.quiet || 0) > 0.8 ? 0 : 1;   // a stop inside a song goes dark; long silence (paused / between songs) keeps a faint idle glow
    if(S.show === 'gathering') mTgt = Math.max(mTgt, .35);
  }
  const mTau = mTgt < master ? 0.3 : 0.06;
  master += (mTgt - master) * (1 - Math.exp(-dt / (blackout ? 0.25 : mTau)));
  const fb = lerp(cA.fb, cB ? cB.fb : cA.fb, m);
  const fx = ref.fx;
  const ang = fx.sortAng;
  const st = {
    stamp: absNow(), t: performance.now() / 1000, mt, beat: F.beat, beatPos: F.beatPos, beatCount: F.beatCount,
    kick: clamp(F.kick * I, 0, 1.5), snare: clamp(F.snare * I, 0, 1.5), hat: clamp(F.hat * I, 0, 1.5), level: clamp(F.level * I, 0, 1.5),
    energy: F.energy, drop: F.drop, build: F.build, calm, bpm: F.bpm,
    pal: smartPal(currentPalette(), SD, sk),
    L: travel([layerPack(cA.L[0], F, I), layerPack(cA.L[1], F, I), cB ? layerPack(cB.L[0], F, I) : null, cB ? layerPack(cB.L[1], F, I) : null], cB ? m : -1),
    blendA: cA.blend, amtA: cA.amt2 * midiAmt2, blendB: cB ? cB.blend : 0, amtB: cB ? cB.amt2 * midiAmt2 : 0,
    mix: m, trans: D.trans, tlin: cB ? D.mix : 0, tb: D.dur / beatSec(), tseed: D.tseed || 0,
    fb: clamp(fb * midiFb * (0.85 + 0.15 * F.energy + .1 * calm) * (1 + sk * ((SD[7] + 1 - SD[4]) / 2 - .5) * .5), 0, .8),   /* trails never pile up into a haze */
    fbZoom: lerp(cA.fbZoom, cB ? cB.fbZoom : cA.fbZoom, m) + F.kick * I * 0.012 + F.drop * 0.02 + F.build * 0.025,
    fbRot: lerp(cA.fbRot, cB ? cB.fbRot : cA.fbRot, m) * (1 + 2 * F.build),
    fbHue: lerp(cA.fbHue, cB ? cB.fbHue : cA.fbHue, m) + midiHue,
    fx: {
      glitch: clamp(F.snare * I * hype * fx.glitch * midiGlitch * (1 - .8 * calm) * (1 + sk * (SD[2] * .8 + SD[6] * .4 - .6)) + F.drop * .15 * (fx.glitch > 0 ? 1 : 0), 0, 1.2),
      sort: fx.sort, sortDir: [Math.cos(ang), Math.sin(ang)],
      edge: midiEdge >= 0 ? midiEdge : fx.edge,
      sparkle: clamp((F.hat + .5 * F.high) * I * fx.sparkle * (.25 + .75 * hype) + F.build * .5, 0, 1.2),   /* h + H: sparkle */
      invert: clamp(invertPulse, 0, 1)
    },
    ca: 0.003 + 0.016 * F.kick * I * (.3 + .7 * hype) + 0.02 * F.drop + 0.015 * F.build,
    bloom: (0.6 + 0.5 * F.bass * I + 0.5 * F.drop + 0.4 * F.build) * (1 - .2 * calm),
    tryMotion: TRY.has('motion') ? 1 : 0,                                  // A/B: extra pattern motion (P_CHAKRAS, SHARDS, T3_SHARDS)
    flash: Math.min(flash, 0.9), flashCol, strobe, master: (master < 0.002 ? 0 : master) * midiMaster,
    exposure: (1.0 + (0.15 + 0.2 * hype) * F.kick * I + 0.08 * hype * F.snare * I + 0.3 * F.build - 0.15 * calm) * S.bright, vib: S.vib, proj: S.proj === false ? 0 : 1,   // K thumps the whole picture, S adds an accent; projector mode (' key)
    // average-luminance cap (GPU side): mostly dark outside drops / peaks
    hueKeep: window.AE_HUEKEEP !== undefined ? window.AE_HUEKEEP : .9 - .5 * hype,   /* neon stays coloured; drops may go white */
    hype,
    lumCap: window.AE_LUMCAP !== undefined ? window.AE_LUMCAP : .2 + .9 * Math.max((CH.hypeMag === undefined ? 1 : CH.hypeMag) * Math.exp(-(performance.now() / 1000 - (CH.hypeT || -99)) / (2 * beatSec())), .7 * F.build),   /* dark theme: a frame's AVERAGE brightness is capped in the groove (washes); a drop lifts it only for the hit (gone in ~8 beats, not the 25 s hype tail that let big bright drop scenes light the room), builds as before */
    ember: S.ember && !blackout ? (1 - master) * .14 * (.55 + .45 * Math.sin(performance.now() / 1000 * 1.1)) : 0,
    fft: F.fft.slice(), trails: S.trails, flavor: (cB || cA).flavor || FL.cur, strobeOk: strobeOn, show: S.show, aiOn: !!S.ai,
    room: { mode: RS.mode, amt: (document.getElementById('roomFx') || {}).checked ? RS.amt * (master < 0.002 ? 0 : master) : 0, dir: RS.dir, n: RS.n, seed: RS.seed }   /* Room FX box (default off) */
  };
  if(TRY.has('tunnel') && D.B && D.A && D.A.exitBoost && st.trails !== false){
    const e = D.mix, hz = Math.sin(Math.PI * Math.min(1, e * 1.15)) * Math.min(1, e * 3);   // builds up with the speed, gone as we land
    st.fb = Math.max(st.fb, .5 + .42 * hz); st.fbZoom = st.fbZoom + (1.075 - st.fbZoom) * hz; st.fbRot *= 1 - hz; st.fbHue = st.fbHue * (1 - hz);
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
  const url = location.pathname + '?output=1&role=' + encodeURIComponent(role || 'full') + (Q.get('try') ? '&try=' + encodeURIComponent(Q.get('try')) : '');   // same A/B switches = same pattern list on the projector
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
// HEALTH LIGHTS (control screen): is everything the show needs alive? In party mode a light that turns red for 3 s raises an
// alarm (toast + the panel wakes up + the tab title), so a dead reactor / missing ?try=classic is seen in seconds, not after the song.
if(!IS_OUTPUT){
  const st = $('status'), row = document.createElement('div'); row.className = 'row'; row.id = 'health'; row.style.cssText = 'gap:8px;font-size:10px;letter-spacing:.05em;';
  if(st && st.parentNode) st.parentNode.after(row);
  const COL = { ok: '#3dffb1', warn: '#ffd23d', bad: '#ff3d5a', off: '#666' }, badSince = {}, alarmed = {}, wasOk = {}, title = document.title;
  const lights = () => {
    const ra = !!audio.reactorActive, cap = audio.mode !== 'demo' && !!audio.analyser, lw = LOGWS.ws && LOGWS.ws.readyState === 1, sb = A.STEMBARS;
    return [
      ['CLASSIC', TRY.has('classic') ? 'ok' : 'bad', TRY.has('classic') ? 'try=classic is on' : 'NOT in classic mode - click to reload with ?try=classic'],
      ['REACTOR', ra ? 'ok' : 'bad', ra ? 'music reactor :8766 live' : S.reactor ? 'reactor :8766 not answering - start it (start_party.bat)' : 'External reactor is unticked'],
      ['AUDIO', !cap ? 'bad' : audio.F && audio.F.silent ? 'warn' : 'ok', !cap ? 'no audio input - click System audio' : audio.F && audio.F.silent ? 'audio input on, silent' : 'audio input live'],
      ['SPLITTER', sb && sb.connected ? 'ok' : wasOk.SPLITTER ? 'bad' : 'off', sb && sb.connected ? 'stem splitter :8771 connected' : 'stem splitter :8771 not running (optional: sharper instrument bars)'],
      ['LOG', lw ? 'ok' : 'warn', lw ? 'live log :8769 connected' : 'live log :8769 not connected (the session is not being recorded)'] ];
  };
  row.addEventListener('click', e => { const k = e.target.dataset && e.target.dataset.k;
    if(k === 'CLASSIC' && !TRY.has('classic')){ const q = new URLSearchParams(location.search); q.set('try', ['classic'].concat([...TRY]).join(',')); location.search = q.toString(); } });
  setInterval(() => {
    const L = lights(), now = performance.now(), down = [];
    row.innerHTML = L.map(([k, s, why]) => `<span data-k="${k}" title="${why}" style="cursor:${k === 'CLASSIC' && s === 'bad' ? 'pointer' : 'default'};color:${s === 'bad' ? COL.bad : '#ccc'}"><b data-k="${k}" style="color:${COL[s]}">●</b> ${k}</span>`).join('');
    for(const [k, s, why] of L){
      if(s === 'ok') wasOk[k] = true;
      if(s !== 'bad'){ delete badSince[k]; alarmed[k] = false; continue; }
      badSince[k] = badSince[k] || now;
      if(S.show === 'party' && now - badSince[k] > 3000){ down.push(k);
        if(!alarmed[k]){ alarmed[k] = true; toast(k + ' DOWN - ' + why); idleT = now; document.body.classList.remove('idle');
          LOGWS.send({ type: 'plan_event', ev: 'health', src: 'show', k, why }); } }
    }
    document.title = down.length ? '! ' + down.join(' + ') + ' DOWN - ' + title : title;
  }, 1000);
}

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
  bind('autoQ', 'autoQ'); bind('trails', 'trails'); bind('autoPal', 'autoPal'); bind('auto', 'auto');
  bind('phrase', 'phrase'); bind('flavor', 'flavor'); bind('ember', 'ember'); bind('smart', 'smart');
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
  if($('btnJourney')) $('btnJourney').onclick = () => startJourney();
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
  if(cut) D.cut(c); else D.fade(c, 1.0, undefined, true);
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
    case 'ArrowRight': { const c = D.make(D.A.mood); shift ? D.cut(c) : D.fade(c, 1, undefined, true); D.hold = audio.lastBeatInt + S.phrase; return true; }
    case 'ArrowLeft': { if(S.show === 'party') D.back = D.back.filter(x => !x.L.some(L => L && G[L.g].text)); const c = D.back.pop(); if(c){ D.back.pop; shift ? D.cut(c) : D.fade(c, 1, undefined, true); D.back.pop(); D.hold = audio.lastBeatInt + S.phrase; } return true; }
    case 'KeyN': D.vary(); return true;
    case 'KeyJ': toast(A.AI && A.AI.burst(8) ? 'AI burst (8 bars)' : 'AI layer not connected'); return true;
    case 'Backquote': { const sc = showpieceScene(); if(sc){ D.cut(sc); D.hold = audio.lastBeatInt + 32; toast('SHOWPIECE: ' + G[sc.L[0].g].name); } else toast('showpieces not ready yet'); return true; }
    case 'Semicolon': startJourney(); return true;
    case 'Quote': S.proj = S.proj === false; save(); toast('Projector mode ' + (S.proj ? 'ON (deep blacks, punchier colour)' : 'OFF')); return true;
    case 'KeyR': roomStart(RS.amt > .1 ? 'change' : 'drop', 32); toast('Room effect: ' + ROOM_MODES[RS.mode]); return true;
    case 'KeyK': S.smart = !S.smart; setUi('smart', S.smart); save(); toast(S.smart ? 'SMART: choices follow the music' : 'smart off (classic weighting)'); return true;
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
// Notes 36..(36+generators-1) -> force generator (director holds for 2 phrases)
// Note 60 drop, 61 tap, 62 blackout, 63 next palette, 64 director on/off, 65 strobe, 66 new combo, 67 flash, 68 vary, 69 gathering/party
// CC1 intensity, CC2 trails, CC3 primary transform, CC4 layer-2 opacity, CC5 glitch, CC6 outline, CC7 master, CC10 hue drift
const MIDI = {
  note(n, vel){
    if(n >= 36 && n < 36 + NG && n < 60){ forceGen(n - 36, vel > 100); return; }
    const k = { 60: 'Enter', 61: 'KeyT', 62: 'KeyB', 63: 'KeyP', 64: 'KeyA', 65: 'KeyS', 66: 'ArrowRight', 67: 'KeyZ', 68: 'KeyN', 69: 'KeyG' }[n];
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
    `layers ${LY.sig || '-'}  section ${LY.nSec} (${LY.secBars} bars)  recent ${LY.hist.slice(-8).join(' ')}
` +
    `tags ${A.SMART.D.tags.map(t => t.tag + ' ' + (+t.score).toFixed(2)).join(', ') || '-'}  combo match ${((D.B || D.A || {}).score || 0).toFixed(2)}\n` +
    (A.AI && A.AI.enabled ? `ai ${A.AI.status} opacity ${A.AI.opacity.toFixed(2)} fps ${A.AI.fps} style ${A.AI.style} drops ${A.AI.dropCount}\n` : '') +
    `room ${RS.mode >= 0 ? ROOM_MODES[RS.mode] : '-'} amt ${RS.amt.toFixed(2)} (${RS.why || '-'}) dir ${RS.dir > 0 ? '>' : '<'}\n` +
    `loud ${(F.loud || 0).toFixed(2)} quiet ${(F.quiet || 0).toFixed(1)}s master ${master.toFixed(2)}\n` +
    `E ${F.energy.toFixed(2)} build ${F.build.toFixed(2)} drop ${F.drop.toFixed(2)} calm ${calm.toFixed(2)} ${F.breakdown ? 'BREAKDOWN' : ''}\n` +
    `flavor ${(D.B || D.A || {}).flavor || '-'} (lock ${S.flavor}) score ${FL.score.toFixed(2)} offbass ${(F.offbass || 0).toFixed(2)} acid ${(F.acid || 0).toFixed(2)}${F.flavorHint ? ' hint ' + F.flavorHint : ''}\n` +
    (IS_OUTPUT ? '' : `combo ${D.describe(D.A)}${D.B ? '  ->  ' + D.describe(D.B) : ''}\n`) +
    `changes: ${audio.changeLog.slice(-3).map(c => c.kind + ' ' + c.mag + (c.src === 'reactor' ? 'R' : '')).join('  ') || '-'}  novelty z ${(audio.novelty || 0).toFixed(2)}\n` +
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
// ------------------------------------------------------------------ LOG (diagnostics only): scene changes + stutters -> live log.
// Sends ONLY plan_event messages (no hello / context), so the server never conducts or calls Claude because of this.
const LOGWS = { ws: null, lag: [], lastSend: 0,
  open(){ if(IS_OUTPUT) return; try { const q = Q.get('cvj'), u = q && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(q) ? q : 'ws://localhost:8769';
    this.ws = new WebSocket(u); this.ws.onmessage = () => {}; this.ws.onerror = () => {}; this.ws.onclose = () => setTimeout(() => this.open(), 10000); } catch(e){} },
  send(o){ if(this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(o)); } catch(e){} },
  frame(rawDt){
    if(rawDt > .12 && D.A) this.lag.push({ ms: Math.round(rawDt * 1000), scene: D.A.L.map(L => L && G[L.g].name).filter(Boolean).join('+'), next: D.B ? D.B.L.map(L => L && G[L.g].name).filter(Boolean).join('+') : '' });
    const now = performance.now() / 1000;
    if(this.lag.length && now - this.lastSend > 10){ this.lastSend = now; this.send({ type: 'plan_event', ev: 'lag', frames: this.lag.splice(0, 40) }); }
  } };
function frame(){
  requestAnimationFrame(frame);
  if(R && R.tick){ R.tick();                                        // background shader compiles (js/renderer.js: lazy programs)
    if(started && R.errors.length > (frame.errN || 0)){ frame.errN = R.errors.length; $('err').textContent = R.errors.join('\n\n'); $('err').style.display = 'block'; } }   // a pattern that fails later still shows
  const tnow = performance.now() / 1000;
  LOGWS.frame(tnow - last);
  const dt = clamp(tnow - last, 0, 0.1); last = tnow;
  let st;
  if(IS_OUTPUT && remote && tnow - remoteAt < 2){
    st = extrapolate(remote);
    if(!(st.fft instanceof Uint8Array)) st.fft = new Uint8Array(st.fft || 256);
  } else {
    audio.update(dt);
    if(TRY.has('drops') && A.MUSICSTUDY && !IS_OUTPUT) try { A.MUSICSTUDY.frame(audio.F, dt, audio); } catch(e){}
    if(TRY.has('stems') && !IS_OUTPUT && audio.F){ const H = CH.lowHist || (CH.lowHist = []), n = performance.now() / 1000;   // live low end, last 30 s
      if(!H.length || n - H[H.length - 1][0] > .05) H.push([n, audio.F.bass || 0]); while(H.length && n - H[0][0] > 30) H.shift(); }
    handleEvents();
    D.update(dt); layersTick(dt);
    if(S.show === 'party' && D.A && [D.A, D.B].some(c => c && c.L.some(L => L && G[L.g].text))){ D.cut(D.make('hard', undefined, FL.cur)); }
    st = buildState(dt);
    if(!IS_OUTPUT && A.mapping){ st.journey = isJourney(D.A); A.mapping.direct(st, audio.F, D); }
    if(!IS_OUTPUT && !A.SIM_MODE){ broadcast(st); }
    pushHistory(st);
  }
  lastState = st;
  const frames = makeFrames(st);
  if(A.mapping && A.mapping.active()) A.mapping.render(R, frames, st);
  else { R.render(frames); if(A.AI) A.AI.draw(null, frames.map(f => f.rect)); }
  if(!IS_OUTPUT) blackWatch();
  if(A.AI){
    if(IS_OUTPUT){ if(!!st.aiOn !== A.AI.enabled) A.AI.enable(!!st.aiOn); }
    else { A.AI.pushAudio(audio.F); A.AI.pushFrame(canvas); }
  }
  autoQuality(dt, tnow);
  if(!IS_OUTPUT) drawMeter();
  if((seq & 7) === 0 || IS_OUTPUT){
    drawDebug();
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
    // start-up set compiled now (the gathering patterns + favourites the night opens with); everything else compiles in the
    // background a few per frame (R.tick) and joins the director's pool as it finishes - no more start-up freeze
    { const gi = n => G.findIndex(g => g.name === n), first = ['AEIOU', 'MANDALA', 'RINGS', 'SQUARES', 'RIDGES', 'HEX', 'SPECTRUM', 'WARP', 'YANTRA', 'METATRON', 'GRID', 'RINGMANDALA', 'TORUS', 'RIBBONS', 'FLOWER', 'RADAR'].map(gi).filter(i => i >= 0);
      if(Q.has('gen')) first.push(+Q.get('gen') | 0);
      R.prime(first); R.prioritize([...FAVS].map(gi).filter(i => i >= 0)); }
    R.checkAll();
    if(S.flavor && S.flavor !== 'auto') FL.cur = S.flavor;
    if(Q.has('flavor')) FL.cur = Q.get('flavor');
    D.A = D.make('mid', Q.has('gen') ? clamp(+Q.get('gen') | 0, 0, NG - 1) : undefined, FL.cur);
    if(Q.has('gen2')){ const g2 = +Q.get('gen2'); D.A.L[1] = g2 >= 0 ? D.makeLayer(g2, false, 'mid') : null; D.A.amt2 = g2 >= 0 ? .9 : 0; }
    if(Q.has('xf')){ D.A.L[0].xf = +Q.get('xf'); D.A.L[0].xn = Q.has('xn') ? +Q.get('xn') : 6; }
    if(Q.has('gen')){ S.auto = false; const a = $('auto'); if(a) a.checked = false; }
    if(Q.has('pal')) D.A.pal = clamp(+Q.get('pal') | 0, 0, PALETTES.length - 1);
    setPalette(D.A.pal, true);
    if(A.TEX) try { A.TEX.init(R.gl, Q.get('texmanifest') || undefined); } catch(e){ console.error('textures', e); }   /* texture animators */
    LOGWS.open();
    if(A.STROKES) try { A.STROKES.init(R.gl); } catch(e){ console.error('strokes', e); }   /* neon drawings, face masks, dragons */
    try { R.warm(buildState(0)); } catch(e){ console.error(e); }
    if(R.errors.length){ $('err').textContent = R.errors.join('\n\n'); $('err').style.display = 'block'; }
    $('loading').remove();
    if(A.mapping) A.mapping.init({ IS_OUTPUT, toast, S, save, bc, renderer: R, gens: G, canvas });
    if(A.AI){ A.AI.init(R.gl, R, IS_OUTPUT); if(S.ai && !IS_OUTPUT) A.AI.enable(true); }
    started = true;
    requestAnimationFrame(frame);
  }, 30);
}

window.__aeiou = {
  get errors(){ return R.errors.slice(); }, renderer: R, audio, D, S, PALETTES, reactor,
  state: () => lastState, key: code => onKey({ code, shiftKey: false }, false), started: () => started,
  force: (g, g2, xf, xn) => { const c = D.make('mid', g); if(g2 !== undefined){ c.L[1] = g2 >= 0 ? D.makeLayer(g2, false, 'mid') : null; c.amt2 = g2 >= 0 ? .9 : 0; } if(xf !== undefined){ c.L[0].xf = xf; c.L[0].xn = xn || 6; } D.cut(c); },
  perf, Qa, setPalette, FL, chooseFlavor, onChange, CH, RS, roomStart, ROOM_MODES
};
A.ctl = { PLAYED, FAMH, famOf, PALETTES, layersChanged: (a, b) => layersChanged(a, b), LY, onArrangement: (p, q) => onArrangement(p, q, (a, x) => { let d = 0; for(let i = 0; i < a.length; i++) if(a[i] !== x[i]) d++; return d; }), audio, D, S, toast, currentPalette, get state(){ return lastState; } };
start();
})();
