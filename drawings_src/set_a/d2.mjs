// set A, batch 2: jellyfish, octopus, koi pair, moth, butterfly
import { G, GS, A, layeredEach, tube, P1, path, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, rot, sc, move, pt, at, clip, clipAll, layered, TAU } from './lib.mjs';
const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);
const closeP = pl => pl.concat([pl[0]]);

// wavy line from (x0, y0) downwards (dy < 0) with amplitude growing along it
function wave(x0, y0, len, amp, waves, ph, drift = 0){
  const pts = []; const n = Math.ceil(waves * 6) + 1;
  for(let i = 0; i <= n; i++){ const f = i / n; pts.push([x0 + Math.sin(ph + f * waves * TAU) * amp * (.25 + f) + drift * f * f, y0 - len * f]); }
  return thru(pts);
}

// ---------------------------------------------------------------- jellyfish
const jellyfish = () => {
  const bell = sym(P1('M 0 0.9 C 0.36 0.9 0.64 0.66 0.68 0.28 Q 0.6 0.16 0.52 0.24 Q 0.44 0.15 0.35 0.23 Q 0.26 0.14 0.17 0.22 Q 0.09 0.14 0 0.21'));
  const inner = symOpen(P1('M 0 0.72 C 0.28 0.72 0.48 0.54 0.53 0.3'));
  const gonads = [arc(0.16, 0.42, .1, .3, 2.6), arc(-0.16, 0.42, .1, .54, 2.84), arc(0, 0.5, .08, .2, 2.94)];
  const arms = [];
  [[-0.1, 1.05, .07, 1.6, 0, -.08], [0.1, 1.0, .07, 1.6, 2.2, .1], [0.0, 1.15, .06, 1.8, 1.0, 0]].forEach(([x, len, a, w, ph, d]) => {
    const sp = wave(x, 0.2, len, a, w, ph, d), [L, R] = tube(sp, .06, .02, false);
    arms.push(L.concat(rev(R)).concat([L[0]]).slice(0, -1));
  });
  const armE = layeredEach(arms);
  const frills = arms.flatMap(a => []);
  const tents = [[0.6, .95, .04, 2.2, .5, .2], [0.44, 1.2, .04, 2.6, 1.8, .12], [0.27, 1.35, .035, 2.8, 3.1, .05], [-0.6, .95, .04, 2.2, 2.4, -.2], [-0.44, 1.2, .04, 2.6, 4.0, -.12], [-0.27, 1.35, .035, 2.8, .7, -.05]]
    .map(([x, len, a, w, ph, d]) => wave(x, 0.2, len, a, w, ph, d));
  const dots = [[0.36, 0.66], [-0.36, 0.66], [0.5, 0.48], [-0.5, 0.48]].map(([x, y]) => circle(x, y, .018));
  const tn = ['t1R', 't2R', 't3R', 't1L', 't2L', 't3L'];
  return [...G('bell', T(0, bell)), ...armE.flatMap((ls, i) => G('arm' + i, T(1, ...ls))), ...G('bell', T(1, inner)), ...G('gonads', T(1, ...gonads)),
    ...tents.flatMap((t, i) => G(tn[i], T(2, ...clip(t, arms)))), ...G('dots', T(2, ...dots))];
};

