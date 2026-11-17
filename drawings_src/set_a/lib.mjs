// Geometry helpers for hand-authored neon drawings (set A).
// Re-uses the path/curve toolkit of js/monster_art.js (loaded in a sandbox) so the technique is identical:
// SVG-like path text (M L C Q Z, absolute, y up), mirrored halves, finely sampled curves.
// geometry toolkit copied from js/monster_art.js (kept local so this generator never breaks when that file changes)
const STEP = .0105;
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
export const TAU = Math.PI * 2;
export { path, P1, at, offset, trim, arc, circle, spiral, curlEnd, hatch, seq, move, scaleAbout, rotAbout };

// mirror across x = 0
export const mir = pl => pl.map(([x, y]) => [-x, y]);
export const rev = pl => pl.slice().reverse();
export const both = pl => [pl, mir(pl)];
// closed symmetric contour from a right half that starts AND ends on x = 0
export const sym = half => { const m = mir(half).reverse(); return half.concat(m.slice(1)); };
// open symmetric line from a right half that starts on x = 0 (joins the mirrored half through the axis)
export const symOpen = half => rev(mir(half)).concat(half.slice(1));
export const ellipse = (cx, cy, rx, ry, rot = 0) => { const e = arc(0, 0, rx, 0, TAU, ry); return e.map(([x, y]) => [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]); };
export const join2 = (...pls) => pls.reduce((a, b) => a.concat(b.slice(1)));
export const xf = (pl, f) => pl.map(([x, y]) => f(x, y));
export const rot = (pl, a, cx = 0, cy = 0) => rotAbout(pl, cx, cy, a);
export const sc = (pl, s, cx = 0, cy = 0, sy) => scaleAbout(pl, cx, cy, s, sy);
// lerp polyline points by arc fraction
export const pt = (pl, t) => at(pl, t).p;
// pointed leaf / petal from base b to tip, width w (bulge), skew k (asymmetry)
export function leaf(bx, by, tx, ty, w, k = 0){
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const P = (u, v) => `${bx + ux * u * L + nx * v} ${by + uy * u * L + ny * v}`;
  return P1(`M ${P(0, 0)} C ${P(.25, w * (1.3 + k))} ${P(.75, w * (.9 + k))} ${P(1, 0)} C ${P(.75, -w * (.9 - k))} ${P(.25, -w * (1.3 - k))} ${P(0, 0)}`);
}
// smooth curve through points (Catmull-Rom -> cubic), open or closed
export function thru(pts, closed = false, tension = 1){
  const n = pts.length, g = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  const m = closed ? n : n - 1;
  for(let i = 0; i < m; i++){
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), k = tension / 6;
    d += ` C ${p1[0] + (p2[0] - p0[0]) * k} ${p1[1] + (p2[1] - p0[1]) * k} ${p2[0] - (p3[0] - p1[0]) * k} ${p2[1] - (p3[1] - p1[1]) * k} ${p2[0]} ${p2[1]}`;
  }
  return P1(d);
}
// a "tube" drawn as two parallel offsets of a spine, closed at the ends with round caps (rounded tentacle / tail)
export function tube(spine, w0, w1, capEnd = true){
  const n = spine.length, L = [], R = [];
  for(let i = 0; i < n; i++){
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = w0 + (w1 - w0) * (i / (n - 1));
    L.push([spine[i][0] - ty * w, spine[i][1] + tx * w]); R.push([spine[i][0] + ty * w, spine[i][1] - tx * w]);
  }
  if(!capEnd) return [L, R];
  const e = spine[n - 1], q = spine[n - 3], a0 = Math.atan2(L[n - 1][1] - e[1], L[n - 1][0] - e[0]);
  const cap = arc(e[0], e[1], Math.max(w1, 1e-4), a0, a0 - Math.PI);
  return [L.concat(cap, R.slice().reverse())];
}

