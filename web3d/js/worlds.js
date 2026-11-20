// AEIOU 3D (web) - neon worlds (ported from blender/aeiou3d.py + worlds_more.py). Z-up world space.
import * as THREE from 'three';
import { TAU, clamp, smooth, mod, rotm, mmul, mv } from './util.js';
import { WireMesh, Polylines } from './gfx.js';
import { SPEC_N } from './music.js';

export class World {
  static flavors = { psy: 1, techno: 1, peak: 1 };
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false;
    this.variant = 0; this.seed = Math.random() * 100; this.stage = null; this.wires = []; this._px = null; this._acc = 0;
    this.pz = { on: false, c: [0, 0, 0], R: 6, Rm: 0, D: 42, gain: 0, suck: 0, twist: 0, glow: 0, hist: null, idx: 0 };   // set by the director
  }
  get flavors() { return this.constructor.flavors; }
  get calm() { return this.constructor.calm; }
  get name() { return this.constructor.title; }
  wire(n, faces, width) { const w = new WireMesh(this.group, n, faces, width); w.pz = this.pz; this.wires.push(w); return w; }
  lines(K, N, closed, width) { const l = new Polylines(this.group, K, N, closed, width); l.w.pz = this.pz; this.wires.push(l.w); return l; }
  show(on) { this.group.visible = on; }
  vary() { this.variant++; this.seed = Math.random() * 100; }
  setMaster(m) { for (const w of this.wires) w.master = m; }
  advance(x, speed) { let d = this._px === null ? 0 : x - this._px; if (Math.abs(d) > 4) d = 0; this._px = x; this._acc += d * speed; return this._acc; }
}
const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };

