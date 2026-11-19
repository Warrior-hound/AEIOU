// AEIOU 3D (web) - stage 2 worlds: 8 designs + 5 real-life objects (ports of blender/worlds_more.py).
import { TAU, clamp, smooth, mod, rotm, mmul, mv, gauss } from './util.js';
import { World } from './worlds.js';
import { WireMesh } from './gfx.js';
import { SPEC_N } from './music.js';

const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };
const easeStep = (x) => { const f = Math.floor(x); return f + smooth(x - f); };
const lin = (a, b, n, end = true) => [...Array(n).keys()].map((i) => a + (b - a) * i / (end ? n - 1 : n));
function beatEdge(o, D, key) { const b = Math.floor(D.B), r = o[key] !== b; o[key] = b; return r; }
function kickOnBeat(o, D, F) {
  if (beatEdge(o, D, '_kb')) o._kbArm = D.B;
  if (o._kbArm != null && F.kick_env > .5) { o._kbArm = null; return true; }
  if (o._kbArm != null && D.B - o._kbArm > .25) o._kbArm = null;
  return false;
}
// helpers to fill polyline buffers
class Buf {
  constructor(l, K, N) { this.l = l; this.K = K; this.N = N; this.P = new Float32Array(K * N * 3); this.C = new Float32Array(K * N * 4); }
  set(k, i, p, c, g) { const o = k * this.N + i; this.P[o * 3] = p[0]; this.P[o * 3 + 1] = p[1]; this.P[o * 3 + 2] = p[2]; put4(this.C, o, c, g); }
  push(width) { this.l.push(this.P, this.C, width); }
}

// ---------------------------------------------------------------------------------------- small modelling kit
class Geo {
  constructor() { this.v = []; this.f = []; this.part = []; this.names = {}; this.p = 0; }
  begin(name) { if (!(name in this.names)) this.names[name] = Object.keys(this.names).length; this.p = this.names[name]; }
  add(V, F) { const b = this.v.length; this.v.push(...V); this.f.push(...F.map((f) => f.map((i) => b + i))); for (let i = 0; i < V.length; i++) this.part.push(this.p); }
  box(c, s) { const [hx, hy, hz] = s.map((x) => x / 2), V = []; for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) V.push([c[0] + x * hx, c[1] + y * hy, c[2] + z * hz]); this.add(V, [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]); }
  ngon(c, r, n, axis = 'z', rot = 0) {
    const V = [...Array(n).keys()].map((i) => { const t = rot + i / n * TAU, a = r * Math.cos(t), b = r * Math.sin(t); return axis === 'z' ? [c[0] + a, c[1] + b, c[2]] : axis === 'y' ? [c[0] + a, c[1], c[2] + b] : [c[0], c[1] + a, c[2] + b]; });
    this.add(V, [[...Array(n).keys()]]);
  }
  cyl(c, r, h, n) { const V = []; for (const z of [-h / 2, h / 2]) for (let i = 0; i < n; i++) V.push([c[0] + r * Math.cos(i / n * TAU), c[1] + r * Math.sin(i / n * TAU), c[2] + z]); const F = [...Array(n).keys()].map((i) => [i, (i + 1) % n, n + (i + 1) % n, n + i]); F.push([...Array(n).keys()], [...Array(n).keys()].map((i) => 2 * n - 1 - i)); this.add(V, F); }
  build(world, width) {
    const w = world.wire(this.v.length, this.f, width), base = Float32Array.from(this.v.flat()), masks = {}, centers = {};
    for (const [nm, id] of Object.entries(this.names)) {
      const idx = []; this.part.forEach((p, i) => { if (p === id) idx.push(i); }); masks[nm] = idx;
      const c = [0, 0, 0]; for (const i of idx) for (let a = 0; a < 3; a++) c[a] += this.v[i][a] / idx.length; centers[nm] = c;
    }
    return { w, base, masks, centers, n: this.v.length };
  }
}
const rotAbout = (co, idx, c, R) => { for (const i of idx) { const p = mv(R, [co[i * 3] - c[0], co[i * 3 + 1] - c[1], co[i * 3 + 2] - c[2]]); co[i * 3] = p[0] + c[0]; co[i * 3 + 1] = p[1] + c[1]; co[i * 3 + 2] = p[2] + c[2]; } };

// ================================================================================================ designs
export class Helix extends World {
  static title = 'HELIX'; static flavors = { psy: 1.2, techno: .8, peak: .9 }; static calm = .55;
  constructor(s) { super(s); this.N = 220; this.M = 44; this.s = new Buf(this.lines(2, this.N, false, .14), 2, this.N); this.r = new Buf(this.lines(this.M, 2, false, .08), this.M, 2); }
  pos(z, s, D, F) { const tw = z * (.45 + .1 * (this.variant % 3)) + TAU * easeStep(D.B) / 8, r = 2.2 * (1 + .25 * F.bass), a = tw + s * Math.PI; return [r * Math.cos(a) + .6 * Math.sin(z * .2 + D.B * Math.PI / 4), r * Math.sin(a), z]; }
  update(F, D, now) {
    const L = D.pal.list(now), g = .5 + .6 * F.energy + .4 * F.snare_env;
    lin(-14, 14, this.N).forEach((z, i) => { for (const s of [0, 1]) this.s.set(s, i, this.pos(z, s, D, F), D.pal.at(z / 28 + s * .5, now, L), g); });
    this.s.push();
    const head = mod(D.B * 4, this.M);
    lin(-13, 13, this.M).forEach((z, m) => {
      const gm = .2 + 2.4 * Math.exp(-mod(head - m, this.M) / 2.5) + .8 * F.kick_env, c = D.pal.at(m / this.M + .25, now, L);
      this.r.set(m, 0, this.pos(z, 0, D, F), c, gm); this.r.set(m, 1, this.pos(z, 1, D, F), c, gm);
    });
    this.r.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 18, el: [.15, .35], lens: 28, roll: .4 };
  }
}

