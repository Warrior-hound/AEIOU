// set A, batch 3: snail, third eye, alien head, machine elf (DMT entity), cosmic cat
import { G, GS, A, layeredEach, tube, P1, path, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, rot, sc, move, pt, at, clip, clipAll, layered, TAU } from './lib.mjs';
const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);
// 4-point sparkle star
export const sparkle = (x, y, r, k = .28) => P1(`M ${x} ${y + r} Q ${x + r * k * .4} ${y + r * k * .4} ${x + r} ${y} Q ${x + r * k * .4} ${y - r * k * .4} ${x} ${y - r} Q ${x - r * k * .4} ${y - r * k * .4} ${x - r} ${y} Q ${x - r * k * .4} ${y + r * k * .4} ${x} ${y + r}`);

// ---------------------------------------------------------------- snail
const snail = () => {
  const cx = -0.12, cy = 0.2, R = .56;
  const shell = circle(cx, cy, R);
  const sp = spiral(cx, cy, R, .03, -Math.PI / 2, 2.4);
  const spC = trim(sp, .06, 1);
  const foot = P1('M -0.92 -0.5 C -0.94 -0.42 -0.86 -0.37 -0.7 -0.36 C -0.3 -0.34 0.3 -0.36 0.5 -0.28 C 0.6 -0.24 0.64 -0.1 0.71 -0.02 C 0.79 0.06 0.92 0.04 0.95 -0.06 C 0.98 -0.2 0.88 -0.36 0.8 -0.45 C 0.68 -0.58 0.4 -0.62 0.0 -0.62 C -0.4 -0.62 -0.86 -0.62 -0.92 -0.5 Z');
  const footL = clip(foot, [shell]);
  const s1 = P1('M 0.8 0.0 C 0.84 0.14 0.9 0.28 0.98 0.4'), s2 = P1('M 0.73 0.0 C 0.7 0.12 0.67 0.24 0.68 0.36');
  const eyes = [circle(1.0, 0.43, .04), circle(0.68, 0.4, .04)];
  const low = [P1('M 0.93 -0.12 C 0.98 -0.14 1.02 -0.18 1.04 -0.22')];
  const mouth = P1('M 0.86 -0.2 C 0.89 -0.23 0.92 -0.23 0.95 -0.2');
  const ridges = []; for(let k = 0; k < 9; k++){ const a = -Math.PI / 2 + k * TAU / 9 + .3, r0 = R * .62, r1 = R * .97; ridges.push(P1(`M ${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1} Q ${cx + Math.cos(a + .12) * (r0 + r1) / 2} ${cy + Math.sin(a + .12) * (r0 + r1) / 2} ${cx + Math.cos(a + .05) * r0 * 1.04} ${cy + Math.sin(a + .05) * r0 * 1.04}`)); }
  const trail = [P1('M -1.0 -0.72 C -0.6 -0.69 -0.2 -0.74 0.2 -0.72'), P1('M -0.75 -0.82 C -0.5 -0.79 -0.3 -0.83 -0.05 -0.82')];
  const footD = clipAll([P1('M -0.8 -0.52 C -0.4 -0.54 0.1 -0.55 0.6 -0.5')], [shell]);
  return [...G('shell', T(0, shell)), ...G('foot', T(0, ...footL)), ...G('spiral', T(1, spC)), ...G('stalkR', T(1, s1, eyes[0])), ...G('stalkL', T(1, s2, eyes[1])), ...G('shell', T(2, ...ridges)), ...G('foot', T(2, mouth, ...footD)), ...G('trail', T(2, ...trail)), ...G('feeler', T(2, ...low))];
};

