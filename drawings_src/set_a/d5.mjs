// set A, batch 5: frog, cosmic whale, nine-tailed fox spirit, ringed planet, UFO with beam (with rigs)
import { G, GS, A, layeredEach, tube, tubeP, P1, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, pt, at, clip, clipAll, layered, TAU } from './lib.mjs';
import { sparkle } from './d3.mjs';
const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);

// ---------------------------------------------------------------- frog (front, sitting)
const frog = () => {
  const head = sym(P1('M 0 0.32 C 0.3 0.32 0.6 0.26 0.62 0.02 C 0.64 -0.14 0.5 -0.24 0.34 -0.28 C 0.5 -0.34 0.58 -0.5 0.56 -0.66 C 0.54 -0.8 0.36 -0.86 0 -0.86'));
  const eyeC = [circle(0.3, 0.42, .17), circle(-0.3, 0.42, .17)];
  const pupil = [ellipse(0.3, 0.42, .08, .05), ellipse(-0.3, 0.42, .08, .05)];
  const lid = [arc(0.3, 0.42, .13, .5, 2.64), arc(-0.3, 0.42, .13, .5, 2.64)];
  const haunch = P1('M 0.5 -0.38 C 0.84 -0.4 0.94 -0.68 0.82 -0.84 C 0.74 -0.92 0.52 -0.9 0.42 -0.86');
  const toe = (x, y, a, l) => { const e = [x + Math.cos(a) * l, y + Math.sin(a) * l]; return [P1(`M ${x} ${y} Q ${x + Math.cos(a + .2) * l * .5} ${y + Math.sin(a + .2) * l * .5} ${e[0]} ${e[1]}`), circle(e[0] + Math.cos(a) * .018, e[1] + Math.sin(a) * .018, .018)]; };
  const backFoot = [...toe(0.74, -0.88, -.1, .2), ...toe(0.74, -0.88, -.45, .17), ...toe(0.74, -0.88, .3, .16)];
  const frontFoot = [...toe(0.22, -0.84, -1.2, .1), ...toe(0.22, -0.84, -1.75, .1), ...toe(0.22, -0.84, -.7, .1)];
  const arm = P1('M 0.3 -0.32 C 0.3 -0.5 0.26 -0.7 0.22 -0.84'), armIn = P1('M 0.14 -0.42 C 0.16 -0.6 0.16 -0.74 0.16 -0.84');
  const mouth = symOpen(P1('M 0 -0.06 C 0.2 -0.06 0.42 -0.0 0.52 0.08'));
  const throat = ellipse(0, -0.2, .18, .08);
  const nostril = both(circle(0.06, 0.14, .015));
  const spots = [circle(0.0, -0.55, .04), circle(-0.1, -0.68, .025), circle(0.12, -0.62, .03)];
  const front = [head, ...eyeC];
  const headL = clip(head, eyeC);
  return [...G('head', T(0, ...headL)), ...GS('eye', T(0, ...eyeC)), ...GS('haunch', T(0, ...clip(haunch, [head]), ...clip(mir(haunch), [head]))),
    ...G('mouth', T(1, mouth)), ...G('throat', T(1, ...clip(throat, []))), ...GS('arm', T(1, arm, mir(arm), armIn, mir(armIn))), ...GS('pupil', T(1, ...pupil)),
    ...GS('lid', T(2, ...lid)), ...GS('foot', T(2, ...backFoot, ...backFoot.map(mir))), ...GS('hand', T(2, ...frontFoot, ...frontFoot.map(mir))), ...G('head', T(2, ...nostril)), ...G('spots', T(2, ...spots))];
};