export class Tesseract extends World {
  static title = 'TESSERACT'; static flavors = { psy: 1.1, techno: 1.2, peak: 1 }; static calm = .5;
  constructor(s) {
    super(s); this.V = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const w of [-1, 1]) this.V.push([x, y, z, w]);
    this.E = []; for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) if (this.V[i].filter((x, k) => x !== this.V[j][k]).length === 1) this.E.push([i, j]);
    this.b = new Buf(this.lines(this.E.length * 2, 2, false, .11), this.E.length * 2, 2);
  }
  project(sgn, scale, D) {
    const rot = (V, i, j, a) => V.map((v) => { const c = Math.cos(a), s = Math.sin(a), q = v.slice(); q[i] = c * v[i] - s * v[j]; q[j] = s * v[i] + c * v[j]; return q; });
    let V = rot(this.V, 0, 3, sgn * TAU / 4 * easeStep(D.B / 4)); V = rot(V, 1, 3, .3 * Math.sin(TAU * D.B / 32));
    if (this.variant % 2) V = rot(V, 2, 3, sgn * TAU / 4 * easeStep(D.B / 8));
    V = rot(V, 0, 1, TAU * D.B / 64);
    return V.map((v) => { const f = 3 / (3 - v[3] * .9) * scale; return [v[0] * f, v[1] * f, v[2] * f]; });
  }
  update(F, D, now) {
    const L = D.pal.list(now), n = this.E.length, outer = this.project(1, 2.2 * (1 + .08 * F.kick_env), D), inner = this.project(-1, 1.1, D);
    this.E.forEach(([i, j], e) => {
      const wd = this.V[i][3] !== this.V[j][3], g = (wd ? .5 + 2.5 * F.kick_env : .7) * (.6 + .5 * F.energy);
      const c1 = D.pal.at(e / n * .3, now, L), c2 = D.pal.at(.5 + e / n * .3, now, L);
      this.b.set(e, 0, outer[i], c1, g); this.b.set(e, 1, outer[j], c1, g);
      this.b.set(n + e, 0, inner[i], c2, g * (.8 + .8 * F.snare_env)); this.b.set(n + e, 1, inner[j], c2, g * (.8 + .8 * F.snare_env));
    });
    this.b.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 16, el: [.3, .5], lens: 32, roll: .5 };
  }
}

export class Attractor extends World {
  static title = 'ATTRACTOR'; static flavors = { psy: 1.5, techno: .7, peak: .8 }; static calm = .65;
  constructor(s) {
    super(s); this.K = 8; this.N = 260; this.b = new Buf(this.lines(this.K, this.N, false, .1), this.K, this.N);
    this.st = [...Array(this.K)].map(() => [1 + gauss() * 3, 1 + gauss() * 3, 20 + gauss() * 3]); this.h = this.st.map(() => []);
    for (let i = 0; i < this.N * 3; i++) { this.integ(.006, 28); if (i >= this.N * 2) this.st.forEach((p, k) => this.h[k].push(p.slice())); }
    this.tp = null;
  }
  integ(h, rho) { for (const p of this.st) { const [x, y, z] = p; p[0] += 10 * (y - x) * h; p[1] += (x * (rho - z) - y) * h; p[2] += (x * y - 8 / 3 * z) * h; } }
  update(F, D, now) {
    const dt = this.tp === null ? 0 : clamp(now - this.tp, 0, .1); this.tp = now;
    const rate = .35 * (1 + 1.5 * F.energy) * F.bpm / 128, n = Math.min(40, Math.max(1, Math.floor(rate * dt / .002)));
    for (let i = 0; i < n; i++) this.integ(rate * dt / n, 28 + 10 * F.bass);
    this.st.forEach((p, k) => { this.h[k].shift(); this.h[k].push(p.slice()); });
    const L = D.pal.list(now), R = rotm('z', TAU * D.B / 64);
    for (let k = 0; k < this.K; k++) for (let i = 0; i < this.N; i++) {
      const q = this.h[k][i], age = i / (this.N - 1), p = mv(R, [q[0] * .32, q[1] * .32, (q[2] - 25) * .32]);
      this.b.set(k, i, p, D.pal.at(age * .6 + k / this.K, now, L), age ** 1.5 * (.6 + .8 * F.energy) + 3 * (age > .97) * (.4 + F.kick_env));
    }
    this.b.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 20, el: [.3, .4], lens: 30, roll: .4 };
  }
}

export class Ribbons extends World {
  static title = 'RIBBONS'; static flavors = { psy: 1.1, techno: .8, peak: 1.2 }; static calm = .5;
  constructor(s) { super(s); this.K = 8; this.N = 180; this.b = new Buf(this.lines(this.K, this.N, false, .12), this.K, this.N); }
  update(F, D, now) {
    const L = D.pal.list(now), bt = TAU * D.B / 16, front = mod(D.B, 1) * 36 - 18;
    for (let k = 0; k < this.K; k++) {
      const ph = k * .8 + this.seed, A = (1.6 + .3 * k) * (.6 + .6 * F.energy);
      for (let i = 0; i < this.N; i++) {
        const x = -18 + 36 * i / (this.N - 1);
        const y = A * Math.sin(x * .25 + bt + ph) + .8 * Math.sin(x * .6 - 2 * bt + k);
        const z = A * .7 * Math.cos(x * .21 + 1.3 * bt + ph) + (k - 3.5) * .45 + .5 * F.bass * Math.sin(x * .9 + k);
        const g = .4 + .4 * F.energy + 2.5 * F.kick_env * Math.exp(-(((x - front) / 2) ** 2)) + .5 * F.snare_env * (k % 2);
        this.b.set(k, i, [x, y, z], D.pal.at((x + 18) / 72 + k / this.K, now, L), g);
      }
    }
    this.b.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 26, el: [.3, .3], lens: 26, roll: .4 };
  }
}

