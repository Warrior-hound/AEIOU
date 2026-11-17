// set A, batch 6 (mythic): sphinx, medusa, minotaur, griffin, pegasus, kraken (with rigs)
import { G, GS, A, layeredEach, tube, tubeP, P1, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, pt, at, clip, clipAll, layered, TAU } from './lib.mjs';
import { sparkle } from './d3.mjs';
const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);
const J = (...pls) => pls.reduce((a, b) => a.concat(b.slice(1)));
const xf = (pl, s, dx, dy) => pl.map(([x, y]) => [x * s + dx, y * s + dy]);
const PIV = {};

// feathered wing (creature faces right, wing raised up and back), shoulder at the origin
function wingLocal(){
  const zz = [[-0.62, 0.92], [-0.42, 0.66], [-0.72, 0.7], [-0.44, 0.5], [-0.74, 0.47], [-0.42, 0.33], [-0.66, 0.25], [-0.36, 0.17], [-0.54, 0.03], [-0.26, 0.04], [-0.38, -0.1], [-0.1, -0.04]];
  let d = 'M 0 0 C 0.04 0.3 -0.08 0.6 -0.3 0.78 C -0.4 0.86 -0.5 0.9 -0.62 0.92';
  for(let k = 1; k < zz.length; k++){ const a = zz[k - 1], b = zz[k], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[0] - a[0], dy = b[1] - a[1], s2 = k % 2 ? -.15 : .2;
    d += ` Q ${m[0] - dy * s2} ${m[1] + dx * s2} ${b[0]} ${b[1]}`; }
  const outline = P1(d);
  const cov = [P1('M -0.02 0.3 C -0.14 0.34 -0.26 0.4 -0.36 0.48'), P1('M -0.04 0.14 C -0.14 0.18 -0.24 0.22 -0.32 0.26')];
  const quills = [1, 3, 5, 7, 9].map(k => P1(`M ${zz[k][0] * .55} ${zz[k][1] * .6 + .05} L ${zz[k][0] * .92} ${zz[k][1] * .96}`));
  return { outline, cov, quills };
}

// ---------------------------------------------------------------- sphinx
const sphinx = () => {
  const front = thru([[0.96, -0.6], [0.99, -0.53], [0.95, -0.46], [0.72, -0.44], [0.54, -0.4], [0.48, -0.2], [0.45, 0.02]]);
  const back = thru([[0.14, 0.12], [0.0, 0.04], [-0.3, 0.0], [-0.62, -0.04], [-0.88, -0.14], [-0.98, -0.34], [-0.95, -0.6]]);
  const head = P1('M 0.57 0.2 C 0.59 0.24 0.6 0.27 0.6 0.29 C 0.61 0.31 0.6 0.33 0.59 0.34 C 0.62 0.36 0.63 0.38 0.6 0.41 C 0.58 0.44 0.56 0.47 0.54 0.5 ' +
    'C 0.55 0.54 0.52 0.62 0.44 0.66 C 0.34 0.7 0.2 0.66 0.15 0.56 C 0.1 0.46 0.06 0.3 0.12 0.14 C 0.22 0.08 0.34 0.04 0.44 0.02 C 0.44 0.12 0.44 0.22 0.45 0.28 C 0.5 0.26 0.54 0.22 0.57 0.2 Z');
  const beard = P1('M 0.56 0.2 L 0.57 0.07 L 0.52 0.07 L 0.52 0.19');
  const band = P1('M 0.54 0.51 C 0.44 0.53 0.3 0.52 0.17 0.48');
  const stripes = [0.24, 0.3, 0.36, 0.42].map((x, i) => P1(`M ${x + .02} ${0.6 - i * .01} C ${x - .02} ${0.4} ${x - .04} ${0.24} ${x - .02} ${0.08 + i * .015}`));
  const eye = P1('M 0.47 0.42 C 0.49 0.44 0.52 0.44 0.54 0.42 C 0.52 0.41 0.49 0.41 0.47 0.42 L 0.43 0.41');
  const uraeus = P1('M 0.53 0.53 C 0.57 0.55 0.55 0.6 0.58 0.63');
  const haunch = thru([[-0.42, -0.6], [-0.46, -0.42], [-0.62, -0.3], [-0.8, -0.36], [-0.84, -0.5], [-0.76, -0.6]]);
  const elbow = thru([[0.42, -0.14], [0.3, -0.3], [0.36, -0.44]]);
  const toes = [0.82, 0.88, 0.94].map(x => P1(`M ${x} -0.6 C ${x - .01} -0.56 ${x - .03} -0.53 ${x - .05} -0.52`));
  const tailS = P1('M -0.96 -0.5 C -0.86 -0.58 -0.66 -0.56 -0.52 -0.5'), tail = tailS.concat(curlEnd(tailS, .03, 1.1, 1).slice(1));
  const ground = P1('M -1.05 -0.6 L 1.05 -0.6');
  const pyr = P1('M -0.95 0.0 L -0.55 0.62 L -0.15 0.0'), pyrIn = P1('M -0.55 0.62 L -0.45 0.0');
  const sun = circle(0.0, 0.8, .1), rays = [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k * TAU / 8; return P1(`M ${Math.cos(a) * .15} ${0.8 + Math.sin(a) * .15} L ${Math.cos(a) * .21} ${0.8 + Math.sin(a) * .21}`); });
  const headPoly = head, bodyPoly = J(back, P1('M -0.95 -0.6 L 0.96 -0.6'), front);
  return [...G('body', T(0, front, back)), ...G('head', T(0, head)), ...G('head', T(1, band, beard, eye)), ...G('eye', T(2, P1('M 0.505 0.425 L 0.51 0.425'))), ...G('uraeus', T(2, uraeus)),
    ...G('body', T(1, haunch, elbow)), ...G('tail', T(1, tail)), ...T(1, ground), ...G('head', T(2, ...clipAll(stripes, []))), ...G('body', T(2, ...toes)),
    ...G('pyramid', T(2, ...clip(pyr, [bodyPoly]), ...clip(pyrIn, [bodyPoly]))), ...G('sun', T(2, sun)), ...G('rays', T(2, ...rays))];
};

