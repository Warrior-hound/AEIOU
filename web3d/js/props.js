// AEIOU 3D (web) - party props: high-quality solid neon models (assets/props.glb, exported from Blender) with
// realistic rigid-body physics (port of blender/prop_physics.py): capsule shapes, mass + inertia tensors, impulse
// contacts with friction at the contact point, air drag / wind, leaf plate aerodynamics, rocket thrust + fins,
// Verlet hose rope, leaf flex. 1 unit = 10 cm, real gravity, TIME_SCALE slightly slowed.
import * as THREE from 'three';
import { TAU, clamp, mod, rand, choice, gauss, add, sub, scl, dot, cross, len, norm, mmul, mT, mv, minv, rotm, randomRotation, integrateRot, col } from './util.js';
import { World } from './worlds.js';
import { solidMaterial, TubeMesh, Polylines, neonFloor, GLOW } from './gfx.js';

const G = 98, TIME_SCALE = .75, FLOOR_E = .6, FLOOR_MU = .55;
// kind: [model scale, collision radius (unused), hue, ember tip z (model units) or null]
export const PROP_TYPES = {
  cigarette: [1.6, .7, .05, .65], cigar: [1.5, .8, .1, .86], vape: [1.5, .65, .6, null], bottle: [1.3, 1.1, .45, null],
  shot: [1.6, .5, .3, null], hookah: [1.2, 1.2, .75, null], joint: [1.7, .7, .33, .72], leaf: [1.5, .8, .36, null],
  edible: [1.4, .6, .15, null], rocket: [1.5, .7, .9, -.62], firecracker: [1.6, .45, 0, .55], canister: [1.6, .45, .55, null],
};
const ring = (n, rad, z, r, dm = 1) => [...Array(n).keys()].map((k) => { const p = [rad * Math.cos(k / n * TAU), rad * Math.sin(k / n * TAU), z]; return [p, p, r, dm]; });
const sph = (p, r, dm = 1) => [p, p, r, dm];
const PHYS = {
  cigarette: { caps: [[[0, 0, -.55], [0, 0, .545], .07, 1]], dens: .35, e: .3, mu: .5, drag: .02 },
  cigar: { caps: [[[0, 0, -.74], [0, 0, .74], .165, 1]], dens: .5, e: .3, mu: .5, drag: .008 },
  vape: { caps: [[[0, 0, -.4], [0, 0, .5], .085, 1]], dens: 1.2, e: .4, mu: .35, drag: .004 },
  bottle: { caps: [[[0, 0, -.64], [0, 0, -.1], .46, 1.4], [[0, 0, .4], [0, 0, 1.08], .145, .6], ...ring(3, .33, -1.0, .1, 1.4)], dens: 1, e: .4, mu: .3, drag: .0012 },
  shot: { caps: [[[0, 0, -.1], [0, 0, .12], .25, 1], ...ring(3, .16, -.25, .08)], dens: 1.4, e: .4, mu: .3, drag: .003 },
  hookah: { caps: [[[0, 0, -.9], [0, 0, -.78], .55, 1.3], [[0, 0, -.3], [0, 0, .55], .09, 1], [[0, 0, .7], [0, 0, .95], .19, 1], ...ring(3, .38, -1.14, .11, 1.3), ...ring(4, .36, .6, .06)], dens: 1, e: .35, mu: .4, drag: .0015 },
  joint: { caps: [[[0, 0, -.66], [0, 0, .62], .1, 1]], dens: .3, e: .25, mu: .55, drag: .02 },
  leaf: { caps: [sph([0, .55, 0], .2), sph([.4, .42, 0], .14), sph([-.4, .42, 0], .14), sph([0, .15, 0], .12), sph([0, -.25, 0], .05)], dens: .06, e: .05, mu: .8, plate: true },
  edible: { caps: [[[-.32, -.3, 0], [.32, -.3, 0], .15, 1], [[-.32, .3, 0], [.32, .3, 0], .15, 1]], dens: .7, e: .15, mu: .7, drag: .004 },
  rocket: { caps: [[[0, 0, -.48], [0, 0, .66], .12, 1], [[.15, 0, -1.5], [.15, 0, -.35], .025, 1.5]], dens: .5, e: .3, mu: .4, drag: .006 },
  firecracker: { caps: [[[0, 0, -.27], [0, 0, .27], .09, 1]], dens: .6, e: .3, mu: .5, drag: .008 },
  canister: { caps: [[[0, 0, -.32], [0, 0, .4], .13, 1]], dens: 2.5, e: .5, mu: .3, drag: .0008 },
};

function segClosest(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-12 && e <= 1e-12) return [p1, p2];
  if (a <= 1e-12) { s = 0; t = clamp(f / e); }
  else {
    const c = dot(d1, r);
    if (e <= 1e-12) { t = 0; s = clamp(-c / a); }
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-12 ? clamp((b * f - c * e) / den) : 0; t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  return [add(p1, scl(d1, s)), add(p2, scl(d2, t))];
}