// ------------------------------------------------------------------------------------------------ classic
export class Tunnel extends World {
  static title = 'TUNNEL'; static flavors = { psy: 1.2, techno: 1, peak: 1.5 }; static calm = .2;
  constructor(s) {
    super(s); this.N = 44; this.S = 8; this.GAP = 2.2; this.R = 3.2;
    const faces = []; for (let i = 0; i < this.N; i++) faces.push([...Array(this.S).keys()].map((j) => i * this.S + j));
    this.w = this.wire(this.N * this.S, faces, .05);
    this.co = new Float32Array(this.N * this.S * 3); this.rgba = new Float32Array(this.N * this.S * 4);
  }
  update(F, D, now) {
    const { N, S, GAP, R } = this, L = D.pal.list(now), B = D.B;
    const beats = Math.floor(B) + smooth(mod(B, 1)) * .8 + mod(B, 1) * .2;
    const travel = this.advance(beats, GAP * (1 + .5 * F.energy));
    const twist = (this.variant % 2 ? .25 : .08) * Math.sin(now * .3 + this.seed);
    let bendRef = [0, 0];
    for (let i = 0; i < N; i++) {
      const z = -mod(i * GAP - travel, N * GAP), depth = -z / (N * GAP);
      const ang = -z * twist + now * .15 * (this.variant % 3 ? 1 : -1);
      const squash = 1 + .25 * Math.sin(-z * .35 + now * 1.3) * F.bass;
      const rad = R * (1 + .12 * F.bass * Math.exp(-depth * 3)) * squash;
      const d15 = depth ** 1.5, bx = Math.sin(-z * .07 + now * .4) * 2 * d15, by = Math.cos(-z * .05 + now * .3) * 1.2 * d15;
      if (i === Math.floor(N / 3)) bendRef = [bx, by];
      const c = Math.cos(ang), s = Math.sin(ang);
      const pulse = Math.exp(-(((depth - F.beat_phase * .9) / .05) ** 2)) * (.4 + F.kick_env);
      const g = (1 - depth) ** 1.6 * (.35 + .8 * F.energy) + 2.2 * pulse + .6 * F.hat_env * (i % 2);
      const colr = D.pal.at(depth * .8 + now * .05, now, L);
      for (let j = 0; j < S; j++) {
        const a = j / S * TAU + TAU / S / 2, ux = Math.cos(a), uy = Math.sin(a), o = i * S + j;
        this.co[o * 3] = (ux * c - uy * s) * rad + bx;
        this.co[o * 3 + 1] = (ux * s + uy * c) * rad * (this.variant % 4 === 3 ? .75 : 1) + by;
        this.co[o * 3 + 2] = z; put4(this.rgba, o, colr, g);
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'fly', pos: [0, 0, 1.5], look: [bendRef[0] * .5, bendRef[1] * .5, -30], sway: [.7, .5, 0], lens: 18, roll: 1, up: [0, 1, 0] };
  }
}

export class Mandala extends World {
  static title = 'MANDALA'; static flavors = { psy: 1.6, techno: .3, peak: .8 }; static calm = .85;
  constructor(s) {
    super(s); this.L = [[8, 1.2], [12, 2.3], [16, 3.5], [24, 4.8], [32, 6.3]]; this.P = 14;
    this.petal = [...Array(this.P).keys()].map((i) => { const t = i / this.P * TAU; return [Math.sin(t) * .5 * Math.abs(Math.cos(t / 2)) ** .5, (1 - Math.cos(t)) / 2]; });
    this.meta = []; const faces = [];
    for (let li = 0; li < this.L.length; li++) { const [cnt, r] = this.L[li]; for (let k = 0; k < cnt; k++) { faces.push([...Array(this.P).keys()].map((j) => this.meta.length * this.P + j)); this.meta.push([li, k, cnt, r]); } }
    const n = this.meta.length * this.P; this.w = this.wire(n, faces, .035); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
  }
  update(F, D, now) {
    const bands = [F.sub, F.bass, F.lowmid, F.mid, F.high], L = D.pal.list(now);
    this.meta.forEach(([li, k, cnt, r], m) => {
      const lb = bands[li];
      const spin = (li % 2 === 0 ? 1 : -1) * now * (.08 + .04 * li);
      const a = k / cnt * TAU + spin + smooth(F.beat_phase) * (TAU / cnt) * .5 * (li % 2) * F.energy;
      const length = r * (.55 + .25 * lb + .15 * F.kick_env * (li === 0)) * (this.variant % 2 ? 1 : .8);
      const width = (.9 + .4 * Math.sin(now * .5 + li)) * (1 + .3 * F.snare_env);
      const ca = Math.cos(a), sa = Math.sin(a);
      const g = (.5 + .9 * lb) * (.6 + .6 * F.energy) + 1.5 * F.kick_env * (li === F.beat_count % 5);
      const colr = D.pal.at(li / 5 + k / cnt * (this.variant % 2 ? .25 : 0) + now * .02, now, L);
      for (let j = 0; j < this.P; j++) {
        const [qx, qy] = this.petal[j], px = qx * width * length * .6, py = qy * length + (r - length) * .5 + .3, o = m * this.P + j;
        this.co[o * 3] = px * ca - py * sa; this.co[o * 3 + 1] = px * sa + py * ca;
        this.co[o * 3 + 2] = li * -.35 + Math.sin(now * .7 + li) * .3 * F.bass + (this.variant % 3 === 2 ? -Math.abs(qy - .5) * .6 : 0);
        put4(this.rgba, o, colr, g);
      }
    });
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, -.6], dist: 13, el: [.95, .4], lens: 30, roll: .6 };
  }
}

const CUBE_V = []; for (const z of [0, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) CUBE_V.push([x, y, z]);
const CUBE_F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];