// ---------------------------------------------------------------- medusa
const medusa = () => {
  const face = sym(P1('M 0 0.42 C 0.2 0.42 0.34 0.32 0.36 0.1 C 0.38 -0.12 0.3 -0.3 0.18 -0.42 C 0.12 -0.48 0.06 -0.5 0 -0.5'));
  const eye = P1('M 0.06 0.08 C 0.12 0.15 0.22 0.15 0.29 0.09 C 0.22 0.04 0.12 0.04 0.06 0.08');
  const iris = circle(0.17, 0.09, .035), pup = ellipse(0.17, 0.09, .008, .03);
  const brow = P1('M 0.04 0.17 C 0.12 0.21 0.22 0.24 0.31 0.2');
  const nose = symOpen(P1('M 0 -0.19 C 0.03 -0.19 0.06 -0.17 0.05 -0.13 C 0.04 -0.06 0.03 0.0 0.02 0.04'));
  const lipU = symOpen(P1('M 0 -0.27 C 0.04 -0.25 0.08 -0.27 0.13 -0.29')), lipL = symOpen(P1('M 0 -0.34 C 0.06 -0.34 0.1 -0.32 0.13 -0.29'));
  const neck = both(P1('M 0.14 -0.44 C 0.14 -0.56 0.15 -0.66 0.2 -0.76')), shoulder = both(P1('M 0.2 -0.76 C 0.36 -0.8 0.6 -0.84 0.82 -0.96'));
  const snakes = []; const N = 9;
  for(let k = 0; k < N; k++){ const f = k / (N - 1), th = Math.PI * (.12 + .76 * f), side = f < .5 ? -1 : 1;
    const root = [Math.cos(th) * .3, 0.12 + Math.sin(th) * .28], dir = [Math.cos(th), Math.sin(th)], prp = [-dir[1], dir[0]], L = .62 + .12 * Math.sin(f * Math.PI);
    const pts = []; for(let i = 0; i <= 24; i++){ const u = i / 24, w = Math.sin(u * TAU * 1.25 + k * 1.7) * .07 * (.3 + u); pts.push([root[0] + dir[0] * L * u + prp[0] * w, root[1] + dir[1] * L * u + prp[1] * w]); }
    const sp = thru(pts), q = at(sp, 1), e = q.p, hl = .11;
    const tip = [e[0] + q.t[0] * hl, e[1] + q.t[1] * hl];
    const head = leaf(e[0] - q.t[0] * .02, e[1] - q.t[1] * .02, tip[0], tip[1], .045, 0);
    const bodyS = tubeP(trim(sp, 0, .97), u => .03 * (1 - .3 * u));
    const tng = [P1(`M ${tip[0]} ${tip[1]} L ${tip[0] + q.t[0] * .05} ${tip[1] + q.t[1] * .05} L ${tip[0] + q.t[0] * .08 - q.t[1] * .025} ${tip[1] + q.t[1] * .08 + q.t[0] * .025}`), P1(`M ${tip[0] + q.t[0] * .05} ${tip[1] + q.t[1] * .05} L ${tip[0] + q.t[0] * .08 + q.t[1] * .025} ${tip[1] + q.t[1] * .08 - q.t[0] * .025}`)];
    const ey = circle(e[0] + q.t[0] * .05 - q.t[1] * .018, e[1] + q.t[1] * .05 + q.t[0] * .018, .01);
    snakes.push({ k, root, head, bodyS, tng, ey });
  }
  const order = [4, 3, 5, 2, 6, 1, 7, 0, 8], fronts = [face], items = [];
  order.forEach(k => { const s = snakes[k], nm = 'snake' + k;
    items.push(...clip(s.head, fronts).map(p => [0, p, nm]), ...clip(s.bodyS, [...fronts, s.head]).map(p => [1, p, nm]), [2, s.ey, nm], ...s.tng.map(p => [2, p, 'tongue' + k]));
    fronts.push(s.head, s.bodyS); });
  PIV.medusa = snakes.map(s => s.root);
  return [...G('face', T(0, face)), ...items, ...GS('eye', T(1, eye, mir(eye))), ...GS('iris', T(2, iris, mir(iris), pup, mir(pup))), ...GS('brow', T(1, brow, mir(brow))), ...G('face', T(2, nose)), ...G('lips', T(1, lipU, lipL)), ...T(2, ...neck, ...shoulder)];
};

