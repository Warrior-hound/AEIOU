import re
def patch(fn, lines, extra_subs, tail_file):
    L = open(fn, encoding='utf8').read().split('\n')
    for ln, new in lines.items():
        assert L[ln - 1].lstrip().startswith('return ['), (fn, ln, L[ln - 1][:60])
        L[ln - 1] = new
    s = '\n'.join(L)
    for a, b in extra_subs:
        assert a in s, (fn, a[:70]); s = s.replace(a, b)
    s = s.replace("import { tube, P1,", "import { G, GS, A, layeredEach, tube, P1,", 1)
    i = s.index("export default [")
    s = s[:i] + open(tail_file, encoding='utf8').read()
    open(fn, 'w', encoding='utf8').write(s)

patch('d3.mjs', {
 22: "  return [...G('shell', T(0, shell)), ...G('foot', T(0, ...footL)), ...G('spiral', T(1, spC)), ...G('stalkR', T(1, s1, eyes[0])), ...G('stalkL', T(1, s2, eyes[1])), ...G('shell', T(2, ...ridges)), ...G('foot', T(2, mouth, ...footD)), ...G('trail', T(2, ...trail)), ...G('feeler', T(2, ...low))];",
 41: "  const rl = rays.filter(r => r[0]).map(r => r[1]), rs = rays.filter(r => !r[0]).map(r => r[1]);\n  return [...G('lids', T(0, U, L)), ...G('iris', T(1, ...keepIn(iris))), ...G('pupil', T(1, pupil)), ...G('lids', T(1, outerU, outerL)), ...G('raysLong', T(1, ...rl)), ...G('iris', T(2, ...keepIn(ring), hl)), ...G('raysShort', T(2, ...rs)), ...G('tips', T(2, ...tips))];",
 57: "  return [...G('head', T(0, head)), ...GS('eye', T(0, ...both(eye))), ...G('mouth', T(1, mouth)), ...T(1, ...neck, collar), ...GS('glint', T(2, ...both(glint))), ...G('head', T(2, ...nose, ...temple, ...cheek)), ...G('brow', T(2, brow)), ...G('halo', T(2, ...halo))];",
 83: "  return [...G('face', T(0, face)), ...GS('horn', T(0, sideOut, sideIn, mir(sideOut), mir(sideIn))), ...G('spike', T(0, midR, mir(midR))), ...G('ruff', T(0, ruff)), ...G('face', T(1, band)), ...G('hornR', T(1, bellR)), ...G('hornL', T(1, mir(bellR))), ...G('spike', T(1, bellC)),\n    ...GS('eye', T(1, eyeL(0.18), eyeL(-0.18))), ...G('grin', T(1, grin, grinL)), ...G('ruff', T(1, ruffTop)), ...G('aura', T(1, ...aura)), ...G('spiralR', T(2, eyeS(0.18))), ...G('spiralL', T(2, eyeS(-0.18))),\n    ...G('spike', T(2, diamonds[0])), ...GS('horn', T(2, ...diamonds.slice(1))), ...G('face', T(2, ...cheeks, ...brows, nose))];",
 106: "  return [...G('body', T(0, body)), ...G('tail', T(0, ...clip(tailS, [body]))), ...GS('eye', T(1, ...eyes)), ...G('mouth', T(1, nose, mouth)), ...G('body', T(1, chin)), ...G('body', T(2, ...earIn)), ...GS('eye', T(2, ...pup)), ...GS('whisk', T(2, ...whisk)), ...G('moon', T(2, moon)), ...G('stars', T(2, ...stars)), ...G('body', T(2, ...paws))];",
}, [], 'tools/rig_d3.txt')