export class CubeField extends World {
  static title = 'CUBEFIELD'; static flavors = { psy: .5, techno: 1.3, peak: 1.5 }; static calm = .3;
  constructor(s) {
    super(s); this.G = 18; this.STEP = 1.5; this.cells = []; const faces = [];
    for (let ix = 0; ix < this.G; ix++) for (let iy = 0; iy < this.G; iy++) { const b = this.cells.length * 8; CUBE_F.forEach((f) => faces.push(f.map((i) => b + i))); this.cells.push([ix - (this.G - 1) / 2, iy - (this.G - 1) / 2]); }
    const n = this.cells.length * 8; this.w = this.wire(n, faces, .03); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
    this.dmax = Math.max(...this.cells.map(([x, y]) => Math.hypot(x, y)));
  }
  update(F, D, now) {
    const L = D.pal.list(now), size = .42 + .1 * F.bass;
    this.cells.forEach(([cx, cy], c) => {
      const d = Math.hypot(cx, cy), bin = clamp(Math.floor(d / this.dmax * (SPEC_N - 1)), 0, SPEC_N - 1);
      const ripple = Math.exp(-(((d - F.beat_phase * 14) / 1.2) ** 2)) * F.kick_env;
      const noise = .5 + .5 * Math.sin(cx * .7 + now * .8 + this.seed) * Math.cos(cy * .6 - now * .6);
      let h = .15 + F.spectrum[bin] * 3.5 * (.5 + .5 * noise) + ripple * 2.5 + F.build * 2 * noise;
      if (this.variant % 2 && mod(cx + cy, 2) === 0) h += F.snare_env * 1.5;
      const g = .12 + h * .12 + ripple * 1.2 + (Math.random() > .93 ? .5 * F.hat_env : 0);
      const colr = D.pal.at(d / 14 + h * .05 + now * .03, now, L);
      for (let k = 0; k < 8; k++) {
        const v = CUBE_V[k], o = c * 8 + k;
        this.co[o * 3] = cx * this.STEP + v[0] * size; this.co[o * 3 + 1] = cy * this.STEP + v[1] * size; this.co[o * 3 + 2] = v[2] * h;
        put4(this.rgba, o, colr, g);
      }
    });
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 1], dist: 16, el: [.25, .15], lens: 24, roll: .15 };
  }
}

export class Polyhedra extends World {
  static title = 'POLYHEDRA'; static flavors = { psy: 1.3, techno: .9, peak: 1.1 }; static calm = .55;
  constructor(s) {
    super(s);
    const phi = (1 + Math.sqrt(5)) / 2;
    let ico = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]];
    const il = Math.hypot(...ico[0]); ico = ico.map((v) => v.map((x) => x / il));
    const icoF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const oct = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const octF = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]];
    const cub = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cub.push([x, y, z].map((q) => q / Math.sqrt(3)));
    const cubF = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
    this.base = []; this.info = []; const faces = []; this.fcen = [];
    [[oct, octF, 1.3], [ico, icoF, 2.6], [cub, cubF, 4.6], [ico, icoF, 7.0]].forEach(([V, Fs, R], shell) => {
      for (const f of Fs) {
        const b = this.base.length; const fi = faces.length; let c = [0, 0, 0];
        for (const vi of f) { const p = V[vi].map((x) => x * R); this.base.push(p); this.info.push([shell, fi]); c = c.map((x, k) => x + p[k] / f.length); }
        faces.push(f.map((_, k) => b + k)); this.fcen.push(c);
      }
    });
    const n = this.base.length; this.w = this.wire(n, faces, .04); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4); this.shatter = 0;
  }
  update(F, D, now) {
    if (this.seenDrop !== D.rig.dropB) { this.seenDrop = D.rig.dropB; if (D.B - D.rig.dropB < 1) this.shatter = 1; }
    this.shatter *= .965;
    const L = D.pal.list(now), rots = [];
    for (let s = 0; s < 4; s++) { const sp = (s % 2 ? 1 : -1) * (.2 + .12 * s); rots.push(mmul(rotm('z', now * sp * .4), mmul(rotm('y', now * sp), rotm('x', now * sp * .7 + s)))); }
    this.base.forEach((p, v) => {
      const [s, face] = this.info[v], fc = this.fcen[face], fl = Math.hypot(...fc) || 1;
      const k = (.15 + .5 * s / 3) * F.kick_env * F.energy + this.shatter * (1.5 + s) * (.5 + .5 * Math.sin(face * 1.7));
      const br = 1 + .1 * F.bass * (s === 1) + .08 * Math.sin(now * .8 + s);
      const q = mv(rots[s], [p[0] * br + fc[0] / fl * k * 1.5, p[1] * br + fc[1] / fl * k * 1.5, p[2] * br + fc[2] / fl * k * 1.5]);
      this.co.set(q, v * 3);
      const g = .5 + .5 * F.energy + 2.5 * k + 1.2 * F.snare_env * (s === F.beat_count % 4);
      put4(this.rgba, v, D.pal.at(s / 4 + now * .03 + (face % 5) * .02 * (this.variant % 2), now, L), g);
    });
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 17, el: [0, .55], lens: 35, roll: .5 };
  }
}

