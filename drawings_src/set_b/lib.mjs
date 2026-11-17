// set_b drawing toolkit: SVG-like paths, smooth splines, arcs/spirals, tubes/leaves, hidden-line removal.
// Authoring space is roughly [-1,1], y up. Everything is sampled densely (FS) and simplified at export time.
export const TAU = Math.PI * 2, FS = .004;
export const plen = pl => { let L = 0; for(let i = 1; i < pl.length; i++) L += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); return L; };
export function resample(pl, step = FS){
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
// SVG-like absolute path: M L C Q Z
export function path(d){
  const tk = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let i = 0, cmd = 'M', cur = [0, 0], start = [0, 0], pl = null;
  const out = [], num = () => parseFloat(tk[i++]);
  while(i < tk.length){
    if(/[MLCQZ]/.test(tk[i])) cmd = tk[i++];
    if(cmd === 'M'){ cur = [num(), num()]; start = cur; pl = [cur]; out.push(pl); cmd = 'L'; }
    else if(cmd === 'L'){ const p = [num(), num()]; pl.push(p); cur = p; }
    else if(cmd === 'C'){
      const a = [num(), num()], b = [num(), num()], c = [num(), num()];
      for(let k = 1; k <= 120; k++){ const t = k / 120, u = 1 - t;
        pl.push([u*u*u*cur[0] + 3*u*u*t*a[0] + 3*u*t*t*b[0] + t*t*t*c[0], u*u*u*cur[1] + 3*u*u*t*a[1] + 3*u*t*t*b[1] + t*t*t*c[1]]); }
      cur = c;
    } else if(cmd === 'Q'){
      const a = [num(), num()], c = [num(), num()];
      for(let k = 1; k <= 90; k++){ const t = k / 90, u = 1 - t; pl.push([u*u*cur[0] + 2*u*t*a[0] + t*t*c[0], u*u*cur[1] + 2*u*t*a[1] + t*t*c[1]]); }
      cur = c;
    } else if(cmd === 'Z'){ pl.push(start.slice()); cur = start; }
    else i++;
  }
  return out.map(p => resample(p));
}
export const P1 = d => path(d)[0];
// centripetal Catmull-Rom through points; a point [x, y, 1] is a sharp corner
function crSeg(P0, P1_, P2, P3, n){
  const d = (a, b) => Math.max(Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), .5), 1e-5);
  const t0 = 0, t1 = t0 + d(P0, P1_), t2 = t1 + d(P1_, P2), t3 = t2 + d(P2, P3), out = [];
  const L = (A, B, ta, tb, t) => [A[0] * (tb - t) / (tb - ta) + B[0] * (t - ta) / (tb - ta), A[1] * (tb - t) / (tb - ta) + B[1] * (t - ta) / (tb - ta)];
  for(let k = 0; k <= n; k++){
    const t = t1 + (t2 - t1) * k / n;
    const A1 = L(P0, P1_, t0, t1, t), A2 = L(P1_, P2, t1, t2, t), A3 = L(P2, P3, t2, t3, t);
    const B1 = L(A1, A2, t0, t2, t), B2 = L(A2, A3, t1, t3, t);
    out.push(L(B1, B2, t1, t2, t));
  }
  return out;
}
function crOpen(pts){
  if(pts.length === 2) return [pts[0], pts[1]];
  const ext = [[2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]], ...pts, [2 * pts[pts.length - 1][0] - pts[pts.length - 2][0], 2 * pts[pts.length - 1][1] - pts[pts.length - 2][1]]];
  const out = [];
  for(let i = 1; i < ext.length - 2; i++){ const s = crSeg(ext[i - 1], ext[i], ext[i + 1], ext[i + 2], 80); out.push(...(i > 1 ? s.slice(1) : s)); }
  return out;
}
export function smooth(pts, closed = false){
  pts = pts.map(p => p.slice());
  if(!closed){
    const out = []; let run = [pts[0]];
    for(let i = 1; i < pts.length; i++){ run.push(pts[i]); if(pts[i][2] && i < pts.length - 1){ out.push(...(out.length ? crOpen(run).slice(1) : crOpen(run))); run = [pts[i]]; } }
    out.push(...(out.length ? crOpen(run).slice(1) : crOpen(run)));
    return resample(out);
  }
  const ci = pts.findIndex(p => p[2]);
  if(ci >= 0){ const r = pts.slice(ci).concat(pts.slice(0, ci)); r.push(r[0]); return smooth(r, false); }
  const n = pts.length, out = [];
  for(let i = 0; i < n; i++){ const s = crSeg(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n], 80); out.push(...(i ? s.slice(1) : s)); }
  return resample(out);
}
export const poly = (pts, closed) => resample(closed ? [...pts, pts[0]] : pts);
export function arc(cx, cy, r, a0, a1, ry, rot = 0){
  const n = Math.max(64, Math.ceil(Math.abs(a1 - a0) * Math.max(r, ry || r) / .002)), out = [], c = Math.cos(rot), s = Math.sin(rot);
  for(let k = 0; k <= n; k++){ const a = a0 + (a1 - a0) * k / n, x = Math.cos(a) * r, y = Math.sin(a) * (ry === undefined ? r : ry); out.push([cx + x * c - y * s, cy + x * s + y * c]); }
  return resample(out);
}
export const circle = (cx, cy, r) => arc(cx, cy, r, 0, TAU);
export const ellipse = (cx, cy, rx, ry, rot = 0) => arc(cx, cy, rx, 0, TAU, ry, rot);
export function spiral(cx, cy, r0, r1, a0, turns, pw = 1){
  const n = Math.max(64, Math.ceil(Math.abs(turns) * TAU * Math.max(r0, r1) / .002)), out = [];
  for(let k = 0; k <= n; k++){ const f = k / n, a = a0 + turns * TAU * f, r = r0 + (r1 - r0) * Math.pow(f, pw); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return resample(out);
}
export function at(pl, t){
  const L = plen(pl) * Math.min(1, Math.max(0, t));
  let acc = 0;
  for(let i = 1; i < pl.length; i++){
    const a = pl[i - 1], b = pl[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if(acc + l >= L || i === pl.length - 1){ const f = l > 0 ? Math.min(1, (L - acc) / l) : 0; return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: [(b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)] }; }
    acc += l;
  }
  return { p: pl[0], t: [1, 0] };
}
export function offset(pl, d){
  const out = pl.map((p, i) => {
    const a = pl[Math.max(0, i - 2)], b = pl[Math.min(pl.length - 1, i + 2)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    return [p[0] - ty * d, p[1] + tx * d];
  });
  return resample(out);
}
export function trim(pl, t0, t1){
  const L = plen(pl), out = [at(pl, t0).p]; let acc = 0;
  for(let i = 1; i < pl.length; i++){ acc += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); const f = acc / L; if(f > t0 && f < t1) out.push(pl[i]); }
  out.push(at(pl, t1).p);
  return resample(out);
}
export const xf = (pl, f) => pl.map(p => f(p[0], p[1]));
export const mv = (pl, dx, dy) => xf(pl, (x, y) => [x + dx, y + dy]);
export const sc = (pl, s, sy, cx = 0, cy = 0) => xf(pl, (x, y) => [cx + (x - cx) * s, cy + (y - cy) * (sy === undefined ? s : sy)]);
export const rot = (pl, a, cx = 0, cy = 0) => { const c = Math.cos(a), s = Math.sin(a); return xf(pl, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
export const mx = pl => pl.map(p => [-p[0], p[1]]);
export const rev = pl => pl.slice().reverse();
// right half from (0, top) to (0, bottom) -> closed symmetric loop
export const sym = half => resample([...half, ...rev(mx(half)).slice(1)]);
export function curlEnd(pl, r, turns, dir){
  const e = pl[pl.length - 1], q = pl[Math.max(0, pl.length - 4)];
  let tx = e[0] - q[0], ty = e[1] - q[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  const nx = -ty * dir, ny = tx * dir, cx = e[0] + nx * r, cy = e[1] + ny * r;
  return spiral(cx, cy, r, r * .2, Math.atan2(e[1] - cy, e[0] - cx), turns * dir, .85);
}
// closed outline around a centreline; w(t) half-width function or number; caps round unless width 0
export function tube(c, w0, w1, caps = true){
  const W = typeof w0 === 'function' ? w0 : (t => w0 + ((w1 === undefined ? w0 : w1) - w0) * t);
  const n = c.length, L = [], R = [];
  for(let i = 0; i < n; i++){
    const a = c[Math.max(0, i - 2)], b = c[Math.min(n - 1, i + 2)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = W(i / (n - 1)); L.push([c[i][0] - ty * w, c[i][1] + tx * w]); R.push([c[i][0] + ty * w, c[i][1] - tx * w]);
  }
  const ang = (i, j) => Math.atan2(c[j][1] - c[i][1], c[j][0] - c[i][0]);
  const te = ang(n - 4, n - 1), ts = ang(0, 3), we = W(1), ws = W(0);
  const out = [...L];
  if(caps && we > 1e-4) out.push(...arc(c[n - 1][0], c[n - 1][1], we, te + Math.PI / 2, te - Math.PI / 2));
  out.push(...rev(R));
  if(caps && ws > 1e-4) out.push(...arc(c[0][0], c[0][1], ws, ts - Math.PI / 2, ts - Math.PI * 1.5));
  out.push(L[0]);
  return resample(out);
}
export const leaf = (rib, w, pw = .8) => tube(rib, t => w * Math.pow(Math.sin(Math.PI * t), pw), 0, false);
export function sparkle(cx, cy, r, k = .14){
  const q = r * k;
  return P1(`M ${cx} ${cy + r} Q ${cx + q} ${cy + q} ${cx + r} ${cy} Q ${cx + q} ${cy - q} ${cx} ${cy - r} Q ${cx - q} ${cy - q} ${cx - r} ${cy} Q ${cx - q} ${cy + q} ${cx} ${cy + r}`);
}
export const rrect = (cx, cy, w, h, r) => {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  return resample([...arc(x1 - r, y1 - r, r, 0, Math.PI / 2), ...arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI), ...arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5), ...arc(x1 - r, y0 + r, r, -Math.PI / 2, 0), [x1, y1 - r]]);
};
export const seq = (n, f) => { const o = []; for(let i = 0; i < n; i++) o.push(f(i, n)); return o; };
// horizontal chord across a closed contour at height y, sagging by `sag`
export function xsAt(pl, y){
  const xs = [];
  for(let i = 1; i < pl.length; i++){ const a = pl[i - 1], b = pl[i]; if((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
  return xs.sort((p, q) => p - q);
}
export function band(pl, y, sag, inset = 0){ const xs = xsAt(pl, y); const x0 = xs[0] + inset, x1 = xs[xs.length - 1] - inset; return P1(`M ${x0} ${y} Q ${(x0 + x1) / 2} ${y - sag * 2} ${x1} ${y}`); }
// ---------------------------------------------------------------- hidden lines
export function inPoly(p, P){
  let c = false;
  for(let i = 0, j = P.length - 1; i < P.length; j = i++){
    const a = P[i], b = P[j];
    if((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function distPoly(p, P){
  let m = 1e9;
  for(let i = 1; i < P.length; i++){
    const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-12;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    m = Math.min(m, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
  }
  return m;
}
// remove the parts of a polyline for which kill(p) is true; returns list of polylines
export function cut(pl, kill, minLen = .015){
  const out = []; let run = [];
  pl = resample(pl, .003);
  for(const p of pl){ if(kill(p)){ if(run.length > 1) out.push(run); run = []; } else run.push(p); }
  if(run.length > 1) out.push(run);
  return out.filter(r => plen(r) > minLen).map(r => resample(r));
}
export const near = (pls, gap) => p => pls.some(P => distPoly(p, P) < gap);
export const behind = (polys, gap = .018) => p => polys.some(P => inPoly(p, P) || (gap > 0 && distPoly(p, P) < gap));
// items: [[tier, pl], ...] -> hide parts covered by polys
export const hideItems = (items, polys, gap = .018) => items.flatMap(([t, pl, p]) => cut(pl, behind(polys, gap)).map(q => p === undefined ? [t, q] : [t, q, p]));
// groups back -> front: {o: outline (closed) or null, items: [[tier, pl]]}; outline itself is drawn as tier g.t (default 0)
export function layers(groups, gap = .018){
  const res = [];
  groups.forEach((g, i) => {
    const front = groups.slice(i + 1).filter(h => h.o).map(h => h.o);
    let its = (g.o ? [[g.t === undefined ? 0 : g.t, g.o]] : []).concat(g.items || []);
    if(g.p) its = its.map(([t, pl, p]) => [t, pl, p || g.p]);
    res.push(...(front.length ? hideItems(its, front, gap) : its));
  });
  return res;
}
// outline of overlapping closed shapes (no gap)
export const union = (shapes, tier = 0, gap = 0) => shapes.flatMap((s, i) => cut(s, behind(shapes.filter((_, j) => j !== i), gap)).map(q => [tier, q]));
// list-building helper
export function B(){
  const items = []; let cur;
  const nAuto = {}; const lab = () => { if(!cur || !cur.endsWith('*')) return cur; const k = cur.slice(0, -1); nAuto[k] = (nAuto[k] || 0) + 1; return k + (nAuto[k] - 1); };   // 'star*' -> star0, star1, ... (one part per stroke)
  const add = (t, ...xs) => { xs.forEach(x => { if(!x || !x.length) return; if(typeof x[0][0] === 'number'){ const l = lab(); items.push(l ? [t, x, l] : [t, x]); } else x.forEach(y => add(t, y)); }); return add; };
  add.items = items; items.rigs = {};
  add.rig = (name, spec) => { items.rigs[name] = spec; return add; };   // rig part with computed pivot
  add.part = n => { cur = n; return add; };          // subsequent strokes belong to rig part n
  add.it = its => { its.forEach(([t, pl, p]) => { const l = p || lab(); items.push(l ? [t, pl, l] : [t, pl]); }); return add; };
  return add;
}
