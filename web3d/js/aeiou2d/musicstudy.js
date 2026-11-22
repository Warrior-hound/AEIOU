// aeiou - MUSIC STUDY v3: the song compared with ITSELF, from the sound.
//   BEAT CAPTURE: onset envelope from the raw spectrum (spectral flux) -> tempo by autocorrelation of the last ~8 s
//     (half / double time folded together) -> beat phase by comb alignment, both smoothed by Kalman filters; forward-only beats
//   BARS: every bar becomes a fingerprint (band energies in dB + kick / snare / hat activity); ALL bars of the track are kept
//   CHANGE: the last bars vs the bars before them, as an effect size (difference / the song's own spread); a boundary is a change
//     unusual for THIS song (above its own novelty distribution)
//   ELEMENTS: a band only has an IN / OUT if the song shows two separated levels (1 vs 2 cluster BIC on its bar history)
//   DROP: on the first beat of a bar, the low end jumping back after a low-end gap; size ranked against the song's own jumps
//   SECTIONS: boundaries; each section matched against earlier ones by fingerprint (A, B, A')
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const BANDS = [['sub', 30, 60], ['bass', 60, 150], ['lowmid', 150, 500], ['mid', 500, 2000], ['high', 2000, 6000], ['air', 6000, 16000]];
const ONS = [['kick', 30, 150], ['snare', 1000, 4000], ['hats', 7000, 16000]];
const NAMES = [...BANDS.map(b => b[0]), ...ONS.map(o => o[0])];
const ENV_HZ = 100, ENV_N = ENV_HZ * 8;                                      // onset envelope: 100 samples/s, last 8 s
const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];   // Krumhansl-Kessler key profiles
const cosv = (a, b) => { let d = 0, na = 0, nb = 0; for(let i = 0; i < a.length; i++){ d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb + 1e-12); };
const corr = (a, b) => { const ma = mean(a), mb = mean(b); let d = 0, na = 0, nb = 0; for(let i = 0; i < a.length; i++){ d += (a[i] - ma) * (b[i] - mb); na += (a[i] - ma) ** 2; nb += (b[i] - mb) ** 2; } return d / Math.sqrt(na * nb + 1e-12); };
function keyOf(ch){ let best = null; for(let r = 0; r < 12; r++) for(const [prof, q] of [[KMAJ, 'major'], [KMIN, 'minor']]){ const rot = prof.map((_, i) => prof[(i - r + 12) % 12]); const c = corr(ch, rot); if(!best || c > best.c) best = { c, name: NOTE[r] + ' ' + q }; } return best; }
function chordOf(ch){ let best = null; for(let r = 0; r < 12; r++) for(const [iv, q] of [[[0, 4, 7], ''], [[0, 3, 7], 'm']]){ const t = new Array(12).fill(0); iv.forEach(k => t[(r + k) % 12] = 1); const c = cosv(ch, t); if(!best || c > best.c) best = { c, name: NOTE[r] + q }; } return best; }
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))) + 1e-9; };

// 1-D: is there real evidence of TWO levels? (BIC of 1 vs 2 Gaussians, k-means split)
function twoLevels(xs){
  if(xs.length < 12) return null;
  const s = xs.slice().sort((a, b) => a - b);
  let best = null;
  for(let i = 3; i < s.length - 3; i++){
    const lo = s.slice(0, i), hi = s.slice(i), sse = lo.reduce((t, x) => t + (x - mean(lo)) ** 2, 0) + hi.reduce((t, x) => t + (x - mean(hi)) ** 2, 0);
    if(!best || sse < best.sse) best = { sse, i, mlo: mean(lo), mhi: mean(hi) };
  }
  const n = s.length, v1 = sd(s) ** 2, v2 = Math.max(best.sse / n, 1e-9);
  const bic1 = n * Math.log(v1) + 2 * Math.log(n), bic2 = n * Math.log(v2) + 5 * Math.log(n);
  if(bic2 >= bic1 - 10) return null;                                        // not clearly two levels: the element is just "there"
  return { cut: (best.mlo + best.mhi) / 2, lo: best.mlo, hi: best.mhi };
}

function newTrack(n){ return { n, t0: performance.now() / 1000, bars: [], nov: [], jumps: [], secs: [], cur: null, letters: 0, inEl: {}, lastBoundary: -99, gapBars: 0 }; }

