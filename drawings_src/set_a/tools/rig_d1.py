s=open('d1.mjs',encoding='utf8').read()
s=s.replace("import { tube, P1,","import { G, A, layeredEach, tube, P1,")
def rep(a,b):
    global s
    assert a in s, a[:70]
    s=s.replace(a,b)
rep("  return [...T(0, cap, ...stemC), ...T(1, ...both(gill), skirt, ...spots.map(s => ellipse(...s))), ...T(2, ...gills, ...volva, ...grass)];",
"""  const grassR = [P1('M 0.34 -0.95 Q 0.4 -0.84 0.48 -0.78'), P1('M 0.4 -0.95 Q 0.5 -0.88 0.6 -0.87'), P1('M 0.3 -0.95 Q 0.33 -0.86 0.31 -0.8')];
  return [...G('cap', T(0, cap)), ...T(0, ...stemC), ...G('cap', T(1, ...both(gill))), ...G('skirt', T(1, skirt)), ...G('spots', T(1, ...spots.map(s => ellipse(...s)))),
    ...G('gills', T(2, ...gills)), ...T(2, ...volva), ...G('grassR', T(2, ...grassR)), ...G('grassL', T(2, ...grassR.map(mir)))];""")
rep("""  return [...T(0, a.cap, ...capB, ...capC, ...a.stem, ...stB, ...stC), ...T(1, ground, ...clipAll(b.gills, [a.cap]), ...a.gills, ...clipAll(c.gills, [a.cap])),
    ...T(2, ...groundD, ...a.ring, ...b.ring, ...c.ring, spiral(0.62, 0.55, .07, .01, 0, 1.6), spiral(-0.66, 0.6, .05, .008, Math.PI, -1.6))];""",
"""  return [...G('capA', T(0, a.cap)), ...G('shroomB', T(0, ...capB)), ...G('shroomC', T(0, ...capC)), ...G('shroomA', T(0, ...a.stem)), ...G('shroomB', T(0, ...stB)), ...G('shroomC', T(0, ...stC)),
    ...T(1, ground), ...G('shroomB', T(1, ...clipAll(b.gills, [a.cap]))), ...G('capA', T(1, ...a.gills)), ...G('shroomC', T(1, ...clipAll(c.gills, [a.cap]))),
    ...T(2, ...groundD), ...G('shroomA', T(2, ...a.ring)), ...G('shroomB', T(2, ...b.ring)), ...G('shroomC', T(2, ...c.ring)), ...G('swirlR', T(2, spiral(0.62, 0.55, .07, .01, 0, 1.6))), ...G('swirlL', T(2, spiral(-0.66, 0.6, .05, .008, Math.PI, -1.6)))];""")
rep("  const lines = layered([c, p1, p1m, p2, p2m, p3, p3m]);","  const each = layeredEach([c, p1, p1m, p2, p2m, p3, p3m]);")
rep("  return [...T(0, ...lines), ...T(1, ...clipAll(water, [c, p1, p1m, p2, p2m, p3, p3m]), ...dots), ...T(2, ...veinsC, ...rip)];",
"""  const pn = ['centre', 'p1R', 'p1L', 'p2R', 'p2L', 'p3R', 'p3L'];
  return [...each.flatMap((ls, i) => G(pn[i], T(0, ...ls))), ...G('water', T(1, ...clipAll(water, [c, p1, p1m, p2, p2m, p3, p3m]))), ...G('dots', T(1, ...dots)),
    ...G('centre', T(2, veinsC[0])), ...veinsC.slice(1).map(v => { const e = v[v.length - 1]; return [2, v, (e[1] > 0.3 ? 'p1' : 'p2') + (e[0] > 0 ? 'R' : 'L')]; }), ...G('ripples', T(2, ...rip))];""")
rep("const disk = trim(curl, 0, .5), lfC = clipAll(lfs, [band, disk]).filter(p => p.length > 20), vnC = [];",
    "const disk = trim(curl, 0, .5), lfSide = lfs.map((l, i) => clip(l, [band, disk]).filter(p => p.length > 20).map(p => [1, p, i % 2 ? 'leavesL' : 'leavesR'])).flat(), vnC = [];")
rep("  return [...T(0, main), ...T(1, ...lfC, small.concat(sc2.slice(1)), inner), ...T(2, ...clipAll(knobs, [disk]))];",
    "  return [...G('frond', T(0, main)), ...lfSide, ...G('sprout', T(1, small.concat(sc2.slice(1)))), ...G('frond', T(1, inner)), ...G('knobs', T(2, ...clipAll(knobs, [disk])))];")
rep("  return [...T(0, ...clip(body, front), pot), ...T(1, ...f1.lines, ...f2.lines, ...f3.lines), ...T(2, ...clipAll(ribs, front), ...spines, ...f1.stamen, ...f2.stamen)];",
    "  return [...G('body', T(0, ...clip(body, front))), ...T(0, pot), ...G('bloom1', T(1, ...f1.lines)), ...G('bloom2', T(1, ...f2.lines)), ...G('bloom3', T(1, ...f3.lines)),\n    ...G('body', T(2, ...clipAll(ribs, front))), ...G('spines', T(2, ...spines)), ...G('stamen1', T(2, ...f1.stamen)), ...G('stamen2', T(2, ...f2.stamen))];")
i=s.index("export default [")
s=s[:i]+open('tools/rig_d1.txt',encoding='utf8').read()
open('d1.mjs','w',encoding='utf8').write(s)
