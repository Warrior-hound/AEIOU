"""AEIOU 3D - PARTY PROPS: neon line-art props with real-time physics (falling, flying, spinning, bouncing,
colliding, crashing), driven by the music.

Executed inside aeiou3d.py's namespace after worlds_more.py (uses Geo, TubeLines, World3D, kick_on_beat ...).

Props (hand-built low-poly neon models, matching the show's wireframe look):
  cigarette, cigar, vape pen, liquor bottle, shot glass, hookah, joint, cannabis leaf, edible brownie,
  firework rocket, firecracker, nitrous canister (+ liquor bottles from a model pack, see external_models.py)
Each prop has three light zones: body, accent (labels, bands, liquid) and hot (embers, LEDs, nozzles).

Worlds:
  PARTY RAIN   props rain down, tumble, bounce on a neon floor that hops them on every kick, smash into each other
               (fast crashes throw sparks); builds lift everything into a tornado, the drop slams them out
  ZERO G       a weightless swarm: props drift, spin and ricochet; kicks breathe the swarm, the bass swirls it,
               builds crush it inward, the drop blows it apart
  FIREWORKS    rockets launch on the beat and burst into spark spheres, firecrackers bang on the snare,
               everything goes up at once on the drop
"""


# ============================================================================ prop table
# (the high-quality models live in prop_models.py)
PROP_TYPES = {
    "cigarette": (None, 1.6, .7, .05, .65), "cigar": (None, 1.5, .8, .1, .86),
    "vape": (None, 1.5, .65, .6, None), "bottle": (None, 1.3, 1.1, .45, None),
    "shot": (None, 1.6, .5, .3, None), "hookah": (None, 1.2, 1.2, .75, None),
    "joint": (None, 1.7, .7, .33, .72), "leaf": (None, 1.5, .8, .36, None),
    "edible": (None, 1.4, .6, .15, None), "rocket": (None, 1.5, .7, .9, -.62),
    "firecracker": (None, 1.6, .45, .0, .55), "canister": (None, 1.6, .45, .55, None),
    "balloon": (None, 1.6, .7, .7, None),
}


class PropPhysics:
    """Shared rigid-body helpers for prop sets (state: pos, vel, w, R, flash, radius, tip)."""

    def integrate_rot(self, dt):
        th = np.linalg.norm(self.w, axis=1) * dt
        k = self.w / (np.linalg.norm(self.w, axis=1, keepdims=True) + 1e-9)
        K = np.zeros((self.n, 3, 3))
        K[:, 0, 1], K[:, 0, 2], K[:, 1, 2] = -k[:, 2], k[:, 1], -k[:, 0]
        K[:, 1, 0], K[:, 2, 0], K[:, 2, 1] = k[:, 2], -k[:, 1], k[:, 0]
        I = np.eye(3)[None]
        dR = I + np.sin(th)[:, None, None] * K + (1 - np.cos(th))[:, None, None] * (K @ K)
        R = dR @ self.R
        x = R[:, :, 0]; x /= np.linalg.norm(x, axis=1, keepdims=True)                # Gram-Schmidt: stay a rotation
        y = R[:, :, 1] - (R[:, :, 1] * x).sum(1, keepdims=True) * x; y /= np.linalg.norm(y, axis=1, keepdims=True)
        self.R = np.stack([x, y, np.cross(x, y)], 2)

    def collide(self, rest=.75, on_crash=None):
        """Sphere-sphere collisions between all props: separate, bounce (restitution), add spin; fast hits = crashes."""
        d = self.pos[:, None, :] - self.pos[None, :, :]
        dist = np.linalg.norm(d, axis=2) + 1e-9
        rr = self.radius[:, None] + self.radius[None, :]
        ii, jj = np.where(np.triu(dist < rr, 1))
        for i, j in zip(ii, jj):
            nrm = d[i, j] / dist[i, j]
            over = rr[i, j] - dist[i, j]
            self.pos[i] += nrm * over * .5; self.pos[j] -= nrm * over * .5
            vn = np.dot(self.vel[i] - self.vel[j], nrm)
            if vn < 0:
                imp = -(1 + rest) * vn / 2
                self.vel[i] += imp * nrm; self.vel[j] -= imp * nrm
                spin = np.cross(nrm, self.vel[i] - self.vel[j]) * .6
                self.w[i] += spin; self.w[j] -= spin
                if -vn > 5:
                    self.flash[i] = self.flash[j] = 1.0
                    if on_crash:
                        on_crash((self.pos[i] + self.pos[j]) / 2, -vn, self.hue[i])

    def tips(self):
        out = []
        for i, t in enumerate(self.tip):
            if t is not None:
                out.append(self.R[i] @ (t - self.com[i]) + self.pos[i])
        return np.array(out)


