"""AEIOU 3D - HIGH-QUALITY PARTY PROP MODELS.

Executed inside aeiou3d.py's namespace (by props.py). Builds smooth, detailed solid models once, as static Blender
meshes (spline profiles turned at 48-64 segments, rounded boxes, extruded parts, swept tubes, shaded smooth with
crisp edges kept by angle). Each prop instance is its own object sharing its kind's mesh: per frame only the
object's transform + colour change, so the GPU draws the detail and Python cost does not grow with it.

Every model has a MAIN mesh and a HOT mesh (embers, LEDs, nozzles, coals) that pulses with the kick.
Per-vertex 'glow' colour = (tint rgb, strength a): the object colour (palette) multiplies the tint.
"""

# ---------------------------------------------------------------------------------------------- light zones
GLASS = (1.0, 1.0, 1.0, .32)
LIQUID = (1.0, .85, .7, 1.05)
BODY = (1.0, 1.0, 1.0, .55)
PAPER = (1.0, 1.0, 1.0, .62)
FILTER = (1.0, .62, .3, .85)
GOLD = (1.0, .82, .35, 1.1)
METAL = (.82, .9, 1.0, .65)
ASH = (.55, .55, .55, .16)
BROWN = (1.0, .62, .38, .55)
CLAY = (1.0, .55, .35, .6)
LEAFC = (.75, 1.0, .6, .85)
VEIN = (1.0, 1.0, 1.0, 1.4)
FROST = (1.0, 1.0, 1.0, .75)
ACCENT = (1.0, .78, .5, 1.0)
HOTC = (1.0, .75, .45, 1.7)


class Mesh3:
    """Tiny mesh builder with a per-vertex glow colour."""

    def __init__(self):
        self.v = []; self.f = []; self.c = []

    def add(self, V, Fc, rgba):
        b = len(self.v)
        V = [tuple(map(float, p)) for p in V]
        self.v += V
        self.f += [tuple(b + i for i in f) for f in Fc]
        if callable(rgba):
            self.c += [tuple(rgba(p)) for p in V]
        else:
            self.c += [tuple(rgba)] * len(V)

    def add_mesh(self, other, R=None, t=(0, 0, 0)):
        V = np.array(other.v, float)
        if R is not None:
            V = V @ np.asarray(R, float).T
        V = V + np.asarray(t, float)
        b = len(self.v)
        self.v += [tuple(p) for p in V]; self.f += [tuple(b + i for i in f) for f in other.f]; self.c += list(other.c)


# ---------------------------------------------------------------------------------------------- primitives
def spline_profile(ctrl, per=8):
    """(r, z[, 's']) control points -> dense smooth profile. Catmull-Rom between points; 's' marks a sharp corner
    (the curve passes through it with a kink, so caps / lips / bases stay crisp)."""
    pts = [(c[0], c[1]) for c in ctrl]
    sharp = [len(c) > 2 for c in ctrl]
    sharp[0] = sharp[-1] = True
    out = [pts[0]]
    seg_start = 0
    for i in range(1, len(pts)):
        if sharp[i] or i == len(pts) - 1:
            seg = pts[seg_start:i + 1]
            if len(seg) == 2:
                out += [seg[1]]
            else:
                P = [seg[0]] + seg + [seg[-1]]
                for k in range(1, len(P) - 2):
                    p0, p1, p2, p3 = map(np.array, (P[k - 1], P[k], P[k + 1], P[k + 2]))
                    for s in np.linspace(0, 1, per + 1)[1:]:
                        q = .5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s ** 3)
                        out.append((max(q[0], 0.0), q[1]))
            seg_start = i
    return out


