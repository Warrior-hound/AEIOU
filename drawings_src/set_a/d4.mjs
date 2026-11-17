// set A, batch 4: owl, howling wolf, phoenix, dragon (serpentine), ouroboros
import { G, GS, A, layeredEach, tube, P1, path, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, rot, sc, move, pt, at, clip, clipAll, layered, TAU } from './lib.mjs';
import { sparkle } from './d3.mjs';
export const PIV = {};
const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);
const J = (...pls) => pls.reduce((a, b) => a.concat(b.slice(1)));
const local = (o, a, s = 1) => pl => pl.map(([x, y]) => [o[0] + (x * Math.cos(a) - y * Math.sin(a)) * s, o[1] + (x * Math.sin(a) + y * Math.cos(a)) * s]);
// pointed feather scallops between A and B (dir: +1 = to the left of A->B)
function scallops(A, B, n, depth, dir, lean = .3){
  const pts = [A]; let d = `M ${A[0]} ${A[1]}`;
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = -dy / L * dir, ny = dx / L * dir;
  for(let i = 0; i < n; i++){ const p0 = [A[0] + dx * i / n, A[1] + dy * i / n], p1 = [A[0] + dx * (i + 1) / n, A[1] + dy * (i + 1) / n], dep = depth * (1 - .35 * i / n);
    const tip = [p0[0] + dx / n * (.5 - lean) + nx * dep, p0[1] + dy / n * (.5 - lean) + ny * dep];
    d += ` Q ${p0[0] + nx * dep * .7} ${p0[1] + ny * dep * .7} ${tip[0]} ${tip[1]} Q ${p1[0] + nx * dep * .2} ${p1[1] + ny * dep * .2} ${p1[0]} ${p1[1]}`; }
  return P1(d);
}

// ---------------------------------------------------------------- owl
const owl = () => {
  const body = sym(P1('M 0 0.7 C 0.12 0.72 0.3 0.8 0.46 0.96 C 0.5 0.8 0.57 0.62 0.6 0.44 C 0.66 0.1 0.62 -0.36 0.42 -0.62 C 0.3 -0.76 0.14 -0.8 0 -0.8'));
  const disc = sym(P1('M 0 0.6 C 0.16 0.7 0.46 0.68 0.5 0.42 C 0.53 0.2 0.36 0.06 0 -0.02'));
  const eyes = both(circle(0.23, 0.36, .13)), iris = both(circle(0.23, 0.36, .065)), glint = both(circle(0.255, 0.39, .018));
  const beak = P1('M -0.05 0.2 C -0.03 0.14 -0.01 0.08 0 0.03 C 0.01 0.08 0.03 0.14 0.05 0.2 C 0.02 0.22 -0.02 0.22 -0.05 0.2');
  const wing = both(P1('M 0.6 0.3 C 0.44 0.1 0.36 -0.2 0.4 -0.48 C 0.42 -0.58 0.46 -0.64 0.5 -0.68'));
  const wingF = [P1('M 0.55 0.0 C 0.5 -0.1 0.47 -0.2 0.48 -0.32'), P1('M 0.58 -0.2 C 0.53 -0.3 0.51 -0.4 0.52 -0.5')].flatMap(both);
  const chest = []; [[0, -0.12], [-0.13, -0.26], [0.13, -0.26], [0, -0.4], [-0.13, -0.54], [0.13, -0.54], [0, -0.66]].forEach(([x, y]) => chest.push(P1(`M ${x - .06} ${y + .02} Q ${x} ${y - .05} ${x + .06} ${y + .02}`)));
  const branch = P1('M -0.95 -0.84 C -0.5 -0.8 0.3 -0.86 0.95 -0.8');
  const twig = P1('M 0.68 -0.83 C 0.76 -0.74 0.84 -0.7 0.92 -0.68');
  const talons = [-0.16, 0.16].flatMap(x => [-0.05, 0, 0.05].map(o => P1(`M ${x + o} -0.76 C ${x + o * 1.4} -0.8 ${x + o * 1.6} -0.84 ${x + o * 1.2} -0.88`)));
  const tuft = both(P1('M 0.34 0.82 C 0.38 0.78 0.42 0.74 0.46 0.72'));
  return [...G('body', T(0, body)), ...G('branch', T(0, branch)), ...G('face', T(1, disc, beak)), ...GS('eye', T(1, ...eyes)), ...GS('wing', T(1, ...wing)), ...GS('iris', T(2, ...iris, ...glint)), ...GS('wing', T(2, ...wingF)), ...G('chest', T(2, ...chest)), ...T(2, ...talons), ...G('twig', T(2, twig)), ...G('face', T(2, ...tuft))];
};