_PM = os.path.join(HERE, "prop_models.py")       # high-quality solid models + object-based PropSet
exec(compile(open(_PM, encoding="utf-8").read(), _PM, "exec"))
_PP = os.path.join(HERE, "prop_physics.py")     # realistic rigid bodies, contacts, air, ropes, leaf flex
exec(compile(open(_PP, encoding="utf-8").read(), _PP, "exec"))
_PX = os.path.join(HERE, "external_models.py")   # downloaded model packs (liquor bottles)
exec(compile(open(_PX, encoding="utf-8").read(), _PX, "exec"))


def random_rotation():
    q = np.random.normal(0, 1, 4); q /= np.linalg.norm(q)
    a, b, c, d = q
    return np.array([[a * a + b * b - c * c - d * d, 2 * (b * c - a * d), 2 * (b * d + a * c)],
                     [2 * (b * c + a * d), a * a - b * b + c * c - d * d, 2 * (c * d - a * b)],
                     [2 * (b * d - a * c), 2 * (c * d + a * b), a * a - b * b - c * c + d * d]])


class Sparks:
    """Pool of spark streaks with gravity + drag (bursts, crashes, firework shells)."""

    def __init__(self, name, coll, K=360, gravity=9.0, drag=1.2):
        self.K = K; self.tl = TubeLines(name, coll, K, 2)
        self.p = np.zeros((K, 3)); self.v = np.zeros((K, 3)); self.life = np.zeros(K); self.l0 = np.ones(K)
        self.hue = np.zeros(K); self.i = 0; self.g = gravity; self.drag = drag

    def burst(self, at, n, speed, hue, life=1.2, sphere=True, up=0.0):
        for _ in range(n):
            d = np.random.normal(0, 1, 3); d /= np.linalg.norm(d)
            if not sphere:
                d[2] = abs(d[2])
            self.p[self.i] = at; self.v[self.i] = d * speed * (.6 + .4 * np.random.rand()) + np.array([0, 0, up])
            self.life[self.i] = self.l0[self.i] = life * (.7 + .6 * np.random.rand())
            self.hue[self.i] = hue + np.random.rand() * .08
            self.i = (self.i + 1) % self.K

    def step(self, dt):
        alive = self.life > 0
        self.v[alive, 2] -= self.g * dt
        self.v[alive] *= math.exp(-self.drag * dt)
        self.p[alive] += self.v[alive] * dt
        if getattr(self, "floor", None) is not None:          # sparks land on the floor: a small skid, then out
            hit = alive & (self.p[:, 2] < self.floor)
            self.p[hit, 2] = self.floor; self.v[hit, 2] *= -.25; self.v[hit, :2] *= .5; self.life[hit] *= .6
        self.life -= dt

    def push(self, D, now):
        k = np.clip(self.life / self.l0, 0, 1)
        tail = self.p - self.v * .045
        P = np.stack([tail, self.p], 1)
        col = D.pal.array(self.hue, now)
        g = (k ** 1.5) * 3.0
        self.tl.push(P, glow_rgba(np.repeat(col[:, None], 2, 1), np.repeat(g[:, None], 2, 1)), .025)


