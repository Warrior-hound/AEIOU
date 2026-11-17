// set A, polish pass: howling wolf, nine-tailed fox, sphinx, griffin, pegasus (redrawn, rigged)
import { G, GS, A, layeredEach, tube, tubeP, P1, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, pt, at, clip, clipAll, keep, bumps, TAU } from './lib.mjs';
import { sparkle } from './d3.mjs';
const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);
const J = (...pls) => pls.reduce((a, b) => a.concat(b.slice(1)));
const close = pl => pl.concat([pl[0]]);
const xf = (pl, s, dx, dy, r = 0) => pl.map(([x, y]) => [(x * Math.cos(r) - y * Math.sin(r)) * s + dx, (x * Math.sin(r) + y * Math.cos(r)) * s + dy]);
const PIV = {};

// feathered wing, shoulder at the origin, raised up and back (creature faces +x): one clean silhouette with long primaries,
// rounder secondaries, a covert row and feather separation lines (reads as layered feathers without clutter)
function featherWing(){
  const zz = [[-0.62, 0.9], [-0.46, 0.72], [-0.79, 0.74], [-0.46, 0.6], [-0.84, 0.55], [-0.42, 0.46], [-0.78, 0.36], [-0.36, 0.32], [-0.64, 0.17], [-0.28, 0.19], [-0.5, 0.03], [-0.18, 0.07], [-0.33, -0.07], [-0.05, -0.02]];
  let d = 'M 0 0 C 0.02 0.28 -0.1 0.54 -0.3 0.72 C -0.4 0.8 -0.5 0.86 -0.62 0.9';
  for(let k = 1; k < zz.length; k++){ const a = zz[k - 1], b = zz[k], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[0] - a[0], dy = b[1] - a[1], s2 = k % 2 ? -.12 : .18;
    d += ` Q ${m[0] - dy * s2} ${m[1] + dx * s2} ${b[0]} ${b[1]}`; }
  const outline = P1(d);
  const covRow = bumps([[-0.54, 0.76], [-0.44, 0.6], [-0.34, 0.44], [-0.24, 0.28], [-0.14, 0.12], [-0.06, 0.02]], 8, .02, 1);
  const covRow2 = bumps([[-0.3, 0.7], [-0.2, 0.52], [-0.1, 0.32], [-0.03, 0.14]], 5, .012, 1);
  const seps = [1, 3, 5, 7, 9, 11].map(k => { const n = zz[k]; return P1(`M ${n[0]} ${n[1]} L ${n[0] + .16} ${n[1] + .09}`); });
  return { outline, covRow, covRow2, seps, poly: close(outline) };
}
// place a wing: tiered pieces + its polygon (what it hides); `front` = shapes in front of it; farOnly = just the silhouette peeking out
function placeWing(W, sc, dx, dy, r, front, farOnly){
  const X = pl => xf(pl, sc, dx, dy, r), poly = X(W.poly);
  if(farOnly) return { t0: [], t1: clip(X(W.outline), front), t2: [], polys: [poly] };
  return { t0: clip(X(W.outline), front), t1: clip(X(W.covRow), front), t2: [...W.seps.flatMap(p => keep(X(p), poly).flatMap(q => clip(q, front)))], polys: [poly] };
}