// ---------------------------------------------------------------- howling wolf on a rock under the moon
const wolf = () => {
  const a = thru([[0.56, 0.93], [0.44, 0.83], [0.33, 0.73], [0.22, 0.68]]);
  const ear = P1('M 0.22 0.68 Q 0.16 0.8 0.1 0.92 Q 0.06 0.76 0.03 0.62');
  const back = thru([[0.03, 0.62], [-0.06, 0.48], [-0.14, 0.26], [-0.3, 0.0], [-0.46, -0.28], [-0.52, -0.56], [-0.44, -0.8], [-0.3, -0.86]]);
  const bottom = P1('M -0.3 -0.86 L 0.3 -0.86');
  const front = thru([[0.3, -0.86], [0.25, -0.6], [0.22, -0.3], [0.28, 0.0], [0.33, 0.3], [0.4, 0.55], [0.5, 0.7], [0.61, 0.79]]);
  const mouth = P1('M 0.61 0.79 C 0.55 0.77 0.48 0.74 0.44 0.73 C 0.48 0.8 0.52 0.86 0.56 0.93');
  const body = J(a, ear, back, bottom, front, mouth);
  const frontLow = thru([[0.3, -0.86], [0.25, -0.6], [0.22, -0.3], [0.28, 0.0], [0.33, 0.3], [0.4, 0.55]]);
  const bodyS = J(back, bottom, frontLow), jawS = J(thru([[0.4, 0.55], [0.5, 0.7], [0.61, 0.79]]), P1('M 0.61 0.79 C 0.55 0.77 0.48 0.74 0.44 0.73')), headS = J(P1('M 0.44 0.73 C 0.48 0.8 0.52 0.86 0.56 0.93'), a);
  const tailS = P1('M -0.44 -0.72 C -0.6 -0.84 -0.8 -0.86 -0.96 -0.8');
  const tail = tube(tailS, .075, .012)[0];
  const tailFur = [P1('M -0.62 -0.8 L -0.68 -0.83'), P1('M -0.74 -0.82 L -0.8 -0.84')];
  const moon = circle(-0.5, 0.58, .33);
  const craters = [circle(-0.6, 0.66, .06), circle(-0.4, 0.48, .04), circle(-0.52, 0.42, .025)];
  const leg = P1('M 0.13 -0.86 C 0.15 -0.6 0.13 -0.38 0.06 -0.24');
  const hip = P1('M -0.22 -0.86 C -0.1 -0.74 -0.1 -0.56 -0.2 -0.46 C -0.28 -0.4 -0.36 -0.42 -0.42 -0.48');
  const eye = P1('M 0.25 0.63 C 0.27 0.66 0.31 0.67 0.34 0.66');
  const fur = P1('M 0.3 0.42 L 0.24 0.36 L 0.29 0.3 L 0.22 0.22 L 0.27 0.16 L 0.21 0.08');
  const rock = P1('M -0.98 -0.86 L 0.98 -0.86');
  const rocks = [P1('M -0.8 -0.86 C -0.76 -0.94 -0.6 -0.96 -0.5 -0.92'), P1('M 0.42 -0.86 C 0.5 -0.94 0.66 -0.95 0.76 -0.9')];
  const stars = [sparkle(0.7, 0.3, .06), sparkle(0.82, 0.62, .04), sparkle(-0.1, 0.9, .045), sparkle(0.58, -0.2, .035)];
  return [...G('body', T(0, bodyS)), ...G('head', T(0, headS)), ...G('jaw', T(0, jawS)), ...G('ear', T(0, ear)), ...G('tail', T(0, ...clip(tail, [body]))), ...G('moon', T(1, ...clip(moon, [body]))), ...T(1, rock), ...G('body', T(1, leg, hip)),
    ...G('moon', T(2, ...craters)), ...G('head', T(2, eye)), ...G('fur', T(2, fur)), ...T(2, ...rocks), ...G('stars', T(2, ...stars)), ...G('tail', T(2, ...tailFur))];
};