// ---------------------------------------------------------------- cosmic whale
const whale = () => {
  const body = P1('M 0.86 0.08 C 0.8 0.3 0.5 0.42 0.1 0.38 C -0.3 0.34 -0.55 0.2 -0.72 0.08 C -0.78 0.06 -0.84 0.1 -0.88 0.2 C -0.94 0.34 -1.0 0.4 -1.06 0.42 C -1.02 0.3 -0.98 0.2 -0.95 0.12 C -0.98 0.04 -1.04 -0.04 -1.1 -0.07 C -1.0 -0.08 -0.9 -0.04 -0.84 0.0 C -0.78 -0.02 -0.72 -0.04 -0.66 -0.06 C -0.4 -0.2 0.0 -0.36 0.4 -0.32 C 0.7 -0.28 0.86 -0.14 0.88 0.0 C 0.88 0.03 0.87 0.06 0.86 0.08 Z');
  const mouth = P1('M 0.88 -0.01 C 0.72 -0.06 0.52 -0.08 0.36 -0.06');
  const grooves = [P1('M 0.74 -0.16 C 0.56 -0.2 0.36 -0.22 0.16 -0.22'), P1('M 0.66 -0.22 C 0.5 -0.26 0.32 -0.27 0.1 -0.26')];
  const eye = circle(0.52, 0.02, .028);
  const fin = P1('M 0.32 -0.28 C 0.24 -0.48 0.08 -0.62 -0.12 -0.68 C -0.02 -0.56 0.1 -0.42 0.16 -0.31');
  const finL = clip(fin, [body]);
  const galaxy = [spiral(-0.12, 0.08, .16, .015, 0, 1.4), spiral(-0.12, 0.08, .16, .015, Math.PI, 1.4)];
  const stars = [sparkle(0.25, 0.18, .05), sparkle(-0.45, 0.14, .04), sparkle(0.08, -0.14, .035), circle(0.38, 0.06, .012), circle(-0.32, -0.04, .012), circle(-0.6, 0.08, .01), circle(0.16, 0.28, .012)];
  const spout = [P1('M 0.44 0.41 C 0.43 0.56 0.38 0.64 0.3 0.68'), P1('M 0.45 0.41 C 0.46 0.56 0.52 0.64 0.6 0.68'), P1('M 0.445 0.41 C 0.445 0.55 0.445 0.62 0.445 0.7')];
  const dust = [circle(-1.18, 0.3, .015), circle(-1.24, 0.12, .012), circle(-1.2, -0.12, .014), sparkle(-1.3, 0.22, .04)];
  return [...G('body', T(0, body)), ...G('fin', T(1, ...finL)), ...G('body', T(1, mouth)), ...G('eye', T(1, eye)), ...G('body', T(2, ...grooves)), ...G('galaxy', T(2, ...galaxy)), ...G('stars', T(2, ...stars)), ...G('spout', T(2, ...spout)), ...G('dust', T(2, ...dust))];
};

// ---------------------------------------------------------------- nine-tailed fox spirit
const fox = () => {
  const head = sym(P1('M 0 0.5 C 0.08 0.5 0.14 0.52 0.18 0.56 L 0.32 0.86 C 0.35 0.7 0.35 0.56 0.32 0.46 C 0.37 0.4 0.4 0.32 0.35 0.24 C 0.27 0.18 0.16 0.1 0.08 0.02 C 0.05 -0.02 0.03 -0.04 0 -0.04'));
  const body = symOpen(P1('M 0 -0.88 C 0.24 -0.88 0.36 -0.8 0.38 -0.6 C 0.4 -0.3 0.3 0.0 0.15 0.09'));
  const bodyPoly = body.concat([body[0]]);
  const tails = []; const N = 9;
  for(let k = 0; k < N; k++){ const f = k / (N - 1), a = Math.PI * (.06 + .88 * f), side = f < .5 ? -1 : 1, len = 1.55 - Math.abs(f - .5) * .3;
    const b = [0, -0.62], e = [Math.cos(a) * len * 1.0, -0.62 + Math.sin(a) * len], m = [(b[0] + e[0]) / 2 - Math.sin(a) * .3 * side, (b[1] + e[1]) / 2 + Math.cos(a) * .3 * side];
    const sp = thru([b, m, e]); tails.push({ k, a, sp, shape: tubeP(sp, f2 => .15 * Math.pow(Math.sin(Math.PI * Math.min(1, f2 * 1.05)), .7) * (f2 < .1 ? f2 / .1 : 1) + .005) }); }
  const order = [4, 3, 5, 2, 6, 1, 7, 0, 8];
  const fronts = [head, bodyPoly];
  const tailLines = []; const done = [];
  order.forEach(k => { const t = tails[k]; tailLines.push(...clip(t.shape, [...fronts, ...done]).map(p => [0, p, 'tail' + k]));
    const tipLine = (() => { const q = at(t.sp, .82), w = .1; return P1(`M ${q.p[0] - q.t[1] * w} ${q.p[1] + q.t[0] * w} Q ${q.p[0] + q.t[0] * .04} ${q.p[1] + q.t[1] * .04} ${q.p[0] + q.t[1] * w} ${q.p[1] - q.t[0] * w}`); })();
    tailLines.push(...clip(tipLine, [...fronts, ...done]).map(p => [2, p, 'tail' + k])); done.push(t.shape); });
  const eyes = both(P1('M 0.07 0.3 C 0.11 0.34 0.17 0.35 0.22 0.33 C 0.18 0.29 0.12 0.28 0.07 0.3'));
  const nose = ellipse(0, -0.0, .035, .025);
  const earIn = both(P1('M 0.21 0.58 L 0.3 0.78 C 0.31 0.68 0.31 0.6 0.29 0.52'));
  const ruff = symOpen(P1('M 0 -0.1 L 0.05 -0.2 L 0.08 -0.12 L 0.12 -0.22 L 0.15 -0.1'));
  const legs = both(P1('M 0.1 -0.88 C 0.12 -0.6 0.12 -0.4 0.1 -0.24'));
  const mark = sparkle(0, 0.4, .05);
  const fire = (x, y) => [circle(x, y, .045), P1(`M ${x - .045} ${y} C ${x - .05} ${y + .08} ${x} ${y + .1} ${x + .01} ${y + .17} C ${x + .04} ${y + .1} ${x + .05} ${y + .06} ${x + .045} ${y}`)];
  return [...G('head', T(0, head)), ...G('body', T(0, body)), ...tailLines, ...GS('eye', T(1, ...eyes)), ...G('head', T(1, nose)), ...GS('ear', T(2, ...earIn)), ...G('ruff', T(2, ruff)), ...G('body', T(2, ...legs)), ...G('mark', T(2, mark)),
    ...G('fireR', T(1, ...fire(0.62, -0.78))), ...G('fireL', T(1, ...fire(-0.62, -0.78)))];
};