export class Lasers extends World {
  static title = 'LASERS'; static flavors = { psy: .6, techno: 1.6, peak: 1.2 }; static calm = .35;
  constructor(s) {
    super(s); this.NB = 20; this.LEN = 60;
    this.beams = this.lines(this.NB, 2, false, .06);
    const n = 40, v = [], f = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push([(i - n / 2) * 2, (j - n / 2) * 2, 0]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
    this.fv = v; this.floor = this.wire(v.length, f, .025); this.fco = new Float32Array(v.length * 3); this.frgba = new Float32Array(v.length * 4);
    this.P = new Float32Array(this.NB * 6); this.C = new Float32Array(this.NB * 8); this.pattern = 0; this.lastBeat = -1;
  }
  update(F, D, now) {
    if (F.beat_count !== this.lastBeat) { this.lastBeat = F.beat_count; if (F.beat_count % 32 === 0) this.pattern = (this.pattern + 1) % 4; }
    const L = D.pal.list(now), nb = this.NB, bar = F.bar_count + (F.bar_beat + F.beat_phase) / 4, sweep = Math.sin(bar * Math.PI * .5);
    const strobe = .6 + 1.6 * F.kick_env + .6 * F.energy;
    for (let i = 0; i < nb; i++) {
      const u = i / (nb - 1) - .5; let yaw, pitch;
      if (this.pattern === 0) { yaw = u * 1.6 + sweep * .4; pitch = .05 + .1 * Math.cos(u * 6 + now); }
      else if (this.pattern === 1) { yaw = sweep * .8; pitch = u * .5 + .1; }
      else if (this.pattern === 2) { yaw = (i % 2 ? 1 : -1) * (.3 + .6 * Math.abs(sweep)) + u * .3; pitch = .12 + .05 * Math.sin(now * 3 + i); }
      else { const a = i / nb * TAU + now * .8; yaw = Math.cos(a) * .35; pitch = Math.sin(a) * .35 + .1; }
      let d = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch) - .05]; const dl = Math.hypot(...d); d = d.map((x) => x / dl);
      const o = [0, -38, 6];
      this.P.set([...o, o[0] + d[0] * this.LEN, o[1] + d[1] * this.LEN, o[2] + d[2] * this.LEN], i * 6);
      const on = F.state === 'breakdown' ? (i % 4 === F.beat_count % 4 ? 1 : 0) : 1;
      const g = on * strobe * (this.variant % 2 === 0 ? 1.1 : .8), c = D.pal.at(u * .5 + now * .04, now, L);
      put4(this.C, i * 2, c, g); put4(this.C, i * 2 + 1, c, g);
    }
    this.beams.push(this.P, this.C, 2 * (.025 + .02 * F.kick_env) * 1.5);
    this.fv.forEach(([x, y], k) => {
      const dd = Math.hypot(x, y + 20);
      this.fco[k * 3] = x; this.fco[k * 3 + 1] = y; this.fco[k * 3 + 2] = Math.sin(dd * .4 - now * 2) * .25 * F.bass;
      put4(this.frgba, k, D.pal.at(dd / 60 + .5, now, L), .15 + .9 * Math.exp(-(((dd - F.beat_phase * 40) / 2) ** 2)) * F.kick_env);
    });
    this.floor.push(this.fco, this.frgba);
    this.stage = { kind: 'fly', pos: [0, 14, 2.2], look: [0, -30, 6 + 2 * F.build], sway: [6, .8, 3], lens: 22, roll: .3 };
  }
}

