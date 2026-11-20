// AEIOU 3D - math worlds: DIFFERENTIAL GEOMETRY & COMPLEX ANALYSIS.
// Five surfaces / complex maps computed live every frame; music drives the mathematical parameters.
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };
const lerp = (a, b, k) => a + (b - a) * k;
// quad faces of an A x B grid (index a*B+b); wrapB closes the b direction
function gridFaces(A, B, wrapB = false) {
  const f = [];
  for (let a = 0; a < A - 1; a++) for (let b = 0; b < (wrapB ? B : B - 1); b++) {
    const b1 = (b + 1) % B; f.push([a * B + b, a * B + b1, (a + 1) * B + b1, (a + 1) * B + b]);
  }
  return f;
}
// shared per-world smoothing of the noisy inputs + drop detection (sets this.spin = 1 on a fresh drop, decays)
function follow(w, F, D) {
  if (!w.sm) { w.sm = { bass: 0, mid: 0, energy: 0, build: 0 }; w.spec = new Float32Array(SPEC_N); w.spin = 0; }
  const s = w.sm;
  s.bass = lerp(s.bass, F.bass || 0, .08); s.mid = lerp(s.mid, F.mid || 0, .08);
  s.energy = lerp(s.energy, F.energy || 0, .04); s.build = lerp(s.build, F.build || 0, .05);
  const sp = F.spectrum || [];
  for (let i = 0; i < SPEC_N; i++) w.spec[i] = lerp(w.spec[i], sp[i] || 0, .12);
  if (D.rig && w.seenDrop !== D.rig.dropB) { w.seenDrop = D.rig.dropB; if (D.B - D.rig.dropB < 1) w.spin = 1; }
  w.spin *= .975;
  return s;
}
const halfTime = (F) => (F.state === 'breakdown' ? .5 : 1);

