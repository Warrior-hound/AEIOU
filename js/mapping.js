// aeiou visualizer - PROJECTION MAPPING
// Shapes (polygon / quad / frame-with-hole / mask) per output, analytic anti-aliased masks,
// HeavyM-style fills + border/line effects driven by a beat-locked sequencer, corner-pin warp
// per output, editor (M), test card, JSON save/load, live sync to every window.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
// shape-aware effects (js/shapeclass.js, js/shapefx.js, js/shapefx_lib.js): use them if index.html already
// loads them, otherwise inject them here (ordered). Everything feature-detects: without them the classic mapping runs.
(function loadShapeFx(){
  if(typeof document === 'undefined') return;
  const cur = document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/mapping\.js(\?.*)?$/, '') : 'js/';
  const need = [];
  if(!A.SHAPECLASS) need.push('shapeclass.js');
  if(!A.SHAPEFX){ need.push('shapefx.js'); need.push('shapefx_lib.js'); need.push('shapefx_lib2.js'); need.push('shapefx_lib3.js'); }
  need.forEach(f => { const sc = document.createElement('script'); sc.src = cur + f; sc.async = false; document.head.appendChild(sc); });
})();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const wpick = (obj) => { let s = 0; for(const k in obj) s += obj[k]; let r = Math.random() * s; for(const k in obj){ r -= obj[k]; if(r <= 0) return k; } return Object.keys(obj)[0]; };
const hash = x => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const MAXV = 48;
// Mapped shapes use crisp 1-2 colour palettes: white + one accent (cosine palette oscillating accent <-> near-white)
function duo(name, acc, hiMix, acc2){
  const hi = acc2 || acc.map(v => v + (1 - v) * (hiMix === undefined ? .3 : Math.min(hiMix, .3)));   /* neon: highlights stay coloured */
  return { name, p: [acc.map((v, i) => (v + hi[i]) / 2), acc.map((v, i) => (hi[i] - v) / 2), [1, 1, 1], [.5, .5, .5]] };
}
// (ROOM derived in normalize)
const DUO = [duo('CYAN', [0, .8, 1]), duo('MAGENTA', [1, 0, .7]), duo('RED', [1, .04, .03], .55), duo('AMBER', [1, .5, 0], .6),
  duo('UV', [.5, .08, 1]), duo('LIME', [.55, 1, 0], .6), duo('WHITE', [.9, .92, 1], 1, [1, 1, 1]), duo('ICE', [.1, .35, 1]),
  duo('MAGENTA+CYAN', [1, 0, .7], 0, [0, .85, 1]), duo('RED+AMBER', [1, .02, .05], 0, [1, .6, 0])];

// ------------------------------------------------------------------ catalogue
const FILLS = ['none', 'generator', 'solid', 'gradient', 'radial', 'inside', 'outside', 'corner', 'stripes', 'hypnotic', 'mosaic', 'swipe', 'glow', 'show'];
const BORDERS = ['none', 'glow', 'chase', 'march', 'electric', 'half', 'quarter', 'boomerang', 'yoyo', 'corners', 'blink'];
const PATTERNS = ['chase', 'pingpong', 'random', 'wave', 'alternate', 'kicksnare', 'all', 'build', 'breathe', 'hits'];
const TAGS = ['trim', 'door', 'doorframe', 'window', 'pane', 'table', 'shelf', 'pillar', 'round', 'wall', 'floor', 'other'];
const BORDER_TAGS = { trim: 1, door: 0, window: 1 };

