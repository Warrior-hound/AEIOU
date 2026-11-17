// aeiou visualizer - PHYSICS 3D: live neon physics showpieces (X_*). Each frame: fixed-timestep JS physics
// (spring-mass, Verlet + position-based constraints, rigid bodies, RK4 pendulums, boids, attractor flows),
// a perspective camera composed for the 32:9 wall, and neon lines through the STROKES instanced tube renderer.
// Depth cue: far = dim + thin (4 depth bins for width, continuous brightness). Colour only from the palette
// (9 palette bins mapped by depth/velocity + one hot bin for sparkles). Pure black background, no text.
// Needs js/strokes.js loaded BEFORE this file (hooks STROKES.drawGen like monsters.js). Entries: physics3d + showpiece + strokes.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = x => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const TAU = Math.PI * 2, H = 1 / 120, MAXSTEP = 4;
function mkRng(seed){ let s = ((Math.floor(seed * 1e6) ^ 0x9e3779b9) >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// =====================================================================================================
// 3D -> 2D neon segment builder
// =====================================================================================================
const MAXS = 11000, MAXV = 40000, ND = 4, NC = 10, NB = ND * NC, HOT = 9;
const PV = new Float32Array(MAXV * 4); let nv = 0;                // projected verts: x, y, depth01, perspective scale (0 = behind)
const SG = new Float32Array(MAXS * 4), SVIS = new Float32Array(MAXS), SBIN = new Uint8Array(MAXS); let ns = 0;
const OUT = new Float32Array(MAXS * 8), CNT = new Int32Array(NB), OFF = new Int32Array(NB);
// line widths per depth bin (core, glow px @1080)
const TH = [[3.3, 6.6], [2.5, 5.0], [1.8, 3.7], [1.25, 2.6]];
let cex = 0, cey = 0, cez = 2, crx = 1, cry = 0, crz = 0, cux = 0, cuy = 1, cuz = 0, cfx = 0, cfy = 0, cfz = -1, cF = 1.5, cDn = 1, cDi = 1, cW = 1.9, FIT = 1;

function camSet(ex, ey, ez, tx, ty, tz, fov, dn, df, roll){
  let fx = tx - ex, fy = ty - ey, fz = tz - ez; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  let rx = -fz, ry = 0, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  if(roll){ const c = Math.cos(roll), s = Math.sin(roll);
    const a = rx * c + ux * s, b = ry * c + uy * s, d = rz * c + uz * s;
    ux = ux * c - rx * s; uy = uy * c - ry * s; uz = uz * c - rz * s; rx = a; ry = b; rz = d; }
  cex = ex; cey = ey; cez = ez; crx = rx; cry = ry; crz = rz; cux = ux; cuy = uy; cuz = uz; cfx = fx; cfy = fy; cfz = fz;
  cF = .5 / Math.tan(fov * Math.PI / 360) * FIT; cDn = dn; cDi = 1 / Math.max(.01, df - dn);
}
function V(x, y, z){
  if(nv >= MAXV) return -1;
  const dx = x - cex, dy = y - cey, dz = z - cez, zc = dx * cfx + dy * cfy + dz * cfz, o = nv * 4;
  if(zc < .05){ PV[o + 3] = 0; return nv++; }
  const iz = cF / zc; PV[o] = (dx * crx + dy * cry + dz * crz) * iz; PV[o + 1] = (dx * cux + dy * cuy + dz * cuz) * iz;
  const d = (zc - cDn) * cDi; PV[o + 2] = d < 0 ? 0 : d > 1 ? 1 : d; PV[o + 3] = iz; return nv++;
}
// emit a screen-space segment: d = depth 0..1, c = palette position 0..1 (or HOT), b = brightness
function E(ax, ay, bx, by, d, c, b){
  if(ns >= MAXS || !(b > .006)) return;
  if((ax < -cW && bx < -cW) || (ax > cW && bx > cW) || (ay < -.56 && by < -.56) || (ay > .56 && by > .56)) return;
  const o = ns * 4; SG[o] = ax; SG[o + 1] = ay; SG[o + 2] = bx; SG[o + 3] = by;
  const db = d >= 1 ? ND - 1 : (d * ND) | 0;
  const cb = c >= HOT ? HOT : c <= 0 ? 0 : c >= 1 ? HOT - 1 : (c * HOT) | 0;
  SBIN[ns] = db * NC + cb; SVIS[ns] = Math.min(1.6, b) * (1 - .74 * d); ns++;
}
function S(i, j, c, b){
  if(i < 0 || j < 0) return; const oi = i * 4, oj = j * 4;
  if(PV[oi + 3] === 0 || PV[oj + 3] === 0) return;
  E(PV[oi], PV[oi + 1], PV[oj], PV[oj + 1], (PV[oi + 2] + PV[oj + 2]) * .5, c, b);
}
// polyline / Catmull-Rom curve from scratch arrays: CP (xyz), CC (palette pos), CBv (brightness mul)
const CP = new Float32Array(4096 * 3), CC = new Float32Array(4096), CBv = new Float32Array(4096);
function curve(m, sub, closed, b){
  if(m < 2) return; const nseg = closed ? m : m - 1;
  if(nv + nseg * sub + 2 > MAXV) return;
  const base = nv;
  for(let k = 0; k < nseg; k++){
    const k1 = k, k2 = k + 1 < m ? k + 1 : 0;
    if(sub === 1){ V(CP[k1 * 3], CP[k1 * 3 + 1], CP[k1 * 3 + 2]); continue; }
    const k0 = k > 0 ? k - 1 : (closed ? m - 1 : 0), k3 = k + 2 < m ? k + 2 : (closed ? (k + 2) % m : m - 1);
    const a0 = k0 * 3, a1 = k1 * 3, a2 = (closed ? k2 : Math.min(k + 1, m - 1)) * 3, a3 = k3 * 3;
    for(let j = 0; j < sub; j++){
      const t = j / sub, t2 = t * t, t3 = t2 * t;
      const q0 = -t3 + 2 * t2 - t, q1 = 3 * t3 - 5 * t2 + 2, q2 = -3 * t3 + 4 * t2 + t, q3 = t3 - t2;
      V(.5 * (CP[a0] * q0 + CP[a1] * q1 + CP[a2] * q2 + CP[a3] * q3), .5 * (CP[a0 + 1] * q0 + CP[a1 + 1] * q1 + CP[a2 + 1] * q2 + CP[a3 + 1] * q3),
        .5 * (CP[a0 + 2] * q0 + CP[a1 + 2] * q1 + CP[a2 + 2] * q2 + CP[a3 + 2] * q3));
    }
  }
  if(!closed) V(CP[(m - 1) * 3], CP[(m - 1) * 3 + 1], CP[(m - 1) * 3 + 2]);
  const n = nv - base, tot = closed ? n : n - 1;
  for(let q = 0; q < tot; q++){
    const k = (q / sub) | 0, f = ((q % sub) + .5) / sub, k2 = k + 1 < m ? k + 1 : 0;
    S(base + q, q + 1 < n ? base + q + 1 : base, CC[k] + (CC[k2] - CC[k]) * f, b * (CBv[k] + (CBv[k2] - CBv[k]) * f));
  }
}
function fillC(m, c, bv){ for(let i = 0; i < m; i++){ CC[i] = c; CBv[i] = bv; } }
// hot sparkle star at a 3D point (size in world units)
function spark(x, y, z, sz, b){
  const i = V(x, y, z); if(i < 0) return; const o = i * 4; if(!PV[o + 3]) return;
  const r = sz * PV[o + 3], px = PV[o], py = PV[o + 1], d = PV[o + 2], r2 = r * .4;
  E(px - r, py, px + r, py, d, HOT, b); E(px, py - r, px, py + r, d, HOT, b);
  E(px - r2, py - r2, px + r2, py + r2, d, HOT, b * .7); E(px - r2, py + r2, px + r2, py - r2, d, HOT, b * .7);
}
// screen-facing circle (billboard) at a 3D point
function ring2(x, y, z, rad, n, c, b){
  const i = V(x, y, z); if(i < 0) return; const o = i * 4; if(!PV[o + 3]) return;
  const r = rad * PV[o + 3], px = PV[o], py = PV[o + 1], d = PV[o + 2];
  for(let k = 0; k < n; k++){ const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; E(px + r * Math.cos(a0), py + r * Math.sin(a0), px + r * Math.cos(a1), py + r * Math.sin(a1), d, c, b); }
}

// ------------------------------------------------------------------ small math
function rotM(yaw, pitch, roll, o){      // Ry(yaw) * Rx(pitch) * Rz(roll), row-major
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const a00 = cr, a01 = -sr, a02 = 0, a10 = cp * sr, a11 = cp * cr, a12 = -sp, a20 = sp * sr, a21 = sp * cr, a22 = cp;
  o[0] = cy * a00 + sy * a20; o[1] = cy * a01 + sy * a21; o[2] = cy * a02 + sy * a22;
  o[3] = a10; o[4] = a11; o[5] = a12;
  o[6] = -sy * a00 + cy * a20; o[7] = -sy * a01 + cy * a21; o[8] = -sy * a02 + cy * a22;
  return o;
}
function quatM(x, y, z, w, o){
  o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y - z * w); o[2] = 2 * (x * z + y * w);
  o[3] = 2 * (x * y + z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z - x * w);
  o[6] = 2 * (x * z - y * w); o[7] = 2 * (y * z + x * w); o[8] = 1 - 2 * (x * x + y * y); return o;
}
function quatStep(Q, i, wx, wy, wz, h){          // integrate quaternion Q[i..i+3] (x,y,z,w) by angular velocity
  const x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3], k = .5 * h;
  const nx = x + k * (wx * w + wy * z - wz * y), ny = y + k * (wy * w + wz * x - wx * z), nz = z + k * (wz * w + wx * y - wy * x), nw = w + k * (-wx * x - wy * y - wz * z);
  const l = 1 / (Math.hypot(nx, ny, nz, nw) || 1); Q[i] = nx * l; Q[i + 1] = ny * l; Q[i + 2] = nz * l; Q[i + 3] = nw * l;
}

// ------------------------------------------------------------------ geometry
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map(v => { const l = Math.hypot(...v); return v.map(c => c / l); });
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
function edgesOf(faces){ const set = new Set(), out = []; faces.forEach(f => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = Math.min(a, b) * 1000 + Math.max(a, b); if(!set.has(k)){ set.add(k); out.push([a, b]); } })); return out; }
const SHAPES = {
  cube: { v: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(v => v.map(c => c * .62)), e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] },
  tetra: { v: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(v => v.map(c => c * .62)), e: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] },
  octa: { v: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], e: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]] },
  icosa: { v: ICO_V, e: edgesOf(ICO_F) }
};
// geodesic sphere faces (freq n): array of [a, b, c] vertex triples (unit vectors)
function geodesic(n){
  const out = [], nrm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  ICO_F.forEach(([ia, ib, ic]) => {
    const a = ICO_V[ia], b = ICO_V[ib], c = ICO_V[ic];
    const P = (i, j) => nrm([0, 1, 2].map(k => (a[k] * (n - i - j) + b[k] * i + c[k] * j) / n));
    for(let i = 0; i < n; i++) for(let j = 0; j < n - i; j++){
      out.push([P(i, j), P(i + 1, j), P(i, j + 1)]);
      if(i + j < n - 1) out.push([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]);
    }
  });
  return out;
}
// dodecahedron faces (pentagons, unit vectors) as the dual of the icosahedron
function dodecaFaces(){
  const cen = ICO_F.map(f => { const v = [0, 1, 2].map(k => (ICO_V[f[0]][k] + ICO_V[f[1]][k] + ICO_V[f[2]][k]) / 3); const l = Math.hypot(...v); return v.map(c => c / l); });
  return ICO_V.map((vv, vi) => {
    const fs = ICO_F.map((f, i) => f.indexOf(vi) >= 0 ? i : -1).filter(i => i >= 0);
    let ax = [1, 0, 0]; if(Math.abs(vv[0]) > .9) ax = [0, 1, 0];
    const t1 = [vv[1] * ax[2] - vv[2] * ax[1], vv[2] * ax[0] - vv[0] * ax[2], vv[0] * ax[1] - vv[1] * ax[0]];
    const t2 = [vv[1] * t1[2] - vv[2] * t1[1], vv[2] * t1[0] - vv[0] * t1[2], vv[0] * t1[1] - vv[1] * t1[0]];
    const ang = P => Math.atan2(P[0] * t2[0] + P[1] * t2[1] + P[2] * t2[2], P[0] * t1[0] + P[1] * t1[1] + P[2] * t1[2]);
    fs.sort((a, b) => ang(cen[a]) - ang(cen[b]));
    return fs.map(i => cen[i]);
  });
}
// wire sphere loops: nLat latitude rings + nGc great circles through the poles, seg points each (unit sphere)
const SPH = {};
function sphereLoops(nLat, nGc, seg){
  const key = nLat + ':' + nGc + ':' + seg; if(SPH[key]) return SPH[key];
  const loops = [];
  for(let k = 1; k <= nLat; k++){ const la = -Math.PI / 2 + Math.PI * k / (nLat + 1), L = new Float32Array(seg * 3);
    for(let i = 0; i < seg; i++){ const a = i / seg * TAU; L[i * 3] = Math.cos(la) * Math.cos(a); L[i * 3 + 1] = Math.sin(la); L[i * 3 + 2] = Math.cos(la) * Math.sin(a); } loops.push(L); }
  for(let k = 0; k < nGc; k++){ const lo = k / nGc * Math.PI, L = new Float32Array(seg * 3);
    for(let i = 0; i < seg; i++){ const a = i / seg * TAU; L[i * 3] = Math.cos(a) * Math.cos(lo); L[i * 3 + 1] = Math.sin(a); L[i * 3 + 2] = Math.cos(a) * Math.sin(lo); } loops.push(L); }
  return (SPH[key] = loops);
}
// draw a wire sphere: centre, radius, rotation (row-major), per-axis world scale (squash), colour, brightness
function wireSphere(loops, seg, cx, cy, cz, r, M, sx, sy, sz, c, b, sub){
  for(let l = 0; l < loops.length; l++){
    const L = loops[l];
    for(let i = 0; i < seg; i++){ const x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2];
      CP[i * 3] = cx + r * sx * (M[0] * x + M[1] * y + M[2] * z); CP[i * 3 + 1] = cy + r * sy * (M[3] * x + M[4] * y + M[5] * z); CP[i * 3 + 2] = cz + r * sz * (M[6] * x + M[7] * y + M[8] * z); }
    fillC(seg, c, 1); curve(seg, sub || 1, true, b);
  }
}
const M9a = new Float32Array(9), M9b = new Float32Array(9);
const IMP = new Float32Array(3);

// =====================================================================================================
// generators: init(s) / frame(s, M, dt) (events, real time) / step(s, h, M) (fixed physics step) / draw(s, M)
// NOTE: framework state fields (do not reuse in generators): key G lastT acc simT blast shake shx shy rnd built bOff bCnt cpu M _p* aspect ns cols vao vb gl
// =====================================================================================================
const DEF = {};

