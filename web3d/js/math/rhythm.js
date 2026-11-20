// AEIOU 3D - math worlds: NUMBER THEORY, GROUP THEORY & THE GEOMETRY OF RHYTHM.
// Five live constructions where integers, residues and symmetry groups are driven by the beat clock and the spectrum.
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const put4 = (a, i, c, g) => { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = g; };
const easeStep = (x) => { const f = Math.floor(x); return f + smooth(x - f); };
const PHI = (1 + Math.sqrt(5)) / 2;
// test hook (harmless in the show): ?mvar=N starts every rhythm world on variant N
const MVAR = (() => { try { return parseInt(new URLSearchParams(location.search).get('mvar') || '0', 10) || 0; } catch (e) { return 0; } })();
// smoothed copy of the 48-bin spectrum + its centroid
function smoothSpec(o, F, k = .12) {
  if (!o.sp) o.sp = new Float32Array(SPEC_N);
  let s = 0, m = 0;
  for (let i = 0; i < SPEC_N; i++) { o.sp[i] += ((F.spectrum[i] || 0) - o.sp[i]) * k; s += o.sp[i]; m += o.sp[i] * i; }
  o.cen = s > 1e-4 ? m / s / (SPEC_N - 1) : .5;
  return o.sp;
}
function dropEdge(o, D) { if (o._seenDrop !== D.rig.dropB) { o._seenDrop = D.rig.dropB; return D.B - D.rig.dropB < 1; } return false; }

