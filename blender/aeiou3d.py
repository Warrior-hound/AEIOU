"""AEIOU 3D - a live, music-driven neon show rendered by Blender (EEVEE) on the laptop screen.

Inspired by the browser visualizer's generators (TUNNEL, MANDALA, CUBEFIELD, POLYHEDRA, LASERS, TERRAIN, SPECTRUM),
rebuilt as real 3D neon models that move, plus a director and camera rigs that follow the music the same way:
kick / snare / hats / bass envelopes, beat + bar phase, phrases, builds, drops, breakdowns and track changes.

Music source (automatic):
  * the aeiou REACTOR on ws://localhost:8766 (reactor\\run_reactor.bat) - real analysis of what the laptop plays;
  * otherwise a built-in DEMO song (128 BPM, 32-bar phrases with breakdown -> build -> drop), so it always runs.

Usage (see blender/README.md):
  blender -b --python blender/aeiou3d.py -- build            build + save blender/aeiou_show.blend
  blender blender/aeiou_show.blend --python blender/aeiou3d.py -- live     live show in the viewport
  blender -b --python blender/aeiou3d.py -- render OUT_DIR [seconds] [fps] [start]   test frames (demo music)
Live keys: the show takes the whole window. Ctrl+Alt+Space restores the normal UI; re-run to go back.
"""
import base64, json, math, os, random, socket, struct, sys, threading, time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(HERE, "aeiou_show.blend")
REACTOR = ("127.0.0.1", 8766)
TAU = math.pi * 2


# ============================================================================ helpers
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def smooth(x):
    x = clamp(x)
    return x * x * x * (x * (x * 6 - 15) + 10)


def hsv(h, s=1.0, v=1.0):
    h = (h % 1.0) * 6
    i = int(h); f = h - i
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    return [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)][i % 6]


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


# palettes per flavor (crisp neon on black, like the browser show)
PALETTES = {
    "psy": [[(.55, .1, 1), (.1, 1, .45), (1, .2, .8), (.2, .55, 1)],          # UV / blacklight
            [(1, .45, .05), (.75, .1, 1), (.1, .9, 1), (1, .1, .4)],
            [(.2, 1, .2), (.9, .1, 1), (1, .9, .1), (.1, .4, 1)]],
    "techno": [[(1, 1, 1), (1, .04, .04), (1, 1, 1), (.6, .05, .05)],         # white / red
               [(.7, .9, 1), (1, 1, 1), (.2, .5, 1), (.9, .95, 1)],          # ice
               [(1, 1, 1), (1, .5, .05), (1, 1, 1), (.4, .4, .45)]],
    "peak": [[(1, .1, .5), (.1, .8, 1), (1, .85, .1), (.5, .1, 1)],
             [(.1, 1, .7), (1, .2, .2), (.3, .3, 1), (1, 1, 1)],
             [(1, .3, 0), (1, 0, .7), (0, .7, 1), (1, 1, 1)]],
}


class Palette:
    def __init__(self):
        self.cur = PALETTES["psy"][0]; self.prev = self.cur; self.t0 = -99.0

    def set(self, flavor, now):
        self.prev = self.color_list(now)
        self.cur = random.choice(PALETTES.get(flavor, PALETTES["peak"])); self.t0 = now

    def color_list(self, now):
        k = smooth((now - self.t0) / 1.5)
        return [mix(a, b, k) for a, b in zip(self.prev, self.cur)]

    def __call__(self, x, now):
        cl = self.color_list(now)
        x = (x % 1.0) * len(cl)
        i = int(x); f = smooth(x - i)
        return mix(cl[i % len(cl)], cl[(i + 1) % len(cl)], f)

    def array(self, xs, now):
        cl = np.array(self.color_list(now))
        n = len(cl)
        x = (np.asarray(xs) % 1.0) * n
        i = np.floor(x).astype(int); f = x - i
        f = f * f * f * (f * (f * 6 - 15) + 10)
        return cl[i % n] * (1 - f)[:, None] + cl[(i + 1) % n] * f[:, None]


# ============================================================================ music features
SPEC_N = 48


def blank_features():
    return dict(t=0.0, bpm=128.0, beat_phase=0.0, beat_count=0, bar_beat=0, bar_count=0, bar_in_phrase=0,
                level=0.0, energy=0.0, sub=0.0, bass=0.0, lowmid=0.0, mid=0.0, high=0.0,
                kick_env=0.0, snare_env=0.0, hat_env=0.0, acid=0.0, build=0.0, novelty=0.0,
                state="normal", flavor="psy", silence=False, spectrum=[0.0] * SPEC_N, source="demo")


class DemoSong:
    """A synthetic track so the show always runs: 32-bar phrases = 16 groove, 8 breakdown, 8 build, then DROP.
    The flavor rotates psy -> techno -> peak every 2 phrases (a 'track change')."""
    FLAVORS = [("psy", 142.0), ("techno", 128.0), ("peak", 134.0)]

    def __init__(self):
        self.t0 = time.perf_counter(); self.last_beat = -1; self.track = -1; self.events = []

    def step(self, now):
        F = blank_features(); F["source"] = "demo"
        el = now - self.t0
        # tempo per track; tracks last 2 phrases (64 bars)
        beats_total, track, tt = 0.0, 0, el
        while True:
            fl, bpm = self.FLAVORS[track % 3]
            dur = 64 * 4 * 60.0 / bpm
            if tt < dur:
                break
            tt -= dur; track += 1
        fl, bpm = self.FLAVORS[track % 3]
        b = tt * bpm / 60.0
        beat = int(b); ph = b - beat
        bar = beat // 4; bib = bar % 32
        if track != self.track:
            if self.track >= 0:
                self.events.append(("track_change", now, {}))
            self.track = track
        state = "breakdown" if 16 <= bib < 24 else "build" if bib >= 24 else ("drop" if bib < 8 else "normal")
        kick_on = state not in ("breakdown", "build") or (state == "build" and bib >= 28)
        spb = 60.0 / bpm
        if beat != self.last_beat:
            if self.last_beat >= 0:
                if beat % 4 == 0 and bib == 0:
                    self.events.append(("drop", now, {"how": "kick"}))
                if beat % 4 == 0 and bib == 16:
                    self.events.append(("change", now, {"kind": "kick_out"}))
                if beat % 4 == 0 and bib == 24:
                    self.events.append(("build_start", now, {}))
                if beat % 4 == 0 and bib % 8 == 0:
                    self.events.append(("phrase", now, {"bars": 8}))
                if beat % 4 == 0 and bib == 8:
                    self.events.append(("change", now, {"kind": "timbre_change"}))
                if kick_on:
                    self.events.append(("kick", now, {"strength": 1.0}))
            self.last_beat = beat
        tb = ph * spb
        kick = math.exp(-tb / 0.12) if kick_on else 0.0
        if state == "build":
            roll = 2 if bib < 28 else 4
            kick = max(kick, .6 * math.exp(-((b * roll) % 1) * spb / roll / .05) * (bib - 23) / 8)
        snare = math.exp(-(((b - 1) % 2) * spb) / 0.14) if state != "breakdown" else 0.0
        hat = math.exp(-(((b - .5) % 1) * spb) / 0.05) * (0.3 if state == "breakdown" else 1.0)
        if fl == "psy":    # rolling off-beat bass (3 sixteenths per beat)
            s = (b * 4) % 4
            bass = 0.0 if s < 1 else math.exp(-((s % 1) * spb / 4) / 0.06)
        else:
            bass = math.exp(-((b - .5) % 1 * spb) / 0.18)
        bass *= 0.25 if state == "breakdown" else 1.0
        build = clamp((bib - 24) / 8) if state == "build" else 0.0
        energy = {"drop": 1.0, "normal": .75, "breakdown": .3, "build": .45 + .5 * build}[state]
        acid = (0.5 + 0.5 * math.sin(el * 0.7)) * (1.0 if fl == "psy" else 0.2)
        spec = []
        for i in range(SPEC_N):
            x = i / (SPEC_N - 1)
            v = kick * math.exp(-((x - .06) / .06) ** 2) + bass * .9 * math.exp(-((x - .15) / .08) ** 2)
            v += snare * .7 * math.exp(-((x - .5) / .2) ** 2) + hat * .6 * math.exp(-((x - .88) / .1) ** 2)
            v += (.25 + .15 * math.sin(el * 2 + i * .7)) * energy * (1 - x * .5) + acid * .4 * math.exp(-((x - .45 - .2 * math.sin(el)) / .07) ** 2)
            spec.append(clamp(v))
        F.update(t=now, bpm=bpm, beat_phase=ph, beat_count=beat, bar_beat=beat % 4, bar_count=bar, bar_in_phrase=bib % 8,
                 level=energy * (.6 + .4 * kick), energy=energy, sub=kick * .9, bass=max(kick * .8, bass),
                 lowmid=.4 * energy + .3 * snare, mid=.35 * energy + .4 * acid, high=.3 * energy + .6 * hat,
                 kick_env=kick, snare_env=snare, hat_env=hat, acid=acid, build=build, state=state, flavor=fl,
                 spectrum=spec, novelty=0.0)
        ev, self.events = self.events, []
        return F, ev


