"""AEIOU 3D - more worlds: 10 abstract designs + 5 real-life party objects.

Executed inside aeiou3d.py's namespace (it uses World3D, wire_mesh_object, MeshDriver, the palette and the music clock
D.B), so it is not imported on its own. Every world here follows the same contract as the ones in aeiou3d.py:
build models in __init__, move them in update(F, D, cam, now), describe the camera with self.stage.

DESIGNS   KNOT, HELIX, TESSERACT, ATTRACTOR, GALAXY, RIBBONS, ORB, RIPPLES, GYRO, CRYSTALS
OBJECTS   DJ DECKS, SOUND SYSTEM, DISCO BALL, FERRIS WHEEL, JELLYFISH
"""


# ============================================================================ building blocks
class TubeLines:
    """K polylines of N points each, drawn as thin solid neon tubes (square section). Good for curves that
    the Wireframe modifier cannot make (knots, trails, beams). push(P (K,N,3), rgba (K,N,4), radius)."""

    def __init__(self, name, coll, K, N, sides=4, closed=False):
        self.K, self.N, self.S, self.closed = K, N, sides, closed
        S = sides
        segs = N if closed else N - 1
        faces = []
        for k in range(K):
            base = k * N * S
            for i in range(segs):
                i2 = (i + 1) % N
                for j in range(S):
                    j2 = (j + 1) % S
                    faces.append((base + i * S + j, base + i * S + j2, base + i2 * S + j2, base + i2 * S + j))
        verts = np.zeros((K * N * S, 3))
        self.ob = wire_mesh_object(name, coll, verts, faces, 0.0)
        self.md = MeshDriver(self.ob)
        a = np.arange(S) / S * TAU
        self.ca, self.sa = np.cos(a), np.sin(a)

    def push(self, P, rgba, radius=0.04):
        P = np.asarray(P, float)
        if self.closed:
            t = np.roll(P, -1, 1) - np.roll(P, 1, 1)
        else:
            t = np.gradient(P, axis=1)
        t /= np.linalg.norm(t, axis=-1, keepdims=True) + 1e-9
        ref = np.where(np.abs(t[..., 2:3]) > .9, np.array([1.0, 0, 0]), np.array([0, 0, 1.0]))
        n = np.cross(t, ref); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        b = np.cross(t, n)
        r = np.asarray(radius, float)
        r = r[..., None, None] if r.ndim else r
        ring = P[:, :, None, :] + r * (self.ca[None, None, :, None] * n[:, :, None, :] + self.sa[None, None, :, None] * b[:, :, None, :])
        rgba = np.broadcast_to(np.asarray(rgba, float), (self.K, self.N, 4))
        self.md.push(ring.reshape(-1, 3), np.repeat(rgba.reshape(-1, 4), self.S, 0))


def glow_rgba(col, g):
    """(…,3) colours + (…) strengths -> (…,4)."""
    g = np.asarray(g, float)
    col = np.asarray(col, float)
    g = np.broadcast_to(g, col.shape[:-1])
    return np.concatenate([col, g[..., None]], -1)


def rotm(axis, a):
    c, s = math.cos(a), math.sin(a)
    if axis == "x":
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    if axis == "y":
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Geo:
    """Tiny modelling kit for the real-life objects: boxes, n-gons, cylinders - grouped into named parts so each
    part can be moved / lit on its own at runtime."""

    def __init__(self):
        self.v = []; self.f = []; self.part = []; self.names = {}; self._p = 0; self.sm = []

    def part_begin(self, name):
        self._p = self.names.setdefault(name, len(self.names))

    def add(self, verts, faces, smooth=False):
        b = len(self.v)
        self.v += [tuple(float(c) for c in x) for x in verts]
        self.f += [tuple(b + i for i in fc) for fc in faces]
        self.sm += [smooth] * len(faces)
        self.part += [self._p] * len(verts)

    def box(self, c, s):
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        V = [(c[0] + x * hx, c[1] + y * hy, c[2] + z * hz) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
        self.add(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])

    def ngon(self, c, r, n, axis="z", rot=0.0):
        a = rot + np.arange(n) / n * TAU
        if axis == "z":
            V = [(c[0] + r * math.cos(t), c[1] + r * math.sin(t), c[2]) for t in a]
        elif axis == "y":
            V = [(c[0] + r * math.cos(t), c[1], c[2] + r * math.sin(t)) for t in a]
        else:
            V = [(c[0], c[1] + r * math.cos(t), c[2] + r * math.sin(t)) for t in a]
        self.add(V, [tuple(range(n))])

    def cyl(self, c, r, h, n):
        a = np.arange(n) / n * TAU
        V = [(c[0] + r * math.cos(t), c[1] + r * math.sin(t), c[2] + z) for z in (-h / 2, h / 2) for t in a]
        F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
        self.add(V, F)

    def build(self, name, coll, thickness):
        ob = wire_mesh_object(name, coll, self.v, self.f, thickness)
        part = np.array(self.part)
        base = np.array(self.v, float)
        masks = {nm: np.where(part == i)[0] for nm, i in self.names.items()}
        centers = {nm: base[m].mean(0) if len(m) else np.zeros(3) for nm, m in masks.items()}
        return ob, base, masks, centers


def beat_edge(obj, D, key="_lb"):
    """True once per new beat of the music clock."""
    b = math.floor(D.B)
    r = getattr(obj, key, None) != b
    setattr(obj, key, b)
    return r


def kick_on_beat(obj, D, F, key="_kb"):
    """True once per beat when that beat carries a kick: arms on the beat edge, fires when the kick envelope
    arrives within a quarter beat (the onset and the smoothed clock are never exactly on the same frame)."""
    if beat_edge(obj, D, key):
        setattr(obj, key + "_arm", D.B)
    armed = getattr(obj, key + "_arm", None)
    if armed is not None and F["kick_env"] > .5:
        setattr(obj, key + "_arm", None)
        return True
    if armed is not None and D.B - armed > .25:
        setattr(obj, key + "_arm", None)
    return False


