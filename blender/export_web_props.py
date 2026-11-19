"""Export the high-quality prop models for the web version: blender -b --python blender/export_web_props.py"""
import os, sys, importlib.util, bpy, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("a3", os.path.join(HERE, "aeiou3d.py"))
a3 = importlib.util.module_from_spec(spec); sys.argv = ["x"]; spec.loader.exec_module(a3)
bpy.ops.wm.read_factory_settings(use_empty=True)
coll = bpy.context.scene.collection
names = []
for kind in [k for k in a3.HQ_MODELS if not k.startswith("x_")]:
    sc = a3.PROP_TYPES[kind][1]
    a3._HQ_CACHE.clear()
    me, mh = a3.hq_meshes(kind, sc)
    for tag, m in (("", me), ("_hot", mh)):
        if m is None: continue
        m.color_attributes.active_color = m.color_attributes["glow"]
        ob = bpy.data.objects.new(kind + tag, m); coll.objects.link(ob); names.append(kind + tag)
# hookah mouthpiece
mp = a3.Mesh3(); a3.lathe(mp, [(0, 0, 's'), (.05, 0, 's'), (.045, .14), (.025, .26, 's'), (0, .27, 's')], a3.GOLD, n=24)
m = a3._to_bmesh_data("mouthpiece", mp, a3.PROP_TYPES["hookah"][1]); m.color_attributes.active_color = m.color_attributes["glow"]
ob = bpy.data.objects.new("mouthpiece", m); coll.objects.link(ob); names.append("mouthpiece")
out = os.path.join(os.path.dirname(HERE), "web3d", "assets", "props.glb")
kw = dict(filepath=out, export_format="GLB", export_materials="NONE", export_normals=True, export_apply=False)
try:
    bpy.ops.export_scene.gltf(export_vertex_color="ACTIVE", **kw)
except TypeError:
    bpy.ops.export_scene.gltf(export_colors=True, **kw)
print("EXPORTED", len(names), names)