export class Orb extends World {
  static title = 'ORB'; static flavors = { psy: 1, techno: 1.1, peak: 1.2 }; static calm = .5;
  constructor(s) { super(s); this.L = 22; this.NL = 72; this.M = 12; this.NM = 40; this.lat = new Buf(this.lines(this.L, this.NL, true, .07), this.L, this.NL); this.mer = new Buf(this.lines(this.M, this.NM, false, .04), this.M, this.NM); }
  update(F, D, now) {
    const P = D.pal.list(now), R0 = 5 * (1 + .08 * F.kick_env), spin = TAU * D.B / 32, sp = F.spectrum;
    for (let i = 0; i < this.L; i++) {
      const phi = (.12 + .76 * i / (this.L - 1)) * Math.PI, bin = Math.floor(i / (this.L - 1) * (SPEC_N - 1)), Rr = R0 * (1 + .35 * sp[bin]);
      const g = .25 + 1.6 * sp[bin] + .8 * F.kick_env * (i === Math.floor(D.B) % this.L), c = D.pal.at(i / (this.L - 1), now, P);
      for (let j = 0; j < this.NL; j++) { const lam = j / this.NL * TAU + spin + .3 * Math.sin(phi * 3 + D.B * Math.PI / 4); this.lat.set(i, j, [Rr * Math.sin(phi) * Math.cos(lam), Rr * Math.sin(phi) * Math.sin(lam), Rr * Math.cos(phi)], c, g); }
    }
    this.lat.push();
    for (let m = 0; m < this.M; m++) {
      const lm = m / this.M * TAU - spin * .5, c = D.pal.at(.5 + m / this.M * .2, now, P);
      for (let j = 0; j < this.NM; j++) { const ph = (.05 + .9 * j / (this.NM - 1)) * Math.PI, s = sp[Math.min(SPEC_N - 1, Math.floor(ph / Math.PI * (SPEC_N - 1)))], rr = R0 * (1 + .35 * s); this.mer.set(m, j, [rr * Math.sin(ph) * Math.cos(lm), rr * Math.sin(ph) * Math.sin(lm), rr * Math.cos(ph)], c, .2 + .4 * F.energy); }
    }
    this.mer.push();
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 17, el: [.3, .45], lens: 30, roll: .5 };
  }
}

export class Ripples extends World {
  static title = 'RIPPLES'; static flavors = { psy: .9, techno: 1.3, peak: 1.1 }; static calm = .45;
  constructor(s) {
    super(s); this.K = 14; this.N = 96; this.G = 44; this.rings = new Buf(this.lines(this.K, this.N, true, .1), this.K, this.N);
    const n = this.G, v = [], f = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push([(i - n / 2) * .9, (j - n / 2) * .9]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
    this.v = v; this.pool = this.wire(v.length, f, .02); this.co = new Float32Array(v.length * 3); this.rgba = new Float32Array(v.length * 4);
    this.B0 = new Array(this.K).fill(-99); this.c = [...Array(this.K)].map(() => [0, 0]); this.amp = new Array(this.K).fill(0); this.i = 0;
  }
  spawn(B, c, a) { this.B0[this.i] = B; this.c[this.i] = c; this.amp[this.i] = a; this.i = (this.i + 1) % this.K; }
  update(F, D, now) {
    if (kickOnBeat(this, D, F)) this.spawn(D.B, Math.floor(D.B) % 4 === 0 ? [0, 0] : [(Math.random() - .5) * 14, (Math.random() - .5) * 14], .6 + .6 * F.energy);
    if (this._sd !== D.rig.dropB) { this._sd = D.rig.dropB; if (D.B - D.rig.dropB < 1) this.spawn(D.B, [0, 0], 2.5); }
    const L = D.pal.list(now), age = this.B0.map((b) => Math.max(D.B - b, 0)), rad = age.map((a) => a * 3.5), A = age.map((a, k) => (a < 12 ? this.amp[k] * Math.exp(-a * .55) : 0));
    for (let k = 0; k < this.K; k++) { const c = D.pal.at(k / this.K + .1, now, L); for (let j = 0; j < this.N; j++) { const th = j / this.N * TAU; this.rings.set(k, j, [this.c[k][0] + rad[k] * Math.cos(th), this.c[k][1] + rad[k] * Math.sin(th), A[k] * (1 + .15 * Math.sin(8 * th + D.B))], c, A[k] * 2.2); } }
    this.rings.push();
    this.v.forEach(([x, y], q) => {
      let crest = 0; for (let k = 0; k < this.K; k++) if (A[k] > 0) { const d = Math.hypot(x - this.c[k][0], y - this.c[k][1]); crest += A[k] * Math.exp(-(((d - rad[k]) / .9) ** 2)); }
      this.co[q * 3] = x; this.co[q * 3 + 1] = y; this.co[q * 3 + 2] = crest * .9 + .15 * F.bass * Math.sin(x * .5 + D.B * Math.PI);
      put4(this.rgba, q, D.pal.at(Math.hypot(x, y) / 40 + .5, now, L), .12 + crest * 1.4);
    });
    this.pool.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.5, .25], lens: 26, roll: .3 };
  }
}

