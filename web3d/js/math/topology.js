// AEIOU 3D - math worlds: TOPOLOGY & GEOMETRIC MUSIC THEORY - the shapes of musical spaces.
//   TONNETZ  neo-Riemannian pitch lattice on a torus, chord walks by P/L/R
//   MOBIUS   Tymoczko's dyad space (T^2 / S2 = Mobius strip), voice-leading trail
//   HOPF     Hopf fibration S^3 -> S^2, linked great-circle fibres, stereographic projection
//   KLEIN    4D Klein bottle / figure-8 immersion / Boy's surface (RP^2)
//   BRAID    Artin braid of 5 voices, generators applied on beats, closed braid = link
import { TAU, clamp, smooth, mod, rotm, mmul } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };
const lerp = (a, b, k) => a + (b - a) * k;
const BANDS = (F) => [F.sub, F.bass, F.lowmid, F.mid, F.high];

// ---- chroma: fold the 48 log-frequency bins (30 Hz..16 kHz) onto the 12 pitch classes (C=0).
// Each bin centre f -> MIDI m = 69 + 12 log2(f/440); its energy is spread over pitch classes by a circular gaussian in
// semitones (bins are ~2.3 semitones wide), weighted by a window on the harmonic region (~80 Hz..3 kHz).
const CHW = [], CHN = new Float32Array(12);
for (let i = 0; i < SPEC_N; i++) {
  const f = 30 * Math.pow(16000 / 30, (i + .5) / SPEC_N), m = 69 + 12 * Math.log2(f / 440);
  const win = Math.exp(-((Math.log2(f / 500) / 2.6) ** 4)), row = new Float32Array(12);
  for (let p = 0; p < 12; p++) { const d = mod(m - p + 6, 12) - 6; row[p] = win * Math.exp(-d * d / 1.8); CHN[p] += row[p]; }
  CHW.push(row);
}
function chroma(spec, out) {
  let mean = 0, mx = 0;
  for (let p = 0; p < 12; p++) { let s = 0; for (let i = 0; i < SPEC_N; i++) s += spec[i] * CHW[i][p]; out[p] = s / CHN[p]; mean += out[p] / 12; }
  for (let p = 0; p < 12; p++) { out[p] = Math.max(0, out[p] - .85 * mean); if (out[p] > mx) mx = out[p]; }
  for (let p = 0; p < 12; p++) out[p] = mx > 1e-4 ? out[p] / mx : 0;
}
const chAt = (ch, x) => { x = mod(x, 12); const i = Math.floor(x), f = x - i; return ch[i % 12] + (ch[(i + 1) % 12] - ch[i % 12]) * f; };
// spectrum sampled along a closed loop, mirrored so it is continuous at u=0==1
const specLoop = (sp, u) => { const x = (1 - Math.abs(1 - 2 * mod(u, 1))) * (SPEC_N - 1), i = Math.min(SPEC_N - 2, Math.floor(x)); return sp[i] + (sp[i + 1] - sp[i]) * (x - i); };

// ================================================================================================ TONNETZ
// Math: the neo-Riemannian Tonnetz. Pitch class pc = 3a + 4b (mod 12) on the lattice Z^2 / <(4,0),(0,3)> (minor thirds x
// major thirds, fifths on the diagonal) = a torus with exactly 12 nodes; the 24 triangles are the 24 major/minor triads.
// Embedded as T(s,t) = ((R + r cos v) cos u, (R + r cos v) sin u, r sin v), u = 2pi s/4, v = 2pi (t/3 + k s/4) (k = shear
// winding per variant), with the tube radius bumped by a periodic kernel around each node weighted by its chroma.
// Music: the spectrum folded to 12-bin chroma lights / lifts the pitch-class nodes; on beats the chord moves by the P, L or R
// transform whose triad best matches the chroma (two common tones stay, one voice slides - drawn as the moving vertex);
// breakdown slows the harmonic rhythm to once a bar; a drop jumps to the hexatonic pole (PLP). Kick pumps the bumps,
// build fattens the torus, the whole torus turns once per 32 beats.
const TN = []; for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) TN[(3 * a + 4 * b) % 12] = [a, b];
const triadPcs = (r, q) => (q ? [r, (r + 3) % 12, (r + 7) % 12] : [r, (r + 4) % 12, (r + 7) % 12]);
const TRI_OFF = [[[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1]]];                   // major / minor triangle shapes
const PLR = (r, q, op) => {
  if (op === 0) return [r, 1 - q];                                                       // P: C <-> c
  if (op === 1) return q ? [(r + 8) % 12, 0] : [(r + 4) % 12, 1];                        // L: C <-> e
  return q ? [(r + 3) % 12, 0] : [(r + 9) % 12, 1];                                      // R: C <-> a
};

