// aeiou visualizer - NEON DRAWINGS: stroke library + instanced capsule renderer + animated drawing generators
// Library: assets/drawings/library.json (+ optional assets/drawings/claude/library.json), format in assets/drawings/FORMAT.md
// Renderer: one instanced quad per segment; the fragment shader computes the distance to its segment ->
// crisp anti-aliased neon core + tight halo, MAX blending (no bright beads at joints), arc-length reveal window.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const hash = x => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const DEFORM = `float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hh(i), hh(i + vec2(1., 0.)), u.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), u.x), u.y); }
// trippy deformations in drawing space (n = segment normal)
vec2 deform(vec2 p, vec2 n){
  float a = u_defAmt;
  if(u_def == 1) return p + n * (vn(p * 3. + u_defT * .8) - .5) * .55 * a;                                   // liquify
  if(u_def == 2){ float drip = pow(vn(vec2(p.x * 6. + u_defP.z, 3.)), 3.) * 1.7; return p - vec2(0., a * drip * (1.15 - p.y) * .5); }   // melt
  if(u_def == 3){ float ang = a * length(p) * 3.2; float c = cos(ang), s = sin(ang); return mat2(c, -s, s, c) * p; }            // twist / spiral
  if(u_def == 4){ vec2 nn = vec2(cos(u_defP.x), sin(u_defP.x)); float d = dot(p, nn) - u_defP.y; if(d > 0.) return mix(p, p - 2. * d * nn, a); return p; }   // mirror-fold
  if(u_def == 5) return p * (1. + a * (.22 + .14 * sin(atan(p.y, p.x) * 3. + u_defT * 2.)));               // breathe / inflate
  if(u_def == 6){ float band = floor((p.y + 1.) * 7.); float on = step(.45, hh(vec2(band * 1.7, floor(u_defT * 9.))));
    return p + vec2((hh(vec2(band, floor(u_defT * 14.))) - .5) * .55 * a * on, 0.); }                        // glitch slices
  return p;
}
`;
const VS = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 i_ab;
layout(location = 2) in vec4 i_s;            // s_a, s_b, stroke index, visible
uniform mat3 u_m;
uniform float u_aspect;
uniform vec4 u_view;
uniform vec2 u_res;
uniform float u_rad;
uniform float u_shatter;
uniform float u_seed;
uniform int u_def;
uniform float u_defAmt;
uniform float u_defT;
uniform vec4 u_defP;
out vec2 v_px;
flat out vec2 v_a;
flat out vec2 v_b;
flat out vec4 v_s;
vec2 toPx(vec2 w){ vec2 uv = w / vec2(u_aspect, 1.) + .5; uv = (uv - u_view.xy) / u_view.zw; return uv * u_res; }
float h(float n){ return fract(sin(n * 12.9898 + u_seed * 78.233) * 43758.5453); }
${DEFORM}void main(){
  vec2 a = i_ab.xy, b = i_ab.zw;
  if(u_def > 0){ vec2 dd = b - a; vec2 nrm = length(dd) > 1e-6 ? vec2(-dd.y, dd.x) / length(dd) : vec2(0.); a = deform(a, nrm); b = deform(b, nrm); }
  if(u_shatter > 0.){
    float id = float(gl_InstanceID);
    vec2 mid = (a + b) * .5;
    vec2 dir = normalize(mid + (vec2(h(id), h(id + 7.)) - .5) * 1.2 + 1e-4);
    float ang = (h(id + 3.) - .5) * 7. * u_shatter;
    vec2 off = dir * u_shatter * (.3 + h(id + 11.) * 1.4);
    mat2 r = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    a = mid + r * (a - mid) + off; b = mid + r * (b - mid) + off;
  }
  vec2 A = toPx((u_m * vec3(a, 1.)).xy), B = toPx((u_m * vec3(b, 1.)).xy);
  vec2 d = B - A; float L = length(d);
  vec2 t = L > 1e-4 ? d / L : vec2(1., 0.), n = vec2(-t.y, t.x);
  vec2 P = mix(A, B, a_corner.x * .5 + .5) + t * a_corner.x * u_rad + n * a_corner.y * u_rad;
  v_px = P; v_a = A; v_b = B; v_s = i_s;
  gl_Position = vec4(P / u_res * 2. - 1., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 v_px;
flat in vec2 v_a;
flat in vec2 v_b;
flat in vec4 v_s;
uniform vec3 u_col;
uniform float u_core;
uniform float u_glow;
uniform float u_alpha;
uniform vec3 u_rev;          // reveal window: s0, s1, softness
uniform float u_head;
uniform float u_fail;
uniform float u_failAmt;
out vec4 o;
void main(){
  vec2 pa = v_px - v_a, ba = v_b - v_a;
  float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  float d = length(pa - ba * hh);
  float s = mix(v_s.x, v_s.y, hh);
  float rev = smoothstep(u_rev.x - u_rev.z, u_rev.x, s) * (1. - smoothstep(u_rev.y, u_rev.y + u_rev.z, s));
  float vis = v_s.w * rev * (abs(v_s.z - u_fail) < .5 ? u_failAmt : 1.);
  if(vis <= 0.001) discard;
  float core = 1. - smoothstep(u_core * .5 - .6, u_core * .5 + .6, d);
  float halo = exp(-d / u_glow) * .5;
  float head = u_head * exp(-abs(s - u_rev.y) * 70.);
  vec3 c = u_col * (core * 1.25 + halo) + vec3(1.) * core * (.25 + head * 1.5);
  o = vec4(c * vis * u_alpha, 1.);
}`;

// ear clipping for a simple CCW polygon -> triangle index triples into q (fan fallback for degenerate input)
function earclip(q){
  const out = [], idx = q.map((_, i) => i);
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inTri = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while(idx.length > 3 && guard++ < 5000){
    let cut = false;
    for(let k = 0; k < idx.length; k++){
      const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length];
      const a = q[ia], b = q[ib], c = q[ic];
      if(cross(a, b, c) <= 1e-9) continue;
      let ok = true;
      for(const j of idx){ if(j === ia || j === ib || j === ic) continue; if(inTri(q[j], a, b, c)){ ok = false; break; } }
      if(!ok) continue;
      out.push(ia, ib, ic); idx.splice(k, 1); cut = true; break;
    }
    if(!cut){                                                  // degenerate: fan the rest from its first vertex
      for(let k = 1; k + 1 < idx.length; k++) out.push(idx[0], idx[k], idx[k + 1]);
      return out;
    }
  }
  if(idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}

// ============================================================ RIG ANIMATION RUNTIME (format: assets/drawings/FORMAT.md "parts")
// Every drawing is animated on the CPU before it is drawn (morphs, fills, deformations and fades then work on the pose).
// Drawings with "parts" use their rig; a few library icons carry built-in fixture rigs (FIXTURES); all others get AUTO-LIFE:
// heuristic per-stroke parts hanging off a body stroke (rings pulse, long strokes wave from their inner end, small bits flicker).
const TAU = 6.2831853;
const RATE_BEATS = { beat: 1, half: .5, bar: 4, '2bar': 8 };   // a number = seconds per cycle
const IMPULSE = { kick: 1, snare: 1, hat: 1 };
const DEF_AMP = { flap: .6, sway: .1, spin: 1, wave: .05, pulse: .08, blink: 1, bob: .04, orbit: .03, flicker: .5, emit: .6, draw: .4 };
const DEF_RATE = { flap: 'beat', sway: 'bar', spin: 'bar', wave: 'bar', pulse: 'beat', blink: '2bar', bob: 'bar', orbit: '2bar', flicker: 'beat', emit: 'beat', draw: 'bar' };
const TYPES = Object.keys(DEF_AMP);
const UP = [0, 1];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hashStr = s => { let h = 7; s = String(s); for(let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) % 100003; return h / 100003; };

// built-in fixture rigs for a few library icons (until the Claude sets carry their own "parts")
const FIXTURES = {
  't:butterfly': {   // stroke 0 = both wings (one outline), 1 = body, 2 = antennae
    parts: [
      { name: 'wings', strokes: [0], pivot: [0, -.2], anim: [{ type: 'flap', amp: 1.15, rate: 'beat', drive: 'kick', axis: [0, 1] }] },
      { name: 'body', strokes: [1], pivot: [0, -.2], anim: [{ type: 'pulse', amp: .05, rate: 'beat', drive: 'kick' }] },
      { name: 'antennae', strokes: [2], pivot: [0, .62], parent: 'body', anim: [{ type: 'sway', amp: .14, rate: '2bar', drive: 'mid' }, { type: 'pulse', amp: .1, rate: 'bar' }] }
    ],
    idle: [{ type: 'bob', amp: .05, rate: 'bar' }, { type: 'sway', amp: .06, rate: '2bar' }]
  },
  'l:fish': {        // 0 body, 1 eye, 2 gill, 3 tail, 4 top fin, 5 bottom fin (faces right)
    parts: [
      { name: 'body', strokes: [0, 2], pivot: [.25, 0], anim: [{ type: 'sway', amp: .07, rate: 'beat', phase: .5 }, { type: 'wave', amp: .025, rate: 'bar', lobes: 3 }] },
      { name: 'tail', strokes: [3], pivot: [-.46, 0], parent: 'body', anim: [{ type: 'sway', amp: .38, rate: 'beat', drive: 'kick' }] },
      { name: 'fin_top', strokes: [4], pivot: [-.05, .45], parent: 'body', anim: [{ type: 'wave', amp: .07, rate: '2bar', drive: 'mid' }, { type: 'sway', amp: .12, rate: '2bar' }] },
      { name: 'fin_bot', strokes: [5], pivot: [.05, -.48], parent: 'body', anim: [{ type: 'wave', amp: .07, rate: '2bar', phase: .5, drive: 'mid' }, { type: 'sway', amp: .12, rate: '2bar', phase: .5 }] },
      { name: 'eye', strokes: [1], pivot: [.55, -.02], parent: 'body', anim: [{ type: 'blink', rate: '2bar' }] },
      { name: 'bubbles', strokes: [], pivot: [.95, .08], parent: 'body', anim: [{ type: 'emit', amp: .48, axis: [.35, 1], rate: 'bar', shape: 'ring', count: 4, size: .045, drive: 'hat' }] }
    ],
    idle: [{ type: 'bob', amp: .045, rate: 'bar' }]
  },
  't:flame': {       // one closed outline
    idlePivot: [0, -.82],
    parts: [
      { name: 'flame', strokes: [0], pivot: [0, -.82], anim: [{ type: 'wave', amp: .1, rate: .8, drive: 'bass', lobes: 3 }, { type: 'flicker', amp: .35, drive: 'hat' }, { type: 'pulse', amp: .06, rate: 'beat', drive: 'kick' }] },
      { name: 'sparks', strokes: [], pivot: [0, .55], anim: [{ type: 'emit', amp: .33, axis: [0, 1], rate: 'beat', shape: 'spark', count: 5, size: .05, drive: 'kick' }] }
    ],
    idle: [{ type: 'sway', amp: .05, rate: '2bar' }]
  },
  'l:bird': {        // 0 body, 1 beak, 2-3 legs, 4 wing
    parts: [
      { name: 'body', strokes: [0, 1], pivot: [0, -.45], anim: [{ type: 'sway', amp: .06, rate: 'bar' }] },
      { name: 'wing', strokes: [4], pivot: [-.36, -.48], parent: 'body', anim: [{ type: 'flap', amp: .5, rate: 'beat', drive: 'kick' }] },
      { name: 'legs', strokes: [2, 3], pivot: [0, -.55], parent: 'body', anim: [{ type: 'sway', amp: .18, rate: '2bar', drive: 'bass' }] }
    ],
    idle: [{ type: 'bob', amp: .05, rate: 'beat', drive: 'kick' }]
  }
};

