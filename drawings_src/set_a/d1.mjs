// set A, batch 1: amanita, psilocybe cluster, lotus, fern, blooming cactus
import { G, A, layeredEach, tube, P1, path, arc, circle, spiral, curlEnd, trim, offset, sym, symOpen, both, mir, rev, ellipse, leaf, thru, rot, sc, move, pt, at, clip, clipAll, layered, TAU } from './lib.mjs';

const T = (t, ...pls) => pls.filter(Boolean).map(p => [t, p]);

// ---------------------------------------------------------------- amanita
const amanita = () => {
  const cap = sym(P1('M 0 0.82 C 0.44 0.82 0.84 0.52 0.92 0.14 C 0.94 0.04 0.88 -0.01 0.78 -0.01 C 0.5 0.0 0.26 -0.01 0 -0.01'));
  const gill = P1('M 0.8 -0.01 C 0.62 -0.09 0.4 -0.12 0.17 -0.11');
  const stem = symOpen(P1('M 0 -0.95 C 0.12 -0.95 0.28 -0.92 0.29 -0.82 C 0.3 -0.73 0.2 -0.7 0.17 -0.64 C 0.15 -0.45 0.15 -0.3 0.17 -0.11'));
  const skirt = symOpen(P1('M 0 -0.42 Q 0.07 -0.36 0.135 -0.42 Q 0.2 -0.36 0.27 -0.4 C 0.26 -0.32 0.21 -0.26 0.16 -0.23'));
  const stemC = clip(stem, [sym(P1('M 0 -0.42 Q 0.07 -0.36 0.135 -0.42 Q 0.2 -0.36 0.27 -0.4 C 0.26 -0.32 0.21 -0.26 0.16 -0.23 L 0 -0.23'))]);
  const spots = [[0, 0.62, .1, .075, 0], [0.38, 0.6, .075, .06, -.5], [-0.38, 0.6, .075, .06, .5], [0.62, 0.32, .07, .055, -.9], [-0.62, 0.32, .07, .055, .9],
    [0.22, 0.3, .065, .05, -.2], [-0.22, 0.3, .065, .05, .2], [0.8, 0.12, .04, .032, -1.2], [-0.8, 0.12, .04, .032, 1.2], [0.47, 0.13, .045, .036, 0], [-0.47, 0.13, .045, .036, 0]];
  const gl = seq => seq;
  const gills = [0.25, 0.4, 0.55, 0.68].flatMap(x => both(P1(`M ${x} -0.01 Q ${x * .96} -0.05 ${x * .9} ${-0.11 + (x - .2) * .12}`)));
  const grass = both(P1('M 0.34 -0.95 Q 0.4 -0.84 0.48 -0.78')).concat(both(P1('M 0.4 -0.95 Q 0.5 -0.88 0.6 -0.87')), both(P1('M 0.3 -0.95 Q 0.33 -0.86 0.31 -0.8')));
  const volva = [symOpen(P1('M 0 -0.76 C 0.1 -0.76 0.19 -0.74 0.26 -0.7')), symOpen(P1('M 0 -0.71 Q 0.06 -0.68 0.1 -0.72 Q 0.14 -0.68 0.2 -0.69'))].slice(0, 1);
  const grassR = [P1('M 0.34 -0.95 Q 0.4 -0.84 0.48 -0.78'), P1('M 0.4 -0.95 Q 0.5 -0.88 0.6 -0.87'), P1('M 0.3 -0.95 Q 0.33 -0.86 0.31 -0.8')];
  return [...G('cap', T(0, cap)), ...T(0, ...stemC), ...G('cap', T(1, ...both(gill))), ...G('skirt', T(1, skirt)), ...G('spots', T(1, ...spots.map(s => ellipse(...s)))),
    ...G('gills', T(2, ...gills)), ...T(2, ...volva), ...G('grassR', T(2, ...grassR)), ...G('grassL', T(2, ...grassR.map(mir)))];
};