// ---------------------------------------------------------------- third eye (eye with rays)
const thirdEye = () => {
  const lidU = P1('M 0.66 0 C 0.5 0.22 0.28 0.36 0 0.36'), lidL = P1('M 0.66 0 C 0.5 -0.18 0.28 -0.3 0 -0.3');
  const U = symOpen(rev(lidU)), L = symOpen(rev(lidL));
  const outerU = symOpen(P1('M 0 0.47 C 0.34 0.47 0.6 0.26 0.8 0.0'));
  const outerL = symOpen(P1('M 0 -0.4 C 0.34 -0.4 0.6 -0.2 0.8 0.0'));
  const iris = circle(0, 0.03, .25), ring = circle(0, 0.03, .17), pupil = circle(0, 0.03, .085);
  const hl = arc(0, 0.03, .21, 1.9, 2.6);
  // keep iris inside the lids
  const keepIn = pl => { const parts = []; let cur = []; pl.forEach(p => { const inside = p[1] < lidY(p[0], 1) && p[1] > lidY(p[0], -1); if(inside) cur.push(p); else { if(cur.length > 1) parts.push(cur); cur = []; } }); if(cur.length > 1) parts.push(cur); return parts; };
  const lidY = (x, s) => { const pl = s > 0 ? U : L; let best = pl[0]; pl.forEach(q => { if(Math.abs(q[0] - x) < Math.abs(best[0] - x)) best = q; }); return best[1]; };
  const rays = []; const N = 28;
  for(let k = 0; k < N; k++){ const a = k / N * TAU + Math.PI / N, long = k % 2 === 0, c = Math.cos(a), s = Math.sin(a);
    const r0x = .92, r0y = .58, r1 = long ? 1.0 : .82, p0 = [c * r0x, s * r0y], p1 = [c * (r0x + .26 * r1) * 1.0, s * (r0y + .34 * r1)];
    (long ? rays : rays).push([long, P1(`M ${p0[0]} ${p0[1]} L ${p1[0]} ${p1[1]}`)]); }
  const tips = rays.filter(r => r[0]).map(r => { const e = r[1][r[1].length - 1]; return circle(e[0] * 1.07, e[1] * 1.07, .025); });
  const rl = rays.filter(r => r[0]).map(r => r[1]), rs = rays.filter(r => !r[0]).map(r => r[1]);
  return [...G('lids', T(0, U, L)), ...G('iris', T(1, ...keepIn(iris))), ...G('pupil', T(1, pupil)), ...G('lids', T(1, outerU, outerL)), ...G('raysLong', T(1, ...rl)), ...G('iris', T(2, ...keepIn(ring), hl)), ...G('raysShort', T(2, ...rs)), ...G('tips', T(2, ...tips))];
};

// ---------------------------------------------------------------- alien head
const alien = () => {
  const head = sym(P1('M 0 0.95 C 0.44 0.95 0.7 0.68 0.7 0.3 C 0.7 -0.02 0.44 -0.42 0.22 -0.64 C 0.13 -0.72 0.06 -0.74 0 -0.74'));
  const eye = P1('M 0.08 0.1 C 0.08 0.32 0.36 0.48 0.56 0.4 C 0.66 0.34 0.58 0.18 0.44 0.08 C 0.3 -0.02 0.1 -0.06 0.08 0.1 Z');
  const glint = arc(0.42, 0.3, .07, 1.7, 2.8);
  const mouth = symOpen(P1('M 0 -0.47 C 0.05 -0.47 0.09 -0.46 0.12 -0.44'));
  const nose = both(P1('M 0.03 -0.24 C 0.04 -0.26 0.05 -0.27 0.06 -0.27'));
  const neck = both(P1('M 0.13 -0.69 C 0.12 -0.78 0.12 -0.86 0.14 -0.94'));
  const collar = symOpen(P1('M 0 -0.96 C 0.12 -0.96 0.3 -0.98 0.5 -1.08'));
  const brow = symOpen(P1('M 0 0.72 C 0.2 0.72 0.36 0.66 0.48 0.56'));
  const temple = both(P1('M 0.6 0.52 C 0.56 0.6 0.5 0.66 0.42 0.7'));
  const cheek = both(P1('M 0.5 -0.06 C 0.42 -0.2 0.34 -0.3 0.24 -0.38'));
  const halo = [arc(0, 0.3, 1.0, .35, Math.PI - .35, .92)];
  return [...G('head', T(0, head)), ...GS('eye', T(0, ...both(eye))), ...G('mouth', T(1, mouth)), ...T(1, ...neck, collar), ...GS('glint', T(2, ...both(glint))), ...G('head', T(2, ...nose, ...temple, ...cheek)), ...G('brow', T(2, brow)), ...G('halo', T(2, ...halo))];
};

