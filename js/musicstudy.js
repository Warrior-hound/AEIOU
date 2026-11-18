// aeiou - MUSIC STUDY: real-time song segmentation from the live analysis (audio.F), no visuals.
// Estimates, beat by beat, with models instead of fixed thresholds:
//   - per-feature scale: every band is read relative to its own recent peak (scale-free)
//   - RISER: a constant-velocity Kalman filter on the highs (level + slope + slope uncertainty, adaptive measurement noise)
//   - SONG STATE: a 3-state hidden Markov model of what the music SOUNDS like (GROOVE, BREAK, BUILD), forward-filtered every
//     beat; emission statistics learned online from this track (Bayesian pseudo-count priors); changes favour bar / phrase starts
//   - TENSION accumulates while the song is in a break / build (a rising riser counts more); a RELEASE (back to the groove)
//     is classified DROP vs RE-ENTRY by a 2-component mixture over this track's own release scores (online EM)
//   - PEAK is context, as a listener hears it: the groove that follows a real drop, until the next break
//   - TRACK changes: a pause then music, a lasting tempo change, or the GROOVE's sound moving away from this track's groove
//   - SECTIONS: boundaries where the (displayed) state changes; each section's fingerprint is matched against earlier ones
//   - HEADING: next likely state and when, from the track's own section lengths and the phrase grid
// The only constants are musical priors (expected section lengths in beats, prior state looks) with explicit strength.
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ST = ['GROOVE', 'BREAK', 'BUILD'];
const G = 0, BR = 1, BU = 2;
// prior looks in normalised units: u = fullness (bass + kick vs their peak), r = riser slope (t-statistic),
// e = loudness vs its peak, d = density (snare + hats vs their peak)
const PRIOR = [
  { u: .75, r: 0, e: .7, d: .6 },     // GROOVE
  { u: .18, r: 0, e: .32, d: .3 },    // BREAK
  { u: .3, r: 1.6, e: .5, d: .6 }     // BUILD
];
const PRIOR_VAR = { u: .04, r: 1, e: .04, d: .05 }, PSEUDO = 32;          // prior strength: 32 beats (8 bars) of evidence
const DUR = [64, 32, 32];                                                 // expected beats in a state (musical prior)
const EXIT = [[0, .55, .45], [.4, 0, .6], [.75, .25, 0]];                 // where a state goes when it ends
const FEATS = ['bass', 'kick', 'lowmid', 'mid', 'high', 'hat', 'snare', 'level'];
const gmmP = (gm, ls) => { const pr = [0, 1].map(c => gm.w[c] * Math.exp(-.5 * (ls - gm.m[c]) ** 2 / gm.v[c]) / Math.sqrt(gm.v[c])); return pr[1] / (pr[0] + pr[1] + 1e-30); };