// ------------------------------------------------------------------------------------------------ prop set
export class PropSet {
  constructor(group, geos, kinds, scale = 1) {
    this.kinds = kinds; this.n = kinds.length; this.scale = scale;
    this.pos = []; this.vel = []; this.w = []; this.R = []; this.flash = []; this.com = []; this.hue = []; this.obs = []; this.hots = []; this.tip = [];
    kinds.forEach((k) => {
      const [sc, , hue, tip] = PROP_TYPES[k];
      const geo = k === 'leaf' ? geos[k].clone() : geos[k];
      const m = new THREE.Mesh(geo, solidMaterial()); m.matrixAutoUpdate = false; m.frustumCulled = false; group.add(m);
      let h = null;
      if (geos[k + '_hot']) { h = new THREE.Mesh(geos[k + '_hot'], solidMaterial()); h.matrixAutoUpdate = false; h.frustumCulled = false; group.add(h); }
      this.obs.push(m); this.hots.push(h); this.hue.push(hue); this.tip.push(tip == null ? null : [0, 0, tip * sc * scale]);
      this.pos.push([0, 0, 0]); this.vel.push([0, 0, 0]); this.w.push([0, 0, 0]); this.R.push(randomRotation()); this.flash.push(0); this.com.push([0, 0, 0]);
    });
    this._m = new THREE.Matrix4();
  }
  tips() { const out = []; this.tip.forEach((t, i) => { if (t) out.push(add(mv(this.R[i], sub(t, this.com[i])), this.pos[i])); }); return out; }
  push(D, F, now, extra = null) {
    const base = (.6 + .5 * F.energy) * D.master, hotk = .7 + .9 * F.kick_env, L = D.pal.list(now), s = this.scale;
    for (let i = 0; i < this.n; i++) {
      const R = this.R[i], t = sub(this.pos[i], mv(R, this.com[i]));
      this._m.set(R[0] * s, R[1] * s, R[2] * s, t[0], R[3] * s, R[4] * s, R[5] * s, t[1], R[6] * s, R[7] * s, R[8] * s, t[2], 0, 0, 0, 1);
      const g = base * (1 + 2.5 * this.flash[i]) * (extra ? extra[i] : 1), c = D.pal.at(this.hue[i], now, L);
      const o = this.obs[i]; o.matrix.copy(this._m); o.matrixWorldNeedsUpdate = true; o.material.uniforms.uObj.value.set(c[0], c[1], c[2], g);
      const h = this.hots[i]; if (h) { h.matrix.copy(this._m); h.matrixWorldNeedsUpdate = true; h.material.uniforms.uObj.value.set(c[0], c[1], c[2], g * hotk); }
      this.flash[i] *= .9;
    }
  }
}

// ------------------------------------------------------------------------------------------------ rope (Verlet)
class Rope {
  constructor(group, n, length, radius, rgba, stiff = .5) {
    this.n = n; this.seg = length / (n - 1); this.r = radius; this.rgba = rgba; this.stiff = stiff; this.x = null; this.p = null;
    this.tube = new TubeMesh(group, n, 10);
  }
  reset(A, d) { this.x = [...Array(this.n).keys()].map((k) => add(A, scl(d, this.seg * k))); this.p = this.x.map((q) => q.slice()); }
  step(dt, A, d, g, floor = null, sphere = null, drag = 1.5) {
    if (!this.x || len(sub(this.x[0], A)) > 5) this.reset(A, d);
    const k = Math.exp(-drag * dt);
    for (let i = 0; i < this.n; i++) { const x = this.x[i], v = scl(sub(x, this.p[i]), k); this.p[i] = x.slice(); this.x[i] = [x[0] + v[0], x[1] + v[1], x[2] + v[2] - g * dt * dt]; }
    for (let it = 0; it < 14; it++) {
      this.x[0] = A.slice(); this.x[1] = add(A, scl(d, this.seg));
      for (let i = 0; i < this.n - 1; i++) {
        const dl = sub(this.x[i + 1], this.x[i]), L = len(dl) || 1e-9, c = scl(dl, (L - this.seg) / L * .5);
        this.x[i] = add(this.x[i], c); this.x[i + 1] = sub(this.x[i + 1], c);
      }
      for (let i = 0; i < this.n - 2; i++) {
        const d2 = sub(this.x[i + 2], this.x[i]), L2 = len(d2) || 1e-9, m = Math.min(L2 - 2 * this.seg * .96, 0);
        if (m < 0) { const c = scl(d2, m / L2 * .5 * this.stiff); this.x[i] = add(this.x[i], c); this.x[i + 2] = sub(this.x[i + 2], c); }
      }
      for (const q of this.x) {
        if (floor !== null && q[2] < floor + this.r) q[2] = floor + this.r;
        if (sphere !== null) { const l = len(q); if (l > sphere) { q[0] *= sphere / l; q[1] *= sphere / l; q[2] *= sphere / l; } }
      }
    }
    this.x[0] = A.slice(); this.x[1] = add(A, scl(d, this.seg));
    let tot = 0; for (let i = 0; i < this.n - 1; i++) tot += len(sub(this.x[i + 1], this.x[i]));
    if (tot > 1.6 * this.seg * (this.n - 1)) this.reset(A, d);
  }
  draw(c, g) { this.tube.push(this.x, this.r, [this.rgba[0], this.rgba[1], this.rgba[2], this.rgba[3]], [c[0], c[1], c[2], g]); }
}