// ---------------------------------------------------------------- howling wolf (sitting, snout raised)
const wolf = () => {
  // head / jaw / ear / body are separate strokes so they can move; together they close one silhouette
  const headS = thru([[0.424, 0.712], [0.47, 0.83], [0.506, 0.938]]).concat(P1('M 0.506 0.938 C 0.5 0.965 0.485 0.978 0.472 0.976').slice(1))
    .concat(thru([[0.472, 0.976], [0.38, 0.87], [0.3, 0.77], [0.22, 0.72], [0.14, 0.7]]).slice(1));
  const ear = P1('M 0.14 0.7 C 0.08 0.74 0.02 0.77 -0.04 0.78 C -0.02 0.7 0.0 0.65 0.04 0.6');
  const jawS = P1('M 0.47 0.64 C 0.5 0.72 0.54 0.8 0.562 0.846 C 0.57 0.866 0.545 0.885 0.522 0.876 C 0.49 0.82 0.45 0.76 0.424 0.712');
  const HX = pl => pl.map(([x, y]) => [0.2 + (x - 0.24) * 1.45, 0.42 + (y - 0.6) * 1.45]);
  const headS2 = HX(headS), ear2 = HX(ear), jaw2 = HX(jawS);
  const nape = ear2[ear2.length - 1], thr = jaw2[0];
  const ruff = bumps([nape, [nape[0] - 0.06, nape[1] - 0.1], [-0.1, 0.18], [-0.16, 0.08]], 3, .014, 1);
  const back = thru([[-0.16, 0.08], [-0.3, -0.06], [-0.44, -0.2], [-0.56, -0.4], [-0.6, -0.6], [-0.56, -0.78], [-0.48, -0.86]]);
  const ground = P1('M -0.48 -0.86 L 0.26 -0.86');
  const legF = thru([[0.26, -0.86], [0.23, -0.62], [0.21, -0.4], [0.22, -0.26]]);
  const chest = bumps([[0.22, -0.26], [0.28, -0.1], [0.34, 0.06], [0.38, 0.2], thr], 4, .014, -1);
  const bodyS = J(ruff, back, ground, legF, chest);
  const sil = close(J(headS2, ear2, bodyS, jaw2));
  const tailS = thru([[-0.5, -0.74], [-0.66, -0.8], [-0.82, -0.8], [-0.96, -0.72]]);
  const tail = tubeP(tailS, f => .075 * Math.pow(Math.sin(Math.PI * Math.min(1, .15 + f * .85)), .6) + .004);
  const tailFur = [P1('M -0.66 -0.76 L -0.72 -0.78'), P1('M -0.78 -0.75 L -0.84 -0.77')];
  const haunch = thru([[-0.2, -0.86], [-0.17, -0.66], [-0.24, -0.46], [-0.4, -0.38]]);
  const legB = thru([[0.04, -0.86], [0.07, -0.62], [0.09, -0.42]]);
  const paws = [P1('M 0.14 -0.86 C 0.15 -0.83 0.17 -0.82 0.19 -0.83'), P1('M -0.34 -0.86 C -0.33 -0.83 -0.31 -0.82 -0.29 -0.83')];
  const eye = HX(P1('M 0.24 0.66 C 0.27 0.69 0.31 0.7 0.34 0.69'));
  const nose = HX(P1('M 0.47 0.955 C 0.48 0.94 0.49 0.935 0.5 0.94'));
  const fur = [P1('M -0.1 0.02 C -0.16 -0.08 -0.22 -0.14 -0.28 -0.2'), P1('M 0.14 0.04 C 0.12 -0.06 0.12 -0.14 0.14 -0.22')];
  const rock = P1('M -1.0 -0.86 L 0.36 -0.86 C 0.46 -0.86 0.54 -0.9 0.6 -1.0');
  const rockD = [P1('M -0.8 -0.86 C -0.74 -0.94 -0.6 -0.96 -0.5 -0.92'), P1('M 0.1 -0.92 C 0.2 -0.95 0.3 -0.96 0.4 -0.95')];
  const moon = circle(-0.5, 0.6, .34), craters = [circle(-0.6, 0.7, .06), circle(-0.42, 0.48, .04), circle(-0.56, 0.42, .025)];
  const stars = [sparkle(0.74, 0.34, .06), sparkle(0.86, 0.7, .04), sparkle(0.12, 0.98, .045), sparkle(0.66, -0.2, .035)];
  return [...G('head', T(0, headS2)), ...G('jaw', T(0, jaw2)), ...G('ear', T(0, ear2)), ...G('body', T(0, bodyS)), ...G('tail', T(0, ...clip(tail, [sil]))),
    ...G('moon', T(1, ...clip(moon, [sil]))), ...T(1, rock), ...G('body', T(1, haunch, legB)), ...G('head', T(1, eye)),
    ...G('moon', T(2, ...clipAll(craters, [sil]))), ...G('head', T(2, nose)), ...G('fur', T(2, ...fur)), ...G('body', T(2, ...paws)), ...T(2, ...rockD), ...G('stars', T(2, ...stars)), ...G('tail', T(2, ...tailFur))];
};