// ---------------------------------------------------------------- machine elf (jester-like DMT entity)
const machineElf = () => {
  const face = sym(P1('M 0 0.3 C 0.24 0.3 0.4 0.18 0.42 -0.06 C 0.44 -0.32 0.24 -0.56 0 -0.6'));
  const band = symOpen(P1('M 0 0.36 C 0.22 0.36 0.4 0.3 0.5 0.2'));
  // hat: centre spike + two side spikes curling out, each ending in a bell
  const sideOut = P1('M 0.5 0.2 C 0.66 0.3 0.84 0.46 0.86 0.66 C 0.88 0.8 0.8 0.86 0.72 0.8');
  const sideIn = P1('M 0.26 0.48 C 0.42 0.52 0.62 0.6 0.72 0.8');
  const midR = P1('M 0.26 0.48 C 0.22 0.64 0.12 0.8 0.0 0.98');
  const hat = [sideOut, sideIn, midR];
  const bellR = circle(0.7, 0.86, .055), bellC = circle(0, 1.04, .06);
  const eyeS = (x) => spiral(x, 0.02, .11, .01, Math.PI * .6, x > 0 ? -1.8 : 1.8);
  const eyeL = (x) => ellipse(x, 0.02, .13, .1);
  const grin = symOpen(P1('M 0 -0.26 C 0.14 -0.26 0.26 -0.2 0.33 -0.1'));
  const grinL = symOpen(P1('M 0 -0.38 C 0.16 -0.38 0.28 -0.26 0.33 -0.1'));
  const teeth = [-.2, -.1, 0, .1, .2].map(x => P1(`M ${x} ${-0.26 - Math.pow(Math.abs(x), 2) * -1.0 + 0.0} L ${x * 1.05} ${-0.36 + Math.abs(x) * .45}`));
  const ruffHalf = []; for(let k = 0; k <= 8; k++){ const x = k * .08; ruffHalf.push([x, -0.6 - Math.abs(x) * .1 - (k % 2 ? .14 : 0)]); }
  const ruff = symOpen(P1('M ' + ruffHalf.map(p => p.join(' ')).join(' L ')));
  const ruffTop = symOpen(P1('M 0 -0.56 C 0.3 -0.56 0.5 -0.6 0.66 -0.66'));
  const diamonds = [[0, 0.62, .07], [0.36, 0.44, .045], [-0.36, 0.44, .045], [0.66, 0.6, .04], [-0.66, 0.6, .04]].map(([x, y, r]) => P1(`M ${x} ${y + r * 1.4} L ${x + r} ${y} L ${x} ${y - r * 1.4} L ${x - r} ${y} Z`));
  const cheeks = [sparkle(0.27, -0.08, .05), sparkle(-0.27, -0.08, .05)];
  const brows = both(P1('M 0.08 0.17 C 0.14 0.22 0.24 0.22 0.3 0.15'));
  const nose = P1('M 0 0.08 L 0.035 -0.08 L 0 -0.1');
  const aura = [sparkle(0.92, 0.18, .07), sparkle(-0.92, 0.18, .07), sparkle(0.82, -0.3, .05), sparkle(-0.82, -0.3, .05)];
  return [...G('face', T(0, face)), ...GS('horn', T(0, sideOut, sideIn, mir(sideOut), mir(sideIn))), ...G('spike', T(0, midR, mir(midR))), ...G('ruff', T(0, ruff)), ...G('face', T(1, band)), ...G('hornR', T(1, bellR)), ...G('hornL', T(1, mir(bellR))), ...G('spike', T(1, bellC)),
    ...GS('eye', T(1, eyeL(0.18), eyeL(-0.18))), ...G('grin', T(1, grin, grinL)), ...G('ruff', T(1, ruffTop)), ...G('aura', T(1, ...aura)), ...G('spiralR', T(2, eyeS(0.18))), ...G('spiralL', T(2, eyeS(-0.18))),
    ...G('spike', T(2, diamonds[0])), ...GS('horn', T(2, ...diamonds.slice(1))), ...G('face', T(2, ...cheeks, ...brows, nose))];
};