// ---------------------------------------------------------------- planet with rings
const planet = () => {
  const R = .48, tilt = -.32;
  const ball = circle(0, 0, R);
  const ring = (rx, ry) => ellipse(0, 0, rx, ry, tilt);
  const rings = [ring(.98, .27), ring(.86, .22), ring(.72, .17)];
  const ringFront = rings.map(r => r.filter(([x, y]) => (y - x * Math.tan(tilt)) < 0));
  const frontBand = ring(.98, .27).concat(rev(ring(.72, .17)));
  const isFront = p => (p[1] - p[0] * Math.tan(tilt)) < 0;
  const ringPieces = rings.flatMap(r => clip(r, [ball]).concat([])).filter(Boolean);
  // back halves hidden by the ball, front halves hide the ball
  const vis = rings.flatMap(r => { const pieces = []; let cur = []; r.forEach(p => { const hid = !isFront(p) && Math.hypot(p[0], p[1]) < R; if(hid){ if(cur.length > 1) pieces.push(cur); cur = []; } else cur.push(p); }); if(cur.length > 1) pieces.push(cur); return pieces; });
  const ringBandPoly = (() => { const o = ring(.99, .275), i = ring(.71, .165); return [o, i]; })();
  const ballVis = ball.filter(() => true);
  const inBand = p => { const c = Math.cos(-tilt), s = Math.sin(-tilt), x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; const o = (x / .99) ** 2 + (y / .275) ** 2, i = (x / .71) ** 2 + (y / .165) ** 2; return o < 1 && i > 1 && isFront(p); };
  const cutBand = pl => { const out = []; let cur = []; pl.forEach(p => { if(inBand(p)){ if(cur.length > 1) out.push(cur); cur = []; } else cur.push(p); }); if(cur.length > 1) out.push(cur); return out; };
  const bands = [-0.3, -0.12, 0.08, 0.26].map((y, i) => { const hw = Math.sqrt(R * R - y * y) * .96; return P1(`M ${-hw} ${y} C ${-hw * .4} ${y - .04 + i * .01} ${hw * .4} ${y + .04} ${hw} ${y}`); });
  const moon = circle(0.72, 0.62, .07), moonC = arc(0.72, 0.62, .05, 2.2, 4.4);
  const stars = [sparkle(-0.78, 0.66, .06), sparkle(-0.6, -0.72, .045), sparkle(0.84, -0.5, .04), circle(-0.9, 0.1, .014), circle(0.4, 0.86, .014), circle(-0.3, 0.86, .012)];
  return [...G('ball', T(0, ...cutBand(ball))), ...G('rings', T(0, ...vis.filter((_, i) => i < 2 || true).slice(0, 99).filter(p => p.length > 2).filter((p, i) => true))).map((it, i) => it), ...G('bands', T(2, ...bands.flatMap(cutBand))),
    ...G('moon', T(1, moon)), ...G('moon', T(2, moonC)), ...G('stars', T(2, ...stars))];
};