// ---------------------------------------------------------------- octopus
const octopus = () => {
  const head = sym(P1('M 0 0.96 C 0.36 0.96 0.5 0.66 0.48 0.4 C 0.46 0.2 0.36 0.06 0.24 0.0 C 0.16 -0.04 0.08 -0.06 0 -0.06'));
  const tSpec = [
    ['M 0.3 0.06 C 0.6 0.02 0.86 0.12 0.9 0.4', .085, .19, 1],
    ['M 0.24 -0.04 C 0.48 -0.26 0.82 -0.3 0.86 -0.6', .085, .16, 1],
    ['M 0.1 -0.06 C 0.16 -0.4 0.42 -0.66 0.36 -0.9', .085, .13, 1],
  ];
  const shapes = [], suckers = [];
  tSpec.forEach(([d, w, cr, dir]) => {
    const s0 = P1(d), c = curlEnd(s0, cr, 1.25, dir), sp = s0.concat(c.slice(1));
    const t = tube(sp, w, .012)[0];
    shapes.push(t, mir(t));
    for(let k = 0; k < 3; k++){ const q = at(sp, .22 + k * .14), r = .026 * (1 - k * .15), nx = -q.t[1] * dir, ny = q.t[0] * dir, off = w * (1 - (.22 + k * .14)) * .45;
      const cc = [q.p[0] + nx * off * 0 + q.t[1] * dir * off, q.p[1] - q.t[0] * dir * off];
      const nm = 'arm' + (shapes.length / 2) ; suckers.push([circle(cc[0], cc[1], r), nm + 'R'], [circle(-cc[0], cc[1], r), nm + 'L']); }
  });
  // centre tentacles (front, hanging)
  const cs = P1('M 0.02 -0.05 C 0.0 -0.35 -0.16 -0.55 -0.1 -0.78'), cc = cs.concat(curlEnd(cs, .08, 1.2, 1).slice(1));
  const cT = tube(cc, .07, .01)[0];
  const order = [head, cT, mir(cT), shapes[4], shapes[5], shapes[2], shapes[3], shapes[0], shapes[1]];
  const mcT = mir(cT);
  const lineE = layeredEach([head, cT, shapes[4], shapes[5], shapes[2], shapes[3], shapes[0], shapes[1]]), ln = ['head', 'armC', 'arm3R', 'arm3L', 'arm2R', 'arm2L', 'arm1R', 'arm1L'];
  const eyes = [ellipse(0.17, 0.3, .085, .075), ellipse(-0.17, 0.3, .085, .075)];
  const pup = [ellipse(0.19, 0.29, .035, .022), ellipse(-0.19, 0.29, .035, .022)];
  const brow = both(P1('M 0.07 0.42 C 0.13 0.47 0.24 0.46 0.28 0.38'));
  const spots = [circle(0.08, 0.74, .035), circle(-0.18, 0.8, .025), circle(0.26, 0.62, .022)];
  return [...lineE.flatMap((ls, i) => G(ln[i], T(0, ...ls))), ...GS('eye', T(1, ...eyes)), ...GS('brow', T(1, ...brow)), ...GS('eye', T(2, ...pup)),
    ...suckers.filter(() => false).flatMap(([pl, nm]) => clip(pl, [head, cT]).filter(p => p.length > 8).map(p => [2, p, nm])), ...G('head', T(2, ...spots))];
};

// ---------------------------------------------------------------- koi pair (top-down koi, authored head-up, then bent along a circle)
export const koiBend = (th0, x, y) => { const R = .58, S = .78, u = -y * S, th = th0 + u / R, r = R + x * S - .5 * Math.max(0, u - .7) * Math.max(0, u - .7); return [Math.cos(th) * r, Math.sin(th) * r]; };
const koi = () => {
  const body = sym(P1('M 0 0 C 0.1 0 0.17 -0.08 0.18 -0.22 C 0.19 -0.45 0.12 -0.75 0.05 -1.05 C 0.035 -1.12 0.03 -1.18 0.03 -1.22 C 0.08 -1.35 0.24 -1.48 0.27 -1.7 C 0.16 -1.62 0.07 -1.58 0 -1.54'));
  const pec = P1('M 0.165 -0.3 C 0.3 -0.28 0.4 -0.4 0.37 -0.53 C 0.28 -0.5 0.21 -0.46 0.15 -0.43');
  const pelv = P1('M 0.1 -0.8 C 0.18 -0.82 0.22 -0.9 0.2 -0.98 C 0.15 -0.95 0.11 -0.93 0.08 -0.91');
  const dorsal = P1('M 0 -0.42 C 0.0 -0.6 0.0 -0.8 0 -0.98');
  const rays = [P1('M 0.02 -1.28 C 0.08 -1.4 0.14 -1.5 0.17 -1.6'), P1('M 0.01 -1.3 C 0.03 -1.4 0.05 -1.46 0.07 -1.52')];
  const eye = circle(0.095, -0.1, .022);
  const patch = [thru([[-0.06, -0.26], [0.06, -0.3], [0.1, -0.44], [0.02, -0.52], [-0.08, -0.46], [-0.1, -0.34]], true), thru([[0.02, -0.66], [0.09, -0.74], [0.06, -0.86], [-0.03, -0.84], [-0.07, -0.74]], true)];
  const barb = P1('M 0.06 -0.02 C 0.1 0.02 0.14 0.03 0.18 0.02');
  const R = .58, S = .78;
  const bend = (th0) => pl => pl.map(([x, y]) => { const u = -y * S, th = th0 + u / R, r = R + x * S - .5 * Math.max(0, u - .7) * Math.max(0, u - .7); return [Math.cos(th) * r, Math.sin(th) * r]; });
  const out = [];
  [Math.PI * .56, Math.PI * 1.56].forEach((th0, fi) => { const B = bend(th0), F = fi ? 'koiB' : 'koiA';
    out.push(...G(F, T(0, B(body))), ...G(F + 'pecR', T(1, B(pec))), ...G(F + 'pecL', T(1, B(mir(pec)))), ...G(F, T(1, ...both(pelv).map(B), B(eye), B(mir(eye)))),
      ...G(F, T(2, B(dorsal), ...patch.map(B), ...both(barb).map(B))), ...G(F + 'tail', T(2, ...rays.flatMap(both).map(B))));
  });
  const ripples = [arc(0, 0, .95, .15, .75), arc(0, 0, .95, Math.PI + .15, Math.PI + .75), arc(0, 0, .85, .25, .6), arc(0, 0, .85, Math.PI + .25, Math.PI + .6)];
  out.push(...G('pond', T(2, ...ripples)));
  return out;
};