// ---------------------------------------------------------------- minotaur head
const minotaur = () => {
  const head = sym(P1('M 0 0.6 C 0.2 0.6 0.32 0.56 0.36 0.44 C 0.38 0.3 0.34 0.1 0.28 -0.1 C 0.24 -0.3 0.26 -0.5 0.24 -0.62 C 0.22 -0.76 0.12 -0.82 0 -0.82'));
  const hornO = P1('M 0.36 0.5 C 0.6 0.54 0.82 0.6 0.9 0.84 C 0.93 0.94 0.92 1.0 0.88 1.06');
  const hornI = P1('M 0.33 0.4 C 0.58 0.44 0.78 0.5 0.84 0.7 C 0.88 0.84 0.88 0.96 0.88 1.06');
  const rings = [.2, .35, .5, .65].map(t => { const a = pt(hornO, t), b = pt(hornI, t); return P1(`M ${a[0]} ${a[1]} Q ${(a[0] + b[0]) / 2 + .03} ${(a[1] + b[1]) / 2 - .02} ${b[0]} ${b[1]}`); });
  const ear = P1('M 0.35 0.32 C 0.5 0.36 0.64 0.3 0.7 0.2 C 0.6 0.14 0.48 0.14 0.34 0.2');
  const earIn = P1('M 0.4 0.26 C 0.5 0.27 0.58 0.24 0.63 0.2');
  const eye = P1('M 0.09 0.22 C 0.13 0.27 0.2 0.28 0.25 0.25 C 0.2 0.2 0.14 0.19 0.09 0.22');
  const pupil = circle(0.17, 0.235, .02);
  const brow = P1('M 0.03 0.27 C 0.12 0.32 0.2 0.37 0.31 0.37');
  const muzzle = symOpen(P1('M 0 -0.4 C 0.12 -0.4 0.2 -0.45 0.23 -0.54'));
  const nostril = ellipse(0.1, -0.58, .05, .032, .5);
  const mouth = symOpen(P1('M 0 -0.76 C 0.06 -0.76 0.1 -0.75 0.13 -0.73'));
  const ring = arc(0, -0.68, .065, Math.PI * .7, Math.PI * 2.3);
  const tuft = [spiral(0, 0.48, .06, .01, Math.PI / 2, 1.2), spiral(0.12, 0.46, .045, .008, Math.PI / 2, -1.1), spiral(-0.12, 0.46, .045, .008, Math.PI / 2, 1.1)];
  const ridge = symOpen(P1('M 0 0.08 C 0.06 0.08 0.1 0.04 0.12 -0.04'));
  const headPoly = head;
  return [...G('head', T(0, head)), ...GS('horn', T(0, hornO, hornI, mir(hornO), mir(hornI))), ...GS('ear', T(1, ...clip(ear, [head]), ...clip(mir(ear), [head]))), ...GS('eye', T(1, eye, mir(eye))), ...GS('brow', T(1, brow, mir(brow))),
    ...G('head', T(1, muzzle)), ...GS('nostril', T(1, nostril, mir(nostril))), ...G('ring', T(1, ring)), ...GS('horn', T(2, ...rings, ...rings.map(mir))), ...GS('ear', T(2, earIn, mir(earIn))),
    ...GS('eye', T(2, pupil, mir(pupil))), ...G('head', T(2, mouth, ridge)), ...G('tuft', T(2, ...tuft))];
};