class Trails:
    """Glowing smoke / exhaust trails behind ember tips and rocket nozzles (rolling position history)."""

    def __init__(self, name, coll, K, N=22):
        self.K, self.N = K, N
        self.tl = TubeLines(name, coll, max(K, 1), N)
        self.h = None

    def push(self, D, now, pts, glow=1.0, hue=.08, rad=.03):
        if self.K == 0:
            return
        if self.h is None or len(pts) != self.K:
            self.h = np.repeat(np.asarray(pts)[:, None], self.N, 1)
        jump = np.linalg.norm(self.h[:, -1] - pts, axis=1) > 6
        self.h[jump] = pts[jump][:, None]
        self.h = np.roll(self.h, -1, 1); self.h[:, -1] = pts
        s = np.linspace(0, 1, self.N)[None, :]
        g = s ** 2 * glow
        col = D.pal.array((np.full((self.K, self.N), hue) + s * .1).ravel(), now).reshape(self.K, self.N, 3)
        self.tl.push(self.h, glow_rgba(col, np.broadcast_to(g, (self.K, self.N))), rad * (.3 + s))


def neon_floor(name, coll, n, step, z=0.0):
    v = [((i - n / 2) * step, (j - n / 2) * step, z) for j in range(n + 1) for i in range(n + 1)]
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    ob = wire_mesh_object(name, coll, v, f, .02)
    return MeshDriver(ob), np.array(v, float)


class PropWorld(World3D):
    """Shared clock / dt / drop detection for the prop worlds."""

    def tick_dt(self, now):
        dt = 0.0 if getattr(self, "_tp", None) is None else clamp(now - self._tp, 0, .1)
        self._tp = now
        return dt

    def dropped(self, D):
        if getattr(self, "_sd", None) != D.rig.drop_B:
            self._sd = D.rig.drop_B
            return D.B - D.rig.drop_B < 1
        return False


# Each scene has a small cast that belongs together, so a frame reads clearly instead of a pile of objects.
RAIN_CAST = ["shot", "shot", "cigarette", "cigar", "joint", "vape", "hookah", "edible", "leaf"]   # a night out (+ 3 bottles)
ZEROG_CAST = ["hookah", "joint", "cigarette", "vape", "leaf", "canister"]                          # smoke lounge (+ 2 bottles)