export class Tonnetz extends World {
  static title = 'TONNETZ'; static flavors = { psy: 1.3, techno: .8, peak: 1.1 }; static calm = .7;
  constructor(s) {
    super(s); this.NU = 48; this.NV = 18; const NU = this.NU, NV = this.NV, gf = [];
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) gf.push([i * NV + j, ((i + 1) % NU) * NV + j, ((i + 1) % NU) * NV + (j + 1) % NV, i * NV + (j + 1) % NV]);
    this.g = this.wire(NU * NV, gf, .022); this.gco = new Float32Array(NU * NV * 3); this.grgba = new Float32Array(NU * NV * 4);
    this.E = []; for (let p = 0; p < 12; p++) { const [a, b] = TN[p]; [[1, 0], [0, 1], [1, 1]].forEach((d, ty) => this.E.push([a, b, a + d[0], b + d[1], ty, p, (p + [3, 4, 7][ty]) % 12])); }
    this.DE = [];                                                                         // chicken-wire dual: triad centroids, P/L/R edges
    for (let x = 0; x < 12; x++) {
      const [a, b] = TN[x], s0 = a + 1 / 3, t0 = b + 2 / 3;
      for (let op = 0; op < 3; op++) {
        const [r2] = PLR(x, 0, op), [a2, b2] = TN[r2];
        let s1 = a2 + 2 / 3, t1 = b2 + 1 / 3; s1 += 4 * Math.round((s0 - s1) / 4); t1 += 3 * Math.round((t0 - t1) / 3);
        this.DE.push([s0, t0, s1, t1, op, x, r2]);
      }
    }
    this.SEG = 9;
    this.le = this.lines(36, this.SEG, false, .05); this.leP = new Float32Array(36 * this.SEG * 3); this.leC = new Float32Array(36 * this.SEG * 4);
    this.de = this.lines(36, this.SEG, false, .04); this.deP = new Float32Array(36 * this.SEG * 3); this.deC = new Float32Array(36 * this.SEG * 4);
    this.nd = this.lines(12, 16, true, .05); this.ndP = new Float32Array(12 * 16 * 3); this.ndC = new Float32Array(12 * 16 * 4);
    this.cl = this.lines(2, 30, true, .07); this.clP = new Float32Array(60 * 3); this.clC = new Float32Array(60 * 4);
    this.raw = new Float32Array(12); this.ch = new Float32Array(12); this.amp = new Float32Array(12); this.inCh = new Uint8Array(12);
    this.root = 0; this.q = 0; this.pcs = [0, 4, 7]; this.tri = [[0, 0], [0, 1], [1, 1]]; this.prev = this.tri.map((v) => v.slice());
    this.chB = -99; this.lastBeat = null; this.lastOp = -1; this.flash = 0; this.e = 0; this.bs = 0; this.R = 5; this.r = 1.9; this.k = 0; this.M = rotm('z', 0);
  }
  surf(s, t, lift, out, o) {
    let bump = 0; const A = this.amp;
    for (let p = 0; p < 12; p++) { const n = TN[p]; bump += A[p] * Math.exp(3 * (Math.cos(TAU * (s - n[0]) / 4) + Math.cos(TAU * (t - n[1]) / 3) - 2)); }
    const u = TAU * s / 4, v = TAU * (t / 3 + this.k * s / 4), r = this.r * (1 + bump) * lift, rr = this.R + r * Math.cos(v);
    const x = rr * Math.cos(u), y = rr * Math.sin(u), z = r * Math.sin(v), M = this.M;
    out[o] = M[0] * x + M[1] * y + M[2] * z; out[o + 1] = M[3] * x + M[4] * y + M[5] * z; out[o + 2] = M[6] * x + M[7] * y + M[8] * z;
    return bump;
  }
  curTri(B) { const k = smooth((B - this.chB) / .75); return this.tri.map((v, i) => [lerp(this.prev[i][0], v[0], k), lerp(this.prev[i][1], v[1], k)]); }
  move(ops, B) {
    let r = this.root, q = this.q; for (const op of ops) [r, q] = PLR(r, q, op);
    const cur = this.curTri(B), cs = (cur[0][0] + cur[1][0] + cur[2][0]) / 3, ct = (cur[0][1] + cur[1][1] + cur[2][1]) / 3;
    const off = TRI_OFF[q], [a0, b0] = TN[r];                                             // place the new triangle nearest the old one
    const ra = a0 + 4 * Math.round((cs - 2 / 3 - a0) / 4), rb = b0 + 3 * Math.round((ct - (q ? 1 / 3 : 2 / 3) - b0) / 3);
    const npcs = triadPcs(r, q), npos = {}; npcs.forEach((p, i) => { npos[p] = [ra + off[i][0], rb + off[i][1]]; });
    const slots = [null, null, null], left = npcs.filter((p) => !this.pcs.includes(p));
    this.pcs.forEach((p, i) => { slots[i] = npcs.includes(p) ? p : left.shift(); });
    this.prev = cur; this.tri = slots.map((p) => npos[p].slice()); this.pcs = slots; this.root = r; this.q = q; this.chB = B;
    const ns = (this.tri[0][0] + this.tri[1][0] + this.tri[2][0]) / 3, nt = (this.tri[0][1] + this.tri[1][1] + this.tri[2][1]) / 3;
    const ds = -4 * Math.floor(ns / 4), dt = -3 * Math.floor(nt / 3);                     // keep coordinates near the origin
    for (const v of [...this.tri, ...this.prev]) { v[0] += ds; v[1] += dt; }
  }
  update(F, D, now) {
    const L = D.pal.list(now), vt = this.variant % 3, B = D.B;
    chroma(F.spectrum, this.raw); for (let p = 0; p < 12; p++) this.ch[p] += (this.raw[p] - this.ch[p]) * .08;
    this.e = lerp(this.e, F.energy, .05); this.bs = lerp(this.bs, F.bass, .1);
    this.k = [0, 1, -1][vt]; this.R = vt === 2 ? 4.6 : 5;
    this.r = (vt === 2 ? 2.4 : 1.9) * (1 + .35 * F.build) * (1 + .06 * this.bs);
    if (this.seenDrop !== D.rig.dropB) { this.seenDrop = D.rig.dropB; if (B - D.rig.dropB < 1) { this.move([0, 1, 0], B); this.flash = 1; } }
    if (F.beat_count !== this.lastBeat) {
      this.lastBeat = F.beat_count; const every = F.state === 'breakdown' ? 4 : F.energy > .55 ? 1 : 2;
      if (mod(F.beat_count, every) === 0 && B - this.chB > .5) {
        let best = 0, bs = -1e9;
        for (let op = 0; op < 3; op++) {
          const [r2, q2] = PLR(this.root, this.q, op), pc = triadPcs(r2, q2);
          const sc = this.ch[pc[0]] + this.ch[pc[1]] + this.ch[pc[2]] - (op === this.lastOp ? .3 : 0) + .05 * Math.sin(F.beat_count * 1.7 + op * 2.1 + this.seed);
          if (sc > bs) { bs = sc; best = op; }
        }
        this.lastOp = best; this.move([best], B);
      }
    }
    this.flash *= .96;
    this.inCh.fill(0); for (const p of this.pcs) this.inCh[p] = 1;
    const kick = F.kick_env, e = this.e;
    for (let p = 0; p < 12; p++) this.amp[p] = (.14 + .14 * e) * this.ch[p] * (1 + .9 * kick) + this.inCh[p] * (.07 + .12 * this.flash);
    this.M = mmul(rotm('z', TAU * B / 32 + this.seed), rotm('x', .6 + .18 * Math.sin(TAU * B / 64)));
    // surface grid
    const NU = this.NU, NV = this.NV, ph = mod(B / 4, 1);
    for (let i = 0; i < NU; i++) {
      const pu = mod(i / NU - ph, 1), pulse = kick * .7 * Math.exp(-Math.min(pu, 1 - pu) * 14);
      for (let j = 0; j < NV; j++) {
        const o = i * NV + j, bump = this.surf(4 * i / NU, 3 * j / NV, 1, this.gco, o * 3);
        put4(this.grgba, o, D.pal.at(i / NU * .5 + bump + now * .02, now, L), .05 + .08 * e + 1.2 * bump + pulse + .12 * F.build);
      }
    }
    this.g.push(this.gco, this.grgba);
    // lattice edges (minor third, major third, fifth)
    const SEG = this.SEG;
    this.E.forEach(([s0, t0, s1, t1, ty, pa, pb], k) => {
      const hot = this.inCh[pa] && this.inCh[pb], g = (vt === 1 ? .1 : .3) + .3 * e + (hot ? 1.4 + 1.2 * kick + 2 * this.flash : 0);
      const c = D.pal.at(ty / 3 + now * .02, now, L);
      for (let m = 0; m < SEG; m++) { const f = m / (SEG - 1), o = k * SEG + m; this.surf(lerp(s0, s1, f), lerp(t0, t1, f), 1.05, this.leP, o * 3); put4(this.leC, o, c, g); }
    });
    this.le.push(this.leP, this.leC, .05 * (1 + .4 * kick));
    // dual (chicken-wire) graph: triads joined by P/L/R
    this.DE.forEach(([s0, t0, s1, t1, op, x, r2], k) => {
      const on = (this.q === 0 && this.root === x) || (this.q === 1 && this.root === r2);
      const g = (vt === 0 ? .06 : .45 + .3 * e) + (on ? 1.2 + 1.2 * F.snare_env : 0), c = D.pal.at(.15 + op / 3 + now * .02, now, L);
      for (let m = 0; m < SEG; m++) { const f = m / (SEG - 1), o = k * SEG + m; this.surf(lerp(s0, s1, f), lerp(t0, t1, f), 1.07, this.deP, o * 3); put4(this.deC, o, c, g); }
    });
    this.de.push(this.deP, this.deC);
    // pitch-class nodes
    for (let p = 0; p < 12; p++) {
      const [a, b] = TN[p], rho = .08 + .22 * this.ch[p] + .07 * this.inCh[p], c = D.pal.at(p / 12, now, L);
      const g = .3 + 1.6 * this.ch[p] + this.inCh[p] * (1 + 1.5 * kick);
      for (let m = 0; m < 16; m++) { const th = m / 16 * TAU, o = p * 16 + m; this.surf(a + rho * Math.cos(th), b + rho * .75 * Math.sin(th), 1.08, this.ndP, o * 3); put4(this.ndC, o, c, g); }
    }
    this.nd.push(this.ndP, this.ndC);
    // the current triad (moving vertex = the voice that moves)
    const V = this.curTri(B), cs = (V[0][0] + V[1][0] + V[2][0]) / 3, ct = (V[0][1] + V[1][1] + V[2][1]) / 3, cc = D.pal.at(this.q ? .55 : .05, now, L);
    for (let k = 0; k < 3; k++) {
      const A = V[k], Bv = V[(k + 1) % 3];
      for (let m = 0; m < 10; m++) {
        const f = m / 10, s = lerp(A[0], Bv[0], f), t = lerp(A[1], Bv[1], f), o = k * 10 + m;
        this.surf(s, t, 1.1, this.clP, o * 3); put4(this.clC, o, cc, 1.1 + 1.6 * kick + 2.5 * this.flash);
        this.surf(cs + (s - cs) * .55, ct + (t - ct) * .55, 1.14, this.clP, (30 + o) * 3); put4(this.clC, 30 + o, cc, .7 + 1.2 * F.snare_env);
      }
    }
    this.cl.push(this.clP, this.clC, .07 * (1 + .5 * kick));
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.75, .3], lens: 30, roll: .5 };
  }
}