// heuristic parts for an unrigged drawing: every stroke gets its own motion with its own phase (never only a whole-image move)
function autoSpec(d){
  const S = d.strokes, hid = hashStr(d.id || d.name);
  let gx = 0, gy = 0, gn = 0;
  S.forEach(s => { for(let k = 0; k < s.length; k += 3){ gx += s[k]; gy += s[k + 1]; gn++; } }); gx /= gn || 1; gy /= gn || 1;
  const info = S.map((s, si) => {
    const m = s.length / 3; let L = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0;
    for(let k = 0; k < m; k++){ const x = s[k * 3], y = s[k * 3 + 1]; cx += x; cy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      if(k) L += Math.hypot(x - s[k * 3 - 3], y - s[k * 3 - 2]); }
    cx /= m; cy /= m;
    const closed = m > 4 && Math.hypot(s[0] - s[(m - 1) * 3], s[1] - s[(m - 1) * 3 + 1]) < .07;
    let rm = 0, rv = 0; for(let k = 0; k < m; k++){ const r = Math.hypot(s[k * 3] - cx, s[k * 3 + 1] - cy); rm += r; rv += r * r; } rm /= m; rv = Math.sqrt(Math.max(0, rv / m - rm * rm));
    const e0 = [s[0], s[1]], e1 = [s[(m - 1) * 3], s[(m - 1) * 3 + 1]];
    const near = Math.hypot(e0[0] - gx, e0[1] - gy) <= Math.hypot(e1[0] - gx, e1[1] - gy) ? e0 : e1;
    return { si, m, L, size: Math.max(x1 - x0, y1 - y0), closed, round: closed && rm > .02 && rv / rm < .14, cx, cy, near };
  });
  const body = info.slice().sort((a, b) => b.size * (b.closed ? 1.3 : 1) - a.size * (a.closed ? 1.3 : 1))[0];
  const hb = hash(hid * 17.3);
  const parts = [{ name: 'body', strokes: [body.si], pivot: body.closed ? [body.cx, body.cy] : body.near,
    anim: info.length === 1
      ? [{ type: 'wave', amp: body.closed ? .035 : .05, rate: 'bar', drive: 'bass', lobes: 3 + Math.floor(hb * 3), phase: hb }, { type: 'sway', amp: .05, rate: '2bar', phase: hb }]
      : [{ type: 'wave', amp: .018, rate: 'bar', drive: 'bass', lobes: 3, phase: hb }, { type: 'sway', amp: .035, rate: '2bar', phase: hb }] }];
  info.forEach(s => {
    if(s === body) return;
    const h = hash(s.si * 7.31 + hid * 3.7), h2 = hash(s.si * 3.1 + hid * 9.1);
    let anim;
    if(s.round) anim = [{ type: 'pulse', amp: .2, rate: 'beat', drive: 'kick', phase: h }, { type: 'orbit', amp: .015, rate: '2bar', phase: h }];
    else if(!s.closed && s.L > .55) anim = [{ type: 'wave', amp: .07, rate: h > .5 ? 'bar' : '2bar', drive: 'mid', phase: h, k: 1.1 }, { type: 'sway', amp: .08, rate: '2bar', phase: h }];
    else if(s.L < .3) anim = [{ type: 'flicker', amp: .6, drive: 'hat', phase: h }, { type: 'bob', amp: .03, rate: 'beat', phase: h, axis: [Math.cos(h2 * TAU), Math.sin(h2 * TAU)] }];
    else if(s.closed) anim = [{ type: 'pulse', amp: .07, rate: 'bar', phase: h, drive: 'bass' }, { type: 'sway', amp: .06, rate: 'bar', phase: h }];
    else anim = [{ type: 'sway', amp: .1, rate: h > .5 ? 'bar' : 'half', phase: h, drive: 'bass' }, { type: 'wave', amp: .025, rate: 'bar', phase: h2 }];
    parts.push({ name: 's' + s.si, strokes: [s.si], pivot: s.closed ? [s.cx, s.cy] : s.near, parent: 'body', anim });
  });
  return { parts, idle: null, idlePivot: [gx, gy], auto: true };
}

const num = (v, def) => typeof v === 'number' && isFinite(v) ? v : def;
const vec2 = (v, def) => Array.isArray(v) && v.length >= 2 && isFinite(v[0]) && isFinite(v[1]) ? [+v[0], +v[1]] : def;
function cleanAnim(list){
  return (Array.isArray(list) ? list : []).filter(a => a && TYPES.indexOf(a.type) >= 0).slice(0, 8).map(a => {
    const r = a.rate;
    const ax = vec2(a.axis, null), al = ax ? Math.hypot(ax[0], ax[1]) : 0;
    return { type: a.type, amp: num(a.amp, DEF_AMP[a.type]), rate: typeof r === 'number' ? (r > 0 ? r : DEF_RATE[a.type]) : (RATE_BEATS[r] ? r : DEF_RATE[a.type]),
      phase: num(a.phase, 0), drive: typeof a.drive === 'string' ? a.drive : 'time', axis: ax && al > 1e-6 ? [ax[0] / al, ax[1] / al] : null,
      k: num(a.k, 1), reach: num(a.reach, 0), lobes: a.lobes ? Math.max(1, Math.round(num(a.lobes, 3))) : 0, count: clamp(Math.round(num(a.count, 5)), 1, 8),
      size: num(a.size, .014), shape: a.shape === 'dot' || a.shape === 'spark' ? a.shape : 'ring', _A: 0, _C: 0 };
  });
}

