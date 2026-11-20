// AEIOU 3D - math worlds: DYNAMICAL SYSTEMS & CHAOS. Rhythm is oscillation, energy is chaos.
// Every world integrates a real dynamical system live (fixed sub-steps, RK4 where it matters) and the music
// drives its bifurcation / coupling / forcing parameters, so calm passages read as order and drops as chaos.
import { TAU, clamp, smooth, mod, gauss } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };
const lerp = (a, b, k) => a + (b - a) * k;
class Buf {
  constructor(l, K, N) { this.l = l; this.K = K; this.N = N; this.P = new Float32Array(K * N * 3); this.C = new Float32Array(K * N * 4); }
  set(k, i, x, y, z, c, g) { const o = k * this.N + i; this.P[o * 3] = x; this.P[o * 3 + 1] = y; this.P[o * 3 + 2] = z; put4(this.C, o, c, g); }
  push(width) { this.l.push(this.P, this.C, width); }
}
// shared helpers: frame dt, drop detection, kick onset detection, smoothed copies of noisy features
function frameDt(w, now) {  const dt = w._tp === undefined ? 0 : clamp(now - w._tp, 0, .1); w._tp = now; return dt; }
function dropped(w, D) { if (w._sd !== D.rig.dropB) { w._sd = D.rig.dropB; return D.B - D.rig.dropB < 1; } return false; }
function kickOn(w, F) { const on = F.kick_env > .55 && (w._pk ?? 1) <= .55; w._pk = F.kick_env; return on; }
function follow(w, F) {
  if (!w.sm) w.sm = { e: F.energy, b: F.bass, m: F.mid, h: F.high, bd: F.build, spec: new Float32Array(SPEC_N) };
  const s = w.sm; s.e += (F.energy - s.e) * .04; s.b += (F.bass - s.b) * .1; s.m += (F.mid - s.m) * .1; s.h += (F.high - s.h) * .1; s.bd += (F.build - s.bd) * .05;
  for (let i = 0; i < SPEC_N; i++) s.spec[i] += ((F.spectrum[i] || 0) - s.spec[i]) * .15;
  return s;
}

// spectrum sampled continuously at u in 0..1 (linear between bins, so geometry driven by it stays smooth)
function specAt(spec, u) { const x = clamp(u) * (SPEC_N - 1), i = Math.min(SPEC_N - 2, Math.floor(x)), f = x - i; return spec[i] + (spec[i + 1] - spec[i]) * f; }

