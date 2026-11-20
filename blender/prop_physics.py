"""AEIOU 3D - REALISTIC PROP PHYSICS (executed in aeiou3d.py's namespace by props.py, after prop_models.py).

Units: 1 unit = 10 cm, gravity 98 u/s^2 (real), time runs at TIME_SCALE (slightly slowed, cinematic).

Rigid bodies
  * collision shape = a few capsules / spheres per prop that follow its real form (a bottle: heavy body + thin
    neck + a flat base ring so it can stand, tip over and roll; a hookah: vase, stem, tray, bowl ...)
  * mass, centre of mass and full inertia tensor from those shapes and a density per material
  * integration of linear + angular motion with the gyroscopic term (long objects tumble like real ones)
  * contacts (floor, walls, container sphere, prop-prop) solved with impulses at the CONTACT POINT:
    restitution and Coulomb friction per material, so off-centre hits spin, things slide, roll and settle
  * air: quadratic drag against the local wind; the leaf is a flat plate (strong drag along its normal, a centre
    of pressure ahead of its centre) so it flutters and glides; helium balloons have buoyancy;
    rockets: thrust along the body + fin stability torque that turns them into the airflow
Soft parts
  * hookah hose and balloon strings are Verlet ropes (distance + bending constraints, gravity, drag, floor)
  * the leaf mesh bends with the air load on it and flutters (travelling waves along the leaflets)
"""

G = 98.0
TIME_SCALE = .75

# model-unit capsules (a, b, radius, density multiplier); a == b is a sphere
def _ring(n, rad, z, r, dm=1.0, ph=0.0):
    return [((rad * math.cos(ph + k / n * TAU), rad * math.sin(ph + k / n * TAU), z),) * 2 + (r, dm) for k in range(n)]


PHYS = {
    "cigarette": dict(caps=[((0, 0, -.55), (0, 0, .545), .07, 1)], dens=.35, e=.3, mu=.5, drag=.02),
    "cigar": dict(caps=[((0, 0, -.74), (0, 0, .74), .165, 1)], dens=.5, e=.3, mu=.5, drag=.008),
    "vape": dict(caps=[((0, 0, -.4), (0, 0, .5), .085, 1)], dens=1.2, e=.4, mu=.35, drag=.004),
    "bottle": dict(caps=[((0, 0, -.64), (0, 0, -.1), .46, 1.4), ((0, 0, .4), (0, 0, 1.08), .145, .6)] + _ring(3, .33, -1.0, .1, 1.4),
                   dens=1.0, e=.4, mu=.3, drag=.0012),
    "shot": dict(caps=[((0, 0, -.1), (0, 0, .12), .25, 1)] + _ring(3, .16, -.25, .08), dens=1.4, e=.4, mu=.3, drag=.003),
    "hookah": dict(caps=[((0, 0, -.9), (0, 0, -.78), .55, 1.3), ((0, 0, -.3), (0, 0, .55), .09, 1), ((0, 0, .7), (0, 0, .95), .19, 1)]
                   + _ring(3, .38, -1.14, .11, 1.3) + _ring(4, .36, .6, .06), dens=1.0, e=.35, mu=.4, drag=.0015),
    "joint": dict(caps=[((0, 0, -.66), (0, 0, .62), .1, 1)], dens=.3, e=.25, mu=.55, drag=.02),
    "leaf": dict(caps=[((0, .55, 0),) * 2 + (.2, 1), ((.4, .42, 0),) * 2 + (.14, 1), ((-.4, .42, 0),) * 2 + (.14, 1),
                       ((0, .15, 0),) * 2 + (.12, 1), ((0, -.25, 0),) * 2 + (.05, 1)], dens=.06, e=.05, mu=.8, plate=True),
    "edible": dict(caps=[((-.32, -.3, 0), (.32, -.3, 0), .15, 1), ((-.32, .3, 0), (.32, .3, 0), .15, 1)], dens=.7, e=.15, mu=.7, drag=.004),
    "rocket": dict(caps=[((0, 0, -.48), (0, 0, .66), .12, 1), ((.15, 0, -1.5), (.15, 0, -.35), .025, 1.5)], dens=.5, e=.3, mu=.4, drag=.006),
    "firecracker": dict(caps=[((0, 0, -.27), (0, 0, .27), .09, 1)], dens=.6, e=.3, mu=.5, drag=.008),
    "canister": dict(caps=[((0, 0, -.32), (0, 0, .4), .13, 1)], dens=2.5, e=.5, mu=.3, drag=.0008),
    "balloon": dict(caps=[((0, 0, -.15), (0, 0, .17), .45, 1)], dens=.015, e=.75, mu=.6, drag=.45, buoy=1.3),
}
FLOOR_E, FLOOR_MU = .6, .55