// ---------------------------------------------------------------- phoenix
const phoenix = () => {
  const zz = [[0.92, 0.96], [0.66, 0.68], [0.88, 0.6], [0.56, 0.5], [0.76, 0.34], [0.44, 0.34], [0.6, 0.12], [0.32, 0.2], [0.4, -0.04], [0.13, 0.06]];
  let d = 'M 0.1 0.32 C 0.3 0.52 0.5 0.8 0.92 0.96';
  for(let k = 1; k < zz.length; k++){ const a = zz[k - 1], b = zz[k], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[0] - a[0], dy = b[1] - a[1], s2 = k % 2 ? .18 : -.22;
    d += ` Q ${m[0] - dy * s2} ${m[1] + dx * s2} ${b[0]} ${b[1]}`; }
  const wing = P1(d);
  const inner = [1, 3, 5, 7].map(k => { const nn = zz[k]; return P1(`M ${0.14 + k * .01} ${0.26 - k * .01} Q ${(0.14 + nn[0]) / 2} ${(0.26 + nn[1]) / 2 + .05} ${nn[0] - .04} ${nn[1] - .01}`); });
  const cov = P1('M 0.12 0.24 C 0.26 0.34 0.4 0.44 0.52 0.58');
  const body = sym(P1('M 0 0.46 C 0.1 0.46 0.14 0.3 0.12 0.1 C 0.1 -0.1 0.06 -0.24 0 -0.32'));
  const head = P1('M -0.07 0.5 C -0.08 0.62 0.0 0.68 0.07 0.64 L 0.18 0.6 L 0.08 0.54 C 0.07 0.5 0.06 0.48 0.06 0.46');
  const eye = circle(0.03, 0.58, .016);
  const crest = [P1('M -0.04 0.66 C -0.08 0.76 -0.04 0.84 0.04 0.88'), P1('M -0.07 0.62 C -0.16 0.7 -0.18 0.8 -0.14 0.88'), P1('M 0.0 0.67 C 0.06 0.74 0.14 0.76 0.2 0.74')];
  const crestC = crest.map(c => c.concat(curlEnd(c, .025, 1.1, c[c.length - 1][0] > c[0][0] ? 1 : -1).slice(1)));
  const plume = (dd, w, cr, dir) => { const s0 = P1(dd), c = curlEnd(s0, cr, 1.1, dir); return tube(s0.concat(c.slice(1)), w, .004)[0]; };
  const tc = plume('M 0 -0.3 C 0.06 -0.5 -0.06 -0.7 0.0 -0.9', .05, .04, 1);
  const t1 = plume('M 0.05 -0.26 C 0.3 -0.36 0.56 -0.4 0.66 -0.62', .055, .07, -1);
  const t2 = plume('M 0.03 -0.3 C 0.14 -0.5 0.34 -0.64 0.36 -0.86', .05, .06, -1);
  const tailE = layeredEach([body, tc, t2, mir(t2), t1, mir(t1)]).slice(1);
  const tailV = [P1('M 0.08 -0.32 C 0.24 -0.4 0.42 -0.44 0.52 -0.56'), P1('M 0.05 -0.36 C 0.13 -0.5 0.24 -0.62 0.28 -0.74')].flatMap(both);
  const breast = [P1('M -0.06 0.2 Q 0 0.15 0.06 0.2'), P1('M -0.07 0.06 Q 0 0.01 0.07 0.06')];
  const tn = ['tailC', 't2R', 't2L', 't1R', 't1L'];
  return [...GS('wing', T(0, ...both(wing))), ...G('body', T(0, body)), ...tailE.flatMap((ls, i) => G(tn[i], T(1, ...ls))), ...G('head', T(1, head)), ...G('crest', T(1, ...crestC)), ...GS('wing', T(2, ...inner.flatMap(both), ...both(cov))), ...G('head', T(2, eye)), ...G('body', T(2, ...breast)),
    ...tailV.map((v, i) => [v, (i < 2 ? 't1' : 't2') + (i % 2 ? 'L' : 'R')]).flatMap(([v, n]) => clip(v, [body]).map(p => [2, p, n]))];
};

