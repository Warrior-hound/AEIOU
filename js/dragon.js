// aeiou visualizer - NEON CHINESE DRAGON: a long serpentine line-art dragon chasing a flaming pearl across the whole wall.
// Rendered with the STROKES neon tube renderer (js/strokes.js must load BEFORE this file; it hooks STROKES.drawGen).
// HEAD: hand-authored vector art (SVG-like M/L/C/Q paths, finely resampled) in three tiers (bold contour, features, fine detail),
//   rigged: jaw (chomp on the kick, wide ROAR on the drop), upper head tilt, antler sway, blinking eye, flowing whiskers + beard (u_mid).
// BODY: procedural along a follow-the-leader trail of the head: back/belly contours, scale arcs (hat shimmer), belly plates,
//   flame spikes on the spine, flowing mane, four paddling legs with claws + elbow flames, flame-fan tail.
// MOTION is a pure function of synced clocks (st.mt = energy-weighted music time, beat position), so the two projector
//   windows draw the same dragon: the head follows a wandering route W(tau) with orbit loops around the pearl
//   (circling episodes, tighter + faster during the build), the body trails the head's past positions,
//   one body wave per bar (amplitude = bass), kick = lunge, drop = ROAR + flame burst + body flash, calm = slow dim breathing glide.
// Entries: DRAGON, DRAGON_PAIR (two dragons swirling round one pearl). Flags: strokes + dragon + showpiece, sec 0 (never an overlay).
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const TAU = Math.PI * 2, STEP = .011;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = x => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ geometry (same toolkit as monster_art.js)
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
const plen = pl => { let L = 0; for(let i = 1; i < pl.length; i++) L += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); return L; };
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
function at(pl, t){
  const L = plen(pl) * clamp(t, 0, 1);
  let acc = 0;
  for(let i = 1; i < pl.length; i++){
    const a = pl[i - 1], b = pl[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if(acc + l >= L || i === pl.length - 1){ const f = l > 0 ? Math.min(1, (L - acc) / l) : 0; return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: [(b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)] }; }
    acc += l;
  }
  return { p: pl[0], t: [1, 0] };
}
function offset(pl, d){
  const out = pl.map((p, i) => {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const dd = typeof d === 'function' ? d(i / (pl.length - 1)) : d;
    return [p[0] - ty * dd, p[1] + tx * dd];
  });
  return out;
}
function trim(pl, t0, t1){
  const L = plen(pl), out = []; let acc = 0;
  out.push(at(pl, t0).p);
  for(let i = 1; i < pl.length; i++){ acc += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); const f = acc / L; if(f > t0 && f < t1) out.push(pl[i]); }
  out.push(at(pl, t1).p);
  return resample(out);
}
const xfm = (pl, f) => pl.map(p => f(p[0], p[1]));
function rotAbout(pl, cx, cy, a){ const c = Math.cos(a), s = Math.sin(a); return xfm(pl, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); }
function arc(cx, cy, r, a0, a1, ry, step){
  const n = Math.max(24, Math.ceil(Math.abs(a1 - a0) * Math.max(r, ry || r) / (step || STEP) * 1.5)), out = [];
  for(let k = 0; k <= n; k++){ const a = a0 + (a1 - a0) * k / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * (ry === undefined ? r : ry)]); }
  return out;
}
const circle = (cx, cy, r) => arc(cx, cy, r, 0, TAU);
function spiral(cx, cy, r0, r1, a0, turns, step){
  const n = Math.max(step ? 12 : 40, Math.ceil(Math.abs(turns) * TAU * Math.max(r0, r1) / (step || STEP) * (step ? 1 : 1.5))), out = [];
  for(let k = 0; k <= n; k++){ const f = k / n, a = a0 + turns * TAU * f, r = r0 + (r1 - r0) * Math.pow(f, .85); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}
function curlEnd(pl, r, turns, dir, step){
  const e = pl[pl.length - 1], q = pl[Math.max(0, pl.length - 3)];
  let tx = e[0] - q[0], ty = e[1] - q[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  const nx = -ty * dir, ny = tx * dir, cx = e[0] + nx * r, cy = e[1] + ny * r;
  return spiral(cx, cy, r, r * .2, Math.atan2(e[1] - cy, e[0] - cx), turns * dir, step);
}
// tapered closed blade along a centre curve: w(f) half width, f 0..1 -> one outline (left side out, right side back), pointed tip
function blade(pl, w0, w1, pw){
  const W = typeof w0 === 'function' ? w0 : f => w0 + (w1 - w0) * Math.pow(f, pw || 1);
  const L = offset(pl, W), R = offset(pl, f => -W(f));
  return resample(L.concat(R.reverse()));
}
function teeth(lip, spec, dir){
  return spec.map(([t0, t1, len, hook]) => {
    const a = at(lip, t0).p, b = at(lip, t1).p, m = at(lip, (t0 + t1) / 2).p;
    const tip = [m[0] + (hook || 0), m[1] + dir * len];
    return P1(`M ${a[0]} ${a[1]} C ${a[0]} ${a[1] + dir * len * .55} ${tip[0] - (b[0] - a[0]) * .1} ${tip[1] - dir * len * .25} ${tip[0]} ${tip[1]}` +
              ` C ${tip[0] + (b[0] - a[0]) * .25} ${tip[1] - dir * len * .3} ${b[0]} ${b[1] + dir * len * .5} ${b[0]} ${b[1]}`);
  });
}
// flowing strand by integrating a bending angle: start (x, y), angle a0, length len, total turn dA, wave amp/frequency/phase, n points
function strand(x, y, a0, len, dA, amp, freq, ph, n, grow){
  const out = [[x, y]], st = len / n;
  for(let k = 1; k <= n; k++){
    const f = k / n, a = a0 + dA * (1 - Math.exp(-f * (grow || 3))) / (1 - Math.exp(-(grow || 3))) + amp * Math.sin(TAU * freq * f - ph) * f;
    x += Math.cos(a) * st; y += Math.sin(a) * st; out.push([x, y]);
  }
  return out;
}

// ------------------------------------------------------------------ HEAD ART (head units: neck centre at 0,0, snout tip at x ~1.13, y up)
// tier 0 bold contour, 1 features, 2 fine detail; col 0 contour, 1 detail, 2 accent; grp 'up' (skull) or 'jaw'
const HINGE = [0.24, -0.06], HORN0 = [0.24, 0.35], EYE = [0.435, 0.157];
let HEAD = null;
function buildHead(){
  const parts = [];
  const add = (role, tier, col, strokes, o) => parts.push(Object.assign({ role, tier, col, grp: 'up', strokes: strokes.filter(s => s && s.length > 1) }, o || {}));
  const top = P1('M -0.1 0.17 C -0.02 0.29 0.12 0.37 0.28 0.37 C 0.4 0.37 0.47 0.335 0.56 0.29 C 0.66 0.245 0.76 0.215 0.85 0.215 C 0.89 0.27 0.96 0.31 1.03 0.28 C 1.1 0.25 1.135 0.17 1.125 0.09 C 1.12 0.03 1.09 -0.02 1.03 -0.035');
  const lipU = P1('M 1.03 -0.035 C 0.96 -0.05 0.9 -0.03 0.84 -0.045 C 0.72 -0.07 0.6 -0.06 0.5 -0.08 C 0.42 -0.095 0.36 -0.1 0.3 -0.085');
  add('skull', 0, 0, [top, lipU, curlEnd(lipU, .028, 1.25, -1), P1('M -0.1 0.17 C -0.17 0.09 -0.17 -0.02 -0.11 -0.09 C -0.05 -0.15 0.06 -0.14 0.16 -0.07')]);
  add('skull', 2, 1, [trim(offset(top, -.035), .2, .55), trim(offset(top, -.03), .64, .93)]);
  // snout side, cheekbone, nose bridge wrinkles, nostril
  add('skull', 1, 1, [P1('M 1.0 0.115 C 0.9 0.1 0.74 0.105 0.6 0.065 C 0.5 0.035 0.4 0.03 0.31 0.05'),
    spiral(1.0, 0.195, .05, .009, 2.6, -1.15), P1('M 1.07 0.125 C 1.05 0.085 1.0 0.075 0.955 0.095')]);
  add('skull', 2, 1, [P1('M 0.74 0.235 Q 0.765 0.2 0.735 0.165'), P1('M 0.79 0.225 Q 0.815 0.19 0.785 0.155'), P1('M 0.69 0.25 Q 0.715 0.215 0.69 0.18'),
    P1('M 0.95 0.04 C 0.85 0.035 0.74 0.045 0.64 0.02'), P1('M 0.86 0.08 Q 0.84 0.05 0.86 0.02'), P1('M 0.78 0.085 Q 0.76 0.055 0.78 0.025'), P1('M 0.7 0.075 Q 0.68 0.045 0.7 0.015'),
    P1('M 0.57 0.11 C 0.52 0.06 0.4 0.065 0.3 0.12')]);
  // eye (fierce, slanted) + streaks
  const lidU = P1('M 0.53 0.13 C 0.48 0.205 0.4 0.228 0.33 0.192'), lidL = P1('M 0.53 0.13 C 0.47 0.09 0.39 0.1 0.33 0.192');
  add('eye', 1, 2, [lidU, lidL], { blink: 1 });
  add('iris', 1, 2, [circle(EYE[0], EYE[1], .031)], { blink: 1 });
  add('pupil', 2, 3, [arc(EYE[0], EYE[1], .007, 0, TAU, .026)], { blink: 1 });
  add('eye', 2, 2, [P1('M 0.33 0.192 C 0.28 0.218 0.22 0.218 0.15 0.24'), P1('M 0.35 0.162 C 0.3 0.145 0.25 0.15 0.19 0.17'), arc(EYE[0], EYE[1], .046, .5, 2.5, .05)]);
  // brow (heavy) + flame tufts handled per frame
  const brow = P1('M 0.6 0.2 C 0.55 0.3 0.45 0.335 0.36 0.315 C 0.28 0.3 0.2 0.325 0.13 0.375');
  add('brow', 1, 0, [brow, curlEnd(trim(brow, 0, .2).reverse(), .02, 1.1, 1)]);
  // cheek whorl + jaw-hinge frills
  add('skull', 1, 1, [spiral(0.2, -0.005, .075, .012, -.4, 1.45)]);
  const fr = [[0.14, 0.0, -2.9, .34], [0.11, -0.06, -2.65, .38], [0.1, -0.11, -2.35, .3]];
  fr.forEach(([x, y, a, l], i) => add('fin', 1, 1, [blade(strand(x, y, a, l, -.5, 0, 0, 0, 30), .03, .002, 1.2)], { pivot: [x, y], ph: i * 1.3 }));
  fr.forEach(([x, y, a, l], i) => add('fin', 2, 1, [strand(x - .01, y, a, l * .7, -.5, 0, 0, 0, 22)], { pivot: [x, y], ph: i * 1.3 }));
  // antlers (near: bold; far: rotated back, fine) with tines and growth rings
  const beam = P1('M 0.24 0.35 C 0.16 0.5 0.02 0.58 -0.16 0.62 C -0.32 0.655 -0.44 0.72 -0.52 0.84');
  const tines = [[.28, .2, 1.2, -.3], [.55, .22, 1.0, -.2], [.78, .16, .9, .25]];
  const antler = (rot, tier, col, al) => {
    const B = rotAbout(beam, HORN0[0], HORN0[1], rot), out = [blade(B, .038, .006, .9)], rings = [];
    tines.forEach(([t, len, ang, c]) => { const q = at(B, t), a = Math.atan2(q.t[1], q.t[0]) + ang;
      const e = [q.p[0] + Math.cos(a) * len, q.p[1] + Math.sin(a) * len], m = [q.p[0] + Math.cos(a - c) * len * .55, q.p[1] + Math.sin(a - c) * len * .55];
      out.push(blade(P1(`M ${q.p[0]} ${q.p[1]} Q ${m[0]} ${m[1]} ${e[0]} ${e[1]}`), .016, .004)); });
    for(let i = 0; i < 9; i++){ const t = .06 + i * .085, q = at(B, t), w = (.038 + (.006 - .038) * Math.pow(t, .9)) * .85, nx = -q.t[1], ny = q.t[0];
      rings.push(P1(`M ${q.p[0] + nx * w} ${q.p[1] + ny * w} Q ${q.p[0] - q.t[0] * w * .5} ${q.p[1] - q.t[1] * w * .5} ${q.p[0] - nx * w} ${q.p[1] - ny * w}`)); }
    add('horn', tier, col, out, { alpha: al });
    add('horn', 2, 1, rings, { alpha: al * .9 });
  };
  antler(.22, 2, 0, .55);
  antler(0, 0, 0, 1);
  // upper teeth + fangs
  add('teeth', 2, 2, teeth(lipU, [[.03, .1, .12, -.01], [.12, .18, .045], [.2, .26, .045], [.28, .34, .045], [.36, .42, .04], [.44, .5, .04], [.52, .6, .085, .01], [.62, .68, .035], [.7, .77, .03]], -1));
  // jaw (rigged, pivot HINGE)
  const jaw = P1('M 0.16 -0.07 C 0.24 -0.17 0.42 -0.225 0.62 -0.215 C 0.76 -0.205 0.88 -0.17 0.93 -0.12 C 0.955 -0.095 0.945 -0.07 0.915 -0.065');
  const lipL = P1('M 0.915 -0.065 C 0.8 -0.07 0.62 -0.075 0.48 -0.085 C 0.4 -0.09 0.34 -0.095 0.3 -0.09');
  add('jaw', 0, 0, [jaw, lipL], { grp: 'jaw' });
  add('jaw', 2, 1, [P1('M 0.87 -0.13 C 0.72 -0.155 0.52 -0.155 0.34 -0.125'), P1('M 0.9 -0.105 Q 0.87 -0.12 0.88 -0.15'), P1('M 0.8 -0.115 Q 0.77 -0.135 0.78 -0.17'),
    P1('M 0.7 -0.115 Q 0.67 -0.14 0.68 -0.18'), P1('M 0.6 -0.12 Q 0.57 -0.145 0.58 -0.185')], { grp: 'jaw' });
  add('teeth', 2, 2, teeth(lipL, [[.02, .09, .09, .01], [.12, .19, .035], [.21, .28, .035], [.3, .37, .035], [.4, .47, .03], [.5, .58, .06, -.01], [.62, .7, .028]], 1), { grp: 'jaw' });
  add('tongue', 1, 2, [P1('M 0.34 -0.1 C 0.5 -0.13 0.66 -0.1 0.8 -0.13 C 0.88 -0.15 0.93 -0.11 0.9 -0.07'), P1('M 0.8 -0.13 C 0.86 -0.17 0.92 -0.18 0.97 -0.15')], { grp: 'jaw' });
  // hull for occluding body lines behind the head
  const hull = [[-0.1, 0.17], [0.1, 0.33], [0.28, 0.37], [0.56, 0.29], [0.85, 0.215], [1.03, 0.28], [1.13, 0.1], [1.03, -0.035], [0.95, -0.1], [0.62, -0.215], [0.4, -0.2], [0.16, -0.08], [-0.05, -0.15], [-0.16, -0.03]];
  parts.forEach(p => { if(p.blink) p.strokes = p.strokes.map(st => st.map(q => [EYE[0] + (q[0] - EYE[0]) * 1.22, EYE[1] + (q[1] - EYE[1]) * 1.22])); });
  return { parts: parts.map(p => Object.assign(p, { flat: p.strokes.map(s => resample(s, .0135)).map(s => { const f = new Float32Array(s.length * 2); s.forEach((q, i) => { f[i * 2] = q[0]; f[i * 2 + 1] = q[1]; }); return f; }) })), hull };
}

// ------------------------------------------------------------------ LEG ART (leg units: shoulder at 0,0, x forward, y up; rig: thigh @ shoulder, fore @ ELBOW, toes @ WRIST)
const ELBOW = [0.02, -0.86], WRIST = [0.36, -1.5];
let LEG = null;
function buildLeg(){
  const parts = [], add = (grp, tier, col, strokes, o) => parts.push(Object.assign({ grp, tier, col, strokes: strokes.filter(s => s && s.length > 1) }, o || {}));
  const tf = P1('M 0.28 0.12 C 0.37 -0.15 0.31 -0.5 0.14 -0.8'), tb = P1('M -0.34 0.04 C -0.38 -0.3 -0.25 -0.66 -0.1 -0.88');
  add('thigh', 0, 0, [tf, tb, P1('M 0.14 -0.8 C 0.1 -0.92 0.0 -0.95 -0.1 -0.88')]);
  add('thigh', 2, 1, [P1('M 0.12 0.0 C 0.15 -0.25 0.09 -0.5 -0.02 -0.68'), ...[.25, .45, .65].map(t => { const a = at(tf, t).p, b = at(tb, t).p; return P1(`M ${a[0]} ${a[1]} Q ${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 - .07} ${b[0]} ${b[1]}`); })]);
  const ff = P1('M 0.12 -0.79 C 0.26 -1.0 0.36 -1.22 0.45 -1.42'), fb = P1('M -0.09 -0.9 C 0.04 -1.12 0.14 -1.32 0.22 -1.5');
  add('fore', 0, 0, [ff, fb, P1('M 0.22 -1.5 C 0.3 -1.59 0.43 -1.57 0.5 -1.49 C 0.49 -1.46 0.47 -1.43 0.45 -1.42')]);
  add('fore', 2, 1, [.3, .5, .7].map(t => { const a = at(ff, t).p, b = at(fb, t).p; return P1(`M ${a[0]} ${a[1]} Q ${(a[0] + b[0]) / 2 - .04} ${(a[1] + b[1]) / 2 - .03} ${b[0]} ${b[1]}`); }));
  // elbow flames (sweep back + up)
  [[2.75, .5, .5], [2.45, .42, .7], [3.05, .36, .3]].forEach(([a, l, d], i) => {
    const c = strand(-0.06, -0.86 + i * .03, a, l, d, 0, 0, 0, 24);
    add('fore', 1, 1, [blade(c, .05, .004, .8), curlEnd(c, .04, 1.1, 1, .008)], { flame: 1 });
  });
  // toes + hooked claws
  [[-.15, .36], [-.55, .4], [-.95, .36], [-1.35, .26]].forEach(([a, l], i) => {
    const b = [0.27 + i * .06 * Math.cos(-1.1), -1.52 + i * .03], c = strand(b[0], b[1], a, l, -.5, 0, 0, 0, 16);
    const e = c[c.length - 1], cl = strand(e[0], e[1], a - .6, .16, -1.7, 0, 0, 0, 12);
    add('toe', 1, 0, [blade(c, .055, .03, 1)]);
    add('toe', 1, 2, [blade(cl, .03, .002, 1)]);
  });
  return parts.map(p => Object.assign(p, { flat: p.strokes.map(st => resample(st, .03)).map(st => { const f = new Float32Array(st.length * 2); st.forEach((q, i) => { f[i * 2] = q[0]; f[i * 2 + 1] = q[1]; }); return f; }) }));
}

// ------------------------------------------------------------------ batch writer (one dynamic instance buffer)
const TIER = [{ core: 3.6, glow: 6.2 }, { core: 2.3, glow: 4.4 }, { core: 1.45, glow: 2.9 }];
const CAP = 24000;
const BUF = { data: new Float32Array(CAP * 8), n: 0 };
function Batch(tier, col, o){ return Object.assign({ tier, col, a: new Float32Array(4096 * 8), n: 0, alpha: 1, glowK: 1, coreK: 1, clip: false }, o || {}); }
function seg(b, x0, y0, x1, y1, v){
  if(v <= .004) return;
  if(b.clip && CLIP.on){ const mx = (x0 + x1) * .5, my = (y0 + y1) * .5; if(insideHead(mx, my)) return; }
  if(b.n * 8 + 8 > b.a.length){ const na = new Float32Array(b.a.length * 2); na.set(b.a); b.a = na; }
  const a = b.a, k = b.n * 8; a[k] = x0; a[k + 1] = y0; a[k + 2] = x1; a[k + 3] = y1; a[k + 4] = .5; a[k + 5] = .5; a[k + 6] = 0; a[k + 7] = v; b.n++;
}
const CLIP = { on: false, hx: 0, hy: 0, tx: 1, ty: 0, nx: 0, ny: 1, S: 1, fh: 1, R: 1, hull: null };
function insideHead(x, y){
  const dx = x - CLIP.hx, dy = y - CLIP.hy;
  if(dx * dx + dy * dy > CLIP.R * CLIP.R) return false;
  const lx = (dx * CLIP.tx + dy * CLIP.ty) / CLIP.S, ly = (dx * CLIP.nx + dy * CLIP.ny) / (CLIP.S * CLIP.fh);
  const H = CLIP.hull; let inside = false;
  for(let i = 0, j = H.length - 1; i < H.length; j = i++){
    const xi = H[i][0], yi = H[i][1], xj = H[j][0], yj = H[j][1];
    if(((yi > ly) !== (yj > ly)) && (lx < (xj - xi) * (ly - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
// polyline of [x, y] world points (array of pairs) with a vis value or function(f 0..1)
function poly(b, pts, v){
  const n = pts.length; if(n < 2) return;
  const fv = typeof v === 'function';
  for(let i = 1; i < n; i++) seg(b, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], fv ? v((i - .5) / (n - 1)) : v);
}

// ------------------------------------------------------------------ route: wander W(tau) + orbit loops around the pearl
function wander(tau, ph, asp){
  const X = asp * .5;
  const ampX = X * (.98 + .2 * Math.sin(.071 * tau + ph[5]));
  const x = ampX * (.76 * Math.sin(.23 * tau + ph[0]) + .3 * Math.sin(.53 * tau + ph[1]));
  const dive = Math.pow(Math.sin(.113 * tau + ph[4]), 5) * .2;
  const y = .25 * Math.sin(.37 * tau + ph[2]) + .11 * Math.sin(.83 * tau + ph[3]) + .06 * Math.sin(1.31 * tau + ph[1] * 2) + dive;
  return [x, y];
}
// circling episodes along the route (deterministic in tau)
const episode = (tau, ph) => sm(.62, .86, (.5 + .5 * Math.sin(.13 * tau + ph[3] * 3)) * (.5 + .5 * Math.sin(.071 * tau + ph[0] * 2 + 1)) * 1.25);

// ------------------------------------------------------------------ one dragon's trail state (follow the leader)
let LB = 2.15;                          // body length (screen heights; the pair uses shorter bodies)
const SMAX = 1.1;                       // stations run a little past the tail tip (tail fan)
const NS = 300;                         // body stations
const TRAIL_STEP = .0045;

function Dragon(idx, opts){
  return { idx, o: opts, tx: [], ty: [], tf: [], flipT: 1, f: 1, last: null,
    X: new Float32Array(NS), Y: new Float32Array(NS), NX: new Float32Array(NS), NY: new Float32Array(NS), TX: new Float32Array(NS), TY: new Float32Array(NS),
    W: new Float32Array(NS), F: new Float32Array(NS), RX: new Float32Array(NS), RY: new Float32Array(NS) };
}

const DR = {
  head: null,
  _st: null,
  stateFor(L, nd){
    // the app hands a fresh layer object every frame: keep state in a cache keyed by generator + per-appearance gene
    const key = (L.g !== undefined ? L.g : 'x') + ':' + (L.gene !== undefined ? L.gene : (L.seed || 0).toFixed(3)) + ':' + nd;
    this._cache = this._cache || new Map();
    let S = L._dragon || this._cache.get(key);
    if(S){ S.used = performance.now(); L._dragon = S; }
    if(!S || S.nd !== nd){
      const ph = [0, 1, 2, 3, 4, 5].map(i => hash((L.seed || .37) * 91.7 + i * 13.1) * TAU);
      S = L._dragon = { nd, ph, ds: [], bS: 0, calmS: 0, lastT: null, t0: null, frameKey: null, geo: null, segs: 0 };
      for(let i = 0; i < nd; i++) S.ds.push(Dragon(i, {}));
      S.used = performance.now(); L._dragon = S; this._cache.set(key, S);
      if(this._cache.size > 6){ const old = [...this._cache.entries()].sort((a, b) => a[1].used - b[1].used)[0]; this._cache.delete(old[0]); }
    }
    return S;
  },
  // head position on the route for dragon d at route time tau and circling weight b
  headAt(S, d, tau, b, asp, pair){
    if(pair){
      // two dragons chase each other round the pearl on a wide, breathing, slowly tilting ellipse spanning both walls
      const P = this.pairPearl(S, tau, asp), k = 1 - .25 * S.buildS;
      const phi = tau * .5 + d * Math.PI + S.ph[2], rx = asp * (.31 + .05 * Math.sin(tau * .13 + S.ph[1])) * k, ry = (.29 + .05 * Math.sin(tau * .17)) * k;
      const tl = .25 * Math.sin(tau * .07 + S.ph[4]), ex = Math.cos(phi) * rx, ey = Math.sin(phi) * ry + .06 * Math.sin(phi * 3 + d);
      return [P[0] + ex * Math.cos(tl) - ey * Math.sin(tl) * .3, P[1] + ey * Math.cos(tl) + ex * Math.sin(tl) * .12];
    }
    const c = wander(tau, S.ph, asp), pull = 1 - .4 * S.buildS;      // the build pulls the action onto the wall
    c[0] *= pull; c[1] *= pull;
    const rho = (pair ? .3 : .24) * (1 - .38 * S.buildS);
    const phi = tau * (pair ? 1.7 : 2.2) + d * Math.PI + S.ph[2];
    return [c[0] + b * rho * Math.cos(phi) * 1.15, c[1] + b * rho * Math.sin(phi)];
  },
  pairPearl(S, tau, asp){ return [asp * .1 * Math.sin(tau * .11 + S.ph[0]), .07 * Math.sin(tau * .19 + S.ph[3])]; },
  pearlAt(S, tau, b, asp, pair, t){
    if(pair){ const P = this.pairPearl(S, tau, asp); return [P[0] + .012 * Math.sin(t * 1.3), P[1] + .015 * Math.sin(t * 1.7 + 1)]; }
    const lead = pair ? 0 : 1.5 * (1 - sm(.3, .9, b));
    const c = wander(tau + lead, S.ph, asp), pull = 1 - .4 * S.buildS;
    return [c[0] * pull + .012 * Math.sin(t * 1.3), c[1] * pull + .015 * Math.sin(t * 1.7 + 1)];
  },
  // advance the trails (once per frame), returns per-frame values
  step(S, st, L, asp, pair){
    const t = st.t || 0, mt = st.mt !== undefined ? st.mt : t;
    const spd = clamp(L.speed || 1, .75, 1.25) * .8;
    const tau = mt * spd + (L.seed || 0) * 40;
    const dt = S.lastT === null ? 0 : clamp(t - S.lastT, 0, .2); S.lastT = t;
    const build = st.build || 0, calm = st.calm || 0;
    const kf = 1 - Math.exp(-dt / 1.2);
    if(S.buildS === undefined || S.t0 === null){ S.buildS = sm(.12, .6, build); S.t0 = t; }
    S.buildS += (sm(.12, .6, build) - S.buildS) * kf;
    const bTarget = pair ? 0 : Math.max(.3, episode(tau, S.ph), S.buildS);
    S.b = S.b === undefined || dt === 0 ? bTarget : S.b + (bTarget - S.b) * kf;
    S.tau = tau;
    const wdir = (() => { const a = wander(tau + .05, S.ph, asp), c = wander(tau - .05, S.ph, asp); return a[0] - c[0]; })();
    S.ds.forEach(D => {
      // the route point G(tau) is a target; the head is a lazy pursuit agent with bounded curvature (no cusps, no jitter)
      const G = this.headAt(S, D.idx, tau, S.b, asp, pair);
      const need = LB * SMAX + .1;
      const reset = !D.last || D.tau === undefined || Math.abs(tau - D.tau) > 2 || Math.hypot(G[0] - D.last[0], G[1] - D.last[1]) > .3;
      if(reset){
        // backfill: replay the route's recent past (closed form) through the agent, so every window starts from the same trail
        D.tx.length = 0; D.ty.length = 0; D.tf.length = 0;
        D.f = D.flipT = (pair ? (Math.sin(tau * .5 + D.idx * Math.PI + S.ph[2]) <= 0 ? 1 : -1) : (wdir >= 0 ? 1 : -1));
        let acc = 0, tq = tau, prev = G;
        while(acc < need + .5 && tau - tq < 60){ tq -= .01; const p = this.headAt(S, D.idx, tq, S.b, asp, pair); acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
        const q = this.headAt(S, D.idx, tq + .01, S.b, asp, pair);
        D.px = prev[0]; D.py = prev[1]; D.th = Math.atan2(q[1] - prev[1], q[0] - prev[0]);
        this._push(D, D.px, D.py, true);
        let last = prev;
        for(let tk = tq + .004; tk < tau; tk += .004){ const g = this.headAt(S, D.idx, tk, S.b, asp, pair); this._chase(D, g, Math.hypot(g[0] - last[0], g[1] - last[1]), true); last = g; }
        D.last = G; D.tau = tau;
      } else {
        // flip (which side is the back): follows the overall travel direction, with hysteresis, frozen while circling
        const wd = pair ? Math.cos(D.th) * .05 : wdir;
        if(S.b < .55){ if(wd > .012 && D.flipT < 0) D.flipT = 1; else if(wd < -.012 && D.flipT > 0) D.flipT = -1; }
        const L0 = Math.hypot(G[0] - D.last[0], G[1] - D.last[1]), n = Math.max(1, Math.ceil(L0 / .003));
        let last = D.last;
        for(let k = 1; k <= n; k++){
          const g = k === n ? G : this.headAt(S, D.idx, D.tau + (tau - D.tau) * k / n, S.b, asp, pair);
          this._chase(D, g, Math.hypot(g[0] - last[0], g[1] - last[1]), false); last = g;
        }
        D.last = G; D.tau = tau;
      }
      // trim the tail of the trail
      let acc = 0, i = D.tx.length - 1;
      for(; i > 0 && acc < need; i--) acc += Math.hypot(D.tx[i] - D.tx[i - 1], D.ty[i] - D.ty[i - 1]);
      if(i > 400){ D.tx.splice(0, i); D.ty.splice(0, i); D.tf.splice(0, i); }
    });
    return tau;
  },
  // one pursuit step toward target g that moved by dg: speed keeps a following distance, turning is lazy + curvature-bounded
  _chase(D, g, dg, init){
    const dx = g[0] - D.px, dy = g[1] - D.py, dist = Math.hypot(dx, dy), d0 = .07;
    const ds = dg * clamp(dist / d0, .35, 2.4);
    if(ds <= 1e-7) return;
    let e = Math.atan2(dy, dx) - D.th; e -= TAU * Math.round(e / TAU);
    const kmax = 1 / .19;
    D.th += clamp(e * Math.min(1, ds / .12), -kmax * ds, kmax * ds);
    D.px += Math.cos(D.th) * ds; D.py += Math.sin(D.th) * ds;
    const n = D.tx.length;
    // the last trail point is the live head; it is committed once it is a full step away from the previous one
    if(n >= 2 && Math.hypot(D.px - D.tx[n - 2], D.py - D.ty[n - 2]) < TRAIL_STEP){ D.tx[n - 1] = D.px; D.ty[n - 1] = D.py; }
    else this._push(D, D.px, D.py, false);
  },
  _push(D, x, y, init){
    const n = D.tx.length;
    if(n && !init){ const l = Math.hypot(x - D.tx[n - 1], y - D.ty[n - 1]); D.f += clamp(D.flipT - D.f, -l / .13, l / .13); }
    else if(init) D.f = D.flipT;
    D.tx.push(x); D.ty.push(y); D.tf.push(D.f);
  },
  // body frames from the trail: stations at fixed arc length behind the head + travelling ripple (one wave per bar)
  frames(D, bp, rip, lunge){
    const n = D.tx.length, X = D.X, Y = D.Y, RX = D.RX, RY = D.RY, F = D.F;
    let i = n - 1, acc = 0, segL = 0;
    for(let j = 0; j < NS; j++){
      const target = j / (NS - 1) * SMAX * LB;
      while(i > 0){ segL = Math.hypot(D.tx[i] - D.tx[i - 1], D.ty[i] - D.ty[i - 1]); if(acc + segL >= target) break; acc += segL; i--; }
      if(i <= 0){ RX[j] = D.tx[0]; RY[j] = D.ty[0]; F[j] = D.tf[0]; continue; }
      const f = segL > 1e-9 ? (target - acc) / segL : 0;
      RX[j] = D.tx[i] + (D.tx[i - 1] - D.tx[i]) * f; RY[j] = D.ty[i] + (D.ty[i - 1] - D.ty[i]) * f; F[j] = D.tf[i] + (D.tf[i - 1] - D.tf[i]) * f;
    }
    // ripple along the raw normal
    for(let j = 0; j < NS; j++){
      const a = Math.max(0, j - 2), b = Math.min(NS - 1, j + 2);
      let tx = RX[a] - RX[b], ty = RY[a] - RY[b]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const s = j / (NS - 1) * SMAX;
      const off = rip * sm(.02, .35, s) * (1 - .25 * s) * Math.sin(TAU * (1.25 * s - bp / 4));
      const lg = lunge * (1 - sm(0, .22, s));
      X[j] = RX[j] - ty * off + tx * lg; Y[j] = RY[j] + tx * off + ty * lg;
    }
    for(let j = 0; j < NS; j++){
      const a = Math.max(0, j - 1), b = Math.min(NS - 1, j + 1);
      let tx = X[a] - X[b], ty = Y[a] - Y[b]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      D.TX[j] = tx; D.TY[j] = ty; D.NX[j] = -ty; D.NY[j] = tx;
      const s = j / (NS - 1) * SMAX;
      D.W[j] = .038 * (.78 + .22 * sm(0, .14, s)) * (1 - .9 * sm(.22, 1.0, s)) * (1 + .08 * Math.exp(-Math.pow((s - .6) / .06, 2)));
    }
  },
  // point on the body: s (0 head .. 1 tail tip, up to SMAX), d = signed offset along the left normal (screen heights)
  bp(D, s, d, out){
    const fi = clamp(s / SMAX, 0, 1) * (NS - 1), i = Math.min(NS - 2, Math.floor(fi)), f = fi - i;
    const x = D.X[i] + (D.X[i + 1] - D.X[i]) * f, y = D.Y[i] + (D.Y[i + 1] - D.Y[i]) * f;
    const nx = D.NX[i] + (D.NX[i + 1] - D.NX[i]) * f, ny = D.NY[i] + (D.NY[i + 1] - D.NY[i]) * f;
    out[0] = x + nx * d; out[1] = y + ny * d; return out;
  },
  wAt(D, s){ const fi = clamp(s / SMAX, 0, 1) * (NS - 1), i = Math.min(NS - 2, Math.floor(fi)), f = fi - i; return D.W[i] + (D.W[i + 1] - D.W[i]) * f; },
  fAt(D, s){ const fi = clamp(s / SMAX, 0, 1) * (NS - 1), i = Math.min(NS - 2, Math.floor(fi)), f = fi - i; return D.F[i] + (D.F[i + 1] - D.F[i]) * f; },

  // ------------------------------------------------------------ geometry for one frame
  build(S, st, L, asp, pair, B){
    const t = st.t || 0, beat = st.beat || 0, bp = st.beatPos !== undefined ? st.beatPos : (st.beatCount || 0) + beat;
    const kick = L.kick !== undefined ? L.kick : (st.kick || 0), bass = L.bass !== undefined ? L.bass : (st.bass || 0), mid = L.mid !== undefined ? L.mid : (st.mid || 0);
    const hat = st.hat || 0, snare = st.snare || 0, drop = st.drop || 0, build = st.build || 0, calm = st.calm || 0;
    const kp = kick * Math.exp(-beat * 2.4), roar = sm(.55, .92, drop);
    const flow = .35 + .9 * mid;
    const rip = (.02 + .045 * bass) * (1 - .35 * calm);
    const lunge = .03 * kp + .05 * roar;
    const tmp = [0, 0], tmp2 = [0, 0];
    const SC = .3 * (1 + .04 * roar);                  // head scale: screen heights per head unit
    const hd = this.head || (this.head = buildHead());
    const out = { pearl: null, heads: [] };

    S.ds.forEach(D => {
      this.frames(D, bp, rip, lunge);
      const fade = (s) => 1;
      // ---- head frame
      const hx = D.X[0], hy = D.Y[0];
      let tx = D.X[0] - D.X[6], ty = D.Y[0] - D.Y[6]; { const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; }
      const nx = -ty, ny = tx, f0 = D.F[0], fh = Math.sign(f0 || 1) * Math.max(.08, sm(0, .7, Math.abs(f0)));
      CLIP.hx = hx + tx * SC * .5; CLIP.hy = hy + ty * SC * .5; CLIP.tx = tx; CLIP.ty = ty; CLIP.nx = nx; CLIP.ny = ny; CLIP.S = SC; CLIP.fh = fh; CLIP.R = SC * .75; CLIP.hull = hd.hull; CLIP.on = Math.abs(fh) > .3;
      out.heads.push({ hx, hy, tx, ty, fh });

      // ---- body contours (bold)
      const sideBack = s => Math.sign(this.fAt(D, s) || 1), sideA = s => sm(.15, .7, Math.abs(this.fAt(D, s)));
      for(const sg of [1, -1]){
        let px = null, py = null;
        for(let j = 0; j < NS; j++){
          const s = j / (NS - 1) * SMAX; if(s > 1.0) break;
          const x = D.X[j] + D.NX[j] * D.W[j] * sg, y = D.Y[j] + D.NY[j] * D.W[j] * sg;
          if(px !== null) seg(B.body0, px, py, x, y, 1);
          px = x; py = y;
        }
      }
      // fine inner lines: dorsal line + belly band
      const line = (bt, v, s0, s1, vis) => { let p = null; const n = Math.ceil((s1 - s0) / SMAX * NS * 1.0);
        for(let k = 0; k <= n; k++){ const s = s0 + (s1 - s0) * k / n, sb = sideBack(s), q = this.bp(D, s, v * this.wAt(D, s) * sb, [0, 0]); if(p) seg(bt, p[0], p[1], q[0], q[1], vis * sideA(s)); p = q; } };
      line(B.fine1, .74, .03, .93, .7);
      line(B.fine2, -.52, .04, .9, .85);

      // ---- belly plates: curved cross bars between the belly contour and the band
      { let s = .045, k = 0;
        while(s < .9){
          const w = this.wAt(D, s), sb = sideBack(s), a = sideA(s);
          const p0 = this.bp(D, s, -.98 * w * sb, [0, 0]), pm = this.bp(D, s - .25 * w / LB, -.76 * w * sb, [0, 0]), p1 = this.bp(D, s, -.54 * w * sb, [0, 0]);
          const pts = []; for(let u = 0; u <= 4; u++){ const f = u / 4, g = 1 - f; pts.push([g * g * p0[0] + 2 * g * f * pm[0] + f * f * p1[0], g * g * p0[1] + 2 * g * f * pm[1] + f * f * p1[1]]); }
          poly(B.fine2, pts, .9 * a);
          s += Math.max(.011, .52 * w) / LB; k++;
        }
      }
      // ---- scales: arcs opening toward the head, staggered rows, bent with the body (hat shimmer)
      { const rows = S.nd > 1 ? [-.12, .4] : [-.27, .13, .5]; let s = .05, col = 0;
        const sparkT = Math.floor(t * 12);
        while(s < .86){
          const w = this.wAt(D, s), sb = sideBack(s), a = sideA(s), sp = Math.max(.012, .62 * w);
          rows.forEach((v, r) => {
            const sc = s + ((col + r) % 2 ? .5 : 0) * sp / LB; if(sc > .88) return;
            const rs = .5 * sp / LB, rv = .2, id = col * 3 + r;
            const sh = .55 + .25 * Math.sin(sc * 60 - t * 5) * .5 + .5 * hat * (hash(id * 7.31 + sparkT) > .62 ? 1 : .25);
            const pts = [];
            for(let u = 0; u <= 7; u++){ const ang = -Math.PI / 2 + Math.PI * u / 7, ss = sc - rs * Math.cos(ang), vv = (v + rv * Math.sin(ang)) * this.wAt(D, ss) * sb;
              pts.push(this.bp(D, ss, vv, [0, 0])); }
            poly(B.scale, pts, sh * a);
            if(sc < .55 && r === 1 && S.nd === 1){ const pi2 = []; for(let u = 0; u <= 4; u++){ const ang = -Math.PI / 2 + Math.PI * u / 4, ss = sc - .5 * rs * Math.cos(ang) - rs * .25, vv = (v + .5 * rv * Math.sin(ang)) * this.wAt(D, ss) * sb; pi2.push(this.bp(D, ss, vv, [0, 0])); }
              poly(B.scale, pi2, .5 * sh * a); }
          });
          s += sp / LB; col++;
        }
      }
      // ---- dorsal flame spikes
      { let s = .17, k = 0;
        while(s < .93){
          const w = this.wAt(D, s), sb = sideBack(s), a = sideA(s), sp = Math.max(.016, 1.25 * w);
          const h = (1.0 * w + .006) * (1 + .12 * Math.sin(t * 2.4 - k * .7) * flow) * (1 + .25 * roar);
          const s0 = s, s1 = s - sp / LB * .85, sTip = s - (sp * .55 + h * .9) / LB;
          const sw = .1 * flow * Math.sin(t * 1.7 - k * .5) * h;
          const E = (sa, da, sbb, db, sc, dc, n) => { const pts = []; for(let u = 0; u <= n; u++){ const f = u / n, g = 1 - f;
            const ss = g * g * sa + 2 * g * f * sbb + f * f * sc, dd = g * g * da + 2 * g * f * db + f * f * dc; pts.push(this.bp(D, ss, dd * sb, [0, 0])); } return pts; };
          const dTip = w + h, base = w * .92;
          poly(B.spike, E(s0, base, s0 - .15 * sp / LB, w + h * .7, sTip, dTip + sw, 7), a);
          poly(B.spike, E(sTip, dTip + sw, s1 + .1 * sp / LB, w + h * .35, s1, base, 6), a);
          poly(B.fine1, E(s0 - .2 * sp / LB, w * 1.05, s0 - .35 * sp / LB, w + h * .45, sTip + .25 * sp / LB, w + h * .7, 4), .6 * a);
          s += sp / LB; k++;
        }
      }
      // ---- mane: flowing flame locks off the back of the head along the neck (u_mid flow), a few tufts under the throat
      for(let k = 0; k < 9; k++){
        const under = k >= 7, s0 = under ? .03 + (k - 7) * .035 : .004 + k * .021, wv = hash(k * 7.7 + 1);
        const len = (under ? .09 : .15 + .07 * wv) / LB, rise = under ? .03 : .045 + .03 * wv;
        const cl = [], hw = [];
        for(let u = 0; u <= 14; u++){
          const f = u / 14, s = s0 + len * f, w = this.wAt(D, s), sb = sideBack(s) * (under ? -1 : 1);
          const d = (w * .9 + rise * Math.pow(f, 1.3) + .012 * flow * Math.sin(TAU * f * .9 - t * 2.4 - k * .9) * f) * sb;
          cl.push(this.bp(D, s, d, [0, 0])); hw.push((under ? .007 : .011) * Math.sin(Math.PI * Math.pow(f, .6)) * (1 - .3 * f) + .0008);
        }
        const Lp = [], Rp = [];
        for(let u = 0; u < cl.length; u++){ const a = cl[Math.max(0, u - 1)], b = cl[Math.min(cl.length - 1, u + 1)]; let qx = b[0] - a[0], qy = b[1] - a[1]; const l = Math.hypot(qx, qy) || 1; qx /= l; qy /= l;
          Lp.push([cl[u][0] - qy * hw[u], cl[u][1] + qx * hw[u]]); Rp.push([cl[u][0] + qy * hw[u], cl[u][1] - qx * hw[u]]); }
        const a = sideA(s0 + len * .5), sbk = sideBack(s0 + len) * (under ? 1 : -1);
        poly(B.mane, Lp.concat(Rp.reverse()), a);
        poly(B.mane, curlEnd(cl, .008 + .005 * wv, 1.15, sbk, .006), a * .9);
        if(!under) poly(B.fine1, cl.slice(2, 11), .5 * a);
      }
      // ---- legs: near + far pairs, rigged art, paddling in rhythm (one stroke per 2 beats), far legs hidden behind the body
      const legArt = this.leg || (this.leg = buildLeg());
      [[.165, 0, 1], [.2, Math.PI * .8, 0], [.575, Math.PI * .9, 1], [.61, .1, 0]].forEach(([s, po, near], li) => {
        const w = this.wAt(D, s), sb = sideBack(s), a = sideA(s), j = Math.round(s / SMAX * (NS - 1));
        const Tx = D.TX[j], Ty = D.TY[j], Ux = D.NX[j] * sb, Uy = D.NY[j] * sb;      // forward, up (back side)
        const ph = TAU * bp / 2 + po + (li > 1 ? 1.3 : 0), calmK = 1 - .6 * calm;
        const al = -.3 + .5 * Math.sin(ph) * calmK, be = .15 + .4 * Math.cos(ph) * calmK, ga = .25 * Math.sin(ph - 1) * calmK;
        const sz = .098 * (li > 1 ? 1.06 : 1) * (near ? 1 : .92);
        const sh = this.bp(D, s, -.35 * w * sb + (near ? 0 : .01 * sb), [0, 0]);
        const rot = (x, y, cx, cy, an) => { const c = Math.cos(an), sn = Math.sin(an); return [cx + (x - cx) * c - (y - cy) * sn, cy + (x - cx) * sn + (y - cy) * c]; };
        const toW = (grp, x, y) => {
          if(grp === 'toe') [x, y] = rot(x, y, WRIST[0], WRIST[1], ga);
          if(grp !== 'thigh') [x, y] = rot(x, y, ELBOW[0], ELBOW[1], be);
          [x, y] = rot(x, y, 0, 0, al);
          return [sh[0] + (Tx * x + Ux * y) * sz, sh[1] + (Ty * x + Uy * y) * sz];
        };
        // far legs: drop segments inside the body band (occluded)
        const occl = near ? null : (x, y) => { let best = 1e9, bw = 0; for(let q = Math.max(0, j - 30); q < Math.min(NS, j + 30); q += 2){ const d = Math.hypot(x - D.X[q], y - D.Y[q]); if(d < best){ best = d; bw = D.W[q]; } } return best < bw * 1.02; };
        legArt.forEach(p => {
          if(!near && (p.tier === 2 || p.flame || S.nd > 1)) return;
          const bt = !near ? B.legFar : p.col === 2 ? B.claw : p.tier === 0 ? B.leg : p.flame ? B.mane : B.fine1;
          const v = a * (p.tier === 2 ? .8 : 1);
          p.flat.forEach(fl => {
            let pr = toW(p.grp, fl[0], fl[1]);
            for(let i = 2; i < fl.length; i += 2){ const q = toW(p.grp, fl[i], fl[i + 1]);
              if(!occl || !occl((pr[0] + q[0]) * .5, (pr[1] + q[1]) * .5)) seg(bt, pr[0], pr[1], q[0], q[1], v);
              pr = q; }
          });
        });
      });
      // ---- tail fan: flame lobes from the tail tip
      { const s = .985, j = Math.round(s / SMAX * (NS - 1)), q = this.bp(D, s, 0, [0, 0]);
        const Tx = -D.TX[j], Ty = -D.TY[j], Nx = D.NX[j] * sideBack(s), Ny = D.NY[j] * sideBack(s);
        const L2W = (lx, ly) => [q[0] + Tx * lx + Nx * ly, q[1] + Ty * lx + Ny * ly];
        for(let c = 0; c < 5; c++){
          const ang = (c - 2) * .42 + .15 * Math.sin(t * 1.9 + c) * flow, len = .15 * (1 - Math.abs(c - 2) * .18) * (1 + .15 * bass);
          const cl = strand(0, 0, ang, len, (c - 2) * .5 + .25, .4 * flow, 1, t * 2.6 + c, 26);
          const bl = blade(cl, f => .022 * (1 - Math.abs(c - 2) * .15) * Math.sin(Math.PI * Math.pow(f, .5)) + .001);
          poly(c === 2 ? B.spike : B.fan, bl.map(p => L2W(p[0], p[1])), 1);
          poly(B.fine1, curlEnd(cl, .013, 1.15, c < 2 ? 1 : -1, .004).map(p => L2W(p[0], p[1])), .85);
          poly(B.fine1, cl.slice(3, 18).map(p => L2W(p[0], p[1])), .6);
        }
      }

      // ---- HEAD (art + rig)
      CLIP.on = false;
      const tilt = .2 * roar + .03 * kp;
      const jawA = .05 + .12 * kp + .05 * bass + .6 * roar + .04 * Math.sin(t * .9) * (1 - roar);
      const blink = (((Math.floor(bp) % 16) + 16) % 16 === 15 ? Math.sin(Math.PI * clamp(beat * 1.6, 0, 1)) : 0) * (1 - roar);
      const H2W = (x, y) => [hx + (tx * x - nx * 0 + 0) * SC + nx * y * SC * fh, hy + ty * x * SC + ny * y * SC * fh];
      const rot = (x, y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; };
      const hornA = .04 * Math.sin(t * .7) + .05 * bass * Math.exp(-beat * 3) - .06 * roar;
      const xf = (p, x, y) => {
        if(p.role === 'horn'){ [x, y] = rot(x, y, HORN0[0], HORN0[1], hornA); }
        if(p.role === 'fin'){ [x, y] = rot(x, y, p.pivot[0], p.pivot[1], .1 * flow * Math.sin(t * 1.8 + p.ph) + .15 * roar); }
        if(p.blink && blink > 0){ y = EYE[1] + (y - EYE[1]) * (1 - .9 * blink); }
        if(p.role === 'brow'){ y += .02 * snare * (1 - roar) - .025 * roar; }
        if(p.role === 'pupil'){ const d = 1 + .6 * roar; x = EYE[0] + (x - EYE[0]) * d; y = EYE[1] + (y - EYE[1]) * d; }
        if(p.grp === 'jaw'){ [x, y] = rot(x, y, HINGE[0], HINGE[1], -jawA * (p.role === 'tongue' ? .75 : 1)); }
        else { [x, y] = rot(x, y, HINGE[0], HINGE[1], tilt); }
        return H2W(x, y);
      };
      hd.parts.forEach(p => {
        const bt = B.head[p.tier + '_' + p.col] || B.head['1_1'];
        let v = p.alpha || 1;
        if(p.role === 'tongue') v *= sm(.18, .4, jawA);
        if(p.role === 'iris' || p.role === 'pupil' || p.role === 'eye') v *= 1 + .5 * snare;
        p.flat.forEach(fl => {
          let pr = xf(p, fl[0], fl[1]);
          for(let i = 2; i < fl.length; i += 2){ const q = xf(p, fl[i], fl[i + 1]); seg(bt, pr[0], pr[1], q[0], q[1], v); pr = q; }
        });
      });
      // procedural head parts: whiskers (skull), beard (jaw), brow tufts
      const upX = (x, y) => { const q = rot(x, y, HINGE[0], HINGE[1], tilt); return H2W(q[0], q[1]); };
      const jwX = (x, y) => { const q = rot(x, y, HINGE[0], HINGE[1], -jawA); return H2W(q[0], q[1]); };
      const wk = [[1.07, .04, -.6, 1.6, -2.5, .04, 0], [1.03, .22, 2.0, 1.45, .75, .035, 1.7]];
      wk.forEach(([x, y, a0, len, dA, wdt, ph]) => {
        const c = strand(x, y, a0, len, dA, .45 * flow, 1.4, t * 2.1 + ph, S.nd > 1 ? 50 : 70, 4);
        const bl = blade(c, wdt * .45, .003, .7);
        poly(B.whisk, bl.map(p => upX(p[0], p[1])), f => 1);
        poly(B.whisk, curlEnd(c, .05, 1.2, dA > 0 ? 1 : -1, .008).map(p => upX(p[0], p[1])), .9);
      });
      [[.86, -.16, .34], [.76, -.19, .42], [.64, -.21, .48], [.52, -.21, .4], [.42, -.19, .3]].forEach(([x, y, len], i) => {
        const c = strand(x, y, -1.9 - i * .08, len, -.75, .35 * flow, 1, t * 2.3 + i * .9, 26, 2);
        poly(B.mane, c.map(p => jwX(p[0], p[1])), .95);
        poly(B.mane, curlEnd(c, .025, 1.15, i % 2 ? 1 : -1, .006).map(p => jwX(p[0], p[1])), .85);
      });
      [[.33, .315, 2.75, .42], [.22, .315, 2.65, .5], [.14, .37, 2.5, .44]].forEach(([x, y, a0, len], i) => {
        const c = strand(x, y, a0, len, .5, .3 * flow, 1, t * 1.9 + i * 1.3, 24, 2);
        poly(B.whisk, c.map(p => upX(p[0], p[1])), .85);
        poly(B.fine1, curlEnd(c, .02, 1.1, 1, .006).map(p => upX(p[0], p[1])), .8);
      });
      // ---- ROAR flame burst from the mouth, sweeping across the wall
      if(drop > .3){
        const prog = clamp((1 - drop) / .4, 0, 1), fa = sm(.3, .62, drop) * (1 - .2 * prog);
        const m1 = upX(.98, -.06), m2 = jwX(.9, -.075), m = [(m1[0] + m2[0]) / 2, (m1[1] + m2[1]) / 2];
        const hd0 = Math.atan2(ty, tx) - .12 * fh, sweep = (-.3 + .6 * prog) * fh;
        const reach = (.2 + 1.6 * Math.pow(prog, .7)) * (asp / 3.55 * .6 + .4);
        const T5 = [[0, 1, .085], [-.16, .8, .06], [.16, .82, .06], [-.3, .58, .045], [.3, .6, .045]];
        T5.forEach(([da, lk, wk], c) => {
          const len = reach * lk, ang = hd0 + sweep + da * (1 + .4 * prog);
          const wv = .22 + .06 * c, cl = strand(m[0], m[1], ang, len, da * .6, wv, 1.3 + .2 * (c % 2), t * 8 + c * 1.9, 48, 2);
          const wm = wk * (.35 + .65 * Math.min(1, len / .7)), bl = blade(cl, f => wm * Math.sin(Math.PI * Math.pow(f, .45)) * (1 - .25 * f) + .0015);
          poly(c ? B.flame : B.flameW, bl, f => fa * (1 - .45 * f));
          poly(B.flame, curlEnd(cl, .022 + .012 * (c % 2), 1.25, c % 2 ? 1 : -1, .006), fa * .85);
          // inner licks: shorter strands with curls inside each tongue
          const inner = strand(m[0], m[1], ang + .02 * Math.sin(t * 7 + c), len * .62, da * .4, wv * 1.3, 1.6, t * 9 + c, 30, 2);
          poly(B.flameW, inner.slice(4), f => fa * .75);
          poly(B.flameW, curlEnd(inner, .016, 1.2, c % 2 ? -1 : 1, .005), fa * .7);
        });
        // shock ring at the mouth
        poly(B.flameW, circle(m[0], m[1], .03 + .25 * prog), fa * (1 - prog) * .8);
      }
    });
    // ---- PEARL (flaming)
    const pr = this.pearlAt(S, S.tau, S.b, asp, pair, t);
    out.heads.forEach(h => {                             // the pearl stays just out of reach of the jaws
      const cx = h.hx + h.tx * .2, cy = h.hy + h.ty * .2, dx = pr[0] - cx, dy = pr[1] - cy, d = Math.hypot(dx, dy) || 1e-6, rmin = .19 - .08 * S.buildS;
      if(d < rmin){ const k = rmin / d; pr[0] = cx + dx * k; pr[1] = cy + dy * k; }
    });
    { const r = .026 * (1 + .25 * kp + .25 * S.buildS + .35 * roar) * (1 + .06 * Math.sin(t * 1.2) * calm);
      poly(B.pearl, circle(pr[0], pr[1], r), 1);
      const rot0 = t * 1.4;
      poly(B.pearlIn, arc(pr[0] + Math.cos(rot0) * r * .5, pr[1] + Math.sin(rot0) * r * .5, r * .5, rot0, rot0 + Math.PI), 1);
      poly(B.pearlIn, arc(pr[0] - Math.cos(rot0) * r * .5, pr[1] - Math.sin(rot0) * r * .5, r * .5, rot0 + Math.PI, rot0 + TAU), 1);
      poly(B.pearlIn, circle(pr[0] + Math.cos(rot0) * r * .5, pr[1] + Math.sin(rot0) * r * .5, r * .1), 1);
      for(let c = 0; c < 7; c++){
        const a = c / 7 * TAU + t * .5, b0 = [pr[0] + Math.cos(a) * r * 1.25, pr[1] + Math.sin(a) * r * 1.25];
        const cl = strand(b0[0], b0[1], a, r * (1.3 + .5 * Math.sin(t * 3 + c)), 1.1, .5 * flow, 1, t * 4 + c, 14);
        poly(B.fan, blade(cl, r * .2, r * .02, 1), .85);
      }
      poly(B.fine2, circle(pr[0], pr[1], r * (1.7 + .5 * (1 - Math.exp(-beat * 3)))), .5 * Math.exp(-beat * 2.5) * (.4 + .6 * kick));
    }
    out.pearl = pr;
    return out;
  },

  // ------------------------------------------------------------ render entry (called through STROKES.drawGen)
  render(R, gdef, L, st, view, aspect, target, opt){
    const ST = A.STROKES, gl = ST.gl;
    const pair = !!gdef.pair, nd = pair ? 2 : 1;
    const S = this.stateFor(L, nd);
    LB = pair ? 1.55 : 2.15;
    const pl = L.pal || st.pal || [[.5, .5, .5], [.5, .5, .5], [1, 1, 1], [0, .33, .67]];
    // palette colour, lifted so that no tier goes dark on black (some palettes have near-black phases)
    const P = t => { const c = [0, 1, 2].map(c => Math.max(0, pl[0][c] + pl[1][c] * Math.cos(6.2831853 * (pl[2][c] * t + pl[3][c])))), m = Math.max(c[0], c[1], c[2], .05); return m < .8 ? c.map(v => v * .8 / m) : c; };
    const t = st.t || 0, beat = st.beat || 0, drop = st.drop || 0, calm = st.calm || 0, build = st.build || 0, kick = L.kick !== undefined ? L.kick : (st.kick || 0);
    const kp = kick * Math.exp(-beat * 2.4), roar = sm(.55, .92, drop), flash = sm(.75, 1, drop);
    const key = (st.mt !== undefined ? st.mt : t) + ':' + t + ':' + aspect;
    if(S.frameKey !== key){
      S.frameKey = key;
      this.step(S, st, L, aspect, pair);
      const white = (c, f) => c.map(v => v + (1.15 - v) * f);
      const c0 = white(P(0), .55 * flash), c1 = white(P(.5), .45 * flash), c2 = white(P(gdef.accent === undefined ? .78 : gdef.accent), .4 * flash), cw = white(c2, .65);
      const mk = (tier, col, o) => { const b = Batch(tier, col, o); return b; };
      const old = S.B;
      const B = S.B = old || {};
      const def = (k, tier, col, o) => { const b = B[k] || (B[k] = Batch(tier, col, o)); b.n = 0; b.tier = tier; b.col = col; Object.assign(b, o || {}); return b; };
      def('body0', 0, c0, { clip: true }); def('fine1', 2, c1, { clip: true }); def('fine2', 2, c2, { clip: true, alpha: .9 });
      def('scale', 2, c1, { clip: true }); def('spike', 1, c2, { clip: true }); def('mane', 1, c1, { clip: false });
      def('leg', 1, c0, { clip: true, coreK: 1.3 }); def('legFar', 2, c0, { clip: true, alpha: .55 }); def('claw', 1, c2, { clip: true }); def('fan', 2, c2, { clip: false });
      def('whisk', 1, c1, {}); def('pearl', 0, white(c2, .5), { glowK: 2.2 }); def('pearlIn', 2, white(c2, .3), { glowK: 1.4 });
      def('flame', 1, c2, { glowK: 1.6 }); def('flameW', 1, white(c2, .5), { glowK: 1.8 });
      B.head = B.head || {};
      const hcol = [c0, c1, c2, cw];
      [0, 1, 2].forEach(ti => [0, 1, 2, 3].forEach(ci => { const k = ti + '_' + ci; const b = B.head[k] || (B.head[k] = Batch(ti, hcol[ci])); b.n = 0; b.col = hcol[ci]; }));
      B.head['2_2'].col = white(c2, .55 * roar); B.head['1_2'].col = white(c2, .25 * Math.max(roar, (st.snare || 0) * .6));
      S.geo = this.build(S, st, L, aspect, pair, B);
      // pack all batches into the instance buffer
      const list = []; Object.keys(B).forEach(k => { if(k !== 'head') list.push(B[k]); }); Object.keys(B.head).forEach(k => list.push(B.head[k]));
      let n = 0;
      list.forEach(b => { b.off = n; const m = Math.min(b.n, CAP - n); b.cnt = m; if(m > 0) BUF.data.set(b.a.subarray(0, m * 8), n * 8); n += m; });
      BUF.n = n; S.list = list; S.segs = n; S.counts = {}; Object.keys(B).forEach(k => { if(k !== 'head') S.counts[k] = B[k].n; }); S.counts.head = Object.values(B.head).reduce((a, b) => a + b.n, 0);
      S.dirty = true;
    }
    if(!this.vao || this._gl !== gl){
      this._gl = gl;
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, ST.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, CAP * 32, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.vertexAttribDivisor(1, 1); gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null); this._upKey = null;
    }
    ST.begin(target.f, target.w, target.h, view, aspect, !(opt && opt.noClear));
    if(opt && opt.vp) gl.viewport(opt.vp[0], opt.vp[1], opt.vp[2], opt.vp[3]);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    if(this._upKey !== S.frameKey || this._upS !== S){ gl.bufferSubData(gl.ARRAY_BUFFER, 0, BUF.data.subarray(0, BUF.n * 8)); this._upKey = S.frameKey; this._upS = S; }
    const U = ST.U, k = target.h / 1080 * (opt && opt.pxk || 1);
    gl.uniformMatrix3fv(U.u_m, false, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]));
    gl.uniform3f(U.u_rev, 0, 1, .002); gl.uniform1f(U.u_head, 0); gl.uniform1f(U.u_fail, -1); gl.uniform1f(U.u_failAmt, 1);
    gl.uniform1f(U.u_shatter, 0); gl.uniform1f(U.u_seed, 0);
    // intro fade, calm dimming + breathing, body flash
    if(S.tIn === undefined || S.tIn > t) S.tIn = S.t0 !== null && S.t0 <= t ? S.t0 : t;
    const intro = sm(0, 1.6, t - S.tIn);
    const breathe = 1 - calm * (.55 + .22 * Math.sin(t * 1.15));
    const thick = (1 + .3 * kp + .35 * roar + .4 * flash) * (1 - .22 * calm), glowK = (1 + .45 * kp + .8 * roar + 1.2 * flash + .3 * sm(.3, 1, build)) * (1 - .2 * calm);
    S.list.forEach(b => {
      if(!b.cnt) return;
      const tr = TIER[b.tier], core = tr.core * thick * (b.coreK || 1) * k, glow = tr.glow * glowK * (b.glowK || 1) * k;
      gl.uniform1f(U.u_core, core); gl.uniform1f(U.u_glow, glow); gl.uniform1f(U.u_rad, core * .5 + glow * 3.2);
      gl.uniform3fv(U.u_col, b.col); gl.uniform1f(U.u_alpha, (b.alpha || 1) * intro * breathe);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, b.off * 32); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, b.off * 32 + 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.cnt);
    });
    ST.end(R);
  }
};
A.DRAGON = DR;

// hook into the stroke generator dispatcher (outermost wrapper; works whatever the order relative to monsters.js)
function hook(){
  const ST = A.STROKES; if(!ST) return false; if(ST._dragonHooked) return true;
  const orig = ST.drawGen;
  ST.drawGen = function(R, gdef, L, st, view, aspect, target){
    if(gdef && gdef.dragon) return DR.render(R, gdef, L, st, view, aspect, target);
    return orig.call(this, R, gdef, L, st, view, aspect, target);
  };
  ST._dragonHooked = true; return true;
}
if(!hook()) window.addEventListener('DOMContentLoaded', hook);

// ------------------------------------------------------------------ generator entries (showpieces: low prim, never secondary)
const Mk = (name, o) => ({ name, strokes: true, dragon: true, showpiece: true, mode: 'dragon', pair: !!o.pair, style: 'psy', energy: o.e, cost: 1, prim: o.prim, sec: 0,
  xf: [1, 0, 0, 0, 0, 0, 0], fb: .12, zoom: 1.0, orient: true, flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff });
const NEW = [
  Mk('DRAGON', { e: .75, prim: .35, flv: [1.3, .8, 1.3], aff: [.75, .65, .5, .8, .6, .6, .7, .8] }),
  Mk('DRAGON_PAIR', { pair: true, e: .8, prim: .25, flv: [1.3, .7, 1.3], aff: [.8, .65, .55, .85, .6, .6, .75, .8] })
];
A.GENS = A.GENS || [];
NEW.forEach(g => { if(A.SMART) A.SMART.GEN[g.name] = g.aff; A.GENS.push(g); });
})();