function buildRig(d){
  const S = d.strokes, nS = S.length;
  let np = 0; S.forEach(s => np += s.length / 3 | 0);
  const P0 = new Float32Array(np * 2), N0 = new Float32Array(np * 2), SU = new Float32Array(np), sst = new Int32Array(nS + 1), closed = new Uint8Array(nS);
  let o = 0;
  S.forEach((s, si) => {
    sst[si] = o; const m = s.length / 3 | 0;
    for(let k = 0; k < m; k++){ P0[o * 2] = s[k * 3]; P0[o * 2 + 1] = s[k * 3 + 1]; o++; }
    closed[si] = m > 4 && Math.hypot(s[0] - s[(m - 1) * 3], s[1] - s[(m - 1) * 3 + 1]) < .07 ? 1 : 0;
  });
  sst[nS] = o;
  for(let si = 0; si < nS; si++){
    const a = sst[si], b = sst[si + 1]; let L = 0;
    for(let q = a; q < b; q++){
      const q0 = Math.max(a, q - 1), q1 = Math.min(b - 1, q + 1);
      const dx = P0[q1 * 2] - P0[q0 * 2], dy = P0[q1 * 2 + 1] - P0[q0 * 2 + 1], l = Math.hypot(dx, dy) || 1;
      N0[q * 2] = -dy / l; N0[q * 2 + 1] = dx / l;
      if(q > a) L += Math.hypot(P0[q * 2] - P0[q * 2 - 2], P0[q * 2 + 1] - P0[q * 2 - 1]);
      SU[q] = L;
    }
    for(let q = a; q < b; q++) SU[q] /= L || 1;
  }
  // rig spec: own parts > fixture > auto-life
  const own = d.parts && d.parts.length ? { parts: d.parts, idle: d.idle, idlePivot: d.idlePivot } : null;
  const spec = own || FIXTURES[d.id] || autoSpec(d);
  const parts = [{ name: '_root', strokes: [], pivot: vec2(spec.idlePivot, [0, 0]), parent: -1, pname: null, mirrorOf: null, anim: cleanAnim(spec.idle), mir: false }];
  (spec.parts || []).slice(0, 64).forEach((p, k) => {
    if(!p) return;
    parts.push({ name: typeof p.name === 'string' ? p.name : 'p' + k, strokes: Array.isArray(p.strokes) ? p.strokes.filter(j => Number.isInteger(j) && j >= 0 && j < nS) : [],
      pivot: vec2(p.pivot, null), pname: typeof p.parent === 'string' ? p.parent : null, mirrorOf: typeof p.mirror === 'string' ? p.mirror : null, anim: cleanAnim(p.anim), mir: false, parent: 0 });
  });
  const byName = {}; parts.forEach((p, k) => { if(!(p.name in byName)) byName[p.name] = k; });
  // "mirror": "fwR" on part fwL (with no anims of its own) -> fwL plays fwR's anims with rotation and x negated
  parts.forEach(p => {
    if(!p.mirrorOf || !(p.mirrorOf in byName)) return;
    const q = parts[byName[p.mirrorOf]]; if(q === p) return;
    if(!p.anim.length && q.anim.length){ p.anim = q.anim.map(a => Object.assign({}, a)); p.mir = !q.mir; if(!p.pivot && q.pivot) p.pivot = [-q.pivot[0], q.pivot[1]]; }
    else if(!q.anim.length && p.anim.length){ q.anim = p.anim.map(a => Object.assign({}, a)); q.mir = !p.mir; if(!q.pivot && p.pivot) q.pivot = [-p.pivot[0], p.pivot[1]]; }
  });
  const sp = new Int16Array(nS);           // stroke -> part (0 = root)
  parts.forEach((p, k) => { if(k) p.strokes.forEach(j => { if(!sp[j]) sp[j] = k; }); });
  parts.forEach((p, k) => {
    if(!k) return;
    p.parent = p.pname && p.pname in byName && byName[p.pname] !== k ? byName[p.pname] : 0;
    if(!p.pivot){ let cx = 0, cy = 0, c = 0; p.strokes.forEach(j => { for(let q = sst[j]; q < sst[j + 1]; q++){ cx += P0[q * 2]; cy += P0[q * 2 + 1]; c++; } }); p.pivot = c ? [cx / c, cy / c] : [0, 0]; }
  });
  // chains: own part first, then each ancestor (forward kinematics, as the reference interpreter), cycles cut
  const chains = parts.map((p, k) => { const ch = []; let q = k, g = 0; while(q >= 0 && g++ < 12){ if(ch.indexOf(q) >= 0) break; ch.push(q); q = parts[q].parent; } if(ch[ch.length - 1] !== 0) ch.push(0); return Int16Array.from(ch); });
  // wave reach per part = farthest rest point of the part and its descendants from its pivot
  parts.forEach((p, k) => {
    let m = 1e-6;
    for(let si = 0; si < nS; si++){ if(chains[sp[si]].indexOf(k) < 0) continue; for(let q = sst[si]; q < sst[si + 1]; q++) m = Math.max(m, Math.hypot(P0[q * 2] - p.pivot[0], P0[q * 2 + 1] - p.pivot[1])); }
    p.reach = m;
    p.waves = p.anim.filter(a => a.type === 'wave'); p.rw = p.waves.filter(a => !a.lobes); p.lw = p.waves.filter(a => a.lobes);
    p.L = new Float64Array([1, 0, 0, 1, 0, 0]); p.vis = 1; p.cut = 1;
  });
  parts.forEach((p, k) => { p.hasDraw = chains[k].some(c => parts[c].anim.some(a => a.type === 'draw')); });
  // outline ripples (built-in rigs only, "lobes"): per-point envelope + phase along the stroke normals of the part's own strokes
  const WE = new Float32Array(np), WP = new Float32Array(np);
  for(let si = 0; si < nS; si++){
    const p = parts[sp[si]]; if(!p.lw.length) continue;
    const w = p.lw[0], a = sst[si], b = sst[si + 1], px = p.pivot[0], py = p.pivot[1];
    let mx = 1e-6; for(let q = a; q < b; q++) mx = Math.max(mx, Math.hypot(P0[q * 2] - px, P0[q * 2 + 1] - py));
    for(let q = a; q < b; q++){ const u = Math.hypot(P0[q * 2] - px, P0[q * 2 + 1] - py) / mx; WE[q] = .25 + .75 * u * u; WP[q] = closed[si] ? SU[q] * w.lobes : u * w.lobes * .5; }
  }
  // segments (same order as lib[i].segs) + emitter particle slots (6 segments each)
  const nSeg = d.n, segP = new Int32Array(nSeg), segS = new Int16Array(nSeg);
  let j = 0;
  for(let si = 0; si < nS && j < nSeg; si++) for(let q = sst[si]; q + 1 < sst[si + 1] && j < nSeg; q++){ segP[j] = q; segS[j] = si; j++; }
  const emit = []; let slots = 0;
  parts.forEach((p, k) => p.anim.forEach(a => { if(a.type === 'emit' && slots < 64){ emit.push({ pi: k, a, slot: nSeg + slots * 6 }); slots += a.count; } }));
  const nOut = nSeg + slots * 6, out = new Float32Array(nOut * 8);
  out.set(d.segs.subarray(0, nSeg * 8));
  for(let s = nSeg; s < nOut; s++){ out[s * 8 + 6] = -5; out[s * 8 + 7] = 0; }
  const rest = out.slice();
  return { auto: !!spec.auto, own: !!own, nS, sst, P0, N0, SU, WE, WP, closed, parts, chains, sp, nSeg, segP, segS, emit, nOut, out, rest,
    P: P0.slice(), sv: new Float32Array(nS), scut: new Float32Array(nS), frame: -1, ver: 0, seed: hashStr(d.id || d.name) };
}

const envOf = (a, M) => Math.min(1, Math.max(0, M[a.drive] || 0));
function driveOf(a, M){ const d = a.drive; if(d === 'time' || !(d in M)) return 1; return .35 + .65 * envOf(a, M); }   // audio drive: .35 + .65 * env
const periodBeats = (a, M) => typeof a.rate === 'number' ? a.rate * Math.max(60, M.bpm || 120) / 60 : RATE_BEATS[a.rate];
function cycOf(a, M){ return M.beatPos / periodBeats(a, M) + a.phase; }   // numeric rates (seconds) also run on the beat clock

// per-part local transform (about its rest pivot) + wave/flicker/draw/emit state for this frame
function partFrame(R, p, M){
  let th = 0, sx = 1, sy = 1, tx = 0, ty = 0, hk = 1, hx = 0, hy = 1, vis = 1, cut = 1;
  const mx = p.mir ? -1 : 1;
  for(let k = 0; k < p.anim.length; k++){
    const a = p.anim[k], amp = a.amp, c = cycOf(a, M), ph = c - Math.floor(c), osc = Math.sin(TAU * ph), lvl = driveOf(a, M);
    const audio = a.drive !== 'time' && (a.drive in M), e = audio ? envOf(a, M) : 1;
    switch(a.type){
      case 'flap': {          // fast downstroke on the beat, slow recovery (+-amp); with an axis: a 3D hinge (wings fold towards it)
        const up = ph < .22 ? 1 - ease(ph / .22) : ease((ph - .22) / .78);
        if(a.axis){ hk = Math.min(hk, Math.max(.07, Math.cos(Math.min(1.5, Math.abs(amp) * lvl) * up))); hx = a.axis[0]; hy = a.axis[1]; }
        else th += amp * lvl * (up * 2 - 1);
        break;
      }
      case 'sway': th += amp * osc * lvl; break;
      case 'spin': th += amp * (M.beatPos / periodBeats(a, M) + a.phase); break;         // amp radians per period
      case 'pulse': {
        const kk = audio ? 1 + amp * e : 1 + amp * (.5 + .5 * osc);
        if(a.axis){ sx *= 1 + (kk - 1) * Math.abs(a.axis[0]); sy *= 1 + (kk - 1) * Math.abs(a.axis[1]); } else { sx *= kk; sy *= kk; }
        break;
      }
      case 'blink': { const cb = audio ? Math.max(0, (e - .7) / .3) : (ph < .08 ? Math.sin(ph / .08 * Math.PI) : 0); sy *= 1 - .9 * cb; break; }
      case 'bob': { const ax = a.axis || UP, v = amp * osc * lvl; tx += ax[0] * v; ty += ax[1] * v; break; }
      case 'orbit': tx += Math.cos(TAU * ph) * amp; ty += Math.sin(TAU * ph) * amp; break;
      case 'flicker': {       // neon-tube flicker; audio drives make it stutter with the hats/snares
        const sd = R.seed * 91 + a.phase * 37;
        const on = audio ? !(hash(Math.floor(M.t * 30) + sd) < e * .8) : (Math.sin(M.t * 53.7 + sd) > -.3 || ph > .5);
        if(!on) vis *= Math.max(.2, 1 - amp); break;
      }
      case 'wave': a._A = amp * lvl; a._C = TAU * ph; break;
      case 'draw': cut = Math.min(cut, ph); break;
      case 'emit': a._C = c; a._F = lvl; break;
    }
  }
  th *= mx; tx *= mx; hx *= mx;
  const cs = Math.cos(th), sn = Math.sin(th);
  let nx = -hy, ny = hx; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  const g = hk - 1, h00 = 1 + g * nx * nx, h01 = g * nx * ny, h11 = 1 + g * ny * ny;
  const m00 = h00 * sx, m01 = h01 * sy, m10 = h01 * sx, m11 = h11 * sy;
  const a00 = cs * m00 - sn * m10, a01 = cs * m01 - sn * m11, a10 = sn * m00 + cs * m10, a11 = sn * m01 + cs * m11;
  const px = p.pivot[0], py = p.pivot[1], L = p.L;
  L[0] = a00; L[1] = a10; L[2] = a01; L[3] = a11; L[4] = px + tx - (a00 * px + a01 * py); L[5] = py + ty - (a10 * px + a11 * py);
  p.vis = vis; p.cut = cut;
}