patch('d4.mjs', {
 30: "  return [...G('body', T(0, body)), ...G('branch', T(0, branch)), ...G('face', T(1, disc, beak)), ...GS('eye', T(1, ...eyes)), ...GS('wing', T(1, ...wing)), ...GS('iris', T(2, ...iris, ...glint)), ...GS('wing', T(2, ...wingF)), ...G('chest', T(2, ...chest)), ...T(2, ...talons), ...G('twig', T(2, twig)), ...G('face', T(2, ...tuft))];",
 54: "  return [...G('body', T(0, bodyS)), ...G('head', T(0, headS)), ...G('jaw', T(0, jawS)), ...G('ear', T(0, ear)), ...G('tail', T(0, ...clip(tail, [body]))), ...G('moon', T(1, ...clip(moon, [body]))), ...T(1, rock), ...G('body', T(1, leg, hip)),\n    ...G('moon', T(2, ...craters)), ...G('head', T(2, eye)), ...G('fur', T(2, fur)), ...T(2, ...rocks), ...G('stars', T(2, ...stars)), ...G('tail', T(2, ...tailFur))];",
 78: "  const tn = ['tailC', 't2R', 't2L', 't1R', 't1L'];\n  return [...GS('wing', T(0, ...both(wing))), ...G('body', T(0, body)), ...tailE.flatMap((ls, i) => G(tn[i], T(1, ...ls))), ...G('head', T(1, head)), ...G('crest', T(1, ...crestC)), ...GS('wing', T(2, ...inner.flatMap(both), ...both(cov))), ...G('head', T(2, eye)), ...G('body', T(2, ...breast)),\n    ...tailV.map((v, i) => [v, (i < 2 ? 't1' : 't2') + (i % 2 ? 'L' : 'R')]).flatMap(([v, n]) => clip(v, [body]).map(p => [2, p, n]))];",
 112: "  PIV.dragon = { h0, nose: H([[0.52, 0.04]])[0], leg1: legBase(.2), leg2: legBase(.55) };\n  return [...G('body', T(0, ...clip(bodyO, [headPoly]))), ...G('head', T(0, head)), ...G('leg1', T(1, ...legs.slice(0, 4))), ...G('leg2', T(1, ...legs.slice(4))), ...G('head', T(1, horn, tine, eye)), ...G('whiskerU', T(1, wh1)), ...G('whiskerD', T(1, wh2)), ...G('body', T(1, ...tuft)), ...G('pearl', T(1, pearl[0])),\n    ...G('body', T(2, ...spikes, ...belly)), ...G('mane', T(2, ...maneC)), ...G('head', T(2, ...teeth, nostril)), ...G('pearlRays', T(2, ...pearl.slice(1)))];",
 134: "  PIV.ouro = { eye: H([[0.19, 0.08]])[0] };\n  return [...G('snake', T(0, ...tailL, head)), ...G('eye', T(1, eye)), ...G('snake', T(1, brow)), ...G('ring', T(1, ringIn)), ...G('snake', T(2, ...clipAll(scales, [headPoly]))), ...G('star', T(2, sparkle(0, 0, .14))), ...G('dots', T(2, ...dots))];",
}, [
 ("  const body = J(a, ear, back, bottom, front, mouth);",
  "  const body = J(a, ear, back, bottom, front, mouth);\n  const frontLow = thru([[0.3, -0.86], [0.25, -0.6], [0.22, -0.3], [0.28, 0.0], [0.33, 0.3], [0.4, 0.55]]);\n  const bodyS = J(back, bottom, frontLow), jawS = J(thru([[0.4, 0.55], [0.5, 0.7], [0.61, 0.79]]), P1('M 0.61 0.79 C 0.55 0.77 0.48 0.74 0.44 0.73')), headS = J(P1('M 0.44 0.73 C 0.48 0.8 0.52 0.86 0.56 0.93'), a);"),
 ("  const tails = layered([body, tc, t2, mir(t2), t1, mir(t1)]).slice(1);", "  const tailE = layeredEach([body, tc, t2, mir(t2), t1, mir(t1)]).slice(1);"),
 ("  const legs = [...leg(.2, 1, .3), ...leg(.55, 1, .28)];", "  const legs = [...leg(.2, 1, .3), ...leg(.55, 1, .28)];\n  const legBase = f => R[Math.round(f * (n - 1))];"),
 ("const T = (t, ...pls) =>", "export const PIV = {};\nconst T = (t, ...pls) =>"),
], 'tools/rig_d4.txt')
print('ok')