// ----------------------------------------------------------------------------- 1 JELLYCUBE
DEF.jelly = {
  thick: 1,
  init(s){
    const R = s.rnd; s.cubes = [];
    const spec = [[0, 0, 0, .6, 6, 4, 1], [-1.3, .05, -.1, .4, 5, 3, .95], [1.3, -.05, -.1, .4, 5, 3, .95], [-2.45, -.02, -.6, .48, 5, 3, .8], [2.45, .02, -.6, .48, 5, 3, .8]];
    spec.forEach((p, ci) => {
      const n = p[4], N = n * n * n, size = p[3], q = new Float32Array(N * 3), x = new Float32Array(N * 3), v = new Float32Array(N * 3), f = new Float32Array(N * 3);
      const id = (i, j, k) => i + n * (j + n * k);
      for(let k = 0; k < n; k++) for(let j = 0; j < n; j++) for(let i = 0; i < n; i++){ const o = id(i, j, k) * 3; q[o] = (i / (n - 1) - .5) * size; q[o + 1] = (j / (n - 1) - .5) * size; q[o + 2] = (k / (n - 1) - .5) * size; }
      const sp = [];
      for(let k = 0; k < n; k++) for(let j = 0; j < n; j++) for(let i = 0; i < n; i++){
        if(i + 1 < n) sp.push(id(i, j, k), id(i + 1, j, k)); if(j + 1 < n) sp.push(id(i, j, k), id(i, j + 1, k)); if(k + 1 < n) sp.push(id(i, j, k), id(i, j, k + 1));
        if(i + 1 < n && j + 1 < n && k + 1 < n){ sp.push(id(i, j, k), id(i + 1, j + 1, k + 1)); sp.push(id(i + 1, j, k), id(i, j + 1, k + 1)); }
      }
      const spa = new Int32Array(sp), rest = new Float32Array(sp.length / 2);
      for(let e = 0; e < rest.length; e++){ const a = spa[e * 2] * 3, b = spa[e * 2 + 1] * 3; rest[e] = Math.hypot(q[b] - q[a], q[b + 1] - q[a + 1], q[b + 2] - q[a + 2]); }
      const lines = [], B = u => u === 0 || u === n - 1;
      for(let ax = 0; ax < 3; ax++) for(let u = 0; u < n; u++) for(let w = 0; w < n; w++){
        if(!B(u) && !B(w)) continue; const L = new Int32Array(n);
        for(let t = 0; t < n; t++) L[t] = ax === 0 ? id(t, u, w) : ax === 1 ? id(u, t, w) : id(u, w, t);
        lines.push(L);
      }
      const c = { home: [p[0], p[1], p[2]], size, n, N, q, x, v, f, spa, rest, lines, sub: p[5], bright: p[6], yaw: R() * 6, spin: (.16 + .12 * R()) * (ci % 2 ? -1 : 1), pitch0: .45 + .3 * R(), roll0: R() * .4, M: new Float32Array(9), coff: [0, .12, .12, .24, .24][ci], spark: new Float32Array(N), col: new Float32Array(N), com: [p[0], p[1], p[2]] };
      rotM(c.yaw, c.pitch0, c.roll0, c.M);
      for(let i = 0; i < N; i++){ const o = i * 3, M = c.M; x[o] = c.home[0] + M[0] * q[o] + M[1] * q[o + 1] + M[2] * q[o + 2]; x[o + 1] = c.home[1] + M[3] * q[o] + M[4] * q[o + 1] + M[5] * q[o + 2]; x[o + 2] = c.home[2] + M[6] * q[o] + M[7] * q[o + 1] + M[8] * q[o + 2]; }
      s.cubes.push(c);
    });
  },
  frame(s, M, dt){
    const R = s.rnd;
    s.cubes.forEach((c, ci) => {
      for(let i = 0; i < c.N; i++) c.spark[i] *= Math.exp(-dt * 7);
      if(M.onHat) for(let k = 0; k < 3; k++) c.spark[(R() * c.N) | 0] = .8 + .4 * M.hat;
      const Mm = c.M, x = c.x, v = c.v, cx = c.com[0], cy = c.com[1], cz = c.com[2], hs = c.size * .5;
      const imp = (fn) => { for(let i = 0; i < c.N; i++){ const o = i * 3, dx = x[o] - cx, dy = x[o + 1] - cy, dz = x[o + 2] - cz;
        const lx = Mm[0] * dx + Mm[3] * dy + Mm[6] * dz, ly = Mm[1] * dx + Mm[4] * dy + Mm[7] * dz, lz = Mm[2] * dx + Mm[5] * dy + Mm[8] * dz;
        fn(lx / hs, ly / hs, lz / hs); const a = IMP[0], b = IMP[1], d = IMP[2];
        v[o] += Mm[0] * a + Mm[1] * b + Mm[2] * d; v[o + 1] += Mm[3] * a + Mm[4] * b + Mm[5] * d; v[o + 2] += Mm[6] * a + Mm[7] * b + Mm[8] * d; } };
      if(M.onKick){
        const A0 = (.5 + .55 * M.kick) * (1 + .5 * M.build) * c.size * (ci ? .9 : 1), mode = (M.bc + ci) % 3;
        if(mode === 0) imp((u, w, z) => { IMP[0] = u * .55 * A0; IMP[1] = -w * 1.15 * A0; IMP[2] = z * .55 * A0; });
        else if(mode === 1) imp((u, w, z) => { IMP[0] = -z * w * 1.6 * A0; IMP[1] = 0; IMP[2] = u * w * 1.6 * A0; });
        else { const dir = (M.bc >> 1) % 2 ? 1 : -1; imp((u, w, z) => { IMP[0] = dir * Math.cos(w * 1.57) * .9 * A0; IMP[1] = 0; IMP[2] = dir * Math.sin(w * 3.14) * .5 * A0; }); }
      }
      if(M.onSnare && (ci === 0 || R() < .5)){
        const ax = (R() * 3) | 0, sg = R() < .5 ? -1 : 1, A1 = 1.1 * c.size * (.6 + M.snare);
        imp((u, w, z) => { const l = (ax === 0 ? u : ax === 1 ? w : z) * sg, k = l > 0 ? l * l * l : 0; IMP[0] = IMP[1] = IMP[2] = 0; IMP[ax] = -sg * A1 * k; });
      }
      if(M.onDrop){                                   // coherent burst (no inversion), the goal shape inflates too and re-forms
        for(let i = 0; i < c.N; i++){ const o = i * 3; v[o] += (x[o] - cx) * 5.5; v[o + 1] += (x[o + 1] - cy) * 5.5; v[o + 2] += (x[o + 2] - cz) * 5.5; }
      }
    });
  },
  step(s, h, M){
    const sub = 2, hh = h / sub, bl = s.blast;
    const kg = 55 + 80 * M.build, ks = (750 + 550 * M.build) * (1 - .5 * bl) + 40, cs = 2.4, cd = 1.5 + 1.2 * bl * (1 - bl) + .6 * M.calm;
    s.cubes.forEach((c, ci) => {
      c.yaw += h * c.spin * (1 + 1.6 * M.build + .4 * M.energy + 2.5 * bl);
      rotM(c.yaw, c.pitch0 + .22 * Math.sin(s.simT * .37 + ci), c.roll0 + .15 * Math.sin(s.simT * .23 + ci * 2), c.M);
      const Mm = c.M, Sc = (1 + .13 * M.bass + .05 * M.kick) * (1 + 1.3 * bl * bl * (1 + .3 * Math.sin(s.simT * 9 + ci))), tw = (.12 + .55 * M.mid) * Math.sin(s.simT * .45 + ci * 1.7) * .9 / c.size;
      const x = c.x, v = c.v, f = c.f, q = c.q, N = c.N, spa = c.spa, rest = c.rest, ne = rest.length, hx = c.home[0], hy = c.home[1], hz = c.home[2];
      for(let it = 0; it < sub; it++){
        for(let i = 0; i < N; i++){ const o = i * 3; let lx = q[o] * Sc, lz = q[o + 2] * Sc; const ly = q[o + 1] * Sc;
          const a = tw * ly, ca = Math.cos(a), sa = Math.sin(a), tx = lx * ca - lz * sa; lz = lx * sa + lz * ca; lx = tx;
          const gx = hx + Mm[0] * lx + Mm[1] * ly + Mm[2] * lz, gy = hy + Mm[3] * lx + Mm[4] * ly + Mm[5] * lz, gz = hz + Mm[6] * lx + Mm[7] * ly + Mm[8] * lz;
          f[o] = kg * (gx - x[o]) - cd * v[o]; f[o + 1] = kg * (gy - x[o + 1]) - cd * v[o + 1]; f[o + 2] = kg * (gz - x[o + 2]) - cd * v[o + 2]; }
        for(let e = 0; e < ne; e++){
          const a = spa[e * 2] * 3, b = spa[e * 2 + 1] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], L = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
          const nx = dx / L, ny = dy / L, nz = dz / L, rel = (v[b] - v[a]) * nx + (v[b + 1] - v[a + 1]) * ny + (v[b + 2] - v[a + 2]) * nz;
          const F = ks * (L - rest[e] * Sc) + cs * rel;
          f[a] += F * nx; f[a + 1] += F * ny; f[a + 2] += F * nz; f[b] -= F * nx; f[b + 1] -= F * ny; f[b + 2] -= F * nz;
        }
        let sx = 0, sy = 0, sz = 0;
        for(let i = 0; i < N * 3; i += 3){ v[i] += f[i] * hh; v[i + 1] += f[i + 1] * hh; v[i + 2] += f[i + 2] * hh;
          const vm = v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2]; if(vm > 64){ const k = 8 / Math.sqrt(vm); v[i] *= k; v[i + 1] *= k; v[i + 2] *= k; }
          x[i] += v[i] * hh; x[i + 1] += v[i + 1] * hh; x[i + 2] += v[i + 2] * hh; sx += x[i]; sy += x[i + 1]; sz += x[i + 2]; }
        c.com[0] = sx / N; c.com[1] = sy / N; c.com[2] = sz / N;
      }
    });
  },
  draw(s, M){
    const t = M.t, yaw = .2 * Math.sin(t * .07), D = 2.2 * (1 - .12 * M.build);
    camSet(D * Math.sin(yaw) + s.shx, .45 + .08 * Math.sin(t * .05) + s.shy, D * Math.cos(yaw), 0, -.03, -.25, 36, D - .9, D + 2.4, .03 * Math.sin(t * .04));
    s.cubes.forEach(c => {
      const x = c.x, v = c.v, col = c.col, n = c.n;
      for(let i = 0; i < c.N; i++){ const o = i * 3; col[i] = clamp(.06 + c.coff + .62 * Math.min(1, Math.hypot(v[o], v[o + 1], v[o + 2]) / 1.4), 0, .98); }
      c.lines.forEach(L => {
        for(let k = 0; k < n; k++){ const i = L[k], o = i * 3; CP[k * 3] = x[o]; CP[k * 3 + 1] = x[o + 1]; CP[k * 3 + 2] = x[o + 2]; CC[k] = col[i]; CBv[k] = 1 + c.spark[i] * .6; }
        curve(n, c.sub, false, c.bright * (.85 + .3 * M.kick));
      });
      for(let i = 0; i < c.N; i++) if(c.spark[i] > .08){ const o = i * 3; spark(x[o], x[o + 1], x[o + 2], .035 * c.spark[i], c.spark[i]); }
    });
  }
};