export class Terrain extends World {
  static title = 'TERRAIN'; static flavors = { psy: 1, techno: 1.2, peak: .9 }; static calm = .7;
  constructor(s) {
    super(s); this.NX = 56; this.NY = 44; this.S = 1.2;
    const v = [], f = [], nx = this.NX, ny = this.NY;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push([(i - nx / 2) * this.S, j * this.S]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f.push([j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i]);
    this.v = v; this.t = this.wire(v.length, f, .03); this.tco = new Float32Array(v.length * 3); this.trgba = new Float32Array(v.length * 4);
    const sf = []; for (let k = 0; k < 7; k++) sf.push([...Array(48).keys()].map((a) => k * 48 + a));
    this.sun = this.wire(7 * 48, sf, .12); this.sco = new Float32Array(7 * 48 * 3); this.srgba = new Float32Array(7 * 48 * 4);
  }
  update(F, D, now) {
    const L = D.pal.list(now), travel = this.advance(D.B, this.S * (1 + .5 * F.energy));
    this.v.forEach(([x0, y0], k) => {
      const x = x0, y = y0 + travel, valley = 1 - Math.exp(-((x / 7) ** 2));
      let h = (Math.sin(x * .23 + this.seed) * Math.cos(y * .19) * 2.2 + Math.sin(x * .51 + y * .37) * .9 + Math.sin(y * .11 - x * .07) * 1.6) * valley * (1 + .6 * F.bass) + valley * 1.5;
      if (this.variant % 2) h += Math.sin(Math.hypot(x, y0) * .6 - now * 4) * .4 * F.kick_env;
      this.tco[k * 3] = x; this.tco[k * 3 + 1] = y0; this.tco[k * 3 + 2] = h;
      const g = (.25 + .2 * h / 4) * Math.max(0, 1 - y0 / (this.NY * this.S)) ** .5 + 1.4 * Math.exp(-(((y0 - (1 - F.beat_phase) * 30) / 1.2) ** 2)) * F.kick_env;
      put4(this.trgba, k, D.pal.at(h * .08 + y * .004, now, L), g);
    });
    this.t.push(this.tco, this.trgba);
    for (let k = 0; k < 7; k++) {
      const r = (6 + k * 1.2) * (1 + .06 * F.kick_env);
      const sg = (1.6 - k * .15) * (.5 + .7 * F.energy) + 2 * F.kick_env * (k === F.beat_count % 7), c = D.pal.at(.1 + k * .05 + now * .02, now, L);
      for (let a = 0; a < 48; a++) {
        const o = k * 48 + a, x = Math.cos(a / 48 * TAU) * r, z = Math.sin(a / 48 * TAU) * r;
        this.sco[o * 3] = x; this.sco[o * 3 + 1] = this.NY * this.S + 8; this.sco[o * 3 + 2] = z + 5;
        put4(this.srgba, o, c, z < 0 && Math.sin(z * 2.5 + now * 2) < 0 ? 0 : sg);
      }
    }
    this.sun.push(this.sco, this.srgba);
    this.stage = { kind: 'fly', pos: [0, -2, 3.2 - F.build], look: [0, 30, 3.5], sway: [2.5, .6, 0], lens: 22, roll: .4 };
  }
}

export class Spectrum extends World {
  static title = 'SPECTRUM'; static flavors = { psy: .8, techno: 1.2, peak: 1.3 }; static calm = .5;
  constructor(s) {
    super(s); this.R = 3; this.nb = SPEC_N * 2; const f = [];
    for (let i = 0; i < this.R * this.nb; i++) f.push([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3]);
    const n = this.R * this.nb * 4; this.w = this.wire(n, f, .035); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
  }
  update(F, D, now) {
    const L = D.pal.list(now), nb = this.nb, mir = [...F.spectrum, ...[...F.spectrum].reverse()];
    for (let r = 0; r < this.R; r++) {
      const R = 4 + r * 2.6 + 1.5 * F.kick_env * (r === 0), rot = now * (r % 2 ? .1 : -.07) + r, w = TAU / nb * .35, zc = (r - 1) * 1.6 + Math.sin(now * .5 + r) * .4;
      for (let b = 0; b < nb; b++) {
        const a = b / nb * TAU + rot, hgt = .15 + mir[b] * (1.2 + .5 * r) * (1 + .3 * F.energy), lift = hgt * .3 * (this.variant % 2);
        const q = [[Math.cos(a - w) * R, Math.sin(a - w) * R, zc], [Math.cos(a + w) * R, Math.sin(a + w) * R, zc], [Math.cos(a + w) * (R + hgt), Math.sin(a + w) * (R + hgt), zc + lift], [Math.cos(a - w) * (R + hgt), Math.sin(a - w) * (R + hgt), zc + lift]];
        const g = .25 + mir[b] * 1 + .8 * F.snare_env * (r === 1) + .8 * F.hat_env * (r === 2), c = D.pal.at(b / nb + r * .2 + now * .03, now, L);
        for (let k = 0; k < 4; k++) { const o = (r * nb + b) * 4 + k; this.co.set(q[k], o * 3); put4(this.rgba, o, c, g); }
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 22, el: [.65, .4], lens: 28, roll: .6 };
  }
}

// ------------------------------------------------------------------------------------------------ designs
export class Knot extends World {
  static title = 'KNOT'; static flavors = { psy: 1.4, techno: .6, peak: 1 }; static calm = .6;
  constructor(s) { super(s); this.K = 3; this.N = 420; this.l = this.lines(this.K, this.N, true, .09); this.P = new Float32Array(this.K * this.N * 3); this.C = new Float32Array(this.K * this.N * 4); }
  update(F, D, now) {
    const PQ = [[2, 3], [3, 5], [2, 5], [3, 7], [5, 8], [3, 4]], [p, q] = PQ[this.variant % PQ.length], L = D.pal.list(now);
    const M = mmul(rotm('z', TAU * D.B / 32), rotm('x', .5 * Math.sin(TAU * D.B / 64)));
    for (let k = 0; k < this.K; k++) {
      const a = 1.05 * (1 + .25 * F.bass), R = 3.2 + .35 * k, ph = k * TAU / (this.K * p);
      for (let i = 0; i < this.N; i++) {
        const t = i / this.N * TAU, r = R + a * Math.cos(q * t), o = k * this.N + i;
        this.P.set(mv(M, [r * Math.cos(p * t + ph), r * Math.sin(p * t + ph), a * Math.sin(q * t) * (1 + .3 * F.mid)]), o * 3);
        const u = t / TAU, dist = mod(u - mod(D.B, 1), 1);
        const g = .35 + .5 * F.energy + 2.5 * (.3 + F.kick_env) * Math.exp(-dist * 14) + .6 * F.hat_env * (k === 2);
        put4(this.C, o, D.pal.at(u * 2 + k * .17, now, L), g);
      }
    }
    this.l.push(this.P, this.C, .09 * (1 + .6 * F.kick_env));
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 17, el: [1.15, .25], lens: 30, roll: .5 };
  }
}

export class Galaxy extends World {
  static title = 'GALAXY'; static flavors = { psy: 1.3, techno: .5, peak: 1.3 }; static calm = .6;
  constructor(s) {
    super(s); this.M = 700; this.r = []; this.arm = []; this.z = []; this.rnd = [];
    for (let i = 0; i < this.M; i++) { const u = Math.random(); this.r.push(.6 + 11 * u ** 1.4); this.arm.push((i % 3) * TAU / 3 + (Math.random() - .5) * .5 * (1 - u * .5)); this.z.push((Math.random() - .5) * .6 * (1 - this.r[i] / 13)); this.rnd.push(Math.random()); }
    this.l = this.lines(this.M, 2, false, .06); this.P = new Float32Array(this.M * 6); this.C = new Float32Array(this.M * 8);
  }
  update(F, D, now) {
    const L = D.pal.list(now);
    for (let i = 0; i < this.M; i++) {
      const r = this.r[i], th = this.arm[i] + Math.log(r) * (1.6 + .3 * (this.variant % 3)) + TAU * D.B / 32 * 2 / Math.sqrt(r);
      const shock = Math.exp(-(((r - mod(D.B, 1) * 13) / 1.2) ** 2)) * F.kick_env, re = r * (1 + .12 * shock), Ln = (.25 + .6 * F.energy) / re, z = this.z[i] * (1 + F.bass);
      this.P.set([re * Math.cos(th), re * Math.sin(th), z, re * Math.cos(th - Ln), re * Math.sin(th - Ln), z], i * 6);
      const g = .3 + 1.6 * Math.exp(-r / 2) + 2 * shock + 1.2 * F.hat_env * (this.rnd[i] > .9), c = D.pal.at(r / 12 + this.arm[i] / TAU * .3, now, L);
      put4(this.C, i * 2, c, g); put4(this.C, i * 2 + 1, c, g);
    }
    this.l.push(this.P, this.C);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 22, el: [.85, .3], lens: 28, roll: .6 };
  }
}

export const WORLDS = [Tunnel, Mandala, CubeField, Polyhedra, Lasers, Terrain, Spectrum, Knot, Galaxy];
