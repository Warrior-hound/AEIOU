// aeiou - INSTRUMENT BARS (?try=classic, in the control panel under the audio meter): for DETECTION (nothing visual uses them).
// REAL TIME: every frame the live spectrum (the page's own analyser, zero delay) becomes features - 24 log bands, how fast each
// rises, 8 band flatness (tone vs noise), the spectral centre and how fast it climbs - and those predict 14 instruments:
//   DRUMS kick / perc / clap / hats / cymbals   BASS sub / bass   VOX vocals   MUSIC lead / pad / pluck / acid / riser / noise
//   - without the stem service: a hand-made guess per instrument;
//   - with reactor/stems.py on :8771 (Demucs + reactor/stem_parts.py, ~1.5 s late): its TRUE per-instrument levels are lined
//     up with the features the page saw at that moment (offset found by cross-correlation) and a ridge regression per
//     instrument is refit every 0.5 s (1 min memory): the splitter teaches the instant reader THIS song. Never waits for it.
// Each bar is scaled to that instrument's own range in the song (5th..98th percentile of the last ~2 min). The % on the right is
// how well the instant bar matches the splitter's truth (scored before learning each moment). Levels 0..1: AEIOU.STEMBARS.val.
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const P = k => m => m.parts && m.parts[k];
const BARS = [   // [group, name, colour, truth from the splitter message]
  ['DRUMS', 'KICK', '#ff3d6e', m => m.drumparts.kick], ['DRUMS', 'PERC', '#ff6b3d', P('perc')], ['DRUMS', 'CLAP', '#ffb13d', P('clap')],
  ['DRUMS', 'HATS', '#fff36b', P('hats')], ['DRUMS', 'CYMBALS', '#e8ffb0', P('cymbals')],
  ['BASS', 'SUB', '#1fd17a', P('sub')], ['BASS', 'BASS', '#3dff9a', P('bass')],
  ['VOX', 'VOCALS', '#3dd8ff', m => m.stems.vocals.db],
  ['MUSIC', 'LEAD', '#7d8bff', P('lead')], ['MUSIC', 'PAD', '#a37dff', P('pad')], ['MUSIC', 'PLUCK', '#c86bff', P('pluck')],
  ['MUSIC', 'ACID', '#ff6bf0', P('acid')], ['MUSIC', 'RISER', '#ff9ad5', P('riser')], ['MUSIC', 'NOISE', '#cccccc', P('noise')] ];