// ----------------------------------------------------------------------------- 2 CLOTH
DEF.cloth = {
  thick: .8,
  init(s){
    const NX = 64, NY = 24, Wd = 4.9, Ht = 1.15, top = .5, N = NX * NY;
    Object.assign(s, { NX, NY, N, dxr: Wd / (NX - 1), dyr: Ht / (NY - 1) });
    s.x = new Float32Array(N * 3); s.xp = new Float32Array(N * 3); s.fa = new Float32Array(N * 3); s.anc = new Float32Array(N * 3); s.pin = new Uint8Array(N); s.pinHome = new Uint8Array(N); s.spd = new Float32Array(N); s.spk = new Float32Array(N);
    for(let j = 0; j < NY; j++) for(let i = 0; i < NX; i++){
      const k = j * NX + i, o = k * 3; s.x[o] = -Wd / 2 + i * s.dxr; s.x[o + 1] = top - j * s.dyr; s.x[o + 2] = .02 * Math.sin(i * .7);
      s.xp[o] = s.x[o]; s.xp[o + 1] = s.x[o + 1]; s.xp[o + 2] = s.x[o + 2];
      s.anc[o] = s.x[o]; s.anc[o + 1] = s.x[o + 1]; s.anc[o + 2] = 0;
      if(j === 0 && (i % 3 === 0 || i === NX - 1)){ s.pin[k] = 1; s.pinHome[k] = 1; }
    }
    const ca = [], cb = [], rest = [], typ = [];
    const add = (a, b, r, ty) => { ca.push(a); cb.push(b); rest.push(r); typ.push(ty); };
    for(let j = 0; j < NY; j++) for(let i = 0; i < NX; i++){ const k = j * NX + i;
      if(i + 1 < NX) add(k, k + 1, s.dxr, 0); if(j + 1 < NY) add(k, k + NX, s.dyr, 1);
      if(i + 2 < NX) add(k, k + 2, s.dxr * 2, 2); if(j + 2 < NY) add(k, k + 2 * NX, s.dyr * 2, 2); }
    s.ca = new Int32Array(ca); s.cb = new Int32Array(cb); s.rest = new Float32Array(rest); s.typ = new Uint8Array(typ); s.alive = new Uint8Array(ca.length).fill(1); s.str = new Float32Array(ca.length).fill(1);
    s.gust = 0; s.gx = -3; s.gdir = 1; s.torn = 0;
  },
  frame(s, M, dt){
    const R = s.rnd;
    s.gust *= Math.exp(-dt * 2.2); s.gx += s.gdir * dt * 5.5;
    if(M.onKick){ s.gust = Math.max(s.gust, .6 + .6 * M.kick); s.gdir = (M.bc >> 2) % 2 ? -1 : 1; s.gx = -2.9 * s.gdir; }
    for(let i = 0; i < s.N; i++) s.spk[i] *= Math.exp(-dt * 6);
    if(M.onHat) for(let k = 0; k < 10; k++) s.spk[(R() * s.N) | 0] = .7 + .5 * M.hat;
    if(M.onSnare){                                  // whip: a sideways crack through a band of columns
      const x0 = (R() - .5) * 4, sg = R() < .5 ? -1 : 1, A0 = .02 + .025 * M.snare;
      for(let k = 0; k < s.N; k++){ const o = k * 3, d = Math.abs(s.x[o] - x0); if(d < .45 && !s.pin[k]){ const w = 1 - d / .45; s.xp[o + 2] -= sg * A0 * w; s.xp[o] -= sg * A0 * .4 * w; } }
    }
    if(M.onDrop){                                    // tear: release most pins + rip seams
      for(let k = 0; k < s.NX; k++) if(s.pin[k] && k % 12 !== 0) s.pin[k] = 0;
      for(let r = 0; r < 4; r++){ const i0 = 4 + ((R() * (s.NX - 8)) | 0), j0 = (R() * 6) | 0, j1 = j0 + 8 + ((R() * 14) | 0);
        for(let e = 0; e < s.ca.length; e++){ const a = s.ca[e], b = s.cb[e], ia = a % s.NX, ja = (a / s.NX) | 0, ib = b % s.NX;
          if(ja >= j0 && ja <= j1 && Math.min(ia, ib) <= i0 && Math.max(ia, ib) > i0) s.alive[e] = 0; } }
      s.torn = 1;
    }
    if(s.torn && s.blast < .16){                    // heal: constraints come back soft, pins pull home
      for(let e = 0; e < s.ca.length; e++) if(!s.alive[e]){ s.alive[e] = 1; s.str[e] = 0; }
      for(let k = 0; k < s.NX; k++) if(s.pinHome[k] && !s.pin[k]) s.pin[k] = 2;
      s.torn = 0;
    }
  },
  step(s, h, M){
    const { NX, NY, N, x, xp, ca, cb, rest, alive, str, typ, pin, anc } = s, acc = s.fa;
    const t = s.simT, bl = s.blast, bass = M.bass, wz0 = .3 + 1.3 * bass + .45 * M.energy + 6 * sm(.15, .7, bl), T = .5 + 1.3 * M.mid, Cd = 3.2;
    acc.fill(0);
    for(let k = 0; k < N; k++) acc[k * 3 + 1] = -3.4;
    // aerodynamic force per quad
    for(let j = 0; j < NY - 1; j++) for(let i = 0; i < NX - 1; i++){
      const a = (j * NX + i) * 3, b = a + 3, c = a + NX * 3, d = c + 3;
      const e1x = x[d] - x[a], e1y = x[d + 1] - x[a + 1], e1z = x[d + 2] - x[a + 2], e2x = x[c] - x[b], e2y = x[c + 1] - x[b + 1], e2z = x[c + 2] - x[b + 2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9; nx /= nl; ny /= nl; nz /= nl;
      const cx = (x[a] + x[d]) * .5, cy = (x[a + 1] + x[d + 1]) * .5;
      const wx = .55 * Math.sin(cx * .9 + t * .4) * T + .3 * Math.sin(t * .13), wy = .35 * Math.cos(cx * 1.3 - t * .8) * T + 1.6 * sm(.2, .8, bl);
      const wz = wz0 * (.5 + .5 * Math.sin(cx * 1.6 - t * 1.9 + Math.sin(cy * 2.3 + t * .7) * 1.5)) + s.gust * 3.2 * Math.exp(-(cx - s.gx) * (cx - s.gx) * 2.5);
      const vx = (x[a] - xp[a] + x[b] - xp[b] + x[c] - xp[c] + x[d] - xp[d]) * .25 / h, vy = (x[a + 1] - xp[a + 1] + x[b + 1] - xp[b + 1] + x[c + 1] - xp[c + 1] + x[d + 1] - xp[d + 1]) * .25 / h, vz = (x[a + 2] - xp[a + 2] + x[b + 2] - xp[b + 2] + x[c + 2] - xp[c + 2] + x[d + 2] - xp[d + 2]) * .25 / h;
      const pr = Cd * ((wx - vx) * nx + (wy - vy) * ny + (wz - vz) * nz) * .25, fx = pr * nx, fy = pr * ny, fz = pr * nz;
      acc[a] += fx; acc[a + 1] += fy; acc[a + 2] += fz; acc[b] += fx; acc[b + 1] += fy; acc[b + 2] += fz; acc[c] += fx; acc[c + 1] += fy; acc[c + 2] += fz; acc[d] += fx; acc[d + 1] += fy; acc[d + 2] += fz;
    }
    const damp = .993 - .006 * M.calm, h2 = h * h;
    for(let k = 0; k < N; k++){ const o = k * 3;
      if(pin[k] === 1){ x[o] = xp[o] = anc[o]; x[o + 1] = xp[o + 1] = anc[o + 1]; x[o + 2] = xp[o + 2] = anc[o + 2]; s.spd[k] = 0; continue; }
      const vx = (x[o] - xp[o]) * damp, vy = (x[o + 1] - xp[o + 1]) * damp, vz = (x[o + 2] - xp[o + 2]) * damp;
      xp[o] = x[o]; xp[o + 1] = x[o + 1]; xp[o + 2] = x[o + 2];
      x[o] += vx + acc[o] * h2; x[o + 1] += vy + acc[o + 1] * h2; x[o + 2] += vz + acc[o + 2] * h2;
      s.spd[k] = Math.sqrt(vx * vx + vy * vy + vz * vz) / h;
      if(pin[k] === 2){ const kk = Math.min(1, h * 2.2); x[o] += (anc[o] - x[o]) * kk; x[o + 1] += (anc[o + 1] - x[o + 1]) * kk; x[o + 2] += (anc[o + 2] - x[o + 2]) * kk;
        if(Math.abs(anc[o] - x[o]) + Math.abs(anc[o + 1] - x[o + 1]) + Math.abs(anc[o + 2] - x[o + 2]) < .01) pin[k] = 1; }
    }
    const ne = ca.length, tearing = bl > .3;
    for(let e = 0; e < ne; e++) if(alive[e] && str[e] < 1) str[e] = Math.min(1, str[e] + h * .45);
    for(let it = 0; it < 4; it++){
      for(let e = 0; e < ne; e++){
        if(!alive[e]) continue;
        const a = ca[e], b = cb[e], oa = a * 3, ob = b * 3, wa = pin[a] === 1 ? 0 : 1, wb = pin[b] === 1 ? 0 : 1; if(wa + wb === 0) continue;
        const dx = x[ob] - x[oa], dy = x[ob + 1] - x[oa + 1], dz = x[ob + 2] - x[oa + 2], L = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
        if(tearing && L > rest[e] * (typ[e] === 2 ? 2.6 : 2.0)){ alive[e] = 0; continue; }
        const k = (L - rest[e]) / (L * (wa + wb)) * str[e] * (typ[e] === 2 ? .3 : 1);
        x[oa] += dx * k * wa; x[oa + 1] += dy * k * wa; x[oa + 2] += dz * k * wa; x[ob] -= dx * k * wb; x[ob + 1] -= dy * k * wb; x[ob + 2] -= dz * k * wb;
      }
    }
  },
  draw(s, M){
    const t = M.t, D = 2.65 * (1 - .1 * M.build), cy0 = .16 + .08 * Math.sin(t * .05);
    camSet(D * Math.sin(cy0) + s.shx, -.2 + s.shy, D * Math.cos(cy0), .25, -.06, .1, 38, D - 1.4, D + 1.8, .02 * Math.sin(t * .06));
    const { N, x, ca, cb, alive, typ, spd, spk } = s, base = nv;
    for(let k = 0; k < N; k++){ const o = k * 3; V(x[o], x[o + 1], x[o + 2]); }
    const b0 = .8 + .25 * M.kick;
    for(let e = 0; e < ca.length; e++){
      if(typ[e] === 2 || !alive[e]) continue; const a = ca[e], b = cb[e];
      const sp = (spd[a] + spd[b]) * .5, zz = (x[a * 3 + 2] + x[b * 3 + 2]) * .5, c = clamp(.04 + .3 * clamp(zz * .7 + .35, 0, 1) + .6 * Math.min(1, sp / 2.2), 0, .98);
      S(base + a, base + b, c, b0 * (.75 + .25 * Math.min(1, sp)) * (1 + .6 * (spk[a] + spk[b]) * .5) * s.str[e]);
    }
    for(let k = 0; k < N; k++) if(spk[k] > .1){ const o = k * 3; spark(x[o], x[o + 1], x[o + 2], .03 * spk[k], spk[k]); }
  }
};

// ----------------------------------------------------------------------------- 3 CRADLE
DEF.cradle = {
  thick: 1,
  init(s){
    const N = 9, r = .17, gap = .003;
    Object.assign(s, { N, r, gap, L: .66, py: .45, pz: .26, th: new Float64Array(N), w: new Float64Array(N), px: new Float64Array(N), mode: 'reset', rs: null, gMul: 1, th0: .6, nb: 1, lastClack: -9, fl: [], gNom: 9, lastReset: -99 });
    for(let i = 0; i < N; i++) s.px[i] = (i - (N - 1) / 2) * (2 * r + gap);
    s.spk = new Float32Array(N);
  },
  frame(s, M, dt){
    const R = s.rnd, N = s.N;
    s.th0 = clamp(.5 + .18 * M.energy + .16 * M.build + .06 * M.kick, .4, .85);
    // gravity tuned so that a half swing = one beat (large-amplitude period correction); sim time runs faster in builds
    const spb = M.spb * Math.max(1, M.ts), a = s.th0, corr = 1 + a * a / 16 + 11 * a * a * a * a / 3072;
    s.gNom = s.L * Math.pow(TAU * corr / (2 * spb), 2);
    for(let i = 0; i < s.fl.length; i++) s.fl[i].life -= dt * 1.6; s.fl = s.fl.filter(f => f.life > 0);
    for(let i = 0; i < N; i++) s.spk[i] *= Math.exp(-dt * 6);
    if(M.onHat) s.spk[(R() * N) | 0] = 1;
    const want = M.build > .62 ? 3 : M.build > .3 ? 2 : ((M.bc >> 4) % 2 ? 2 : 1);
    if(M.onDrop){ s.mode = 'chaos'; for(let i = 0; i < N; i++) s.w[i] += (R() - .5) * 9; }
    if(s.mode === 'chaos' && s.blast < .3){ s.mode = 'reset'; s.rs = null; }
    if(s.mode === 'run' && M.onBar && want !== s.nb && M.bc - s.lastReset >= 8){ s.mode = 'reset'; s.rs = null; }
    if(s.mode === 'run' && M.onSnare){ const i = 3 + ((R() * (N - 6)) | 0); s.w[i] += (R() < .5 ? -1 : 1) * .12 * M.snare; s.spk[i] = 1; }
    if(s.mode === 'reset'){                          // an invisible hand lifts the end balls; release half a beat before the beat
      if(!s.rs){ const rel = M.beat < .15 ? Math.floor(M.bp) + .5 : Math.floor(M.bp) + 1.5;
        s.nb = want; s.lastReset = M.bc; s.rs = { b0: M.bp, b1: rel, st: Float64Array.from(s.th) }; s.gMul = 1; }
      const u = clamp((M.bp - s.rs.b0) / (s.rs.b1 - s.rs.b0), 0, 1), e = u * u * (3 - 2 * u);
      for(let i = 0; i < N; i++){ const tg = i < s.nb ? -s.th0 : 0; s.th[i] = s.rs.st[i] + (tg - s.rs.st[i]) * e; s.w[i] = 0; }
      if(u >= 1){ s.mode = 'run'; s.rs = null; s.lastClack = M.bp; }
    }
  },
  step(s, h, M){
    if(s.mode === 'reset') return;
    const N = s.N, L = s.L, r = s.r, sub = 4, hh = h / sub, chaos = s.mode === 'chaos';
    const g = s.gNom * s.gMul * (chaos ? (.45 + .55 * sm(.7, .35, s.blast)) : 1), damp = chaos ? .05 : .02, e = chaos ? .93 : 1;
    const th = s.th, w = s.w, px = s.px, tol = s.gap * 1.6;
    for(let it = 0; it < sub; it++){
      for(let i = 0; i < N; i++){ w[i] += (-(g / L) * Math.sin(th[i]) - damp * w[i]) * hh; th[i] += w[i] * hh; }
      let big = 0, bigAt = 0;
      for(let pass = 0; pass < N + 2; pass++){       // sequential elastic impulses: momentum runs through the row in one step
        let changed = false;
        const fw = pass % 2 === 0;
        for(let kk = 0; kk < N - 1; kk++){
          const i = fw ? kk : N - 2 - kk, j = i + 1;
          const xi = px[i] + L * Math.sin(th[i]), xj = px[j] + L * Math.sin(th[j]), yi = -L * Math.cos(th[i]), yj = -L * Math.cos(th[j]);
          const dist = Math.hypot(xj - xi, yj - yi);
          if(dist > 2 * r + tol) continue;
          const ci = Math.cos(th[i]), cj = Math.cos(th[j]), vi = L * ci * w[i], vj = L * cj * w[j];
          if(vi > vj + 1e-5){
            const m = (vi + vj) * .5, d = (vi - vj) * .5 * e, ni = m - d, nj = m + d;
            w[i] = ni / (L * ci); w[j] = nj / (L * cj); changed = true;
            if(vi - vj > big){ big = vi - vj; bigAt = (xi + xj) * .5; }
          }
          if(dist < 2 * r){ const push = (2 * r - dist) * .5 / L; th[i] -= push; th[j] += push; }
        }
        if(!changed) break;
      }
      if(big > .35){
        if(s.fl.length < 8) s.fl.push({ x: bigAt, y: s.py - L, life: 1, m: Math.min(1.3, big / 1.2) });
        const wt0 = Math.sqrt(2 * s.gNom * s.gMul / L * (1 - Math.cos(s.th0)));
        if(!chaos && M.bp - s.lastClack > .5 && big > .45 * wt0 * L){
          s.lastClack = M.bp;
          // phase lock: next half swing lands on the next beat; energy restored to the target amplitude
          const err = M.bp - Math.round(M.bp); if(M.ts > .93 && Math.abs(err) < .3) s.gMul = clamp(1 / Math.pow(1 - .8 * err, 2), .75, 1.35); else s.gMul = 1;
          const gg = s.gNom * s.gMul, wt = Math.sqrt(2 * gg / L * (1 - Math.cos(s.th0)));
          for(let i = 0; i < N; i++) if(Math.abs(w[i]) > .25 * wt) w[i] = Math.sign(w[i]) * wt;
        }
      }
    }
  },
  draw(s, M){
    const t = M.t, yaw = .13 * Math.sin(t * .06), D = 2.1 * (1 - .1 * M.build), N = s.N, L = s.L, r = s.r;
    camSet(D * Math.sin(yaw) + s.shx, .22 + .05 * Math.sin(t * .05) + s.shy, D * Math.cos(yaw), 0, .02, 0, 38, D - .8, D + 1.4, 0);
    const loops = sphereLoops(4, 3, 30), loopsR = sphereLoops(3, 3, 20), fy = -.43;
    const py = s.py, pz = s.pz, X0 = s.px[0] - r * 2.2, X1 = s.px[N - 1] + r * 2.2;
    const fc = .08, fb = .42;
    const seg3 = (ax, ay, az, bx, by, bz, c, b) => S(V(ax, ay, az), V(bx, by, bz), c, b);
    [-pz, pz].forEach(z => { seg3(X0, py, z, X1, py, z, fc, fb); seg3(X0, py, z, X0, fy, z, fc, fb * .8); seg3(X1, py, z, X1, fy, z, fc, fb * .8); seg3(X0, fy, z, X1, fy, z, fc, fb * .6); });
    seg3(X0, py, -pz, X0, py, pz, fc, fb); seg3(X1, py, -pz, X1, py, pz, fc, fb); seg3(X0, fy, -pz, X0, fy, pz, fc, fb * .6); seg3(X1, fy, -pz, X1, fy, pz, fc, fb * .6);
    const vmax = Math.sqrt(2 * s.gNom * L * (1 - Math.cos(s.th0))) + .01;
    for(let i = 0; i < N; i++){
      const th = s.th[i], sn = Math.sin(th), cs = Math.cos(th), cx = s.px[i] + L * sn, cy = py - L * cs, v = Math.abs(L * s.w[i]);
      const c = .1 + .78 * Math.min(1, v / vmax), b = .85 + .35 * Math.min(1, v / vmax);
      rotM(0, .25, th + i * .3, M9a);
      wireSphere(loops, 30, cx, cy, 0, r, M9a, 1, 1, 1, c, b, 1);
      const ax = cx - sn * r * .96, ay = cy + cs * r * .96;
      seg3(s.px[i], py, -pz, ax, ay, 0, c * .6, .55); seg3(s.px[i], py, pz, ax, ay, 0, c * .6, .55);
      wireSphere(loopsR, 20, cx, 2 * fy - cy, 0, r, M9a, 1, -1, 1, c, .2, 1);       // floor reflection
      if(s.spk[i] > .1){ const a = i * 2.3 + t; spark(cx + r * Math.cos(a) * .9, cy + r * Math.sin(a) * .9, r * .4, .03 * s.spk[i], s.spk[i]); }
    }
    s.fl.forEach(f => {                                      // clack flash: rings expanding in the contact plane
      const l = f.life, rr = r * (.15 + 1.5 * (1 - l));
      for(let k = 0; k < 2; k++){ const rad = rr * (1 - .35 * k), m = 36;
        for(let q = 0; q <= m; q++){ const a = q / m * TAU; CP[q * 3] = f.x; CP[q * 3 + 1] = f.y + rad * Math.cos(a); CP[q * 3 + 2] = rad * Math.sin(a); }
        fillC(m + 1, l > .55 ? HOT : .85, l * l * f.m * 1.2); curve(m + 1, 1, false, 1); }
    });
  }
};

// ----------------------------------------------------------------------------- 4 CHAINS
DEF.chains = {
  thick: .85,
  init(s){
    const R = s.rnd, NCh = 17, n = 16; s.ch = [];
    for(let i = 0; i < NCh; i++){
      const z = -1.0 + 1.2 * R(), xb = (i / (NCh - 1) - .5) * 5.6 + (R() - .5) * .15, len = 1.0 + .45 * R(), l = len / (n - 1);
      const x = new Float32Array(n * 3), xp = new Float32Array(n * 3);
      for(let k = 0; k < n; k++){ x[k * 3] = xb; x[k * 3 + 1] = .66 - k * l; x[k * 3 + 2] = z; }
      xp.set(x);
      s.ch.push({ base: [xb, .66, z], n, l, x, xp, ao: new Float32Array(3), av: new Float32Array(3), ph: R() * 6, spk: new Float32Array(n), coff: R() * .2 });
    }
    s.swirl = 0;
  },
  frame(s, M, dt){
    const R = s.rnd; s.swirl *= Math.exp(-dt * .9);
    s.ch.forEach(c => {
      for(let k = 0; k < c.n; k++) c.spk[k] *= Math.exp(-dt * 6);
      if(M.onHat && R() < .4) c.spk[(R() * c.n) | 0] = 1;
      if(M.onSnare && R() < .28){ const sg = R() < .5 ? -1 : 1; c.av[0] += sg * (1.6 + 1.2 * R()) * (.6 + M.snare); c.av[2] += (R() - .5) * 1.2; }
      if(M.onKick) c.av[1] += .9 * M.kick * (.6 + .4 * R());
      if(M.onDrop) c.av[1] += 3 + 1.5 * R();
    });
    if(M.onDrop) s.swirl = 1;
  },
  step(s, h, M){
    const t = s.simT, g = -9, h2 = h * h, damp = .996 - .004 * M.calm, bass = M.bass, sw = s.swirl;
    s.ch.forEach((c, ci) => {
      const ao = c.ao, av = c.av, kA = 150 + 250 * M.build, cA = 11;
      for(let a = 0; a < 3; a++){ av[a] += (-kA * ao[a] - cA * av[a]) * h; ao[a] += av[a] * h; }
      const buzz = M.build * M.build * .03 * Math.sin(t * 40 + ci);
      const ax = c.base[0] + ao[0] + buzz, ay = c.base[1] + ao[1], az = c.base[2] + ao[2];
      const fx = (.25 + 1.5 * bass) * Math.sin(t * .85 + ci * .7 + c.ph) * 1.4 + .3 * Math.sin(t * .31), fz = (.2 + 1.1 * bass) * Math.cos(t * .63 + ci * 1.1) * 1.2;
      const x = c.x, xp = c.xp, n = c.n;
      x[0] = ax; x[1] = ay; x[2] = az; xp[0] = ax; xp[1] = ay; xp[2] = az;
      for(let k = 1; k < n; k++){ const o = k * 3;
        let gx = fx, gz = fz;
        if(sw > .01){ const dx = x[o], dz = x[o + 2] + .4, l = Math.hypot(dx, dz) + .3; gx += -dz / l * sw * 8; gz += dx / l * sw * 8; }
        const vx = (x[o] - xp[o]) * damp, vy = (x[o + 1] - xp[o + 1]) * damp, vz = (x[o + 2] - xp[o + 2]) * damp;
        xp[o] = x[o]; xp[o + 1] = x[o + 1]; xp[o + 2] = x[o + 2];
        x[o] += vx + gx * h2; x[o + 1] += vy + g * h2; x[o + 2] += vz + gz * h2;
      }
      for(let it = 0; it < 10; it++){
        for(let k = 0; k < n - 1; k++){ const a = k * 3, b = a + 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], L = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
          const df = (L - c.l) / L; if(k === 0){ x[b] -= dx * df; x[b + 1] -= dy * df; x[b + 2] -= dz * df; }
          else { const hf = df * .5; x[a] += dx * hf; x[a + 1] += dy * hf; x[a + 2] += dz * hf; x[b] -= dx * hf; x[b + 1] -= dy * hf; x[b + 2] -= dz * hf; } }
      }
    });
  },
  draw(s, M){
    const t = M.t, D = 2.5 * (1 - .12 * M.build), yaw = .15 * Math.sin(t * .05);
    camSet(D * Math.sin(yaw) + s.shx, -.08 + s.shy, D * Math.cos(yaw), 0, .02, -.3, 38, D - .7, D + 1.5, 0);
    const NP = 10;
    s.ch.forEach((c, ci) => {
      const x = c.x, xp = c.xp, n = c.n, psi = s.simT * .35 + ci * 1.3 + 2.2 * M.mid * Math.sin(s.simT * .6 + ci);
      const rx = Math.cos(psi), rz = Math.sin(psi);
      for(let k = 0; k < n - 1; k++){                 // each link: an ellipse, alternating 90 degrees around the rope axis
        const a = k * 3, b = a + 3; let dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]; const L = Math.hypot(dx, dy, dz) + 1e-9; dx /= L; dy /= L; dz /= L;
        let e1x = dy * rz, e1y = dz * rx - dx * rz, e1z = -dy * rx; let el = Math.hypot(e1x, e1y, e1z); if(el < 1e-4){ e1x = 1; e1y = 0; e1z = 0; el = 1; } e1x /= el; e1y /= el; e1z /= el;
        let ex = e1x, ey = e1y, ez = e1z;
        if(k % 2){ ex = dy * e1z - dz * e1y; ey = dz * e1x - dx * e1z; ez = dx * e1y - dy * e1x; }
        const mx = (x[a] + x[b]) * .5, my = (x[a + 1] + x[b + 1]) * .5, mz = (x[a + 2] + x[b + 2]) * .5, la = c.l * .62, wd = c.l * .3;
        for(let q = 0; q < NP; q++){ const an = q / NP * TAU, ca = Math.cos(an) * la, sa = Math.sin(an) * wd; CP[q * 3] = mx + dx * ca + ex * sa; CP[q * 3 + 1] = my + dy * ca + ey * sa; CP[q * 3 + 2] = mz + dz * ca + ez * sa; }
        const sp = Math.hypot(x[b] - xp[b], x[b + 1] - xp[b + 1], x[b + 2] - xp[b + 2]) / H;
        const col = c.spk[k] > .5 ? HOT : clamp(.06 + c.coff + .7 * Math.min(1, sp / 2.4), 0, .98);
        fillC(NP, col, 1); curve(NP, 1, true, .9 + .4 * c.spk[k]);
      }
      const e = (n - 1) * 3, px = x[e], py = x[e + 1] - .03, pz = x[e + 2], sz = .038;   // pendant crystal
      rotM(s.simT * 1.3 + ci, .3, 0, M9a); const sh = SHAPES.octa, vi = [];
      for(let q = 0; q < 6; q++){ const v = sh.v[q]; vi.push(V(px + sz * (M9a[0] * v[0] + M9a[1] * v[1] + M9a[2] * v[2]), py + sz * 1.5 * (M9a[3] * v[0] + M9a[4] * v[1] + M9a[5] * v[2]), pz + sz * (M9a[6] * v[0] + M9a[7] * v[1] + M9a[8] * v[2]))); }
      sh.e.forEach(([p, q]) => S(vi[p], vi[q], .55 + c.coff, 1.1));
    });
  }
};

