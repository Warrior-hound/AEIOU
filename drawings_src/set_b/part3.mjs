// set_b part 3: skull + flowers, melting clock, impossible stairs, spiral face, crystals, cosmic eye, palm sunset, mountains, wave
import { TAU, P1, path, smooth, poly, arc, circle, ellipse, spiral, at, offset, trim, mv, sc, rot, mx, rev, sym, curlEnd, tube, leaf,
  sparkle, rrect, seq, band, xsAt, inPoly, cut, behind, near, hideItems, layers, union, B, resample, plen, xf } from './lib.mjs';
import { D, an, both, symOpen } from './drawings.mjs';
const PI = Math.PI;
const line = (x0, y0, x1, y1) => P1(`M ${x0} ${y0} L ${x1} ${y1}`);
// daisy: petals (ellipses) + centre; returns { shapes, items }
function daisy(cx, cy, r, n, a0 = 0){
  const petals = seq(n, i => { const q = a0 + i / n * TAU; return ellipse(cx + Math.cos(q) * r * 0.58, cy + Math.sin(q) * r * 0.58, r * 0.44, r * 0.17, q); });
  const ctr = circle(cx, cy, r * 0.24);
  const shapes = [...petals, ctr];
  return { shapes, items: [...union(petals, 1).filter(([, pl]) => true).flatMap(([t, pl]) => cut(pl, behind([ctr], 0)).map(q => [1, q])), [1, ctr], [2, circle(cx, cy, r * 0.11)]] };
}
const leafy = (rib, w, t = 1) => { const L = leaf(rib, w); return { o: L, items: [[2, trim(rib, 0.12, 0.8)]], t }; };

// ------------------------------------------------------------------ SKULL WITH FLOWERS
D('skull-flowers', ['psy', 'organic', 'symbol'], () => {
  const a = B();
  const skull = sym(smooth([[0, 0.88], [0.32, 0.84], [0.56, 0.66], [0.66, 0.38], [0.64, 0.12], [0.58, -0.04], [0.6, -0.16], [0.52, -0.3], [0.4, -0.36], [0.36, -0.5], [0.3, -0.66], [0.16, -0.74], [0, -0.76]]));
  const sock = smooth([[0.08, 0.1], [0.18, 0.2], [0.36, 0.2], [0.46, 0.08], [0.42, -0.08], [0.26, -0.12], [0.12, -0.06]], true);
  const nose = sym(smooth([[0, -0.1, 1], [0.04, -0.16], [0.075, -0.27], [0.045, -0.32], [0, -0.29, 1]]));
  const sk = [[0, skull], [1, sock, 'socket'], [1, mx(sock), 'socket'], [1, nose],
    [1, P1('M -0.31 -0.44 Q 0 -0.4 0.31 -0.44')], [1, P1('M -0.28 -0.62 Q 0 -0.66 0.28 -0.62'), 'jaw'], [2, P1('M -0.3 -0.53 Q 0 -0.5 0.3 -0.53'), 'jaw'],
    ...[-0.22, -0.14, -0.07, 0, 0.07, 0.14, 0.22].flatMap(x => [[2, line(x, -0.425 + Math.abs(x) * -0.05, x, -0.515)], [2, line(x * 0.95, -0.545, x * 0.95, -0.63 + Math.abs(x) * 0.03), 'jaw']]),
    [2, P1('M 0.44 -0.14 Q 0.52 -0.24 0.42 -0.33')], [2, P1('M -0.44 -0.14 Q -0.52 -0.24 -0.42 -0.33')],
    [2, poly([[0.2, 0.865], [0.25, 0.75], [0.19, 0.67], [0.26, 0.57]]), 'crack'], [2, arc(0.27, 0.04, 0.24, 0.6, 1.5)], [2, arc(-0.27, 0.04, 0.24, PI - 1.5, PI - 0.6)]];
  const f1 = daisy(-0.42, 0.64, 0.3, 9, 0.2), f2 = daisy(0.5, 0.78, 0.2, 7, 0.5);
  const lv = [leafy(P1('M -0.2 0.72 Q 0.0 0.92 0.22 0.86'), 0.06), leafy(P1('M -0.62 0.46 Q -0.86 0.38 -0.92 0.18'), 0.06), leafy(P1('M 0.42 0.66 Q 0.6 0.5 0.8 0.52'), 0.05)];
  const front = [...f1.shapes, ...f2.shapes, ...lv.map(l => l.o)];
  a.it(hideItems(sk, front, 0.02));
  layers([...lv.map((l, i) => Object.assign(l, { p: 'leaf' + i })), { o: null, items: [] }]).forEach(([t, pl, p]) => cut(pl, behind([...f1.shapes, ...f2.shapes], 0.015)).forEach(q => { a.part(p); a(t, q); }));
  a.part(undefined);
  [f1, f2].forEach((f, j) => a.it(f.items.map((it, i, arr) => [it[0], it[1], (i >= arr.length - 2 ? 'center' : 'petals') + (j + 1)])));
  return a.items;
});