def lathe(m, ctrl, rgba, n=48, cap=True, smooth=True, modr=None, twist=0.0, per=8):
    """Solid of revolution around Z. modr(theta, z) scales the radius (ridges, grooves); twist = rad per unit z."""
    prof = spline_profile(ctrl, per) if smooth else [(c[0], c[1]) for c in ctrl]
    a = np.arange(n) / n * TAU
    rows, V = [], []
    for r, z in prof:
        b = len(V)
        if r <= 1e-6:
            V.append((0, 0, z)); rows.append([b])
        else:
            for t in a:
                rr = r * (modr(t, z) if modr else 1.0)
                tt = t + twist * z
                V.append((rr * math.cos(tt), rr * math.sin(tt), z))
            rows.append(list(range(b, b + n)))
    Fc = []
    for r0, r1 in zip(rows, rows[1:]):
        if len(r0) == 1 and len(r1) == 1:
            continue
        for j in range(n):
            j2 = (j + 1) % n
            if len(r0) == 1:
                Fc.append((r0[0], r1[j], r1[j2]))
            elif len(r1) == 1:
                Fc.append((r0[j], r0[j2], r1[0]))
            else:
                Fc.append((r0[j], r0[j2], r1[j2], r1[j]))
    if cap:
        if len(rows[0]) > 1:
            Fc.append(tuple(reversed(rows[0])))
        if len(rows[-1]) > 1:
            Fc.append(tuple(rows[-1]))
    m.add(V, Fc, rgba)


def torus(m, R, r, z, rgba, n=48, k=12):
    V = []
    for i in range(n):
        u = i / n * TAU
        for j in range(k):
            v = j / k * TAU
            V.append(((R + r * math.cos(v)) * math.cos(u), (R + r * math.cos(v)) * math.sin(u), z + r * math.sin(v)))
    Fc = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j) for i in range(n) for j in range(k)]
    m.add(V, Fc, rgba)


def sweep(m, path, r, rgba, n=16, cap=True):
    """Smooth tube along a path (parallel-transport frames); r may be a list (tapering)."""
    P = np.asarray(path, float)
    t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    ref = np.array([0, 0, 1.0]) if abs(t[0, 2]) < .9 else np.array([1.0, 0, 0])
    nrm = np.cross(t[0], ref); nrm /= np.linalg.norm(nrm)
    rr = np.broadcast_to(np.asarray(r, float), (len(P),))
    a = np.arange(n) / n * TAU
    V = []
    for i in range(len(P)):
        nrm = nrm - np.dot(nrm, t[i]) * t[i]; nrm /= np.linalg.norm(nrm) + 1e-9
        bi = np.cross(t[i], nrm)
        V += [P[i] + rr[i] * (math.cos(x) * nrm + math.sin(x) * bi) for x in a]
    m_ = len(P)
    Fc = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m_ - 1) for j in range(n)]
    if cap:
        Fc += [tuple(range(n - 1, -1, -1)), tuple(range((m_ - 1) * n, m_ * n))]
    m.add(V, Fc, rgba)


def rounded_box(m, size, radius, rgba, center=(0, 0, 0), seg=6):
    """Box with rounded edges and corners (cube-sphere construction, seamless)."""
    h = np.array(size, float) / 2; rad = min(radius, *h)
    inner = h - rad
    grid = np.linspace(-1, 1, 2 * seg + 1)
    pts, Fc, index = [], [], {}

    def vid(p):
        key = tuple(np.round(p, 6))
        if key not in index:
            index[key] = len(pts)
            q = p * h
            c = np.clip(q, -inner, inner)
            d = q - c; L = np.linalg.norm(d)
            pts.append(c + (d / L * rad if L > 1e-9 else d) + np.asarray(center))
        return index[key]
    for ax in range(3):
        for sgn in (-1, 1):
            u, v = [i for i in range(3) if i != ax]
            ids = np.zeros((len(grid), len(grid)), int)
            for i, gu in enumerate(grid):
                for j, gv in enumerate(grid):
                    p = np.zeros(3); p[ax] = sgn; p[u] = gu; p[v] = gv
                    ids[i, j] = vid(p)
            for i in range(len(grid) - 1):
                for j in range(len(grid) - 1):
                    q = (ids[i, j], ids[i + 1, j], ids[i + 1, j + 1], ids[i, j + 1])
                    Fc.append(q if (sgn > 0) == ((ax % 2) == 0) else q[::-1])
    m.add(pts, Fc, rgba)