// ----------------------------------------------------------------------------- 5 BOUNCE
DEF.bounce = {
  thick: 1,
  init(s){
    const R = s.rnd, types = ['cube', 'sphere', 'tetra', 'octa', 'icosa'], NBd = 13; s.bd = [];
    for(let i = 0; i < NBd; i++){
      const r = .13 + .1 * R(), x = (i / (NBd - 1) - .5) * 4.5 + (R() - .5) * .2, z = -.75 + .9 * R();
      s.bd.push({ type: types[i % types.length], r, p: [x, -.4 + r + .3 + R() * .6, z], v: [0, 0, 0], q: new Float32Array([0, 0, 0, 1]), w: [(R() - .5) * 2, (R() - .5) * 2, (R() - .5) * 2], sq: 0, sup: 0, coff: R() * .25, spk: 0 });
    }
    s.rings = []; s.g = 9; s.fy = -.4;
  },
  frame(s, M, dt){
    const R = s.rnd, spbS = M.spb * M.ts, hop = .17 + .06 * M.energy + .05 * M.build;
    s.g = 8 * hop / (spbS * spbS);                   // gravity such that a launch at the beat lands exactly on the next beat
    s.rings.forEach(r => r.age += dt * 1.4); s.rings = s.rings.filter(r => r.age < 1);
    s.bd.forEach(b => { b.sq *= Math.exp(-dt * 9); b.spk *= Math.exp(-dt * 6); });
    if(M.onHat) s.bd[(R() * s.bd.length) | 0].spk = 1;
    if(M.onBeat && s.blast < .45){
      const bar = Math.floor(M.bc / 4);
      s.bd.forEach((b, i) => {
        if(b.sup <= 0 || Math.abs(b.v[1]) > 1.5) return;
        const nb = hash(bar * 13.1 + i * 7.7 + (M.bc % 4) * .37) > .72 ? 2 : 1;
        b.v[1] = s.g * nb * spbS / 2; b.sup = 0;
        b.v[0] += (hash(M.bc * 3.3 + i) - .5) * .35 - b.p[0] * .015; b.v[2] += (hash(M.bc * 1.7 + i * 2) - .5) * .2 - (b.p[2] + .25) * .1;
        b.w[0] += (R() - .5) * 2.5 * M.kick; b.w[2] += (R() - .5) * 2.5 * M.kick;
      });
    }
    if(M.onSnare) for(let k = 0; k < 3; k++){ const b = s.bd[(R() * s.bd.length) | 0]; b.w[0] += (R() - .5) * 12; b.w[1] += (R() - .5) * 12; b.v[0] += (R() - .5) * 1.4; }
    if(M.onDrop) s.bd.forEach(b => { b.v[0] += b.p[0] * .9 + (R() - .5) * 1.6; b.v[1] += 1.8 + 2 * R(); b.v[2] += (R() - .5) * 1.4; b.w[0] += (R() - .5) * 16; b.w[1] += (R() - .5) * 16; b.w[2] += (R() - .5) * 16; b.sup = 0; });
  },
  step(s, h, M){
    const bd = s.bd, n = bd.length, fy = s.fy, g = s.g * (1 - .78 * sm(.35, .8, s.blast));
    for(let i = 0; i < n; i++){
      const b = bd[i], p = b.p, v = b.v;
      v[1] -= g * h; p[0] += v[0] * h; p[1] += v[1] * h; p[2] += v[2] * h;
      quatStep(b.q, 0, b.w[0], b.w[1], b.w[2], h); b.sup -= h;
      const rr = b.r * .92;
      if(p[1] - rr < fy){ p[1] = fy + rr;
        if(v[1] < 0){ const im = -v[1]; if(im > .7){ b.sq = Math.min(1, im / 3.5); if(s.rings.length < 12) s.rings.push({ x: p[0], z: p[2], age: 0, m: Math.min(1.2, im / 2.5), r: b.r }); }
          v[1] = im > .5 ? im * .3 : 0; v[0] *= .9; v[2] *= .9; b.w[0] *= .9; b.w[1] *= .9; b.w[2] *= .9; }
        b.sup = .06; }
      if(Math.abs(p[0]) > 2.45){ p[0] = Math.sign(p[0]) * 2.45; v[0] *= -.6; }
      if(p[2] < -1.0){ p[2] = -1.0; v[2] *= -.6; } if(p[2] > .4){ p[2] = .4; v[2] *= -.6; }
      if(p[1] > 1.3 && v[1] > 0) v[1] *= .97;
      b.w[0] *= .998; b.w[1] *= .998; b.w[2] *= .998;
    }
    for(let i = 0; i < n; i++) for(let j = i + 1; j < n; j++){
      const a = bd[i], b = bd[j], dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], dz = b.p[2] - a.p[2], rr = (a.r + b.r) * .9, d2 = dx * dx + dy * dy + dz * dz;
      if(d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) + 1e-6, nx = dx / d, ny = dy / d, nz = dz / d, ma = a.r * a.r * a.r, mb = b.r * b.r * b.r, ia = mb / (ma + mb), ib = ma / (ma + mb), pen = rr - d;
      a.p[0] -= nx * pen * ia; a.p[1] -= ny * pen * ia; a.p[2] -= nz * pen * ia; b.p[0] += nx * pen * ib; b.p[1] += ny * pen * ib; b.p[2] += nz * pen * ib;
      const rv = (b.v[0] - a.v[0]) * nx + (b.v[1] - a.v[1]) * ny + (b.v[2] - a.v[2]) * nz;
      if(rv < 0){ const J = -1.3 * rv; a.v[0] -= nx * J * ia; a.v[1] -= ny * J * ia; a.v[2] -= nz * J * ia; b.v[0] += nx * J * ib; b.v[1] += ny * J * ib; b.v[2] += nz * J * ib;
        a.w[1] += (dx - dz) * J * 2; b.w[1] -= (dx - dz) * J * 2; }
      if(ny > .5 && a.sup > 0) b.sup = .06; if(ny < -.5 && b.sup > 0) a.sup = .06;      // stacked bodies hop with their base
    }
  },
  draw(s, M){
    const t = M.t, yaw = .16 * Math.sin(t * .06), D = 2.5 * (1 - .1 * M.build), fy = s.fy;
    camSet(D * Math.sin(yaw) + s.shx, .5 + s.shy, D * Math.cos(yaw), 0, -.08, -.25, 38, D - .9, D + 1.6, 0);
    for(let z = -1.3; z <= .75; z += .17){ const a = V(-3.2, fy, z), b = V(3.2, fy, z); S(a, b, .03, .16); }
    for(let x = -3.2; x <= 3.21; x += .32){ let pv = V(x, fy, -1.3); for(let k = 1; k <= 4; k++){ const q = V(x, fy, -1.3 + 2.05 * k / 4); S(pv, q, .03, .16); pv = q; } }
    s.rings.forEach(r => { const rad = r.r * .6 + r.age * .9, m = 44, b = r.m * (1 - r.age) * (1 - r.age) * 1.3;
      for(let q = 0; q < m; q++){ const a = q / m * TAU; CP[q * 3] = r.x + rad * Math.cos(a); CP[q * 3 + 1] = fy; CP[q * 3 + 2] = r.z + rad * Math.sin(a) * .9; }
      fillC(m, r.age < .2 ? HOT : .7, 1); curve(m, 1, true, b); });
    const loops = sphereLoops(2, 3, 28);
    s.bd.forEach((b, bi) => {
      const sp = Math.hypot(b.v[0], b.v[1], b.v[2]) + .12 * Math.hypot(b.w[0], b.w[1], b.w[2]);
      const c = clamp(.08 + b.coff + .6 * Math.min(1, sp / 3.2), 0, .98), br = .95 + .3 * M.kick;
      quatM(b.q[0], b.q[1], b.q[2], b.q[3], M9a);
      const sx = 1 + .32 * b.sq, sy = 1 - .42 * b.sq, cx = b.p[0], cy = b.p[1] - .42 * b.sq * b.r, cz = b.p[2];
      if(b.type === 'sphere'){ wireSphere(loops, 28, cx, cy, cz, b.r, M9a, sx, sy, sx, c, br, 1); return; }
      const sh = SHAPES[b.type], vi = [], vi2 = [];
      for(let k = 0; k < sh.v.length; k++){ const v = sh.v[k], X = M9a[0] * v[0] + M9a[1] * v[1] + M9a[2] * v[2], Y = M9a[3] * v[0] + M9a[4] * v[1] + M9a[5] * v[2], Z = M9a[6] * v[0] + M9a[7] * v[1] + M9a[8] * v[2];
        vi.push(V(cx + X * b.r * sx, cy + Y * b.r * sy, cz + Z * b.r * sx));
        const X2 = M9a[0] * v[0] + M9a[3] * v[1] + M9a[6] * v[2], Y2 = M9a[1] * v[0] + M9a[4] * v[1] + M9a[7] * v[2], Z2 = M9a[2] * v[0] + M9a[5] * v[1] + M9a[8] * v[2];
        vi2.push(V(cx + X2 * b.r * .45 * sx, cy + Y2 * b.r * .45 * sy, cz + Z2 * b.r * .45 * sx)); }
      sh.e.forEach(([p, q]) => { S(vi[p], vi[q], c, br); S(vi2[p], vi2[q], clamp(c + .3, 0, .98), br * .6); });
      if(b.spk > .1){ const v = sh.v[(bi * 3 + Math.floor(t * 3)) % sh.v.length]; spark(cx + (M9a[0] * v[0] + M9a[1] * v[1] + M9a[2] * v[2]) * b.r, cy + (M9a[3] * v[0] + M9a[4] * v[1] + M9a[5] * v[2]) * b.r, cz + (M9a[6] * v[0] + M9a[7] * v[1] + M9a[8] * v[2]) * b.r, .04 * b.spk, b.spk); }
    });
  }
};

// ----------------------------------------------------------------------------- 6 DPENDULUM
const DPD = new Float64Array(4);
function dpDeriv(t1, t2, w1, w2, L1, L2, g, c){       // equal masses
  const d = t1 - t2, sd = Math.sin(d), cd = Math.cos(d), den = 3 - Math.cos(2 * d);
  DPD[0] = w1; DPD[1] = w2;
  DPD[2] = (-g * 3 * Math.sin(t1) - g * Math.sin(t1 - 2 * t2) - 2 * sd * (w2 * w2 * L2 + w1 * w1 * L1 * cd)) / (L1 * den) - c * w1;
  DPD[3] = (2 * sd * (w1 * w1 * L1 * 2 + g * 2 * Math.cos(t1) + w2 * w2 * L2 * cd)) / (L2 * den) - c * w2;
}
DEF.dpend = {
  thick: 1,
  init(s){
    const R = s.rnd, NP = 7, T = 230; s.pd = []; s.T = T;
    for(let i = 0; i < NP; i++){
      const px = (i / (NP - 1) - .5) * 4.3, pz = -.5 + .35 * R();
      s.pd.push({ px, py: .1 + (R() - .5) * .08, pz, yaw0: Math.atan2(-px, 2.4 - pz) + (R() - .5) * .3, th1: 2 + R(), th2: 2 + 2 * R(), w1: 0, w2: 0, L1: .22 + .03 * R(), L2: .2 + .04 * R(), tr: new Float32Array(T * 3), tr1: new Float32Array(T * 3), head: 0, cnt: 0, coff: (i / NP) * .35, yaw: 0 });
    }
  },
  frame(s, M, dt){
    const R = s.rnd;
    s.pd.forEach((p, i) => {
      if(M.onKick) p.w2 += (i % 2 ? 1 : -1) * 1.3 * M.kick;
      if(M.onBar){ p.w1 += (R() - .5) * 13; p.w2 += (R() - .5) * 17; }            // relaunch every bar
      if(M.onSnare && i === (M.bc % 7)) p.w2 += (R() < .5 ? -1 : 1) * 9;
      if(M.onDrop){ p.w1 += (R() < .5 ? -1 : 1) * (14 + 6 * R()); p.w2 += (R() < .5 ? -1 : 1) * (20 + 8 * R()); }
    });
  },
  step(s, h, M){
    const g = 9.8 * (1 + .6 * M.build), c = .1 + .25 * M.calm, sub = 2, hh = h / sub, sc = 1 + .15 * M.bass, T = s.T;
    s.pd.forEach((p, i) => {
      const L1 = p.L1 * sc, L2 = p.L2 * sc;
      for(let it = 0; it < sub; it++){                // RK4
        const a1 = p.th1, a2 = p.th2, b1 = p.w1, b2 = p.w2;
        dpDeriv(a1, a2, b1, b2, L1, L2, g, c); const k1a = DPD[0], k1b = DPD[1], k1c = DPD[2], k1d = DPD[3];
        dpDeriv(a1 + k1a * hh / 2, a2 + k1b * hh / 2, b1 + k1c * hh / 2, b2 + k1d * hh / 2, L1, L2, g, c); const k2a = DPD[0], k2b = DPD[1], k2c = DPD[2], k2d = DPD[3];
        dpDeriv(a1 + k2a * hh / 2, a2 + k2b * hh / 2, b1 + k2c * hh / 2, b2 + k2d * hh / 2, L1, L2, g, c); const k3a = DPD[0], k3b = DPD[1], k3c = DPD[2], k3d = DPD[3];
        dpDeriv(a1 + k3a * hh, a2 + k3b * hh, b1 + k3c * hh, b2 + k3d * hh, L1, L2, g, c);
        p.th1 += hh / 6 * (k1a + 2 * k2a + 2 * k3a + DPD[0]); p.th2 += hh / 6 * (k1b + 2 * k2b + 2 * k3b + DPD[1]);
        p.w1 = clamp(p.w1 + hh / 6 * (k1c + 2 * k2c + 2 * k3c + DPD[2]), -40, 40); p.w2 = clamp(p.w2 + hh / 6 * (k1d + 2 * k2d + 2 * k3d + DPD[3]), -50, 50);
      }
      p.yaw = p.yaw0 + .2 * Math.sin(s.simT * .13 + i * 1.7) + .3 * M.mid * Math.sin(s.simT * .5 + i);
      const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
      const x1 = L1 * Math.sin(p.th1), y1 = -L1 * Math.cos(p.th1), x2 = x1 + L2 * Math.sin(p.th2), y2 = y1 - L2 * Math.cos(p.th2);
      p.head = (p.head + 1) % T; p.cnt = Math.min(T, p.cnt + 1); const o = p.head * 3;
      p.tr[o] = p.px + x2 * cy; p.tr[o + 1] = p.py + y2; p.tr[o + 2] = p.pz - x2 * sy;
      p.tr1[o] = p.px + x1 * cy; p.tr1[o + 1] = p.py + y1; p.tr1[o + 2] = p.pz - x1 * sy;
      p.b1 = [p.tr1[o], p.tr1[o + 1], p.tr1[o + 2]]; p.b2 = [p.tr[o], p.tr[o + 1], p.tr[o + 2]];
    });
  },
  draw(s, M){
    const t = M.t, yaw = .22 * Math.sin(t * .05), D = 2.25 * (1 - .12 * M.build), T = s.T;
    camSet(D * Math.sin(yaw) + s.shx, .12 + s.shy, D * Math.cos(yaw), 0, .02, -.25, 38, D - .6, D + 1.2, .02 * Math.sin(t * .07));
    const len = Math.min(T, Math.floor(T * clamp(.5 + .3 * M.energy + .25 * M.build + .4 * s.blast - .2 * M.calm, .3, 1)));
    s.pd.forEach(p => {
      if(!p.b2) return;
      const m = Math.min(len, p.cnt);
      for(let k = 0; k < m; k++){ const o = ((p.head - k + T) % T) * 3, f = k / m; CP[k * 3] = p.tr[o]; CP[k * 3 + 1] = p.tr[o + 1]; CP[k * 3 + 2] = p.tr[o + 2]; CC[k] = clamp(.1 + p.coff + .55 * f, 0, .98); CBv[k] = Math.pow(1 - f, 1.5); }
      curve(m, 1, false, 1.15);
      const m1 = Math.min(m, 70);
      for(let k = 0; k < m1; k++){ const o = ((p.head - k + T) % T) * 3, f = k / m1; CP[k * 3] = p.tr1[o]; CP[k * 3 + 1] = p.tr1[o + 1]; CP[k * 3 + 2] = p.tr1[o + 2]; CC[k] = clamp(.55 + p.coff, 0, .98); CBv[k] = Math.pow(1 - f, 2) * .5; }
      curve(m1, 1, false, 1);
      const a = V(p.px, p.py, p.pz), b = V(p.b1[0], p.b1[1], p.b1[2]), c = V(p.b2[0], p.b2[1], p.b2[2]);
      S(a, b, .05 + p.coff, .85); S(b, c, .05 + p.coff, .85);
      ring2(p.b1[0], p.b1[1], p.b1[2], .018, 12, .1 + p.coff, 1); ring2(p.b2[0], p.b2[1], p.b2[2], .026, 14, .65 + p.coff * .5, 1.2);
      ring2(p.px, p.py, p.pz, .012, 8, .05, .7);
      if(M.hat > .4) spark(p.b2[0], p.b2[1], p.b2[2], .03 * M.hat, M.hat);
    });
  }
};