// ------------------------------------------------------------------ MELTING CLOCK
D('melting-clock', ['psy', 'object', 'symbol'], () => {
  const a = B();
  const face = smooth([[-0.62, 0.06], [-0.45, 0.28], [-0.1, 0.37], [0.3, 0.32], [0.58, 0.14], [0.62, -0.1], [0.52, -0.35], [0.47, -0.62], [0.43, -0.8], [0.35, -0.87],
    [0.28, -0.76], [0.26, -0.52], [0.15, -0.37], [-0.02, -0.38], [-0.12, -0.5], [-0.2, -0.6], [-0.28, -0.52], [-0.3, -0.33], [-0.48, -0.18]], true);
  const bez = offset(face, -0.065);
  const knob = rrect(-0.08, 0.41, 0.09, 0.07, 0.02);
  hideItems([[1, line(-0.98, -0.02, 0.98, -0.02)], [2, line(-0.98, -0.12, 0.98, -0.12)]], [face, knob], 0.03).forEach(([t, pl]) => a(t, pl));
  a.part('face'); a(0, face); a.part('knob'); a(1, knob);
  a.part('bezel'); a(1, bez);
  const c = [0.04, 0.02];
  a.part('hour'); a(1, P1(`M ${c[0]} ${c[1]} L -0.2 0.15`)); a.part('minute'); a(1, smooth([[c[0], c[1]], [0.17, -0.06], [0.24, -0.18], [0.27, -0.32]])); a.part(undefined); a(1, circle(c[0], c[1], 0.025));
  a.part('tick*');
  for(let i = 0; i < 12; i++){ const q = at(bez, i / 12 + 0.02); const dx = c[0] - q.p[0], dy = c[1] - q.p[1], l = Math.hypot(dx, dy);
    const L = i % 3 === 0 ? 0.08 : 0.045; a(2, line(q.p[0], q.p[1], q.p[0] + dx / l * L, q.p[1] + dy / l * L)); }
  a.part('drop*'); a(2, smooth([[0.355, -0.93, 1], [0.38, -0.99], [0.355, -1.02], [0.33, -0.99], [0.355, -0.93, 1]]), smooth([[-0.2, -0.66, 1], [-0.18, -0.71], [-0.2, -0.735], [-0.22, -0.71], [-0.2, -0.66, 1]]));
  return a.items;
});

