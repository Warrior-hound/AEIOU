
// ------------------------------------------------------------------ XENO: original biomechanical alien skull, swept-back crest ribs, needle teeth
MASKS.XENO = () => {
  SEED = 23;
  const U = P1('M 0 0.98 C 0.42 0.99 0.86 0.86 0.94 0.52 C 1.0 0.24 0.86 -0.04 0.66 -0.3');
  const J = P1('M 0.72 -0.22 C 0.54 -0.5 0.36 -0.74 0.22 -0.9 C 0.14 -0.98 0.07 -1.02 0 -1.03');
  const lipU = P1('M 0 -0.44 C 0.14 -0.44 0.28 -0.47 0.36 -0.56'), lipL = P1('M 0 -0.76 C 0.14 -0.76 0.28 -0.7 0.36 -0.58');
  const tube = P1('M 0.16 -0.06 C 0.4 -0.12 0.6 -0.24 0.62 -0.46');
  const ribT = seq(5, i => { const q = at(U, .14 + i * .085).p; return M.spine(q[0] - .02, q[1] - .02, .42 - i * .2, 2.3 - Math.abs(i - 1.5) * .2, .05, 7, .12 - i * .05); });
  const mand = seq(2, i => M.spine(0.7 - i * .1, -0.28 - i * .16, -.42 - i * .18, 1.5 - i * .3, .04, 6, -.1));
  const xbrow = P1('M 0.02 0.36 C 0.25 0.5 0.6 0.62 0.88 0.5');
  return { name: 'XENO', accent: .7, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, ribT.slice(0, 3).flat(), { pivot: [0.6, 0.85], order: .55, ph: 1 }),
    part('flame', 1, 1, ribT.slice(3).flat(), { pivot: [0.8, 0.6], order: .6, ph: 3 }),
    part('tent', 1, 1, mand.flat(), { pivot: [0.72, -0.35], order: .65, ph: 5 }),
    part('brow', 1, 1, [xbrow, curlEnd(xbrow, .04, 1.2, -1)], { pivot: [0.4, 0.5], order: .2 }),
    part('head', 2, 1, seq(4, i => P1(`M 0 ${0.9 - i * .09} Q 0.05 ${0.88 - i * .09} 0.09 ${0.83 - i * .09}`)), { order: .06 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.07), 0, .5), trim(offset(U, -.13), 0, .42), trim(offset(U, -.19), 0, .33),
      P1('M 0.05 0.62 C 0.12 0.66 0.16 0.74 0.16 0.84'), P1('M 0.3 0.6 C 0.4 0.66 0.46 0.74 0.48 0.84')], { order: .05 }),
    part('eye', 1, 2, M.almond(0.1, 0.1, 0.72, 0.36, 0.17, 0.15), { pivot: [0.41, 0.23], order: .3 }),
    part('eye', 2, 1, [...M.almond(0.04, 0.05, 0.82, 0.42, 0.27, 0.22), ...M.almond(0.0, 0.0, 0.9, 0.48, 0.36, 0.3).map(l => trim(l, .12, 1))], { pivot: [0.41, 0.23], order: .33 }),
    part('iris', 1, 2, [arc(0.42, 0.235, .038, 0, TAU, .085)], { pivot: [0.42, 0.235], order: .35 }),
    part('pupil', 1, 2, [circle(0.42, 0.235, .016)], { pivot: [0.42, 0.235], order: .38 }),
    part('nose', 1, 1, [P1('M 0.035 -0.12 C 0.07 -0.18 0.07 -0.25 0.035 -0.3'), P1('M 0.09 -0.1 C 0.13 -0.18 0.13 -0.26 0.09 -0.33')], { order: .4 }),
    part('orn', 2, 1, [tube, offset(tube, -.04), offset(tube, -.08), circle(0.66, -0.52, .025)], { order: .45 }),
    part('mouth', 1, 1, [lipU], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, seq(7, i => [i / 7, (i + .8) / 7, .13 - i * .01]), -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, seq(7, i => [i / 7, (i + .8) / 7, .11 - i * .008]), 1), trim(offset(J, -.07), .3, 1), trim(offset(J, -.13), .45, 1)], { pivot: [0, -0.5], order: .75 }),
    part('tongue', 1, 2, [P1('M 0 -0.56 C 0.05 -0.56 0.08 -0.58 0.085 -0.62 C 0.09 -0.66 0.06 -0.68 0 -0.68'), ...M.teeth(P1('M 0 -0.56 C 0.04 -0.56 0.07 -0.57 0.08 -0.6'), [[0, .5, .035], [.5, 1, .03]], -1)], { pivot: [0, -0.6], order: .8, rigid: true }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ TRIBAL: feathered spirit, ringed eyes, square teeth, chevrons
MASKS.TRIBAL = () => {
  SEED = 37;
  const U = P1('M 0 0.92 C 0.5 0.92 0.82 0.7 0.84 0.3 C 0.86 -0.05 0.78 -0.3 0.68 -0.45');
  const J = P1('M 0.73 -0.36 C 0.6 -0.7 0.36 -0.98 0 -1.04');
  const lipU = P1('M 0 -0.4 C 0.15 -0.4 0.3 -0.39 0.4 -0.44'), lipL = P1('M 0 -0.64 C 0.15 -0.64 0.3 -0.6 0.4 -0.5');
  const side = seq(7, i => { const q = at(U, .34 + i * .075).p; return M.feather(q[0] + .03, q[1], .78 - i * .24, 2.45 - Math.abs(i - 3) * .28, .12, 6); });
  const top = seq(5, i => { const a = 1.05 + i * .11, q = [Math.cos(a) * .9, .1 + Math.sin(a) * .88]; return M.feather(q[0], q[1], a - .1, .38 - i * .02, .055, 3); });
  return { name: 'TRIBAL', parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, side.slice(0, 3).flat(), { pivot: [0.8, 0.28], order: .55, ph: 0 }),
    part('flame', 1, 1, side.slice(3, 5).flat(), { pivot: [0.8, 0.28], order: .6, ph: 2 }),
    part('flame', 1, 1, side.slice(5).flat(), { pivot: [0.8, 0.28], order: .65, ph: 4 }),
    part('horn', 2, 1, top.flat(), { pivot: [0.3, 0.9], order: .12 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [offset(U, .05)], { order: .04 }),
    part('brow', 1, 1, [P1('M 0.04 0.36 C 0.2 0.38 0.38 0.46 0.58 0.54'), curlEnd(P1('M 0.04 0.36 C 0.2 0.38 0.38 0.46 0.58 0.54'), .035, 1.2, 1)], { pivot: [0.3, 0.48], order: .2 }),
    part('eye', 1, 1, [circle(0.36, 0.2, .145), ...M.rays(0.36, 0.2, .17, .24, 9, .25, 2.9, 0)], { pivot: [0.36, 0.2], order: .3 }),
    part('eye', 1, 2, [circle(0.36, 0.2, .1)], { pivot: [0.36, 0.2], order: .32 }),
    part('iris', 1, 2, [circle(0.36, 0.2, .058)], { pivot: [0.36, 0.2], order: .35 }),
    part('pupil', 1, 2, [circle(0.36, 0.2, .022)], { pivot: [0.36, 0.2], order: .38 }),
    part('nose', 1, 1, [P1('M 0.02 0.3 C 0.04 0.12 0.07 -0.06 0.09 -0.18'), P1('M 0.09 -0.18 C 0.18 -0.16 0.2 -0.26 0.13 -0.29 C 0.08 -0.31 0.04 -0.29 0 -0.3'), spiral(0.12, -0.24, .035, .006, 2.6, -1.1)], { order: .4 }),
    part('orn', 2, 2, [...seq(3, i => P1(`M 0.5 ${0.0 - i * .08} Q 0.56 ${-0.08 - i * .08} 0.62 ${-0.08 - i * .08} Q 0.68 ${-0.08 - i * .08} 0.74 ${0.0 - i * .08}`)),
      P1('M 0 0.84 C 0.04 0.8 0.07 0.76 0.09 0.72 C 0.07 0.68 0.04 0.64 0 0.6'), P1('M 0.14 0.62 L 0.22 0.7 L 0.3 0.62 L 0.38 0.7 L 0.46 0.62 L 0.54 0.68'), ...seq(3, i => P1(`M ${0.46 + i * .05} ${-0.24 - i * .02} L ${0.6 + i * .05} ${-0.34 - i * .02}`)),
      P1('M 0.84 -0.12 C 0.9 -0.22 0.94 -0.3 0.95 -0.4'), circle(0.95, -0.47, .065), circle(0.95, -0.47, .03)], { order: .45 }),
    part('mouth', 1, 1, [lipU, P1('M 0.4 -0.44 C 0.45 -0.46 0.45 -0.49 0.4 -0.5')], { order: .5 }),
    part('teeth', 2, 2, [...seq(4, i => M.rrect(i * .095 + .008, -0.48, i * .095 + .082, -0.405, .015)), ...M.teeth(lipU, [[.8, .97, .2, -.01]], -1)], { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[.62, .8, .16, -.01]], 1), ...seq(3, i => M.rrect(i * .095 + .008, -0.635, i * .095 + .082, -0.565, .015)), P1('M 0 -0.8 L 0.12 -0.8'), P1('M 0 -0.88 C 0.1 -0.88 0.16 -0.86 0.22 -0.82')], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ CYBORG: mechanical skull, lens eyes, grille teeth, cables, ear discs
MASKS.CYBORG = () => {
  SEED = 41;
  const U = P1('M 0 0.96 C 0.5 0.96 0.86 0.86 0.9 0.5 C 0.92 0.3 0.88 0.1 0.84 -0.05 C 0.82 -0.14 0.78 -0.2 0.72 -0.24');
  const J = P1('M 0.77 -0.14 C 0.74 -0.5 0.6 -0.8 0.3 -0.94 C 0.2 -0.98 0.1 -1.0 0 -1.0');
  const cab = seq(4, i => P1(`M 0.9 ${0.42 - i * .16} C 1.4 ${0.42 - i * .16} ${1.6 + i * .1} ${0.7 - i * .4} ${2.2 + i * .15} ${0.62 - i * .38} C ${2.6 + i * .1} ${0.56 - i * .36} 2.8 ${0.2 - i * .2} ${3.1 + i * .08} ${0.24 - i * .22}`));
  const sock = P1('M 0.05 0.3 C 0.07 0.48 0.3 0.52 0.46 0.5 C 0.66 0.48 0.78 0.38 0.78 0.22 C 0.78 0.03 0.6 -0.05 0.4 -0.05 C 0.2 -0.05 0.03 0.1 0.05 0.3 Z');
  const trace = (x, y0, y1, x1) => [P1(`M ${x} ${y0} L ${x} ${y1 + .04} Q ${x} ${y1} ${x + .04} ${y1} L ${x1} ${y1}`), circle(x1 + .02, y1, .02)];
  const endOf = c => c[c.length - 1];
  return { name: 'CYBORG', accent: .82, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('flame', 1, 1, cab.slice(0, 2).flatMap(c => [...M.tube(c, .022), ...hatch(offset(c, .03), offset(c, -.03), 6, .12, .8, 0), M.rrect(endOf(c)[0], endOf(c)[1] - .045, endOf(c)[0] + .1, endOf(c)[1] + .045, .015)]), { pivot: [0.9, 0.3], order: .55, ph: 0 }),
    part('flame', 1, 1, seq(4, i => M.spine(0.84, 0.62 - i * .04, .72 - i * .2, 1.3 - i * .12, .045, 5, .05)).flat(), { pivot: [0.84, 0.6], order: .6, ph: 2.5 }),
    part('tent', 2, 1, cab.slice(2).flatMap(c => [...M.tube(c, .016), circle(endOf(c)[0] + .03, endOf(c)[1], .03)]), { pivot: [0.9, 0.0], order: .62, ph: 4 }),
    part('horn', 1, 1, [...M.rings(0.95, 0.3, [.17, .12, .05]), P1('M 1.05 0.43 C 1.15 0.7 1.3 0.9 1.5 1.02'), circle(1.53, 1.04, .035)], { pivot: [0.95, 0.3], order: .1 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.08), 0, .62), ...trace(0.06, 0.86, 0.7, 0.24), ...trace(0.12, 0.86, 0.78, 0.4), ...trace(0.3, 0.88, 0.62, 0.52)], { order: .05 }),
    part('eye', 1, 0, [P1('M 0.12 0.24 C 0.12 0.36 0.2 0.39 0.38 0.39 C 0.56 0.39 0.64 0.34 0.66 0.24 C 0.64 0.12 0.56 0.05 0.38 0.05 C 0.2 0.05 0.12 0.12 0.12 0.24 Z')], { pivot: [0.38, 0.22], order: .3 }),
    part('eye', 1, 2, [circle(0.39, 0.22, .115), P1('M 0.39 0.35 L 0.39 0.385'), P1('M 0.39 0.09 L 0.39 0.055'), P1('M 0.26 0.22 L 0.2 0.22'), P1('M 0.52 0.22 L 0.58 0.22')], { pivot: [0.39, 0.22], order: .32 }),
    part('iris', 1, 2, [circle(0.39, 0.22, .07), arc(0.39, 0.22, .05, .3, 1.6)], { pivot: [0.39, 0.22], order: .35 }),
    part('pupil', 1, 2, [circle(0.39, 0.22, .022)], { pivot: [0.39, 0.22], order: .38 }),
    part('head', 1, 1, [sock, P1('M 0 0.44 L 0.3 0.52 Q 0.62 0.62 0.86 0.46'), P1('M 0 0.36 L 0.1 0.4'), ...seq(3, i => P1(`M ${0.52 + i * .02} ${-0.28 - i * .07} L ${0.68 + i * .02} ${-0.2 - i * .07}`)), P1('M 0.42 -0.94 C 0.56 -0.86 0.66 -0.72 0.7 -0.56')], { order: .08 }),
    part('nose', 1, 1, [P1('M 0 -0.02 C 0.05 -0.1 0.09 -0.2 0.1 -0.26 C 0.06 -0.28 0.03 -0.27 0 -0.3')], { order: .4 }),
    part('orn', 2, 1, [P1('M 0.5 -0.06 C 0.66 -0.08 0.78 -0.16 0.8 -0.28'), circle(0.56, -0.13, .018), circle(0.68, -0.18, .018), P1('M 0.66 0.22 L 0.86 0.22'), P1('M 0.66 0.28 L 0.8 0.28')], { order: .45 }),
    part('mouth', 1, 1, [P1('M 0 -0.4 L 0.36 -0.4 Q 0.42 -0.4 0.42 -0.46')], { order: .5 }),
    part('teeth', 2, 2, [...seq(5, i => M.rrect(i * .075 + .008, -0.5, i * .075 + .058, -0.41, .018)), ...M.teeth(P1('M 0 -0.5 L 0.42 -0.5'), [[.66, .86, .14]], -1)], { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [P1('M 0 -0.7 L 0.36 -0.7 Q 0.42 -0.7 0.42 -0.64'), ...seq(5, i => M.rrect(i * .075 + .008, -0.69, i * .075 + .058, -0.6, .018)),
      P1('M 0.6 -0.32 L 0.56 -0.62'), P1('M 0.66 -0.3 L 0.62 -0.6'), circle(0.6, -0.66, .03), P1('M 0 -0.86 L 0.2 -0.86'), P1('M 0 -0.9 L 0.14 -0.9')], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ DRAGON: swept horns, spiked frills, scales, slit eyes, whisker tendrils
MASKS.DRAGON = () => {
  SEED = 53;
  const U = P1('M 0 0.72 C 0.2 0.73 0.4 0.82 0.58 0.88 C 0.7 0.7 0.8 0.5 0.86 0.3 C 0.92 0.12 0.86 -0.08 0.74 -0.22');
  const J = P1('M 0.79 -0.12 C 0.74 -0.5 0.5 -0.86 0 -0.98');
  const lipU = P1('M 0 -0.47 C 0.2 -0.47 0.4 -0.44 0.58 -0.34'), lipL = P1('M 0 -0.7 C 0.2 -0.7 0.42 -0.6 0.58 -0.38');
  const hO = P1('M 0.66 0.74 C 1.1 0.82 1.5 0.9 1.8 1.06 C 1.9 1.12 1.98 1.18 2.04 1.24'), hI = P1('M 0.5 0.84 C 0.9 0.98 1.4 1.02 1.7 1.1 C 1.84 1.14 1.95 1.19 2.04 1.24');
  const h2O = P1('M 0.86 0.36 C 1.2 0.38 1.5 0.5 1.72 0.66'), h2I = P1('M 0.82 0.52 C 1.1 0.54 1.4 0.58 1.72 0.66');
  const spikes = seq(6, i => { const q = at(U, .5 + i * .085).p; return M.spine(q[0] - .02, q[1], .75 - i * .3, .95 - Math.abs(i - 2.5) * .1, .055, 4, -.06 - i * .015); });
  const whisk = [P1('M 0.24 -0.42 C 0.6 -0.5 0.9 -0.18 1.3 -0.34 C 1.7 -0.5 2.0 -0.2 2.45 -0.32 C 2.7 -0.38 2.9 -0.3 3.05 -0.22'), P1('M 0.3 -0.3 C 0.7 -0.24 1.0 0.02 1.5 -0.06 C 1.9 -0.12 2.2 0.1 2.7 0.04')];
  const scales = []; for(let r = 0; r < 3; r++) for(let c = 0; c < 4 - r; c++){ const x = c * .1 + (r % 2) * .05 + .02, y = .54 + r * .065; if(x < .5) scales.push(arc(x, y, .045, 0, Math.PI)); }
  return { name: 'DRAGON', accent: .76, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('tent', 1, 1, [whisk[0], curlEnd(whisk[0], .06, 1.3, 1)], { pivot: [0.24, -0.42], order: .6, ph: 0 }),
    part('tent', 2, 1, [whisk[1], curlEnd(whisk[1], .05, 1.2, 1)], { pivot: [0.3, -0.3], order: .62, ph: 2 }),
    part('flame', 1, 1, spikes.flat(), { pivot: [0.88, 0.1], order: .55, ph: 1 }),
    part('horn', 0, 0, [hO, hI], { pivot: [0.6, 0.8], order: .1 }),
    part('horn', 2, 1, [...hatch(hO, hI, 5, .12, .7, .2), h2O, h2I, ...hatch(h2O, h2I, 3, .15, .6, .2)], { pivot: [0.6, 0.8], order: .14 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, scales, { order: .05 }),
    part('brow', 1, 1, [P1('M 0 0.42 C 0.2 0.42 0.42 0.5 0.62 0.6 C 0.68 0.63 0.74 0.6 0.74 0.54'), curlEnd(P1('M 0 0.42 C 0.2 0.42 0.42 0.5 0.62 0.6 C 0.68 0.63 0.74 0.6 0.74 0.54'), .04, 1.2, -1)], { pivot: [0.35, 0.5], order: .2 }),
    part('eye', 1, 2, M.almond(0.17, 0.24, 0.62, 0.36, .11, .08), { pivot: [0.4, 0.29], order: .3 }),
    part('eye', 2, 1, M.almond(0.12, 0.22, 0.7, 0.4, .17, .14), { pivot: [0.4, 0.29], order: .32 }),
    part('iris', 1, 2, [circle(0.41, 0.295, .052)], { pivot: [0.41, 0.295], order: .35 }),
    part('pupil', 1, 2, [arc(0.41, 0.295, .009, 0, TAU, .045)], { pivot: [0.41, 0.295], order: .38 }),
    part('nose', 1, 1, [P1('M 0.1 0.36 C 0.12 0.1 0.16 -0.1 0.22 -0.24'), P1('M 0.22 -0.24 C 0.3 -0.28 0.3 -0.38 0.2 -0.4 C 0.12 -0.42 0.06 -0.4 0 -0.4'), spiral(0.17, -0.32, .05, .008, 1.2, 1.1)], { order: .4 }),
    part('orn', 2, 1, [P1('M 0.3 0.12 C 0.45 0.06 0.62 0.08 0.76 0.18'), P1('M 0.36 0.02 C 0.5 -0.04 0.64 -0.02 0.76 0.06'), P1('M 0.44 -0.08 C 0.56 -0.12 0.66 -0.1 0.74 -0.06')], { order: .45 }),
    part('mouth', 1, 1, [lipU], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, [[0, .1, .07], [.1, .2, .07], [.22, .36, .18, .01], [.38, .5, .08], [.5, .62, .07], [.62, .74, .06], [.74, .86, .05]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[0, .1, .06], [.1, .2, .06], [.2, .3, .06], [.32, .46, .17, -.01], [.48, .6, .06], [.6, .72, .05]], 1),
      ...seq(3, i => P1(`M ${0.06 + i * .12} ${-0.94 + i * .06} C ${0.07 + i * .13} ${-1.02 + i * .05} ${0.1 + i * .14} ${-1.08 + i * .05} ${0.16 + i * .15} ${-1.12 + i * .05}`))], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: 0 };
};

// ------------------------------------------------------------------ DEITY: many-eyed psychedelic deity, mandala halo, lotus crown, long tongue
MASKS.DEITY = () => {
  SEED = 67;
  const U = P1('M 0 0.95 C 0.45 0.95 0.8 0.7 0.82 0.3 C 0.84 0.0 0.76 -0.2 0.66 -0.36');
  const J = P1('M 0.7 -0.28 C 0.6 -0.66 0.34 -0.95 0 -1.0');
  const ribbons = seq(3, i => P1(`M 0.84 ${0.3 - i * .3} C 1.3 ${0.5 - i * .32} 1.7 ${-0.1 - i * .2} 2.2 ${0.2 - i * .3} C 2.6 ${0.45 - i * .32} 2.9 ${0.1 - i * .3} ${3.25 - i * .12} ${0.22 - i * .34}`));
  const petals = seq(24, i => { const a = (i + .5) / 24 * TAU; return xfm(M.petal(0, 0, a, .24, .06), (x, y) => [x + Math.cos(a) * 1.27, y + Math.sin(a) * 1.27]); });
  const eyeS = (cx, cy, w, h, ord) => [
    part('eye', 2, 2, M.almond(cx - w, cy, cx + w, cy + h * .3, h, h * .8), { pivot: [cx, cy + h * .15], order: ord }),
    part('iris', 2, 2, [circle(cx, cy + h * .2, h * .42)], { pivot: [cx, cy + h * .2], order: ord + .02 })];
  return { name: 'DEITY', accent: .62, parts: [
    part('halo', 2, 1, [circle(0, 0, 1.2), circle(0, 0, 1.27), ...petals, circle(0, 0, 1.62), ...seq(48, i => { const a = i / 48 * TAU; return circle(Math.cos(a) * 1.62, Math.sin(a) * 1.62, .018); })], { mirror: false, pivot: [0, 0], order: 0, ph: 1 }),
    part('orn', 2, 2, [...M.rays(0, 0, 1.75, 3.4, 7, -0.42, 0.42, .04), ...seq(7, i => { const a = -0.42 + i * .14; return circle(Math.cos(a) * 3.46, Math.sin(a) * 3.46, .03); })], { pivot: [1.8, 0], order: .05 }),
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('tent', 1, 1, ribbons.flatMap(r => [r, curlEnd(r, .06, 1.3, 1)]), { pivot: [0.84, 0], order: .6, ph: 0 }),
    part('horn', 1, 1, seq(5, i => { const a = .66 + i * .22, q = [Math.cos(a) * .8, .12 + Math.sin(a) * .8]; return M.petal(q[0], q[1], a, .3 - i * .015, .07); }), { pivot: [0.3, 0.9], order: .12 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, [trim(offset(U, -.07), 0, .8)], { order: .04 }),
    part('brow', 2, 1, [P1('M 0.12 0.36 C 0.24 0.42 0.44 0.44 0.6 0.36')], { pivot: [0.35, 0.4], order: .2 }),
    part('eye', 1, 2, M.almond(0.14, 0.18, 0.58, 0.22, .14, .1), { pivot: [0.36, 0.21], order: .3 }),
    part('iris', 1, 2, [circle(0.36, 0.215, .06), circle(0.36, 0.215, .038)], { pivot: [0.36, 0.215], order: .34 }),
    part('pupil', 1, 2, [circle(0.36, 0.215, .016)], { pivot: [0.36, 0.215], order: .36 }),
    part('eye', 1, 2, [P1('M 0 0.8 C 0.1 0.72 0.11 0.5 0 0.4')], { pivot: [0, 0.6], order: .25 }),
    part('eye', 2, 1, [P1('M 0 0.88 C 0.16 0.76 0.17 0.44 0 0.32')], { pivot: [0, 0.6], order: .26 }),
    part('iris', 1, 2, [circle(0, 0.6, .055)], { mirror: false, pivot: [0, 0.6], order: .27 }),
    part('pupil', 1, 2, [arc(0, 0.6, .012, 0, TAU, .04)], { mirror: false, pivot: [0, 0.6], order: .28 }),
    ...eyeS(0.58, -0.08, .08, .055, .32), ...eyeS(0.44, 0.62, .07, .05, .33),
    part('nose', 1, 1, [P1('M 0.04 0.18 C 0.05 0.0 0.06 -0.14 0.1 -0.2 C 0.08 -0.25 0.04 -0.25 0 -0.24')], { order: .4 }),
    part('orn', 2, 2, [spiral(0.66, 0.16, .07, .01, 0, 1.4), spiral(0.3, -0.28, .05, .008, 2, -1.2), ...seq(5, i => circle(0.18 + i * .1, -0.18 - i * .015, .012))], { order: .45 }),
    part('mouth', 1, 1, [P1('M 0 -0.4 C 0.14 -0.4 0.26 -0.36 0.34 -0.3')], { order: .5 }),
    part('teeth', 2, 2, M.teeth(P1('M 0 -0.4 C 0.14 -0.4 0.26 -0.36 0.34 -0.3'), [[.48, .66, .2]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [P1('M 0.12 -0.58 C 0.22 -0.58 0.3 -0.5 0.34 -0.4')], { pivot: [0, -0.5], order: .72 }),
    part('tongue', 1, 2, [P1('M 0.075 -0.46 C 0.09 -0.62 0.09 -0.78 0.07 -0.9 C 0.06 -0.95 0.03 -0.96 0.025 -0.98 L 0 -0.93'), P1('M 0 -0.5 L 0 -0.78')], { pivot: [0, -0.46], order: .8, rigid: true }),
  ], scale: .38, cy: 0 };
};

// ------------------------------------------------------------------ FOREST: antlered forest spirit, leaf face, vines with leaves, hollow eyes
MASKS.FOREST = () => {
  SEED = 71;
  const U = P1('M 0 0.85 C 0.35 0.88 0.7 0.75 0.8 0.45 C 0.88 0.2 0.8 -0.1 0.66 -0.3');
  const J = P1('M 0.71 -0.2 C 0.56 -0.55 0.3 -0.85 0 -1.08');
  const beam = P1('M 0.38 0.82 C 0.55 0.97 1.0 0.95 1.45 0.86 C 1.95 0.78 2.4 0.82 2.75 0.98');
  const tines = [[.14, .32, 1.2, .35], [.3, .2, .75, -.2], [.46, .3, 1.05, .3], [.62, .18, .7, -.2], [.8, .26, .95, -.25], [.38, .3, -1.25, -.35], [.7, .22, -1.35, .3]];
  const tineP = tines.map(([t, l, a, c]) => { const q = at(beam, t), b = Math.atan2(q.t[1], q.t[0]) + a, e = [q.p[0] + Math.cos(b) * l, q.p[1] + Math.sin(b) * l];
    return P1(`M ${q.p[0]} ${q.p[1]} Q ${q.p[0] + Math.cos(b - c) * l * .6} ${q.p[1] + Math.sin(b - c) * l * .6} ${e[0]} ${e[1]}`); });
  const tipLeaves = [0, 2, 4].map(i => { const tp = tineP[i], e = tp[tp.length - 1], q = tp[tp.length - 4]; return M.petal(e[0], e[1], Math.atan2(e[1] - q[1], e[0] - q[0]), .13, .045); });
  const vine = P1('M 0.82 0.12 C 1.3 0.0 1.6 -0.4 2.1 -0.3 C 2.5 -0.22 2.65 -0.52 2.9 -0.58');
  const vine2 = P1('M 0.75 -0.2 C 1.1 -0.36 1.3 -0.66 1.75 -0.7');
  const LT = [.18, .34, .5, .66, .82], la = (q, i) => Math.atan2(q.t[1], q.t[0]) + (i % 2 ? .9 : -.9);
  const leaves = LT.map((t, i) => { const q = at(vine, t); return M.petal(q.p[0], q.p[1], la(q, i), .16, .055); });
  const veins = LT.map((t, i) => { const q = at(vine, t), a = la(q, i); return P1(`M ${q.p[0]} ${q.p[1]} L ${q.p[0] + Math.cos(a) * .13} ${q.p[1] + Math.sin(a) * .13}`); });
  const brow = P1('M 0.04 0.4 C 0.2 0.5 0.44 0.54 0.66 0.44');
  const lipU = P1('M 0 -0.44 C 0.16 -0.44 0.3 -0.42 0.4 -0.5'), lipL = P1('M 0 -0.72 C 0.18 -0.72 0.32 -0.64 0.4 -0.52');
  return { name: 'FOREST', accent: .3, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.05] }),
    part('horn', 0, 0, M.tube(beam, .024), { pivot: [0.45, 0.88], order: .1 }),
    part('horn', 1, 0, tineP, { pivot: [0.45, 0.88], order: .13 }),
    part('horn', 2, 1, tipLeaves, { pivot: [0.45, 0.88], order: .16 }),
    part('tent', 1, 1, [vine, curlEnd(vine, .06, 1.4, 1), ...leaves, ...veins], { pivot: [0.82, 0.12], order: .6, ph: 0 }),
    part('tent', 2, 1, [vine2, curlEnd(vine2, .05, 1.3, -1), M.petal(1.3, -0.62, -1.6, .14, .05)], { pivot: [0.75, -0.2], order: .62, ph: 2 }),
    part('head', 0, 0, [U], { order: 0 }),
    part('head', 2, 1, seq(4, i => P1(`M 0 ${0.76 - i * .065} C 0.1 ${0.78 - i * .065} ${0.2 + i * .04} ${0.82 - i * .055} ${0.3 + i * .05} ${0.86 - i * .075}`)), { order: .04 }),
    part('head', 2, 1, [P1('M 0 0.8 L 0 0.52')], { mirror: false, order: .04 }),
    part('orn', 2, 1, [P1('M 0.62 0.1 C 0.68 -0.04 0.6 -0.16 0.66 -0.3'), P1('M 0.52 0.0 C 0.57 -0.12 0.5 -0.22 0.55 -0.34'), P1('M 0.72 0.2 C 0.77 0.06 0.72 -0.04 0.74 -0.14'),
      P1('M 0.3 0.06 C 0.3 -0.02 0.32 -0.08 0.3 -0.15'), circle(0.3, -0.18, .018)], { order: .45 }),
    part('brow', 1, 1, [brow, curlEnd(brow, .045, 1.3, -1), P1('M 0.1 0.48 C 0.22 0.56 0.36 0.6 0.48 0.58')], { pivot: [0.35, 0.47], order: .2 }),
    part('eye', 1, 2, M.almond(0.13, 0.2, 0.62, 0.26, .2, .16), { pivot: [0.37, 0.23], order: .3 }),
    part('eye', 2, 1, M.almond(0.07, 0.17, 0.7, 0.28, .28, .23), { pivot: [0.37, 0.23], order: .32 }),
    part('iris', 1, 2, [circle(0.37, 0.235, .055), circle(0.37, 0.235, .03)], { pivot: [0.37, 0.235], order: .35 }),
    part('pupil', 0, 2, [circle(0.37, 0.235, .01)], { pivot: [0.37, 0.235], order: .38 }),
    part('nose', 1, 1, [P1('M 0.04 0.36 C 0.06 0.1 0.06 -0.1 0.1 -0.2'), P1('M 0.1 -0.2 C 0.17 -0.2 0.2 -0.28 0.13 -0.31 C 0.08 -0.33 0.04 -0.31 0 -0.32'), spiral(0.12, -0.26, .035, .006, 2.4, -1.1)], { order: .4 }),
    part('mouth', 1, 1, [lipU], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, [[.04, .14, .17, .02], [.28, .38, .22, -.02], [.56, .66, .13, .01]], -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, [[.16, .26, .14, -.02], [.44, .54, .16, .02]], 1),
      ...seq(3, i => { const q = at(J, .6 + i * .13).p; const s = P1(`M ${q[0]} ${q[1]} C ${q[0] + .02} ${q[1] - .06} ${q[0] - .02} ${q[1] - .1} ${q[0]} ${q[1] - .14}`); return [s, curlEnd(s, .02, 1.1, i % 2 ? 1 : -1)]; }).flat()], { pivot: [0, -0.5], order: .75 }),
  ], scale: .38, cy: -.01 };
};

// ------------------------------------------------------------------ JESTER: trickster with floppy belled horns, diamond eyes, huge grin, ruff collar
MASKS.JESTER = () => {
  SEED = 89;
  const U = P1('M 0 0.62 C 0.4 0.64 0.74 0.52 0.8 0.22 C 0.85 -0.05 0.76 -0.28 0.62 -0.42');
  const J = P1('M 0.66 -0.34 C 0.54 -0.7 0.3 -0.95 0 -1.0');
  const band = P1('M 0 0.74 C 0.42 0.76 0.78 0.62 0.9 0.38');
  const hA = P1('M 0.3 0.75 C 0.6 1.2 1.2 1.25 1.6 1.06 C 1.9 0.92 2.05 0.8 2.12 0.6'), hB = P1('M 0.78 0.62 C 1.0 0.95 1.4 0.98 1.7 0.88 C 1.92 0.8 2.04 0.72 2.12 0.6');
  const hC = P1('M 0.9 0.38 C 1.3 0.6 1.9 0.5 2.3 0.28 C 2.5 0.16 2.6 0.0 2.62 -0.2'), hD = P1('M 0.86 0.2 C 1.2 0.32 1.8 0.3 2.2 0.12 C 2.42 0.02 2.56 -0.08 2.62 -0.2');
  const bell = (x, y) => [circle(x, y - .08, .07), P1(`M ${x - .04} ${y - .1} L ${x + .04} ${y - .1}`), circle(x, y - .12, .012)];
  const lipU = P1('M 0 -0.36 C 0.25 -0.36 0.5 -0.3 0.66 -0.12'), lipL = P1('M 0 -0.6 C 0.3 -0.6 0.55 -0.42 0.66 -0.14');
  const ruff = P1('M 0 -1.04 C 0.4 -1.04 0.9 -0.92 1.45 -0.7');
  return { name: 'JESTER', accent: .2, parts: [
    part('aura', 0, 0, [U, J], { pivot: [0, -0.1] }),
    part('flame', 0, 0, [hA, hB, ...bell(2.12, 0.6)], { pivot: [0.5, 0.8], order: .1, ph: 0, slot: 'crown' }),
    part('flame', 2, 1, hatch(hA, hB, 5, .2, .85, 0), { pivot: [0.5, 0.8], order: .14, ph: 0, slot: 'crown' }),
    part('flame', 0, 0, [hC, hD, ...bell(2.62, -0.2)], { pivot: [0.9, 0.3], order: .16, ph: 2 }),
    part('flame', 2, 1, hatch(hC, hD, 6, .15, .85, 0), { pivot: [0.9, 0.3], order: .18, ph: 2 }),
    part('head', 0, 0, [U, band], { order: 0 }),
    part('head', 2, 2, seq(4, i => { const q = at(band, .1 + i * .22).p, r = at(U, .1 + i * .22).p, m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2];
      return P1(`M ${m[0]} ${m[1] + .05} L ${m[0] + .045} ${m[1]} L ${m[0]} ${m[1] - .05} L ${m[0] - .045} ${m[1]} Z`); }), { order: .04 }),
    part('brow', 1, 1, [P1('M 0.14 0.4 C 0.25 0.5 0.45 0.54 0.62 0.42')], { pivot: [0.38, 0.46], order: .2 }),
    part('eye', 1, 2, [P1('M 0.2 0.22 C 0.28 0.28 0.35 0.33 0.4 0.37 C 0.45 0.33 0.52 0.28 0.6 0.22 C 0.52 0.16 0.45 0.11 0.4 0.07 C 0.35 0.11 0.28 0.16 0.2 0.22 Z')], { pivot: [0.4, 0.22], order: .3 }),
    part('iris', 1, 2, [circle(0.4, 0.22, .055)], { pivot: [0.4, 0.22], order: .34 }),
    part('pupil', 1, 2, [circle(0.4, 0.22, .018)], { pivot: [0.4, 0.22], order: .36 }),
    part('orn', 2, 2, [P1('M 0.4 0.0 L 0.44 -0.07 L 0.4 -0.14 L 0.36 -0.07 Z'), spiral(0.67, 0.14, .07, .01, 3.5, 1.3)], { order: .45 }),
    part('nose', 1, 2, [circle(0, -0.14, .085), arc(0, -0.14, .05, 1.8, 2.8)], { mirror: false, pivot: [0, -0.14], order: .4 }),
    part('mouth', 1, 1, [lipU, curlEnd(lipU, .035, 1.2, 1)], { order: .5 }),
    part('teeth', 2, 2, M.teeth(lipU, seq(7, i => [i / 8, (i + .85) / 8, .06]), -1), { order: .52 }),
    part('jaw', 0, 0, [J], { pivot: [0, -0.5], order: .7 }),
    part('jaw', 1, 1, [lipL, ...M.teeth(lipL, seq(6, i => [i / 8, (i + .85) / 8, .05]), 1)], { pivot: [0, -0.5], order: .72 }),
    part('orn', 1, 1, [ruff, ...M.scallops(ruff, 9, .085, -1)], { pivot: [0.6, -0.95], order: .8 }),
  ], scale: .38, cy: .02 };
};