function poseRig(R, M){
  const parts = R.parts, P0 = R.P0, N0 = R.N0, P = R.P, out = R.out, chains = R.chains;
  for(let k = 0; k < parts.length; k++) partFrame(R, parts[k], M);
  const sst = R.sst, WE = R.WE, WP = R.WP;
  for(let si = 0; si < R.nS; si++){
    const own = R.sp[si], ch = chains[own], a = sst[si], b = sst[si + 1];
    let v = 1, cut = 1; for(let c = 0; c < ch.length; c++){ v *= parts[ch[c]].vis; cut = Math.min(cut, parts[ch[c]].cut); }
    R.sv[si] = v; R.scut[si] = cut;
    for(let q = a; q < b; q++){
      let x = P0[q * 2], y = P0[q * 2 + 1];
      for(let c = 0; c < ch.length; c++){
        const p = parts[ch[c]];
        if(c === 0 && p.lw.length){ for(let w = 0; w < p.lw.length; w++){ const A = p.lw[w]; const dd = A._A * WE[q] * Math.sin(WP[q] * TAU - A._C); x += N0[q * 2] * dd; y += N0[q * 2 + 1] * dd; } }
        for(let w = 0; w < p.rw.length; w++){      // reference wave: perpendicular to pivot->point (or along axis), grows with distance, travels outward
          const A = p.rw[w]; if(A._A === 0) continue;
          const dx = x - p.pivot[0], dy = y - p.pivot[1], r = Math.hypot(dx, dy), u = r / (A.reach || p.reach);
          const dd = A._A * u * Math.sin(A._C - TAU * u * A.k);
          if(A.axis){ x += A.axis[0] * (p.mir ? -1 : 1) * dd; y += A.axis[1] * dd; } else if(r > 1e-6){ x += -dy / r * dd; y += dx / r * dd; }
        }
        const L = p.L, nx = L[0] * x + L[2] * y + L[4]; y = L[1] * x + L[3] * y + L[5]; x = nx;
      }
      P[q * 2] = x; P[q * 2 + 1] = y;
    }
  }
  // segments
  const segP = R.segP, segS = R.segS, SU = R.SU;
  for(let j = 0; j < R.nSeg; j++){
    const q = segP[j], si = segS[j], o = j * 8;
    out[o] = P[q * 2]; out[o + 1] = P[q * 2 + 1]; out[o + 2] = P[q * 2 + 2]; out[o + 3] = P[q * 2 + 3];
    let v = R.sv[si]; const cut = R.scut[si];
    if(cut < 1) v *= cut < .02 ? 0 : 1 - smooth(cut - .03, cut, SU[q + 1]);   // looped reveal ("draw")
    out[o + 7] = v;
  }
  // emitters: stateless particles from the (moving) pivot along the axis
  for(let e = 0; e < R.emit.length; e++){
    const E = R.emit[e], p = parts[E.pi], a = E.a, K = a.count, ax0 = a.axis || UP, ch = chains[E.pi];
    const axx = p.mir ? -ax0[0] : ax0[0], axy = ax0[1];
    const bright = a.drive !== 'time' && (a.drive in M) ? .4 + .6 * envOf(a, M) : .85;
    const tf = (x, y) => { for(let c = 0; c < ch.length; c++){ const L = parts[ch[c]].L, nx = L[0] * x + L[2] * y + L[4]; y = L[1] * x + L[3] * y + L[5]; x = nx; } return [x, y]; };
    for(let k = 0; k < K; k++){
      const cc = a._C + k / K, gen = Math.floor(cc), ag = cc - gen, hr = hash(gen * 13.1 + k * 7.7 + E.pi * 3.3 + R.seed * 11);
      const jit = (hr - .5) * .8, d = a.amp * 2 * ag;
      const [X, Y] = tf(p.pivot[0] + (axx + jit * axy) * d, p.pivot[1] + (axy - jit * axx) * d);
      const [X2, Y2] = tf(p.pivot[0] + (axx + jit * axy) * (d + .01), p.pivot[1] + (axy - jit * axx) * (d + .01));
      const vis = Math.pow(Math.sin(Math.PI * ag), .7) * bright, r = a.size * (1 - .45 * ag);
      const dX = X2 - X, dY = Y2 - Y, dl = Math.hypot(dX, dY) || 1;
      for(let s = 0; s < 6; s++){
        const o = (E.slot + k * 6 + s) * 8;
        if(a.shape === 'ring'){ const a0 = s / 6 * TAU, a1 = (s + 1) / 6 * TAU; out[o] = X + Math.cos(a0) * r; out[o + 1] = Y + Math.sin(a0) * r; out[o + 2] = X + Math.cos(a1) * r; out[o + 3] = Y + Math.sin(a1) * r; out[o + 7] = vis; }
        else if(s === 0){ const Ls = a.shape === 'spark' ? r * 2.2 : r * .05; out[o] = X; out[o + 1] = Y; out[o + 2] = X - dX / dl * Ls; out[o + 3] = Y - dY / dl * Ls; out[o + 7] = vis; }
        else out[o + 7] = 0;
      }
    }
  }
}

// ---- OKLab helpers for fills (sRGB in/out)
const _lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
const _gam = v => v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055;
function toOklab(c){
  const r = _lin(clamp(c[0], 0, 1)), g = _lin(clamp(c[1], 0, 1)), b = _lin(clamp(c[2], 0, 1));
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .7936177850 * m - .0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s];
}
function oklabToLin(L, a, b){
  const l = Math.pow(L + .3963377774 * a + .2158037573 * b, 3), m = Math.pow(L - .1055613458 * a - .0638541728 * b, 3), s = Math.pow(L - .0894841775 * a - 1.2914855480 * b, 3);
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.7076147010 * s];
}
// deep neon of colour c at lightness L: chroma kept high (boosted, then fitted to the gamut), hue nudged toward `toward` (shift, default 18%)
function neonFill(c, L, toward, shift){
  const q = toOklab(c); let h = Math.atan2(q[2], q[1]), C = Math.hypot(q[1], q[2]);
  const t2 = toward ? toOklab(toward) : null, tc = t2 ? Math.hypot(t2[1], t2[2]) : 0;
  if(C < .03) h = tc > .03 ? Math.atan2(t2[2], t2[1]) : -1.4;            // near-neutral palette: take the secondary's hue, else a deep blue
  else if(tc > .03){ let d = Math.atan2(t2[2], t2[1]) - h; d = Math.atan2(Math.sin(d), Math.cos(d)); h += d * (shift === undefined ? .18 : shift); }
  const hd = ((h * 180 / Math.PI) % 360 + 360) % 360;
  if(hd > 35 && hd < 135) L = Math.max(L, .64);              // oranges/yellows/olives read as brown when dark: keep them light
  C = Math.max(C * 1.35, .2);
  let lo = 0, hi = C;                                   // largest chroma <= C that fits in sRGB at this L
  const fits = cc => oklabToLin(L, cc * Math.cos(h), cc * Math.sin(h)).every(v => v >= -1e-4 && v <= 1.0001);
  if(!fits(C)){ for(let k = 0; k < 18; k++){ const mid = (lo + hi) / 2; if(fits(mid)) lo = mid; else hi = mid; } C = lo; }
  return oklabToLin(L, C * Math.cos(h), C * Math.sin(h)).map(v => _gam(clamp(v, 0, 1)));
}