# ============================================================================ worlds
class PartyRain(PropWorld):
    """PARTY RAIN: props fall under real gravity, tumble, bounce and slide by material, knock into each other
    (off-centre hits spin them, hard glass hits spark), stand up, tip over and roll. Every kick bumps the dance floor
    and throws what rests on it; builds spin up a tornado (drag lifts the light things first, bottles last);
    the drop is a blast from the middle of the floor."""
    name = "PARTY RAIN"; flavors = {"psy": 1.0, "techno": 1.1, "peak": 1.5}; calm = .35
    HALF = 6.5

    def __init__(self):
        super().__init__()
        self.cast = bottle_cast(3) + RAIN_CAST
        self.ps = PropSet("AEIOU_rain_props", self.coll, self.cast, scale=1.35)
        self.sparks = Sparks("AEIOU_rain_sparks", self.coll, 160, gravity=40, drag=2.0); self.sparks.floor = 0.0
        self.body = Bodies(self.ps, self.coll, "AEIOU_rain")
        self.body.on_crash = lambda at, v, hue: self.sparks.burst(at, int(min(14, v / 5)), min(v * .12, 9), hue, life=.5)
        self.blast_k = float(np.median(self.body.m / self.body.area))
        emit = [i for i, k in enumerate(self.cast) if PROP_TYPES[k][4] is not None]
        self.trails = Trails("AEIOU_rain_smoke", self.coll, len(emit))
        self.fmd, self.fv = neon_floor("AEIOU_rain_floor", self.coll, 16, 1.0)
        self._build = 0.0
        for i in range(self.ps.n):
            self.respawn(i, z=random.uniform(3, 22))

    def respawn(self, i, z=None):
        ps = self.ps
        ps.pos[i] = (random.uniform(-4, 4), random.uniform(-4, 4), z if z is not None else random.uniform(14, 20))
        ps.vel[i] = (random.uniform(-3, 3), random.uniform(-3, 3), random.uniform(-10, 0))
        ps.R[i] = random_rotation(); ps.w[i] = np.random.normal(0, 3, 3)

    def wind(self, P, t):
        b = self._build
        if b <= 0:
            return np.zeros_like(P)
        x, y = P[:, 0], P[:, 1]
        r = np.hypot(x, y) + .5
        tang = np.stack([-y / r, x / r, np.zeros_like(x)], 1) * (b * 70 * np.minimum(1, r / 2.5))[:, None]
        inflow = -np.stack([x / r, y / r, np.zeros_like(x)], 1) * (b * 12)
        up = np.stack([np.zeros_like(x), np.zeros_like(x), b * 55 * np.exp(-r / 5)], 1)
        return tang + inflow + up

    def update(self, F, D, cam, now):
        dt = self.tick_dt(now); ps = self.ps; B = self.body
        self._build = F["build"] if F["state"] == "build" else 0.0
        if kick_on_beat(self, D, F):                          # the dance floor bumps: an impulse at each contact point
            for i in np.where(B.contact > 0)[0]:
                lp = B.lowest_point(i)
                J = np.array([random.uniform(-.15, .15), random.uniform(-.15, .15), 1.0]) * B.m[i] * (10 + 12 * F["energy"])
                B.impulse(i, J, lp)
        if self.dropped(D):
            B.blast(np.array([0, 0, .3]), 38 * self.blast_k, radius=8)
            self.sparks.burst(np.array([0, 0, .5]), 60, 14, .1, life=1.2)
        T = B.step(dt, wind=self.wind, floor=0.0, walls=self.HALF)
        B.soft(T, D, F, now, floor=0.0, wind=self.wind)
        for i in np.where(B.rest > 3.0)[0]:                    # settled props get picked up and dropped again
            if random.random() < dt * .35:
                self.respawn(i); B.rest[i] = 0
        self.sparks.step(T)
        ps.push(D, F, now); self.sparks.push(D, now)
        self.trails.push(D, now, ps.tips(), glow=.9 + F["hat_env"], hue=.05)
        d = np.hypot(self.fv[:, 0], self.fv[:, 1])
        tile = ((np.floor(self.fv[:, 0] / 2) + np.floor(self.fv[:, 1] / 2) + math.floor(D.B)) % 2 == 0)
        self.fmd.push(self.fv, glow_rgba(D.pal.array(d / 30 + .6, now), .1 + .7 * F["kick_env"] * tile + .4 * np.exp(-((d - (D.B % 1) * 14) / 1.2) ** 2) * F["kick_env"]))
        self.stage = dict(kind="orbit", target=(0, 0, 3.0), dist=19, el=(.3, .18), lens=28, roll=.25)


