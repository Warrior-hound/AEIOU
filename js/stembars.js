// aeiou - INSTRUMENT BARS (?try=classic, in the control panel under the audio meter): kick / snare / hats / bass / vocals / synth,
// REAL TIME. Every frame the live spectrum (the page's own analyser, zero delay) is turned into 24 log bands + how fast each one
// rises. Those features predict each instrument's level:
//   - without the stem service: a hand-made guess (kick = low thump, hats = air, vocals ~ the voice band ...);
//   - with reactor/stems.py on :8771 (Demucs, ~1.5 s late): its TRUE per-stem levels are lined up with the features the page
//     saw at that moment and a small ridge regression per instrument is refit every 0.5 s (1 min memory) - the splitter teaches
//     the instant reader what THIS song's vocal / synth / bass look like. The bars never wait for the splitter.
// Each bar is scaled to that instrument's own range in the song (5th..98th percentile of the last ~2 min).
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const NAMES = ['KICK', 'SNARE', 'HATS', 'BASS', 'VOCALS', 'SYNTH'], COLS = ['#ff3d6e', '#ffb13d', '#fff36b', '#3dff9a', '#3dd8ff', '#c86bff'];
const TARGET = [m => m.drumparts.kick, m => m.drumparts.snare, m => m.drumparts.hats, m => m.stems.bass.db, m => m.stems.vocals.db, m => m.stems.other.db];
const NB = 24, EDGES = Array.from({ length: NB + 1 }, (_, i) => 30 * Math.pow(16000 / 30, i / NB)), D = 2 * NB + 1;
const sp = new URLSearchParams(location.search).get('stemport') || '', PORT = /^\d{4,5}$/.test(sp) ? sp : 8771;   // ?stemport= for test pages only
const SB = A.STEMBARS = { connected: false, trained: false, fit: 0, off: 0 };
const lvl = SB.lvl = new Float32Array(6);
let audio, cv, x, last = 0, lastMsg = 0, slow = new Float32Array(NB).fill(-100), F = new Float64Array(D);
const peak = new Float32Array(6), hist = NAMES.map(() => []), rng = NAMES.map(() => [-60, -10]);
const H = [];                                                    // live features with wall-clock time (for lining up the splitter)
const XtX = new Float64Array(D * D), Xty = NAMES.map(() => new Float64Array(D)), W = NAMES.map(() => null);
const r2 = new Float32Array(6); let nTrain = 0, frameN = 0, offBlocks = [];
const pct = (a, q) => { const s = a.slice().sort((p, r) => p - r); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const bandOf = hz => Math.max(0, Math.min(NB - 1, Math.floor(NB * Math.log(hz / 30) / Math.log(16000 / 30))));
const L = (lo, hi) => { let s = 0, n = 0; for(let b = bandOf(lo); b <= bandOf(hi); b++){ s += Math.pow(10, F[b] / 10); n++; } return 10 * Math.log10(s / n + 1e-20); };
const R = (lo, hi) => { let s = 0, n = 0; for(let b = bandOf(lo); b <= bandOf(hi); b++){ s += F[NB + b]; n++; } return s / n; };
function guess(i){                                                // no splitter yet: a sensible reading of the spectrum
  return [() => L(40, 120) + 1.5 * R(40, 120), () => L(1500, 5000) + 1.5 * R(1500, 5000), () => L(7000, 16000),
          () => L(50, 250) - .5 * R(40, 120), () => L(300, 3000) - .3 * L(4000, 9000), () => L(200, 8000)][i]();
}
function features(dt){                                            // F = [24 band dB, 24 band rise (dB above its 150 ms average), 1]
  const pw = audio && audio.pw; if(!pw || !audio.ctx || !audio.analyser || audio.mode === 'demo') return false;
  const binHz = audio.ctx.sampleRate / audio.analyser.fftSize, k = 1 - Math.exp(-dt / .15);
  for(let b = 0; b < NB; b++){
    const a = Math.max(1, Math.floor(EDGES[b] / binHz)), e = Math.max(a, Math.min(pw.length - 1, Math.floor(EDGES[b + 1] / binHz)));
    let s = 0; for(let j = a; j <= e; j++) s += pw[j];
    const db = Math.max(-120, 10 * Math.log10(s / (e - a + 1) + 1e-20));
    F[b] = db; F[NB + b] = Math.max(0, db - slow[b]); slow[b] += (db - slow[b]) * k;
  }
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
function bestOffset(blocks){                                      // the page hears the music a little later than the loopback: find how much
  let best = SB.off, bc = -2;
  for(let off = -.1; off <= .3001; off += .01){
    const xs = [], ys = [];
    for(const b of blocks){ const f = featAt(b.t + off, b.t + off + .05); if(f){ xs.push(f[bandOf(60)] + 1.5 * f[NB + bandOf(60)]); ys.push(b.y[0]); } }
    if(xs.length < 20) continue;
    const mx = xs.reduce((p, q) => p + q, 0) / xs.length, my = ys.reduce((p, q) => p + q, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0; xs.forEach((v, i) => { sxy += (v - mx) * (ys[i] - my); sxx += (v - mx) ** 2; syy += (ys[i] - my) ** 2; });
    const c = sxy / Math.sqrt(sxx * syy + 1e-9); if(c > bc){ bc = c; best = off; }
  }
  return best;
}
function onMsg(m){
  lastMsg = performance.now();
  const cols = TARGET.map(g => g(m)), n = Math.min(...cols.map(c => c.length)), t0 = m.t - (m.lag || 1.1) - n * .01;   // wall time of this slice's first 10 ms
  const blocks = [];
  for(let j = 0; j + 5 <= n; j += 5) blocks.push({ t: t0 + j * .01, y: cols.map(c => { let s = 0; for(let q = 0; q < 5; q++) s += Math.pow(10, c[j + q] / 10); return 10 * Math.log10(s / 5 + 1e-12); }) });
  offBlocks.push(...blocks); if(offBlocks.length > 400) offBlocks.splice(0, offBlocks.length - 400);
  if(offBlocks.length >= 200 && nTrain % 200 < blocks.length) SB.off = bestOffset(offBlocks);   // re-checked every ~10 s
  const lam = Math.exp(-.05 / 60);                                // ~1 min memory
  for(const b of blocks){
    const f = featAt(b.t + SB.off, b.t + SB.off + .05); if(!f) continue;
    b.y.forEach((y, i) => { if(W[i]){ let p = 0; for(let j = 0; j < D; j++) p += W[i][j] * f[j]; r2[i] = r2[i] * .995 + .005 * (y - p) ** 2; } });   // honest: scored BEFORE learning it
    for(let a = 0; a < D * D; a++) XtX[a] *= lam;
    for(let a = 0; a < D; a++){ const fa = f[a]; for(let c = 0; c < D; c++) XtX[a * D + c] += fa * f[c]; }
    b.y.forEach((y, i) => { const v = Xty[i]; for(let a = 0; a < D; a++) v[a] = v[a] * lam + f[a] * y; });
    nTrain++;
  }
  if(nTrain >= 200){                                              // 10 s of song learned: refit
    const M = XtX.slice(); let tr = 0; for(let a = 0; a < D; a++) tr += M[a * D + a];
    for(let a = 0; a < D - 1; a++) M[a * D + a] += .002 * tr / D;  // ridge (not on the bias)
    for(let i = 0; i < 6; i++){ const w = solve(M, Array.from(Xty[i])); if(w) W[i] = w; }
    SB.trained = W.every(Boolean);
    SB.fit = NAMES.reduce((p, _, i) => { const ys = hist[i].slice(-400); if(ys.length < 40) return p; const mu = ys.reduce((s, q) => s + q, 0) / ys.length, v = ys.reduce((s, q) => s + (q - mu) ** 2, 0) / ys.length || 1; return p + Math.max(0, 1 - r2[i] / v) / 6; }, 0);
  }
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
  const ok = features(dt), now = Date.now() / 1000, teach = SB.trained && performance.now() - lastMsg < 30000;
  if(ok){ H.push({ t: now, f: Float64Array.from(F) }); while(H.length && H[0].t < now - 8) H.shift(); }
  frameN++;
  for(let i = 0; i < 6; i++){
    let y = -120;
    if(ok){ if(teach){ y = 0; for(let j = 0; j < D; j++) y += W[i][j] * F[j]; } else y = guess(i); }
    if(ok && frameN % 4 === 0){ hist[i].push(y); if(hist[i].length > 1800) hist[i].shift(); }
    if(frameN % 60 === 0 && hist[i].length > 60){ const lo = pct(hist[i], .05); rng[i] = [lo, Math.max(pct(hist[i], .98), lo + 6)]; }
    const v = ok ? Math.max(0, Math.min(1, (y - rng[i][0]) / (rng[i][1] - rng[i][0]))) : 0;
    lvl[i] = Math.max(v, lvl[i] * Math.exp(-dt / .08)); peak[i] = Math.max(lvl[i], peak[i] - dt * .4);
  }
  const Wd = cv.clientWidth, Hd = cv.clientHeight, dpr = devicePixelRatio || 1;
  if(!Wd) return;                                                 // panel hidden
  if(cv.width !== Math.round(Wd * dpr) || cv.height !== Math.round(Hd * dpr)){ cv.width = Math.round(Wd * dpr); cv.height = Math.round(Hd * dpr); }
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, Wd, Hd);
  const cw = Wd / 6, by = 14, bh = Hd - by - 16;
  x.font = '600 10px system-ui,sans-serif'; x.textAlign = 'center';
  for(let i = 0; i < 6; i++){
    const x0 = i * cw + 5, w = cw - 10, h = bh * lvl[i];
    x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(x0, by, w, bh);
    x.fillStyle = COLS[i]; x.globalAlpha = .9; x.fillRect(x0, by + bh - h, w, h); x.globalAlpha = 1;
    x.fillRect(x0, by + bh - bh * peak[i] - 1, w, 2);
    x.fillStyle = '#ddd'; x.textBaseline = 'bottom'; x.fillText(NAMES[i], x0 + w / 2, Hd);
  }
  x.textBaseline = 'top'; x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText('INSTRUMENTS · live', 0, 0);
  x.textAlign = 'right';
  x.fillText(!ok ? 'no audio input' : teach ? 'taught by splitter · fit ' + Math.round(SB.fit * 100) + '%' : SB.connected ? 'splitter connected · learning' : 'guessing (splitter off)', Wd, 0);
}
SB.start = function(a){
  audio = a; const meter = document.getElementById('meter'); if(!meter) return;
  cv = document.createElement('canvas'); cv.id = 'stembars';
  cv.title = 'Real time (0 delay) from the live spectrum. With reactor/stems.py running (:8771) the splitter teaches it this song\'s instruments; without it the bars are a spectrum-based guess.';
  cv.style.cssText = 'display:block;width:100%;height:96px;margin:6px 0;';
  meter.after(cv); x = cv.getContext('2d');
  connect(); requestAnimationFrame(draw);
};
})();