const ST = {
  gl: null, P: null, U: {}, ready_: false, lib: [], byTag: {}, recent: [], cornerBuf: null, cache: new Map(), morph: null,
  init(gl){
    this.gl = gl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if(!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error('strokes', gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.error('strokes link', gl.getProgramInfoLog(p)); return; }
    this.P = p;
    ['u_m', 'u_aspect', 'u_view', 'u_res', 'u_rad', 'u_shatter', 'u_seed', 'u_col', 'u_core', 'u_glow', 'u_alpha', 'u_rev', 'u_head', 'u_fail', 'u_failAmt', 'u_def', 'u_defAmt', 'u_defT', 'u_defP'].forEach(n => this.U[n] = gl.getUniformLocation(p, n));
    this._initFill(gl, sh);
    this.cornerBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const load = url => fetch(url, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    // claude/index.json (optional): ["set_a.json", ...] or {files: [...]}; missing/broken files are skipped silently
    const extra = load('assets/drawings/claude/index.json').then(ix => {
      const fs = (Array.isArray(ix) ? ix : (ix && Array.isArray(ix.files) ? ix.files : []))
        .filter(f => typeof f === 'string' && /^[\w.-]+\.json$/.test(f) && f !== 'library.json' && f !== 'index.json');
      return Promise.all(fs.map(f => load('assets/drawings/claude/' + f)));
    }).catch(() => []);
    Promise.all([load('assets/drawings/library.json'), load('assets/drawings/claude/library.json'), extra]).then(([a, b, more]) => {
      [a, b, ...(more || [])].forEach(L => { if(L && Array.isArray(L.drawings)) L.drawings.forEach(d => { try { this._add(d); } catch(e){} }); });
      this.ready_ = this.lib.length > 0;
    });
  },
  ready(){ return this.ready_ && !!this.P; },
  // ------------------------------------------------------------ rig animation clock + pose cache
  anim: true, frame: 0, _tickAt: -1e9, manual: false, poseBudgetMs: 1.0, stats: { ms: 0, posed: 0, skipped: 0 },
  M: { t: 0, beatPos: 0, bpm: 120, kick: 0, snare: 0, hat: 0, bass: 0, mid: 0, build: 0, drop: 0, calm: 0 },
  // call once per frame with the director state (main.js); hosts that only call draw() still animate (begin() ticks lazily)
  tick(st){
    const M = this.M;
    if(st){
      const L0 = st.L && st.L[0];
      M.t = st.t === undefined ? performance.now() / 1000 : st.t;
      M.beatPos = st.beatPos !== undefined ? st.beatPos : (st.beatCount || 0) + (st.beat || 0);
      M.bpm = st.bpm || 120; M.kick = st.kick || 0; M.snare = st.snare || 0; M.hat = st.hat || 0;
      M.bass = L0 && L0.bass !== undefined ? L0.bass : (st.level || 0); M.mid = L0 && L0.mid !== undefined ? L0.mid : (st.energy || 0);
      M.build = st.build || 0; M.drop = st.drop || 0; M.calm = st.calm || 0;
    } else {
      const now = performance.now() / 1000, dt = Math.min(.1, now - (M._wall || now)); M._wall = now;
      M.t += dt; M.beatPos += dt * (M.bpm || 120) / 60;
    }
    M._wall = performance.now() / 1000;
    this.frame++; this._tickAt = performance.now(); this._poseMs = 0;
    this.stats.ms = this.stats.ms * .95 + (this._lastMs || 0) * .05; this._lastMs = 0;
  },
  _rigOf(i){ const d = this.lib[i]; return d._rig || (d._rig = buildRig(d)); },
  _pose(i){
    const rig = this._rigOf(i);
    if(rig.frame === this.frame) return rig;
    rig.frame = this.frame;
    if(rig.ver > 0 && this._poseMs > this.poseBudgetMs){ this.stats.skipped++; return rig; }   // over budget: keep last pose
    const t0 = performance.now();
    poseRig(rig, this.M); rig.ver++;
    const dt = performance.now() - t0; this._poseMs += dt; this._lastMs = (this._lastMs || 0) + dt; this.stats.posed++;
    return rig;
  },
  // pose a drawing at a given music clock without touching the shared clock (tests / previews)
  rigInfo(i){ const r = this._rigOf(i); return { auto: r.auto, parts: r.parts.map(p => ({ name: p.name, parent: p.parent >= 0 ? r.parts[p.parent].name : null, anim: p.anim.map(a => a.type) })) }; },
  _initFill(gl, sh){
    const VSF = `#version 300 es
layout(location = 0) in vec2 a_p;
uniform mat3 u_m; uniform float u_aspect; uniform vec4 u_view; uniform vec2 u_res;
uniform int u_def; uniform float u_defAmt; uniform float u_defT; uniform vec4 u_defP;
out vec2 v_d;
${DEFORM}
void main(){ v_d = a_p; vec2 p = a_p; if(u_def > 0) p = deform(p, length(p) > 1e-4 ? normalize(p) : vec2(0.)); vec2 w = (u_m * vec3(p, 1.)).xy; vec2 uv = w / vec2(u_aspect, 1.) + .5; uv = (uv - u_view.xy) / u_view.zw;
  gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
    const FSF = `#version 300 es
precision highp float;
in vec2 v_d; uniform int u_fm; uniform vec3 u_c1; uniform vec3 u_c2; uniform float u_fa; uniform float u_wipe; uniform float u_kick;
out vec4 o;
void main(){
  vec3 c = u_c1; float a = u_fa;
  if(u_fm == 1) c = mix(u_c2, u_c1, clamp(v_d.y * .5 + .5, 0., 1.));                       // vertical gradient
  else if(u_fm == 2) c = mix(u_c1, u_c2, clamp(length(v_d), 0., 1.));                      // radial gradient
  else if(u_fm == 3){ float w = u_wipe * 2.3 - 1.15; a *= smoothstep(w + .04, w - .04, v_d.y) ; c = mix(u_c1, u_c2, smoothstep(w - .25, w, v_d.y)); }   // wipe in on the beat
  else if(u_fm == 4) c = mix(u_c1, u_c2, clamp(u_kick, 0., 1.));                         // flashes brighter on the kick (c2 = lighter neon)
  o = vec4(c * a, 1.);
}`;
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VSF)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FSF)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.error('strokes fill', gl.getProgramInfoLog(p)); return; }
    this.PF = p; this.UF = {};
    ['u_m', 'u_aspect', 'u_view', 'u_res', 'u_fm', 'u_c1', 'u_c2', 'u_fa', 'u_wipe', 'u_kick', 'u_def', 'u_defAmt', 'u_defT', 'u_defP'].forEach(n => this.UF[n] = gl.getUniformLocation(p, n));
  },
  // closed outer contours (tier 0, or any closed stroke above a size threshold), ear-clipped once and cached
  _fillMesh(i){
    const d = this.lib[i]; if(d._fill !== undefined) return d._fill;
    const tri = [];
    const area = q => { let s = 0; for(let k = 0; k < q.length; k++){ const a = q[k], b = q[(k + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
    let base = 0;
    d.strokes.forEach((st, si) => {
      const n = st.length / 3, b0 = base; base += n; if(n < 6) return;
      const x0 = st[0], y0 = st[1], x1 = st[(n - 1) * 3], y1 = st[(n - 1) * 3 + 1];
      if(Math.hypot(x1 - x0, y1 - y0) > .07) return;                          // not closed
      if(d.tiers && d.tiers[si] !== undefined && d.tiers[si] > 0) return;      // Claude sets: only the outer (tier 0) contour
      const step = Math.max(1, Math.ceil(n / 72));
      let q = []; for(let k = 0; k < n - 1; k += step) q.push([st[k * 3], st[k * 3 + 1], b0 + k]);
      q = q.filter((p, k) => k === 0 || Math.hypot(p[0] - q[k - 1][0], p[1] - q[k - 1][1]) > 1e-4);
      if(q.length < 3 || Math.abs(area(q)) < .04) return;                     // too small to fill
      if(area(q) < 0) q.reverse();
      earclip(q).forEach(j => tri.push(q[j][2]));
    });
    let mesh = null;
    if(tri.length){
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const idx = new Int32Array(tri), data = new Float32Array(tri.length * 2), rig = this._rigOf(i);
      for(let k = 0; k < idx.length; k++){ data[k * 2] = rig.P0[idx[k] * 2]; data[k * 2 + 1] = rig.P0[idx[k] * 2 + 1]; }
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 0);
      gl.bindVertexArray(null);
      mesh = { vao, vb, idx, data, n: idx.length, ver: -1 };
    }
    d._fill = mesh; return mesh;
  },
  hasFill(i){ return !!this._fillMesh(i); },
  // fill opts: {x,y,s|sx,sy,rot, mode 0 solid 1 vgrad 2 rgrad 3 wipe 4 kick, c1, c2, alpha, wipe, kick}
  drawFill(i, o){
    const m = this._fillMesh(i); if(!m || !this.PF) return false;
    const gl = this.gl, U = this.UF;
    const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), sx = o.sx === undefined ? o.s : o.sx, sy = o.sy === undefined ? o.s : o.sy;
    gl.useProgram(this.PF);
    gl.uniformMatrix3fv(U.u_m, false, new Float32Array([c * sx, s * sx, 0, -s * sy, c * sy, 0, o.x || 0, o.y || 0, 1]));
    gl.uniform1f(U.u_aspect, this._aspect); gl.uniform4fv(U.u_view, this._view); gl.uniform2f(U.u_res, this._w, this._h);
    gl.uniform1i(U.u_fm, o.mode || 0); gl.uniform3fv(U.u_c1, o.c1); gl.uniform3fv(U.u_c2, o.c2 || o.c1);
    gl.uniform1f(U.u_fa, o.alpha === undefined ? .45 : o.alpha); gl.uniform1f(U.u_wipe, o.wipe || 0); gl.uniform1f(U.u_kick, o.kick || 0);
    gl.uniform1i(U.u_def, o.def || 0); gl.uniform1f(U.u_defAmt, o.defAmt || 0); gl.uniform1f(U.u_defT, o.defT || 0);
    const dp = o.defP || [0, 0, 0, 0]; gl.uniform4f(U.u_defP, dp[0], dp[1], dp[2], dp[3]);
    const rig = this.anim && !o.still ? this._pose(i) : null;
    if(rig && m.ver !== rig.ver){                                   // the fill follows the animated pose
      const D = m.data, I = m.idx, Pp = rig.P;
      for(let k = 0; k < I.length; k++){ D[k * 2] = Pp[I[k] * 2]; D[k * 2 + 1] = Pp[I[k] * 2 + 1]; }
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D); m.ver = rig.ver;
    }
    gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
    gl.useProgram(this.P);
    return true;
  },
  _add(d){
    if(!d || !Array.isArray(d.strokes) || !d.strokes.length) return;
    if(/[^a-z0-9-]/.test(String(d.name || '')) || /(^|-)[a-z0-9](-|$)/.test(String(d.name || ''))) return;   // no-text rule on names
    const segs = [];
    d.strokes.forEach((st, si) => { for(let k = 0; k + 5 < st.length; k += 3) segs.push(st[k], st[k + 1], st[k + 3], st[k + 4], st[k + 2], st[k + 5], si, 1); });
    if(segs.length < 16 || segs.length > 8 * 900) return;
    const idx = this.lib.length;
    this.lib.push({ id: d.id || ('d' + idx), name: d.name, tags: d.tags || [], tiers: Array.isArray(d.tiers) ? d.tiers : null, parts: Array.isArray(d.parts) ? d.parts : null, idle: Array.isArray(d.idle) ? d.idle : null, idlePivot: Array.isArray(d.idlePivot) ? d.idlePivot : null, segs: new Float32Array(segs), n: segs.length / 8, nStrokes: d.strokes.length, strokes: d.strokes });
    (d.tags || []).forEach(t => (this.byTag[t] = this.byTag[t] || []).push(idx));
  },
  _vao(i){
    let e = this.cache.get(i); if(e) return e;
    const gl = this.gl, d = this.lib[i];
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const rig = this._rigOf(i);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, rig.out, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    e = { vao, vb, n: rig.nOut, ver: 0 }; this.cache.set(i, e);
    if(this.cache.size > 160){ const k = this.cache.keys().next().value; const o = this.cache.get(k); gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.vb); this.cache.delete(k); }
    return e;
  },
  // pool of drawings for a layer, by flavor tags, avoiding recently used ones
  pickPool(flavor, n){
    const tagsFor = { psy: ['organic', 'cosmic', 'creature', 'psy', 'mythic'], techno: ['techno', 'object', 'symbol', 'party'], peak: null, gathering: ['cosmic', 'organic', 'symbol'] }[flavor || 'peak'];
    let cand = tagsFor ? [...new Set(tagsFor.flatMap(t => this.byTag[t] || []))] : this.lib.map((_, i) => i);
    if(!cand.length) cand = this.lib.map((_, i) => i);
    const fresh = cand.filter(i => this.recent.indexOf(i) < 0);
    const src = fresh.length >= n ? fresh : cand;
    const out = [];
    for(let k = 0; k < n && src.length; k++){ const j = (Math.random() * src.length) | 0; out.push(src.splice(j, 1)[0]); }
    out.forEach(i => { this.recent.push(i); }); while(this.recent.length > 120) this.recent.shift();
    return out;
  },

  // ------------------------------------------------------------ public drawing API (also for the mapping layer)
  // begin(target or null, w, h, view, aspect) ... draw(...) ... end(R)
  begin(fbo, w, h, view, aspect, clear){
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    if(clear){ gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.useProgram(this.P);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(this.U.u_aspect, aspect); gl.uniform4fv(this.U.u_view, view); gl.uniform2f(this.U.u_res, w, h);
    gl.uniform1i(this.U.u_def, 0); gl.uniform1f(this.U.u_defAmt, 0);
    this._h = h; this._w = w; this._aspect = aspect; this._view = view;
    if(!this.manual && performance.now() - this._tickAt > 30) this.tick(null);   // nobody ticked this frame: keep the clock alive
  },
  // drawing index, opts: {x, y, sx, sy, rot, col:[r,g,b], core (px@1080), glow (px@1080), alpha, rev:[s0,s1,soft], head, fail, failAmt, shatter, seed}
  draw(i, o){
    const gl = this.gl, e = this._vao(i), k = this._h / 1080;
    const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), sx = o.sx === undefined ? o.s : o.sx, sy = o.sy === undefined ? o.s : o.sy;
    gl.uniformMatrix3fv(this.U.u_m, false, new Float32Array([c * sx, s * sx, 0, -s * sy, c * sy, 0, o.x || 0, o.y || 0, 1]));
    const core = (o.core || 2.4) * k, glow = (o.glow || 5) * k;
    gl.uniform1f(this.U.u_core, core); gl.uniform1f(this.U.u_glow, glow); gl.uniform1f(this.U.u_rad, core * .5 + glow * 3.2);
    gl.uniform3fv(this.U.u_col, o.col || [0, 1, 1]); gl.uniform1f(this.U.u_alpha, o.alpha === undefined ? 1 : o.alpha);
    const r = o.rev || [0, 1, .002]; gl.uniform3f(this.U.u_rev, r[0], r[1], r[2] || .002);
    gl.uniform1f(this.U.u_head, o.head || 0); gl.uniform1f(this.U.u_fail, o.fail === undefined ? -1 : o.fail); gl.uniform1f(this.U.u_failAmt, o.failAmt === undefined ? 1 : o.failAmt);
    gl.uniform1f(this.U.u_shatter, o.shatter || 0); gl.uniform1f(this.U.u_seed, o.seed || 0);
    gl.uniform1i(this.U.u_def, o.def || 0); gl.uniform1f(this.U.u_defAmt, o.defAmt || 0); gl.uniform1f(this.U.u_defT, o.defT || 0);
    const dp = o.defP || [0, 0, 0, 0]; gl.uniform4f(this.U.u_defP, dp[0], dp[1], dp[2], dp[3]);
    if(o.cut){ gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR); }
    if(i >= 0 && this.anim && !o.still){                          // rig animation: upload this frame's pose once
      const rig = this._pose(i);
      if(e.ver !== rig.ver){ gl.bindBuffer(gl.ARRAY_BUFFER, e.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rig.out); e.ver = rig.ver; }
    } else if(i >= 0 && e.ver !== 0){ const rig = this._rigOf(i); gl.bindBuffer(gl.ARRAY_BUFFER, e.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rig.rest); e.ver = 0; }
    gl.bindVertexArray(e.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, e.n);
    if(o.cut){ gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
  },
  // morph between two drawings (same point count), m = 0..1
  drawMorph(ia, ib, m, o, path){
    const gl = this.gl, N = 360;
    const pa = this._resampled(ia, N), pb = this._resampled(ib, N);
    if(!this.morph){
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, N * 32, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      this.morph = { vao, vb, data: new Float32Array(N * 8) };
    }
    const D = this.morph.data, e = ease(m), pk = this._pathPt;
    for(let k = 0; k < N; k++){
      const a0 = k * 3, a1 = (k + 1) * 3;
      let x0, y0, x1, y1;
      if(path === 'explode'){                                   // each segment flies as one particle (curved path), shrinking mid-flight
        const ax = pa[a0] + (pb[a0] - pa[a0]) * e, ay = pa[a0 + 1] + (pb[a0 + 1] - pa[a0 + 1]) * e;
        const bx = pa[a1] + (pb[a1] - pa[a1]) * e, by = pa[a1 + 1] + (pb[a1 + 1] - pa[a1 + 1]) * e;
        const h1 = hash(k * 1.37 + (o.seed || 0) * 9), h2 = hash(k * 2.11 + (o.seed || 0) * 5), s = Math.sin(Math.PI * e);
        const ang = Math.atan2(ay, ax) + (h1 - .5) * 2.5, r = s * (.55 + 1.2 * h2), sw = s * (h2 - .5) * 2;
        const dx = Math.cos(ang) * r - ay * sw * .6, dy = Math.sin(ang) * r + ax * sw * .6, sh = 1 - .6 * s;
        x0 = ax + dx; y0 = ay + dy; x1 = x0 + (bx - ax) * sh; y1 = y0 + (by - ay) * sh;
      } else { [x0, y0] = pk(pa, pb, k, N, e, path, o.seed || 0); [x1, y1] = pk(pa, pb, k + 1, N, e, path, o.seed || 0); }
      const visA = pa[a1 + 2], visB = pb[a1 + 2];               // pen-down flags
      D.set([x0, y0, x1, y1, k / N, (k + 1) / N, 0, visA + (visB - visA) * e], k * 8);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.morph.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
    const saved = this.cache; const fake = { vao: this.morph.vao, n: N };
    this.cache = new Map([[-1, fake]]); try { this.draw(-1, o); } finally { this.cache = saved; }
  },
  // in-between shape: linear, through a common spiral midpoint, or exploding into particles and re-forming
  _pathPt(pa, pb, k, N, e, path, seed){
    const ax = pa[k * 3], ay = pa[k * 3 + 1], bx = pb[k * 3], by = pb[k * 3 + 1];
    if(path === 'swirl'){
      const u = k / N, ang = u * 6.2831853 * 2.5 + seed * 6, r = .15 + .75 * Math.sqrt(u);
      const cx = Math.cos(ang) * r, cy = Math.sin(ang) * r;               // the shared spiral midpoint
      if(e < .5){ const t = ease(e * 2); return [ax + (cx - ax) * t, ay + (cy - ay) * t]; }
      const t = ease(e * 2 - 1); return [cx + (bx - cx) * t, cy + (by - cy) * t];
    }
    if(path === 'circle'){                                                     // through a common circle
      const u = k / N, ang = u * 6.2831853 + seed * 6, cx = Math.cos(ang) * .62, cy = Math.sin(ang) * .62;
      if(e < .5){ const t = ease(e * 2); return [ax + (cx - ax) * t, ay + (cy - ay) * t]; }
      const t = ease(e * 2 - 1); return [cx + (bx - cx) * t, cy + (by - cy) * t];
    }
    if(path === 'noise'){                                                      // a vortex swirl: inner points spin further
      const s = Math.sin(Math.PI * e), mx = ax + (bx - ax) * e, my = ay + (by - ay) * e, r = Math.hypot(mx, my);
      const ang = s * (3.2 * (1.25 - Math.min(1.2, r)) + (hash(k * .37 + seed) - .5) * .4), c = Math.cos(ang), sn = Math.sin(ang);
      return [c * mx - sn * my + s * .12 * Math.sin(my * 7 + seed * 5), sn * mx + c * my + s * .12 * Math.cos(mx * 7 + seed * 3)];
    }
    return [ax + (bx - ax) * e, ay + (by - ay) * e];
  },
  _resampled(i, N){
    const d = this.lib[i], rig = this.anim ? this._pose(i) : this._rigOf(i), src = this.anim ? rig.P : rig.P0;
    let mp = d._rsm;
    if(!mp || mp.N !== N){
      // walk all strokes as one path with invisible pen-up jumps (rest pose); N+1 samples = point index + fraction + pen flag
      const P0 = rig.P0, np = P0.length / 2, pen = new Uint8Array(np);
      for(let si = 0; si < rig.nS; si++) for(let q = rig.sst[si] + 1; q < rig.sst[si + 1]; q++) pen[q] = 1;
      const cum = new Float32Array(np); for(let q = 1; q < np; q++) cum[q] = cum[q - 1] + Math.hypot(P0[q * 2] - P0[q * 2 - 2], P0[q * 2 + 1] - P0[q * 2 - 1]) * (pen[q] ? 1 : .15);
      const T = cum[np - 1] || 1, J = new Int32Array(N + 1), F = new Float32Array(N + 1), PN = new Float32Array(N + 1);
      let j = 0;
      for(let k = 0; k <= N; k++){
        const tt = k / N * T; while(j < np - 2 && cum[j + 1] < tt) j++;
        J[k] = j; F[k] = clamp((tt - cum[j]) / Math.max(cum[j + 1] - cum[j], 1e-6), 0, 1); PN[k] = pen[Math.min(j + 1, np - 1)];
      }
      mp = d._rsm = { N, J, F, PN, out: new Float32Array((N + 1) * 3), ver: -1 };
    }
    const v = this.anim ? rig.ver : -2;
    if(mp.ver !== v){
      const o = mp.out, np = src.length / 2;
      for(let k = 0; k <= N; k++){ const j = mp.J[k], j1 = Math.min(j + 1, np - 1), f = mp.F[k];
        o[k * 3] = src[j * 2] + (src[j1 * 2] - src[j * 2]) * f; o[k * 3 + 1] = src[j * 2 + 1] + (src[j1 * 2 + 1] - src[j * 2 + 1]) * f; o[k * 3 + 2] = mp.PN[k]; }
      mp.ver = v;
    }
    return mp.out;
  },
  end(R){ const gl = this.gl; gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.bindVertexArray(R ? R.vao : null); },

  // ------------------------------------------------------------ generators
  // per-appearance choices (fill on/off + mode, variant), keyed by the layer's persistent drawing pool
  _apState(key, st){
    if(!this._ap) this._ap = new WeakMap();
    let a = this._ap.get(key);
    if(!a){
      const big = (st.drop || 0) > .3 || (st.energy || 0) > .72 || (st.build || 0) > .5;   // fills mostly at big moments (~25-35% overall)
      a = { r: Math.random(), r2: Math.random(), fill: Math.random() < (big ? .62 : .16), fmode: (Math.random() * 5) | 0 };
      this._ap.set(key, a);
    }
    return a;
  },
  _chain(ap, pool){       // morph chain: each next drawing shares the most tags with the current one (mushroom -> eye -> jellyfish -> planet)
    if(ap.chain && ap.chainPool === pool) return ap.chain;
    const lib = this.lib, used = new Set(); let cur = pool[0]; const ch = [cur]; used.add(cur);
    while(ch.length < pool.length){
      let best = -1, bs = -1;
      for(const j of pool){ if(used.has(j)) continue; const s = lib[j].tags.filter(t => lib[cur].tags.indexOf(t) >= 0).length + Math.random() * .6; if(s > bs){ bs = s; best = j; } }
      ch.push(best); used.add(best); cur = best;
    }
    ap.chain = ch; ap.chainPool = pool; return ch;
  },
  drawGen(R, gdef, L, st, view, aspect, target){
    if(!this.ready()){ const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const pool = L.pool && L.pool.length ? L.pool : (L._pool || (L._pool = this.pickPool(st.flavor || 'peak', 12)));
    const pal = st.pal, P = t => [0, 1, 2].map(c => Math.max(0, pal[0][c] + pal[1][c] * Math.cos(6.2831853 * (pal[2][c] * t + pal[3][c]))));
    const bp = st.beatCount + st.beat, t = st.t, W = aspect * .5, k = st.L && st.L[0] ? (st.L[0].kick || 0) : (st.kick || 0);
    const bass = st.L && st.L[0] ? (st.L[0].bass || 0) : 0, mid = st.L && st.L[0] ? (st.L[0].mid || 0) : 0, snare = st.snare || 0;
    const pk = j => pool[((j % pool.length) + pool.length) % pool.length];
    const core = 2.3 + 2.2 * k, glow = 4.5 + 3 * k;
    const ap = this._apState(pool, st), dbg = this.dbg || {};
    // ---- solid neon fills
    const fillOn = dbg.fill !== undefined ? dbg.fill >= 0 : ap.fill;
    const inv = fillOn && (dbg.fill === 5 || (dbg.fill === undefined && (st.drop || 0) > .55));    // inverted: drops only
    const fmode = dbg.fill >= 0 && dbg.fill < 5 ? dbg.fill : ap.fmode;
    const norm = (c, m) => { const x = Math.max(c[0], c[1], c[2], 1e-3); return c.map(v => v / x * m); };
    const beatWipe = (Math.floor(bp % 4) + ease((bp % 1) * 3)) / 4;
    this.begin(target.f, target.w, target.h, view, aspect, true);
    const D = (i, o) => this.draw(i, Object.assign({ core, glow, seed: L.seed || 0 }, o));
    const FD = (i, o, x) => {
      if(!fillOn || !this.hasFill(i)) return null;
      const a = (o.alpha === undefined ? 1 : o.alpha) * (x && x.fa !== undefined ? x.fa : 1); if(a <= .01) return null;
      const fo = { x: o.x, y: o.y, s: o.s, sx: o.sx, sy: o.sy, rot: o.rot, def: o.def, defAmt: o.defAmt, defT: o.defT, defP: o.defP, kick: k, wipe: x && x.wipe !== undefined ? x.wipe : beatWipe };
      if(inv){ this.drawFill(i, Object.assign(fo, { mode: 0, c1: norm(P(.15), .95), alpha: a * (.8 + .25 * k) })); return { cut: true, col: [1, 1, 1], alpha: .62, glow: 2.2, head: 0 }; }
      // deep saturated neon: darkened in OKLCh (L ~.42, chroma kept/boosted, hue nudged toward the secondary colour), never RGB-dimmed
      const fm = x && x.mode !== undefined ? x.mode : fmode, base = P(.0), sec = P(.5);
      const c1 = neonFill(base, .42, sec), c2 = fm === 4 ? neonFill(base, .68, sec) : neonFill(base, .32, sec, .4);
      this.drawFill(i, Object.assign(fo, { mode: fm, c1, c2, alpha: a }));
      return {};
    };
    const DL = (i, o, x) => {
      const ov = FD(i, o, x); D(i, ov ? Object.assign({}, o, ov) : o);
      if(ov && ov.cut) D(i, Object.assign({}, o, { alpha: (o.alpha === undefined ? 1 : o.alpha) * .4 }));   // inverted: dim lines outside the fill stay visible
    };
    switch(gdef.mode){
      case 'drawon': {
        const bar = Math.floor(bp / 4), ph = (bp % 4) / 4;
        const flick = ph > .8 ? (.55 + .45 * (hash(Math.floor(t * 24)) > .3 ? 1 : 0)) : 1;
        const br = ap.r2 < .3 ? { def: 5, defAmt: .12 + .35 * bass, defT: t } : {};
        DL(pk(bar), Object.assign({ x: 0, y: 0, s: .46, col: P(.0), rev: [0, ease(ph * 1.7), .004], head: ph < .6 ? 1 : 0, alpha: flick * (1 - ease((ph - .9) * 10)) }, br),
           { mode: fmode === 4 ? 4 : 3, wipe: ease(ph * 1.7 - .35) });
        D(pk(bar - 1), { x: -W * .62, y: 0, s: .2, col: P(.5), alpha: .35 });
        D(pk(bar + 1), { x: W * .62, y: 0, s: .2, col: P(.5), alpha: .35 * ease(ph * 4) });
        break;
      }
      case 'sign': {
        const n = aspect > 2.6 ? 5 : 3;
        for(let i = 0; i < n; i++){
          const x = (i / (n - 1) - .5) * W * 1.55, id = pk(Math.floor(bp / 16) + i), d = this.lib[id];
          const buzz = .82 + .18 * hash(Math.floor(t * 60) + i * 7);
          const failing = hash(Math.floor(t * .5) + i * 13) > .72;
          DL(id, { x, y: 0, s: .26, col: P(i % 2 ? .5 : 0), alpha: buzz, fail: failing ? Math.floor(hash(Math.floor(t * .5) + i) * d.nStrokes) : -1,
                  failAmt: hash(Math.floor(t * 18) + i) > .5 ? .15 : 1, core: core * (1 + .6 * k), glow: glow * (1 + .8 * k) }, { mode: fmode === 3 ? 4 : fmode });
        }
        break;
      }
      case 'morph': {   // morph CHAIN of related drawings, one per bar, exaggerated in-betweens (spiral / circle / particles / vortex)
        const ch = this._chain(ap, pool), ck = j => ch[((j % ch.length) + ch.length) % ch.length];
        const bar = Math.floor(bp / 4), ph = (bp % 4) / 4, m = ease((ph * 4 - 2.4) / 1.6);
        const paths = ['swirl', 'circle', 'explode', 'noise'], path = dbg.path || paths[Math.floor(hash(bar * 1.7 + ap.r * 10) * 4)];
        const ia = ck(bar), ib = ck(bar + 1), mo = { x: 0, y: 0, s: .46, col: P(.0), core, glow, seed: bar * .37 + (L.seed || 0) };
        if(path === 'noise' && m > 0 && m < 1){ mo.def = 1; mo.defAmt = Math.sin(Math.PI * m) * (.8 + .6 * mid); mo.defT = t; }
        if(m <= 0) DL(ia, mo); else if(m >= 1) DL(ib, mo);
        else { if(m < .3) FD(ia, mo, { fa: 1 - m / .3 }); if(m > .7) FD(ib, mo, { fa: (m - .7) / .3 }); this.drawMorph(ia, ib, m, mo, path); }
        this.drawMorph(ck(bar - 1), ia, ease((ph * 4 - 2.4) / 1.6 + 1), { x: -W * .62, y: 0, s: .2, col: P(.5), alpha: .45, core, glow });
        this.drawMorph(ib, ck(bar + 2), m, { x: W * .62, y: 0, s: .2, col: P(.5), alpha: .45, core, glow }, path === 'explode' ? 'swirl' : path);
        break;
      }
      case 'trip': {    // trippy deformations: liquify, melt, twist, mirror-fold, breathe, glitch slices
        const list = (st.flavor === 'techno') ? [6, 4, 3, 5, 6] : [1, 2, 3, 5, 4, 1];
        const cyc = Math.floor(bp / 8), ph = (bp % 8) / 8, mode = dbg.def || list[(cyc + Math.floor(ap.r * 7)) % list.length];
        const fade = ease(Math.min(ph * 8, (1 - ph) * 8));
        let amt = 0, dP = [0, 0, 0, 0], dT = t;
        if(mode === 1){ amt = .35 + 1.2 * mid + .4 * (st.build || 0); dT = t * (1 + mid); }
        else if(mode === 2){ amt = .2 + 1.1 * ease((bp % 2) / 2); dP = [0, 0, Math.floor(bp / 2) * 1.3, 0]; }          // drips grow, re-form on the kick
        else if(mode === 3) amt = Math.sin(bp * Math.PI / 8) * (.7 + .6 * bass);
        else if(mode === 4){ amt = .5 + .5 * Math.sin(bp * Math.PI / 4); dP = [t * .35 + cyc * .7, .3 * Math.sin(t * .5), 0, 0]; }
        else if(mode === 5) amt = .25 + .9 * bass + .6 * k;
        else if(mode === 6) amt = .15 + 1.2 * snare + .6 * k;
        if(dbg.defAmt !== undefined) amt = dbg.defAmt; else amt *= fade;
        const id = pk(cyc), df = { def: mode, defAmt: amt, defT: dT, defP: dP };
        DL(id, Object.assign({ x: 0, y: 0, s: .44, col: P(0) }, df));
        D(pk(cyc + 1), Object.assign({ x: -W * .62, y: 0, s: .19, col: P(.5), alpha: .45 }, df));
        D(pk(cyc + 2), Object.assign({ x: W * .62, y: 0, s: .19, col: P(.5), alpha: .45 }, df));
        break;
      }
      case 'parade': {
        const per = 2.2 * W / 9;
        for(let j = 0; j < 10; j++){
          const kb = Math.floor(bp) - j, x = W * 1.1 - (bp - kb) * per;
          if(x < -W * 1.15) continue;
          const hop = .06 * Math.exp(-st.beat * 6) * (j === 0 ? 0 : 1);
          DL(pk(kb), { x, y: -.05 + hop, s: .15, col: P(kb % 2 ? .5 : 0), rot: Math.sin(bp * .5 + j) * .08 });
        }
        break;
      }
      case 'rain': {
        const swarm = (L.seed || 0) > .5;
        for(let i = 0; i < 34; i++){
          const h1 = hash(i * 1.7 + 3), h2 = hash(i * 2.3 + 9), h3 = hash(i * 3.1 + 1);
          let x, y;
          if(swarm){ const a = t * (.15 + .2 * h3) + i * 2.39996; const r = .12 + .33 * h2; x = Math.cos(a) * r * W * 1.6; y = Math.sin(a) * r; }
          else { x = (h1 - .5) * 2 * W; y = .58 - ((h2 + t * (.05 + .07 * h3) * (1 + st.energy)) % 1) * 1.16; }
          D(pk(i), { x, y, s: .04 + .04 * h3, rot: t * (h1 - .5) * 1.5, col: P(h1 * .5), alpha: .55 + .45 * k * (i % 3 === 0 ? 1 : .3), core: core * .8, glow: glow * .8 });
        }
        break;
      }
      case 'coin': {
        const ang = Math.PI * (Math.floor(bp) + ease(st.beat * 2.5));
        const c = Math.cos(ang), id = pk(Math.floor((bp + .3) / 4));
        DL(id, { x: 0, y: 0, sx: .44 * c, sy: .44 * (.94 + .06 * Math.abs(c)), col: P(c > 0 ? 0 : .5) });
        [-1, 1].forEach((sgn, j) => { const c2 = Math.cos(ang + 1.2 * sgn); D(pk(Math.floor(bp / 4) + 3 + j), { x: sgn * W * .62, y: 0, sx: .18 * c2, sy: .18, col: P(.5), alpha: .5 }); });
        break;
      }
      case 'kaleido': {
        const vars = ['ring', 'mandala', 'fractal'], v = dbg.variant || vars[Math.floor(ap.r * 3)];
        if(v === 'mandala'){       // rotating mandala ring that collapses back into one drawing every 2 bars
          const ph = (bp % 8) / 8, spread = Math.pow(Math.sin(Math.PI * ph), .7), id = pk(Math.floor(bp / 8)), N = 6 + 2 * Math.floor(ap.r2 * 3);
          const base = t * .25, s = .1 + .34 * (1 - spread);
          for(let i = N - 1; i >= 0; i--){
            const a = i / N * 6.2831853 * spread + base, R1 = .33 * spread;
            const o = { x: Math.cos(a) * R1 * (aspect > 2.6 ? 1.3 : 1), y: Math.sin(a) * R1, s, rot: (a - Math.PI / 2) * spread, col: P(i % 2 ? .5 : 0), alpha: i ? .3 + .7 * spread : 1 };
            if(i) D(id, o); else DL(id, o, { fa: 1 - spread });
          }
        } else if(v === 'fractal'){   // fractal echo: nested shrinking copies spinning inward
          const id = pk(Math.floor(bp / 8)), f = (t * .14 * (1 + .5 * (st.energy || 0))) % 1;
          for(let j = 6; j >= 0; j--){
            const kk = j + f, s = .5 * Math.pow(.6, kk), a = Math.min(1, smooth(0, .6, kk)) * smooth(0, 1.2, 7 - kk);
            const o = { x: 0, y: 0, s, rot: kk * .55 + t * .2 * (j % 2 ? 1 : -1), col: P((j + Math.floor(t * .14)) % 2 ? .5 : 0), alpha: a * (.55 + .45 * Math.pow(.85, j)), core: core * (.6 + .4 * Math.pow(.8, kk)), glow: glow * (.6 + .4 * Math.pow(.8, kk)) };
            if(j === 0) DL(id, o); else D(id, o);
          }
        } else {
          const N = 8 + 2 * Math.floor((L.seed || 0) * 3), id = pk(Math.floor(bp / 8)), R1 = .3 * (1 + .06 * k);
          for(let i = 0; i < N; i++){
            const a = i / N * 6.2831853 + t * .1;
            D(id, { x: Math.cos(a) * R1, y: Math.sin(a) * R1, s: .075, rot: a - Math.PI / 2, col: P(i % 2 ? .5 : 0) });
          }
          for(let i = 0; i < N / 2; i++){
            const a = i / (N / 2) * 6.2831853 - t * .17;
            D(pk(Math.floor(bp / 8) + 1), { x: Math.cos(a) * .14, y: Math.sin(a) * .14, s: .05, rot: a + Math.PI / 2, col: P(.5), alpha: .8 });
          }
        }
        break;
      }
      case 'shatter': {   // shatters on drops; every 2 bars explodes into particles that fly on curved paths and re-form as a DIFFERENT drawing
        const sh = Math.max(st.drop || 0, .12 * snare) * 1.4, c = Math.floor(bp / 8), ph = (bp % 8) / 8, m = dbg.m !== undefined ? dbg.m : ease((ph - .62) / .38);
        const mo = { x: 0, y: 0, s: .46, col: P(0), core, glow, seed: c * .37 };
        if(m > 0 && m < 1) this.drawMorph(pk(c), pk(c + 1), m, mo, 'explode');
        else DL(pk(c), Object.assign(mo, { shatter: sh }));
        D(pk(c + 2), { x: -W * .62, y: 0, s: .2, col: P(.5), alpha: .45, shatter: sh * .8, seed: 3.1 });
        D(pk(c + 3), { x: W * .62, y: 0, s: .2, col: P(.5), alpha: .45, shatter: sh * .8, seed: 5.7 });
        break;
      }
      case 'giant': {
        const id = pk(Math.floor(bp / 32)), tr = (bp % 16) / 16;
        const o = { x: 0, y: 0, sx: W * .9, sy: .46, col: P(0), core: core * 1.2, glow: glow * 1.3 };
        FD(id, Object.assign({}, o, { alpha: .45 }));
        D(id, Object.assign({}, o, { alpha: .14 }));
        D(id, Object.assign({}, o, { rev: [tr - .22, tr, .06], head: 1, alpha: 1 }));
        break;
      }
    }
    this.end(R);
  }
};

// ------------------------------------------------------------ generator definitions (cheap: layer happily over patterns)
// prim/sec kept low: drawings are occasional accents, patterns stay the main show (user request)
const RAR = 9 / 10;   // 10 drawing generators share the weight the original 9 had
const G = (name, mode, o) => ({ name, strokes: true, mode, style: o.style || 'graphic', energy: o.e, cost: 1, prim: (o.prim ? o.prim * .15 : .12) * RAR, sec: (o.sec ? o.sec * .15 : .18) * RAR,
  xf: [1, 0, 0, 0, 0, 0, 0], fb: o.fb === undefined ? .3 : o.fb, zoom: o.zoom || 1.0, orient: true, flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff });
const NEW = [
  G('DRAW_ON', 'drawon', { e: .5, flv: [1, 1, .8], aff: [.5, .6, .2, .3, .5, .3, .4, .6], fb: .35 }),
  G('NEON_SIGN', 'sign', { e: .55, flv: [.8, 1.1, .9], aff: [.5, .6, .4, .4, .7, .2, .4, .4], fb: .2 }),
  G('MORPH', 'morph', { e: .5, flv: [1.2, .9, .8], aff: [.5, .6, .2, .4, .5, .4, .4, .7], fb: .4 }),
  G('PARADE', 'parade', { e: .65, flv: [.9, 1, 1], aff: [.6, .7, .3, .5, .8, .2, .3, .5], fb: .25 }),
  G('TRIP', 'trip', { e: .6, flv: [1.3, 1, 1], aff: [.6, .6, .4, .5, .6, .4, .5, .8], fb: .4 }),
  G('DRAW_RAIN', 'rain', { e: .55, flv: [1.1, .8, 1], aff: [.5, .6, .3, .8, .5, .3, .4, .6], fb: .45 }),
  G('COIN_SPIN', 'coin', { e: .6, flv: [.8, 1.1, 1], aff: [.6, .6, .3, .3, .8, .2, .4, .3], fb: .3 }),
  G('DRAW_KALEIDO', 'kaleido', { e: .5, flv: [1.3, .8, .9], aff: [.5, .6, .2, .6, .5, .4, .3, .7], fb: .4 }),
  G('SHATTER', 'shatter', { e: .8, flv: [1, 1, 1.3], aff: [.8, .6, .5, .5, .7, .3, .5, .4], fb: .35 }),
  G('GIANT', 'giant', { e: .25, flv: [1.2, .9, .5], aff: [.25, .5, .2, .2, .3, .3, .5, .6], fb: .4, prim: 1.0, sec: .9 })
];
NEW.forEach(g => { if(A.SMART) A.SMART.GEN[g.name] = g.aff; A.GENS.push(g); });
A.STROKES = ST;
})();
