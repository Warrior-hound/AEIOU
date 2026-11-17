// set_b part 4: MYTHIC / ANCIENT (pharaoh mask, jackal guardian, kabuto, tengu, hoplite, Atlantis). Rig parts tagged inline.
import { TAU, P1, smooth, poly, arc, circle, ellipse, spiral, at, offset, trim, mv, sc, rot, mx, rev, sym, curlEnd, tube,
  sparkle, rrect, seq, xsAt, inPoly, cut, behind, near, hideItems, layers, union, B, resample } from './lib.mjs';
import { D, an, symOpen } from './drawings.mjs';
const PI = Math.PI;
const line = (x0, y0, x1, y1) => P1(`M ${x0} ${y0} L ${x1} ${y1}`);
const strand = (pts, curl, dir) => { const s = smooth(pts); return curl ? resample([...s, ...curlEnd(s, curl, 1.1, dir).slice(1)]) : s; };

// ------------------------------------------------------------------ PHARAOH MASK (front, striped headdress)
D('pharaoh-mask', ['mythic', 'symbol', 'psy'], () => {
  const a = B();
  const hd = sym(smooth([[0, 0.92], [0.3, 0.88], [0.5, 0.7], [0.57, 0.4], [0.6, 0.15], [0.72, -0.2], [0.78, -0.62, 1], [0.44, -0.62, 1], [0.38, -0.3], [0.33, -0.05], [0.32, 0.25], [0.25, 0.41], [0, 0.44]]));
  const face = sym(smooth([[0, 0.43], [0.24, 0.41], [0.31, 0.25], [0.31, 0.02], [0.26, -0.2], [0.15, -0.36], [0, -0.4]]));
  const beard = smooth([[0, -0.38], [0.06, -0.39], [0.065, -0.6], [0.04, -0.7], [0, -0.71], [-0.04, -0.7], [-0.065, -0.6], [-0.06, -0.39]], true);
  const cobra = [smooth([[0, 0.44], [0.05, 0.5], [0.045, 0.58], [0, 0.63], [-0.045, 0.58], [-0.05, 0.5], [0, 0.44]]), circle(0, 0.67, 0.03)];
  const cobraPoly = [...cobra[0]];
  a.part('collar'); hideItems([0.66, 0.76, 0.86].map((r, i) => [i === 0 ? 1 : 2, arc(0, -0.18, r, PI + 0.35, 2 * PI - 0.35, r * 0.7)]), [hd, beard, face], 0.025).forEach(([t, pl]) => a(t, pl));
  a.part(undefined); hideItems([[0, hd]], [cobraPoly], 0.02).forEach(([t, pl]) => a(t, pl));
  a.part('stripes');
  for(let q = -1.25; q <= PI + 1.25; q += 0.17){ const r = line(0, 0.12, Math.cos(q) * 1.4, 0.12 + Math.sin(q) * 1.4);
    cut(r, p => !inPoly(p, hd) || near([hd], 0.03)(p) || near([face], 0.05)(p)).forEach(s => a(2, s)); }
  a.part(undefined); a(0, face);
  a.part('cobra'); a(1, cobra[0], cobra[1]); a(2, line(0, 0.47, 0, 0.56));
  a.part('beard'); a(1, beard); [-0.46, -0.52, -0.58, -0.64].forEach(y => a(2, line(-0.055, y, 0.055, y)));
  a.part('eye'); const eu = P1('M 0.07 0.15 C 0.11 0.22 0.19 0.23 0.23 0.17'), el = P1('M 0.07 0.15 C 0.12 0.11 0.19 0.11 0.23 0.17'), wing = P1('M 0.23 0.17 Q 0.27 0.16 0.31 0.12');
  a(1, eu, mx(eu), el, mx(el)); a(2, wing, mx(wing));
  a.part('iris'); a(1, circle(0.148, 0.163, 0.033), circle(-0.148, 0.163, 0.033));
  a.part('brow'); const br = P1('M 0.06 0.27 C 0.12 0.31 0.22 0.31 0.29 0.25'); a(1, br, mx(br));
  a.part(undefined); a(1, P1('M 0.025 0.12 L 0.035 -0.06 Q 0.05 -0.1 0 -0.11'), P1('M -0.025 0.12 L -0.035 -0.06 Q -0.05 -0.1 0 -0.11'));
  a.part('mouth'); a(1, P1('M -0.09 -0.2 Q 0 -0.17 0.09 -0.2'), P1('M -0.07 -0.22 Q 0 -0.27 0.07 -0.22'));
  return a.items;
}, { parts: {
  stripes: { pivot: [0, 0.12], anim: [an('flicker', 0.6, 'beat', 'hat', 0.3), an('pulse', 0.015, 'beat', 'kick')] },
  cobra: { pivot: [0, 0.44], anim: [an('sway', 0.14, 'bar', 'time'), an('bob', 0.015, 'beat', 'kick')] },
  beard: { pivot: [0, -0.38], anim: [an('sway', 0.07, 'half', 'time', 0.25)] },
  eye: { pivot: [0.148, 0.163], split: true, anim: [an('blink', 0.95, '2bar', 'time', 0.6)] },
  iris: { pivot: [0.148, 0.163], split: true, anim: [an('blink', 0.95, '2bar', 'time', 0.6), an('flicker', 0.5, 'beat', 'hat')] },
  brow: { pivot: [0.17, 0.29], split: true, anim: [an('bob', 0.025, 'beat', 'snare')] },
  mouth: { pivot: [0, -0.21], anim: [an('pulse', 0.12, 'beat', 'bass')] },
  collar: { pivot: [0, -0.18], anim: [an('pulse', 0.035, 'beat', 'kick'), an('flicker', 0.3, 'beat', 'hat', 0.5)] } } });