// ----------------------------------------------------------------------------- 7 ATTRACTOR
const ATT = [
  { f(x, y, z, o){ o[0] = 10 * (y - x); o[1] = x * (28 - z) - y; o[2] = x * y - 8 / 3 * z; }, dt: .0028, map: [0, 2, 1], seed: [1, 1, 20] },                       // Lorenz
  { f(x, y, z, o){ const a = .95, b = .7, c = .6, d = 3.5, e = .25, f = .1; o[0] = (z - b) * x - d * y; o[1] = d * x + (z - b) * y; o[2] = c + a * z - z * z * z / 3 - (x * x + y * y) * (1 + e * z) + f * z * x * x * x; }, dt: .0075, map: [0, 2, 1], seed: [.1, 0, 0] },   // Aizawa
  { f(x, y, z, o){ const b = .208186; o[0] = Math.sin(y) - b * x; o[1] = Math.sin(z) - b * y; o[2] = Math.sin(x) - b * z; }, dt: .045, map: [0, 1, 2], seed: [1.1, 1.1, -.01] },   // Thomas
  { f(x, y, z, o){ const a = 1.89; o[0] = -a * x - 4 * y - 4 * z - y * y; o[1] = -a * y - 4 * z - 4 * x - z * z; o[2] = -a * z - 4 * x - 4 * y - x * x; }, dt: .0032, map: [0, 1, 2], seed: [-1.48, -1.51, 2.04] }   // Halvorsen
];
const AD = new Float64Array(3), AD2 = new Float64Array(3);
function attCal(a){                                   // auto-fit centre / scale / typical speed
  if(a.c) return; let x = a.seed[0], y = a.seed[1], z = a.seed[2]; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const vs = [];
  for(let i = 0; i < 6000; i++){ a.f(x, y, z, AD); x += AD[0] * a.dt; y += AD[1] * a.dt; z += AD[2] * a.dt;
    if(i > 600){ lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z); hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z); if(i % 10 === 0) vs.push(Math.hypot(AD[0], AD[1], AD[2])); } }
  a.c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  a.sc = .88 / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  vs.sort((p, q) => p - q); a.vmax = vs[Math.floor(vs.length * .92)] * a.sc;
}
DEF.attractor = {
  thick: .75,
  init(s){
    const R = s.rnd, N = 300, T = 18; s.N = N; s.T = T; s.ai = Math.floor(R() * 4); ATT.forEach(attCal);
    const a = ATT[s.ai]; s.p = new Float64Array(N * 3); s.hist = new Float32Array(N * T * 3); s.head = 0; s.cnt = 0; s.spd = new Float32Array(N); s.spk = new Float32Array(N);
    let x = a.seed[0], y = a.seed[1], z = a.seed[2];
    for(let i = 0; i < 400; i++){ a.f(x, y, z, AD); x += AD[0] * a.dt; y += AD[1] * a.dt; z += AD[2] * a.dt; }
    for(let i = 0; i < N; i++){ for(let k = 0; k < 18; k++){ a.f(x, y, z, AD); x += AD[0] * a.dt; y += AD[1] * a.dt; z += AD[2] * a.dt; } s.p[i * 3] = x; s.p[i * 3 + 1] = y; s.p[i * 3 + 2] = z; }
    s.yaw = R() * 6; s.roll = 0;
    this.record(s, true);
  },
  toW(s, a, i, out){ const p = s.p, m = a.map, c = a.c, k = a.sc; out[m[0]] = (p[i * 3] - c[0]) * k; out[m[1]] = (p[i * 3 + 1] - c[1]) * k; out[m[2]] = (p[i * 3 + 2] - c[2]) * k; },
  record(s, fill){
    const a = ATT[s.ai], N = s.N, T = s.T, W3 = [0, 0, 0];
    s.head = (s.head + 1) % T; s.cnt = fill ? T : Math.min(T, s.cnt + 1);
    for(let i = 0; i < N; i++){ this.toW(s, a, i, W3);
      if(fill){ for(let k = 0; k < T; k++){ const o = (i * T + k) * 3; s.hist[o] = W3[0]; s.hist[o + 1] = W3[1]; s.hist[o + 2] = W3[2]; } }
      else { const o = (i * T + s.head) * 3; s.hist[o] = W3[0]; s.hist[o + 1] = W3[1]; s.hist[o + 2] = W3[2]; } }
  },
  frame(s, M, dt){
    const R = s.rnd;
    if(M.onPhrase || M.onDrop){                  // switch attractor: keep normalized positions, they flow onto the new attractor
      const a0 = ATT[s.ai]; s.ai = (s.ai + 1 + (M.onDrop ? 1 : 0)) % ATT.length; const a1 = ATT[s.ai], W3 = [0, 0, 0];
      for(let i = 0; i < s.N; i++){ this.toW(s, a0, i, W3); const m = a1.map; s.p[i * 3] = W3[m[0]] / a1.sc + a1.c[0]; s.p[i * 3 + 1] = W3[m[1]] / a1.sc + a1.c[1]; s.p[i * 3 + 2] = W3[m[2]] / a1.sc + a1.c[2]; }
    }
    if(M.onDrop){ const a = ATT[s.ai]; for(let i = 0; i < s.N * 3; i++) s.p[i] += (R() - .5) * .5 / a.sc; }
    for(let i = 0; i < s.N; i++) s.spk[i] *= Math.exp(-dt * 7);
    if(M.onHat) for(let k = 0; k < 14; k++) s.spk[(R() * s.N) | 0] = 1;
    s.yaw += dt * (.07 + .22 * M.energy + .35 * M.build + .8 * s.blast) * (1 - .5 * M.calm);
    s.roll = .5 * s.blast * Math.sin(M.t * 1.3);
    this.record(s, false);
  },
  step(s, h, M){
    const a = ATT[s.ai], N = s.N, p = s.p, sp = (.35 + .8 * M.energy + .9 * M.kick + .6 * M.build + 1.2 * s.blast), dt = a.dt * sp * (h * 120), lim = 2.6 / a.sc, R = s.rnd;
    for(let i = 0; i < N; i++){
      const o = i * 3, x = p[o], y = p[o + 1], z = p[o + 2];
      a.f(x, y, z, AD); a.f(x + AD[0] * dt * .5, y + AD[1] * dt * .5, z + AD[2] * dt * .5, AD2);
      let nx = x + AD2[0] * dt, ny = y + AD2[1] * dt, nz = z + AD2[2] * dt;
      if(!(Math.abs(nx - a.c[0]) < lim && Math.abs(ny - a.c[1]) < lim && Math.abs(nz - a.c[2]) < lim)){     // escaped: respawn next to another particle
        const j = ((R() * N) | 0) * 3; nx = p[j] + (R() - .5) * .02 / a.sc; ny = p[j + 1] + (R() - .5) * .02 / a.sc; nz = p[j + 2] + (R() - .5) * .02 / a.sc;
        if(!(Math.abs(nx - a.c[0]) < lim)){ nx = a.seed[0]; ny = a.seed[1]; nz = a.seed[2]; }
      }
      p[o] = nx; p[o + 1] = ny; p[o + 2] = nz; s.spd[i] = Math.hypot(AD2[0], AD2[1], AD2[2]) * a.sc;
    }
  },
  draw(s, M){
    const t = M.t, D = 1.62 * (1 - .14 * M.build), a = ATT[s.ai], T = s.T, N = s.N;
    camSet(s.shx, .04 + s.shy, D, 0, 0, 0, 38, D - .45, D + 1.3, s.roll);
    const inst = [[0, 0, 0, 1 + .08 * M.bass + .04 * M.kick, s.yaw, .3 * Math.sin(t * .043), 1, T, 1, 0], [-1.6, .02, -.3, .78, -s.yaw * 1.3 + .9, .4, -1, 12, 2, .3], [1.6, -.02, -.3, .78, -s.yaw * 1.3 - .9, .4, 1, 12, 2, .3]];
    const tw = 1.6 * M.mid * Math.sin(t * .3);
    inst.forEach(([ox, oy, oz, sc, yaw, pitch, mir, TL, stp, coff]) => {
      rotM(yaw, pitch, 0, M9a); const m = Math.min(TL, s.cnt);
      for(let i = 0; i < N; i += stp){
        const cs = clamp(s.spd[i] / (a.vmax + 1e-6), 0, 1), col = clamp(.08 + coff + .7 * cs, 0, .98);
        for(let k = 0; k < m; k++){ const o = (i * T + ((s.head - k + T) % T)) * 3; let x = s.hist[o] * mir, z = s.hist[o + 2]; const y = s.hist[o + 1];
          const an = tw * y, ca = Math.cos(an), sa = Math.sin(an), xx = x * ca - z * sa; z = x * sa + z * ca; x = xx;
          CP[k * 3] = ox + sc * (M9a[0] * x + M9a[1] * y + M9a[2] * z); CP[k * 3 + 1] = oy + sc * (M9a[3] * x + M9a[4] * y + M9a[5] * z); CP[k * 3 + 2] = oz + sc * (M9a[6] * x + M9a[7] * y + M9a[8] * z);
          CC[k] = clamp(col - .25 * k / m, 0, .98); CBv[k] = Math.pow(1 - k / m, 1.2); }
        curve(m, 1, false, stp === 1 ? 1.1 : 1.0);
        if(stp === 1 && s.spk[i] > .2) spark(CP[0], CP[1], CP[2], .02 * s.spk[i], s.spk[i]);
      }
    });
  }
};

// ----------------------------------------------------------------------------- 8 FLOCK
DEF.flock = {
  thick: .85,
  init(s){
    const R = s.rnd, N = 300; s.N = N;
    s.p = new Float32Array(N * 3); s.v = new Float32Array(N * 3); s.up = new Float32Array(N * 3); s.grp = new Uint8Array(N); s.TR = 6; s.tr = new Float32Array(N * s.TR * 3); s.th = 0; s.tc = 0;
    for(let i = 0; i < N; i++){ const g = i % 3, o = i * 3; s.grp[i] = g;
      s.p[o] = (g - 1) * 1.4 + (R() - .5) * .8; s.p[o + 1] = (R() - .5) * .6; s.p[o + 2] = -.4 + (R() - .5) * .8;
      s.v[o] = (R() - .5); s.v[o + 1] = (R() - .5) * .3; s.v[o + 2] = (R() - .5); s.up[o + 1] = 1; }
    for(let i = 0; i < N; i++) for(let k = 0; k < s.TR; k++){ const o = (i * s.TR + k) * 3; s.tr[o] = s.p[i * 3]; s.tr[o + 1] = s.p[i * 3 + 1]; s.tr[o + 2] = s.p[i * 3 + 2]; }
    s.gx = 33; s.gy = 6; s.gz = 10; s.cellH = new Int32Array(s.gx * s.gy * s.gz); s.nxt = new Int32Array(N); s.tight = 0; s.flip = 0; s.ac = new Float32Array(N * 3);
  },
  frame(s, M, dt){
    const R = s.rnd; s.tight *= Math.exp(-dt * 2.8);
    if(M.onKick) s.tight = Math.min(1.4, s.tight + .55 + .45 * M.kick);
    if(M.onSnare){ const g = M.bc % 3; for(let i = 0; i < s.N; i++) if(s.grp[i] === g){ s.v[i * 3] *= -1; s.v[i * 3 + 2] *= -1; } }
    if(M.onDrop) for(let i = 0; i < s.N * 3; i++) s.v[i] += (R() - .5) * 3.5;
    s.tc++; if(s.tc % 3 === 0){ s.th = (s.th + 1) % s.TR; for(let i = 0; i < s.N; i++){ const o = (i * s.TR + s.th) * 3; s.tr[o] = s.p[i * 3]; s.tr[o + 1] = s.p[i * 3 + 1]; s.tr[o + 2] = s.p[i * 3 + 2]; } }
  },
  step(s, h, M){
    s.flip ^= 1; if(s.flip) return; const dt = h * 2;      // boids at 60 Hz
    const { N, p, v, gx, gy, gz, cellH, nxt, ac, grp } = s, CS = .2, X0 = -3.3, Y0 = -.6, Z0 = -1.5, t = s.simT, bl = s.blast;
    cellH.fill(-1);
    for(let i = 0; i < N; i++){ const o = i * 3, cx = clamp(((p[o] - X0) / CS) | 0, 0, gx - 1), cy = clamp(((p[o + 1] - Y0) / CS) | 0, 0, gy - 1), cz = clamp(((p[o + 2] - Z0) / CS) | 0, 0, gz - 1), c = (cz * gy + cy) * gx + cx; nxt[i] = cellH[c]; cellH[c] = i; }
    const tg = s.tight, wSep = 1.4 * (1 + 5 * bl), wAli = .9, wCoh = .22 * (1 + 3 * tg) * (1 - .9 * bl), wSeek = .65 * (1 + 1.5 * tg) * (1 - bl), vmax = .95 * (1 + .5 * M.bass + .5 * bl + .3 * M.build), vmin = .4;
    const TGT = [];
    for(let g = 0; g < 3; g++) TGT.push([2.8 * Math.sin(t * .11 + g * 2.1), .32 * Math.sin(t * .23 + g * 1.3), -.45 + .55 * Math.sin(t * .17 + g * 1.3)]);
    for(let i = 0; i < N; i++){
      const o = i * 3, px = p[o], py = p[o + 1], pz = p[o + 2];
      const cx = clamp(((px - X0) / CS) | 0, 0, gx - 1), cy = clamp(((py - Y0) / CS) | 0, 0, gy - 1), cz = clamp(((pz - Z0) / CS) | 0, 0, gz - 1);
      let sx = 0, sy = 0, sz = 0, axx = 0, ayy = 0, azz = 0, mx = 0, my = 0, mz = 0, nn = 0;
      for(let dz = -1; dz <= 1; dz++){ const zz = cz + dz; if(zz < 0 || zz >= gz) continue;
        for(let dy = -1; dy <= 1; dy++){ const yy = cy + dy; if(yy < 0 || yy >= gy) continue;
          for(let dx = -1; dx <= 1; dx++){ const xx = cx + dx; if(xx < 0 || xx >= gx) continue;
            let j = cellH[(zz * gy + yy) * gx + xx], lim = 0;
            while(j >= 0 && lim < 14){ if(j !== i){ const oj = j * 3, ex = px - p[oj], ey = py - p[oj + 1], ez = pz - p[oj + 2], d2 = ex * ex + ey * ey + ez * ez;
                if(d2 < .04){ nn++; lim++; axx += v[oj]; ayy += v[oj + 1]; azz += v[oj + 2]; mx += p[oj]; my += p[oj + 1]; mz += p[oj + 2];
                  if(d2 < .02){ const k = 1 / (d2 + 1e-3); sx += ex * k; sy += ey * k; sz += ez * k; } } }
              j = nxt[j]; } } } }
      let fx = 0, fy = 0, fz = 0;
      if(nn){ fx += (axx / nn - v[o]) * wAli + (mx / nn - px) * wCoh * 4; fy += (ayy / nn - v[o + 1]) * wAli + (my / nn - py) * wCoh * 4; fz += (azz / nn - v[o + 2]) * wAli + (mz / nn - pz) * wCoh * 4; }
      fx += sx * wSep * .045; fy += sy * wSep * .045; fz += sz * wSep * .045;
      const T0 = TGT[grp[i]], tx = T0[0] - px, ty = T0[1] - py, tz = T0[2] - pz, tl = Math.hypot(tx, ty, tz) + .1;
      fx += tx / tl * wSeek; fy += ty / tl * wSeek; fz += tz / tl * wSeek;
      const sw = .3 + 1.4 * M.mid; fx += -tz * sw * .4; fz += tx * sw * .4;
      if(px > 3.0) fx -= (px - 3.0) * 6; if(px < -3.0) fx -= (px + 3.0) * 6; if(py > .45) fy -= (py - .45) * 8; if(py < -.45) fy -= (py + .45) * 8; if(pz > .35) fz -= (pz - .35) * 6; if(pz < -1.3) fz -= (pz + 1.3) * 6;
      ac[o] = fx; ac[o + 1] = fy; ac[o + 2] = fz;
    }
    for(let i = 0; i < N; i++){ const o = i * 3;
      v[o] += ac[o] * dt; v[o + 1] += ac[o + 1] * dt; v[o + 2] += ac[o + 2] * dt;
      const sp = Math.hypot(v[o], v[o + 1], v[o + 2]) + 1e-6, k = sp > vmax ? vmax / sp : sp < vmin ? vmin / sp : 1; v[o] *= k; v[o + 1] *= k; v[o + 2] *= k;
      p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt;
      const sl = Math.hypot(v[o], v[o + 1], v[o + 2]), fxn = v[o] / sl, fyn = v[o + 1] / sl, fzn = v[o + 2] / sl;      // banking
      let ux = ac[o] * .12, uy = 1 + ac[o + 1] * .12, uz = ac[o + 2] * .12; const dd = ux * fxn + uy * fyn + uz * fzn; ux -= dd * fxn; uy -= dd * fyn; uz -= dd * fzn;
      const ul = Math.hypot(ux, uy, uz) + 1e-6; s.up[o] += (ux / ul - s.up[o]) * .2; s.up[o + 1] += (uy / ul - s.up[o + 1]) * .2; s.up[o + 2] += (uz / ul - s.up[o + 2]) * .2;
    }
  },
  draw(s, M){
    const t = M.t, yaw = .12 * Math.sin(t * .05), D = 2.4 * (1 - .12 * M.build);
    camSet(D * Math.sin(yaw) + s.shx, .2 + s.shy, D * Math.cos(yaw), 0, 0, -.4, 38, D - .5, D + 1.5, 0);
    const { N, p, v, up, grp, tr, TR } = s, sz = .052 * (1 + .25 * M.kick);
    for(let i = 0; i < N; i++){
      const o = i * 3, sl = Math.hypot(v[o], v[o + 1], v[o + 2]) + 1e-6, fx = v[o] / sl, fy = v[o + 1] / sl, fz = v[o + 2] / sl;
      const ux = up[o], uy = up[o + 1], uz = up[o + 2], rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux;
      const px = p[o], py = p[o + 1], pz = p[o + 2];
      const c = clamp(grp[i] * .3 + .05 + .25 * Math.min(1, (sl - .4) / .8), 0, .98), b = 1.05;
      const tip = V(px + fx * sz, py + fy * sz, pz + fz * sz), wl = V(px - fx * sz * .7 + rx * sz * .85 - ux * sz * .1, py - fy * sz * .7 + ry * sz * .85 - uy * sz * .1, pz - fz * sz * .7 + rz * sz * .85 - uz * sz * .1);
      const wr = V(px - fx * sz * .7 - rx * sz * .85 - ux * sz * .1, py - fy * sz * .7 - ry * sz * .85 - uy * sz * .1, pz - fz * sz * .7 - rz * sz * .85 - uz * sz * .1), nt = V(px - fx * sz * .2 + ux * sz * .15, py - fy * sz * .2 + uy * sz * .15, pz - fz * sz * .2 + uz * sz * .15);
      S(tip, wl, c, b); S(tip, wr, c, b); S(wl, nt, c, b * .8); S(nt, wr, c, b * .8);
      let pv = V(px - fx * sz * .3, py - fy * sz * .3, pz - fz * sz * .3);
      for(let k = 0; k < TR - 1; k++){ const q = (i * TR + ((s.th - k + TR) % TR)) * 3, nvv = V(tr[q], tr[q + 1], tr[q + 2]); S(pv, nvv, c, .4 * (1 - k / (TR - 1))); pv = nvv; }
    }
  }
};

