"""AEIOU 3D - the ENCLOSURE: one huge patterned shell that contains every world. The camera never leaves it.
Runs inside aeiou3d.py's namespace (exec), like worlds_more.py.

Shape: the 3D SUPERFORMULA (Gielis). Two 2D superformulas r1(theta), r2(phi) multiplied give a closed, star-shaped
surface around the centre: spheres, stars, cubes, flowers, gears, urchins... from 8 numbers.
    sf(a; m, n1, n2, n3) = ( |cos(m a / 4)|^n2 + |sin(m a / 4)|^n3 ) ^ (-1 / n1)
    r(theta, phi) = sf(theta; m1, ...) * sf(phi; m2, ...)      normalised, then R * (FLOOR + (1 - FLOOR) * r)
The radius never drops below FLOOR * R, so the camera (which stays well inside that) can never poke out.

Music:
    new inner world / every 8 bars / drop  -> morphs to a new shape (drop: fast, 2 beats, with a flash)
    energy   -> sharper spikes (smaller exponents)          bass  -> the whole shell breathes
    kick     -> a ring rolls across the shell from pole to pole on every beat, pushing it inward + lighting it
    spectrum -> latitude bands ripple out and glow (low frequencies at the equator, highs at the poles)
    build    -> the rows twist into spirals                  hats  -> sparkle         beat clock -> slow rotation
"""

ENCL_SHAPES = [   # (m1, n1, n2, n3,   m2, n1, n2, n3)
    (0, 1, 1, 1, 0, 1, 1, 1),            # sphere
    (5, .3, .3, .3, 5, .3, .3, .3),      # star urchin
    (4, 10, 10, 10, 4, 10, 10, 10),      # rounded cube
    (6, 1, 1, 1, 3, 1, 1, 1),            # flower
    (7, .2, 1.7, 1.7, 7, .2, 1.7, 1.7),  # seven-point star
    (8, .5, .5, 8, 3, .5, .5, 8),        # spiked crown
    (3, 4.5, 10, 10, 6, 3, 3, 3),        # triangular gem
    (12, 15, 20, 3, 2, 1, 1, 1),         # gear barrel
    (2, 1, 1, 1, 8, .6, 1, 1),           # ribbed lantern
    (9, 2, 3, 3, 4, 1, 4, 4),            # nine-fold dome
]


def _sf(a, m, n1, n2, n3):
    t = m * a / 4.0
    v = np.abs(np.cos(t)) ** n2 + np.abs(np.sin(t)) ** n3
    return np.power(np.maximum(v, 1e-9), -1.0 / max(n1, 1e-3))