const NBAR = BARS.length;
const GUESS_OK = BARS.map(b => ['KICK', 'SUB', 'BASS', 'HATS'].includes(b[1]));   // the only ones the spectrum alone can tell
const NB = 24, EDGES = Array.from({ length: NB + 1 }, (_, i) => 30 * Math.pow(16000 / 30, i / NB)), NF = 8;
const iFL = 2 * NB, iCEN = iFL + NF, iCSL = iCEN + 1, iCSL2 = iCSL + 1, iX = iCSL2 + 1, NX = 21, D = iX + NX + 1;   // feature layout; the last one is the bias (1)
// FINGERPRINTS (iX ..): what tells instruments apart when they share frequencies -
//   harmonic clarity + pitch (a note vs noise), the FORMANT shape (12-point spectral envelope 250 Hz-4 kHz minus its tilt: a voice's
//   vowel humps vs a synth's even slope), VIBRATO + GLIDE (pitch wobbling 5-7 Hz / sliding = a voice), the kick's downward BOOM (low
//   centre falling), and the WAVEFORM: crest factor (spiky hits vs smooth tones) + zero-crossing rate (noisy hats vs pitched sound).
const sp = new URLSearchParams(location.search).get('stemport') || '', PORT = /^\d{4,5}$/.test(sp) ? sp : 8771;   // ?stemport= for test pages only
const SB = A.STEMBARS = { connected: false, off: 0, names: BARS.map(b => b[1]) };
const lvl = SB.lvl = new Float32Array(NBAR); SB.val = {};
const LN = new Float32Array(1024), TD = new Float32Array(2048), PH = [];       // log spectrum, waveform, pitch history
let lowC = 7, audio, cv, x, last = 0, lastMsg = 0, frameN = 0, offBlocks = [], blocksSeen = 0, cFast = 10, cSlow = 10, cSlow3 = 10;
const slow = new Float32Array(NB).fill(-100), F = new Float64Array(D);
const peak = new Float32Array(NBAR), hist = BARS.map(() => []), rng = BARS.map(() => [-60, -10]);
const H = [];                                                    // live features with wall-clock time (for lining up the splitter)
const XtX = new Float64Array(D * D), Xty = BARS.map(() => new Float64Array(D)), W = BARS.map(() => null), nT = new Int32Array(NBAR);
const err = new Float64Array(NBAR), tm = new Float64Array(NBAR), tv = new Float64Array(NBAR), fit = SB.fit = new Float32Array(NBAR);
const pct = (a, q) => { const s = a.slice().sort((p, r) => p - r); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const bandOf = hz => Math.max(0, Math.min(NB - 1, Math.floor(NB * Math.log(hz / 30) / Math.log(16000 / 30))));
const L = (lo, hi) => { let s = 0, n = 0; for(let b = bandOf(lo); b <= bandOf(hi); b++){ s += Math.pow(10, F[b] / 10); n++; } return 10 * Math.log10(s / n + 1e-20); };
const R = (lo, hi) => { let s = 0, n = 0; for(let b = bandOf(lo); b <= bandOf(hi); b++){ s += F[NB + b]; n++; } return s / n; };
const FL = hz => F[iFL + Math.floor(bandOf(hz) / 3)];             // flatness of the group holding hz: 0 tone .. 1 noise
const GUESS = [   // no splitter yet: a sensible reading of the spectrum (dB-like, each bar rescales to its own range)
  () => L(40, 120) + 1.5 * R(40, 120), () => L(150, 600) + 1.5 * R(150, 600), () => L(1000, 5000) + 1.5 * R(1000, 5000),
  () => L(7000, 16000) + 2 * R(7000, 16000), () => L(7000, 16000) - R(7000, 16000),
  () => L(25, 60), () => L(60, 300) - .5 * R(40, 120), () => L(300, 3000) - .3 * L(4000, 9000),
  () => L(800, 6000) + 10 * (1 - FL(2000)), () => L(200, 4000) - 1.5 * R(200, 4000), () => L(200, 6000) + 2 * R(200, 6000),
  () => L(200, 3000) + 10 * (1 - FL(800)) + 3 * R(200, 3000), () => L(200, 6000) + 20 * Math.max(0, F[iCSL]), () => L(2000, 16000) + 10 * FL(6000) ];
function fingerprints(pw, binHz, dt){
  const nb = Math.min(pw.length, LN.length);
  for(let j = 0; j < nb; j++) LN[j] = Math.log(pw[j] + 1e-14);
  const Lf = f => { const b = f / binHz, i = Math.floor(b), r = b - i; return i + 1 < nb ? LN[i] * (1 - r) + LN[i + 1] * r : -32; };
  // 1. harmonic clarity + pitch: best f0 in 80-700 Hz; harmonics vs the valleys halfway between them
  let best = -1e9, bf = 0;
  for(let c = 0; c < 44; c++){
    const f0 = 80 * Math.pow(700 / 80, c / 43); let sc = 0, n = 0;
    for(let h = 1; h <= 8 && h * f0 < 4500; h++){ sc += Lf(h * f0) - .5 * (Lf((h - .5) * f0) + Lf((h + .5) * f0)); n++; }
    sc /= Math.max(n, 1); if(sc > best){ best = sc; bf = f0; }
  }
  const clar = Math.max(0, best), pitch = Math.log2(bf / 220);
  // 2. formant shape: 12-point envelope 250 Hz - 4 kHz (1/3-octave means of the log spectrum) minus its straight-line tilt
  const E = [];
  for(let i = 0; i < 12; i++){ const fc = 250 * Math.pow(16, i / 11); let s = 0, n = 0; for(let f = fc / 1.12; f <= fc * 1.12; f += binHz){ s += Lf(f); n++; } E.push(s / Math.max(n, 1)); }
  const mx = 5.5, my = E.reduce((a, b) => a + b, 0) / 12; let sxy = 0, sxx = 0; E.forEach((v, i) => { sxy += (i - mx) * (v - my); sxx += (i - mx) ** 2; });
  const sl = sxy / sxx; let peak = 0;
  for(let i = 0; i < 12; i++){ const r = E[i] - (my + sl * (i - mx)); F[iX + 2 + i] = Math.max(-4, Math.min(4, r)); peak += r * r; }
  peak = Math.sqrt(peak / 12);
  // 3. vibrato + glide: the pitch over the last ~0.45 s, only while there is a clear note
  const now = performance.now() / 1000; PH.push([now, pitch * 1200, clar]); while(PH.length && PH[0][0] < now - .45) PH.shift();
  const ok = PH.filter(q => q[2] > .8); let vib = 0, gl = 0;
  if(ok.length > 8){
    const m = ok.reduce((a, q) => a + q[1], 0) / ok.length, tm = ok.reduce((a, q) => a + q[0], 0) / ok.length;
    let a = 0, b = 0; ok.forEach(q => { a += (q[0] - tm) * (q[1] - m); b += (q[0] - tm) ** 2; }); const slope = b > 0 ? a / b : 0;   // cents / s
    vib = Math.sqrt(ok.reduce((s2, q) => s2 + (q[1] - m - slope * (q[0] - tm)) ** 2, 0) / ok.length);   // wobble left after the glide
    gl = Math.abs(slope);
  }
  // 4. the kick's boom: the low centre (30-250 Hz) falling right after a hit
  let ls = 0, lw = 0; for(let f = 30; f < 250; f += binHz){ const p = Math.exp(Lf(f)); ls += p * Math.log2(f); lw += p; }
  const lc = lw > 0 ? ls / lw : 7, boom = Math.min(0, lc - lowC); lowC += (lc - lowC) * (1 - Math.exp(-dt / .08));
  // 5. the waveform: crest factor + zero-crossing rate
  let crest = 0, zcr = 0;
  if(audio.analyser.getFloatTimeDomainData){ audio.analyser.getFloatTimeDomainData(TD); let pk = 0, ss = 0, zc = 0;
    for(let j = 0; j < TD.length; j++){ const v = TD[j]; pk = Math.max(pk, Math.abs(v)); ss += v * v; if(j && (v >= 0) !== (TD[j - 1] >= 0)) zc++; }
    const rms = Math.sqrt(ss / TD.length); crest = rms > 1e-5 ? pk / rms : 0; zcr = zc / TD.length; }
  F[iX] = clar * 2; F[iX + 1] = pitch * 2;
  F[iX + 14] = Math.min(4, vib / 15); F[iX + 15] = Math.min(4, gl / 300); F[iX + 16] = boom * 10;
  F[iX + 17] = Math.min(6, crest / 2); F[iX + 18] = zcr * 20;
  F[iX + 19] = clar * peak; F[iX + 20] = clar * Math.min(4, vib / 15);   // a clear note WITH vowel humps / WITH vibrato = a voice
}
function features(dt){
  const pw = audio && audio.pw; if(!pw || !audio.ctx || !audio.analyser || audio.mode === 'demo') return false;
  const binHz = audio.ctx.sampleRate / audio.analyser.fftSize, k = 1 - Math.exp(-dt / .15);
  let sp = 0, sfp = 0;
  for(let b = 0; b < NB; b++){
    const a = Math.max(1, Math.floor(EDGES[b] / binHz)), e = Math.max(a, Math.min(pw.length - 1, Math.floor(EDGES[b + 1] / binHz)));
    let s = 0; for(let j = a; j <= e; j++) s += pw[j];
    const db = Math.max(-120, 10 * Math.log10(s / (e - a + 1) + 1e-20));
    F[b] = db; F[NB + b] = Math.max(0, db - slow[b]); slow[b] += (db - slow[b]) * k;
  }
  for(let g = 0; g < NF; g++){                                     // flatness per group of 3 bands
    const a = Math.max(1, Math.floor(EDGES[3 * g] / binHz)), e = Math.max(a, Math.min(pw.length - 1, Math.floor(EDGES[3 * g + 3] / binHz)));
    let lg = 0, ar = 0; for(let j = a; j <= e; j++){ const p = pw[j] + 1e-20; lg += Math.log(p); ar += p; }
    const n = e - a + 1; F[iFL + g] = Math.exp(lg / n) / (ar / n);
  }
  for(let j = 1; j < pw.length; j++){ sp += pw[j]; sfp += pw[j] * j * binHz; }
  const c = Math.log2(sfp / (sp + 1e-20) + 1);
  cFast += (c - cFast) * (1 - Math.exp(-dt / .1)); cSlow += (c - cSlow) * (1 - Math.exp(-dt / 1)); cSlow3 += (c - cSlow3) * (1 - Math.exp(-dt / 3));
  F[iCEN] = c; F[iCSL] = (cFast - cSlow) / .9; F[iCSL2] = (cFast - cSlow3) / 2.9;   // ~ octaves / s the centre is climbing (1 s, 3 s)
  fingerprints(pw, binHz, dt);
  F[D - 1] = 1; return true;
}
function solve(M, y){                                             // M w = y (Gauss-Jordan, partial pivoting)
  const n = y.length, a = Array.from({ length: n }, (_, i) => { const r = new Float64Array(n + 1); for(let j = 0; j < n; j++) r[j] = M[i * n + j]; r[n] = y[i]; return r; });
  for(let c = 0; c < n; c++){ let p = c; for(let r = c + 1; r < n; r++) if(Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]]; const d = a[c][c]; if(Math.abs(d) < 1e-12) return null;
    for(let r = 0; r < n; r++) if(r !== c){ const f = a[r][c] / d; if(f) for(let j = c; j <= n; j++) a[r][j] -= f * a[c][j]; } }
  return Float64Array.from(a, (r, i) => r[n] / r[i]);
}
function featAt(t0, t1){                                          // mean live features in [t0, t1) (wall clock, seconds)
  const out = new Float64Array(D); let n = 0;
  for(const h of H) if(h.t >= t0 && h.t < t1){ for(let j = 0; j < D; j++) out[j] += h.f[j]; n++; }
  if(!n) return null; for(let j = 0; j < D; j++) out[j] /= n; return out;
}
const RAWB = [['kick', 40, 150], ['lowmid', 150, 400], ['mid', 400, 2000], ['high', 2000, 6000], ['air', 6000, 16000]];
const Lf = (f, lo, hi) => { let s = 0, n = 0; for(let b = bandOf(lo); b <= bandOf(hi); b++){ s += Math.pow(10, f[b] / 10); n++; } return 10 * Math.log10(s / n + 1e-20); };
function bestOffset(blocks){                                      // the page hears the music a little later (or earlier) than the loopback.
  let best = SB.off, bc = -2;                                     // The splitter also sends the RAW mix's band levels = the same audio the page
  for(let off = -.1; off <= .3001; off += .01){                   // hears: the shift where all 5 bands line up is the offset (no beat ambiguity).
    let cs = 0, nb = 0;
    for(const [k, lo, hi] of RAWB){
      const xs = [], ys = [];
      for(const b of blocks){ if(!b.raw) continue; const f = featAt(b.t + off, b.t + off + .05); if(f){ xs.push(Lf(f, lo, hi)); ys.push(b.raw[k]); } }
      if(xs.length < 20) continue;
      const mx = xs.reduce((p, q) => p + q, 0) / xs.length, my = ys.reduce((p, q) => p + q, 0) / ys.length;
      let sxy = 0, sxx = 0, syy = 0; xs.forEach((v, i) => { sxy += (v - mx) * (ys[i] - my); sxx += (v - mx) ** 2; syy += (ys[i] - my) ** 2; });
      cs += sxy / Math.sqrt(sxx * syy + 1e-9); nb++;
    }
    if(nb){ const c = cs / nb; if(c > bc){ bc = c; best = off; } }
  }
  return best;
}
function onMsg(m){
  lastMsg = performance.now();
  const cols = BARS.map(b => b[3](m)), n = cols[0].length, t0 = m.t - (m.lag || 1.1) - n * .01;   // wall time of this slice's first 10 ms
  const blocks = [];
  const pmean = (c, j) => { if(!c || c.length < j + 5) return null; let s = 0; for(let q = 0; q < 5; q++) s += Math.pow(10, c[j + q] / 10); return 10 * Math.log10(s / 5 + 1e-12); };
  const sd = ['drums', 'bass', 'other', 'vocals'].map(k => m.stems[k] && m.stems[k].db).filter(Boolean);   // the mix = all 4 stems
  const mix = sd.length ? sd[0].map((_, j) => 10 * Math.log10(sd.reduce((a, c) => a + Math.pow(10, (c[j] || -120) / 10), 0) + 1e-12)) : null;
  for(let j = 0; j + 5 <= n; j += 5) blocks.push({ t: t0 + j * .01, y: cols.map(c => { const v = pmean(c, j), mx = mix && pmean(mix, j); return v === null || mx === null ? null : Math.max(-60, v - mx); }), raw: m.raw ? Object.fromEntries(RAWB.map(([k]) => [k, pmean(m.raw[k], j)])) : null });
  offBlocks.push(...blocks); if(offBlocks.length > 400) offBlocks.splice(0, offBlocks.length - 400);
  if(offBlocks.length >= 100 && blocksSeen % 200 < blocks.length) SB.off = bestOffset(offBlocks.slice(-120));   // re-checked every ~10 s
  blocksSeen += blocks.length;
  const lam = Math.exp(-.05 / 60);                                // ~1 min memory
  for(const b of blocks){
    const f = featAt(b.t + SB.off, b.t + SB.off + .05); if(!f) continue;
    for(let a = 0; a < D * D; a++) XtX[a] *= lam;
    for(let a = 0; a < D; a++){ const fa = f[a]; for(let c = 0; c < D; c++) XtX[a * D + c] += fa * f[c]; }
    b.y.forEach((y, i) => {
      if(y === null) return;
      if(W[i]){ let p = 0; for(let j = 0; j < D; j++) p += W[i][j] * f[j]; err[i] = err[i] * .995 + .005 * (y - p) ** 2; }   // honest: scored BEFORE learning it
      tm[i] = nT[i] ? tm[i] * .995 + .005 * y : y; tv[i] = tv[i] * .995 + .005 * (y - tm[i]) ** 2;
      const v = Xty[i]; for(let a = 0; a < D; a++) v[a] = v[a] * lam + f[a] * y; nT[i]++;
    });
  }
  const M = XtX.slice(); let tr = 0; for(let a = 0; a < D; a++) tr += M[a * D + a];
  for(let a = 0; a < D - 1; a++) M[a * D + a] += .002 * tr / D;    // ridge (not on the bias)
  for(let i = 0; i < NBAR; i++) if(nT[i] >= 200){ const w = solve(M, Array.from(Xty[i])); if(w) W[i] = w; if(W[i] && nT[i] > 400) fit[i] = Math.max(0, 1 - err[i] / (tv[i] || 1)); }
}
function connect(){
  let ws; try { ws = new WebSocket('ws://127.0.0.1:' + PORT); } catch(e){ setTimeout(connect, 3000); return; }
  ws.onopen = () => { SB.connected = true; };
  ws.onclose = () => { SB.connected = false; setTimeout(connect, 3000); };
  ws.onerror = () => {};
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch(err){ return; } if(m.stems && m.drumparts && m.t) onMsg(m); };
}
function draw(t){
  requestAnimationFrame(draw);
  const dt = Math.max(.001, Math.min(.1, (t - last) / 1000)); last = t;
  const ok = features(dt), now = Date.now() / 1000, fresh = performance.now() - lastMsg < 30000;
  if(ok){ H.push({ t: now, f: Float64Array.from(F) }); while(H.length && H[0].t < now - 8) H.shift(); }
  frameN++;
  for(let i = 0; i < NBAR; i++){
    let y = -120;
    if(ok){ if(fresh && W[i]){ y = 0; for(let j = 0; j < D; j++) y += W[i][j] * F[j]; } else y = GUESS[i](); }
    if(ok && frameN % 4 === 0){ hist[i].push(y); if(hist[i].length > 1800) hist[i].shift(); }
    if(frameN % 60 === i && hist[i].length > 60){ const lo = pct(hist[i], .05); rng[i] = [lo, Math.max(pct(hist[i], .98), lo + 6)]; }
    const taughtI = fresh && W[i], live = ok && (taughtI || GUESS_OK[i]);
    // taught: the bar = this instrument's SHARE of the mix (-32 dB = empty: absent, -4 dB = full: it dominates) - an instrument that
    // isn't playing stays empty. Guess mode: only kick / sub / bass / hats (readable from the spectrum), scaled to their own range.
    const v = !live ? 0 : taughtI ? Math.max(0, Math.min(1, (y + 32) / 28)) : Math.max(0, Math.min(1, (y - rng[i][0]) / (rng[i][1] - rng[i][0])));
    lvl[i] = Math.max(v, lvl[i] * Math.exp(-dt / .08)); peak[i] = Math.max(lvl[i], peak[i] - dt * .4); SB.val[BARS[i][1]] = lvl[i];
  }
  const Wd = cv.clientWidth, Hd = cv.clientHeight, dpr = devicePixelRatio || 1;
  if(!Wd) return;                                                 // panel hidden
  if(cv.width !== Math.round(Wd * dpr) || cv.height !== Math.round(Hd * dpr)){ cv.width = Math.round(Wd * dpr); cv.height = Math.round(Hd * dpr); }
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, Wd, Hd);
  x.font = '600 10px system-ui,sans-serif'; x.textBaseline = 'middle';
  const taught = W.filter(Boolean).length;
  x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText('INSTRUMENTS · live', 0, 6);
  x.textAlign = 'right';
  x.fillText(!ok ? 'no audio input' : fresh && taught ? 'taught by splitter (' + taught + '/' + NBAR + ')' : SB.connected ? 'splitter on · learning' : 'splitter off: kick/sub/bass/hats only', Wd, 6);
  let yy = 16, grp = '';
  for(let i = 0; i < NBAR; i++){
    if(BARS[i][0] !== grp){ grp = BARS[i][0]; yy += 4; }
    const bx = 56, bw = Wd - bx - 30, rh = 9;
    const dimI = !(fresh && W[i]) && !GUESS_OK[i];
    x.fillStyle = dimI ? '#555' : '#ccc'; x.textAlign = 'left'; x.fillText(BARS[i][1], 0, yy + rh / 2);
    x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(bx, yy, bw, rh);
    x.fillStyle = BARS[i][2]; x.globalAlpha = .9; x.fillRect(bx, yy, bw * lvl[i], rh); x.globalAlpha = 1;
    x.fillRect(bx + bw * peak[i] - 1, yy, 2, rh);
    x.textAlign = 'right'; x.fillStyle = fresh && W[i] && nT[i] > 400 && !(tv[i] < 6 && tm[i] < -40) ? (fit[i] > .6 ? '#8f8' : fit[i] > .3 ? '#fd6' : '#f88') : 'rgba(255,255,255,.3)';
    x.fillText(fresh && W[i] && nT[i] > 400 ? (tv[i] < 6 && tm[i] < -40 ? 'none' : Math.round(fit[i] * 100) + '%') : '--', Wd, yy + rh / 2);   // 'none': barely heard in this song (nothing to score)
    yy += rh + 3;
  }
}
SB.start = function(a){
  audio = a; const meter = document.getElementById('meter'); if(!meter) return;
  cv = document.createElement('canvas'); cv.id = 'stembars';
  cv.title = 'Detection only. Real time (0 delay) from the live spectrum. With reactor/stems.py running (:8771) the splitter teaches it this song (% = how well each bar matches the splitter); without it the bars are a spectrum-based guess.';
  cv.style.cssText = 'display:block;width:100%;height:' + (16 + 16 + NBAR * 12) + 'px;margin:6px 0;';
  meter.after(cv); x = cv.getContext('2d');
  connect(); requestAnimationFrame(draw);
};
})();