// ---------------------------------------------------------------- psilocybe cluster
function shroom(bx, by, tx, ty, bend, cw, ch, lean){
  const spine = P1(`M ${bx} ${by} C ${bx + bend} ${by + (ty - by) * .35} ${tx - bend * .6} ${by + (ty - by) * .7} ${tx} ${ty}`);
  const half = 'M 0 1.0 C 0.06 1.0 0.1 0.97 0.13 0.92 C 0.34 0.88 0.62 0.72 0.78 0.38 C 0.86 0.2 0.9 0.08 0.98 0.03 C 0.9 -0.03 0.72 0.01 0.52 0.06 C 0.32 0.1 0.16 0.12 0 0.12';
  const xform = pl => rot(pl.map(([x, y]) => [x * cw, (y - 0.1) * ch]), lean).map(([x, y]) => [x + tx, y + ty]);
  const cap = xform(sym(P1(half)));
  const gills = [0.3, 0.5, 0.7, -0.3, -0.5, -0.7].map(x => xform(P1(`M ${x * .35} 0.11 L ${x * 1.08} ${0.12 - Math.abs(x) * .05}`)));
  const w = .028, s = spine;
  const L = offset(s, w), R = offset(s, -w);
  const stem = clipAll([L, R], [cap]);
  const ring = clipAll([P1(`M ${pt(L, .72)} L ${pt(R, .72)}`.replace(/,/g, ' '))], [cap]);
  return { cap, gills, stem, base: [pt(L, 0), pt(R, 0)], ring };
}
const psilocybe = () => {
  const a = shroom(0.02, -0.82, -0.04, 0.42, .2, .36, .46, .08);
  const b = shroom(-0.12, -0.82, -0.52, 0.02, -.16, .29, .36, .42);
  const c = shroom(0.14, -0.84, 0.5, -0.16, .14, .26, .32, -.5);
  const fr = [a.cap];
  const bs = [b.cap].concat(), cs = [c.cap];
  const capB = clip(b.cap, [a.cap]), capC = clip(c.cap, [a.cap]);
  const stB = clipAll(b.stem, [a.cap, ...a.stem.length ? [] : []]), stC = clipAll(c.stem, [a.cap]);
  const ground = P1('M -0.85 -0.88 C -0.5 -0.78 -0.25 -0.8 0 -0.82 C 0.3 -0.84 0.55 -0.78 0.85 -0.88');
  const groundD = [P1('M -0.6 -0.92 C -0.3 -0.88 0.25 -0.9 0.6 -0.93')];
  return [...G('capA', T(0, a.cap)), ...G('shroomB', T(0, ...capB)), ...G('shroomC', T(0, ...capC)), ...G('shroomA', T(0, ...a.stem)), ...G('shroomB', T(0, ...stB)), ...G('shroomC', T(0, ...stC)),
    ...T(1, ground), ...G('shroomB', T(1, ...clipAll(b.gills, [a.cap]))), ...G('capA', T(1, ...a.gills)), ...G('shroomC', T(1, ...clipAll(c.gills, [a.cap]))),
    ...T(2, ...groundD), ...G('shroomA', T(2, ...a.ring)), ...G('shroomB', T(2, ...b.ring)), ...G('shroomC', T(2, ...c.ring)), ...G('swirlR', T(2, spiral(0.62, 0.55, .07, .01, 0, 1.6))), ...G('swirlL', T(2, spiral(-0.66, 0.6, .05, .008, Math.PI, -1.6)))];
};

