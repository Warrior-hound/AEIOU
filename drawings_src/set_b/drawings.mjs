// set_b: hand-authored neon line art. Each drawing returns [[tier, polyline], ...]  (tier 0 contour, 1 features, 2 detail)
import { TAU, P1, path, smooth, poly, arc, circle, ellipse, spiral, at, offset, trim, mv, sc, rot, mx, rev, sym, curlEnd, tube, leaf,
  sparkle, rrect, seq, band, xsAt, inPoly, cut, behind, near, hideItems, layers, union, B, resample, plen, xf } from './lib.mjs';
const PI = Math.PI;
export const DRAWINGS = [];
export const D = (name, tags, f, rig) => DRAWINGS.push({ name, tags, f, rig });
// anim shorthand: an(type, amp, rate, drive, phase, extra)
export const an = (type, amp, rate = 'bar', drive = 'time', phase = 0, x = {}) => Object.assign({ type, amp, rate, phase, drive }, x);
export const both = pl => [pl, mx(pl)];
export const symOpen = half => resample([...rev(mx(half)), ...half.slice(1)]);

// ------------------------------------------------------------------ ROCKET
D('rocket', ['techno', 'object', 'cosmic'], () => {
  const a = B();
  const body = sym(P1('M 0 0.92 C 0.13 0.8 0.23 0.56 0.23 0.22 C 0.23 -0.04 0.21 -0.26 0.16 -0.46 L 0 -0.46'));
  const fin = P1('M 0.225 0.0 C 0.34 -0.08 0.45 -0.24 0.47 -0.62 C 0.41 -0.57 0.31 -0.52 0.172 -0.44');
  a.part('body'); a(0, body); a.part('fin'); a(0, fin, mx(fin)); a.part('body');
  a(1, poly([[0.12, -0.46], [0.15, -0.56], [-0.15, -0.56], [-0.12, -0.46]]));
  a(1, band(body, 0.56, 0.025), band(body, -0.24, 0.03));
  a.part('window'); a(1, circle(0, 0.25, 0.095)); a(2, circle(0, 0.25, 0.068)); a.part('glint'); a(2, arc(0, 0.25, 0.045, 1.9, 3.0));
  a.part('flame'); a(1, symOpen(smooth([[0, -0.98], [0.04, -0.86], [0.095, -0.79], [0.085, -0.7], [0.125, -0.58]])));
  a.part('flame2'); a(2, symOpen(P1('M 0 -0.86 C 0.04 -0.76 0.06 -0.7 0.06 -0.6')));
  a.part('body'); a(2, P1('M 0.14 0.42 C 0.165 0.3 0.17 0.1 0.165 -0.1'));
  a.part('star*'); a(2, sparkle(-0.62, 0.62, 0.13), sparkle(0.66, 0.4, 0.09), sparkle(-0.5, -0.2, 0.07));
  return a.items;
});