export class Gyro extends World {
  static title = 'GYRO'; static flavors = { psy: 1.2, techno: 1, peak: 1.2 }; static calm = .5;
  constructor(s) { super(s); this.R = [7, 5.9, 4.8, 3.7, 2.6, 1, 1]; this.N = 128; this.b = new Buf(this.lines(this.R.length, this.N, true, .14), this.R.length, this.N); }
  update(F, D, now) {
    const L = D.pal.list(now); let M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.R.forEach((r, k) => {
      let MM;
      if (k < 5) { const grid = [1, 2, 4, 8, 16][k], ang = (k % 2 ? 1 : -1) * TAU / 4 * easeStep(D.B / grid); M = mmul(M, rotm(k % 2 === 0 ? 'x' : 'y', ang)); MM = M; }
      else MM = mmul(rotm('z', TAU * D.B / 8), rotm(k === 5 ? 'x' : 'y', Math.PI / 2 + TAU * D.B / 16));
      const rr = r * (k < 5 ? 1 + .05 * F.bass * (k === 4) : 1 + .4 * F.kick_env), g = .5 + .5 * F.energy + 2.2 * F.kick_env * (k === Math.floor(D.B) % 5) + 1.5 * (k >= 5) * (.5 + F.kick_env), c = D.pal.at(k / this.R.length, now, L);
      for (let j = 0; j < this.N; j++) { const t = j / this.N * TAU; this.b.set(k, j, mv(MM, [Math.cos(t) * rr, Math.sin(t) * rr, 0]), c, g); }
    });
    this.b.push(.14 * (1 + .4 * F.kick_env));
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.35, .45], lens: 30, roll: .5 };
  }
}

export class Crystals extends World {
  static title = 'CRYSTALS'; static flavors = { psy: 1.3, techno: .8, peak: 1 }; static calm = .6;
  constructor(s) {
    super(s); this.C = 36; this.loc = [];
    for (let i = 0; i < 6; i++) this.loc.push([Math.cos(i / 6 * TAU), Math.sin(i / 6 * TAU), 0]);
    for (let i = 0; i < 6; i++) this.loc.push([Math.cos(i / 6 * TAU), Math.sin(i / 6 * TAU), .78]);
    this.loc.push([0, 0, 1]);
    const Fs = [...[...Array(6).keys()].map((i) => [i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i]), ...[...Array(6).keys()].map((i) => [6 + i, 6 + (i + 1) % 6, 12]), [5, 4, 3, 2, 1, 0]];
    const faces = []; this.cr = [];
    for (let c = 0; c < this.C; c++) {
      const r = c ? 3.2 * Math.sqrt(Math.random()) : 0, t = Math.random() * TAU, p = [r * Math.cos(t), r * Math.sin(t), 0];
      let d = [p[0] * .3 + gauss() * .25, p[1] * .3 + gauss() * .25, 1 + gauss() * .25]; const dl = Math.hypot(...d); d = d.map((x) => x / dl);
      let x = [d[1], -d[0], 0]; const xl = Math.hypot(...x); x = xl > 1e-6 ? x.map((q) => q / xl) : [1, 0, 0];
      const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
      this.cr.push({ p, x, y, d, L: (c ? 2.5 + 4 * Math.random() : 6.5) * (1 - r / 6), W: .25 + .3 * Math.random() + (c ? 0 : .4) });
      Fs.forEach((f) => faces.push(f.map((i) => c * 13 + i)));
    }
    this.w = this.wire(this.C * 13, faces, .03); this.co = new Float32Array(this.C * 13 * 3); this.rgba = new Float32Array(this.C * 13 * 4); this.lit = new Array(this.C).fill(0); this.ls = -9;
  }
  update(F, D, now) {
    if (F.snare_env > .8 && D.B - this.ls > 1) { this.ls = D.B; this.lit = this.lit.map(() => (Math.random() < .3 ? 1 : 0)); }
    this.lit = this.lit.map((x) => x * .94);
    const L = D.pal.list(now), grow = .55 + .35 * clamp(F.energy) + .3 * F.build + .15 * F.kick_env, R = rotm('z', TAU * D.B / 64);
    this.cr.forEach((cr, c) => {
      const g0 = .35 + .4 * F.energy + 2.2 * this.lit[c] + .6 * F.hat_env * (c % 7 === Math.floor(D.B * 2) % 7);
      this.loc.forEach((l, v) => {
        const lx = l[0] * cr.W, ly = l[1] * cr.W, lz = l[2] * cr.L * grow;
        const q = mv(R, [cr.p[0] + cr.x[0] * lx + cr.y[0] * ly + cr.d[0] * lz, cr.p[1] + cr.x[1] * lx + cr.y[1] * ly + cr.d[1] * lz, cr.p[2] + cr.x[2] * lx + cr.y[2] * ly + cr.d[2] * lz]);
        const o = c * 13 + v; this.co.set(q, o * 3); put4(this.rgba, o, D.pal.at(c / this.C * .5 + l[2] * .3, now, L), g0 * (v < 6 ? .5 : v < 12 ? 1 : 1.6));
      });
    });
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 2.5], dist: 12, el: [.25, .25], lens: 28, roll: .3 };
  }
}