// ---------------------------------------------------------------- griffin
const griffin = () => {
  const head = P1('M 0.28 0.5 C 0.27 0.62 0.38 0.7 0.48 0.68 C 0.56 0.67 0.64 0.66 0.7 0.6 C 0.77 0.53 0.78 0.44 0.74 0.38 C 0.73 0.43 0.71 0.47 0.68 0.5 C 0.65 0.52 0.6 0.52 0.56 0.5 C 0.6 0.48 0.63 0.46 0.64 0.44 C 0.57 0.42 0.51 0.42 0.46 0.42');
  const back = thru([[0.28, 0.5], [0.22, 0.36], [0.12, 0.18], [-0.1, 0.08], [-0.4, 0.06], [-0.62, 0.02], [-0.72, -0.1], [-0.74, -0.3], [-0.7, -0.5], [-0.74, -0.7], [-0.72, -0.86], [-0.6, -0.88]]);
  const under = thru([[-0.6, -0.88], [-0.6, -0.7], [-0.56, -0.5], [-0.5, -0.36], [-0.3, -0.3], [0.0, -0.28], [0.14, -0.32], [0.17, -0.5], [0.16, -0.7], [0.18, -0.86]]);
  const foot = P1('M 0.18 -0.86 C 0.22 -0.9 0.28 -0.9 0.32 -0.88 M 0.24 -0.88 L 0.34 -0.92');
  const legB = thru([[0.3, -0.87], [0.28, -0.6], [0.3, -0.42], [0.36, -0.3]]);
  const chest = thru([[0.36, -0.3], [0.42, -0.1], [0.46, 0.12], [0.48, 0.3], [0.46, 0.42]]);
  const raised = thru([[0.4, -0.18], [0.52, -0.12], [0.64, -0.2]]), raised2 = thru([[0.42, -0.24], [0.54, -0.22], [0.64, -0.2]]);
  const talons = [-0.6, -0.1, 0.4].map(a => P1(`M 0.64 -0.2 Q ${0.64 + Math.cos(a) * .06} ${-0.2 + Math.sin(a) * .06} ${0.64 + Math.cos(a - .8) * .08} ${-0.2 + Math.sin(a - .8) * .08}`));
  const eye = circle(0.5, 0.57, .025), brow = P1('M 0.43 0.62 C 0.5 0.64 0.56 0.63 0.6 0.59'), cere = P1('M 0.6 0.66 C 0.59 0.6 0.58 0.55 0.56 0.5');
  const W = wingLocal(), S = [0.02, 0.16], ws = 1.0;
  const wing = xf(W.outline, ws, S[0], S[1]), wingF = xf(W.outline, ws * .82, S[0] - .14, S[1] + .1);
  const wingDet = [...W.cov, ...W.quills].map(p => xf(p, ws, S[0], S[1]));
  const tailS = P1('M -0.7 -0.02 C -0.86 0.0 -0.94 0.14 -0.9 0.3'), tail = tailS.concat(curlEnd(tailS, .04, 1.0, -1).slice(1));
  const tuftT = leaf(-0.9, 0.3, -0.86, 0.44, .04);
  const neckF = [0, 1, 2, 3].map(i => P1(`M ${0.3 + i * .03} ${0.38 - i * .1} Q ${0.36 + i * .03} ${0.32 - i * .1} ${0.4 + i * .02} ${0.36 - i * .1}`));
  const hip = thru([[-0.5, -0.36], [-0.44, -0.2], [-0.52, -0.06], [-0.64, -0.1]]);
  const bodyPoly = J(back, under, P1('M 0.18 -0.86 L 0.3 -0.87'), legB, chest, P1('M 0.46 0.42 L 0.28 0.5'));
  const front = [bodyPoly, head.concat([head[0]])];
  return [...G('head', T(0, head)), ...G('body', T(0, back, under, legB, chest)), ...G('wing', T(0, ...clip(wing, front))), ...G('wingFar', T(1, ...clip(wingF, [...front, wing]))),
    ...G('talon', T(1, raised, raised2, ...talons)), ...G('body', T(1, foot)), ...G('tail', T(1, tail, tuftT)), ...G('eye', T(1, eye)), ...G('head', T(2, brow, cere)), ...G('wing', T(2, ...clipAll(wingDet, front))), ...G('body', T(2, ...neckF, hip))];
};

