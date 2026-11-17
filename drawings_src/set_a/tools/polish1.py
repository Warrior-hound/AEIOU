s=open('d7.mjs',encoding='utf8').read()
def rep(a,b):
    global s
    assert a in s, a[:80]; s=s.replace(a,b)
i=s.index("// layered feather wing"); j=s.index("// place a wing")
s=s[:i]+open('tools/wing.txt',encoding='utf8').read()+s[j:]
i=s.index("// place a wing"); j=s.index("// ---------------------------------------------------------------- howling wolf")
s=s[:i]+open('tools/place.txt',encoding='utf8').read()+s[j:]
rep("  const ruff = bumps([[0.04, 0.6], [-0.03, 0.5], [-0.09, 0.4], [-0.15, 0.3]], 3, .02, 1);",
"""  const HX = pl => pl.map(([x, y]) => [0.2 + (x - 0.24) * 1.45, 0.42 + (y - 0.6) * 1.45]);
  const headS2 = HX(headS), ear2 = HX(ear), jaw2 = HX(jawS);
  const nape = ear2[ear2.length - 1], thr = jaw2[0];
  const ruff = bumps([nape, [nape[0] - 0.06, nape[1] - 0.1], [-0.1, 0.18], [-0.16, 0.08]], 3, .014, 1);""")
rep("const back = thru([[-0.15, 0.3], [-0.28, 0.12], [-0.42, -0.08], [-0.54, -0.32], [-0.6, -0.56], [-0.56, -0.78], [-0.48, -0.86]]);",
    "const back = thru([[-0.16, 0.08], [-0.3, -0.06], [-0.44, -0.2], [-0.56, -0.4], [-0.6, -0.6], [-0.56, -0.78], [-0.48, -0.86]]);")
rep("const chest = bumps([[0.22, -0.26], [0.27, -0.08], [0.33, 0.1], [0.38, 0.28], [0.42, 0.44], [0.44, 0.52]], 5, .022, -1);",
    "const chest = bumps([[0.22, -0.26], [0.28, -0.1], [0.34, 0.06], [0.38, 0.2], thr], 4, .014, -1);")
rep("  const throat = thru([[0.44, 0.52], [0.47, 0.64]]);\n","")
rep("const bodyS = J(ruff, back, ground, legF, chest, throat);","const bodyS = J(ruff, back, ground, legF, chest);")
rep("const sil = close(J(headS, ear, bodyS, jawS));","const sil = close(J(headS2, ear2, bodyS, jaw2));")
rep("const eye = P1('M 0.24 0.66 C 0.27 0.69 0.31 0.7 0.34 0.69');","const eye = HX(P1('M 0.24 0.66 C 0.27 0.69 0.31 0.7 0.34 0.69'));")
rep("const nose = P1('M 0.47 0.955 C 0.48 0.94 0.49 0.935 0.5 0.94');","const nose = HX(P1('M 0.47 0.955 C 0.48 0.94 0.49 0.935 0.5 0.94'));")
rep("const fur = [P1('M -0.04 0.3 C -0.1 0.18 -0.16 0.1 -0.22 0.04'), P1('M 0.12 0.14 C 0.1 0.04 0.1 -0.06 0.12 -0.14')];",
    "const fur = [P1('M -0.1 0.02 C -0.16 -0.08 -0.22 -0.14 -0.28 -0.2'), P1('M 0.14 0.04 C 0.12 -0.06 0.12 -0.14 0.14 -0.22')];")
rep("const moon = circle(-0.42, 0.56, .34), craters = [circle(-0.52, 0.66, .06), circle(-0.34, 0.44, .04), circle(-0.48, 0.38, .025)];",
    "const moon = circle(-0.5, 0.6, .34), craters = [circle(-0.6, 0.7, .06), circle(-0.42, 0.48, .04), circle(-0.56, 0.42, .025)];")