def prism(m, pts2d, rgba, origin=(0, 0, 0), U=(1, 0, 0), V=(0, 1, 0), thick=.03):
    """Extrude a 2D outline (in the U,V plane at origin) by thick along U x V."""
    U, V, O = (np.asarray(x, float) for x in (U, V, origin))
    N = np.cross(U, V); N /= np.linalg.norm(N)
    n = len(pts2d)
    bot = [O + U * x + V * y - N * thick / 2 for x, y in pts2d]
    top = [O + U * x + V * y + N * thick / 2 for x, y in pts2d]
    Fc = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    m.add(bot + top, Fc, rgba)


def leaf_outline(size=1.0):
    """Serrated seven-leaflet cannabis leaf outline (2D)."""
    angs = np.radians([-100, -66, -33, 0, 33, 66, 100]); lens = [.36, .62, .86, 1.0, .86, .62, .36]
    out = []
    for a, L in zip(angs, lens):
        ca, sa = math.cos(a), math.sin(a)
        d = np.array([sa, ca]); p = np.array([ca, -sa])
        W = .11 * L ** .5
        s = np.linspace(0, 1, 22)
        w = W * np.sin(np.pi * s ** .8) ** .9 * (1 + .18 * ((s * 11) % 1 - .5) * (s > .08))
        base = .06
        left = [d * (base + (L - base) * si) - p * wi for si, wi in zip(s, w)]
        right = [d * (base + (L - base) * si) + p * wi for si, wi in zip(s[::-1], w[::-1])]
        out += left + right[1:]
    out += [np.array([.025, -.05]), np.array([.02, -.38]), np.array([-.02, -.38]), np.array([-.025, -.05])]
    return [(x * size, y * size) for x, y in out]


def leaf_model(m, size, origin, U=(1, 0, 0), V=(0, 1, 0), thick=.028, col=LEAFC):
    prism(m, leaf_outline(size), col, origin, U, V, thick)
    Uv, Vv, O = (np.asarray(x, float) for x in (U, V, origin))
    N = np.cross(Uv, Vv); N /= np.linalg.norm(N)
    for a, L in zip(np.radians([-100, -66, -33, 0, 33, 66, 100]), [.36, .62, .86, 1.0, .86, .62, .36]):
        d = np.array([math.sin(a), math.cos(a)])
        path = [O + (Uv * d[0] + Vv * d[1]) * size * s + N * thick * .55 for s in np.linspace(.06, L * .9, 10)]
        sweep(m, path, np.linspace(.008, .003, 10) * size, VEIN, n=6)


# ---------------------------------------------------------------------------------------------- the props
def hq_cigarette(m, h):
    lathe(m, [(0, -.62, 's'), (.066, -.62, 's'), (.07, -.6), (.07, -.3, 's')], FILTER)
    lathe(m, [(.07, -.3, 's'), (.07, .5, 's')], PAPER, cap=False)
    torus(m, .0705, .004, -.3, GOLD, n=48, k=6); torus(m, .0705, .003, -.27, GOLD, n=48, k=6)
    lathe(m, [(.07, .5, 's'), (.067, .55), (.052, .6), (0, .615, 's')], ASH, modr=lambda t, z: 1 + .04 * math.sin(7 * t + 40 * z))
    torus(h, .069, .014, .505, HOTC, n=48, k=10)


def hq_cigar(m, h):
    lathe(m, [(0, -.9, 's'), (.07, -.885), (.13, -.82), (.16, -.66), (.172, -.3), (.172, .3), (.166, .72), (.16, .78, 's')], BROWN,
          modr=lambda t, z: 1 + .012 * math.sin(3 * t + 9 * z))
    lathe(m, [(.177, -.52, 's'), (.177, -.36, 's')], GOLD, cap=False)
    torus(m, .177, .009, -.52, GOLD, n=56, k=8); torus(m, .177, .009, -.36, GOLD, n=56, k=8)
    lathe(m, [(.16, .78, 's'), (.155, .84), (.13, .88), (0, .9, 's')], ASH, modr=lambda t, z: 1 + .05 * math.sin(6 * t + 30 * z))
    torus(h, .161, .018, .79, HOTC, n=56, k=10)