// ------------------------------------------------------------------------------------------------ STRANGE
// Thomas / Halvorsen / Aizawa strange attractors, K particles integrated with RK4, trails = recent history.
//   Thomas:    x' = sin y - b x (cyclic)          b: .26 (coexisting limit cycles) -> .17 (labyrinth chaos)
//   Halvorsen: x' = -a x - 4y - 4z - y^2 (cyclic) a: 2.4 (tight, dissipative)  -> 1.5 (wide chaos)
//   Aizawa:    x' = (z-b)x - d y, ..., z' = c + a z - z^3/3 - (x^2+y^2)(1+e z) + f z x^3   a: .6 -> .98
// Music: smoothed energy+build = the bifurcation parameter (calm = periodic orbits, drop = full chaos); tempo and
// kick = flow speed; drop scatters the swarm (sensitive dependence); each particle listens to one spectrum bin;
// a beat-locked pulse runs down every trail and the frame turns once per 64 beats.
const SYS = [
  { f: (s, o, b) => { o[0] = Math.sin(s[1]) - b * s[0]; o[1] = Math.sin(s[2]) - b * s[1]; o[2] = Math.sin(s[0]) - b * s[2]; },
    p: [.26, .175], c: [0, 0, 0], sc: 1.4, h: .04, rate: 4.5, lim: 12, init: () => [gauss() * 2.5, gauss() * 2.5, gauss() * 2.5] },
  { f: (s, o, a) => { const [x, y, z] = s; o[0] = -a * x - 4 * y - 4 * z - y * y; o[1] = -a * y - 4 * z - 4 * x - z * z; o[2] = -a * z - 4 * x - 4 * y - x * x; },
    p: [2.4, 1.5], c: [-2.6, -2.6, -2.6], sc: .5, h: .004, rate: .9, lim: 30, init: () => [gauss() * 2 - 1, gauss() * 2 - 1, gauss() * 2] },
  { f: (s, o, a) => { const [x, y, z] = s, q = z - .7; o[0] = q * x - 3.5 * y; o[1] = 3.5 * x + q * y; o[2] = .6 + a * z - z * z * z / 3 - (x * x + y * y) * (1 + .25 * z) + .1 * z * x * x * x; },
    p: [.6, .98], c: [0, 0, .7], sc: 3.6, h: .01, rate: 2, lim: 5, init: () => [gauss() * .5, gauss() * .5, .5 + gauss() * .3] },
];
export class Strange extends World {
  static title = 'STRANGE'; static flavors = { psy: 1.5, techno: .9, peak: 1 }; static calm = .55;
  constructor(s) {
    super(s); this.K = 28; this.N = 160;
    this.b = new Buf(this.lines(this.K, this.N, false, .07), this.K, this.N);
    this.st = new Float64Array(this.K * 3); this.H = new Float32Array(this.K * this.N * 3); this.head = 0; this.sys = -1;
    this.k1 = [0, 0, 0]; this.k2 = [0, 0, 0]; this.k3 = [0, 0, 0]; this.k4 = [0, 0, 0]; this.t = [0, 0, 0]; this.s = [0, 0, 0];
    this.flash = 0; this.spin = 0;
  }
  reset(k, S) { const p = S.init(); for (let j = 0; j < 3; j++) this.st[k * 3 + j] = p[j]; }
  step(k, S, par, h) {           // one RK4 step of particle k
    const s = this.s, t = this.t, a = this.k1, b = this.k2, c = this.k3, d = this.k4, o = k * 3;
    s[0] = this.st[o]; s[1] = this.st[o + 1]; s[2] = this.st[o + 2];
    S.f(s, a, par); for (let j = 0; j < 3; j++) t[j] = s[j] + a[j] * h / 2;
    S.f(t, b, par); for (let j = 0; j < 3; j++) t[j] = s[j] + b[j] * h / 2;
    S.f(t, c, par); for (let j = 0; j < 3; j++) t[j] = s[j] + c[j] * h;
    S.f(t, d, par);
    let bad = false;
    for (let j = 0; j < 3; j++) { const v = s[j] + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j]); if (!Number.isFinite(v) || Math.abs(v - S.c[j]) > S.lim) bad = true; this.st[o + j] = v; }
    if (bad) this.reset(k, S);
  }
  record() { this.head = (this.head + 1) % this.N; for (let k = 0; k < this.K; k++) for (let j = 0; j < 3; j++) this.H[(k * this.N + this.head) * 3 + j] = this.st[k * 3 + j]; }
  init(S) {
    for (let k = 0; k < this.K; k++) this.reset(k, S);
    const par = S.p[1];
    for (let i = 0; i < 600; i++) for (let k = 0; k < this.K; k++) this.step(k, S, par, S.h);     // settle onto the attractor
    for (let i = 0; i < this.N; i++) { for (let n = 0; n < 4; n++) for (let k = 0; k < this.K; k++) this.step(k, S, par, S.h); this.record(); }
  }
  update(F, D, now) {
    const sm = follow(this, F), dt = frameDt(this, now), si = this.variant % 3, S = SYS[si];
    if (si !== this.sys) { this.sys = si; this.init(S); }
    const chaos = clamp(Math.max(sm.e * 1.1 - .1, sm.bd) + .5 * this.flash), par = lerp(S.p[0], S.p[1], smooth(chaos));
    if (dropped(this, D)) { this.flash = 1; for (let k = 0; k < this.K; k++) for (let j = 0; j < 3; j++) this.st[k * 3 + j] += gauss() * .25 / S.sc; }
    this.flash *= .985;
    // integrate: fixed sub-step S.h, sim-time per second scales with tempo and kick
    const tsim = S.rate * dt * (F.bpm / 128) * (.6 + .6 * sm.e + .9 * F.kick_env);
    const n = Math.min(60, Math.ceil(tsim / S.h)), h = n ? tsim / n : 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < this.K; k++) this.step(k, S, par, h);
    this.record();
    const L = D.pal.list(now), ang = TAU * D.B / 64, ca = Math.cos(ang), sa = Math.sin(ang), ph = F.beat_phase;
    const sc = S.sc * (1 + .05 * F.kick_env), cx = S.c[0], cy = S.c[1], cz = S.c[2];
    for (let k = 0; k < this.K; k++) {
      const bin = Math.floor(k / this.K * (SPEC_N - 4)) + 2, sp = sm.spec[bin], base = .25 + .45 * sm.e + .9 * sp;
      for (let i = 0; i < this.N; i++) {
        const q = (k * this.N + (this.head + 1 + i) % this.N) * 3, age = i / (this.N - 1);
        const x = (this.H[q] - cx) * sc, y = (this.H[q + 1] - cy) * sc, z = (this.H[q + 2] - cz) * sc;
        const pulse = Math.exp(-(((age - (1 - ph)) / .04) ** 2)) * (.3 + 1.2 * F.kick_env);
        const g = age ** 1.4 * base + pulse + (i === this.N - 1) * (1.5 + 1.5 * F.kick_env) + 1.2 * this.flash * age;
        this.b.set(k, i, x * ca - y * sa, x * sa + y * ca, z, D.pal.at(k / this.K * .5 + age * .35 + chaos * .2, now, L), g);
      }
    }
    this.b.push(.05 + .04 * sm.b);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.35, .35], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ KURAMOTO