// ---------------------------------------------------------------- dragon (Asian, serpentine)
const dragon = () => {
  const spine = thru([[0.36, 0.46], [0.16, 0.24], [-0.22, 0.34], [-0.56, 0.12], [-0.48, -0.24], [-0.02, -0.18], [0.46, -0.32], [0.62, -0.62], [0.32, -0.84], [-0.2, -0.74], [-0.62, -0.86]]);
  const n = spine.length, L = [], R = [], tg = [];
  for(let i = 0; i < n; i++){ const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)], f = i / (n - 1); let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = .085 * (f < .15 ? 1 : Math.max(.12, 1 - Math.pow((f - .15) / .85, 1.4) * .88)); L.push([spine[i][0] - ty * w, spine[i][1] + tx * w]); R.push([spine[i][0] + ty * w, spine[i][1] - tx * w]); tg.push([tx, ty, w]); }
  // head, authored pointing +x with the neck at the origin; rotated to continue the neck backwards
  const h0 = spine[0], hd = Math.atan2(-tg[0][1], -tg[0][0]), H = local(h0, hd, 1.5);
  const head = H(P1('M 0 0.07 C 0.1 0.14 0.2 0.16 0.28 0.13 C 0.36 0.11 0.42 0.1 0.5 0.08 C 0.54 0.07 0.57 0.04 0.55 0.0 C 0.46 -0.01 0.38 0.0 0.3 -0.02 C 0.38 -0.05 0.46 -0.08 0.5 -0.11 C 0.44 -0.14 0.3 -0.14 0.2 -0.12 C 0.1 -0.1 0.04 -0.08 0 -0.07'));
  const eye = H(P1('M 0.2 0.08 C 0.23 0.11 0.27 0.11 0.3 0.08 C 0.27 0.06 0.23 0.06 0.2 0.08'));
  const horn = H(P1('M 0.18 0.14 C 0.12 0.22 0.02 0.26 -0.1 0.26')), tine = H(P1('M 0.06 0.22 C 0.06 0.27 0.04 0.3 0.01 0.33'));
  const wh1 = H(P1('M 0.5 0.08 C 0.58 0.16 0.52 0.24 0.42 0.24 C 0.32 0.24 0.26 0.3 0.26 0.38'));
  const wh2 = H(P1('M 0.47 -0.1 C 0.54 -0.18 0.48 -0.26 0.38 -0.26 C 0.28 -0.26 0.22 -0.32 0.22 -0.4'));
  const mane = [H(P1('M 0.08 0.12 C 0.02 0.2 -0.08 0.22 -0.16 0.2')), H(P1('M 0.06 -0.1 C 0.0 -0.16 -0.08 -0.18 -0.15 -0.17'))];
  const maneC = mane.map(m => m.concat(curlEnd(m, .02, 1.1, -1).slice(1)));
  const teeth = [H(P1('M 0.34 -0.02 L 0.36 -0.05 L 0.38 -0.02')), H(P1('M 0.42 -0.02 L 0.44 -0.05 L 0.46 -0.02'))];
  const nostril = H(arc(0.5, 0.06, .015, 0, TAU));
  const tip = spine[n - 1], tt = tg[n - 1];
  const tuft = [P1(`M ${L[n - 1][0]} ${L[n - 1][1]} Q ${tip[0] + tt[0] * .1 - tt[1] * .08} ${tip[1] + tt[1] * .1 + tt[0] * .08} ${tip[0] + tt[0] * .2 - tt[1] * .06} ${tip[1] + tt[1] * .2 + tt[0] * .06} Q ${tip[0] + tt[0] * .12} ${tip[1] + tt[1] * .12} ${tip[0] + tt[0] * .22 + tt[1] * .04} ${tip[1] + tt[1] * .22 - tt[0] * .04} Q ${tip[0] + tt[0] * .1 + tt[1] * .06} ${tip[1] + tt[1] * .1 - tt[0] * .06} ${R[n - 1][0]} ${R[n - 1][1]}`)];
  const bodyO = rev(L).concat(R);
  const spikes = []; for(let k = 1; k < 16; k++){ const f = .04 + k * .055, i = Math.round(f * (n - 1)), j = Math.min(n - 1, i + 6), s = .05 * (1 - f * .6);
    const p = L[i], q = L[j], m = [(p[0] + q[0]) / 2 - tg[i][1] * s, (p[1] + q[1]) / 2 + tg[i][0] * s]; spikes.push(P1(`M ${p[0]} ${p[1]} Q ${m[0] + tg[i][1] * s * .2} ${m[1] - tg[i][0] * s * .2} ${m[0] - tg[i][0] * .01} ${m[1] - tg[i][1] * .01} L ${q[0]} ${q[1]}`)); }
  const belly = []; for(let k = 0; k < 30; k++){ const f = .05 + k * .03, i = Math.round(f * (n - 1)), w = tg[i][2]; belly.push(P1(`M ${R[i][0]} ${R[i][1]} Q ${spine[i][0] + tg[i][0] * .02} ${spine[i][1] + tg[i][1] * .02} ${spine[i][0] - tg[i][1] * w * .1} ${spine[i][1] + tg[i][0] * w * .1}`)); }
  const leg = (f, side, len) => { const i = Math.round(f * (n - 1)), e = (side > 0 ? R : L)[i], nx = tg[i][1] * side, ny = -tg[i][0] * side;
    const knee = [e[0] + nx * len * .6 + tg[i][0] * len * .3, e[1] + ny * len * .6 + tg[i][1] * len * .3], foot = [knee[0] + nx * len * .2 - tg[i][0] * len * .4, knee[1] + ny * len * .2 - tg[i][1] * len * .4];
    const limb = thru([e, knee, foot]);
    const claws = [-.5, 0, .5].map(o => { const a = Math.atan2(ny, nx) + o; return P1(`M ${foot[0]} ${foot[1]} Q ${foot[0] + Math.cos(a) * .05} ${foot[1] + Math.sin(a) * .05} ${foot[0] + Math.cos(a - .5) * .07} ${foot[1] + Math.sin(a - .5) * .07}`); });
    return [limb, ...claws]; };
  const legs = [...leg(.2, 1, .3), ...leg(.55, 1, .28)];
  const legBase = f => R[Math.round(f * (n - 1))];
  const headPoly = head.concat([head[0]]);
  const pearl = [circle(-0.62, 0.62, .08), ...[0, 1, 2, 3, 4, 5].map(k => { const a = k * TAU / 6 + .3; return P1(`M ${-0.62 + Math.cos(a) * .12} ${0.62 + Math.sin(a) * .12} L ${-0.62 + Math.cos(a) * .18} ${0.62 + Math.sin(a) * .18}`); })];
  PIV.dragon = { h0, nose: H([[0.52, 0.04]])[0], leg1: legBase(.2), leg2: legBase(.55) };
  return [...G('body', T(0, ...clip(bodyO, [headPoly]))), ...G('head', T(0, head)), ...G('leg1', T(1, ...legs.slice(0, 4))), ...G('leg2', T(1, ...legs.slice(4))), ...G('head', T(1, horn, tine, eye)), ...G('whiskerU', T(1, wh1)), ...G('whiskerD', T(1, wh2)), ...G('body', T(1, ...tuft)), ...G('pearl', T(1, pearl[0])),
    ...G('body', T(2, ...spikes, ...belly)), ...G('mane', T(2, ...maneC)), ...G('head', T(2, ...teeth, nostril)), ...G('pearlRays', T(2, ...pearl.slice(1)))];
};