// ---------------------------------------------------------------- lotus
const lotus = () => {
  const c = leaf(0, -0.3, 0, 0.88, .27);
  const p1 = leaf(0.04, -0.34, 0.5, 0.62, .2, .05), p1m = mir(p1);
  const p2 = leaf(0.06, -0.36, 0.86, 0.22, .17, .08), p2m = mir(p2);
  const p3 = leaf(0.06, -0.38, 0.95, -0.22, .12, .05), p3m = mir(p3);
  const each = layeredEach([c, p1, p1m, p2, p2m, p3, p3m]);
  const veins = [P1('M 0 -0.18 C 0.0 0.2 0.0 0.45 0 0.62'), P1('M 0.1 -0.2 C 0.2 0.0 0.28 0.25 0.36 0.42'), P1('M 0.16 -0.24 C 0.4 -0.06 0.55 0.06 0.66 0.14')]
    .flatMap((v, i) => i ? both(v) : [v]);
  const veinsC = [veins[0], ...clipAll(veins.slice(1), [c])];
  const water = [P1('M -0.95 -0.5 C -0.5 -0.44 -0.25 -0.56 0 -0.5 C 0.25 -0.44 0.5 -0.56 0.95 -0.5')];
  const rip = [P1('M -0.7 -0.66 C -0.35 -0.62 -0.15 -0.7 0.1 -0.66'), P1('M 0.25 -0.68 C 0.45 -0.65 0.6 -0.7 0.75 -0.67'), P1('M -0.4 -0.8 C -0.15 -0.77 0.1 -0.83 0.4 -0.8')];
  const dots = [circle(0, 1.0, .03), circle(0.3, 0.92, .02), circle(-0.3, 0.92, .02)];
  const pn = ['centre', 'p1R', 'p1L', 'p2R', 'p2L', 'p3R', 'p3L'];
  return [...each.flatMap((ls, i) => G(pn[i], T(0, ...ls))), ...G('water', T(1, ...clipAll(water, [c, p1, p1m, p2, p2m, p3, p3m]))), ...G('dots', T(1, ...dots)),
    ...G('centre', T(2, veinsC[0])), ...veinsC.slice(1).map(v => { const e = v[v.length - 1]; return [2, v, (e[1] > 0.3 ? 'p1' : 'p2') + (e[0] > 0 ? 'R' : 'L')]; }), ...G('ripples', T(2, ...rip))];
};

// ---------------------------------------------------------------- fern unrolling
const fern = () => {
  const stalk = P1('M 0.12 -0.98 C 0.16 -0.62 -0.36 -0.36 -0.36 0.08 C -0.36 0.5 -0.06 0.76 0.24 0.76');
  const curl = curlEnd(stalk, .3, 2.2, -1);
  const main = stalk.concat(curl.slice(1));
  const inner = offset(trim(main, 0, .6), -.04);
  const lfs = [], vn = [];
  for(let k = 0; k < 12; k++){ const t = .1 + k * .045, len = .3 - k * .019;
    [1, -1].forEach(side => {
      const q = at(main, t), a = Math.atan2(q.t[1], q.t[0]) + side * .95, p = q.p;
      const tip = [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len];
      lfs.push(leaf(p[0], p[1], tip[0], tip[1], len * .13, .12 * side));
    }); }
  const band = tube(trim(main, 0, .66), .03, .03)[0];
  const disk = trim(curl, 0, .5), lfSide = lfs.map((l, i) => clip(l, [band, disk]).filter(p => p.length > 20).map(p => [1, p, i % 2 ? 'leavesL' : 'leavesR'])).flat(), vnC = [];
  const knobs = [];
  for(let k = 0; k < 10; k++){ const t = .66 + k * .022, q = at(main, t), l = .07 * (1 - k * .07);
    const nx = -q.t[1], ny = q.t[0], a = Math.atan2(ny, nx) - .5;
    knobs.push(P1(`M ${q.p[0] + nx * .01} ${q.p[1] + ny * .01} Q ${q.p[0] + nx * l * .6} ${q.p[1] + ny * l * .6} ${q.p[0] + Math.cos(a) * l} ${q.p[1] + Math.sin(a) * l}`)); }
  const small = P1('M 0.14 -0.98 C 0.22 -0.75 0.46 -0.62 0.56 -0.42');
  const sc2 = curlEnd(small, .1, 1.7, 1);
  return [...G('frond', T(0, main)), ...lfSide, ...G('sprout', T(1, small.concat(sc2.slice(1)))), ...G('frond', T(1, inner)), ...G('knobs', T(2, ...clipAll(knobs, [disk])))];
};

