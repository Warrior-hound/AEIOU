s=open('d2.mjs',encoding='utf8').read()
def rep(a,b):
    global s
    assert a in s, a[:80]
    s=s.replace(a,b)
rep("import { tube, P1,","import { G, GS, A, layeredEach, tube, P1,")
# ---- jellyfish
rep("  const armL = layered(arms.map(a => a));","  const armE = layeredEach(arms);")
rep("  return [...T(0, bell), ...T(1, ...armL, inner, ...gonads), ...T(2, ...clipAll(tents, arms), ...dots)];",
"""  const tn = ['t1R', 't2R', 't3R', 't1L', 't2L', 't3L'];
  return [...G('bell', T(0, bell)), ...armE.flatMap((ls, i) => G('arm' + i, T(1, ...ls))), ...G('bell', T(1, inner)), ...G('gonads', T(1, ...gonads)),
    ...tents.flatMap((t, i) => G(tn[i], T(2, ...clip(t, arms)))), ...G('dots', T(2, ...dots))];""")
# ---- octopus
rep("      suckers.push(circle(cc[0], cc[1], r), circle(-cc[0], cc[1], r)); }",
    "      const nm = 'arm' + (shapes.length / 2) ; suckers.push([circle(cc[0], cc[1], r), nm + 'R'], [circle(-cc[0], cc[1], r), nm + 'L']); }")
rep("  const lines = layered([head, cT, shapes[4], shapes[5], shapes[2], shapes[3], shapes[0], shapes[1]]);",
    "  const lineE = layeredEach([head, cT, shapes[4], shapes[5], shapes[2], shapes[3], shapes[0], shapes[1]]), ln = ['head', 'armC', 'arm3R', 'arm3L', 'arm2R', 'arm2L', 'arm1R', 'arm1L'];")
rep("  return [...T(0, ...lines), ...T(1, ...eyes, ...brow), ...T(2, ...pup, ...clipAll(suckers, [head, cT]).filter(p => p.length > 8), ...spots)];",
"""  return [...lineE.flatMap((ls, i) => G(ln[i], T(0, ...ls))), ...GS('eye', T(1, ...eyes)), ...GS('brow', T(1, ...brow)), ...GS('eye', T(2, ...pup)),
    ...suckers.flatMap(([pl, nm]) => clip(pl, [head, cT]).filter(p => p.length > 8).map(p => [2, p, nm])), ...G('head', T(2, ...spots))];""")
# ---- koi
rep("  [Math.PI * .56, Math.PI * 1.56].forEach(th0 => { const B = bend(th0);\n    out.push(...T(0, B(body)), ...T(1, ...[pec, pelv].flatMap(both).map(B), B(eye), B(mir(eye))), ...T(2, B(dorsal), ...rays.flatMap(both).map(B), ...patch.map(B), ...both(barb).map(B)));",
"""  [Math.PI * .56, Math.PI * 1.56].forEach((th0, fi) => { const B = bend(th0), F = fi ? 'koiB' : 'koiA';
    out.push(...G(F, T(0, B(body))), ...G(F + 'pecR', T(1, B(pec))), ...G(F + 'pecL', T(1, B(mir(pec)))), ...G(F, T(1, ...both(pelv).map(B), B(eye), B(mir(eye)))),
      ...G(F, T(2, B(dorsal), ...patch.map(B), ...both(barb).map(B))), ...G(F + 'tail', T(2, ...rays.flatMap(both).map(B))));""")
rep("  out.push(...T(2, ...ripples));","  out.push(...G('pond', T(2, ...ripples)));")
rep("const koi = () => {","export const koiBend = (th0, x, y) => { const R = .58, S = .78, u = -y * S, th = th0 + u / R, r = R + x * S - .5 * Math.max(0, u - .7) * Math.max(0, u - .7); return [Math.cos(th) * r, Math.sin(th) * r]; };\nconst koi = () => {")
# ---- moth
rep("""  const wl = [];
  [fw, mir(fw)].forEach(w => wl.push(...clip(w, front)));
  [hw, mir(hw)].forEach(w => wl.push(...clip(w, [...front, fw, mir(fw)])));""",
"""  const wl = [];
  [fw, mir(fw)].forEach(w => wl.push(...GS('fw', T(0, ...clip(w, front)))));
  [hw, mir(hw)].forEach(w => wl.push(...GS('hw', T(0, ...clip(w, [...front, fw, mir(fw)])))));""")
rep("""  return [...T(0, ...wl, ...body), ...T(1, ...both(ant), ...eyeF.flatMap(both), ...eyeH.flatMap(both)),
    ...T(2, ...barbs.flatMap(both), ...clipAll(veins.flatMap(both), [...eyeF, ...both(eyeF[0]), ...both(eyeH[0])]), ...seg)];""",
"""  const vC = v => clip(v, [...eyeF, ...both(eyeF[0]), ...both(eyeH[0])]);
  return [...wl, ...G('thorax', T(0, body[0])), ...G('abdomen', T(0, body[1])), ...GS('ant', T(1, ...both(ant))), ...GS('fw', T(1, ...eyeF.flatMap(both))), ...GS('hw', T(1, ...eyeH.flatMap(both))),
    ...GS('ant', T(2, ...barbs.flatMap(both))), ...GS('fw', T(2, ...veins.slice(0, 2).flatMap(both).flatMap(vC))), ...GS('hw', T(2, ...veins.slice(2).flatMap(both).flatMap(vC))), ...G('abdomen', T(2, ...seg))];""")
# ---- butterfly
rep("""  return [...T(0, ...fwl.flatMap(both), ...hwl.flatMap(both), body, head), ...T(1, ...both(fwi), ...both(hwi), ...both(ant.concat(club.slice(1)))),
    ...T(2, ...spots.flatMap(both), ...clipAll(veins, spots).flatMap(both))];""",
"""  return [...GS('fw', T(0, ...fwl.flatMap(both))), ...GS('hw', T(0, ...hwl.flatMap(both))), ...G('body', T(0, body, head)), ...GS('fw', T(1, ...both(fwi))), ...GS('hw', T(1, ...both(hwi))), ...GS('ant', T(1, ...both(ant.concat(club.slice(1))))),
    ...GS('fw', T(2, ...spots.slice(0, 2).flatMap(both), ...clipAll(veins.slice(0, 2), spots).flatMap(both))), ...GS('hw', T(2, ...spots.slice(2).flatMap(both), ...clipAll(veins.slice(2), spots).flatMap(both)))];""")
i=s.index("export default [")
s=s[:i]+open('tools/rig_d2.txt',encoding='utf8').read()
open('d2.mjs','w',encoding='utf8').write(s)