// ------------------------------------------------------------------ IMPOSSIBLE STAIRCASE (isometric loop that always descends)
D('impossible-stairs', ['psy', 'symbol'], () => {
  // Penrose loop in isometric: 3 + 3 + 5 + 5 steps, always descending; screen closure needs side lengths 3l, 3l, 5l, 5l with l = 8h
  const a = B(), c = Math.cos(PI / 6), s = 0.5, h = 0.06, l = 8 * h, W = 0.36, NS = [3, 3, 5, 5];
  const prj = (x, y, z) => [(x - y) * c, -(x + y) * s + z];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]], lens = NS.map(n => n * l);
  const C = [[0, 0]]; for(let i = 0; i < 3; i++) C.push([C[i][0] + dirs[i][0] * lens[i], C[i][1] + dirs[i][1] * lens[i]]);
  const st = []; let z = 0;
  for(let i = 0; i < 4; i++){ const d = dirs[i], n = [-d[1], d[0]], L = lens[i];
    for(let k = 0; k < NS[i]; k++){ const t = k * l, ti = Math.min(Math.max(t, W), L - W);
      st.push({ o: [C[i][0] + d[0] * t, C[i][1] + d[1] * t], i: [C[i][0] + n[0] * W + d[0] * ti, C[i][1] + n[1] * W + d[1] * ti], z, side: i }); z -= h; } }
  const M = st.length, outer = [], inner = []; a.part('step*');
  for(let j = 0; j < M; j++){
    const A0 = st[j], z0 = A0.z, E = [C[3][0] + dirs[3][0] * lens[3], C[3][1] + dirs[3][1] * lens[3]];
    const A1 = j + 1 < M ? st[j + 1] : { o: E, i: [C[3][0] + W + dirs[3][0] * (lens[3] - W), C[3][1] + dirs[3][1] * (lens[3] - W)] };
    outer.push(prj(A0.o[0], A0.o[1], z0), prj(A1.o[0], A1.o[1], z0));
    inner.push(prj(A0.i[0], A0.i[1], z0), prj(A1.i[0], A1.i[1], z0));
    a(1, poly([prj(A0.o[0], A0.o[1], z0), prj(A0.i[0], A0.i[1], z0)]));
    outer.push(prj(A1.o[0], A1.o[1], z0 - h)); inner.push(prj(A1.i[0], A1.i[1], z0 - h));
  }
  a.part('loopO'); a(0, poly(outer)); a.part('loopI'); a(0, poly(inner)); a.part(undefined);
  // outer walls under the two near sides (C1 -> C2 -> C3) down to a base line
  const zb = -1.3, zc = [null, -NS[0] * h, -(NS[0] + NS[1]) * h, -(NS[0] + NS[1] + NS[2]) * h];
  [1, 2, 3].forEach(k => a(1, poly([prj(C[k][0], C[k][1], zc[k]), prj(C[k][0], C[k][1], zb)])));
  a(1, poly([1, 2, 3].map(k => prj(C[k][0], C[k][1], zb))));
  return a.items;
});

// ------------------------------------------------------------------ HYPNOTIC SPIRAL FACE
D('spiral-face', ['psy', 'creature'], () => {
  const a = B();
  const face = sym(smooth([[0, 0.86], [0.4, 0.78], [0.58, 0.45], [0.58, 0.05], [0.46, -0.4], [0.24, -0.7], [0, -0.8]]));
  a(0, face);
  a.part('eye'); const eye = spiral(0.24, 0.12, 0.15, 0.012, 0, 3); a(1, eye, mx(eye));
  a.part('brow'); const brow = arc(0.24, 0.14, 0.22, 0.75, PI - 0.6); a(1, brow, mx(brow));
  a.part(undefined); a(1, P1('M 0.03 0.0 Q 0.11 -0.22 -0.01 -0.26'));
  a.part('mouth');
  const m = arc(0, -0.3, 0.2, PI + 0.55, 2 * PI - 0.55); a(1, m); a(2, curlEnd(m, 0.03, 1.1, 1), curlEnd(rev(m), 0.03, 1.1, -1));
  a.part('third'); a(2, circle(0, 0.52, 0.045), circle(0, 0.52, 0.1));
  a.part('ring*'); [0.1, 0.2].forEach((d, i) => { const o = offset(face, d); const segs = [[0.02, 0.2], [0.28, 0.47], [0.53, 0.72], [0.8, 0.98]];
    segs.forEach(([t0, t1], k) => { const sh = i * 0.07; a(i === 0 ? 1 : 2, trim(o, (t0 + sh) % 1, Math.min(0.999, (t0 + sh) % 1 + (t1 - t0) * (1 - i * 0.15)))); }); });
  return a.items;
});