// ---------------------------------------------------------------- pegasus
const pegasus = () => {
  const headN = thru([[0.3, 0.7], [0.42, 0.64], [0.52, 0.56], [0.62, 0.46], [0.69, 0.37], [0.68, 0.31], [0.6, 0.3], [0.52, 0.33], [0.42, 0.4], [0.36, 0.34], [0.38, 0.14], [0.36, -0.06], [0.3, -0.2]]);
  const ear = P1('M 0.3 0.7 L 0.29 0.84 L 0.37 0.69');
  const back = thru([[0.3, 0.7], [0.22, 0.5], [0.12, 0.26], [0.0, 0.14], [-0.3, 0.1], [-0.56, 0.1], [-0.68, 0.0], [-0.7, -0.2], [-0.62, -0.36]]);
  const belly = thru([[0.3, -0.2], [0.1, -0.3], [-0.2, -0.32], [-0.46, -0.3]]);
  const leg = (pts, w = .03) => { const sp = thru(pts); return [offset(sp, w), offset(sp, -w), (() => { const e = sp[sp.length - 1]; return P1(`M ${e[0] - .05} ${e[1] - .01} L ${e[0] + .05} ${e[1] - .01}`); })()]; };
  const legFR = leg([[0.28, -0.24], [0.4, -0.36], [0.52, -0.3], [0.56, -0.44]]);
  const legFL = leg([[0.18, -0.28], [0.16, -0.56], [0.14, -0.86]]);
  const legHR = leg([[-0.62, -0.36], [-0.56, -0.58], [-0.66, -0.86]]);
  const legHL = leg([[-0.46, -0.3], [-0.4, -0.56], [-0.42, -0.86]]);
  const eye = P1('M 0.5 0.5 C 0.52 0.52 0.55 0.52 0.57 0.5 C 0.55 0.49 0.52 0.49 0.5 0.5'), nostril = arc(0.65, 0.36, .02, 1.2, 4.2);
  const mane = [0, 1, 2, 3, 4].map(i => { const r = [0.28 - i * .05, 0.66 - i * .11]; const s0 = P1(`M ${r[0]} ${r[1]} C ${r[0] - .1} ${r[1] + .02} ${r[0] - .16} ${r[1] - .06} ${r[0] - .22} ${r[1] - .02}`); return s0.concat(curlEnd(s0, .025, 1.0, 1).slice(1)); });
  const tail = [0, 1, 2].map(i => { const s0 = P1(`M -0.68 ${0.0 - i * .03} C -0.84 ${0.04 - i * .06} -0.9 ${-0.2 - i * .1} -0.86 ${-0.46 - i * .1}`); return s0.concat(curlEnd(s0, .03, 1.0, i % 2 ? 1 : -1).slice(1)); });
  const W = wingLocal(), S = [0.0, 0.18];
  const wing = xf(W.outline, 1.05, S[0], S[1]), wingF = xf(W.outline, .85, S[0] - .14, S[1] + .1);
  const wingDet = [...W.cov, ...W.quills].map(p => xf(p, 1.05, S[0], S[1]));
  const bodyPoly = J(headN, belly, P1('M -0.46 -0.3 L -0.62 -0.36'), rev(back));
  const front = [bodyPoly];
  const stars = [sparkle(0.75, 0.8, .05), sparkle(0.82, -0.1, .04), circle(-0.9, 0.6, .012)];
  return [...G('head', T(0, headN, ear)), ...G('body', T(0, back, belly)), ...G('wing', T(0, ...clip(wing, front))), ...G('wingFar', T(1, ...clip(wingF, [...front, wing]))),
    ...G('legFR', T(1, ...legFR)), ...G('legFL', T(1, ...clipAll(legFL, [bodyPoly]))), ...G('legHR', T(1, ...clipAll(legHR, [bodyPoly]))), ...G('legHL', T(1, ...clipAll(legHL, [bodyPoly]))),
    ...G('eye', T(2, eye)), ...G('head', T(2, nostril)), ...G('mane', T(1, ...clipAll(mane, [wing]))), ...G('tail', T(1, ...tail)), ...G('wing', T(2, ...clipAll(wingDet, front))), ...G('stars', T(2, ...stars))];
};

