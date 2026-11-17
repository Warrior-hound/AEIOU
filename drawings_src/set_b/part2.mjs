// set_b part 2: astronaut, speakers, DJ, hands, glowsticks, heart bolt, pyramid eye, eye hand
import { TAU, P1, path, smooth, poly, arc, circle, ellipse, spiral, at, offset, trim, mv, sc, rot, mx, rev, sym, curlEnd, tube, leaf,
  sparkle, rrect, seq, band, xsAt, inPoly, cut, behind, hideItems, layers, union, B, resample, plen, xf } from './lib.mjs';
import { D, an, both, symOpen } from './drawings.mjs';
const PI = Math.PI;

// ------------------------------------------------------------------ shared: open hand (local: wrist at 0,0, fingers up, thumb on +x)
export function handParts(spread = 8, k = 1, opt = {}){
  const palm = smooth([[-0.1, 0], [0.1, 0], [0.15, 0.17], [0.14, 0.32], [0, 0.35], [-0.14, 0.32], [-0.15, 0.15]], true);
  const fx = [-0.105, -0.035, 0.035, 0.105], fl = [0.2, 0.25, 0.27, 0.24], fa = [-1.5, -0.5, 0.5, 1.5];
  const fingers = fx.map((x, i) => { const a = (90 - fa[i] * spread) * PI / 180, b = [x, 0.26], L = fl[i];
    const e = [b[0] + Math.cos(a) * L, b[1] + Math.sin(a) * L], m = [b[0] + Math.cos(a) * L * 0.5 - Math.sin(a) * 0.008, b[1] + Math.sin(a) * L * 0.5];
    return tube(smooth([b, m, e]), 0.031); });
  const ta = (opt.thumb || 40) * PI / 180;
  const thumb = tube(smooth([[0.09, 0.08], [0.09 + Math.cos(ta) * 0.1, 0.1 + Math.sin(ta) * 0.1], [0.09 + Math.cos(ta + 0.25) * 0.2, 0.1 + Math.sin(ta + 0.25) * 0.2]]), 0.036);
  const arm = opt.arm ? tube(smooth([[0, -opt.arm], [0, -0.02]]), 0.082, 0.088, false) : null;
  const shapes = [palm, ...fingers, thumb].concat(arm ? [arm] : []);
  const S = pl => sc(pl, k);
  const names = ['palm', 'finger', 'finger', 'finger', 'finger', 'thumb', 'arm'];
  const outline = shapes.flatMap((sh, i) => cut(sh, behind(shapes.filter((_, j) => j !== i), 0)).map(q => [0, S(q), names[i]]));
  return { shapes: shapes.map(S), outline };
}