class ReactorClient(threading.Thread):
    """Minimal stdlib WebSocket client for the aeiou reactor (protocol v1). The reactor's clock is
    time.perf_counter() - on Windows that is the system-wide QPC, the same clock this process reads, so its
    `at` / `ts` times are used directly. This thread only copies data; Blender is touched on the main thread."""

    def __init__(self):
        super().__init__(daemon=True)
        self.lock = threading.Lock(); self.frame = None; self.frame_rx = 0.0; self.events = []
        self.connected = False; self.stop = False

    def run(self):
        while not self.stop:
            try:
                self._session()
            except Exception:
                pass
            self.connected = False
            for _ in range(30):
                if self.stop:
                    return
                time.sleep(0.1)

    def _session(self):
        s = socket.create_connection(REACTOR, timeout=1.0)
        s.settimeout(2.0)
        key = base64.b64encode(os.urandom(16)).decode()
        s.sendall((f"GET / HTTP/1.1\r\nHost: {REACTOR[0]}:{REACTOR[1]}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                   f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            d = s.recv(4096)
            if not d:
                return
            buf += d
        head, buf = buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n")[0]:
            return
        self.connected = True
        self.buf = buf; self.sock = s
        parts = []
        while not self.stop:
            fin, op, payload = self._read_frame()
            if op == 8:
                return
            if op == 9:
                self._send(10, payload); continue
            if op in (1, 0):
                parts.append(payload)
                if fin:
                    self._on_text(b"".join(parts)); parts = []

    def _need(self, n):
        while len(self.buf) < n:
            d = self.sock.recv(65536)
            if not d:
                raise ConnectionError
            self.buf += d
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def _read_frame(self):
        b0, b1 = self._need(2)
        n = b1 & 127
        if n == 126:
            n = struct.unpack(">H", self._need(2))[0]
        elif n == 127:
            n = struct.unpack(">Q", self._need(8))[0]
        mask = self._need(4) if b1 & 128 else None
        p = self._need(n)
        if mask:
            p = bytes(c ^ mask[i % 4] for i, c in enumerate(p))
        return bool(b0 & 128), b0 & 15, p

    def _send(self, op, payload):
        m = os.urandom(4)
        n = len(payload)
        hdr = bytes([0x80 | op]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n))
        self.sock.sendall(hdr + m + bytes(c ^ m[i % 4] for i, c in enumerate(payload)))

    def _on_text(self, raw):
        try:
            msg = json.loads(raw)
        except Exception:
            return
        ty = msg.get("type")
        with self.lock:
            if ty == "frame":
                self.frame = msg; self.frame_rx = time.perf_counter()
            elif ty in ("kick", "snare", "hat", "drop", "change", "phrase", "build_start", "breakdown", "track_change",
                        "silence", "lift", "beat"):
                self.events.append(msg)
                if len(self.events) > 200:
                    self.events = self.events[-200:]

    def take(self, now):
        """-> (features, events) or (None, []) when no fresh data (>0.5 s old -> fall back to the demo)."""
        with self.lock:
            fr, rx, ev = self.frame, self.frame_rx, self.events
            self.events = []
        if fr is None or now - rx > 0.5:
            return None, []
        F = blank_features(); F["source"] = "reactor"
        for k in ("level", "energy", "sub", "bass", "lowmid", "mid", "high", "kick_env", "snare_env", "hat_env",
                  "acid", "build", "novelty", "bar_beat", "bar_count", "bar_in_phrase", "beat_count"):
            v = fr.get(k)
            if v is not None:
                F[k] = v
        bpm = fr.get("bpm") or 0.0
        F["bpm"] = bpm if bpm > 40 else 120.0
        F["state"] = fr.get("state") or "normal"
        F["silence"] = bool(fr.get("silence"))
        fl = fr.get("flavor") or "other"
        F["flavor"] = fl if fl in ("psy", "techno") else ("peak" if F["energy"] > .7 else fl if fl != "other" else "peak")
        sp = fr.get("spectrum") or []
        F["spectrum"] = (list(sp) + [0.0] * SPEC_N)[:SPEC_N]
        # extrapolate the beat clock from the frame's send time to now (frames are ~10 ms apart)
        dt = max(0.0, now - (fr.get("ts") or now))
        ph = (fr.get("beat_phase") or 0.0) + dt * F["bpm"] / 60.0
        carry = int(ph)
        F["beat_phase"] = ph - carry
        F["beat_count"] = int(F["beat_count"]) + carry
        F["bar_beat"] = (int(F["bar_beat"]) + carry) % 4
        F["t"] = now
        out = []
        for m in ev:
            ty = m.get("type")
            if ty == "beat":
                continue
            at = m.get("at", m.get("t", now))
            out.append((ty, at, m))
        return F, out


# ============================================================================ Blender scene plumbing
def neon_material():
    """Emission-only material. Colour + strength come from the per-vertex 'glow' attribute (rgb, a = strength)
    times the object's colour (rgb tint, a = master). Pure black otherwise."""
    m = bpy.data.materials.get("AEIOU_NEON")
    if m:
        return m
    m = bpy.data.materials.new("AEIOU_NEON")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "glow"; at.attribute_type = "GEOMETRY"
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    mc = nt.nodes.new("ShaderNodeMix"); mc.data_type = "RGBA"; mc.blend_type = "MULTIPLY"
    mc.inputs["Factor"].default_value = 1.0
    nt.links.new(at.outputs["Color"], mc.inputs["A"]); nt.links.new(oi.outputs["Color"], mc.inputs["B"])
    ms = nt.nodes.new("ShaderNodeMath"); ms.operation = "MULTIPLY"
    nt.links.new(at.outputs["Alpha"], ms.inputs[0]); nt.links.new(oi.outputs["Alpha"], ms.inputs[1])
    ms2 = nt.nodes.new("ShaderNodeMath"); ms2.operation = "MULTIPLY"; ms2.inputs[1].default_value = 6.0
    nt.links.new(ms.outputs[0], ms2.inputs[0])
    nt.links.new(mc.outputs["Result"], em.inputs["Color"]); nt.links.new(ms2.outputs[0], em.inputs["Strength"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def setup_render(scene):
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 8
    scene.eevee.taa_samples = 4
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    w = scene.world or bpy.data.worlds.new("World")
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0, 0, 0, 1); bg.inputs[1].default_value = 0.0
    # bloom in the compositor (also shown live in the viewport via shading.use_compositor)
    tree = bpy.data.node_groups.get("AEIOU_COMP") or bpy.data.node_groups.new("AEIOU_COMP", "CompositorNodeTree")
    tree.nodes.clear()
    if not any(i.in_out == "OUTPUT" for i in tree.interface.items_tree):
        tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = tree.nodes.new("CompositorNodeRLayers")
    gl = tree.nodes.new("CompositorNodeGlare")
    gl.inputs["Type"].default_value = "Bloom"
    gl.inputs["Quality"].default_value = "Medium"
    gl.inputs["Highlights Threshold"].default_value = 0.8
    gl.inputs["Strength"].default_value = 0.55
    gl.inputs["Size"].default_value = 0.3
    go = tree.nodes.new("NodeGroupOutput")
    tree.links.new(rl.outputs["Image"], gl.inputs["Image"]); tree.links.new(gl.outputs["Image"], go.inputs[0])
    scene.compositing_node_group = tree


def get_collection(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def wire_mesh_object(name, coll, verts, faces, thickness):
    """One mesh object drawn as neon wire (Wireframe modifier), with a per-vertex 'glow' colour attribute."""
    ob = bpy.data.objects.get(name)
    if ob is None:
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
        me.update()
        me.color_attributes.new("glow", "FLOAT_COLOR", "POINT")
        me.materials.append(neon_material())
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)
        if thickness > 0:
            md = ob.modifiers.new("neon", "WIREFRAME")
            md.thickness = thickness; md.use_even_offset = True; md.use_replace = True; md.use_relative_offset = False
            md.use_boundary = True
    ob.color = (1, 1, 1, 1)
    return ob


class MeshDriver:
    """Fast per-frame vertex + colour updates with numpy foreach_set."""

    def __init__(self, ob):
        self.ob = ob; self.me = ob.data
        self.n = len(self.me.vertices)
        self.attr = self.me.color_attributes["glow"]

    def push(self, co, rgba):
        self.me.vertices.foreach_set("co", np.ascontiguousarray(co, dtype=np.float32).ravel())
        self.attr.data.foreach_set("color", np.ascontiguousarray(rgba, dtype=np.float32).ravel())
        self.me.update()


def frame_of(pos, target, up=(0, 0, 1)):
    """Orthonormal camera frame (right, up, forward) looking from pos to target with the given world up."""
    f = np.asarray(target, float) - np.asarray(pos, float)
    f /= np.linalg.norm(f) + 1e-12
    r = np.cross(f, up)
    if np.linalg.norm(r) < 1e-6:
        r = np.cross(f, (0, 1, 0))
    r /= np.linalg.norm(r)
    return r, np.cross(r, f), f


def look_at(cam, pos, target, roll=0.0, up=(0, 0, 1)):
    from mathutils import Matrix, Quaternion
    r, u, f = frame_of(pos, target, up)
    m = Matrix(((r[0], u[0], -f[0]), (r[1], u[1], -f[1]), (r[2], u[2], -f[2])))
    q = m.to_quaternion()
    if roll:
        q = q @ Quaternion((0, 0, 1), roll)
    cam.location = tuple(pos)
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = q


# ============================================================================ music-synchronous camera
GOLDEN = math.pi * (3 - 5 ** .5)          # 137.5 deg: successive cuts never repeat a view


class Spring:
    """Critically damped spring (no overshoot wobble): x follows target with natural frequency w (rad/s)."""

    def __init__(self, w):
        self.w = w; self.x = 0.0; self.v = 0.0

    def step(self, target, dt):
        w = self.w
        n = max(1, int(math.ceil(w * dt / 0.05)))        # sub-steps keep it stable at any frame rate
        h = dt / n
        for _ in range(n):
            a = w * w * (target - self.x) - 2 * w * self.v
            self.v += a * h; self.x += self.v * h          # semi-implicit Euler
        return self.x


def ease_step(B, div=1.0):
    """Beat-locked stepping: holds, then glides to the next step during each 1/div beat (smootherstep)."""
    x = B * div
    return (math.floor(x) + smooth(x - math.floor(x))) / div


# Camera paths. Each is a function of the MUSIC CLOCK B (beats, continuous) - never of wall time - so the camera
# lands on the same spot on the same beat of every phrase. Returns (a, u, v, w, roll):
#   a = azimuth (orbit), u = sideways (-1..1, fly), v = height (-1..1), w = distance factor (orbit) / surge (fly), roll.
def path_step(B):            # ORBIT STEP: one revolution per 16 bars in 64 beat-locked steps; height = 1 sine per phrase
    th = TAU * B / 32
    return TAU * ease_step(B) / 64, math.sin(TAU * ease_step(B) / 16), math.sin(th), 1.0, 0.0


def path_lissajous(B):       # LISSAJOUS 3:2 over one 8-bar phrase (closed loop: same pose every phrase)
    th = TAU * B / 32
    return th + .35 * math.sin(3 * th), math.sin(3 * th), math.sin(2 * th + math.pi / 4), 1 + .12 * math.sin(4 * th), .15 * math.sin(th)


def path_pendulum(B):        # PENDULUM: swings over 2 bars, turning points exactly on downbeats; rises at the ends + banks
    s = math.cos(math.pi * B / 4)
    return .9 * s, s, -1 + 2 * s * s, 1.0 - .08 * (1 - s * s), -.25 * s * math.sin(math.pi * B / 4)


def path_golden(B):          # GOLDEN CUTS: holds a view, glides by the golden angle during beat 1 of every bar
    k = math.floor(B / 4); g = smooth(clamp((B / 4 - k) * 4))
    n = k - 1 + g
    return GOLDEN * n, math.sin(n * GOLDEN * 1.7), math.sin(n * GOLDEN * 2.3), 1 + .12 * math.cos(n * GOLDEN * 3.1), .1 * math.sin(n * GOLDEN)


def path_rose(B):            # ROSE r = cos(k th), k = 3/2: a 6-petal flower traced over 2 phrases, sideways + height
    th = TAU * B / 64
    r = math.cos(1.5 * th * 2)
    return th, r * math.cos(th * 2), r * math.sin(th * 2), 1 + .1 * r, .2 * r * math.sin(th)


PATHS = {"step": path_step, "lissajous": path_lissajous, "pendulum": path_pendulum, "golden": path_golden, "rose": path_rose}


# DIVES: the camera flies INTO the model and out again. Beats per trip (min, max) by style:
#   through - straight in, lingers at the centre, out the other side        graze  - skims through the outer shell
#   spiral  - corkscrews in around the centre and out the far side          float  - drifts in, hangs inside looking
#                                                                                     around (a full turn), drifts out the far side
DIVE_BEATS = {"through": (8, 16), "graze": (6, 10), "spiral": (12, 24), "float": (24, 40)}


def _rot_about(v, axis, ang):
    """Rodrigues rotation of vector v about a unit axis."""
    c, s_ = math.cos(ang), math.sin(ang)
    return v * c + np.cross(axis, v) * s_ + axis * float(np.dot(axis, v)) * (1 - c)


class CameraRig:
    """Moves the camera on mathematical paths of the music clock, plus physical reactions:
       kick  -> dolly punch-in (critically damped spring)       snare -> roll kick, alternating side (2 vs 4)
       bass  -> FOV breathing                                    build -> spiral in + accelerate (ramps with build %)
       drop  -> DOLLY ZOOM (vertigo): distance halves while focal length follows, subject size stays fixed
       phrase boundary -> may pick a new path; any path / clock change cross-fades over one bar (no jumps).
       MUSIC MOTION (x self.motion, live key M):
       energy + bass + rhythm density -> orbit rotation speed (a drop reverses it)    every beat -> an eased turn step (x2 on the "1")
       spectral centroid -> height (bright = high, looking down; bass-heavy = low)     bass -> dolly in     beat -> small dip
       fly worlds: corkscrew around the flight axis with the spin, barrel roll a quarter turn on strong downbeats.
       DIVES (live key I, Shift+I on/off): at irregular moments the camera flies INTO the model and out the other side
       (through / graze / spiral / float); breakdowns drift inside, builds spiral in, a drop bursts back out.
       FPV DRONE (live key F): all of the above is the drone's flight plan; the camera is a drone with momentum that
       chases it, nose into the direction of flight, banking into turns, wide lens, prop buzz + turbulence."""

    def __init__(self, cam):
        self.cam = cam; self.mode = "lissajous"; self.blend = None  # (mode, B offset, B start)
        self.kick = Spring(28); self.snare = Spring(22); self.punch = Spring(10); self.buildk = Spring(3)
        self.drop_B = -99.0; self.snare_side = 1.0; self.last_snare = 0.0; self.last_phrase = None
        self.az0 = random.random() * TAU
        # music-driven motion (see apply): rotation speed, beat turns, spectral height, bass distance, barrel roll
        self.motion = 1.0                                  # live key M: 0.5 / 1 / 1.5 / 2 / 0
        self.spin = 0.0; self.spin_dir = 1.0; self.spin_rate = 0.0; self.prev_B = None; self.last_beat = None
        self.turn_tgt = 0.0; self.turn = Spring(7)         # beat-locked turns: a quick eased step on every beat
        self.roll_tgt = 0.0; self.rollacc = Spring(5)      # fly worlds: barrel roll a quarter turn on strong downbeats
        self.bright = Spring(1.2); self.bassS = Spring(2.5); self.energyS = Spring(1.0); self.rhythm = Spring(.8)
        # dives into the models (live key I = dive now, Shift+I = automatic dives on/off)
        self.dives_on = True; self.dive = None; self.next_dive = 12.0; self.dive_world = None; self.prev_state = None
        # FPV drone (live key F): the camera is a drone with momentum chasing the music path
        self.fpv = True; self.dp = None; self.dv = np.zeros(3); self.dfwd = None; self.bankS = Spring(4); self.tacc = 0.0

    def set_mode(self, B, mode=None, offset=0.0, instant=False):
        mode = mode or random.choice([m for m in PATHS if m != self.mode])
        if not instant:
            self.blend = (self.mode, offset, B)
        else:
            self.blend = None
        self.mode = mode

    def on_drop(self, B):
        self.drop_B = B; self.set_mode(B, instant=True); self.az0 += GOLDEN
        self.spin_dir = -self.spin_dir                     # the drop reverses the rotation
        if self.dive is not None and "burst" not in self.dive:
            self.dive["burst"] = B                         # a drop bursts the camera back out of the model

    def on_resync(self, B, offset):
        """The beat clock re-anchored (track change / reactor fix): blend from the old timeline to the new."""
        self.blend = (self.mode, offset, B)
        if self.dive is not None:                          # a running dive keeps its progress across the jump
            self.dive["B0"] -= offset
            if "burst" in self.dive:
                self.dive["burst"] -= offset
        self.next_dive -= offset; self.prev_B = None

    def sample(self, B):
        p = PATHS[self.mode](B)
        if self.blend:
            m, off, B0 = self.blend
            k = smooth((B - B0) / 4)
            if k >= 1:
                self.blend = None
            else:
                q = PATHS[m](B + off)
                p = tuple(x + (y - x) * k for x, y in zip(q, p))
        return p

    # ---------------------------------------------------------------------------------------------- dives
    def schedule_dive(self, B, after=0.0):
        """Irregular gaps (never a fixed period), sometimes starting off the downbeat."""
        gap = random.choices([3, 6, 10, 14, 22, 30, 44], [1, 3, 3, 3, 2, 2, 1])[0] + random.choice([0, 0, 0, .5, 1.5, 2.5])
        self.next_dive = B + after + gap

    def plan_dive(self, B, F, kind=None):
        if kind is None:
            W = {"through": 3.0, "graze": 2.0, "spiral": 1.5, "float": 1.0}
            st = F["state"]
            if st == "breakdown":
                W.update(float=6.0, through=1.0, graze=.5)           # breakdowns: long trance floats inside
            elif st == "build":
                W.update(spiral=5.0, float=.3)                        # builds: corkscrew in
            elif st == "drop":
                W.update(through=4.0, graze=3.0, float=.2)            # peaks: fast punches through
            ks = list(W); kind = random.choices(ks, [W[k] for k in ks])[0]
        lo, hi = DIVE_BEATS[kind]
        beats = float(random.randrange(lo, hi + 1, 2))
        if F.get("bpm", 120) > 0 and F["energy"] < .5:
            beats *= 1.25                                             # calm music: slower trips
        self.dive = {"kind": kind, "B0": B, "beats": beats, "dir": None, "phi": random.random() * TAU,
                     "turns": random.choice([1, 1, 2]) * random.choice([-1, 1]), "sign": random.choice([-1, 1])}
        print(f"[aeiou3d] camera dive: {kind} ({beats:.0f} beats)", flush=True)

    def _dive_weight(self, B):
        d = self.dive
        w = min(smooth(clamp((B - d["B0"]) / 2.0)), smooth(clamp((d["B0"] + d["beats"] - B) / 3.0)))
        if "burst" in d:
            w = min(w, 1 - smooth(clamp((B - d["burst"]) / 1.5)))
        return w

    def _dive_orbit(self, B, t, pos, R):
        """Pose of the current dive for an orbit world: (position, look point, weight, depth inside 0..1)."""
        d = self.dive
        s = clamp((B - d["B0"]) / d["beats"])
        if d["dir"] is None:                                          # starts exactly where the camera is
            v = pos - t; D0 = float(np.linalg.norm(v)) + 1e-9
            d["dir"] = v / D0; d["D0"] = D0
            e1 = np.cross(d["dir"], (0.0, 0.0, 1.0))
            if np.linalg.norm(e1) < 1e-3:
                e1 = np.cross(d["dir"], (1.0, 0.0, 0.0))
            e1 /= np.linalg.norm(e1); d["e1"] = e1; d["e2"] = np.cross(d["dir"], e1)
        dir0, D0, e1, e2, k = d["dir"], d["D0"], d["e1"], d["e2"], d["kind"]
        tau = s - .85 * math.sin(4 * math.pi * s) / (4 * math.pi)    # slow at the ends AND in the middle: lingers inside
        lat = np.zeros(3); look_rot = 0.0
        if k == "float":
            fi, fo, Din = .28, .72, .1 * R
            if s < fi:
                dd = D0 + (Din - D0) * smooth(s / fi)
            elif s < fo:
                dd = Din - 2 * Din * (s - fi) / (fo - fi)             # drift slowly across the centre
            else:
                dd = -Din + (-.8 * D0 + Din) * smooth((s - fo) / (1 - fo))
            look_rot = TAU * d["turns"] * smooth(clamp((s - fi) / (fo - fi)))   # look all around, facing forward again to exit
            wob = math.sin(math.pi * s)
            lat = (e1 * math.sin(TAU * B / 23 + d["phi"]) + e2 * math.cos(TAU * B / 31)) * .18 * R * wob
        else:
            dd = D0 * (1 - 1.8 * tau)
            if k == "graze":                                          # a chord through the shell, not the centre
                lat = (e1 * math.cos(d["phi"]) + e2 * math.sin(d["phi"])) * .55 * R * math.sin(math.pi * s) ** .5
            elif k == "spiral":
                ang = d["phi"] + TAU * 2 * d["turns"] * tau
                lat = (e1 * math.cos(ang) + e2 * math.sin(ang)) * .4 * R * math.sin(math.pi * s)
        if dd < 0 and not d.get("flipped"):
            d["flipped"] = True; self.az0 += math.pi                 # came out the far side: the orbit continues from there
        p = t + dir0 * dd + lat
        fwd = -dir0
        if look_rot:
            fwd = _rot_about(fwd, np.array([0.0, 0.0, 1.0]), look_rot)
        # on the way out: turn round (yaw, no flip) to watch the model you just flew through
        back = smooth(clamp((s - .72) / .25)) if k == "float" else smooth(clamp((s - .5) / .4))
        if back > 0:
            fwd = _rot_about(fwd, np.array([0.0, 0.0, 1.0]), math.pi * back)
            to_t = t - p; nt = float(np.linalg.norm(to_t))
            if nt > 1e-3:
                fwd = fwd * (1 - back * back) + (to_t / nt) * back * back
                fwd /= float(np.linalg.norm(fwd)) + 1e-9
        depth = clamp(1 - abs(dd) / max(R, 1e-3)) if np.linalg.norm(lat) < R else 0.0
        return p, p + fwd * 6.0, self._dive_weight(B), depth

    def _dive_fly(self, B, r_, u_, rf):
        """Fly worlds: slide out through the tunnel wall / above or under the horizon, and back in."""
        d = self.dive
        s = clamp((B - d["B0"]) / d["beats"])
        tau = s - .85 * math.sin(4 * math.pi * s) / (4 * math.pi)
        m = math.sin(math.pi * tau) ** 2
        ang = d["phi"] if rf >= .8 else d["sign"] * math.pi / 2       # tunnels: any side; horizons: up into the sky / down under
        return (r_ * math.cos(ang) + u_ * math.sin(ang)) * 5.5 * m, self._dive_weight(B)

    def apply(self, stage, F, B, dt, D):
        if not stage:
            return
        # phrase boundary (every 8 bars): half the time, a new path
        ph = math.floor(B / 32)
        if self.last_phrase is not None and ph != self.last_phrase and random.random() < .5:
            self.set_mode(B)
        self.last_phrase = ph
        a, u, v, w, roll = self.sample(B)
        amp = .45 + .55 * clamp(F["energy"] * 1.3)                    # breakdowns move less
        M = self.motion
        # ---- music-driven layers ------------------------------------------------------------------
        dB = 0.0 if self.prev_B is None else clamp(B - self.prev_B, 0.0, 1.0)
        self.prev_B = B
        E = self.energyS.step(F["energy"], dt)
        bs = self.bassS.step(clamp(F["bass"]), dt)
        spec = F.get("spectrum")                                       # spectral centroid: where the sound "sits"
        if spec is not None and len(spec) and float(np.sum(spec)) > 1e-4:
            sp = np.asarray(spec, float); cen = float(np.dot(np.arange(len(sp)), sp) / np.sum(sp)) / (len(sp) - 1)
        else:
            cen = clamp(.5 * F["high"] + .3 * F["mid"] + .1)
        br = self.bright.step(clamp((cen - .3) * 2.5, -1.0, 1.0), dt)  # bright music -> camera rises, bass-heavy -> low angle
        dens = self.rhythm.step(clamp(F["hat_env"] * .6 + F["snare_env"] * .4 + F["kick_env"] * .3), dt)   # rhythmic density
        # 1. ROTATION SPEED follows the music: energy + bass + busy rhythm push the orbit round, breakdowns drift
        self.spin_rate = TAU / 32 * (.15 + .9 * E + .6 * bs + .4 * dens) * M
        self.spin += self.spin_dir * self.spin_rate * dB
        # 2. BEAT TURNS: on every beat a quick eased step of rotation (twice as big on the bar's "1")
        bi = math.floor(B)
        if self.last_beat is not None and bi != self.last_beat and F["state"] != "breakdown":
            down = F.get("bar_beat", bi % 4) == 0
            self.turn_tgt += self.spin_dir * TAU / 40 * (.3 + .9 * E) * (2.0 if down else 1.0) * M
            if down and E > .6:                                        # fly worlds: barrel-roll a quarter turn
                self.roll_tgt += self.spin_dir * TAU / 4 * M * (1 if (bi // 4) % 2 == 0 else .5)
        self.last_beat = bi
        if self.last_phrase is not None and math.floor(B / 32) != self.last_phrase and random.random() < .25:
            self.spin_dir = -self.spin_dir                             # sometimes a new phrase turns the other way
        turn = self.turn.step(self.turn_tgt, dt)
        rollacc = self.rollacc.step(self.roll_tgt, dt)
        # ---- dives into the model: irregular timing, the music picks the style
        if D is not None and D.cur is not self.dive_world:          # new world: no dive straight away
            self.dive_world = D.cur; self.dive = None; self.schedule_dive(B, 4); self.dp = None
        st = F["state"]
        if self.dive is None and M > 0 and self.dives_on:
            if st == "breakdown" and self.prev_state not in (None, "breakdown") and random.random() < .7:
                self.plan_dive(B, F, "float")                         # the breakdown starts: drift into the model
            elif B >= self.next_dive:
                self.plan_dive(B, F)
        self.prev_state = st
        if self.dive is not None and (B - self.dive["B0"] >= self.dive["beats"]
                                      or ("burst" in self.dive and B - self.dive["burst"] >= 1.5)):
            self.dive = None; self.schedule_dive(B, 2)
        bounce = .07 * E * math.exp(-6 * (B % 1)) * M                  # the camera dips on every beat
        # ---- physical layers
        kick = self.kick.step(F["kick_env"] * (.4 + .6 * F["energy"]), dt)
        if F["snare_env"] > .8 and B - self.last_snare > 1.0:
            self.snare_side = -self.snare_side; self.last_snare = B
        snare = self.snare.step(F["snare_env"] * self.snare_side, dt)
        build = self.buildk.step(F["build"] if F["state"] == "build" else 0.0, dt)
        e = B - self.drop_B                                            # beats since the drop
        vertigo = math.sin(math.pi * e / 2) if 0 <= e < 2 else 0.0     # 0 -> 1 -> 0 over 2 beats
        spiral = TAU * 1.5 * build * build                             # accelerating turn through the build
        lens = stage["lens"] * (1 - .06 * F["bass"])
        if stage["kind"] == "orbit":
            el0, ela = stage["el"]
            el = clamp(el0 + v * ela * amp + build * .5 + .45 * br * M - bounce, -1.35, 1.45)
            dist = (stage["dist"] * (1 + (w - 1) * amp) * (1 - .06 * kick) * (1 - .4 * build) * (1 - .5 * vertigo)
                    * (1 - .16 * bs * M) * (.62 if self.fpv else 1.0))  # bass pulls the camera in; the drone flies close
            az = self.az0 + a + spiral + self.spin + turn
            t = np.asarray(stage["target"], float)
            pos = t + dist * np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)])
            rl = (roll * stage.get("roll", .5) * amp + .05 * snare + .3 * build * math.sin(TAU * B / 8)
                  + .12 * M * math.sin(self.spin * .5))
            look = t
            if self.dive is not None:
                R = stage.get("R", stage["dist"] * .42)               # rough model radius
                dp, dl, dw, depth = self._dive_orbit(B, t, pos, R)
                pos = pos + (dp - pos) * dw; look = t + (dl - t) * dw
                lens *= 1 - .4 * depth * dw                           # wide-angle inside: immersive
                rl = rl * (1 - dw) + dw * .5 * depth * math.sin(TAU * B / 16)   # slow trance roll inside
            cam_pose = (pos, look, rl, (0.0, 0.0, 1.0), t)
            lens *= (1 - .5 * vertigo)                                # dolly zoom: f follows distance
        else:
            P = np.asarray(stage["pos"], float); L = np.asarray(stage["look"], float)
            up = stage.get("up", (0, 0, 1))
            r_, u_, f_ = frame_of(P, L, up)
            sx, sy, sz = stage["sway"]
            ca = .85 * M * (.4 + .6 * E)                               # corkscrew: circle around the flight axis with the spin
            cu, cv = math.cos(2 * self.spin + turn), math.sin(2 * self.spin + turn)
            pos = (P + r_ * ((u * amp + cu * ca) * sx) + u_ * ((v * amp + cv * ca - bounce * 3) * sy)
                   + f_ * (w - 1 + kick * .5 + 3 * vertigo + 2 * build) * max(sz, 1))
            look = L + r_ * (u * sx * amp * .35 - cu * ca * sx * .3) + u_ * (v * sy * amp * .35 - cv * ca * sy * .3)
            rf = stage.get("roll", .5)
            spinroll = (rollacc + .5 * turn) if rf >= .8 else .35 * M * math.sin(rollacc * .5 + self.spin)   # tunnels barrel-roll, horizons tilt
            rl = (roll + .3 * u * amp) * rf + .06 * snare + build * .6 * math.sin(TAU * B / 4) + spinroll
            if self.dive is not None:
                off, dw = self._dive_fly(B, r_, u_, rf)
                pos = pos + off * dw; look = look + off * .25 * dw
            cam_pose = (pos, look, rl, up, L)
            lens *= (1 - .45 * vertigo)                               # vertigo: rush in + widen
        pos, look, rl, up, anchor = cam_pose
        if self.fpv:
            pos, look, rl, lens = self._drone(pos, look, rl, lens, dt, E, F, anchor)
        look_at(self.cam, pos, look, roll=rl, up=up)
        self.cam.data.lens = max(9.0, lens)

    def _drone(self, goal, look, rl, lens, dt, E, F, anchor):
        """First-person drone: a body with momentum chases the music path; the nose leads into the direction of
        flight, it banks into turns, pitches with throttle, buzzes with the props and rides the air. Wide FPV lens."""
        goal = np.asarray(goal, float); look = np.asarray(look, float)
        if self.dp is None or dt <= 0:
            self.dp = goal.copy(); self.dv = np.zeros(3); self.dfwd = None; self.bankS.x = self.bankS.v = 0.0
        w = 4.5                                                       # inertia: critically damped chase (no overshoot)
        n = max(1, int(math.ceil(w * dt / .04))); h = dt / max(n, 1)
        acc = np.zeros(3)
        for _ in range(n):
            a = w * w * (goal - self.dp) - 2 * w * self.dv
            self.dv = self.dv + a * h; self.dp = self.dp + self.dv * h; acc += a / n
        speed = float(np.linalg.norm(self.dv))
        to_l = look - self.dp; nl = float(np.linalg.norm(to_l)); to_l = to_l / nl if nl > 1e-6 else np.array([0.0, 1.0, 0.0])
        lead = .75 * clamp((speed - 1.5) / 9.0)                       # fast = nose points where it flies...
        if speed > 1e-3:                                              # ...unless that is away from what it is filming
            lead *= smooth(clamp((float(np.dot(self.dv / speed, to_l)) + .2) / 1.0))
        fwd = to_l if speed < 1e-3 else to_l * (1 - lead) + self.dv / speed * lead
        fwd = fwd / (float(np.linalg.norm(fwd)) + 1e-9)
        to_a = np.asarray(anchor, float) - self.dp; na = float(np.linalg.norm(to_a))
        if na > 1.5:                                                  # keep the model in frame: nose <= 55 deg off its centre
            to_a /= na; c = float(np.dot(fwd, to_a)); cmax = math.cos(math.radians(55))
            if c < cmax:
                perp = fwd - to_a * c; npp = float(np.linalg.norm(perp))
                perp = perp / npp if npp > 1e-6 else np.cross(to_a, (0.0, 0.0, 1.0))
                fwd = to_a * cmax + perp * math.sin(math.radians(55))
        if self.dfwd is None:
            self.dfwd = fwd
        k = 1 - math.exp(-dt * 7)
        self.dfwd = self.dfwd + (fwd - self.dfwd) * k; self.dfwd = self.dfwd / (float(np.linalg.norm(self.dfwd)) + 1e-9)
        right = np.cross(self.dfwd, (0.0, 0.0, 1.0)); nr = float(np.linalg.norm(right))
        right = right / nr if nr > 1e-4 else np.array([1.0, 0.0, 0.0])
        bank = self.bankS.step(clamp(-.06 * float(np.dot(acc, right)), -.9, .9), dt)   # coordinated turn: bank into the curve
        thr = float(np.dot(acc, self.dfwd))                            # throttle: nose dips accelerating, lifts braking
        nose = self.dfwd + np.array([0.0, 0.0, -1.0]) * clamp(.01 * thr, -.18, .22)
        self.tacc += dt; t = self.tacc
        buzz = .004 + .012 * E + .02 * F["hat_env"]                    # prop vibration (hats rattle it)
        turb = .05 * (.4 + E)                                          # air turbulence, slow
        jit = (np.array([math.sin(t * 9.1) + .5 * math.sin(t * 23.7), math.sin(t * 7.3 + 1) + .5 * math.sin(t * 19.1),
                         math.sin(t * 8.3 + 2) + .4 * math.sin(t * 17.9)]) * buzz
               + np.array([math.sin(t * .9), math.sin(t * 1.3 + .5), .6 * math.sin(t * 1.1 + 1.2)]) * turb)
        p = self.dp + jit
        lk = p + nose * 8.0 + jit * 2.0
        lens = clamp(lens * .6, 12.0, 18.0) * (1 - .15 * clamp(speed / 20.0))   # wide FPV lens, widens with speed
        return p, lk, .35 * rl + bank + 1.5 * buzz * math.sin(t * 15.3), lens


# ============================================================================ the 3D worlds
class World3D:
    name = "?"
    flavors = {"psy": 1, "techno": 1, "peak": 1}
    calm = 0.5          # 0 = for peaks / drops, 1 = for breakdowns

    def __init__(self):
        self.coll = get_collection("AEIOU_" + self.name)
        self.variant = 0; self.seed = random.random() * 100
        self.stage = None; self._px = None; self._acc = 0.0

    def advance(self, x, speed):
        """Accumulate distance along a beat-based coordinate x at a varying speed (no jumps when speed changes)."""
        d = 0.0 if self._px is None else x - self._px
        if abs(d) > 4:
            d = 0.0
        self._px = x; self._acc += d * speed
        return self._acc

    def vary(self):
        self.variant += 1; self.seed = random.random() * 100

    def show(self, on):
        self.coll.hide_viewport = not on; self.coll.hide_render = not on


class Tunnel(World3D):
    """TUNNEL / LINETUNNEL: polygon rings flown through, one ring per beat, a kick pulse rushing down the tube."""
    name = "TUNNEL"; flavors = {"psy": 1.2, "techno": 1.0, "peak": 1.5}; calm = .2
    N, SIDES, GAP, R = 44, 8, 2.2, 3.2

    def __init__(self):
        super().__init__()
        n, s = self.N, self.SIDES
        a = np.arange(s) / s * TAU + TAU / s / 2
        self.unit = np.stack([np.cos(a), np.sin(a)], 1)
        verts = np.zeros((n * s, 3)); faces = [list(range(i * s, i * s + s)) for i in range(n)]
        self.ob = wire_mesh_object("AEIOU_tunnel", self.coll, verts, faces, 0.05)
        self.md = MeshDriver(self.ob)

    def update(self, F, D, cam, now):
        n, s = self.N, self.SIDES
        beats = math.floor(D.B) + smooth(D.B % 1) * .8 + (D.B % 1) * .2
        travel = self.advance(beats, self.GAP * (1 + .5 * F["energy"]))
        i = np.arange(n)
        z = -((i * self.GAP - travel) % (n * self.GAP))          # ring depth (0 .. -n*gap)
        depth = -z / (n * self.GAP)
        twist = (0.25 if self.variant % 2 else 0.08) * np.sin(now * .3 + self.seed)
        ang = -z * twist + now * .15 * (1 if self.variant % 3 else -1)
        squash = 1 + .25 * np.sin(-z * .35 + now * 1.3) * F["bass"]
        rad = self.R * (1 + .12 * F["bass"] * np.exp(-depth * 3)) * squash
        bend = np.stack([np.sin(-z * .07 + now * .4) * 2.0, np.cos(-z * .05 + now * .3) * 1.2], 1) * (depth ** 1.5)[:, None]
        c, sn = np.cos(ang), np.sin(ang)
        u = self.unit[None, :, :]
        x = (u[..., 0] * c[:, None] - u[..., 1] * sn[:, None]) * rad[:, None] + bend[:, 0:1]
        y = (u[..., 0] * sn[:, None] + u[..., 1] * c[:, None]) * rad[:, None] * (.75 if self.variant % 4 == 3 else 1) + bend[:, 1:2]
        co = np.stack([x, y, np.repeat(z[:, None], s, 1)], 2).reshape(-1, 3)
        # glow: depth fade, a kick pulse travelling into the tunnel, hats sparkle odd rings
        pulse_pos = F["beat_phase"]
        pulse = np.exp(-((depth - pulse_pos * .9) / .05) ** 2) * (.4 + F["kick_env"])
        g = (1 - depth) ** 1.6 * (.35 + .8 * F["energy"]) + 2.2 * pulse + .6 * F["hat_env"] * (i % 2)
        col = D.pal.array(depth * .8 + now * .05, now)
        rgba = np.concatenate([col, g[:, None]], 1)
        self.md.push(co, np.repeat(rgba, s, 0))
        self.stage = dict(kind="fly", pos=(0, 0, 1.5), look=(bend[n // 3, 0] * .5, bend[n // 3, 1] * .5, -30),
                          sway=(.7, .5, .0), lens=18, roll=1.0, up=(0, 1, 0))


class Mandala(World3D):
    """MANDALA / FLOWER / YANTRA: N-fold petal rings in depth; layers counter-rotate and bloom on their own band."""
    name = "MANDALA"; flavors = {"psy": 1.6, "techno": .3, "peak": .8}; calm = .85
    LAYERS = [(8, 1.2), (12, 2.3), (16, 3.5), (24, 4.8), (32, 6.3)]
    PTS = 14

    def __init__(self):
        super().__init__()
        verts = []; faces = []; self.meta = []
        t = np.linspace(0, TAU, self.PTS, endpoint=False)
        self.petal = np.stack([np.sin(t) ** 3 * .0 + np.sin(t) * .5 * np.abs(np.cos(t / 2)) ** .5, (1 - np.cos(t)) / 2], 1)  # lens
        for li, (cnt, r) in enumerate(self.LAYERS):
            for k in range(cnt):
                base = len(verts)
                verts += [(0, 0, 0)] * self.PTS
                faces.append(list(range(base, base + self.PTS)))
                self.meta.append((li, k, cnt, r))
        self.meta = np.array(self.meta, dtype=float)
        self.ob = wire_mesh_object("AEIOU_mandala", self.coll, verts, faces, 0.035)
        self.md = MeshDriver(self.ob)
        # a central polyhedron 'seed' (icosahedron) - separate object with its own wire
        self.core = None

    def update(self, F, D, cam, now):
        li, k, cnt, r = self.meta.T
        bands = np.array([F["sub"], F["bass"], F["lowmid"], F["mid"], F["high"]])
        lb = bands[li.astype(int)]
        spin = (np.where(li % 2 == 0, 1, -1)) * (now * (.08 + .04 * li) + F["bar_count"] * .0)
        beat_turn = smooth(F["beat_phase"]) * (TAU / cnt) * .5 * (li % 2) * F["energy"]
        a = k / cnt * TAU + spin + beat_turn
        length = r * (.55 + .25 * lb + .15 * F["kick_env"] * (li == 0)) * (1.0 if self.variant % 2 else .8)
        width = (0.9 + .4 * np.sin(now * .5 + li)) * (1 + .3 * F["snare_env"])
        p = self.petal[None, :, :]
        px = p[..., 0] * width[:, None] * length[:, None] * .6
        py = p[..., 1] * length[:, None] + (r - length)[:, None] * .5 + .3
        ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]
        x = px * ca - py * sa; y = px * sa + py * ca
        z = (li[:, None] * -.35 + np.sin(now * .7 + li[:, None]) * .3 * F["bass"]) * np.ones_like(x)
        z += -np.abs(p[..., 1] - .5) * .6 * (self.variant % 3 == 2)          # cupped petals
        co = np.stack([x, y, z], 2).reshape(-1, 3)
        g = (.5 + .9 * lb) * (.6 + .6 * F["energy"]) + 1.5 * F["kick_env"] * (li == (F["beat_count"] % 5))
        col = D.pal.array(li / 5 + k / cnt * (.25 if self.variant % 2 else 0) + now * .02, now)
        rgba = np.concatenate([col, g[:, None]], 1)
        self.md.push(co, np.repeat(rgba, self.PTS, 0))
        self.stage = dict(kind="orbit", target=(0, 0, -.6), dist=13, el=(.95, .4), lens=30, roll=.6)


class CubeField(World3D):
    """CUBEFIELD / BARGRID: a city of neon wire cubes; columns pump with the spectrum, kicks ripple outward."""
    name = "CUBEFIELD"; flavors = {"psy": .5, "techno": 1.3, "peak": 1.5}; calm = .3
    G, STEP = 18, 1.5

    def __init__(self):
        super().__init__()
        cube_v = np.array([[x, y, z] for z in (0, 1) for y in (-1, 1) for x in (-1, 1)], float)
        cube_f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        verts, faces, cells = [], [], []
        g = self.G
        for ix in range(g):
            for iy in range(g):
                b = len(verts)
                verts += [tuple(v) for v in cube_v]
                faces += [tuple(b + i for i in f) for f in cube_f]
                cells.append((ix - (g - 1) / 2, iy - (g - 1) / 2))
        self.cube = cube_v; self.cells = np.array(cells)
        self.ob = wire_mesh_object("AEIOU_cubes", self.coll, verts, faces, 0.03)
        self.md = MeshDriver(self.ob)

    def update(self, F, D, cam, now):
        cx, cy = self.cells.T
        d = np.hypot(cx, cy)
        spec = np.array(F["spectrum"])
        bin_ = np.clip((d / d.max() * (SPEC_N - 1)).astype(int), 0, SPEC_N - 1)
        ripple = np.exp(-((d - F["beat_phase"] * 14) / 1.2) ** 2) * F["kick_env"]
        noise = .5 + .5 * np.sin(cx * .7 + now * .8 + self.seed) * np.cos(cy * .6 - now * .6)
        h = .15 + spec[bin_] * 3.5 * (.5 + .5 * noise) + ripple * 2.5 + F["build"] * 2 * noise
        if self.variant % 2:                                   # checker pulse on the snare
            h += ((cx + cy) % 2 == 0) * F["snare_env"] * 1.5
        size = .42 + .1 * F["bass"]
        cv = self.cube[None, :, :]
        x = cx[:, None] * self.STEP + cv[..., 0] * size
        y = cy[:, None] * self.STEP + cv[..., 1] * size
        z = cv[..., 2] * h[:, None]
        co = np.stack([x, y, z], 2).reshape(-1, 3)
        g = .12 + h * .12 + ripple * 1.2 + .5 * F["hat_env"] * (np.random.rand(len(h)) > .93)
        col = D.pal.array(d / 14 + h * .05 + now * .03, now)
        self.md.push(co, np.repeat(np.concatenate([col, g[:, None]], 1), 8, 0))
        self.stage = dict(kind="orbit", target=(0, 0, 1.0), dist=16, el=(.25, .15), lens=24, roll=.15)


class Polyhedra(World3D):
    """POLYHEDRA / METATRON: nested wire solids spinning on different axes; faces fly apart on the kick, shatter on drops."""
    name = "POLYHEDRA"; flavors = {"psy": 1.3, "techno": .9, "peak": 1.1}; calm = .55

    def __init__(self):
        super().__init__()
        phi = (1 + 5 ** .5) / 2
        ico_v = np.array([[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi],
                          [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]], float)
        ico_v /= np.linalg.norm(ico_v[0])
        ico_f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
                 (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
                 (8, 6, 7), (9, 8, 1)]
        oct_v = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
        oct_f = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
        cub_v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) / 3 ** .5
        cub_f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        self.solids = []   # per face: (shell, verts(k,3))
        verts, faces, info = [], [], []
        for shell, (V, Fc, R) in enumerate([(oct_v, oct_f, 1.3), (ico_v, ico_f, 2.6), (cub_v, cub_f, 4.6), (ico_v, ico_f, 7.0)]):
            for f in Fc:
                b = len(verts)
                for vi in f:
                    verts.append(tuple(V[vi] * R)); info.append((shell, len(faces)))
                faces.append(tuple(range(b, b + len(f))))
        self.base = np.array(verts); self.info = np.array(info)
        cen = np.zeros((len(faces), 3)); cnt = np.zeros(len(faces))
        np.add.at(cen, self.info[:, 1], self.base); np.add.at(cnt, self.info[:, 1], 1)
        self.fcen = cen / cnt[:, None]
        self.ob = wire_mesh_object("AEIOU_poly", self.coll, verts, faces, 0.04)
        self.md = MeshDriver(self.ob)
        self.shatter = 0.0

    def update(self, F, D, cam, now):
        from mathutils import Euler
        shell = self.info[:, 0]; face = self.info[:, 1]
        if getattr(self, "seen_drop", None) != D.rig.drop_B:
            self.seen_drop = D.rig.drop_B
            if D.B - D.rig.drop_B < 1:
                self.shatter = 1.0
        self.shatter *= .965
        out = np.zeros(len(self.base))
        co = np.empty_like(self.base)
        for s in range(4):
            m = shell == s
            sp = (1 if s % 2 else -1) * (.2 + .12 * s)
            rot = np.array(Euler((now * sp * .7 + s, now * sp + F["bar_count"] * .0, now * sp * .4)).to_matrix())
            fc = self.fcen[face[m]]
            n = fc / (np.linalg.norm(fc, axis=1, keepdims=True) + 1e-9)
            k = (.15 + .5 * s / 3) * F["kick_env"] * F["energy"] + self.shatter * (1.5 + s) * (.5 + .5 * np.sin(face[m] * 1.7))
            breathe = 1 + .1 * F["bass"] * (s == 1) + .08 * math.sin(now * .8 + s)
            p = self.base[m] * breathe + n * k[:, None] * 1.5
            co[m] = p @ rot.T
            out[m] = k
        g = .5 + .5 * F["energy"] + 2.5 * out + 1.2 * F["snare_env"] * (shell == (F["beat_count"] % 4))
        col = D.pal.array(shell / 4 + now * .03 + (face % 5) * .02 * (self.variant % 2), now)
        self.md.push(co, np.concatenate([col, g[:, None]], 1))
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=17, el=(0.0, .55), lens=35, roll=.5)