// ---------------------------------------------------------------- kraken rising
const kraken = () => {
  const mantle = sym(P1('M 0 0.68 C 0.2 0.68 0.38 0.54 0.38 0.2 C 0.38 0.0 0.34 -0.3 0.32 -0.6 L 0 -0.6'));
  const eyes = [ellipse(0.17, -0.12, .08, .065), ellipse(-0.17, -0.12, .08, .065)], pup = [ellipse(0.17, -0.12, .055, .012), ellipse(-0.17, -0.12, .055, .012)];
  const lid = both(P1('M 0.08 -0.04 C 0.14 0.0 0.22 0.0 0.27 -0.05'));
  const spots = [circle(0.0, 0.44, .03), circle(0.14, 0.3, .022), circle(-0.12, 0.26, .02), circle(-0.04, 0.12, .016)];
  const tSpec = [['M 0.52 -0.42 C 0.62 -0.1 0.74 0.2 0.7 0.5', .07, .1, 1], ['M 0.74 -0.42 C 0.88 -0.24 0.98 -0.04 0.96 0.2', .06, .08, 1], ['M 0.32 -0.42 C 0.46 -0.1 0.5 0.4 0.42 0.8', .065, .1, -1]];
  const tents = [], suck = [];
  tSpec.forEach(([d, w, cr, dir], j) => [1, -1].forEach(s => {
    let s0 = P1(d); if(s < 0) s0 = mir(s0);
    const c = curlEnd(s0, cr * 1.5, .85, s > 0 ? dir : -dir), sp = s0.concat(c.slice(1));
    const shape = tube(sp, w * .8, .022)[0], nm = 'tent' + j + (s > 0 ? 'R' : 'L');
    tents.push({ shape, nm });
    for(let k = 0; k < 2; k++){ const q = at(sp, .3 + k * .2), off = w * (1 - (.3 + k * .2)) * .5, sd = s > 0 ? dir : -dir;
      suck.push([circle(q.p[0] + q.t[1] * sd * off, q.p[1] - q.t[0] * sd * off, .02 * (1 - k * .15)), nm]); }
  }));
  const waveLine = (y, ph, amp) => { const pts = []; for(let i = 0; i <= 40; i++){ const x = -1.0 + i / 40 * 2; pts.push([x, y + Math.sin(x * 7 + ph) * amp]); } return thru(pts); };
  const sea = waveLine(-0.42, 0, .035);
  const curls = [-0.8, -0.3, 0.3, 0.8].map((x, i) => { const s0 = P1(`M ${x - .12} -0.44 C ${x - .06} -0.36 ${x + .04} -0.34 ${x + .08} -0.38`); return s0.concat(curlEnd(s0, .04, 1.1, -1).slice(1)); });
  const deep = [trim(waveLine(-0.62, 1.5, .02), .15, .85)];
  const seaPoly = sea.concat([[1.0, -1.2], [-1.0, -1.2]], [sea[0]]);
  const tentOrder = ['tent2R', 'tent2L', 'tent0R', 'tent0L', 'tent1R', 'tent1L'];
  const front = [seaPoly, mantle]; const items = [];
  tentOrder.forEach(nm => { const t = tents.find(x => x.nm === nm); items.push(...clip(t.shape, front).map(p => [0, p, nm])); front.push(t.shape); });
  if(false) suck.forEach(([c, nm]) => items.push(...clip(c, [seaPoly, mantle]).filter(p => p.length > 6).map(p => [2, p, nm])));
  const ship = [P1('M -0.62 0.62 L -0.4 0.62 L -0.44 0.56 L -0.6 0.56 Z'), P1('M -0.51 0.62 L -0.51 0.84'), P1('M -0.51 0.82 L -0.42 0.66 L -0.51 0.66')].map(p => p.map(([x, y]) => [x + .51, y + .32]));
  return [...G('mantle', T(0, ...clip(mantle, [seaPoly]))), ...items, ...G('sea', T(1, sea)), ...GS('eye', T(1, ...eyes)), ...GS('lid', T(1, ...lid)), ...GS('eye', T(2, ...pup)), ...G('mantle', T(2, ...spots)),
    ...G('curls', T(2, ...curls.slice(1, 3))),  ...G('ship', T(2, ...ship))];
};