// ------------------------------------------------------------------ CRYSTAL CLUSTER
D('crystal-cluster', ['psy', 'organic', 'cosmic'], () => {
  const a = B();
  let ci = 0; const crystal = (bx, by, deg, len, w) => { const lab = 'facet' + (ci++);
    const q = deg * PI / 180, d = [Math.cos(q), Math.sin(q)], n = [-d[1], d[0]], P = (u, v) => [bx + d[0] * u + n[0] * v, by + d[1] * u + n[1] * v];
    const sh = len * 0.72, o = poly([P(0, -w / 2), P(sh, -w / 2), P(len, 0), P(sh, w / 2), P(0, w / 2)], true);
    return { o, items: [[1, poly([P(0, -w * 0.17), P(sh * 0.97, -w * 0.17), P(len, 0)]), lab], [1, poly([P(0, w * 0.17), P(sh * 0.97, w * 0.17), P(len, 0)]), lab],
      [2, poly([P(sh, -w / 2), P(sh * 0.97, -w * 0.17), P(sh * 0.97, w * 0.17), P(sh, w / 2)]), lab]] };
  };
  const rock = smooth([[-0.78, -0.6], [-0.52, -0.48], [-0.2, -0.45], [0.2, -0.46], [0.55, -0.48], [0.8, -0.6], [0.6, -0.72], [0, -0.76], [-0.55, -0.72]], true);
  layers([crystal(-0.55, -0.62, 132, 0.6, 0.2), crystal(0.55, -0.62, 50, 0.55, 0.19), crystal(-0.25, -0.58, 110, 1.0, 0.27), crystal(0.28, -0.58, 68, 1.05, 0.28),
    crystal(0.0, -0.6, 90, 1.4, 0.34), crystal(0.12, -0.66, 78, 0.42, 0.15),
    { o: rock, items: [[2, P1('M -0.5 -0.6 Q -0.3 -0.56 -0.15 -0.64')], [2, P1('M 0.2 -0.62 Q 0.4 -0.58 0.56 -0.64')]] }]).forEach(([t, pl, p]) => { a.part(p); a(t, pl); });
  a.part('star*'); a(1, sparkle(-0.62, 0.55, 0.12)); a(2, sparkle(0.68, 0.62, 0.09), sparkle(0.42, 0.95, 0.06), sparkle(-0.85, -0.2, 0.06));
  return a.items;
});

// ------------------------------------------------------------------ COSMIC EYE GALAXY
D('cosmic-eye', ['cosmic', 'psy'], () => {
  const a = B();
  const up = P1('M -0.92 0 C -0.55 0.52 0.55 0.52 0.92 0'), lo = P1('M -0.92 0 C -0.55 -0.42 0.55 -0.42 0.92 0');
  const eye = [...up, ...rev(lo)];
  a.part('lidU'); a(0, up); a.part(undefined); a(0, lo);
  const clip = pl => cut(pl, p => !inPoly(p, eye) || near([up, lo], 0.022)(p));
  a.part('iris'); clip(circle(0, 0.02, 0.33)).forEach(q => a(1, q));
  a.part('galaxy'); [0, PI].forEach(a0 => clip(spiral(0, 0.02, 0.06, 0.3, a0, 1.15, 1.2)).forEach(q => a(1, q)));
  a.part('pupil'); a(1, circle(0, 0.02, 0.055));
  a.part('galaxy'); [[0.15, 0.12], [-0.18, -0.08], [0.06, -0.2], [-0.1, 0.2], [0.22, -0.1]].forEach(([x, y]) => a(2, circle(x, y + 0.02, 0.012)));
  a.part('lashes'); for(let i = 0; i < 7; i++){ const t = 0.2 + i * 0.1, q = at(up, t), n = [-q.t[1], q.t[0]], p = q.p, L = 0.11 + 0.06 * Math.sin(PI * (i / 6)), sd = (i - 3) * 0.05;
    a(1, P1(`M ${p[0]} ${p[1]} Q ${p[0] + n[0] * L * 0.6} ${p[1] + n[1] * L * 0.6} ${p[0] + n[0] * L + sd} ${p[1] + n[1] * L}`)); }
  a.part(undefined); a(2, trim(offset(lo, -0.06), 0.28, 0.72)); a.part('brow'); a(2, P1('M -0.62 0.52 C -0.3 0.7 0.3 0.7 0.62 0.52'));
  a.part('star*'); a(1, sparkle(-0.8, 0.62, 0.1), sparkle(0.82, -0.5, 0.09)); a(2, sparkle(0.84, 0.58, 0.06), sparkle(-0.62, -0.55, 0.06), circle(0.0, -0.62, 0.018));
  return a.items;
});

