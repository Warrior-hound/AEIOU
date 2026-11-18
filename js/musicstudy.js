// aeiou - MUSIC STUDY: real-time song segmentation by CHANGE, relative to the song itself (no templates, no dB thresholds).
//   - its own BEAT CLOCK: a Kalman phase-locked loop on the engine's beat (forward-only, ignores whole-beat jumps) and a
//     gated Kalman filter on tempo (outliers rejected unless they persist); the bar's "1" by a running vote
//   - ELEMENTS from the raw spectrum (dB): sub, bass, low-mids, mids, highs, air levels + kick / snare / hat onset strengths
//   - each element has its own 2-state model (IN / OUT) whose two levels are LEARNED from this song (online EM); the
//     forward filter gives P(in) every beat -> events "bass removed", "hats added"
//   - RISER: Kalman slope (with uncertainty) on the highs - "highs rising"
//   - SECTION = the set of elements playing; a new set that holds starts a section, matched against earlier sets (A, B, A')
//   - TENSION = what is missing x how long it has been missing; a RELEASE = elements coming back at once; its size is ranked
//     against this song's own releases (2-component mixture, online EM) -> DROP or re-entry
//   - TRACK change: a pause then music, or a lasting tempo change
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const LEVELS = [['sub', 30, 60], ['bass', 60, 150], ['lowmid', 150, 500], ['mid', 500, 2000], ['high', 2000, 6000], ['air', 6000, 16000]];
const ONSETS = [['kick', 30, 150], ['snare', 1000, 4000], ['hats', 7000, 16000]];
const EL = [...LEVELS.map(x => x[0]), ...ONSETS.map(x => x[0])];
const WEIGHT = { sub: 1.5, bass: 1.5, kick: 2, lowmid: .7, mid: .5, snare: .8, high: .5, hats: .6, air: .4 };   // how much an element's return "hits" (low end hits hardest)
const gm2 = (g, x) => { const p = [0, 1].map(c => g.w[c] * Math.exp(-.5 * (x - g.m[c]) ** 2 / g.v[c]) / Math.sqrt(g.v[c])); return p[1] / (p[0] + p[1] + 1e-30); };