rep("return [...G('head', T(0, headS)), ...G('jaw', T(0, jawS)), ...G('ear', T(0, ear)),","return [...G('head', T(0, headS2)), ...G('jaw', T(0, jaw2)), ...G('ear', T(0, ear2)),")
rep("{ name: 'head', parent: 'body', pivot: [0.2, 0.6],","{ name: 'head', parent: 'body', pivot: [0.1, 0.36],")
rep("{ name: 'jaw', parent: 'head', pivot: [0.45, 0.66],","{ name: 'jaw', parent: 'head', pivot: [0.52, 0.48],")
rep("{ name: 'ear', parent: 'head', pivot: [0.1, 0.66],","{ name: 'ear', parent: 'head', pivot: [-0.0, 0.5],")
rep("{ name: 'moon', pivot: [-0.42, 0.56],","{ name: 'moon', pivot: [-0.5, 0.6],")
rep("const sp = thru([P(0, 0), P(.3, -.05), P(.6, .07), P(.85, .06), P(1, -.04)]);","const sp = thru([P(0, 0), P(.35, -.03), P(.68, .05), P(1, .0)]);")
rep("const shape = tubeP(sp, f => .095 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.02)), .55) + .003);","const shape = tubeP(sp, f => .12 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, f), 1.5)), .6) + .003);")
rep("items.push(...clip(t.shape, front).map(p => [0, p, nm]), ...clip(t.tip, front).map(p => [2, p, nm]), ...clip(t.vein, front).map(p => [2, p, nm]));","items.push(...clip(t.shape, front).map(p => [0, p, nm]), ...clip(t.tip, front).map(p => [2, p, nm]));")
rep("const tq = at(sp, .8), w = .075;","const tq = at(sp, .82), w = .1;")
rep("const pup = both(ellipse(0.155, 0.285, .012, .028));","const pup = both(circle(0.16, 0.29, .014));")
rep("...G('tail', T(1, tail)), ...G('head', T(2, ...clipAll(stripes, []), brow, ...beardX))","...G('head', T(2, ...clipAll(stripes, []), brow, ...beardX))")
rep("    { name: 'tail', pivot: [-0.8, -0.58], anim: [A('wave', .03, 'bar', 'mid', 0, null, { k: .8 })] },\n","")
rep("const near = placeWing(W, 1.2, 0.06, 0.26, 0, []);\n  const far = placeWing(W, 1.0, -0.12, 0.36, -.12, [...near.polys]);",
    "const near = placeWing(W, 1.2, 0.06, 0.26, 0, []);\n  const far = placeWing(W, 1.0, -0.14, 0.36, -.14, [...near.polys], true);")
rep("const legHR = tubeP(thru([[-0.54, -0.04], [-0.42, -0.36], [-0.58, -0.6], [-0.55, -0.82]]), f => .11 * (1 - f * .65) + .01);","const legHR = tubeP(thru([[-0.54, -0.04], [-0.44, -0.36], [-0.58, -0.6], [-0.55, -0.82]]), f => .1 * (1 - f * .66) + .004);")
rep("const legHL = tubeP(thru([[-0.44, -0.08], [-0.32, -0.38], [-0.46, -0.6], [-0.42, -0.84]]), f => .09 * (1 - f * .6) + .01);","const legHL = tubeP(thru([[-0.42, -0.12], [-0.32, -0.38], [-0.46, -0.6], [-0.42, -0.84]]), f => .07 * (1 - f * .55) + .004);")
rep("...G('wingFar', T(1, ...clipAll(far.t0, [sil]), ...clipAll(far.t1, [sil]))),\n    ...G('wing', T(1, ...near.t1)), ...G('legFR'",
    "...G('wingFar', T(1, ...clipAll(far.t1, [sil]))),\n    ...G('wing', T(1, ...near.t1)), ...G('legFR'")
rep("const near = placeWing(W, 1.05, 0.0, 0.2, 0, []);\n  const far = placeWing(W, .9, -0.16, 0.3, -.12, [...near.polys]);",
    "const near = placeWing(W, 1.1, 0.0, 0.2, 0, []);\n  const far = placeWing(W, .92, -0.18, 0.3, -.14, [...near.polys], true);")
rep("...G('wingFar', T(1, ...clipAll(far.t0, [sil]), ...clipAll(far.t1, [sil]))), ...G('wing', T(1, ...near.t1)),",
    "...G('wingFar', T(1, ...clipAll(far.t1, [sil]))), ...G('wing', T(1, ...near.t1)),")
open('d7.mjs','w',encoding='utf8').write(s)
print('ok')