// ------------------------------------------------------------------ JACKAL-HEADED GUARDIAN BUST (profile, facing right)
D('jackal-guardian', ['mythic', 'creature', 'symbol'], () => {
  const a = B();
  const head = smooth([[0.0, 0.35], [0.1, 0.3], [0.24, 0.23], [0.45, 0.14], [0.64, 0.07], [0.72, 0.03], [0.73, -0.02], [0.66, -0.05]]);
  const neckF = smooth([[0.34, -0.17], [0.16, -0.24], [0.08, -0.4], [0.12, -0.62], [0.32, -0.8]]);
  const back = smooth([[-0.26, 0.3], [-0.33, 0.06], [-0.31, -0.24], [-0.4, -0.52], [-0.62, -0.8]]);
  const ear = smooth([[-0.26, 0.3], [-0.24, 0.55], [-0.15, 0.92, 1], [-0.06, 0.6], [0.0, 0.35]]);
  const jaw = smooth([[0.66, -0.07], [0.5, -0.12], [0.34, -0.17]]);
  a.part('head'); a(0, head, neckF, back); a.part(undefined); a(0, P1('M -0.62 -0.8 Q -0.15 -0.88 0.32 -0.8'));
  a.part('ear'); a(0, ear); a(2, smooth([[-0.2, 0.36], [-0.17, 0.62], [-0.15, 0.8], [-0.1, 0.6], [-0.07, 0.38]]));
  a.part('jaw'); a(0, jaw); a(1, P1('M 0.71 -0.035 Q 0.6 -0.06 0.48 -0.07'));
  a.part('head'); a(1, smooth([[0.69, 0.06], [0.73, 0.02], [0.7, -0.01]])); a(2, P1('M 0.3 0.06 Q 0.45 0.02 0.6 0.0'));
  a.part('eye'); a(1, P1('M 0.13 0.15 C 0.17 0.2 0.24 0.2 0.27 0.15'), P1('M 0.13 0.15 C 0.17 0.12 0.23 0.12 0.27 0.15')); a(2, P1('M 0.27 0.15 Q 0.32 0.13 0.36 0.08'));
  a.part('iris'); a(1, circle(0.2, 0.157, 0.022));
  a.part('collar');
  const cl = [[-0.4, 0.02], [-0.5, 0.0], [-0.6, -0.02]];
  cl.forEach(([dy, w], i) => a(i ? 2 : 1, P1(`M ${-0.34 + dy * 0.2} ${-0.42 + dy} Q ${-0.1} ${-0.5 + dy - 0.06} ${0.12 + dy * 0.05} ${-0.5 + dy * 0.6}`)));
  seq(7, i => { const t = 0.12 + i * 0.12, A = at(P1('M -0.36 -0.42 Q -0.1 -0.56 0.12 -0.5'), t).p; a(2, line(A[0], A[1], A[0] + 0.005, A[1] - 0.1)); });
  a.part('stripe'); a(2, smooth([[-0.3, 0.12], [-0.12, 0.08], [0.02, 0.0], [0.1, -0.12]]), smooth([[-0.31, -0.06], [-0.14, -0.1], [0.0, -0.18], [0.07, -0.3]]));
  a.part('ankh'); a(1, sparkle(0.6, 0.6, 0.1)); a(2, sparkle(0.82, 0.32, 0.06));
  return a.items;
}, { parts: {
  head: { pivot: [0, -0.2], anim: [an('bob', 0.03, 'beat', 'kick')] },
  ear: { pivot: [-0.13, 0.33], parent: 'head', anim: [an('flap', 0.18, 'beat', 'hat', 0.1)] },
  jaw: { pivot: [0.34, -0.17], parent: 'head', anim: [an('flap', -0.1, 'beat', 'snare')] },
  eye: { pivot: [0.2, 0.157], parent: 'head', anim: [an('blink', 0.9, '2bar', 'time', 0.4)] },
  iris: { pivot: [0.2, 0.157], parent: 'head', anim: [an('blink', 0.9, '2bar', 'time', 0.4)] },
  stripe: { pivot: [-0.1, -0.05], parent: 'head', anim: [an('draw', 1, 'bar', 'time')] },
  collar: { pivot: [-0.1, -0.5], anim: [an('flicker', 0.4, 'beat', 'hat'), an('pulse', 0.03, 'beat', 'kick')] },
  ankh: { pivot: [0.6, 0.6], anim: [an('spin', PI / 2, 'bar', 'time'), an('pulse', 0.4, 'beat', 'hat')] } } });