def _cross(a, b):
    a0, a1, a2 = a; b0, b1, b2 = b
    return np.array((a1 * b2 - a2 * b1, a2 * b0 - a0 * b2, a0 * b1 - a1 * b0))


def seg_closest(p1, q1, p2, q2):
    """Closest points between segments p1q1 and p2q2 (Ericson, Real-Time Collision Detection 5.1.9)."""
    d1 = q1 - p1; d2 = q2 - p2; r = p1 - p2
    a = d1 @ d1; e = d2 @ d2; f = d2 @ r
    if a <= 1e-12 and e <= 1e-12:
        return p1, p2
    if a <= 1e-12:
        s = 0.0; t = clamp(f / e)
    else:
        c = d1 @ r
        if e <= 1e-12:
            t = 0.0; s = clamp(-c / a)
        else:
            b = d1 @ d2; den = a * e - b * b
            s = clamp((b * f - c * e) / den) if den > 1e-12 else 0.0
            t = (b * s + f) / e
            if t < 0:
                t = 0.0; s = clamp(-c / a)
            elif t > 1:
                t = 1.0; s = clamp((b - c) / a)
    return p1 + d1 * s, p2 + d2 * t


class Rope:
    """Verlet rope: distance + bending constraints, gravity, air drag, floor / container collisions.
    Node 0 (and the direction to node 1) is pinned to a point on a rigid body."""

    def __init__(self, name, coll, n, length, radius, rgba, stiff=.5):
        self.n, self.seg, self.r, self.rgba, self.stiff = n, length / (n - 1), radius, rgba, stiff
        self.x = np.zeros((n, 3)); self.p = np.zeros((n, 3))
        self.tl = TubeLines(name, coll, 1, n, sides=10)
        me = self.tl.ob.data
        me.materials[0] = solid_neon_material()
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        self.ready = False

    def reset(self, A, d):
        k = np.arange(self.n)[:, None]
        self.x = A + d * self.seg * k; self.p = self.x.copy(); self.ready = True

    def step(self, dt, A, d, g, floor=None, sphere=None, drag=1.5):
        if not self.ready or np.linalg.norm(self.x[0] - A) > 5:
            self.reset(A, d)
        v = (self.x - self.p) * math.exp(-drag * dt)
        self.p = self.x.copy()
        self.x = self.x + v + np.array([0, 0, -g]) * dt * dt
        for _ in range(14):
            self.x[0] = A; self.x[1] = A + d * self.seg
            dl = self.x[1:] - self.x[:-1]
            L = np.linalg.norm(dl, axis=1, keepdims=True) + 1e-9
            c = (L - self.seg) / L * .5 * dl
            self.x[:-1] += c; self.x[1:] -= c
            d2 = self.x[2:] - self.x[:-2]
            L2 = np.linalg.norm(d2, axis=1, keepdims=True) + 1e-9
            c2 = np.minimum(L2 - 2 * self.seg * .96, 0) / L2 * .5 * d2 * self.stiff       # resist folding (bending)
            self.x[:-2] += c2; self.x[2:] -= c2
            if floor is not None:
                self.x[:, 2] = np.maximum(self.x[:, 2], floor + self.r)
            if sphere is not None:
                rr = np.linalg.norm(self.x, axis=1, keepdims=True)
                self.x = np.where(rr > sphere, self.x / rr * sphere, self.x)
        self.x[0] = A; self.x[1] = A + d * self.seg
        if np.linalg.norm(np.diff(self.x, axis=0), axis=1).sum() > 1.6 * self.seg * (self.n - 1):
            self.reset(A, d)                                   # torn by a teleport (respawn): hang it again

    def draw(self, col, g):
        rgba = np.array([[*(np.array(self.rgba[:3]) * col), g * self.rgba[3]]] * self.n)
        self.tl.push(self.x[None], rgba[None], self.r)


