"""Maker and model names as raised metal letters, ready to be wrapped onto a tank.
Set in Archivo, this site's own typeface (OFL). They name the bike; they are not the makers' badges.
Letters are 1 high, stand on z = 0 and are cut into narrow slices so they can bend. Run: python names.py <font.woff2> <out.glb>"""
import sys, os, math
import bpy, bmesh
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

WORDS = {'honda': 'HONDA', 'royal-enfield': 'ROYAL ENFIELD', 'triumph': 'TRIUMPH', 'cb350rs': 'CB350RS', 'hness': "H'NESS CB350", 'meteor350': 'METEOR 350',
         'classic350': 'CLASSIC 350', 'bullet350': 'BULLET 350', 'hunter350': 'HUNTER 350', 'scrambler400x': 'SCRAMBLER 400 X', 'speed400': 'SPEED 400'}
f = TTFont(sys.argv[1])
f.flavor = None
ax = {a.axisTag: (a.minValue, a.maxValue) for a in f['fvar'].axes}
print('axes', ax)
want = {'wght': 640, 'wdth': 118}
f = instantiateVariableFont(f, {k: max(lo, min(hi, want.get(k, lo))) for k, (lo, hi) in ax.items()})
f.save('/tmp/plate.ttf')
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
font = bpy.data.fonts.load('/tmp/plate.ttf')
for name, word in WORDS.items():
    c = bpy.data.curves.new(name, 'FONT')
    c.body, c.font = word, font
    c.align_x = 'CENTER'
    c.space_character = 1.16
    c.size = 1
    big = name in ('honda', 'royal-enfield', 'triumph')
    c.resolution_u = 3 if big else 2
    o = bpy.data.objects.new(name, c)
    S.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    zs = [v.co.y for v in me.vertices]
    cap = max(zs) - min(zs)
    bpy.data.meshes.remove(me)
    k = 1 / cap
    # flat face, a wide soft edge, straight sides: like a zinc casting that was polished
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = .062 / k, .034 / k, 2 if big else 1, -.02 / k
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new()
    bm.from_mesh(me)
    y0 = min(v.co.y for v in bm.verts)
    x0, x1 = min(v.co.x for v in bm.verts), max(v.co.x for v in bm.verts)
    for v in bm.verts:
        v.co = ((v.co.x - (x0 + x1) / 2) * k, (v.co.y - y0) * k - .5, v.co.z * k)
    z0 = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= z0
    # nobody sees the back
    bmesh.ops.delete(bm, geom=[q for q in bm.faces if q.normal.z < -.5], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008)
    w = (x1 - x0) * k
    cut = .5 if big else 1.6
    for i in range(1, int(w / cut)):
        g = list(bm.verts) + list(bm.edges) + list(bm.faces)
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=(-w / 2 + i * cut, 0, 0), plane_no=(1, 0, 0))
    bmesh.ops.triangulate(bm, faces=bm.faces)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    ob = bpy.data.objects.new(name, out)
    bpy.data.objects.remove(o)
    S.collection.objects.link(ob)
    ob.name = name
    out.polygons.foreach_set('use_smooth', [True] * len(out.polygons))
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(32))
    print(name, len(out.polygons), 'triangles, width', round(w, 2))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=sys.argv[2], export_format='GLB', use_selection=True, export_yup=False, export_apply=True, export_materials='NONE', export_texcoords=False, export_animations=False)