// ------------------------------------------------------------------ SAMURAI KABUTO (front, crescent crest)
D('samurai-kabuto', ['mythic', 'object', 'symbol'], () => {
  const a = B();
  const dome = sym(smooth([[0, 0.56], [0.26, 0.53], [0.43, 0.41], [0.51, 0.22], [0.53, 0.06, 1], [0, 0.04]]));
  const crest = resample([...arc(0, 0.82, 0.5, PI + 0.3, 2 * PI - 0.3), ...rev(arc(0, 1.0, 0.58, PI + 0.6, 2 * PI - 0.6)).slice(0)]);
  const crestC = resample([...crest, crest[0]]);
  const brim = resample([...P1('M -0.6 0.06 Q 0 -0.08 0.6 0.06'), ...P1('M 0.6 0.06 L 0.63 -0.01'), ...P1('M 0.63 -0.01 Q 0 -0.2 -0.63 -0.01'), [-0.6, 0.06]]);
  const turn = smooth([[0.5, 0.18], [0.68, 0.26], [0.78, 0.14], [0.66, 0.02]], true);
  a.part(undefined);
  hideItems([[0, dome], [2, arc(0, 0.04, 0.17, 0.05, PI / 2, 0.5)], [2, arc(0, 0.04, -0.17, 0.05, PI / 2, 0.5)], [2, arc(0, 0.04, 0.35, 0.05, PI / 2, 0.5)], [2, arc(0, 0.04, -0.35, 0.05, PI / 2, 0.5)], [2, line(0, 0.04, 0, 0.56)]],
    [crestC, brim], 0.02).forEach(([t, pl]) => a(t, pl));
  a(0, brim);
  seq(9, i => a(2, circle(-0.44 + i * 0.11, -0.04 - 0.07 * (1 - Math.pow((-0.44 + i * 0.11) / 0.6, 2)), 0.012)));
  a.part('turnback'); a(1, turn, mx(turn));
  for(let k = 0; k < 4; k++){
    a.part('lame' + k);
    const y0 = -0.06 - 0.13 * k, x1 = 0.72 + 0.07 * k, y1 = -0.16 - 0.13 * k;
    const c = P1(`M 0.44 ${y0} Q 0.62 ${y0 + 0.01} ${x1} ${y1}`), e = line(x1, y1, x1 - 0.02, y1 - 0.1), b2 = P1(`M ${x1 - 0.02} ${y1 - 0.1} Q 0.62 ${y0 - 0.1} 0.44 ${y0 - 0.1}`);
    hideItems([[k ? 1 : 0, c], [1, e], [1, b2]], [turn], 0.02).forEach(([t, pl]) => a(t, pl, mx(pl)));
    seq(3, i => { const p = at(c, 0.3 + i * 0.25).p; const l = line(p[0], p[1] - 0.02, p[0], p[1] - 0.08); a(2, l, mx(l)); });
  }
  a.part('crest'); a(0, crestC); a(2, trim(arc(0, 0.9, 0.53, PI + 0.5, 2 * PI - 0.5), 0.2, 0.8));
  a.part('jewel'); a(1, circle(0, 0.28, 0.035)); a(2, circle(0, 0.28, 0.065));
  return a.items;
}, { parts: {
  crest: { pivot: [0, 0.32], anim: [an('sway', 0.06, '2bar', 'time'), an('pulse', 0.04, 'beat', 'kick')] },
  jewel: { pivot: [0, 0.28], anim: [an('pulse', 0.5, 'beat', 'kick'), an('flicker', 0.5, 'beat', 'hat')] },
  turnback: { pivot: [0.55, 0.12], split: true, anim: [an('flap', 0.1, 'beat', 'snare')] },
  lame0: { pivot: [0.44, -0.06], split: true, anim: [an('flap', -0.05, 'beat', 'kick', 0.0)] },
  lame1: { pivot: [0.44, -0.19], split: true, anim: [an('flap', -0.07, 'beat', 'kick', 0.08)] },
  lame2: { pivot: [0.44, -0.32], split: true, anim: [an('flap', -0.09, 'beat', 'kick', 0.16)] },
  lame3: { pivot: [0.44, -0.45], split: true, anim: [an('flap', -0.11, 'beat', 'kick', 0.24)] } } });