// ---------------------------------------------------------------- nine-tailed fox spirit
const fox = () => {
  const face = sym(P1('M 0 0.46 C 0.14 0.46 0.3 0.48 0.37 0.43 C 0.45 0.35 0.5 0.26 0.49 0.15 C 0.38 0.11 0.26 0.03 0.14 -0.07 C 0.08 -0.12 0.04 -0.14 0 -0.14'));
  const earR = P1('M 0.13 0.47 L 0.31 0.88 C 0.36 0.72 0.38 0.58 0.37 0.43'), earL = mir(earR);
  const earInR = P1('M 0.2 0.52 L 0.3 0.76 C 0.32 0.66 0.33 0.58 0.32 0.5'), earInL = mir(earInR);
  const body = symOpen(P1('M 0 -0.92 C 0.26 -0.92 0.38 -0.8 0.38 -0.56 C 0.38 -0.3 0.3 -0.1 0.18 -0.04'));
  const bodyPoly = close(body);
  const headPoly = close(J(face.slice(0, -1), [face[0]]));
  const N = 9, base = [0, -0.5], tails = [];
  for(let k = 0; k < N; k++){ const a = Math.PI * (-0.07 + 1.14 * k / (N - 1)), L = 1.3, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
    const P = (u, v) => [base[0] + d[0] * u * L + n[0] * v, base[1] + d[1] * u * L + n[1] * v];
    const sd = k < 4 ? 1 : (k > 4 ? -1 : 0), sp = thru([P(0, 0), P(.35, -.05 * sd), P(.7, .04 * sd), P(.92, .16 * sd), P(1.0, .26 * sd)]);
    const shape = tubeP(sp, f => .1 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, f), 1.6)), .7) + .003);
    const tq = at(sp, .82), w = .1;
    const tip = P1(`M ${tq.p[0] - tq.t[1] * w} ${tq.p[1] + tq.t[0] * w} Q ${tq.p[0] + tq.t[0] * .05} ${tq.p[1] + tq.t[1] * .05} ${tq.p[0] + tq.t[1] * w} ${tq.p[1] - tq.t[0] * w}`);
    const vein = trim(sp, .35, .72);
    tails.push({ shape, tip, vein });
  }
  const order = [4, 3, 5, 2, 6, 1, 7, 0, 8], front = [headPoly, bodyPoly, earR.concat([earR[0]]), earL.concat([earL[0]])], items = [];
  order.forEach(k => { const t = tails[k], nm = 'tail' + k; items.push(...clip(t.shape, front).map(p => [0, p, nm]), ...clip(t.tip, front).map(p => [2, p, nm])); front.push(t.shape); });
  const eyes = both(P1('M 0.07 0.27 C 0.11 0.32 0.18 0.33 0.24 0.3 C 0.19 0.25 0.12 0.24 0.07 0.27'));
  const pup = both(circle(0.16, 0.29, .014));
  const nose = P1('M -0.045 -0.08 C -0.02 -0.06 0.02 -0.06 0.045 -0.08 C 0.03 -0.12 0.01 -0.135 0 -0.135 C -0.01 -0.135 -0.03 -0.12 -0.045 -0.08 Z');
  const marks = both(P1('M 0.06 0.22 C 0.08 0.12 0.07 0.02 0.04 -0.05'));
  const mouth = symOpen(P1('M 0 -0.14 C 0.02 -0.17 0.05 -0.18 0.08 -0.16'));
  const ruff = bumps([[-0.16, -0.12], [-0.08, -0.2], [0, -0.22], [0.08, -0.2], [0.16, -0.12]], 4, .02, 1);
  const legs = both(P1('M 0.1 -0.92 C 0.12 -0.66 0.12 -0.46 0.1 -0.3'));
  const mark = sparkle(0, 0.38, .045);
  return [...G('face', T(0, face)), ...G('earR', T(0, earR)), ...G('earL', T(0, earL)), ...G('body', T(0, body)), ...items,
    ...GS('eye', T(1, ...eyes)), ...G('nose', T(1, nose)), ...G('earR', T(2, earInR)), ...G('earL', T(2, earInL)), ...GS('eye', T(2, ...pup)), ...G('face', T(2, ...marks, mouth)),
    ...G('ruff', T(2, ruff)), ...G('body', T(2, ...legs)), ...G('mark', T(2, mark))];
};