// Kuramoto model, N phase oscillators with mean-field coupling and an external drive (the bar clock):
//   theta_i' = w_i + K r sin(psi - theta_i) + E sin(Phi_bar - theta_i),   r e^{i psi} = (1/N) sum e^{i theta_j}
// Each oscillator rides its own circle (meridians of a sphere / tube circles of a torus / a stacked column); a
// closed loop links the N heads, so sync = one clean ring, incoherence = a tangle.
// Music: K and E rise with smoothed energy (drop -> instant phase lock, breakdown -> K below K_c and they
// scatter); natural freqs w_i = bar rate * (1 + spread) + their own spectrum bin; the kick is a pulse coupling
// that snaps phases toward psi; the order parameter r drives the glow and is drawn as a vector.
export class Kuramoto extends World {
  static title = 'KURAMOTO'; static flavors = { psy: 1.2, techno: 1.3, peak: 1 }; static calm = .6;
  constructor(s) {
    super(s); this.N = 48; this.M = 34; this.C = 48;
    this.tr = new Buf(this.lines(this.N, this.M, false, .09), this.N, this.M);
    this.circ = new Buf(this.lines(this.N, this.C, true, .02), this.N, this.C);
    this.ring = new Buf(this.lines(1, this.N, true, .06), 1, this.N);
    this.vec = new Buf(this.lines(1, 12, false, .12), 1, 12);
    this.g = Float64Array.from([...Array(this.N)].map(() => clamp(gauss(), -2.5, 2.5)));
    this.th = Float64Array.from([...Array(this.N)].map(() => Math.random() * TAU));
    this.Kc = .2; this.r = 0; this.psi = 0; this.flash = 0; this.pt = new Float64Array(3);
  }
  // position on oscillator i's circle at phase a, written into this.pt
  place(i, a, rad) {
    const N = this.N, v = this.variant % 3, p = this.pt;
    if (v === 0) {             // meridians of a sphere: phase measured from the north pole
      const az = i / N * Math.PI, R = 5.2 * rad, x = Math.sin(a) * R; p[0] = x * Math.cos(az); p[1] = x * Math.sin(az); p[2] = Math.cos(a) * R;
    } else if (v === 1) {      // poloidal circles of a torus
      const az = i / N * TAU, rr = 1.9 * rad, R = 4.6 + rr * Math.cos(a); p[0] = R * Math.cos(az); p[1] = R * Math.sin(az); p[2] = rr * Math.sin(a);
    } else {                   // a column of horizontal circles
      const R = 3.6 * rad; p[0] = R * Math.cos(a); p[1] = R * Math.sin(a); p[2] = (i / (N - 1) - .5) * 10;
    }
  }
  update(F, D, now) {
    const sm = follow(this, F), dt = frameDt(this, now), N = this.N, L = D.pal.list(now);
    const Om = TAU * F.bpm / 60 / 4, spread = this.variant % 2 ? .45 : .3;           // one turn per bar
    const calm = F.state === 'breakdown' ? .15 : 1;
    const Kc = 1.6 * spread * Om;                                                      // ~critical coupling for this spread
    const Kt = Kc * (.25 + 2.2 * smooth(sm.e) * calm + 1.5 * this.flash), E = Om * (.05 + .5 * sm.e * calm + .5 * sm.bd);
    this.Kc += (Kt - this.Kc) * .03;
    if (dropped(this, D)) { this.flash = 1; const P = TAU * D.B / 4; for (let i = 0; i < N; i++) this.th[i] = P + gauss() * .15; }
    this.flash *= .98;
    if (kickOn(this, F) && F.state === 'breakdown') for (let i = 0; i < N; i++) this.th[i] += gauss() * .25;   // breakdown kicks scatter
    const Phi = TAU * D.B / 4, steps = Math.max(1, Math.ceil(dt / .004)), h = dt / steps;
    for (let s = 0; s < steps; s++) {
      let cx = 0, cy = 0; for (let i = 0; i < N; i++) { cx += Math.cos(this.th[i]); cy += Math.sin(this.th[i]); }
      const r = Math.hypot(cx, cy) / N, psi = Math.atan2(cy, cx), kp = 3 * Om * F.kick_env * F.kick_env;
      for (let i = 0; i < N; i++) {
        const bin = Math.floor(i / N * (SPEC_N - 4)) + 2, w = Om * (1 + spread * this.g[i] + .6 * sm.spec[bin]);
        const t = this.th[i];
        this.th[i] = mod(t + h * (w + (this.Kc * r + kp) * Math.sin(psi - t) + E * Math.sin(Phi - t)), TAU * 64);
      }
      this.r = r; this.psi = psi;
    }
    const r = this.r, rad = 1 + .06 * F.kick_env + .05 * sm.b, arc = .7 + .9 * (1 - r) + .4 * sm.e;
    for (let i = 0; i < N; i++) {
      const t = this.th[i], c = D.pal.at(.5 + this.g[i] * .18, now, L);
      for (let j = 0; j < this.M; j++) {
        const u = j / (this.M - 1); this.place(i, t - arc * (1 - u), rad);
        this.tr.set(i, j, this.pt[0], this.pt[1], this.pt[2], c, u ** 2 * (.5 + .9 * r + .4 * sm.e) + (j === this.M - 1) * (1.2 + 1.8 * F.kick_env));
      }
      for (let j = 0; j < this.C; j++) { this.place(i, j / this.C * TAU, rad); this.circ.set(i, j, this.pt[0], this.pt[1], this.pt[2], c, .07 + .1 * sm.h); }
      this.place(i, t, rad); this.ring.set(0, i, this.pt[0], this.pt[1], this.pt[2], D.pal.at(i / N, now, L), .2 + 1.6 * r ** 3 + .8 * this.flash + .6 * F.kick_env * r);
    }
    // order parameter r e^{i psi} drawn on a reference oscillator's circle as a vector from the centre
    const ref = this.variant % 3 === 2 ? N - 1 : 0;
    this.place(ref, this.psi, rad * (.2 + .8 * r));
    const ex = this.pt[0], ey = this.pt[1], ez = this.pt[2]; this.place(ref, this.psi, 0);
    for (let j = 0; j < 12; j++) { const u = j / 11; this.vec.set(0, j, lerp(this.pt[0], ex, u), lerp(this.pt[1], ey, u), lerp(this.pt[2], ez, u), D.pal.at(.1, now, L), (.3 + 2 * r) * u); }
    this.tr.push(); this.circ.push(); this.ring.push(); this.vec.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: this.variant % 3 === 1 ? 21 : 22, el: [this.variant % 3 === 1 ? .7 : .35, .35], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ PENDULA
// A fan of n-link pendulums (n = 2 or 3, unit masses) that start a hair apart (delta theta = 1e-3 k):
//   M(theta) theta'' = f(theta, theta'),  M_ij = mu_max(i,j) l_i l_j cos(th_i - th_j),
//   f_i = -sum_j mu_max(i,j) l_i l_j sin(th_i - th_j) w_j^2 - g mu_i l_i sin th_i - gamma w_i   (RK4, 2.5 ms steps)
// They move as one, then diverge exponentially: the butterfly effect, replayed every 16 beats.
// Music: launch amplitude = smoothed energy (calm -> small swings, linear & periodic; peak -> near-inverted,
// chaotic); every kick is an angular impulse on the first link; bass modulates gravity; breakdown adds damping;
// drop relaunches at max amplitude; each pendulum's tip trail glows with its spectrum bin.
export class Pendula extends World {
  static title = 'PENDULA'; static flavors = { psy: 1, techno: 1.3, peak: 1.1 }; static calm = .5;
  constructor(s) {
    super(s); this.K = 12; this.T = 150;
    this.arm = new Buf(this.lines(this.K, 4, false, .07), this.K, 4);
    this.trail = new Buf(this.lines(this.K, this.T, false, .06), this.K, this.T);
    this.th = new Float64Array(this.K * 3); this.w = new Float64Array(this.K * 3);
    this.H = new Float32Array(this.K * this.T * 3); this.head = 0; this.phrase = null; this.n = 0; this.flash = 0;
    // scratch for RK4 + solver
    this.a = new Float64Array(3); this.M = new Float64Array(9); this.f = new Float64Array(3);
    this.s0 = new Float64Array(6); this.st = new Float64Array(6); this.kk = [0, 1, 2, 3].map(() => new Float64Array(6));
  }
  get len() { return this.n === 3 ? [2, 1.8, 1.6] : [2.7, 2.4]; }
  // theta'' for one pendulum: s = [th0..th(n-1), w0..w(n-1)] -> out = [w, alpha]
  deriv(s, out, g, gam) {
    const n = this.n, l = this.len, M = this.M, f = this.f;
    for (let i = 0; i < n; i++) {
      f[i] = -g * (n - i) * l[i] * Math.sin(s[i]) - gam * s[n + i];
      for (let j = 0; j < n; j++) {
        const mu = n - Math.max(i, j), d = s[i] - s[j];
        M[i * 3 + j] = mu * l[i] * l[j] * Math.cos(d);
        f[i] -= mu * l[i] * l[j] * Math.sin(d) * s[n + j] * s[n + j];
      }
    }
    // Gaussian elimination (M is symmetric positive definite, n <= 3)
    for (let c = 0; c < n; c++) for (let r = c + 1; r < n; r++) { const q = M[r * 3 + c] / M[c * 3 + c]; for (let k = c; k < n; k++) M[r * 3 + k] -= q * M[c * 3 + k]; f[r] -= q * f[c]; }
    for (let r = n - 1; r >= 0; r--) { let v = f[r]; for (let k = r + 1; k < n; k++) v -= M[r * 3 + k] * out[n + k]; out[n + r] = v / M[r * 3 + r]; }
    for (let i = 0; i < n; i++) out[i] = s[n + i];
  }
  rk4(p, h, g, gam) {
    const n = this.n, m = 2 * n, s0 = this.s0, st = this.st, [k1, k2, k3, k4] = this.kk;
    for (let i = 0; i < n; i++) { s0[i] = this.th[p * 3 + i]; s0[n + i] = this.w[p * 3 + i]; }
    this.deriv(s0, k1, g, gam); for (let i = 0; i < m; i++) st[i] = s0[i] + k1[i] * h / 2;
    this.deriv(st, k2, g, gam); for (let i = 0; i < m; i++) st[i] = s0[i] + k2[i] * h / 2;
    this.deriv(st, k3, g, gam); for (let i = 0; i < m; i++) st[i] = s0[i] + k3[i] * h;
    this.deriv(st, k4, g, gam);
    let bad = false;
    for (let i = 0; i < m; i++) { const v = s0[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); if (!Number.isFinite(v)) bad = true; st[i] = v; }
    if (bad) { for (let i = 0; i < n; i++) { this.th[p * 3 + i] = .3; this.w[p * 3 + i] = 0; } return; }
    for (let i = 0; i < n; i++) { this.th[p * 3 + i] = mod(st[i] + Math.PI, TAU) - Math.PI; this.w[p * 3 + i] = clamp(st[n + i], -14, 14); }
  }
  launch(amp) {
    for (let p = 0; p < this.K; p++) for (let i = 0; i < 3; i++) { this.th[p * 3 + i] = amp * (i === 0 ? 1 : .8 + .3 * i) + 1e-3 * p * (i === this.n - 1); this.w[p * 3 + i] = 0; }
  }
  tip(p, out) {         // pendulum p joints -> plane coordinates (u along swing, z down)
    const l = this.len; let u = 0, z = 0; out[0] = 0; out[1] = 0;
    for (let i = 0; i < this.n; i++) { u += l[i] * Math.sin(this.th[p * 3 + i]); z -= l[i] * Math.cos(this.th[p * 3 + i]); out[2 + i * 2] = u; out[3 + i * 2] = z; }
  }
  update(F, D, now) {
    const sm = follow(this, F), dt = frameDt(this, now), K = this.K, n = this.variant % 3 === 2 ? 3 : 2, L = D.pal.list(now);
    if (n !== this.n) { this.n = n; this.phrase = null; }
    const amp = .35 + 2.5 * smooth(clamp(sm.e * 1.1 + .3 * sm.bd));
    const phrase = Math.floor(D.B / 16);
    if (phrase !== this.phrase) { this.phrase = phrase; this.launch(amp); this.H.fill(0); this.fresh = true; }
    if (dropped(this, D)) { this.flash = 1; this.launch(2.9); this.fresh = true; }
    this.flash *= .98;
    if (kickOn(this, F)) { const imp = .6 + 2.4 * sm.e; for (let p = 0; p < K; p++) { const w0 = this.w[p * 3]; this.w[p * 3] += imp * (w0 >= 0 ? 1 : -1); } }
    const g = 9.8 * (1 + .3 * sm.b), gam = F.state === 'breakdown' ? .6 : .03, tsim = dt * clamp(F.bpm / 128, .7, 1.4);
    const steps = Math.min(60, Math.ceil(tsim / .0025)), h = steps ? tsim / steps : 0;
    for (let s = 0; s < steps; s++) for (let p = 0; p < K; p++) this.rk4(p, h, g, gam);
    // geometry: v0 = fan of planes around the vertical axis, v1 = parallel planes side by side, v2 = triple fan
    const fan = this.variant % 3 !== 1, J = new Float64Array(8), pz = 3;
    this.head = (this.head + 1) % this.T;
    const hp = F.beat_phase;
    for (let p = 0; p < K; p++) {
      this.tip(p, J);
      const az = fan ? p / K * TAU + TAU * D.B / 128 : 0, ca = Math.cos(az), sa = Math.sin(az), off = fan ? 0 : (p - (K - 1) / 2) * .75;
      const X = (u) => u * ca - off * sa, Y = (u) => u * sa + off * ca, c = D.pal.at(p / K, now, L);
      for (let j = 0; j < 4; j++) {
        const jj = Math.min(j, n); this.arm.set(p, j, X(J[jj * 2]), Y(J[jj * 2]), pz + J[jj * 2 + 1], c, j > n ? 0 : .6 + .5 * Math.exp(-hp * 6) + .9 * this.flash);
      }
      const q = (p * this.T + this.head) * 3; this.H[q] = X(J[n * 2]); this.H[q + 1] = Y(J[n * 2]); this.H[q + 2] = pz + J[n * 2 + 1];
      if (this.fresh) for (let i = 0; i < this.T; i++) this.H.copyWithin((p * this.T + i) * 3, q, q + 3);
      const bin = Math.floor(p / K * (SPEC_N - 4)) + 2, gb = .3 + .4 * sm.e + 1.2 * sm.spec[bin];
      for (let i = 0; i < this.T; i++) {
        const o = (p * this.T + (this.head + 1 + i) % this.T) * 3, age = i / (this.T - 1);
        this.trail.set(p, i, this.H[o], this.H[o + 1], this.H[o + 2], D.pal.at(p / K + age * .3, now, L), age ** 1.6 * gb + (i === this.T - 1) * (1 + 2 * F.kick_env));
      }
    }
    this.fresh = false;
    this.arm.push(); this.trail.push();
    this.stage = { kind: 'orbit', target: [0, 0, 2.2], dist: fan ? 19 : 20, el: [fan ? .45 : .2, .3], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ BIFURCATION
// Period-doubling route to chaos as a live waterfall: R rows, each a unimodal map at its own parameter r,
//   logistic x' = r x (1-x)   or   sine map x' = (r/4) sin(pi x)     (same Feigenbaum cascade: universality)
// Each row draws its last M iterates as a time series, so looking down the time axis you see the bifurcation
// diagram; per-row Lyapunov exponent lambda = <ln|f'(x)|> decides the glow (chaotic rows burn, periodic rest).
// Music: the r-window sweeps with build/energy (calm: period 1-2-4 only, build: walks the cascade, drop: full
// chaos to r = 4); one iterate per 1/8 beat scrolls the waterfall in time; each kick perturbs every row by 1e-2
// (periodic rows heal, chaotic rows fly apart); spectrum bins light the rows. Variants: plane / drum x 2 maps.
export class Bifurcation extends World {
  static title = 'BIFURCATION'; static flavors = { psy: 1.1, techno: 1.2, peak: 1.2 }; static calm = .45;
  constructor(s) {
    super(s); this.R = 64; this.M = 56;
    this.b = new Buf(this.lines(this.R, this.M, false, .045), this.R, this.M);
    this.x = Float64Array.from([...Array(this.R)].map(() => .2 + .6 * Math.random()));
    this.H = new Float32Array(this.R * this.M).fill(.5); this.lam = new Float64Array(this.R); this.head = 0;
    this.lo = 2.9; this.hi = 3.5; this.lastStep = null; this.flash = 0;
  }
  iterate(rr, x, map) { return map ? rr / 4 * Math.sin(Math.PI * x) : rr * x * (1 - x); }
  slope(rr, x, map) { return map ? rr / 4 * Math.PI * Math.cos(Math.PI * x) : rr * (1 - 2 * x); }
  update(F, D, now) {
    const sm = follow(this, F), R = this.R, M = this.M, map = Math.floor(this.variant / 2) % 2, drum = this.variant % 2, L = D.pal.list(now);
    const chaos = clamp(Math.max(sm.bd, sm.e * 1.05 - .05, this.flash));
    const tl = lerp(2.85, 3.42, smooth(chaos)), th = lerp(3.52, 4, smooth(chaos));
    this.lo += (tl - this.lo) * .03; this.hi += (th - this.hi) * .03;
    if (dropped(this, D)) { this.flash = 1; for (let i = 0; i < R; i++) this.x[i] = .05 + .9 * Math.random(); }
    this.flash *= .99;
    const kick = kickOn(this, F);
    const sub = 8, st = Math.floor(D.B * sub);
    if (this.lastStep === null) this.lastStep = st - M;
    let todo = clamp(st - this.lastStep, 0, M); this.lastStep = st;
    if (kick) for (let i = 0; i < R; i++) this.x[i] = clamp(this.x[i] + (Math.random() - .5) * .02, 1e-4, 1 - 1e-4);
    while (todo-- > 0) {
      this.head = (this.head + 1) % M;
      for (let i = 0; i < R; i++) {
        const rr = lerp(this.lo, this.hi, i / (R - 1));
        let x = this.iterate(rr, this.x[i], map);
        if (!Number.isFinite(x) || x <= 1e-7 || x >= 1) x = .1 + .8 * Math.random();
        this.x[i] = x; this.H[i * M + this.head] = x;
        this.lam[i] += (Math.log(Math.abs(this.slope(rr, x, map)) + 1e-6) - this.lam[i]) * .08;
      }
    }
    const fr = mod(D.B * sub, 1), sweep = mod(D.B / 16, 1), amp = 1 + .12 * F.kick_env;
    for (let i = 0; i < R; i++) {
      const u = i / (R - 1), bin = Math.floor(u * (SPEC_N - 4)) + 2, ch = clamp(this.lam[i] * 2 + .4);
      const gRow = .12 + .4 * ch * (.4 + sm.e) + .5 * sm.spec[bin] + 1.1 * Math.exp(-(((u - sweep) / .025) ** 2)) * (.2 + F.kick_env);
      const c = D.pal.at(u * .6 + ch * .25, now, L);
      for (let j = 0; j < M; j++) {
        const x = this.H[i * M + (this.head + 1 + j) % M], age = (j + 1 - fr) / M;    // 0 old .. 1 newest
        const g = gRow * (.2 + .8 * age ** 2) + (j === M - 1) * (.5 + 1.5 * F.kick_env);
        if (drum) {
          const a = (u - .5) * TAU * .9 + TAU * D.B / 64, rad = (2 + 4.2 * x) * amp;
          this.b.set(i, j, rad * Math.cos(a), rad * Math.sin(a), (age - .5) * 11, c, g);
        } else {
          this.b.set(i, j, (u - .5) * 15, (age - .5) * 14, (x - .5) * 8 * amp, c, g);
        }
      }
    }
    this.b.push();
    this.stage = drum ? { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.9, .4], lens: 30, roll: .4 }
      : { kind: 'orbit', target: [0, 0, 0], dist: 22, el: [.35, .3], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ WINDING
// Quasi-periodic flow on a 2-torus: theta1' = 1, theta2' = W  ->  curve (theta1, W theta1 + phi_k).
// W = p/q rational: every orbit closes after q turns (a crisp knot); W irrational: the orbit never closes and
// densely fills the torus (Kronecker / Weyl). A Poincare section (the meridian theta1 = 0) shows q points or a
// filled circle. Variant 1 lives on the Clifford torus in S^3, rotated in 4D and stereographically projected.
// Music: p/q comes from the bar grid (3:2 hemiola, 4:3, 5:4, 7:4 ... stepping every 4 bars); energy+build detune
// W by an irrational (golden) amount and add laps -> dense; breakdown snaps back to the closed knot; drop =
// maximal irrational fill + flash; phases flow with the beat clock, a kick-lit comet rides the orbit once per bar,
// tube radius is modulated by the spectrum wrapped around theta1.
const RATIOS = [[[3, 2], [4, 3], [5, 4], [7, 4]], [[2, 3], [3, 5], [5, 8], [3, 4]], [[5, 3], [7, 5], [8, 5], [9, 4]]];
export class Winding extends World {
  static title = 'WINDING'; static flavors = { psy: 1.4, techno: .8, peak: .9 }; static calm = .75;
  constructor(s) {
    super(s); this.K = 4; this.N = 1100; this.Q = 40;
    this.b = new Buf(this.lines(this.K, this.N, false, .055), this.K, this.N);
    this.sec = new Buf(this.lines(this.Q, 2, false, .06), this.Q, 2);
    this.mer = new Buf(this.lines(1, 64, true, .03), 1, 64);
    this.W = 1.5; this.det = 0; this.flash = 0; this.p = new Float64Array(3);
  }
  pos(a, b, F, sm, tube) {   // torus point at (theta1 = a, theta2 = b) into this.p
    const p = this.p;
    if (this.variant % 2) {   // Clifford-type torus (cos eta cos a, cos eta sin a, sin eta cos b, sin eta sin b) rotated in x-w and y-z, stereographic from w
      const eta = clamp(Math.PI / 4 + .45 * (tube - 1), .3, 1.25), ce = Math.cos(eta), se = Math.sin(eta);   // stays on S^3
      let x = Math.cos(a) * ce, y = Math.sin(a) * ce, z = Math.cos(b) * se, w = Math.sin(b) * se;
      const be = .2 * Math.sin(this.rot), cb = Math.cos(be), sb = Math.sin(be);
      const x2 = x * cb - w * sb; w = x * sb + w * cb; x = x2;
      const s = 2.6 / Math.max(1 - w, .42); p[0] = x * s; p[1] = y * s; p[2] = z * s;
    } else {
      const R = 4.8, r = 2.1 * tube, rr = R + r * Math.cos(b); p[0] = rr * Math.cos(a); p[1] = rr * Math.sin(a); p[2] = r * Math.sin(b);
    }
  }
  update(F, D, now) {
    const sm = follow(this, F), L = D.pal.list(now), set = RATIOS[Math.floor(this.variant / 2) % 3];
    const [P, Qd] = set[Math.floor(F.bar_count / 4) % set.length];
    const calm = F.state === 'breakdown' ? 0 : 1;
    if (dropped(this, D)) this.flash = 1;
    this.flash *= .985;
    const chaos = clamp(calm * Math.max(sm.e * 1.1 - .15, sm.bd) + this.flash);
    this.W += (P / Qd - this.W) * .04;                                         // glide between rationals
    this.det += (chaos * .618034 / (Qd * 4.5) - this.det) * .05;               // irrational detune
    const W = this.W + this.det, laps = 1 + 2.5 * smooth(chaos), smax = TAU * Qd * laps;
    this.rot = TAU * D.B / 32;
    const flow = TAU * D.B / 16, tubeK = 1 + .08 * F.kick_env, comet = mod(D.B / 4, 1) * smax;
    for (let k = 0; k < this.K; k++) {
      const phk = k / this.K * TAU / P + flow, c = D.pal.at(k / this.K * .6 + chaos * .3, now, L);
      for (let i = 0; i < this.N; i++) {
        const s = i / (this.N - 1) * smax, a = s + flow * .25, b = W * s + phk;
        const ua = mod(a, TAU) / TAU, tube = tubeK * (1 + .22 * specAt(sm.spec, .04 + .9 * Math.min(ua, 1 - ua) * 2));
        this.pos(a, b, F, sm, tube);
        const dc = Math.abs(s - comet), g = .3 + .35 * sm.e / laps + 2.2 * Math.exp(-((dc / 1.2) ** 2)) * (.4 + F.kick_env) * (k === 0) + .4 * this.flash;
        this.b.set(k, i, this.p[0], this.p[1], this.p[2], c, g);
      }
    }
    // Poincare section on the meridian theta1 = flow*.25: successive returns b_n = phi + W * 2 pi n
    for (let n = 0; n < this.Q; n++) {
      const a = flow * .25, b = flow + TAU * W * n, g = .35 + 1.6 * F.kick_env * (n === Math.floor(D.B) % this.Q) + .25 * sm.h;
      const c = D.pal.at(.1 + n / this.Q * .2, now, L);
      this.pos(a, b, F, sm, 1.06); this.sec.set(n, 0, this.p[0], this.p[1], this.p[2], c, g);
      this.pos(a, b, F, sm, 1.2); this.sec.set(n, 1, this.p[0], this.p[1], this.p[2], c, g * 1.3);
    }
    for (let j = 0; j < 64; j++) { this.pos(flow * .25, j / 64 * TAU, F, sm, 1.06); this.mer.set(0, j, this.p[0], this.p[1], this.p[2], D.pal.at(.1, now, L), .15 + .2 * sm.m); }
    this.b.push(); this.sec.push(); this.mer.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.6, .3], lens: 30, roll: .4 };
  }
}

export const WORLDS_CHAOS = [Strange, Kuramoto, Pendula, Bifurcation, Winding];