// ================================================================================================ real-life objects
export class DJDecks extends World {
  static title = 'DJ DECKS'; static flavors = { psy: .8, techno: 1.4, peak: 1.2 }; static calm = .45;
  constructor(s) {
    super(s); const g = new Geo(); this.pc = {};
    g.begin('table'); g.box([0, 0, -.6], [10.5, 3.8, 1]);
    for (const [side, dx] of [['L', -3], ['R', 3]]) {
      const pc = [dx - .35, -.1]; this.pc[side] = pc;
      g.begin('plinth' + side); g.box([dx, 0, -.05], [4.2, 3.4, .1]);
      g.begin('platter' + side); g.cyl([pc[0], pc[1], .07], 1.4, .08, 48);
      g.begin('record' + side); for (const r of [.5, .72, .92, 1.12, 1.3]) g.ngon([pc[0], pc[1], .14], r, 16);
      g.begin('label' + side); g.ngon([pc[0], pc[1], .15], .38, 3);
      g.begin('dots' + side); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.box([pc[0] + 1.45 * Math.cos(a), pc[1] + 1.45 * Math.sin(a), .1], [.07, .07, .04]); }
      g.begin('arm' + side); g.cyl([dx + 1.55, 1.05, .15], .2, .2, 12); g.box([dx + 1.25, .2, .32], [.07, 1.7, .07]); g.box([dx + 1.25, -.72, .28], [.18, .26, .08]);
      g.begin('pitchknob' + side); g.box([dx + 1.75, -.85, .08], [.3, .12, .08]);
      g.begin('start' + side); g.box([dx - 1.75, -1.35, .04], [.4, .4, .05]);
    }
    g.begin('mixer'); g.box([0, 0, .08], [1.7, 3.2, .3]);
    for (let ch = 0; ch < 3; ch++) {
      const x = -.5 + ch * .5;
      g.begin('fader' + ch); g.box([x, -.75, .27], [.2, .12, .07]);
      for (let row = 0; row < 3; row++) { g.begin(`knob${ch}${row}`); g.ngon([x, .25 + row * .4, .26], .13, 6); }
      for (let j = 0; j < 8; j++) { g.begin(`vu${ch}_${j}`); g.box([x + .17, -1.25 + j * .12, .25], [.06, .08, .02]); }
    }
    g.begin('xfader'); g.box([0, -1.42, .27], [.12, .18, .07]);
    Object.assign(this, g.build(this, .025)); this.co = new Float32Array(this.n * 3); this.g = new Float32Array(this.n); this.hue = new Float32Array(this.n); this.rgba = new Float32Array(this.n * 4);
  }
  update(F, D, now) {
    const co = this.co, m = this.masks, g = this.g, hue = this.hue; co.set(this.base); g.fill(.35 + .3 * F.energy); hue.fill(0);
    const set = (nm, gv, h) => { for (const i of m[nm]) { g[i] = gv; if (h !== undefined) hue[i] = h; } };
    [['L', 0], ['R', 1]].forEach(([side, k]) => {
      const pc = [...this.pc[side], 0], ang = -TAU * D.B / 4 * (1 + (side === 'R' ? F.build * 1.5 : 0)), R = rotm('z', ang);
      for (const part of ['record', 'label', 'dots']) rotAbout(co, m[part + side], pc, R);
      m['dots' + side].forEach((i, n) => { g[i] = .3 + 1.6 * (Math.floor(n / 8) % 3 === Math.floor(D.B * 2) % 3) * (.5 + F.hat_env); });
      set('record' + side, .5 + .8 * F.bass, .1 + .5 * k); set('label' + side, 1 + 2 * F.kick_env, .6 + k * .2); set('start' + side, 1.2 + 1.5 * F.kick_env); set('arm' + side, .6);
      for (const i of m['pitchknob' + side]) co[i * 3 + 1] += .35 * Math.sin(TAU * D.B / 64 + k);
    });
    const lv = [Math.max(F.bass, F.sub), F.mid, F.high];
    for (let ch = 0; ch < 3; ch++) {
      for (const i of m['fader' + ch]) co[i * 3 + 1] += (lv[ch] - .5) * .8;
      set('fader' + ch, .8 + 1.5 * lv[ch]);
      for (let row = 0; row < 3; row++) { const nm = `knob${ch}${row}`; rotAbout(co, m[nm], this.centers[nm], rotm('z', (lv[(ch + row) % 3] - .5) * 2.5)); set(nm, .7); }
      for (let j = 0; j < 8; j++) set(`vu${ch}_${j}`, lv[ch] * 8 > j ? 2.2 : .08, .3 + j * .08);
    }
    for (const i of m.xfader) co[i * 3] += .32 * Math.sin(TAU * D.B / 32);
    set('xfader', 1.5 + F.kick_env); set('table', .18 + .5 * F.kick_env);
    const L = D.pal.list(now); for (let i = 0; i < this.n; i++) put4(this.rgba, i, D.pal.at(hue[i] + co[i * 3] * .02, now, L), g[i]);
    this.w.push(co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, -.2, .2], dist: 11.5, el: [.6, .25], lens: 30, roll: .25 };
  }
}