// ================================================================================================ MOBIUS
// Math: Tymoczko's geometry of two-note chords. Unordered pitch-class pairs {x,y} = T^2 / S2 is a Mobius strip: with
// interval e = (y-x) mod 12 and centre c = x + e/2, (c, e) ~ (c+6, 12-e), so c in [0,6) is the loop and w = (e-6)/6 the width;
// both edges are the unisons (one boundary circle), the tritones run down the middle. Embedded as
// P = G(th) + W w (cos(h) N + sin(h) B), th = 2pi c/6, h = n th/2 + spin (n odd = 1 or 3 half-twists), centre line G a circle
// or a trefoil knot. Music: each vertex {x,y} glows with chroma(x)*chroma(y) (the harmony lights the dyads it contains);
// on beats the chord point moves to the two strongest pitch classes by the minimal voice leading (shortest pairing), leaving a
// trail on the strip - voice crossings reflect off the unison edge. Spectrum swells the strip width around the loop, kick
// sends a pulse round it, the strip rolls about its centre line once per 16 beats (faster in a build), drop = tritone jump.
export class Mobius extends World {
  static title = 'MOBIUS'; static flavors = { psy: 1.2, techno: .7, peak: .9 }; static calm = .8;
  constructor(s) {
    super(s); this.NC = 64; this.NE = 25; const NC = this.NC, NE = this.NE, f = [];
    for (let i = 0; i < NC; i++) for (let j = 0; j < NE - 1; j++) {
      if (i < NC - 1) f.push([i * NE + j, (i + 1) * NE + j, (i + 1) * NE + j + 1, i * NE + j + 1]);
      else f.push([i * NE + j, NE - 1 - j, NE - 2 - j, i * NE + j + 1]);                 // seam: glue with the flip
    }
    this.w = this.wire(NC * NE, f, .025); this.co = new Float32Array(NC * NE * 3); this.rgba = new Float32Array(NC * NE * 4);
    this.PS = 24; this.NT = 9 * this.PS; this.hist = [];                                 // trail = the last 8 voice-leading moves + the current one
    this.tr = this.lines(1, this.NT, false, .08); this.trP = new Float32Array(this.NT * 3); this.trC = new Float32Array(this.NT * 4);
    this.cu = this.lines(3, 24, false, .06); this.cuP = new Float32Array(72 * 3); this.cuC = new Float32Array(72 * 4);
    this.raw = new Float32Array(12); this.ch = new Float32Array(12); this.sp = new Float32Array(SPEC_N);
    this.x0 = 0; this.y0 = 7; this.dx = 0; this.dy = 0; this.chB = -99; this.lastBeat = null; this.flash = 0; this.e = 0; this.bs = 0;
    this.M = rotm('z', 0); this.hw = .5; this.spin = 0; this.W = 2; this.R = 5; this.lay = 0; this.ce = [0, 0];
  }
  dyad(x, y) { let e = mod(y - x, 12), c = mod(x + e / 2, 12); if (c >= 6) { c -= 6; e = 12 - e; } this.ce[0] = c; this.ce[1] = e; return this.ce; }
  pt(c, e, out, o) {
    const th = TAU * c / 6, w = (e - 6) / 6, h = this.hw * th + this.spin, ch = Math.cos(h), sh = Math.sin(h);
    const Wd = this.W * (1 + .3 * specLoop(this.sp, c / 6));
    let gx, gy, gz, nx, ny, nz, bx, by, bz;
    if (this.lay < 2) { gx = this.R * Math.cos(th); gy = this.R * Math.sin(th); gz = 0; nx = Math.cos(th); ny = Math.sin(th); nz = 0; bx = 0; by = 0; bz = 1; }
    else {                                                                               // centre line = trefoil (2,3) knot
      const K = (a) => { const r = 4 + 1.5 * Math.cos(3 * a); return [r * Math.cos(2 * a), r * Math.sin(2 * a), 1.5 * Math.sin(3 * a)]; };
      const G = K(th), A = K(th + .002), Z = K(th - .002);
      let tx = A[0] - Z[0], ty = A[1] - Z[1], tz = A[2] - Z[2]; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
      const mx = Math.cos(3 * th) * Math.cos(2 * th), my = Math.cos(3 * th) * Math.sin(2 * th), mz = Math.sin(3 * th);
      bx = ty * mz - tz * my; by = tz * mx - tx * mz; bz = tx * my - ty * mx; const bl = Math.hypot(bx, by, bz); bx /= bl; by /= bl; bz /= bl;
      nx = by * tz - bz * ty; ny = bz * tx - bx * tz; nz = bx * ty - by * tx; gx = G[0]; gy = G[1]; gz = G[2];
    }
    const k = w * Wd, x = gx + k * (ch * nx + sh * bx), y = gy + k * (ch * ny + sh * by), z = gz + k * (ch * nz + sh * bz), M = this.M;
    out[o] = M[0] * x + M[1] * y + M[2] * z; out[o + 1] = M[3] * x + M[4] * y + M[5] * z; out[o + 2] = M[6] * x + M[7] * y + M[8] * z;
  }
  update(F, D, now) {
    const L = D.pal.list(now), vt = this.variant % 3, B = D.B, kick = F.kick_env;
    chroma(F.spectrum, this.raw); for (let p = 0; p < 12; p++) this.ch[p] += (this.raw[p] - this.ch[p]) * .08;
    for (let i = 0; i < SPEC_N; i++) this.sp[i] += (F.spectrum[i] - this.sp[i]) * .12;
    this.e = lerp(this.e, F.energy, .05); this.bs = lerp(this.bs, F.bass, .1);
    this.lay = vt === 2 ? 2 : 0; this.hw = vt === 1 ? 1.5 : .5; this.R = 5; this.W = (vt === 2 ? .85 : vt === 1 ? 1.7 : 2.1) * (1 + .15 * this.bs);
    this.spin = this.advance(B, TAU / 16 * (.4 + 1.6 * F.build)) + this.seed;
    this.M = mmul(rotm('z', TAU * B / 48), rotm('x', vt === 2 ? .3 : .5 + .15 * Math.sin(TAU * B / 64)));
    // harmonic rhythm: chord point -> two strongest pitch classes, minimal voice leading
    const tp = smooth((B - this.chB) / .6), cx = this.x0 + this.dx * tp, cy = this.y0 + this.dy * tp;
    let jump = false;
    if (this.seenDrop !== D.rig.dropB) { this.seenDrop = D.rig.dropB; if (B - D.rig.dropB < 1) { jump = true; this.flash = 1; } }
    if (F.beat_count !== this.lastBeat || jump) {
      this.lastBeat = F.beat_count; const every = F.state === 'breakdown' ? 4 : F.energy > .5 ? 1 : 2;
      if (jump || mod(F.beat_count, every) === 0) {
        let p1 = 0, p2 = 1;
        for (let p = 0; p < 12; p++) if (this.ch[p] > this.ch[p1]) p1 = p;
        p2 = (p1 + 7) % 12; for (let p = 0; p < 12; p++) if (p !== p1 && this.ch[p] > this.ch[p2]) p2 = p;
        if (this.ch[p1] < .05) { p1 = Math.round(cx) + 7; p2 = Math.round(cy) + 7; }        // silence: drift round the circle of fifths
        if (jump) p2 = p1 + 6;
        const d = (a, b) => mod(b - a + 6, 12) - 6;
        const a1 = Math.abs(d(cx, p1)) + Math.abs(d(cy, p2)), a2 = Math.abs(d(cx, p2)) + Math.abs(d(cy, p1));
        this.hist.push([this.x0, this.y0, this.dx, this.dy]); if (this.hist.length > 8) this.hist.shift();
        this.x0 = cx; this.y0 = cy; this.chB = B;
        if (a1 <= a2) { this.dx = d(cx, p1); this.dy = d(cy, p2); } else { this.dx = d(cx, p2); this.dy = d(cy, p1); }
      }
    }
    this.flash *= .96;
    // strip
    const NC = this.NC, NE = this.NE, ph = mod(B / 4, 1);
    for (let i = 0; i < NC; i++) {
      const c = 6 * i / NC, pu = mod(i / NC - ph, 1), pulse = kick * .9 * Math.exp(-Math.min(pu, 1 - pu) * 16);
      for (let j = 0; j < NE; j++) {
        const e = 12 * j / (NE - 1), o = i * NE + j; this.pt(c, e, this.co, o * 3);
        const h = chAt(this.ch, c - e / 2) * chAt(this.ch, c + e / 2), ei = e % 1 === 0 ? e : -1;
        const edge = j === 0 || j === NE - 1 ? .35 : ei === 6 ? .2 : [3, 4, 5, 7, 8, 9].includes(ei) ? .1 : 0;
        put4(this.rgba, o, D.pal.at(e / 24 + c / 12 + now * .02, now, L), .08 + .12 * this.e + 1.8 * h + edge + pulse + .8 * this.flash * (ei === 6));
      }
    }
    this.w.push(this.co, this.rgba);
    // trail of the moving dyad
    // (sampled from the move history, so it is smooth at any frame rate)
    const ce = this.dyad(cx, cy), tcol = D.pal.at(.5 + now * .03, now, L), PS = this.PS, hl = this.hist.length;
    const tp2 = smooth((B - this.chB) / .6);
    for (let m = 0; m < 9; m++) {
      const mv = m === 8 ? [this.x0, this.y0, this.dx, this.dy] : this.hist[hl - 8 + m], miss = !mv, h0 = this.hist[0] || [this.x0, this.y0, 0, 0];
      for (let q = 0; q < PS; q++) {
        const k = m * PS + q, f = q / (PS - 1) * (m === 8 ? tp2 : 1), age = (m + f) / 9;
        const d = miss ? this.dyad(h0[0], h0[1]) : this.dyad(mv[0] + mv[2] * f, mv[1] + mv[3] * f);
        this.pt(d[0], d[1], this.trP, k * 3); put4(this.trC, k, tcol, miss ? 0 : (.1 + 1.8 * age * age) * (1 + kick));
      }
    }
    this.dyad(cx, cy);
    this.tr.push(this.trP, this.trC, .08 * (1 + .5 * kick));
    // cursor ring + the two voice-leading paths to the unisons {x,x} and {y,y}
    const cc = D.pal.at(.25, now, L);
    for (let m = 0; m < 24; m++) { const a = m / 23 * TAU, rr = .18 + .12 * kick + .2 * this.flash; this.pt(ce[0] + rr * Math.cos(a), ce[1] + rr * 3 * Math.sin(a), this.cuP, m * 3); put4(this.cuC, m, cc, 2 + 2 * kick); }
    for (let v = 0; v < 2; v++) {
      const col = D.pal.at(v ? .7 : .9, now, L);
      for (let m = 0; m < 24; m++) {
        const f = m / 23, q = v ? this.dyad(cx, cy + (cx - cy) * f) : this.dyad(cx + (cy - cx) * f, cy), o = 24 + v * 24 + m;
        this.pt(q[0], q[1], this.cuP, o * 3); put4(this.cuC, o, col, (.3 + .9 * (1 - f)) * (.6 + F.snare_env + (v ? F.hat_env : F.kick_env) * .6));
      }
    }
    this.cu.push(this.cuP, this.cuC);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: vt === 2 ? 19 : 18, el: [.8, .3], lens: 30, roll: .5 };
  }
}