const MS = {
  T: null, log: [], onEvent: null, nTracks: 0, last: null, quietT: 0, bins: null, prev: null,
  env: new Float32Array(ENV_N), envW: 0, envAcc: 0, envT: 0, t: 0,
  beat: { T: null, P: 1, ph: 0, phP: 1, next: null, idx: -1, conf: 0, lastEst: 0, downVote: [0, 0, 0, 0] },
  barAcc: null, beatAcc: null, beatsInBar: 0,
  init(){ this.T = newTrack(++this.nTracks); },
  emit(k, o){ const e = Object.assign({ k, t: +(performance.now() / 1000).toFixed(2) }, o); this.log.push(e); if(this.log.length > 8000) this.log.shift(); if(this.onEvent) this.onEvent(e); return e; },
  frame(F, dt, audio){
    if(!this.T) this.init();
    if(!audio.freq || !audio.ctx || audio.mode === 'demo') return null;
    this.t += dt;
    if(!this.bins){ const hz = audio.ctx.sampleRate / audio.analyser.fftSize, r = (a, b) => [Math.max(1, Math.round(a / hz)), Math.max(2, Math.round(b / hz))]; this.bins = { B: BANDS.map(x => r(x[1], x[2])), O: ONS.map(x => r(x[1], x[2])), all: r(30, 16000) }; }
    const f = audio.freq, pw = ([a, b]) => { let s = 0; for(let i = a; i < b; i++) s += Math.pow(10, f[i] / 10); return s / (b - a); }, db = p => 10 * Math.log10(p + 1e-12);
    const bandDb = this.bins.B.map(pw).map(db), onDb = this.bins.O.map(pw).map(db);
    if(!this.pcMap){ const hz = audio.ctx.sampleRate / audio.analyser.fftSize; this.pcMap = []; for(let i = 1; i < f.length; i++){ const fr = i * hz; if(fr >= 130 && fr <= 5000) this.pcMap.push([i, ((Math.round(69 + 12 * Math.log2(fr / 440)) % 12) + 12) % 12, fr]); } this.chAcc = new Array(12).fill(0); this.melAcc = {}; }
    const chF = new Array(12).fill(0);
    if(!this.richB){ const hz = audio.ctx.sampleRate / audio.analyser.fftSize; this.richB = [Math.round(200 / hz), Math.round(8000 / hz)]; }
    let rich = 0; { let lg = 0, ar = 0, n = 0; for(let i = this.richB[0]; i < this.richB[1]; i++){ const pw0 = Math.pow(10, f[i] / 10) + 1e-12; lg += Math.log(pw0); ar += pw0; n++; } rich = Math.exp(lg / n) / (ar / n); }   // flatness 0..1
    const wide = audio.waveWidth || 0;
    { let mx = -1e9, mb = null;
      for(const [i, pc, fr] of this.pcMap){ const pwr = Math.pow(10, f[i] / 10); chF[pc] += pwr; this.chAcc[pc] += pwr * dt; if(fr >= 250 && fr <= 2500 && f[i] > mx){ mx = f[i]; mb = fr; } }
      if(mb){ const note = Math.round(69 + 12 * Math.log2(mb / 440)); this.melAcc[note] = (this.melAcc[note] || 0) + Math.pow(10, mx / 10) * dt; } }
    // spectral flux per onset band (dB rise) + broadband flux for the beat tracker
    if(!this.prev) this.prev = { on: onDb.slice(), spec: Float32Array.from(f) };
    const onFlux = onDb.map((v, i) => Math.max(0, v - this.prev.on[i]));
    let flux = 0; const [a0, b0] = this.bins.all; for(let i = a0; i < b0; i++){ const d = f[i] - this.prev.spec[i]; if(d > 0) flux += d; this.prev.spec[i] = f[i]; }
    flux /= (b0 - a0); this.prev.on = onDb;
    // silence / pauses
    const quiet = F.silent || (F.quiet || 0) > .4;
    if(quiet) this.quietT += dt; else if(this.quietT > 0){ const q = this.quietT; this.quietT = 0; if(q > 1.2) this.trackChange('a ' + q.toFixed(1) + ' s pause, then music'); }
    // ---- THE DROP: tension then release, measured on several kinds of energy at once, all relative to this song.
    //      Each beat's ATTACK (its first ~0.12 s) is captured: loudness, low end, mids, brightness, kick, percussion.
    //      Every dimension is z-scored against this song's own history (equal weight - no genre favourite);
    //      contrast = this beat's energy vs the last 4 bars; novelty = how different the whole sound is from the last 4 bars.
    //      A DROP = one of this song's very biggest releases, right after the energy sat below the song's usual level.
    if(this.att && !this.att.done){
      const at = this.att; at.n++; bandDb.forEach((v, k) => at.p[k] += Math.pow(10, v / 10)); onFlux.forEach((v, k) => at.o[k] = Math.max(at.o[k], v)); chF.forEach((v, k) => at.ch[k] += v); at.rich += rich; at.wide += wide;
      if(this.t - at.t0 >= Math.min(.12, .3 * (this.beat.T || .5))){ at.done = true; this.judgeAttack(at); }
    }
    // ---- onset envelope at 100 Hz
    this.envAcc = Math.max(this.envAcc, flux + 2 * onFlux[0]); this.envT += dt;
    while(this.envT >= 1 / ENV_HZ){ this.envT -= 1 / ENV_HZ; this.env[this.envW % ENV_N] = this.envAcc; this.envW++; this.envAcc = 0; }
    // ---- accumulate the current beat (band levels in power, onset maxima)
    if(!this.beatAcc) this.beatAcc = { p: BANDS.map(() => 0), o: ONS.map(() => 0), n: 0 };
    bandDb.forEach((v, i) => this.beatAcc.p[i] += Math.pow(10, v / 10) * dt);
    onFlux.forEach((v, i) => this.beatAcc.o[i] = Math.max(this.beatAcc.o[i], v));
    this.beatAcc.n += dt;
    // ---- BEAT CAPTURE: tempo by autocorrelation every 0.5 s, phase by comb alignment, Kalman-smoothed
    const Bt = this.beat;
    if(this.envW > ENV_HZ * 4 && this.t - Bt.lastEst > .5){ Bt.lastEst = this.t; this.estimateBeat(); }
    if(Bt.T === null || quiet) return null;
    if(Bt.next === null) Bt.next = this.t + Bt.T;
    if(this.t < Bt.next) return null;
    Bt.next += Bt.T; if(Bt.next < this.t) Bt.next = this.t + Bt.T;            // never run backwards
    Bt.idx++;
    // the bar's "1": vote by where the low end hits hardest + the reactor's downbeat when it has one
    const pos = ((Bt.idx % 4) + 4) % 4;
    Bt.downVote = Bt.downVote.map(v => v * .98); Bt.downVote[pos] += this.beatAcc.o[0];
    if(F.downAnchor !== undefined){ const off = ((Math.round(F.downAnchor) - Math.floor(F.beatPos)) % 4 + 4) % 4; Bt.downVote[((Bt.idx + off) % 4 + 4) % 4] += 1.5; }
    const down = Bt.downVote.indexOf(Math.max(...Bt.downVote));
    const beatInBar = ((pos - down) % 4 + 4) % 4;
    const bv = { db: this.beatAcc.p.map(p => db(p / Math.max(this.beatAcc.n, 1e-3))), on: this.beatAcc.o.slice() };
    this.att = { t0: this.t, p: BANDS.map(() => 0), o: ONS.map(() => 0), ch: new Array(12).fill(0), rich: 0, wide: 0, n: 0, beatInBar, done: false };
    this.beatAcc = null;
    return this.onBeat(bv, beatInBar, F);
  },
  estimateBeat(){
    const Bt = this.beat, N = Math.min(this.envW, ENV_N), x = new Float32Array(N);
    for(let i = 0; i < N; i++) x[i] = this.env[(this.envW - N + i) % ENV_N];
    const m = mean(x); for(let i = 0; i < N; i++) x[i] -= m;
    // autocorrelation over 60..200 bpm; fold half / double time (a lag and its double both count)
    let best = 0, bl = 0; const ac = [];
    for(let L = Math.round(ENV_HZ * 60 / 200); L <= Math.round(ENV_HZ * 60 / 60); L++){ let s = 0; for(let i = L; i < N; i++) s += x[i] * x[i - L]; ac[L] = s; }
    for(let L = 30; L < ac.length; L++){ if(ac[L] === undefined) continue; const s = ac[L] + .5 * (ac[2 * L] || 0) + .5 * (ac[Math.round(L / 2)] || 0); if(s > best){ best = s; bl = L; } }
    if(!bl) return;
    // fold into the dance range the music itself prefers (whichever of L, L/2, 2L has the most support between 90 and 180 bpm)
    const cand = [bl, bl / 2, bl * 2].filter(L => 60 * ENV_HZ / L >= 90 && 60 * ENV_HZ / L <= 180);
    const L = cand.length ? cand[0] : bl, Tm = L / ENV_HZ;
    const zero = ac[0] || x.reduce((s, v) => s + v * v, 0), conf = clamp(best / (zero * 1.5 + 1e-9), 0, 1);
    // Kalman on the period; a jump far from the current tempo needs to persist (gating)
    if(Bt.T === null){ Bt.T = Tm; Bt.P = .0004; }
    else { const S = Bt.P + .0004, inn = Tm - Bt.T; if(inn * inn < 9 * S || (Bt.rej = (Bt.rej || 0) + 1) > 8){ const K = Bt.P / S; Bt.T += K * inn; Bt.P = (1 - K) * Bt.P + 1e-6; Bt.rej = 0; } }
    // phase: comb alignment of the envelope with the beat grid (strongest onset positions), nudging the next beat time
    const per = Bt.T * ENV_HZ; let bp = 0, bs = -1;
    for(let o = 0; o < per; o++){ let s = 0; for(let k = 0; k < 16; k++){ const i = Math.round(N - 1 - o - k * per); if(i < 0) break; s += x[i]; } if(s > bs){ bs = s; bp = o; } }
    const lastBeatT = this.t - bp / ENV_HZ;                                   // most recent beat time per the comb
    if(Bt.next !== null){ let pred = Bt.next - Bt.T; let e = (lastBeatT - pred) / Bt.T; e -= Math.round(e); Bt.next += e * Bt.T * .25; }
    Bt.conf = conf; Bt.bpm = 60 / Bt.T;
  },
  judgeAttack(at){
    const T = this.T, db = x => 10 * Math.log10(x + 1e-12), P = at.p.map(x => x / Math.max(1, at.n));
    const tot = P.reduce((a, b) => a + b, 0);
    T.att = T.att || []; const H = T.att;
    const chs = at.ch.reduce((a, b) => a + b, 0) || 1, ch = at.ch.map(x => x / chs), prevCh = H.slice(-16).filter(h => h.ch);
    const harm = prevCh.length ? 1 - cosv(ch, ch.map((_, i) => mean(prevCh.map(h => h.ch[i])))) : 0;   // the notes vs the last 4 bars' notes
    const v = [db(tot), db(P[0] + P[1]), db(P[2] + P[3]), db(P[4] + P[5]) - db(tot), at.o[0], at.o[1] + at.o[2], harm, at.rich / Math.max(1, at.n)];   // loud, low, mids, brightness, kick, percussion, notes, richness
    let res = null;
    if(H.length >= 32){
      const dims = v.length, mu = [], sg = [];
      for(let d = 0; d < dims; d++){ const col = H.map(h => h.v[d]); mu.push(mean(col)); sg.push(sd(col)); }
      const z = x => x.map((y, d) => clamp((y - mu[d]) / sg[d], -3, 3));   // capped: no single measure can carry the score
      const zn = z(v), en = mean(zn);
      const last = H.slice(-16), zl = last.map(h => z(h.v)), el = mean(zl.map(mean));
      const ref = zn.map((_, d) => mean(zl.map(r => r[d])));
      const contrast = en - el, novelty = Math.sqrt(mean(zn.map((y, d) => (y - ref[d]) ** 2)));
      const agree = zn.filter((y, d) => y - ref[d] > 1).length;              // how many measures jumped clearly (> 1 song-sd) together
      const score = contrast + novelty * Math.sign(contrast) + Math.max(0, -el);   // + tension bonus: the last 4 bars sat below this song's usual energy
      T.scores = T.scores || []; const so = T.scores.slice().sort((a, b) => a - b);
      const q = p => so.length ? so[Math.floor(p * (so.length - 1))] : Infinity;
      const barSec = 4 * 60 / (this.beat.bpm || 128), sinceDrop = this.t - (T.lastDropT || -1e9);
      let kind = null;
      if(contrast > 0 && sinceDrop > 8 * barSec){
        if(agree >= 3 && so.length >= 64 && score >= q(.99) && score >= Math.max(...so.slice(-128)) * .85) kind = 'DROP';   // one of this song's very biggest releases, many things at once
        else if(agree >= 3 && so.length < 64 && score > 2.5) kind = 'DROP';      // early in a song: a clearly huge release
        else if(so.length >= 32 && score >= q(.95)) kind = 'lift';
      }
      T.scores.push(score);
      if(kind){
        if(kind === 'DROP'){ T.lastDropT = this.t; T.dropMax = Math.max(T.dropMax || 0, score); }
        res = { kind, agree, mag: kind === 'DROP' ? +(score / T.dropMax).toFixed(2) : 0, score: +score.toFixed(2), contrast: +contrast.toFixed(2), novelty: +novelty.toFixed(2), beforeBars: +el.toFixed(2), onBar1: at.beatInBar === 0, beat: at.beatInBar + 1, bar: T.bars.length,
          what: ['loud', 'low', 'mids', 'bright', 'kick', 'perc', 'notes', 'richness'].map((nm, d) => [nm, zn[d] - ref[d]]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0] + ' +' + x[1].toFixed(1)) };
        this.emit('release', res);
      }
    }
    H.push({ v, ch }); if(H.length > 4096) H.shift();
    return res;
  },
  onBeat(bv, beatInBar, F){
    const T = this.T;
    if(!this.barAcc) this.barAcc = { db: BANDS.map(() => []), on: ONS.map(() => []) };
    bv.db.forEach((v, i) => this.barAcc.db[i].push(v)); bv.on.forEach((v, i) => this.barAcc.on[i].push(v));
    let st = null;
    const low = b => (b[0] + b[1]) / 2;                                       // sub + bass (dB)
    // ---- a full bar: fingerprint, change vs earlier bars, elements, sections
    if(beatInBar === 3){
      const bar = { db: this.barAcc.db.map(mean), on: this.barAcc.on.map(mean) }; this.barAcc = null;
      bar.v = [...bar.db, ...bar.on];
      { const cs = this.chAcc.reduce((a, b) => a + b, 0) || 1; bar.ch = this.chAcc.map(x => x / cs); this.chAcc = new Array(12).fill(0);
        const mk = Object.keys(this.melAcc).sort((a, b) => this.melAcc[b] - this.melAcc[a]); bar.mel = mk.length ? NOTE[((+mk[0]) % 12 + 12) % 12] + (Math.floor(+mk[0] / 12) - 1) : '-'; this.melAcc = {};
        T.keyAcc = (T.keyAcc || new Array(12).fill(0)).map((x, i) => x + bar.ch[i]);
        const key = keyOf(T.keyAcc), chord = chordOf(bar.ch);
        bar.key = key.name; bar.chord = chord.c > .55 ? chord.name : '?';
        let best = null; for(let k = 0; k < T.bars.length - 3; k++){ if(!T.bars[k].ch) continue; const c = cosv(bar.ch, T.bars[k].ch); if(!best || c > best.c) best = { c, k }; }
        bar.rep = best && best.c > .95 ? best.k + 1 : null;
        const recent = T.bars.slice(-4).filter(b => b.ch); bar.hchg = recent.length ? +(1 - cosv(bar.ch, bar.ch.map((_, i) => mean(recent.map(b => b.ch[i]))))).toFixed(3) : 0; }
      T.bars.push(bar);
      const n = T.bars.length, H = T.bars.map(b => b.v), sds = bar.v.map((_, j) => sd(H.map(v => v[j])));
      // novelty: the last 2 bars vs the 6 before, as an effect size over all features (in this song's own spread)
      let nov = 0;
      if(n >= 8){ const a = H.slice(-2), b = H.slice(-8, -2); nov = Math.sqrt(bar.v.reduce((s, _, j) => s + ((mean(a.map(v => v[j])) - mean(b.map(v => v[j]))) / sds[j]) ** 2, 0) / bar.v.length); T.nov.push(nov); }
      const nm = mean(T.nov), ns = sd(T.nov);
      const boundary = n >= 8 && T.nov.length >= 8 && nov > nm + 2 * ns && n - T.lastBoundary >= 4;
      // elements: IN / OUT only where the song shows two levels
      const els = NAMES.map((k, j) => { const m2 = twoLevels(H.map(v => v[j])); const inn = m2 ? bar.v[j] > m2.cut : null; return { k, inn, two: !!m2 }; });
      const changes = [];
      els.forEach(e => { if(e.inn === null) return; const was = T.inEl[e.k]; if(was !== undefined && was !== e.inn) changes.push((e.inn ? '+' : '-') + e.k); T.inEl[e.k] = e.inn; });
      if(boundary){
        T.lastBoundary = n;
        if(T.cur) { T.cur.end = n - 1; T.secs.push(T.cur); }
        const fp = bar.v, near = T.secs.map(s => ({ s, d: Math.sqrt(s.fp.reduce((t, x, j) => t + ((x - fp[j]) / sds[j]) ** 2, 0) / fp.length) })).sort((a, b) => a.d - b.d)[0];
        const hNear = T.secs.map(sc => ({ sc, c: sc.ch ? cosv(sc.ch, bar.ch) : 0 })).sort((a, b) => b.c - a.c)[0];
        const back = (near && near.d < nm) ? near.s : (hNear && hNear.c > .96 ? hNear.sc : null);
        const label = back ? back.label.replace(/'+$/, '') + "'" : String.fromCharCode(65 + (T.letters++ % 26));
        T.cur = { label, start: n, fp: fp.slice(), ch: bar.ch.slice() };
        this.emit('section', { bar: n, label, novelty: +nov.toFixed(2), returns: label.endsWith("'") ? label : null, changed: changes });
      } else if(T.cur){ T.cur.fp = T.cur.fp.map((x, j) => x + (bar.v[j] - x) / Math.max(1, n - T.cur.start + 1)); }
      if(!T.cur){ T.cur = { label: String.fromCharCode(65 + (T.letters++ % 26)), start: n, fp: bar.v.slice() }; }
      if(changes.length) this.emit('change', { bar: n, changes });
      { const lows = H.map(v => (v[0] + v[1]) / 2), lm = mean(lows), ls = sd(lows), l = (bar.v[0] + bar.v[1]) / 2; T.lowUsual = lm; T.lowSd = ls; T.gapBars = l < lm - ls ? (T.gapBars || 0) + 1 : (T.gapBars > 0 && !T.dropT ? T.gapBars : 0); }
      // drop incoming: the low end is down vs this song (a gap) and the highs are rising over the last bars
      const lows = H.map(v => (v[0] + v[1]) / 2), gapNow = (mean(lows) - mean(lows.slice(-2))) / sd(lows);
      const highs = H.slice(-4).map(v => (v[4] + v[5]) / 2), rise = highs.length >= 4 ? (highs[3] - highs[0]) / (sd(H.map(v => (v[4] + v[5]) / 2)) + 1e-9) : 0;
      T.incoming = clamp((gapNow > 1 ? .5 : 0) + (gapNow > 1 && rise > .5 ? .4 : 0) + (gapNow > 2 ? .1 : 0), 0, 1);
      this.emit('bar', { bar: n, track: T.n, sec: T.cur.label, nov: +nov.toFixed(2), bpm: +(this.beat.bpm || 0).toFixed(1), conf: +this.beat.conf.toFixed(2), gap: +gapNow.toFixed(2), rise: +rise.toFixed(2), incoming: T.incoming, els: els.map(e => e.inn === null ? '.' : e.inn ? '1' : '0').join(''), v: bar.v.map(x => +x.toFixed(1)), key: bar.key, chord: bar.chord, mel: bar.mel, rep: bar.rep, hchg: bar.hchg, ch: bar.ch.map(x => +x.toFixed(3)) });
      st = { key: bar.key, chord: bar.chord, mel: bar.mel, rep: bar.rep, hchg: bar.hchg };
      st = Object.assign(st || {}, { barDone: true, nov, boundary, els, changes });
    }
    this.last = Object.assign({ beatInBar, bar: T.bars.length, track: T.n, inTrack: performance.now() / 1000 - T.t0, bpm: this.beat.bpm, conf: this.beat.conf, section: T.cur ? T.cur.label : '-', incoming: T.incoming || 0, els: (st && st.els) || (this.last && this.last.els) || [] }, st || {});
    return this.last;
  },
  trackChange(why){ if(this.T && this.T.bars.length < 8 && !/pause/.test(why)) return; this.emit('track', { n: this.nTracks + 1, why }); this.T = newTrack(++this.nTracks); },
  tap(kind){ const s = this.last || {}; return this.emit('tap', { what: kind, bar: s.bar, beat: s.beatInBar }); }
};
A.MUSICSTUDY = MS;
})();