# ============================================================================ 10 designs
class Knot(World3D):
    """TORUS KNOT (KNOTWORK / TORUS): three interleaved (p,q) knots; a light pulse races the loop every beat."""
    name = "KNOT"; flavors = {"psy": 1.4, "techno": .6, "peak": 1.0}; calm = .6
    PQ = [(2, 3), (3, 5), (2, 5), (3, 7), (5, 8), (3, 4)]
    K, N = 3, 420

    def __init__(self):
        super().__init__()
        self.tl = TubeLines("AEIOU_knot", self.coll, self.K, self.N, closed=True)

    def update(self, F, D, cam, now):
        p, q = self.PQ[self.variant % len(self.PQ)]
        t = np.linspace(0, TAU, self.N, endpoint=False)[None, :]
        k = np.arange(self.K)[:, None]
        a = 1.05 * (1 + .25 * F["bass"]) * np.ones_like(k, dtype=float)
        R = 3.2 + .35 * k
        ph = k * TAU / (self.K * p)
        r = R + a * np.cos(q * t)
        P = np.stack([r * np.cos(p * t + ph), r * np.sin(p * t + ph), a * np.sin(q * t) * (1 + .3 * F["mid"])], -1)
        M = rotm("z", TAU * D.B / 32) @ rotm("x", .5 * math.sin(TAU * D.B / 64))
        P = P @ M.T
        u = t / TAU
        dist = (u - (D.B % 1)) % 1
        g = (.35 + .5 * F["energy"]) + 2.5 * (.3 + F["kick_env"]) * np.exp(-dist * 14) + .6 * F["hat_env"] * (k == 2)
        col = D.pal.array((u * 2 + k * .17).ravel(), now).reshape(self.K, self.N, 3)
        self.tl.push(P, glow_rgba(col, g), .045 * (1 + .6 * F["kick_env"]))
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=17, el=(1.15, .25), lens=30, roll=.5)


class Helix(World3D):
    """DNA HELIX: a double helix twisting a stepped 1/8 turn per beat; rungs light in a chase running up the spine."""
    name = "HELIX"; flavors = {"psy": 1.2, "techno": .8, "peak": .9}; calm = .55
    N, M = 220, 44

    def __init__(self):
        super().__init__()
        self.strands = TubeLines("AEIOU_helix", self.coll, 2, self.N)
        self.rungs = TubeLines("AEIOU_rungs", self.coll, self.M, 2)

    def pos(self, z, s, D, F):
        tw = z * (.45 + .1 * (self.variant % 3)) + TAU * ease_step(D.B) / 8
        r = 2.2 * (1 + .25 * F["bass"])
        a = tw + s * math.pi
        x = r * np.cos(a) + .6 * np.sin(z * .2 + D.B * math.pi / 4)
        return np.stack([x, r * np.sin(a), z], -1)

    def update(self, F, D, cam, now):
        z = np.linspace(-14, 14, self.N)
        P = np.stack([self.pos(z, 0, D, F), self.pos(z, 1, D, F)])
        col = D.pal.array(np.concatenate([z / 28, z / 28 + .5]), now).reshape(2, self.N, 3)
        g = .5 + .6 * F["energy"] + .4 * F["snare_env"]
        self.strands.push(P, glow_rgba(col, np.full((2, self.N), g)), .07)
        zm = np.linspace(-13, 13, self.M)
        a, b = self.pos(zm, 0, D, F), self.pos(zm, 1, D, F)
        R = np.stack([a, b], 1)
        head = (D.B * 4) % self.M
        m = np.arange(self.M)
        gm = .2 + 2.4 * np.exp(-((head - m) % self.M) / 2.5) + .8 * F["kick_env"]
        cm = D.pal.array(m / self.M + .25, now)
        self.rungs.push(R, glow_rgba(np.repeat(cm[:, None], 2, 1), np.repeat(gm[:, None], 2, 1)), .04)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=18, el=(.15, .35), lens=28, roll=.4)


class Tesseract(World3D):
    """TESSERACT: a 4D hypercube turning inside-out a quarter turn per bar (xw plane), projected into 3D, plus a
    counter-rotating inner one. Edges along the 4th dimension flash on the kick."""
    name = "TESSERACT"; flavors = {"psy": 1.1, "techno": 1.2, "peak": 1.0}; calm = .5

    def __init__(self):
        super().__init__()
        V = np.array([[x, y, z, w] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1) for w in (-1, 1)], float)
        E = [(i, j) for i in range(16) for j in range(i + 1, 16) if np.sum(V[i] != V[j]) == 1]
        self.V, self.E = V, np.array(E)
        self.wdir = np.array([V[i][3] != V[j][3] for i, j in E])
        self.tl = TubeLines("AEIOU_tesseract", self.coll, 2 * len(E), 2)

    @staticmethod
    def rot4(V, i, j, a):
        c, s = math.cos(a), math.sin(a)
        V = V.copy()
        vi, vj = V[:, i].copy(), V[:, j].copy()
        V[:, i] = c * vi - s * vj; V[:, j] = s * vi + c * vj
        return V

    def project(self, sgn, scale, D):
        V = self.rot4(self.V, 0, 3, sgn * TAU / 4 * ease_step(D.B / 4))
        V = self.rot4(V, 1, 3, .3 * math.sin(TAU * D.B / 32))
        if self.variant % 2:
            V = self.rot4(V, 2, 3, sgn * TAU / 4 * ease_step(D.B / 8))
        V = self.rot4(V, 0, 1, TAU * D.B / 64)
        f = 3.0 / (3.0 - V[:, 3] * .9)
        return V[:, :3] * f[:, None] * scale

    def update(self, F, D, cam, now):
        outer = self.project(1, 2.2 * (1 + .08 * F["kick_env"]), D)
        inner = self.project(-1, 1.1, D)
        P = np.concatenate([outer[self.E], inner[self.E]])
        wd = np.concatenate([self.wdir, self.wdir])
        n = len(self.E)
        g = np.where(wd, .5 + 2.5 * F["kick_env"], .7) * (.6 + .5 * F["energy"])
        g[n:] *= .8 + .8 * F["snare_env"]
        col = D.pal.array(np.r_[np.arange(n) / n * .3, .5 + np.arange(n) / n * .3], now)
        self.tl.push(P, glow_rgba(np.repeat(col[:, None], 2, 1), np.repeat(g[:, None], 2, 1)), .055)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=16, el=(.3, .5), lens=32, roll=.5)


class Attractor(World3D):
    """STRANGE ATTRACTOR (Lorenz): 8 particles leave glowing trails; bass bends the attractor (rho), energy speeds it."""
    name = "ATTRACTOR"; flavors = {"psy": 1.5, "techno": .7, "peak": .8}; calm = .65
    K, N = 8, 260

    def __init__(self):
        super().__init__()
        self.tl = TubeLines("AEIOU_attractor", self.coll, self.K, self.N)
        rng = np.random.default_rng(3)
        self.s = np.array([1.0, 1.0, 20.0]) + rng.normal(0, 3, (self.K, 3))
        self.hist = np.zeros((self.K, self.N, 3)); self.tprev = None
        for i in range(self.N * 3):
            self.integrate(.006, 28.0)
            if i >= self.N * 2:
                self.hist = np.roll(self.hist, -1, 1); self.hist[:, -1] = self.s

    def integrate(self, h, rho):
        x, y, z = self.s.T
        d = np.stack([10 * (y - x), x * (rho - z) - y, x * y - 8 / 3 * z], 1)
        self.s = self.s + d * h

    def update(self, F, D, cam, now):
        dt = 0.0 if self.tprev is None else clamp(now - self.tprev, 0, .1)
        self.tprev = now
        rate = .35 * (1 + 1.5 * F["energy"]) * F["bpm"] / 128
        n = max(1, int(rate * dt / .002))
        for _ in range(min(n, 40)):
            self.integrate(rate * dt / n, 28 + 10 * F["bass"])
        self.hist = np.roll(self.hist, -1, 1); self.hist[:, -1] = self.s
        P = (self.hist - np.array([0, 0, 25.0])) * .32
        P = P @ rotm("z", TAU * D.B / 64).T
        age = np.linspace(0, 1, self.N)[None, :]
        g = age ** 1.5 * (.6 + .8 * F["energy"]) + 3 * (age > .97) * (.4 + F["kick_env"])
        col = D.pal.array((age * .6 + np.arange(self.K)[:, None] / self.K).ravel(), now).reshape(self.K, self.N, 3)
        self.tl.push(P, glow_rgba(col, g), .04 + .03 * age)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=20, el=(.3, .4), lens=30, roll=.4)