// ------------------------------------------------------------------ SUN WITH A FACE
D('sun-face', ['cosmic', 'psy', 'symbol'], () => {
  const a = B(), R = 0.5;
  a(0, circle(0, 0, R));
  for(let i = 0; i < 12; i++){
    const q = i / 12 * TAU + PI / 2;
    if(i % 2 === 0){ const r0 = 0.58, r1 = 0.95, w = 0.11;
      a.part('ray'); a(0, poly([[Math.cos(q - w) * r0, Math.sin(q - w) * r0], [Math.cos(q) * r1, Math.sin(q) * r1], [Math.cos(q + w) * r0, Math.sin(q + w) * r0]]));
    } else { const r0 = 0.6, r1 = 0.84, p0 = [Math.cos(q) * r0, Math.sin(q) * r0], p1 = [Math.cos(q) * r1, Math.sin(q) * r1], w = 0.05, n = [-Math.sin(q) * w, Math.cos(q) * w];
      a.part('wavy'); a(1, P1(`M ${p0[0]} ${p0[1]} C ${p0[0] * .6 + p1[0] * .4 + n[0]} ${p0[1] * .6 + p1[1] * .4 + n[1]} ${p0[0] * .4 + p1[0] * .6 - n[0]} ${p0[1] * .4 + p1[1] * .6 - n[1]} ${p1[0]} ${p1[1]}`)); }
  }
  a.part('shine'); a(2, trim(circle(0, 0, 0.44), 0.08, 0.42));
  a.part('eye'); const eye = arc(0.18, 0.1, 0.085, PI - 0.25, 0.25);
  a(1, eye, mx(eye));
  seq(3, i => { const q = PI * (0.3 + i * 0.2), p = [0.18 + Math.cos(q) * 0.085, 0.1 + Math.sin(q) * 0.085]; const l = P1(`M ${p[0]} ${p[1]} L ${p[0] + Math.cos(q) * 0.05} ${p[1] + Math.sin(q) * 0.05}`); a(2, l, mx(l)); });
  a.part('mouth'); a(1, arc(0, -0.02, 0.24, -PI + 0.62, -0.62));
  const dimple = arc(0.24, -0.14, 0.035, 0.6, 2.4); a(2, dimple, mx(dimple));
  a.part('cheek'); const cheek = spiral(0.31, -0.06, 0.055, 0.008, 0, 1.4); a(2, cheek, mx(cheek));
  a.part(undefined); a(1, P1('M 0.0 0.06 C 0.04 0.0 0.05 -0.05 0.0 -0.07'));
  return a.items;
});

// ------------------------------------------------------------------ CRESCENT MOON WITH A FACE
D('moon-face', ['cosmic', 'psy'], () => {
  const a = B();
  const outer = arc(0, 0, 0.86, PI / 3, PI * 5 / 3);
  const inner = smooth([[0.43, -0.745], [0.2, -0.64], [0.02, -0.5], [-0.07, -0.38], [-0.02, -0.33], [-0.03, -0.27], [0.03, -0.22], [-0.01, -0.18],
    [0.03, -0.13], [0.0, -0.08], [0.12, 0.0], [-0.02, 0.07], [-0.08, 0.17], [-0.05, 0.3], [0.04, 0.44], [0.2, 0.62], [0.43, 0.745]]);
  a(0, resample([...outer, ...inner.slice(1)]));
  a.part('eye'); a(1, arc(-0.17, 0.14, 0.085, PI + 0.3, 2 * PI - 0.3));
  seq(4, i => { const q = PI * (1.2 + i * 0.2), p = [-0.17 + Math.cos(q) * 0.085, 0.14 + Math.sin(q) * 0.085]; a(2, P1(`M ${p[0]} ${p[1]} L ${p[0] + Math.cos(q) * 0.055} ${p[1] + Math.sin(q) * 0.055}`)); });
  a.part('brow'); a(1, arc(-0.18, 0.19, 0.12, 0.5, PI - 0.55));
  a.part('cheek'); a(2, spiral(-0.3, -0.12, 0.06, 0.01, 0.4, 1.3));
  a.part('rim'); a(2, trim(arc(0, 0, 0.78, PI / 3, PI * 5 / 3), 0.15, 0.55));
  a.part('star*'); a(1, sparkle(0.62, 0.15, 0.13), sparkle(0.78, -0.3, 0.08)); a(2, sparkle(0.5, 0.42, 0.06), circle(0.45, -0.25, 0.018));
  return a.items;
});