// ------------------------------------------------------------------ export to aeiou-strokes-1
function turning(pl){ let T = 0; for(let i = 2; i < pl.length; i++){ const a = Math.atan2(pl[i - 1][1] - pl[i - 2][1], pl[i - 1][0] - pl[i - 2][0]), b = Math.atan2(pl[i][1] - pl[i - 1][1], pl[i][0] - pl[i - 1][0]); let d = b - a; while(d > Math.PI) d -= TAU; while(d < -Math.PI) d += TAU; T += Math.abs(d); } return T; }
function resampleN(pl, n){
  const cum = [0]; for(let i = 1; i < pl.length; i++) cum.push(cum[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]));
  const L = cum[cum.length - 1], out = []; let j = 0;
  for(let k = 0; k <= n; k++){ const t = k / n * L; while(j < cum.length - 2 && cum[j + 1] < t) j++;
    const f = (t - cum[j]) / Math.max(cum[j + 1] - cum[j], 1e-12), a = pl[j], b = pl[j + 1]; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  return out;
}
const r4 = v => Math.round(v * 1e4) / 1e4;
// items: [[tier, polyline], ...] in drawing order; returns a library entry
export function finish(name, tags, items, opt = {}, rig = null){
  items = items.filter(([, pl]) => pl && pl.length > 1 && plen(pl) > 1e-3);
  if(opt.sortTier !== false) items = items.map((it, i) => [it, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map(a => a[0]);
  // fit into [-.92, .92] keeping aspect
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  items.forEach(([, pl]) => pl.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  const S = (opt.fit || .92) * 2 / Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let pls = items.map(([t, pl]) => [t, pl.map(([x, y]) => [(x - cx) * S, (y - cy) * S])]);
  // even resampling; step grows if the drawing is over budget; tight curves get enough points not to look faceted
  const budget = opt.budget || 680;
  let step = .028, res;
  for(let it = 0; it < 30; it++){
    res = pls.map(([t, pl]) => { const L = plen(pl), n = Math.max(2, Math.ceil(L / step), Math.min(Math.ceil(turning(resampleN(pl, Math.max(4, Math.ceil(L / .015)))) / (.24 * Math.sqrt(step / .028))), Math.ceil(L / .008), L < .16 ? 14 : 1e9)); return [t, resampleN(pl, n)]; });
    const segs = res.reduce((a, [, pl]) => a + pl.length - 1, 0);
    if(segs <= budget) break; step *= 1.08;
  }
  const total = res.reduce((a, [, pl]) => a + plen(pl), 0);
  let acc = 0;
  const strokes = res.map(([, pl]) => { const o = []; pl.forEach((p, i) => { if(i) acc += Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]); o.push(r4(p[0]), r4(p[1]), r4(acc / total)); }); return o; });
  const out = { id: 'c:' + name, name, src: 'claude', tags, tiers: res.map(([t]) => t), len: r4(total), segs: res.reduce((a, [, pl]) => a + pl.length - 1, 0), strokes };
  if(rig){
    // rig: parts reference strokes by the part name given as the 3rd item element; pivots + translation amps follow the fit transform
    const N = ([x, y]) => [r4((x - cx) * S), r4((y - cy) * S)];
    const scaleAnim = a => { const o = Object.assign({}, a); if(['bob', 'orbit', 'wave', 'emit'].includes(o.type)) o.amp = r4(o.amp * S); return o; };
    const names = items.map(it => it[2] || null);
    const parents = new Set((rig.parts || []).map(p => p.parent).filter(Boolean));
    out.parts = (rig.parts || []).map(p => { const o = { name: p.name, strokes: names.map((n, i) => n === p.name ? i : -1).filter(i => i >= 0), pivot: N(p.pivot || [cx, cy]) };
      if(p.mirror) o.mirror = p.mirror; if(p.parent) o.parent = p.parent; o.anim = (p.anim || []).map(scaleAnim); return o; }).filter(p => p.strokes.length || parents.has(p.name));
    const unknown = [...new Set(names.filter(n => n && !(rig.parts || []).some(p => p.name === n)))];
    if(unknown.length) console.warn(name, 'unrigged part names:', unknown.join(','));
    if(rig.idle) out.idle = rig.idle.map(scaleAnim);
    // wave reach (normaliser of the travelling wave) = farthest rest-pose point of the part and its descendants from its pivot
    const byN = {}; out.parts.forEach(p => byN[p.name] = p);
    const desc = n => out.parts.filter(c => { let q = c, g = 0; while(q && g++ < 10){ if(q.name === n) return true; q = q.parent ? byN[q.parent] : null; } return false; });
    out.parts.forEach(p => p.anim.forEach(a => { if(a.type === 'wave' && a.reach === undefined){ let m = 1e-6; desc(p.name).forEach(c => c.strokes.forEach(i => { const st = strokes[i]; for(let k = 0; k < st.length; k += 3) m = Math.max(m, Math.hypot(st[k] - p.pivot[0], st[k + 1] - p.pivot[1])); })); a.reach = r4(m); } }));
  }
  return out;
}

// ------------------------------------------------------------------ hidden-line helpers
function densify(pl, step = .004){ const o = [pl[0]]; for(let i = 1; i < pl.length; i++){ const a = pl[i - 1], b = pl[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for(let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; }
export function inside(p, poly){ let c = false; for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){ const a = poly[i], b = poly[j]; if(((a[1] > p[1]) !== (b[1] > p[1])) && (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; }
// parts of polyline pl that lie OUTSIDE every closed polygon in polys (pad: shrink polys' influence a hair so touching lines survive)
export function clip(pl, polys, minLen = .02){
  if(!polys.length) return [pl];
  if(!Array.isArray(polys[0][0])) polys = [polys];
  const d = densify(pl), out = []; let cur = [];
  d.forEach(p => { const hid = polys.some(P => inside(p, P)); if(hid){ if(cur.length > 1) out.push(cur); cur = []; } else cur.push(p); });
  if(cur.length > 1) out.push(cur);
  return out.filter(s => { let L = 0; for(let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return L >= minLen; });
}
// shapes front-to-back: each closed shape is clipped by all shapes in front of it; returns list of polylines
export function layered(shapes){ const out = [], front = []; shapes.forEach(s => { out.push(...(front.length ? clip(s, front) : [s])); front.push(s); }); return out; }
export const clipAll = (pls, polys) => pls.flatMap(p => clip(p, polys));

// ------------------------------------------------------------------ rig helpers
// tag items with a part name: G('wingR', T(0, ...)) -> [[tier, pl, 'wingR'], ...]
export const G = (name, items) => items.map(([t, p]) => [t, p, name]);
// one anim entry; rate: 'beat' | 'half' | 'bar' | '2bar' | seconds
export const A = (type, amp, rate = 'beat', drive = 'time', phase = 0, axis, extra) => Object.assign({ type, amp, rate, drive, phase }, axis ? { axis } : {}, extra || {});
// like layered() but keeps one list of visible pieces per input shape
export function layeredEach(shapes){ const out = [], front = []; shapes.forEach(s => { out.push(front.length ? clip(s, front) : [s]); front.push(s); }); return out; }
// tag by side: base + 'R' / 'L' from the sign of the stroke's mean x
export const GS = (base, items) => items.map(([t, p]) => { const mx = p.reduce((a, q) => a + q[0], 0) / p.length; return [t, p, base + (mx >= 0 ? 'R' : 'L')]; });
// closed tube along spine with a width profile wf(f) (f = 0..1); ends close where wf -> 0
export function tubeP(spine, wf){
  const n = spine.length, L = [], R = [];
  for(let i = 0; i < n; i++){ const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = wf(i / (n - 1)); L.push([spine[i][0] - ty * w, spine[i][1] + tx * w]); R.push([spine[i][0] + ty * w, spine[i][1] - tx * w]); }
  return L.concat(R.reverse(), [L[0]]);
}
// parts of polyline pl that lie INSIDE the closed polygon poly
export function keep(pl, poly, minLen = .02){
  const d = []; for(let i = 0; i < pl.length; i++){ if(i){ const a = pl[i - 1], b = pl[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .004)); for(let k = 1; k <= n; k++) d.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } else d.push(pl[0]); }
  const out = []; let cur = [];
  d.forEach(p => { if(inside(p, poly)) cur.push(p); else { if(cur.length > 1) out.push(cur); cur = []; } });
  if(cur.length > 1) out.push(cur);
  return out.filter(s => { let L = 0; for(let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return L >= minLen; });
}
// scalloped feather/fur edge along a smooth curve through pts: n bumps bulging to the right of travel (dir = -1 for left)
export function bumps(pts, n, depth, dir = 1){
  const c = thru(pts), q = [];
  for(let i = 0; i <= n; i++) q.push(at(c, i / n).p);
  let d = `M ${q[0][0]} ${q[0][1]}`;
  for(let i = 1; i <= n; i++){ const a = q[i - 1], b = q[i], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    d += ` Q ${m[0] + dy / L * depth * dir * 2} ${m[1] - dx / L * depth * dir * 2} ${b[0]} ${b[1]}`; }
  return P1(d);
}