// ------------------------------------------------------------------ MASKMIX: face grammar, a new chimera from the seed
const SLOT = p => p.slot || (p.role === 'jaw' && p.tier === 0 ? 'head' : ({ aura: 'head', head: 'head', horn: 'crown', flame: 'side', tent: 'side', eye: 'eyes', iris: 'eyes', pupil: 'eyes', brow: 'eyes', nose: 'nose', mouth: 'mouth', teeth: 'mouth', jaw: 'mouth', tongue: 'mouth', orn: 'orn', halo: 'halo' })[p.role] || 'orn');
const BUILT = {};
function mix(seed, chimera){
  const names = Object.keys(MASKS);
  let S2 = 1 + Math.floor(seed * 2147483) % 2147483000;
  const rnd = () => { S2 = (S2 * 16807) % 2147483647; return (S2 - 1) / 2147483646; };
  for(let i = 0; i < 3; i++) rnd();
  const pick = () => names[Math.floor(rnd() * names.length) % names.length];
  const get = n => BUILT[n] || (BUILT[n] = MASKS[n]());
  const take = (n, slot) => get(n).parts.filter(p => SLOT(p) === slot);
  const head = pick();
  const plan = { head, eyes: pick(), nose: pick(), mouth: pick(), crown: pick(), side: pick(), orn: rnd() < .6 ? head : pick() };
  let parts = [];
  ['head', 'crown', 'side', 'orn', 'eyes', 'nose', 'mouth'].forEach(sl => { parts = parts.concat(take(plan[sl], sl)); });
  if(chimera){ const s2 = pick(); if(s2 !== plan.side) parts = parts.concat(take(s2, 'side').map(p => Object.assign({}, p, { ph: (p.ph || 0) + 1.7 }))); }
  if(chimera || rnd() < .35) parts = take('DEITY', 'halo').concat(parts);
  parts = parts.map(p => Object.assign({}, p));
  const hm = get(head);
  return { name: 'MIX', parts, scale: hm.scale, cy: hm.cy, accent: rnd() < .5 ? .78 : (hm.accent === undefined ? .78 : hm.accent), plan };
}