// ------------------------------------------------------------------ ASTRONAUT FLOATING
D('astronaut', ['cosmic', 'creature', 'techno'], () => {
  const a = B();
  const helmet = circle(0, 0.45, 0.28);
  const torso = sym(smooth([[0, 0.2], [0.2, 0.17], [0.27, 0.08], [0.27, -0.12], [0.24, -0.3], [0.27, -0.5], [0.27, -0.62], [0.3, -0.68, 1], [0.34, -0.72], [0.34, -0.79, 1], [0.1, -0.79, 1], [0.1, -0.66], [0.11, -0.5], [0.08, -0.38], [0, -0.33]]));
  const armR = tube(smooth([[0.2, 0.08], [0.38, 0.12], [0.5, 0.3], [0.52, 0.45]]), 0.062), gloveR = circle(0.53, 0.52, 0.085);
  const armL = tube(smooth([[-0.2, 0.06], [-0.38, -0.02], [-0.46, -0.2]]), 0.062), gloveL = circle(-0.47, -0.28, 0.08);
  const pack = rrect(0, 0.0, 0.72, 0.56, 0.06), neck = rrect(0, 0.17, 0.32, 0.07, 0.03);
  const its = layers([
    { o: pack, p: 'pack', items: [[2, P1('M -0.36 0.12 L -0.3 0.12')], [2, P1('M 0.36 0.12 L 0.3 0.12')]] },
    { o: null, p: 'tether', items: [[1, smooth([[-0.36, -0.15], [-0.55, -0.32], [-0.72, -0.2], [-0.68, -0.04], [-0.55, -0.1], [-0.6, -0.36], [-0.8, -0.55], [-0.98, -0.5]])]] },
    { o: torso, p: 'torso', items: [[1, rrect(0, -0.03, 0.2, 0.14, 0.025)], [2, circle(-0.045, -0.03, 0.02)], [2, circle(0.045, -0.03, 0.02)], [2, P1('M -0.245 -0.28 Q 0 -0.31 0.245 -0.28')],
      [2, P1('M 0.105 -0.66 L 0.27 -0.66')], [2, P1('M -0.105 -0.66 L -0.27 -0.66')], [2, arc(0.19, -0.48, 0.05, PI * 1.1, PI * 1.9)], [2, arc(-0.19, -0.48, 0.05, PI * 1.1, PI * 1.9)]] },
    { o: armL, p: 'armL', items: [[2, P1('M -0.43 -0.12 L -0.53 -0.17')]] }, { o: gloveL, p: 'armL' },
    { o: armR, p: 'armR', items: [[2, P1('M 0.44 0.38 L 0.58 0.36')]] }, { o: gloveR, p: 'armR' },
    { o: neck, t: 1, p: 'torso' },
    { o: helmet, p: 'helmet', items: [[1, rrect(0, 0.43, 0.38, 0.27, 0.11)], [2, P1('M -0.13 0.47 Q -0.12 0.53 -0.06 0.54'), 'visor'], [2, arc(0, 0.45, 0.24, 0.5, 1.2), 'visor']] }]);
  its.forEach(([t, pl, p]) => { a.part(p); a(t, rot(pl, -0.35, 0, 0.1)); });
  const RP = (x, y) => rot([[x, y]], -0.35, 0, 0.1)[0], fl = an('bob', 0.025, '2bar', 'time');
  a.rig('torso', { pivot: RP(0, 0), anim: [fl, an('sway', 0.03, '2bar', 'time', 0.3)] }).rig('pack', { pivot: RP(0, 0), parent: 'torso', anim: [an('flicker', 0.2, 'beat', 'hat')] })
    .rig('helmet', { pivot: RP(0, 0.2), parent: 'torso', anim: [an('sway', 0.06, 'bar', 'time', 0.15)] })
    .rig('visor', { pivot: RP(0, 0.45), parent: 'helmet', anim: [an('flicker', 0.6, 'beat', 'hat'), an('pulse', 0.04, 'beat', 'kick')] })
    .rig('armR', { pivot: RP(0.22, 0.08), parent: 'torso', anim: [an('sway', 0.18, 'bar', 'time', 0.2)] }).rig('armL', { pivot: RP(-0.22, 0.06), parent: 'torso', anim: [an('sway', 0.14, 'bar', 'time', 0.7)] })
    .rig('tether', { pivot: RP(-0.36, -0.15), parent: 'torso', anim: [an('wave', 0.06, 'bar', 'time')] });
  a.part('star*'); a(1, sparkle(0.68, 0.8, 0.11)); a(2, sparkle(-0.62, 0.65, 0.08), sparkle(0.78, -0.45, 0.07), circle(-0.2, -0.95, 0.018), circle(0.45, 0.95, 0.018));
  return a.items;
});

// ------------------------------------------------------------------ SPEAKER STACK
D('speaker-stack', ['techno', 'object', 'party'], () => {
  const a = B();
  a(0, rrect(0, -0.45, 1.0, 0.82, 0.04), rrect(0, 0.42, 0.84, 0.86, 0.04));
  a.part('coneB'); a(1, circle(0, -0.45, 0.3)); a(2, circle(0, -0.45, 0.235)); a.part('capB'); a(1, circle(0, -0.45, 0.08));
  a.part('coneT'); a(1, circle(0, 0.3, 0.22)); a(2, circle(0, 0.3, 0.165)); a.part('capT'); a(1, circle(0, 0.3, 0.055));
  a.part('tweeter'); a(1, rrect(0, 0.71, 0.36, 0.14, 0.05)); a(2, circle(0, 0.71, 0.035)); a.part(undefined);
  [[0.42, -0.1], [0.42, -0.8], [-0.42, -0.1], [-0.42, -0.8], [0.35, 0.78], [-0.35, 0.78], [0.35, 0.06], [-0.35, 0.06]].forEach(([x, y]) => a(2, circle(x, y, 0.016)));
  a(2, rrect(0.36, -0.885, 0.12, 0.05, 0.015), rrect(-0.36, -0.885, 0.12, 0.05, 0.015));
  [0.14, 0.25, 0.36].forEach((r, i) => { const l = arc(0.5, -0.45, r, -0.6, 0.6), u = arc(0.42, 0.35, r, -0.55, 0.55); a.part('ringB' + i); a(i ? 2 : 1, l, mx(l)); if(i < 2){ a.part('ringT' + i); a(2, u, mx(u)); } });
  return a.items;
});