def hq_vape(m, h):
    rounded_box(m, (.22, .14, .9), .055, METAL, (0, 0, -.05))
    rounded_box(m, (.12, .07, .2), .03, ACCENT, (0, 0, .48))
    lathe(m, [(.02, .4, 's'), (.04, .41, 's'), (.04, .43, 's')], ACCENT, n=24)
    rounded_box(h, (.035, .02, .3), .009, HOTC, (0, -.066, .08))
    torus(h, .045, .008, -.45, HOTC, n=32, k=8)
    lathe(m, [(0, -.07, 's'), (.022, -.07, 's'), (.022, -.06, 's'), (0, -.06, 's')], GOLD, n=24)


def hq_bottle(m, h):
    def zone(p):
        return LIQUID if p[2] < -.15 else GLASS
    lathe(m, [(0, -1.1, 's'), (.38, -1.1), (.44, -1.06), (.46, -.95), (.46, .05), (.43, .27), (.3, .47), (.17, .63), (.135, .78),
              (.13, .92, 's'), (.155, .94), (.155, .99, 's'), (.13, 1.0, 's')], zone, n=64)
    lathe(m, [(.464, -.62, 's'), (.464, -.08, 's')], GOLD, cap=False, n=64)
    torus(m, .464, .01, -.62, ACCENT, n=64, k=8); torus(m, .464, .01, -.08, ACCENT, n=64, k=8)
    lathe(m, [(.13, .98, 's'), (.146, .99), (.146, 1.18, 's'), (.12, 1.22), (0, 1.23, 's')], METAL, n=64,
          modr=lambda t, z: 1 + (.04 * max(0.0, math.cos(28 * t)) if z < 1.17 else 0))
    torus(h, .3, .02, -.15, HOTC, n=64, k=8)


def hq_shot(m, h):
    lathe(m, [(0, -.33, 's'), (.2, -.33), (.215, -.31, 's'), (.29, .3), (.285, .32, 's'), (.268, .32, 's'), (.255, .29),
              (.195, -.17), (0, -.18, 's')], lambda p: LIQUID if (p[2] < .13 and math.hypot(p[0], p[1]) < .262 and p[2] > -.181) else GLASS, n=56)
    lathe(h, [(0, .125, 's'), (.237, .125, 's')], HOTC, n=56)


def hq_hookah(m, h):
    lathe(m, [(0, -1.25, 's'), (.4, -1.25), (.58, -1.17), (.69, -.98), (.68, -.75), (.55, -.52), (.3, -.36), (.16, -.29, 's'), (0, -.28, 's')],
          lambda p: LIQUID if p[2] < -.88 else GLASS, n=64)
    lathe(m, [(0, -.29, 's'), (.1, -.29, 's'), (.075, -.2), (.065, .55, 's'), (0, .55, 's')], METAL, n=40)
    for z in (-.12, .12, .34):
        torus(m, .085, .022, z, GOLD, n=40, k=10)
    lathe(m, [(0, .56, 's'), (.4, .56, 's'), (.44, .6), (.42, .63, 's'), (0, .63, 's')], METAL, n=64)
    lathe(m, [(.06, .63, 's'), (.09, .7), (.17, .86), (.22, .98), (.22, 1.03, 's'), (.19, 1.03, 's'), (0, 1.0, 's')], CLAY, n=48)
    lathe(m, [(0, 1.02, 's'), (.21, 1.02, 's')], METAL, n=48)
    for k_, (x, y) in enumerate([(.0, .0), (.09, .05), (-.08, .06), (.03, -.1)]):
        rounded_box(h, (.09, .09, .05), .02, HOTC, (x, y, 1.05), seg=3)
    lathe(m, [(0, .2, 's'), (.04, .2, 's'), (.04, .3, 's'), (0, .3, 's')], GOLD, n=16)   # hose port (the hose is a rope)