// ---------------------------------------------------------------- cosmic cat
const cosmicCat = () => {
  const half = P1('M 0 0.6 C 0.08 0.6 0.15 0.62 0.21 0.66 L 0.33 0.9 C 0.38 0.76 0.4 0.62 0.39 0.5 C 0.39 0.36 0.34 0.26 0.25 0.19 ' +
    'C 0.38 0.08 0.5 -0.16 0.52 -0.46 C 0.54 -0.7 0.46 -0.86 0.3 -0.9 C 0.2 -0.92 0.1 -0.92 0 -0.92');
  const body = sym(half);
  const tail = P1('M 0.44 -0.82 C 0.72 -0.94 0.92 -0.78 0.86 -0.54 C 0.82 -0.38 0.7 -0.32 0.72 -0.16');
  const tailT = curlEnd(tail, .05, .9, -1);
  const tailS = tube(tail.concat(tailT.slice(1)), .045, .02)[0];
  const earIn = both(P1('M 0.24 0.68 L 0.31 0.82 C 0.33 0.74 0.34 0.66 0.33 0.6'));
  const chin = symOpen(P1('M 0 0.17 C 0.1 0.17 0.18 0.18 0.25 0.19'));
  const legs = both(P1('M 0.07 -0.92 C 0.09 -0.7 0.11 -0.45 0.15 -0.18'));
  const paws = both(P1('M 0.07 -0.92 C 0.1 -0.86 0.2 -0.86 0.24 -0.9'));
  const eyes = both(ellipse(0.15, 0.4, .07, .05, .2)), pup = both(ellipse(0.15, 0.4, .012, .045, .1));
  const nose = P1('M -0.035 0.3 L 0.035 0.3 L 0 0.26 Z');
  const mouth = symOpen(P1('M 0 0.26 C 0 0.23 0.04 0.21 0.07 0.23'));
  const whisk = [P1('M 0.12 0.28 C 0.3 0.3 0.46 0.34 0.58 0.38'), P1('M 0.12 0.25 C 0.3 0.24 0.46 0.22 0.6 0.22')].flatMap(both);
  const moon = P1('M 0.3 -0.12 C 0.12 -0.12 0.02 -0.3 0.08 -0.46 C 0.12 -0.58 0.24 -0.64 0.36 -0.62 C 0.24 -0.56 0.18 -0.44 0.2 -0.32 C 0.22 -0.2 0.26 -0.14 0.3 -0.12 Z');
  const stars = [sparkle(-0.26, -0.18, .07), sparkle(-0.14, -0.52, .045), sparkle(0.34, -0.36, .04), circle(-0.32, -0.42, .015), circle(0.0, -0.1, .015), circle(-0.06, -0.7, .015), circle(0.3, -0.74, .015)];
  const front = [body];
  return [...G('body', T(0, body)), ...G('tail', T(0, ...clip(tailS, [body]))), ...GS('eye', T(1, ...eyes)), ...G('mouth', T(1, nose, mouth)), ...G('body', T(1, chin)), ...G('body', T(2, ...earIn)), ...GS('eye', T(2, ...pup)), ...GS('whisk', T(2, ...whisk)), ...G('moon', T(2, moon)), ...G('stars', T(2, ...stars)), ...G('body', T(2, ...paws))];
};