// ---------------------------------------------------------------- ouroboros
const ouroboros = () => {
  const Rr = .68, a0 = Math.PI / 2 + .04, a1 = a0 + TAU - .42, sp = [];
  for(let i = 0; i <= 300; i++){ const a = a0 + (a1 - a0) * i / 300; sp.push([Math.cos(a) * Rr, Math.sin(a) * Rr]); }
  const n = sp.length, L = [], R = [], W = [];
  for(let i = 0; i < n; i++){ const f = i / (n - 1), w = .11 * (f < .06 ? .9 + f : Math.max(.22, 1 - Math.pow(Math.max(0, f - .5) / .5, 1.5) * .78)), a = a0 + (a1 - a0) * f;
    L.push([Math.cos(a) * (Rr + w), Math.sin(a) * (Rr + w)]); R.push([Math.cos(a) * (Rr - w), Math.sin(a) * (Rr - w)]); W.push(w); }
  const e = n - 1, tipA = a1 + .07, tail = rev(L).concat([[Math.cos(tipA) * Rr, Math.sin(tipA) * Rr]], R);
  // head pointing clockwise (+x at the top), neck at the spine start
  const H = local([Math.cos(a0) * Rr, Math.sin(a0) * Rr], -.04, 1.15);
  const head = H(P1('M 0 0.1 C 0.12 0.16 0.26 0.14 0.34 0.05 C 0.36 0.02 0.34 0.0 0.3 0.01 C 0.24 0.02 0.18 0.02 0.12 0.0 C 0.18 -0.04 0.24 -0.09 0.28 -0.13 C 0.2 -0.16 0.08 -0.13 0 -0.1'));
  const headPoly = head.concat([[H([[-0.02, 0]])[0][0], H([[-0.02, 0]])[0][1]]], [head[0]]);
  const eye = H(P1('M 0.14 0.08 C 0.17 0.11 0.21 0.11 0.24 0.08 C 0.21 0.06 0.17 0.06 0.14 0.08'));
  const brow = H(P1('M 0.1 0.12 C 0.16 0.15 0.22 0.15 0.27 0.12'));
  const scales = []; for(let k = 0; k < 34; k++){ const f = .05 + k * .027, i = Math.round(f * (n - 1)), a = a0 + (a1 - a0) * f, w = W[i], da = .045 * (w / .11);
    const P = (r, aa) => `${Math.cos(aa) * r} ${Math.sin(aa) * r}`;
    scales.push(P1(`M ${P(Rr + w * .9, a - da)} Q ${P(Rr + w * .2, a + da * .2)} ${P(Rr - w * .1, a - da)}`), P1(`M ${P(Rr - w * .9, a - da)} Q ${P(Rr - w * .2, a + da * .2)} ${P(Rr + w * .1, a - da)}`)); }
  const ringIn = arc(0, 0, .42, 0, TAU), dots = [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k * TAU / 8; return sparkle(Math.cos(a) * .28, Math.sin(a) * .28, .035); });
  const tailL = clip(tail, [headPoly]);
  PIV.ouro = { eye: H([[0.19, 0.08]])[0] };
  return [...G('snake', T(0, ...tailL, head)), ...G('eye', T(1, eye)), ...G('snake', T(1, brow)), ...G('ring', T(1, ringIn)), ...G('snake', T(2, ...clipAll(scales, [headPoly]))), ...G('star', T(2, sparkle(0, 0, .14))), ...G('dots', T(2, ...dots))];
};