// ---------------------------------------------------------------- moth (luna-style, feathered antennae, tailed hindwings)
const moth = () => {
  const fw = P1('M 0.06 0.32 C 0.24 0.56 0.6 0.72 0.88 0.74 C 0.84 0.5 0.74 0.2 0.52 0.04 C 0.36 -0.04 0.16 0.0 0.06 0.1 Z');
  const hw = P1('M 0.06 0.08 C 0.3 0.04 0.56 -0.1 0.57 -0.34 C 0.58 -0.5 0.45 -0.58 0.34 -0.62 C 0.3 -0.74 0.32 -0.88 0.42 -1.0 C 0.24 -0.93 0.17 -0.78 0.18 -0.62 C 0.11 -0.52 0.07 -0.36 0.05 -0.2 Z');
  const body = [ellipse(0, 0.2, .07, .14), sym(P1('M 0 0.07 C 0.08 0.04 0.07 -0.2 0.05 -0.38 C 0.04 -0.5 0.02 -0.56 0 -0.58'))];
  const front = [body[0], body[1]];
  const wings = [fw, mir(fw), hw, mir(hw)];
  const wl = [];
  [fw, mir(fw)].forEach(w => wl.push(...GS('fw', T(0, ...clip(w, front)))));
  [hw, mir(hw)].forEach(w => wl.push(...GS('hw', T(0, ...clip(w, [...front, fw, mir(fw)])))));
  const ant = P1('M 0.03 0.33 C 0.08 0.5 0.18 0.62 0.32 0.68');
  const barbs = []; for(let k = 1; k < 9; k++){ const q = at(ant, k / 9), l = .06 * (1 - k / 11); barbs.push(P1(`M ${q.p[0]} ${q.p[1]} L ${q.p[0] - q.t[1] * l + q.t[0] * l * .5} ${q.p[1] + q.t[0] * l + q.t[1] * l * .5}`), P1(`M ${q.p[0]} ${q.p[1]} L ${q.p[0] + q.t[1] * l + q.t[0] * l * .5} ${q.p[1] - q.t[0] * l + q.t[1] * l * .5}`)); }
  const eyeF = [circle(0.47, 0.36, .075), circle(0.47, 0.36, .03)], eyeH = [circle(0.36, -0.28, .055)];
  const veins = [P1('M 0.1 0.2 C 0.3 0.34 0.5 0.5 0.78 0.66'), P1('M 0.12 0.12 C 0.3 0.12 0.48 0.08 0.6 0.14'), P1('M 0.1 0.0 C 0.24 -0.1 0.34 -0.3 0.3 -0.5'), P1('M 0.1 -0.04 C 0.3 -0.08 0.44 -0.16 0.5 -0.3')];
  const seg = [P1('M -0.06 -0.06 Q 0 -0.1 0.06 -0.06'), P1('M -0.06 -0.2 Q 0 -0.24 0.06 -0.2'), P1('M -0.05 -0.34 Q 0 -0.38 0.05 -0.34')];
  const vC = v => clip(v, [...eyeF, ...both(eyeF[0]), ...both(eyeH[0])]);
  return [...wl, ...G('thorax', T(0, body[0])), ...G('abdomen', T(0, body[1])), ...GS('ant', T(1, ...both(ant))), ...GS('fw', T(1, ...eyeF.flatMap(both))), ...GS('hw', T(1, ...eyeH.flatMap(both))),
    ...GS('ant', T(2, ...barbs.flatMap(both))), ...GS('fw', T(2, ...veins.slice(0, 2).flatMap(both).flatMap(vC))), ...GS('hw', T(2, ...veins.slice(2).flatMap(both).flatMap(vC))), ...G('abdomen', T(2, ...seg))];
};