// ------------------------------------------------------------------ COMET
D('comet', ['cosmic', 'psy'], () => {
  const a = B(), cx = 0.52, cy = 0.47, r = 0.17;
  a.part('head'); a(0, circle(cx, cy, r));
  const up = P1(`M ${cx + Math.cos(2.1) * r} ${cy + Math.sin(2.1) * r} C 0.2 0.62 -0.4 0.3 -0.92 -0.32`);
  const lo = P1(`M ${cx + Math.cos(-0.53) * r} ${cy + Math.sin(-0.53) * r} C 0.5 0.0 0.0 -0.45 -0.6 -0.82`);
  a.part('tail'); a(0, up, lo); a.part('streak*');
  const U = [[0.2, 0.62], [-0.4, 0.3], [-0.92, -0.32]], Lo = [[0.5, 0.0], [0.0, -0.45], [-0.6, -0.82]], lp = (A, Bq, u) => [A[0] + (Bq[0] - A[0]) * u, A[1] + (Bq[1] - A[1]) * u];
  [[0.28, 0.72, 1], [0.5, 0.9, 1], [0.72, 0.6, 2], [0.14, 0.45, 2], [0.88, 0.4, 2]].forEach(([u, len, t]) => {
    const q = (120 + u * 210) * PI / 180, p0 = [cx + Math.cos(q) * r * 1.0, cy + Math.sin(q) * r * 1.0], c1 = lp(U[0], Lo[0], u), c2 = lp(U[1], Lo[1], u), e = lp(U[2], Lo[2], u);
    a(t, trim(P1(`M ${p0[0]} ${p0[1]} C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${e[0]} ${e[1]}`), 0.04, len)); });
  a.part('head'); a(2, circle(cx, cy, 0.105)); a.part('glint'); a(2, arc(cx, cy, 0.06, 1.6, 2.9));
  a.part('star*'); a(1, sparkle(-0.3, 0.6, 0.12), sparkle(0.78, -0.2, 0.1)); a(2, sparkle(0.05, -0.75, 0.07), circle(-0.7, 0.25, 0.02), circle(0.85, 0.8, 0.02));
  return a.items;
});

// ------------------------------------------------------------------ BLACK HOLE WITH ACCRETION DISK
D('black-hole', ['cosmic', 'psy'], () => {
  const a = B(), tilt = -0.12, R = 0.3;
  const lens = [arc(0, 0, 0.4, 0.16, PI - 0.16, 0.38), arc(0, 0, 0.5, 0.24, PI - 0.24, 0.47)];
  const lensLo = [arc(0, 0, 0.38, PI + 0.5, 2 * PI - 0.5, 0.33)];
  const disk = [0.58, 0.74, 0.92].map(rx => ellipse(0, 0, rx, rx * 0.2, tilt));
  const back = p => { const c = Math.cos(-tilt), s = Math.sin(-tilt), ly = p[0] * s + p[1] * c; return ly > -0.01 && Math.hypot(p[0], p[1]) < 0.535; };
  a.part('hole'); a(0, circle(0, 0, R));
  disk.forEach((e, i) => { a.part('disk' + i); cut(e, back).forEach(q => a(i === 0 ? 0 : 1, q)); });
  a.part('lens'); lens.forEach(l => a(1, l)); a.part('lens2');
  cut(arc(0, 0, 0.37, PI + 0.3, 2 * PI - 0.3, 0.35), near(disk.slice(0, 1).concat(disk.slice(1)), 0.035)).forEach(q => a(2, q));
  a.part('photon'); a(2, trim(circle(0, 0, 0.255), 0.55, 0.95));
  a.part('star*'); a(1, sparkle(-0.75, 0.6, 0.11), sparkle(0.7, -0.55, 0.09)); a(2, sparkle(0.68, 0.62, 0.06), circle(-0.6, -0.55, 0.02), circle(0.2, 0.8, 0.018));
  return a.items;
});