// ---------------------------------------------------------------- sphinx (Giza profile, nemes, paws forward)
const sphinx = () => {
  const nemes = P1('M 0.53 0.55 C 0.52 0.62 0.46 0.69 0.36 0.7 C 0.26 0.7 0.18 0.64 0.15 0.52 C 0.12 0.4 0.08 0.24 0.03 0.12 L 0.3 0.12 C 0.34 0.2 0.38 0.3 0.4 0.4 C 0.44 0.46 0.5 0.5 0.53 0.55 Z');
  const lappet = P1('M 0.39 0.4 L 0.41 0.02 L 0.49 0.02 L 0.47 0.36');
  const face = P1('M 0.53 0.53 C 0.545 0.5 0.555 0.46 0.56 0.44 C 0.58 0.4 0.6 0.37 0.605 0.35 C 0.6 0.34 0.585 0.335 0.578 0.33 C 0.582 0.32 0.582 0.305 0.576 0.298 C 0.58 0.29 0.578 0.275 0.57 0.268 C 0.566 0.25 0.56 0.24 0.552 0.234 C 0.53 0.228 0.5 0.24 0.47 0.27');
  const beard = P1('M 0.548 0.234 L 0.556 0.1 C 0.545 0.085 0.52 0.085 0.51 0.1 L 0.51 0.226');
  const beardX = [0.2, 0.16, 0.12].map(y => P1(`M 0.511 ${y} L 0.553 ${y}`));
  const band = P1('M 0.53 0.55 C 0.5 0.53 0.46 0.5 0.42 0.47');
  const eye = P1('M 0.49 0.44 C 0.51 0.455 0.53 0.455 0.545 0.44 C 0.53 0.432 0.51 0.432 0.49 0.44 L 0.46 0.435');
  const brow = P1('M 0.485 0.47 C 0.51 0.48 0.535 0.478 0.55 0.468');
  const uraeus = P1('M 0.525 0.56 C 0.55 0.58 0.53 0.62 0.555 0.645');
  const nemesPoly = nemes;
  const stripes = [];
  for(let i = 0; i < 9; i++){ const y = 0.66 - i * .062; stripes.push(...keep(P1(`M 0.6 ${y + .05} C 0.4 ${y} 0.25 ${y - .02} 0.0 ${y - .1}`), nemesPoly)); }
  const lapPoly = close(P1('M 0.39 0.4 L 0.41 0.02 L 0.49 0.02 L 0.47 0.36'));
  const lapStripes = [0.32, 0.25, 0.18, 0.11].map(y => keep(P1(`M 0.36 ${y} L 0.52 ${y + .01}`), lapPoly)).flat();
  const back = thru([[0.08, 0.14], [-0.1, 0.06], [-0.34, 0.02], [-0.6, -0.02], [-0.82, -0.1], [-0.93, -0.26], [-0.94, -0.46], [-0.88, -0.6]]);
  const front = thru([[0.43, 0.02], [0.44, -0.16], [0.47, -0.32], [0.62, -0.36], [0.82, -0.4], [0.92, -0.42]]).concat(P1('M 0.92 -0.42 C 0.98 -0.43 1.0 -0.5 0.99 -0.55 C 0.985 -0.58 0.97 -0.6 0.95 -0.6').slice(1));
  const ground = P1('M -1.05 -0.6 L 1.08 -0.6');
  const elbow = thru([[0.28, -0.6], [0.3, -0.46], [0.4, -0.38]]);
  const toes = [0.86, 0.91, 0.955].map(x => P1(`M ${x} -0.6 C ${x - .005} -0.56 ${x - .02} -0.53 ${x - .04} -0.51`));
  const haunch = thru([[-0.32, -0.6], [-0.36, -0.44], [-0.5, -0.32], [-0.68, -0.32], [-0.78, -0.44], [-0.76, -0.58]]);
  const hindPaw = P1('M -0.32 -0.53 C -0.26 -0.52 -0.18 -0.52 -0.15 -0.55 C -0.14 -0.58 -0.15 -0.6 -0.17 -0.6');
  const tailS = P1('M -0.8 -0.58 C -0.66 -0.62 -0.5 -0.62 -0.4 -0.58'), tail = tailS.concat(curlEnd(tailS, .035, 1.0, 1).slice(1));
  const pyr = [P1('M -1.0 -0.04 L -0.62 0.56 L -0.24 -0.02'), P1('M -0.62 0.56 L -0.52 -0.02'), P1('M -0.2 0.0 L 0.0 0.3 L 0.12 0.14')];
  const sun = circle(0.12, 0.84, .09), rays = [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k * TAU / 8 + .2; return P1(`M ${0.12 + Math.cos(a) * .14} ${0.84 + Math.sin(a) * .14} L ${0.12 + Math.cos(a) * .2} ${0.84 + Math.sin(a) * .2}`); });
  const sil = close(J(back, P1('M -0.88 -0.6 L 0.95 -0.6'), rev(front)));
  const headAll = [nemesPoly, lapPoly];
  return [...G('head', T(0, nemes, face)), ...G('lappet', T(0, lappet)), ...G('body', T(0, ...clip(back, headAll), front)), ...T(1, ground), ...G('head', T(1, band, beard)), ...G('eye', T(1, eye)),
    ...G('body', T(1, elbow, haunch, hindPaw)), ...G('head', T(2, ...clipAll(stripes, []), brow, ...beardX)), ...G('lappet', T(2, ...lapStripes)), ...G('uraeus', T(2, uraeus)),
    ...G('body', T(2, ...toes)), ...G('pyramids', T(2, ...clipAll(pyr, [sil, ...headAll]))), ...G('sun', T(2, sun)), ...G('rays', T(2, ...rays))];
};