// ------------------------------------------------------------------ PALM TREE AT SUNSET
D('palm-sunset', ['organic', 'psy'], () => {
  const a = B(), hy = -0.3;
  const trunkC = smooth([[-0.52, -0.46], [-0.5, -0.1], [-0.42, 0.25], [-0.3, 0.5]]);
  const trunk = tube(trunkC, 0.05, 0.03, false);
  const crown = [-0.3, 0.52];
  const fr = [[0.25, 0.3, 0.0, 0.74], [0.08, -0.02, 0.0, 0.5], [-0.85, 0.32, -0.6, 0.8], [-0.82, -0.04, -0.72, 0.5], [-0.05, 0.92, -0.2, 0.88], [-0.62, 0.9, -0.46, 0.9]]
    .map(([x, y, qx, qy]) => P1(`M ${crown[0]} ${crown[1]} Q ${qx} ${qy} ${x} ${y}`));
  const fronds = fr.map(r => leaf(r, 0.075, 0.7));
  const island = resample([...P1('M -0.95 -0.5 C -0.75 -0.34 -0.3 -0.34 -0.1 -0.5'), [-0.95, -0.5]]);
  const sun = [0.6, 0.5, 0.4, 0.3, 0.2].map((r, i) => [i === 0 ? 0 : 1, arc(0.18, hy, r, 0, PI), 'sun' + i]);
  const water = [[-0.4, 0.42], [-0.5, 0.3], [-0.6, 0.2], [-0.7, 0.1]].map(([y, w], i) => [2, line(0.18 - w, y, 0.18 + w, y), 'water' + i]);
  const front = [trunk, ...fronds, island];
  a.it(hideItems([...sun, ...water, [1, line(-0.95, hy, 0.95, hy)]], front, 0.025));
  a(0, P1('M -0.95 -0.5 C -0.75 -0.34 -0.3 -0.34 -0.1 -0.5'));
  hideItems([[0, trunk]], fronds, 0.0).forEach(([t, pl]) => a(t, pl));
  for(let k = 1; k < 7; k++){ const q = at(trunkC, k / 7.5), n = [-q.t[1], q.t[0]], w = 0.05 - 0.02 * k / 7.5;
    hideItems([[2, P1(`M ${q.p[0] - n[0] * w} ${q.p[1] - n[1] * w} Q ${q.p[0] - q.t[0] * 0.02} ${q.p[1] - q.t[1] * 0.02} ${q.p[0] + n[0] * w} ${q.p[1] + n[1] * w}`)]], fronds, 0).forEach(([t, pl]) => a(t, pl)); }
  layers(fronds.map((f, i) => ({ o: f, p: 'frond' + i, items: [[2, trim(fr[i], 0.2, 0.85)]] }))).forEach(([t, pl, p]) => { a.part(p); a(t, pl); });
  a.part('bird*'); a(2, P1('M 0.5 0.62 Q 0.54 0.66 0.58 0.62 Q 0.62 0.66 0.66 0.62'), P1('M 0.68 0.48 Q 0.71 0.51 0.74 0.48 Q 0.77 0.51 0.8 0.48'));
  return a.items;
});

// ------------------------------------------------------------------ MOUNTAIN RANGE WITH A SUN
D('mountain-sun', ['organic', 'cosmic'], () => {
  const a = B(), gy = -0.45;
  const backR = [[-0.95, -0.1], [-0.62, 0.32], [-0.47, 0.16], [-0.18, 0.62], [0.08, 0.28], [0.28, 0.42], [0.58, 0.06], [0.95, 0.26]];
  const frontR = [[-0.95, -0.36], [-0.6, -0.02], [-0.36, -0.24], [-0.06, 0.1], [0.26, -0.22], [0.62, 0.06], [0.95, -0.3]];
  const bp = poly([...backR, [0.95, gy], [-0.95, gy]], true), fp = poly([...frontR, [0.95, gy], [-0.95, gy]], true);
  const S = [0.42, 0.36];
  const sunIt = [[1, circle(S[0], S[1], 0.26), 'sun'], [2, circle(S[0], S[1], 0.19), 'sun'], ...seq(12, i => { const q = i / 12 * TAU + 0.13; return [2, line(S[0] + Math.cos(q) * 0.32, S[1] + Math.sin(q) * 0.32, S[0] + Math.cos(q) * 0.42, S[1] + Math.sin(q) * 0.42), 'ray']; })];
  a.it(hideItems(sunIt, [bp, fp], 0.025));
  const lerp = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
  const snow = (L, P, R, u) => { const l = lerp(P, L, u), r = lerp(P, R, u); return poly([l, lerp(l, r, 0.25).map((v, k) => v + (k ? -0.05 : 0)), lerp(l, r, 0.5).map((v, k) => v + (k ? 0.02 : 0)), lerp(l, r, 0.75).map((v, k) => v + (k ? -0.04 : 0)), r]); };
  const backDet = [[1, snow(backR[2], backR[3], backR[4], 0.32), 'snow'], [1, snow(backR[0], backR[1], backR[2], 0.4), 'snow'], [2, poly([backR[3], [-0.12, 0.38], [-0.1, 0.2]])], [2, poly([backR[5], [0.33, 0.25]])]];
  a.it(hideItems([[0, poly(backR)], ...backDet], [fp], 0.025));
  a(0, poly(frontR)); a(2, poly([frontR[3], [0.0, -0.08], [0.04, -0.22]]), poly([frontR[1], [-0.55, -0.2]]), poly([frontR[5], [0.66, -0.12]]));
  a(1, line(-0.95, gy, 0.95, gy));
  a.part('refl*'); [[-0.55, 0.3], [-0.65, 0.2], [-0.75, 0.1]].forEach(([y, w]) => a(2, line(S[0] - w, y, S[0] + w, y)));
  a.part('lake*'); a(2, line(-0.8, -0.58, -0.5, -0.58), line(-0.4, -0.7, -0.2, -0.7));
  return a.items;
});