export class SoundSystem extends World {
  static title = 'SOUND SYSTEM'; static flavors = { psy: .8, techno: 1.5, peak: 1.3 }; static calm = .35;
  constructor(s) {
    super(s); const COLS = [-4.5, -1.5, 1.5, 4.5], ROWS = [1, 3, 5], RINGS = [.18, .34, .5, .64, .72]; this.COLS = COLS; this.ROWS = ROWS;
    const g = new Geo();
    ROWS.forEach((z, ri) => COLS.forEach((x) => {
      g.begin('cab' + ri); g.box([x, .8, z], [2.8, 1.6, 1.9]);
      if (ri < 2) { const sc = ri === 0 ? 1.15 : 1; RINGS.forEach((r, j) => { g.begin(`cone${ri}_${j}`); g.ngon([x, [.12, .24, .14, .04, 0][j], z], r * sc, 32, 'y'); }); }
      else for (const hx of [-.65, .65]) [.18, .32, .45].forEach((r, j) => { g.begin('horn' + j); g.ngon([x + hx, .1 * (2 - j), z], r, 4, 'y', Math.PI / 4); });
    }));
    Object.assign(this, g.build(this, .03)); this.co = new Float32Array(this.n * 3); this.rgba = new Float32Array(this.n * 4);
    this.W = 8; this.waves = new Buf(this.lines(this.W, 64, true, .08), this.W, 64); this.wB0 = new Array(this.W).fill(-99); this.wc = [...Array(this.W)].map(() => [0, 0]); this.wi = 0;
  }
  update(F, D, now) {
    const co = this.co, m = this.masks, L = D.pal.list(now); co.set(this.base);
    const gl = new Float32Array(this.n).fill(.3), hue = new Float32Array(this.n);
    const drive = [clamp(.6 * F.sub + .7 * F.kick_env), clamp(F.bass * .8 + .3 * F.kick_env)];
    for (let ri = 0; ri < 2; ri++) [1, 1, .75, .3, 0].forEach((w, j) => { for (const i of m[`cone${ri}_${j}`]) { co[i * 3 + 1] -= .35 * drive[ri] * w; gl[i] = .5 + 2 * drive[ri] * (1 - j * .15); hue[i] = .1 * ri + j * .04; } });
    for (let j = 0; j < 3; j++) for (const i of m['horn' + j]) { gl[i] = .5 + 1.8 * F.hat_env + .3 * F.high; hue[i] = .6; }
    for (let ri = 0; ri < 3; ri++) for (const i of m['cab' + ri]) { gl[i] = .2 + .9 * F.kick_env * (ri === Math.floor(D.B) % 3) + .2 * F.energy; hue[i] = .35 + ri * .1; }
    for (let i = 0; i < this.n; i++) put4(this.rgba, i, D.pal.at(hue[i], now, L), gl[i]);
    this.w.push(co, this.rgba);
    if (kickOnBeat(this, D, F)) { this.wB0[this.wi] = D.B; this.wc[this.wi] = [this.COLS[Math.floor(Math.random() * 4)], this.ROWS[Math.floor(Math.random() * 2)]]; this.wi = (this.wi + 1) % this.W; }
    for (let k = 0; k < this.W; k++) {
      const age = Math.max(D.B - this.wB0[k], 0), r = .7 + age * 2.2, g = age < 6 ? Math.exp(-age * 1.1) * 2 : 0, c = D.pal.at(k / this.W * .3 + .2, now, L);
      for (let j = 0; j < 64; j++) { const th = j / 64 * TAU; this.waves.set(k, j, [this.wc[k][0] + r * Math.cos(th), -age * 4, this.wc[k][1] + r * Math.sin(th)], c, g); }
    }
    this.waves.push();
    this.stage = { kind: 'fly', pos: [0, -10.5, 3.2], look: [0, 0, 3], sway: [5, 1.5, 3], lens: 24, roll: .3 };
  }
}

export class DiscoBall extends World {
  static title = 'DISCO BALL'; static flavors = { psy: .7, techno: .9, peak: 1.5 }; static calm = .4;
  constructor(s) {
    super(s); this.LAT = 14; this.LON = 28; this.R = 2.4; this.NB = 30; this.ROOM = [14, 14, -5, 12];
    const v = [], f = [];
    for (let i = 0; i <= this.LAT; i++) { const ph = i / this.LAT * Math.PI; for (let j = 0; j < this.LON; j++) { const lm = j / this.LON * TAU; v.push([this.R * Math.sin(ph) * Math.cos(lm), this.R * Math.sin(ph) * Math.sin(lm), this.R * Math.cos(ph)]); } }
    for (let i = 0; i < this.LAT; i++) for (let j = 0; j < this.LON; j++) { const a = i * this.LON + j, b = i * this.LON + (j + 1) % this.LON; f.push([a, b, b + this.LON, a + this.LON]); }
    this.bv = v; this.ball = this.wire(v.length, f, .025); this.bco = new Float32Array(v.length * 3); this.brgba = new Float32Array(v.length * 4);
    this.dirs = [...Array(this.NB)].map(() => { const d = [gauss(), gauss(), -Math.abs(gauss()) * .8 - .1], l = Math.hypot(...d); return d.map((x) => x / l); });
    this.beams = new Buf(this.lines(this.NB, 2, false, .05), this.NB, 2); this.spots = new Buf(this.lines(this.NB, 16, true, .06), this.NB, 16); this.rod = new Buf(this.lines(1, 2, false, .06), 1, 2);
    const n = 28, fv = [], ff = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) fv.push([i - n / 2, j - n / 2]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) ff.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
    this.fv = fv; this.floor = this.wire(fv.length, ff, .02); this.fco = new Float32Array(fv.length * 3); this.frgba = new Float32Array(fv.length * 4);
  }
  update(F, D, now) {
    const L = D.pal.list(now), Rz = rotm('z', TAU * D.B / 8), [hx, hy, z0] = this.ROOM;
    this.bv.forEach((p, i) => { const q = mv(Rz, p); this.bco.set(q, i * 3); put4(this.brgba, i, D.pal.at(.5 + q[2] * .03, now, L), .25 + (Math.random() < .05 + .25 * F.hat_env ? 2.5 : 0)); });
    this.ball.push(this.bco, this.brgba);
    const k = Math.floor(D.B * 2), allOn = D.B - D.rig.dropB < 4;
    this.dirs.forEach((d0, i) => {
      const d = mv(Rz, d0), t = Math.min(Math.abs(hx / (d[0] || 1e-9)), Math.abs(hy / (d[1] || 1e-9)), d[2] < 0 ? z0 / d[2] : 1e9);
      const st = d.map((x) => x * this.R), hit = d.map((x) => x * t), on = allOn || (i * 7 + k * 3) % 5 < 2 + 2 * F.energy ? 1 : 0;
      const bg = on * (.5 + 1.2 * F.kick_env + .4 * F.energy), c = D.pal.at(i / this.NB, now, L);
      this.beams.set(i, 0, st, c, bg); this.beams.set(i, 1, hit, c, bg);
      const ref = Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1]; let n1 = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]; const nl = Math.hypot(...n1); n1 = n1.map((x) => x / nl);
      const n2 = [d[1] * n1[2] - d[2] * n1[1], d[2] * n1[0] - d[0] * n1[2], d[0] * n1[1] - d[1] * n1[0]], sr = .35 + .02 * t;
      for (let j = 0; j < 16; j++) { const a = j / 16 * TAU; this.spots.set(i, j, [0, 1, 2].map((q) => hit[q] + sr * (Math.cos(a) * n1[q] + Math.sin(a) * n2[q])), c, bg * 1.3); }
    });
    this.beams.push(); this.spots.push();
    this.rod.set(0, 0, [0, 0, this.R], [.6, .6, .6], .3); this.rod.set(0, 1, [0, 0, this.ROOM[3]], [.6, .6, .6], .3); this.rod.push();
    this.fv.forEach(([x, y], i) => { this.fco.set([x, y, z0], i * 3); const tile = mod(Math.floor(x) + Math.floor(y) + Math.floor(D.B), 3) === 0; put4(this.frgba, i, D.pal.at(x * .02 + .3, now, L), .08 + .5 * tile * F.kick_env); });
    this.floor.push(this.fco, this.frgba);
    this.stage = { kind: 'orbit', target: [0, 0, -.5], dist: 11, el: [-.05, .3], lens: 22, roll: .3 };
  }
}