export default [
  { name: 'snail', tags: ['creature', 'organic', 'psy'], build: snail, rig: { parts: [
    { name: 'foot', pivot: [-0.92, -0.5], anim: [A('wave', .015, 'beat', 'time', 0, [0, 1], { k: 1.5 })] },
    { name: 'shell', parent: 'foot', pivot: [-0.12, -0.36], anim: [A('pulse', .04, 'beat', 'kick', 0, [0, 1])] },
    { name: 'spiral', parent: 'shell', pivot: [-0.12, 0.2], anim: [A('spin', -6.28, '2bar')] },
    { name: 'stalkR', parent: 'foot', pivot: [0.8, 0.0], anim: [A('sway', .18, 'bar', 'snare', 0), A('wave', .02, 'beat', 'hat', 0)] },
    { name: 'stalkL', parent: 'foot', pivot: [0.73, 0.0], anim: [A('sway', .16, 'bar', 'mid', .35)] },
    { name: 'feeler', parent: 'foot', pivot: [0.93, -0.12], anim: [A('sway', .3, 'half', 'hat')] },
    { name: 'trail', pivot: [-0.5, -0.75], anim: [A('draw', 1, '2bar')] } ] } },
  { name: 'third-eye', tags: ['psy', 'symbol', 'cosmic'], build: thirdEye, rig: { parts: [
    { name: 'lids', pivot: [0, 0.03], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'iris', parent: 'lids', pivot: [0, 0.03], anim: [A('orbit', .05, '2bar', 'time')] },
    { name: 'pupil', parent: 'iris', pivot: [0, 0.03], anim: [A('pulse', .35, 'beat', 'kick')] },
    { name: 'raysLong', pivot: [0, 0], anim: [A('pulse', .1, 'beat', 'kick')] },
    { name: 'tips', parent: 'raysLong', pivot: [0, 0], anim: [A('flicker', 1, 'half', 'hat')] },
    { name: 'raysShort', pivot: [0, 0], anim: [A('sway', .08, 'bar', 'mid'), A('pulse', .08, 'beat', 'snare')] } ] } },
  { name: 'alien-head', tags: ['cosmic', 'creature'], build: alien, rig: { parts: [
    { name: 'head', pivot: [0, -0.7], anim: [A('sway', .05, '2bar', 'time')] },
    { name: 'eyeR', parent: 'head', pivot: [0.33, 0.2], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', parent: 'head', pivot: [-0.33, 0.2], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'glintR', parent: 'eyeR', pivot: [0.42, 0.3], anim: [A('flicker', 1, 'half', 'hat')] }, { name: 'glintL', parent: 'eyeL', pivot: [-0.42, 0.3], anim: [A('flicker', 1, 'half', 'hat', .5)] },
    { name: 'mouth', parent: 'head', pivot: [0, -0.46], anim: [A('pulse', .4, 'beat', 'bass', 0, [1, 0])] },
    { name: 'brow', parent: 'head', pivot: [0, 0.68], anim: [A('bob', .03, 'beat', 'kick', 0, [0, 1])] },
    { name: 'halo', pivot: [0, 0.3], anim: [A('draw', 1, '2bar'), A('pulse', .04, 'beat', 'kick')] } ] } },
  { name: 'machine-elf', tags: ['psy', 'creature'], build: machineElf, rig: { parts: [
    { name: 'face', pivot: [0, -0.6], anim: [A('pulse', .04, 'beat', 'kick', 0, [0, 1])] },
    { name: 'hornR', parent: 'face', pivot: [0.45, 0.3], anim: [A('wave', .06, 'bar', 'mid', 0, null, { k: .8 })] },
    { name: 'hornL', parent: 'face', pivot: [-0.45, 0.3], anim: [A('wave', .06, 'bar', 'mid', .5, null, { k: .8 })] },
    { name: 'spike', parent: 'face', pivot: [0, 0.4], anim: [A('sway', .1, 'beat', 'hat')] },
    { name: 'eyeR', parent: 'face', pivot: [0.18, 0.02], anim: [A('pulse', .15, 'beat', 'snare')] }, { name: 'eyeL', parent: 'face', pivot: [-0.18, 0.02], anim: [A('pulse', .15, 'beat', 'snare')] },
    { name: 'spiralR', parent: 'eyeR', pivot: [0.18, 0.02], anim: [A('spin', -6.28, 'bar')] }, { name: 'spiralL', parent: 'eyeL', pivot: [-0.18, 0.02], anim: [A('spin', 6.28, 'bar')] },
    { name: 'grin', parent: 'face', pivot: [0, -0.3], anim: [A('pulse', .15, 'beat', 'kick', 0, [1, 0])] },
    { name: 'ruff', pivot: [0, -0.62], anim: [A('wave', .025, 'half', 'hat', 0, [0, 1], { k: 3 })] },
    { name: 'aura', pivot: [0, 0], anim: [A('spin', 6.28, 16), A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'cosmic-cat', tags: ['cosmic', 'creature', 'psy'], build: cosmicCat, rig: { parts: [
    { name: 'tail', pivot: [0.44, -0.82], anim: [A('wave', .07, 'bar', 'mid', 0, null, { k: .7 })] },
    { name: 'eyeR', pivot: [0.15, 0.4], anim: [A('blink', 1, 'bar', 'snare')] }, { name: 'eyeL', pivot: [-0.15, 0.4], anim: [A('blink', 1, 'bar', 'snare')] },
    { name: 'whiskR', pivot: [0.12, 0.27], anim: [A('sway', .1, 'half', 'hat')] }, { name: 'whiskL', mirror: 'whiskR', pivot: [-0.12, 0.27] },
    { name: 'mouth', pivot: [0, 0.28], anim: [A('pulse', .15, 'beat', 'bass')] },
    { name: 'moon', pivot: [0.22, -0.37], anim: [A('sway', .25, '2bar', 'time')] },
    { name: 'stars', pivot: [-0.1, -0.4], anim: [A('pulse', .08, 'beat', 'kick'), A('flicker', 1, 'half', 'hat')] } ] } },
];