function newEl(){ return { n: 0, lo: null, hi: null, vlo: 1, vhi: 1, pin: .5, inNow: null, away: 0, held: 0, seen: [] }; }
function newTrack(n, t){
  const els = {}; EL.forEach(k => els[k] = newEl());
  return { n, t0: t, els, bars: 0, b0: null, tension: 0, rel: [], gmm: null, kf: null, sets: [], cur: null, letters: 0, bb: [] };
}
const MS = {
  T: null, log: [], onEvent: null, nTracks: 0, last: null, quietT: 0,
  clk: { ph: null, P: 1, R: .01, bpm: null, bP: 100, bR: 4, rej: 0, rejDir: 0, beat: null, vote: [0, 0, 0, 0], down: 0 },
  acc: null, accN: 0, prevLow: null, prevSn: null, prevHat: null, bins: null,
  init(){ this.T = newTrack(++this.nTracks, performance.now() / 1000); },
  emit(k, o){ const e = Object.assign({ k, t: +(performance.now() / 1000).toFixed(2) }, o); this.log.push(e); if(this.log.length > 6000) this.log.shift(); if(this.onEvent) this.onEvent(e); return e; },
  // ---------------------------------------------------------------- per frame (after audio.update)
  frame(F, dt, audio){
    if(!this.T) this.init();
    if(!audio.freq || !audio.ctx || audio.mode === 'demo') return null;
    if(!this.bins){ const hz = audio.ctx.sampleRate / audio.analyser.fftSize, r = (a, b) => [Math.max(1, Math.round(a / hz)), Math.max(2, Math.round(b / hz))]; this.bins = { L: LEVELS.map(x => r(x[1], x[2])), O: ONSETS.map(x => r(x[1], x[2])) }; }
    const f = audio.freq, pow = ([a, b]) => { let s = 0; for(let i = a; i < b; i++) s += Math.pow(10, f[i] / 10); return s / (b - a); }, db = p => 10 * Math.log10(p + 1e-12);
    if(!this.acc) this.acc = { L: LEVELS.map(() => 0), O: ONSETS.map(() => 0) };
    const lv = this.bins.L.map(pow);
    lv.forEach((p, i) => this.acc.L[i] += p * dt);
    const on = this.bins.O.map(pow).map(db);
    this.prevO = this.prevO || on.slice();
    on.forEach((v, i) => { const fl = Math.max(0, v - this.prevO[i]); this.acc.O[i] = Math.max(this.acc.O[i], fl); this.prevO[i] = v; });   // onset strength = biggest dB jump this beat
    this.accN += dt;
    // pauses (between tracks / a pre-drop stop)
    if(F.silent || (F.quiet || 0) > .4) this.quietT += dt;
    else if(this.quietT > 0){ const q = this.quietT; this.quietT = 0; if(q > 1.2) this.trackChange('a ' + q.toFixed(1) + ' s pause, then music'); }
    // ---- BEAT CLOCK: Kalman PLL on the engine's beat phase (whole-beat jumps don't matter: only the fractional error counts)
    const C = this.clk;
    if(F.bpm > 40){
      if(C.bpm === null){ C.bpm = F.bpm; }
      else {                                                                 // gated Kalman filter on tempo
        C.bP += .02 * dt; const S = C.bP + C.bR, inn = F.bpm - C.bpm;
        if(inn * inn > 9 * S){ const dir = Math.sign(inn); C.rej = dir === C.rejDir ? C.rej + dt : dt; C.rejDir = dir;
          if(C.rej > 6){ this.emit('tempo', { from: +C.bpm.toFixed(1), to: +F.bpm.toFixed(1) }); C.bpm = F.bpm; C.bP = 100; C.rej = 0; if(this.T.bars > 16) this.trackChange('tempo ' + Math.round(C.bpm) + ' held'); } }
        else { C.rej = 0; const K = C.bP / S; C.bpm += K * inn; C.bP *= 1 - K; C.bR += (inn * inn - C.bR) * .01; }
      }
    }
    if(C.bpm === null) return null;
    if(C.ph === null) C.ph = F.beatPos;
    C.ph += dt * C.bpm / 60; C.P += .0004 * dt * 60;
    let e = (F.beatPos - C.ph) % 1; if(e > .5) e -= 1; if(e < -.5) e += 1;
    const S = C.P + C.R, K = C.P / S; C.ph += K * e; C.P *= 1 - K; C.R += (e * e - C.R) * .02; C.R = Math.max(1e-4, C.R);
    // the bar's "1": a running vote over the 4 positions, from the reactor's downbeat (or the strongest kick position)
    const B = Math.floor(C.ph);
    if(C.beat === null){ C.beat = B; return null; }
    if(B <= C.beat) return null;
    C.beat = B;
    if(F.downAnchor !== undefined){ const off = ((Math.round(F.downAnchor) - Math.floor(F.beatPos)) % 4 + 4) % 4; C.vote[((B + off) % 4 + 4) % 4] += 1; }
    else C.vote[((B % 4) + 4) % 4] += this.acc.O[0];
    C.vote = C.vote.map(v => v * .97);
    const best = C.vote.indexOf(Math.max(...C.vote)); if(C.vote[best] > C.vote[C.down] * 1.3) C.down = best;
    const x = { L: this.acc.L.map(p => db(p / Math.max(this.accN, 1e-3))), O: this.acc.O.slice() };
    this.acc = { L: LEVELS.map(() => 0), O: ONSETS.map(() => 0) }; this.accN = 0;
    if(F.silent) return null;
    return this.beat(x, F, B, ((B - C.down) % 4 + 4) % 4);
  },
  // ---------------------------------------------------------------- per beat
  beat(x, F, B, down){
    const T = this.T, vals = {}; LEVELS.forEach((l, i) => vals[l[0]] = x.L[i]); ONSETS.forEach((o, i) => vals[o[0]] = x.O[i]);
    if(T.b0 === null && down === 0) T.b0 = B;
    const bar = T.b0 === null ? 0 : Math.floor((B - T.b0) / 4); if(down === 0) T.bars = bar;
    // ---- each element: 2-state (IN / OUT) model with levels learned from this song; forward filter with a sticky prior
    const added = [], removed = [];
    for(const k of EL){
      const s = T.els[k], v = vals[k]; s.n++;
      s.seen.push(v); if(s.seen.length > 512) s.seen.shift();
      if(s.n < 8){ continue; }
      if(s.lo === null){ const so = s.seen.slice().sort((a, b) => a - b); s.lo = so[0]; s.hi = so[so.length - 1]; const sp = Math.max(1e-3, s.hi - s.lo); s.vlo = s.vhi = (sp / 3) ** 2; }
      const L = m => (vv) => Math.exp(-.5 * (v - m) ** 2 / vv) / Math.sqrt(vv);
      const lin = L(s.hi)(s.vhi), lout = L(s.lo)(s.vlo);
      const stick = 1 - 1 / 16;
      const pin0 = s.pin * stick + (1 - s.pin) * (1 - stick);
      let pin = pin0 * lin / (pin0 * lin + (1 - pin0) * lout + 1e-30);
      if(!isFinite(pin)) pin = .5;
      s.pin = pin;
      // online EM on the two levels (the song teaches what IN and OUT sound like for this element)
      const w = Math.min(.05, 1 / s.n);
      s.hi += w * pin * (v - s.hi) * 2; s.vhi += w * pin * ((v - s.hi) ** 2 - s.vhi) * 2;
      s.lo += w * (1 - pin) * (v - s.lo) * 2; s.vlo += w * (1 - pin) * ((v - s.lo) ** 2 - s.vlo) * 2;
      const floorV = ((s.hi - s.lo) / 8) ** 2 + 1e-4; s.vhi = Math.max(s.vhi, floorV); s.vlo = Math.max(s.vlo, floorV);
      if(s.hi < s.lo){ const t = s.hi; s.hi = s.lo; s.lo = t; }
      // events with hysteresis: a flip counts once the posterior is clear
      const now = s.inNow === null ? pin > .5 : s.inNow ? pin > .2 : pin > .8;
      if(s.inNow !== null && now !== s.inNow){ if(now) added.push([k, s.away]); else removed.push(k); }
      if(now){ s.held++; if(s.inNow === false) s.away = 0; } else s.away++;
      s.inNow = now;
    }
    // ---- RISER: Kalman slope on the highs (level of high + air), slope t-statistic
    const top = (vals.high + vals.air) / 2;
    if(!T.kf) T.kf = { h: top, v: 0, P: [[1, 0], [0, .1]], R: 1 };
    const Kf = T.kf, q = Kf.R / 32;
    let h = Kf.h + Kf.v, vv = Kf.v;
    const P00 = Kf.P[0][0] + 2 * Kf.P[0][1] + Kf.P[1][1] + q * .25, P01 = Kf.P[0][1] + Kf.P[1][1] + q * .5, P11 = Kf.P[1][1] + q;
    const inn = top - h, Sk = P00 + Kf.R, g0 = P00 / Sk, g1 = P01 / Sk;
    h += g0 * inn; vv += g1 * inn; Kf.h = h; Kf.v = vv; Kf.P = [[(1 - g0) * P00, (1 - g0) * P01], [(1 - g0) * P01, P11 - g1 * P01]];
    Kf.R = Math.max(1e-3, Kf.R + (inn * inn - P00 - Kf.R) / 32);
    const riser = clamp(vv / Math.sqrt(Math.max(Kf.P[1][1], 1e-8)), -5, 5);
    // ---- tension: what is missing x how long (weighted: the low end matters most); rising highs add to it
    const missing = EL.filter(k => T.els[k].inNow === false);
    const wMiss = missing.reduce((s, k) => s + WEIGHT[k], 0), wAll = EL.reduce((s, k) => s + WEIGHT[k], 0);
    T.tension += (wMiss / wAll) * (1 + Math.max(0, riser) * .3);
    // ---- a RELEASE: elements coming back together; size = what returns x how long it was gone, ranked within this song
    let release = null;
    if(added.length){
      const size = added.reduce((s, [k, away]) => s + WEIGHT[k] * Math.log(1 + away), 0) * (1 + T.tension / 64);
      if(size > 0){
        const ls = Math.log(1 + size);
        T.rel.push(ls);
        if(!T.gmm && T.rel.length >= 1){ T.gmm = { m: [ls - .5, ls + 1], v: [.3, .3], w: [.6, .4], n: 1 }; }
        const g = T.gmm, pDrop = T.rel.length < 2 ? (ls >= Math.max(...T.rel) ? .5 : .2) : gm2(g, ls);
        g.n++; [0, 1].forEach(c => { const r = c ? pDrop : 1 - pDrop, lr = r / (g.n + 1); g.m[c] += lr * (ls - g.m[c]); g.v[c] = Math.max(.05, g.v[c] + lr * ((ls - g.m[c]) ** 2 - g.v[c])); g.w[c] += (r - g.w[c]) / (g.n + 1); });
        if(g.m[0] > g.m[1]){ g.m.reverse(); g.v.reverse(); g.w.reverse(); }
        const big = added.filter(([k]) => WEIGHT[k] >= 1.5).length;
        release = { kind: pDrop > .5 && big ? 'DROP' : 're-entry', pDrop: +pDrop.toFixed(2), back: added.map(a => a[0] + ' (' + a[1] + ' beats out)'), tension: +T.tension.toFixed(1), onBar1: down === 0, bar };
        this.emit('release', release);
        if(release.kind === 'DROP' || big) T.tension = 0;
      }
    }
    if(removed.length) this.emit('change', { bar, beat: down + 1, removed });
    if(added.length && !release) this.emit('change', { bar, beat: down + 1, added: added.map(a => a[0]) });
    // ---- DROP INCOMING: if everything missing came back now, how big would that be for this song?
    let incoming = 0;
    if(missing.length && T.gmm){
      const size = missing.reduce((s, k) => s + WEIGHT[k] * Math.log(1 + T.els[k].away), 0) * (1 + T.tension / 64);
      incoming = gm2(T.gmm, Math.log(1 + size)) * clamp(.5 + riser / 4, .3, 1) * (missing.some(k => WEIGHT[k] >= 1.5) ? 1 : .3);
    }
    // ---- sections: the set of elements playing (held for a bar), matched against earlier sets
    const set = EL.filter(k => T.els[k].inNow).join(' ');
    if(!T.cur) T.cur = { set, b0: B, bar, label: 'A' };
    if(set !== T.cur.set){ T.cand = T.cand === set ? T.cand : set; T.candN = T.cand === set ? (T.candN || 0) + 1 : 1; }
    if(set !== T.cur.set && T.candN >= 4 && down === 0){
      T.sets.push(T.cur);
      const prev = T.sets.find(s => s.set === set);
      const label = prev ? prev.label.replace(/'+$/, '') + "'" : String.fromCharCode(65 + (++T.letters % 26));
      T.cur = { set, b0: B, bar, label };
      this.emit('section', { bar, label, playing: set || '(nothing)', returns: prev ? prev.label : null });
    }
    T.bb.push(EL.map(k => +vals[k].toFixed(1)));
    const st = { b: B, down, bar, track: T.n, inTrack: performance.now() / 1000 - T.t0, bpm: this.clk.bpm, section: T.cur.label, playing: set,
      els: EL.map(k => ({ k, pin: +T.els[k].pin.toFixed(2), on: T.els[k].inNow, away: T.els[k].away })), riser: +riser.toFixed(2), tension: +T.tension.toFixed(1),
      incoming: +incoming.toFixed(2), release, added: added.map(a => a[0]), removed };
    if(down === 0){ this.emit('bar', { bar, track: T.n, sec: T.cur.label, playing: set, riser: st.riser, tension: st.tension, incoming: st.incoming, bpm: +(this.clk.bpm || 0).toFixed(1), beats: T.bb }); T.bb = []; }
    this.last = st;
    return st;
  },
  trackChange(why){ if(this.T && this.T.bars < 8 && !/pause/.test(why)) return; this.emit('track', { n: this.nTracks + 1, why }); this.T = newTrack(++this.nTracks, performance.now() / 1000); },
  tap(kind){ const s = this.last || {}; return this.emit('tap', { what: kind, bar: s.bar, down: s.down }); }
};
A.MUSICSTUDY = MS;
})();