// ----------------------------------------------------------------------------- 9 FERRO
function fibDirs(n){ const d = new Float32Array(n * 3); for(let i = 0; i < n; i++){ const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996323; d[i * 3] = Math.cos(a) * r; d[i * 3 + 1] = y; d[i * 3 + 2] = Math.sin(a) * r; } return d; }
function ferroBlob(R0, nSp, nLat, nRing, nMer, nMerP, rnd){
  const b = { R0, R: R0, Rv: 0, nSp, sd: fibDirs(nSp), h: new Float32Array(nSp), hv: new Float32Array(nSp), bu: new Float32Array(nSp), spk: new Float32Array(nSp), loops: [], p: [0, 0, 0], v: [0, 0, 0], sg: 0, orb: 0 };
  const sig = 1.35 * Math.sqrt(4 * Math.PI / nSp);
  for(let i = 0; i < nSp; i++) b.bu[i] = clamp(.05 + .9 * Math.pow(Math.abs(b.sd[i * 3 + 1]), .85) + (rnd() - .5) * .16, 0, 1);   // equator = bass .. poles = highs
  const mk = (dirs, m, closed) => {             // a mesh loop with precomputed nearest-spike weights
    const nb = new Int16Array(m * 3), wt = new Float32Array(m * 3);
    for(let k = 0; k < m; k++){ const x = dirs[k * 3], y = dirs[k * 3 + 1], z = dirs[k * 3 + 2], best = [[-2, 0], [-2, 0], [-2, 0]];
      for(let i = 0; i < nSp; i++){ const dd = x * b.sd[i * 3] + y * b.sd[i * 3 + 1] + z * b.sd[i * 3 + 2]; if(dd > best[2][0]){ best[2] = [dd, i]; best.sort((p, q) => q[0] - p[0]); } }
      for(let j = 0; j < 3; j++){ nb[k * 3 + j] = best[j][1]; const ang = Math.acos(clamp(best[j][0], -1, 1)); wt[k * 3 + j] = Math.pow(Math.max(0, 1 - ang / sig), 2.4); } }
    b.loops.push({ dirs, m, closed, nb, wt });
  };
  for(let k = 1; k <= nLat; k++){ const la = -Math.PI / 2 + Math.PI * k / (nLat + 1), d = new Float32Array(nRing * 3);
    for(let i = 0; i < nRing; i++){ const a = i / nRing * TAU; d[i * 3] = Math.cos(la) * Math.cos(a); d[i * 3 + 1] = Math.sin(la); d[i * 3 + 2] = Math.cos(la) * Math.sin(a); } mk(d, nRing, true); }
  for(let k = 0; k < nMer; k++){ const lo = k / nMer * TAU, d = new Float32Array(nMerP * 3);
    for(let i = 0; i < nMerP; i++){ const la = -Math.PI / 2 + Math.PI * (i + .5) / nMerP; d[i * 3] = Math.cos(la) * Math.cos(lo); d[i * 3 + 1] = Math.sin(la); d[i * 3 + 2] = Math.cos(la) * Math.sin(lo); } mk(d, nMerP, false); }
  return b;
}
DEF.ferro = {
  thick: .85,
  init(s){
    const R = s.rnd;
    s.blobs = [ferroBlob(.27, 150, 12, 72, 18, 40, R), ferroBlob(.13, 60, 7, 40, 10, 22, R), ferroBlob(.13, 60, 7, 40, 10, 22, R), ferroBlob(.1, 40, 6, 32, 8, 18, R), ferroBlob(.1, 40, 6, 32, 8, 18, R)];
    s.blobs.forEach((b, i) => { b.sg = i ? (i % 2 ? -1 : 1) : 0; b.orb = i > 2 ? 2.45 : 1.5; b.p = [b.sg * b.orb, 0, -.3]; }); s.yaw = 0;
  },
  frame(s, M, dt){
    const R = s.rnd;
    s.yaw += dt * (.12 + .25 * M.energy + .5 * M.build + 1.2 * s.blast);
    s.blobs.forEach((b, bi) => {
      for(let i = 0; i < b.nSp; i++) b.spk[i] *= Math.exp(-dt * 6);
      if(M.onHat) for(let k = 0; k < 6; k++) b.spk[(R() * b.nSp) | 0] = 1;
      if(M.onKick){ for(let i = 0; i < b.nSp; i++) b.hv[i] += (1.6 + 1.2 * R()) * M.kick * (b.bu[i] < .4 ? 1.4 : .6); b.Rv += .5 * M.kick * b.R0; }
      if(M.onSnare) for(let k = 0; k < b.nSp / 5; k++) b.hv[(R() * b.nSp) | 0] += 2.2 * M.snare;
      if(M.onDrop){ for(let i = 0; i < b.nSp; i++) b.hv[i] += 2 + 2 * R(); b.Rv += 2.5 * b.R0; if(bi){ b.v[0] += b.sg * 2.5; b.v[1] += (R() - .5) * 2; } }
    });
  },
  step(s, h, M){
    const bands = M.bands, amp = (.35 + .85 * M.bass + .35 * M.energy) * (1 + .5 * M.build), t = s.simT;
    s.blobs.forEach((b, bi) => {
      const hmax = b.R0 * 1.05;
      for(let i = 0; i < b.nSp; i++){ const u = b.bu[i], bf = u * 31, i0 = bf | 0, fr = bf - i0, bv = bands[i0] * (1 - fr) + bands[Math.min(31, i0 + 1)] * fr;
        const tg = hmax * (.05 + amp * bv * (.8 + .4 * Math.sin(t * 2 + i)) + .9 * s.blast * (.5 + .5 * Math.sin(i * 1.7))) * (1 - .4 * M.calm);
        b.hv[i] += (180 * (tg - b.h[i]) - 9 * b.hv[i]) * h; b.h[i] += b.hv[i] * h;
        if(b.h[i] < 0){ b.h[i] = 0; if(b.hv[i] < 0) b.hv[i] = 0; } else if(b.h[i] > hmax * 1.15){ b.h[i] = hmax * 1.15; if(b.hv[i] > 0) b.hv[i] = 0; } }
      const Rt = b.R0 * (1 + .16 * M.bass + .08 * M.kick + .06 * Math.sin(t * 1.3));
      b.Rv += (70 * (Rt - b.R) - 7 * b.Rv) * h; b.R += b.Rv * h;
      if(bi){ const sg = b.sg, tx = sg * (b.orb + .12 * Math.sin(t * .3 + bi)), ty = .16 * Math.sin(t * .6 + bi), tz = -.25 + .3 * Math.cos(t * .4 + bi * 2) - (bi > 2 ? .4 : 0);
        for(let a = 0; a < 3; a++){ const tgt = a === 0 ? tx : a === 1 ? ty : tz; b.v[a] += (5 * (tgt - b.p[a]) - 2.2 * b.v[a]) * h; b.p[a] += b.v[a] * h; } }
    });
  },
  draw(s, M){
    const t = M.t, D = 2.3 * (1 - .12 * M.build), yaw = .1 * Math.sin(t * .05);
    camSet(D * Math.sin(yaw) + s.shx, .12 + s.shy, D * Math.cos(yaw), 0, 0, 0, 38, D - .5, D + .8, 0);
    const tw = 1.5 * M.mid * Math.sin(t * .4);
    s.blobs.forEach((b, bi) => {
      rotM(s.yaw * (bi ? -1.4 : 1) + bi, .35 + .15 * Math.sin(t * .21 + bi), .1 * Math.sin(t * .17), M9a);
      const R = b.R, hmax = b.R0 * 1.05, bx = b.p[0], by = b.p[1], bz = b.p[2], br = bi ? .8 : 1;
      const xf = (x, y, z, k) => { const an = tw * y, ca = Math.cos(an), sa = Math.sin(an), xx = x * ca - z * sa, zz = x * sa + z * ca;
        CP[k * 3] = bx + M9a[0] * xx + M9a[1] * y + M9a[2] * zz; CP[k * 3 + 1] = by + M9a[3] * xx + M9a[4] * y + M9a[5] * zz; CP[k * 3 + 2] = bz + M9a[6] * xx + M9a[7] * y + M9a[8] * zz; };
      b.loops.forEach(L => {
        for(let k = 0; k < L.m; k++){ const o = k * 3; let dsp = 0; for(let j = 0; j < 3; j++) dsp += b.h[L.nb[o + j]] * L.wt[o + j];
          const r = R + dsp; xf(L.dirs[o] * r, L.dirs[o + 1] * r, L.dirs[o + 2] * r, k); CC[k] = clamp(.06 + .8 * dsp / hmax, 0, .98); CBv[k] = .75 + .5 * Math.min(1, dsp / hmax); }
        curve(L.m, 1, L.closed, br * .85);
      });
      for(let i = 0; i < b.nSp; i++){ const hh = b.h[i]; if(hh < hmax * .12) continue;   // needles: thin cones along the normal
        const dx = b.sd[i * 3], dy = b.sd[i * 3 + 1], dz = b.sd[i * 3 + 2];
        const ax = Math.abs(dy) < .9 ? 0 : 1, ay = ax ? 0 : 1; const t1x = -dz * ay, t1y = dz * ax, t1z = dx * ay - dy * ax, tl = Math.hypot(t1x, t1y, t1z);
        const ux = t1x / tl, uy = t1y / tl, uz = t1z / tl, wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux;
        const rt = R + hh * 1.6, rb = R + hh * .5, sp = .055 * (hh / hmax + .3);
        xf(dx * rt, dy * rt, dz * rt, 0); const tip = V(CP[0], CP[1], CP[2]);
        const c = b.spk[i] > .4 ? HOT : clamp(.45 + .5 * hh / hmax, 0, .98);
        for(let q = 0; q < 3; q++){ const an = q / 3 * TAU + i, ca = Math.cos(an) * sp, sa = Math.sin(an) * sp;
          xf((dx + ux * ca + wx * sa) * rb, (dy + uy * ca + wy * sa) * rb, (dz + uz * ca + wz * sa) * rb, 0); S(V(CP[0], CP[1], CP[2]), tip, c, br * (.8 + .4 * b.spk[i])); }
      }
    });
  }
};