class Enclosure:
    R = 70.0; FLOOR = .55; NU = 96; NV = 48

    def __init__(self):
        self.coll = get_collection("AEIOU_ENCLOSURE")
        nu, nv = self.NU, self.NV
        th = np.linspace(-math.pi, math.pi, nu, endpoint=False)
        ph = np.linspace(-math.pi / 2 + .03, math.pi / 2 - .03, nv)
        self.TH, self.PH = np.meshgrid(th, ph)                     # (nv, nu)
        faces = [[j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i]
                 for j in range(nv - 1) for i in range(nu)]
        verts = np.zeros((nu * nv, 3))
        self.ob = wire_mesh_object("AEIOU_enclosure", self.coll, verts, faces, 0.13)
        self.ob["aeiou_own"] = True
        self.md = MeshDriver(self.ob)
        self.on = True
        self.shape = ENCL_SHAPES[0]; self.prev = ENCL_SHAPES[0]; self.mB = -99.0; self.mLen = 8.0
        self.world = None; self.last_drop = None; self.last_morph_bar = 0
        self.center = None; self.Es = .5; self.bass = 0.0; self.spec = np.zeros(SPEC_N); self.twist = 0.0
        self.rng = np.random.default_rng(7); self.sparkle = self.rng.random(nu * nv)
        self.rmin = self.R * self.FLOOR

    def show(self, on):
        self.on = on; self.coll.hide_viewport = not on; self.coll.hide_render = not on

    def morph(self, B, beats=8.0, shape=None):
        self.prev = self._blend_params(B)
        self.shape = shape or random.choice([s for s in ENCL_SHAPES if s != self.shape])
        self.mB = B; self.mLen = beats

    def _blend_params(self, B):
        k = clamp((B - self.mB) / self.mLen)                      # interrupted morph: start from the nearer shape
        return self.shape if k >= .5 else self.prev

    def _radius(self, p, sharp):
        m1, a1, a2, a3, m2, b1, b2, b3 = p
        r1 = _sf(self.TH, m1, a1 * sharp, a2 * sharp, a3 * sharp)
        r2 = _sf(self.PH, m2, b1 * sharp, b2 * sharp, b3 * sharp)
        r = r1 * r2
        return r / (float(r.max()) + 1e-9)

    def update(self, F, D, now, dt):
        if not self.on:
            return
        B = D.B or 0.0
        # --- when to change shape
        if D.cur is not self.world:
            self.world = D.cur; self.morph(B, 8.0)
        if self.last_drop is None:
            self.last_drop = D.rig.drop_B
        if D.rig.drop_B != self.last_drop:
            self.last_drop = D.rig.drop_B; self.morph(B, 2.0)
        if F["bar_count"] - self.last_morph_bar >= 8 and F["bar_beat"] == 0:
            self.last_morph_bar = F["bar_count"]; self.morph(B, 8.0)
        # --- smoothed music
        k = 1 - math.exp(-dt / .6)
        self.Es += (F["energy"] - self.Es) * k
        self.bass += (F["bass"] - self.bass) * (1 - math.exp(-dt / .15))
        sp = np.asarray(F.get("spectrum", np.zeros(SPEC_N)), float)
        if sp.shape[0] == SPEC_N:
            self.spec += (sp - self.spec) * (1 - math.exp(-dt / .12))
        tw_t = (.6 * F["build"] if F["state"] == "build" else 0.0) + .15 * self.Es
        self.twist += (tw_t - self.twist) * k
        # --- shape: the two parameter sets morph by blending their radius fields (seamless for any m)
        sharp = 1.25 - .6 * self.Es
        kM = smooth(clamp((B - self.mB) / self.mLen))
        r = self._radius(self.shape, sharp)
        if kM < 1:
            r = self._radius(self.prev, sharp) * (1 - kM) + r * kM
        nv, nu = self.TH.shape
        lat = np.abs(self.PH) / (math.pi / 2)                      # 0 equator .. 1 poles
        bins = np.clip((lat * (SPEC_N - 1)).astype(int), 0, SPEC_N - 1)
        band = self.spec[bins]
        # kick ring: rolls from the south pole to the north pole once per beat
        ring_phi = -math.pi / 2 + math.pi * (B % 1.0)
        ring = np.exp(-((self.PH - ring_phi) / .12) ** 2) * F["kick_env"]
        rr = self.FLOOR + (1 - self.FLOOR) * r
        rr = rr * (1 + .06 * self.bass) * (1 + .05 * band) * (1 - .05 * ring)
        rr = np.maximum(rr, self.FLOOR * .97)
        Rk = self.R * rr
        self.rmin = float(Rk.min())
        # pattern: rows twist into spirals, the whole shell turns with the beat clock
        rot = TAU * B / 64.0
        th = self.TH + self.twist * self.PH * 3 + rot
        tilt = .25 * math.sin(TAU * B / 128.0)
        x = Rk * np.cos(self.PH) * np.cos(th); y = Rk * np.cos(self.PH) * np.sin(th); z = Rk * np.sin(self.PH)
        y, z = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)
        # follow the inner world's centre (smoothly, so a world change glides the shell over)
        st = D.cur.stage or {}
        c = np.asarray(st.get("target", st.get("pos", (0, 0, 0))), float)
        if self.center is None:
            self.center = c.copy()
        self.center += (c - self.center) * (1 - math.exp(-dt / 1.5))
        co = np.stack([x + self.center[0], y + self.center[1], z + self.center[2]], -1).reshape(-1, 3)
        # glow: dim background lattice, every 8th meridian + 4th parallel brighter, kick ring, spectrum bands, sparkle
        jj, ii = np.meshgrid(np.arange(nv), np.arange(nu), indexing="ij")
        grid = .5 + .5 * ((ii % 8) == 0) + .35 * ((jj % 4) == 0)
        g = (.1 + .14 * self.Es) * grid + 1.6 * ring + .5 * band * (.4 + self.Es)
        spark = (self.sparkle > 1 - .03 * F["hat_env"]).reshape(nv, nu) * 1.2
        self.sparkle = self.rng.random(nu * nv) if F["hat_env"] > .7 else self.sparkle
        g = (g + spark).reshape(-1)
        col = D.pal.array((lat * .5 + now * .02 + .25).reshape(-1), now)
        rgba = np.concatenate([col, g[:, None]], 1)
        self.md.push(co, rgba)
        m = (0.0 if F["silence"] else 1.0) * (1 + 2.0 * D.flash) * (.55 + .45 * clamp(F["level"] * 1.6 + .25))
        self.ob.color = (1, 1, 1, m)

    def contain(self, cam):
        """Keep the camera inside the shell (well inside its smallest radius)."""
        if not self.on or self.center is None:
            return
        p = np.asarray(cam.location, float); d = p - self.center; n = float(np.linalg.norm(d))
        lim = .8 * self.rmin
        if n > lim:
            cam.location = tuple(self.center + d * (lim / n))