// ================================================================================================ 1. NECKLACE
// Euclidean rhythms E(k,n): step i of an n-step cycle is an onset iff (i*k mod n) < k  (Bresenham / Bjorklund: the k onsets
// spread as evenly as possible over n). Seven stacked necklaces (n = 5,7,8,9,12,13,16 / 3..24 / primes) form a bowl;
// each draws its rhythm polygon (onset -> next onset), its step spikes and a playhead.
// Music: all rings loop in one bar (polyrhythm) or step in 16ths (polymeter, variant 1); the playhead is D.B; the onset count
// k of each ring is re-chosen on every beat from energy + that ring's spectrum slice (busier music = denser necklaces,
// breakdown thins them); an onset flares as the playhead crosses it (brighter with the kick); drop flings the rings apart.
export class Necklace extends World {
  static title = 'NECKLACE'; static flavors = { psy: 1, techno: 1.5, peak: 1.2 }; static calm = .45;
  constructor(s) {
    super(s); this.variant = MVAR; this.R = 7; this.NM = 24; this.CN = 96;
    const R = this.R, NM = this.NM;
    this.circ = this.lines(R, this.CN, true, .03); this.cP = new Float32Array(R * this.CN * 3); this.cC = new Float32Array(R * this.CN * 4);
    this.poly = this.lines(R, NM, true, .07); this.pP = new Float32Array(R * NM * 3); this.pC = new Float32Array(R * NM * 4);
    this.spk = this.lines(R * NM, 2, false, .06); this.sP = new Float32Array(R * NM * 6); this.sC = new Float32Array(R * NM * 8);
    this.spine = this.lines(1, R, false, .05); this.qP = new Float32Array(R * 3); this.qC = new Float32Array(R * 4);
    this.k = new Int32Array(R).fill(3); this.pg = new Float32Array(R * NM * 2); this.lastBeat = null; this.burst = 0; this.esm = 0;
  }
  sets() { return [[5, 7, 8, 9, 12, 13, 16], [3, 4, 6, 8, 12, 16, 24], [5, 7, 11, 13, 17, 19, 23]][this.variant % 3]; }
  update(F, D, now) {
    const L = D.pal.list(now), R = this.R, NM = this.NM, ns = this.sets(), sp = smoothSpec(this, F), v = this.variant % 3;
    this.esm += (F.energy - this.esm) * .05;
    if (dropEdge(this, D)) this.burst = 1;
    this.burst *= .97;
    if (F.beat_count !== this.lastBeat) {                         // re-choose the onset counts on the beat
      this.lastBeat = F.beat_count;
      for (let j = 0; j < R; j++) {
        const n = ns[j]; let band = 0; const b0 = Math.floor(j / R * SPEC_N), b1 = Math.floor((j + 1) / R * SPEC_N);
        for (let b = b0; b < b1; b++) band += sp[b] / (b1 - b0);
        let e = .12 + .5 * this.esm + .5 * band + .25 * F.build + .25 * this.burst;
        if (F.state === 'breakdown') e *= .55;
        this.k[j] = clamp(Math.round(n * e), 1, n - 1);
      }
    }
    for (let j = 0; j < R; j++) {
      const n = ns[j], k = this.k[j], r = 1.5 + j * .95, cyc = v === 1 ? n / 4 : 4;      // beats per cycle
      const zr = -2.6 + .085 * r * r + this.burst * (j - 3) * 1.2 + F.build * (j - 3) * .25;
      const tilt = v === 2 ? .22 * Math.sin(TAU * D.B / 32 + j * 1.3) : 0, tc = Math.cos(tilt), ts = Math.sin(tilt);
      const spin = (j % 2 ? 1 : -1) * this.burst * 1.5;
      const cur = mod(D.B / cyc, 1) * n;                           // playhead in steps
      const band = sp[Math.min(SPEC_N - 1, Math.floor((j + .5) / R * SPEC_N))];
      const col = D.pal.at(j / R * .8 + now * .02, now, L), colH = D.pal.at(j / R * .8 + .45, now, L);
      // local helper: place (x,y,z) of the ring frame into world (tilt about x, then lift)
      const W = (out, o, a, rad, dz) => { const x = Math.cos(a + spin) * rad, y = Math.sin(a + spin) * rad; out[o] = x; out[o + 1] = y * tc - dz * ts; out[o + 2] = zr + y * ts + dz * tc; };
      // base circle, brightest under the playhead
      const ca = cur / n * TAU;
      for (let i = 0; i < this.CN; i++) {
        const a = i / this.CN * TAU, o = j * this.CN + i, da = mod(ca - a, TAU);
        W(this.cP, o * 3, a, r, 0); put4(this.cC, o, col, .14 + .25 * band + 1.1 * Math.exp(-da * 3) * (.3 + .7 * F.energy));
      }
      // step spikes + polygon
      let last = 0;
      for (let i = 0; i < NM; i++) {
        const o = j * NM + i;
        if (i >= n) {                                              // unused slot: collapse onto step 0, dark
          this.sP.copyWithin(o * 6, j * NM * 6, j * NM * 6 + 6); put4(this.sC, o * 2, col, 0); put4(this.sC, o * 2 + 1, col, 0);
          this.pg[o * 2] += (this.pg[(j * NM + n - 1) * 2] - this.pg[o * 2]) * .25; this.pg[o * 2 + 1] += (this.pg[(j * NM + n - 1) * 2 + 1] - this.pg[o * 2 + 1]) * .25;
          W(this.pP, o * 3, Math.atan2(this.pg[o * 2 + 1], this.pg[o * 2]), Math.hypot(this.pg[o * 2], this.pg[o * 2 + 1]), 0);
          put4(this.pC, o, colH, 0); continue;
        }
        const on = ((i * k) % n) < k, a = i / n * TAU, dist = mod(cur - i, n);
        const flash = on ? Math.exp(-dist * 2.2) * (.5 + 1.2 * F.kick_env) : 0;
        if (on) last = i;
        const len = on ? .35 + .5 * band + 1.1 * flash : .12;
        W(this.sP, o * 6, a, r, 0); W(this.sP, o * 6 + 3, a, r + len * .7, len);
        const gs = on ? .55 + .4 * this.esm + 2.6 * flash : .12;
        put4(this.sC, o * 2, col, gs * .6); put4(this.sC, o * 2 + 1, on ? colH : col, gs);
        // polygon vertex i sits on the latest onset (so the closed loop traces onset -> onset), eased
        const la = last / n * TAU, tx = Math.cos(la) * r * .985, ty = Math.sin(la) * r * .985;
        this.pg[o * 2] += (tx - this.pg[o * 2]) * .25; this.pg[o * 2 + 1] += (ty - this.pg[o * 2 + 1]) * .25;
        W(this.pP, o * 3, Math.atan2(this.pg[o * 2 + 1], this.pg[o * 2]), Math.hypot(this.pg[o * 2], this.pg[o * 2 + 1]), 0);
        const dl = mod(cur - last, n);
        put4(this.pC, o, colH, .25 + .3 * this.esm + 1.1 * Math.exp(-dl * 1.5) * (.3 + F.kick_env) + .3 * F.snare_env * (j % 2));
      }
      W(this.qP, j * 3, ca, r, .05); put4(this.qC, j, colH, .8 + 1.5 * F.kick_env);
    }
    this.circ.push(this.cP, this.cC); this.poly.push(this.pP, this.pC, .045 * (1 + .5 * F.kick_env)); this.spk.push(this.sP, this.sC); this.spine.push(this.qP, this.qC);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.85, .3], lens: 30, roll: .4 };
  }
}