// ------------------------------------------------------------------ DJ AT THE DECKS
D('dj-decks', ['party', 'techno'], () => {
  const a = B();
  const table = poly([[-0.95, -0.28], [-0.82, -0.08], [0.82, -0.08], [0.95, -0.28], [0.95, -0.75], [-0.95, -0.75]], true);
  const torso = sym(smooth([[0, 0.34], [0.1, 0.31], [0.28, 0.26], [0.35, 0.16], [0.33, 0.0], [0.3, -0.3], [0, -0.3]]));
  const head = circle(0, 0.52, 0.16);
  const cupR = rrect(0.175, 0.5, 0.07, 0.15, 0.03), cupL = rrect(-0.175, 0.5, 0.07, 0.15, 0.03);
  const armR = tube(smooth([[0.28, 0.22], [0.46, 0.38], [0.54, 0.6], [0.55, 0.74]]), 0.052), fist = circle(0.555, 0.8, 0.07);
  const armL = tube(smooth([[-0.28, 0.22], [-0.44, 0.06], [-0.5, -0.08], [-0.47, -0.15]]), 0.052), hand = ellipse(-0.46, -0.17, 0.07, 0.045, 0.3);
  const deck = [];
  [-1, 1].forEach(sg => { deck.push([1, ellipse(sg * 0.5, -0.18, 0.26, 0.065), 'platter'], [2, ellipse(sg * 0.5, -0.18, 0.07, 0.018), 'platter'], [2, P1(`M ${sg * 0.74} -0.12 L ${sg * 0.62} -0.21`), 'tonearm']); });
  deck.push([1, poly([[-0.14, -0.1], [0.14, -0.1], [0.15, -0.26], [-0.15, -0.26]], true)], [2, circle(-0.07, -0.15, 0.018), 'knob'], [2, circle(0.07, -0.15, 0.018), 'knob'], [2, P1('M -0.06 -0.215 L 0.06 -0.215'), 'fader']);
  deck.push([1, P1('M -0.95 -0.28 L 0.95 -0.28')], [2, rrect(0, -0.52, 1.5, 0.28, 0.03)]);
  layers([{ o: torso, p: 'torso' }, { o: head, p: 'head' }, { o: null, p: 'head', items: [[1, arc(0, 0.52, 0.19, 0.15, PI - 0.15)]] }, { o: cupL, t: 1, p: 'head' }, { o: cupR, t: 1, p: 'head' },
    { o: table, items: deck }, { o: armL, p: 'scratch' }, { o: hand, t: 1, p: 'scratch' }, { o: armR, p: 'pump' }, { o: fist, p: 'pump' }]).forEach(([t, pl, p]) => { a.part(p); a(t, pl); });
  a.part('cable'); a(2, smooth([[0.2, 0.44], [0.25, 0.3], [0.21, 0.16], [0.26, 0.04]]));
  a.part('star*'); a(1, sparkle(-0.62, 0.7, 0.11), sparkle(0.82, 0.45, 0.09)); a(2, sparkle(-0.85, 0.25, 0.06), sparkle(0.3, 0.92, 0.06));
  return a.items;
});

