// aeiou visualizer - MONSTER MASK line art (hand-authored vector paths + procedural ornament)
// Every mask is a list of rigged PARTS: { role, tier (0 bold contour, 1 features, 2 fine detail), col (0 contour, 1 detail, 2 accent),
// pivot [x, y], mirror (draw the right half twice, mirrored), order (draw-on start 0..1), strokes: [[x, y, x, y, ...], ...] }.
// Mask units: the face spans y -1.05..1.0, x is the right half (mirrored), wide elements reach x ~ 3.8.
// Consumed by js/monsters.js (renderer + rig).  No text anywhere.
window.AEIOU = window.AEIOU || {};

(function(){
const TAU = Math.PI * 2, STEP = .0105;
// ------------------------------------------------------------------ geometry
function resample(pl, step = STEP){
  if(pl.length < 2) return pl;
  const cum = [0];
  for(let i = 1; i < pl.length; i++) cum.push(cum[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]));
  const L = cum[cum.length - 1], n = Math.max(2, Math.ceil(L / step)), out = [];
  let j = 0;
  for(let k = 0; k <= n; k++){
    const t = k / n * L;
    while(j < cum.length - 2 && cum[j + 1] < t) j++;
    const f = (t - cum[j]) / Math.max(cum[j + 1] - cum[j], 1e-9), a = pl[j], b = pl[j + 1];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}
function plen(pl){ let L = 0; for(let i = 1; i < pl.length; i++) L += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); return L; }
// SVG-like path: M L C Q Z (absolute), several subpaths allowed
function path(d){
  const tk = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let i = 0, cmd = 'M', cur = [0, 0], start = [0, 0], pl = null;
  const out = [], num = () => parseFloat(tk[i++]);
  while(i < tk.length){
    if(/[MLCQZ]/.test(tk[i])) cmd = tk[i++];
    if(cmd === 'M'){ cur = [num(), num()]; start = cur; pl = [cur]; out.push(pl); cmd = 'L'; }
    else if(cmd === 'L'){ const p = [num(), num()]; pl.push(p); cur = p; }
    else if(cmd === 'C'){
      const a = [num(), num()], b = [num(), num()], c = [num(), num()];
      for(let k = 1; k <= 64; k++){ const t = k / 64, u = 1 - t;
        pl.push([u * u * u * cur[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * c[0], u * u * u * cur[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * c[1]]); }
      cur = c;
    } else if(cmd === 'Q'){
      const a = [num(), num()], c = [num(), num()];
      for(let k = 1; k <= 48; k++){ const t = k / 48, u = 1 - t; pl.push([u * u * cur[0] + 2 * u * t * a[0] + t * t * c[0], u * u * cur[1] + 2 * u * t * a[1] + t * t * c[1]]); }
      cur = c;
    } else if(cmd === 'Z'){ pl.push(start.slice()); cur = start; }
    else i++;
  }
  return out.map(p => resample(p));
}
const P1 = d => path(d)[0];
function at(pl, t){                               // point + unit tangent at arc-length fraction t
  const L = plen(pl) * Math.min(1, Math.max(0, t));
  let acc = 0;
  for(let i = 1; i < pl.length; i++){
    const a = pl[i - 1], b = pl[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if(acc + l >= L || i === pl.length - 1){ const f = l > 0 ? Math.min(1, (L - acc) / l) : 0; return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: [(b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)] }; }
    acc += l;
  }
  return { p: pl[0], t: [1, 0] };
}
function offset(pl, d){                           // parallel curve (d > 0 = left of the travel direction)
  const out = pl.map((p, i) => {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    return [p[0] - ty * d, p[1] + tx * d];
  });
  return resample(out);
}
function trim(pl, t0, t1){                        // sub-curve between arc-length fractions
  const L = plen(pl), out = []; let acc = 0;
  out.push(at(pl, t0).p);
  for(let i = 1; i < pl.length; i++){ acc += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); const f = acc / L; if(f > t0 && f < t1) out.push(pl[i]); }
  out.push(at(pl, t1).p);
  return resample(out);
}
const xfm = (pl, f) => pl.map(p => f(p[0], p[1]));
const move = (pl, dx, dy) => xfm(pl, (x, y) => [x + dx, y + dy]);
function scaleAbout(pl, cx, cy, s, sy){ return xfm(pl, (x, y) => [cx + (x - cx) * s, cy + (y - cy) * (sy === undefined ? s : sy)]); }
function rotAbout(pl, cx, cy, a){ const c = Math.cos(a), s = Math.sin(a); return xfm(pl, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); }
function arc(cx, cy, r, a0, a1, ry){
  const n = Math.max(48, Math.ceil(Math.abs(a1 - a0) * Math.max(r, ry || r) / STEP * 1.5)), out = [];
  for(let k = 0; k <= n; k++){ const a = a0 + (a1 - a0) * k / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * (ry === undefined ? r : ry)]); }
  return resample(out);
}
const circle = (cx, cy, r) => arc(cx, cy, r, 0, TAU);
function spiral(cx, cy, r0, r1, a0, turns){       // from radius r0 at angle a0, turning `turns` (sign = direction), to r1
  const n = Math.max(64, Math.ceil(Math.abs(turns) * TAU * Math.max(r0, r1) / STEP * 1.5)), out = [];
  for(let k = 0; k <= n; k++){ const f = k / n, a = a0 + turns * TAU * f, r = r0 + (r1 - r0) * Math.pow(f, .85); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return resample(out);
}
// curl that continues a curve's end: spiral tangent to the end of pl, curling to the left (dir 1) or right (-1)
function curlEnd(pl, r, turns, dir){
  const e = pl[pl.length - 1], q = pl[pl.length - 3] || pl[0];
  let tx = e[0] - q[0], ty = e[1] - q[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  const nx = -ty * dir, ny = tx * dir, cx = e[0] + nx * r, cy = e[1] + ny * r;
  const a0 = Math.atan2(e[1] - cy, e[0] - cx);
  return spiral(cx, cy, r, r * .18, a0, turns * dir);
}
function hatch(A, B, n, f0, f1, bend){            // n bent cross-lines between corresponding points of A and B
  const out = [];
  for(let k = 0; k < n; k++){
    const t = f0 + (f1 - f0) * (n === 1 ? .5 : k / (n - 1)), a = at(A, t).p, b = at(B, t).p;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    out.push(P1(`M ${a[0]} ${a[1]} Q ${mx - dy * bend} ${my + dx * bend} ${b[0]} ${b[1]}`));
  }
  return out;
}
function seq(n, f){ const o = []; for(let i = 0; i < n; i++) o.push(f(i, n)); return o; }
let SEED = 1;
const rnd = () => { SEED = (SEED * 16807) % 2147483647; return (SEED - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();

// ------------------------------------------------------------------ motif library (shared by all masks + the MASKMIX grammar)
const M = {};
// pointed teeth hanging from (dir -1) or standing on (dir +1) a lip curve; widths in arc fraction
M.teeth = (lip, spec, dir) => spec.map(([t0, t1, len, hook]) => {
  const a = at(lip, t0).p, b = at(lip, t1).p, m = at(lip, (t0 + t1) / 2).p;
  const tip = [m[0] + (hook || 0), m[1] + dir * len];
  return P1(`M ${a[0]} ${a[1]} C ${a[0]} ${a[1] + dir * len * .55} ${tip[0] - (b[0] - a[0]) * .1} ${tip[1] - dir * len * .25} ${tip[0]} ${tip[1]}` +
            ` C ${tip[0] + (b[0] - a[0]) * .25} ${tip[1] - dir * len * .3} ${b[0]} ${b[1] + dir * len * .5} ${b[0]} ${b[1]}`);
});
// almond eye: corners i (inner) and o (outer), lid heights
M.almond = (ix, iy, ox, oy, up, lo) => {
  const mx = (ix + ox) / 2, w = ox - ix;
  return [P1(`M ${ix} ${iy} C ${ix + w * .25} ${iy + up} ${ox - w * .3} ${oy + up * .9} ${ox} ${oy}`),
          P1(`M ${ix} ${iy} C ${ix + w * .3} ${iy - lo} ${ox - w * .25} ${oy - lo * .8} ${ox} ${oy}`)];
};
// flame / hair strand from p0 heading outward (+x), length L, vertical drift dy, wave amp, curl at the end
M.strand = (x0, y0, L, dy, amp, curl, dirCurl) => {
  const s = P1(`M ${x0} ${y0} C ${x0 + L * .3} ${y0 + amp} ${x0 + L * .62} ${y0 + dy - amp} ${x0 + L} ${y0 + dy}`);
  return curl > 0 ? [s, curlEnd(s, curl, 1.15, dirCurl || 1)] : [s];
};
// horn as two edge curves meeting at the tip + growth rings
M.horn = (outer, inner, rings, bend) => [P1(outer), P1(inner), ...hatch(P1(outer), P1(inner), rings, .06, .78, bend || .12)];
// branching antler: main beam + tines
M.antler = (x0, y0, beam, tines) => {
  const B = P1(`M ${x0} ${y0} ${beam}`), out = [B];
  tines.forEach(([t, len, ang, c]) => { const q = at(B, t), p = q.p, a = Math.atan2(q.t[1], q.t[0]) + ang;
    const e = [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len], cx = p[0] + Math.cos(a - c) * len * .55, cy = p[1] + Math.sin(a - c) * len * .55;
    out.push(P1(`M ${p[0]} ${p[1]} Q ${cx} ${cy} ${e[0]} ${e[1]}`)); });
  return out;
};
// flame lick: outline of a tapering tongue of fire from base (x0, y0) outward, tip curls; + an inner strand
M.flame = (x0, y0, len, rise, w, cd) => {
  const tx = x0 + len, ty = y0 + rise;
  const up = P1(`M ${x0} ${y0 + w} C ${x0 + len * .3} ${y0 + w * 1.8 + rise * .1} ${x0 + len * .62} ${ty + w * 2.2 - rise * .15} ${tx} ${ty}`);
  const lo = P1(`M ${x0} ${y0 - w} C ${x0 + len * .38} ${y0 - w * 1.6 + rise * .25} ${x0 + len * .7} ${ty - w * 1.4 + rise * .05} ${tx} ${ty}`);
  const inner = P1(`M ${x0 + len * .04} ${y0} C ${x0 + len * .3} ${y0 + w * .4 + rise * .15} ${x0 + len * .45} ${y0 + rise * .5 - w * .3} ${x0 + len * .58} ${y0 + rise * .62}`);
  return [up, lo, curlEnd(up, w * .9, 1.25, cd), inner, curlEnd(inner, w * .5, 1.1, -cd)];
};
// feather: outline + quill + barbs, base at (x0, y0) pointing at angle a
M.feather = (x0, y0, a, len, wid, nb) => {
  const up = P1(`M ${len * .08} 0 C ${len * .22} ${wid * 1.1} ${len * .72} ${wid * 1.15} ${len} 0`), lo = xfm(up, (x, y) => [x, -y]);
  const out = [up, lo, P1(`M 0 0 L ${len * .9} 0`)];
  for(let i = 0; i < (nb || 5); i++){ const u = .3 + i * .55 / (nb || 5); const e1 = at(up, u + .1).p, e2 = at(lo, u + .1).p;
    out.push(P1(`M ${len * u} 0 Q ${(len * u + e1[0]) / 2} ${e1[1] * .35} ${e1[0]} ${e1[1] * .82}`), P1(`M ${len * u} 0 Q ${(len * u + e2[0]) / 2} ${e2[1] * .35} ${e2[0]} ${e2[1] * .82}`)); }
  const c = Math.cos(a), sn = Math.sin(a);
  return out.map(pl => xfm(pl, (x, y) => [x0 + x * c - y * sn, y0 + x * sn + y * c]));
};
// spine / fin: tapered closed blade from base (x0, y0) at angle a, segmented by cross ribs, gently bent
M.spine = (x0, y0, a, len, w, segs, bend) => {
  const e1 = P1(`M 0 ${w} C ${len * .35} ${w * 1.1 + bend * .5} ${len * .72} ${w * .5 + bend} ${len} ${bend * .8}`);
  const e2 = P1(`M 0 ${-w} C ${len * .35} ${-w * 1.1 + bend * .5} ${len * .72} ${-w * .5 + bend} ${len} ${bend * .8}`);
  const out = [e1, e2, ...hatch(e1, e2, segs, .1, .82, .18)];
  const c = Math.cos(a), sn = Math.sin(a);
  return out.map(pl => xfm(pl, (x, y) => [x0 + x * c - y * sn, y0 + x * sn + y * c]));
};
// tube: a centre curve drawn as two parallel lines (neon-sign double line)
M.tube = (pl, w) => [offset(pl, w), offset(pl, -w)];
// rounded rectangle
M.rrect = (x0, y0, x1, y1, r) => P1(`M ${x0 + r} ${y0} L ${x1 - r} ${y0} Q ${x1} ${y0} ${x1} ${y0 + r} L ${x1} ${y1 - r} Q ${x1} ${y1} ${x1 - r} ${y1} L ${x0 + r} ${y1} Q ${x0} ${y1} ${x0} ${y1 - r} L ${x0} ${y0 + r} Q ${x0} ${y0} ${x0 + r} ${y0} Z`);
// scallops (half circles) along a base curve
M.scallops = (B, n, r, side) => seq(n, i => { const q = at(B, (i + .5) / n), a = Math.atan2(q.t[1], q.t[0]); return arc(q.p[0], q.p[1], r, a + Math.PI, a + Math.PI - side * Math.PI); });
M.rings =(cx, cy, rs) => rs.map(r => circle(cx, cy, r));
M.rays = (cx, cy, r0, r1, n, a0, a1, wav) => seq(n, i => { const a = a0 + (a1 - a0) * (n === 1 ? .5 : i / (n - 1));
  const p0 = [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], p1 = [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1], w = wav || 0;
  return P1(`M ${p0[0]} ${p0[1]} C ${(p0[0] * 2 + p1[0]) / 3 - Math.sin(a) * w} ${(p0[1] * 2 + p1[1]) / 3 + Math.cos(a) * w} ${(p0[0] + p1[0] * 2) / 3 + Math.sin(a) * w} ${(p0[1] + p1[1] * 2) / 3 - Math.cos(a) * w} ${p1[0]} ${p1[1]}`); });
// lotus petal (pointed arch) at centre c, pointing angle a
M.petal = (cx, cy, a, len, wid) => { const c = Math.cos(a), s = Math.sin(a), T = (u, v) => [cx + c * u - s * v, cy + s * u + c * v];
  const p0 = T(0, -wid), tip = T(len, 0), p1 = T(0, wid), c0 = T(len * .45, -wid * 1.3), c1 = T(len * .8, -wid * .4), c2 = T(len * .8, wid * .4), c3 = T(len * .45, wid * 1.3);
  return P1(`M ${p0} C ${c0} ${c1} ${tip} C ${c2} ${c3} ${p1}`.replace(/,/g, ' ')); };

// ------------------------------------------------------------------ part helpers
const part = (role, tier, col, strokes, o = {}) => {
  strokes = strokes.filter(s => s && s.length > 1);
  let pv = o.pivot;
  if(!pv){ let x = 0, y = 0, n = 0; strokes.forEach(s => s.forEach(q => { x += q[0]; y += q[1]; n++; })); pv = [o.mirror === false ? 0 : x / Math.max(n, 1), y / Math.max(n, 1)]; }
  return Object.assign({ role, tier, col, mirror: o.mirror !== false, order: o.order || 0 }, o, { strokes, pivot: pv });
};

// ================================================================== MASKS
const MASKS = {};

// ------------------------------------------------------------------ ONI: horned demon, heavy brows, fanged grin, flame-lick hair
MASKS.ONI = () => {
  SEED = 11;
  const U = P1('M 0 0.98 C 0.3 0.99 0.55 0.95 0.7 0.8 C 0.8 0.68 0.82 0.5 0.86 0.36 C 0.9 0.24 1.0 0.16 1.1 0.08 C 1.0 0.04 0.92 -0.04 0.88 -0.14');
  const J = P1('M 0.93 -0.06 C 0.92 -0.38 0.8 -0.62 0.62 -0.8 C 0.48 -0.94 0.3 -1.0 0.16 -1.02 C 0.1 -1.03 0.05 -1.07 0 -1.11');
  const browU = P1('M 0 0.36 C 0.16 0.36 0.3 0.44 0.44 0.54 C 0.56 0.62 0.7 0.64 0.76 0.56');
  const browL = P1('M 0 0.28 C 0.18 0.28 0.32 0.34 0.45 0.43 C 0.54 0.49 0.6 0.5 0.64 0.47');
  const lipU = P1('M 0 -0.4 C 0.14 -0.39 0.34 -0.36 0.48 -0.28 C 0.54 -0.25 0.6 -0.27 0.6 -0.34');
  const lipL = P1('M 0 -0.66 C 0.18 -0.66 0.36 -0.6 0.5 -0.46 C 0.55 -0.41 0.58 -0.38 0.6 -0.35');
  const hO = P1('M 0.72 0.78 C 1.1 0.72 1.5 0.74 1.72 0.98 C 1.8 1.07 1.84 1.15 1.86 1.22'), hI = P1('M 0.5 0.97 C 0.9 1.0 1.3 0.92 1.55 1.0 C 1.7 1.06 1.8 1.14 1.86 1.22');
  const cheek = P1('M 0.22 0.02 C 0.45 -0.04 0.75 0.02 1.06 0.09');
  const licks = [[0.86, 0.5, 1.5, .42, .07, 1], [0.92, 0.26, 2.1, .2, .08, 1], [0.95, 0.0, 2.4, -.08, .08, -1], [0.92, -0.26, 1.9, -.32, .07, -1], [0.84, -0.5, 1.3, -.42, .06, -1]];
  const fl = licks.map(a => M.flame(...a));
  return { name: 'ONI', parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, fl[0].concat(fl[4]), { pivot: [0.9, 0], order: .55, ph: 0 }),
    part('flame', 1, 1, fl[1].concat(fl[3]), { pivot: [0.9, 0], order: .6, ph: 2 }),
    part('flame', 1, 1, fl[2], { pivot: [0.95, 0], order: .65, ph: 4 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.07), .03, .82)], { order: .05 }),
    part('horn', 0, 0, [hO, hI], { pivot: [0.62, 0.86], order: .1 }),
    part('horn', 2, 1, [...hatch(hO, hI, 6, .1, .74, .28), trim(P1('M 0.62 0.88 C 1.0 0.86 1.4 0.84 1.62 1.0 C 1.72 1.08 1.8 1.14 1.84 1.2'), 0, .86)], { pivot: [0.62, 0.86], order: .14 }),
    part('brow', 1, 1, [browU, curlEnd(browU, .055, 1.3, -1), browL,
      ...seq(4, i => { const q = at(browU, .22 + i * .19).p; return P1(`M ${q[0]} ${q[1]} C ${q[0] + .02} ${q[1] + .08} ${q[0] + .1} ${q[1] + .08} ${q[0] + .12} ${q[1] + .16 + i * .02}`); }),
      P1('M 0 0.46 C 0.05 0.46 0.08 0.5 0.09 0.55'), P1('M 0 0.53 C 0.04 0.53 0.06 0.56 0.07 0.6')], { pivot: [0.35, 0.44], order: .2 }),
    part('eye', 1, 2, [...M.almond(0.15, 0.16, 0.58, 0.26, 0.16, 0.1)], { pivot: [0.36, 0.2], order: .3 }),
    part('eye', 2, 1, [...M.almond(0.09, 0.15, 0.66, 0.28, 0.24, 0.17), P1('M 0.66 0.28 C 0.72 0.3 0.78 0.36 0.84 0.36'), P1('M 0.66 0.28 C 0.74 0.26 0.8 0.22 0.86 0.24')], { pivot: [0.36, 0.2], order: .33 }),
    part('iris', 1, 2, [circle(0.37, 0.205, 0.068), arc(0.37, 0.205, 0.045, .6, 2.6)], { pivot: [0.37, 0.205], order: .35 }),
    part('pupil', 1, 2, [arc(0.37, 0.205, .012, 0, TAU, .042)], { pivot: [0.37, 0.205], order: .38 }),
    part('nose', 1, 1, [P1('M 0.06 0.24 C 0.08 0.1 0.1 -0.02 0.13 -0.1'), P1('M 0.13 -0.1 C 0.27 -0.08 0.31 -0.22 0.21 -0.28 C 0.13 -0.32 0.07 -0.3 0 -0.31'), spiral(0.18, -0.205, .05, .008, 2.4, -1.1)], { order: .4 }),
    part('orn', 2, 1, [P1('M 0.3 -0.12 C 0.4 -0.2 0.43 -0.3 0.4 -0.38'), cheek, P1('M 0.44 -0.12 C 0.6 -0.13 0.76 -0.08 0.88 -0.02'), curlEnd(trim(cheek, 0, .62), .04, 1.1, -1),
      P1('M 0 0.8 C 0.1 0.8 0.2 0.84 0.26 0.82'), curlEnd(P1('M 0 0.8 C 0.1 0.8 0.2 0.84 0.26 0.82'), .035, 1.2, -1)], { order: .45 }),
    part('orn', 2, 2, [arc(0, 0.66, 0.045, 0, TAU, 0.1), circle(0, 0.66, 0.016), ...M.rays(0, 0.66, .14, .2, 5, 1.2, 1.94, 0)], { mirror: false, order: .48 }),
    part('mouth', 1, 1, [lipU, curlEnd(lipU, .03, 1.2, -1)], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, [[0, .12, .1], [.12, .25, .09], [.25, .4, .22, -.01], [.4, .55, .08], [.55, .68, .06]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.45], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[0, .14, .07], [.14, .28, .07], [.42, .56, .3, -.02], [.62, .74, .05]], 1),
      P1('M 0 -0.84 C 0.12 -0.84 0.22 -0.8 0.29 -0.73'), P1('M 0 -0.92 C 0.16 -0.92 0.3 -0.86 0.38 -0.77')], { pivot: [0, -0.45], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ XENO: original biomechanical alien skull, swept-back crest ribs, needle teeth
MASKS.XENO = () => {
  SEED = 23;
  const U = P1('M 0 0.98 C 0.42 0.99 0.86 0.86 0.94 0.52 C 1.0 0.24 0.86 -0.04 0.66 -0.3');
  const J = P1('M 0.72 -0.22 C 0.54 -0.5 0.36 -0.74 0.22 -0.9 C 0.14 -0.98 0.07 -1.02 0 -1.03');
  const lipU = P1('M 0 -0.44 C 0.14 -0.44 0.28 -0.47 0.36 -0.56'), lipL = P1('M 0 -0.76 C 0.14 -0.76 0.28 -0.7 0.36 -0.58');
  const tube = P1('M 0.16 -0.06 C 0.4 -0.12 0.6 -0.24 0.62 -0.46');
  const ribT = seq(5, i => { const q = at(U, .14 + i * .085).p; return M.spine(q[0] - .02, q[1] - .02, .42 - i * .2, 2.3 - Math.abs(i - 1.5) * .2, .05, 7, .12 - i * .05); });
  const mand = seq(2, i => M.spine(0.7 - i * .1, -0.28 - i * .16, -.42 - i * .18, 1.5 - i * .3, .04, 6, -.1));
  const xbrow = P1('M 0.02 0.36 C 0.25 0.5 0.6 0.62 0.88 0.5');
  return { name: 'XENO', accent: .7, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, ribT.slice(0, 3).flat(), { pivot: [0.6, 0.85], order: .55, ph: 1 }),
    part('flame', 1, 1, ribT.slice(3).flat(), { pivot: [0.8, 0.6], order: .6, ph: 3 }),
    part('tent', 1, 1, mand.flat(), { pivot: [0.72, -0.35], order: .65, ph: 5 }),
    part('brow', 1, 1, [xbrow, curlEnd(xbrow, .04, 1.2, -1)], { pivot: [0.4, 0.5], order: .2 }),
    part('head', 2, 1, seq(4, i => P1(`M 0 ${0.9 - i * .09} Q 0.05 ${0.88 - i * .09} 0.09 ${0.83 - i * .09}`)), { order: .06 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.07), 0, .5), trim(offset(U, -.13), 0, .42), trim(offset(U, -.19), 0, .33),
      P1('M 0.05 0.62 C 0.12 0.66 0.16 0.74 0.16 0.84'), P1('M 0.3 0.6 C 0.4 0.66 0.46 0.74 0.48 0.84')], { order: .05 }),
    part('eye', 1, 2, M.almond(0.1, 0.1, 0.72, 0.36, 0.17, 0.15), { pivot: [0.41, 0.23], order: .3 }),
    part('eye', 2, 1, [...M.almond(0.04, 0.05, 0.82, 0.42, 0.27, 0.22), ...M.almond(0.0, 0.0, 0.9, 0.48, 0.36, 0.3).map(l => trim(l, .12, 1))], { pivot: [0.41, 0.23], order: .33 }),
    part('iris', 1, 2, [arc(0.42, 0.235, .038, 0, TAU, .085)], { pivot: [0.42, 0.235], order: .35 }),
    part('pupil', 1, 2, [circle(0.42, 0.235, .016)], { pivot: [0.42, 0.235], order: .38 }),
    part('nose', 1, 1, [P1('M 0.035 -0.12 C 0.07 -0.18 0.07 -0.25 0.035 -0.3'), P1('M 0.09 -0.1 C 0.13 -0.18 0.13 -0.26 0.09 -0.33')], { order: .4 }),
    part('orn', 2, 1, [tube, offset(tube, -.04), offset(tube, -.08), circle(0.66, -0.52, .025)], { order: .45 }),
    part('mouth', 1, 1, [lipU], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, seq(7, i => [i / 7, (i + .8) / 7, .13 - i * .01]), -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, seq(7, i => [i / 7, (i + .8) / 7, .11 - i * .008]), 1), trim(offset(J, -.07), .3, 1), trim(offset(J, -.13), .45, 1)], { pivot: [0, -0.5], order: .75 }),
    part('tongue', 1, 2, [P1('M 0 -0.56 C 0.05 -0.56 0.08 -0.58 0.085 -0.62 C 0.09 -0.66 0.06 -0.68 0 -0.68'), ...M.teeth(P1('M 0 -0.56 C 0.04 -0.56 0.07 -0.57 0.08 -0.6'), [[0, .5, .035], [.5, 1, .03]], -1)], { pivot: [0, -0.6], order: .8, rigid: true }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ TRIBAL: feathered spirit, ringed eyes, square teeth, chevrons
MASKS.TRIBAL = () => {
  SEED = 37;
  const U = P1('M 0 0.92 C 0.5 0.92 0.82 0.7 0.84 0.3 C 0.86 -0.05 0.78 -0.3 0.68 -0.45');
  const J = P1('M 0.73 -0.36 C 0.6 -0.7 0.36 -0.98 0 -1.04');
  const lipU = P1('M 0 -0.4 C 0.15 -0.4 0.3 -0.39 0.4 -0.44'), lipL = P1('M 0 -0.64 C 0.15 -0.64 0.3 -0.6 0.4 -0.5');
  const side = seq(7, i => { const q = at(U, .34 + i * .075).p; return M.feather(q[0] + .03, q[1], .78 - i * .24, 2.45 - Math.abs(i - 3) * .28, .12, 6); });
  const top = seq(5, i => { const a = 1.05 + i * .11, q = [Math.cos(a) * .9, .1 + Math.sin(a) * .88]; return M.feather(q[0], q[1], a - .1, .38 - i * .02, .055, 3); });
  return { name: 'TRIBAL', parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, side.slice(0, 3).flat(), { pivot: [0.8, 0.28], order: .55, ph: 0 }),
    part('flame', 1, 1, side.slice(3, 5).flat(), { pivot: [0.8, 0.28], order: .6, ph: 2 }),
    part('flame', 1, 1, side.slice(5).flat(), { pivot: [0.8, 0.28], order: .65, ph: 4 }),
    part('horn', 2, 1, top.flat(), { pivot: [0.3, 0.9], order: .12 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [offset(U, .05)], { order: .04 }),
    part('brow', 1, 1, [P1('M 0.04 0.36 C 0.2 0.38 0.38 0.46 0.58 0.54'), curlEnd(P1('M 0.04 0.36 C 0.2 0.38 0.38 0.46 0.58 0.54'), .035, 1.2, 1)], { pivot: [0.3, 0.48], order: .2 }),
    part('eye', 1, 1, [circle(0.36, 0.2, .145), ...M.rays(0.36, 0.2, .17, .24, 9, .25, 2.9, 0)], { pivot: [0.36, 0.2], order: .3 }),
    part('eye', 1, 2, [circle(0.36, 0.2, .1)], { pivot: [0.36, 0.2], order: .32 }),
    part('iris', 1, 2, [circle(0.36, 0.2, .058)], { pivot: [0.36, 0.2], order: .35 }),
    part('pupil', 1, 2, [circle(0.36, 0.2, .022)], { pivot: [0.36, 0.2], order: .38 }),
    part('nose', 1, 1, [P1('M 0.02 0.3 C 0.04 0.12 0.07 -0.06 0.09 -0.18'), P1('M 0.09 -0.18 C 0.18 -0.16 0.2 -0.26 0.13 -0.29 C 0.08 -0.31 0.04 -0.29 0 -0.3'), spiral(0.12, -0.24, .035, .006, 2.6, -1.1)], { order: .4 }),
    part('orn', 2, 2, [...seq(3, i => P1(`M 0.5 ${0.0 - i * .08} Q 0.56 ${-0.08 - i * .08} 0.62 ${-0.08 - i * .08} Q 0.68 ${-0.08 - i * .08} 0.74 ${0.0 - i * .08}`)),
      P1('M 0 0.84 C 0.04 0.8 0.07 0.76 0.09 0.72 C 0.07 0.68 0.04 0.64 0 0.6'), P1('M 0.14 0.62 L 0.22 0.7 L 0.3 0.62 L 0.38 0.7 L 0.46 0.62 L 0.54 0.68'), ...seq(3, i => P1(`M ${0.46 + i * .05} ${-0.24 - i * .02} L ${0.6 + i * .05} ${-0.34 - i * .02}`)),
      P1('M 0.84 -0.12 C 0.9 -0.22 0.94 -0.3 0.95 -0.4'), circle(0.95, -0.47, .065), circle(0.95, -0.47, .03)], { order: .45 }),
    part('mouth', 1, 1, [lipU, P1('M 0.4 -0.44 C 0.45 -0.46 0.45 -0.49 0.4 -0.5')], { order: .5 }),
    part('teeth', 2, 2, [...seq(4, i => M.rrect(i * .095 + .008, -0.48, i * .095 + .082, -0.405, .015)), ...M.teeth(lipU, [[.8, .97, .2, -.01]], -1)], { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[.62, .8, .16, -.01]], 1), ...seq(3, i => M.rrect(i * .095 + .008, -0.635, i * .095 + .082, -0.565, .015)), P1('M 0 -0.8 L 0.12 -0.8'), P1('M 0 -0.88 C 0.1 -0.88 0.16 -0.86 0.22 -0.82')], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ CYBORG: mechanical skull, lens eyes, grille teeth, cables, ear discs
MASKS.CYBORG = () => {
  SEED = 41;
  const U = P1('M 0 0.96 C 0.5 0.96 0.86 0.86 0.9 0.5 C 0.92 0.3 0.88 0.1 0.84 -0.05 C 0.82 -0.14 0.78 -0.2 0.72 -0.24');
  const J = P1('M 0.77 -0.14 C 0.74 -0.5 0.6 -0.8 0.3 -0.94 C 0.2 -0.98 0.1 -1.0 0 -1.0');
  const cab = seq(4, i => P1(`M 0.9 ${0.42 - i * .16} C 1.4 ${0.42 - i * .16} ${1.6 + i * .1} ${0.7 - i * .4} ${2.2 + i * .15} ${0.62 - i * .38} C ${2.6 + i * .1} ${0.56 - i * .36} 2.8 ${0.2 - i * .2} ${3.1 + i * .08} ${0.24 - i * .22}`));
  const sock = P1('M 0.05 0.3 C 0.07 0.48 0.3 0.52 0.46 0.5 C 0.66 0.48 0.78 0.38 0.78 0.22 C 0.78 0.03 0.6 -0.05 0.4 -0.05 C 0.2 -0.05 0.03 0.1 0.05 0.3 Z');
  const trace = (x, y0, y1, x1) => [P1(`M ${x} ${y0} L ${x} ${y1 + .04} Q ${x} ${y1} ${x + .04} ${y1} L ${x1} ${y1}`), circle(x1 + .02, y1, .02)];
  const endOf = c => c[c.length - 1];
  return { name: 'CYBORG', accent: .82, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, cab.slice(0, 2).flatMap(c => [...M.tube(c, .022), ...hatch(offset(c, .03), offset(c, -.03), 6, .12, .8, 0), M.rrect(endOf(c)[0], endOf(c)[1] - .045, endOf(c)[0] + .1, endOf(c)[1] + .045, .015)]), { pivot: [0.9, 0.3], order: .55, ph: 0 }),
    part('flame', 1, 1, seq(4, i => M.spine(0.84, 0.62 - i * .04, .72 - i * .2, 1.3 - i * .12, .045, 5, .05)).flat(), { pivot: [0.84, 0.6], order: .6, ph: 2.5 }),
    part('tent', 2, 1, cab.slice(2).flatMap(c => [...M.tube(c, .016), circle(endOf(c)[0] + .03, endOf(c)[1], .03)]), { pivot: [0.9, 0.0], order: .62, ph: 4 }),
    part('horn', 1, 1, [...M.rings(0.95, 0.3, [.17, .12, .05]), P1('M 1.05 0.43 C 1.15 0.7 1.3 0.9 1.5 1.02'), circle(1.53, 1.04, .035)], { pivot: [0.95, 0.3], order: .1 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.08), 0, .62), ...trace(0.06, 0.86, 0.7, 0.24), ...trace(0.12, 0.86, 0.78, 0.4), ...trace(0.3, 0.88, 0.62, 0.52)], { order: .05 }),
    part('eye', 1, 0, [P1('M 0.12 0.24 C 0.12 0.36 0.2 0.39 0.38 0.39 C 0.56 0.39 0.64 0.34 0.66 0.24 C 0.64 0.12 0.56 0.05 0.38 0.05 C 0.2 0.05 0.12 0.12 0.12 0.24 Z')], { pivot: [0.38, 0.22], order: .3 }),
    part('eye', 1, 2, [circle(0.39, 0.22, .115), P1('M 0.39 0.35 L 0.39 0.385'), P1('M 0.39 0.09 L 0.39 0.055'), P1('M 0.26 0.22 L 0.2 0.22'), P1('M 0.52 0.22 L 0.58 0.22')], { pivot: [0.39, 0.22], order: .32 }),
    part('iris', 1, 2, [circle(0.39, 0.22, .07), arc(0.39, 0.22, .05, .3, 1.6)], { pivot: [0.39, 0.22], order: .35 }),
    part('pupil', 1, 2, [circle(0.39, 0.22, .022)], { pivot: [0.39, 0.22], order: .38 }),
    part('head', 1, 1, [sock, P1('M 0 0.44 L 0.3 0.52 Q 0.62 0.62 0.86 0.46'), P1('M 0 0.36 L 0.1 0.4'), ...seq(3, i => P1(`M ${0.52 + i * .02} ${-0.28 - i * .07} L ${0.68 + i * .02} ${-0.2 - i * .07}`)), P1('M 0.42 -0.94 C 0.56 -0.86 0.66 -0.72 0.7 -0.56')], { order: .08 }),
    part('nose', 1, 1, [P1('M 0 -0.02 C 0.05 -0.1 0.09 -0.2 0.1 -0.26 C 0.06 -0.28 0.03 -0.27 0 -0.3')], { order: .4 }),
    part('orn', 2, 1, [P1('M 0.5 -0.06 C 0.66 -0.08 0.78 -0.16 0.8 -0.28'), circle(0.56, -0.13, .018), circle(0.68, -0.18, .018), P1('M 0.66 0.22 L 0.86 0.22'), P1('M 0.66 0.28 L 0.8 0.28')], { order: .45 }),
    part('mouth', 1, 1, [P1('M 0 -0.4 L 0.36 -0.4 Q 0.42 -0.4 0.42 -0.46')], { order: .5 }),
    part('teeth', 2, 2, [...seq(5, i => M.rrect(i * .075 + .008, -0.5, i * .075 + .058, -0.41, .018)), ...M.teeth(P1('M 0 -0.5 L 0.42 -0.5'), [[.66, .86, .14]], -1)], { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [P1('M 0 -0.7 L 0.36 -0.7 Q 0.42 -0.7 0.42 -0.64'), ...seq(5, i => M.rrect(i * .075 + .008, -0.69, i * .075 + .058, -0.6, .018)),
      P1('M 0.6 -0.32 L 0.56 -0.62'), P1('M 0.66 -0.3 L 0.62 -0.6'), circle(0.6, -0.66, .03), P1('M 0 -0.86 L 0.2 -0.86'), P1('M 0 -0.9 L 0.14 -0.9')], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ DRAGON: swept horns, spiked frills, scales, slit eyes, whisker tendrils
MASKS.DRAGON = () => {
  SEED = 53;
  const U = P1('M 0 0.72 C 0.2 0.73 0.4 0.82 0.58 0.88 C 0.7 0.7 0.8 0.5 0.86 0.3 C 0.92 0.12 0.86 -0.08 0.74 -0.22');
  const J = P1('M 0.79 -0.12 C 0.74 -0.5 0.5 -0.86 0 -0.98');
  const lipU = P1('M 0 -0.47 C 0.2 -0.47 0.4 -0.44 0.58 -0.34'), lipL = P1('M 0 -0.7 C 0.2 -0.7 0.42 -0.6 0.58 -0.38');
  const hO = P1('M 0.66 0.74 C 1.1 0.82 1.5 0.9 1.8 1.06 C 1.9 1.12 1.98 1.18 2.04 1.24'), hI = P1('M 0.5 0.84 C 0.9 0.98 1.4 1.02 1.7 1.1 C 1.84 1.14 1.95 1.19 2.04 1.24');
  const h2O = P1('M 0.86 0.36 C 1.2 0.38 1.5 0.5 1.72 0.66'), h2I = P1('M 0.82 0.52 C 1.1 0.54 1.4 0.58 1.72 0.66');
  const spikes = seq(6, i => { const q = at(U, .5 + i * .085).p; return M.spine(q[0] - .02, q[1], .75 - i * .3, .95 - Math.abs(i - 2.5) * .1, .055, 4, -.06 - i * .015); });
  const whisk = [P1('M 0.24 -0.42 C 0.6 -0.5 0.9 -0.18 1.3 -0.34 C 1.7 -0.5 2.0 -0.2 2.45 -0.32 C 2.7 -0.38 2.9 -0.3 3.05 -0.22'), P1('M 0.3 -0.3 C 0.7 -0.24 1.0 0.02 1.5 -0.06 C 1.9 -0.12 2.2 0.1 2.7 0.04')];
  const scales = []; for(let r = 0; r < 3; r++) for(let c = 0; c < 4 - r; c++){ const x = c * .1 + (r % 2) * .05 + .02, y = .54 + r * .065; if(x < .5) scales.push(arc(x, y, .045, 0, Math.PI)); }
  return { name: 'DRAGON', accent: .76, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('tent', 1, 1, [whisk[0], curlEnd(whisk[0], .06, 1.3, 1)], { pivot: [0.24, -0.42], order: .6, ph: 0 }),
    part('tent', 2, 1, [whisk[1], curlEnd(whisk[1], .05, 1.2, 1)], { pivot: [0.3, -0.3], order: .62, ph: 2 }),
    part('flame', 1, 1, spikes.flat(), { pivot: [0.88, 0.1], order: .55, ph: 1 }),
    part('horn', 0, 0, [hO, hI], { pivot: [0.6, 0.8], order: .1 }),
    part('horn', 2, 1, [...hatch(hO, hI, 5, .12, .7, .2), h2O, h2I, ...hatch(h2O, h2I, 3, .15, .6, .2)], { pivot: [0.6, 0.8], order: .14 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, scales, { order: .05 }),
    part('brow', 1, 1, [P1('M 0 0.42 C 0.2 0.42 0.42 0.5 0.62 0.6 C 0.68 0.63 0.74 0.6 0.74 0.54'), curlEnd(P1('M 0 0.42 C 0.2 0.42 0.42 0.5 0.62 0.6 C 0.68 0.63 0.74 0.6 0.74 0.54'), .04, 1.2, -1)], { pivot: [0.35, 0.5], order: .2 }),
    part('eye', 1, 2, M.almond(0.17, 0.24, 0.62, 0.36, .11, .08), { pivot: [0.4, 0.29], order: .3 }),
    part('eye', 2, 1, M.almond(0.12, 0.22, 0.7, 0.4, .17, .14), { pivot: [0.4, 0.29], order: .32 }),
    part('iris', 1, 2, [circle(0.41, 0.295, .052)], { pivot: [0.41, 0.295], order: .35 }),
    part('pupil', 1, 2, [arc(0.41, 0.295, .009, 0, TAU, .045)], { pivot: [0.41, 0.295], order: .38 }),
    part('nose', 1, 1, [P1('M 0.1 0.36 C 0.12 0.1 0.16 -0.1 0.22 -0.24'), P1('M 0.22 -0.24 C 0.3 -0.28 0.3 -0.38 0.2 -0.4 C 0.12 -0.42 0.06 -0.4 0 -0.4'), spiral(0.17, -0.32, .05, .008, 1.2, 1.1)], { order: .4 }),
    part('orn', 2, 1, [P1('M 0.3 0.12 C 0.45 0.06 0.62 0.08 0.76 0.18'), P1('M 0.36 0.02 C 0.5 -0.04 0.64 -0.02 0.76 0.06'), P1('M 0.44 -0.08 C 0.56 -0.12 0.66 -0.1 0.74 -0.06')], { order: .45 }),
    part('mouth', 1, 1, [lipU], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, [[0, .1, .07], [.1, .2, .07], [.22, .36, .18, .01], [.38, .5, .08], [.5, .62, .07], [.62, .74, .06], [.74, .86, .05]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[0, .1, .06], [.1, .2, .06], [.2, .3, .06], [.32, .46, .17, -.01], [.48, .6, .06], [.6, .72, .05]], 1),
      ...seq(3, i => P1(`M ${0.06 + i * .12} ${-0.94 + i * .06} C ${0.07 + i * .13} ${-1.02 + i * .05} ${0.1 + i * .14} ${-1.08 + i * .05} ${0.16 + i * .15} ${-1.12 + i * .05}`))], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: 0 };
};

// ------------------------------------------------------------------ DEITY: many-eyed psychedelic deity, mandala halo, lotus crown, long tongue
MASKS.DEITY = () => {
  SEED = 67;
  const U = P1('M 0 0.95 C 0.45 0.95 0.8 0.7 0.82 0.3 C 0.84 0.0 0.76 -0.2 0.66 -0.36');
  const J = P1('M 0.7 -0.28 C 0.6 -0.66 0.34 -0.95 0 -1.0');
  const ribbons = seq(3, i => P1(`M 0.84 ${0.3 - i * .3} C 1.3 ${0.5 - i * .32} 1.7 ${-0.1 - i * .2} 2.2 ${0.2 - i * .3} C 2.6 ${0.45 - i * .32} 2.9 ${0.1 - i * .3} ${3.25 - i * .12} ${0.22 - i * .34}`));
  const petals = seq(24, i => { const a = (i + .5) / 24 * TAU; return xfm(M.petal(0, 0, a, .24, .06), (x, y) => [x + Math.cos(a) * 1.27, y + Math.sin(a) * 1.27]); });
  const eyeS = (cx, cy, w, h, ord) => [
    part('eye', 2, 2, M.almond(cx - w, cy, cx + w, cy + h * .3, h, h * .8), { pivot: [cx, cy + h * .15], order: ord }),
    part('iris', 2, 2, [circle(cx, cy + h * .2, h * .42)], { pivot: [cx, cy + h * .2], order: ord + .02 })];
  return { name: 'DEITY', accent: .62, parts: [
    part('halo', 2, 1, [circle(0, 0, 1.2), circle(0, 0, 1.27), ...petals, circle(0, 0, 1.62), ...seq(48, i => { const a = i / 48 * TAU; return circle(Math.cos(a) * 1.62, Math.sin(a) * 1.62, .018); })], { mirror: false, pivot: [0, 0], order: 0, ph: 1 }),
    part('orn', 2, 2, [...M.rays(0, 0, 1.75, 3.4, 7, -0.42, 0.42, .04), ...seq(7, i => { const a = -0.42 + i * .14; return circle(Math.cos(a) * 3.46, Math.sin(a) * 3.46, .03); })], { pivot: [1.8, 0], order: .05 }),
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('tent', 1, 1, ribbons.flatMap(r => [r, curlEnd(r, .06, 1.3, 1)]), { pivot: [0.84, 0], order: .6, ph: 0 }),
    part('horn', 1, 1, seq(5, i => { const a = .66 + i * .22, q = [Math.cos(a) * .8, .12 + Math.sin(a) * .8]; return M.petal(q[0], q[1], a, .3 - i * .015, .07); }), { pivot: [0.3, 0.9], order: .12 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.07), 0, .8)], { order: .04 }),
    part('brow', 2, 1, [P1('M 0.12 0.36 C 0.24 0.42 0.44 0.44 0.6 0.36')], { pivot: [0.35, 0.4], order: .2 }),
    part('eye', 1, 2, M.almond(0.14, 0.18, 0.58, 0.22, .14, .1), { pivot: [0.36, 0.21], order: .3 }),
    part('iris', 1, 2, [circle(0.36, 0.215, .06), circle(0.36, 0.215, .038)], { pivot: [0.36, 0.215], order: .34 }),
    part('pupil', 1, 2, [circle(0.36, 0.215, .016)], { pivot: [0.36, 0.215], order: .36 }),
    part('eye', 1, 2, [P1('M 0 0.8 C 0.1 0.72 0.11 0.5 0 0.4')], { pivot: [0, 0.6], order: .25 }),
    part('eye', 2, 1, [P1('M 0 0.88 C 0.16 0.76 0.17 0.44 0 0.32')], { pivot: [0, 0.6], order: .26 }),
    part('iris', 1, 2, [circle(0, 0.6, .055)], { mirror: false, pivot: [0, 0.6], order: .27 }),
    part('pupil', 1, 2, [arc(0, 0.6, .012, 0, TAU, .04)], { mirror: false, pivot: [0, 0.6], order: .28 }),
    ...eyeS(0.58, -0.08, .08, .055, .32), ...eyeS(0.44, 0.62, .07, .05, .33),
    part('nose', 1, 1, [P1('M 0.04 0.18 C 0.05 0.0 0.06 -0.14 0.1 -0.2 C 0.08 -0.25 0.04 -0.25 0 -0.24')], { order: .4 }),
    part('orn', 2, 2, [spiral(0.66, 0.16, .07, .01, 0, 1.4), spiral(0.3, -0.28, .05, .008, 2, -1.2), ...seq(5, i => circle(0.18 + i * .1, -0.18 - i * .015, .012))], { order: .45 }),
    part('mouth', 1, 1, [P1('M 0 -0.4 C 0.14 -0.4 0.26 -0.36 0.34 -0.3')], { order: .5 }),
    part('teeth', 2, 2, M.teeth(P1('M 0 -0.4 C 0.14 -0.4 0.26 -0.36 0.34 -0.3'), [[.48, .66, .2]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [P1('M 0.12 -0.58 C 0.22 -0.58 0.3 -0.5 0.34 -0.4')], { pivot: [0, -0.5], order: .72 }),
    part('tongue', 1, 2, [P1('M 0.075 -0.46 C 0.09 -0.62 0.09 -0.78 0.07 -0.9 C 0.06 -0.95 0.03 -0.96 0.025 -0.98 L 0 -0.93'), P1('M 0 -0.5 L 0 -0.78')], { pivot: [0, -0.46], order: .8, rigid: true }),
  ], scale: .38, cy: 0 };
};

// ------------------------------------------------------------------ FOREST: antlered forest spirit, leaf face, vines with leaves, hollow eyes
MASKS.FOREST = () => {
  SEED = 71;
  const U = P1('M 0 0.85 C 0.35 0.88 0.7 0.75 0.8 0.45 C 0.88 0.2 0.8 -0.1 0.66 -0.3');
  const J = P1('M 0.71 -0.2 C 0.56 -0.55 0.3 -0.85 0 -1.08');
  const beam = P1('M 0.38 0.82 C 0.55 0.97 1.0 0.95 1.45 0.86 C 1.95 0.78 2.4 0.82 2.75 0.98');
  const tines = [[.14, .32, 1.2, .35], [.3, .2, .75, -.2], [.46, .3, 1.05, .3], [.62, .18, .7, -.2], [.8, .26, .95, -.25], [.38, .3, -1.25, -.35], [.7, .22, -1.35, .3]];
  const tineP = tines.map(([t, l, a, c]) => { const q = at(beam, t), b = Math.atan2(q.t[1], q.t[0]) + a, e = [q.p[0] + Math.cos(b) * l, q.p[1] + Math.sin(b) * l];
    return P1(`M ${q.p[0]} ${q.p[1]} Q ${q.p[0] + Math.cos(b - c) * l * .6} ${q.p[1] + Math.sin(b - c) * l * .6} ${e[0]} ${e[1]}`); });
  const tipLeaves = [0, 2, 4].map(i => { const tp = tineP[i], e = tp[tp.length - 1], q = tp[tp.length - 4]; return M.petal(e[0], e[1], Math.atan2(e[1] - q[1], e[0] - q[0]), .13, .045); });
  const vine = P1('M 0.82 0.12 C 1.3 0.0 1.6 -0.4 2.1 -0.3 C 2.5 -0.22 2.65 -0.52 2.9 -0.58');
  const vine2 = P1('M 0.75 -0.2 C 1.1 -0.36 1.3 -0.66 1.75 -0.7');
  const LT = [.18, .34, .5, .66, .82], la = (q, i) => Math.atan2(q.t[1], q.t[0]) + (i % 2 ? .9 : -.9);
  const leaves = LT.map((t, i) => { const q = at(vine, t); return M.petal(q.p[0], q.p[1], la(q, i), .16, .055); });
  const veins = LT.map((t, i) => { const q = at(vine, t), a = la(q, i); return P1(`M ${q.p[0]} ${q.p[1]} L ${q.p[0] + Math.cos(a) * .13} ${q.p[1] + Math.sin(a) * .13}`); });
  const brow = P1('M 0.04 0.4 C 0.2 0.5 0.44 0.54 0.66 0.44');
  const lipU = P1('M 0 -0.44 C 0.16 -0.44 0.3 -0.42 0.4 -0.5'), lipL = P1('M 0 -0.72 C 0.18 -0.72 0.32 -0.64 0.4 -0.52');
  return { name: 'FOREST', accent: .3, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('horn', 0, 0, M.tube(beam, .024), { pivot: [0.45, 0.88], order: .1 }),
    part('horn', 1, 0, tineP, { pivot: [0.45, 0.88], order: .13 }),
    part('horn', 2, 1, tipLeaves, { pivot: [0.45, 0.88], order: .16 }),
    part('tent', 1, 1, [vine, curlEnd(vine, .06, 1.4, 1), ...leaves, ...veins], { pivot: [0.82, 0.12], order: .6, ph: 0 }),
    part('tent', 2, 1, [vine2, curlEnd(vine2, .05, 1.3, -1), M.petal(1.3, -0.62, -1.6, .14, .05)], { pivot: [0.75, -0.2], order: .62, ph: 2 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, seq(4, i => P1(`M 0 ${0.76 - i * .065} C 0.1 ${0.78 - i * .065} ${0.2 + i * .04} ${0.82 - i * .055} ${0.3 + i * .05} ${0.86 - i * .075}`)), { order: .04 }),
    part('head', 2, 1, [P1('M 0 0.8 L 0 0.52')], { mirror: false, order: .04 }),
    part('orn', 2, 1, [P1('M 0.62 0.1 C 0.68 -0.04 0.6 -0.16 0.66 -0.3'), P1('M 0.52 0.0 C 0.57 -0.12 0.5 -0.22 0.55 -0.34'), P1('M 0.72 0.2 C 0.77 0.06 0.72 -0.04 0.74 -0.14'),
      P1('M 0.3 0.06 C 0.3 -0.02 0.32 -0.08 0.3 -0.15'), circle(0.3, -0.18, .018)], { order: .45 }),
    part('brow', 1, 1, [brow, curlEnd(brow, .045, 1.3, -1), P1('M 0.1 0.48 C 0.22 0.56 0.36 0.6 0.48 0.58')], { pivot: [0.35, 0.47], order: .2 }),
    part('eye', 1, 2, M.almond(0.13, 0.2, 0.62, 0.26, .2, .16), { pivot: [0.37, 0.23], order: .3 }),
    part('eye', 2, 1, M.almond(0.07, 0.17, 0.7, 0.28, .28, .23), { pivot: [0.37, 0.23], order: .32 }),
    part('iris', 1, 2, [circle(0.37, 0.235, .055), circle(0.37, 0.235, .03)], { pivot: [0.37, 0.235], order: .35 }),
    part('pupil', 0, 2, [circle(0.37, 0.235, .01)], { pivot: [0.37, 0.235], order: .38 }),
    part('nose', 1, 1, [P1('M 0.04 0.36 C 0.06 0.1 0.06 -0.1 0.1 -0.2'), P1('M 0.1 -0.2 C 0.17 -0.2 0.2 -0.28 0.13 -0.31 C 0.08 -0.33 0.04 -0.31 0 -0.32'), spiral(0.12, -0.26, .035, .006, 2.4, -1.1)], { order: .4 }),
    part('mouth', 1, 1, [lipU], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, [[.04, .14, .17, .02], [.28, .38, .22, -.02], [.56, .66, .13, .01]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[.16, .26, .14, -.02], [.44, .54, .16, .02]], 1),
      ...seq(3, i => { const q = at(J, .6 + i * .13).p; const s = P1(`M ${q[0]} ${q[1]} C ${q[0] + .02} ${q[1] - .06} ${q[0] - .02} ${q[1] - .1} ${q[0]} ${q[1] - .14}`); return [s, curlEnd(s, .02, 1.1, i % 2 ? 1 : -1)]; }).flat()], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ JESTER: trickster with floppy belled horns, diamond eyes, huge grin, ruff collar
MASKS.JESTER = () => {
  SEED = 89;
  const U = P1('M 0 0.62 C 0.4 0.64 0.74 0.52 0.8 0.22 C 0.85 -0.05 0.76 -0.28 0.62 -0.42');
  const J = P1('M 0.66 -0.34 C 0.54 -0.7 0.3 -0.95 0 -1.0');
  const band = P1('M 0 0.74 C 0.42 0.76 0.78 0.62 0.9 0.38');
  const hA = P1('M 0.3 0.75 C 0.6 1.2 1.2 1.25 1.6 1.06 C 1.9 0.92 2.05 0.8 2.12 0.6'), hB = P1('M 0.78 0.62 C 1.0 0.95 1.4 0.98 1.7 0.88 C 1.92 0.8 2.04 0.72 2.12 0.6');
  const hC = P1('M 0.9 0.38 C 1.3 0.6 1.9 0.5 2.3 0.28 C 2.5 0.16 2.6 0.0 2.62 -0.2'), hD = P1('M 0.86 0.2 C 1.2 0.32 1.8 0.3 2.2 0.12 C 2.42 0.02 2.56 -0.08 2.62 -0.2');
  const bell = (x, y) => [circle(x, y - .08, .07), P1(`M ${x - .04} ${y - .1} L ${x + .04} ${y - .1}`), circle(x, y - .12, .012)];
  const lipU = P1('M 0 -0.36 C 0.25 -0.36 0.5 -0.3 0.66 -0.12'), lipL = P1('M 0 -0.6 C 0.3 -0.6 0.55 -0.42 0.66 -0.14');
  const ruff = P1('M 0 -1.04 C 0.4 -1.04 0.9 -0.92 1.45 -0.7');
  return { name: 'JESTER', accent: .2, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.1] }),
    part('flame', 0, 0, [hA, hB, ...bell(2.12, 0.6)], { pivot: [0.5, 0.8], order: .1, ph: 0, slot: 'crown' }),
    part('flame', 2, 1, hatch(hA, hB, 5, .2, .85, 0), { pivot: [0.5, 0.8], order: .14, ph: 0, slot: 'crown' }),
    part('flame', 0, 0, [hC, hD, ...bell(2.62, -0.2)], { pivot: [0.9, 0.3], order: .16, ph: 2 }),
    part('flame', 2, 1, hatch(hC, hD, 6, .15, .85, 0), { pivot: [0.9, 0.3], order: .18, ph: 2 }),
    part('head', 0, 0, [U, band], { order: 0 }),
    part('head', 2, 2, seq(4, i => { const q = at(band, .1 + i * .22).p, r = at(U, .1 + i * .22).p, m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2];
      return P1(`M ${m[0]} ${m[1] + .05} L ${m[0] + .045} ${m[1]} L ${m[0]} ${m[1] - .05} L ${m[0] - .045} ${m[1]} Z`); }), { order: .04 }),
    part('brow', 1, 1, [P1('M 0.14 0.4 C 0.25 0.5 0.45 0.54 0.62 0.42')], { pivot: [0.38, 0.46], order: .2 }),
    part('eye', 1, 2, [P1('M 0.2 0.22 C 0.28 0.28 0.35 0.33 0.4 0.37 C 0.45 0.33 0.52 0.28 0.6 0.22 C 0.52 0.16 0.45 0.11 0.4 0.07 C 0.35 0.11 0.28 0.16 0.2 0.22 Z')], { pivot: [0.4, 0.22], order: .3 }),
    part('iris', 1, 2, [circle(0.4, 0.22, .055)], { pivot: [0.4, 0.22], order: .34 }),
    part('pupil', 1, 2, [circle(0.4, 0.22, .018)], { pivot: [0.4, 0.22], order: .36 }),
    part('orn', 2, 2, [P1('M 0.4 0.0 L 0.44 -0.07 L 0.4 -0.14 L 0.36 -0.07 Z'), spiral(0.67, 0.14, .07, .01, 3.5, 1.3)], { order: .45 }),
    part('nose', 1, 2, [circle(0, -0.14, .085), arc(0, -0.14, .05, 1.8, 2.8)], { mirror: false, pivot: [0, -0.14], order: .4 }),
    part('mouth', 1, 1, [lipU, curlEnd(lipU, .035, 1.2, 1)], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, seq(7, i => [i / 8, (i + .85) / 8, .06]), -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, seq(6, i => [i / 8, (i + .85) / 8, .05]), 1)], { pivot: [0, -0.5], order: .72 }),
    part('orn', 1, 1, [ruff, ...M.scallops(ruff, 9, .085, -1)], { pivot: [0.6, -0.95], order: .8 }),
  ], scale: .38, cy: .02 };
};