// ------------------------------------------------------------------------------------------------ rigid bodies
export class Bodies {
  constructor(ps, group, geos) {
    this.ps = ps; const n = ps.n;
    this.active = new Array(n).fill(true); this.contact = new Array(n).fill(0); this.rest = new Array(n).fill(0);
    this.caps = []; this.m = []; this.Ib = []; this.Ibi = []; this.rad = []; this.e = []; this.mu = []; this.drag = []; this.buoy = []; this.plate = []; this.area = [];
    ps.kinds.forEach((k, i) => {
      const P = PHYS[k], sc = PROP_TYPES[k][0] * ps.scale;
      const caps = P.caps.map(([a, b, r, dm]) => [scl(a, sc), scl(b, sc), r * sc, dm]);
      const ms = caps.map(([a, b, r, dm]) => P.dens * dm * (Math.PI * r * r * len(sub(b, a)) + 4 / 3 * Math.PI * r ** 3));
      const M = ms.reduce((x, y) => x + y, 0);
      let com = [0, 0, 0]; caps.forEach(([a, b], j) => { com = add(com, scl(scl(add(a, b), .5), ms[j] / M)); });
      let I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      caps.forEach(([a, b, r], j) => {
        const m_ = ms[j], L = len(sub(b, a)), Lc = L + 1.5 * r; let Il;
        if (L > 1e-6) { const u = norm(sub(b, a)), Ia = .5 * m_ * r * r, It = m_ * (3 * r * r + Lc * Lc) / 12; Il = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((q) => (q % 4 === 0 ? It : 0) + (Ia - It) * u[Math.floor(q / 3)] * u[q % 3]); }
        else Il = [.4 * m_ * r * r, 0, 0, 0, .4 * m_ * r * r, 0, 0, 0, .4 * m_ * r * r];
        const dv = sub(scl(add(a, b), .5), com), dd = dot(dv, dv);
        I = I.map((x, q) => x + Il[q] + m_ * ((q % 4 === 0 ? dd : 0) - dv[Math.floor(q / 3)] * dv[q % 3]));
      });
      ps.com[i] = com;
      this.caps.push(caps.map(([a, b, r]) => [sub(a, com), sub(b, com), r]));
      this.m.push(M); this.Ib.push(I); this.Ibi.push(minv(I));
      this.rad.push(Math.max(...caps.map(([a, b, r]) => Math.max(len(sub(a, com)), len(sub(b, com))) + r)));
      this.e.push(P.e); this.mu.push(P.mu); this.drag.push(P.drag ?? .01); this.buoy.push(P.buoy ?? 0); this.plate.push(!!P.plate);
      this.area.push(caps.reduce((s, [a, b, r]) => s + 2 * r * (len(sub(b, a)) + 2 * r), 0));
    });
    this.im = this.m.map((x) => 1 / x); this.onCrash = null; this.t = 0;
    // soft parts: hookah hose rope + mouthpiece, leaf flex
    this.ropes = []; this.leaves = [];
    ps.kinds.forEach((k, i) => {
      const sc = PROP_TYPES[k][0] * ps.scale;
      if (k === 'hookah') {
        const rp = new Rope(group, 26, 1.75 * sc, .036 * sc, [1, .78, .5, 1], .6);
        const mouth = new THREE.Mesh(geos.mouthpiece, solidMaterial()); mouth.matrixAutoUpdate = false; mouth.frustumCulled = false; group.add(mouth);
        rp.mouth = mouth;
        this.ropes.push([i, rp, sub(scl([.07, 0, .25], sc), ps.com[i]), norm([1, 0, -.15])]);
      }
      if (k === 'leaf') { const g = ps.obs[i].geometry; this.leaves.push([i, Float32Array.from(g.attributes.position.array), g, PROP_TYPES[k][0]]); }
    });
  }
  Iwi(i) { const R = this.ps.R[i]; return mmul(mmul(R, this.Ibi[i]), mT(R)); }
  worldCaps(i) { const R = this.ps.R[i], p = this.ps.pos[i]; return this.caps[i].map(([a, b, r]) => [add(mv(R, a), p), add(mv(R, b), p), r]); }
  impulse(i, J, point = null) {
    const ps = this.ps; ps.vel[i] = add(ps.vel[i], scl(J, this.im[i]));
    if (point) ps.w[i] = add(ps.w[i], mv(this.Iwi(i), cross(sub(point, ps.pos[i]), J)));
  }
  lowestPoint(i) { let best = null; for (const [A, B, r] of this.worldCaps(i)) for (const P of [A, B]) { const q = [P[0], P[1], P[2] - r]; if (!best || q[2] < best[2]) best = q; } return best; }
  resolve(i, j, pt, n, pen, e, mu) {
    const ps = this.ps, ri = sub(pt, ps.pos[i]), Ii = this._Iwi[i];
    let vi = add(ps.vel[i], cross(ps.w[i], ri)), rj = null, Ij = null, vj = [0, 0, 0], imj = 0;
    if (j >= 0) { rj = sub(pt, ps.pos[j]); Ij = this._Iwi[j]; vj = add(ps.vel[j], cross(ps.w[j], rj)); imj = this.im[j]; }
    const imi = this.im[i], corr = Math.max(pen - .005, 0) * .5 / (imi + imj);
    ps.pos[i] = add(ps.pos[i], scl(n, corr * imi)); if (j >= 0) ps.pos[j] = sub(ps.pos[j], scl(n, corr * imj));
    const vn = dot(sub(vi, vj), n);
    if (vn >= 0) return 0;
    const ee = -vn > 3 ? e : 0;
    let k = imi + dot(n, cross(mv(Ii, cross(ri, n)), ri)); if (j >= 0) k += imj + dot(n, cross(mv(Ij, cross(rj, n)), rj));
    const jn = -(1 + ee) * vn / k, Jn = scl(n, jn);
    ps.vel[i] = add(ps.vel[i], scl(Jn, imi)); ps.w[i] = add(ps.w[i], mv(Ii, cross(ri, Jn)));
    if (j >= 0) { ps.vel[j] = sub(ps.vel[j], scl(Jn, imj)); ps.w[j] = sub(ps.w[j], mv(Ij, cross(rj, Jn))); }
    vi = add(ps.vel[i], cross(ps.w[i], ri)); vj = j >= 0 ? add(ps.vel[j], cross(ps.w[j], rj)) : [0, 0, 0];
    const vr = sub(vi, vj), vt = sub(vr, scl(n, dot(vr, n))), vtl = len(vt);
    if (vtl > 1e-6) {
      const t = scl(vt, 1 / vtl);
      let kt = imi + dot(t, cross(mv(Ii, cross(ri, t)), ri)); if (j >= 0) kt += imj + dot(t, cross(mv(Ij, cross(rj, t)), rj));
      const jt = Math.min(vtl / kt, mu * jn), Jt = scl(t, -jt);
      ps.vel[i] = add(ps.vel[i], scl(Jt, imi)); ps.w[i] = add(ps.w[i], mv(Ii, cross(ri, Jt)));
      if (j >= 0) { ps.vel[j] = sub(ps.vel[j], scl(Jt, imj)); ps.w[j] = sub(ps.w[j], mv(Ij, cross(rj, Jt))); }
    }
    return -vn;
  }
  contacts(floor, walls, sphere) {
    const ps = this.ps, act = [...Array(ps.n).keys()].filter((i) => this.active[i]);
    this.contact.fill(0);
    const WC = {}; for (const i of act) WC[i] = this.worldCaps(i);
    for (const i of act) for (const [A, B, r] of WC[i]) for (const P of [A, B]) {
      if (floor !== null && P[2] - r < floor) { this.contact[i] = 1; this.resolve(i, -1, [P[0], P[1], floor], [0, 0, 1], floor + r - P[2], Math.sqrt(this.e[i] * FLOOR_E), Math.sqrt(this.mu[i] * FLOOR_MU)); }
      if (walls !== null) for (const ax of [0, 1]) for (const sg of [-1, 1]) {
        const d = sg * P[ax] + r - walls;
        if (d > 0) { const nrm = [0, 0, 0]; nrm[ax] = -sg; const q = P.slice(); q[ax] = sg * walls; this.resolve(i, -1, q, nrm, d, .5 * this.e[i], .3); }
      }
      if (sphere !== null) { const L = len(P); if (L + r > sphere && L > 1e-6) { const u = scl(P, 1 / L); this.resolve(i, -1, scl(u, sphere), scl(u, -1), L + r - sphere, .8 * this.e[i] + .1, .2); } }
    }
    for (let a = 0; a < act.length; a++) for (let b = a + 1; b < act.length; b++) {
      const i = act[a], j = act[b];
      if (len(sub(ps.pos[i], ps.pos[j])) >= this.rad[i] + this.rad[j]) continue;
      for (const [A1, B1, r1] of WC[i]) for (const [A2, B2, r2] of WC[j]) {
        const [p, q] = segClosest(A1, B1, A2, B2), d = sub(p, q), dist = len(d);
        if (dist < r1 + r2 && dist > 1e-9) {
          const nrm = scl(d, 1 / dist), pt = add(q, scl(nrm, r2));
          const v = this.resolve(i, j, pt, nrm, r1 + r2 - dist, Math.sqrt(this.e[i] * this.e[j]), Math.sqrt(this.mu[i] * this.mu[j]));
          if (v > 25 && this.onCrash) { ps.flash[i] = ps.flash[j] = 1; this.onCrash(pt, v, ps.hue[i]); }
        }
      }
    }
  }
  step(dt, { g = G, wind = null, floor = null, walls = null, sphere = null, forces = null, hz = 180 } = {}) {
    const ps = this.ps, T = dt * TIME_SCALE, nSub = Math.max(1, Math.ceil(T * hz)), h = T / nSub;
    for (let s = 0; s < nSub; s++) {
      this.t += h;
      this._Iwi = ps.R.map((_, i) => this.Iwi(i));
      const fx = forces ? forces(h) : null;
      for (let i = 0; i < ps.n; i++) {
        if (!this.active[i]) { ps.vel[i] = [0, 0, 0]; ps.w[i] = [0, 0, 0]; continue; }
        const W = wind ? wind(ps.pos[i], this.t) : [0, 0, 0], vr = sub(ps.vel[i], W), sp = len(vr);
        let acc = [0, 0, -g * (1 - this.buoy[i])];
        acc = sub(acc, scl(vr, this.drag[i] * sp));
        if (this.plate[i]) {
          const nrm = col(ps.R[i], 2), vn = dot(vr, nrm), Fp = sub(scl(nrm, -.7 * vn * Math.abs(vn)), scl(vr, .02 * sp));
          acc = add(acc, Fp);
          const vt = sub(vr, scl(nrm, vn)), vtl = len(vt);
          if (vtl > 1e-6) { const cp = scl(vt, .25 * this.rad[i] / vtl); ps.w[i] = add(ps.w[i], scl(mv(this._Iwi[i], cross(cp, scl(Fp, this.m[i]))), h)); }
          ps.w[i] = scl(ps.w[i], Math.exp(-2.5 * h));
        }
        if (fx) { acc = add(acc, fx[0][i]); ps.w[i] = add(ps.w[i], scl(fx[1][i], h)); }
        ps.vel[i] = add(ps.vel[i], scl(acc, h));
        ps.w[i] = scl(ps.w[i], Math.exp(-.08 * h) * (this.contact[i] ? Math.exp(-1.2 * h) : 1));
        const vl = len(ps.vel[i]); if (vl > 400) ps.vel[i] = scl(ps.vel[i], 400 / vl);
        ps.pos[i] = add(ps.pos[i], scl(ps.vel[i], h));
        // carry angular momentum through the rotation (stable tumbling / precession)
        const R = ps.R[i], Lw = mv(mmul(mmul(R, this.Ib[i]), mT(R)), ps.w[i]);
        ps.R[i] = integrateRot(R, ps.w[i], h);
        this._Iwi[i] = this.Iwi(i); ps.w[i] = mv(this._Iwi[i], Lw);
        const wl = len(ps.w[i]); if (wl > 60) ps.w[i] = scl(ps.w[i], 60 / wl);
      }
      this.contacts(floor, walls, sphere);
    }
    for (let i = 0; i < ps.n; i++) { const sp = len(ps.vel[i]) + len(ps.w[i]) * .3; this.rest[i] = sp < 1.5 && this.contact[i] ? this.rest[i] + dt : 0; }
    return T;
  }
  soft(T, D, F, now, { g = G, floor = null, sphere = null, wind = null } = {}) {
    const ps = this.ps, L = D.pal.list(now);
    for (const [i, rp, la, ld] of this.ropes) {
      if (!this.active[i]) { rp.x = null; continue; }
      const R = ps.R[i], A = add(mv(R, la), ps.pos[i]), d = mv(R, ld);
      rp.step(T / 2, A, d, g, floor, sphere); rp.step(T / 2, A, d, g, floor, sphere);
      const c = D.pal.at(ps.hue[i] + .2, now, L), gg = (.6 + .5 * F.energy) * D.master;
      rp.draw(c, gg);
      const tip = rp.x[rp.n - 1]; const z = norm(sub(tip, rp.x[rp.n - 3])); let x = cross(z, [0, 0, 1]); x = len(x) > 1e-6 ? norm(x) : [1, 0, 0]; const y = cross(z, x);
      rp.mouth.matrix.set(x[0], y[0], z[0], tip[0], x[1], y[1], z[1], tip[1], x[2], y[2], z[2], tip[2], 0, 0, 0, 1); rp.mouth.matrixWorldNeedsUpdate = true;
      rp.mouth.material.uniforms.uObj.value.set(c[0], c[1], c[2], gg);
    }
    for (const [i, base, geo] of this.leaves) {
      const W = wind ? wind(ps.pos[i], this.t) : [0, 0, 0], vr = sub(ps.vel[i], W), nrm = col(ps.R[i], 2), vn = dot(vr, nrm), vs = len(vr);
      const sc = PROP_TYPES.leaf[0], P = geo.attributes.position.array, load = clamp(vn / 10, -1, 1);
      for (let k = 0; k < base.length; k += 3) {
        const x = base[k], y = base[k + 1], rho = Math.hypot(x, y + .05 * sc) / sc, phi = Math.atan2(x, y + 1e-6);
        const curl = -load * .38 * rho * rho * sc;
        const flut = (.05 + .14 * Math.min(vs / 20, 1) + .05 * F.bass) * sc * rho ** 1.5 * Math.sin(9 * rho - 13 * this.t + 3 * phi);
        const cup = -.06 * sc * Math.abs(Math.sin(phi * 3.5)) * rho;
        P[k] = x; P[k + 1] = y; P[k + 2] = base[k + 2] + curl + flut + cup;
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    }
  }
  blast(at, strength, radius = 12, spin = 1) {
    const ps = this.ps;
    for (let i = 0; i < ps.n; i++) {
      if (!this.active[i]) continue;
      const d = sub(ps.pos[i], at), L = len(d) + 1e-6, J = scl(d, strength * this.area[i] / (1 + (L / radius) ** 2) / L);
      this.impulse(i, J, add(ps.pos[i], scl([gauss(), gauss(), gauss()], .35 * this.rad[i] * spin)));
      ps.flash[i] = Math.max(ps.flash[i], .6);
    }
  }
}

// ------------------------------------------------------------------------------------------------ sparks + trails
class Sparks {
  constructor(group, K, gravity = 9, drag = 1.2) {
    this.K = K; this.l = new Polylines(group, K, 2, false, .05); this.g = gravity; this.drag = drag; this.floor = null; this.i = 0;
    this.p = new Float32Array(K * 3); this.v = new Float32Array(K * 3); this.life = new Float32Array(K); this.l0 = new Float32Array(K).fill(1); this.hue = new Float32Array(K);
    this.P = new Float32Array(K * 6); this.C = new Float32Array(K * 8);
  }
  burst(at, n, speed, hue, life = 1.2, sphere = true, up = 0) {
    for (let k = 0; k < n; k++) {
      let d = norm([gauss(), gauss(), gauss()]); if (!sphere) d[2] = Math.abs(d[2]);
      const s = speed * (.6 + .4 * Math.random()), i = this.i;
      this.p.set(at, i * 3); this.v.set([d[0] * s, d[1] * s, d[2] * s + up], i * 3);
      this.life[i] = this.l0[i] = life * (.7 + .6 * Math.random()); this.hue[i] = hue + Math.random() * .08; this.i = (i + 1) % this.K;
    }
  }
  step(dt) {
    const k = Math.exp(-this.drag * dt);
    for (let i = 0; i < this.K; i++) {
      if (this.life[i] <= 0) continue;
      this.v[i * 3 + 2] -= this.g * dt; for (let a = 0; a < 3; a++) { this.v[i * 3 + a] *= k; this.p[i * 3 + a] += this.v[i * 3 + a] * dt; }
      if (this.floor !== null && this.p[i * 3 + 2] < this.floor) { this.p[i * 3 + 2] = this.floor; this.v[i * 3 + 2] *= -.25; this.v[i * 3] *= .5; this.v[i * 3 + 1] *= .5; this.life[i] *= .6; }
      this.life[i] -= dt;
    }
  }
  push(D, now) {
    const L = D.pal.list(now);
    for (let i = 0; i < this.K; i++) {
      const kk = clamp(this.life[i] / this.l0[i]), g = kk ** 1.5 * 3, c = D.pal.at(this.hue[i], now, L);
      for (let a = 0; a < 3; a++) { this.P[i * 6 + a] = this.p[i * 3 + a] - this.v[i * 3 + a] * .045; this.P[i * 6 + 3 + a] = this.p[i * 3 + a]; }
      this.C.set([c[0], c[1], c[2], g, c[0], c[1], c[2], g], i * 8);
    }
    this.l.push(this.P, this.C);
  }
}

class Trails {
  constructor(group, K, N = 22) { this.K = K; this.N = N; this.l = K ? new Polylines(group, K, N, false, .05) : null; this.h = null; this.P = new Float32Array(K * N * 3); this.C = new Float32Array(K * N * 4); }
  push(D, now, pts, glow = 1, hue = .08, rad = .03, master = 1) {
    if (!this.K || pts.length !== this.K) return;
    if (!this.h) this.h = pts.map((p) => [...Array(this.N)].map(() => p.slice()));
    const L = D.pal.list(now);
    for (let k = 0; k < this.K; k++) {
      if (len(sub(this.h[k][this.N - 1], pts[k])) > 6) this.h[k] = [...Array(this.N)].map(() => pts[k].slice());
      this.h[k].shift(); this.h[k].push(pts[k].slice());
      for (let i = 0; i < this.N; i++) {
        const s = i / (this.N - 1), o = k * this.N + i;
        this.P.set(this.h[k][i], o * 3); const c = D.pal.at(hue + s * .1, now, L); this.C.set([c[0], c[1], c[2], s * s * glow], o * 4);
      }
    }
    this.l.w.master = master; this.l.push(this.P, this.C, rad * 1.6);
  }
}

// ------------------------------------------------------------------------------------------------ prop worlds
const RAIN_CAST = ['bottle', 'bottle', 'shot', 'shot', 'cigarette', 'cigar', 'joint', 'vape', 'hookah', 'edible', 'leaf'];
const ZEROG_CAST = ['bottle', 'hookah', 'joint', 'cigarette', 'vape', 'leaf', 'canister'];

class PropWorld extends World {
  tickDt(now) { const dt = this._tp == null ? 0 : clamp(now - this._tp, 0, .1); this._tp = now; return dt; }
  dropped(D) { if (this._sd !== D.rig.dropB) { this._sd = D.rig.dropB; return D.B - D.rig.dropB < 1; } return false; }
  beatEdge(D, key = '_lb') { const b = Math.floor(D.B), r = this[key] !== b; this[key] = b; return r; }
  kickOnBeat(D, F) {
    if (this.beatEdge(D, '_kb')) this._kbArm = D.B;
    if (this._kbArm != null && F.kick_env > .5) { this._kbArm = null; return true; }
    if (this._kbArm != null && D.B - this._kbArm > .25) this._kbArm = null;
    return false;
  }
  setMaster(m) { super.setMaster(m); }
  floorGlow(D, F, now, fl, ring = 14, tiles = false) {
    const L = D.pal.list(now), rgba = new Float32Array(fl.n * 4);
    for (let k = 0; k < fl.n; k++) {
      const x = fl.v[k * 3], y = fl.v[k * 3 + 1], d = Math.hypot(x, y);
      const tile = tiles && mod(Math.floor(x / 2) + Math.floor(y / 2) + Math.floor(D.B), 2) === 0;
      const c = D.pal.at(d / 30 + .6, now, L);
      rgba.set([c[0], c[1], c[2], (tiles ? .1 : .08) + (tiles ? .7 * F.kick_env * tile : 0) + .4 * Math.exp(-(((d - mod(D.B, 1) * ring) / 1.2) ** 2)) * F.kick_env], k * 4);
    }
    fl.w.push(fl.v, rgba);
  }
}

export class PartyRain extends PropWorld {
  static title = 'PARTY RAIN'; static flavors = { psy: 1, techno: 1.1, peak: 1.5 }; static calm = .35;
  constructor(s, geos) {
    super(s); this.HALF = 6.5;
    this.ps = new PropSet(this.group, geos, RAIN_CAST, 1.35); this.body = new Bodies(this.ps, this.group, geos);
    this.sparks = new Sparks(this.group, 160, 40, 2); this.sparks.floor = 0; this.wires.push(this.sparks.l.w);
    this.body.onCrash = (at, v, hue) => this.sparks.burst(at, Math.min(14, Math.floor(v / 5)), Math.min(v * .12, 9), hue, .5);
    const ms = this.body.m.map((m, i) => m / this.body.area[i]).sort((a, b) => a - b); this.k = ms[Math.floor(ms.length / 2)];
    this.trails = new Trails(this.group, RAIN_CAST.filter((k) => PROP_TYPES[k][3] != null).length);
    this.floor = neonFloor(this.group, 16, 1); this.wires.push(this.floor.w); this._build = 0;
    for (let i = 0; i < this.ps.n; i++) this.respawn(i, rand(3, 22));
    this.wind = (P) => {
      const b = this._build; if (b <= 0) return [0, 0, 0];
      const r = Math.hypot(P[0], P[1]) + .5, sp = b * 70 * Math.min(1, r / 2.5);
      return [-P[1] / r * sp - P[0] / r * b * 12, P[0] / r * sp - P[1] / r * b * 12, b * 55 * Math.exp(-r / 5)];
    };
  }
  respawn(i, z = null) { const ps = this.ps; ps.pos[i] = [rand(-4, 4), rand(-4, 4), z ?? rand(14, 20)]; ps.vel[i] = [rand(-3, 3), rand(-3, 3), rand(-10, 0)]; ps.R[i] = randomRotation(); ps.w[i] = [gauss() * 3, gauss() * 3, gauss() * 3]; }
  update(F, D, now) {
    const dt = this.tickDt(now), ps = this.ps, B = this.body;
    this._build = F.state === 'build' ? F.build : 0;
    if (this.kickOnBeat(D, F)) for (let i = 0; i < ps.n; i++) if (B.contact[i]) { const lp = B.lowestPoint(i); B.impulse(i, scl([rand(-.15, .15), rand(-.15, .15), 1], B.m[i] * (10 + 12 * F.energy)), lp); }
    if (this.dropped(D)) { B.blast([0, 0, .3], 38 * this.k, 8); this.sparks.burst([0, 0, .5], 60, 14, .1, 1.2); }
    const T = B.step(dt, { wind: this.wind, floor: 0, walls: this.HALF });
    B.soft(T, D, F, now, { floor: 0, wind: this.wind });
    for (let i = 0; i < ps.n; i++) if (B.rest[i] > 3 && Math.random() < dt * .35) { this.respawn(i); B.rest[i] = 0; }
    this.sparks.step(T); ps.push(D, F, now); this.sparks.push(D, now);
    this.trails.push(D, now, ps.tips(), .9 + F.hat_env, .05, .03, D.master);
    this.floorGlow(D, F, now, this.floor, 14, true);
    this.stage = { kind: 'orbit', target: [0, 0, 3], dist: 19, el: [.3, .18], lens: 28, roll: .25 };
  }
}

export class ZeroG extends PropWorld {
  static title = 'ZERO G'; static flavors = { psy: 1.3, techno: .8, peak: 1.2 }; static calm = .55;
  constructor(s, geos) {
    super(s); this.SHELL = 5.5;
    this.ps = new PropSet(this.group, geos, ZEROG_CAST, 1.4); this.body = new Bodies(this.ps, this.group, geos);
    this.sparks = new Sparks(this.group, 160, 0, 1.5); this.wires.push(this.sparks.l.w);
    this.body.onCrash = (at, v, hue) => this.sparks.burst(at, Math.min(12, Math.floor(v / 4)), Math.min(v * .12, 8), hue, .5);
    const ms = this.body.m.map((m, i) => m / this.body.area[i]).sort((a, b) => a - b); this.k = ms[Math.floor(ms.length / 2)];
    this.trails = new Trails(this.group, ZEROG_CAST.filter((k) => PROP_TYPES[k][3] != null).length, 28);
    const ps = this.ps;
    for (let i = 0; i < ps.n; i++) { ps.pos[i] = scl(norm([gauss(), gauss(), gauss()]), rand(1.5, 3.5)); ps.vel[i] = [gauss() * 1.5, gauss() * 1.5, gauss() * 1.5]; ps.w[i] = [gauss() * 1.2, gauss() * 1.2, gauss() * 1.2]; }
    this._swirl = 0; this.wind = (P, t) => [-P[1] * this._swirl, P[0] * this._swirl, .3 * Math.sin(P[0] + t) * this._swirl];
  }
  update(F, D, now) {
    const dt = this.tickDt(now), ps = this.ps, B = this.body, build = F.state === 'build' ? F.build : 0;
    this._swirl = .6 + 2.5 * F.bass;
    if (this.kickOnBeat(D, F)) for (let i = 0; i < ps.n; i++) B.impulse(i, scl(norm(ps.pos[i]), this.k * B.area[i] * (2 + 3 * F.energy)));
    if (F.snare_env > .8 && D.B - (this._ls ?? -9) > 1) { this._ls = D.B; const i = Math.floor(Math.random() * ps.n), [A] = B.worldCaps(i)[0]; B.impulse(i, scl(norm([gauss(), gauss(), gauss()]), B.m[i] * 6), A); ps.flash[i] = 1; }
    if (this.dropped(D)) { B.blast([0, 0, 0], 30 * this.k, 6); this.sparks.burst([0, 0, 0], 70, 12, .5, 1.3); }
    const shell = this.SHELL * (1 - .45 * build);
    const T = B.step(dt, { g: 0, wind: this.wind, sphere: shell });
    B.soft(T, D, F, now, { g: 0, sphere: shell, wind: this.wind });
    this.sparks.step(T); ps.push(D, F, now); this.sparks.push(D, now);
    this.trails.push(D, now, ps.tips(), .8 + F.hat_env, .55, .03, D.master);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.25, .45], lens: 28, roll: .4 };
  }
}