// ------------------------------------------------------------------ TENGU MASK (front)
D('tengu-mask', ['mythic', 'creature', 'psy'], () => {
  const a = B();
  const face = sym(smooth([[0, 0.6], [0.3, 0.56], [0.47, 0.38], [0.52, 0.05], [0.45, -0.3], [0.28, -0.55], [0, -0.62]]));
  const noseC = smooth([[0.0, 0.12], [0.07, 0.0], [0.18, -0.13], [0.33, -0.2], [0.42, -0.18]]);
  const nose = tube(noseC, t => 0.085 - 0.05 * t);
  const cap = poly([[-0.1, 0.56], [0.1, 0.56], [0.13, 0.66], [0, 0.74], [-0.13, 0.66]], true);
  a.part(undefined); hideItems([[0, face]], [nose, cap], 0.02).forEach(([t, pl]) => a(t, pl));
  a.part('cap'); a(1, cap); a(2, line(0, 0.56, 0, 0.74), line(-0.06, 0.56, -0.07, 0.7), line(0.06, 0.56, 0.07, 0.7));
  a.part('eye'); const eu = P1('M 0.09 0.17 C 0.15 0.25 0.26 0.27 0.33 0.24'), el = P1('M 0.09 0.17 C 0.16 0.12 0.26 0.14 0.33 0.24');
  hideItems([[1, eu], [1, mx(eu)], [1, el], [1, mx(el)]], [nose], 0.02).forEach(([t, pl]) => a(t, pl));
  a.part('iris'); a(1, circle(0.21, 0.205, 0.035), circle(-0.21, 0.205, 0.035));
  a.part('brow'); [[0.06, 0.3, 0.42, 0.44, 0.04], [0.1, 0.36, 0.36, 0.5, 0.03]].forEach(([x0, y0, x1, y1, cr], i) => { const s = strand([[x0, y0], [(x0 + x1) / 2, y0 + 0.08], [x1, y1]], cr, -1); a(i ? 2 : 1, s, mx(s)); });
  a.part('nose'); a(0, nose); a(2, trim(offset(noseC, 0.03), 0.15, 0.8), circle(0.37, -0.2, 0.012));
  a.part('mustache'); const mu = strand([[0.04, -0.22], [0.2, -0.24], [0.34, -0.2]], 0.04, 1); a(1, mu, mx(mu));
  a.part(undefined); a(1, P1('M -0.12 -0.32 Q 0 -0.36 0.12 -0.32'));
  a.part('beard'); [[-0.14, 0.2], [-0.05, 0.3], [0.05, 0.3], [0.14, 0.2]].forEach(([x, l], i) => a(i % 3 ? 1 : 2, strand([[x, -0.5], [x * 1.2 + 0.02, -0.5 - l * 0.5], [x * 1.1 - 0.03, -0.5 - l]], 0.025, i < 2 ? 1 : -1)));
  a.part('hair'); [[0.46, 0.3, 0.62, 0.42, 0.045], [0.51, 0.05, 0.68, 0.08, 0.045], [0.46, -0.2, 0.6, -0.3, 0.04]].forEach(([x0, y0, x1, y1, cr], i) => {
    const s = strand([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 + (i - 1) * -0.04 + 0.04], [x1, y1]], cr, i < 2 ? 1 : -1); a(1, s, mx(s)); });
  return a.items;
}, { parts: {
  nose: { pivot: [0.0, 0.1], anim: [an('sway', 0.05, 'half', 'time'), an('bob', 0.02, 'beat', 'kick')] },
  eye: { pivot: [0.21, 0.205], split: true, anim: [an('blink', 0.9, '2bar', 'time', 0.3)] },
  iris: { pivot: [0.21, 0.205], split: true, anim: [an('blink', 0.9, '2bar', 'time', 0.3), an('orbit', 0.01, 'bar', 'time')] },
  brow: { pivot: [0.08, 0.32], split: true, anim: [an('flap', 0.14, 'beat', 'snare')] },
  mustache: { pivot: [0.04, -0.22], split: true, anim: [an('wave', 0.04, 'half', 'time')] },
  beard: { pivot: [0, -0.5], anim: [an('wave', 0.05, 'bar', 'time')] },
  hair: { pivot: [0.5, 0.05], split: true, anim: [an('wave', 0.05, 'half', 'time', 0.2)], lrPhase: 0.5 },
  cap: { pivot: [0, 0.56], anim: [an('flap', 0.06, 'beat', 'kick')] } } });