// ---------------------------------------------------------------- griffin
const griffin = () => {
  const head = P1('M 0.3 0.6 C 0.31 0.7 0.38 0.75 0.46 0.75 C 0.53 0.75 0.58 0.73 0.63 0.71 C 0.71 0.68 0.77 0.62 0.78 0.53 C 0.785 0.48 0.77 0.44 0.75 0.42 ' +
    'C 0.745 0.46 0.73 0.5 0.7 0.53 C 0.67 0.55 0.62 0.555 0.57 0.55 C 0.6 0.53 0.63 0.52 0.65 0.5 C 0.6 0.48 0.55 0.48 0.5 0.49');
  const cere = P1('M 0.6 0.72 C 0.585 0.66 0.58 0.6 0.57 0.55');
  const eye = circle(0.48, 0.65, .024), brow = P1('M 0.41 0.69 C 0.46 0.715 0.53 0.71 0.58 0.67');
  const nape = bumps([[0.3, 0.6], [0.26, 0.5], [0.2, 0.4], [0.14, 0.3]], 4, .02, 1);
  const chest = bumps([[0.5, 0.49], [0.5, 0.36], [0.47, 0.22], [0.43, 0.08], [0.37, -0.06]], 6, .02, -1);
  const back = thru([[0.14, 0.3], [0.0, 0.2], [-0.24, 0.14], [-0.5, 0.14], [-0.66, 0.04], [-0.7, -0.14], [-0.66, -0.26]]);
  const belly = thru([[0.3, -0.12], [0.1, -0.24], [-0.16, -0.27], [-0.38, -0.24]]);
  // eagle forelegs (feathered thigh, scaly shank, talons), lion hind legs with paws
  const legFR = tubeP(thru([[0.3, -0.06], [0.44, -0.16], [0.54, -0.12]]), f => .05 * (1 - f * .55) + .004);
  const talon = (x, y, a) => P1(`M ${x} ${y} Q ${x + Math.cos(a) * .07} ${y + Math.sin(a) * .07} ${x + Math.cos(a - .9) * .09} ${y + Math.sin(a - .9) * .09}`);
  const talonsR = [talon(0.55, -0.12, .5), talon(0.555, -0.125, -.1), talon(0.55, -0.13, -.7), talon(0.53, -0.1, 2.0)];
  const legFL = tubeP(thru([[0.2, -0.16], [0.22, -0.5], [0.2, -0.84]]), f => .05 * (1 - f * .5) + .004);
  const footFL = [talon(0.2, -0.86, -.2), talon(0.21, -0.86, 0.15), talon(0.19, -0.86, -2.6)];
  const scalesL = [-0.56, -0.64, -0.72].map(y => P1(`M 0.18 ${y} L 0.225 ${y + .01}`));
  const legHR = tubeP(thru([[-0.54, -0.04], [-0.44, -0.36], [-0.58, -0.6], [-0.55, -0.82]]), f => .1 * (1 - f * .66) + .004);
  const pawHR = P1('M -0.6 -0.84 C -0.6 -0.9 -0.46 -0.91 -0.45 -0.86 C -0.46 -0.82 -0.5 -0.81 -0.53 -0.82');
  const legHL = tubeP(thru([[-0.42, -0.12], [-0.32, -0.38], [-0.46, -0.6], [-0.42, -0.84]]), f => .07 * (1 - f * .55) + .004);
  const pawHL = P1('M -0.47 -0.86 C -0.47 -0.91 -0.34 -0.91 -0.33 -0.87');
  const bodyPoly = close(J(nape, back, P1('M -0.66 -0.26 L -0.38 -0.24'), belly.slice().reverse().reverse(), P1('M -0.38 -0.24 L -0.38 -0.24')));
  const sil = close(J(head, chest, P1('M 0.37 -0.06 L 0.3 -0.12'), rev(belly), P1('M -0.38 -0.24 L -0.66 -0.26'), rev(back), rev(nape)));
  const tailS = thru([[-0.66, 0.04], [-0.82, 0.02], [-0.9, 0.18], [-0.86, 0.36], [-0.78, 0.46]]);
  const tail = tubeP(tailS, f => .022 * (1 - f * .4) + .004);
  const tq = at(tailS, 1), tuft = leaf(tq.p[0] - tq.t[0] * .02, tq.p[1] - tq.t[1] * .02, tq.p[0] + tq.t[0] * .16 + .03, tq.p[1] + tq.t[1] * .16, .045, .2);
  const tuftV = P1(`M ${tq.p[0]} ${tq.p[1]} L ${tq.p[0] + tq.t[0] * .1 + .02} ${tq.p[1] + tq.t[1] * .1}`);
  const W = featherWing();
  const silBig = [sil];
  const near = placeWing(W, 1.2, 0.06, 0.26, 0, []);
  const far = placeWing(W, 1.0, -0.14, 0.36, -.14, [...near.polys], true);
  const chestV = []; [[0.36, 0.38], [0.42, 0.24], [0.36, 0.18], [0.4, 0.08], [0.3, 0.3], [0.32, 0.06]].forEach(([x, y]) => chestV.push(P1(`M ${x - .03} ${y + .02} Q ${x} ${y - .03} ${x + .03} ${y + .02}`)));
  const hip = thru([[-0.42, -0.2], [-0.4, -0.06], [-0.5, 0.02], [-0.62, -0.02]]);
  const nearPolys = near.polys;
  const bodyFront = [...nearPolys];
  const legsBehind = [sil];
  return [...G('head', T(0, head)), ...G('body', T(0, ...clipAll([chest, nape, back, belly], nearPolys))), ...G('wing', T(0, ...near.t0)), ...G('wingFar', T(1, ...clipAll(far.t1, [sil]))),
    ...G('wing', T(1, ...near.t1)), ...G('legFR', T(1, ...clip(legFR, legsBehind), ...talonsR)), ...G('legFL', T(1, ...clip(legFL, legsBehind), ...footFL)), ...G('legHR', T(1, ...clip(legHR, legsBehind), pawHR)), ...G('legHL', T(1, ...clip(legHL, [sil, legHR]), ...clip(pawHL, [legHR]))),
    ...G('tail', T(1, ...clip(tail, [sil, tuft]), tuft)), ...G('head', T(1, cere, brow)), ...G('eye', T(1, eye)), ...G('wing', T(2, ...near.t2)), ...G('chest', T(2, ...chestV)), ...G('body', T(2, ...clipAll([hip], nearPolys), ...scalesL)), ...G('tail', T(2, tuftV))];
};

