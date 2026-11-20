// AEIOU 3D - math worlds: HARMONIC ANALYSIS & ACOUSTICS. The physics of sound drawn by the sound itself:
// spherical harmonics, drum-membrane Bessel modes (Chladni figures), a just-intonation harmonograph,
// 3D Fourier epicycles and a cage of sympathetically resonating strings.
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';
const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };
const BPO = SPEC_N / Math.log2(16000 / 30);                     // spectrum bins per octave (~5.3)
// smoothed copy of the spectrum, sampled with linear interpolation at fractional bin positions
function specSmooth(sm, F, k) { for (let i = 0; i < SPEC_N; i++) sm[i] += ((F.spectrum[i] || 0) - sm[i]) * K(k); }
function specAt(sm, b) { if (b <= 0) return sm[0]; if (b >= SPEC_N - 1) return sm[SPEC_N - 1]; const i = Math.floor(b), f = b - i; return sm[i] * (1 - f) + sm[i + 1] * f; }
// test hook (like ?wname): ?hv=N starts these worlds on variant N
const HV = (() => { try { return parseInt(new URLSearchParams(location.search).get('hv'), 10) || 0; } catch (e) { return 0; } })();
function hash(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
// shared drop detector (see Polyhedra): returns a 1 -> 0 decaying "shock"
// Frame-rate independence: every update() calls dropShock first, which sets FF = elapsed time in 60 fps frames;
// K(k) turns a per-frame lerp factor into the equivalent for this frame, DK(d) a per-frame decay.
let FF = 1;
const K = (k) => 1 - Math.pow(1 - k, FF), DK = (d) => Math.pow(d, FF);
function dropShock(w, D, decay, now = performance.now() / 1000) {
  FF = clamp((now - (w._lt ?? now)) * 60, 0, 30); w._lt = now;
  if (w._seenDrop !== D.rig.dropB) { w._seenDrop = D.rig.dropB; if (D.B - D.rig.dropB < 1) { w._shock = 1; w._drops = (w._drops || 0) + 1; } }
  w._shock = (w._shock || 0) * DK(decay); return w._shock;
}

// ------------------------------------------------------------------------------------------ spherical harmonics
// r(θ,φ) = R0 · (1 + .6·tanh Σ a_lm·Y_lm(θ,φ)),  real orthonormal Y_lm (associated Legendre recurrence), l = 1..10.
// Music: the 48 spectrum bins ARE the coefficients, in order of degree (bin k -> k-th allowed (l,m): bass = low l,
// hats = high l, i.e. timbre literally becomes the angular frequency content). Each a_lm also turns on a beat-locked
// phase (integer cycles per 16 beats) so the form loops with the phrase. Kick = l=0 breath + bright latitude sweep
// pole->pole on the beat; energy/build = total gain; drop = high-l boost. Variants = which (l,m) are allowed:
// all, zonal+sectoral, even-l (centro-symmetric), m ≡ 0 mod 3 (3-fold), m ≡ 0 mod 4 (4-fold).
export class SphHarmonics extends World {
  static title = 'HARMONICS'; static flavors = { psy: 1.4, techno: .8, peak: 1 }; static calm = .65;
  constructor(s) {
    super(s); this.variant = HV; this.LM = 10; this.NT = 38; this.NP = 76;
    const { NT, NP, LM } = this, n = NT * NP, NB = (LM + 1) * (LM + 1);
    this.lm = []; for (let l = 0; l <= LM; l++) for (let m = -l; m <= l; m++) this.lm.push([l, m]);
    this.Y = new Float32Array(n * NB); this.dir = new Float32Array(n * 3); this.th = new Float32Array(n);
    const P = new Float64Array(NB), fact = (k) => { let r = 1; for (let i = 2; i <= k; i++) r *= i; return r; };
    const idx = (l, m) => l * l + l + m;
    for (let i = 0; i < NT; i++) {
      const th = Math.PI * (i + .5) / NT, x = Math.cos(th), sx = Math.sin(th);
      // associated Legendre P_l^m(x), m >= 0
      const Pl = []; for (let l = 0; l <= LM; l++) Pl.push(new Float64Array(LM + 1));
      for (let m = 0; m <= LM; m++) {
        let pmm = 1; for (let k = 1; k <= m; k++) pmm *= -(2 * k - 1) * sx;
        Pl[m][m] = pmm; if (m < LM) Pl[m + 1][m] = x * (2 * m + 1) * pmm;
        for (let l = m + 2; l <= LM; l++) Pl[l][m] = ((2 * l - 1) * x * Pl[l - 1][m] - (l + m - 1) * Pl[l - 2][m]) / (l - m);
      }
      for (let j = 0; j < NP; j++) {
        const ph = TAU * j / NP, v = i * NP + j;
        this.dir.set([sx * Math.cos(ph), sx * Math.sin(ph), x], v * 3); this.th[v] = th;
        for (let l = 0; l <= LM; l++) for (let m = -l; m <= l; m++) {
          const am = Math.abs(m), K = Math.sqrt((2 * l + 1) / (2 * TAU) * fact(l - am) / fact(l + am));
          P[idx(l, m)] = m === 0 ? K * Pl[l][0] : Math.SQRT2 * K * Pl[l][am] * (m > 0 ? Math.cos(am * ph) : Math.sin(am * ph));
        }
        for (let b = 0; b < NB; b++) this.Y[v * NB + b] = P[b];
      }
    }
    // normalise each basis function to unit peak so every coefficient has the same visual weight
    for (let b = 0; b < NB; b++) { let mx = 1e-9; for (let v = 0; v < n; v++) mx = Math.max(mx, Math.abs(this.Y[v * NB + b])); for (let v = 0; v < n; v++) this.Y[v * NB + b] /= mx; }
    this.NB = NB;
    const faces = []; for (let i = 0; i < NT - 1; i++) for (let j = 0; j < NP; j++) faces.push([i * NP + j, i * NP + (j + 1) % NP, (i + 1) * NP + (j + 1) % NP, (i + 1) * NP + j]);
    this.w = this.wire(n, faces, .028); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
    this.sm = new Float32Array(SPEC_N); this.a = new Float32Array(NB); this.act = []; this._v = -1; this.eS = 0;
  }
  pickBasis() {
    const masks = [() => true, (l, m) => m === 0 || Math.abs(m) === l, (l) => l % 2 === 0, (l, m) => m % 3 === 0, (l, m) => m % 4 === 0];
    const ok = masks[this.variant % masks.length];
    this.act = []; for (let b = 1; b < this.NB; b++) { const [l, m] = this.lm[b]; if (ok(l, m)) this.act.push(b); }
    if (this.act.length > 48) this.act.length = 48;
    this.cyc = this.act.map((b, k) => (1 + Math.floor(hash(k, this.seed) * 3)) * (hash(k + 50, this.seed) < .5 ? -1 : 1));
    this.ph0 = this.act.map((b, k) => hash(k + 99, this.seed) * TAU);
  }
  update(F, D, now) {
    if (this._v !== this.variant) { this._v = this.variant; this.pickBasis(); }
    const L = D.pal.list(now), B = D.B, shock = dropShock(this, D, .97), sm = this.sm;
    specSmooth(sm, F, .12); this.eS += ((F.energy + .6 * F.build) - this.eS) * K(.05);
    let mx = .05; for (let i = 0; i < SPEC_N; i++) mx = Math.max(mx, sm[i]);
    const calm = F.state === 'breakdown' ? .55 : 1, gain = (.35 + .55 * this.eS) * calm, act = this.act, nA = act.length, NB = this.NB;
    this.a.fill(0);
    for (let k = 0; k < nA; k++) {
      const b = act[k], l = this.lm[b][0], w = specAt(sm, k * (SPEC_N - 1) / Math.max(nA - 1, 1)) / mx;
      const boost = 1 + shock * 2.5 * (l / this.LM);
      this.a[b] = gain * boost * (.15 + w) * 1.5 / Math.sqrt(2 * l + 1) * Math.cos(this.ph0[k] + TAU * B / 16 * this.cyc[k]);
    }
    const R0 = 3.6 * (1 + .07 * F.kick_env + .05 * F.sub), M = TAU * B / 32, cz = Math.cos(M), sz = Math.sin(M), tl = .35 * Math.sin(TAU * B / 64), ct = Math.cos(tl), st = Math.sin(tl);
    const sweep = F.beat_phase * Math.PI, n = this.NT * this.NP, Y = this.Y;
    for (let v = 0; v < n; v++) {
      let s = 0; const o = v * NB; for (let k = 0; k < nA; k++) { const b = act[k]; s += this.a[b] * Y[o + b]; }
      const r = R0 * (1 + .6 * Math.tanh(s)), dx = this.dir[v * 3] * r, dy = this.dir[v * 3 + 1] * r, dz = this.dir[v * 3 + 2] * r;
      const y1 = dy * ct - dz * st, z1 = dy * st + dz * ct;
      this.co[v * 3] = dx * cz - y1 * sz; this.co[v * 3 + 1] = dx * sz + y1 * cz; this.co[v * 3 + 2] = z1;
      const hot = Math.exp(-(((this.th[v] - sweep) / .12) ** 2)) * (.25 + 1.6 * F.kick_env);
      const g = .12 + .5 * Math.min(Math.abs(s), 1.2) * (.5 + .5 * F.energy) + hot + .4 * F.hat_env * (s > .6) + shock * .6;
      put4(this.rgba, v, D.pal.at((s > 0 ? .1 : .55) + .15 * Math.tanh(s) + now * .02, now, L), g);
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 18, el: [.45, .4], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------ drum membrane / Chladni
// Circular membrane, fixed rim: u(r,θ,t) = Σ w_mn · J_m(j_mn·r/R) · cos(m(θ-θ_mn)) · cos(ω_mn t),  ω_mn ∝ j_mn
// (j_mn = n-th zero of the Bessel function J_m, found numerically; overtones are the drum's real INHARMONIC ladder).
// Music: each mode listens to the spectrum at the log-frequency of its own overtone ratio j_mn/j_01, the weights are
// sharpened so the dominant band selects a mode (m,n); the membrane is STRUCK by the kick (amplitude) and vibrates at
// its physical frequency ratios, beat-locked (fundamental = one cycle per bar). Nodal lines (where sand gathers on a
// Chladni plate) burn bright. Energy = amplitude, build widens the band of excited modes, drop = all modes struck.
// Variants: standing modes / rotating (travelling) modes / broad mix / log-mapping stretched over the full spectrum.
function besselJ(m, x) { let s = 0, t = (x / 2) ** m; for (let k = 1; k <= m; k++) t /= k; for (let k = 0; k < 60; k++) { s += t; t *= -(x * x / 4) / ((k + 1) * (k + 1 + m)); if (Math.abs(t) < 1e-14 * Math.abs(s) && k > 4) break; } return s; }
export class Chladni extends World {
  static title = 'CHLADNI'; static flavors = { psy: 1, techno: 1.3, peak: 1.1 }; static calm = .55;
  constructor(s) {
    super(s); this.variant = HV; this.NR = 28; this.NS = 120; this.R = 7;
    const modes = [];
    for (let m = 0; m <= 7; m++) {
      let n = 0, x0 = .05, f0 = besselJ(m, x0);
      for (let x = .05; x < 26 && n < 4; x += .02) {
        const f = besselJ(m, x); if (m > 0 && x < .5) { x0 = x; f0 = f; continue; }
        if (f0 * f < 0) { let a = x0, b = x; for (let it = 0; it < 40; it++) { const c = (a + b) / 2; if (besselJ(m, a) * besselJ(m, c) <= 0) b = c; else a = c; } modes.push({ m, n: ++n, j: (a + b) / 2 }); }
        x0 = x; f0 = f;
      }
    }
    modes.sort((p, q) => p.j - q.j); this.modes = modes.slice(0, 22);
    const j01 = this.modes[0].j; this.modes.forEach((md) => { md.ratio = md.j / j01; });
    const { NR, NS } = this, M = this.modes.length;
    this.rad = new Float32Array(M * NR);
    this.modes.forEach((md, k) => { let mx = 1e-9; for (let i = 0; i < 400; i++) mx = Math.max(mx, Math.abs(besselJ(md.m, md.j * i / 399))); for (let i = 0; i < NR; i++) this.rad[k * NR + i] = besselJ(md.m, md.j * (i + 1) / NR) / mx; });
    const n = NR * NS, faces = [];
    for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NS; j++) faces.push([i * NS + j, i * NS + (j + 1) % NS, (i + 1) * NS + (j + 1) % NS, (i + 1) * NS + j]);
    for (let j = 0; j < NS / 2; j += 10) faces.push([j, j + NS / 2]);           // a few spokes through the centre hub
    this.w = this.wire(n, faces, .035); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
    this.sm = new Float32Array(SPEC_N); this.wt = new Float32Array(M); this.ang = new Float32Array(M * NS); this.cosT = new Float32Array(M); this.us = new Float32Array(n); this.eS = 0;
  }
  update(F, D, now) {
    const L = D.pal.list(now), B = D.B, shock = dropShock(this, D, .975), sm = this.sm, M = this.modes.length, v4 = this.variant % 4;
    specSmooth(sm, F, .1); this.eS += (F.energy - this.eS) * K(.05);
    const av = this.av || (this.av = Float32Array.from(sm, (x) => x + .05));   // slow per-bin average: whiten the spectrum
    for (let i = 0; i < SPEC_N; i++) av[i] += (sm[i] - av[i]) * K(.004);
    const wh = (b) => specAt(sm, b) / (specAt(av, b) + .04);
    const lr = Math.log(this.modes[M - 1].ratio), b0 = v4 === 3 ? 1 : 2, span = v4 === 3 ? 44 : 30;
    const sharp = v4 === 2 ? 2 : 8 - 5 * F.build, raw = new Float32Array(M); let tot = 0;
    for (let k = 0; k < M; k++) { const b = b0 + Math.log(this.modes[k].ratio) / lr * span; raw[k] = (.02 + (wh(b - 1) + wh(b) + wh(b + 1)) / 3) ** sharp; tot += raw[k]; }
    for (let k = 0; k < M; k++) { const tgt = (raw[k] / tot) * (1 - shock) + shock / M * 2.2; this.wt[k] += (tgt - this.wt[k]) * K(.05); }
    const calm = F.state === 'breakdown' ? .5 : 1, A = (.5 + 1.4 * F.kick_env * (.6 + .6 * this.eS) + .6 * this.eS + 1.2 * shock) * calm;
    for (let k = 0; k < M; k++) {
      const md = this.modes[k], spin = v4 === 1 && md.m ? TAU * B / 16 / md.m * (k % 2 ? 1 : -1) : hash(k, Math.floor(this.seed)) * TAU;
      this.cosT[k] = Math.cos(TAU * B / 4 * md.ratio + k);                  // ω_mn ∝ j_mn, fundamental = 1 cycle per bar
      for (let j = 0; j < this.NS; j++) this.ang[k * this.NS + j] = Math.cos(md.m * (TAU * j / this.NS - spin));
    }
    const { NR, NS, R } = this, rot = TAU * B / 64, H = 1.7, US = this.us, UT = this.ut || (this.ut = new Float32Array(NR * NS));
    let ss = 1e-9;                                          // pass 1: spatial shape us and displacement u, rms of the shape
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) {
      const v = i * NS + j; let us = 0, u = 0;
      for (let k = 0; k < M; k++) { const w = this.wt[k]; if (w < .004) continue; const p = w * this.rad[k * NR + i] * this.ang[k * NS + j]; us += p; u += p * this.cosT[k]; }
      US[v] = us; UT[v] = u; ss += us * us;
    }
    const rms = Math.sqrt(ss / (NR * NS)) + 1e-6;
    for (let i = 0; i < NR; i++) {                          // pass 2: geometry + Chladni sand on the nodal lines
      const r = R * (i + 1) / NR;
      for (let j = 0; j < NS; j++) {
        const v = i * NS + j, th = TAU * j / NS + rot, z = H * A * Math.tanh(UT[v] / rms / 1.6);
        this.co[v * 3] = r * Math.cos(th); this.co[v * 3 + 1] = r * Math.sin(th); this.co[v * 3 + 2] = z;
        const nod = Math.exp(-((US[v] / rms / .1) ** 2)) * (1 - ((i + 1) / NR) ** 8);   // rim is drawn separately
        const ring = Math.exp(-((((i / NR) - F.beat_phase) / .06) ** 2)) * F.kick_env;
        const g = .08 + .3 * Math.abs(z) / H + nod * (.6 + .9 * this.eS + .7 * F.snare_env) + 1.2 * ring + (i === NR - 1) * (.4 + 1.2 * F.kick_env);
        put4(this.rgba, v, D.pal.at(nod > .4 ? .05 + now * .02 : .45 + .2 * z / H + i / NR * .2, now, L), g);
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.6, .25], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------ harmonograph
// Damped 3D harmonograph: x(t) = e^{-dt}[A_x sin(f_x t + p_x) + a sin(f_y t + q_x)], same for y, z, t ∈ [0, 4·2π],
// with (f_x, f_y, f_z) a JUST-INTONATION chord (4:5:6 major triad, 10:12:15 minor, 2:3:4 fifth+octave, 4:6:9 Pythagorean ...).
// Music: the chord changes on bar boundaries (every 2 bars, morphing over 1.5 beats - mid-morph ratios are irrational
// so the figure briefly opens up); detuning (pendulum drift) = energy + BUILD tension, snapped back to pure consonance
// on the drop; phases turn beat-locked (one rotation per 4 bars); damping = calm (breakdown damps harder);
// A_x/A_y/A_z = bass/mid/high bands; kick nudges the z pendulum. Variants = chord family + turns.
const CHORDS = [
  [[4, 5, 6], [2, 3, 4], [3, 4, 5], [4, 6, 9], [6, 8, 9], [3, 5, 8]],
  [[10, 12, 15], [5, 6, 8], [4, 5, 6], [2, 3, 5], [5, 7, 9], [6, 7, 9]],
  [[1, 2, 3], [2, 3, 4], [3, 4, 6], [2, 3, 6], [4, 5, 8], [3, 4, 8]],
];
export class Harmonograph extends World {
  static title = 'HARMONOGRAPH'; static flavors = { psy: 1.5, techno: .7, peak: .8 }; static calm = .8;
  constructor(s) {
    super(s); this.variant = HV; this.N = 4000; this.l = this.lines(1, this.N, false, .04); this.P = new Float32Array(this.N * 3); this.C = new Float32Array(this.N * 4);
    this.cur = [4, 5, 6]; this.from = [4, 5, 6]; this.to = [4, 5, 6]; this.chB = -99; this.chord = -1; this.sb = 0; this.smid = 0; this.shi = 0; this.eS = 0; this.det = 0; this.kz = 0;
  }
  update(F, D, now) {
    const L = D.pal.list(now), B = D.B, shock = dropShock(this, D, .96), fam = CHORDS[this.variant % CHORDS.length];
    const ci = Math.floor(F.bar_count / 2) + (this.variant >> 1) * 2;
    if (ci !== this.chord) { this.chord = ci; this.from = this.cur.slice(); this.to = fam[mod(ci, fam.length)]; this.chB = B; }
    const km = smooth(clamp((B - this.chB) / 1.5)); this.cur = this.from.map((f, i) => f + (this.to[i] - f) * km);
    this.sb += (F.bass - this.sb) * K(.06); this.smid += (F.mid - this.smid) * K(.06); this.shi += (F.high - this.shi) * K(.06); this.eS += (F.energy - this.eS) * K(.04);
    const tgtDet = (1 - shock) * (.004 + .01 * this.eS + .03 * F.build); this.det += (tgtDet - this.det) * K(.05);
    this.kz += (F.kick_env * .35 - this.kz) * K(.3);
    const turns = 8 + 2 * (this.variant % 3), T = TAU * turns, N = this.N, mn = Math.min(...this.cur);
    const f = this.cur.map((x) => x / mn);                                  // lowest tone = 1 cycle per turn
    const d = (F.state === 'breakdown' ? 2.6 : 1.7) / T * (1.3 - .5 * this.eS);   // e^{-dT} ~ .1-.2: the pen spirals in
    const Ax = 5.2 * (.6 + .5 * this.sb), Ay = 5.2 * (.6 + .5 * this.smid), Az = 3.6 * (.5 + .7 * this.shi) * (1 + .4 * shock);
    const ph = TAU * B / 16, px = ph, py = ph * 2 + 1.3 + this.seed, pz = -ph + .7 + this.kz, a2 = .9 * (.3 + this.smid);
    const fx = f[0] * (1 + this.det), fy = f[1] * (1 - this.det * .7), fz = f[2] * (1 + this.det * 1.3);
    const head = mod(B, 1) * .3;                                              // a pulse runs down the spiral each beat
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), t = u * T, e = Math.exp(-d * t);
      const x = e * (Ax * Math.sin(fx * t + px) + a2 * Math.sin(fy * t + pz));
      const y = e * (Ay * Math.sin(fy * t + py) + a2 * Math.sin(fz * t + px));
      const z = e * (Az * Math.sin(fz * t + pz) + .5 * a2 * Math.sin(fx * t + py));
      this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
      const pulse = Math.exp(-(((u - head) / .015) ** 2)) * (.5 + 1.8 * F.kick_env);
      const g = (.15 + .7 * e) * (.5 + .6 * this.eS) + pulse + .6 * shock * e;
      put4(this.C, i, D.pal.at(u * 1.5 + now * .03, now, L), g);
    }
    this.l.push(this.P, this.C, .04 * (1 + .4 * F.kick_env));
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 17, el: [.6, .45], lens: 30, roll: .5 };
  }
}

// ------------------------------------------------------------------------------------------ Fourier epicycles
// Closed 3D curve P(t) = Σ_j r_j [cos θ_j, sin θ_j cos β_j, sin θ_j sin β_j] rotated about z by γ_j, θ_j = f_j t + φ_j,
// with frequencies f_j = 1 + n·s_j (s_j = 0, -1, 1, -2, 2 ...) -> an n-fold rosette (exact n-fold symmetry when β=0).
// The chain of rotating circles (each centred on the previous tip) is drawn with its pen tracing the curve.
// Music: radii r_j = the live spectrum in 10 bands (bass = big slow circle, hats = small fast ones); rhythm = symmetry:
// n = 3/4/5/6/7 by variant and the pen draws one lobe per bar (beat-locked); energy+build switch on higher harmonics
// (breakdown = near-circle), tilt β = mid band, kick swells the fundamental and lights the pen, drop flings the
// harmonics out. Phases drift beat-locked so the rosette morphs over phrases.
export class Epicycles extends World {
  static title = 'EPICYCLES'; static flavors = { psy: 1.3, techno: 1, peak: 1 }; static calm = .6;
  constructor(s) {
    super(s); this.variant = HV; this.J = 10; this.CN = 64; this.N = 900;
    this.curve = this.lines(1, this.N, true, .07); this.circ = this.lines(this.J, this.CN, true, .03); this.arm = this.lines(1, this.J + 1, false, .05);
    this.P = new Float32Array(this.N * 3); this.C = new Float32Array(this.N * 4);
    this.CP = new Float32Array(this.J * this.CN * 3); this.CC = new Float32Array(this.J * this.CN * 4);
    this.AP = new Float32Array((this.J + 1) * 3); this.AC = new Float32Array((this.J + 1) * 4);
    this.S = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5]; this.r = new Float32Array(this.J); this.sm = new Float32Array(SPEC_N); this.eS = 0; this.mS = 0;
  }
  term(j, t, out) {   // adds term j at time t into out[0..2]
    const th = this.f[j] * t + this.phi[j], c = Math.cos(th), s = Math.sin(th), r = this.r[j], x = r * c, y = r * s * this.cb[j], z = r * s * this.sbt[j];
    out[0] += x * this.cg[j] - y * this.sg[j]; out[1] += x * this.sg[j] + y * this.cg[j]; out[2] += z;
  }
  update(F, D, now) {
    const L = D.pal.list(now), B = D.B, J = this.J, shock = dropShock(this, D, .97), sm = this.sm;
    const n = [3, 4, 5, 6, 7][this.variant % 5];
    specSmooth(sm, F, .1); this.eS += ((F.energy + .7 * F.build) - this.eS) * K(.04); this.mS += (F.mid - this.mS) * K(.05); this.sb = (this.sb || 0) + (F.bass - (this.sb || 0)) * K(.05);
    let mx = .05; for (let i = 0; i < SPEC_N; i++) mx = Math.max(mx, sm[i]);
    const reach = F.state === 'breakdown' ? .15 : clamp(.25 + .8 * this.eS);   // how many harmonics are switched on
    this.f = this.S.map((s) => 1 + n * s);
    this.phi = this.S.map((s, j) => hash(j, this.seed) * TAU + TAU * B / 64 * s);
    const beta = .12 + .6 * this.mS;
    this.cb = this.S.map((s, j) => Math.cos(j ? beta * (j % 2 ? 1 : -1) : 0)); this.sbt = this.S.map((s, j) => Math.sin(j ? beta * (j % 2 ? 1 : -1) : 0));
    this.cg = this.S.map((s, j) => Math.cos(j * 2.4)); this.sg = this.S.map((s, j) => Math.sin(j * 2.4));
    for (let j = 0; j < J; j++) {
      let band = 0; for (let b = 0; b < 5; b++) band += sm[Math.min(SPEC_N - 1, j * 5 + b)]; band /= 5 * mx;
      const on = smooth(clamp((reach - j / J) * 4 + .5)), tgt = j === 0 ? 3 * (1 + .12 * F.kick_env + .15 * this.sb) : 2.6 * (.2 + band) / Math.pow(Math.abs(this.S[j]) + .6, .9) * on * (1 + 1.3 * shock);
      this.r[j] += (tgt - this.r[j]) * K(j === 0 ? .3 : .08);
    }
    const N = this.N, tau = TAU * B / (4 * n), up = mod(tau / TAU, 1), q = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const t = i / N * TAU; q[0] = q[1] = q[2] = 0; for (let j = 0; j < J; j++) this.term(j, t, q);
      this.P[i * 3] = q[0]; this.P[i * 3 + 1] = q[1]; this.P[i * 3 + 2] = q[2];
      const behind = mod(up - i / N, 1), lobe = Math.exp(-behind * 7);
      put4(this.C, i, D.pal.at(i / N * 2 + now * .02, now, L), .25 + .35 * this.eS + (1.4 + 1.5 * F.kick_env) * lobe + .5 * F.hat_env * (Math.floor(i / N * n * 2) % 2));
    }
    // chain of circles at pen time tau
    const c = [0, 0, 0]; this.AP.set(c, 0); put4(this.AC, 0, [1, 1, 1], .8);
    for (let j = 0; j < J; j++) {
      const col = D.pal.at(.5 + j / J * .5, now, L), g = .2 + .5 * (this.r[j] > .05) * (.5 + this.eS) + (j === 0) * .6 * F.kick_env;
      for (let k = 0; k < this.CN; k++) {
        const th = k / this.CN * TAU, r = this.r[j], x = r * Math.cos(th), y = r * Math.sin(th) * this.cb[j], z = r * Math.sin(th) * this.sbt[j], o = j * this.CN + k;
        this.CP[o * 3] = c[0] + x * this.cg[j] - y * this.sg[j]; this.CP[o * 3 + 1] = c[1] + x * this.sg[j] + y * this.cg[j]; this.CP[o * 3 + 2] = c[2] + z;
        put4(this.CC, o, col, g);
      }
      this.term(j, tau, c); this.AP.set(c, (j + 1) * 3); put4(this.AC, j + 1, D.pal.at(j / J, now, L), 1 + 1.5 * F.kick_env * (j === J - 1));
    }
    this.curve.push(this.P, this.C, .07 * (1 + .3 * F.kick_env)); this.circ.push(this.CP, this.CC); this.arm.push(this.AP, this.AC);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 20, el: [1.0, .35], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------ sympathetic strings
// A cage of S fixed-end strings; string i has fundamental at log-frequency bin b_i and its displacement is the
// wave-equation standing-wave series y_i(x,t) = Σ_{h=1..8} A_ih sin(hπx) cos(h ω_i t + φ_ih) (two polarisations,
// so each point traces a little ellipse). Music: SYMPATHETIC RESONANCE - A_ih = spectrum at bin b_i + log2(h)·bins/oct,
// i.e. a string rings exactly when the music contains its harmonic series; strings tuned low->high around the cage.
// Time is beat-locked (ω_i = 2^(i/S)/8 cycles per beat). Kick plucks the low strings, energy = gain, build twists the
// hyperboloid (ruled surface) tighter, drop flips the twist and plucks everything. Variants: hyperboloid cage,
// harp fan (string length ∝ 1/pitch), meridian sphere (strings along great semicircles).
// spiral harp: string at pitch position u in 0..1 stands on a 1.25-turn spiral, length ∝ 2^(-1.3u) (shorter = higher)
const harpAt = (u, spin, tw) => { const a = TAU * 1.25 * u + spin, r = 6.5 - 4 * u; return [r * Math.cos(a), r * Math.sin(a), -5 + 11 * Math.pow(2, -u * 1.3)]; };
export class Strings extends World {
  static title = 'STRINGS'; static flavors = { psy: 1, techno: 1.1, peak: 1 }; static calm = .7;
  constructor(s) {
    super(s); this.variant = HV; this.S = 48; this.N = 72; this.H = 8;
    this.l = this.lines(this.S, this.N, false, .045); this.P = new Float32Array(this.S * this.N * 3); this.C = new Float32Array(this.S * this.N * 4);
    this.rings = this.lines(2, 96, true, .06); this.RP = new Float32Array(2 * 96 * 3); this.RC = new Float32Array(2 * 96 * 4);
    this.sm = new Float32Array(SPEC_N); this.A = new Float32Array(this.S * this.H); this.eS = 0; this.tw = .5; this.pk = new Float32Array(this.S);
    this.sinT = new Float32Array(this.N * this.H); for (let i = 0; i < this.N; i++) for (let h = 0; h < this.H; h++) this.sinT[i * this.H + h] = Math.sin((h + 1) * Math.PI * i / (this.N - 1));
  }
  update(F, D, now) {
    const L = D.pal.list(now), B = D.B, shock = dropShock(this, D, .965), sm = this.sm, { S, N, H } = this, v3 = this.variant % 3;
    specSmooth(sm, F, .15); this.eS += ((F.energy + .5 * F.build) - this.eS) * K(.05);
    let mx = .05; for (let i = 0; i < SPEC_N; i++) mx = Math.max(mx, sm[i]);
    const gain = (F.state === 'breakdown' ? .35 : .55 + .5 * this.eS) * .9;
    for (let i = 0; i < S; i++) {
      const bi = i * 26 / S;
      for (let h = 0; h < H; h++) { const tgt = gain * (specAt(sm, bi + Math.log2(h + 1) * BPO) / mx) ** 1.5 / (h + 1) ** .8; this.A[i * H + h] += (tgt - this.A[i * H + h]) * K(.12); }
      const pl = (i < S / 3 ? F.kick_env * (1 - i / (S / 3)) : 0) * .9 + shock * .8 + (i % 4 === F.beat_count % 4) * F.snare_env * .3;
      this.pk[i] = Math.max(this.pk[i] * DK(.93), pl);
    }
    const sign = (this._drops || 0) % 2 ? -1 : 1;
    this.tw += ((Math.PI * (.3 + .35 * clamp(this.eS) + .25 * F.build)) * sign - this.tw) * K(.04);
    const spin = TAU * B / 32, Rb = 4.4, Hh = 5;
    for (let i = 0; i < S; i++) {
      const a = TAU * i / S + spin, om = Math.pow(2, i / S) / 8, col = D.pal.at(i / S, now, L);
      // base string geometry: endpoints / curve and two transverse unit normals
      let ax, ay, az, bx, by, bz;
      if (v3 === 0) { ax = Rb * Math.cos(a - this.tw); ay = Rb * Math.sin(a - this.tw); az = -Hh; bx = Rb * Math.cos(a + this.tw); by = Rb * Math.sin(a + this.tw); bz = Hh; }
      else if (v3 === 1) { const q = harpAt(i / (S - 1), spin, this.tw); ax = q[0]; ay = q[1]; az = -5; bx = q[0] * (1 + .15 * Math.sin(this.tw)); by = q[1] * (1 + .15 * Math.sin(this.tw)); bz = q[2]; }
      let amp = 0; for (let h = 0; h < H; h++) amp += this.A[i * H + h];
      for (let k = 0; k < N; k++) {
        const x = k / (N - 1), o = i * N + k;
        let px, py, pz, n1x, n1y, n1z, n2x, n2y, n2z;
        if (v3 === 2) {
          const ph = Math.PI * x, sx = Math.sin(ph), cx = Math.cos(ph), R = 5;
          px = R * sx * Math.cos(a); py = R * sx * Math.sin(a); pz = -R * cx; n1x = sx * Math.cos(a); n1y = sx * Math.sin(a); n1z = -cx; n2x = -Math.sin(a); n2y = Math.cos(a); n2z = 0;
        } else {
          px = ax + (bx - ax) * x; py = ay + (by - ay) * x; pz = az + (bz - az) * x;
          if (v3 === 0) { n1x = Math.cos(a); n1y = Math.sin(a); n1z = 0; n2x = -Math.sin(a); n2y = Math.cos(a); n2z = 0; }
          else { n1x = 0; n1y = 1; n1z = 0; n2x = 1; n2y = 0; n2z = 0; }
        }
        let y1 = 0, y2 = 0;
        for (let h = 0; h < H; h++) {
          const Ah = this.A[i * H + h] + (h < 3 ? this.pk[i] * .5 / (h + 1) : 0); if (Ah < .003) continue;
          const th = TAU * B * om * (h + 1) + hash(i * 8 + h, 3) * TAU, sh = this.sinT[k * H + h] * Ah;
          y1 += sh * Math.cos(th); y2 += sh * Math.sin(th) * .45;
        }
        y1 *= 1.7; y2 *= 1.7;
        this.P[o * 3] = px + n1x * y1 + n2x * y2; this.P[o * 3 + 1] = py + n1y * y1 + n2y * y2; this.P[o * 3 + 2] = pz + n1z * y1 + n2z * y2;
        const dsp = Math.hypot(y1, y2);
        put4(this.C, o, col, .12 + 1.4 * dsp + .15 * amp + this.pk[i] * .6 + .3 * shock);
      }
    }
    this.l.push(this.P, this.C);
    // bridges: the two rings / bars the strings are fixed to
    for (let r = 0; r < 2; r++) for (let k = 0; k < 96; k++) {
      const o = r * 96 + k, a = TAU * k / 96, z = r ? Hh : -Hh;
      if (v3 === 0) { this.RP[o * 3] = Rb * Math.cos(a); this.RP[o * 3 + 1] = Rb * Math.sin(a); this.RP[o * 3 + 2] = z; }
      else if (v3 === 1) { const q = harpAt(k < 48 ? k / 47 : (95 - k) / 47, spin, this.tw), sc = r ? 1 + .15 * Math.sin(this.tw) : 1; this.RP[o * 3] = q[0] * sc; this.RP[o * 3 + 1] = q[1] * sc; this.RP[o * 3 + 2] = r ? q[2] : -5; }
      else { this.RP[o * 3] = 5 * Math.sin(a) * Math.cos(spin); this.RP[o * 3 + 1] = 5 * Math.sin(a) * Math.sin(spin); this.RP[o * 3 + 2] = 5 * Math.cos(a); }
      put4(this.RC, o, D.pal.at(.6 + r * .2, now, L), (v3 === 2 && r) ? 0 : .35 + 1 * F.kick_env);
    }
    this.rings.push(this.RP, this.RC);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 23, el: [.3, .3], lens: 30, roll: .4 };
  }
}

export const WORLDS_HARMONIC = [SphHarmonics, Chladni, Harmonograph, Epicycles, Strings];