// ---------------------------------------------------------------- blooming cactus
const cactus = () => {
  const body = P1('M -0.18 -0.86 L -0.18 -0.5 C -0.4 -0.5 -0.62 -0.46 -0.62 -0.22 L -0.62 -0.06 C -0.62 0.08 -0.42 0.08 -0.42 -0.06 L -0.42 -0.2 C -0.42 -0.28 -0.36 -0.3 -0.18 -0.3 ' +
    'L -0.18 0.5 C -0.18 0.74 0.18 0.74 0.18 0.5 L 0.18 0.0 C 0.32 0.0 0.38 0.02 0.38 0.14 L 0.38 0.28 C 0.38 0.42 0.6 0.42 0.6 0.28 L 0.6 0.04 C 0.6 -0.16 0.4 -0.22 0.18 -0.22 L 0.18 -0.86');
  const bloom = (x, y, s) => { const ps = [[90, .26], [58, .22], [122, .22], [30, .16], [150, .16]].map(([d, l]) => { const a = d * Math.PI / 180; return leaf(x, y, x + Math.cos(a) * l * s, y + Math.sin(a) * l * s, l * s * .32); });
    return { shapes: ps, lines: layered(ps), stamen: [P1(`M ${x} ${y} L ${x} ${y + .15 * s}`)] }; };
  const f1 = bloom(0, 0.66, 1), f2 = bloom(0.49, 0.38, .7), f3 = bloom(-0.52, 0.04, .55);
  const front = [...f1.shapes, ...f2.shapes, ...f3.shapes];
  const pot = P1('M -0.42 -0.86 L 0.42 -0.86 L 0.34 -1.18 L -0.34 -1.18 Z');
  const rim = P1('M -0.46 -0.86 L 0.46 -0.86');
  const ribs = [P1('M -0.06 -0.84 L -0.06 0.56'), P1('M 0.07 -0.84 L 0.07 0.56'), P1('M 0.49 -0.12 C 0.49 0.0 0.49 0.18 0.49 0.33'), P1('M -0.52 -0.36 C -0.52 -0.2 -0.52 -0.08 -0.52 0.02')];
  const spines = [];
  [[-0.18, -0.6], [-0.18, -0.1], [-0.18, 0.3], [0.18, -0.6], [0.18, 0.2], [0.6, -0.04], [-0.62, -0.28]].forEach(([x, y]) => { const s = x > 0 ? 1 : -1;
    spines.push(P1(`M ${x + s * .01} ${y} L ${x + s * .08} ${y + .05}`), P1(`M ${x + s * .01} ${y} L ${x + s * .08} ${y - .04}`)); });
  return [...G('body', T(0, ...clip(body, front))), ...T(0, pot), ...G('bloom1', T(1, ...f1.lines)), ...G('bloom2', T(1, ...f2.lines)), ...G('bloom3', T(1, ...f3.lines)),
    ...G('body', T(2, ...clipAll(ribs, front))), ...G('spines', T(2, ...spines)), ...G('stamen1', T(2, ...f1.stamen)), ...G('stamen2', T(2, ...f2.stamen))];
};