// ================================================================================================ 2. TIMES TABLE
// Modular multiplication on a circle: N = 180 residues, chord  i -> m*i (mod N)  (m real: chord from angle 2*pi*i/N to
// 2*pi*m*i/N). m = 2 is the cardioid, 3 the nephroid, 4 the 3-cusped epicycloid... Five layers stacked in z use m + l*dm,
// each chord bowed out of its plane, so the envelope becomes a 3D surface family.
// Music: m holds an integer for three beats of each bar and morphs to the next multiplier on beat 4 (beat-locked integer
// sequence); dm (layer splay) grows with the build and bursts on the drop; each chord's bow height and glow = the spectrum
// bin of its residue; a playhead sweeps the residues once per beat and flashes with the kick; energy deepens the bows.
export class TimesTable extends World {
  static title = 'TIMES TABLE'; static flavors = { psy: 1.5, techno: .9, peak: 1.1 }; static calm = .6;
  constructor(s) {
    super(s); this.variant = MVAR; this.N = 180; this.Ly = 5; this.S = 7;
    this.ch = this.lines(this.Ly * this.N, this.S, false, .02); this.P = new Float32Array(this.Ly * this.N * this.S * 3); this.C = new Float32Array(this.Ly * this.N * this.S * 4);
    this.rim = this.lines(this.Ly, this.N, true, .04); this.rP = new Float32Array(this.Ly * this.N * 3); this.rC = new Float32Array(this.Ly * this.N * 4);
    this.burst = 0; this.esm = 0; this.bsm = 0;
  }
  update(F, D, now) {
    const L = D.pal.list(now), N = this.N, Ly = this.Ly, S = this.S, sp = smoothSpec(this, F, .15), v = this.variant % 3;
    const SEQ = [[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], [2, 3, 5, 8, 13, 21, 34, 55, 89], [3, 4, 6, 11, 21, 31, 46, 61, 76, 91, 121, 151]][v];
    if (dropEdge(this, D)) this.burst = 1;
    this.burst *= .975; this.esm += (F.energy - this.esm) * .05; this.bsm += (F.build - this.bsm) * .05;
    const bar = D.B / 4, kb = Math.floor(bar), f = smooth(clamp((bar - kb - .75) * 4));
    const m0 = SEQ[mod(kb, SEQ.length)], m1 = SEQ[mod(kb + 1, SEQ.length)];
    const m = m0 + (m1 - m0) * f, dm = .04 + .35 * this.bsm + .8 * this.burst, head = mod(D.B, 1);
    for (let l = 0; l < Ly; l++) {
      const ml = m + (l - (Ly - 1) / 2) * dm, u = (l - (Ly - 1) / 2) / ((Ly - 1) / 2);
      let Rl, zl;                                                   // layer placement per variant
      if (v === 0) { Rl = 5.2; zl = u * 2.4; } else if (v === 1) { const lat = u * .75; Rl = 5.6 * Math.cos(lat); zl = 5.6 * Math.sin(lat); } else { Rl = 5.8 - 1.0 * (u + 1); zl = u * 2.4; }
      const sign = v === 1 ? (u >= 0 ? 1 : -1) : (l % 2 ? -1 : 1), colL = D.pal.at(l / Ly * .6 + now * .02, now, L);
      for (let i = 0; i < N; i++) {
        const a = i / N * TAU, b = ml * a, ax = Math.cos(a) * Rl, ay = Math.sin(a) * Rl, bx = Math.cos(b) * Rl, by = Math.sin(b) * Rl;
        const cl = Math.hypot(bx - ax, by - ay) / (2 * Rl), bin = Math.min(SPEC_N - 1, Math.floor((1 - Math.abs(2 * i / N - 1)) * (SPEC_N - 1)));
        const h = sign * (.12 + (1.1 * sp[bin] + .2) * (.4 + .9 * this.esm)) * cl * (1 + 1.5 * this.burst);
        const dh = mod(head - i / N, 1), flash = Math.exp(-dh * 18) * (.25 + 1.4 * F.kick_env);
        const g = .1 + .5 * sp[bin] * sp[bin] + .8 * flash, col = D.pal.at(i / N * .5 + l * .12 + now * .03, now, L);
        for (let s = 0; s < S; s++) {
          const t = s / (S - 1), o = (l * N + i) * S + s, bow = Math.sin(Math.PI * t);
          this.P[o * 3] = ax + (bx - ax) * t; this.P[o * 3 + 1] = ay + (by - ay) * t; this.P[o * 3 + 2] = zl + h * bow;
          put4(this.C, o, col, g * (.55 + .45 * bow));
        }
        const ro = l * N + i; this.rP[ro * 3] = ax; this.rP[ro * 3 + 1] = ay; this.rP[ro * 3 + 2] = zl;
        put4(this.rC, ro, colL, .3 + .3 * this.esm + 1.2 * Math.exp(-dh * 10) * (.3 + F.kick_env));
      }
    }
    this.ch.push(this.P, this.C); this.rim.push(this.rP, this.rC);
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 23, el: [.95, .3], lens: 30, roll: .5 };
  }
}