// ---------------------------------------------------------------- pegasus
const pegasus = () => {
  const crest = thru([[0.06, 0.16], [0.16, 0.34], [0.26, 0.54], [0.35, 0.68]]);
  const ear = P1('M 0.35 0.68 C 0.35 0.74 0.36 0.79 0.38 0.83 C 0.4 0.78 0.42 0.73 0.42 0.68');
  const face = thru([[0.42, 0.68], [0.5, 0.62], [0.58, 0.52], [0.65, 0.43], [0.7, 0.37]]).concat(P1('M 0.7 0.37 C 0.725 0.34 0.72 0.3 0.7 0.29 C 0.68 0.28 0.66 0.285 0.645 0.29 C 0.635 0.3 0.62 0.31 0.6 0.31').slice(1))
    .concat(thru([[0.6, 0.31], [0.52, 0.33], [0.45, 0.38], [0.41, 0.46], [0.39, 0.44]]).slice(1));
  const neckU = thru([[0.39, 0.44], [0.38, 0.3], [0.37, 0.14], [0.35, 0.0], [0.32, -0.1]]);
  const back = thru([[0.06, 0.16], [-0.14, 0.08], [-0.38, 0.09], [-0.58, 0.11], [-0.7, 0.0], [-0.7, -0.14], [-0.64, -0.22]]);
  const belly = thru([[0.24, -0.22], [0.0, -0.28], [-0.26, -0.27], [-0.42, -0.22]]);
  const head = J(ear.slice().reverse().reverse(), face);
  const sil = close(J(rev(back), crest, ear, face, neckU, P1('M 0.32 -0.1 L 0.24 -0.22'), belly, P1('M -0.42 -0.22 L -0.64 -0.22')));
  const leg = (pts, w0, w1) => tubeP(thru(pts), f => w0 + (w1 - w0) * f + .004);
  const hoof = (x, y, a = 0) => P1(`M ${x - .045} ${y + .035} L ${x - .05} ${y} L ${x + .05} ${y} L ${x + .04} ${y + .035}`).map(([px, py]) => [x + (px - x) * Math.cos(a) - (py - y) * Math.sin(a), y + (px - x) * Math.sin(a) + (py - y) * Math.cos(a)]);
  const legFR = leg([[0.28, -0.1], [0.42, -0.2], [0.5, -0.26], [0.46, -0.4], [0.48, -0.48]], .055, .025), hoofFR = hoof(0.485, -0.5, .3);
  const legFL = leg([[0.16, -0.18], [0.18, -0.5], [0.16, -0.72], [0.18, -0.86]], .055, .026), hoofFL = hoof(0.18, -0.9);
  const legHR = leg([[-0.56, -0.04], [-0.42, -0.36], [-0.6, -0.58], [-0.56, -0.86]], .11, .026), hoofHR = hoof(-0.555, -0.9);
  const legHL = leg([[-0.44, -0.08], [-0.3, -0.38], [-0.46, -0.6], [-0.38, -0.84]], .09, .025), hoofHL = hoof(-0.375, -0.88, .2);
  const mane = [0.12, 0.3, 0.48, 0.66, 0.84].map((t, i) => { const q = at(crest, t), r = q.p, L = .2 + .04 * Math.sin(i);
    const s0 = P1(`M ${r[0]} ${r[1]} C ${r[0] - .08} ${r[1] + .03} ${r[0] - L * .8} ${r[1] - .02} ${r[0] - L} ${r[1] - .1}`); return s0.concat(curlEnd(s0, .025, 1.0, 1).slice(1)); });
  const forelock = P1('M 0.38 0.69 C 0.43 0.7 0.47 0.68 0.49 0.63');
  const tailS = thru([[-0.69, 0.04], [-0.86, 0.02], [-0.94, -0.22], [-0.88, -0.52], [-0.8, -0.66]]);
  const tail = tubeP(tailS, f => .075 * Math.pow(Math.sin(Math.PI * Math.min(1, .12 + f * .88)), .7) + .004);
  const tailV = [trim(offset(tailS, .02), .15, .8), trim(offset(tailS, -.025), .25, .9)];
  const eye = P1('M 0.5 0.53 C 0.52 0.55 0.55 0.55 0.57 0.53 C 0.55 0.52 0.52 0.52 0.5 0.53'), nostril = arc(0.67, 0.36, .02, 1.2, 4.2), mouth = P1('M 0.66 0.3 C 0.64 0.31 0.62 0.315 0.6 0.315');
  const jowl = P1('M 0.42 0.46 C 0.46 0.43 0.5 0.4 0.52 0.36');
  const W = featherWing();
  const near = placeWing(W, 1.1, 0.0, 0.2, 0, []);
  const far = placeWing(W, .92, -0.18, 0.3, -.14, [...near.polys], true);
  const stars = [sparkle(0.82, 0.78, .05), sparkle(0.86, -0.1, .04), circle(-0.92, 0.62, .012), circle(0.6, 0.9, .012)];
  const front = near.polys;
  return [...G('head', T(0, ...clipAll([J(ear, face)], []))), ...G('body', T(0, ...clipAll([crest, back, neckU, belly], front))), ...G('wing', T(0, ...near.t0)), ...G('wingFar', T(1, ...clipAll(far.t1, [sil]))), ...G('wing', T(1, ...near.t1)),
    ...G('legFR', T(1, ...clip(legFR, [sil]), hoofFR)), ...G('legFL', T(1, ...clip(legFL, [sil, legFR]), hoofFL)), ...G('legHR', T(1, ...clip(legHR, [sil]), hoofHR)), ...G('legHL', T(1, ...clip(legHL, [sil, legHR]), hoofHL)),
    ...G('mane', T(1, ...clipAll(mane, [...front]))), ...G('tail', T(1, ...clip(tail, [sil]))), ...G('eye', T(2, eye)), ...G('head', T(2, nostril, mouth, jowl)), ...G('forelock', T(2, forelock)), ...G('wing', T(2, ...near.t2)), ...G('tail', T(2, ...clipAll(tailV, [sil]))), ...G('stars', T(2, ...stars))];
};