export default [
  { name: 'amanita', tags: ['organic', 'psy'], build: amanita, rig: { parts: [
    { name: 'cap', pivot: [0, -0.02], anim: [A('pulse', .05, 'beat', 'kick', 0, [0, 1]), A('sway', .03, '2bar', 'time')] },
    { name: 'gills', parent: 'cap', pivot: [0, -0.08], anim: [A('emit', .35, 'bar', 'hat', 0, [0, -1])] },
    { name: 'spots', parent: 'cap', pivot: [0, 0.4], anim: [A('flicker', 1, 'half', 'hat')] },
    { name: 'skirt', pivot: [0, -0.23], anim: [A('wave', .03, 'bar', 'mid', 0, [1, 0], { k: 1.5 })] },
    { name: 'grassR', pivot: [0.34, -0.95], anim: [A('sway', .3, '2bar', 'time', 0)] },
    { name: 'grassL', pivot: [-0.34, -0.95], anim: [A('sway', .3, '2bar', 'time', .4)] } ] } },
  { name: 'psilocybe-cluster', tags: ['organic', 'psy'], build: psilocybe, rig: { parts: [
    { name: 'shroomA', pivot: [0.02, -0.82], anim: [A('wave', .07, '2bar', 'time', 0, [1, 0], { k: .4 })] },
    { name: 'capA', parent: 'shroomA', pivot: [-0.04, 0.42], anim: [A('pulse', .06, 'beat', 'kick')] },
    { name: 'shroomB', pivot: [-0.12, -0.82], anim: [A('wave', .08, '2bar', 'mid', .3, [1, 0], { k: .4 })] },
    { name: 'shroomC', pivot: [0.14, -0.84], anim: [A('wave', .08, '2bar', 'bass', .6, [1, 0], { k: .4 })] },
    { name: 'swirlR', pivot: [0.62, 0.55], anim: [A('spin', -6.28, '2bar')] },
    { name: 'swirlL', pivot: [-0.66, 0.6], anim: [A('spin', 6.28, '2bar')] } ] } },
  { name: 'lotus', tags: ['organic', 'symbol', 'psy'], build: lotus, rig: { parts: [
    { name: 'centre', pivot: [0, -0.3], anim: [A('pulse', .06, 'beat', 'kick', 0, [0, 1])] },
    { name: 'p1R', pivot: [0.04, -0.34], anim: [A('flap', -.06, 'bar', 'time', .1)] }, { name: 'p1L', mirror: 'p1R', pivot: [-0.04, -0.34] },
    { name: 'p2R', pivot: [0.06, -0.36], anim: [A('flap', -.07, 'bar', 'time', .2)] }, { name: 'p2L', mirror: 'p2R', pivot: [-0.06, -0.36] },
    { name: 'p3R', pivot: [0.06, -0.38], anim: [A('flap', -.05, 'bar', 'time', .3)] }, { name: 'p3L', mirror: 'p3R', pivot: [-0.06, -0.38] },
    { name: 'water', pivot: [-0.95, -0.5], anim: [A('wave', .02, 'bar', 'mid', 0, [0, 1], { k: 2 })] },
    { name: 'ripples', pivot: [0, -0.75], anim: [A('draw', 1, '2bar')] },
    { name: 'dots', pivot: [0, 1.0], anim: [A('emit', .3, 'bar', 'snare', 0, [0, 1]), A('flicker', 1, 'half', 'hat')] } ] } },
  { name: 'fern-unrolling', tags: ['organic', 'psy'], build: fern, rig: { parts: [
    { name: 'frond', pivot: [0.12, -0.98], anim: [A('wave', .05, '2bar', 'time', 0, null, { k: .5 })] },
    { name: 'leavesR', parent: 'frond', pivot: [-0.2, -0.2], anim: [A('wave', .025, 'beat', 'hat', 0, null, { k: 2 })] },
    { name: 'leavesL', parent: 'frond', pivot: [-0.2, -0.2], anim: [A('wave', .025, 'beat', 'hat', .5, null, { k: 2 })] },
    { name: 'knobs', parent: 'frond', pivot: [0.24, 0.47], anim: [A('pulse', .1, 'beat', 'kick')] },
    { name: 'sprout', pivot: [0.14, -0.98], anim: [A('wave', .06, 'bar', 'mid', .5, null, { k: .6 })] } ] } },
  { name: 'blooming-cactus', tags: ['organic'], build: cactus, rig: { parts: [
    { name: 'body', pivot: [0, -0.86], anim: [A('wave', .025, '2bar', 'time', 0, [1, 0], { k: .3 })] },
    { name: 'bloom1', parent: 'body', pivot: [0, 0.66], anim: [A('pulse', .18, 'beat', 'kick')] },
    { name: 'bloom2', parent: 'body', pivot: [0.49, 0.38], anim: [A('pulse', .2, 'beat', 'snare')] },
    { name: 'bloom3', parent: 'body', pivot: [-0.52, 0.04], anim: [A('pulse', .2, 'half', 'hat')] },
    { name: 'stamen1', parent: 'bloom1', pivot: [0, 0.74], anim: [A('emit', .3, 'bar', 'hat', 0, [0, 1])] },
    { name: 'stamen2', parent: 'bloom2', pivot: [0.49, 0.44], anim: [A('emit', .25, 'bar', 'hat', .5, [.4, 1])] },
    { name: 'spines', parent: 'body', pivot: [0, 0], anim: [A('flicker', 1, 'half', 'hat')] } ] } },
];