// ================================================================================================ 3. PHYLLOTAXIS
// Vogel / Fibonacci lattice: seed i at height z_i = 1 - 2(i+.5)/M (sphere; or r = sqrt(i/M) sunflower dome, or ellipsoid
// pine cone), azimuth i*alpha. At the golden angle alpha = 2*pi/phi^2 the seeds pack perfectly and their nearest neighbours
// are i +- F_k (Fibonacci numbers): we draw the two parastichy families. At a rational alpha = 2*pi*p/q (a convergent
// 1/3, 2/5, 3/8, 5/13 ...) the spirals LOCK into q straight rows.
// Music: alpha slides from golden toward a convergent around every downbeat (bar-locked lock-in, deeper with energy, kick,
// and the build - which holds it locked until the drop releases it with a burst); WHICH convergent (q = 3..55) follows the
// spectral centroid (dark sound = few arms, bright = many); seeds bulge by the spectrum bin of their growth index;
// a kick wave runs from the first seed to the last on every beat.
export class Phyllotaxis extends World {
  static title = 'PHYLLOTAXIS'; static flavors = { psy: 1.5, techno: .6, peak: 1 }; static calm = .75;
  constructor(s) {
    super(s); this.variant = MVAR; const M = this.M = 1100;
    this.seg = this.lines(2 * M, 2, false, .045); this.P = new Float32Array(2 * M * 6); this.C = new Float32Array(2 * M * 8);
    this.X = new Float32Array(M * 3); this.lam = 0; this.burst = 0; this.esm = 0; this.conv = [3, 8]; this.convIdx = null;
    const G = TAU / (PHI * PHI), FIB = [2, 3, 5, 8, 13, 21, 34, 55, 89];
    this.nb = []; this.l0 = [];
    for (let v = 0; v < 3; v++) {                                     // neighbour tables at the golden angle, per geometry
      this.geom(v, G, null);
      const nb = new Int32Array(2 * M), l0 = new Float32Array(2 * M), X = this.X;
      for (let i = 0; i < M; i++) {
        let b1 = -1, d1 = 1e9, b2 = -1, d2 = 1e9;
        for (const f of FIB) {
          const j = i + f; if (j >= M) continue;
          const d = Math.hypot(X[j * 3] - X[i * 3], X[j * 3 + 1] - X[i * 3 + 1], X[j * 3 + 2] - X[i * 3 + 2]);
          if (d < d1) { b2 = b1; d2 = d1; b1 = j; d1 = d; } else if (d < d2) { b2 = j; d2 = d; }
        }
        nb[i * 2] = b1; nb[i * 2 + 1] = b2; l0[i * 2] = d1; l0[i * 2 + 1] = d2;
      }
      this.nb.push(nb); this.l0.push(l0);
    }
  }
  geom(v, alpha, F) {                                                 // unit-scale positions (with spectral bulge if F)
    const M = this.M, X = this.X, sp = this.sp;
    for (let i = 0; i < M; i++) {
      const th = i * alpha, u = (i + .5) / M;
      let bulge = 1;
      if (F) {
        const wave = Math.exp(-(((u - F.beat_phase) / .05) ** 2)) * F.kick_env;
        bulge = 1 + .22 * sp[Math.min(SPEC_N - 1, Math.floor(u * SPEC_N))] * (.4 + this.esm) + .12 * wave + .5 * this.burst * (.5 + .5 * Math.sin(i * .37));
      }
      if (v === 0) { const z = 1 - 2 * u, r = Math.sqrt(1 - z * z); X[i * 3] = r * Math.cos(th) * bulge; X[i * 3 + 1] = r * Math.sin(th) * bulge; X[i * 3 + 2] = z * bulge; }
      else if (v === 1) { const r = Math.sqrt(u) * 1.25; X[i * 3] = r * Math.cos(th) * bulge; X[i * 3 + 1] = r * Math.sin(th) * bulge; X[i * 3 + 2] = .55 * (1 - r * r) + (bulge - 1) * .8 - .2; }
      else { const z = 1 - 2 * u, r = Math.sqrt(1 - z * z) * (.75 + .25 * (1 - z) / 2); X[i * 3] = r * Math.cos(th) * bulge * .8; X[i * 3 + 1] = r * Math.sin(th) * bulge * .8; X[i * 3 + 2] = z * 1.25 * bulge; }
    }
  }
  update(F, D, now) {
    const L = D.pal.list(now), M = this.M, v = this.variant % 3; smoothSpec(this, F, .1);
    if (dropEdge(this, D)) this.burst = 1;
    this.burst *= .965; this.esm += (F.energy - this.esm) * .05;
    const CONV = [[1, 3], [2, 5], [3, 8], [5, 13], [8, 21], [13, 34], [21, 55]];
    const ci = Math.floor(D.B / 4 + .5);                              // pick the convergent mid-bar, when the lock is ~0
    if (ci !== this.convIdx) { this.convIdx = ci; this.conv = CONV[clamp(Math.round(1 + this.cen * 7 + (ci % 2)), 0, CONV.length - 1)]; }
    const bp = mod(D.B / 4, 1), dd = Math.min(bp, 1 - bp), env = Math.exp(-((dd / .11) ** 2));
    let lamT = env * (.3 + .45 * this.esm + .5 * F.kick_env) + .9 * F.build;
    if (F.state === 'breakdown') lamT *= .4;
    this.lam += (clamp(lamT) - this.lam) * .12;
    const G = TAU / (PHI * PHI), alpha = G + this.lam * (TAU * this.conv[0] / this.conv[1] - G) + (this.cen - .5) * .0015;
    this.geom(v, alpha, F);
    const sc = [5.6, 6.2, 5.2][v], X = this.X, nb = this.nb[v], l0 = this.l0[v];
    for (let i = 0; i < M; i++) {
      const u = i / M, wave = Math.exp(-(((u - F.beat_phase) / .04) ** 2)) * (.3 + F.kick_env);
      for (let s = 0; s < 2; s++) {
        const o = i * 2 + s, j = nb[o] < 0 ? i : nb[o];
        const ax = X[i * 3] * sc, ay = X[i * 3 + 1] * sc, az = X[i * 3 + 2] * sc, bx = X[j * 3] * sc, by = X[j * 3 + 1] * sc, bz = X[j * 3 + 2] * sc;
        this.P[o * 6] = ax; this.P[o * 6 + 1] = ay; this.P[o * 6 + 2] = az; this.P[o * 6 + 3] = bx; this.P[o * 6 + 4] = by; this.P[o * 6 + 5] = bz;
        const len = Math.hypot(bx - ax, by - ay, bz - az) / (l0[o] * sc + 1e-6), vis = nb[o] < 0 ? 0 : clamp(2.6 - len * .8);
        const g = vis * (.32 + .35 * this.esm + .9 * this.lam * (s === 0) + 1.8 * wave + .5 * F.hat_env * (i % 13 === 0));
        const col = D.pal.at(u * .7 + s * .5 + now * .02, now, L);
        put4(this.C, o * 2, col, g); put4(this.C, o * 2 + 1, col, g);
      }
    }
    this.seg.push(this.P, this.C, .045 * (1 + .4 * F.kick_env));
    this.stage = { kind: 'orbit', target: [0, 0, v === 1 ? -.3 : 0], dist: v === 1 ? 21 : 23, el: [v === 1 ? 1.0 : .45, .35], lens: 30, roll: .5 };
  }
}