export default [
  { name: 'howling-wolf', tags: ['creature', 'cosmic'], build: wolf, rig: { parts: [
    { name: 'body', pivot: [0, -0.86], anim: [A('pulse', .025, 'beat', 'bass', 0, [1, 0])] },
    { name: 'head', parent: 'body', pivot: [0.1, 0.36], anim: [A('sway', .1, 'bar', 'build'), A('sway', .03, 'beat', 'kick')] },
    { name: 'jaw', parent: 'head', pivot: [0.52, 0.48], anim: [A('flap', -.22, 'half', 'drop')] },
    { name: 'ear', parent: 'head', pivot: [-0.0, 0.5], anim: [A('sway', .18, 'half', 'hat')] },
    { name: 'fur', parent: 'body', pivot: [0.1, 0.1], anim: [A('wave', .02, 'beat', 'mid', 0, [1, 0], { k: 2 })] },
    { name: 'tail', pivot: [-0.5, -0.74], anim: [A('sway', .12, 'bar', 'time'), A('wave', .04, 'beat', 'hat', 0, null, { k: 1.2 })] },
    { name: 'moon', pivot: [-0.5, 0.6], anim: [A('pulse', .05, 'beat', 'kick')] },
    { name: 'stars', pivot: [0.6, 0.4], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'nine-tail-fox', tags: ['creature', 'psy', 'symbol'], build: fox, rig: { parts: [
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ name: 'tail' + k, pivot: [0, -0.5], anim: [A('wave', .08, 'bar', k % 2 ? 'mid' : 'time', k / 9, null, { k: 1 })] })),
    { name: 'face', pivot: [0, -0.1], anim: [A('sway', .05, '2bar', 'time')] },
    { name: 'earR', parent: 'face', pivot: [0.25, 0.46], anim: [A('sway', -.14, 'half', 'hat')] }, { name: 'earL', parent: 'face', pivot: [-0.25, 0.46], anim: [A('sway', .14, 'half', 'hat', .5)] },
    { name: 'eyeR', parent: 'face', pivot: [0.155, 0.285], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', parent: 'face', pivot: [-0.155, 0.285], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'nose', parent: 'face', pivot: [0, -0.1], anim: [A('pulse', .2, 'beat', 'kick')] },
    { name: 'mark', parent: 'face', pivot: [0, 0.38], anim: [A('pulse', .5, 'beat', 'kick'), A('flicker', 1, 'half', 'hat')] },
    { name: 'ruff', pivot: [0, -0.18], anim: [A('wave', .015, 'half', 'mid', 0, [0, 1], { k: 2 })] } ] } },
  { name: 'sphinx', tags: ['mythic', 'creature', 'symbol'], build: sphinx, rig: { parts: [
    { name: 'body', pivot: [-0.2, -0.6], anim: [A('pulse', .025, 'bar', 'bass', 0, [0, 1])] },
    { name: 'head', pivot: [0.3, 0.1], anim: [A('sway', .03, '2bar', 'time')] },
    { name: 'lappet', parent: 'head', pivot: [0.44, 0.38], anim: [A('sway', .04, 'bar', 'mid')] },
    { name: 'eye', parent: 'head', pivot: [0.52, 0.44], anim: [A('flicker', 1, 'half', 'hat'), A('emit', .12, 'bar', 'drop', 0, [1, .3])] },
    { name: 'uraeus', parent: 'head', pivot: [0.525, 0.56], anim: [A('wave', .015, 'beat', 'hat')] },
    { name: 'sun', pivot: [0.12, 0.84], anim: [A('pulse', .12, 'beat', 'kick')] },
    { name: 'rays', pivot: [0.12, 0.84], anim: [A('spin', 6.28, '2bar'), A('pulse', .15, 'beat', 'kick')] },
    { name: 'pyramids', pivot: [-0.5, 0.0], anim: [A('flicker', 1, 'bar', 'snare')] } ] } },
  { name: 'griffin', tags: ['mythic', 'creature'], build: griffin, rig: { parts: [
    { name: 'wing', pivot: [0.06, 0.26], anim: [A('flap', .18, 'beat', 'time'), A('pulse', -.1, 'beat', 'time', .75, [0, 1])] },
    { name: 'wingFar', pivot: [-0.12, 0.36], anim: [A('flap', .15, 'beat', 'time', .1)] },
    { name: 'head', pivot: [0.32, 0.5], anim: [A('sway', -.08, 'beat', 'kick'), A('sway', .04, '2bar', 'time')] },
    { name: 'eye', parent: 'head', pivot: [0.48, 0.65], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'chest', pivot: [0.4, 0.2], anim: [A('wave', .012, 'half', 'mid', 0, [1, 0], { k: 2 })] },
    { name: 'legFR', pivot: [0.3, -0.06], anim: [A('sway', .25, 'half', 'hat')] },
    { name: 'legHR', pivot: [-0.54, -0.04], anim: [A('sway', .06, 'beat', 'kick')] },
    { name: 'tail', pivot: [-0.66, 0.04], anim: [A('wave', .06, 'bar', 'mid', 0, null, { k: .8 })] } ] } },
  { name: 'pegasus', tags: ['mythic', 'creature', 'cosmic'], build: pegasus, rig: { parts: [
    { name: 'wing', pivot: [0.0, 0.2], anim: [A('flap', .2, 'beat', 'time'), A('pulse', -.1, 'beat', 'time', .75, [0, 1])] },
    { name: 'wingFar', pivot: [-0.16, 0.3], anim: [A('flap', .16, 'beat', 'time', .1)] },
    { name: 'head', pivot: [0.36, 0.42], anim: [A('sway', .06, 'bar', 'kick')] },
    { name: 'eye', parent: 'head', pivot: [0.535, 0.53], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'forelock', parent: 'head', pivot: [0.38, 0.69], anim: [A('wave', .015, 'half', 'hat')] },
    { name: 'mane', pivot: [0.2, 0.42], anim: [A('wave', .035, 'half', 'mid', 0, [1, 0], { k: 1.4 })] },
    { name: 'tail', pivot: [-0.69, 0.04], anim: [A('wave', .07, 'bar', 'time', 0, null, { k: 1 })] },
    { name: 'legFR', pivot: [0.28, -0.1], anim: [A('sway', .3, 'beat', 'kick')] },
    { name: 'legHR', pivot: [-0.56, -0.04], anim: [A('sway', .1, 'beat', 'kick', .5)] },
    { name: 'stars', pivot: [0.8, 0.4], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
];