// ------------------------------------------------------------------ MASKMIX: face grammar, a new chimera from the seed
const SLOT = p => p.slot || (p.role === 'jaw' && p.tier === 0 ? 'head' : ({ aura: 'head', head: 'head', horn: 'crown', flame: 'side', tent: 'side', eye: 'eyes', iris: 'eyes', pupil: 'eyes', brow: 'eyes', nose: 'nose', mouth: 'mouth', teeth: 'mouth', jaw: 'mouth', tongue: 'mouth', orn: 'orn', halo: 'halo' })[p.role] || 'orn');
const BUILT = {};
function mix(seed, chimera){
  const names = Object.keys(MASKS);
  let S2 = 1 + Math.floor(seed * 2147483) % 2147483000;
  const rnd = () => { S2 = (S2 * 16807) % 2147483647; return (S2 - 1) / 2147483646; };
  for(let i = 0; i < 3; i++) rnd();
  const pick = () => names[Math.floor(rnd() * names.length) % names.length];
  const get = n => BUILT[n] || (BUILT[n] = MASKS[n]());
  const take = (n, slot) => get(n).parts.filter(p => SLOT(p) === slot);
  const head = pick();
  const plan = { head, eyes: pick(), nose: pick(), mouth: pick(), crown: pick(), side: pick(), orn: rnd() < .6 ? head : pick() };
  let parts = [];
  ['head', 'crown', 'side', 'orn', 'eyes', 'nose', 'mouth'].forEach(sl => { parts = parts.concat(take(plan[sl], sl)); });
  if(chimera){ const s2 = pick(); if(s2 !== plan.side) parts = parts.concat(take(s2, 'side').map(p => Object.assign({}, p, { ph: (p.ph || 0) + 1.7 }))); }
  if(chimera || rnd() < .35) parts = take('DEITY', 'halo').concat(parts);
  parts = parts.map(p => Object.assign({}, p));
  const hm = get(head);
  return { name: 'MIX', parts, scale: hm.scale, cy: hm.cy, accent: rnd() < .5 ? .78 : (hm.accent === undefined ? .78 : hm.accent), plan };
}

AEIOU.MONSTER_ART = { mix, MASKS, M, part, path, P1, at, offset, trim, arc, circle, spiral, curlEnd, hatch, seq, move, scaleAbout, rotAbout,
  build(name){ const f = MASKS[name]; return f ? f() : null; } };
})();