// ---------------------------------------------------------------- UFO with beam
const ufo = () => {
  const dome = symOpen(P1('M 0 0.66 C 0.18 0.66 0.3 0.54 0.32 0.36'));
  const disk = sym(P1('M 0 0.4 C 0.4 0.4 0.82 0.3 0.9 0.2 C 0.94 0.14 0.84 0.08 0.6 0.04 C 0.4 0.01 0.2 0.0 0 0.0'));
  const rim = symOpen(P1('M 0 0.18 C 0.36 0.18 0.66 0.16 0.88 0.18'));
  const base = sym(P1('M 0 0.0 L 0.26 0.01 C 0.24 -0.05 0.16 -0.08 0 -0.08'));
  const lights = [-0.6, -0.3, 0, 0.3, 0.6].map(x => circle(x, 0.12 - Math.abs(x) * .02, .035));
  const domeGlint = arc(0, 0.38, .22, 1.9, 2.6);
  const beam = [P1('M -0.16 -0.08 L -0.6 -0.9'), P1('M 0.16 -0.08 L 0.6 -0.9')];
  const beamRings = [-0.3, -0.5, -0.7].map((y, i) => { const hw = .16 + (-.08 - y) / .82 * .44; return ellipse(0, y, hw * .96, .04 + i * .012); });
  const ground = P1('M -0.9 -0.9 C -0.4 -0.88 0.4 -0.92 0.9 -0.9');
  const orb = circle(0, -0.78, .06);
  const stars = [sparkle(-0.8, 0.7, .05), sparkle(0.78, 0.74, .04), circle(-0.5, 0.85, .012), circle(0.5, 0.92, .012)];
  return [...G('dome', T(0, dome)), ...G('saucer', T(0, disk, base)), ...G('saucer', T(1, rim)), ...G('lightsA', T(1, lights[0], lights[2], lights[4])), ...G('lightsB', T(1, lights[1], lights[3])),
    ...G('beam', T(1, ...beam)), ...G('rings', T(2, ...beamRings)), ...G('orb', T(1, orb)), ...G('dome', T(2, domeGlint)), ...T(2, ground), ...G('stars', T(2, ...stars))];
};