// ================================================================================================ 4. HYPERCELL
// The 600-cell: its 120 vertices are the unit icosians = the binary icosahedral group 2I < S^3 (8 of (+-1,0,0,0), 16 of
// (+-1/2)^4, 96 even permutations of (+-phi,+-1,+-1/phi,0)/2), 720 edges at angle pi/5. Variants: its dual 120-cell (600
// vertices = centres of the 600 tetrahedral cells, 1200 edges) and the 24-cell (= binary tetrahedral subgroup 2T).
// Every edge is a great-circle arc on S^3, stereographically projected v -> (x,y,z)/(1 - k w).
// Music (group theory on the beat): each beat applies LEFT multiplication by an order-10 icosian q = cos(pi/5)+sin(pi/5)u,
// each bar a RIGHT multiplication by j (order 4) - both symmetries of the polytope, so it lands on itself every beat and the
// two rotations make a 5-against-4 polyrhythm in SO(4) (eased with smoothstep so it snaps to the grid). The 9 vertex shells
// (by w) glow with their spectrum slice and a beat wave sweeps the shells; the kick pumps the projection; the build zooms
// the projection pole k (flying into the fourth dimension); the drop adds a decaying extra half-turn and a flash.
function qmul(a, b, o) {
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
  o[0] = a0 * b0 - a1 * b1 - a2 * b2 - a3 * b3; o[1] = a0 * b1 + a1 * b0 + a2 * b3 - a3 * b2;
  o[2] = a0 * b2 - a1 * b3 + a2 * b0 + a3 * b1; o[3] = a0 * b3 + a1 * b2 - a2 * b1 + a3 * b0; return o;
}
function polytopes() {
  const V = [], key = new Set(), addV = (p) => { const k = p.map((x) => Math.round(x * 1e4)).join(); if (!key.has(k)) { key.add(k); V.push(p); } };
  for (let a = 0; a < 4; a++) for (const s of [-1, 1]) { const p = [0, 0, 0, 0]; p[a] = s; addV(p); }
  for (let m = 0; m < 16; m++) addV([0, 1, 2, 3].map((b) => (m >> b & 1 ? .5 : -.5)));
  const perms = []; const rec = (p, rest) => { if (!rest.length) { let inv = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) inv++; if (inv % 2 === 0) perms.push(p); return; } rest.forEach((r, i) => rec([...p, r], rest.filter((_, k) => k !== i))); };
  rec([], [0, 1, 2, 3]);
  const base = [PHI / 2, .5, 1 / (2 * PHI), 0];
  for (const pm of perms) for (let m = 0; m < 8; m++) { const p = [0, 0, 0, 0], sg = [m & 1 ? -1 : 1, m & 2 ? -1 : 1, m & 4 ? -1 : 1, 1]; for (let i = 0; i < 4; i++) p[pm[i]] = base[i] * sg[i]; addV(p); }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const E600 = [], nb = V.map(() => new Set());
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (Math.abs(dot(V[i], V[j]) - PHI / 2) < 1e-6) { E600.push([i, j]); nb[i].add(j); nb[j].add(i); }
  // 24-cell: the 24 Hurwitz units (first 24 vertices), edges at dot 1/2
  const V24 = V.slice(0, 24), E24 = [];
  for (let i = 0; i < 24; i++) for (let j = i + 1; j < 24; j++) if (Math.abs(dot(V24[i], V24[j]) - .5) < 1e-6) E24.push([i, j]);
  // 120-cell: centres of the 600 tetrahedra; neighbours share a triangle
  const cells = [];
  for (let i = 0; i < V.length; i++) for (const j of nb[i]) if (j > i) for (const k of nb[i]) if (k > j && nb[j].has(k)) for (const l of nb[i]) if (l > k && nb[j].has(l) && nb[k].has(l)) cells.push([i, j, k, l]);
  const V120 = cells.map((c) => { const p = [0, 0, 0, 0]; for (const i of c) for (let a = 0; a < 4; a++) p[a] += V[i][a]; const n = Math.hypot(...p); return p.map((x) => x / n); });
  const faceMap = new Map(), E120 = [];
  cells.forEach((c, ci) => { for (let d = 0; d < 4; d++) { const f = c.filter((_, x) => x !== d).join(); if (faceMap.has(f)) E120.push([faceMap.get(f), ci]); else faceMap.set(f, ci); } });
  return [{ V, E: E600, name: '600' }, { V: V120, E: E120, name: '120' }, { V: V24, E: E24, name: '24' }];
}
export class Hypercell extends World {
  static title = 'HYPERCELL'; static flavors = { psy: 1.3, techno: 1.2, peak: 1.1 }; static calm = .5;
  constructor(s) {
    super(s); this.variant = MVAR; this.PT = polytopes(); this.EM = Math.max(...this.PT.map((p) => p.E.length)); this.S = 6;
    this.l = this.lines(this.EM, this.S, false, .05); this.P = new Float32Array(this.EM * this.S * 3); this.C = new Float32Array(this.EM * this.S * 4);
    this.R = new Float32Array(600 * 4); this.burst = 0; this.esm = 0; this.bsm = 0;
    this.tq = [0, 0, 0, 0]; this.tv = [0, 0, 0, 0];
  }
  update(F, D, now) {
    const L = D.pal.list(now), v = this.variant % 3, PT = this.PT[v], V = PT.V, E = PT.E, S = this.S, sp = smoothSpec(this, F, .12);
    if (dropEdge(this, D)) this.burst = 1;
    this.burst *= .97; this.esm += (F.energy - this.esm) * .05; this.bsm += (F.build - this.bsm) * .04;
    // left factor: order-10 icosian (600/120-cell) or order-6 Hurwitz unit (24-cell), one symmetry step per beat
    const Be = easeStep(D.B), BarE = easeStep(D.B / 4);
    let ux, uy, uz, th;
    if (v === 2) { ux = uy = uz = 1 / Math.sqrt(3); th = Math.PI / 3 * Be; } else { const s5 = Math.sin(Math.PI / 5); ux = .5 / s5; uy = 1 / (2 * PHI) / s5; uz = 0; th = Math.PI / 5 * Be; }
    th += this.burst * Math.PI;
    const qL = [Math.cos(th), Math.sin(th) * ux, Math.sin(th) * uy, Math.sin(th) * uz];
    const tr = Math.PI / 2 * BarE, ts = TAU * D.B / 128;                  // right: j per bar, slow i-drift
    const qR = qmul([Math.cos(tr), 0, Math.sin(tr), 0], [Math.cos(ts), Math.sin(ts), 0, 0], [0, 0, 0, 0]);
    const Rv = this.R, tq = this.tq, tv = this.tv;
    for (let i = 0; i < V.length; i++) { qmul(qL, V[i], tq); qmul(tq, qR, tv); Rv[i * 4] = tv[0]; Rv[i * 4 + 1] = tv[1]; Rv[i * 4 + 2] = tv[2]; Rv[i * 4 + 3] = tv[3]; }
    const k = .5 + .3 * this.bsm, sc = (v === 2 ? 3.6 : 3.2) * (1 + .08 * F.kick_env + .25 * this.burst), dens = [1, .6, .9][v];
    const bp = F.beat_phase, wpow = .3 + F.kick_env;
    for (let e = 0; e < this.EM; e++) {
      if (e >= E.length) { for (let s = 0; s < S; s++) { const o = e * S + s; this.P[o * 3] = this.P[o * 3 + 1] = this.P[o * 3 + 2] = 0; this.C[o * 4 + 3] = 0; } continue; }
      const [a, b] = E[e], shA = (V[a][0] + 1) / 2, shB = (V[b][0] + 1) / 2;   // shell = position in the 2I orbit layering
      const col = D.pal.at((shA + shB) * .35 + now * .02, now, L);
      for (let s = 0; s < S; s++) {
        const t = s / (S - 1), o = e * S + s;
        let x0 = Rv[a * 4] + (Rv[b * 4] - Rv[a * 4]) * t, x1 = Rv[a * 4 + 1] + (Rv[b * 4 + 1] - Rv[a * 4 + 1]) * t;
        let x2 = Rv[a * 4 + 2] + (Rv[b * 4 + 2] - Rv[a * 4 + 2]) * t, x3 = Rv[a * 4 + 3] + (Rv[b * 4 + 3] - Rv[a * 4 + 3]) * t;
        const sh = shA + (shB - shA) * t, bin = Math.min(SPEC_N - 1, Math.floor(sh * SPEC_N)), rr = (1 + .12 * sp[bin] * (.5 + this.esm)) / Math.hypot(x0, x1, x2, x3);
        x0 *= rr; x1 *= rr; x2 *= rr; x3 *= rr;
        const f = sc / Math.max(.25, 1 - x0 * k);
        this.P[o * 3] = x1 * f; this.P[o * 3 + 1] = x2 * f; this.P[o * 3 + 2] = x3 * f;
        const wave = Math.exp(-(((sh - bp) / .07) ** 2)) * wpow;
        put4(this.C, o, col, dens * ((.28 + .3 * this.esm + 1.3 * sp[bin] + 1.6 * wave) / Math.sqrt(f / sc) + .7 * this.burst));
      }
    }
    this.l.push(this.P, this.C, (v === 2 ? .09 : v === 1 ? .035 : .05) * (1 + .4 * F.kick_env));
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.35, .45], lens: 32, roll: .5 };
  }
}