def hq_joint(m, h):
    lathe(m, [(0, -.72, 's'), (.045, -.72, 's'), (.048, -.56, 's')], FILTER, n=40)
    lathe(m, [(.048, -.56, 's'), (.09, -.1), (.128, .45), (.132, .52, 's')], PAPER, n=48, cap=False,
          modr=lambda t, z: 1 + .015 * math.sin(2 * t + 6 * z))
    lathe(m, [(.132, .52, 's'), (.105, .6), (.05, .69), (.015, .75), (0, .78, 's')], PAPER, n=48, twist=9.0,
          modr=lambda t, z: 1 + .12 * math.cos(3 * t))
    torus(h, .131, .016, .52, HOTC, n=48, k=10)


def hq_leaf(m, h):
    leaf_model(m, 1.0, (0, 0, 0))
    sweep(m, [(0, y, 0) for y in np.linspace(-.38, .05, 6)], .02, VEIN, n=8)


def hq_edible(m, h):
    rounded_box(m, (.9, .9, .3), .07, BROWN, (0, 0, 0))
    rounded_box(m, (.82, .82, .05), .025, FROST, (0, 0, .16))
    leaf_model(m, .32, (0, -.03, .2), thick=.02, col=(.7, 1.0, .6, 1.3))


def hq_rocket(m, h):
    lathe(m, [(0, -.6, 's'), (.12, -.6, 's'), (.12, .35, 's')], PAPER, n=48)
    for z in (-.35, -.05, .25):
        torus(m, .121, .012, z, GOLD, n=48, k=8)
    lathe(m, [(.125, .35, 's'), (.115, .47), (.08, .6), (.035, .72), (0, .78, 's')], ACCENT, n=48)
    for k_ in range(3):
        a = k_ / 3 * TAU
        U = (math.cos(a), math.sin(a), 0)
        prism(m, [(.11, -.6), (.3, -.75), (.3, -.62), (.11, -.32)], ACCENT, (0, 0, 0), U, (0, 0, 1), .018)
    stick = Mesh3(); lathe(stick, [(0, -1.55, 's'), (.02, -1.55, 's'), (.02, -.3, 's'), (0, -.3, 's')], BROWN, n=12, smooth=False)
    m.add_mesh(stick, None, (.15, 0, 0))
    lathe(h, [(.0, -.68, 's'), (.07, -.64), (.1, -.6, 's')], HOTC, n=32)


def hq_firecracker(m, h):
    lathe(m, [(0, -.36, 's'), (.09, -.36, 's'), (.09, .36, 's'), (0, .36, 's')], (1.0, .55, .55, .85), n=40)
    for z in (-.25, 0, .25):
        torus(m, .091, .008, z, GOLD, n=40, k=6)
    fuse = [(.02 * math.sin(s * 8), .02 * math.cos(s * 6), .36 + .28 * s) for s in np.linspace(0, 1, 18)]
    sweep(m, fuse, .011, METAL, n=8)
    lathe(h, [(0, .62, 's'), (.03, .64), (0, .67, 's')], HOTC, n=16)


def hq_canister(m, h):
    lathe(m, [(0, -.45, 's'), (.06, -.44), (.112, -.39), (.13, -.3), (.13, .2), (.1, .33), (.06, .4), (.045, .43, 's'), (.045, .5, 's'),
              (.03, .53), (0, .535, 's')], METAL, n=56)
    lathe(m, [(.133, -.2, 's'), (.133, .1, 's')], ACCENT, cap=False, n=56)
    lathe(h, [(.134, -.05, 's'), (.134, -.03, 's')], HOTC, cap=False, n=56)