export default [
  { name: 'owl', tags: ['creature', 'organic'], build: owl, rig: { parts: [
    { name: 'face', pivot: [0, 0.1], anim: [A('sway', .07, '2bar', 'time')] },
    { name: 'eyeR', parent: 'face', pivot: [0.23, 0.36], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', parent: 'face', pivot: [-0.23, 0.36], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'irisR', parent: 'eyeR', pivot: [0.23, 0.36], anim: [A('pulse', .3, 'beat', 'kick')] }, { name: 'irisL', parent: 'eyeL', pivot: [-0.23, 0.36], anim: [A('pulse', .3, 'beat', 'kick')] },
    { name: 'wingR', pivot: [0.6, 0.3], anim: [A('flap', .06, 'half', 'hat')] }, { name: 'wingL', mirror: 'wingR', pivot: [-0.6, 0.3] },
    { name: 'chest', pivot: [0, -0.1], anim: [A('wave', .015, 'bar', 'mid', 0, [1, 0], { k: 2 })] },
    { name: 'body', pivot: [0, -0.8], anim: [A('pulse', .02, 'beat', 'kick', 0, [1, 0])] },
    { name: 'twig', pivot: [0.68, -0.83], anim: [A('sway', .15, 'bar', 'time')] } ] } },
  { name: 'howling-wolf', tags: ['creature', 'cosmic'], build: wolf, rig: { parts: [
    { name: 'head', pivot: [0.2, 0.58], anim: [A('sway', .1, 'bar', 'build'), A('pulse', .03, 'beat', 'kick')] },
    { name: 'jaw', parent: 'head', pivot: [0.42, 0.62], anim: [A('flap', -.2, 'half', 'drop')] },
    { name: 'ear', parent: 'head', pivot: [0.12, 0.64], anim: [A('sway', .14, 'half', 'hat')] },
    { name: 'fur', pivot: [0.3, 0.42], anim: [A('wave', .02, 'beat', 'mid', 0, [1, 0], { k: 2 })] },
    { name: 'tail', pivot: [-0.44, -0.72], anim: [A('sway', .12, 'bar', 'time'), A('wave', .03, 'beat', 'hat')] },
    { name: 'moon', pivot: [-0.5, 0.58], anim: [A('pulse', .04, 'beat', 'kick')] },
    { name: 'stars', pivot: [0.6, 0.4], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'phoenix', tags: ['creature', 'psy', 'symbol'], build: phoenix, rig: { parts: [
    { name: 'wingR', pivot: [0.1, 0.28], anim: [A('flap', .22, 'beat', 'time'), A('pulse', -.15, 'beat', 'time', .75, [1, 0])] }, { name: 'wingL', mirror: 'wingR', pivot: [-0.1, 0.28] },
    { name: 'body', pivot: [0, 0.1], anim: [A('emit', .45, 'bar', 'hat', 0, [0, -1])] },
    { name: 'head', pivot: [0.0, 0.46], anim: [A('bob', .025, 'beat', 'kick', 0, [0, 1])] },
    { name: 'crest', parent: 'head', pivot: [-0.04, 0.64], anim: [A('wave', .03, 'half', 'hat', 0, null, { k: 1.2 })] },
    ...[['tailC', [0, -0.3], 0], ['t2R', [0.03, -0.3], .2], ['t2L', [-0.03, -0.3], .7], ['t1R', [0.05, -0.26], .4], ['t1L', [-0.05, -0.26], .9]]
      .map(([n, p, ph]) => ({ name: n, pivot: p, anim: [A('wave', .06, 'bar', 'mid', ph, null, { k: 1 })] })) ] } },
  { name: 'dragon', tags: ['creature', 'psy'], build: dragon, rig: () => ({ parts: [
    { name: 'body', pivot: PIV.dragon.h0, anim: [A('wave', .05, 'bar', 'time', 0, null, { k: 1.3 })] },
    { name: 'leg1', parent: 'body', pivot: PIV.dragon.leg1, anim: [A('sway', .25, 'beat', 'kick')] },
    { name: 'leg2', parent: 'body', pivot: PIV.dragon.leg2, anim: [A('sway', .25, 'beat', 'kick', .5)] },
    { name: 'head', pivot: PIV.dragon.h0, anim: [A('sway', .08, 'bar', 'mid', .25)] },
    { name: 'whiskerU', parent: 'head', pivot: PIV.dragon.nose, anim: [A('wave', .05, 'beat', 'hat', 0, null, { k: 1.2 })] },
    { name: 'whiskerD', parent: 'head', pivot: PIV.dragon.nose, anim: [A('wave', .05, 'beat', 'hat', .5, null, { k: 1.2 })] },
    { name: 'mane', parent: 'head', pivot: PIV.dragon.h0, anim: [A('wave', .03, 'half', 'hat', 0)] },
    { name: 'pearl', pivot: [-0.62, 0.62], anim: [A('pulse', .2, 'beat', 'kick')] },
    { name: 'pearlRays', pivot: [-0.62, 0.62], anim: [A('spin', 6.28, 'bar')] } ] }) },
  { name: 'ouroboros', tags: ['symbol', 'creature', 'psy'], build: ouroboros, rig: () => ({ parts: [
    { name: 'snake', pivot: [0, 0], anim: [A('spin', -6.28, 16)] },
    { name: 'eye', parent: 'snake', pivot: PIV.ouro.eye, anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'ring', pivot: [0, 0], anim: [A('pulse', .05, 'beat', 'kick')] },
    { name: 'star', pivot: [0, 0], anim: [A('spin', 6.28, 'bar'), A('pulse', .3, 'beat', 'kick')] },
    { name: 'dots', pivot: [0, 0], anim: [A('spin', 6.28, 8), A('flicker', 1, 'half', 'hat')] } ] }) },
];