// ------------------------------------------------------------------ WAVE (inspired by the great-wave composition, original line art)
D('great-wave', ['organic', 'psy'], () => {
  const a = B();
  const back = smooth([[-0.95, -0.72], [-0.88, -0.35], [-0.72, 0.05], [-0.5, 0.42], [-0.22, 0.7], [0.1, 0.8], [0.38, 0.7], [0.55, 0.5], [0.58, 0.3]]);
  const curl = curlEnd(back, 0.13, 1.25, -1);
  a.part('crest'); a(0, resample([...back, ...curl.slice(1)])); a.part(undefined);
  const face = smooth([[0.4, 0.22], [0.33, 0.02], [0.33, -0.28], [0.44, -0.55], [0.62, -0.7], [0.75, -0.72]]);
  a(0, face);
  a.part('flow*'); [[-0.09, 0.08, 0.8, 1], [-0.18, 0.12, 0.72, 2], [-0.27, 0.16, 0.64, 2]].forEach(([d, t0, t1, t]) => a(t, trim(offset(back, d), t0, t1)));
  a.part('claw*'); for(let i = 0; i < 6; i++){ const t = 0.6 + i * 0.065, q = at(back, t), n = [-q.t[1], q.t[0]], L = 0.1 + 0.04 * (i % 2);
    a.rig('claw' + i, { pivot: q.p, anim: [an('sway', 0.25, 'half', 'time', i * 0.12), an('pulse', 0.1, 'beat', 'kick')] });
    const f = P1(`M ${q.p[0]} ${q.p[1]} Q ${q.p[0] + n[0] * L + q.t[0] * 0.03} ${q.p[1] + n[1] * L + q.t[1] * 0.03} ${q.p[0] + n[0] * L * 1.2 + q.t[0] * 0.08} ${q.p[1] + n[1] * L * 1.2 + q.t[1] * 0.08}`);
    a(1, resample([...f, ...curlEnd(f, 0.035, 1.0, -1).slice(1)])); }
  a.part('spray*'); [[0.1, 0.95], [0.3, 0.9], [-0.1, 0.92], [0.5, 0.78], [0.66, 0.6]].forEach(([x, y], i) => a(2, circle(x, y, i % 2 ? 0.016 : 0.022)));
  a.part(undefined); a(1, line(-0.98, -0.72, 0.98, -0.72));
  a(1, poly([[0.6, -0.72], [0.78, -0.48], [0.96, -0.72]])); a(2, poly([[0.7, -0.59], [0.74, -0.56], [0.78, -0.6], [0.82, -0.55], [0.86, -0.59]]));
  a.part('small'); const sm = smooth([[-0.2, -0.72], [-0.08, -0.6], [0.06, -0.56], [0.14, -0.62]]); a(1, resample([...sm, ...curlEnd(sm, 0.04, 1.1, -1).slice(1)]));
  return a.items;
});