// ------------------------------------------------------------------ RAVING HANDS IN THE AIR
D('raving-hands', ['party', 'organic'], () => {
  const a = B(), k = 1.75;
  const h = handParts(9, k, { arm: 0.55, thumb: 35 });
  const place = pl => mv(rot(pl, -0.2), 0.42, -0.25);
  h.outline.forEach(([t, pl, n]) => { const q = place(pl); a.part(n === 'finger' ? 'fingers' : n === 'thumb' ? 'thumb' : 'hand'); a(0, q, mx(q)); });
  a.part('hand');
  const cuff = place(sc(P1('M -0.085 -0.12 L 0.085 -0.12'), k)); a(2, cuff, mx(cuff));
  [0.12, 0.2].forEach((r, i) => { const l = arc(0.62, 0.62, r + 0.3, 0.1, 0.75); a.part('motion' + i); a(2, l, mx(l)); });
  const base = mv(rot([[0, -0.55 * k]], -0.2), 0.42, -0.25)[0];
  const knuck = mv(rot([[0, 0.28 * k]], -0.2), 0.42, -0.25)[0], tb = mv(rot([[0.1 * k, 0.1 * k]], -0.2), 0.42, -0.25)[0];
  a.rig('hand', { pivot: base, split: true, lrPhase: 0.5, anim: [an('sway', 0.15, 'bar', 'time'), an('bob', 0.02, 'beat', 'kick')] });
  a.rig('fingers', { pivot: knuck, split: true, parent: 'hand', lrPhase: 0.5, anim: [an('sway', 0.12, 'half', 'time', 0.15)] });
  a.rig('thumb', { pivot: tb, split: true, parent: 'hand', lrPhase: 0.5, anim: [an('flap', 0.1, 'beat', 'snare')] });
  a.part('star*'); a(1, sparkle(0, 0.75, 0.14)); a(2, sparkle(-0.2, 0.32, 0.07), sparkle(0.22, 0.4, 0.06), circle(0, 0.25, 0.02));
  return a.items;
});

// ------------------------------------------------------------------ GLOWSTICK BUNDLE
D('glowsticks', ['party', 'object', 'techno'], () => {
  const a = B(), pv = [0, -1.5];
  const groups = [-16, 16, -8, 8, 0].map(d => { const q = (90 - d) * PI / 180, dir = [Math.cos(q), Math.sin(q)], n = [-dir[1], dir[0]];
    const P = t => [pv[0] + dir[0] * t, pv[1] + dir[1] * t], c = poly([P(0.75), P(2.25)]), w = 0.045;
    const cap = P(2.1), core0 = P(1.12), core1 = P(1.98);
    return { o: tube(c, w), p: 'stick' + (d + 16) / 8, items: [[1, P1(`M ${cap[0] - n[0] * w} ${cap[1] - n[1] * w} L ${cap[0] + n[0] * w} ${cap[1] + n[1] * w}`)], [2, P1(`M ${core0[0]} ${core0[1]} L ${core1[0]} ${core1[1]}`)]] }; });
  groups.push({ o: rrect(0, -0.56, 0.66, 0.1, 0.045), t: 1, p: 'band' });
  layers(groups).forEach(([t, pl, p]) => { a.part(p); a(t, pl); });
  a.part('star*'); a(1, sparkle(-0.62, 0.72, 0.1)); a(2, sparkle(0.62, 0.85, 0.08), sparkle(0.42, 0.45, 0.05), circle(-0.45, 0.98, 0.018));
  return a.items;
});

// ------------------------------------------------------------------ HEART WITH A LIGHTNING BOLT
D('heart-bolt', ['symbol', 'party'], () => {
  const a = B();
  const heart = sym(smooth([[0, 0.42, 1], [0.12, 0.66], [0.36, 0.78], [0.6, 0.68], [0.72, 0.42], [0.62, 0.08], [0.36, -0.28], [0, -0.72, 1]]));
  const bolt = poly([[0.1, 0.7], [-0.2, 0.06], [0.0, 0.06], [-0.14, -0.56], [0.24, 0.14], [0.04, 0.14], [0.26, 0.7]], true);
  a.part('heart'); hideItems([[0, heart], [2, trim(offset(heart, -0.075), 0.6, 0.76)], [2, trim(offset(heart, -0.075), 0.1, 0.22)]], [bolt], 0.035).forEach(([t, pl]) => a(t, pl));
  a.part('bolt'); a(0, bolt);
  a.part('spark*'); a(2, P1('M 0.18 0.78 L 0.18 0.9'), P1('M 0.05 0.76 L -0.02 0.86'), P1('M 0.31 0.76 L 0.38 0.86'));
  a.part('star*'); a(1, sparkle(0.85, 0.85, 0.09)); a(2, sparkle(-0.85, -0.3, 0.07));
  return a.items;
});