export class FerrisWheel extends World {
  static title = 'FERRIS WHEEL'; static flavors = { psy: .9, techno: .7, peak: 1.4 }; static calm = .6;
  constructor(s) {
    super(s); this.R = 9; this.H = 10.5; this.SP = 16; this.NR = 96;
    this.rims = new Buf(this.lines(4, this.NR, true, .14), 4, this.NR); this.spokes = new Buf(this.lines(2 * this.SP, 2, false, .08), 2 * this.SP, 2); this.legs = new Buf(this.lines(6, 2, false, .16), 6, 2);
    const g = new Geo(); for (let i = 0; i < this.SP; i++) { g.begin('cab' + i); g.box([0, 0, -.55], [1, .9, .8]); g.box([0, 0, -1.05], [1.15, 1.05, .12]); }
    Object.assign(this, g.build(this, .03)); this.co = new Float32Array(this.n * 3); this.rgba = new Float32Array(this.n * 4);
    const n = 30, gv = [], gf = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) gv.push([(i - n / 2) * 1.6, (j - n / 2) * 1.6]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) gf.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
    this.gv = gv; this.ground = this.wire(gv.length, gf, .02); this.gco = new Float32Array(gv.length * 3); this.grgba = new Float32Array(gv.length * 4);
  }
  update(F, D, now) {
    const L = D.pal.list(now), rot = TAU * easeStep(D.B) / 128, drop = D.B - D.rig.dropB < 4, H = this.H;
    [[-.8, this.R], [.8, this.R], [-.8, this.R * .25], [.8, this.R * .25]].forEach(([y, r], k) => {
      for (let j = 0; j < this.NR; j++) {
        const th = j / this.NR * TAU + rot, tw = .5 + 1.3 * (Math.sin(th * 24 - D.B * Math.PI) > .6) * (.4 + F.hat_env);
        this.rims.set(k, j, [r * Math.cos(th), y, H + r * Math.sin(th)], D.pal.at(mod(th / TAU * 2, 1), now, L), (k < 2 ? tw : .6) * (drop ? 2 : 1));
      }
    });
    this.rims.push();
    const head = Math.floor(D.B) % this.SP;
    [-.8, .8].forEach((y, s) => { for (let i = 0; i < this.SP; i++) { const a = rot + i / this.SP * TAU, sg = .25 + 2.2 * Math.exp(-mod(head - i, this.SP) / 1.5) * (.4 + F.kick_env) + (drop ? 1.5 : 0), c = D.pal.at(i / this.SP, now, L); this.spokes.set(s * this.SP + i, 0, [0, y, H], c, sg); this.spokes.set(s * this.SP + i, 1, [this.R * Math.cos(a), y, H + this.R * Math.sin(a)], c, sg); } });
    this.spokes.push();
    const legs = [[[-5.5, -2.5, 0], [0, -1.5, H]], [[5.5, -2.5, 0], [0, -1.5, H]], [[-5.5, 2.5, 0], [0, 1.5, H]], [[5.5, 2.5, 0], [0, 1.5, H]], [[-5.5, -2.5, 0], [-5.5, 2.5, 0]], [[5.5, -2.5, 0], [5.5, 2.5, 0]]];
    legs.forEach(([a, b], k) => { this.legs.set(k, 0, a, [.55, .55, .55], .35); this.legs.set(k, 1, b, [.55, .55, .55], .35); }); this.legs.push();
    this.co.set(this.base);
    for (let i = 0; i < this.SP; i++) {
      const a = rot + i / this.SP * TAU, sway = .25 * F.kick_env * Math.sin(D.B * Math.PI + i) + .05 * Math.sin(TAU * D.B / 8 + i), R = rotm('y', sway), pv = [this.R * Math.cos(a), 0, H + this.R * Math.sin(a)];
      const cg = .5 + 1.4 * (i === head) * (.5 + F.kick_env) + (drop ? 1 : 0), c = D.pal.at(i / this.SP, now, L);
      for (const v of this.masks['cab' + i]) { const q = mv(R, [this.base[v * 3], this.base[v * 3 + 1], this.base[v * 3 + 2]]); this.co.set([q[0] + pv[0], q[1] + pv[1], q[2] + pv[2]], v * 3); put4(this.rgba, v, c, cg); }
    }
    this.w.push(this.co, this.rgba);
    this.gv.forEach(([x, y], i) => { const d = Math.hypot(x, y); this.gco.set([x, y, 0], i * 3); put4(this.grgba, i, D.pal.at(d / 50 + .4, now, L), .06 + .6 * Math.exp(-(((d - mod(D.B, 1) * 24) / 1.5) ** 2)) * F.kick_env); });
    this.ground.push(this.gco, this.grgba);
    this.stage = { kind: 'orbit', target: [0, 0, H - 1], dist: 30, el: [.15, .15], lens: 28, roll: .2 };
  }
}

