// node gen.mjs  -> d:\aeiou\assets\drawings\claude\set_b.json
// Encoding: aeiou-strokes-1 + "tiers": per-stroke tier (0 bold outer contour, 1 feature lines, 2 fine detail), same order as strokes.
// Points are curvature-adaptive (Douglas-Peucker on dense samples, tolerance TOL, max segment MAXSEG) instead of
// strictly even spacing, so curves stay smooth on screen within the segment budget; s = arc length over the whole drawing.
import { writeFileSync } from 'node:fs';
import { DRAWINGS } from './drawings.mjs';
import './part2.mjs';
import './part3.mjs';
import './part4.mjs';
import { RIGS } from './rigs.mjs';
const TOL = .0016, MAXSEG = .09, BUDGET = 760;
function rdp(pts, tol){
  if(pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while(st.length){
    const [i0, i1] = st.pop(); const a = pts[i0], b = pts[i1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    let m = -1, mi = -1;
    for(let i = i0 + 1; i < i1; i++){
      const p = pts[i]; const d = l < 1e-9 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l;
      if(d > m){ m = d; mi = i; }
    }
    if(m > tol){ keep[mi] = 1; st.push([i0, mi], [mi, i1]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function densify(pts){
  const out = [pts[0]];
  for(let i = 1; i < pts.length; i++){ const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / MAXSEG);
    for(let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  return out;
}
export function build(def){
  const raw = def.f(), inl = raw.rigs || {};
  let items = raw.filter(([, pl]) => pl && pl.length > 1);
  const rig = def.rig || RIGS[def.name] ? { idle: (def.rig || RIGS[def.name] || {}).idle, parts: Object.assign({}, (def.rig || {}).parts, (RIGS[def.name] || {}).parts, inl) } : (Object.keys(inl).length ? { parts: inl } : null);
  items = items.map((it, i) => [it[0], it[1], i, it[2]]).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const labels = items.map(it => it[3]);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  items.forEach(([, pl]) => pl.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = 1.86 / Math.max(x1 - x0, y1 - y0);
  const norm = items.map(([t, pl]) => [t, pl.map(([x, y]) => [(x - cx) * s, (y - cy) * s])]);
  let tol = TOL, out;
  for(let it = 0; it < 8; it++){
    out = norm.map(([t, pl]) => [t, densify(rdp(pl, tol))]);
    const segs = out.reduce((a, [, pl]) => a + pl.length - 1, 0);
    if(segs <= BUDGET) break; tol *= 1.3;
  }
  let L = 0; const lens = out.map(([, pl]) => { let l = 0; for(let i = 1; i < pl.length; i++) l += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); L += l; return l; });
  let acc = 0;
  const strokes = out.map(([, pl], k) => { const a = []; let l = 0;
    pl.forEach((p, i) => { if(i) l += Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]); a.push(+p[0].toFixed(4), +p[1].toFixed(4), +((acc + l) / L).toFixed(5)); });
    acc += lens[k]; return a; });
  const segs = out.reduce((a, [, pl]) => a + pl.length - 1, 0);
  const r = { id: 'c:' + def.name, name: def.name, src: 'claude', tags: def.tags, tiers: out.map(([t]) => t), len: +L.toFixed(4), segs, strokes, _tol: tol };
  if(rig) Object.assign(r, rigOut(def, rig, items, labels, cx, cy, s));
  const tagged = new Set(labels.filter(Boolean)), rigged = new Set((r.parts || []).flatMap(p => p.strokes));
  labels.forEach((l, k) => { if(l && !rigged.has(k)) console.log('  ?? stroke labelled but not rigged:', def.name, l); });
  return r;
}
// ---------------------------------------------------------------- rig export
// def.rig = { idle: [anim], parts: { name: { pivot: [x, y] (authoring units; for split parts = the +x side), anim: [anim], split: true, lrPhase } } }
// split parts become name-r / name-l (by stroke centroid x), mirrored pivots, rotation amps negated on the left, linked by "mirror".
const ROT = new Set(['flap', 'sway', 'spin']), LEN = new Set(['bob', 'orbit', 'wave']);
const r4 = v => +(+v).toFixed(4);
function animOut(an, s, flip, dph){
  return an.map(a => { const o = Object.assign({}, a); o.amp = r4((LEN.has(a.type) ? a.amp * s : a.amp) * (flip && ROT.has(a.type) ? -1 : 1));
    if(dph) o.phase = r4(((a.phase || 0) + dph) % 1); if(o.phase === undefined) o.phase = 0; if(flip && o.axis) o.axis = [-o.axis[0], o.axis[1]]; return o; });
}
function rigOut(def, rig, items, labels, cx, cy, s){
  const P = ([x, y]) => [r4((x - cx) * s), r4((y - cy) * s)], parts = [];
  const cxOf = k => { const pl = items[k][1]; return pl.reduce((a, p) => a + p[0], 0) / pl.length; };
  const bbc = idx => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; idx.forEach(k => items[k][1].forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })); return [(x0 + x1) / 2, (y0 + y1) / 2]; };
  const entries = [];
  for(const [name, d] of Object.entries(rig.parts)){
    if(!name.endsWith('*')){ entries.push([name, d]); continue; }
    const pre = name.slice(0, -1), found = [...new Set(labels.filter(l => l && l.startsWith(pre) && /^\d+$/.test(l.slice(pre.length))))].sort((p, q) => +p.slice(pre.length) - +q.slice(pre.length));
    found.forEach(l => { const i = +l.slice(pre.length); entries.push([l, Object.assign({}, d, { anim: d.anim.map(a => Object.assign({}, a, { phase: ((a.phase || 0) + i * (d.stagger || 0)) % 1 })) })]); });
  }
  for(const [name, d0] of entries){
    const idx = labels.map((l, k) => l === name ? k : -1).filter(k => k >= 0);
    const d = d0.pivot === 'auto' || !d0.pivot ? Object.assign({}, d0, { pivot: idx.length ? bbc(idx) : [0, 0] }) : d0;
    if(!idx.length){ console.log('  !! part without strokes:', def.name, name); continue; }
    if(d.split){
      const R = idx.filter(k => cxOf(k) >= 0), Lf = idx.filter(k => cxOf(k) < 0);
      const pr = d.parent ? (rig.parts[d.parent] && rig.parts[d.parent].split ? side => d.parent + side : () => d.parent) : null;
      parts.push(Object.assign({ name: name + '-r', strokes: R, pivot: P(d.pivot), mirror: name + '-l', anim: animOut(d.anim, s, false, 0) }, pr ? { parent: pr('-r') } : {}));
      parts.push(Object.assign({ name: name + '-l', strokes: Lf, pivot: P([-d.pivot[0], d.pivot[1]]), mirror: name + '-r', anim: animOut(d.anim, s, true, d.lrPhase || 0) }, pr ? { parent: pr('-l') } : {}));
    } else parts.push(Object.assign({ name, strokes: idx, pivot: P(d.pivot), anim: animOut(d.anim, s, false, 0) }, d.parent ? { parent: d.parent } : {}));
  }
  const o = { parts };
  if(rig.idle) o.idle = animOut(rig.idle, s, false, 0);
  o.parts.sort((p, q) => (p.parent ? 1 : 0) - (q.parent ? 1 : 0));
  return o;
}
const drawings = [];
for(const d of DRAWINGS){
  if(/[^a-z0-9-]/.test(d.name) || /(^|-)[a-z0-9](-|$)/.test(d.name)) throw new Error('bad name ' + d.name);
  const t = Date.now(); const r = build(d);
  console.log(d.name.padEnd(22), 'segs', String(r.segs).padStart(4), 'strokes', String(r.strokes.length).padStart(3), 'tol', r._tol.toFixed(4), (Date.now() - t) + 'ms');
  delete r._tol; drawings.push(r);
}
writeFileSync(new URL('../../assets/drawings/claude/set_b.json', import.meta.url), JSON.stringify({ version: 1, format: 'aeiou-strokes-1', count: drawings.length, drawings }));
console.log('wrote', drawings.length);
