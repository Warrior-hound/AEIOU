"""AEIOU 3D - EXTERNAL MODEL PACKS (executed in aeiou3d.py's namespace by props.py, after prop_physics.py).

Liquor bottles: "20 Liquor bottles" by Yannick Deharo, https://sketchfab.com/3d-models/20-liquor-bottles-4729b1cfa5b74db68924190242f8ac76
licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Download it from Sketchfab (glTF or FBX) and
put it in blender/assets/ as liquor_bottles.glb (or .gltf / .fbx / .obj). Without the file the show uses its own bottle.

What the importer does (once, at build time):
  * imports the file, groups its mesh objects into individual bottles (pieces whose footprints overlap = one bottle)
  * keeps the GEOMETRY only (textures / brand labels are dropped; the show lights everything in its own neon)
  * normalises the set (median height = the show's bottle), stands every bottle on its base, centres it
  * lights it as neon glass: liquid below the fill line, glass above, the cap as metal; smooth shading + subdivision
  * measures its outline to build the physics shape: body capsule, neck capsule and a flat base ring
"""

BOTTLE_PACK_NAMES = ("liquor_bottles.glb", "liquor_bottles.gltf", "liquor_bottles.fbx", "liquor_bottles.obj")
EXT_BOTTLES = None


def _pack_path():
    over = os.environ.get("AEIOU_BOTTLES")
    if over and os.path.exists(over):
        return over
    for n in BOTTLE_PACK_NAMES:
        p = os.path.join(HERE, "assets", n)
        if os.path.exists(p):
            return p
    return None


def _import_file(path):
    before = set(bpy.data.objects)
    ext = os.path.splitext(path)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    else:
        bpy.ops.wm.obj_import(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def _mesh_world(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg); me = ev.to_mesh()
    n = len(me.vertices)
    co = np.zeros(n * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    M = np.array(ob.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]
    faces = [tuple(p.vertices) for p in me.polygons]
    ev.to_mesh_clear()
    return co, faces


def external_bottles():
    """-> list of kind names ('x_bottle_00' ...) registered in PROP_TYPES / PHYS / HQ_MODELS (empty without the pack)."""
    global EXT_BOTTLES
    if EXT_BOTTLES is not None:
        return EXT_BOTTLES
    EXT_BOTTLES = []
    path = _pack_path()
    if not path:
        return EXT_BOTTLES
    try:
        new = _import_file(path)
    except Exception as e:
        print("[aeiou3d] bottle pack import failed:", e)
        return EXT_BOTTLES
    meshes = [o for o in new if o.type == "MESH"]
    parts = []
    for o in meshes:
        co, f = _mesh_world(o)
        if len(co) >= 8 and f:
            parts.append((co, f))
    # group pieces (glass, liquid, label, cap...) into bottles: overlapping XY footprints
    n = len(parts); parent = list(range(n))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]; a = parent[a]
        return a
    bb = [(c[:, :2].min(0), c[:, :2].max(0)) for c, _ in parts]
    for a in range(n):
        for b in range(a + 1, n):
            (amin, amax), (bmin, bmax) = bb[a], bb[b]
            if (amin <= bmax).all() and (bmin <= amax).all():
                parent[find(a)] = find(b)
    groups = {}
    for a in range(n):
        groups.setdefault(find(a), []).append(a)
    bottles = []
    for idx in groups.values():
        V, Fc = [], []
        for a in idx:
            co, f = parts[a]; b0 = len(V); V += list(co); Fc += [tuple(b0 + i for i in fc) for fc in f]
        V = np.array(V, float)
        if np.ptp(V[:, 2]) < 1e-6:
            continue
        # weld vertices split at UV / normal seams (otherwise smoothing tears the surface open at every seam)
        tol = np.ptp(V, axis=0).max() * 1e-4
        key = np.round(V / tol).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.ravel()
        V = V[first]
        F2 = []
        for f in Fc:
            g = []
            for i in f:
                j = int(inv[i])
                if not g or g[-1] != j:
                    g.append(j)
            if len(g) > 2 and g[0] == g[-1]:
                g.pop()
            if len(set(g)) >= 3:
                F2.append(tuple(g))
        bottles.append((V, F2))
    # remove the imported scene objects (we keep our own copies of the geometry)
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    if not bottles:
        return EXT_BOTTLES
    heights = [np.ptp(V[:, 2]) for V, _ in bottles]
    k = 2.35 / float(np.median(heights))
    bottles.sort(key=lambda b: b[0][:, 0].mean())
    for bi, (V, Fc) in enumerate(bottles):
        V = V * k
        V[:, :2] -= (V[:, :2].min(0) + V[:, :2].max(0)) / 2
        V[:, 2] -= V[:, 2].min(); H = V[:, 2].max()
        V[:, 2] -= 1.1                                         # base at z = -1.1, like the show's own bottle
        # outline -> physics: radius per height slice
        zs = np.linspace(-1.1, H - 1.1, 25); rad = []
        r_all = np.hypot(V[:, 0], V[:, 1])
        for z0, z1 in zip(zs, zs[1:]):
            m = (V[:, 2] >= z0) & (V[:, 2] <= z1)
            rad.append(r_all[m].max() if m.any() else 0.0)
        rad = np.array(rad); zc = (zs[:-1] + zs[1:]) / 2
        rb = float(rad.max())
        sh = next((zc[j] for j in range(len(rad)) if zc[j] > zc[int(rad.argmax())] and rad[j] < .6 * rb), zc[-1])
        neck = rad[zc > sh]; rn = float(np.median(neck)) if len(neck) else rb * .3
        top = H - 1.1
        caps = [((0, 0, -1.1 + rb), (0, 0, max(-1.1 + rb, sh - .3 * rb)), rb, 1.4)]
        if top - sh > rn * 2:
            caps.append(((0, 0, sh), (0, 0, top - rn), rn, .6))
        caps += [((.72 * rb * math.cos(a), .72 * rb * math.sin(a), -1.1 + .22 * rb),) * 2 + (.22 * rb, 1.4) for a in (0, TAU / 3, 2 * TAU / 3)]
        fill = -1.1 + (sh + 1.1) * random.uniform(.45, .8)
        capz = top - (top - sh) * .25

        def zone(p, fill=fill, capz=capz):
            return METAL if p[2] > capz else (LIQUID if p[2] < fill else GLASS)
        name = f"x_bottle_{bi:02d}"

        def model(m, h, V=V, Fc=Fc, zone=zone):
            m.add(V, Fc, zone)
        HQ_MODELS[name] = model
        PROP_TYPES[name] = ("ext", 1.3, rb + .2, random.random(), None)
        PHYS[name] = dict(caps=caps, dens=1.0, e=.4, mu=.3, drag=.0012)
        EXT_BOTTLES.append(name)
    print(f"[aeiou3d] bottle pack: {len(EXT_BOTTLES)} bottles from {os.path.basename(path)}", flush=True)
    return EXT_BOTTLES


def bottle_cast(n):
    """n different bottles: from the pack if present (a fresh random pick each build), else the show's own."""
    ext = external_bottles()
    return random.sample(ext, min(n, len(ext))) + ["bottle"] * max(0, n - len(ext)) if ext else ["bottle"] * n