const tails = (pfx, names, pivots, amp, rate) => names.map((n, i) => ({ name: n, pivot: pivots[i], anim: [A('wave', amp, rate, i % 2 ? 'mid' : 'time', i * .13, null, { k: 1 })] }));
export default [
  { name: 'sphinx', tags: ['mythic', 'creature', 'symbol'], build: sphinx, rig: { parts: [
    { name: 'body', pivot: [-0.2, -0.6], anim: [A('pulse', .025, 'bar', 'bass', 0, [0, 1])] },
    { name: 'head', pivot: [0.3, 0.1], anim: [A('sway', .03, '2bar', 'time')] },
    { name: 'eye', parent: 'head', pivot: [0.505, 0.425], anim: [A('flicker', 1, 'half', 'hat'), A('emit', .12, 'bar', 'drop', 0, [1, .3])] },
    { name: 'uraeus', parent: 'head', pivot: [0.53, 0.53], anim: [A('wave', .015, 'beat', 'hat')] },
    { name: 'tail', pivot: [-0.96, -0.5], anim: [A('wave', .04, 'bar', 'mid', 0, null, { k: .8 })] },
    { name: 'sun', pivot: [0, 0.8], anim: [A('pulse', .12, 'beat', 'kick')] },
    { name: 'rays', pivot: [0, 0.8], anim: [A('spin', 6.28, '2bar'), A('pulse', .15, 'beat', 'kick')] },
    { name: 'pyramid', pivot: [-0.55, 0.0], anim: [A('flicker', 1, 'bar', 'snare')] } ] } },
  { name: 'medusa', tags: ['mythic', 'creature', 'psy'], build: medusa, rig: () => ({ parts: [
    ...[4, 3, 5, 2, 6, 1, 7, 0, 8].map(k => ({ name: 'snake' + k, pivot: PIV.medusa[k], anim: [A('wave', .06, k % 3 === 0 ? 'bar' : 'half', k % 2 ? 'mid' : 'time', k * .11, null, { k: 1.2 })] })),
    ...[4, 3, 5, 2, 6, 1, 7, 0, 8].map(k => ({ name: 'tongue' + k, parent: 'snake' + k, pivot: PIV.medusa[k], anim: [A('flicker', 1, 'half', 'hat', k * .1)] })),
    { name: 'eyeR', pivot: [0.17, 0.09], anim: [A('pulse', .12, 'beat', 'kick', 0, [0, 1])] }, { name: 'eyeL', pivot: [-0.17, 0.09], anim: [A('pulse', .12, 'beat', 'kick', 0, [0, 1])] },
    { name: 'irisR', parent: 'eyeR', pivot: [0.17, 0.09], anim: [A('pulse', .4, 'beat', 'drop')] }, { name: 'irisL', parent: 'eyeL', pivot: [-0.17, 0.09], anim: [A('pulse', .4, 'beat', 'drop')] },
    { name: 'browR', pivot: [0.17, 0.2], anim: [A('bob', -.02, 'beat', 'snare', 0, [0, 1])] }, { name: 'browL', pivot: [-0.17, 0.2], anim: [A('bob', -.02, 'beat', 'snare', 0, [0, 1])] },
    { name: 'lips', pivot: [0, -0.3], anim: [A('pulse', .1, 'beat', 'bass', 0, [0, 1])] } ] }) },
  { name: 'minotaur', tags: ['mythic', 'creature'], build: minotaur, rig: { parts: [
    { name: 'head', pivot: [0, -0.3], anim: [A('bob', .025, 'beat', 'kick', 0, [0, -1]), A('sway', .03, '2bar', 'time')] },
    { name: 'hornR', parent: 'head', pivot: [0.34, 0.45], anim: [A('pulse', .03, 'beat', 'kick')] }, { name: 'hornL', parent: 'head', pivot: [-0.34, 0.45], anim: [A('pulse', .03, 'beat', 'kick')] },
    { name: 'earR', parent: 'head', pivot: [0.35, 0.26], anim: [A('sway', .2, 'half', 'hat')] }, { name: 'earL', mirror: 'earR', parent: 'head', pivot: [-0.35, 0.26] },
    { name: 'eyeR', parent: 'head', pivot: [0.17, 0.235], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', parent: 'head', pivot: [-0.17, 0.235], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'browR', parent: 'head', pivot: [0.03, 0.27], anim: [A('sway', -.08, 'beat', 'snare')] }, { name: 'browL', mirror: 'browR', parent: 'head', pivot: [-0.03, 0.27] },
    { name: 'nostrilR', parent: 'head', pivot: [0.1, -0.58], anim: [A('pulse', .35, 'beat', 'kick'), A('emit', .3, 'beat', 'kick', 0, [.5, -1])] },
    { name: 'nostrilL', parent: 'head', pivot: [-0.1, -0.58], anim: [A('pulse', .35, 'beat', 'kick'), A('emit', .3, 'beat', 'kick', 0, [-.5, -1])] },
    { name: 'ring', parent: 'head', pivot: [0, -0.62], anim: [A('sway', .3, 'bar', 'time')] },
    { name: 'tuft', parent: 'head', pivot: [0, 0.46], anim: [A('wave', .02, 'half', 'hat')] } ] } },
  { name: 'griffin', tags: ['mythic', 'creature'], build: griffin, rig: { parts: [
    { name: 'wing', pivot: [0.02, 0.16], anim: [A('flap', .2, 'beat', 'time'), A('pulse', -.12, 'beat', 'time', .75, [0, 1])] },
    { name: 'wingFar', pivot: [-0.12, 0.26], anim: [A('flap', .16, 'beat', 'time', .1)] },
    { name: 'head', pivot: [0.3, 0.42], anim: [A('sway', -.08, 'beat', 'kick'), A('sway', .04, '2bar', 'time')] },
    { name: 'eye', parent: 'head', pivot: [0.5, 0.56], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'talon', pivot: [0.4, -0.2], anim: [A('sway', .25, 'half', 'hat')] },
    { name: 'tail', pivot: [-0.7, -0.02], anim: [A('wave', .06, 'bar', 'mid', 0, null, { k: .8 })] } ] } },
  { name: 'pegasus', tags: ['mythic', 'creature', 'cosmic'], build: pegasus, rig: { parts: [
    { name: 'wing', pivot: [0.0, 0.18], anim: [A('flap', .22, 'beat', 'time'), A('pulse', -.12, 'beat', 'time', .75, [0, 1])] },
    { name: 'wingFar', pivot: [-0.14, 0.28], anim: [A('flap', .18, 'beat', 'time', .1)] },
    { name: 'head', pivot: [0.3, 0.3], anim: [A('sway', .06, 'bar', 'kick')] },
    { name: 'eye', parent: 'head', pivot: [0.535, 0.5], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'mane', parent: 'head', pivot: [0.28, 0.66], anim: [A('wave', .04, 'half', 'mid', 0, null, { k: 1.4 })] },
    { name: 'tail', pivot: [-0.68, 0.0], anim: [A('wave', .07, 'bar', 'time', 0, null, { k: 1 })] },
    { name: 'legFR', pivot: [0.28, -0.24], anim: [A('sway', .3, 'beat', 'kick')] },
    { name: 'legHR', pivot: [-0.62, -0.36], anim: [A('sway', .1, 'beat', 'kick', .5)] },
    { name: 'stars', pivot: [0.8, 0.4], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'kraken', tags: ['mythic', 'creature', 'psy'], build: kraken, opt: { budget: 690 }, rig: { parts: [
    { name: 'mantle', pivot: [0, -0.4], anim: [A('pulse', .04, 'beat', 'kick', 0, [0, 1]), A('bob', .02, '2bar', 'time')] },
    { name: 'eyeR', parent: 'mantle', pivot: [0.17, -0.12], anim: [A('pulse', .15, 'beat', 'drop')] }, { name: 'eyeL', parent: 'mantle', pivot: [-0.17, -0.12], anim: [A('pulse', .15, 'beat', 'drop')] },
    { name: 'lidR', parent: 'mantle', pivot: [0.17, -0.04], anim: [A('bob', -.03, 'beat', 'snare', 0, [0, 1])] }, { name: 'lidL', parent: 'mantle', pivot: [-0.17, -0.04], anim: [A('bob', -.03, 'beat', 'snare', 0, [0, 1])] },
    ...[['tent0R', [0.52, -0.42]], ['tent0L', [-0.52, -0.42]], ['tent1R', [0.74, -0.42]], ['tent1L', [-0.74, -0.42]], ['tent2R', [0.32, -0.42]], ['tent2L', [-0.32, -0.42]]]
      .map(([n, p], i) => ({ name: n, pivot: p, anim: [A('wave', .07, 'bar', i % 2 ? 'mid' : 'time', i * .17, null, { k: .9 }), A('sway', .05, '2bar', 'build', i * .1)] })),
    { name: 'sea', pivot: [-1, -0.42], anim: [A('wave', .025, 'beat', 'bass', 0, [0, 1], { k: 3 })] },
    { name: 'curls', pivot: [0, -0.4], anim: [A('flicker', 1, 'half', 'hat'), A('emit', .3, 'beat', 'kick', 0, [0, 1])] },
    { name: 'ship', pivot: [0, 0.88], anim: [A('sway', .2, 'bar', 'time')] } ] } },
];