// ------------------------------------------------------------------------------------------------ HELICOID
// Catenoid <-> helicoid associate family (Weierstrass-Enneper data f=e^-w... , rotated by e^{i theta}):
//   x = cos t sinh v sin u + sin t cosh v cos u,  y = -cos t sinh v cos u + sin t cosh v sin u,  z = u cos t + v sin t
// Every member is a minimal surface and they are mutually ISOMETRIC: Gaussian curvature K = -1/cosh^4 v is the same
// for all t, so colour is painted by K and stays glued to the sheet while it bends.
// Music: bending angle t locked to the bar clock (helicoid -> catenoid -> helicoid each bar; energy sets how far it
// bends), bass flares the neck (v-extent), spectrum lights the meridians, kick sends a glow ring out from the waist,
// a drop whips t through a full extra half-turn. Variants: bar breath / continuous rotation through all associates
// (incl. the mirror helicoid) / double-turn helicoid.
export class Helicoid extends World {
  static title = 'HELICOID'; static flavors = { psy: 1.3, techno: .9, peak: 1 }; static calm = .65;
  constructor(s) {
    super(s); this.NU = 72; this.NV = 26;
    const n = this.NU * this.NV;
    this.w = this.wire(n, gridFaces(this.NV, this.NU), .035);
    this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
  }
  update(F, D, now) {
    const s = follow(this, F, D), L = D.pal.list(now), { NU, NV } = this, va = this.variant % 3;
    const ph = this.advance(D.B, halfTime(F));
    const turns = va === 2 ? 2 : 1;
    let th;
    if (va === 1) th = TAU * ph / 16;
    else {
      const per = va === 2 ? 8 : 4, amp = .55 + .45 * s.energy;
      th = Math.PI / 2 * amp * smooth(.5 - .5 * Math.cos(TAU * ph / per));
    }
    th += Math.PI * smooth(this.spin);
    const ct = Math.cos(th), st = Math.sin(th);
    const V = 1.2 + .5 * s.bass + .35 * s.build, S = va === 2 ? 1.2 : 1.8;
    for (let j = 0; j < NV; j++) {
      const v = -V + 2 * V * j / (NV - 1), ch = Math.cosh(v), sh = Math.sinh(v), K = 1 / (ch * ch * ch * ch);
      const wave = Math.exp(-(((Math.abs(v) / V - F.beat_phase) / .1) ** 2)) * (F.kick_env || 0);
      for (let i = 0; i < NU; i++) {
        const u = Math.PI * turns * (2 * i / (NU - 1) - 1), cu = Math.cos(u), su = Math.sin(u), o = j * NU + i;
        this.co[o * 3] = S * (ct * sh * su + st * ch * cu);
        this.co[o * 3 + 1] = S * (-ct * sh * cu + st * ch * su);
        this.co[o * 3 + 2] = S * (u * ct + v * st);
        const bin = 2 + Math.floor(Math.abs(u) / (Math.PI * turns) * 40);
        const g = .12 + .18 * s.energy + .25 * K + 2.0 * wave + .7 * this.spec[bin] * (i % 3 === 0 ? 1.2 : .35) + .7 * this.spin;
        put4(this.rgba, o, D.pal.at(.55 * (1 - K) + .15 * i / NU + now * .02, now, L), g);
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: va === 2 ? 27 : 24, el: [.35, .3], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ RIEMANN
// Riemann surface of w = z^(1/n): over the z-plane (x,y) = r e^{i phi}, phi in [0, 2 pi n], height = Re(e^{i psi} w)
// = r^(1/n) cos(phi/n + psi); n sheets spiral round the branch point and close after n turns. Colour = arg w
// (domain colouring). Variant 5 is log z: an infinite helicoidal staircase, height = pitch * phi + ln r.
// Music: psi (which real slice of the complex surface you see) rotates on the beat clock so the sheets slide through
// each other; a monodromy marker -- the lift of one loop around the branch point -- circles once per beat and so
// visits a new sheet every beat (back home after n beats); kick heats it. Bass = spiral pitch / sheet height,
// spectrum lights the radial rings (inner = low), energy raises base glow. Variants: n = 2,3,4,5, log.
export class Riemann extends World {
  static title = 'RIEMANN'; static flavors = { psy: 1.5, techno: .8, peak: .9 }; static calm = .7;
  constructor(s) {
    super(s); this.NA = 241; this.NR = 14;
    const n = this.NA * this.NR;
    this.w = this.wire(n, gridFaces(this.NA, this.NR), .032);
    this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
  }
  update(F, D, now) {
    const s = follow(this, F, D), L = D.pal.list(now), { NA, NR } = this;
    const kind = [2, 3, 4, 5, 0][this.variant % 5], n = kind || 3;
    const ph = this.advance(D.B, halfTime(F));
    const psi = TAU * ph / 8, span = TAU * n;
    const H = 2.3 + 2.4 * s.bass + 1.2 * s.build, P = 1.0 + 1.1 * s.bass + .5 * s.build;
    const phm = mod(TAU * ph, span), kick = F.kick_env || 0, rot = kind ? 0 : psi;
    for (let a = 0; a < NA; a++) {
      const phi = span * a / (NA - 1), cp = Math.cos(phi + rot), sp = Math.sin(phi + rot);
      let dm = Math.abs(phi - phm); dm = Math.min(dm, span - dm);
      const mk = Math.exp(-((dm / .3) ** 2)) * (.5 + 2.4 * kick + 1.2 * this.spin);
      const arg = kind ? phi / n + psi : phi;
      const c = D.pal.at(arg / TAU + now * .02, now, L);
      for (let ri = 0; ri < NR; ri++) {
        const rr = .04 + .96 * ri / (NR - 1), R = 5.2 * rr, o = a * NR + ri;
        const h = kind ? H * Math.pow(rr, 1 / n) * Math.cos(phi / n + psi) : P * 1.25 * (phi / TAU - n / 2) + .8 * Math.log(rr);
        this.co[o * 3] = R * cp; this.co[o * 3 + 1] = R * sp; this.co[o * 3 + 2] = h;
        const g = (.14 + .22 * s.energy + .9 * this.spec[2 + ri * 3] + mk) * (.2 + .8 * rr);
        put4(this.rgba, o, c, g);
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 24, el: [.5, .3], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ POLES & ZEROS
// Analytic landscape of a rational function f(z) = A * prod(z - z_k) / prod(z - p_j) over a polar grid, height =
// atan(ln|f|) (zeros dig wells, poles raise spires), colour = arg f (domain colouring). Bright bands are the
// modulus contours |f| = e^{m/1.2} and they flow on the beat clock (one level passes per beat); faint spokes are
// phase lines arg f = const.
// Music: zeros are placed by the MID spectrum (each zero owns a slice of mid bins; louder slice -> zero pushed
// outward), poles by the BASS (bass widens the pole ring), zeros orbit 1 turn / 16 beats, poles counter-orbit /32;
// kick raises the gain A (the whole landscape lifts and the contours jump), energy/build steepen the relief, hats
// light the phase lines, a drop flings the poles outward. Variants: (zeros, poles) = (3,1) (4,2) (6,2) (5,3).
export class PolesZeros extends World {
  static title = 'POLES'; static flavors = { psy: 1.1, techno: 1.1, peak: 1 }; static calm = .55;
  constructor(s) {
    super(s); this.NR = 34; this.NA = 96;
    const n = this.NR * this.NA;
    this.w = this.wire(n, gridFaces(this.NR, this.NA, true), .03);
    this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
    this.zr = new Float32Array(8); this.zx = new Float32Array(8); this.zy = new Float32Array(8); this.px = new Float32Array(8); this.py = new Float32Array(8);
    this.cs = new Float32Array(this.NA); this.sn = new Float32Array(this.NA);
    for (let a = 0; a < this.NA; a++) { this.cs[a] = Math.cos(TAU * a / this.NA); this.sn[a] = Math.sin(TAU * a / this.NA); }
  }
  update(F, D, now) {
    const s = follow(this, F, D), L = D.pal.list(now), { NR, NA } = this;
    const [nZ, nP] = [[3, 1], [4, 2], [6, 2], [5, 3]][this.variant % 4];
    const B = D.B, kick = F.kick_env || 0, hat = F.hat_env || 0;
    const b0 = 14, nb = 24, seg = nb / nZ;
    for (let k = 0; k < nZ; k++) {
      let e = 0; for (let i = Math.floor(k * seg); i < Math.floor((k + 1) * seg); i++) e += this.spec[b0 + i];
      e /= Math.max(1, Math.floor((k + 1) * seg) - Math.floor(k * seg));
      this.zr[k] = lerp(this.zr[k], e, .06);
      const ang = TAU * k / nZ + TAU * B / 16 + .35 * Math.sin(this.seed + k * 1.7), rad = .6 + 1.5 * this.zr[k];
      this.zx[k] = rad * Math.cos(ang); this.zy[k] = rad * Math.sin(ang);
    }
    for (let j = 0; j < nP; j++) {
      const ang = -TAU * B / 32 + TAU * (j + .5) / nP, rad = (nP === 1 ? .2 : .5) + 1.1 * s.bass + 1.2 * this.spin;
      this.px[j] = rad * Math.cos(ang); this.py[j] = rad * Math.sin(ang);
    }
    const logA = -.3 + .9 * kick + .4 * s.build, hg = 1.2 + 1.3 * s.energy + .8 * s.build, M = 3.0;
    for (let ri = 0; ri < NR; ri++) {
      const t = ri / (NR - 1), R = .12 + 6 * t, fade = 1 - .55 * t * t * t;
      for (let a = 0; a < NA; a++) {
        const X = R * this.cs[a], Y = R * this.sn[a], zx = X / M, zy = Y / M, o = ri * NA + a;
        let lf = logA, arg = 0;
        for (let k = 0; k < nZ; k++) { const dx = zx - this.zx[k], dy = zy - this.zy[k]; lf += .5 * Math.log(dx * dx + dy * dy + 1e-7); arg += Math.atan2(dy, dx); }
        for (let j = 0; j < nP; j++) { const dx = zx - this.px[j], dy = zy - this.py[j]; lf -= .5 * Math.log(dx * dx + dy * dy + 1e-7); arg -= Math.atan2(dy, dx); }
        this.co[o * 3] = X; this.co[o * 3 + 1] = Y; this.co[o * 3 + 2] = hg * Math.atan(lf * .7);
        const c = mod(lf * 1.2 - B, 1), cl = Math.min(c, 1 - c);
        const q = mod(arg / TAU * 6 + B * .125, 1), ql = Math.min(q, 1 - q);
        const g = (.1 + .16 * s.energy + Math.exp(-((cl / .07) ** 2)) * (.55 + 1.6 * kick) + Math.exp(-((ql / .04) ** 2)) * (.25 + .8 * hat)) * fade;
        put4(this.rgba, o, D.pal.at(arg / TAU + now * .03, now, L), g);
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 23, el: [.72, .3], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ PSEUDOSPHERE
// Surfaces of constant negative curvature K = -1 (solutions of the sine-Gordon equation):
//   Dini:     (cos u sin v, sin u sin v, cos v + ln tan(v/2) + b u)       -- twisted pseudosphere, screw pitch b
//   Breather: a = .6, w = sqrt(1-a^2) = .8, den = a((w cosh au)^2 + (a sin wv)^2),
//             (-u + 2(1-a^2) cosh au sinh au / den, 2w cosh au (-w cos v cos wv - sin v sin wv) / den,
//              2w cosh au (-w sin v cos wv + cos v sin wv) / den)          -- the sine-Gordon breather soliton
//   Kuen:     (2 cosh v (cos u + u sin u), 2 cosh v (sin u - u cos u), v(cosh^2 v + u^2) - 2 sinh v cosh v) / (cosh^2 v + u^2)
// Music: Dini's twist b breathes with the bar clock (energy scales it, a drop over-twists it); bass reveals more of
// the breather / Kuen (wider u window); kick sends a glow ring along the soliton axis; spectrum lights the lines
// running round the surface; beat clock slowly rolls the body. Variants: Dini / Breather / Kuen.
export class Pseudosphere extends World {
  static title = 'PSEUDOSPHERE'; static flavors = { psy: 1.4, techno: .8, peak: .9 }; static calm = .6;
  constructor(s) {
    super(s); this.NA = 110; this.NB = 40;
    const n = this.NA * this.NB;
    this.w = this.wire(n, gridFaces(this.NA, this.NB), .032);
    this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
  }
  update(F, D, now) {
    const s = follow(this, F, D), L = D.pal.list(now), { NA, NB } = this, kind = this.variant % 3;
    const ph = this.advance(D.B, halfTime(F)), kick = F.kick_env || 0, bp = F.beat_phase || 0;
    const roll = TAU * ph / 32, cr = Math.cos(roll), sr = Math.sin(roll);
    let S, dist, zsum = 0;
    for (let a = 0; a < NA; a++) {
      const ta = a / (NA - 1);
      for (let b = 0; b < NB; b++) {
        const tb = b / (NB - 1), o = a * NB + b;
        let x, y, z, ax, ar;     // ax = axis coordinate 0..1 (for the kick ring), ar = around coordinate (spectrum)
        if (kind === 0) {        // Dini: a -> u (angle, 2 turns), b -> v (profile)
          const bt = (.08 + .18 * smooth(.5 - .5 * Math.cos(TAU * ph / 4)) * (.4 + .6 * s.energy)) + .35 * this.spin;
          const u = 2 * TAU * ta, v = .08 + (1.95 + .35 * s.bass) * tb;
          const sv = Math.sin(v);
          // horn axis along world X
          y = Math.cos(u) * sv; z = Math.sin(u) * sv; x = Math.cos(v) + Math.log(Math.tan(v / 2)) + bt * u;
          ax = tb; ar = ta; S = 2.3; dist = 17;
        } else if (kind === 1) { // Breather: a -> v (around, closed over 10 pi), b -> u (axis)
          const A = .6, W = .8, U = 5.5 + 3.5 * s.bass + 2 * this.spin;
          const v = 5 * Math.PI * (2 * ta - 1), u = U * (2 * tb - 1);
          const cha = Math.cosh(A * u), sha = Math.sinh(A * u), swv = Math.sin(W * v), cwv = Math.cos(W * v), cv = Math.cos(v), svv = Math.sin(v);
          const den = A * ((W * cha) ** 2 + (A * swv) ** 2);
          x = -u + 2 * (1 - A * A) * cha * sha / den;
          y = 2 * W * cha * (-(W * cv * cwv) - svv * swv) / den;
          z = 2 * W * cha * (-(W * svv * cwv) + cv * swv) / den;
          ax = Math.abs(2 * tb - 1); ar = ta; S = 1.25; dist = 19;
        } else {                 // Kuen: a -> u, b -> v ; axis along world Z
          const U = 3 + 1.5 * s.bass + 1.5 * this.spin, u = U * (2 * ta - 1), v = 3.4 * (2 * tb - 1);
          const ch = Math.cosh(v), sh = Math.sinh(v), cu = Math.cos(u), su = Math.sin(u), d = ch * ch + u * u;
          const X = 2 * ch * (cu + u * su) / d, Y = 2 * ch * (su - u * cu) / d, Z = v - 2 * sh * ch / d;
          x = Z; y = X; z = Y;     // keep "axis" in x for the shared roll, rotated back below
          ax = Math.abs(2 * tb - 1); ar = ta; S = 2.3; dist = 17;
        }
        // roll about the axis (x), beat-locked
        const yy = y * cr - z * sr, zz = y * sr + z * cr;
        if (kind === 2) { this.co[o * 3] = S * yy; this.co[o * 3 + 1] = S * zz; this.co[o * 3 + 2] = S * x; }
        else { this.co[o * 3] = S * x; this.co[o * 3 + 1] = S * yy; this.co[o * 3 + 2] = S * zz; zsum += S * x; }
        const wave = Math.exp(-(((ax - bp) / .08) ** 2)) * kick;
        const bin = 3 + Math.floor((kind === 1 ? Math.abs(2 * ar - 1) : ar) * 40) % 41;
        const g = .14 + .2 * s.energy + 2.0 * wave + .8 * this.spec[bin] * (b % 4 === 0 ? 1.2 : .3) + .6 * this.spin;
        put4(this.rgba, o, D.pal.at(ax * .6 + ar * .15 + now * .02, now, L), g);
      }
    }
    if (kind !== 2) { const m = zsum / (NA * NB); for (let i = 0; i < NA * NB; i++) this.co[i * 3] -= m; }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist, el: [.3, .3], lens: 30, roll: .4 };
  }
}

// ------------------------------------------------------------------------------------------------ LOXODROME
// Loxodromic Moebius flow on the Riemann sphere. In the coordinate zeta (fixed points 0, inf) the transform is
// zeta -> k zeta, k = rho e^{i alpha}; it is carried to the plane by S(zeta) = c(zeta - 1)/(zeta + 1) (fixed points
// +-c) and onto the sphere by inverse stereographic projection. Drawn: the invariant loxodromes (log spirals
// zeta = e^{s(1 + i beta)}) running from source to sink, and the circles |zeta| = rho^{n+t} that the flow carries
// along them. t = beat clock, and since the family is self-similar under k, one beat = one step of the flow: a
// seamless loop locked to the tempo.
// Music: |k| = rho set by TEMPO (faster bpm -> bigger multiplier per beat), arg k (spiral twist beta) by energy
// (calm ~ hyperbolic, peak = tight whirl, drop spikes it), bass pulls the fixed points apart, spectrum lights each
// spiral arm, kick flashes the circle passing the equator. Variants: fixed points antipodal / close / very close
// (the circles crowd into a Steiner-like pencil), twist sign alternates.
export class Loxodrome extends World {
  static title = 'LOXODROME'; static flavors = { psy: 1.5, techno: 1, peak: 1.1 }; static calm = .5;
  constructor(s) {
    super(s); this.M = 12; this.NS = 180; this.NR = 24; this.NP = 72; this.SMAX = 5;
    this.arms = this.lines(this.M, this.NS, false, .05); this.rings = this.lines(this.NR, this.NP, true, .045);
    this.AP = new Float32Array(this.M * this.NS * 3); this.AC = new Float32Array(this.M * this.NS * 4);
    this.RP = new Float32Array(this.NR * this.NP * 3); this.RC = new Float32Array(this.NR * this.NP * 4);
    this.lnr = .6; this.q = [0, 0, 0];
  }
  // zeta = e^s e^{i th} -> point on sphere of radius R, rotated by matrix m; result in this.q
  proj(s, th, c, R, m) {
    const e = Math.exp(s), zr = e * Math.cos(th), zi = e * Math.sin(th);
    const nr = c * (zr - 1), ni = c * zi, dr = zr + 1, di = zi;           // z = N / Dn
    const re = nr * dr + ni * di, im = ni * dr - nr * di, nn = nr * nr + ni * ni, dd = dr * dr + di * di, den = nn + dd || 1e-12;
    const x = 2 * re / den * R, y = 2 * im / den * R, z = (nn - dd) / den * R;
    this.q[0] = m[0] * x + m[1] * y + m[2] * z; this.q[1] = m[3] * x + m[4] * y + m[5] * z; this.q[2] = m[6] * x + m[7] * y + m[8] * z;
  }
  update(F, D, now) {
    const s = follow(this, F, D), L = D.pal.list(now), { M, NS, NR, NP, SMAX } = this, va = this.variant;
    this.lnr = lerp(this.lnr, clamp(.42 + ((F.bpm || 128) - 100) / 60 * .4, .4, 1), .05);
    const lnr = this.lnr, kick = F.kick_env || 0, hat = F.hat_env || 0;
    const c = [1, .55, .3][va % 3] * (1 + .25 * s.bass);
    const beta = (.4 + 2.4 * s.energy + 3 * this.spin) * (va % 2 ? -1 : 1);
    const ph = this.advance(D.B, halfTime(F)), fr = mod(ph, 1), tt = .3 * fr + .7 * smooth(fr);
    const R = 5.6 * (1 + .05 * kick);
    const A = TAU * ph / 64, ca = Math.cos(A), sa = Math.sin(A), tl = .55, ct = Math.cos(tl), st = Math.sin(tl);
    const m = [ca, -sa * ct, sa * st, sa, ca * ct, -ca * st, 0, st, ct];   // Rz(A) * Rx(tl)
    for (let k = 0; k < M; k++) {
      const off = TAU * k / M, sp = this.spec[3 + k * 3], col = D.pal.at(k / M * .5 + now * .02, now, L);
      for (let j = 0; j < NS; j++) {
        const sv = -SMAX + 2 * SMAX * j / (NS - 1), o = k * NS + j;
        this.proj(sv, beta * sv + off, c, R, m); this.AP.set(this.q, o * 3);
        const q = mod(sv / lnr - tt, 1), ql = Math.min(q, 1 - q), end = 1 - (Math.abs(sv) / SMAX) ** 4;
        put4(this.AC, o, col, (.18 + .25 * s.energy + 1.1 * sp + Math.exp(-((ql / .07) ** 2)) * (.35 + .8 * s.energy)) * end);
      }
    }
    for (let r = 0; r < NR; r++) {
      const n = r - NR / 2 + tt, sv = lnr * n, inside = Math.abs(sv) < SMAX;
      const fade = inside ? 1 - (sv / SMAX) ** 2 : 0, col = D.pal.at(sv / (2 * SMAX) + .5 + now * .02, now, L);
      const flash = Math.exp(-2 * n * n) * (2.2 * kick + 1.2 * this.spin);
      for (let p = 0; p < NP; p++) {
        const phi = TAU * (p + .5) / NP, o = r * NP + p;
        this.proj(clamp(sv, -SMAX, SMAX), phi + beta * sv, c, R, m); this.RP.set(this.q, o * 3);
        put4(this.RC, o, col, (.3 + .35 * s.energy + flash + .5 * hat * (p % 6 === 0)) * fade);
      }
    }
    this.arms.push(this.AP, this.AC, .05 * (1 + .4 * kick));
    this.rings.push(this.RP, this.RC);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 25, el: [.4, .35], lens: 30, roll: .5 };
  }
}

export const WORLDS_SURFACES = [Helicoid, Riemann, PolesZeros, Pseudosphere, Loxodrome];