// ------------------------------------------------------------------ HEADPHONES
D('headphones', ['techno', 'object', 'party'], () => {
  const a = B();
  const out = arc(0, 0.08, 0.68, PI + 0.06, -0.06, 0.78), inn = arc(0, 0.08, 0.59, -0.06, PI + 0.06, 0.68);
  a(0, resample([...out, ...inn, out[0]]));
  a.part('pad'); a(2, trim(arc(0, 0.08, 0.635, PI, 0, 0.73), 0.25, 0.75));
  const shell = rrect(0.67, -0.38, 0.22, 0.62, 0.11), cush = rrect(0.52, -0.38, 0.13, 0.54, 0.065);
  const slider = rrect(0.645, -0.03, 0.06, 0.12, 0.025);
  layers([{ o: slider, t: 1, p: 'slider' }, { o: cush, t: 1, items: [], p: 'cushion' }, { o: shell, items: [[2, rrect(0.67, -0.38, 0.13, 0.5, 0.065)]], p: 'cup' }])
    .forEach(([t, pl, p]) => { a.part(p); a(t, pl, mx(pl)); });
  a.part('sound'); [0.12, 0.2, 0.28].forEach((r, i) => { const l = arc(0.72, -0.38, r + 0.1, -0.5, 0.5); a(i ? 2 : 1, l, mx(l)); });
  return a.items;
});

// ------------------------------------------------------------------ VINYL RECORD + TONEARM
D('vinyl-record', ['techno', 'object', 'party'], () => {
  const a = B(), cx = -0.12, cy = -0.06;
  a(0, circle(cx, cy, 0.78));
  a.part('grooves'); [0.68, 0.56, 0.44].forEach((r, i) => { a(2, arc(cx, cy, r, 0.95 + i * 0.12, 3.5), arc(cx, cy, r, 4.1 + i * 0.12, 6.6)); });
  a.part('shine'); a(1, arc(cx, cy, 0.62, 0.35, 0.8), arc(cx, cy, 0.5, 0.3, 0.85), arc(cx, cy, 0.62, 3.6, 3.95));
  a.part('label'); a(1, circle(cx, cy, 0.24)); a(2, arc(cx, cy, 0.17, 0.3, 2.6), arc(cx, cy, 0.17, 3.4, 5.8)); a.part(undefined); a(1, circle(cx, cy, 0.03));
  const pv = [0.74, 0.7];
  const arm = smooth([[pv[0], pv[1]], [0.72, 0.15], [0.66, -0.06, 1], [0.38, -0.35]]);
  const head = rot(rrect(0.33, -0.4, 0.17, 0.09, 0.025), -0.8, 0.33, -0.4);
  layers([{ o: tube(arm, 0.017), t: 0, p: 'arm' }, { o: head, p: 'arm' }, { o: circle(pv[0], pv[1], 0.1), p: 'base' }, { o: rrect(pv[0], 0.9, 0.14, 0.11, 0.03), t: 1, p: 'weight' }])
    .forEach(([t, pl, p]) => { a.part(p); a(t, pl); });
  a.part('spark'); a(2, sparkle(0.2, -0.28, 0.05));
  a.part('base'); a(1, circle(pv[0], pv[1], 0.045));
  return a.items;
});

// ------------------------------------------------------------------ DISCO BALL
D('disco-ball', ['party', 'techno', 'object'], () => {
  const a = B(), cy = -0.08, R = 0.64;
  a(0, circle(0, cy, R));
  a.part('lat*'); [-62, -42, -21, 0, 21, 42, 62].forEach(d => { const f = d * PI / 180, r = R * Math.cos(f); a(1, arc(0, cy + R * Math.sin(f) * 0.98, r, PI, 2 * PI, r * 0.2)); });
  a.part('lon*'); [-64, -40, -18, 0, 18, 40, 64].forEach(d => { const f = d * PI / 180; a(1, arc(0, cy, R * Math.sin(f), -PI / 2, PI / 2, R)); });
  a.part('cord'); a(1, rrect(0, cy + R + 0.03, 0.13, 0.07, 0.02), P1(`M 0 ${cy + R + 0.065} L 0 0.98`));
  a.part('star*'); a(0, sparkle(0.66, 0.55, 0.15), sparkle(-0.74, 0.3, 0.1)); a(1, sparkle(0.78, -0.55, 0.08));
  a(2, sparkle(-0.62, -0.62, 0.06)); a.part('glint'); a(2, sparkle(-0.24, 0.22, 0.09));
  return a.items;
});