// ================================================================================================ HOPF
// Math: the Hopf fibration S^3 -> S^2. Over a base point with polar angle 2eta and azimuth phi, the fibre is the great circle
// (z1, z2) = (cos eta e^{i(t+phi)}, sin eta e^{it}), t in [0, 2pi). It is rotated in R^4 - by an SU(2) rotation (z1,z2) ->
// (c z1 - s z2, s z1 + c z2), which permutes fibres, and by a tilt in the x1-x4 plane - then stereographically projected
// p = (x1,x2,x3)/(1-x4): every pair of fibres is a pair of linked circles; a circle of base points gives a Villarceau torus.
// Music: five families of base points = the five bands (sub..high); a band's level moves its base circle (latitude / cap radius)
// and lights its fibres; the SU(2) rotation is beat-locked (one turn per 32 beats), kick sends a pulse along every fibre and
// kicks the azimuths, energy tilts the projection, build spins the families, a drop swings the tilt through half a turn.
export class Hopf extends World {
  static title = 'HOPF'; static flavors = { psy: 1.5, techno: .7, peak: 1 }; static calm = .65;
  constructor(s) {
    super(s); this.K = 60; this.N = 72; this.l = this.lines(this.K, this.N, true, .045);
    this.P = new Float32Array(this.K * this.N * 3); this.C = new Float32Array(this.K * this.N * 4);
    this.b = new Float32Array(5); this.e = 0; this.drot = 0; this.dtgt = 0; this.ct = new Float32Array(this.N); this.st = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) { this.ct[i] = Math.cos(i / this.N * TAU); this.st[i] = Math.sin(i / this.N * TAU); }
  }
  update(F, D, now) {
    const L = D.pal.list(now), vt = this.variant % 3, B = D.B, kick = F.kick_env, bands = BANDS(F);
    for (let k = 0; k < 5; k++) this.b[k] += (bands[k] - this.b[k]) * .08;
    this.e = lerp(this.e, F.energy, .05);
    if (this.seenDrop !== D.rig.dropB) { this.seenDrop = D.rig.dropB; if (B - D.rig.dropB < 1) this.dtgt += Math.PI; }
    this.drot += (this.dtgt - this.drot) * .03;
    const spinAcc = this.advance(B, TAU / 32 * (1 + 3 * F.build));
    const al = TAU * B / 32 + this.seed, ca = Math.cos(al), sa = Math.sin(al);
    const be = .35 * Math.sin(TAU * B / 64) + .5 * this.e + this.drot, cb = Math.cos(be), sb = Math.sin(be);
    const S = 1.9, Rm = 8.5, pulseT = mod(B, 1);
    for (let f = 0; f < this.K; f++) {
      const k = Math.floor(f / 12), m = f % 12, bk = this.b[k];
      let X, Y, Z;
      if (vt === 0) {                                                                     // nested Villarceau tori: latitude circles
        const th = Math.PI * (k + 1) / 6 + .25 * (bk - .3), az = TAU * m / 12 + (k % 2 ? 1 : -1) * spinAcc * (1 + k * .3) + .3 * k;
        Z = Math.cos(th); X = Math.sin(th) * Math.cos(az); Y = Math.sin(th) * Math.sin(az);
      } else if (vt === 1) {                                                              // loxodrome spiral of base points
        const th = Math.PI * (f + .5) / this.K, az = 2.399963 * f + spinAcc + 1.5 * th * (1 + this.b[1]);
        Z = Math.cos(th); X = Math.sin(th) * Math.cos(az); Y = Math.sin(th) * Math.sin(az);
      } else {                                                                            // five caps around five axes: five linked tori
        const A = 1.05, Bt = TAU * k / 5 + spinAcc * .5, rho = .22 + .55 * bk, az = TAU * m / 12 + spinAcc * (k % 2 ? 1 : -1);
        const cx = Math.sin(A) * Math.cos(Bt), cy = Math.sin(A) * Math.sin(Bt), cz = Math.cos(A);
        const e1x = Math.cos(A) * Math.cos(Bt), e1y = Math.cos(A) * Math.sin(Bt), e1z = -Math.sin(A), e2x = -Math.sin(Bt), e2y = Math.cos(Bt);
        const cr = Math.cos(rho), sr = Math.sin(rho), cz2 = Math.cos(az), sz2 = Math.sin(az);
        X = cr * cx + sr * (cz2 * e1x + sz2 * e2x); Y = cr * cy + sr * (cz2 * e1y + sz2 * e2y); Z = cr * cz + sr * (cz2 * e1z);
      }
      const eta = Math.acos(clamp(Z, -1, 1)) / 2, phi = Math.atan2(Y, X), ce = Math.cos(eta), se = Math.sin(eta), cp = Math.cos(phi), sp = Math.sin(phi);
      const col = D.pal.at(k / 5 + (vt === 1 ? f / this.K * .5 : 0) + now * .02, now, L);
      const gb = (.22 + .9 * bk + .25 * this.e) * (vt === 0 || k === F.beat_count % 5 ? 1 + .8 * kick : 1);
      for (let i = 0; i < this.N; i++) {
        const ct = this.ct[i], st = this.st[i], o = f * this.N + i;
        // z1 = ce e^{i(t+phi)}, z2 = se e^{it}
        let x1 = ce * (ct * cp - st * sp), x2 = ce * (st * cp + ct * sp), x3 = se * ct, x4 = se * st;
        const y1 = ca * x1 - sa * x3, y2 = ca * x2 - sa * x4, y3 = sa * x1 + ca * x3, y4 = sa * x2 + ca * x4;  // SU(2)
        x1 = cb * y1 - sb * y4; x4 = sb * y1 + cb * y4; x2 = y2; x3 = y3;                                   // x1-x4 tilt
        const d = Math.max(1e-3, 1 - x4); let px = x1 / d * S, py = x2 / d * S, pz = x3 / d * S;
        const rad = Math.hypot(px, py, pz) || 1e-6, sc = Rm * Math.tanh(rad / Rm) / rad;
        this.P[o * 3] = px * sc; this.P[o * 3 + 1] = py * sc; this.P[o * 3 + 2] = pz * sc;
        const u = mod(i / this.N - pulseT + f * .013, 1), pulse = 2.2 * kick * Math.exp(-Math.min(u, 1 - u) * 22);
        put4(this.C, o, col, (gb + pulse) * Math.exp(-Math.max(0, rad - 5) / 2));
      }
    }
    this.l.push(this.P, this.C, .045 * (1 + .4 * kick));
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 22, el: [.45, .4], lens: 30, roll: .5 };
  }
}

