// AEIOU 3D (web) - the ENCLOSURE: one huge patterned shell that contains every world; the camera never leaves it.
// Same design as blender/enclosure.py.
// Shape: the 3D SUPERFORMULA (Gielis): r(theta, phi) = sf(theta; m1, n1, n2, n3) * sf(phi; m2, ...), normalised, then
// R * (FLOOR + (1 - FLOOR) * r)  -> spheres, urchins, cubes, flowers, stars, crowns, gems, gears, lanterns, domes.
// The radius never drops below FLOOR * R, and the camera is kept within 80 % of the smallest radius.
// Music: new inner world / every 8 bars / drop -> morphs to a new shape (drop: fast)    energy -> sharper spikes
//        bass -> breathes   kick -> a ring rolls pole to pole each beat   spectrum -> latitude bands ripple + glow
//        build -> rows twist into spirals   hats -> sparkle   beat clock -> slow turn + tilt   (+ the pressure waves)
import { TAU, clamp, smooth, choice } from './util.js';
import { World } from './worlds.js';
import { SPEC_N } from './music.js';

export const ENCL_SHAPES = [   // [m1, n1, n2, n3,  m2, n1, n2, n3]
  [0, 1, 1, 1, 0, 1, 1, 1], [5, .3, .3, .3, 5, .3, .3, .3], [4, 10, 10, 10, 4, 10, 10, 10], [6, 1, 1, 1, 3, 1, 1, 1],
  [7, .2, 1.7, 1.7, 7, .2, 1.7, 1.7], [8, .5, .5, 8, 3, .5, .5, 8], [3, 4.5, 10, 10, 6, 3, 3, 3], [12, 15, 20, 3, 2, 1, 1, 1],
  [2, 1, 1, 1, 8, .6, 1, 1], [9, 2, 3, 3, 4, 1, 4, 4],
];
const sf = (a, m, n1, n2, n3) => {
  const t = m * a / 4, v = Math.abs(Math.cos(t)) ** n2 + Math.abs(Math.sin(t)) ** n3;
  return Math.max(v, 1e-9) ** (-1 / Math.max(n1, 1e-3));
};