// ================================================================================================ 5. FORD SPHERES
// Ford spheres over an imaginary quadratic ring O_d (Gaussian Z[i], Eisenstein Z[w], Z[sqrt-2], Z[(1+sqrt-7)/2] - all
// class number 1): for every reduced fraction p/q in O_d, a sphere of radius 1/(2|q|^2) tangent to the complex plane at
// p/q. They never overlap and kiss exactly when |p r - q s| = 1 (the 3D Farey neighbours) - a sphere packing of the
// upper half space by the Bianchi group PSL2(O_d).
// Music: harmonic resonance - the fundamental is the strongest low bin f0; a sphere with denominator norm N lights with the
// spectrum at f0 + log2(N) octaves (its N-th harmonic); integer rhythm - spheres of norm N hop on every N-th beat
// (1 every beat, 2 every other, 3 every third...: all the polyrhythms at once, kick drives the height); a Farey scan
// line crosses the plane once per bar; energy reveals deeper denominators; build lifts the spheres; drop bursts them.
function fordSpheres(d, W, Nmax, count) {
  const wx = d % 4 === 3 ? .5 : 0, wy = d % 4 === 3 ? Math.sqrt(d) / 2 : Math.sqrt(d);    // omega
  const best = new Map(), B = Math.ceil(Math.sqrt(Nmax) / Math.min(1, wy)) + 1;
  for (let qa = -B; qa <= B; qa++) for (let qb = 0; qb <= B; qb++) {
    const qx = qa + qb * wx, qy = qb * wy, N = qx * qx + qy * qy;
    if (N < .5 || N > Nmax + 1e-9 || (qb === 0 && qa < 0)) continue;
    const lim = Math.sqrt(N) * W * 1.5 + 2, PB = Math.ceil(lim / Math.min(1, wy)) + 1;
    for (let pa = -PB * 2; pa <= PB * 2; pa++) for (let pb = -PB; pb <= PB; pb++) {
      const px = pa + pb * wx, py = pb * wy, zx = (px * qx + py * qy) / N, zy = (py * qx - px * qy) / N;
      if (Math.abs(zx) > W || Math.abs(zy) > W) continue;
      const kk = Math.round(zx * 1e5) + ',' + Math.round(zy * 1e5), cur = best.get(kk);
      if (!cur || cur[2] > N + 1e-9) best.set(kk, [zx, zy, N]);
    }
  }
  return [...best.values()].sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]).slice(0, count);
}
export class FordSpheres extends World {
  static title = 'FORD SPHERES'; static flavors = { psy: 1.2, techno: 1, peak: 1 }; static calm = .7;
  constructor(s) {
    super(s); this.variant = MVAR; this.SL = 300; this.BIG = 40; this.W = 1.25; this.SC = 3.6;
    const faces = []; this.slot = []; let n = 0;
    for (let k = 0; k < this.SL; k++) {
      const rings = k < this.BIG ? 3 : 2, res = k < this.BIG ? 36 : 14, b = n;
      for (let r = 0; r < rings; r++) { faces.push([...Array(res).keys()].map((j) => n + j)); n += res; }
      this.slot.push([b, rings, res]);
    }
    this.n = n; this.w = this.wire(n, faces, .035); this.co = new Float32Array(n * 3); this.rgba = new Float32Array(n * 4);
    this.vz = null; this.data = []; this.burst = 0; this.esm = 0; this.bsm = 0; this.f0 = 4;
  }
  update(F, D, now) {
    const L = D.pal.list(now), sp = smoothSpec(this, F, .12), DS = [1, 3, 2, 7], d = DS[this.variant % 4];
    if (this.vz !== this.variant) { this.vz = this.variant; this.data = fordSpheres(d, this.W, 14, this.SL); }
    if (dropEdge(this, D)) this.burst = 1;
    this.burst *= .97; this.esm += (F.energy - this.esm) * .04; this.bsm += (F.build - this.bsm) * .04;
    let mb = 0, mi = 4; for (let i = 1; i < 14; i++) if (sp[i] > mb) { mb = sp[i]; mi = i; }
    this.f0 += (mi - this.f0) * .05;
    const SC = this.SC, Nvis = 4 + 11 * this.esm + 4 * F.build, scan = (mod(D.B / 4, 1) * 2 - 1) * this.W * SC, bc = F.beat_count, rot = TAU * D.B / 32;
    for (let k = 0; k < this.SL; k++) {
      const [b, rings, res] = this.slot[k], dt = this.data[k];
      if (!dt) { for (let j = 0; j < rings * res; j++) { const o = b + j; this.co[o * 3] = this.co[o * 3 + 1] = this.co[o * 3 + 2] = 0; this.rgba[o * 4 + 3] = 0; } continue; }
      const [zx, zy, N] = dt, Ni = Math.round(N), rho0 = SC / (2 * N), cx = zx * SC, cy = zy * SC;
      const bin = Math.round(this.f0 + Math.log2(N) * SPEC_N / 9.06), res_ = bin < SPEC_N ? sp[bin] : 0;
      const since = mod(bc, Ni) + F.beat_phase, hop = Math.exp(-since * 3) * (.2 + .9 * F.kick_env) * (.4 + this.esm);
      const rho = rho0 * (1 + .12 * hop + .4 * this.burst * (1 - 1 / N));
      const cz = rho + hop * rho0 * 1.4 + this.bsm * (1.5 - 1.2 / N) + this.burst * 2 * Math.sin(k * 1.7) ** 2;
      const vis = clamp(Nvis - N + 1), sw = Math.exp(-(((cx - scan) / .5) ** 2));
      const g = vis * (.28 + 2.2 * res_ * res_ + 1.6 * hop + .9 * sw * (.3 + F.snare_env + F.hat_env * .5) + .6 * this.burst) * (F.state === 'breakdown' ? .7 : 1);
      const col = D.pal.at(Math.log2(N) * .23 + now * .02, now, L), colE = D.pal.at(Math.log2(N) * .23 + .5, now, L);
      for (let r = 0; r < rings; r++) {
        const beta = r === 0 ? 0 : rot * (1 + .3 * (Ni % 3)) + (r - 1) * Math.PI / 2 + k;
        for (let j = 0; j < res; j++) {
          const t = j / res * TAU, o = b + r * res + j, ct = Math.cos(t) * rho, st = Math.sin(t) * rho;
          if (r === 0) { this.co[o * 3] = cx + ct; this.co[o * 3 + 1] = cy + st; this.co[o * 3 + 2] = cz; }
          else { this.co[o * 3] = cx + ct * Math.cos(beta); this.co[o * 3 + 1] = cy + ct * Math.sin(beta); this.co[o * 3 + 2] = cz + st; }
          put4(this.rgba, o, r === 0 ? colE : col, g * (r === 0 ? 1 : .75));
        }
      }
    }
    this.w.push(this.co, this.rgba);
    this.stage = { kind: 'orbit', target: [0, 0, .8 + this.bsm], dist: 16, el: [.6, .3], lens: 30, roll: .4 };
  }
}

export const WORLDS_RHYTHM = [Necklace, TimesTable, Phyllotaxis, Hypercell, FordSpheres];