// ================================================================================================ KLEIN
// Math (three variants on one (u,v) grid, u,v in [0,2pi]):
//  0  the Klein bottle embedded in R^4: ((R + r cos v) cos u, (R + r cos v) sin u, r sin v cos(u/2), r sin v sin(u/2)),
//     rotated in the x-w and z-w planes and perspective-projected to R^3 (the immersion morphs as the 4D angle turns);
//  1  the figure-8 immersion ((a + cos hu sin v - sin hu sin 2v) cos u, (...) sin u, sin hu sin v + cos hu sin 2v), with
//     h = 1/2 or 3/2 half-twists (both close up as Klein bottles; h glides between them every 8 bars);
//  2  Boy's surface (RP^2) by the Bryant-Kusner formula on the disc |z| <= rho, z^6 + sqrt5 z^3 - 1 in the denominators.
// Music: the 4D rotation is beat-locked (x-w turns once per 32 beats) and pushed by energy; the mirrored spectrum swells the
// tube radius / cross-section along u; kick sends a bright ring along v; a build opens Boy's disc (rho shrinks) and the
// drop snaps it shut (and turns the 4D view a half turn).
export class Klein extends World {
  static title = 'KLEIN'; static flavors = { psy: 1.3, techno: 1, peak: 1 }; static calm = .55;
  constructor(s) {
    super(s); this.NU = 96; this.NV = 28; const NU = this.NU, NV = this.NV, f = [], C = NV + 1;
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) f.push([i * C + j, (i + 1) * C + j, (i + 1) * C + j + 1, i * C + j + 1]);
    const n = (NU + 1) * C; this.w = this.wire(n, f, .025); this.raw = new Float32Array(n * 3); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
    this.sp = new Float32Array(SPEC_N); this.e = 0; this.bs = 0; this.drot = 0; this.dtgt = 0; this.h = .5; this.rho = 1; this.sc = 1; this.cen = [0, 0, 0]; this.snap = 0;
  }
  update(F, D, now) {
    const L = D.pal.list(now), vt = this.variant % 3, B = D.B, kick = F.kick_env, NU = this.NU, NV = this.NV, C = NV + 1;
    for (let i = 0; i < SPEC_N; i++) this.sp[i] += (F.spectrum[i] - this.sp[i]) * .12;
    this.e = lerp(this.e, F.energy, .05); this.bs = lerp(this.bs, F.bass, .1);
    if (this.seenDrop !== D.rig.dropB) { this.seenDrop = D.rig.dropB; if (B - D.rig.dropB < 1) { this.dtgt += Math.PI; this.snap = 1; } }
    this.drot += (this.dtgt - this.drot) * .04; this.snap *= .95;
    this.h += ((Math.floor(F.bar_count / 8) % 2 ? 1.5 : .5) - this.h) * .02;
    this.rho += ((1 - .45 * F.build) * (1 - .15 * (1 - this.snap) * (F.state === 'breakdown')) - this.rho) * .06;
    const a1 = this.advance(B, TAU / 32 * (1 + 1.5 * this.e)) + this.seed + this.drot, a2 = .6 * Math.sin(TAU * B / 64) + .4 * this.e;
    const c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2), wph = mod(B, 1), S5 = Math.sqrt(5);
    const R = this.raw; let mx = 0, my = 0, mz = 0;
    for (let i = 0; i <= NU; i++) {
      const u = TAU * i / NU, spv = specLoop(this.sp, i / NU), ku = .3 * kick * Math.exp(3 * (Math.cos(u - TAU * wph) - 1)), cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= NV; j++) {
        const v = TAU * j / NV, cv = Math.cos(v), sv = Math.sin(v), o = (i * C + j) * 3;
        let X, Y, Z;
        if (vt === 0) {
          const r = 1.25 * (1 + .45 * spv + ku), Rr = 3 + r * cv;
          let x = Rr * cu, y = Rr * su, z = r * sv * Math.cos(u / 2), w = r * sv * Math.sin(u / 2);
          const xw = c1 * x - s1 * w; w = s1 * x + c1 * w; x = xw;                           // x-w rotation
          const zw = c2 * z - s2 * w; w = s2 * z + c2 * w; z = zw;                           // z-w rotation
          const k = 8 / (8 - w); X = x * k; Y = y * k; Z = z * k;
        } else if (vt === 1) {
          const a = 2.4 * (1 + .2 * this.bs), amp = 1 + .5 * spv + ku, hu = this.h * u, ch = Math.cos(hu), sh = Math.sin(hu), s2v = Math.sin(2 * v);
          const rr = a + amp * (ch * sv - sh * s2v); X = rr * cu; Y = rr * su; Z = amp * (sh * sv + ch * s2v);
          const xz = c2 * X - s2 * Z; Z = s2 * X + c2 * Z; X = xz;
        } else {                                                                            // Boy's surface, Bryant-Kusner
          const rh = this.rho * (j / NV) * (1 + .06 * spv), zr = rh * cu, zi = rh * su;
          const z2r = zr * zr - zi * zi, z2i = 2 * zr * zi, z3r = z2r * zr - z2i * zi, z3i = z2r * zi + z2i * zr;
          const z4r = z2r * z2r - z2i * z2i, z4i = 2 * z2r * z2i, z5r = z4r * zr - z4i * zi, z5i = z4r * zi + z4i * zr, z6r = z3r * z3r - z3i * z3i, z6i = 2 * z3r * z3i;
          const dr = z6r + S5 * z3r - 1, di = z6i + S5 * z3i, dd = Math.max(1e-9, dr * dr + di * di);
          const n1r = zr - z5r, n1i = zi - z5i, n2r = zr + z5r, n2i = zi + z5i, n3r = 1 + z6r, n3i = z6i;
          const g1 = -1.5 * (n1i * dr - n1r * di) / dd, g2 = -1.5 * (n2r * dr + n2i * di) / dd, g3 = (n3i * dr - n3r * di) / dd - .5;
          const gg = Math.max(1e-9, g1 * g1 + g2 * g2 + g3 * g3); X = g1 / gg; Y = g2 / gg; Z = g3 / gg;
          const yz = c2 * Y - s2 * Z; Z = s2 * Y + c2 * Z; Y = yz;
        }
        R[o] = X; R[o + 1] = Y; R[o + 2] = Z; mx += X; my += Y; mz += Z;
      }
    }
    // centre + auto-scale (rms radius) so every variant fills the frame
    const n = (NU + 1) * C; mx /= n; my /= n; mz /= n; let ss = 0;
    for (let q = 0; q < n; q++) { const x = R[q * 3] - mx, y = R[q * 3 + 1] - my, z = R[q * 3 + 2] - mz; ss += x * x + y * y + z * z; }
    const tsc = 3.9 / Math.sqrt(ss / n + 1e-9); this.sc += (tsc - this.sc) * .1;
    for (let k = 0; k < 3; k++) this.cen[k] += ([mx, my, mz][k] - this.cen[k]) * .15;
    const M = mmul(rotm('z', TAU * B / 48), rotm('x', .3 * Math.sin(TAU * B / 96)));
    for (let i = 0; i <= NU; i++) {
      const pu = mod(i / NU - mod(B / 2, 1), 1);
      for (let j = 0; j <= NV; j++) {
        const q = i * C + j, x = (R[q * 3] - this.cen[0]) * this.sc, y = (R[q * 3 + 1] - this.cen[1]) * this.sc, z = (R[q * 3 + 2] - this.cen[2]) * this.sc;
        this.co[q * 3] = M[0] * x + M[1] * y + M[2] * z; this.co[q * 3 + 1] = M[3] * x + M[4] * y + M[5] * z; this.co[q * 3 + 2] = M[6] * x + M[7] * y + M[8] * z;
        const pv = mod(j / NV - F.beat_phase, 1), ring = 1.6 * kick * Math.exp(-Math.min(pv, 1 - pv) * 18);
        const g = .22 + .3 * this.e + .7 * specLoop(this.sp, i / NU) + ring + .5 * F.hat_env * Math.exp(-Math.min(pu, 1 - pu) * 20) + 1.5 * this.snap * (j === NV || j === 0);
        put4(this.rgba, q, D.pal.at(i / NU * .5 + j / NV * .2 + now * .02, now, L), g);
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.45, .35], lens: 30, roll: .5 };
  }
}