class ZeroG(PropWorld):
    """ZERO G: weightless props inside an invisible glass sphere: momentum is conserved, collisions exchange it,
    long objects tumble (gyroscopic motion), the hookah hose floats and waves. Kicks are pressure
    pulses (light things move more), the bass drives a slow air swirl, builds shrink the sphere, drops are a blast."""
    name = "ZERO G"; flavors = {"psy": 1.3, "techno": .8, "peak": 1.2}; calm = .55
    SHELL = 5.5

    def __init__(self):
        super().__init__()
        self.cast = bottle_cast(2) + ZEROG_CAST
        self.ps = PropSet("AEIOU_zerog_props", self.coll, self.cast, scale=1.4)
        self.sparks = Sparks("AEIOU_zerog_sparks", self.coll, 160, gravity=0.0, drag=1.5)
        self.body = Bodies(self.ps, self.coll, "AEIOU_zerog")
        self.body.on_crash = lambda at, v, hue: self.sparks.burst(at, int(min(12, v / 4)), min(v * .12, 8), hue, life=.5)
        self.k = float(np.median(self.body.m / self.body.area))
        emit = [i for i, k in enumerate(self.cast) if PROP_TYPES[k][4] is not None]
        self.trails = Trails("AEIOU_zerog_smoke", self.coll, len(emit), N=28)
        ps = self.ps
        for i in range(ps.n):
            d = np.random.normal(0, 1, 3); d /= np.linalg.norm(d)
            ps.pos[i] = d * random.uniform(1.5, 3.5); ps.vel[i] = np.random.normal(0, 1.5, 3); ps.w[i] = np.random.normal(0, 1.2, 3)
        self._swirl = 0.0

    def wind(self, P, t):
        s = self._swirl
        return np.stack([-P[:, 1], P[:, 0], .3 * np.sin(P[:, 0] + t)], 1) * s

    def update(self, F, D, cam, now):
        dt = self.tick_dt(now); ps = self.ps; B = self.body
        build = F["build"] if F["state"] == "build" else 0.0
        self._swirl = .6 + 2.5 * F["bass"]
        if kick_on_beat(self, D, F):                          # pressure pulse from the centre
            for i in range(ps.n):
                d = ps.pos[i] / (np.linalg.norm(ps.pos[i]) + 1e-6)
                B.impulse(i, d * self.k * B.area[i] * (2 + 3 * F["energy"]))
        if F["snare_env"] > .8 and D.B - getattr(self, "_ls", -9) > 1:
            self._ls = D.B
            i = random.randrange(ps.n); A, Bp, r = B.world_caps(i)[0]
            side = np.random.normal(0, 1, 3)
            B.impulse(i, side / np.linalg.norm(side) * B.m[i] * 6, A)   # a flick on one end: real spin
            ps.flash[i] = 1
        if self.dropped(D):
            B.blast(np.zeros(3), 30 * self.k, radius=6)
            self.sparks.burst(np.zeros(3), 70, 12, .5, life=1.3)
        shell = self.SHELL * (1 - .45 * build)
        T = B.step(dt, g=0.0, wind=self.wind, sphere=shell)
        B.soft(T, D, F, now, g=0.0, sphere=shell, wind=self.wind)
        self.sparks.step(T)
        ps.push(D, F, now); self.sparks.push(D, now)
        self.trails.push(D, now, ps.tips(), glow=.8 + F["hat_env"], hue=.55)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=19, el=(.25, .45), lens=28, roll=.4)