// ------------------------------------------------------------------ homography helpers
function sq2quad(q){
  const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if(Math.abs(sx) > 1e-12 || Math.abs(sy) > 1e-12){
    const den = dx1 * dy2 - dx2 * dy1;
    if(Math.abs(den) > 1e-12){ g = (sx * dy2 - dx2 * sy) / den; h = (dx1 * sy - sx * dy1) / den; }
  }
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
function inv3(m){
  const [a, b, c, d, e, f, g, h, i] = m;
  const A0 = e * i - f * h, B0 = -(d * i - f * g), C0 = d * h - e * g;
  const det = a * A0 + b * B0 + c * C0;
  if(Math.abs(det) < 1e-14) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const k = 1 / det;
  return [A0 * k, -(b * i - c * h) * k, (b * f - c * e) * k, B0 * k, (a * i - c * g) * k, -(a * f - c * d) * k, C0 * k, -(a * h - b * g) * k, (a * e - b * d) * k];
}
function apply(m, x, y){ const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; }
const colMajor = m => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
const IDW = () => [[0, 0], [1, 0], [1, 1], [0, 1]];
const isIdentityWarp = w => w.every((p, i) => Math.abs(p[0] - IDW()[i][0]) < 1e-4 && Math.abs(p[1] - IDW()[i][1]) < 1e-4);

// ------------------------------------------------------------------ data model
const STUDIO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('studio');
const LS = () => STUDIO && A.SIM_MODE ? 'aeiou-mapping-studio' : A.SIM_MODE ? 'aeiou-mapping-sim' : 'aeiou-mapping';
let M = blank();
// ROOM MODEL (metres): walls meeting at a corner, which wall rectangle each output covers, viewer sweet spot.
// 'params' is editable; derived corners/perimeter are computed. The simulator supplies exact corners (fixed).
function defaultRoomParams(){ return { wA: 6, wB: 5, h: 3, angle: 90, viewer: null, out: [{ wall: 0, u0: 0, u1: 6, v0: 0, v1: 3 }, { wall: 1, u0: 0, u1: 5, v0: 0, v1: 3 }] }; }
function deriveRoom(r){
  r = r || {};
  const p = Object.assign(defaultRoomParams(), r.params || {});
  const a = p.angle * Math.PI / 180, dA = [1, 0, 0], dB = [Math.cos(a), 0, Math.sin(a)];
  const at = (d, u, y) => [d[0] * u, y, d[2] * u];
  const outs = r.fixed && r.outputs ? r.outputs : p.out.map(o => {
    const d = o.wall === 1 ? dB : dA;
    return o.wall === 1 ? { wall: 1, corners: [at(d, o.u1, o.v1), at(d, o.u0, o.v1), at(d, o.u0, o.v0), at(d, o.u1, o.v0)] }
                        : { wall: 0, corners: [at(d, o.u0, o.v1), at(d, o.u1, o.v1), at(d, o.u1, o.v0), at(d, o.u0, o.v0)] };
  });
  const walls = [{ origin: [0, 0, 0], u: dA, sOff: p.wB, sDir: 1 }, { origin: [0, 0, 0], u: dB, sOff: p.wB, sDir: -1 }];
  const ends = [[0, 0, 0], at(dA, p.wA, p.h), at(dB, p.wB, p.h)];
  const rmin = [0, 1, 2].map(i => Math.min(...ends.map(e => e[i]))), rmax = [0, 1, 2].map(i => Math.max(...ends.map(e => e[i])));
  rmax[1] = p.h; rmin[1] = 0;
  return { params: p, fixed: !!r.fixed, outputs: outs, walls, perim: p.wA + p.wB, corner: [0, p.h * .5, 0],
           viewer: p.viewer || [(rmin[0] + rmax[0]) / 2, 1.6, (rmin[2] + rmax[2]) / 2], rmin, rmax };
}
let ROOM = deriveRoom(null);
function contentToWorld(out, cx, cy){
  const o = ROOM.outputs[out]; if(!o) return null;
  const c = o.corners, l = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return l(l(c[0], c[1], cx), l(c[3], c[2], cx), cy);
}
function worldS(out, P){
  const o = ROOM.outputs[out]; if(!o || !P) return null;
  const w = ROOM.walls[o.wall] || ROOM.walls[0];
  return w.sOff + w.sDir * ((P[0] - w.origin[0]) * w.u[0] + (P[1] - w.origin[1]) * w.u[1] + (P[2] - w.origin[2]) * w.u[2]);
}
function blank(){ return { version: 1, split: 2, wall: 'auto', wallDim: 0.3, outputs: [{ warp: IDW(), shapes: [] }, { warp: IDW(), shapes: [] }] }; }
let uid = 1;
const newId = () => 's' + Date.now().toString(36) + (uid++);
function normalize(m){
  const b = blank();
  m = Object.assign(b, m || {});
  while(m.outputs.length < 2) m.outputs.push({ warp: IDW(), shapes: [] });
  ROOM = deriveRoom(m.room);
  m.outputs.forEach(o => { o.warp = o.warp && o.warp.length === 4 ? o.warp : IDW(); o.shapes = (o.shapes || []).filter(s => s.pts && s.pts.length >= 3); o.shapes.forEach(fixShape); });
  if(!m.surfDefault){ m.outputs.forEach(o => wallsPlayShow(o.shapes)); m.surfDefault = 1; }   // once per layout: the walls play the show
  return m;
}
// DEFAULT (user, 2026-11-19): mapped WALLS / CEILING play the main show itself (room surfaces: perspective-corrected, every normal
// transition). Every 4-corner shape that shows patterns / effects becomes a show surface; roles from where it sits on the projector
// picture: the topmost = ceiling (when there are 3+), the biggest other = main wall, the rest = side. Roles already set are kept.
function wallsPlayShow(shapes){
  const sh = shapes.filter(s => s.pts.length === 4 && s.type !== 'frame' && !s.mask && s.content !== 'black' && s.content !== 'drawing' && (s.fill === 'auto' || s.fill === 'show'));
  if(!sh.length) return;
  sh.forEach(s => { s.fill = 'show'; s.content = 'surface'; });
  const free = sh.filter(s => !s.surf), cy = s => s.pts.reduce((a, p) => a + p[1], 0) / 4;
  const area = s => Math.abs(s.pts.reduce((a, p, i) => { const q = s.pts[(i + 1) % 4]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const top = sh.length >= 3 ? sh.slice().sort((a, b) => cy(a) - cy(b))[0] : null;
  if(top && !top.surf) top.surf = 'ceiling';
  free.filter(s => s !== top).sort((a, b) => area(b) - area(a)).forEach(s => { s.surf = sh.some(x => x.surf === 'main') ? 'side' : 'main'; });
}
function fixShape(s){
  s.id = s.id || newId(); s.name = s.name || 'shape'; s.tag = s.tag || 'other'; s.group = s.group || 'default';
  s.type = s.type || (s.hole && s.hole.length >= 3 ? 'frame' : s.pts.length === 4 ? 'quad' : 'poly');
  s.fill = s.fill || 'auto'; s.border = s.border || 'auto'; s.role = s.role || 'auto';
  if(s.opaque === undefined) s.opaque = true;
  if(!s.center){ const c = centroid(s.pts); s.center = c; }
  s.pts = s.pts.slice(0, MAXV); if(s.hole) s.hole = s.hole.slice(0, MAXV);
  return s;
}
function centroid(p){ let x = 0, y = 0; p.forEach(q => { x += q[0]; y += q[1]; }); return [x / p.length, y / p.length]; }
function roleOf(s){
  if(s.role !== 'auto') return s.role;
  if(s.mask || s.content === 'black') return 'mask';
  if(s.type === 'frame' || BORDER_TAGS[s.tag]) return 'border';
  return 'fill';
}

let ctx = null, bc = null, rev = 0;
function load(){
  try { const j = localStorage.getItem(LS()); if(j){ M = normalize(JSON.parse(j)); return true; } } catch(e){}
  return false;
}
let saveT = 0;
function changed(noBroadcast){
  rev++;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(LS(), JSON.stringify(M)); } catch(e){}
    if(!noBroadcast && bc) try { bc.postMessage({ type: 'mapping', rev, data: M, sim: !!A.SIM_MODE }); } catch(e){}
  }, 60);
}
const undo = [];
function snapshot(){ undo.push(JSON.stringify(M)); if(undo.length > 60) undo.shift(); M.userEdited = true; }

// ------------------------------------------------------------------ geometry cache (px space per region)
function derive(s, RW, RH){
  const key = rev + ':' + RW + 'x' + RH;
  if(s._k === key) return s._d;
  const toPx = p => [p[0] * RW, (1 - p[1]) * RH];
  const pts = s.pts.map(toPx), hole = s.hole && s.hole.length >= 3 ? s.hole.map(toPx) : [];
  const all = pts.concat(hole);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  pts.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
  const per = poly => { let L = 0; for(let i = 0; i < poly.length; i++){ const a = poly[i], b = poly[(i + 1) % poly.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; };
  const inside = (poly, x, y) => { let c = false; for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){ const a = poly[i], b = poly[j]; if((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const edist = (poly, x, y) => { let d = 1e9; for(let i = 0; i < poly.length; i++){ const a = poly[i], b = poly[(i + 1) % poly.length]; const bx = b[0] - a[0], by = b[1] - a[1]; const h = clamp(((x - a[0]) * bx + (y - a[1]) * by) / Math.max(bx * bx + by * by, 1e-6), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - bx * h, y - a[1] - by * h)); } return d; };
  let inset = 1;
  for(let i = 0; i <= 20; i++) for(let j = 0; j <= 20; j++){
    const x = x0 + (x1 - x0) * i / 20, y = y0 + (y1 - y0) * j / 20;
    if(inside(pts, x, y) && !(hole.length && inside(hole, x, y))){
      inset = Math.max(inset, Math.min(edist(pts, x, y), hole.length ? edist(hole, x, y) : 1e9));
    }
  }
  const P = new Float32Array(MAXV * 2), Hh = new Float32Array(MAXV * 2);
  pts.forEach((p, i) => { P[i * 2] = p[0]; P[i * 2 + 1] = p[1]; });
  hole.forEach((p, i) => { Hh[i * 2] = p[0]; Hh[i * 2 + 1] = p[1]; });
  let uvMode = 0, qinv = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  if(s.type === 'frame' && hole.length) uvMode = 2;
  else if(pts.length === 4){ uvMode = 1; qinv = inv3(sq2quad([pts[3], pts[2], pts[1], pts[0]])); }
  // pole of inaccessibility (deepest interior point): coarse grid + 2 refinement passes; the shape-FX centre for polygons
  const depth = (x, y) => (inside(pts, x, y) && !(hole.length && inside(hole, x, y))) ? Math.min(edist(pts, x, y), hole.length ? edist(hole, x, y) : 1e9) : -1;
  let pole = [(x0 + x1) / 2, (y0 + y1) / 2], pd = depth(pole[0], pole[1]);
  for(let i = 0; i <= 20; i++) for(let j = 0; j <= 20; j++){ const x = x0 + (x1 - x0) * i / 20, y = y0 + (y1 - y0) * j / 20, dd = depth(x, y); if(dd > pd){ pd = dd; pole = [x, y]; } }
  for(let k = 0, st = Math.max(x1 - x0, y1 - y0) / 20; k < 2; k++, st /= 5){
    const c0 = pole.slice();
    for(let i = -5; i <= 5; i++) for(let j = -5; j <= 5; j++){ const x = c0[0] + i * st / 5, y = c0[1] + j * st / 5, dd = depth(x, y); if(dd > pd){ pd = dd; pole = [x, y]; } }
  }
  inset = Math.max(inset, pd, 1);
  const quad = pts.length === 4;
  const qinvQ = quad ? colMajor(uvMode === 1 ? qinv : inv3(sq2quad([pts[3], pts[2], pts[1], pts[0]]))) : colMajor([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const side = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const cpx = quad ? Math.max(1, Math.min((side(pts[0], pts[1]) + side(pts[3], pts[2])) / 2, (side(pts[0], pts[3]) + side(pts[1], pts[2])) / 2) / 2) : Math.max(1, pd);
  // 32 equally spaced points along the outline (px): particles, shatter pieces, links
  const samp = new Float32Array(64);
  { const L = per(pts); let acc = 0, k = 0;
    for(let i = 0; i < pts.length && k < 32; i++){
      const a = pts[i], b = pts[(i + 1) % pts.length], sl = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while(k < 32 && (k / 32) * L <= acc + sl + 1e-6){ const f = sl > 0 ? ((k / 32) * L - acc) / sl : 0; samp[k * 2] = a[0] + (b[0] - a[0]) * f; samp[k * 2 + 1] = a[1] + (b[1] - a[1]) * f; k++; }
      acc += sl;
    }
    for(; k < 32; k++){ samp[k * 2] = pts[0][0]; samp[k * 2 + 1] = pts[0][1]; } }
  s._d = { P, H: Hh, n: pts.length, nh: hole.length, bbox: [x0, y0, x1, y1], perim: per(pts), hperim: hole.length ? per(hole) : 1, samp,
    inset, frameW: hole.length ? inset * 2 : inset, center: toPx(s.center), uvMode, qinv: colMajor(qinv), area: (x1 - x0) * (y1 - y0),
    pole, quad, qinvQ, cpx };
  s._k = key;
  return s._d;
}

// ------------------------------------------------------------------ shaders
const SHAPE_FS = `#version 300 es
precision highp float;
uniform vec2 u_pts[${MAXV}];
uniform int u_n;
uniform vec2 u_hole[${MAXV}];
uniform int u_nh;
uniform vec2 u_center;
uniform vec4 u_bbox;
uniform float u_perim;
uniform float u_hperim;
uniform float u_inset;
uniform float u_frameW;
uniform int u_uvMode;
uniform mat3 u_qinv;
uniform vec2 u_origin;     // region origin in target px
uniform float u_tw;        // total target width (global swipe)
uniform float u_th;
uniform int u_fill;
uniform int u_fillSrc;
uniform sampler2D u_fill0;
uniform sampler2D u_fill1;
uniform sampler2D u_show;   // the main show (room texture)
uniform sampler2D u_sky;    // the ceiling's calm sky layer
uniform vec4 u_view;        // surface uv -> texture: off.xy + uv * scale.zw
uniform vec4 u_clip;
uniform int u_vsrc;
uniform float u_aspect;     // the surface's real width / height
uniform float u_card;
uniform vec4 u_vis;        // the lit part of the surface (uv box)
uniform vec3 u_ccol;
uniform int u_border;
uniform float u_bw;
uniform float u_level;
uniform float u_blevel;
uniform float u_hue;
uniform int u_mask;
uniform float u_opaque;
uniform float u_time;
uniform float u_beat;
uniform float u_beatPos;
uniform float u_kick;
uniform float u_snare;
uniform float u_hat;
uniform float u_sel;
uniform float u_blink;
uniform vec3 u_palA;
uniform vec3 u_palB;
uniform vec3 u_palC;
uniform vec3 u_palD;
out vec4 o;
#define TAU 6.28318530718
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h11(i), h11(i + 1.), f * f * (3. - 2. * f)); }
vec3 pal(float t){ return u_palA + u_palB * cos(TAU * (u_palC * t + u_palD)); }
void poly(vec2 p, bool hole, out float d, out float inside, out float per, out float ei, out float et, out float dv){
  int n = hole ? u_nh : u_n;
  d = 1e9; inside = 0.; per = 0.; ei = 0.; et = 0.; dv = 1e9;
  float acc = 0.;
  for(int i = 0; i < ${MAXV}; i++){
    if(i >= n) break;
    int j = (i + 1 == n) ? 0 : i + 1;
    vec2 a = hole ? u_hole[i] : u_pts[i];
    vec2 b = hole ? u_hole[j] : u_pts[j];
    vec2 pa = p - a, ba = b - a;
    float L = length(ba);
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
    float dd = length(pa - ba * h);
    if(dd < d){ d = dd; per = acc + h * L; ei = float(i); et = h; }
    dv = min(dv, length(pa));
    if((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = 1. - inside;
    acc += L;
  }
}
void main(){
  vec2 p = gl_FragCoord.xy - u_origin;
  float dO, inO, perO, eiO, etO, dvO;
  poly(p, false, dO, inO, perO, eiO, etO, dvO);
  float dH = 1e9, inH = 0., perH = 0., eiH = 0., etH = 0., dvH = 1e9;
  if(u_nh > 2) poly(p, true, dH, inH, perH, eiH, etH, dvH);
  float inside = inO * (1. - inH);
  float e = min(dO, dH);
  float sd = inside > .5 ? -e : e;
  float cov = 1. - smoothstep(-.6, .6, sd);
  bool useH = dH < dO;
  float per = useH ? perH / max(u_hperim, 1.) : perO / max(u_perim, 1.);
  float perPx = useH ? perH : perO;
  float ei = useH ? eiH : eiO;
  float et = useH ? etH : etO;
  float dv = min(dvO, dvH);
  if(u_mask == 1){ o = vec4(0., 0., 0., cov); return; }
  vec2 uv;
  if(u_uvMode == 1){ vec3 q = u_qinv * vec3(p, 1.); uv = q.xy / q.z; }
  else if(u_uvMode == 2) uv = vec2(fract(perO / max(u_perim, 1.)), clamp(dO / max(u_frameW, 1.), 0., 1.));
  else uv = (p - u_bbox.xy) / max(u_bbox.zw - u_bbox.xy, vec2(1.));
  float q = clamp(e / max(u_inset, 1.), 0., 1.);
  float bp = u_beatPos;
  float g = 1. - pow(1. - u_beat, 3.);
  float hue = u_hue;
  vec3 fill = vec3(0.);
  if(u_fill == 1) fill = (u_fillSrc == 0 ? texture(u_fill0, uv) : texture(u_fill1, uv)).rgb;
  else if(u_fill == 2) fill = pal(hue) * (.55 + .45 * u_kick);
  else if(u_fill == 3) fill = pal(hue + uv.x * .6 + bp * .25) * (.6 + .4 * u_kick);
  else if(u_fill == 4) fill = pal(hue + length(p - u_center) / max(u_inset, 1.) * .2 - bp * .5);
  else if(u_fill == 5) fill = pal(hue) * step(1. - q, g);
  else if(u_fill == 6) fill = pal(hue) * step(q, g);
  else if(u_fill == 7) fill = pal(hue) * step(dv / max(u_inset * 2.2, 1.), g);
  else if(u_fill == 8) fill = pal(hue + floor(bp) * .13) * step(.5, fract((uv.x + uv.y) * 5. - bp));
  else if(u_fill == 9) fill = pal(hue + q * .5) * smoothstep(.15, .3, abs(fract(q * 4. - bp) - .5));
  else if(u_fill == 10){ vec2 c = floor(uv * 6.); fill = pal(h21(c + floor(bp))) * step(.45, h21(c * 1.7 + floor(bp))); }
  else if(u_fill == 11){ float gx = (gl_FragCoord.x) / u_tw; float s = fract(bp * .25); float dd = abs(gx - s); dd = min(dd, 1. - dd); fill = pal(hue + gx) * (exp(-dd * 18.) * 1.4 + .04); }
  else if(u_fill == 12) fill = pal(hue) * exp(-length(p - u_center) / max(u_inset, 1.) * 1.3) * (.6 + .9 * u_kick) * 1.4;
  else if(u_fill == 13){
    vec2 t = clamp(u_view.xy + uv * u_view.zw, u_clip.xy, u_clip.zw);
    if(u_vsrc == 2) t = gl_FragCoord.xy / vec2(u_tw, u_th);       // ONE PICTURE: continuous across all surfaces (true from the projector's eye)
    fill = u_vsrc == 1 ? texture(u_sky, t).rgb : texture(u_show, t).rgb;
    if(u_card > .5){   // alignment card: squares + a circle in REAL surface units (round circles = correct corners + aspect)
      vec2 c = vec2((uv.x - .5 * (u_vis.x + u_vis.z)) * u_aspect, uv.y - .5 * (u_vis.y + u_vis.w)) / max(u_vis.w - u_vis.y, .05) * 7.;   // centred on the lit part
      vec2 gq = abs(fract(c + .5) - .5) / max(fwidth(c), vec2(1e-4));
      float r = length(c), rr = abs(r - 3.) / max(fwidth(r), 1e-4);
      fill = u_ccol * (1. - clamp(min(gq.x, gq.y) - .5, 0., 1.)) * .7 + vec3(1.) * (1. - clamp(rr - 1., 0., 1.));
    }
  }
  fill *= u_level;
  float bw = u_bw * (1. + .9 * u_kick);
  float line = 1. - smoothstep(bw * .5, bw * .5 + 1., e);
  float glow = exp(-e / (bw * 1.2)) * .3;
  float b = 0.;
  if(u_border == 1) b = line + glow;
  else if(u_border == 2){ float k = fract(bp * .5 - per * 2.); b = (line + glow) * (exp(-k * 5.) * 1.3 + .04); }
  else if(u_border == 3) b = line * step(.5, fract(perPx / (bw * 10.) - u_time * 2.)) + glow * .25;
  else if(u_border == 4){
    float jit = (n1(per * 70. + u_time * 22.) - .5) * bw * 5. * (.4 + u_kick + u_snare);
    float e2 = abs(sd - jit);
    b = (1. - smoothstep(bw * .25, bw * .25 + 1., e2)) * 1.5 + exp(-e2 / bw) * .45;
    b *= .55 + .45 * h11(floor(u_time * 30.) + ei);
  }
  else if(u_border == 5) b = (line + glow) * step(.5, mod(ei + floor(bp), 2.));
  else if(u_border == 6) b = (line + glow) * step(abs(mod(ei - floor(bp), 4.)), .5);
  else if(u_border == 7){ float tri = abs(fract(bp * .5) * 2. - 1.); b = (line + glow) * (exp(-abs(et - tri) * 7.) + .03); }
  else if(u_border == 8){ float tri = abs(fract(bp * .5) * 2. - 1.); b = (line + glow) * step(et, tri); }
  else if(u_border == 9) b = (line + glow) * .2 + exp(-dv / (bw * 3.)) * (1. + 2. * u_kick) * 1.4;
  else if(u_border == 10) b = (line + glow) * (u_blink > .5 ? step(u_beat, .12) * 1.6 : exp(-u_beat * 6.) * 1.4);
  b += u_hat * step(.9, h21(vec2(floor(perPx / 6.), floor(u_time * 30.)))) * line * 2.5;
  b += u_snare * line * 1.4;
  vec3 bc = mix(pal(hue + .5 + per * .3), vec3(1.), .2 + .35 * u_kick);
  vec3 col = fill * cov + bc * b * u_blevel;
  col += vec3(.25, .9, .6) * u_sel * (1. - smoothstep(1., 2.5, e)) ;
  o = vec4(col, cov * u_opaque);
}`;

const ROOM_FS = `#version 300 es
precision highp float;
uniform vec3 u_c[4];          // world corners of this output's content rect: TL, TR, BR, BL
uniform vec2 u_origin;
uniform vec2 u_rsize;
uniform int u_mode;           // 0 sweep, 1 orbs, 2 corner rings, 3 anamorphic, 4 swarm
uniform float u_amt;
uniform float u_time;
uniform float u_beat;
uniform float u_beatPos;
uniform float u_kick;
uniform float u_snare;
uniform float u_hat;
uniform float u_bass;
uniform float u_build;
uniform float u_drop;
uniform float u_dir;
uniform float u_seed;
uniform float u_n;
uniform float u_sOff;
uniform float u_sDir;
uniform vec3 u_wo;            // wall origin + along-wall unit vector (perimeter coordinate)
uniform vec3 u_wu;
uniform float u_perim;
uniform vec3 u_viewer;
uniform vec3 u_corner;
uniform vec3 u_rmin;
uniform vec3 u_rmax;
uniform vec3 u_palA;
uniform vec3 u_palB;
uniform vec3 u_palC;
uniform vec3 u_palD;
out vec4 o;
#define TAU 6.28318530718
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec3 pal(float t){ return u_palA + u_palB * cos(TAU * (u_palC * t + u_palD)); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 orbPos(float i, float t){
  vec3 c = (u_rmin + u_rmax) * .5, e = (u_rmax - u_rmin) * .5 * vec3(.8, .6, .8);
  return c + e * vec3(sin(t * (.31 + .07 * i) + i * 2.1), sin(t * (.23 + .05 * i) + i * 1.3), cos(t * (.27 + .06 * i) + i * .7));
}
// closest distance between the ray ro+rd*t (t>0) and segment ab; returns distance, writes ray t
float raySeg(vec3 ro, vec3 rd, vec3 a, vec3 b, out float tr){
  vec3 ba = b - a, w0 = ro - a;
  float B = dot(rd, ba), C = dot(ba, ba), Dd = dot(rd, w0), Ee = dot(ba, w0);
  float den = max(C - B * B, 1e-6);
  float s = clamp((Ee - B * Dd) / den, 0., 1.);
  tr = max(dot(a + ba * s - ro, rd), 0.);
  return length(ro + rd * tr - (a + ba * s));
}
const vec3 IV[12] = vec3[12](vec3(0., 1., 1.618), vec3(0., -1., 1.618), vec3(0., 1., -1.618), vec3(0., -1., -1.618),
  vec3(1., 1.618, 0.), vec3(-1., 1.618, 0.), vec3(1., -1.618, 0.), vec3(-1., -1.618, 0.),
  vec3(1.618, 0., 1.), vec3(-1.618, 0., 1.), vec3(1.618, 0., -1.), vec3(-1.618, 0., -1.));
void main(){
  vec2 uv = (gl_FragCoord.xy - u_origin) / u_rsize;
  uv.y = 1. - uv.y;                                   // y-down content coords
  vec3 P = mix(mix(u_c[0], u_c[1], uv.x), mix(u_c[3], u_c[2], uv.x), uv.y);   // world point on the wall
  vec3 N = normalize(cross(u_c[1] - u_c[0], u_c[3] - u_c[0]));
  vec3 col = vec3(0.);
  float bp = u_beatPos;
  if(u_mode == 0){
    // perimeter sweep: a band of light travelling around the room, one lap per 2 bars, direction flips on phrases
    float s = u_sOff + u_sDir * dot(P - u_wo, u_wu);
    float s0 = fract(bp / 8. * u_dir) * u_perim;
    float ds = mod(s - s0 + u_perim * .5, u_perim) - u_perim * .5;
    float trail = ds * -u_dir;
    float band = exp(-abs(ds) * (14. - 8. * u_build)) + step(0., trail) * exp(-trail * 1.6) * .35;
    float lines = smoothstep(.97, 1., abs(fract(P.y * 2. - bp * .5) - .5) * 2.);
    col = pal(.0) * band * (.8 + 1.2 * u_kick) + pal(.5) * band * lines * .8;
    float tick = exp(-abs(fract(s * 1.) - .5) * 60.) * exp(-u_beat * 5.) * .3;
    col += pal(.5) * tick;
  } else if(u_mode == 1){
    // orbs / comets orbiting the room volume, lighting the surfaces they pass, with trails
    for(int i = 0; i < 4; i++){
      float fi = float(i);
      if(fi >= u_n) break;
      for(int k = 0; k < 6; k++){
        float fk = float(k);
        vec3 op = orbPos(fi + u_seed * 7., u_time * (.6 + u_build) - fk * .07);
        vec3 L = op - P;
        float d = length(L);
        float lam = max(dot(N, L / d), 0.) * .6 + .4;
        float w = (k == 0 ? 1. : .5 * (1. - fk / 6.));
        col += pal(fi * .25) * w * lam * (.3 / (d * d * 4. + .08)) * (1. + 1.5 * u_kick);
        if(k == 0) col += pal(fi * .25 + .5) * exp(-d * 9.) * 3.;
      }
    }
  } else if(u_mode == 2){
    // rings converging on the room corner (vanishing point at the corner)
    float r = length(P - u_corner);
    float z = log(r + .05) * 3. + bp * .5 * u_dir;
    float ring = smoothstep(.85, .97, abs(fract(z) - .5) * 2.);
    vec3 q = P - u_corner;
    float a = atan(q.y, length(q.xz)) ;
    float spokes = smoothstep(.9, .99, abs(fract(a * 6. / 3.1416 + bp * .125) - .5) * 2.) * .5;
    float hit = step(.6, h11(floor(z) + floor(bp) * 3.7));
    col = pal(.0) * ring * (.35 + 1.4 * hit * exp(-u_beat * 3.)) + pal(.5) * spokes * exp(-r * .4);
    col *= smoothstep(.0, .4, r);
  } else if(u_mode == 3){
    // anamorphic illusions for the sweet spot: rotating icosahedron, boxes in/out of the walls, floor grid through the walls
    vec3 ro = u_viewer, rd = normalize(P - u_viewer);
    float tw = length(P - u_viewer);
    float d = 1e9, tr;
    vec3 cen = mix(u_corner, (u_rmin + u_rmax) * .5, .45);
    float sc = .55 * (1. + .12 * u_kick + .2 * u_drop);
    for(int i = 0; i < 12; i++) for(int j = i + 1; j < 12; j++){
      if(abs(distance(IV[i], IV[j]) - 2.) > .1) continue;
      vec3 a = IV[i], b = IV[j];
      a.xz *= rot(u_time * .4); a.yz *= rot(u_time * .27); b.xz *= rot(u_time * .4); b.yz *= rot(u_time * .27);
      float dd = raySeg(ro, rd, cen + a * sc * .5, cen + b * sc * .5, tr);
      d = min(d, dd / max(tr, .3));
    }
    col += pal(.0) * (exp(-d * 900.) * 1.4 + exp(-d * 120.) * .25) * (.8 + .8 * u_kick);
    // floor grid continuing "behind" the wall
    if(rd.y < -.01){
      float tf = -ro.y / rd.y;
      if(tf > tw){
        vec3 F = ro + rd * tf;
        vec2 g = abs(fract(F.xz) - .5);
        float ln = smoothstep(.47, .5, max(g.x, g.y));
        col += pal(.5) * ln * exp(-(tf - tw) * .25) * (.5 + .5 * exp(-fract(bp) * 3.));
      }
    }
    // boxes that recede into / protrude from the walls (one per 2 m along the perimeter)
    float sP = u_sOff + u_sDir * dot(P - u_wo, u_wu);
    float bx = floor(sP / 2.);
    float depth = (h11(bx + floor(bp / 8.)) - .5) * 1.2;
    vec3 bc = u_wo + u_wu * ((bx + .5) * 2. - u_sOff) * u_sDir + N * depth + vec3(0., 1.2, 0.);
    float bd = 1e9;
    for(int e = 0; e < 12; e++){
      vec3 s1, s2; float hs = .35;
      int ax = e / 4, k = e - ax * 4;
      vec2 sg = vec2(k == 0 || k == 3 ? -1. : 1., k < 2 ? -1. : 1.) * hs;
      if(ax == 0){ s1 = vec3(-hs, sg); s2 = vec3(hs, sg); }
      else if(ax == 1){ s1 = vec3(sg.x, -hs, sg.y); s2 = vec3(sg.x, hs, sg.y); }
      else { s1 = vec3(sg, -hs); s2 = vec3(sg, hs); }
      bd = min(bd, raySeg(ro, rd, bc + s1, bc + s2, tr) / max(tr, .3));
    }
    col += pal(.5) * exp(-bd * 700.) * (.6 + 1.2 * exp(-u_beat * 4.));
  } else {
    // particle swarm flowing through the room volume, visible where it meets the walls
    for(int i = 0; i < 40; i++){
      float fi = float(i);
      vec3 pp = orbPos(fi * 1.37 + u_seed * 11., u_time * (.35 + .25 * h11(fi)) + fi);
      pp += N * (dot(u_c[0] - pp, N)) * (.85 + .15 * sin(u_time + fi));   // drift toward the wall plane so they graze it
      float d = length(P - pp);
      col += pal(h11(fi) * .5) * (exp(-d * d * (220. - 120. * u_kick)) * 1.6 + exp(-d * 6.) * .08) * (.7 + .8 * u_hat);
    }
  }
  o = vec4(col * u_amt, 1.);
}`;


const WALL_FS = `#version 300 es
precision highp float;
uniform sampler2D u_room;
uniform vec2 u_size;
uniform float u_k;
out vec4 o;
void main(){ o = vec4(texture(u_room, gl_FragCoord.xy / u_size).rgb * u_k, 1.); }`;

const WARP_FS = `#version 300 es
precision highp float;
uniform sampler2D u_src;
uniform mat3 u_hinv;
uniform vec4 u_dst;      // dest rect px (x, y, w, h) in the current framebuffer
uniform vec4 u_srcRect;  // source rect in uv
out vec4 o;
void main(){
  vec2 l = (gl_FragCoord.xy - u_dst.xy) / u_dst.zw;
  l.y = 1. - l.y;                      // y-down normalized (matches mapping coords)
  vec3 q = u_hinv * vec3(l, 1.);
  vec2 c = q.xy / q.z;
  vec2 px = c * u_dst.zw;
  float m = clamp(min(min(px.x, u_dst.z - px.x), min(px.y, u_dst.w - px.y)) + .5, 0., 1.);
  c.y = 1. - c.y;
  o = vec4(texture(u_src, u_srcRect.xy + clamp(c, 0., 1.) * u_srcRect.zw).rgb * m, 1.);
}`;

// ------------------------------------------------------------------ GL resources
let G = null;
function initGL(R){
  const gl = R.gl;
  G = { shape: R._program(SHAPE_FS, 'map:shape'), wall: R._program(WALL_FS, 'map:wall'), warp: R._program(WARP_FS, 'map:warp'), room: null, roomP: R._program(ROOM_FS, 'map:room'),
        room: null, map: null, fill: [null, null], key: '' };
  [G.shape, G.wall, G.warp, G.roomP].forEach(P => R.check(P));
  G.fill = [R._target(512, 512), R._target(512, 512)]; G.sky = R._target(512, 512);
}
let sfxInited = false;
function sfxInit(){
  if(sfxInited || !A.SHAPEFX || !ctx) return;
  try { A.SHAPEFX.init(ctx.renderer); sfxInited = true; } catch(e){ console.error('shapefx init', e); sfxInited = true; }
}
function ensureTargets(R, w, h){
  const key = w + 'x' + h;
  if(G.key === key) return;
  const gl = R.gl;
  [G.room, G.map, G.out].forEach(T => { if(T){ gl.deleteTexture(T.t); gl.deleteFramebuffer(T.f); } });
  G.room = R._target(w, h); G.map = R._target(w, h);
  G.out = A.SIM_MODE ? R._target(w, h) : null;
  G.key = key;
}

// ------------------------------------------------------------------ sequencer (deterministic from broadcast state)
function patLevel(pat, k, N, st, seed){
  const b = st.beatCount, pulse = Math.exp(-st.beat * 3), on = .35 + .65 * pulse;
  if(N <= 0) return 0;
  switch(pat){
    case 'chase': return k === b % N ? on : .05;
    case 'pingpong': { const per = Math.max(1, 2 * N - 2); let i = b % per; if(i >= N) i = per - i; return k === i ? on : .05; }
    case 'random': return k === Math.floor(hash(b * 1.37 + seed * 91) * N) ? on : .04;
    case 'wave': return .06 + .94 * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (k / N - st.beatPos / 8))), 4);
    case 'alternate': return (k % 2) === (b % 2) ? .25 + .75 * pulse : .06;
    case 'kicksnare': return .06 + .94 * (k % 2 === 0 ? st.kick : Math.max(st.snare, st.kick * .2));
    case 'all': return .65 + .35 * Math.max(st.kick, pulse * .5);
    case 'build': { const n = Math.max(1, Math.ceil(st.build * N)); const rate = st.build > .66 ? 4 : st.build > .33 ? 2 : 1; const fl = Math.exp(-((st.beatPos * rate) % 1) * 4); return k < n ? .25 + .75 * fl : .02; }
    case 'breathe': return k === Math.floor(seed * N) % N ? .12 + .88 * (.5 - .5 * Math.cos(st.beatPos / 16 * 2 * Math.PI)) : .015;
    case 'hits': return st.kick > .55 ? 1 : 0;
  }
  return .5;
}

// global ordered lists by role (consistent in every window)
let orderCache = { rev: -1 };
function orders(){
  if(orderCache.rev === rev) return orderCache;
  const lists = { border: [], fill: [] };
  M.outputs.forEach((o, oi) => o.shapes.forEach(s => { const r = roleOf(s); if(!lists[r]) return; const c = centroid(s.pts); const ws = worldS(oi, contentToWorld(oi, c[0], c[1])); lists[r].push({ s, oi, x: ws === null ? c[0] + oi : ws }); }));
  for(const r in lists){
    lists[r].sort((a, b) => (a.s.order !== undefined && b.s.order !== undefined) ? a.s.order - b.s.order : a.x - b.x);
    lists[r].forEach((e, i) => { e.s._ord = i; e.s._N = lists[r].length; });
  }
  orderCache = { rev, lists };
  return orderCache;
}

// ------------------------------------------------------------------ shape classification + room order (shape-aware FX)
let infoCache = { rev: -1, list: [], byId: {} };
const sfxOn = () => !!(A.SHAPEFX && A.SHAPECLASS && A.SHAPEFX.ready() && M.shapeFx !== false);
const shown = s => !s.hidden && (!M.solo || M.solo === s.id);
const sfxShape = s => !s.mask && s.content !== 'black' && (s.fill || 'auto') === 'auto' && (s.border || 'auto') === 'auto' && s.role !== 'mask' && shown(s);
function shapeInfos(){
  if(infoCache.rev === rev || !A.SHAPECLASS) return infoCache;
  const list = [];
  M.outputs.forEach((o, oi) => o.shapes.forEach(s => { if(sfxShape(s)) list.push({ s, oi }); }));
  const toWall = (oi, p) => { const P = contentToWorld(oi, p[0], p[1]); if(!P) return null; return [worldS(oi, P), P[1]]; };
  const res = A.SHAPECLASS.analyze(list, toWall, 16 / 9);
  const out = [];
  list.forEach(({ s, oi }) => {
    const info = res[s.id]; if(!info) return;
    const c = s.center || centroid(s.pts);
    info.wp = contentToWorld(oi, c[0], c[1]) || [0, 1.5, 0];
    info.ws = worldS(oi, info.wp); if(info.ws === null || !isFinite(info.ws)) info.ws = oi * 6 + c[0] * 6;
    info.winSrc = s.winSrc || M.winSrc || 'mixed'; info.drawing = s.drawing === undefined ? -1 : s.drawing; info.content = s.content || ''; info.monRole = s.monRole || ''; info.winGen = s.winGen === undefined || s.winGen === '' ? -1 : +s.winGen;
    out.push({ s, info });
  });
  out.sort((a, b) => (a.s.order !== undefined && b.s.order !== undefined && a.info.out === b.info.out) ? 0 : a.info.ws - b.info.ws);
  out.forEach((x, i) => { x.info.ord = i; x.info.N = out.length; });
  const groups = {};
  out.forEach(x => { (groups[x.info.group] = groups[x.info.group] || []).push(x.info); });
  for(const g in groups) groups[g].forEach((inf, i) => { inf.gi = i; inf.gn = groups[g].length; });
  const byId = {}; out.forEach(x => { byId[x.s.id] = x.info; });
  infoCache = { rev, list: out, byId };
  return infoCache;
}

// ------------------------------------------------------------------ pattern windows with their OWN generator (studio "own" / "mixed")
const WINT = {};
function winTarget(R, key, w, h){
  let T = WINT[key];
  if(T && (Math.abs(T.w - w) > w * .15 || Math.abs(T.h - h) > h * .15)){ R.gl.deleteTexture(T.t); R.gl.deleteFramebuffer(T.f); T = null; }
  if(!T) T = WINT[key] = R._target(w, h);
  return T;
}
function renderWindowGens(R, st, sfx, W, H){
  const out = {};
  if(!sfx || !sfx.asg || !sfxOn()) return out;
  const snapShared = sfx.mode === 'drop' || sfx.mode === 'unified';     // mixed: snap to the shared world for impact
  for(const rg of regions()){
    const rw = Math.round(rg.w * W);
    for(const s of M.outputs[rg.out].shapes){
      const a = sfx.asg[s.id]; if(!a || !shown(s)) continue;
      const src = s.winSrc || M.winSrc || 'mixed';
      if(src === 'shared' || (src === 'mixed' && snapShared)) continue;
      if(!a[9] && !(a[7] && a[7][5])) continue;
      const d = derive(s, rw, H);
      const bw = d.bbox[2] - d.bbox[0], bh = d.bbox[3] - d.bbox[1]; if(bw < 4 || bh < 4) continue;
      const sc = clamp(560 / Math.max(bw, bh), .2, .6);                  // budget: downscaled per-window resolution
      const w = Math.max(48, Math.round(bw * sc)), h = Math.max(48, Math.round(bh * sc));
      const mk = (wg, key) => {
        if(!wg || !A.GENS || !A.GENS[wg.g]) return null;
        const T = winTarget(R, s.id + key, w, h), p = st.pal;
        const pal = [p[0], p[1], p[2], p[3].map(v => v + wg.ph)];        // same palette family, phase-shifted per window
        R._gen({ g: wg.g, seed: wg.seed, speed: 1, xf: wg.xf, xn: wg.xn, xrot: st.t * .05 * wg.dir, xzoom: 1, punch: (st.kick || 0) * .5, kick: st.kick || 0,
                 bass: st.L && st.L[0] ? st.L[0].bass : 0, mid: st.L && st.L[0] ? st.L[0].mid : 0, high: st.hat || 0, pal }, st, [0, 0, 1, 1], d.uvMode === 1 ? surfAspect(s, d) : bw / bh, T);   /* 4-corner shapes: drawn at the WALL's real width/height (the quad homography then lays it on the wall undistorted), not the projector-space box */
        return T;
      };
      const r = { cur: mk(a[9], 'c') };
      const tr = a[5] > 0 ? (st.beatPos - a[4]) / a[5] : 1;
      if(a[7] && tr < 1) r.prev = mk(a[7][5], 'p');
      out[s.id] = r;
    }
  }
  return out;
}
// user-drawn silhouettes for the shape stream (up to 4, normalised, 16 points each, in room metres)
let upCache = { rev: -1, data: null };
function userPolys(){
  if(upCache.rev === rev) return upCache.data;
  const L = [];
  M.outputs.forEach((o, oi) => o.shapes.forEach(s => {
    if(L.length >= 128 || !shown(s) || s.mask || s.pts.length < 3) return;
    const P2 = s.pts.map(p => { const P = contentToWorld(oi, p[0], p[1]); return P ? [worldS(oi, P), P[1]] : null; });
    if(P2.some(q => !q || !isFinite(q[0]))) return;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; P2.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    if(Math.min(x1 - x0, y1 - y0) < .12) return;                          // skip strips
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(...P2.map(q => Math.hypot(q[0] - cx, q[1] - cy))) || 1;
    const per = []; let acc = 0; for(let i = 0; i < P2.length; i++){ per.push(acc); const b = P2[(i + 1) % P2.length]; acc += Math.hypot(b[0] - P2[i][0], b[1] - P2[i][1]); }
    for(let k = 0; k < 16; k++){
      const d = k / 16 * acc; let i = 0; while(i < P2.length - 1 && per[i + 1] <= d) i++;
      const a = P2[i], b = P2[(i + 1) % P2.length], sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = (d - per[i]) / sl;
      L.push((a[0] + (b[0] - a[0]) * f - cx) / r * .85, (a[1] + (b[1] - a[1]) * f - cy) / r * .85);
    }
  }));
  upCache = { rev, data: L.length ? L : null };
  return upCache.data;
}
// content coords <-> unrolled wall coords (s along the room perimeter, y height), used by the Studio stream-path tool
function toWall(out, cx, cy){ const P = contentToWorld(out, cx, cy); return P ? [worldS(out, P), P[1]] : null; }
function fromWall(s, y){
  const res = [];
  ROOM.outputs.forEach((o, oi) => {
    const w = ROOM.walls[o.wall] || ROOM.walls[0], t = (s - w.sOff) * w.sDir, P = [w.origin[0] + w.u[0] * t, y, w.origin[2] + w.u[2] * t], c = o.corners;
    const ux = c[1].map((v, k) => v - c[0][k]), uy = c[3].map((v, k) => v - c[0][k]), d = P.map((v, k) => v - c[0][k]);
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const cx = dot(d, ux) / dot(ux, ux), cy = dot(d, uy) / dot(uy, uy);
    if(cx >= -.05 && cx <= 1.05 && cy >= -.05 && cy <= 1.05) res.push({ out: oi, cx, cy });
  });
  return res;
}

// ------------------------------------------------------------------ mapping director (controller only)
const MF = { sig: '', map: null, prev: null, t0: 0, dur: 2 };
const MD = { cur: null, until: -1, phase: 'normal', lastPick: -99, pal: 0 };
const newPal = (fl) => { const L = FLAVOR_DUO[fl || 'peak'] || FLAVOR_DUO.peak; let i, n = 0; do { i = L[(Math.random() * L.length) | 0]; } while(i === MD.pal && n++ < 8); MD.pal = i; };
const FLAVOR_DUO = { psy: [4, 1, 5, 8, 0], techno: [2, 3, 4, 7, 8, 9], peak: [0, 1, 2, 3, 4, 5, 7, 8, 9] };   /* WHITE (6) only on some drops */
function pickNormal(st){
  if(st && st.show === 'gathering'){       // gentle intro: slow waves / chases on the frames, soft fills
    return { patT: Math.random() < .5 ? 'wave' : 'pingpong', patF: Math.random() < .5 ? 'wave' : 'breathe', bord: Math.random() < .5 ? 2 : 1, bordF: 0,
      fill: [4, 5, 12, 9][(Math.random() * 4) | 0], fillT: 0, fillSrc: 1, fgen: pickFillGen('psy'), fxf: 0, hue: Math.random(), seed: Math.random(),
      wall: .6, mono: true, pal: MD.pal, flavor: 'gathering' };
  }
  const fl = (st && st.flavor) || 'peak';
  const W = {
    psy:    { patT: { wave: 3, pingpong: 2, chase: 2, all: 1 }, patF: { all: 2, wave: 2, alternate: 1, chase: 1 },
              bord: { 2: 3, 7: 2, 8: 2, 1: 1, 3: 1 }, fill: { 9: 3, 1: 3, 4: 1, 5: 1.5, 6: 1.5, 12: .5 } },
    techno: { patT: { chase: 2, alternate: 2, kicksnare: 2, all: 1.5, random: 1, hits: 1.5 }, patF: { kicksnare: 2, alternate: 2, hits: 2, all: 1, random: 1 },
              bord: { 5: 2, 6: 2, 10: 3, 1: 1, 4: 1, 3: 1 }, fill: { 2: 2.5, 8: 2, 11: 2, 5: 1, 10: 1, 1: 1 } },
    peak:   { patT: { chase: 3, pingpong: 2, random: 2, wave: 2, alternate: 1.5, kicksnare: 1.5, all: 1 }, patF: { all: 3, kicksnare: 2, alternate: 1.5, random: 1.5, wave: 1.5, chase: 1 },
              bord: { 1: 2, 2: 3, 3: 1.5, 5: 1.5, 6: 1.5, 7: 1.5, 8: 1.5, 9: 1, 4: .8 }, fill: { 2: 2, 5: 2, 6: 2, 7: 1.5, 8: 2, 11: 2, 9: 1, 10: 1, 1: 1.5, 3: .3, 4: .4, 12: .3 } }
  }[fl] || {};
  const c = {
    patT: wpick(W.patT), patF: wpick(W.patF), bord: +wpick(W.bord),
    bordF: +wpick(fl === 'techno' ? { 0: 3, 10: 1 } : { 0: 3, 1: 2, 2: 1 }),
    fill: +wpick(W.fill), flavor: fl,
    fillT: +wpick({ 0: 5, 2: 1, 11: 1 }),
    fillSrc: Math.random() < .55 ? 0 : 1,
    fgen: pickFillGen(fl), fxf: Math.random() < .25 ? 1 : 0, wall: 1, mono: false, pal: MD.pal,
    hue: Math.random(), seed: Math.random()
  };
  if(c.patT === 'all' && c.bord < 5) c.bord = Math.random() < .5 ? 5 : 6;
  if(!st || !(st.hype > .35)){                                   // normal groove: no flicker on the shapes (drops bring it)
    const calmT = { random: 'chase', all: 'wave', hits: 'alternate' };
    if(calmT[c.patT]) c.patT = calmT[c.patT]; if(calmT[c.patF]) c.patF = calmT[c.patF];
    if(c.bord === 10 || c.bord === 4) c.bord = Math.random() < .5 ? 2 : 1;
    if(c.bordF === 10) c.bordF = 0;
  }
  return c;
}
function applyChange(c, st){
  if(MD.phase === 'drop' && c.kind !== 'track_change') return;
  const b = st.beatCount;
  if(c.kind === 'layer_in' || c.kind === 'layer_out' || c.kind === 'hats_in' || c.kind === 'hats_out' || (c.mag < 2.2 && /bass|timbre|change$/.test(c.kind))){
    const n = pickNormal(st);           // small: new chase / border mode, same palette + fills
    MD.cur = Object.assign({}, MD.cur, { patT: n.patT, bord: n.bord });
  } else if(c.kind === 'kick_out'){ /* breakdown handled by the 'breakdown' event */ }
  else if(c.kind === 'kick_return' || c.kind === 'kick_in'){ newPal(st.flavor); MD.cur = Object.assign(pickNormal(st), { patT: 'all', patF: 'all', wall: 1 }); MD.until = b + 8; MD.phase = 'drop'; }
  else { newPal(st.flavor); MD.cur = pickNormal(st); MD.phase = 'normal'; }
  MD.lastPick = b;
}
function pickFillGen(fl){
  const good = fl === 'psy' ? ['MANDALA', 'METATRON', 'YANTRA', 'DMT', 'FRACTAL', 'HEX'] : fl === 'techno' ? ['STRIPES', 'SQUARES', 'TILES', 'RINGS', 'LASERS', 'GRID'] : ['STRIPES', 'SQUARES', 'RINGS', 'TILES', 'HEX', 'CELLS', 'SPECTRUM', 'WARP', 'LASERS'];
  const name = good[(Math.random() * good.length) | 0];
  return Math.max(0, A.GENS.findIndex(g => g.name === name));
}

// ------------------------------------------------------------------ ROOM SURFACES (one projector over the ceiling + walls)
// A quad with fill 'show' is a real surface: the main show is drawn inside it perspective-corrected (its 4 corners sit on a real
// rectangle of the wall / ceiling, so circles stay round). s.surf: main | side | ceiling; s.aspect: the real width / height.
// Modes: same (every surface shows the show), mirror (the side wall mirrors the main wall around the corner; ceiling = calm sky),
// pano (the walls are one continuous strip across the corner; the ceiling shows the show). Auto: journeys -> pano, drops -> same,
// otherwise each scene mirror (most) / same / pano.
// same: 3 screens in sync (one real scale); pano: one combined mural over the unfolded room (drops + journeys); mirror: variety;
// one: the raw projector picture (only right when the crowd stands at the projector - never picked by auto).
const SURF_MODES = ['auto', 'one', 'same', 'mirror', 'pano'];
const SF = { scene: null, mode: 'same', sky: -1, cur: null, prev: null, t0: 0 };
const isSurf = s => s.fill === 'show' && s.pts.length === 4 && roleOf(s) !== 'mask';
function surfAspect(s, d){
  if(s.aspect) return s.aspect;
  const P = i => [d.P[i * 2], d.P[i * 2 + 1]], L = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  return Math.max(.2, (L(P(0), P(1)) + L(P(3), P(2))) / Math.max(1, L(P(0), P(3)) + L(P(1), P(2))));   // first guess: projector px
}
function pickSkyGen(){
  const ok = ['AURORA', 'LM_AURORA', 'GALAXY', 'MANDALA', 'METATRON', 'YANTRA', 'RINGS'].map(n => A.GENS.findIndex(g => g.name === n)).filter(i => i >= 0);
  return ok.length ? ok[(Math.random() * ok.length) | 0] : 0;
}
function surfAuto(st, D){
  const sc = D && D.A;
  if(sc !== SF.scene){ SF.scene = sc; const r = Math.random(); SF.mode = r < .45 ? 'same' : r < .75 ? 'pano' : 'mirror'; SF.sky = pickSkyGen(); }
  return { surf: st.journey || MD.phase === 'drop' ? 'pano' : SF.mode, sky: SF.sky };   // drops + journeys: the whole room as one mural
}
// per surface: where in the show (or sky) it samples, as [offU, offV, scaleU, scaleV] in show-normalized coords (cover fit, no stretch)
// the part of a surface the projector actually lights, as a uv box [u0, v0, u1, v1] (the quad clipped to the projector frame):
// a surface's corners often sit on a real rectangle that runs past the beam, and the picture must be fitted to what is lit
function surfVis(d, RW, RH){
  const P = [0, 1, 2, 3].map(i => [d.P[i * 2], d.P[i * 2 + 1]]);
  const Mi = inv3(sq2quad([P[3], P[2], P[1], P[0]]));                 // projector px -> surface uv (as in derive)
  const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const clip = (poly, k, lim, keepBelow) => { const o = [], ins = q => keepBelow ? q[k] <= lim : q[k] >= lim;
    for(let i = 0; i < poly.length; i++){ const a = poly[i], b = poly[(i + 1) % poly.length], ia = ins(a), ib = ins(b);
      if(ia) o.push(a); if(ia !== ib) o.push(lp(a, b, (lim - a[k]) / (b[k] - a[k]))); }
    return o; };
  let poly = clip(clip(clip(clip(P, 0, 0, false), 0, RW, true), 1, 0, false), 1, RH, true);
  if(poly.length < 3) return [0, 0, 1, 1];
  let u0 = 1, v0 = 1, u1 = 0, v1 = 0;
  poly.forEach(q => { const t = apply(Mi, q[0], q[1]); u0 = Math.min(u0, t[0]); v0 = Math.min(v0, t[1]); u1 = Math.max(u1, t[0]); v1 = Math.max(v1, t[1]); });
  u0 = clamp(u0, 0, 1); v0 = clamp(v0, 0, 1); u1 = clamp(u1, 0, 1); v1 = clamp(v1, 0, 1);
  return u1 - u0 < .02 || v1 - v0 < .02 ? [0, 0, 1, 1] : [u0, v0, u1, v1];
}
// per surface: where in the show (or sky) it samples, as [offU, offV, scaleU, scaleV] (tex = off + uv * scale) - a cover fit of
// the surface's LIT part (no stretch, nothing important falling outside the beam)
function surfViews(list, mode, As){
  const fit = (At, Asrc) => At > Asrc ? [0, (1 - Asrc / At) / 2, 1, Asrc / At] : [(1 - At / Asrc) / 2, 0, At / Asrc, 1];
  const vfit = (x, Asrc) => { const [u0, v0, u1, v1] = x.vis, du = u1 - u0, dv = v1 - v0, f = fit(x.a * du / dv, Asrc);
    return [f[0] - u0 * f[2] / du, f[1] - v0 * f[3] / dv, f[2] / du, f[3] / dv]; };
  const walls = list.filter(x => x.s.surf !== 'ceiling').sort((a, b) => a.cx - b.cx);
  const main = walls.find(x => (x.s.surf || 'main') === 'main') || walls[0];
  const ceils = list.filter(x => x.s.surf === 'ceiling');
  const out = new Map();
  if(mode === 'one'){ list.forEach(x => out.set(x.s, { src: 2, v: [0, 0, 1, 1] })); return out; }
  // REAL SCALE (room units, main wall height = 1): the walls share the room height; the ceiling spans the main wall's width
  // (exact when the quads share their corner edges - draw them so, the magnet snaps them together)
  const hgt = x => x.s.surf === 'ceiling' && main ? main.a / x.a : 1, wid = x => x.a * hgt(x);
  if(mode === 'same' && list.length){
    // 3 SCREENS IN SYNC: every surface shows the show centred on its lit part, all at ONE real scale (nothing mismatched)
    let k = 1e9;
    list.forEach(x => { k = Math.min(k, As / Math.max((x.vis[2] - x.vis[0]) * wid(x), 1e-3), 1 / Math.max((x.vis[3] - x.vis[1]) * hgt(x), 1e-3)); });
    const kx = k / As;
    list.forEach(x => { const W = wid(x), Hh = hgt(x), cu = (x.vis[0] + x.vis[2]) / 2, cv = (x.vis[1] + x.vis[3]) / 2;
      out.set(x.s, { src: 0, v: [.5 - cu * W * kx, .5 - cv * Hh * k, W * kx, Hh * k] }); });
    return out;
  }
  if(mode === 'pano' && main){
    // COMBINED MURAL: one picture painted over the unfolded room - continuous across the wall corner and up onto the ceiling
    // (like wallpaper: right from every angle). Only the ceiling / side-wall joint can't join (a room corner can't be flattened).
    const pos = new Map(), wm = wid(main);
    walls.forEach(x => pos.set(x.s, x === main ? [0, 0] : [x.cx < main.cx ? -wid(x) : wm, 0]));
    ceils.forEach(x => pos.set(x.s, [0, 1]));
    let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
    list.forEach(x => { const q = pos.get(x.s), W = wid(x), Hh = hgt(x);
      X0 = Math.min(X0, q[0] + x.vis[0] * W); X1 = Math.max(X1, q[0] + x.vis[2] * W); Y0 = Math.min(Y0, q[1] + x.vis[1] * Hh); Y1 = Math.max(Y1, q[1] + x.vis[3] * Hh); });
    const k = Math.min(As / Math.max(X1 - X0, 1e-3), 1 / Math.max(Y1 - Y0, 1e-3)), kx = k / As, Xc = (X0 + X1) / 2, Yc = (Y0 + Y1) / 2;
    list.forEach(x => { const q = pos.get(x.s), W = wid(x), Hh = hgt(x);
      out.set(x.s, { src: 0, v: [.5 + (q[0] - Xc) * kx, .5 + (q[1] - Yc) * k, W * kx, Hh * k] }); });
    return out;
  }
  const mv = main ? vfit(main, As) : null;
  walls.forEach(x => {
    if(mode === 'mirror' && main && x !== main){
      const k = mv[2] * x.a / main.a;                                  // the main wall's real scale, mirrored at the shared corner
      out.set(x.s, { src: 0, v: x.cx < main.cx ? [mv[0] + k, mv[1], -k, mv[3]] : [mv[0] + mv[2], mv[1], -k, mv[3]] });
    } else out.set(x.s, { src: 0, v: vfit(x, As) });
  });
  ceils.forEach(x => out.set(x.s, mode === 'same' ? { src: 0, v: vfit(x, As) } : { src: 1, v: vfit(x, 1) }));
  return out;
}

// ------------------------------------------------------------------ editor state
const E = {
  open: false, tool: 'select', out: 0, sel: null, vsel: -1, vhole: false, drag: null, draft: null, card: false,
  snap: true, grid: false, ov: null, ox: null, bar: null, props: null, mouse: [0, 0], showGeo: false, hover: null
};

// regions: which part of the window each mapping output occupies (normalized window coords)
function regions(){
  if(A.SIM_MODE || (!ctx.IS_OUTPUT && M.split === 2)) return [{ out: 0, x: 0, w: .5 }, { out: 1, x: .5, w: .5 }];
  if(ctx.IS_OUTPUT){
    const v = ctx.S.view, q = new URLSearchParams(location.search);
    const out = q.has('map') ? clamp(+q.get('map') | 0, 0, 1) : (v === 'right' || v === 'echo' || v === 'flip') ? 1 : 0;
    return [{ out, x: 0, w: 1 }];
  }
  return [{ out: 0, x: 0, w: 1 }];
}

// ------------------------------------------------------------------ public API
const API = {
  init(c){
    ctx = c; bc = c.bc;
    const had = load();
    // simulator: (re)build the default mapping when none is stored or the simulated room changed since it was saved
    if(A.SIM_MODE && STUDIO){ if(!had){ M = normalize(Object.assign(blank(), { wall: 'black', room: A.simRoom ? A.simRoom.room() : undefined })); changed(true); } }
    else if(A.SIM_MODE && A.simRoom && (!had || (A.simRoom.REV && M.simRev !== A.simRoom.REV && (!M.userEdited || A.simRoom.CORNER || /^corner/.test(M.simRev || ''))))){ M = normalize(A.simRoom.buildMapping()); changed(true); }
    if(A.SIM_MODE && A.simRoom && !(M.room && M.room.fixed)){ M.room = A.simRoom.room(); }
    M = normalize(M);
    if(bc) bc.addEventListener('message', e => {
      const d = e.data;
      if(d && d.type === 'mapping' && !!d.sim === !!A.SIM_MODE && !E.drag){ M = normalize(d.data); rev++; refreshProps(); }
      if(d && d.type === 'align' && ctx.IS_OUTPUT){ AL.mode = d.mode || 'live'; AL.d = d; AL.t = performance.now(); if(AL.mode === 'live' && AL.cv) AL.cv.style.display = 'none'; }
    });
    window.addEventListener('storage', e => { if(e.key === LS() && e.newValue && !E.drag){ try { M = normalize(JSON.parse(e.newValue)); rev++; refreshProps(); } catch(err){} } });
    initGL(c.renderer);
    sfxInit();
    buildEditorDom();
    const bm = document.getElementById('btnMap'); if(bm) bm.onclick = () => toggleEditor();
    const bs = document.getElementById('btnSim'); if(bs) bs.onclick = () => window.open('sim.html', 'aeiou-sim');
    if(A.SIM_MODE && A.sim) A.sim.init(c.renderer.gl, c.canvas);
    if(new URLSearchParams(location.search).has('map-editor')) toggleEditor(true);
  },
  get data(){ return M; },
  get room(){ return ROOM; },
  set data(m){ M = normalize(m); changed(); },
  virtualSize(){ return A.SIM_MODE ? [2560, 720] : null; },
  active(){
    if(A.SIM_MODE || E.open) return true;
    if(ctx && ctx.IS_OUTPUT && AL.mode !== 'live' && AL.d) return true;
    const st = A.ctl && A.ctl.state; if(st && st.room && st.room.amt > .01) return true;
    return M.outputs.some(o => o.shapes.length || !isIdentityWarp(o.warp));
  },
  direct(st, F, D){
    const b = st.beatCount;
    MD.fl = st.flavor;
    if(!MD.cur){ newPal(st.flavor); MD.cur = pickNormal(st); }
    const evs = MD.hit ? F.events.concat(F.events.indexOf('drop') < 0 ? ['drop'] : []) : F.events; MD.hit = false;
    for(const ev of evs){
      if(ev === 'drop'){
        newPal(st.flavor); if(Math.random() < .35) MD.pal = 6;
        MD.cur = Object.assign(pickNormal(st), { patT: 'all', patF: 'all', bord: st.flavor === 'techno' ? 10 : st.flavor === 'psy' ? 2 : (Math.random() < .5 ? 4 : 1), fill: Math.random() < .5 ? 2 : 1, fillSrc: 0, wall: 1 });
        MD.until = b + 8; MD.phase = 'drop';
      } else if(ev === 'breakdown'){
        MD.cur = Object.assign(pickNormal(st), { patT: 'breathe', patF: 'breathe', bord: 1, bordF: 0, fill: Math.random() < .6 ? 2 : 5, mono: true, wall: .12 });
        MD.phase = 'breakdown';
      }
    }
    if(MD.phase === 'drop' && b >= MD.until){ MD.cur = pickNormal(st); MD.phase = 'normal'; MD.lastPick = b; }
    if(MD.phase === 'breakdown' && st.build > .25){ MD.cur = Object.assign({}, MD.cur, { patT: 'build', patF: 'build', bord: 2, fill: 6, mono: false }); MD.phase = 'build'; }
    if((MD.phase === 'breakdown' || MD.phase === 'build') && !F.breakdown && F.drop < .1 && st.build < .05){ MD.phase = 'normal'; MD.cur = pickNormal(st); MD.lastPick = b; }
    // fallback evolution only (musical changes drive the real switches via onChange)
    if(MD.cur && (MD.cur.flavor === 'gathering') !== (st.show === 'gathering')){ newPal(st.flavor); MD.cur = pickNormal(st); MD.phase = 'normal'; MD.lastPick = b; }
    if(MD.phase === 'normal' && b - MD.lastPick >= 64 && b % 16 === 0){ if(MD.cur && MD.cur.flavor !== st.flavor) newPal(st.flavor); MD.cur = Object.assign(pickNormal(st), { pal: MD.pal }); MD.lastPick = b; }
    const pc = MD.pendingChange;
    if(MD.pendingChange){ const c = MD.pendingChange; MD.pendingChange = null; applyChange(c, st); }
    st.map = MD.cur;
    // shape-aware effects director: its state rides along in st.map.sfx (broadcast to output windows)
    if(A.SHAPEFX && !sfxInited && ctx) sfxInit();
    if(sfxOn()){
      const inf = shapeInfos();
      if(pc) A.SHAPEFX.onChange(pc, st, F, inf.list);
      st.map = Object.assign({}, MD.cur, { sfx: A.SHAPEFX.direct(st, F, inf.list, { stream: M.stream, perim: ROOM.perim, upoly: userPolys(), monster: M.monster || 'auto' }) });
    }
    st.map = Object.assign({}, st.map, surfAuto(st, D));   // room surfaces: mode + sky pattern (broadcast)
  },
  onChange(c){ MD.pendingChange = c; },
  hit(){ MD.hit = true; },          // the main director fired a drop (any source): the shapes hit with it
  dice(){ newPal(MD.fl); MD.cur = pickNormal({ flavor: MD.fl }); MD.phase = 'normal'; ctx.toast('mapping: new pattern ' + MD.cur.patT + ' / ' + BORDERS[MD.cur.bord]); },

  render(R, frames, st){
    const gl = R.gl;
    const vs = API.virtualSize();
    const W = vs ? vs[0] : ctx.canvas.width, H = vs ? vs[1] : ctx.canvas.height;
    ensureTargets(R, W, H);
    // 1) room visuals into the room texture
    frames.forEach(f => { f.target = G.room; });
    R.render(frames);
    if(st.room && st.room.amt > .005 && st.room.mode >= 0) renderRoomLayer(R, st, W, H);
    if(A.AI) A.AI.draw(G.room, regions().map(rg => [Math.round(rg.x * W), 0, Math.round(rg.w * W), H]));
    const map = st.map || MD.cur || pickNormal(st);
    // smooth mapping changes: crossfade the previous sequencer state into the new one over a bar (drops cut)
    const msig = [map.patT, map.patF, map.bord, map.bordF, map.fill, map.fillT, map.pal, map.fgen, map.mono].join('|');
    if(msig !== MF.sig){ MF.prev = MF.sig && st.drop < .5 ? MF.map : null; MF.t0 = st.t; MF.dur = 4 * 60 / (st.bpm || 120); MF.sig = msig; }
    MF.map = map;
    let mfe = 1; if(MF.prev){ mfe = Math.min(1, (st.t - MF.t0) / MF.dur); if(mfe >= 1) MF.prev = null; }
    mfe = mfe * mfe * mfe * (mfe * (mfe * 6 - 15) + 10);
    const passes = MF.prev ? [{ map: MF.prev, w: 1 - mfe, add: false }, { map, w: mfe, add: true }] : [{ map, w: 1, add: false }];
    const ord = orders();
    // 2) fill sources
    const used = [false, false];
    M.outputs.forEach(o => o.shapes.forEach(s => { const r = roleOf(s); const fm = resolveFill(s, r, map); if(fm.fill === 1) used[fm.src] = true; }));
    const mpal = (DUO[map.pal || 0] || DUO[0]).p;
    if(used[0] && st.L[0]) R._gen(Object.assign({}, st.L[0], { xf: st.L[0].xf === 3 ? 0 : st.L[0].xf, pal: mpal }), st, [0, 0, 1, 1], 1, G.fill[0]);
    if(used[1]){
      const g = map.fgen || 0;
      R._gen({ g, seed: map.seed || .3, speed: 1, xf: map.fxf ? 1 : 0, xn: 6, xrot: st.t * .05, xzoom: 1, punch: st.kick * .5,
               kick: st.kick, bass: st.L[0] ? st.L[0].bass : 0, mid: st.L[0] ? st.L[0].mid : 0, high: st.hat, pal: mpal }, st, [0, 0, 1, 1], 1, G.fill[1]);
    }
    // 2a) room surfaces: the mode (crossfades over a bar; drops cut) and the ceiling's sky layer
    const hasSurf = M.outputs.some(o => o.shapes.some(s => isSurf(s) && shown(s)));
    const swant = M.surfMode && M.surfMode !== 'auto' ? M.surfMode : (map.surf || 'same');
    if(swant !== SF.cur){ SF.prev = SF.cur && st.drop < .5 ? SF.cur : null; SF.cur = swant; SF.t0 = st.t; }
    let sfe = 1; if(SF.prev){ sfe = Math.min(1, (st.t - SF.t0) / (4 * 60 / (st.bpm || 120))); if(sfe >= 1) SF.prev = null; }
    sfe = sfe * sfe * (3 - 2 * sfe);
    if(hasSurf && (SF.cur === 'mirror' || SF.prev === 'mirror') && M.outputs.some(o => o.shapes.some(s => isSurf(s) && s.surf === 'ceiling'))){
      const sg = map.sky >= 0 ? map.sky : (SF.sky >= 0 ? SF.sky : (SF.sky = pickSkyGen()));
      R._gen({ g: sg, seed: .7, speed: .45, xf: 0, xn: 6, xrot: st.t * .02, xzoom: 1, punch: 0, kick: (st.kick || 0) * .4,
               bass: st.L[0] ? st.L[0].bass * .5 : 0, mid: st.L[0] ? st.L[0].mid : 0, high: st.hat * .4, pal: st.pal }, st, [0, 0, 1, 1], 1, G.sky);
    }
    // 2b) independent pattern generators for "own pattern" windows (rendered at reduced res into per-window targets)
    const winTex = renderWindowGens(R, st, map.sfx, W, H);
    // 3) per region: wall + shapes into map texture
    const regs = regions();
    let wallK = M.wall === 'full' ? 1 : M.wall === 'black' ? 0 : M.wall === 'auto' ? (map.patT === 'build' ? .3 + .7 * st.build : (map.wall === undefined ? 1 : map.wall)) : M.wallDim;
    if(map.sfx && map.sfx.mode === 'monster') wallK = Math.min(wallK, .035);
    if(hasSurf && M.wall === 'auto') wallK = 0;                                  // the surfaces carry the show (rectified)   // the face needs a dark room to read
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.map.f);
    gl.viewport(0, 0, W, H);
    gl.useProgram(G.wall.p);
    R._bind(0, G.room.t);
    gl.uniform1i(R._loc(G.wall, 'u_room'), 0);
    gl.uniform2f(R._loc(G.wall, 'u_size'), W, H);
    gl.uniform1f(R._loc(G.wall, 'u_k'), E.open && E.card ? 0 : wallK * st.master);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // 3a) shape-aware effects (each shape: its own effect in its own geometry; crossfades morph inside the mask)
    const sfxDone = new Set();
    if(A.SHAPEFX && !sfxInited) sfxInit();
    const sfx = map.sfx;
    if(sfxOn() && sfx && !(E.open && E.card)){
      const inf = shapeInfos();
      for(const rg of regs){
        const rx = Math.round(rg.x * W), rw = Math.round(rg.w * W);
        const ro = ROOM.outputs[rg.out], wl = ro ? (ROOM.walls[ro.wall] || ROOM.walls[0]) : null;
        const room = ro ? { wc: new Float32Array([].concat(...ro.corners)), wo: wl.origin, wu: wl.u, sOff: wl.sOff, sDir: wl.sDir, perim: ROOM.perim }
                        : { wc: new Float32Array(12), wo: [0, 0, 0], wu: [1, 0, 0], sOff: 0, sDir: 1, perim: 11 };
        // sweet-spot foot point on this wall (px): vanishing point for the depth / extrude effects
        let vp = null;
        if(ro){ const V = ROOM.viewer, c = ro.corners, ux = c[1].map((v, k) => v - c[0][k]), uy = c[3].map((v, k) => v - c[0][k]);
          const dlt = V.map((v, k) => v - c[0][k]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
          const cx = dot(dlt, ux) / Math.max(dot(ux, ux), 1e-6), cy = dot(dlt, uy) / Math.max(dot(uy, uy), 1e-6);
          vp = [cx * rw, (1 - cy) * H]; }
        const list = M.outputs[rg.out].shapes.filter(s => inf.byId[s.id]);
        const ordered = list.slice().sort((a, b) => inf.byId[a.id].ord - inf.byId[b.id].ord);
        for(const s of M.outputs[rg.out].shapes){
          const info = inf.byId[s.id]; if(!info) continue;
          const d = derive(s, rw, H); if(d.n < 3) continue;
          // link target: the next shape in room order on this output (CONNECT effects)
          const oi = ordered.indexOf(s), tgt = ordered[oi + 1] || ordered[oi - 1];
          let link = null, ld = 0;
          if(tgt){ const td = derive(tgt, rw, H); link = [td.pole[0], td.pole[1], td.inset]; ld = Math.hypot(td.pole[0] - d.pole[0], td.pole[1] - d.pole[1]); }
          const bw = u_bwPx(H) * (s.bw || 1), size = Math.max(d.bbox[2] - d.bbox[0], d.bbox[3] - d.bbox[1]);
          const m = Math.max(40 + bw * 14, A.SHAPEFX.margin ? A.SHAPEFX.margin(sfx, s.id, size, ld) : 0);
          const sx = Math.max(rx, Math.floor(rx + d.bbox[0] - m)), sy = Math.max(0, Math.floor(d.bbox[1] - m));
          const ex = Math.min(rx + rw, Math.ceil(rx + d.bbox[2] + m)), ey = Math.min(H, Math.ceil(d.bbox[3] + m));
          if(ex <= sx || ey <= sy) continue;
          gl.scissor(sx, sy, ex - sx, ey - sy);
          const wt = winTex[s.id] || {};
          if(A.SHAPEFX.draw(st, sfx, { d, info, s, rg: { x: rx, w: rw, H }, room, bw, opaque: s.opaque !== false, fftTex: R.fftTex, vp, link,
            roomTex: G.room.t, tsize: [W, H], genCur: wt.cur || null, genPrev: wt.prev || null })) sfxDone.add(s);
        }
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if(A.SHAPEFX.flushStrokes){
        gl.disable(gl.SCISSOR_TEST);
        A.SHAPEFX.flushStrokes(R, G.map, W, H, st, sfx);
        gl.bindFramebuffer(gl.FRAMEBUFFER, G.map.f); gl.viewport(0, 0, W, H);
        // 3b) shape stream: a procession of neon shapes around the room, across both projectors
        if(sfx.stream && A.SHAPEFX.drawStream){
          const sregs = regs.map(rg => { const ro = ROOM.outputs[rg.out]; if(!ro) return null; const wl = ROOM.walls[ro.wall] || ROOM.walls[0];
            return { x: Math.round(rg.x * W), w: Math.round(rg.w * W), H, room: { wc: new Float32Array([].concat(...ro.corners)), corners: ro.corners, wo: wl.origin, wu: wl.u, sOff: wl.sOff, sDir: wl.sDir } }; }).filter(Boolean);
          A.SHAPEFX.drawStream(R, st, sfx, sregs, W, H, G.map);
          gl.bindFramebuffer(gl.FRAMEBUFFER, G.map.f); gl.viewport(0, 0, W, H);
        }
        gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
    }
    const P = G.shape;
    gl.useProgram(P.p);
    const u = n => R._loc(P, n);
    R._bind(1, G.fill[0].t); R._bind(2, G.fill[1].t);
    gl.uniform1i(u('u_fill0'), 1); gl.uniform1i(u('u_fill1'), 2);
    gl.uniform1f(u('u_time'), st.t); gl.uniform1f(u('u_beat'), st.beat); gl.uniform1f(u('u_beatPos'), st.beatPos);
    gl.uniform1f(u('u_kick'), st.kick || 0); gl.uniform1f(u('u_snare'), st.snare); gl.uniform1f(u('u_hat'), st.hat);
    gl.uniform3fv(u('u_palA'), mpal[0]); gl.uniform3fv(u('u_palB'), mpal[1]); gl.uniform3fv(u('u_palC'), mpal[2]); gl.uniform3fv(u('u_palD'), mpal[3]);
    gl.uniform1f(u('u_tw'), W); gl.uniform1f(u('u_th'), H);
    R._bind(3, G.room.t); R._bind(4, G.sky.t); gl.uniform1i(u('u_show'), 3); gl.uniform1i(u('u_sky'), 4);
    gl.uniform1f(u('u_card'), E.open && E.card ? 1 : 0);
    for(const rg of regs){
      const rx = Math.round(rg.x * W), rw = Math.round(rg.w * W);
      const o = M.outputs[rg.out];
      gl.uniform2f(u('u_origin'), rx, 0);
      const sk = s => s.mask ? 2 : isSurf(s) && s.surf === 'ceiling' ? 0 : 1;      // ceilings first (walls cover the bent wall/ceiling joint), masks last
      const shapes = o.shapes.slice().sort((a, b) => sk(a) - sk(b));
      const surfL = hasSurf ? o.shapes.filter(s => isSurf(s) && shown(s)).map(s => { const d = derive(s, rw, H); return { s, a: surfAspect(s, d), cx: (d.P[0] + d.P[2] + d.P[4] + d.P[6]) / 4, vis: surfVis(d, rw, H) }; }) : [];
      const VW = surfL.length ? { cur: surfViews(surfL, SF.cur, rw / H), prev: SF.prev ? surfViews(surfL, SF.prev, rw / H) : null } : null;
      for(const s of shapes){
        if(sfxDone.has(s) || !shown(s)) continue;
        const d = derive(s, rw, H);
        if(d.n < 3) continue;
        const role = roleOf(s);
        const sp = VW && isSurf(s) ? (VW.prev ? [{ sv: VW.prev.get(s), w: 1 - sfe, add: false }, { sv: VW.cur.get(s), w: sfe, add: true }] : [{ sv: VW.cur.get(s), w: 1, add: false }]) : null;
        for(const ps of (sp || passes)){
        const pm = ps.map || map;
        const fm = sp ? { fill: 13, src: 0, border: s.border === 'auto' ? (E.open && E.card ? 1 : 0) : Math.max(0, BORDERS.indexOf(s.border)) } : resolveFill(s, role, pm);
        let lvl = 1, blvl = 1;
        if(sp){ lvl = ps.sv.src === 1 && !(E.open && E.card) ? .55 + .45 * Math.max(st.drop || 0, st.build || 0) : 1; blvl = fm.border ? 1 : 0; }   // the sky stays calm; no edge lines on room joints
        else if(role !== 'mask'){
          const pat = role === 'border' ? pm.patT : pm.patF;
          lvl = patLevel(pat, s._ord || 0, s._N || 1, st, pm.seed || 0);
          if(st.drop > .4) lvl = Math.max(lvl, st.drop);
          blvl = role === 'border' ? lvl : Math.max(.15, lvl);
          if(E.open && E.card){ lvl = .4; blvl = 1; }
        }
        const m = 30 + (u_bwPx(H) * 10);
        const sx = Math.max(rx, Math.floor(rx + d.bbox[0] - m)), sy = Math.max(0, Math.floor(d.bbox[1] - m));
        const ex = Math.min(rx + rw, Math.ceil(rx + d.bbox[2] + m)), ey = Math.min(H, Math.ceil(d.bbox[3] + m));
        if(ex <= sx || ey <= sy) continue;
        gl.scissor(sx, sy, ex - sx, ey - sy);
        gl.uniform2fv(u('u_pts'), d.P); gl.uniform1i(u('u_n'), d.n);
        gl.uniform2fv(u('u_hole'), d.H); gl.uniform1i(u('u_nh'), d.nh);
        gl.uniform2f(u('u_center'), d.center[0], d.center[1]);
        gl.uniform4f(u('u_bbox'), d.bbox[0], d.bbox[1], d.bbox[2], d.bbox[3]);
        gl.uniform1f(u('u_perim'), d.perim); gl.uniform1f(u('u_hperim'), d.hperim);
        gl.uniform1f(u('u_inset'), d.inset); gl.uniform1f(u('u_frameW'), d.frameW);
        gl.uniform1i(u('u_uvMode'), d.uvMode); gl.uniformMatrix3fv(u('u_qinv'), false, d.qinv);
        gl.uniform1i(u('u_fill'), fm.fill); gl.uniform1i(u('u_fillSrc'), fm.src);
        gl.uniform1i(u('u_border'), fm.border); gl.uniform1f(u('u_bw'), u_bwPx(H) * (s.bw || 1));
        const ppal = (DUO[pm.pal || 0] || DUO[0]).p;
        gl.uniform3fv(u('u_palA'), ppal[0]); gl.uniform3fv(u('u_palB'), ppal[1]); gl.uniform3fv(u('u_palC'), ppal[2]); gl.uniform3fv(u('u_palD'), ppal[3]);
        if(ps.add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(u('u_level'), lvl * st.master * ps.w); gl.uniform1f(u('u_blevel'), Math.max(blvl * st.master, role === 'border' ? (st.ember || 0) : 0) * ps.w);
        gl.uniform1f(u('u_hue'), (pm.hue || 0) + (pm.mono ? 0 : ((s._ord || 0) % 2) * .5 + (fm.fill === 2 ? Math.floor(hash(st.beatCount + (s._ord || 0)) * 2) * .5 : 0)));
        gl.uniform1i(u('u_mask'), role === 'mask' ? 1 : 0);
        gl.uniform1f(u('u_opaque'), s.opaque === false || ps.add ? 0 : 1);
        gl.uniform1f(u('u_sel'), E.open && E.sel === s ? 1 : 0);
        gl.uniform1f(u('u_blink'), st.strobeOk ? 1 : 0);
        if(sp){
          const v = ps.sv.v, sky = ps.sv.src === 1;
          gl.uniform1i(u('u_vsrc'), ps.sv.src);
          gl.uniform4f(u('u_view'), sky ? v[0] : rg.x + v[0] * rg.w, v[1], sky ? v[2] : v[2] * rg.w, v[3]);
          gl.uniform4f(u('u_clip'), sky ? 0 : rg.x, 0, sky ? 1 : rg.x + rg.w, 1);
          const sl = surfL.find(x => x.s === s); gl.uniform1f(u('u_aspect'), sl.a); gl.uniform4f(u('u_vis'), sl.vis[0], sl.vis[1], sl.vis[2], sl.vis[3]);
          gl.uniform3fv(u('u_ccol'), s.surf === 'ceiling' ? [1, .6, .1] : s.surf === 'side' ? [1, .2, .8] : [.1, .7, 1]);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
    }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    // 4) corner-pin warp per region -> screen (or sim output texture)
    const dstFb = A.SIM_MODE ? G.out : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstFb ? dstFb.f : null);
    const DW = dstFb ? W : ctx.canvas.width, DH = dstFb ? H : ctx.canvas.height;
    gl.viewport(0, 0, DW, DH);
    gl.useProgram(G.warp.p);
    R._bind(0, G.map.t);
    gl.uniform1i(R._loc(G.warp, 'u_src'), 0);
    for(const rg of regs){
      const o = M.outputs[rg.out];
      const Hm = sq2quad(o.warp);
      const dx = Math.round(rg.x * DW), dw = Math.round(rg.w * DW);
      gl.viewport(dx, 0, dw, DH);
      gl.uniformMatrix3fv(R._loc(G.warp, 'u_hinv'), false, colMajor(inv3(Hm)));
      gl.uniform4f(R._loc(G.warp, 'u_dst'), dx, 0, dw, DH);
      gl.uniform4f(R._loc(G.warp, 'u_srcRect'), rg.x, 0, rg.w, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if(A.SIM_MODE && A.sim) A.sim.draw(gl, G.out.t, R);
    drawOverlay(st);
    if(ctx.IS_OUTPUT) drawAlign();
  },

  onKey(e, remote){
    const code = e.code;
    if(code === 'KeyM' && !e.ctrlKey && !remote){ toggleEditor(); return true; }
    // L = MONSTER FACE on/off (room-wide moment; when the editor is closed)
    if(code === 'KeyL' && !E.open && !e.ctrlKey && !e.altKey && !e.metaKey && !ctx.IS_OUTPUT && A.SHAPEFX && A.SHAPEFX.monsterToggle){ const on = A.SHAPEFX.monsterToggle(); ctx.toast(on ? 'MONSTER FACE' : 'monster face off'); return true; }
    if(A.SIM_MODE && code === 'KeyY' && !remote){ const S = A.sim; if(S.flat){ S.flat = false; S.eye = false; } else if(!S.eye) S.eye = true; else { S.eye = false; S.flat = true; }
      ctx.toast(S.flat ? 'sim: flat outputs (editable)' : S.eye ? "sim: the projector's eye (how it looks from the projector)" : 'sim: 3D room (drag to orbit)'); return true; }
    if(!E.open || remote) return false;
    if(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return false;
    const sh = e.shiftKey, s = E.sel, step = sh ? 10 : 1;
    if((e.ctrlKey || e.metaKey) && code === 'KeyZ'){ if(undo.length){ M = normalize(JSON.parse(undo.pop())); E.sel = null; changed(); refreshProps(); } return true; }
    if((e.ctrlKey || e.metaKey) && code === 'KeyD'){ duplicate(); return true; }
    if((e.ctrlKey || e.metaKey) && code === 'KeyS'){ downloadJSON(); return true; }
    if(e.ctrlKey || e.metaKey || e.altKey) return false;
    switch(code){
      case 'Escape': if(E.draft) E.draft = null; else { E.sel = null; E.vsel = -1; refreshProps(); } return true;
      case 'Enter': if(E.draft && E.draft.pts.length >= 3) finishDraft(); return true;
      case 'Delete': case 'Backspace': deleteSel(); return true;
      case 'Tab': { const sl = M.outputs[E.out].shapes; if(sl.length){ const i = sl.indexOf(s); E.sel = sl[(i + (sh ? sl.length - 1 : 1)) % sl.length]; E.vsel = -1; refreshProps(); } return true; }
      case 'ArrowLeft': case 'ArrowRight': case 'ArrowUp': case 'ArrowDown': {
        if(!s) return true;
        const rg = regionOf(E.out), px = 1 / (rg.w * ctx.canvas.width), py = 1 / ctx.canvas.height;
        const dx = (code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0) * step * px, dy = (code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0) * step * py;
        snapshot();
        if(E.vsel >= 0){ const arr = E.vhole ? s.hole : s.pts; arr[E.vsel][0] += dx; arr[E.vsel][1] += dy; }
        else if(E.vsel === -2){ s.center[0] += dx; s.center[1] += dy; }
        else { s.pts.forEach(p => { p[0] += dx; p[1] += dy; }); if(s.hole) s.hole.forEach(p => { p[0] += dx; p[1] += dy; }); s.center[0] += dx; s.center[1] += dy; }
        changed(); refreshProps(); return true;
      }
      case 'KeyC': E.card = !E.card; refreshBar(); return true;
      case 'KeyK': setTool(E.tool === 'warp' ? 'select' : 'warp'); return true;
      case 'KeyV': setTool('select'); return true;
      case 'KeyL': setTool('poly'); return true;
      case 'KeyR': setTool('quad'); return true;
      case 'KeyE': setTool('frame'); return true;
      case 'KeyJ': API.dice(); return true;
    }
    return false;
  },
  debug(){
    const n = M.outputs.reduce((a, o) => a + o.shapes.length, 0);
    const m = MD.cur;
    return `mapping ${n} shapes  wall ${M.wall}${m ? '  pal:' + DUO[m.pal || 0].name + '  trims:' + m.patT + '/' + BORDERS[m.bord] + '  fills:' + m.patF + '/' + FILLS[m.fill] : ''}  ${MD.phase}\n` +
      (sfxOn() ? A.SHAPEFX.debug() : '');
  }
};
const u_bwPx = H => Math.max(2, H / 300);
function renderRoomLayer(R, st, W, H){
  const gl = R.gl, P = G.roomP, u = n => R._loc(P, n), rm = st.room;
  if(!R.check(P)) return;
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.room.f);
  gl.useProgram(P.p);
  gl.enable(gl.BLEND);
  const pal = st.pal;
  gl.uniform3fv(u('u_palA'), pal[0]); gl.uniform3fv(u('u_palB'), pal[1]); gl.uniform3fv(u('u_palC'), pal[2]); gl.uniform3fv(u('u_palD'), pal[3]);
  gl.uniform1i(u('u_mode'), rm.mode); gl.uniform1f(u('u_time'), st.t); gl.uniform1f(u('u_beat'), st.beat); gl.uniform1f(u('u_beatPos'), st.beatPos);
  gl.uniform1f(u('u_kick'), st.kick || 0); gl.uniform1f(u('u_snare'), st.snare); gl.uniform1f(u('u_hat'), st.hat); gl.uniform1f(u('u_bass'), st.L[0] ? st.L[0].bass : 0);
  gl.uniform1f(u('u_build'), st.build); gl.uniform1f(u('u_drop'), st.drop); gl.uniform1f(u('u_dir'), rm.dir); gl.uniform1f(u('u_seed'), rm.seed); gl.uniform1f(u('u_n'), rm.n);
  gl.uniform1f(u('u_perim'), ROOM.perim); gl.uniform3fv(u('u_viewer'), ROOM.viewer); gl.uniform3fv(u('u_corner'), ROOM.corner);
  gl.uniform3fv(u('u_rmin'), ROOM.rmin); gl.uniform3fv(u('u_rmax'), ROOM.rmax);
  for(const rg of regions()){
    const o = ROOM.outputs[rg.out]; if(!o) continue;
    const w = ROOM.walls[o.wall] || ROOM.walls[0];
    const rx = Math.round(rg.x * W), rw = Math.round(rg.w * W);
    gl.viewport(rx, 0, rw, H);
    // dim the base visuals so the travelling effect reads (dark-dominant), then add the effect
    gl.blendColor(0, 0, 0, 1 - .75 * rm.amt); gl.blendFunc(gl.ZERO, gl.CONSTANT_ALPHA);
    gl.uniform1f(u('u_amt'), 0.); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform3fv(u('u_c'), new Float32Array([].concat(...o.corners)));
    gl.uniform2f(u('u_origin'), rx, 0); gl.uniform2f(u('u_rsize'), rw, H);
    gl.uniform3fv(u('u_wo'), w.origin); gl.uniform3fv(u('u_wu'), w.u); gl.uniform1f(u('u_sOff'), w.sOff); gl.uniform1f(u('u_sDir'), w.sDir);
    gl.uniform1f(u('u_amt'), rm.amt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.disable(gl.BLEND);
}
function resolveFill(s, role, map){
  let fill, border, src = map.fillSrc || 0;
  if(role === 'mask') return { fill: 0, border: 0, src };
  if(s.fill !== 'auto'){ fill = Math.max(0, FILLS.indexOf(s.fill)); if(s.fill === 'generator' && s.fillSrc !== undefined) src = s.fillSrc; }
  else fill = role === 'border' ? (map.fillT || 0) : map.fill;
  if(s.border !== 'auto') border = Math.max(0, BORDERS.indexOf(s.border));
  else border = role === 'border' ? map.bord : map.bordF;
  return { fill, border, src };
}

// ------------------------------------------------------------------ editor
function regionOf(out){ return regions().find(r => r.out === out) || regions()[0]; }
function toggleEditor(force){
  E.open = force !== undefined ? force : !E.open;
  document.body.classList.toggle('mapping', E.open);
  E.bar.style.display = E.open ? 'flex' : 'none';
  E.props.style.display = E.open ? 'block' : 'none';
  E.ov.style.display = E.open ? 'block' : 'none';
  if(A.SIM_MODE && A.sim && E.open) A.sim.flat = true;
  ctx.toast(E.open ? 'MAPPING EDITOR - L polygon, R quad, E frame, K corner-pin, C test card, M exit' : 'mapping editor closed');
  refreshProps();
}
function setTool(t){ E.tool = t; E.draft = null; refreshBar(); }

// window-normalized mouse -> region + content coords
function mouseToContent(ev){
  const r = ctx.canvas.getBoundingClientRect();
  const wx = (ev.clientX - r.left) / r.width, wy = (ev.clientY - r.top) / r.height;
  const regs = regions();
  let rg = regs.find(g => wx >= g.x && wx < g.x + g.w) || regs[0];
  if(E.drag && E.drag.out !== undefined) rg = regs.find(g => g.out === E.drag.out) || rg;
  const lx = (wx - rg.x) / rg.w, ly = wy;
  const o = M.outputs[rg.out];
  const c = apply(inv3(sq2quad(o.warp)), lx, ly);
  return { rg, out: rg.out, lx, ly, cx: c[0], cy: c[1], sx: ev.clientX - r.left, sy: ev.clientY - r.top, W: r.width, H: r.height };
}
// content coords -> overlay css px
function contentToScreen(out, cx, cy){
  const rg = regionOf(out), o = M.outputs[out];
  const l = apply(sq2quad(o.warp), cx, cy);
  const r = E.ov.getBoundingClientRect();
  return [(rg.x + l[0] * rg.w) * r.width, l[1] * r.height];
}
function pxDist(out, a, b){ const p = contentToScreen(out, a[0], a[1]); return Math.hypot(p[0] - b[0], p[1] - b[1]); }
function pointInPoly(poly, x, y){ let c = false; for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){ const a = poly[i], b = poly[j]; if((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function snapPoint(out, c, m, exclude){
  if(m.alt || !E.snap) return c;
  let best = null, bd = 12;
  M.outputs[out].shapes.forEach(s => [s.pts, s.hole || []].forEach(arr => arr.forEach(p => {
    if(p === exclude) return;
    const d = pxDist(out, p, [m.sx, m.sy]); if(d < bd){ bd = d; best = p; }
  })));
  if(best) return [best[0], best[1]];
  if(E.grid) return [Math.round(c[0] * 64) / 64, Math.round(c[1] * 36) / 36];
  return c;
}

function onDown(ev){
  if(!E.open || ev.button !== 0) return;
  const m = mouseToContent(ev); m.alt = ev.altKey;
  E.out = m.out;
  const o = M.outputs[m.out];
  if(E.tool === 'warp'){
    let bi = -1, bd = 25;
    o.warp.forEach((p, i) => { const d = Math.hypot((m.rg.x + p[0] * m.rg.w) * m.W - m.sx, p[1] * m.H - m.sy); if(d < bd){ bd = d; bi = i; } });
    if(bi >= 0){ snapshot(); E.drag = { kind: 'warp', i: bi, out: m.out }; }
    return;
  }
  if(E.tool === 'poly'){
    let c = snapPoint(m.out, [m.cx, m.cy], m);
    if(!E.draft) E.draft = { out: m.out, pts: [] };
    const d = E.draft;
    if(ev.shiftKey && d.pts.length){ const pr = d.pts[d.pts.length - 1]; if(Math.abs(c[0] - pr[0]) * m.rg.w * m.W > Math.abs(c[1] - pr[1]) * m.H) c[1] = pr[1]; else c[0] = pr[0]; }
    if(d.pts.length >= 3 && pxDist(m.out, d.pts[0], [m.sx, m.sy]) < 12){ finishDraft(); return; }
    if(d.pts.length < MAXV) d.pts.push(c);
    return;
  }
  if(E.tool === 'quad' || E.tool === 'frame'){
    const c = snapPoint(m.out, [m.cx, m.cy], m);
    E.drag = { kind: 'rect', out: m.out, a: c, b: c };
    return;
  }
  // select tool: handles of selected shape, then any vertex, then shape body
  const tryHandles = s => {
    let hit = null;
    s.pts.forEach((p, i) => { if(!hit && pxDist(m.out, p, [m.sx, m.sy]) < 9) hit = { s, i, hole: false }; });
    (s.hole || []).forEach((p, i) => { if(!hit && pxDist(m.out, p, [m.sx, m.sy]) < 9) hit = { s, i, hole: true }; });
    if(!hit && pxDist(m.out, s.center, [m.sx, m.sy]) < 9) hit = { s, i: -2 };
    return hit;
  };
  let hit = E.sel && o.shapes.includes(E.sel) ? tryHandles(E.sel) : null;
  if(!hit) for(const s of o.shapes.slice().reverse()){ hit = tryHandles(s); if(hit) break; }
  if(hit){
    snapshot();
    E.sel = hit.s; E.vsel = hit.i; E.vhole = !!hit.hole;
    if(ev.detail === 2 && hit.i >= 0){ const arr = hit.hole ? hit.s.hole : hit.s.pts; if(arr.length > 3){ arr.splice(hit.i, 1); E.vsel = -1; changed(); } refreshProps(); return; }
    E.drag = { kind: hit.i === -2 ? 'center' : 'vertex', out: m.out };
    refreshProps(); return;
  }
  // alt-click on selected edge inserts a vertex
  if(ev.altKey && E.sel){
    const s = E.sel; let bi = -1, bd = 10;
    for(let i = 0; i < s.pts.length; i++){
      const a = contentToScreen(m.out, ...s.pts[i]), b = contentToScreen(m.out, ...s.pts[(i + 1) % s.pts.length]);
      const bx = b[0] - a[0], by = b[1] - a[1], h = clamp(((m.sx - a[0]) * bx + (m.sy - a[1]) * by) / (bx * bx + by * by + 1e-6), 0, 1);
      const d = Math.hypot(m.sx - a[0] - bx * h, m.sy - a[1] - by * h);
      if(d < bd){ bd = d; bi = i; }
    }
    if(bi >= 0 && s.pts.length < MAXV){ snapshot(); s.pts.splice(bi + 1, 0, [m.cx, m.cy]); if(s.type === 'quad') s.type = 'poly'; changed(); refreshProps(); }
    return;
  }
  const body = o.shapes.slice().reverse().find(s => pointInPoly(s.pts, m.cx, m.cy));
  if(body){ snapshot(); E.sel = body; E.vsel = -1; E.drag = { kind: 'move', out: m.out, last: [m.cx, m.cy] }; refreshProps(); return; }
  E.sel = null; E.vsel = -1; refreshProps();
}
function onMove(ev){
  if(!E.open) return;
  const m = mouseToContent(ev); m.alt = ev.altKey;
  E.mouse = [m.sx, m.sy]; E.hoverOut = m.out;
  const d = E.drag; if(!d) return;
  if(d.kind === 'warp'){
    const rg = regionOf(d.out);
    M.outputs[d.out].warp[d.i] = [clamp((m.sx / m.W - rg.x) / rg.w, -.5, 1.5), clamp(m.sy / m.H, -.5, 1.5)];
    changed(); return;
  }
  if(d.kind === 'rect'){ d.b = snapPoint(d.out, [m.cx, m.cy], m); return; }
  const s = E.sel; if(!s) return;
  if(d.kind === 'vertex'){ const arr = E.vhole ? s.hole : s.pts; const p = arr[E.vsel]; const c = snapPoint(d.out, [m.cx, m.cy], m, p); p[0] = c[0]; p[1] = c[1]; }
  else if(d.kind === 'center'){ s.center = [m.cx, m.cy]; }
  else if(d.kind === 'move'){
    const dx = m.cx - d.last[0], dy = m.cy - d.last[1]; d.last = [m.cx, m.cy];
    s.pts.forEach(p => { p[0] += dx; p[1] += dy; }); if(s.hole) s.hole.forEach(p => { p[0] += dx; p[1] += dy; }); s.center[0] += dx; s.center[1] += dy;
  }
  changed(); refreshProps(true);
}
function onUp(){
  const d = E.drag; E.drag = null;
  if(!d) return;
  if(d.kind === 'rect'){
    const [x0, y0] = [Math.min(d.a[0], d.b[0]), Math.min(d.a[1], d.b[1])], [x1, y1] = [Math.max(d.a[0], d.b[0]), Math.max(d.a[1], d.b[1])];
    if((x1 - x0) < .005 || (y1 - y0) < .005) return;
    snapshot();
    const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const n = M.outputs[d.out].shapes.length + 1;
    let s;
    if(E.tool === 'frame'){
      const ix = (x1 - x0) * .14, iy = (y1 - y0) * .1, k = Math.min(ix * 1.0, iy * 1.78);
      const kx = Math.min(ix, k), ky = Math.min(iy, k);
      s = { name: 'frame ' + n, tag: 'window', group: 'trims', type: 'frame', pts, hole: [[x0 + kx, y0 + ky], [x1 - kx, y0 + ky], [x1 - kx, y1 - ky], [x0 + kx, y1 - ky]] };
    } else s = { name: 'quad ' + n, tag: 'other', group: 'panels', type: 'quad', pts };
    fixShape(s);
    M.outputs[d.out].shapes.push(s); E.sel = s; E.vsel = -1; E.out = d.out;
    changed(); refreshProps();
  }
}
function finishDraft(){
  const d = E.draft; E.draft = null;
  if(!d || d.pts.length < 3) return;
  snapshot();
  const s = fixShape({ name: 'poly ' + (M.outputs[d.out].shapes.length + 1), tag: 'other', group: 'panels', type: d.pts.length === 4 ? 'quad' : 'poly', pts: d.pts });
  M.outputs[d.out].shapes.push(s); E.sel = s; E.vsel = -1;
  changed(); refreshProps();
}
function duplicate(){
  const s = E.sel; if(!s) return;
  snapshot();
  const c = fixShape(JSON.parse(JSON.stringify(Object.assign({}, s, { _d: undefined, _k: undefined, id: undefined }))));
  c.id = newId(); c.name = s.name + ' copy';
  const off = .02; c.pts.forEach(p => { p[0] += off; p[1] += off; }); if(c.hole) c.hole.forEach(p => { p[0] += off; p[1] += off; }); c.center[0] += off; c.center[1] += off;
  M.outputs[E.out].shapes.push(c); E.sel = c; changed(); refreshProps();
}
function deleteSel(){
  const s = E.sel; if(!s) return;
  snapshot();
  if(E.vsel >= 0){ const arr = E.vhole ? s.hole : s.pts; if(arr.length > 3){ arr.splice(E.vsel, 1); E.vsel = -1; if(s.type === 'quad') s.type = 'poly'; changed(); refreshProps(); return; } }
  M.outputs.forEach(o => { const i = o.shapes.indexOf(s); if(i >= 0) o.shapes.splice(i, 1); });
  E.sel = null; E.vsel = -1; changed(); refreshProps();
}
function downloadJSON(){
  const clean = JSON.parse(JSON.stringify(M, (k, v) => (k === '_d' || k === '_k' || k === '_ord' || k === '_N' || k === '_texId') ? undefined : v));
  const blob = new Blob([JSON.stringify(clean, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'aeiou-mapping.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  ctx.toast('mapping downloaded');
}

// ------------------------------------------------------------------ editor DOM
function el(tag, attrs, parent, html){ const e = document.createElement(tag); Object.assign(e, attrs || {}); if(html !== undefined) e.innerHTML = html; if(parent) parent.appendChild(e); return e; }
function buildEditorDom(){
  const ov = el('canvas', { id: 'mapov' }, document.body);
  E.ov = ov; E.ox = ov.getContext('2d');
  ov.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  ov.addEventListener('dblclick', () => { if(E.draft && E.draft.pts.length >= 3) finishDraft(); });
  const bar = el('div', { id: 'mapbar' }, document.body); E.bar = bar;
  const tools = [['select', 'Select (V)'], ['poly', 'Polygon (L)'], ['quad', 'Quad (R)'], ['frame', 'Frame (E)'], ['warp', 'Corner-pin (K)']];
  tools.forEach(([t, l]) => { const b = el('button', { textContent: l }, bar); b.dataset.tool = t; b.onclick = () => setTool(t); });
  const sep = () => el('span', { className: 'sep' }, bar);
  sep();
  const card = el('button', { textContent: 'Test card (C)' }, bar); card.onclick = () => { E.card = !E.card; refreshBar(); }; card.dataset.card = 1;
  const snap = el('button', { textContent: 'Magnet' }, bar); snap.onclick = () => { E.snap = !E.snap; refreshBar(); }; snap.dataset.snap = 1;
  const grid = el('button', { textContent: 'Grid snap' }, bar); grid.onclick = () => { E.grid = !E.grid; refreshBar(); }; grid.dataset.grid = 1;
  sep();
  const wall = el('select', { title: 'Area outside the shapes' }, bar);
  [['auto', 'Wall: auto (full, dims in breakdowns)'], ['full', 'Wall: full visuals'], ['dim', 'Wall: dimmed'], ['black', 'Wall: black']].forEach(([v, l]) => el('option', { value: v, textContent: l }, wall));
  wall.onchange = () => { snapshot(); M.wall = wall.value; changed(); wall.blur(); }; E.wallSel = wall;
  const dim = el('input', { type: 'range', min: 0, max: 1, step: .05, title: 'wall dim level' }, bar);
  dim.oninput = () => { M.wallDim = +dim.value; changed(); }; E.dimIn = dim;
  sep();
  const surf = el('select', { title: 'What the room surfaces (quads with fill: show) play' }, bar);
  [['auto', 'Surfaces: auto (director)'], ['same', 'Surfaces: 3 screens in sync'], ['pano', 'Surfaces: combined (one mural)'], ['mirror', 'Surfaces: mirror walls + sky ceiling'], ['one', 'Surfaces: projector view (crowd at the projector)']].forEach(([v, l]) => el('option', { value: v, textContent: l }, surf));
  surf.onchange = () => { snapshot(); M.surfMode = surf.value; changed(); surf.blur(); }; E.surfSel = surf;
  const rs = el('button', { textContent: '+ Room surfaces', title: 'Add ceiling + left wall + right wall quads that show the show perspective-corrected' }, bar);
  rs.onclick = () => { snapshot(); const o = M.outputs[E.out], q = (name, surf, pts) => o.shapes.push(fixShape({ name, tag: 'wall', group: 'surfaces', type: 'quad', fill: 'show', surf, pts }));
    q('ceiling', 'ceiling', [[0, 0], [1, 0], [1, .3], [0, .3]]); q('left wall', 'side', [[0, .3], [.33, .3], [.33, 1], [0, 1]]); q('right wall', 'main', [[.33, .3], [1, .3], [1, 1], [.33, 1]]);
    changed(); refreshProps(); ctx.toast('3 surfaces added: drag their corners onto the room (C = test card)'); };
  if(!ctx.IS_OUTPUT && !A.SIM_MODE){
    const split = el('select', { title: 'Mapping outputs in this window' }, bar);
    [[2, '2 outputs (L/R halves)'], [1, '1 output (whole window)']].forEach(([v, l]) => el('option', { value: v, textContent: l }, split));
    split.onchange = () => { snapshot(); M.split = +split.value; changed(); split.blur(); }; E.splitSel = split;
  }
  sep();
  el('button', { textContent: 'Dice', title: 'New sequencer pattern (J)' }, bar).onclick = () => API.dice();
  el('button', { textContent: 'Save JSON' }, bar).onclick = downloadJSON;
  const fi = el('input', { type: 'file', accept: '.json,application/json' }, bar); fi.style.display = 'none';
  fi.onchange = () => { const f = fi.files[0]; if(!f) return; f.text().then(t => { snapshot(); M = normalize(JSON.parse(t)); E.sel = null; changed(); refreshProps(); ctx.toast('mapping loaded'); }).catch(e => ctx.toast('bad JSON: ' + e.message)); fi.value = ''; };
  el('button', { textContent: 'Load JSON' }, bar).onclick = () => fi.click();
  el('button', { textContent: 'Sim-room preset', title: 'Load mappings/sim-room.json' }, bar).onclick = () => {
    fetch('mappings/sim-room.json').then(r => r.json()).then(j => { snapshot(); M = normalize(j); E.sel = null; changed(); refreshProps(); ctx.toast('sim-room mapping loaded'); })
      .catch(() => { if(A.simRoom){ snapshot(); M = normalize(A.simRoom.buildMapping()); changed(); refreshProps(); } else ctx.toast('could not load preset'); });
  };
  el('button', { textContent: 'Clear output' }, bar).onclick = () => { if(confirm('Delete all shapes and the corner-pin of output ' + E.out + '?')){ snapshot(); M.outputs[E.out] = { warp: IDW(), shapes: [] }; E.sel = null; changed(); refreshProps(); } };
  el('button', { textContent: 'Undo' }, bar).onclick = () => API.onKey({ code: 'KeyZ', ctrlKey: true }, false);
  el('button', { textContent: 'Close (M)' }, bar).onclick = () => toggleEditor(false);
  E.props = el('div', { id: 'mapprops' }, document.body);
  E.bar.style.display = 'none'; E.props.style.display = 'none'; ov.style.display = 'none';
  refreshBar();
}
function refreshBar(){
  if(!E.bar) return;
  E.bar.querySelectorAll('button[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === E.tool));
  E.bar.querySelectorAll('button[data-card]').forEach(b => b.classList.toggle('on', E.card));
  E.bar.querySelectorAll('button[data-snap]').forEach(b => b.classList.toggle('on', E.snap));
  E.bar.querySelectorAll('button[data-grid]').forEach(b => b.classList.toggle('on', E.grid));
  if(E.wallSel) E.wallSel.value = M.wall;
  if(E.surfSel) E.surfSel.value = M.surfMode || 'auto';
  if(E.dimIn) E.dimIn.value = M.wallDim;
  if(E.splitSel) E.splitSel.value = M.split;
}
function refreshProps(light){
  if(!E.props || !E.open) return;
  refreshBar();
  const s = E.sel;
  const P = E.props;
  if(light && s && P.dataset.id === s.id){
    const vx = P.querySelector('#mpVX'), vy = P.querySelector('#mpVY');
    if(vx && E.vsel >= 0){ const arr = E.vhole ? s.hole : s.pts, rg = regionOf(E.out); vx.value = Math.round(arr[E.vsel][0] * rg.w * ctx.canvas.width); vy.value = Math.round(arr[E.vsel][1] * ctx.canvas.height); }
    return;
  }
  P.dataset.id = s ? s.id : '';
  const o = M.outputs[E.out];
  if(!s){
    P.innerHTML = `<div class="mh">OUTPUT ${E.out} &middot; ${o.shapes.length} shapes</div>
      <div class="small">Click a shape to edit. Draw with Polygon / Quad / Frame.<br>Drag vertices (magnet snaps to neighbours, Alt = free).<br>
      Arrows nudge 1px (Shift 10px) &middot; Tab next shape &middot; Ctrl+D duplicate &middot; Del delete &middot; Ctrl+Z undo &middot; Alt+click edge = add vertex &middot; double-click vertex = remove.<br>
      Door/window trims: thin quads (sides + top) tagged <b>trim</b>; openings, panes, table top: separate shapes tagged pane/door/table.</div>
      <div class="mh">SHAPES</div>` + o.shapes.map((x, i) => `<div class="li" data-i="${i}">${x.mask ? '&#9632; ' : ''}${esc(x.name)} <span class="small">${x.tag}/${x.group}${sfxLabel(x)}</span></div>`).join('');
    P.querySelectorAll('.li').forEach(d => d.onclick = () => { E.sel = o.shapes[+d.dataset.i]; E.vsel = -1; refreshProps(); });
    const rp = ROOM.params, oo = rp.out[E.out] || {};
    const num = (id, v, st) => `<input id="${id}" type="number" step="${st || .1}" value="${+(+v).toFixed(2)}">`;
    P.insertAdjacentHTML('beforeend', `<div class="mh">ROOM (metres)${ROOM.fixed ? ' - simulator geometry' : ''}</div>` + (ROOM.fixed ? '<div class="small">Exact projector geometry from the simulator.</div>' :
      `<label>wall A width ${num('rmWA', rp.wA)}</label><label>wall B width ${num('rmWB', rp.wB)}</label><label>height ${num('rmH', rp.h)}</label>
       <label>corner angle deg ${num('rmAng', rp.angle, 1)}</label>
       <div class="mh">OUTPUT ${E.out} COVERS</div>
       <label>wall <select id="rmWall"><option value="0"${oo.wall === 0 ? ' selected' : ''}>A</option><option value="1"${oo.wall === 1 ? ' selected' : ''}>B</option></select></label>
       <label>from (m) ${num('rmU0', oo.u0)}</label><label>to (m) ${num('rmU1', oo.u1)}</label><label>bottom (m) ${num('rmV0', oo.v0)}</label><label>top (m) ${num('rmV1', oo.v1)}</label>
       <div class="small">The output's corner-pinned rectangle = this wall area. Sweet spot: ${ROOM.viewer.map(v => v.toFixed(1)).join(', ')} m.</div>`));
    const setR = (k, f) => { const e = P.querySelector('#' + k); if(e) e.onchange = () => { snapshot(); M.room = M.room || {}; M.room.params = Object.assign(defaultRoomParams(), M.room.params || {}); f(+e.value, M.room.params); ROOM = deriveRoom(M.room); changed(); }; };
    setR('rmWA', (v, p) => p.wA = v); setR('rmWB', (v, p) => p.wB = v); setR('rmH', (v, p) => p.h = v); setR('rmAng', (v, p) => p.angle = v);
    const so = k => (v, p) => { p.out = p.out.map(x => Object.assign({}, x)); p.out[E.out][k] = v; };
    setR('rmWall', so('wall')); setR('rmU0', so('u0')); setR('rmU1', so('u1')); setR('rmV0', so('v0')); setR('rmV1', so('v1'));
    return;
  }
  const opt = (arr, v) => arr.map(x => `<option value="${x}"${x === v ? ' selected' : ''}>${x}</option>`).join('');
  const groups = [...new Set(M.outputs.flatMap(q => q.shapes.map(x => x.group)))];
  const gens = A.GENS.map((g, i) => `<option value="${i}"${s.fillSrc === i ? ' selected' : ''}>${g.name}</option>`).join('');
  P.innerHTML = `<div class="mh">SHAPE (output ${E.out})</div>
    <label>name <input id="mpName" type="text" value="${esc(s.name)}"></label>
    <label>tag <select id="mpTag">${opt(TAGS, s.tag)}</select></label>
    <label>group <input id="mpGroup" type="text" list="mpGroups" value="${esc(s.group)}"><datalist id="mpGroups">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
    <label>role <select id="mpRole">${opt(['auto', 'border', 'fill'], s.role)}</select></label>
    <label>fill <select id="mpFill">${opt(['auto'].concat(FILLS), s.fill)}</select></label>
    ${s.fill === 'show' ? `<label>surface <select id="mpSurf">${opt(['main', 'side', 'ceiling'], s.surf || 'main')}</select></label>
    <label>real width / height <input id="mpAsp" type="number" step="0.05" min="0.2" max="8" value="${s.aspect || ''}" placeholder="auto ${surfAspect(s, derive(s, regionOf(E.out).w * ctx.canvas.width, ctx.canvas.height)).toFixed(2)}"></label>
    <div class="small">${s.pts.length !== 4 ? '<b>needs exactly 4 corners</b> ' : ''}Test card (C): put the 4 corners on a real rectangle of this surface (they may go past the screen edge: arrow keys or vertex x/y), then set width/height until the circle is round.</div>` : ''}
    <label>border <select id="mpBorder">${opt(['auto'].concat(BORDERS), s.border)}</select></label>
    <label>chase order <input id="mpOrder" type="number" value="${s.order !== undefined ? s.order : ''}" placeholder="auto (left to right)"></label>
    <label>line width <input id="mpBw" type="range" min="0.3" max="4" step="0.1" value="${s.bw || 1}"></label>
    <label class="cb"><input id="mpMask" type="checkbox"${s.mask ? ' checked' : ''}> mask (blacks out what is under it)</label>
    <label class="cb"><input id="mpOpaque" type="checkbox"${s.opaque !== false ? ' checked' : ''}> opaque (hide wall visuals inside)</label>
    ${sfxPropsHtml(s)}
    ${E.vsel >= 0 ? `<div class="mh">VERTEX ${E.vsel}${E.vhole ? ' (hole)' : ''} px</div><label>x <input id="mpVX" type="number"></label><label>y <input id="mpVY" type="number"></label>` : ''}
    <div class="row"><button id="mpDup">Duplicate</button><button id="mpDel">Delete</button><button id="mpDesel">Done</button></div>
    <div class="small">${s.type} &middot; ${s.pts.length} pts${s.hole ? ' + ' + s.hole.length + ' hole pts' : ''} &middot; drag the &#10010; to move the effect centre</div>`;
  const q = id => P.querySelector(id);
  const on = (id, f) => { const e = q(id); if(e){ e.addEventListener('change', () => { snapshot(); f(e); changed(); }); } };
  on('#mpName', e => s.name = e.value); on('#mpTag', e => s.tag = e.value); on('#mpGroup', e => s.group = e.value || 'default');
  on('#mpRole', e => s.role = e.value); on('#mpFill', e => { s.fill = e.value; setTimeout(refreshProps); });
  on('#mpSurf', e => s.surf = e.value); on('#mpAsp', e => { if(+e.value > 0) s.aspect = +e.value; else delete s.aspect; }); on('#mpBorder', e => s.border = e.value);
  on('#mpOrder', e => { if(e.value === '') delete s.order; else s.order = +e.value; });
  on('#mpBw', e => s.bw = +e.value); on('#mpMask', e => s.mask = e.checked); on('#mpOpaque', e => s.opaque = e.checked);
  const vx = q('#mpVX'), vy = q('#mpVY');
  if(vx){
    const arr = E.vhole ? s.hole : s.pts, rg = regionOf(E.out);
    vx.value = Math.round(arr[E.vsel][0] * rg.w * ctx.canvas.width); vy.value = Math.round(arr[E.vsel][1] * ctx.canvas.height);
    const upd = () => { snapshot(); arr[E.vsel][0] = +vx.value / (rg.w * ctx.canvas.width); arr[E.vsel][1] = +vy.value / ctx.canvas.height; changed(); };
    vx.onchange = upd; vy.onchange = upd;
  }
  q('#mpDup').onclick = duplicate; q('#mpDel').onclick = deleteSel; q('#mpDesel').onclick = () => { E.sel = null; E.vsel = -1; refreshProps(); };
  sfxPropsBind(s, P);
}
function sfxLabel(s){ if(!sfxOn()) return ''; const inf = shapeInfos().byId[s.id]; if(!inf) return ''; const a = A.SHAPEFX.SD.asg[s.id]; return ' [' + (s.cls ? s.cls : inf.cls) + (s.fxLock ? ' LOCK ' : ' ') + (a ? A.SHAPEFX.name(a.fx) : '') + ']'; }
// ---- shape-FX editor section: detected class (editable), effect lock, preview cycle, suggestions
function sfxPropsHtml(s){
  if(!A.SHAPECLASS || !A.SHAPEFX) return '';
  const inf = shapeInfos().byId[s.id];
  const SC = A.SHAPECLASS;
  if(!inf) return `<div class="mh">SHAPE FX</div><div class="small">${sfxShape(s) ? 'analysing...' : 'manual fill/border or mask: classic renderer'}</div>`;
  const m = inf.m;
  const clsOpt = ['auto'].concat(SC.CLASSES).map(c => `<option value="${c}"${(s.cls || 'auto') === c ? ' selected' : ''}>${c === 'auto' ? 'auto (' + inf.auto + ')' : SC.CLASS_LABEL[c]}</option>`).join('');
  const sug = A.SHAPEFX.suggest(inf);
  const lockOpt = '<option value="">none (director)</option>' + sug.map(x => `<option value="${x.id}"${s.fxLock === x.id ? ' selected' : ''}>${x.id} (${x.cat})</option>`).join('');
  const cur = A.SHAPEFX.SD.asg[s.id];
  return `<div class="mh">SHAPE FX</div>
    <div class="small">detected <b>${inf.auto}</b>${inf.kind ? ' &middot; ' + inf.kind : ''} &middot; ${m.w.toFixed(2)}&times;${m.h.toFixed(2)} m &middot; ${m.corners} corners &middot; thin ${m.thinness.toFixed(2)} &middot; convex ${m.convexity.toFixed(2)}${inf.parent ? ' &middot; inside frame' : ''} &middot; ${inf.nb.length} neighbours<br>
    now: <b id="mpFxNow">${cur ? A.SHAPEFX.name(cur.fx) : '-'}</b></div>
    <label>class <select id="mpCls">${clsOpt}</select></label>
    <label>effect lock <select id="mpLock">${lockOpt}</select></label>
    <div class="row"><button id="mpPrev" title="Preview the next suggested effect on this shape (32 beats)">Preview next</button><button id="mpSug">Suggest</button></div>
    <div id="mpSugList" class="small"></div>`;
}
function sfxPropsBind(s, P){
  const q = id => P.querySelector(id);
  const c = q('#mpCls'); if(!c) return;
  c.onchange = () => { snapshot(); if(c.value === 'auto') delete s.cls; else s.cls = c.value; changed(); refreshProps(); };
  const l = q('#mpLock');
  l.onchange = () => { snapshot(); if(l.value) s.fxLock = l.value; else delete s.fxLock; changed(); refreshProps(); };
  const st = () => (A.ctl && A.ctl.state) || null;
  q('#mpPrev').onclick = () => {
    const inf = shapeInfos().byId[s.id]; if(!inf) return;
    const sug = A.SHAPEFX.suggest(inf).slice(0, 24);
    E.prevIdx = ((E.prevIdx === undefined ? -1 : E.prevIdx) + 1) % Math.max(1, sug.length);
    const pick = sug[E.prevIdx]; if(!pick) return;
    A.SHAPEFX.preview(s.id, pick.id, st()); ctx.toast('preview: ' + pick.id);
    const now = q('#mpFxNow'); if(now) now.textContent = pick.id;
  };
  q('#mpSug').onclick = () => {
    const inf = shapeInfos().byId[s.id]; if(!inf) return;
    const L = A.SHAPEFX.suggest(inf).slice(0, 8);
    const box = q('#mpSugList');
    box.innerHTML = L.map(x => `<div class="li" data-id="${x.id}">${x.id} <span class="small">${x.cat} ${x.s.toFixed(2)}</span> <a data-lock="${x.id}" href="#">lock</a></div>`).join('');
    box.querySelectorAll('.li').forEach(d => d.onclick = ev => {
      if(ev.target.dataset.lock){ ev.preventDefault(); snapshot(); s.fxLock = ev.target.dataset.lock; changed(); refreshProps(); return; }
      A.SHAPEFX.preview(s.id, d.dataset.id, st()); ctx.toast('preview: ' + d.dataset.id);
    });
  };
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ------------------------------------------------------------------ VENUE ALIGNMENT VIEW (output windows; driven by the Studio)
// ALIGN: black + every shape as a thin bright outline with vertex dots and index numbers, selected shape highlighted,
// rubber band of the shape being drawn, mirrored laptop cursor. GRID: test card for keystone / corner-pin. LIVE: the show.
const AL = { mode: 'live', d: null, t: 0, cv: null, cx: null };
function drawAlign(){
  const on = AL.mode !== 'live' && AL.d && performance.now() - AL.t < 5000;
  if(!on){ if(AL.cv) AL.cv.style.display = 'none'; return; }
  if(!AL.cv){ AL.cv = document.createElement('canvas'); Object.assign(AL.cv.style, { position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', zIndex: 99999, pointerEvents: 'none', background: '#000' }); document.body.appendChild(AL.cv); AL.cx = AL.cv.getContext('2d'); }
  const cv = AL.cv, x = AL.cx, dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  if(cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  cv.style.display = 'block';
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  const d = AL.d, grid = AL.mode === 'grid';
  for(const rg of regions()){
    const out = rg.out, o = d.outputs && d.outputs[out]; if(!o) continue;
    const Hm = sq2quad(o.warp || IDW());
    const T = (cx, cy) => { const l = apply(Hm, cx, cy); return [(rg.x + l[0] * rg.w) * W, l[1] * H]; };
    const poly = (pts, close) => { x.beginPath(); pts.forEach((p, i) => { const s = T(p[0], p[1]); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); if(close) x.closePath(); x.stroke(); };
    const lk = Math.max(1, H / 540);                   // projector-bright lines: thickness scales with the output resolution (1080p: x2)
    if(grid){
      for(let i = 0; i <= 16; i++){ x.lineWidth = (i % 4 === 0 ? 1.6 : 1) * lk; x.strokeStyle = i % 4 === 0 ? '#fff' : 'rgba(255,255,255,.8)'; poly([[i / 16, 0], [i / 16, 1]]); }
      for(let j = 0; j <= 9; j++){ x.lineWidth = (j % 3 === 0 ? 1.6 : 1) * lk; x.strokeStyle = j % 3 === 0 ? '#fff' : 'rgba(255,255,255,.8)'; poly([[0, j / 9], [1, j / 9]]); }
      x.strokeStyle = '#ff3d7f'; x.lineWidth = 4; poly([[0, 0], [1, 0], [1, 1], [0, 1]], true);
      x.strokeStyle = '#3dffb1'; x.lineWidth = 2; poly([[0, 0], [1, 1]]); poly([[1, 0], [0, 1]]);
      for(const r of [.18, .36]){ const c = []; for(let k = 0; k <= 64; k++){ const a = k / 64 * Math.PI * 2; c.push([.5 + Math.cos(a) * r * 9 / 16, .5 + Math.sin(a) * r]); } x.strokeStyle = '#fff'; x.lineWidth = 2; poly(c); }
      const cc = T(.5, .5); x.fillStyle = '#fff'; x.font = `bold ${Math.round(H / 9)}px system-ui,sans-serif`; x.textAlign = 'center'; x.fillText('PROJECTOR ' + (out ? 'B' : 'A'), cc[0], cc[1] - H * .07);
      x.font = `${Math.round(H / 30)}px system-ui,sans-serif`; x.fillText('corner-pin: drag the 4 corners in the Studio (K)', cc[0], cc[1] + H * .2);
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach((p, i) => {
        const s = T(p[0], p[1]), sel = d.cornerOut === out && d.cornerSel === i, r = sel ? 34 : 22;
        const sx = clamp(s[0], r + 4, W - r - 4), sy = clamp(s[1], r + 4, H - r - 4);
        x.fillStyle = sel ? '#ffd23d' : (d.cornerOut === out ? '#3dffb1' : '#666'); x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill();
        x.fillStyle = '#000'; x.font = `bold ${r}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), sx, sy + 1); x.textBaseline = 'alphabetic';
      });
    }
    // shapes
    (o.shapes || []).forEach((s, i) => {
      const sel = s.id === d.sel;
      x.strokeStyle = sel ? '#ffd23d' : grid ? 'rgba(0,229,255,.8)' : '#00e5ff'; x.lineWidth = (sel ? 3.5 : 2) * lk;
      poly(s.pts, true);
      s.pts.forEach((p, k) => { const q = T(p[0], p[1]); x.fillStyle = sel ? (k === d.vsel ? '#ff3d9a' : '#ffd23d') : '#00e5ff'; x.beginPath(); x.arc(q[0], q[1], (sel ? 7 : 4) * lk, 0, 7); x.fill();
        if(sel && (s.pts.length <= 12 || k % 6 === 0)){ x.fillStyle = '#fff'; x.font = '12px system-ui,sans-serif'; x.textAlign = 'left'; x.fillText(String(k + 1), q[0] + 9, q[1] - 7); } });
      const f = T(s.pts[0][0], s.pts[0][1]); x.fillStyle = sel ? '#ffd23d' : '#9ff'; x.font = `bold ${sel ? 18 : 14}px system-ui,sans-serif`; x.textAlign = 'left'; x.fillText('#' + (i + 1), f[0] + 6, f[1] - 10);
    });
    // shape being drawn: rubber band
    if(d.draft && d.draft.out === out && d.draft.pts.length){
      x.strokeStyle = '#ff3d9a'; x.lineWidth = 2.5; const pts = d.draft.pts.concat(d.cursor && d.cursor.out === out ? [[d.cursor.x, d.cursor.y]] : []); poly(pts, false);
      d.draft.pts.forEach(p => { const q = T(p[0], p[1]); x.fillStyle = '#ff3d9a'; x.fillRect(q[0] - 5, q[1] - 5, 10, 10); });
    }
    // mirrored laptop cursor
    if(d.cursor && d.cursor.out === out){
      const c = T(d.cursor.x, d.cursor.y), r = Math.max(40, H / 14);
      x.strokeStyle = '#ffd23d'; x.lineWidth = 2; x.beginPath(); x.moveTo(c[0] - r, c[1]); x.lineTo(c[0] + r, c[1]); x.moveTo(c[0], c[1] - r); x.lineTo(c[0], c[1] + r); x.stroke();
      x.beginPath(); x.arc(c[0], c[1], r * .35, 0, 7); x.stroke();
    }
  }
}
// ------------------------------------------------------------------ overlay drawing
function drawOverlay(st){
  if(!E.open || !E.ov) return;
  const ov = E.ov, dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(ov.clientWidth * dpr), h = Math.round(ov.clientHeight * dpr);
  if(ov.width !== w || ov.height !== h){ ov.width = w; ov.height = h; }
  const x = E.ox;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, ov.clientWidth, ov.clientHeight);
  if(A.SIM_MODE && A.sim && !A.sim.flat) return;
  const W = ov.clientWidth, H = ov.clientHeight;
  for(const rg of regions()){
    const out = rg.out, o = M.outputs[out];
    const T = (cx, cy) => contentToScreen(out, cx, cy);
    const line = (pts, close) => { x.beginPath(); pts.forEach((p, i) => { const s = T(p[0], p[1]); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); if(close) x.closePath(); x.stroke(); };
    if(E.card){
      x.lineWidth = 1;
      for(let i = 0; i <= 16; i++){ x.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.35)'; line([[i / 16, 0], [i / 16, 1]]); }
      for(let j = 0; j <= 9; j++){ x.strokeStyle = j % 3 === 0 ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.35)'; line([[0, j / 9], [1, j / 9]]); }
      x.strokeStyle = '#ff3d7f'; x.lineWidth = 3; line([[0, 0], [1, 0], [1, 1], [0, 1]], true);
      x.strokeStyle = '#3dffb1'; x.lineWidth = 2; line([[0, 0], [1, 1]]); line([[1, 0], [0, 1]]);
      const c = T(.5, .5); x.strokeStyle = '#fff'; x.beginPath(); x.arc(c[0], c[1], H * .18, 0, 7); x.stroke();
      x.fillStyle = '#fff'; x.font = `bold ${Math.round(H / 14)}px monospace`; x.textAlign = 'center'; x.fillText('OUTPUT ' + out, c[0], c[1] + H / 40);
    }
    x.font = '12px monospace'; x.textAlign = 'left';
    o.shapes.forEach(s => {
      const sel = s === E.sel;
      x.lineWidth = sel ? 2 : 1;
      x.strokeStyle = s.mask ? 'rgba(255,80,80,.9)' : sel ? '#3dffb1' : 'rgba(255,255,255,.55)';
      x.setLineDash(roleOf(s) === 'border' ? [] : [6, 4]);
      line(s.pts, true); if(s.hole) line(s.hole, true);
      x.setLineDash([]);
      const c = T(s.center[0], s.center[1]);
      if(sel){
        const hv = (p, i, hole) => { const q = T(p[0], p[1]); x.fillStyle = (i === E.vsel && !!hole === E.vhole) ? '#ff3d7f' : '#fff'; x.fillRect(q[0] - 4, q[1] - 4, 8, 8); x.strokeStyle = '#000'; x.strokeRect(q[0] - 4, q[1] - 4, 8, 8); };
        s.pts.forEach((p, i) => hv(p, i, false)); (s.hole || []).forEach((p, i) => hv(p, i, true));
        x.strokeStyle = '#ffd23d'; x.beginPath(); x.moveTo(c[0] - 7, c[1]); x.lineTo(c[0] + 7, c[1]); x.moveTo(c[0], c[1] - 7); x.lineTo(c[0], c[1] + 7); x.stroke();
      }
      const t = T(s.pts[0][0], s.pts[0][1]);
      x.fillStyle = 'rgba(0,0,0,.6)'; const label = s.name + (s._ord !== undefined ? ' #' + s._ord : '') + sfxLabel(s);
      x.fillRect(t[0], t[1] - 15, x.measureText(label).width + 6, 14);
      x.fillStyle = sel ? '#3dffb1' : '#ddd'; x.fillText(label, t[0] + 3, t[1] - 4);
    });
    if(E.tool === 'warp'){
      x.strokeStyle = '#ffd23d'; x.lineWidth = 2;
      const pts = o.warp.map(p => [(rg.x + p[0] * rg.w) * W, p[1] * H]);
      x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke();
      pts.forEach((p, i) => { x.fillStyle = '#ffd23d'; x.beginPath(); x.arc(p[0], p[1], 9, 0, 7); x.fill(); x.fillStyle = '#000'; x.fillText(String(i + 1), p[0] - 4, p[1] + 4); });
    }
    if(regions().length > 1){ x.strokeStyle = 'rgba(255,255,255,.25)'; x.setLineDash([4, 6]); x.beginPath(); x.moveTo((rg.x + rg.w) * W, 0); x.lineTo((rg.x + rg.w) * W, H); x.stroke(); x.setLineDash([]); }
  }
  const d = E.draft;
  if(d && d.pts.length){
    x.strokeStyle = '#ffd23d'; x.lineWidth = 2; x.beginPath();
    d.pts.forEach((p, i) => { const s = contentToScreen(d.out, p[0], p[1]); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); });
    x.lineTo(E.mouse[0], E.mouse[1]); x.stroke();
    d.pts.forEach(p => { const s = contentToScreen(d.out, p[0], p[1]); x.fillStyle = '#ffd23d'; x.fillRect(s[0] - 3, s[1] - 3, 6, 6); });
  }
  if(E.drag && E.drag.kind === 'rect'){
    const r = E.drag, a = contentToScreen(r.out, r.a[0], r.a[1]), b = contentToScreen(r.out, r.b[0], r.b[1]);
    x.strokeStyle = '#ffd23d'; x.setLineDash([5, 4]); x.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); x.setLineDash([]);
  }
  // crosshair cursor (also useful on the projector)
  x.strokeStyle = 'rgba(255,210,61,.8)'; x.lineWidth = 1; x.beginPath();
  x.moveTo(E.mouse[0] - 14, E.mouse[1]); x.lineTo(E.mouse[0] + 14, E.mouse[1]); x.moveTo(E.mouse[0], E.mouse[1] - 14); x.lineTo(E.mouse[0], E.mouse[1] + 14); x.stroke();
}

A.mapping = API;
A.mapUtil = { sq2quad, inv3, apply, FILLS, BORDERS, PATTERNS, shapeInfos: () => shapeInfos(), sfxOn, toWall, fromWall, contentToWorld: (o, x, y) => contentToWorld(o, x, y), get room(){ return ROOM; }, STUDIO };
})();