export default [
  { name: 'frog', tags: ['creature', 'organic'], build: frog, rig: { parts: [
    { name: 'head', pivot: [0, -0.86], anim: [A('pulse', .03, 'beat', 'kick', 0, [0, 1])] },
    { name: 'eyeR', parent: 'head', pivot: [0.3, 0.3], anim: [A('pulse', .08, 'beat', 'snare')] }, { name: 'eyeL', parent: 'head', pivot: [-0.3, 0.3], anim: [A('pulse', .08, 'beat', 'snare')] },
    { name: 'lidR', parent: 'eyeR', pivot: [0.3, 0.42], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'lidL', parent: 'eyeL', pivot: [-0.3, 0.42], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'pupilR', parent: 'eyeR', pivot: [0.3, 0.42], anim: [A('orbit', .04, '2bar', 'time')] }, { name: 'pupilL', parent: 'eyeL', pivot: [-0.3, 0.42], anim: [A('orbit', .04, '2bar', 'time')] },
    { name: 'throat', parent: 'head', pivot: [0, -0.2], anim: [A('pulse', .45, 'beat', 'kick')] },
    { name: 'mouth', parent: 'head', pivot: [0, -0.03], anim: [A('pulse', .06, 'beat', 'bass', 0, [1, 0])] },
    { name: 'footR', pivot: [0.74, -0.88], anim: [A('wave', .03, 'half', 'hat')] }, { name: 'footL', pivot: [-0.74, -0.88], anim: [A('wave', .03, 'half', 'hat', .5)] },
    { name: 'haunchR', pivot: [0.45, -0.88], anim: [A('pulse', .05, 'beat', 'kick', 0, [0, 1])] }, { name: 'haunchL', pivot: [-0.45, -0.88], anim: [A('pulse', .05, 'beat', 'kick', 0, [0, 1])] } ] } },
  { name: 'cosmic-whale', tags: ['creature', 'cosmic', 'psy'], build: whale, rig: { parts: [
    { name: 'body', pivot: [0.88, 0.0], anim: [A('wave', .06, '2bar', 'time', 0, [0, 1], { k: .6 })] },
    { name: 'fin', parent: 'body', pivot: [0.26, -0.29], anim: [A('sway', .2, 'bar', 'mid')] },
    { name: 'eye', parent: 'body', pivot: [0.52, 0.02], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'galaxy', parent: 'body', pivot: [-0.12, 0.08], anim: [A('spin', -6.28, 'bar')] },
    { name: 'stars', parent: 'body', pivot: [0, 0.05], anim: [A('flicker', 1, 'half', 'hat')] },
    { name: 'spout', parent: 'body', pivot: [0.445, 0.41], anim: [A('pulse', .35, 'beat', 'kick', 0, [0, 1]), A('emit', .3, 'bar', 'hat', 0, [0, 1])] },
    { name: 'dust', pivot: [-1.2, 0.1], anim: [A('orbit', .05, 'bar', 'time'), A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'nine-tail-fox', tags: ['creature', 'psy', 'symbol'], build: fox, rig: { parts: [
    ...[4, 3, 5, 2, 6, 1, 7, 0, 8].map((k, i) => ({ name: 'tail' + k, pivot: [0, -0.62], anim: [A('wave', .07, 'bar', k % 2 ? 'mid' : 'time', k / 9, null, { k: 1 })] })),
    { name: 'head', pivot: [0, 0.05], anim: [A('sway', .06, '2bar', 'time')] },
    { name: 'earR', parent: 'head', pivot: [0.25, 0.55], anim: [A('sway', .12, 'half', 'hat')] }, { name: 'earL', parent: 'head', pivot: [-0.25, 0.55], anim: [A('sway', -.12, 'half', 'hat', .5)] },
    { name: 'eyeR', parent: 'head', pivot: [0.15, 0.32], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', parent: 'head', pivot: [-0.15, 0.32], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'mark', parent: 'head', pivot: [0, 0.4], anim: [A('pulse', .4, 'beat', 'kick')] },
    { name: 'ruff', pivot: [0, -0.1], anim: [A('wave', .015, 'half', 'mid', 0, [0, 1], { k: 2 })] },
    { name: 'fireR', pivot: [0.62, -0.78], anim: [A('bob', .05, 'bar', 'time'), A('flicker', 1, 'half', 'hat')] },
    { name: 'fireL', pivot: [-0.62, -0.78], anim: [A('bob', .05, 'bar', 'time', .5), A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'ringed-planet', tags: ['cosmic', 'symbol'], build: planet, rig: { parts: [
    { name: 'ball', pivot: [0, 0], anim: [A('pulse', .03, 'beat', 'kick')] },
    { name: 'bands', parent: 'ball', pivot: [-0.48, 0], anim: [A('wave', .015, 'bar', 'mid', 0, [0, 1], { k: 1.5 })] },
    { name: 'rings', pivot: [0, 0], anim: [A('sway', .06, '2bar', 'time'), A('pulse', .04, 'beat', 'kick', 0, [1, 0])] },
    { name: 'moon', pivot: [0.72, 0.62], anim: [A('orbit', .1, '2bar', 'time')] },
    { name: 'stars', pivot: [0, 0], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'ufo-beam', tags: ['cosmic', 'techno'], build: ufo, rig: { parts: [
    { name: 'saucer', pivot: [0, 0.2], anim: [A('bob', .03, '2bar', 'time'), A('sway', .05, 'bar', 'time', .25)] },
    { name: 'dome', parent: 'saucer', pivot: [0, 0.38], anim: [A('pulse', .06, 'beat', 'kick')] },
    { name: 'lightsA', parent: 'saucer', pivot: [0, 0.12], anim: [A('flicker', 1, 'half', 'hat')] },
    { name: 'lightsB', parent: 'saucer', pivot: [0, 0.12], anim: [A('flicker', 1, 'half', 'hat', .5)] },
    { name: 'beam', parent: 'saucer', pivot: [0, -0.08], anim: [A('pulse', .15, 'beat', 'kick', 0, [1, 0])] },
    { name: 'rings', parent: 'beam', pivot: [0, -0.08], anim: [A('draw', 1, 'beat')] },
    { name: 'orb', pivot: [0, -0.78], anim: [A('bob', .12, 'bar', 'time'), A('emit', .2, 'beat', 'hat', 0, [0, 1])] },
    { name: 'stars', pivot: [0, 0.8], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
];