// ---------------------------------------------------------------- butterfly
const butterfly = () => {
  const fw = P1('M 0.05 0.14 C 0.18 0.62 0.62 0.94 0.88 0.8 C 1.0 0.72 0.94 0.44 0.8 0.26 C 0.64 0.08 0.3 0.04 0.05 0.06 Z');
  const hw = P1('M 0.05 0.04 C 0.36 0.02 0.72 -0.08 0.74 -0.38 C 0.76 -0.62 0.52 -0.78 0.32 -0.72 C 0.16 -0.68 0.08 -0.42 0.04 -0.14 Z');
  const body = sym(P1('M 0 0.26 C 0.05 0.26 0.05 0.12 0.04 0.0 C 0.035 -0.2 0.025 -0.4 0 -0.48'));
  const head = circle(0, 0.32, .05);
  const fwl = clip(fw, [body]), hwl = clip(hw, [body, fw]);
  const fwi = trim(offset(fw, .085), .08, .86), hwi = trim(offset(hw, .08), .1, .88);
  const ant = P1('M 0.02 0.36 C 0.04 0.6 0.1 0.86 0.22 1.02');
  const club = curlEnd(ant, .03, 1.1, -1);
  const spots = [circle(0.7, 0.6, .05), circle(0.8, 0.42, .035), circle(0.55, -0.42, .06), circle(0.4, -0.56, .035)];
  const veins = [P1('M 0.1 0.12 C 0.3 0.3 0.45 0.45 0.6 0.66'), P1('M 0.12 0.08 C 0.35 0.12 0.5 0.18 0.66 0.28'), P1('M 0.1 0.0 C 0.25 -0.15 0.35 -0.3 0.42 -0.48'), P1('M 0.1 0.02 C 0.3 -0.04 0.45 -0.12 0.56 -0.24')];
  return [...GS('fw', T(0, ...fwl.flatMap(both))), ...GS('hw', T(0, ...hwl.flatMap(both))), ...G('body', T(0, body, head)), ...GS('fw', T(1, ...both(fwi))), ...GS('hw', T(1, ...both(hwi))), ...GS('ant', T(1, ...both(ant.concat(club.slice(1))))),
    ...GS('fw', T(2, ...spots.slice(0, 2).flatMap(both), ...clipAll(veins.slice(0, 2), spots).flatMap(both))), ...GS('hw', T(2, ...spots.slice(2).flatMap(both), ...clipAll(veins.slice(2), spots).flatMap(both)))];
};

const KA = Math.PI * .56, KB = Math.PI * 1.56;
const koiFish = (F, th0, ph) => [
  { name: F, parent: 'pond', pivot: koiBend(th0, 0, 0), anim: [A('wave', .05, 'beat', 'time', ph, null, { k: .9 })] },
  { name: F + 'tail', parent: F, pivot: koiBend(th0, 0, -1.22), anim: [A('sway', .25, 'half', 'hat', ph)] },
  { name: F + 'pecR', parent: F, pivot: koiBend(th0, 0.165, -0.32), anim: [A('flap', .35, 'beat', 'kick', ph)] },
  { name: F + 'pecL', parent: F, pivot: koiBend(th0, -0.165, -0.32), anim: [A('flap', -.35, 'beat', 'kick', ph + .5)] } ];
const wings = (fwP, hwP, amp) => [
  { name: 'fwR', pivot: fwP, anim: [A('flap', amp, 'beat', 'time', 0), A('pulse', -.3, 'beat', 'time', .75, [1, 0])] }, { name: 'fwL', mirror: 'fwR', pivot: [-fwP[0], fwP[1]] },
  { name: 'hwR', pivot: hwP, anim: [A('flap', amp * .8, 'beat', 'time', .08), A('pulse', -.25, 'beat', 'time', .83, [1, 0])] }, { name: 'hwL', mirror: 'hwR', pivot: [-hwP[0], hwP[1]] } ];