class Fireworks(PropWorld):
    """FIREWORKS: rockets fly on THRUST from random points in every direction; their fins turn them into the airflow
    (weathercock stability), gravity bends the sideways ones into real arcs, canted motors corkscrew; each bursts
    into a spark shell when its fuse ends. Firecrackers explode on the snare (a real blast that throws them and
    their neighbours); the drop fires a volley."""
    name = "FIREWORKS"; flavors = {"psy": 1.0, "techno": .7, "peak": 1.6}; calm = .4
    NR, NF, NB = 6, 3, 0
    MAX_FLYING = 3
    THRUST = 150.0

    def __init__(self):
        super().__init__()
        kinds = ["rocket"] * self.NR + ["firecracker"] * self.NF + ["balloon"] * self.NB
        self.ps = PropSet("AEIOU_fw_props", self.coll, kinds, scale=1.3)
        self.sparks = Sparks("AEIOU_fw_sparks", self.coll, 300, gravity=12.0, drag=1.2); self.sparks.floor = 0.0
        self.body = Bodies(self.ps, self.coll, "AEIOU_fw")
        self.k = float(np.median(self.body.m / self.body.area))
        self.trails = Trails("AEIOU_fw_exhaust", self.coll, self.NR + self.NF, N=26)
        self.fmd, self.fv = neon_floor("AEIOU_fw_roof", self.coll, 14, 1.0)
        ps = self.ps; B = self.body
        self.PARK = np.array([0, 0, -500.0]); self.CENTER = np.array([0, 0, 8.0])
        self.fuse = np.zeros(self.NR); self.spin = np.zeros(self.NR); self.cant = np.zeros(self.NR)
        for i, k in enumerate(kinds):
            if k == "rocket":
                ps.pos[i] = self.PARK; B.active[i] = False
            elif k == "balloon":
                ps.pos[i] = (random.uniform(-6, 6), random.uniform(-3, 3), random.uniform(2, 16)); ps.R[i] = np.eye(3)
            else:
                ps.pos[i] = ((i - self.NR - 1) * 3.0, 1.5, 1.0); ps.R[i] = rotm("x", math.pi / 2)

    def launch(self, i, F):
        ps = self.ps; B = self.body
        u = np.random.normal(0, 1, 3); u /= np.linalg.norm(u)
        start = self.CENTER + u * np.array([16, 12, 9]) * random.uniform(.8, 1.1)
        start[2] = max(start[2], .8)
        target = self.CENTER + np.random.normal(0, 1, 3) * np.array([6, 4, 5])
        d = target - start; d /= np.linalg.norm(d)
        d += np.random.normal(0, .15, 3); d[2] += .25; d /= np.linalg.norm(d)        # aim a little high: gravity
        x = np.cross([0, 0, 1.0], d) if abs(d[2]) < .95 else np.cross([1.0, 0, 0], d); x /= np.linalg.norm(x)
        ps.R[i] = np.stack([x, np.cross(d, x), d], 1)
        ps.pos[i] = start; ps.vel[i] = d * random.uniform(18, 26); ps.w[i] = 0
        self.fuse[i] = random.uniform(1.0, 1.7)
        self.cant[i] = random.choice([0, 0, 0, .3])                               # 1 in 4 motors are canted
        self.spin[i] = random.uniform(10, 16) if self.cant[i] else random.uniform(-3, 3)
        B.active[i] = True

    def burst(self, i, F, big=False):
        ps = self.ps
        self.sparks.burst(ps.pos[i].copy(), 60 if big else (45 if F["energy"] > .6 else 32), (11 if big else 8) + 3 * F["energy"],
                          random.random(), life=2.0)
        ps.pos[i] = self.PARK; ps.vel[i] = 0; ps.w[i] = 0; self.body.active[i] = False

    def forces(self, h):
        """Rocket motor + fins, per sub-step (accelerations)."""
        ps = self.ps; fa = np.zeros((ps.n, 3)); ta = np.zeros((ps.n, 3))
        for i in range(self.NR):
            if not self.body.active[i]:
                continue
            R = ps.R[i]; ax = R[:, 2]
            thrust_dir = ax + self.cant[i] * R[:, 0]; thrust_dir /= np.linalg.norm(thrust_dir)
            fa[i] = thrust_dir * self.THRUST
            v = ps.vel[i]; sp = np.linalg.norm(v)
            if sp > 1e-3:
                ta[i] += np.cross(ax, v / sp) * 6.0 * sp                         # fins: turn into the airflow
            w = ps.w[i]; wa = (w @ ax) * ax
            ta[i] += (self.spin[i] * ax - wa) * 6.0 - (w - wa) * 4.0               # axial spin, damped wobble
        return fa, ta

    def update(self, F, D, cam, now):
        dt = self.tick_dt(now); ps = self.ps; B = self.body
        kick = kick_on_beat(self, D, F)
        downbeat = beat_edge(self, D, "_db") and math.floor(D.B) % 4 == 0
        n_go = (2 if F["energy"] > .7 else 1) if kick else (1 if downbeat else 0)
        for _ in range(n_go):
            wait = [i for i in range(self.NR) if not B.active[i]]
            if wait and sum(B.active[:self.NR]) < self.MAX_FLYING:
                self.launch(random.choice(wait), F)
        if self.dropped(D):
            for i in range(self.NR):
                if B.active[i]:
                    self.burst(i, F, big=True)
            for i in range(self.MAX_FLYING):
                self.launch(i, F)
            B.blast(np.array([0, 1.5, 0]), 30 * self.k, radius=6)
        if F["snare_env"] > .8 and D.B - getattr(self, "_ls", -9) > 1:      # a firecracker goes off
            self._ls = D.B
            i = self.NR + random.randrange(self.NF)
            at = ps.pos[i].copy()
            self.sparks.burst(at, 22, 7, .02, life=.5, sphere=False)
            for j in range(self.NR, ps.n):
                d = ps.pos[j] - at; L = np.linalg.norm(d) + .3
                if L < 6:
                    J = (d / L + np.array([0, 0, .8])) * self.k * B.area[j] * 25 / (1 + L * L)
                    B.impulse(j, J, ps.pos[j] + np.random.normal(0, .3, 3) * B.rad[j])
            ps.flash[i] = 1
        T = B.step(dt, floor=0.0, forces=self.forces)
        self.fuse -= T
        for i in range(self.NR):
            if B.active[i] and (self.fuse[i] <= 0 or B.contact[i] > 0 or np.linalg.norm(ps.pos[i] - self.CENTER) > 40):
                self.burst(i, F)
        for i in range(self.NR + self.NF, ps.n):              # balloons pop at the ceiling, new ones are let go below
            if ps.pos[i, 2] > 24:
                self.sparks.burst(ps.pos[i].copy(), 18, 4, ps.hue[i], life=.6)
                ps.pos[i] = (random.uniform(-6, 6), random.uniform(-3, 3), 3.5); ps.vel[i] = 0; ps.w[i] = 0; ps.R[i] = np.eye(3)
        B.soft(T, D, F, now, floor=0.0)
        self.sparks.step(T)
        boost = np.ones(ps.n); boost[:self.NR] = np.where(B.active[:self.NR], 2.0, 0.0)
        ps.push(D, F, now, extra_glow=boost); self.sparks.push(D, now)
        self.trails.push(D, now, ps.tips(), glow=1.6, hue=.08, rad=.05)
        d = np.hypot(self.fv[:, 0], self.fv[:, 1])
        self.fmd.push(self.fv, glow_rgba(D.pal.array(d / 30 + .6, now), .08 + .3 * F["kick_env"] * np.exp(-((d - (D.B % 1) * 12) / 1.0) ** 2)))
        self.stage = dict(kind="orbit", target=(0, 0, 7), dist=30, el=(.1, .1), lens=24, roll=.15)


class PropSubset:
    """Collide only some props of a PropSet (fireworks: ground props only)."""

    def __init__(self, ps, idx):
        self.ps, self.idx = ps, idx

    def collide(self):
        ps, idx = self.ps, self.idx
        if len(idx) < 2:
            return
        p = ps.pos[idx]
        d = p[:, None] - p[None]
        dist = np.linalg.norm(d, axis=2) + 1e-9
        rr = ps.radius[idx][:, None] + ps.radius[idx][None]
        for a, b in zip(*np.where(np.triu(dist < rr, 1))):
            i, j = idx[a], idx[b]
            nrm = d[a, b] / dist[a, b]; over = rr[a, b] - dist[a, b]
            ps.pos[i] += nrm * over * .5; ps.pos[j] -= nrm * over * .5
            vn = np.dot(ps.vel[i] - ps.vel[j], nrm)
            if vn < 0:
                imp = -1.7 * vn / 2
                ps.vel[i] += imp * nrm; ps.vel[j] -= imp * nrm


PROP_WORLDS = [PartyRain, ZeroG, Fireworks]
