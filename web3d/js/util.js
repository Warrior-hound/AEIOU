// AEIOU 3D (web) - small math + palette helpers. World space is Z-up (like the Blender version).
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const smooth = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
export const mod = (a, n) => ((a % n) + n) % n;

// ---- 3-vectors as plain arrays
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- 3x3 matrices, row-major flat arrays of 9
export const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const mmul = (a, b) => {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r;
};
export const mT = (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
export const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const rotm = (axis, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  if (axis === 'x') return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 'y') return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
export const minv = (m) => {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C || 1e-12;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
};
export function randomRotation() {
  let q = [gauss(), gauss(), gauss(), gauss()]; const l = Math.hypot(...q); q = q.map((x) => x / l);
  const [a, b, c, d] = q;
  return [a * a + b * b - c * c - d * d, 2 * (b * c - a * d), 2 * (b * d + a * c),
    2 * (b * c + a * d), a * a - b * b + c * c - d * d, 2 * (c * d - a * b),
    2 * (b * d - a * c), 2 * (c * d + a * b), a * a - b * b - c * c + d * d];
}
// rotate by angular velocity w (world) over h (Rodrigues), then re-orthonormalise
export function integrateRot(R, w, h) {
  const th = len(w) * h;
  if (th < 1e-12) return R;
  const k = norm(w), K = [0, -k[2], k[1], k[2], 0, -k[0], -k[1], k[0], 0];
  const K2 = mmul(K, K), s = Math.sin(th), c = 1 - Math.cos(th);
  const dR = [1, 0, 0, 0, 1, 0, 0, 0, 1].map((v, i) => v + s * K[i] + c * K2[i]);
  const r = mmul(dR, R);
  let x = norm([r[0], r[3], r[6]]); let y = [r[1], r[4], r[7]];
  const dxy = dot(x, y); y = norm(sub(y, scl(x, dxy))); const z = cross(x, y);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
export const col = (R, j) => [R[j], R[3 + j], R[6 + j]];

// ---- palettes (crisp neon on black, same as the Blender show)
export const PALETTES = {
  psy: [[[.55, .1, 1], [.1, 1, .45], [1, .2, .8], [.2, .55, 1]], [[1, .45, .05], [.75, .1, 1], [.1, .9, 1], [1, .1, .4]], [[.2, 1, .2], [.9, .1, 1], [1, .9, .1], [.1, .4, 1]]],
  techno: [[[1, 1, 1], [1, .04, .04], [1, 1, 1], [.6, .05, .05]], [[.7, .9, 1], [1, 1, 1], [.2, .5, 1], [.9, .95, 1]], [[1, 1, 1], [1, .5, .05], [1, 1, 1], [.4, .4, .45]]],
  peak: [[[1, .1, .5], [.1, .8, 1], [1, .85, .1], [.5, .1, 1]], [[.1, 1, .7], [1, .2, .2], [.3, .3, 1], [1, 1, 1]], [[1, .3, 0], [1, 0, .7], [0, .7, 1], [1, 1, 1]]],
};
export class Palette {
  constructor() { this.cur = PALETTES.psy[0]; this.prev = this.cur; this.t0 = -99; }
  set(flavor, now, idx) {                          // idx: a chosen palette of the flavor (SMART), else a random one
    const L = PALETTES[flavor] || PALETTES.peak;
    this.prev = this.list(now); this.cur = idx !== undefined && L[idx] ? L[idx] : choice(L); this.t0 = now;
    this.flavor = flavor; this.idx = L.indexOf(this.cur);
  }
  list(now) { const k = smooth((now - this.t0) / 1.5); return this.prev.map((a, i) => mix(a, this.cur[i], k)); }
  at(x, now, L) {
    const cl = L || this.list(now); const n = cl.length;
    x = mod(x, 1) * n; const i = Math.floor(x); const f = smooth(x - i);
    return mix(cl[i % n], cl[(i + 1) % n], f);
  }
}