function newTrack(n, t, keep){
  return { n, t0: t, bars: 0, b0: null, ref: keep ? keep.ref : {}, kf: keep ? keep.kf : null, alpha: [.4, .35, .25],
    emis: PRIOR.map(p => ({ m: Object.assign({}, p), v: Object.assign({}, PRIOR_VAR), w: PSEUDO })),
    tension: 0, sec: [], cur: null, rel: [], gmm: { m: [Math.log(1 + 8), Math.log(1 + 40)], v: [.35, .35], w: [.6, .4], n: 3 },
    gprof: null, gN: 0, mdRun: 0, bpm0: null, bpmJump: 0, phraseL: 8, lastLab: 'BREAK', labAge: 0, map: BR, peak: false,
    trans: EXIT.map(r => r.map(x => x * 4)), nLetters: 0, bb: [] };
}
const MS = {
  T: null, acc: {}, accN: 0, lastBeat: null, quietT: 0, log: [], onEvent: null, nTracks: 0, last: null,
  init(){ this.T = newTrack(++this.nTracks, performance.now() / 1000); },
  emit(k, o){ const e = Object.assign({ k, t: +(performance.now() / 1000).toFixed(2) }, o); this.log.push(e); if(this.log.length > 4000) this.log.shift(); if(this.onEvent) this.onEvent(e); return e; },
  // call every frame after audio.update(dt)
  frame(F, dt, beatIdx){
    if(!this.T) this.init();
    for(const k of FEATS) this.acc[k] = (this.acc[k] || 0) + (F[k] || 0) * dt;
    this.accN += dt;
    if(F.silent || (F.quiet || 0) > .4) this.quietT += dt;
    else if(this.quietT > 0){ const q = this.quietT; this.quietT = 0; if(q > 1.2) this.trackChange('a ' + q.toFixed(1) + ' s pause, then music'); }
    if(this.lastBeat === null){ this.lastBeat = beatIdx; return null; }
    if(beatIdx === this.lastBeat || this.accN < .05) return null;
    this.lastBeat = beatIdx;
    const x = {}; for(const k of FEATS){ x[k] = this.acc[k] / this.accN; this.acc[k] = 0; } this.accN = 0;
    if(F.silent) return null;
    return this.beat(x, F, beatIdx);
  },
  beat(x, F, b){
    const T = this.T;
    // ---- scale-free reading: each band relative to its own decaying peak (~32 bars of memory)
    const n = {};
    for(const k of FEATS){ const r = T.ref[k] = Math.max(x[k], (T.ref[k] || x[k]) * Math.exp(-1 / 128)); n[k] = r > 1e-4 ? clamp(x[k] / r, 0, 1.2) : 0; }
    const u = (n.bass + n.kick) / 2, top = (n.high + n.hat) / 2, d = (n.snare + n.hat) / 2, e = n.level;
    // ---- RISER: constant-velocity Kalman filter on the highs; slope t-statistic = how surely they are rising
    if(!T.kf) T.kf = { h: top, v: 0, P: [[.05, 0], [0, .01]], R: .01 };
    const K = T.kf, q = K.R / 32;
    let h = K.h + K.v, v = K.v;
    const P00 = K.P[0][0] + 2 * K.P[0][1] + K.P[1][1] + q * .25, P01 = K.P[0][1] + K.P[1][1] + q * .5, P11 = K.P[1][1] + q;
    const innov = top - h, S = P00 + K.R, g0 = P00 / S, g1 = P01 / S;
    h += g0 * innov; v += g1 * innov;
    const nP00 = (1 - g0) * P00, nP01 = (1 - g0) * P01, nP11 = P11 - g1 * P01;
    K.h = h; K.v = v; K.P = [[nP00, nP01], [nP01, nP11]];
    K.R = Math.max(1e-4, K.R + (innov * innov - P00 - K.R) / 32);              // adaptive measurement noise (innovation matching)
    const r = clamp(v / Math.sqrt(Math.max(nP11, 1e-8)), -4, 4);
    // ---- position: bar / phrase from the beat grid
    const down = F.downAnchor !== undefined ? (((b - F.downAnchor) % 4) + 4) % 4 : ((b % 4) + 4) % 4;   // 0 = the bar's "1"
    if(T.b0 === null && down === 0) T.b0 = b;
    const barIdx = T.b0 === null ? 0 : Math.floor((b - T.b0) / 4), phraseBar = ((barIdx % T.phraseL) + T.phraseL) % T.phraseL;
    if(down === 0) T.bars = barIdx;
    // ---- HMM forward step; changes favour bar starts and phrase starts
    const w = down !== 0 ? .3 : phraseBar === 0 ? 2.5 : 1;
    const Am = ST.map((_, i) => ST.map((__, j) => {
      const ex = Math.min(.9, w / DUR[i]);
      if(i === j) return 1 - ex;
      const tr = T.trans[i], tot = tr.reduce((a, c, k) => a + (k === i ? 0 : c), 0) || 1;
      return ex * tr[j] / tot;
    }));
    const o = { u, r, e, d };
    const like = T.emis.map(em => { let L = 1; for(const k in o){ const vv = em.v[k], dd = o[k] - em.m[k]; L *= Math.exp(-.5 * dd * dd / vv) / Math.sqrt(vv); } return L + 1e-30; });
    let al = ST.map((_, j) => T.alpha.reduce((s, a, i) => s + a * Am[i][j], 0) * like[j]);
    const sum = al.reduce((a, c) => a + c, 0) || 1; al = al.map(a => a / sum);
    // online EM: each state's look follows this track, weighted by how sure we are we're in it
    T.emis.forEach((em, j) => { const g = al[j]; em.w += g; const lr = g / em.w;
      for(const k in o){ const dd = o[k] - em.m[k]; em.m[k] += lr * dd; em.v[k] = Math.max(PRIOR_VAR[k] * .15, em.v[k] + lr * (dd * dd - em.v[k])); } });
    const prevMap = T.map;
    T.alpha = al;
    const map = al.indexOf(Math.max(...al)); T.map = map;
    // ---- tension and release
    const low = al[BR] + al[BU];
    if(low > .5) T.tension += low * (1 + Math.max(0, r) * .5);
    let release = null;
    if(prevMap !== G && map === G){
      const sc = T.tension, ls = Math.log(1 + sc), gm = T.gmm, pDrop = gmmP(gm, ls);
      gm.n++; [0, 1].forEach(c => { const g = (c ? pDrop : 1 - pDrop), lr = g / (gm.n + 2); gm.m[c] += lr * (ls - gm.m[c]); gm.v[c] = Math.max(.08, gm.v[c] + lr * ((ls - gm.m[c]) ** 2 - gm.v[c])); gm.w[c] += (g - gm.w[c]) / (gm.n + 2); });
      if(gm.m[0] > gm.m[1]){ gm.m.reverse(); gm.v.reverse(); gm.w.reverse(); }    // component 1 = the big releases
      release = { kind: pDrop > .5 ? 'DROP' : 're-entry', pDrop: +pDrop.toFixed(2), tension: +sc.toFixed(1), onBar1: down === 0, phraseBar, bar: barIdx };
      T.peak = pDrop > .5 ? true : T.peak;                                     // a real drop opens the PEAK; a re-entry keeps what was
      T.rel.push(release);
      this.emit('release', release);
      T.tension = 0;
    } else if(map === G) T.tension *= .9;
    if(map !== G) T.peak = false;                                              // the peak lasts until the next break / build
    // ---- DROP INCOMING: if the music came back now, would it be a drop?
    let incoming = 0;
    if(map !== G) incoming = gmmP(T.gmm, Math.log(1 + T.tension)) * (map === BU ? 1 : .7 + .3 * clamp(r / 2, 0, 1));
    // ---- what a listener would call this part
    const lab = map === G ? (T.peak ? 'PEAK' : 'GROOVE') : ST[map];
    T.labAge = lab === T.lastLab ? T.labAge + 1 : 1;
    const fp = [u, e, top, d, F.bright || 0];
    if(!T.cur) T.cur = { lab, b0: b, bar: barIdx, sum: fp.map(() => 0), n: 0, label: lab.toLowerCase() + ' A' };
    if(lab !== T.cur.lab && (T.labAge >= 4 || release) && (down === 0 || release)) this.newSection(lab, b, barIdx);
    T.cur.sum = T.cur.sum.map((s, i) => s + fp[i]); T.cur.n++;
    if(map !== prevMap) T.trans[prevMap][map] += 1;
    T.lastLab = lab;
    // ---- track identity: the GROOVE's spectral balance vs this track's groove (breaks / builds don't count)
    const tot = x.bass + x.lowmid + x.mid + x.high + 1e-6, bal = [x.bass / tot, x.lowmid / tot, x.mid / tot, x.high / tot];
    if(map === G && al[G] > .8){
      if(!T.gprof){ T.gprof = bal.slice(); T.gV = bal.map(() => .004); T.gN = 1; }
      else {
        const md = bal.reduce((s, z, i) => s + (z - T.gprof[i]) ** 2 / T.gV[i], 0) / bal.length;
        T.mdRun = md > 9 && T.gN > 32 ? T.mdRun + 1 : 0;                     // ~3 sd off, held
        if(T.mdRun < 2){ const lr = 1 / Math.min(T.gN + 1, 256); T.gN++; bal.forEach((z, i) => { const dd = z - T.gprof[i]; T.gprof[i] += lr * dd; T.gV[i] = Math.max(.0005, T.gV[i] + lr * (dd * dd - T.gV[i])); }); }
        if(T.mdRun >= 32) this.trackChange('the groove sounds different (' + md.toFixed(0) + ' sd^2) for 8 bars');
      }
    }
    if(F.bpm && F.bpmConf > .5){
      if(!T.bpm0 || T.bars < 8) T.bpm0 = F.bpm;
      else if(Math.abs(F.bpm - T.bpm0) / T.bpm0 > .04 && T.bars > 16){ if(++T.bpmJump >= 16) this.trackChange('tempo ' + T.bpm0.toFixed(0) + ' -> ' + F.bpm.toFixed(0)); }
      else T.bpmJump = 0;
    }
    // ---- phrase length: which grid the section boundaries fall on (4 / 8 / 16 bars)
    if(this.T === T && T.sec.length >= 3){ let best = 8, bs = -1; for(const L of [4, 8, 16]){ const hit = T.sec.filter(s => ((s.bar % L) + L) % L === 0).length / T.sec.length; const sc = hit * Math.log2(L); if(hit >= .55 && sc > bs){ bs = sc; best = L; } } T.phraseL = best; }
    // ---- heading: next state and when (this track's section lengths, snapped to the phrase grid)
    const lens = T.sec.filter(s => s.lab === lab && s.bars > 0).map(s => s.bars).sort((a, c) => a - c);
    const expBars = lens.length ? lens[Math.floor(lens.length / 2)] : DUR[map] / 4;
    const ageBars = Math.floor((b - (T.cur ? T.cur.b0 : b)) / 4);
    let leftBars = Math.max(0, expBars - ageBars); const toPhrase = (T.phraseL - phraseBar) % T.phraseL; if(leftBars <= toPhrase) leftBars = toPhrase || T.phraseL;
    const tr = T.trans[map].map((c, j) => j === map ? 0 : c), tt = tr.reduce((a, c) => a + c, 0) || 1, nx = tr.indexOf(Math.max(...tr));
    const nextLab = nx === G ? (map === BU || (map === BR && incoming > .5) ? 'DROP' : 'GROOVE') : ST[nx];
    const heading = { next: nextLab, p: +(tr[nx] / tt).toFixed(2), inBars: leftBars };
    T.bb.push([u, r, e, d, top].map(z => +z.toFixed(3)));
    const st = { b, down, bar: barIdx, phraseBar, phraseL: T.phraseL, track: T.n, inTrack: performance.now() / 1000 - T.t0, state: lab, probs: al.map(a => +a.toFixed(2)),
      u: +u.toFixed(2), riser: +r.toFixed(2), e: +e.toFixed(2), d: +d.toFixed(2), tension: +T.tension.toFixed(1), incoming: +incoming.toFixed(2),
      section: T.cur.label, heading, release, reactor: F.source === 'reactor' };
    if(down === 0){ this.emit('bar', { bar: barIdx, track: T.n, ph: phraseBar + '/' + T.phraseL, state: lab, p: st.probs, tension: st.tension, incoming: st.incoming, sec: st.section, head: heading.next + ' in ' + heading.inBars, bpm: +(F.bpm || 0).toFixed(1), beats: T.bb }); T.bb = []; }
    this.relabel();
    this.last = st;
    return st;
  },
  newSection(lab, b, bar){
    const T = this.T, c = T.cur;
    if(c && c.n){ c.bars = Math.round((b - c.b0) / 4); c.fp = c.sum.map(s => s / c.n); T.sec.push(c); }
    T.cur = { lab, b0: b, bar, sum: [0, 0, 0, 0, 0], n: 0, label: lab.toLowerCase() + ' ' + String.fromCharCode(65 + (T.nLetters++ % 26)) };
    this.emit('section', { state: lab, bar, label: T.cur.label });
  },
  // after a section has played two bars its fingerprint is compared with earlier ones of the same kind (A again?)
  relabel(){
    const T = this.T, c = T.cur; if(!c || c.n < 8 || c.relabelled) return;
    c.relabelled = true;
    const prev = T.sec.filter(s => s.fp && s.lab === c.lab); if(!prev.length) return;
    const all = T.sec.filter(s => s.fp), dist = (a, z) => Math.sqrt(a.reduce((s, x, i) => s + (x - z[i]) ** 2, 0)), ds = [];
    for(let i = 1; i < all.length; i++) ds.push(dist(all[i].fp, all[i - 1].fp));
    const med = ds.length ? ds.slice().sort((a, z) => a - z)[Math.floor(ds.length / 2)] : .25, fp = c.sum.map(s => s / c.n);
    let best = null, bd = 1e9; for(const s of prev){ const dd = dist(s.fp, fp); if(dd < bd){ bd = dd; best = s; } }
    if(best && bd < .6 * med){ const was = c.label; c.label = best.label.replace(/'+$/, '') + "'"; this.emit('section', { state: c.lab, bar: c.bar, label: c.label, repeats: best.label, was }); }
  },
  trackChange(why){
    if(this.T && this.T.bars < 8 && !/pause/.test(why)) return;
    this.emit('track', { n: this.nTracks + 1, why });
    this.T = newTrack(++this.nTracks, performance.now() / 1000, /pause/.test(why) ? null : this.T);
  },
  tap(kind){ const s = this.last || {}; return this.emit('tap', { what: kind, bar: s.bar, down: s.down, state: s.state, incoming: s.incoming }); }
};
A.MUSICSTUDY = MS;
})();