// ----------------------------------------------------------------------------- 10 KNOT
const KNOTS = [[2, 3], [3, 2], [2, 5], [3, 4], [5, 2], [3, 5], [4, 3], [5, 3], [2, 7], [4, 5]];
function knotPt(u, p, q, o){ const ph = u * TAU, r = 2.1 + Math.cos(q * ph); o[0] = r * Math.cos(p * ph) / 3.1; o[1] = r * Math.sin(p * ph) / 3.1; o[2] = -Math.sin(q * ph) / 3.1 * 1.25; }
DEF.knot = {
  thick: .9,
  init(s){
    const R = s.rnd;
    const mk = (M_, sc, pos, ki, spin) => ({ M: M_, sc, pos, ka: ki, kb: ki, m: 1, x: new Float32Array(M_ * 3), v: new Float32Array(M_ * 3), tg: new Float32Array(M_ * 3), fr: new Float32Array(M_ * 6), TT: new Float32Array(M_ * 3), spin, tw: 0, twv: 0, pul: [], spk: new Float32Array(M_), rot: R() * 6, hol: 0 });
    s.kn = [mk(340, .44, [0, 0, 0], Math.floor(R() * 3), 1), mk(240, .33, [-1.55, .02, -.3], 1, -1.3), mk(240, .33, [1.55, -.02, -.3], 2, -1.1)];
    s.kn.forEach(k => { this.target(k, 0); k.x.set(k.tg); });
  },
  target(k, bl){                                      // A -> unknot (circle) -> B, eased; the elastic loop follows with lag
    const A_ = [0, 0, 0], B_ = [0, 0, 0], ka = KNOTS[k.ka], kb = KNOTS[k.kb], m = k.m, e = m < .5 ? sm(0, 1, m * 2) : sm(0, 1, m * 2 - 1);
    const S_ = k.sc * (1 + 1.3 * bl);
    for(let i = 0; i < k.M; i++){ const u = i / k.M; let x, y, z;
      const cx = Math.cos(u * TAU) * .72, cy = Math.sin(u * TAU) * .72;
      if(m >= 1){ knotPt(u, kb[0], kb[1], A_); x = A_[0]; y = A_[1]; z = A_[2]; }
      else if(m < .5){ knotPt(u, ka[0], ka[1], A_); x = A_[0] + (cx - A_[0]) * e; y = A_[1] + (cy - A_[1]) * e; z = A_[2] * (1 - e); }
      else { knotPt(u, kb[0], kb[1], B_); x = cx + (B_[0] - cx) * e; y = cy + (B_[1] - cy) * e; z = B_[2] * e; }
      k.tg[i * 3] = x * S_; k.tg[i * 3 + 1] = y * S_; k.tg[i * 3 + 2] = z * S_; }
  },
  frame(s, M, dt){
    const R = s.rnd;
    s.kn.forEach((k, ki) => {
      if(k.m < 1) k.m = Math.min(1, k.m + dt / (M.spb * (M.onDrop ? 2 : 6)));
      if(M.onPhrase || (M.onDrop && ki === 0) || (M.onDrop && ki > 0 && R() < .5)){ k.ka = k.kb; let nk; do { nk = Math.floor(R() * (ki ? 3 : 8)); } while(nk === k.ka); k.kb = nk; k.m = 0; }
      k.pul.forEach(p => { p.u += p.d * dt / (M.spb * 2.2); p.a *= Math.exp(-dt * 1.3); }); k.pul = k.pul.filter(p => p.a > .05);
      if(M.onKick && k.pul.length < 6){ const u0 = R(); k.pul.push({ u: u0, d: 1, a: M.kick }, { u: u0, d: -1, a: M.kick }); }
      if(M.onSnare) k.twv += (R() < .5 ? -1 : 1) * (5 + 6 * M.snare);
      for(let i = 0; i < k.M; i++) k.spk[i] *= Math.exp(-dt * 7);
      if(M.onHat) for(let q = 0; q < 8; q++) k.spk[(R() * k.M) | 0] = 1;
      k.rot += dt * (.12 + .25 * M.energy + .3 * M.build) * k.spin;
    });
  },
  step(s, h, M){
    const sub = 2, hh = h / sub, kS = 90 + 80 * M.build, cS = 9, kl = 160;
    s.kn.forEach(k => {
      this.target(k, s.blast * (1 - s.blast) * 3.2);
      k.twv += (-6 * k.tw - 3.5 * k.twv) * h; k.tw += k.twv * h;
      const x = k.x, v = k.v, tg = k.tg, n = k.M;
      for(let it = 0; it < sub; it++){
        for(let i = 0; i < n; i++){ const o = i * 3, a = ((i + n - 1) % n) * 3, b = ((i + 1) % n) * 3;
          for(let c = 0; c < 3; c++){ const f = kS * (tg[o + c] - x[o + c]) - cS * v[o + c] + kl * (x[a + c] + x[b + c] - 2 * x[o + c]); v[o + c] += f * hh; } }
        for(let i = 0; i < n * 3; i++) x[i] += v[i] * hh;
      }
    });
  },
  draw(s, M){
    const t = M.t, D = 2.15 * (1 - .12 * M.build), yaw = .1 * Math.sin(t * .05);
    camSet(D * Math.sin(yaw) + s.shx, .1 + s.shy, D * Math.cos(yaw), 0, 0, -.1, 38, D - .55, D + .9, 0);
    s.kn.forEach((k, ki) => {
      const n = k.M, x = k.x, v = k.v, fr = k.fr, TT = k.TT, sc = 1 + .1 * M.bass + .04 * M.kick;
      rotM(.3 * Math.sin(k.rot * .7), .3 + .15 * Math.sin(t * .13 + ki), k.rot, M9a);
      // parallel-transport frame with holonomy correction (closed curve)
      for(let i = 0; i < n; i++){ const a = ((i + n - 1) % n) * 3, b = ((i + 1) % n) * 3; const tx = x[b] - x[a], ty = x[b + 1] - x[a + 1], tz = x[b + 2] - x[a + 2], l = Math.hypot(tx, ty, tz) + 1e-9; TT[i * 3] = tx / l; TT[i * 3 + 1] = ty / l; TT[i * 3 + 2] = tz / l; }
      let nx = -TT[1], ny = TT[0], nz = 0; if(Math.hypot(nx, ny) < .1){ nx = 0; ny = -TT[2]; nz = TT[1]; } let nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      const n0x = nx, n0y = ny, n0z = nz;
      for(let i = 0; i <= n; i++){ const ii = i % n, tx = TT[ii * 3], ty = TT[ii * 3 + 1], tz = TT[ii * 3 + 2], d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; nl = Math.hypot(nx, ny, nz) + 1e-9; nx /= nl; ny /= nl; nz /= nl;
        if(i < n){ fr[ii * 6] = nx; fr[ii * 6 + 1] = ny; fr[ii * 6 + 2] = nz; } }
      { const tx = TT[0], ty = TT[1], tz = TT[2], bx = ty * n0z - tz * n0y, by = tz * n0x - tx * n0z, bz = tx * n0y - ty * n0x;
        k.hol = Math.atan2(nx * bx + ny * by + nz * bz, nx * n0x + ny * n0y + nz * n0z); }
      for(let i = 0; i < n; i++){ const tx = TT[i * 3], ty = TT[i * 3 + 1], tz = TT[i * 3 + 2], ax = fr[i * 6], ay = fr[i * 6 + 1], az = fr[i * 6 + 2];
        fr[i * 6 + 3] = ty * az - tz * ay; fr[i * 6 + 4] = tz * ax - tx * az; fr[i * 6 + 5] = tx * ay - ty * ax; }
      const kb = KNOTS[k.kb], nTw = kb[1], rho0 = k.sc * .036 * (1 + .3 * M.bass) * (1 + 1.5 * s.blast * (1 - s.blast) * 3), spin = k.tw + s.simT * (.6 + 2.2 * M.mid) * k.spin, br = ki ? .85 : 1.05;
      const RR = A.P3DBG ? 1 : 3, base0 = nv;
      for(let j = 0; j < RR; j++){
        for(let i = 0; i < n; i++){ const u = i / n; let rho = rho0;
          for(let q = 0; q < k.pul.length; q++){ let du = Math.abs(u - (((k.pul[q].u % 1) + 1) % 1)); du = Math.min(du, 1 - du); rho += rho0 * 3 * k.pul[q].a * Math.exp(-du * du / .0012); }
          const an = j / RR * TAU + spin + nTw * TAU * u - k.hol * u, ca = Math.cos(an) * rho, sa = Math.sin(an) * rho, o = i * 3, f = i * 6;
          const px = (x[o] + fr[f] * ca + fr[f + 3] * sa) * sc, py = (x[o + 1] + fr[f + 1] * ca + fr[f + 4] * sa) * sc, pz = (x[o + 2] + fr[f + 2] * ca + fr[f + 5] * sa) * sc;
          CP[i * 3] = k.pos[0] + M9a[0] * px + M9a[1] * py + M9a[2] * pz; CP[i * 3 + 1] = k.pos[1] + M9a[3] * px + M9a[4] * py + M9a[5] * pz; CP[i * 3 + 2] = k.pos[2] + M9a[6] * px + M9a[7] * py + M9a[8] * pz;
          const sp = Math.hypot(v[o], v[o + 1], v[o + 2]), dz = (M9a[6] * x[o] + M9a[7] * x[o + 1] + M9a[8] * x[o + 2]) / (k.sc * 1.2);
          CC[i] = k.spk[i] > .5 ? HOT : clamp(.32 + .3 * dz + .1 * j + .45 * Math.min(1, sp / 1.2), 0, .98); CBv[i] = 1 + .5 * k.spk[i]; }
        curve(n, 1, true, br);
      }
      for(let i = 0; i < n; i += 17) for(let j = 0; j < RR; j++) S(base0 + j * n + i, base0 + ((j + 1) % RR) * n + i, .5, .18 * br);   // faint rungs
    });
  }
};

// ----------------------------------------------------------------------------- 11 SHATTER
function shell(faces, R0, pos, spin){
  const n = faces.length, sh = { n, R0, pos, spin, nv: faces[0].length, hc: new Float32Array(n * 3), lv: new Float32Array(n * faces[0].length * 3), o: new Float32Array(n * 3), v: new Float32Array(n * 3), q: new Float32Array(n * 4), w: new Float32Array(n * 3), spk: new Float32Array(n), yaw: 0 };
  faces.forEach((f, i) => { const c = [0, 0, 0]; f.forEach(p => { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }); c[0] /= f.length; c[1] /= f.length; c[2] /= f.length;
    sh.hc.set([c[0] * R0, c[1] * R0, c[2] * R0], i * 3); f.forEach((p, k) => sh.lv.set([(p[0] - c[0]) * R0, (p[1] - c[1]) * R0, (p[2] - c[2]) * R0], (i * sh.nv + k) * 3)); sh.q[i * 4 + 3] = 1; });
  return sh;
}
DEF.shatter = {
  thick: .95,
  init(s){
    const g3 = geodesic(3), g2 = geodesic(2), dd = dodecaFaces();
    s.sh = [shell(g3, .37, [0, 0, 0], 1), shell(dd, .2, [0, 0, 0], -1.6), shell(g2, .25, [-1.55, .02, -.25], -1.2), shell(g2, .25, [1.55, -.02, -.25], -1.2), shell(dd, .2, [-2.75, -.03, -.75], 1.3), shell(dd, .2, [2.75, .03, -.75], 1.3)];
    s.sh.forEach((h, i) => h.yaw = i * 1.1);
  },
  frame(s, M, dt){
    const R = s.rnd;
    s.sh.forEach((h, hi) => {
      h.yaw += dt * (.14 + .25 * M.energy + .4 * M.build + .9 * s.blast) * h.spin;
      for(let i = 0; i < h.n; i++) h.spk[i] *= Math.exp(-dt * 6);
      if(M.onHat) for(let k = 0; k < 4; k++) h.spk[(R() * h.n) | 0] = 1;
      const kick = M.onKick ? (.5 + .6 * M.kick) * (hi === 1 ? -.6 : 1) : 0;
      for(let i = 0; i < h.n; i++){ const o = i * 3, l = Math.hypot(h.hc[o], h.hc[o + 1], h.hc[o + 2]) + 1e-6, nx = h.hc[o] / l, ny = h.hc[o + 1] / l, nz = h.hc[o + 2] / l;
        if(kick){ const k2 = kick * (.7 + .6 * R()); h.v[o] += nx * k2; h.v[o + 1] += ny * k2; h.v[o + 2] += nz * k2; }
        if(M.onDrop){ const sp = (1.4 + 1.8 * R()) * (hi === 1 ? .6 : 1); h.v[o] += nx * sp + (R() - .5) * .9; h.v[o + 1] += ny * sp + (R() - .5) * .9; h.v[o + 2] += nz * sp + (R() - .5) * .9; h.w[o] += (R() - .5) * 16; h.w[o + 1] += (R() - .5) * 16; h.w[o + 2] += (R() - .5) * 16; } }
      if(M.onSnare) for(let k = 0; k < Math.max(2, h.n / 14); k++){ const i = (R() * h.n) | 0, o = i * 3; h.v[o] += h.hc[o] / h.R0 * 1.6 * M.snare; h.v[o + 1] += h.hc[o + 1] / h.R0 * 1.6 * M.snare; h.v[o + 2] += h.hc[o + 2] / h.R0 * 1.6 * M.snare; h.w[o] += (R() - .5) * 14; h.w[o + 2] += (R() - .5) * 14; }
    });
  },
  step(s, h, M){
    const bl = s.blast, rec = sm(.62, .1, bl), k = (60 + 50 * M.build) * rec * rec + .3, c = 2 * Math.sqrt(k) * .42 + .35, kr = (45 + 30 * M.build) * rec * rec + .2, cr = 2 * Math.sqrt(kr) * .5 + .3;
    const sep = .03 * M.calm + .015 * M.bass;
    s.sh.forEach(sh => {
      const { n, o, v, q, w, hc } = sh;
      for(let i = 0; i < n; i++){ const a = i * 3, l = Math.hypot(hc[a], hc[a + 1], hc[a + 2]) + 1e-6;
        for(let d = 0; d < 3; d++){ const tgt = hc[a + d] / l * sep * sh.R0 * 3; v[a + d] += (-k * (o[a + d] - tgt) - c * v[a + d]) * h; o[a + d] += v[a + d] * h; }
        const b = i * 4; if(q[b + 3] < 0){ q[b] = -q[b]; q[b + 1] = -q[b + 1]; q[b + 2] = -q[b + 2]; q[b + 3] = -q[b + 3]; }
        w[a] += (-kr * 2 * q[b] - cr * w[a]) * h; w[a + 1] += (-kr * 2 * q[b + 1] - cr * w[a + 1]) * h; w[a + 2] += (-kr * 2 * q[b + 2] - cr * w[a + 2]) * h;
        quatStep(q, b, w[a], w[a + 1], w[a + 2], h); }
    });
  },
  draw(s, M){
    const t = M.t, D = 2.15 * (1 - .12 * M.build), yaw = .12 * Math.sin(t * .05);
    camSet(D * Math.sin(yaw) + s.shx, .14 + s.shy, D * Math.cos(yaw), 0, 0, -.1, 38, D - .5, D + 1.4, 0);
    const vi = new Int32Array(12), vi2 = new Int32Array(12);
    s.sh.forEach((sh, hi) => {
      rotM(sh.yaw, .4 + .2 * Math.sin(t * .11 + hi), .15 * Math.sin(t * .07 + hi), M9a);
      const S_ = 1 + .08 * M.bass + .03 * M.kick, P = sh.pos, nvv = sh.nv, br = hi === 0 ? 1.05 : hi === 1 ? .8 : .9;
      for(let i = 0; i < sh.n; i++){
        const a = i * 3; quatM(sh.q[i * 4], sh.q[i * 4 + 1], sh.q[i * 4 + 2], sh.q[i * 4 + 3], M9b);
        const cx = sh.hc[a] + sh.o[a], cy = sh.hc[a + 1] + sh.o[a + 1], cz = sh.hc[a + 2] + sh.o[a + 2];
        const sp = Math.hypot(sh.v[a], sh.v[a + 1], sh.v[a + 2]) + .06 * Math.hypot(sh.w[a], sh.w[a + 1], sh.w[a + 2]);
        const dep = (M9a[6] * sh.hc[a] + M9a[7] * sh.hc[a + 1] + M9a[8] * sh.hc[a + 2]) / sh.R0;
        const c = sh.spk[i] > .5 ? HOT : clamp(.3 + .22 * dep + (hi === 1 ? .3 : 0) + .5 * Math.min(1, sp / 2), 0, .98);
        for(let k = 0; k < nvv; k++){ const l = (i * nvv + k) * 3, lx = sh.lv[l], ly = sh.lv[l + 1], lz = sh.lv[l + 2];
          const rx = M9b[0] * lx + M9b[1] * ly + M9b[2] * lz, ry = M9b[3] * lx + M9b[4] * ly + M9b[5] * lz, rz = M9b[6] * lx + M9b[7] * ly + M9b[8] * lz;
          for(let z = 0; z < 2; z++){ const f = z ? .62 : .94, X = (cx + rx * f) * S_, Y = (cy + ry * f) * S_, Z = (cz + rz * f) * S_;
            const id = V(P[0] + M9a[0] * X + M9a[1] * Y + M9a[2] * Z, P[1] + M9a[3] * X + M9a[4] * Y + M9a[5] * Z, P[2] + M9a[6] * X + M9a[7] * Y + M9a[8] * Z);
            if(z) vi2[k] = id; else vi[k] = id; } }
        for(let k = 0; k < nvv; k++){ S(vi[k], vi[(k + 1) % nvv], c, br); S(vi2[k], vi2[(k + 1) % nvv], clamp(c + .25, 0, .98), br * .55); }
      }
    });
  }
};