export default [
  { name: 'jellyfish', tags: ['creature', 'organic', 'psy'], build: jellyfish, rig: { parts: [
    { name: 'bell', pivot: [0, 0.22], anim: [A('pulse', -.1, 'beat', 'kick', 0, [1, 0]), A('pulse', .05, 'beat', 'kick', 0, [0, 1]), A('bob', .04, '2bar', 'time')] },
    { name: 'gonads', parent: 'bell', pivot: [0, 0.45], anim: [A('pulse', .12, 'beat', 'bass')] },
    { name: 'dots', parent: 'bell', pivot: [0, 0.6], anim: [A('flicker', 1, 'half', 'hat')] },
    ...['t1R', 't2R', 't3R', 't1L', 't2L', 't3L'].map((n, i) => ({ name: n, parent: 'bell', pivot: [[0.6, 0.44, 0.27, -0.6, -0.44, -0.27][i], 0.2], anim: [A('wave', .07, 'bar', 'mid', i * .17, [1, 0], { k: 1.2 })] })),
    ...[0, 1, 2].map(i => ({ name: 'arm' + i, parent: 'bell', pivot: [[-0.1, 0.1, 0][i], 0.2], anim: [A('wave', .06, '2bar', 'time', i * .33, [1, 0], { k: .8 })] })) ] } },
  { name: 'octopus', tags: ['creature', 'organic', 'psy'], build: octopus, opt: { budget: 690 }, rig: { parts: [
    { name: 'head', pivot: [0, 0.0], anim: [A('pulse', .05, 'beat', 'kick', 0, [0, 1]), A('sway', .04, '2bar', 'time')] },
    { name: 'eyeR', parent: 'head', pivot: [0.17, 0.3], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', parent: 'head', pivot: [-0.17, 0.3], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'browR', parent: 'head', pivot: [0.17, 0.44], anim: [A('bob', .025, 'beat', 'kick', 0, [0, 1])] }, { name: 'browL', parent: 'head', pivot: [-0.17, 0.44], anim: [A('bob', .025, 'beat', 'kick', .1, [0, 1])] },
    ...[['arm1R', [0.3, 0.06], 0], ['arm1L', [-0.3, 0.06], .5], ['arm2R', [0.24, -0.04], .25], ['arm2L', [-0.24, -0.04], .75], ['arm3R', [0.1, -0.06], .6], ['arm3L', [-0.1, -0.06], .1], ['armC', [0.02, -0.05], .35]]
      .map(([n, p, ph], i) => ({ name: n, pivot: p, anim: [A('wave', .07, 'bar', i % 2 ? 'mid' : 'time', ph, null, { k: .9 })] })) ] } },
  { name: 'koi-pair', tags: ['creature', 'organic', 'symbol'], build: koi, rig: { parts: [
    { name: 'pond', pivot: [0, 0], anim: [A('spin', -6.28, 16)] }, ...koiFish('koiA', KA, 0), ...koiFish('koiB', KB, .5) ] } },
  { name: 'moth', tags: ['creature', 'organic', 'psy'], build: moth, rig: { parts: [
    ...wings([0.06, 0.2], [0.06, 0.0], .14),
    { name: 'antR', pivot: [0.03, 0.33], anim: [A('sway', .12, 'half', 'hat', 0)] }, { name: 'antL', mirror: 'antR', pivot: [-0.03, 0.33] },
    { name: 'abdomen', pivot: [0, 0.06], anim: [A('wave', .03, 'bar', 'time', 0, [1, 0], { k: .7 })] },
    { name: 'thorax', pivot: [0, 0.2], anim: [A('pulse', .06, 'beat', 'kick')] } ] } },
  { name: 'butterfly', tags: ['creature', 'organic'], build: butterfly, rig: { parts: [
    ...wings([0.05, 0.1], [0.05, 0.0], .16),
    { name: 'antR', pivot: [0.02, 0.36], anim: [A('sway', .1, 'half', 'hat', 0), A('wave', .03, 'bar', 'mid', 0)] }, { name: 'antL', mirror: 'antR', pivot: [-0.02, 0.36] },
    { name: 'body', pivot: [0, 0.0], anim: [A('pulse', .05, 'beat', 'kick', 0, [0, 1])] } ] } },
];