// ================================================================================================ BRAID
// Math: the Artin braid group B_5. Five strands = five voices (sub, bass, low-mid, mid, high). A braid word is a sequence of
// generators sigma_i^{+-1} (strand in slot i crosses over / under its neighbour in slot i+1); the strand positions at level
// k are the permutation image of sigma_1..sigma_k. A drop applies the full twist Delta^2 (delta = rotate all slots by one,
// five times). Layouts: strands on a cylinder (time going up), the CLOSED braid wrapped round a torus core (Alexander:
// every link is a closed braid - the picture is a link), or the flat textbook diagram.
// Music: one generator per beat, i = the slot of the voice whose band just rose most (novelty), sign = kick (over) vs
// snare (under); breakdown leaves every other beat as the identity; the braid scrolls one level per beat (D.B), each strand is a
// 3-line rope whose thickness and glow follow its band; energy brightens, kick flares the newest crossing.
export class Braid extends World {
  static title = 'BRAID'; static flavors = { psy: 1.1, techno: 1.2, peak: 1.1 }; static calm = .5;
  constructor(s) {
    super(s); this.n = 5; this.W = 16; this.PER = 12; this.N = this.W * this.PER + 1; this.T = 3;
    this.l = this.lines(this.n * this.T, this.N, false, .05); this.P = new Float32Array(this.n * this.T * this.N * 3); this.C = new Float32Array(this.n * this.T * this.N * 4);
    this.RN = 36; this.rg = this.lines(this.W + 1, this.RN, true, .025); this.rP = new Float32Array((this.W + 1) * this.RN * 3); this.rC = new Float32Array((this.W + 1) * this.RN * 4);
    this.b = new Float32Array(5); this.bslow = new Float32Array(5); this.e = 0; this.flash = 0; this.shiftQ = 0;
    const id = Int8Array.from([0, 1, 2, 3, 4]); this.perms = [id]; this.gens = [];
    for (let k = 0; k < this.W; k++) { const i = Math.floor(Math.random() * (this.n - 1)); this.push({ t: 1, i, s: Math.random() < .5 ? 1 : -1 }, true); }
    this.lastStep = null;
  }
  push(g, init) {
    const p = this.perms[this.perms.length - 1], q = Int8Array.from(p);
    for (let s = 0; s < this.n; s++) {
      if (g.t === 1) { if (p[s] === g.i) q[s] = g.i + 1; else if (p[s] === g.i + 1) q[s] = g.i; }
      else if (g.t === 2) q[s] = (p[s] + 1) % this.n;
    }
    this.gens.push(g); this.perms.push(q);
    if (!init) { this.gens.shift(); this.perms.shift(); }
  }
  update(F, D, now) {
    const L = D.pal.list(now), vt = this.variant % 3, B = D.B, kick = F.kick_env, bands = BANDS(F), n = this.n, W = this.W;
    for (let k = 0; k < 5; k++) { this.b[k] += (bands[k] - this.b[k]) * .1; this.bslow[k] += (bands[k] - this.bslow[k]) * .015; }
    this.e = lerp(this.e, F.energy, .05);
    if (this.seenDrop !== D.rig.dropB) { this.seenDrop = D.rig.dropB; if (B - D.rig.dropB < 1) { this.shiftQ = n; this.flash = 1; } }
    this.flash *= .97;
    const step = Math.floor(B);
    if (this.lastStep === null) this.lastStep = step;
    if (step !== this.lastStep) {
      this.lastStep = step;
      if (this.shiftQ > 0) { this.shiftQ--; this.push({ t: 2 }); }
      else if ((F.state === 'breakdown' && step % 2) || F.energy < .03) this.push({ t: 0 });
      else {
        let sb = 0, bv = -1e9; for (let s = 0; s < n; s++) { const v = this.b[s] - this.bslow[s] + .15 * this.b[s] + .03 * Math.sin(step * 2.3 + s * 1.7); if (v > bv) { bv = v; sb = s; } }
        let i = this.perms[W][sb]; if (i === n - 1 || (i > 0 && step % 3 === 0)) i--;
        this.push({ t: 1, i, s: F.snare_env > kick ? -1 : 1 });
      }
    }
    const ph = mod(B, 1), H = .8, rho = vt === 1 ? 1.5 : 2.1, Rc = 5.2, rot0 = TAU * B / 32;
    const pos = (slot, bump, lam, out) => {                                              // braid point -> R^3 for this layout
      if (vt === 2) { out[0] = (slot - (n - 1) / 2) * 1.5; out[1] = bump * 1.1; out[2] = (lam - ph - W / 2) * H; return; }
      const a = TAU * slot / n + (vt === 0 ? rot0 : 0), rr = rho + bump;
      if (vt === 0) { out[0] = rr * Math.cos(a); out[1] = rr * Math.sin(a); out[2] = (lam - ph - W / 2) * H; return; }
      const ps = TAU * (lam - ph) / W, lx = rr * Math.cos(a), ly = rr * Math.sin(a);
      out[0] = (Rc + lx) * Math.cos(ps); out[1] = (Rc + lx) * Math.sin(ps); out[2] = ly;
    };
    const p = [0, 0, 0];
    for (let s = 0; s < n; s++) {
      const bs = this.b[s], tr = .04 + .2 * bs + (s < 2 ? .06 * kick : 0), col = D.pal.at(s / n + now * .02, now, L);
      const gs = .2 + .8 * bs + .25 * this.e;
      for (let m = 0; m < this.N; m++) {
        const lam = m / this.PER, k = Math.min(W - 1, Math.floor(lam)), f = lam - k, g = this.gens[k];
        const s0 = this.perms[k][s], s1 = this.perms[k + 1][s], fs = smooth(clamp((f - .05) / .9));
        let slot, side = 0;
        if (g.t === 2 && vt !== 2) slot = s0 + fs;
        else { slot = s0 + (s1 - s0) * fs; if (g.t === 1 && s1 !== s0) side = (s1 > s0 ? 1 : -1) * g.s; else if (g.t === 2) side = 1; }
        const bump = side * .75 * Math.sin(Math.PI * fs);
        pos(slot, bump, lam, p);
        const fade = vt === 1 ? 1 : clamp((lam - ph) / 1.5) * clamp((W - lam + ph) / .8 + .3);
        const g0 = (gs + (lam > W - 1.5 ? 1.6 * kick : 0) + (g.t === 2 ? 1.5 * this.flash : 0) + (side ? .5 * F.hat_env : 0)) * fade;
        const ps = TAU * (lam - ph) / W;
        for (let j = 0; j < this.T; j++) {
          const phi = j * TAU / this.T + lam * .9 + now * .6, cph = Math.cos(phi) * tr, sph = Math.sin(phi) * tr, o = (s * this.T + j) * this.N + m;
          if (vt === 1) { this.P[o * 3] = p[0] + Math.cos(ps) * cph; this.P[o * 3 + 1] = p[1] + Math.sin(ps) * cph; this.P[o * 3 + 2] = p[2] + sph; }
          else { this.P[o * 3] = p[0] + cph; this.P[o * 3 + 1] = p[1] + sph; this.P[o * 3 + 2] = p[2]; }
          put4(this.C, o, col, g0);
        }
      }
    }
    this.l.push(this.P, this.C, .05 * (1 + .3 * kick));
    // level rings (one per beat)
    for (let lv = 0; lv <= W; lv++) {
      const fade = vt === 1 ? 1 : clamp((lv - ph) / 1.5) * clamp((W - lv + ph) / .8 + .3), z = (lv - ph - W / 2) * H, ps = TAU * (lv - ph) / W;
      const g = (.08 + .08 * this.e + (lv === W ? .9 * kick : 0) + .4 * this.flash) * fade, col = D.pal.at(.5 + lv / W * .3 + now * .02, now, L);
      for (let m = 0; m < this.RN; m++) {
        const a = m / this.RN * TAU, o = lv * this.RN + m;
        if (vt === 2) { this.rP[o * 3] = Math.cos(a) * ((n - 1) * .75 + .9); this.rP[o * 3 + 1] = Math.sin(a) * 1.1; this.rP[o * 3 + 2] = z; }
        else if (vt === 0) { this.rP[o * 3] = Math.cos(a) * (rho + 1); this.rP[o * 3 + 1] = Math.sin(a) * (rho + 1); this.rP[o * 3 + 2] = z; }
        else { const lx = Math.cos(a) * (rho + .9); this.rP[o * 3] = (Rc + lx) * Math.cos(ps); this.rP[o * 3 + 1] = (Rc + lx) * Math.sin(ps); this.rP[o * 3 + 2] = Math.sin(a) * (rho + .9); }
        put4(this.rC, o, col, g);
      }
    }
    this.rg.push(this.rP, this.rC);
    this.stage = vt === 1 ? { kind: 'orbit', target: [0, 0, 0], dist: 20, el: [.85, .3], lens: 30, roll: .5 }
      : { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.2, .25], lens: 30, roll: .4 };
  }
}

export const WORLDS_TOPOLOGY = [Tonnetz, Mobius, Hopf, Klein, Braid];