class Galaxy(World3D):
    """GALAXY / VORTEX: 700 star streaks in 3 log-spiral arms; differential rotation (inner stars faster, 1/sqrt r),
    a shock ring runs out from the core on every kick."""
    name = "GALAXY"; flavors = {"psy": 1.3, "techno": .5, "peak": 1.3}; calm = .6
    M = 700

    def __init__(self):
        super().__init__()
        rng = np.random.default_rng(7)
        u = rng.random(self.M)
        self.r = .6 + 11 * u ** 1.4
        self.arm = (np.arange(self.M) % 3) * TAU / 3 + rng.normal(0, .25, self.M) * (1 - u * .5)
        self.z = rng.normal(0, .3, self.M) * (1 - self.r / 13)
        self.rnd = rng.random(self.M)
        self.tl = TubeLines("AEIOU_galaxy", self.coll, self.M, 2)

    def update(self, F, D, cam, now):
        r = self.r
        th = self.arm + np.log(r) * (1.6 + .3 * (self.variant % 3)) + TAU * D.B / 32 * 2 / np.sqrt(r)
        shock = np.exp(-((r - (D.B % 1) * 13) / 1.2) ** 2) * F["kick_env"]
        re = r * (1 + .12 * shock)
        L = (.25 + .6 * F["energy"]) / re
        a = np.stack([re * np.cos(th), re * np.sin(th), self.z * (1 + F["bass"])], -1)
        b = np.stack([re * np.cos(th - L), re * np.sin(th - L), self.z * (1 + F["bass"])], -1)
        P = np.stack([a, b], 1)
        g = .3 + 1.6 * np.exp(-r / 2) + 2 * shock + 1.2 * F["hat_env"] * (self.rnd > .9)
        col = D.pal.array(r / 12 + self.arm / TAU * .3, now)
        self.tl.push(P, glow_rgba(np.repeat(col[:, None], 2, 1), np.repeat(g[:, None], 2, 1)), .03)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=22, el=(.85, .3), lens=28, roll=.6)


class Ribbons(World3D):
    """RIBBONS: eight flowing light ribbons; their waves travel a bar per wavelength, a kick flash runs along them."""
    name = "RIBBONS"; flavors = {"psy": 1.1, "techno": .8, "peak": 1.2}; calm = .5
    K, N = 8, 180

    def __init__(self):
        super().__init__()
        self.tl = TubeLines("AEIOU_ribbons", self.coll, self.K, self.N)

    def update(self, F, D, cam, now):
        x = np.linspace(-18, 18, self.N)[None, :]
        k = np.arange(self.K)[:, None]
        ph = k * .8 + self.seed
        A = (1.6 + .3 * k) * (.6 + .6 * F["energy"])
        bt = TAU * D.B / 16
        y = A * np.sin(x * .25 + bt + ph) + .8 * np.sin(x * .6 - 2 * bt + k)
        z = A * .7 * np.cos(x * .21 + 1.3 * bt + ph) + (k - 3.5) * .45 + .5 * F["bass"] * np.sin(x * .9 + k)
        P = np.stack([np.broadcast_to(x, y.shape), y, z], -1)
        front = (D.B % 1) * 36 - 18
        g = .4 + .4 * F["energy"] + 2.5 * F["kick_env"] * np.exp(-((x - front) / 2.0) ** 2) + .5 * F["snare_env"] * (k % 2)
        col = D.pal.array(((x + 18) / 72 + k / self.K).ravel(), now).reshape(self.K, self.N, 3)
        self.tl.push(P, glow_rgba(col, g), .06)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=26, el=(.3, .3), lens=26, roll=.4)


class Orb(World3D):
    """ORB (spectrum sphere): latitude rings bulge with their own spectrum band; meridians follow; spins a turn per phrase."""
    name = "ORB"; flavors = {"psy": 1.0, "techno": 1.1, "peak": 1.2}; calm = .5
    L, NL, Mm, NM = 22, 72, 12, 40

    def __init__(self):
        super().__init__()
        self.lat = TubeLines("AEIOU_orb_lat", self.coll, self.L, self.NL, closed=True)
        self.mer = TubeLines("AEIOU_orb_mer", self.coll, self.Mm, self.NM)

    def update(self, F, D, cam, now):
        spec = np.array(F["spectrum"])
        R0 = 5 * (1 + .08 * F["kick_env"])
        spin = TAU * D.B / 32
        phi = np.linspace(.12, .88, self.L) * math.pi
        bins = (np.linspace(0, 1, self.L) * (SPEC_N - 1)).astype(int)
        Rr = R0 * (1 + .35 * spec[bins])
        lam = np.linspace(0, TAU, self.NL, endpoint=False)[None, :] + spin + .3 * np.sin(phi * 3 + D.B * math.pi / 4)[:, None]
        P = np.stack([(Rr * np.sin(phi))[:, None] * np.cos(lam), (Rr * np.sin(phi))[:, None] * np.sin(lam),
                      np.broadcast_to((Rr * np.cos(phi))[:, None], lam.shape)], -1)
        g = .25 + 1.6 * spec[bins] + .8 * F["kick_env"] * (np.arange(self.L) == (math.floor(D.B) % self.L))
        col = D.pal.array(np.linspace(0, 1, self.L), now)
        self.lat.push(P, glow_rgba(np.repeat(col[:, None], self.NL, 1), np.repeat(g[:, None], self.NL, 1)), .035)
        ph = np.linspace(.05, .95, self.NM) * math.pi
        sp = np.interp(ph / math.pi, np.linspace(0, 1, SPEC_N), spec)
        rr = R0 * (1 + .35 * sp)
        lm = (np.arange(self.Mm) / self.Mm * TAU - spin * .5)[:, None]
        Q = np.stack([rr * np.sin(ph) * np.cos(lm), rr * np.sin(ph) * np.sin(lm), np.broadcast_to(rr * np.cos(ph), lm.shape[:1] + ph.shape)], -1)
        cq = D.pal.array(np.full(self.Mm * self.NM, .5) + np.repeat(np.arange(self.Mm) / self.Mm * .2, self.NM), now).reshape(self.Mm, self.NM, 3)
        self.mer.push(Q, glow_rgba(cq, .2 + .4 * F["energy"]), .02)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=17, el=(.3, .45), lens=30, roll=.5)