// ------------------------------------------------------------------ PYRAMID WITH AN EYE (floating capstone)
D('pyramid-eye', ['symbol', 'psy', 'cosmic'], () => {
  const a = B(), X = y => 0.85 * (0.85 - y) / 1.6;
  a(0, poly([[-0.85, -0.75], [0.85, -0.75], [X(0.05), 0.05], [-X(0.05), 0.05]], true));
  a.part('cap'); a(0, poly([[-X(0.16), 0.16], [X(0.16), 0.16], [0, 0.85]], true)); a(2, P1(`M ${-X(0.16) + 0.06} 0.22 L ${X(0.16) - 0.06} 0.22`));
  a.part('lid'); a(1, P1('M -0.17 0.4 C -0.1 0.5 0.1 0.5 0.17 0.4'), P1('M -0.17 0.4 C -0.1 0.31 0.1 0.31 0.17 0.4'));
  a.part('iris'); a(1, circle(0, 0.4, 0.06)); a(2, circle(0, 0.4, 0.022));
  a.part(undefined); a(1, P1('M 0.08 0.05 L 0.3 -0.75'));
  a.part('bricks'); [-0.55, -0.35, -0.15].forEach(y => a(2, P1(`M ${-X(y) + 0.02} ${y} L ${X(y) - 0.02} ${y}`)));
  [[-0.65, [-0.4, 0.05, 0.5]], [-0.45, [-0.25, 0.25]], [-0.25, [-0.1, 0.2]], [-0.05, [0.05]]].forEach(([y, xs]) => xs.forEach(x => a(2, P1(`M ${x} ${y + 0.09} L ${x} ${y - 0.09}`))));
  for(let i = 0; i < 11; i++){ const q = (14 + i * 15.2) * PI / 180, r0 = 0.6, r1 = i % 2 ? 0.76 : 0.88;
    a.part(i % 2 ? 'rays2' : 'rays'); a(i % 2 ? 2 : 1, P1(`M ${Math.cos(q) * r0} ${0.4 + Math.sin(q) * r0} L ${Math.cos(q) * r1} ${0.4 + Math.sin(q) * r1}`)); }
  a.part(undefined); a(2, P1('M -0.98 -0.75 L -0.89 -0.75'), P1('M 0.89 -0.75 L 0.98 -0.75'));
  return a.items;
});

// ------------------------------------------------------------------ HAND WITH AN EYE IN THE PALM
D('eye-hand', ['symbol', 'psy'], () => {
  const a = B(), k = 2.3;
  const h = handParts(3, k, { arm: 0.12, thumb: 45 });
  h.outline.forEach(([t, pl, n]) => { a.part(n === 'finger' ? 'fingers' : n === 'thumb' ? 'thumb' : 'hand'); a(0, pl); });
  const E = d => P1(d.replace(/-?\d*\.\d+/g, v => (+v * k).toFixed(4)));
  a.part('lid'); a(1, E('M -0.095 0.16 C -0.05 0.215 0.05 0.215 0.095 0.16'), E('M -0.095 0.16 C -0.05 0.11 0.05 0.11 0.095 0.16'));
  a.part('iris'); a(1, sc(circle(0, 0.16, 0.032), k)); a(2, sc(circle(0, 0.16, 0.011), k));
  a.part('brow'); a(2, E('M -0.07 0.235 C -0.03 0.26 0.03 0.26 0.07 0.235'));
  a.part('cuff'); a(2, E('M -0.08 -0.04 L 0.08 -0.04'), E('M -0.08 -0.075 L 0.08 -0.075'));
  for(let i = 0; i < 9; i++){ const q = (10 + i * 20) * PI / 180, c = [0, 0.24 * k], r0 = 0.43 * k, r1 = (i % 2 ? 0.49 : 0.54) * k;
    a.part(i % 2 ? 'rays2' : 'rays'); a(i % 2 ? 2 : 1, P1(`M ${c[0] + Math.cos(q) * r0} ${c[1] + Math.sin(q) * r0} L ${c[0] + Math.cos(q) * r1} ${c[1] + Math.sin(q) * r1}`)); }
  return a.items;
});