// ------------------------------------------------------------------ GREEK HOPLITE HELMET WITH PLUME (profile, facing right)
D('hoplite-helmet', ['mythic', 'object', 'symbol'], () => {
  const a = B();
  const helm = smooth([[-0.05, 0.52], [0.3, 0.47], [0.48, 0.3], [0.53, 0.1], [0.52, -0.15], [0.5, -0.4], [0.42, -0.52, 1], [0.15, -0.5], [-0.08, -0.42], [-0.22, -0.42],
    [-0.35, -0.5], [-0.5, -0.58, 1], [-0.47, -0.4], [-0.42, -0.1], [-0.4, 0.15], [-0.3, 0.4]], true);
  const slot = smooth([[0.53, 0.14, 1], [0.36, 0.17], [0.22, 0.1], [0.3, 0.02], [0.52, 0.03, 1]]);
  a.part(undefined);
  a(0, helm); a.part('slot'); a(1, slot); a.part('mouth'); a(1, P1('M 0.51 -0.2 Q 0.42 -0.24 0.3 -0.32'));
  a.part('brow'); a(2, trim(offset(helm, -0.05), 0.02, 0.2)); a.part('neck'); a(2, P1('M -0.4 -0.3 Q -0.2 -0.32 0.0 -0.4'));
  a.part('scroll'); a(2, spiral(0.22, -0.24, 0.07, 0.01, 0, 1.6));
  a.part('holder'); a(1, rrect(-0.02, 0.57, 0.08, 0.1, 0.02));
  const outer = smooth([[0.33, 0.6], [0.28, 0.84], [0.0, 0.96], [-0.4, 0.9], [-0.68, 0.62], [-0.8, 0.28], [-0.76, 0.06]]);
  const inner = smooth([[0.3, 0.6], [0.0, 0.64], [-0.35, 0.58], [-0.56, 0.38], [-0.64, 0.12]]);
  a.part('plume'); a(0, outer, inner); a(1, line(-0.76, 0.06, -0.64, 0.12), line(0.33, 0.6, 0.3, 0.6));
  a.part('hair*'); seq(9, i => { const t = 0.08 + i * 0.105, p = at(inner, t).p, q = at(outer, t * 0.96 + 0.02).p;
    a(2, P1(`M ${p[0]} ${p[1]} Q ${(p[0] + q[0]) / 2 + 0.04} ${(p[1] + q[1]) / 2 + 0.02} ${p[0] * 0.15 + q[0] * 0.85} ${p[1] * 0.15 + q[1] * 0.85}`)); });
  return a.items;
}, { parts: {
  plume: { pivot: [0.3, 0.6], anim: [an('wave', 0.035, 'bar', 'time'), an('sway', 0.03, 'beat', 'kick')] },
  'hair*': { pivot: [0.0, 0.62], stagger: 0.11, anim: [an('wave', 0.03, 'half', 'time', 0.3), an('flicker', 0.35, 'beat', 'hat')] },
  slot: { pivot: [0.36, 0.1], anim: [an('flicker', 0.6, 'beat', 'hat'), an('pulse', 0.15, 'beat', 'kick')] },
  mouth: { pivot: [0.51, -0.2], anim: [an('flap', 0.06, 'beat', 'snare')] },
  brow: { pivot: [0.3, 0.45], anim: [an('draw', 1, 'bar', 'time')] },
  neck: { pivot: [-0.4, -0.3], anim: [an('wave', 0.015, 'half', 'time')] },
  holder: { pivot: [-0.02, 0.52], anim: [an('pulse', 0.12, 'beat', 'kick')] },
  scroll: { pivot: [0.22, -0.24], anim: [an('spin', -TAU, '2bar', 'time')] } } });