class Ripples(World3D):
    """RIPPLES (RINGS / kick shockwaves): every kick drops a stone into a neon pool - a crest ring runs outward and
    lifts the wire water surface it crosses. Drops throw a giant ring from the centre."""
    name = "RIPPLES"; flavors = {"psy": .9, "techno": 1.3, "peak": 1.1}; calm = .45
    K, N, G = 14, 96, 44

    def __init__(self):
        super().__init__()
        self.rings = TubeLines("AEIOU_ripples", self.coll, self.K, self.N, closed=True)
        n = self.G
        v = [((i - n / 2) * .9, (j - n / 2) * .9, 0) for j in range(n + 1) for i in range(n + 1)]
        f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
        self.v = np.array(v, float)
        self.pool = wire_mesh_object("AEIOU_pool", self.coll, v, f, .02)
        self.pmd = MeshDriver(self.pool)
        self.B0 = np.full(self.K, -99.0); self.c = np.zeros((self.K, 2)); self.amp = np.zeros(self.K); self.i = 0
        self.seen_drop = None

    def spawn(self, B, c, a):
        self.B0[self.i] = B; self.c[self.i] = c; self.amp[self.i] = a; self.i = (self.i + 1) % self.K

    def update(self, F, D, cam, now):
        if kick_on_beat(self, D, F):
            c = (0, 0) if math.floor(D.B) % 4 == 0 else (random.uniform(-7, 7), random.uniform(-7, 7))
            self.spawn(D.B, c, .6 + .6 * F["energy"])
        if self.seen_drop != D.rig.drop_B:
            self.seen_drop = D.rig.drop_B
            if D.B - D.rig.drop_B < 1:
                self.spawn(D.B, (0, 0), 2.5)
        age = np.maximum(D.B - self.B0, 0)
        rad = age * 3.5
        A = self.amp * np.exp(-age * .55) * (age < 12)
        th = np.linspace(0, TAU, self.N, endpoint=False)[None, :]
        P = np.stack([self.c[:, 0:1] + rad[:, None] * np.cos(th), self.c[:, 1:2] + rad[:, None] * np.sin(th),
                      np.broadcast_to(A[:, None] * (1 + .15 * np.sin(8 * th + D.B)), (self.K, self.N))], -1)
        col = D.pal.array(np.arange(self.K) / self.K + .1, now)
        self.rings.push(P, glow_rgba(np.repeat(col[:, None], self.N, 1), np.repeat((A * 2.2)[:, None], self.N, 1)), .05)
        v = self.v.copy()
        d = np.hypot(v[:, 0:1] - self.c[None, :, 0], v[:, 1:2] - self.c[None, :, 1])
        crest = A[None, :] * np.exp(-((d - rad[None, :]) / .9) ** 2)
        v[:, 2] = crest.sum(1) * .9 + .15 * F["bass"] * np.sin(v[:, 0] * .5 + D.B * math.pi)
        g = .12 + crest.sum(1) * 1.4
        fc = D.pal.array(np.hypot(v[:, 0], v[:, 1]) / 40 + .5, now)
        self.pmd.push(v, glow_rgba(fc, g))
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=21, el=(.5, .25), lens=26, roll=.3)


class Gyro(World3D):
    """GYROSCOPE / STARGATE: five nested gimbal rings, each flipping a quarter turn on its own musical grid
    (beat, bar, 2 bars...), around a fast-spinning core."""
    name = "GYRO"; flavors = {"psy": 1.2, "techno": 1.0, "peak": 1.2}; calm = .5
    RADII = [7.0, 5.9, 4.8, 3.7, 2.6, 1.0, 1.0]
    N = 128

    def __init__(self):
        super().__init__()
        self.tl = TubeLines("AEIOU_gyro", self.coll, len(self.RADII), self.N, closed=True)

    def update(self, F, D, cam, now):
        th = np.linspace(0, TAU, self.N, endpoint=False)
        circle = np.stack([np.cos(th), np.sin(th), np.zeros_like(th)], 1)
        P = []; M = np.eye(3)
        for k, r in enumerate(self.RADII):
            if k < 5:
                grid = [1, 2, 4, 8, 16][k]
                ang = (1 if k % 2 else -1) * TAU / 4 * ease_step(D.B / grid)
                M = M @ rotm("x" if k % 2 == 0 else "y", ang)
                P.append((circle * r * (1 + .05 * F["bass"] * (k == 4))) @ M.T)
            else:
                Mc = rotm("z", TAU * D.B / 2) @ rotm("x" if k == 5 else "y", math.pi / 2 + TAU * D.B / 4)
                P.append((circle * r * (1 + .4 * F["kick_env"])) @ Mc.T)
        P = np.array(P)
        k = np.arange(len(self.RADII))
        g = .5 + .5 * F["energy"] + 2.2 * F["kick_env"] * (k == math.floor(D.B) % 5) + 1.5 * (k >= 5) * (.5 + F["kick_env"])
        col = D.pal.array(k / len(k), now)
        self.tl.push(P, glow_rgba(np.repeat(col[:, None], self.N, 1), np.repeat(g[:, None], self.N, 1)), .07 * (1 + .4 * F["kick_env"]))
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=19, el=(.35, .45), lens=30, roll=.5)