export class Enclosure extends World {
  static title = 'ENCLOSURE';
  constructor(scene) {
    super(scene);
    this.R = 70; this.FLOOR = .55; this.NU = 96; this.NV = 48;
    const nu = this.NU, nv = this.NV, faces = [];
    this.th = Float32Array.from({ length: nu }, (_, i) => -Math.PI + i / nu * TAU);
    this.ph = Float32Array.from({ length: nv }, (_, j) => -Math.PI / 2 + .03 + j / (nv - 1) * (Math.PI - .06));
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) faces.push([j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i]);
    this.w = this.wire(nu * nv, faces, .1);
    this.co = new Float32Array(nu * nv * 3); this.rgba = new Float32Array(nu * nv * 4);
    this.rA = new Float32Array(nu * nv); this.rB = new Float32Array(nu * nv);
    this.shape = ENCL_SHAPES[0]; this.prev = ENCL_SHAPES[0]; this.mB = -99; this.mLen = 8;
    this.world = null; this.lastDrop = null; this.lastBar = 0; this.center = null;
    this.Es = .5; this.bass = 0; this.spec = new Float32Array(SPEC_N); this.twist = 0; this.rmin = this.R * this.FLOOR;
    this.spark = new Float32Array(nu * nv).map(() => Math.random());
    this.on = true; this.group.visible = true; this.isEnclosure = true;
  }
  show(on) { this.on = on; this.group.visible = on; }
  morph(B, beats = 8, shape = null) {
    const k = clamp((B - this.mB) / this.mLen);
    this.prev = k >= .5 ? this.shape : this.prev;                    // interrupted morph: start from the nearer shape
    this.shape = shape || choice(ENCL_SHAPES.filter((s) => s !== this.shape)); this.mB = B; this.mLen = beats;
  }
  _radius(p, sharp, out) {
    const [m1, a1, a2, a3, m2, b1, b2, b3] = p, nu = this.NU, nv = this.NV;
    const r1 = new Float32Array(nu), r2 = new Float32Array(nv);
    for (let i = 0; i < nu; i++) r1[i] = sf(this.th[i], m1, a1 * sharp, a2 * sharp, a3 * sharp);
    for (let j = 0; j < nv; j++) r2[j] = sf(this.ph[j], m2, b1 * sharp, b2 * sharp, b3 * sharp);
    let mx = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const v = r1[i] * r2[j]; out[j * nu + i] = v; if (v > mx) mx = v; }
    for (let k = 0; k < out.length; k++) out[k] /= mx + 1e-9;
  }
  update(F, D, now) {
    const B = D.B || 0, dt = D.dt || 1 / 60, nu = this.NU, nv = this.NV;
    // when to change shape: a new inner world, a drop, every 8 bars
    if (D.cur !== this.world) { this.world = D.cur; this.morph(B, 8); }
    if (this.lastDrop === null) this.lastDrop = D.CH.lastDropB;
    if (D.CH.lastDropB !== this.lastDrop) { this.lastDrop = D.CH.lastDropB; this.morph(B, 2); }
    if (F.bar_count - this.lastBar >= 8 && F.bar_beat === 0) { this.lastBar = F.bar_count; this.morph(B, 8); }
    if (F.bar_count < this.lastBar) this.lastBar = F.bar_count;
    // smoothed music
    const k = 1 - Math.exp(-dt / .6);
    this.Es += (F.energy - this.Es) * k; this.bass += (F.bass - this.bass) * (1 - Math.exp(-dt / .15));
    const ks = 1 - Math.exp(-dt / .12); for (let i = 0; i < SPEC_N; i++) this.spec[i] += (F.spectrum[i] - this.spec[i]) * ks;
    this.twist += ((F.state === 'build' ? .6 * F.build : 0) + .15 * this.Es - this.twist) * k;
    // shape: blend the two radius fields (seamless for any symmetry)
    const sharp = 1.25 - .6 * this.Es, kM = smooth(clamp((B - this.mB) / this.mLen));
    this._radius(this.shape, sharp, this.rB);
    if (kM < 1) { this._radius(this.prev, sharp, this.rA); for (let q = 0; q < this.rB.length; q++) this.rB[q] = this.rA[q] * (1 - kM) + this.rB[q] * kM; }
    // follow the inner world's centre
    const st = D.cur.stage || {}, c = st.target || st.pos || [0, 0, 0];
    if (!this.center) this.center = [...c];
    const kc = 1 - Math.exp(-dt / 1.5); for (let i = 0; i < 3; i++) this.center[i] += (c[i] - this.center[i]) * kc;
    const [cx, cy, cz] = this.center, L = D.pal.list(now);
    const ringPh = -Math.PI / 2 + Math.PI * (((B % 1) + 1) % 1), rot = TAU * B / 64, tilt = .25 * Math.sin(TAU * B / 128);
    const ct = Math.cos(tilt), stt = Math.sin(tilt), Eg = .04 + .07 * this.Es, hat = F.hat_env;
    if (hat > .7) for (let q = 0; q < this.spark.length; q++) this.spark[q] = Math.random();
    let rmin = Infinity;
    for (let j = 0; j < nv; j++) {
      const ph = this.ph[j], lat = Math.abs(ph) / (Math.PI / 2), band = this.spec[Math.min(SPEC_N - 1, Math.floor(lat * (SPEC_N - 1)))];
      const ring = Math.exp(-(((ph - ringPh) / .12) ** 2)) * F.kick_env, cp = Math.cos(ph), sp = Math.sin(ph);
      const col = D.pal.at(lat * .5 + now * .02 + .25, now, L), rowG = (j % 4 === 0 ? .35 : 0);
      for (let i = 0; i < nu; i++) {
        const q = j * nu + i;
        let rr = (this.FLOOR + (1 - this.FLOOR) * this.rB[q]) * (1 + .06 * this.bass) * (1 + .05 * band) * (1 - .05 * ring);
        if (rr < this.FLOOR * .97) rr = this.FLOOR * .97;
        const Rk = this.R * rr; if (Rk < rmin) rmin = Rk;
        const th = this.th[i] + this.twist * ph * 3 + rot;
        const x = Rk * cp * Math.cos(th), y0 = Rk * cp * Math.sin(th), z0 = Rk * sp;
        this.co[q * 3] = cx + x; this.co[q * 3 + 1] = cy + y0 * ct - z0 * stt; this.co[q * 3 + 2] = cz + y0 * stt + z0 * ct;
        const grid = .5 + (i % 8 === 0 ? .5 : 0) + rowG;
        const g = Eg * grid + 1.1 * ring + .3 * band * (.4 + this.Es) + (this.spark[q] > 1 - .03 * hat ? 1.2 : 0);
        this.rgba[q * 4] = col[0]; this.rgba[q * 4 + 1] = col[1]; this.rgba[q * 4 + 2] = col[2]; this.rgba[q * 4 + 3] = g;
      }
    }
    this.rmin = rmin;
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [cx, cy, cz], dist: 20, el: [.3, .2], lens: 20, roll: .3 };
  }
  // keep a camera well inside the smallest radius
  contain(cam) {
    if (!this.on || !this.center) return;
    const p = cam.position, dx = p.x - this.center[0], dy = p.y - this.center[1], dz = p.z - this.center[2];
    const n = Math.hypot(dx, dy, dz), lim = .8 * this.rmin;
    if (n > lim) { const s = lim / n; p.set(this.center[0] + dx * s, this.center[1] + dy * s, this.center[2] + dz * s); }
  }
}