def hq_balloon(m, h):
    lathe(m, [(0, -.62, 's'), (.05, -.585), (.18, -.5), (.36, -.3), (.47, 0), (.45, .25), (.36, .47), (.2, .6), (0, .64, 's')], BODY, n=56)
    lathe(m, [(0, -.72, 's'), (.045, -.69), (.05, -.66), (.03, -.62, 's')], ACCENT, n=24)
    # (the string is a physical rope, see prop_physics.py)


HQ_MODELS = {"cigarette": hq_cigarette, "cigar": hq_cigar, "vape": hq_vape, "bottle": hq_bottle, "shot": hq_shot,
             "hookah": hq_hookah, "joint": hq_joint, "leaf": hq_leaf, "edible": hq_edible, "rocket": hq_rocket,
             "firecracker": hq_firecracker, "canister": hq_canister, "balloon": hq_balloon}
_HQ_CACHE = {}


def _to_bmesh_data(name, mb, scale):
    if not mb.v:
        return None
    me = bpy.data.meshes.new(name)
    V = np.array(mb.v, float) * scale
    me.from_pydata([tuple(p) for p in V], [], mb.f)
    me.validate(clean_customdata=False)
    me.update()
    at = me.color_attributes.new("glow", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.array(mb.c, np.float32).ravel()[:len(me.vertices) * 4])
    me.materials.append(solid_neon_material())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    try:
        me.set_sharp_from_angle(angle=math.radians(38))      # smooth surfaces, crisp edges (caps, lips, rims)
    except Exception:
        pass
    me.update()
    return me


def hq_meshes(kind, scale):
    key = (kind, round(scale, 4))
    if key in _HQ_CACHE:
        try:
            _HQ_CACHE[key][0].name                     # meshes removed by a rebuild -> make them again
        except ReferenceError:
            del _HQ_CACHE[key]
    if key not in _HQ_CACHE:
        main, hot = Mesh3(), Mesh3()
        HQ_MODELS[kind](main, hot)
        _HQ_CACHE[key] = (_to_bmesh_data(f"AEIOU_hq_{kind}_{key[1]}", main, scale),
                          _to_bmesh_data(f"AEIOU_hq_{kind}_hot_{key[1]}", hot, scale))
        if PROP_TYPES[kind][0] == "ext":                       # imported mesh: consistent outward faces, all smooth
            import bmesh
            me = _HQ_CACHE[key][0]
            bm = bmesh.new(); bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            for e in bm.edges:
                e.smooth = True
            bm.to_mesh(me); bm.free()
            me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
            me.update()
    return _HQ_CACHE[key]