class Crystals(World3D):
    """CRYSTALS (CRYSTALCAVE / SHARDS): a cluster of hexagonal quartz points that grow with the energy and build;
    the snare lights a new random handful of them."""
    name = "CRYSTALS"; flavors = {"psy": 1.3, "techno": .8, "peak": 1.0}; calm = .6
    C = 36

    def __init__(self):
        super().__init__()
        rng = np.random.default_rng(11)
        a = np.arange(6) / 6 * TAU
        loc = [(math.cos(t), math.sin(t), 0) for t in a] + [(math.cos(t), math.sin(t), .78) for t in a] + [(0, 0, 1)]
        F_ = [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)] + [tuple(range(5, -1, -1))]
        self.loc = np.array(loc, float)
        verts, faces, self.R, self.pos, self.L, self.W = [], [], [], [], [], []
        for c in range(self.C):
            r = 3.2 * math.sqrt(rng.random()) * (c > 0); t = rng.random() * TAU
            p = np.array([r * math.cos(t), r * math.sin(t), 0])
            d = np.array([p[0] * .3, p[1] * .3, 1.0]) + rng.normal(0, .25, 3); d /= np.linalg.norm(d)
            x = np.cross(d, [0, 0, 1.0]); x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-6 else np.array([1.0, 0, 0])
            y = np.cross(d, x)
            self.R.append(np.stack([x, y, d], 1)); self.pos.append(p)
            self.L.append((6.5 if c == 0 else 2.5 + 4.0 * rng.random()) * (1 - r / 6)); self.W.append(.25 + .3 * rng.random() + (.4 if c == 0 else 0))
            b = len(verts); verts += [(0, 0, 0)] * 13; faces += [tuple(b + i for i in f) for f in F_]
        self.R, self.pos, self.L, self.W = np.array(self.R), np.array(self.pos), np.array(self.L), np.array(self.W)
        self.ob = wire_mesh_object("AEIOU_crystals", self.coll, verts, faces, .03)
        self.md = MeshDriver(self.ob)
        self.lit = np.zeros(self.C); self.last_snare = -9

    def update(self, F, D, cam, now):
        if F["snare_env"] > .8 and D.B - self.last_snare > 1:
            self.last_snare = D.B
            self.lit = (np.random.rand(self.C) < .3).astype(float)
        self.lit *= .94
        grow = .55 + .35 * clamp(F["energy"]) + .3 * F["build"] + .15 * F["kick_env"]
        sc = np.stack([np.broadcast_to(self.W[:, None], (self.C, 13)), np.broadcast_to(self.W[:, None], (self.C, 13)),
                       (self.L * grow)[:, None] * np.ones(13)], -1)
        local = self.loc[None] * sc
        P = np.einsum("cij,cvj->cvi", self.R, local) + self.pos[:, None, :]
        P = P @ rotm("z", TAU * D.B / 64).T
        g = .35 + .4 * F["energy"] + 2.2 * self.lit + .6 * F["hat_env"] * (np.arange(self.C) % 7 == math.floor(D.B * 2) % 7)
        g = np.repeat(g, 13) * np.tile(np.r_[np.full(6, .5), np.full(6, 1.0), 1.6], self.C)
        col = D.pal.array(np.repeat(np.arange(self.C) / self.C * .5, 13) + np.tile(self.loc[:, 2] * .3, self.C), now)
        self.md.push(P.reshape(-1, 3), glow_rgba(col, g))
        self.stage = dict(kind="orbit", target=(0, 0, 2.5), dist=12, el=(.25, .25), lens=28, roll=.3)