// ------------------------------------------------------------------ SUNKEN ATLANTIS TEMPLE (columns + waves)
D('atlantis-temple', ['mythic', 'organic', 'symbol'], () => {
  const a = B();
  a.part(undefined);
  a(0, poly([[-0.66, 0.22], [0.66, 0.22], [0, 0.5]], true)); a(2, poly([[-0.48, 0.26], [0.48, 0.26], [0, 0.44]], true));
  a(0, poly([[-0.6, 0.1], [0.6, 0.1], [0.6, 0.22], [-0.6, 0.22]], true));
  a(0, poly([[-0.7, -0.6], [0.7, -0.6], [0.7, -0.66], [-0.7, -0.66]], true)); a(1, poly([[-0.78, -0.66], [0.78, -0.66], [0.78, -0.73], [-0.78, -0.73]], true));
  a(1, poly([[-0.86, -0.73], [0.86, -0.73], [0.86, -0.8], [-0.86, -0.8]], true));
  [-0.42, -0.14, 0.14, 0.42].forEach((x, i) => {
    a.part('col' + i);
    a(1, poly([[x - 0.055, -0.6], [x - 0.055, 0.04], [x - 0.08, 0.04], [x - 0.08, 0.1], [x + 0.08, 0.1], [x + 0.08, 0.04], [x + 0.055, 0.04], [x + 0.055, -0.6]]));
    a(2, line(x - 0.018, -0.57, x - 0.018, 0.01), line(x + 0.018, -0.57, x + 0.018, 0.01));
  });
  a.part('ornament'); a(2, circle(0, 0.33, 0.045));
  a.part('surface'); [0.86, 0.76].forEach((y, k) => a(k ? 2 : 1, smooth(seq(13, i => [-0.95 + i * 0.158, y + (i % 2 ? 0.035 : -0.035) * (k ? 0.7 : 1)]))));
  a.part('rays'); [[-0.6, -0.75], [-0.2, -0.32], [0.3, 0.12], [0.7, 0.52]].forEach(([x0, x1]) => a(2, line(x0, 0.7, x1, 0.56)));
  a.part('weedL'); [[-0.92, 0.25], [-0.82, 0.4]].forEach(([x, h]) => a(1, smooth([[x, -0.8], [x + 0.05, -0.8 + h * 0.35], [x - 0.04, -0.8 + h * 0.7], [x + 0.03, -0.8 + h]])));
  a.part('weedR'); [[0.9, 0.45], [0.8, 0.3]].forEach(([x, h]) => a(1, smooth([[x, -0.8], [x - 0.05, -0.8 + h * 0.35], [x + 0.04, -0.8 + h * 0.7], [x - 0.03, -0.8 + h]])));
  a.part('bubbles'); [[0.08, 0.6, 0.03], [0.14, 0.67, 0.02], [-0.45, 0.62, 0.025], [0.62, 0.36, 0.02]].forEach(([x, y, r]) => a(2, circle(x, y, r)));
  a.part('fish'); a(1, smooth([[-0.7, 0.42, 1], [-0.62, 0.47], [-0.52, 0.44], [-0.48, 0.42, 1], [-0.52, 0.4], [-0.62, 0.37], [-0.7, 0.42, 1], [-0.76, 0.46, 1], [-0.76, 0.38, 1], [-0.7, 0.42]]));
  return a.items;
}, { parts: {
  surface: { pivot: [-0.95, 0.8], anim: [an('wave', 0.03, 'bar', 'time')] },
  rays: { pivot: [0, 0.7], anim: [an('flicker', 0.5, 'beat', 'hat'), an('sway', 0.05, '2bar', 'time')] },
  col0: { pivot: [-0.42, -0.6], anim: [an('flicker', 0.25, 'beat', 'hat', 0.1)] }, col1: { pivot: [-0.14, -0.6], anim: [an('flicker', 0.25, 'beat', 'hat', 0.35)] },
  col2: { pivot: [0.14, -0.6], anim: [an('flicker', 0.25, 'beat', 'hat', 0.6)] }, col3: { pivot: [0.42, -0.6], anim: [an('flicker', 0.25, 'beat', 'hat', 0.85)] },
  ornament: { pivot: [0, 0.33], anim: [an('pulse', 0.5, 'beat', 'kick')] },
  weedL: { pivot: [-0.87, -0.8], anim: [an('wave', 0.05, 'bar', 'time')] }, weedR: { pivot: [0.85, -0.8], anim: [an('wave', 0.05, 'bar', 'time', 0.5)] },
  bubbles: { pivot: [0.2, 0.6], anim: [an('bob', 0.06, 'half', 'time'), an('emit', 0.4, 'bar', 'time', 0, { axis: [0, 1], shape: 'ring', count: 4, size: 0.035 })] },
  fish: { pivot: [-0.6, 0.42], anim: [an('orbit', 0.05, '2bar', 'time'), an('wave', 0.02, 'half', 'time')] } } });