export class Jellyfish extends World {
  static title = 'JELLYFISH'; static flavors = { psy: 1.5, techno: .4, peak: .8 }; static calm = .85;
  constructor(s) {
    super(s); this.J = 3; this.RINGS = 6; this.NB = 40; this.RIBS = 12; this.NRIB = 10; this.TEN = 10; this.NT = 36;
    this.bell = new Buf(this.lines(this.J * this.RINGS, this.NB, true, .07), this.J * this.RINGS, this.NB);
    this.ribs = new Buf(this.lines(this.J * this.RIBS, this.NRIB, false, .05), this.J * this.RIBS, this.NRIB);
    this.tents = new Buf(this.lines(this.J * this.TEN, this.NT, false, .045), this.J * this.TEN, this.NT);
    this.base = [[-4, 0, 0], [3.8, 1.5, 2], [.5, -2.5, -2]]; this.size = [3, 2.4, 2]; this.off = [0, .67, 1.33]; this.lift = [0, 0, 0];
  }
  bellPt(j, phi, lam, c, ctr) { const r = this.size[j] * Math.sin(phi) * (1 - c * Math.sin(phi)), z = this.size[j] * Math.cos(phi) * .8 * (1 + .3 * c); return [ctr[0] + r * Math.cos(lam), ctr[1] + r * Math.sin(lam), ctr[2] + z]; }
  update(F, D, now) {
    const L = D.pal.list(now);
    for (let j = 0; j < this.J; j++) {
      const pulse = Math.exp(-mod(D.B + this.off[j], 2) / .4) * (.5 + .5 * F.energy) + .2 * F.kick_env, c = .28 * pulse;
      this.lift[j] += pulse * .02;
      const ctr = [this.base[j][0] + Math.sin(TAU * D.B / 64 + this.off[j] * 2) * 1.5, this.base[j][1] + Math.cos(TAU * D.B / 48 + this.off[j]) * 1.2, this.base[j][2] + 2.5 * Math.sin(this.lift[j] * .4)];
      const col = D.pal.at(j * .33 + .1, now, L), col2 = D.pal.at(j * .33 + .3, now, L);
      for (let i = 0; i < this.RINGS; i++) { const ph = .2 + 1.55 * i / (this.RINGS - 1), g = .6 + 2.2 * pulse * (i === this.RINGS - 1) + .4 * pulse; for (let q = 0; q < this.NB; q++) this.bell.set(j * this.RINGS + i, q, this.bellPt(j, ph, q / this.NB * TAU + .1 * i, c, ctr), col, g); }
      for (let k = 0; k < this.RIBS; k++) for (let q = 0; q < this.NRIB; q++) this.ribs.set(j * this.RIBS + k, q, this.bellPt(j, 1.75 * q / (this.NRIB - 1), k / this.RIBS * TAU, c, ctr), col2, .35 + .8 * pulse);
      for (let k = 0; k < this.TEN; k++) {
        const a = k / this.TEN * TAU, root = this.bellPt(j, 1.7, a, c, ctr), Ln = this.size[j] * (3 + .6 * Math.sin(k * 1.7)), tc = col2.map((x, q) => x * .7 + col[q] * .3);
        for (let q = 0; q < this.NT; q++) {
          const s = q / (this.NT - 1), wave = Math.sin(s * 5 - TAU * D.B / 4 + k + j) * s * (.5 + .8 * F.bass), curl = Math.cos(s * 3 - TAU * D.B / 8 + k) * s * .4;
          const p = [root[0] + Math.cos(a) * (wave + .3 * s) - Math.sin(a) * curl, root[1] + Math.sin(a) * (wave + .3 * s) + Math.cos(a) * curl, root[2] - s * Ln * (1 - .25 * pulse)];
          this.tents.set(j * this.TEN + k, q, p, tc, (1 - s) ** 1.2 * (.7 + .6 * pulse) + 1.6 * F.hat_env * (Math.abs(s - mod(D.B * 2, 1)) < .06));
        }
      }
    }
    this.bell.push(); this.ribs.push(); this.tents.push();
    this.stage = { kind: 'orbit', target: [0, 0, -2.5], dist: 21, el: [.1, .3], lens: 24, roll: .4 };
  }
}

export const DESIGNS2 = [Helix, Tesseract, Attractor, Ribbons, Orb, Ripples, Gyro, Crystals];
export const OBJECTS = [DJDecks, SoundSystem, DiscoBall, FerrisWheel, Jellyfish];