# ============================================================================ 5 real-life objects
class DJDecks(World3D):
    """DJ DECKS: two turntables + a 3-channel mixer in neon wire. The records turn once per bar (= 33 1/3 rpm at
    ~128 BPM) with their strobe dots, channel faders ride the bass / mids / highs, VU meters bounce, knobs twist,
    the crossfader swings over 8 bars."""
    name = "DJ DECKS"; flavors = {"psy": .8, "techno": 1.4, "peak": 1.2}; calm = .45

    def __init__(self):
        super().__init__()
        g = Geo()
        g.part_begin("table"); g.box((0, 0, -.6), (10.5, 3.8, 1.0))
        self.pc = {}
        for side, dx in (("L", -3.0), ("R", 3.0)):
            pc = (dx - .35, -.1)
            self.pc[side] = pc
            g.part_begin("plinth" + side); g.box((dx, 0, -.05), (4.2, 3.4, .1))
            g.part_begin("platter" + side); g.cyl((pc[0], pc[1], .07), 1.4, .08, 48)
            g.part_begin("record" + side)
            for r in (.5, .72, .92, 1.12, 1.3):
                g.ngon((pc[0], pc[1], .14), r, 16)
            g.part_begin("label" + side); g.ngon((pc[0], pc[1], .15), .38, 3)
            g.part_begin("dots" + side)
            for i in range(24):
                a = i / 24 * TAU
                g.box((pc[0] + 1.45 * math.cos(a), pc[1] + 1.45 * math.sin(a), .1), (.07, .07, .04))
            g.part_begin("arm" + side)
            g.cyl((dx + 1.55, 1.05, .15), .2, .2, 12)
            g.box((dx + 1.55 - .3, .2, .32), (.07, 1.7, .07))
            g.box((dx + 1.55 - .3, -.72, .28), (.18, .26, .08))
            g.part_begin("pitch" + side); g.box((dx + 1.75, -.85, .03), (.12, 1.0, .02))
            g.part_begin("pitchknob" + side); g.box((dx + 1.75, -.85, .08), (.3, .12, .08))
            g.part_begin("start" + side); g.box((dx - 1.75, -1.35, .04), (.4, .4, .05))
        g.part_begin("mixer"); g.box((0, 0, .08), (1.7, 3.2, .3))
        for ch in range(3):
            x = -.5 + ch * .5
            g.part_begin("slot%d" % ch); g.box((x, -.75, .24), (.03, .9, .01))
            g.part_begin("fader%d" % ch); g.box((x, -.75, .27), (.2, .12, .07))
            for row in range(3):
                g.part_begin("knob%d%d" % (ch, row)); g.ngon((x, .25 + row * .4, .26), .13, 6)
            for j in range(8):
                g.part_begin("vu%d_%d" % (ch, j)); g.box((x + .17, -1.25 + j * .12, .25), (.06, .08, .02))
        g.part_begin("xslot"); g.box((0, -1.42, .24), (.8, .03, .01))
        g.part_begin("xfader"); g.box((0, -1.42, .27), (.12, .18, .07))
        self.ob, self.base, self.mask, self.cen = g.build("AEIOU_djdecks", self.coll, .025)
        self.md = MeshDriver(self.ob)

    def update(self, F, D, cam, now):
        co = self.base.copy(); m = self.mask
        g = np.full(len(co), .35 + .3 * F["energy"]); hue = np.zeros(len(co))
        for side, k in (("L", 0), ("R", 1)):
            pc = np.array([*self.pc[side], 0])
            speed = 1 + (F["build"] * 1.5 if side == "R" else 0)
            ang = -TAU * D.B / 4 * speed
            for part in ("record", "label", "dots"):
                idx = m[part + side]
                co[idx] = (co[idx] - pc) @ rotm("z", ang).T + pc
            idx = m["dots" + side]
            g[idx] = .3 + 1.6 * (np.arange(len(idx)) // 8 % 3 == math.floor(D.B * 2) % 3) * (.5 + F["hat_env"])
            g[m["record" + side]] = .5 + .8 * F["bass"]; hue[m["record" + side]] = .1 + .5 * k
            g[m["label" + side]] = 1.0 + 2 * F["kick_env"]; hue[m["label" + side]] = .6 + k * .2
            g[m["start" + side]] = 1.2 + 1.5 * F["kick_env"]
            co[m["pitchknob" + side], 1] += .35 * math.sin(TAU * D.B / 64 + k)
            g[m["arm" + side]] = .6
        levels = [max(F["bass"], F["sub"]), F["mid"], F["high"]]
        for ch in range(3):
            co[m["fader%d" % ch], 1] += (levels[ch] - .5) * .8
            g[m["fader%d" % ch]] = .8 + 1.5 * levels[ch]
            for row in range(3):
                idx = m["knob%d%d" % (ch, row)]; c = self.cen["knob%d%d" % (ch, row)]
                co[idx] = (co[idx] - c) @ rotm("z", (levels[(ch + row) % 3] - .5) * 2.5).T + c
                g[idx] = .7
            for j in range(8):
                on = levels[ch] * 8 > j
                g[m["vu%d_%d" % (ch, j)]] = (2.2 if on else .08); hue[m["vu%d_%d" % (ch, j)]] = .3 + j * .08
        co[m["xfader"], 0] += .32 * math.sin(TAU * D.B / 32)
        g[m["xfader"]] = 1.5 + F["kick_env"]
        g[m["table"]] = .18 + .5 * F["kick_env"]
        col = D.pal.array(hue + co[:, 0] * .02, now)
        self.md.push(co, glow_rgba(col, g))
        self.stage = dict(kind="orbit", target=(0, -.2, .2), dist=11.5, el=(.6, .25), lens=30, roll=.25)


class SoundSystem(World3D):
    """SOUND SYSTEM: a 4x3 wall of speaker cabinets. Sub cones (bottom) punch with the sub + kick, mid woofers with
    the bass, horn tweeters (top) pulse with the hats; every kick fires a pressure ring at the camera."""
    name = "SOUND SYSTEM"; flavors = {"psy": .8, "techno": 1.5, "peak": 1.3}; calm = .35
    COLS = [-4.5, -1.5, 1.5, 4.5]; ROWS = [1.0, 3.0, 5.0]
    RINGS, WAVES = [.18, .34, .5, .64, .72], 8

    def __init__(self):
        super().__init__()
        g = Geo()
        for ri, z in enumerate(self.ROWS):
            for ci, x in enumerate(self.COLS):
                g.part_begin("cab%d" % ri); g.box((x, .8, z), (2.8, 1.6, 1.9))
                if ri < 2:
                    s = 1.15 if ri == 0 else 1.0
                    for j, r in enumerate(self.RINGS):
                        g.part_begin("cone%d_%d" % (ri, j))
                        depth = [.12, .24, .14, .04, 0][j]
                        g.ngon((x, depth, z), r * s, 32, axis="y")
                else:
                    for hx in (-.65, .65):
                        for j, r in enumerate((.18, .32, .45)):
                            g.part_begin("horn%d" % j); g.ngon((x + hx, .1 * (2 - j), z), r, 4, axis="y", rot=math.pi / 4)
        self.ob, self.base, self.mask, self.cen = g.build("AEIOU_speakers", self.coll, .03)
        self.md = MeshDriver(self.ob)
        self.waves = TubeLines("AEIOU_airwaves", self.coll, self.WAVES, 64, closed=True)
        self.wB0 = np.full(self.WAVES, -99.0); self.wc = np.zeros((self.WAVES, 2)); self.wi = 0

    def update(self, F, D, cam, now):
        co = self.base.copy(); m = self.mask
        g = np.full(len(co), .3); hue = np.zeros(len(co))
        drive = [clamp(.6 * F["sub"] + .7 * F["kick_env"]), clamp(F["bass"] * .8 + .3 * F["kick_env"])]
        for ri in range(2):
            ex = .35 * drive[ri]
            for j, w in enumerate([1, 1, .75, .3, 0]):
                idx = m["cone%d_%d" % (ri, j)]
                co[idx, 1] -= ex * w
                g[idx] = .5 + 2.0 * drive[ri] * (1 - j * .15); hue[idx] = .1 * ri + j * .04
        for j in range(3):
            idx = m["horn%d" % j]
            g[idx] = .5 + 1.8 * F["hat_env"] + .3 * F["high"]; hue[idx] = .6
        for ri in range(3):
            g[m["cab%d" % ri]] = .2 + .9 * F["kick_env"] * (ri == math.floor(D.B) % 3) + .2 * F["energy"]
            hue[m["cab%d" % ri]] = .35 + ri * .1
        col = D.pal.array(hue, now)
        self.md.push(co, glow_rgba(col, g))
        if kick_on_beat(self, D, F):
            self.wB0[self.wi] = D.B; self.wc[self.wi] = (random.choice(self.COLS), self.ROWS[random.randrange(2)]); self.wi = (self.wi + 1) % self.WAVES
        age = np.maximum(D.B - self.wB0, 0)
        th = np.linspace(0, TAU, 64, endpoint=False)[None, :]
        r = .7 + age * 2.2
        P = np.stack([self.wc[:, 0:1] + r[:, None] * np.cos(th), np.broadcast_to(-age[:, None] * 4, (self.WAVES, 64)),
                      self.wc[:, 1:2] + r[:, None] * np.sin(th)], -1)
        wg = np.exp(-age * 1.1) * 2.0 * (age < 6)
        wc = D.pal.array(np.arange(self.WAVES) / self.WAVES * .3 + .2, now)
        self.waves.push(P, glow_rgba(np.repeat(wc[:, None], 64, 1), np.repeat(wg[:, None], 64, 1)), .04)
        self.stage = dict(kind="fly", pos=(0, -10.5, 3.2), look=(0, 0, 3.0), sway=(5, 1.5, 3), lens=24, roll=.3)


class DiscoBall(World3D):
    """DISCO BALL: a faceted mirror ball turning once per 2 bars, throwing beams that sweep the room and land as
    light spots on the walls; the beam set re-shuffles every half beat, hats make the facets glitter."""
    name = "DISCO BALL"; flavors = {"psy": .7, "techno": .9, "peak": 1.5}; calm = .4
    LAT, LON, R, BEAMS, ROOM = 14, 28, 2.4, 30, (14.0, 14.0, -5.0, 12.0)

    def __init__(self):
        super().__init__()
        v, f = [], []
        for i in range(self.LAT + 1):
            ph = i / self.LAT * math.pi
            for j in range(self.LON):
                lm = j / self.LON * TAU
                v.append((self.R * math.sin(ph) * math.cos(lm), self.R * math.sin(ph) * math.sin(lm), self.R * math.cos(ph)))
        for i in range(self.LAT):
            for j in range(self.LON):
                a, b = i * self.LON + j, i * self.LON + (j + 1) % self.LON
                f.append((a, b, b + self.LON, a + self.LON))
        self.bv = np.array(v, float)
        self.ball = wire_mesh_object("AEIOU_discoball", self.coll, v, f, .025)
        self.bmd = MeshDriver(self.ball)
        rng = np.random.default_rng(5)
        d = rng.normal(0, 1, (self.BEAMS, 3)); d[:, 2] = -np.abs(d[:, 2]) * .8 - .1
        self.dirs = d / np.linalg.norm(d, axis=1, keepdims=True)
        self.beams = TubeLines("AEIOU_beams_disco", self.coll, self.BEAMS, 2)
        self.spots = TubeLines("AEIOU_spots", self.coll, self.BEAMS, 16, closed=True)
        self.rod = TubeLines("AEIOU_rod", self.coll, 1, 2)
        n = 28
        fv = [((i - n / 2) * 1.0, (j - n / 2) * 1.0, self.ROOM[2]) for j in range(n + 1) for i in range(n + 1)]
        ff = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
        self.floor = wire_mesh_object("AEIOU_dancefloor", self.coll, fv, ff, .02)
        self.fmd = MeshDriver(self.floor); self.fv = np.array(fv, float)

    def update(self, F, D, cam, now):
        Rz = rotm("z", TAU * D.B / 8)
        bv = self.bv @ Rz.T
        sparkle = (np.random.rand(len(bv)) < .05 + .25 * F["hat_env"]) * 2.5
        self.bmd.push(bv, glow_rgba(D.pal.array(np.full(len(bv), .5) + bv[:, 2] * .03, now), .25 + sparkle))
        d = self.dirs @ Rz.T
        hx, hy, z0, z1 = self.ROOM
        tx = np.where(d[:, 0] != 0, np.abs(hx / np.where(d[:, 0] == 0, 1, d[:, 0])), 1e9)
        ty = np.where(d[:, 1] != 0, np.abs(hy / np.where(d[:, 1] == 0, 1, d[:, 1])), 1e9)
        tz = np.where(d[:, 2] < 0, z0 / np.where(d[:, 2] == 0, -1, d[:, 2]), 1e9)
        t = np.minimum(np.minimum(tx, ty), tz)
        start = d * self.R; hit = d * t[:, None]
        k = math.floor(D.B * 2)
        on = ((np.arange(self.BEAMS) * 7 + k * 3) % 5 < 2 + 2 * F["energy"]).astype(float)
        if D.B - D.rig.drop_B < 4:
            on[:] = 1
        bg = on * (.5 + 1.2 * F["kick_env"] + .4 * F["energy"])
        col = D.pal.array(np.arange(self.BEAMS) / self.BEAMS, now)
        self.beams.push(np.stack([start, hit], 1), glow_rgba(np.repeat(col[:, None], 2, 1), np.repeat(bg[:, None], 2, 1)), .025)
        th = np.linspace(0, TAU, 16, endpoint=False)
        ref = np.where(np.abs(d[:, 2:3]) > .9, np.array([1.0, 0, 0]), np.array([0, 0, 1.0]))
        n1 = np.cross(d, ref); n1 /= np.linalg.norm(n1, axis=1, keepdims=True); n2 = np.cross(d, n1)
        sr = (.35 + .02 * t)[:, None, None]
        S = hit[:, None, :] + sr * (np.cos(th)[None, :, None] * n1[:, None, :] + np.sin(th)[None, :, None] * n2[:, None, :])
        self.spots.push(S, glow_rgba(np.repeat(col[:, None], 16, 1), np.repeat((bg * 1.3)[:, None], 16, 1)), .03)
        self.rod.push(np.array([[[0, 0, self.R], [0, 0, self.ROOM[3]]]]), glow_rgba(np.array([[[.6, .6, .6]] * 2]), .3), .03)
        fv = self.fv
        tile = ((np.floor(fv[:, 0]) + np.floor(fv[:, 1]) + math.floor(D.B)) % 3 == 0)
        self.fmd.push(fv, glow_rgba(D.pal.array(fv[:, 0] * .02 + .3, now), .08 + .5 * tile * F["kick_env"]))
        self.stage = dict(kind="orbit", target=(0, 0, -.5), dist=11, el=(-.05, .3), lens=22, roll=.3)


class FerrisWheel(World3D):
    """FERRIS WHEEL: a festival wheel ticking forward on every beat (one turn per 8 bars); cabins hang upright and
    sway on the kick, a light chase runs round the spokes, the rims twinkle with the hats, everything blazes on drops."""
    name = "FERRIS WHEEL"; flavors = {"psy": .9, "techno": .7, "peak": 1.4}; calm = .6
    R, H, SP, NR = 9.0, 10.5, 16, 96

    def __init__(self):
        super().__init__()
        self.rims = TubeLines("AEIOU_ferris_rims", self.coll, 4, self.NR, closed=True)
        self.spokes = TubeLines("AEIOU_ferris_spokes", self.coll, 2 * self.SP, 2)
        self.legs = TubeLines("AEIOU_ferris_legs", self.coll, 6, 2)
        g = Geo()
        for i in range(self.SP):
            g.part_begin("cab%d" % i)
            g.box((0, 0, -.55), (1.0, .9, .8)); g.box((0, 0, -1.05), (1.15, 1.05, .12))
        self.cabs, self.cbase, self.cmask, _ = g.build("AEIOU_ferris_cabins", self.coll, .03)
        self.cmd = MeshDriver(self.cabs)
        n = 30
        fv = [((i - n / 2) * 1.6, (j - n / 2) * 1.6, 0) for j in range(n + 1) for i in range(n + 1)]
        ff = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
        self.ground = wire_mesh_object("AEIOU_ferris_ground", self.coll, fv, ff, .02)
        self.gmd = MeshDriver(self.ground); self.gv = np.array(fv, float)

    def update(self, F, D, cam, now):
        rot = TAU * ease_step(D.B) / 128
        drop = D.B - D.rig.drop_B < 4
        hub = np.array([0, 0, self.H])
        th = np.linspace(0, TAU, self.NR, endpoint=False) + rot
        rims = []
        for y, r in ((-.8, self.R), (.8, self.R), (-.8, self.R * .25), (.8, self.R * .25)):
            rims.append(np.stack([r * np.cos(th), np.full_like(th, y), self.H + r * np.sin(th)], -1))
        tw = .5 + 1.3 * (np.sin(th * 24 - D.B * math.pi) > .6) * (.4 + F["hat_env"])
        rg = np.stack([tw, tw, np.full_like(th, .6), np.full_like(th, .6)]) * (2.0 if drop else 1.0)
        rc = D.pal.array(np.tile(th / TAU, 4) * 2 % 1, now).reshape(4, self.NR, 3)
        self.rims.push(np.array(rims), glow_rgba(rc, rg), .07)
        a = rot + np.arange(self.SP) / self.SP * TAU
        P = []
        for y in (-.8, .8):
            for ai in a:
                P.append([[0, y, self.H], [self.R * math.cos(ai), y, self.H + self.R * math.sin(ai)]])
        P = np.array(P)
        head = math.floor(D.B) % self.SP
        idx = np.tile(np.arange(self.SP), 2)
        sg = .25 + 2.2 * np.exp(-((head - idx) % self.SP) / 1.5) * (.4 + F["kick_env"]) + (1.5 if drop else 0)
        sc = D.pal.array(idx / self.SP, now)
        self.spokes.push(P, glow_rgba(np.repeat(sc[:, None], 2, 1), np.repeat(sg[:, None], 2, 1)), .04)
        legs = np.array([[[x, y, 0], [0, y * .6, self.H]] for y in (-2.5, 2.5) for x in (-5.5, 5.5)] +
                        [[[-5.5, -2.5, 0], [-5.5, 2.5, 0]], [[5.5, -2.5, 0], [5.5, 2.5, 0]]], float)
        self.legs.push(legs, glow_rgba(np.full((6, 2, 3), .55), .35), .08)
        co = self.cbase.copy(); cg = np.zeros(len(co)); hue = np.zeros(len(co))
        for i in range(self.SP):
            m = self.cmask["cab%d" % i]
            sway = .25 * F["kick_env"] * math.sin(D.B * math.pi + i) + .05 * math.sin(TAU * D.B / 8 + i)
            pivot = np.array([self.R * math.cos(a[i]), 0, self.H + self.R * math.sin(a[i])])
            co[m] = co[m] @ rotm("y", sway).T + pivot
            cg[m] = .5 + 1.4 * (i == head) * (.5 + F["kick_env"]) + (1.0 if drop else 0); hue[m] = i / self.SP
        self.cmd.push(co, glow_rgba(D.pal.array(hue, now), cg))
        gv = self.gv
        d = np.hypot(gv[:, 0], gv[:, 1])
        self.gmd.push(gv, glow_rgba(D.pal.array(d / 50 + .4, now), .06 + .6 * np.exp(-((d - (D.B % 1) * 24) / 1.5) ** 2) * F["kick_env"]))
        self.stage = dict(kind="orbit", target=(0, 0, self.H - 1), dist=30, el=(.15, .15), lens=28, roll=.2)


class Jellyfish(World3D):
    """JELLYFISH: three glowing jellies swim up the dark. Each bell contracts on its own beat (offset), which pushes it
    upward; tentacles trail and wave with a lag, bass makes them curl, hats sparkle down the tentacles."""
    name = "JELLYFISH"; flavors = {"psy": 1.5, "techno": .4, "peak": .8}; calm = .85
    J, RINGS, NB, RIBS, NRIB, TEN, NT = 3, 6, 40, 12, 10, 10, 36

    def __init__(self):
        super().__init__()
        self.bell = TubeLines("AEIOU_jelly_bell", self.coll, self.J * self.RINGS, self.NB, closed=True)
        self.ribs = TubeLines("AEIOU_jelly_ribs", self.coll, self.J * self.RIBS, self.NRIB)
        self.tents = TubeLines("AEIOU_jelly_tentacles", self.coll, self.J * self.TEN, self.NT)
        self.base = np.array([[-4.0, 0, 0], [3.8, 1.5, 2.0], [0.5, -2.5, -2.0]])
        self.size = np.array([3.0, 2.4, 2.0]); self.off = np.array([0.0, .67, 1.33]); self.lift = np.zeros(self.J)

    def bell_pt(self, j, phi, lam, c, ctr):
        r = self.size[j] * np.sin(phi) * (1 - c * np.sin(phi))
        z = self.size[j] * np.cos(phi) * .8 * (1 + .3 * c)
        return np.stack([ctr[0] + r * np.cos(lam), ctr[1] + r * np.sin(lam), ctr[2] + z], -1)

    def update(self, F, D, cam, now):
        pulse = np.exp(-((D.B + self.off) % 2) / .4) * (.5 + .5 * F["energy"]) + .2 * F["kick_env"]
        c = .28 * pulse
        self.lift += pulse * .02
        ctrs = self.base + np.stack([np.sin(TAU * D.B / 64 + self.off * 2) * 1.5, np.cos(TAU * D.B / 48 + self.off) * 1.2,
                                     2.5 * np.sin(self.lift * .4)], 1)
        bells, ribs, tents = [], [], []
        bg, rg, tg, bc, rc, tc = [], [], [], [], [], []
        lam = np.linspace(0, TAU, self.NB, endpoint=False)
        for j in range(self.J):
            col = np.array(D.pal(j * .33 + .1, now)); col2 = np.array(D.pal(j * .33 + .3, now))
            for i, ph in enumerate(np.linspace(.2, 1.75, self.RINGS)):
                bells.append(self.bell_pt(j, np.full_like(lam, ph), lam + .1 * i, c[j], ctrs[j]))
                bg.append(np.full(self.NB, .6 + 2.2 * pulse[j] * (i == self.RINGS - 1) + .4 * pulse[j])); bc.append(np.tile(col, (self.NB, 1)))
            for k in range(self.RIBS):
                ph = np.linspace(0, 1.75, self.NRIB)
                ribs.append(self.bell_pt(j, ph, np.full_like(ph, k / self.RIBS * TAU), c[j], ctrs[j]))
                rg.append(np.full(self.NRIB, .35 + .8 * pulse[j])); rc.append(np.tile(col2, (self.NRIB, 1)))
            s = np.linspace(0, 1, self.NT)
            for k in range(self.TEN):
                a = k / self.TEN * TAU
                root = self.bell_pt(j, np.array([1.7]), np.array([a]), c[j], ctrs[j])[0]
                L = self.size[j] * (3.0 + .6 * math.sin(k * 1.7))
                wave = np.sin(s * 5 - TAU * D.B / 4 + k + j) * s * (.5 + .8 * F["bass"])
                curl = np.cos(s * 3 - TAU * D.B / 8 + k) * s * .4
                P = np.stack([root[0] + math.cos(a) * (wave + .3 * s) - math.sin(a) * curl,
                              root[1] + math.sin(a) * (wave + .3 * s) + math.cos(a) * curl,
                              root[2] - s * L * (1 - .25 * pulse[j])], -1)
                tents.append(P)
                spark = 1.6 * F["hat_env"] * (np.abs(s - (D.B * 2 % 1)) < .06)
                tg.append((1 - s) ** 1.2 * (.7 + .6 * pulse[j]) + spark); tc.append(np.tile(col2 * .7 + col * .3, (self.NT, 1)))
        self.bell.push(np.array(bells), glow_rgba(np.array(bc), np.array(bg)), .035)
        self.ribs.push(np.array(ribs), glow_rgba(np.array(rc), np.array(rg)), .025)
        self.tents.push(np.array(tents), glow_rgba(np.array(tc), np.array(tg)), .022)
        self.stage = dict(kind="orbit", target=(0, 0, -2.5), dist=21, el=(.1, .3), lens=24, roll=.4)


MORE_WORLDS = [Knot, Helix, Tesseract, Attractor, Galaxy, Ribbons, Orb, Ripples, Gyro, Crystals,
               DJDecks, SoundSystem, DiscoBall, FerrisWheel, Jellyfish]