def solid_neon_material():
    """Solid neon glass: the body is filled with its glow colour and burns brightest at the silhouette (facing
    ratio rim), white-hot at the very edge, like lit acrylic / neon glass. Per-vertex 'glow' (rgb tint, a = strength)
    times the object colour (rgb = palette colour, a = brightness)."""
    m = bpy.data.materials.get("AEIOU_SOLID")
    if m:
        return m
    m = bpy.data.materials.new("AEIOU_SOLID")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "glow"; at.attribute_type = "GEOMETRY"
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .35
    mc = nt.nodes.new("ShaderNodeMix"); mc.data_type = "RGBA"; mc.blend_type = "MULTIPLY"; mc.inputs["Factor"].default_value = 1.0
    nt.links.new(at.outputs["Color"], mc.inputs["A"]); nt.links.new(oi.outputs["Color"], mc.inputs["B"])
    rimc = nt.nodes.new("ShaderNodeMix"); rimc.data_type = "RGBA"; rimc.blend_type = "MIX"
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 2.2
    nt.links.new(lw.outputs["Facing"], pw.inputs[0])
    k = nt.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = .55
    nt.links.new(pw.outputs[0], k.inputs[0])
    nt.links.new(k.outputs[0], rimc.inputs["Factor"]); nt.links.new(mc.outputs["Result"], rimc.inputs["A"])
    rimc.inputs["B"].default_value = (1, 1, 1, 1)
    rim = nt.nodes.new("ShaderNodeMath"); rim.operation = "MULTIPLY_ADD"
    rim.inputs[1].default_value = 4.5; rim.inputs[2].default_value = .16
    nt.links.new(pw.outputs[0], rim.inputs[0])
    s1 = nt.nodes.new("ShaderNodeMath"); s1.operation = "MULTIPLY"
    nt.links.new(at.outputs["Alpha"], s1.inputs[0]); nt.links.new(oi.outputs["Alpha"], s1.inputs[1])
    s2 = nt.nodes.new("ShaderNodeMath"); s2.operation = "MULTIPLY"
    nt.links.new(s1.outputs[0], s2.inputs[0]); nt.links.new(rim.outputs[0], s2.inputs[1])
    s3 = nt.nodes.new("ShaderNodeMath"); s3.operation = "MULTIPLY"; s3.inputs[1].default_value = 3.0
    nt.links.new(s2.outputs[0], s3.inputs[0])
    nt.links.new(rimc.outputs["Result"], em.inputs["Color"]); nt.links.new(s3.outputs[0], em.inputs["Strength"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


class PropSet(PropPhysics):
    """Prop instances as separate objects sharing high-quality meshes. Physics state lives in numpy (pos, vel, w,
    R, flash); push() writes each object's transform + colour (main object) and a pulsing hot child object."""

    def __init__(self, name, coll, kinds, thickness=None, solid=True, scale=1.0):
        from mathutils import Matrix
        self.kinds = kinds; self.n = len(kinds); self.scale = scale
        self.com = np.zeros((len(kinds), 3))         # centre of mass in model space (set by Bodies)
        self.radius = np.array([PROP_TYPES[k][2] for k in kinds]) * scale
        self.hue = np.array([PROP_TYPES[k][3] for k in kinds])
        self.tip, self.obs, self.hots = [], [], []
        for i, k in enumerate(kinds):
            _, sc, _, _, tip = PROP_TYPES[k]
            me, mh = hq_meshes(k, sc * scale)
            ob = bpy.data.objects.new(f"{name}_{i:02d}_{k}", me); coll.objects.link(ob); ob["aeiou_own"] = 1
            ob.rotation_mode = "QUATERNION"
            if PROP_TYPES[k][0] == "ext":
                sub = ob.modifiers.new("smooth", "SUBSURF"); sub.levels = 2; sub.render_levels = 2
            hot = None
            if mh is not None:
                hot = bpy.data.objects.new(f"{name}_{i:02d}_{k}_hot", mh); coll.objects.link(hot); hot["aeiou_own"] = 1
                hot.parent = ob; hot.matrix_parent_inverse = Matrix.Identity(4)
            self.obs.append(ob); self.hots.append(hot)
            self.tip.append(None if tip is None else np.array([0, 0, tip * sc * scale]))
        n = self.n
        self.pos = np.zeros((n, 3)); self.vel = np.zeros((n, 3)); self.w = np.zeros((n, 3))
        self.R = np.repeat(np.eye(3)[None], n, 0); self.flash = np.zeros(n)
        for i in range(n):
            self.R[i] = random_rotation()

    def push(self, D, F, now, extra_glow=None):
        from mathutils import Matrix
        master = getattr(D, "master", 1.0)
        base = (.6 + .5 * F["energy"]) * master
        hotk = .7 + .9 * F["kick_env"]
        for i, ob in enumerate(self.obs):
            R = self.R[i]; p = self.pos[i] - R @ self.com[i]
            ob.matrix_world = Matrix(((R[0, 0], R[0, 1], R[0, 2], p[0]), (R[1, 0], R[1, 1], R[1, 2], p[1]),
                                      (R[2, 0], R[2, 1], R[2, 2], p[2]), (0, 0, 0, 1)))
            g = base * (1 + 2.5 * self.flash[i]) * (1.0 if extra_glow is None else extra_glow[i])
            c = D.pal(self.hue[i], now)
            ob.color = (c[0], c[1], c[2], g)
            if self.hots[i] is not None:
                self.hots[i].color = (c[0], c[1], c[2], g * hotk)
        self.flash *= .9