// ----------------------------------------------------------------------------- 12 SPRINGWEB
DEF.web = {
  thick: .8,
  init(s){
    const NR = 20, NS = 80, Rm = 1.75; Object.assign(s, { NR, NS, Rm, NN: NR * NS + 1 });
    s.u = new Float32Array(s.NN); s.uv = new Float32Array(s.NN); s.spk = new Float32Array(s.NN); s.rho = new Float32Array(NR); s.cv = new Float32Array(s.NN);
    for(let r = 0; r < NR; r++) s.rho[r] = Rm * (r + 1) / NR;
    s.bph = new Float32Array(6).map((_, i) => i * 1.3);
  },
  frame(s, M, dt){
    const R = s.rnd, NS = s.NS, NR = s.NR, C = NR * NS;
    for(let i = 0; i < s.NN; i++) s.spk[i] *= Math.exp(-dt * 6);
    if(M.onHat) for(let k = 0; k < 16; k++) s.spk[(R() * C) | 0] = 1;
    if(M.onKick){ const A0 = 3.2 * M.kick * (1 + .6 * M.build); s.uv[C] -= A0 * 1.4; for(let sI = 0; sI < NS; sI++){ s.uv[sI] -= A0; s.uv[NS + sI] -= A0 * .6; } }       // drum hit in the centre
    if(M.onSnare){ const r0 = 4 + ((R() * (NR - 8)) | 0), s0 = (R() * NS) | 0, A0 = 4 * M.snare;            // off-centre snap
      for(let dr = -2; dr <= 2; dr++) for(let ds = -3; ds <= 3; ds++){ const r = r0 + dr, si = (s0 + ds + NS) % NS; if(r < 0 || r >= NR) continue; s.uv[r * NS + si] += A0 * Math.exp(-(dr * dr + ds * ds * .4) * .5); } }
    if(M.onDrop){ s.uv[C] -= 14; for(let sI = 0; sI < NS; sI++) for(let r = 0; r < 4; r++) s.uv[r * NS + sI] -= 10 * (1 - r / 4); }
  },
  step(s, h, M){
    const { NR, NS, u, uv, rho } = s, C = NR * NS, sub = 2, hh = h / sub, dr = s.Rm / NR, dth = TAU / NS, t = s.simT;
    const c2 = Math.pow(1.05 * (1 + 1.1 * M.build) * (1 - .3 * M.calm), 2), kr = c2 / (dr * dr), damp = .9 - .4 * M.calm;
    const bands = M.bands, mods = [0, 3, 4, 6, 8, 12];
    for(let it = 0; it < sub; it++){
      for(let r = 0; r < NR; r++){
        const ks = Math.min(c2 / Math.pow(rho[r] * dth, 2), kr * 3), b = Math.min(5, (r / NR * 6) | 0), r0 = b * NR / 6, r1 = (b + 1) * NR / 6;
        const bv = bands[Math.min(31, 2 + b * 5)] * (.6 + M.bass * (b < 2 ? 1 : .3)), win = Math.sin(Math.PI * (r - r0 + .5) / (r1 - r0)), fw = TAU * (.9 + b * .55);
        const amp = bv * win * 9 * (1 + M.build) * Math.sin(t * fw + s.bph[b]);      // ring band b driven by spectrum band b, azimuthal mode mods[b]
        for(let si = 0; si < NS; si++){
          const i = r * NS + si, inn = r === 0 ? C : i - NS, out = r === NR - 1 ? -1 : i + NS, l = r * NS + (si + NS - 1) % NS, rr = r * NS + (si + 1) % NS;
          const lap = kr * (u[inn] + (out >= 0 ? u[out] : 0) - 2 * u[i]) + ks * (u[l] + u[rr] - 2 * u[i]);
          uv[i] += (lap - 7 * u[i] - damp * uv[i] + amp * Math.cos(mods[b] * si * dth + t * .3 * b)) * hh;
        }
      }
      let lc = 0; for(let si = 0; si < NS; si++) lc += u[si] - u[C]; uv[C] += (kr * 4 * lc / NS - damp * uv[C]) * hh;
      for(let i = 0; i <= C; i++){ u[i] += uv[i] * hh; if(u[i] > .6) u[i] = .6; if(u[i] < -.6) u[i] = -.6; }
      for(let si = 0; si < NS; si++){ const i = (NR - 1) * NS + si; u[i] *= .985; }     // clamped rim
    }
  },
  draw(s, M){
    const t = M.t, D = 2.75 * (1 - .12 * M.build), yaw = .2 * Math.sin(t * .04);
    camSet(D * Math.sin(yaw) + s.shx, 1.05 + s.shy, D * Math.cos(yaw) - .2, 0, -.12, -.55, 38, D - 1.4, D + 1.5, 0);
    const { NR, NS, u, rho, spk, cv } = s, C = NR * NS, tw = (.3 + 1.6 * M.mid) * Math.sin(t * .21), rot = t * .05, cz = -.55, amp = 1 + .25 * M.bass;
    const base = nv;
    for(let r = 0; r < NR; r++) for(let si = 0; si < NS; si++){ const i = r * NS + si, a = si / NS * TAU + rot + tw * rho[r] / s.Rm;
      V(rho[r] * Math.cos(a) * 1.55, u[i] * amp, cz + rho[r] * Math.sin(a) * .9); }
    V(0, u[C] * amp, cz);
    for(let i = 0; i <= C; i++){ const r = i < C ? (i / NS) | 0 : 0; cv[i] = clamp(.1 + .45 * r / NR + u[i] * 2.4, 0, .98); }
    const bb = i => .55 + Math.min(1, Math.abs(u[i]) * 6) * .6 + .5 * spk[i];
    for(let r = 0; r < NR; r++) for(let si = 0; si < NS; si++){ const i = r * NS + si, j = r * NS + (si + 1) % NS; S(base + i, base + j, (cv[i] + cv[j]) * .5, (bb(i) + bb(j)) * .5 * (r === NR - 1 ? .7 : 1)); }
    for(let si = 0; si < NS; si++){ S(base + C, base + si, cv[si], bb(si) * .6);
      for(let r = 0; r < NR - 1; r++){ const i = r * NS + si, j = i + NS; S(base + i, base + j, (cv[i] + cv[j]) * .5, (bb(i) + bb(j)) * .4); }
      if(si % 2 === 0) for(let r = 0; r < NR - 1; r++){ const i = r * NS + si, j = (r + 1) * NS + (si + 2) % NS; S(base + i, base + j, clamp((cv[i] + cv[j]) * .5 + .2, 0, .98), .26 * (bb(i) + bb(j)) * .5); } }
    for(let i = 0; i < C; i++) if(spk[i] > .2){ const o = (base + i) * 4; if(PV[o + 3]) E(PV[o] - .006, PV[o + 1], PV[o] + .006, PV[o + 1], PV[o + 2], HOT, spk[i]); }
  }
};

// =====================================================================================================
// state, music, render
// =====================================================================================================
const STATES = new Map();
const COLS = new Float32Array(NC * 3);
const I3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
const BANDS = new Float32Array(32);
const P3 = { states: STATES, stats: { cpu: 0, segs: 0, steps: 0, verts: 0 }, DEF };

function music(s, L, st, dt){
  const M = s.M || (s.M = {});
  M.t = st.t || 0; M.kick = clamp(L.kick !== undefined ? L.kick : (st.kick || 0), 0, 1.5); M.bass = clamp(L.bass !== undefined ? L.bass : (st.bass || 0), 0, 1.5);
  M.mid = clamp(L.mid !== undefined ? L.mid : (st.mid || 0), 0, 1.5); M.high = clamp(L.high !== undefined ? L.high : (st.high || 0), 0, 1.5);
  M.snare = st.snare || 0; M.hat = st.hat || 0; M.drop = st.drop || 0; M.build = clamp(st.build || 0, 0, 1); M.calm = clamp(st.calm || 0, 0, 1); M.energy = st.energy === undefined ? .6 : st.energy;
  M.spb = 60 / clamp(st.bpm || 128, 70, 190); M.beat = st.beat || 0; M.bc = st.beatCount | 0; M.bp = M.bc + M.beat;
  const first = s._pbc === undefined;
  M.onBeat = !first && M.bc !== s._pbc; M.onBar = M.onBeat && M.bc % 4 === 0; M.onPhrase = M.onBeat && M.bc % 32 === 0;
  M.onKick = !first && M.kick > .5 && s._pk < .38; M.onSnare = !first && M.snare > .45 && s._psn < .3; M.onHat = !first && M.hat > .45 && s._phat < .3; M.onDrop = !first && M.drop > .72 && s._pdr < .55;
  s._pbc = M.bc; s._pk = M.kick; s._psn = M.snare; s._phat = M.hat; s._pdr = M.drop;
  M.ts = (1 - .62 * M.calm) * (1 + .12 * M.build);      // calm = slow motion, build = slightly faster
  // 32 log bands (fft = 256 bins, 30 Hz .. 16 kHz log); fallback: synthesized from bass / mid / high
  const f = st.fft;
  if(f && f.length >= 64){ const per = f.length / 32; for(let b = 0; b < 32; b++){ let a = 0; const i0 = (b * per) | 0, i1 = ((b + 1) * per) | 0; for(let i = i0; i < i1; i++) a += f[i]; BANDS[b] = a / ((i1 - i0) * 255); } }
  else for(let b = 0; b < 32; b++){ const u = b / 31; BANDS[b] = clamp(M.bass * Math.exp(-u * 6) + M.mid * Math.exp(-(((u - .45) / .18) ** 2)) * .8 + M.high * u * u * .7 + M.hat * u * .3, 0, 1); }
  M.bands = BANDS;
  if(M.onDrop) s.blast = 1; else s.blast *= Math.exp(-dt / 2.0);
  if(M.onDrop) s.shake = 1; else s.shake *= Math.exp(-dt * 3);
  const sk = .03 * s.shake + .006 * M.snare * (1 - M.calm);
  s.shx = sk * (hash(M.t * 31.7) - .5); s.shy = sk * (hash(M.t * 17.3 + 5) - .5);
  return M;
}

function getState(gdef, st){
  const key = gdef.name, t = st.t || 0;
  let s = STATES.get(key);
  if(s && (t < s.lastT - .5 || t - s.lastT > 3)){ freeState(s); s = null; }
  if(!s){
    const G = DEF[gdef.phys]; if(!G) return null;
    s = { key, G, lastT: t - 1 / 60, acc: 0, simT: 0, blast: 0, shake: 0, shx: 0, shy: 0, rnd: mkRng(hash(key.length * 7.7 + key.charCodeAt(2)) + .123), built: false, bOff: new Int32Array(NB), bCnt: new Int32Array(NB), cpu: 0 };
    G.init(s); STATES.set(key, s);
  }
  return s;
}
function freeState(s){ if(s.gl && s.vao){ try { s.gl.deleteVertexArray(s.vao); s.gl.deleteBuffer(s.vb); } catch(e){} } STATES.delete(s.key); }
function ensureGL(s, gl, ST){
  if(s.vao && s.gl === gl) return;
  s.gl = gl; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, ST.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, MAXS * 32, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
  gl.bindVertexArray(null); s.vao = vao; s.vb = vb;
}
let gcAt = 0;
P3.render = function(R, gdef, L, st, view, aspect, target){
  const ST = A.STROKES, gl = ST.gl;
  const s = getState(gdef, st); if(!s){ ST.begin(target.f, target.w, target.h, view, aspect, true); ST.end(R); return; }
  ensureGL(s, gl, ST);
  const t = st.t || 0;
  if(!(s.built && s.lastT === t && s.aspect === aspect)){       // a second view of the same frame reuses the uploaded segments
    const t0 = performance.now();
    const dt = clamp(t - s.lastT, 0, .1); s.lastT = t; s.aspect = aspect;
    const M = music(s, L || {}, st, dt);
    s.G.frame(s, M, dt);
    s.acc += dt * M.ts; let n = 0;
    while(s.acc >= H && n < MAXSTEP){ s.G.step(s, H, M); s.acc -= H; s.simT += H; n++; }
    if(n >= MAXSTEP) s.acc = Math.min(s.acc, H);
    nv = 0; ns = 0; FIT = clamp(aspect / 3.5556, .5, 1); cW = aspect * .5 + .02;
    s.G.draw(s, M);
    // counting sort into (depth bin x colour bin) runs
    CNT.fill(0); for(let i = 0; i < ns; i++) CNT[SBIN[i]]++;
    let acc = 0; for(let b = 0; b < NB; b++){ OFF[b] = acc; s.bOff[b] = acc; s.bCnt[b] = CNT[b]; acc += CNT[b]; }
    for(let i = 0; i < ns; i++){ const o = (OFF[SBIN[i]]++) * 8, g = i * 4; OUT[o] = SG[g]; OUT[o + 1] = SG[g + 1]; OUT[o + 2] = SG[g + 2]; OUT[o + 3] = SG[g + 3]; OUT[o + 4] = .5; OUT[o + 5] = .5; OUT[o + 6] = 0; OUT[o + 7] = SVIS[i]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); if(ns) gl.bufferSubData(gl.ARRAY_BUFFER, 0, OUT, 0, ns * 8);
    s.ns = ns; s.built = true; s.kickW = M.kick; s.calmW = M.calm; s.buildW = M.build;
    s.cpu = performance.now() - t0; P3.stats.cpu = s.cpu; P3.stats.segs = ns; P3.stats.steps = n; P3.stats.verts = nv;
    const pl = (L && L.pal) || st.pal || [[.5, .5, .5], [.5, .5, .5], [1, 1, 1], [0, .33, .67]];
    for(let b = 0; b < NC; b++){
      const u = b === HOT ? .08 : (b + .5) / HOT;
      let r = Math.max(0, pl[0][0] + pl[1][0] * Math.cos(TAU * (pl[2][0] * u + pl[3][0]))), g = Math.max(0, pl[0][1] + pl[1][1] * Math.cos(TAU * (pl[2][1] * u + pl[3][1]))), bb = Math.max(0, pl[0][2] + pl[1][2] * Math.cos(TAU * (pl[2][2] * u + pl[3][2])));
      const mx = Math.max(r, g, bb); if(mx < .72){ const k = .72 / Math.max(mx, .08), add = mx < .08 ? .4 : 0; r = r * k + add; g = g * k + add; bb = bb * k + add; }   // dark palette hues -> still visible neon
      if(b === HOT){ r += (1.1 - r) * .6; g += (1.1 - g) * .6; bb += (1.1 - bb) * .6; }
      COLS[b * 3] = r; COLS[b * 3 + 1] = g; COLS[b * 3 + 2] = bb;
    }
    s.cols = Float32Array.from(COLS);
    if(t - gcAt > 5){ gcAt = t; STATES.forEach(o => { if(o !== s && t - o.lastT > 30) freeState(o); }); }
  }
  // draw: one instanced call per non-empty (depth bin x colour bin)
  ST.begin(target.f, target.w, target.h, view, aspect, true);
  const U = ST.U, k = target.h / 1080, thick = (s.G.thick || 1) * (1 + .28 * (s.kickW || 0)) * (1 - .2 * (s.calmW || 0));
  gl.uniformMatrix3fv(U.u_m, false, I3); gl.uniform3f(U.u_rev, -1, 2, .002); gl.uniform1f(U.u_head, 0); gl.uniform1f(U.u_fail, -1); gl.uniform1f(U.u_failAmt, 1);
  gl.uniform1f(U.u_shatter, 0); gl.uniform1f(U.u_seed, 0); gl.uniform1f(U.u_alpha, 1);
  gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.vb);
  for(let db = 0; db < ND; db++){
    const core = TH[db][0] * thick * k, glow = TH[db][1] * thick * k * (1 + .15 * (s.buildW || 0));
    gl.uniform1f(U.u_core, core); gl.uniform1f(U.u_glow, glow); gl.uniform1f(U.u_rad, core * .5 + glow * 3.2);
    for(let cb = 0; cb < NC; cb++){
      const b = db * NC + cb, n = s.bCnt[b]; if(!n) continue; const off = s.bOff[b] * 32;
      gl.uniform3f(U.u_col, s.cols[cb * 3], s.cols[cb * 3 + 1], s.cols[cb * 3 + 2]);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, off); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, off + 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  }
  ST.end(R);
};
A.PHYS3D = P3;

// hook into the stroke generator dispatcher (chains with monsters.js, either order)
function hook(){
  const ST = A.STROKES; if(!ST || ST._p3Hooked) return !!ST;
  const orig = ST.drawGen;
  ST.drawGen = function(R, gdef, L, st, view, aspect, target){
    if(gdef && gdef.physics3d){
      try { return P3.render(R, gdef, L, st, view, aspect, target); }
      catch(e){ if(!P3._err){ P3._err = 1; console.error('physics3d', e); } try { this.end(R); } catch(_){} return; }
    }
    return orig.call(this, R, gdef, L, st, view, aspect, target);
  };
  ST._p3Hooked = true; return true;
}
if(!hook()) window.addEventListener('DOMContentLoaded', hook);

// ------------------------------------------------------------------ generator entries
// aff axes: energy, bright, rough, dense, perc, acid, sinister, organic
const X = (name, phys, o) => ({ name, strokes: true, physics3d: true, showpiece: true, mode: 'physics3d', phys, style: o.style || 'graphic', energy: o.e, cost: 1, prim: o.prim || .45, sec: 0,
  xf: [1, 0, 0, 0, 0, 0, 0], fb: o.fb === undefined ? .12 : o.fb, zoom: 1.0, orient: true, flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff });
const NEW = [
  X('X_JELLYCUBE', 'jelly', { e: .75, flv: [.8, 1.25, 1.2], aff: [.75, .6, .4, .5, .85, .3, .4, .3] }),
  X('X_CLOTH', 'cloth', { e: .6, flv: [1.1, 1.0, 1.0], aff: [.6, .5, .3, .7, .4, .5, .4, .7], fb: .15 }),
  X('X_CRADLE', 'cradle', { e: .65, flv: [.7, 1.35, 1.1], aff: [.65, .6, .3, .3, .95, .2, .4, .1] }),
  X('X_CHAINS', 'chains', { e: .7, flv: [.8, 1.3, 1.15], aff: [.7, .4, .6, .6, .75, .3, .7, .3] }),
  X('X_BOUNCE', 'bounce', { e: .8, flv: [.75, 1.3, 1.25], aff: [.8, .6, .4, .5, .95, .2, .3, .1] }),
  X('X_DPENDULUM', 'dpend', { e: .65, flv: [1.15, .9, 1.0], aff: [.65, .6, .3, .5, .5, .5, .4, .5], fb: .18 }),
  X('X_ATTRACTOR', 'attractor', { style: 'psy', e: .6, flv: [1.4, .7, 1.0], aff: [.6, .6, .2, .9, .3, .8, .5, .8], fb: .2 }),
  X('X_FLOCK', 'flock', { e: .65, flv: [1.15, .9, 1.05], aff: [.65, .5, .3, .9, .5, .4, .4, .9] }),
  X('X_FERRO', 'ferro', { style: 'psy', e: .75, flv: [1.4, .8, 1.15], aff: [.75, .5, .6, .7, .7, .7, .7, .8] }),
  X('X_KNOT', 'knot', { style: 'psy', e: .6, flv: [1.4, .75, 1.0], aff: [.6, .7, .2, .5, .4, .7, .3, .6] }),
  X('X_SHATTER', 'shatter', { e: .85, flv: [1.0, 1.15, 1.35], aff: [.85, .6, .6, .6, .8, .3, .5, .2] }),
  X('X_SPRINGWEB', 'web', { e: .55, flv: [1.3, .9, .95], aff: [.55, .6, .2, .7, .6, .5, .3, .6] })
];
A.GENS = A.GENS || [];
NEW.forEach(g => { if(A.SMART) A.SMART.GEN[g.name] = g.aff; A.GENS.push(g); });
})();