export class Fireworks extends PropWorld {
  static title = 'FIREWORKS'; static flavors = { psy: 1, techno: .7, peak: 1.6 }; static calm = .4;
  constructor(s, geos) {
    super(s); this.NR = 6; this.NF = 3; this.MAX = 3; this.THRUST = 150; this.CENTER = [0, 0, 8]; this.PARK = [0, 0, -500];
    const kinds = [...Array(this.NR).fill('rocket'), ...Array(this.NF).fill('firecracker')];
    this.ps = new PropSet(this.group, geos, kinds, 1.3); this.body = new Bodies(this.ps, this.group, geos);
    const ms = this.body.m.map((m, i) => m / this.body.area[i]).sort((a, b) => a - b); this.k = ms[Math.floor(ms.length / 2)];
    this.sparks = new Sparks(this.group, 300, 12, 1.2); this.sparks.floor = 0; this.wires.push(this.sparks.l.w);
    this.trails = new Trails(this.group, this.NR + this.NF, 26);
    this.floor = neonFloor(this.group, 14, 1); this.wires.push(this.floor.w);
    this.fuse = new Array(this.NR).fill(0); this.spin = new Array(this.NR).fill(0); this.cant = new Array(this.NR).fill(0);
    kinds.forEach((k, i) => { if (k === 'rocket') { this.ps.pos[i] = this.PARK.slice(); this.body.active[i] = false; } else { this.ps.pos[i] = [(i - this.NR - 1) * 3, 1.5, 1]; this.ps.R[i] = rotm('x', Math.PI / 2); } });
    this.forces = (h) => {
      const ps = this.ps, fa = ps.pos.map(() => [0, 0, 0]), ta = ps.pos.map(() => [0, 0, 0]);
      for (let i = 0; i < this.NR; i++) {
        if (!this.body.active[i]) continue;
        const R = ps.R[i], ax = col(R, 2), td = norm(add(ax, scl(col(R, 0), this.cant[i])));
        fa[i] = scl(td, this.THRUST);
        const v = ps.vel[i], sp = len(v); if (sp > 1e-3) ta[i] = add(ta[i], scl(cross(ax, scl(v, 1 / sp)), 6 * sp));
        const w = ps.w[i], wa = scl(ax, dot(w, ax));
        ta[i] = add(ta[i], sub(scl(sub(scl(ax, this.spin[i]), wa), 6), scl(sub(w, wa), 4)));
      }
      return [fa, ta];
    };
  }
  launch(i, F) {
    const ps = this.ps, u = norm([gauss(), gauss(), gauss()]), sc = rand(.8, 1.1);
    const start = [this.CENTER[0] + u[0] * 16 * sc, this.CENTER[1] + u[1] * 12 * sc, Math.max(.8, this.CENTER[2] + u[2] * 9 * sc)];
    const target = [this.CENTER[0] + gauss() * 6, this.CENTER[1] + gauss() * 4, this.CENTER[2] + gauss() * 5];
    let d = norm(sub(target, start)); d = norm([d[0] + gauss() * .15, d[1] + gauss() * .15, d[2] + gauss() * .15 + .25]);
    let x = Math.abs(d[2]) < .95 ? cross([0, 0, 1], d) : cross([1, 0, 0], d); x = norm(x); const y = cross(d, x);
    ps.R[i] = [x[0], y[0], d[0], x[1], y[1], d[1], x[2], y[2], d[2]];
    ps.pos[i] = start; ps.vel[i] = scl(d, rand(18, 26)); ps.w[i] = [0, 0, 0];
    this.fuse[i] = rand(1, 1.7); this.cant[i] = choice([0, 0, 0, .3]); this.spin[i] = this.cant[i] ? rand(10, 16) : rand(-3, 3);
    this.body.active[i] = true;
  }
  burst(i, F, big = false) {
    const ps = this.ps;
    this.sparks.burst(ps.pos[i].slice(), big ? 60 : F.energy > .6 ? 45 : 32, (big ? 11 : 8) + 3 * F.energy, Math.random(), 2);
    ps.pos[i] = this.PARK.slice(); ps.vel[i] = [0, 0, 0]; ps.w[i] = [0, 0, 0]; this.body.active[i] = false;
  }
  update(F, D, now) {
    const dt = this.tickDt(now), ps = this.ps, B = this.body;
    const kick = this.kickOnBeat(D, F), down = this.beatEdge(D, '_db') && Math.floor(D.B) % 4 === 0;
    const nGo = kick ? (F.energy > .7 ? 2 : 1) : down ? 1 : 0;
    for (let k = 0; k < nGo; k++) {
      const wait = [...Array(this.NR).keys()].filter((i) => !B.active[i]), flying = this.NR - wait.length;
      if (wait.length && flying < this.MAX) this.launch(choice(wait), F);
    }
    if (this.dropped(D)) {
      for (let i = 0; i < this.NR; i++) if (B.active[i]) this.burst(i, F, true);
      for (let i = 0; i < this.MAX; i++) this.launch(i, F);
      B.blast([0, 1.5, 0], 30 * this.k, 6);
    }
    if (F.snare_env > .8 && D.B - (this._ls ?? -9) > 1) {
      this._ls = D.B; const i = this.NR + Math.floor(Math.random() * this.NF), at = ps.pos[i].slice();
      this.sparks.burst(at, 22, 7, .02, .5, false);
      for (let j = this.NR; j < ps.n; j++) { const d = sub(ps.pos[j], at), L = len(d) + .3; if (L < 6) B.impulse(j, scl(add(scl(d, 1 / L), [0, 0, .8]), this.k * B.area[j] * 25 / (1 + L * L)), add(ps.pos[j], scl([gauss(), gauss(), gauss()], .3 * B.rad[j]))); }
      ps.flash[i] = 1;
    }
    const T = B.step(dt, { floor: 0, forces: this.forces });
    for (let i = 0; i < this.NR; i++) { this.fuse[i] -= T; if (B.active[i] && (this.fuse[i] <= 0 || B.contact[i] || len(sub(ps.pos[i], this.CENTER)) > 40)) this.burst(i, F); }
    B.soft(T, D, F, now, { floor: 0 });
    this.sparks.step(T);
    const boost = ps.kinds.map((k, i) => (i < this.NR ? (B.active[i] ? 2 : 0) : 1));
    ps.push(D, F, now, boost); this.sparks.push(D, now);
    this.trails.push(D, now, ps.tips(), 1.6, .08, .05, D.master);
    this.floorGlow(D, F, now, this.floor, 12, false);
    this.stage = { kind: 'orbit', target: [0, 0, 7], dist: 30, el: [.1, .1], lens: 24, roll: .15 };
  }
}
export const PROP_WORLDS = [PartyRain, ZeroG, Fireworks];