class Bodies:
    """Rigid-body dynamics for a PropSet (state shared with it: pos = centre of mass, vel, w (world), R)."""

    def __init__(self, ps, coll, name):
        self.ps = ps; n = ps.n
        self.active = np.ones(n, bool)
        self.caps, self.m, self.Ib, self.Ibi, self.rad, self.e, self.mu, self.drag, self.buoy, self.plate = [], [], [], [], [], [], [], [], [], []
        self.area = np.zeros(n); self.contact = np.zeros(n); self.rest = np.zeros(n)
        ps.com = np.zeros((n, 3))
        for i, k in enumerate(ps.kinds):
            P = PHYS[k]; sc = PROP_TYPES[k][1] * ps.scale
            caps = [(np.array(a, float) * sc, np.array(b, float) * sc, r * sc, dm) for a, b, r, dm in P["caps"]]
            ms, cs = [], []
            for a, b, r, dm in caps:
                L = np.linalg.norm(b - a)
                ms.append(P["dens"] * dm * (math.pi * r * r * L + 4 / 3 * math.pi * r ** 3)); cs.append((a + b) / 2)
            M = sum(ms); com = sum(m_ * c_ for m_, c_ in zip(ms, cs)) / M
            I = np.zeros((3, 3))
            for (a, b, r, dm), m_, c_ in zip(caps, ms, cs):
                L = np.linalg.norm(b - a); Lc = L + 1.5 * r
                if L > 1e-6:
                    u = (b - a) / L
                    Ia, It = .5 * m_ * r * r, m_ * (3 * r * r + Lc * Lc) / 12
                    Il = It * np.eye(3) + (Ia - It) * np.outer(u, u)
                else:
                    Il = .4 * m_ * r * r * np.eye(3)
                dv = c_ - com
                I += Il + m_ * (dv @ dv * np.eye(3) - np.outer(dv, dv))                 # parallel axis
            ps.com[i] = com
            self.caps.append([(a - com, b - com, r) for a, b, r, _ in caps])
            self.m.append(M); self.Ib.append(I); self.Ibi.append(np.linalg.inv(I))
            self.rad.append(max(max(np.linalg.norm(a - com), np.linalg.norm(b - com)) + r for a, b, r, _ in caps))
            self.e.append(P["e"]); self.mu.append(P["mu"]); self.drag.append(P.get("drag", .01))
            self.buoy.append(P.get("buoy", 0.0)); self.plate.append(P.get("plate", False))
            self.area[i] = sum(2 * r * (np.linalg.norm(b - a) + 2 * r) for a, b, r, _ in caps)
        self.m = np.array(self.m); self.im = 1 / self.m; self.rad = np.array(self.rad)
        self.Ib_a = np.array(self.Ib); self.Ibi_a = np.array(self.Ibi); self._Iwi = None
        self.e = np.array(self.e); self.mu = np.array(self.mu); self.drag = np.array(self.drag); self.buoy = np.array(self.buoy)
        self.on_crash = None
        # soft parts
        self.ropes = []        # (body index, Rope, local anchor (rel. com), local direction)
        self.leaves = []       # (body index, base verts, mesh)
        for i, k in enumerate(ps.kinds):
            sc = PROP_TYPES[k][1] * ps.scale
            if k == "hookah":
                rp = Rope(f"{name}_hose_{i}", coll, 26, 1.75 * sc, .036 * sc, ACCENT, stiff=.6)
                self.ropes.append((i, rp, np.array([.07, 0, .25]) * sc - ps.com[i], np.array([1.0, 0, -.15]) / np.linalg.norm([1, 0, -.15])))
            if k == "balloon":
                rp = Rope(f"{name}_string_{i}", coll, 16, .9 * sc, .009 * sc, (1, 1, 1, .9), stiff=.05)
                self.ropes.append((i, rp, np.array([0, 0, -.72]) * sc - ps.com[i], np.array([0, 0, -1.0])))
            if k == "leaf":
                ob = ps.obs[i]; ob.data = ob.data.copy()
                base = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get("co", base)
                self.leaves.append((i, base.reshape(-1, 3), ob.data, sc))
        self.mouth = {}
        for i, rp, _, _ in self.ropes:
            if ps.kinds[i] == "hookah":
                mp = Mesh3(); sc = PROP_TYPES["hookah"][1] * ps.scale
                lathe(mp, [(0, 0, 's'), (.05, 0, 's'), (.045, .14), (.025, .26, 's'), (0, .27, 's')], GOLD, n=24)
                me = _to_bmesh_data(f"{name}_mouth_{i}", mp, sc)
                ob = bpy.data.objects.new(f"{name}_mouth_{i}", me); coll.objects.link(ob); ob["aeiou_own"] = 1
                self.mouth[i] = ob
        self.t = 0.0

    # ---------------------------------------------------------------- helpers
    def refresh(self):
        """Per sub-step caches: world inverse inertia for every body (one einsum)."""
        R = self.ps.R
        self._Iwi = R @ self.Ibi_a @ R.transpose(0, 2, 1)

    def Iwi(self, i):
        if getattr(self, "_Iwi", None) is None:
            self.refresh()
        return self._Iwi[i]

    def world_caps(self, i):
        R = self.ps.R[i]; p = self.ps.pos[i]
        return [(R @ a + p, R @ b + p, r) for a, b, r in self.caps[i]]

    def impulse(self, i, J, point=None):
        ps = self.ps
        ps.vel[i] += J * self.im[i]
        if point is not None:
            ps.w[i] += self.Iwi(i) @ _cross(point - ps.pos[i], J)

    def lowest_point(self, i):
        best = None
        for A, B, r in self.world_caps(i):
            for P in (A, B):
                q = P - np.array([0, 0, r])
                if best is None or q[2] < best[2]:
                    best = q
        return best

    # ---------------------------------------------------------------- contact solver
    def _resolve(self, i, j, pt, n, pen, e, mu):
        ps = self.ps
        ri = pt - ps.pos[i]; Ii = self.Iwi(i)
        vi = ps.vel[i] + _cross(ps.w[i], ri)
        if j >= 0:
            rj = pt - ps.pos[j]; Ij = self.Iwi(j); vj = ps.vel[j] + _cross(ps.w[j], rj); imj = self.im[j]
        else:
            rj = None; vj = np.zeros(3); imj = 0.0
        imi = self.im[i]
        corr = max(pen - .005, 0) * .5 / (imi + imj)
        ps.pos[i] += n * corr * imi
        if j >= 0:
            ps.pos[j] -= n * corr * imj
        vr = vi - vj; vn = vr @ n
        if vn >= 0:
            return 0.0
        ee = e if -vn > 3.0 else 0.0                        # slow contacts don't bounce (resting stability)
        k = imi + n @ _cross(Ii @ _cross(ri, n), ri)
        if j >= 0:
            k += imj + n @ _cross(Ij @ _cross(rj, n), rj)
        jn = -(1 + ee) * vn / k
        Jn = n * jn
        ps.vel[i] += Jn * imi; ps.w[i] += Ii @ _cross(ri, Jn)
        if j >= 0:
            ps.vel[j] -= Jn * imj; ps.w[j] -= Ij @ _cross(rj, Jn)
        # Coulomb friction
        vi = ps.vel[i] + _cross(ps.w[i], ri)
        vj = (ps.vel[j] + _cross(ps.w[j], rj)) if j >= 0 else np.zeros(3)
        vr = vi - vj; vt = vr - (vr @ n) * n; vtl = np.linalg.norm(vt)
        if vtl > 1e-6:
            t = vt / vtl
            kt = imi + t @ _cross(Ii @ _cross(ri, t), ri)
            if j >= 0:
                kt += imj + t @ _cross(Ij @ _cross(rj, t), rj)
            jt = min(vtl / kt, mu * jn)
            Jt = -t * jt
            ps.vel[i] += Jt * imi; ps.w[i] += Ii @ _cross(ri, Jt)
            if j >= 0:
                ps.vel[j] -= Jt * imj; ps.w[j] -= Ij @ _cross(rj, Jt)
        return -vn

    def _contacts(self, floor, walls, sphere):
        ps = self.ps; act = np.where(self.active)[0]
        self.contact *= 0
        WC = {i: self.world_caps(i) for i in act}
        for i in act:
            wc = WC[i]
            for A, B, r in wc:
                for P in (A, B):
                    if floor is not None and P[2] - r < floor:
                        self.contact[i] = 1
                        self._resolve(i, -1, np.array([P[0], P[1], floor]), np.array([0, 0, 1.0]), floor + r - P[2],
                                      math.sqrt(self.e[i] * FLOOR_E), math.sqrt(self.mu[i] * FLOOR_MU))
                    if walls is not None:
                        for ax in (0, 1):
                            for sg in (-1, 1):
                                d = sg * P[ax] + r - walls
                                if d > 0:
                                    nrm = np.zeros(3); nrm[ax] = -sg; q = P.copy(); q[ax] = sg * walls
                                    self._resolve(i, -1, q, nrm, d, .5 * self.e[i], .3)
                    if sphere is not None:
                        L = np.linalg.norm(P)
                        if L + r > sphere and L > 1e-6:
                            u = P / L
                            self._resolve(i, -1, u * sphere, -u, L + r - sphere, .8 * self.e[i] + .1, .2)
        # prop-prop: broadphase on bounding spheres, narrowphase capsule-capsule
        if len(act) < 2:
            return
        P = ps.pos[act]
        D = np.linalg.norm(P[:, None] - P[None], axis=2)
        RR = self.rad[act][:, None] + self.rad[act][None]
        for a, b in zip(*np.where(np.triu(D < RR, 1))):
            i, j = act[a], act[b]
            ci, cj = WC[i], WC[j]
            for A1, B1, r1 in ci:
                for A2, B2, r2 in cj:
                    p, q = seg_closest(A1, B1, A2, B2)
                    d = p - q; dist = np.linalg.norm(d)
                    if dist < r1 + r2 and dist > 1e-9:
                        nrm = d / dist
                        v = self._resolve(i, j, q + nrm * r2, nrm, r1 + r2 - dist, math.sqrt(self.e[i] * self.e[j]),
                                          math.sqrt(self.mu[i] * self.mu[j]))
                        if v > 25 and self.on_crash:
                            ps.flash[i] = ps.flash[j] = 1.0
                            self.on_crash(q + nrm * r2, v, ps.hue[i])

    # ---------------------------------------------------------------- step
    def step(self, dt, g=G, wind=None, floor=None, walls=None, sphere=None, forces=None, hz=180):
        ps = self.ps
        T = dt * TIME_SCALE
        n_sub = max(1, int(math.ceil(T * hz))); h = T / n_sub
        act = self.active
        for _ in range(n_sub):
            self.t += h
            self.refresh()
            W = wind(ps.pos, self.t) if wind else np.zeros_like(ps.pos)
            vr = ps.vel - W
            sp = np.linalg.norm(vr, axis=1, keepdims=True)
            acc = np.zeros_like(ps.pos)
            acc[:, 2] -= g * (1 - self.buoy)
            acc -= self.drag[:, None] * sp * vr
            for i in np.where(act)[0]:
                if self.plate[i]:                        # flat plate: leaf aerodynamics
                    nrm = ps.R[i][:, 2]; vn = vr[i] @ nrm
                    F = -.7 * vn * abs(vn) * nrm - .02 * sp[i, 0] * vr[i]
                    acc[i] += F
                    vt = vr[i] - vn * nrm
                    vtl = np.linalg.norm(vt)
                    if vtl > 1e-6:                           # centre of pressure ahead of the centre: flutter / glide
                        cp = vt / vtl * .25 * self.rad[i]
                        ps.w[i] += self.Iwi(i) @ _cross(cp, F * self.m[i]) * h
                    ps.w[i] *= math.exp(-2.5 * h)
            if forces:
                fa, ta = forces(h)
                acc += fa; ps.w += ta * h
            acc[~act] = 0
            ps.vel += acc * h
            ps.w *= math.exp(-.08 * h)
            ps.w[self.contact > 0] *= math.exp(-1.2 * h)          # rolling resistance while touching the floor
            ps.vel[~act] = 0; ps.w[~act] = 0
            sp = np.linalg.norm(ps.vel, axis=1, keepdims=True)  # safety limits (never reached in normal play)
            ps.vel *= np.minimum(1.0, 400.0 / (sp + 1e-9))
            ps.pos += ps.vel * h
            # rotation: carry the ANGULAR MOMENTUM through the step (L = I_world w), then w = I_world'^-1 L.
            # Torque-free tumbling and precession of long objects come out of this exactly, and it cannot blow up.
            R = ps.R
            Lw = (R @ self.Ib_a @ R.transpose(0, 2, 1) @ ps.w[:, :, None])[:, :, 0]
            ps.integrate_rot(h)
            self.refresh()
            ps.w = (self._Iwi @ Lw[:, :, None])[:, :, 0]
            wl = np.linalg.norm(ps.w, axis=1, keepdims=True)
            ps.w *= np.minimum(1.0, 60.0 / (wl + 1e-9))
            self._contacts(floor, walls, sphere)
        speed = np.linalg.norm(ps.vel, axis=1) + np.linalg.norm(ps.w, axis=1) * .3
        self.rest = np.where((speed < 1.5) & (self.contact > 0), self.rest + dt, 0)
        return T

    # ---------------------------------------------------------------- soft parts + drawing
    def soft(self, T, D, F, now, g=G, floor=None, sphere=None, wind=None):
        ps = self.ps
        for i, rp, la, ld in self.ropes:
            R = ps.R[i]; A = R @ la + ps.pos[i]; d = R @ ld
            if not self.active[i]:
                rp.ready = False; continue
            for _ in range(2):
                rp.step(T / 2, A, d, g * (1 - .0), floor, sphere)
            c = np.array(D.pal(ps.hue[i] + .2, now))
            rp.draw(c, (.6 + .5 * F["energy"]) * getattr(D, "master", 1.0))
            if i in self.mouth:
                ob = self.mouth[i]; tip = rp.x[-1]; z = rp.x[-1] - rp.x[-3]; z /= np.linalg.norm(z) + 1e-9
                x = np.cross(z, [0, 0, 1.0]); x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-6 else np.array([1.0, 0, 0])
                y = np.cross(z, x)
                from mathutils import Matrix
                ob.matrix_world = Matrix(((x[0], y[0], z[0], tip[0]), (x[1], y[1], z[1], tip[1]), (x[2], y[2], z[2], tip[2]), (0, 0, 0, 1)))
                ob.color = (*D.pal(ps.hue[i] + .2, now), (.6 + .5 * F["energy"]) * getattr(D, "master", 1.0))
        for i, base, me, sc in self.leaves:
            W = wind(ps.pos[i:i + 1], self.t)[0] if wind else np.zeros(3)
            vr = ps.vel[i] - W
            nrm = ps.R[i][:, 2]; vn = vr @ nrm; vs = np.linalg.norm(vr)
            x, y = base[:, 0], base[:, 1]
            rho = np.hypot(x, y + .05 * sc) / sc; phi = np.arctan2(x, y + 1e-6)
            load = clamp(vn / 10.0, -1, 1)
            curl = -load * .38 * rho ** 2 * sc
            flut = (.05 + .14 * min(vs / 20, 1) + .05 * F["bass"]) * sc * rho ** 1.5 * np.sin(9 * rho - 13 * self.t + 3 * phi)
            cup = -.06 * sc * np.abs(np.sin(phi * 3.5)) * rho
            co = base.copy(); co[:, 2] += curl + flut + cup
            me.vertices.foreach_set("co", co.ravel()); me.update()

    def blast(self, at, strength, radius=12.0, spin=1.0):
        """Explosion: impulse ~ exposed area / distance falloff, applied a little off-centre (realistic spin)."""
        ps = self.ps
        for i in np.where(self.active)[0]:
            d = ps.pos[i] - at; L = np.linalg.norm(d) + 1e-6
            J = d / L * strength * self.area[i] / (1 + (L / radius) ** 2)
            off = np.random.normal(0, .35, 3) * self.rad[i] * spin
            self.impulse(i, J, ps.pos[i] + off)
            ps.flash[i] = max(ps.flash[i], .6)