class Lasers(World3D):
    """LASERFAN / MOVINGHEADS: beams fanning from a rig over a wire floor; sweeps on the bar, flips pattern on the kick."""
    name = "LASERS"; flavors = {"psy": .6, "techno": 1.6, "peak": 1.2}; calm = .35
    BEAMS, LEN = 20, 60.0

    def __init__(self):
        super().__init__()
        verts, faces = [], []
        # each beam: a thin square tube from 0 to 1 along +Y (scaled per frame)
        for b in range(self.BEAMS):
            base = len(verts)
            for y in (0, 1):
                for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    verts.append((x, y, z))
            faces += [tuple(base + i for i in f) for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
        self.bv = np.array(verts, float)
        self.ob = wire_mesh_object("AEIOU_beams", self.coll, verts, faces, 0.0)
        self.md = MeshDriver(self.ob)
        # floor grid
        gx, gy = 40, 40
        fv = [((i - gx / 2) * 2.0, (j - gy / 2) * 2.0, 0) for j in range(gy + 1) for i in range(gx + 1)]
        ff = [(j * (gx + 1) + i, j * (gx + 1) + i + 1, (j + 1) * (gx + 1) + i + 1, (j + 1) * (gx + 1) + i) for j in range(gy) for i in range(gx)]
        self.fv = np.array(fv, float)
        self.floor = wire_mesh_object("AEIOU_laserfloor", self.coll, fv, ff, 0.025)
        self.fmd = MeshDriver(self.floor)
        self.pattern = 0; self.last_beat = -1

    def update(self, F, D, cam, now):
        from mathutils import Matrix
        if F["beat_count"] != self.last_beat:
            self.last_beat = F["beat_count"]
            if F["kick_env"] > .3 and F["beat_count"] % 4 == 0:
                self.pattern = (self.pattern + 1) % 4
        nb = self.BEAMS
        i = np.arange(nb); u = i / (nb - 1) - .5
        bar = F["bar_count"] + (F["bar_beat"] + F["beat_phase"]) / 4
        sweep = math.sin(bar * math.pi * .5)
        if self.pattern == 0:      # fan
            yaw = u * 1.6 + sweep * .4; pitch = .05 + .1 * np.cos(u * 6 + now)
        elif self.pattern == 1:    # parallel scan
            yaw = np.full(nb, sweep * .8); pitch = u * .5 + .1
        elif self.pattern == 2:    # cross / X
            yaw = np.where(i % 2, 1, -1) * (.3 + .6 * abs(sweep)) + u * .3; pitch = .12 + .05 * np.sin(now * 3 + i)
        else:                      # tunnel cone
            a = i / nb * TAU + now * .8
            yaw = np.cos(a) * .35; pitch = np.sin(a) * .35 + .1
        origin = np.array([0.0, -38.0, 6.0])
        thick = .025 + .02 * F["kick_env"]
        co = np.empty((nb * 8, 3))
        for b in range(nb):
            dirv = np.array([math.sin(yaw[b]) * math.cos(pitch[b]), math.cos(yaw[b]) * math.cos(pitch[b]), math.sin(pitch[b]) - .05])
            dirv /= np.linalg.norm(dirv)
            side = np.cross(dirv, [0, 0, 1]); side /= np.linalg.norm(side) + 1e-9
            up = np.cross(side, dirv)
            v = self.bv[b * 8:(b + 1) * 8]
            co[b * 8:(b + 1) * 8] = origin + np.outer(v[:, 1] * self.LEN, dirv) + np.outer(v[:, 0] * thick, side) + np.outer(v[:, 2] * thick, up)
        on = np.ones(nb)
        if F["state"] in ("breakdown",):
            on = (i % 4 == F["beat_count"] % 4).astype(float)
        strobe = .6 + 1.6 * F["kick_env"] + .6 * F["energy"]
        g = on * strobe * (1.1 if self.variant % 2 == 0 else .8)
        col = D.pal.array(u * .5 + now * .04, now)
        rgba = np.concatenate([col, g[:, None]], 1)
        self.md.push(co, np.repeat(rgba, 8, 0))
        # floor: lines light where the beats hit, wave on the bass
        fv = self.fv.copy()
        dd = np.hypot(fv[:, 0], fv[:, 1] + 20)
        fv[:, 2] = np.sin(dd * .4 - now * 2) * .25 * F["bass"]
        fg = .15 + .9 * np.exp(-((dd - F["beat_phase"] * 40) / 2) ** 2) * F["kick_env"]
        fcol = D.pal.array(dd / 60 + .5, now)
        self.fmd.push(fv, np.concatenate([fcol, fg[:, None]], 1))
        self.stage = dict(kind="fly", pos=(0, 14, 2.2), look=(0, -30, 6 + 2 * F["build"]), sway=(6, .8, 3), lens=22, roll=.3)


class Terrain(World3D):
    """TERRAIN / GRID: a wireframe landscape flown over at beat speed, a pulsing sun ring on the horizon."""
    name = "TERRAIN"; flavors = {"psy": 1.0, "techno": 1.2, "peak": .9}; calm = .7
    NX, NY, S = 56, 44, 1.2

    def __init__(self):
        super().__init__()
        nx, ny = self.NX, self.NY
        v = [((i - nx / 2) * self.S, j * self.S, 0) for j in range(ny + 1) for i in range(nx + 1)]
        f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
        self.v = np.array(v, float)
        self.ob = wire_mesh_object("AEIOU_terrain", self.coll, v, f, 0.03)
        self.md = MeshDriver(self.ob)
        # sun: concentric rings (faces)
        sv, sf = [], []
        for k in range(7):
            b = len(sv); r = 6 + k * 1.2
            sv += [(math.cos(a / 48 * TAU) * r, 0, math.sin(a / 48 * TAU) * r) for a in range(48)]
            sf.append(tuple(range(b, b + 48)))
        self.sv = np.array(sv, float)
        self.sun = wire_mesh_object("AEIOU_sun", self.coll, sv, sf, 0.12)
        self.smd = MeshDriver(self.sun)

    def update(self, F, D, cam, now):
        v = self.v.copy()
        travel = self.advance(D.B, self.S * (1.0 + .5 * F["energy"]))
        x, y = v[:, 0], v[:, 1] + travel
        valley = 1 - np.exp(-(x / 7) ** 2)
        h = (np.sin(x * .23 + self.seed) * np.cos(y * .19) * 2.2 + np.sin(x * .51 + y * .37) * .9 + np.sin(y * .11 - x * .07) * 1.6)
        h = h * valley * (1 + .6 * F["bass"]) + valley * 1.5
        if self.variant % 2:
            h += np.sin(np.hypot(x, v[:, 1]) * .6 - now * 4) * .4 * F["kick_env"]
        v[:, 2] = h
        g = (.25 + .2 * h / 4) * (1 - v[:, 1] / (self.NY * self.S)) ** .5 + 1.4 * np.exp(-((v[:, 1] - (1 - F["beat_phase"]) * 30) / 1.2) ** 2) * F["kick_env"]
        col = D.pal.array(h * .08 + y * .004, now)
        self.md.push(v, np.concatenate([col, g[:, None]], 1))
        sv = self.sv.copy() * (1 + .06 * F["kick_env"])
        sv[:, 1] = self.NY * self.S + 8; sv[:, 2] += 5
        k = np.repeat(np.arange(7), 48)
        sg = (1.6 - k * .15) * (.5 + .7 * F["energy"]) + 2 * F["kick_env"] * (k == F["beat_count"] % 7)
        scol = D.pal.array(.1 + k * .05 + now * .02, now)
        # synthwave sun: cut the lower half with horizontal gaps
        cut = (sv[:, 2] - 5 < 0) & (np.sin((sv[:, 2] - 5) * 2.5 + now * 2) < 0)
        sg = np.where(cut, 0, sg)
        self.smd.push(sv, np.concatenate([scol, sg[:, None]], 1))
        self.stage = dict(kind="fly", pos=(0, -2, 3.2 - F["build"]), look=(0, 30, 3.5), sway=(2.5, .6, 0), lens=22, roll=.4)


class Spectrum(World3D):
    """SPECTRUM / RINGS: the live 48-band spectrum as a mirrored halo of neon bars in 3 stacked rings."""
    name = "SPECTRUM"; flavors = {"psy": .8, "techno": 1.2, "peak": 1.3}; calm = .5
    RINGS = 3

    def __init__(self):
        super().__init__()
        nb = SPEC_N * 2
        verts, faces = [], []
        for r in range(self.RINGS):
            for b in range(nb):
                base = len(verts)
                verts += [(0, 0, 0)] * 4
                faces.append((base, base + 1, base + 2, base + 3))
        self.ob = wire_mesh_object("AEIOU_spectrum", self.coll, verts, faces, 0.035)
        self.md = MeshDriver(self.ob)

    def update(self, F, D, cam, now):
        nb = SPEC_N * 2
        spec = np.array(F["spectrum"])
        mir = np.concatenate([spec, spec[::-1]])
        co = np.zeros((self.RINGS * nb * 4, 3)); rgba = np.zeros((self.RINGS * nb * 4, 4))
        for r in range(self.RINGS):
            R = 4 + r * 2.6 + 1.5 * F["kick_env"] * (r == 0)
            rot = now * (.1 if r % 2 else -.07) + r
            a = np.arange(nb) / nb * TAU + rot
            w = TAU / nb * .35
            hgt = .15 + mir * (1.2 + .5 * r) * (1 + .3 * F["energy"])
            zc = (r - 1) * 1.6 + math.sin(now * .5 + r) * .4
            a0, a1 = a - w, a + w
            quad = np.stack([
                np.stack([np.cos(a0) * R, np.sin(a0) * R, np.full(nb, zc)], 1),
                np.stack([np.cos(a1) * R, np.sin(a1) * R, np.full(nb, zc)], 1),
                np.stack([np.cos(a1) * (R + hgt), np.sin(a1) * (R + hgt), np.full(nb, zc) + hgt * .3 * (self.variant % 2)], 1),
                np.stack([np.cos(a0) * (R + hgt), np.sin(a0) * (R + hgt), np.full(nb, zc) + hgt * .3 * (self.variant % 2)], 1)], 1)
            s = slice(r * nb * 4, (r + 1) * nb * 4)
            co[s] = quad.reshape(-1, 3)
            g = .25 + mir * 1.0 + .8 * F["snare_env"] * (r == 1) + .8 * F["hat_env"] * (r == 2)
            col = D.pal.array(np.arange(nb) / nb + r * .2 + now * .03, now)
            rgba[s] = np.repeat(np.concatenate([col, g[:, None]], 1), 4, 0)
        self.md.push(co, rgba)
        self.stage = dict(kind="orbit", target=(0, 0, 0), dist=22, el=(.65, .4), lens=28, roll=.6)


_MORE = os.path.join(HERE, "worlds_more.py")          # 10 more pattern designs (runs in this namespace)
exec(compile(open(_MORE, encoding="utf-8").read(), _MORE, "exec"))
# Patterns only: the real-life objects (DJ decks, sound system, disco ball, ferris wheel, jellyfish) and the party props
# with physics (props.py: rain / zero-g / fireworks + the bottle pack) are no longer part of the show.
_ENCL = os.path.join(HERE, "enclosure.py")            # the huge patterned shell around every world (camera stays inside)
exec(compile(open(_ENCL, encoding="utf-8").read(), _ENCL, "exec"))
DESIGNS_MORE = [W for W in MORE_WORLDS if W.name not in ("DJ DECKS", "SOUND SYSTEM", "DISCO BALL", "FERRIS WHEEL", "JELLYFISH")]
WORLDS = [Tunnel, Mandala, CubeField, Polyhedra, Lasers, Terrain, Spectrum] + DESIGNS_MORE


# ============================================================================ director
class Director:
    """Picks worlds and responds to the music like the browser director: drops = hard cut + flash + camera punch,
    kick_out = calm world, timbre/bass/layer changes = variation, track change = new world + palette,
    otherwise a gentle change every 2 phrases on a downbeat (dip through dark over a beat)."""

    def __init__(self, worlds, cam):
        self.worlds = worlds; self.cam = cam; self.pal = Palette()
        self.cur = worlds[0]; self.nxt = None
        self.fade = 1.0; self.trans = None; self.punch = 0.0; self.flash = 0.0
        self.last_change = -99.0; self.last_switch_bar = 0; self.flavor = None; self.history = []
        self.last_bar = -1; self.pending = None
        self.B = None; self.tprev = None; self.rig = CameraRig(cam)
        self.auto = True; self.hold_bar = -10 ** 9        # live keys: auto director on/off, hold after a manual pick
        self.encl = Enclosure()                           # the big shell around everything (key E / Shift+E)
        for w in worlds:
            w.show(w is self.cur)

    def pick(self, F, calm=None):
        fl = F["flavor"]
        cands = [w for w in self.worlds if w is not self.cur]
        weights = []
        for w in cands:
            s = w.flavors.get(fl, 1.0)
            if calm is not None:
                s *= math.exp(-((w.calm - calm) / .3) ** 2) + .05
            if w.name in self.history[-3:]:
                s *= .25
            weights.append(s)
        return random.choices(cands, weights)[0]

    def switch(self, w, now, hard):
        self.history.append(self.cur.name)
        if hard:
            self.cur.show(False); self.cur = w; w.vary(); w.show(True)
            self.fade = 1.0; self.trans = None
        else:
            self.trans = (now, w)       # fade out -> swap -> fade in
        self.last_change = now

    def can_auto(self):
        return self.auto and self.last_bar >= self.hold_bar

    def goto(self, w, now, hold_bars=16):
        """Manual pick (live keys): hard cut to world w, new camera path, auto director pauses for hold_bars."""
        if w is not self.cur:
            self.switch(w, now, hard=True)
        else:
            w.vary()
        self.rig.set_mode(self.B or 0.0, instant=True); self.rig.az0 += GOLDEN
        self.pending = None; self.last_switch_bar = self.last_bar
        self.hold_bar = self.last_bar + hold_bars
        self.flash = max(self.flash, .35)

    def force_drop(self, F, now):
        self.on_events(F, [("drop", now, {"how": "manual"})], now)

    def on_events(self, F, events, now):
        for ty, at, m in events:
            kind = m.get("kind") if isinstance(m, dict) else None
            if ty == "drop" or kind == "kick_return":
                if self.can_auto():
                    self.switch(self.pick(F, calm=0.2), now, hard=True)
                self.last_switch_bar = F["bar_count"] + (1 if F["beat_phase"] > .5 and F["bar_beat"] == 3 else 0)
                self.pending = None
                self.pal.set(F["flavor"], now - 1.4)
                self.punch = 1.0; self.flash = 1.0
                self.rig.on_drop(self.B)
            elif kind == "kick_out" or ty == "breakdown":
                self.pending = ("calm", None)
            elif ty == "track_change" or kind == "track_change":
                self.pal.set(F["flavor"], now); self.pending = ("new", None)
            elif kind in ("timbre_change", "bass_change", "layer_in", "layer_out"):
                if now - self.last_change > 6:
                    self.cur.vary(); self.pal.set(F["flavor"], now); self.last_change = now
                    self.rig.set_mode(self.B)
            elif ty == "lift":
                self.punch = max(self.punch, .6)

    def clock(self, F, now):
        """Smoothed music clock B (beats): runs at the tempo, phase-locks gently to the reported beat position,
        and on a big jump (track change / re-anchor) realigns while the camera cross-fades the two timelines."""
        target = F["beat_count"] + F["beat_phase"]
        dt = 0.0 if self.tprev is None else clamp(now - self.tprev, 0.0, 0.1)
        self.tprev = now
        if self.B is None:
            self.B = target
            return dt
        self.B += dt * F["bpm"] / 60.0
        err = target - self.B
        if abs(err) > 1.0:
            old = self.B
            self.B = target + 32 * math.ceil((self.B - target) / 32)    # keep phrase alignment, never run backwards
            self.rig.on_resync(self.B, old - self.B)
        else:
            self.B += err * min(1.0, dt * 4)
        return dt

    def step(self, F, events, now):
        dt = self.clock(F, now)
        if F["flavor"] != self.flavor:
            self.flavor = F["flavor"]; self.pal.set(self.flavor, now)
        self.on_events(F, events, now)
        # bar clock: queued changes land on the next downbeat; long holds evolve every 2 phrases (16 bars)
        if F["bar_count"] != self.last_bar:
            self.last_bar = F["bar_count"]
            if F["bar_count"] < self.last_switch_bar:        # reactor re-anchored its bar counter
                self.last_switch_bar = F["bar_count"]
            if not self.can_auto():
                self.pending = None
            elif self.pending and self.trans is None:
                kind, _ = self.pending; self.pending = None
                self.switch(self.pick(F, calm=.85 if kind == "calm" else None), now, hard=False)
                self.last_switch_bar = F["bar_count"]
            elif F["bar_count"] - self.last_switch_bar >= 16 and self.trans is None and F["state"] != "build":
                self.switch(self.pick(F), now, hard=False); self.last_switch_bar = F["bar_count"]
        if self.trans:
            t0, w = self.trans
            spb = 60.0 / max(60.0, F["bpm"])
            k = (now - t0) / (spb * 2)
            if k < .5:
                self.fade = 1 - smooth(k * 2)
            else:
                if self.cur is not w:
                    self.cur.show(False); self.cur = w; w.vary(); w.show(True)
                    self.rig.set_mode(self.B, instant=True); self.rig.az0 += GOLDEN
                self.fade = smooth((k - .5) * 2)
                if k >= 1:
                    self.fade = 1.0; self.trans = None
        self.punch *= math.exp(-dt * 4); self.flash *= math.exp(-dt * 9)
        master = self.fade * (0.0 if F["silence"] else 1.0)
        master *= (1 + 2.5 * self.flash) * (.55 + .45 * clamp(F["level"] * 1.6 + .25))
        self.master = master
        self.cur.update(F, self, self.cam, now)
        self.rig.apply(self.cur.stage, F, self.B, dt, self)
        self.encl.update(F, self, now, dt)
        self.encl.contain(self.cam)
        for ob in self.cur.coll.objects:
            if not ob.get("aeiou_own"):                  # prop objects set their own colour (x master)
                ob.color = (1, 1, 1, master)


# ============================================================================ show runtime
class Show:
    def __init__(self, scene):
        self.scene = scene
        cam = bpy.data.objects.get("AEIOU_cam")
        if cam is None:
            cd = bpy.data.cameras.new("AEIOU_cam"); cd.clip_start = .05; cd.clip_end = 300
            cam = bpy.data.objects.new("AEIOU_cam", cd); scene.collection.objects.link(cam)
        scene.camera = cam
        self.cam = cam
        self.worlds = [W() for W in WORLDS]
        self.director = Director(self.worlds, cam)
        self.demo = DemoSong()
        self.reactor = None
        self.source = "demo"
        n0 = 7
        self.groups = [("classic", 0, n0), ("designs", n0, len(self.worlds))]
        self.hud = {"on": True, "help": False, "msg": "", "t": -99.0, "last": None}
        self.F = None

    def start_reactor(self):
        self.reactor = ReactorClient(); self.reactor.start()

    def tick(self, now):
        F, ev = (None, [])
        if self.reactor:
            F, ev = self.reactor.take(now)
        if F is None:
            F, ev = self.demo.step(now)
        self.source = F["source"]
        self.F = F
        self.director.step(F, ev, now)
        cur = self.director.cur
        if cur is not self.hud["last"]:
            self.hud["last"] = cur
            self.say(self.world_label(cur), now)
        return F

    # ---- live controls -------------------------------------------------------------------------------
    def group_of(self, i):
        return next(g for g in self.groups if g[1] <= i < g[2])

    def world_label(self, w):
        i = self.worlds.index(w)
        return f"{i + 1}/{len(self.worlds)}  {w.name}   [{self.group_of(i)[0]}]"

    def say(self, msg, now=None):
        self.hud["msg"] = msg; self.hud["t"] = time.perf_counter() if now is None else now

    def key(self, k, shift=False, ctrl=False):
        """Live keyboard: returns True when the key was used."""
        D = self.director; now = time.perf_counter(); W = self.worlds
        i = W.index(D.cur)
        digits = {"ONE": 1, "TWO": 2, "THREE": 3, "FOUR": 4, "FIVE": 5, "SIX": 6, "SEVEN": 7, "EIGHT": 8, "NINE": 9, "ZERO": 10}
        if k in ("RIGHT_ARROW", "PAGE_DOWN"):
            D.goto(W[(i + 1) % len(W)], now)
        elif k in ("LEFT_ARROW", "PAGE_UP"):
            D.goto(W[(i - 1) % len(W)], now)
        elif k in ("UP_ARROW", "DOWN_ARROW"):
            gi = self.groups.index(self.group_of(i))
            g = self.groups[(gi + (1 if k == "DOWN_ARROW" else -1)) % len(self.groups)]
            D.goto(W[g[1]], now)
        elif k in digits:
            n = digits[k] + (10 if shift else 0) + (20 if ctrl else 0)
            if n > len(W):
                return True
            D.goto(W[n - 1], now)
        elif k == "SPACE":
            D.goto(random.choice([w for w in W if w is not D.cur]), now)
        elif k == "A":
            D.auto = not D.auto; D.hold_bar = -10 ** 9
            self.say("AUTO director ON - follows the music" if D.auto else "AUTO director OFF - you choose", now); return True
        elif k == "C":
            D.rig.set_mode(D.B or 0.0); self.say("camera path: " + D.rig.mode, now); return True
        elif k == "I":
            if shift:
                D.rig.dives_on = not D.rig.dives_on; self.say("dives into the models " + ("ON" if D.rig.dives_on else "OFF"), now)
            elif self.F is not None:
                D.rig.plan_dive(D.B or 0.0, self.F); self.say("dive: " + D.rig.dive["kind"], now)
            return True
        elif k == "E":
            if shift:
                D.encl.show(not D.encl.on); self.say("enclosure " + ("ON" if D.encl.on else "OFF"), now)
            else:
                D.encl.morph(D.B or 0.0, 4.0); self.say("enclosure: new shape", now)
            return True
        elif k == "F":
            D.rig.fpv = not D.rig.fpv; D.rig.dp = None
            self.say("FPV drone camera " + ("ON" if D.rig.fpv else "OFF (cinema camera)"), now); return True
        elif k == "M":
            ms = [.5, 1.0, 1.5, 2.0, 0.0]
            D.rig.motion = ms[(ms.index(D.rig.motion) + 1) % len(ms)] if D.rig.motion in ms else 1.0
            self.say(f"camera motion x{D.rig.motion:g}" + ("  (paths only)" if D.rig.motion == 0 else ""), now); return True
        elif k == "V":
            D.cur.vary(); D.pal.set(D.flavor or "psy", now); self.say(D.cur.name + "  - variation", now); return True
        elif k in ("RET", "NUMPAD_ENTER", "D"):
            if self.F is not None:
                D.force_drop(self.F, now)
            self.say("DROP", now); return True
        elif k == "H":
            self.hud["on"] = not self.hud["on"]; return True
        elif k in ("F1", "SLASH"):
            self.hud["help"] = not self.hud["help"]; self.hud["on"] = True; return True
        else:
            return False
        self.hud["last"] = D.cur
        self.say(self.world_label(D.cur) + ("   (auto resumes in 16 bars)" if D.auto else "   (auto OFF)"), now)
        return True


def build():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    sc = bpy.context.scene
    setup_render(sc)
    show = Show(sc)
    show.tick(time.perf_counter())
    return show


# ---------------------------------------------------------------------------- live (GUI)
_SHOW = None


def _setup_view():
    for win in bpy.context.window_manager.windows:
        scr = win.screen
        areas = [a for a in scr.areas if a.type == "VIEW_3D"]
        if not areas:
            big = max(scr.areas, key=lambda a: a.width * a.height)
            big.type = "VIEW_3D"; areas = [big]
        area = max(areas, key=lambda a: a.width * a.height)
        sp = area.spaces.active
        sp.shading.type = "RENDERED"
        sp.shading.use_compositor = "ALWAYS"
        sp.overlay.show_overlays = False
        sp.show_gizmo = False
        sp.region_3d.view_perspective = "CAMERA"
        sp.lock_camera = False
        for attr in ("show_region_header", "show_region_toolbar", "show_region_ui", "show_region_tool_header"):
            if hasattr(sp, attr):
                setattr(sp, attr, False)
        region = next(r for r in area.regions if r.type == "WINDOW")
        with bpy.context.temp_override(window=win, area=area, region=region):
            try:
                bpy.ops.screen.screen_full_area(use_hide_panels=True)
            except Exception as e:
                print("[aeiou3d] full area:", e)
        # after going full-area the area object changes; fit the camera frame to the view
        for a in win.screen.areas:
            if a.type == "VIEW_3D":
                r = next(r for r in a.regions if r.type == "WINDOW")
                a.spaces.active.region_3d.view_camera_zoom = 0
                with bpy.context.temp_override(window=win, area=a, region=r):
                    try:
                        bpy.ops.view3d.view_center_camera()
                    except Exception:
                        pass
        break


HELP = ["RIGHT / LEFT   next / previous world          UP / DOWN   jump group (classic, designs)",
        "1-9, 0   world 1-10     Shift+digit 11-17          SPACE   random world",
        "A   auto director on/off      C   new camera path      M   camera motion x0.5/1/1.5/2/off      I   dive into the model (Shift+I auto on/off)      F   FPV drone on/off      E   new shell shape (Shift+E on/off)      V   variation + palette",
        "ENTER or D   drop          H   hide text          F1 or /   this help          Ctrl+Alt+Space   Blender UI"]


class AEIOU_OT_live_keys(bpy.types.Operator):
    """Keyboard control of the live show (runs while the show is open)."""
    bl_idname = "aeiou.live_keys"
    bl_label = "AEIOU live keys"

    def modal(self, context, event):
        if _SHOW is None:
            return {"CANCELLED"}
        if event.value != "PRESS" or event.alt:
            return {"PASS_THROUGH"}
        try:
            used = _SHOW.key(event.type, shift=event.shift, ctrl=event.ctrl)
        except Exception:
            import traceback; traceback.print_exc(); used = False
        if used:
            if context.screen:
                for a in context.screen.areas:
                    a.tag_redraw()
            return {"RUNNING_MODAL"}
        return {"PASS_THROUGH"}

    def invoke(self, context, event):
        context.window_manager.modal_handler_add(self)
        return {"RUNNING_MODAL"}


def _draw_hud():
    if _SHOW is None or not _SHOW.hud["on"]:
        return
    import blf
    hud = _SHOW.hud
    age = time.perf_counter() - hud["t"]
    font = 0
    if hud["help"]:
        blf.size(font, 17)
        for n, line in enumerate(HELP):
            blf.position(font, 30, 80 + (len(HELP) - n) * 26, 0)
            blf.color(font, .85, .95, 1, .9)
            blf.draw(font, line)
    a = 1.0 if age < 2.5 else max(0.0, 1 - (age - 2.5) / 1.0)
    if a > 0 and hud["msg"]:
        blf.size(font, 26)
        blf.position(font, 30, 34, 0)
        blf.color(font, 1, 1, 1, a)
        blf.draw(font, hud["msg"])


_HUD_HANDLE = None


def _start_controls():
    global _HUD_HANDLE
    try:
        bpy.utils.register_class(AEIOU_OT_live_keys)
    except ValueError:
        pass
    if _HUD_HANDLE is None:
        _HUD_HANDLE = bpy.types.SpaceView3D.draw_handler_add(_draw_hud, (), "WINDOW", "POST_PIXEL")
    win = bpy.context.window_manager.windows[0]
    area = next((a for a in win.screen.areas if a.type == "VIEW_3D"), None)
    region = next((r for r in area.regions if r.type == "WINDOW"), None) if area else None
    with bpy.context.temp_override(window=win, area=area, region=region):
        bpy.ops.aeiou.live_keys("INVOKE_DEFAULT")
    _SHOW.hud["help"] = True
    _SHOW.say("AEIOU 3D  -  " + _SHOW.world_label(_SHOW.director.cur))
    bpy.app.timers.register(lambda: (_SHOW.hud.update(help=False), None)[1], first_interval=10.0)
    print("[aeiou3d] live keys on: arrows / numbers / Space / A / C / M / I / F / E / V / Enter / H / F1", flush=True)


_stats = {"n": 0, "t0": 0.0}


def _timer():
    global _SHOW
    try:
        now = time.perf_counter()
        F = _SHOW.tick(now)
        _stats["n"] += 1
        if now - _stats["t0"] > 5:
            fps = _stats["n"] / (now - _stats["t0"]) if _stats["t0"] else 0
            print(f"[aeiou3d] {F['source']:7s} bpm={F['bpm']:.0f} {F['flavor']:6s} {F['state']:9s} world={_SHOW.director.cur.name:10s} cam={_SHOW.director.rig.mode:9s} spin={_SHOW.director.rig.spin_rate * F['bpm'] / 60 * 57.3:3.0f}deg/s ticks/s={fps:.0f}", flush=True)
            _stats["n"] = 0; _stats["t0"] = now
    except Exception as e:
        import traceback; traceback.print_exc(); sys.stdout.flush()
    return 1 / 60


def live():
    global _SHOW
    sc = bpy.context.scene
    _SHOW = build()                     # models are procedural: always rebuilt from this file
    _SHOW.start_reactor()
    sc.eevee.taa_samples = 1            # live: no viewport accumulation, every frame is new anyway
    bpy.app.timers.register(lambda: (_setup_view(), _start_controls(), None)[2], first_interval=0.5)
    bpy.app.timers.register(_timer, first_interval=1.0, persistent=True)
    print("[aeiou3d] live show running. Reactor: ws://%s:%d (falls back to the demo song)." % REACTOR, flush=True)


# ---------------------------------------------------------------------------- offline test frames
def render(out_dir, seconds=8.0, fps=24, start=0.0, res=(960, 540)):
    show = build()
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.eevee.taa_render_samples = 4
    os.makedirs(out_dir, exist_ok=True)
    t0 = time.perf_counter()
    show.demo.t0 = t0 - start
    n = int(seconds * fps)
    for i in range(n):
        now = t0 + i / fps
        F = show.tick(now)
        sc.render.filepath = os.path.join(out_dir, f"f{i:04d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[aeiou3d] frame {i+1}/{n} t={start + i / fps:.2f}s {F['state']} world={show.director.cur.name} cam={show.director.rig.mode}")


def only_world(name):
    """For checks: force one world (render mode)."""
    pass


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    mode = argv[0] if argv else "live"
    if mode == "build":
        build()
        bpy.ops.wm.save_as_mainfile(filepath=BLEND)
        print("[aeiou3d] saved", BLEND)
    elif mode == "render":
        out = argv[1] if len(argv) > 1 else os.path.join(HERE, "renders")
        render(out, float(argv[2]) if len(argv) > 2 else 8.0, int(argv[3]) if len(argv) > 3 else 24,
               float(argv[4]) if len(argv) > 4 else 0.0)
    elif mode == "still":
        # still OUT_DIR [NAME,NAME..] : one frame per world (2 s of demo music first), demo music at a groove moment
        out = argv[1] if len(argv) > 1 else os.path.join(HERE, "renders")
        only = set(argv[2].split(",")) if len(argv) > 2 else None
        show = build(); sc = bpy.context.scene
        sc.render.resolution_x, sc.render.resolution_y = 960, 540
        sc.eevee.taa_render_samples = 4
        os.makedirs(out, exist_ok=True)
        t0 = time.perf_counter(); show.demo.t0 = t0 - 3.0
        D = show.director
        for wi, w in enumerate(show.worlds):
            if only and w.name not in only:
                continue
            for x in show.worlds:
                x.show(x is w)
            show.demo.t0 = t0 + wi * 2 - 12.0            # every still sees the same groove (bar ~7, kicks on)
            for k in range(120):
                D.cur = w; D.trans = None; D.pending = None; D.last_switch_bar = 10 ** 9
                F = show.tick(t0 + wi * 2 + k / 60)
            for x in show.worlds:
                x.show(x is w)
            for ob in [o for o in w.coll.objects if not o.get("aeiou_own")]:
                ob.color = (1, 1, 1, 1)
            sc.render.filepath = os.path.join(out, w.name.replace(" ", "_") + ".png")
            bpy.ops.render.render(write_still=True)
            print("[aeiou3d] still", w.name)
    else:
        live()
