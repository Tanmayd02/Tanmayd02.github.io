"""Builds a bike in Blender and writes raw .glb files, one per detail level.

    python export.py cb350rs [--lod 0 1 2] [--out DIR] [--only part,part] [--no-bake] [--blend]

scripts/models.js then compresses them into src/assets/models/. Needs Blender's Python module: pip install bpy scipy
"""
import argparse
import importlib.util
import json
import math
import os
import sys
import time

import numpy as np
import bpy
import addon_utils
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa
from assemblies import ASSEMBLY  # noqa

SURF = {  # name: colour (sRGB hex), roughness, metalness, extras
    'paint': ('paint.tank', 0x9D0A14, 0.34, 0.55, dict(coat=1)),
    'panel': ('paint.panel', 0x9D0A14, 0.34, 0.55, dict(coat=1)),
    'guard': ('paint.guard', 0x17181A, 0.45, 0.3, dict(coat=0.6)),
    'accent': ('paint.accent', 0xC9CCD0, 0.4, 0.2, dict(two=True)),
    'rim': ('paint.rim', 0x121315, 0.5, 0.0, dict(coat=0.2)),
    'caliper': ('paint.caliper', 0x17181A, 0.45, 0.2, dict(coat=0.3)),
    'seat': ('paint.seat', 0x18181A, 0.72, 0.0, dict(tex='leather', depth=0.55)),
    'patch': ('patch', 0x0E0F10, 0.34, 0.1, dict(coat=0.8, two=True)),
    'black': ('black', 0x121315, 0.44, 0.0, dict(coat=0.3)),
    'glossblack': ('black.gloss', 0x101214, 0.24, 0.0, dict(coat=0.6)),
    'fork': ('fork', 0x141517, 0.42, 0.0, dict(coat=0.2)),
    'satin': ('satin', 0x1B1C1E, 0.5, 0.0, {}),
    'plastic': ('plastic', 0x141516, 0.7, 0.0, dict(tex='grain', depth=0.25)),
    'rubber': ('rubber', 0x151617, 0.84, 0.0, {}),
    'tyre': ('tyre', 0x1D1E1F, 0.9, 0.0, dict(tex='tread', depth=1.0, col='tread_c')),
    'engine': ('engine', 0x101112, 0.66, 0.0, dict(tex='grain', depth=0.5)),
    'cover': ('cover', 0x141517, 0.44, 0.0, dict(tex='grain', depth=0.25, coat=0.15)),
    'fin': ('fin', 0xC4C7CA, 0.28, 0.95, dict(two=True)),
    'cap': ('cap', 0xE6E7E9, 0.36, 0.9, {}),
    'polish': ('polish', 0xDADDE0, 0.24, 0.95, {}),
    'reflex': ('reflex', 0xA84A08, 0.25, 0.0, {}),
    'alu': ('alu', 0xB4B7BB, 0.34, 0.92, {}),
    'steel': ('steel', 0x9A9DA1, 0.3, 0.95, {}),
    'spring': ('spring', 0x131415, 0.34, 0.0, {}),
    'chrome': ('chrome', 0xE9EBEE, 0.07, 1.0, {}),
    'dark': ('dark', 0x3E4144, 0.4, 0.85, {}),
    'bar': ('bar', 0x8A857A, 0.36, 0.8, {}),
    'disc': ('disc', 0xD2D5D8, 0.42, 0.8, {}),
    'exhaust': ('exhaust', 0x151617, 0.55, 0.0, dict(tex='grain', depth=0.12)),
    'header': ('header', 0x161718, 0.5, 0.0, {}),
    'sump': ('sump', 0xA9ACB0, 0.42, 0.85, {}),
    'stitch': ('stitch', 0x4A4B4E, 0.8, 0.0, {}),
    'wire': ('wire', 0x101112, 0.62, 0.0, {}),
    'void': ('void', 0x040405, 0.9, 0.0, {}),
    'glass': ('glass', 0xFFFFFF, 0.04, 0.0, dict(alpha=0.16)),
    'lens': ('lens', 0xF2F0EA, 0.08, 0.0, dict(alpha=0.55)),
    'mirror': ('mirror', 0xF2F6F8, 0.12, 1.0, {}),
    'reflector': ('reflector', 0xC9CDD2, 0.22, 0.9, dict(two=True)),
    'frost': ('frost', 0x8F9499, 0.35, 0.0, {}),
    'lamp': ('lamp', 0xFFFFFF, 0.3, 0.0, dict(glow=0xFFF4DE)),
    'drl': ('drl', 0xFFFFFF, 0.3, 0.0, dict(glow=0xFFFFFF)),
    'red': ('red', 0x8E0F12, 0.2, 0.0, dict(glow=0xFF1A1A)),
    'red_plain': ('red.plain', 0x9A1216, 0.3, 0.0, {}),
    'amber': ('amber', 0xC96A0C, 0.3, 0.0, dict(glow=0xFF8A00)),
}

BASE = dict(SURF)


def lin(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


# ---------------------------------------------------------------- textures, drawn here so they are ours to give away
def normal_from(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def blur(h, s):
    f = np.fft.rfft2(h)
    y = np.fft.fftfreq(h.shape[0])[:, None]
    x = np.fft.rfftfreq(h.shape[1])[None]
    return np.fft.irfft2(f * np.exp(-2 * (np.pi * s) ** 2 * (x * x + y * y)), h.shape)


def seg_dist(X, Y, a, b, px, py):
    """distance to a line segment on a tile that repeats in x"""
    d = np.full(X.shape, 1e9)
    for o in (-1, 0, 1):
        ax, ay, bx, by = (a[0] + o) * px, a[1] * py, (b[0] + o) * px, b[1] * py
        t = np.clip(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / max((bx - ax) ** 2 + (by - ay) ** 2, 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(X - ax - t * (bx - ax), Y - ay - t * (by - ay)))
    return d


def textures(tread='road'):
    rng = np.random.default_rng(350)
    T = {}
    h = blur(rng.standard_normal((256, 256)), 1.3)
    T['grain'] = normal_from(h / h.std(), 0.22)
    # leather: cells
    n = 256
    p = rng.random((420, 2)) * n
    Y, X = np.mgrid[0:n, 0:n]
    d1 = np.full((n, n), 1e9)
    d2 = d1.copy()
    for q in p:
        dx = np.abs(X - q[0])
        dy = np.abs(Y - q[1])
        d = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy))
        d2 = np.minimum(d2, np.maximum(d, d1))
        d1 = np.minimum(d1, d)
    h = np.clip((d2 - d1) / 3.2, 0, 1) ** 0.6
    T['leather'] = normal_from(blur(h, 0.7), 0.9)
    # tread: a two-block repeat with long slanted grooves from shoulder to shoulder and short links between them
    w, hh = 256, 512
    Y, X = np.mgrid[0:hh, 0:w].astype(float)
    pw, ph_ = 256.0, 512.0
    L = [
        ((0.02, 0.15), (0.30, 0.34)), ((0.30, 0.34), (0.42, 0.47)), ((0.42, 0.47), (0.30, 0.60)),
        ((0.52, 0.85), (0.80, 0.66)), ((0.80, 0.66), (0.92, 0.53)), ((0.92, 0.53), (0.80, 0.40)),
        ((0.30, 0.60), (0.52, 0.72)), ((0.80, 0.40), (1.02, 0.28)),
        ((0.42, 0.47), (0.80, 0.40)), ((0.92, 0.53), (1.30, 0.60)),
        ((0.55, 0.15), (0.62, 0.27)), ((0.05, 0.85), (0.12, 0.73)),
    ]
    if tread == 'block':  # dual purpose: staggered blocks with wide gaps, bigger ones on the shoulder
        L = []
        for v0, v1, off, n in ((0.36, 0.48, 0.0, 2), (0.52, 0.64, 0.25, 2), (0.20, 0.33, 0.25, 2), (0.67, 0.80, 0.0, 2)):
            for i in range(n):
                u = off + i / n
                L += [((u, v0), (u + 0.06, v1))]
        for v0 in (0.345, 0.50, 0.655):
            L += [((-0.1, v0), (0.3, v0 + 0.012)), ((0.3, v0 + 0.012), (0.55, v0 - 0.012)), ((0.55, v0 - 0.012), (1.1, v0))]
        L += [((0.12 + i / 2, 0.13), (0.14 + i / 2, 0.20)) for i in range(2)] + [((0.12 + i / 2, 0.80), (0.14 + i / 2, 0.87)) for i in range(2)]
    d = np.full(X.shape, 1e9)
    for a, b in L:
        d = np.minimum(d, seg_dist(X, Y, a, b, pw, ph_))
    groove = np.clip((d - (11 if tread == 'block' else 3.2)) / (4 if tread == 'block' else 2.6), 0, 1)
    v = Y / hh
    for e in (0.125, 0.875):  # the line where tread meets sidewall
        groove = np.minimum(groove, np.clip((np.abs(v - e) * hh - 1.2) / 2.0, 0, 1))
    for e in (0.045, 0.06, 0.94, 0.955):
        groove = np.minimum(groove, 0.45 + 0.55 * np.clip((np.abs(v - e) * hh - 0.8) / 1.4, 0, 1))
    T['tread'] = normal_from(blur(groove, 0.8), 2.4)
    c = 0.42 + 0.58 * blur(groove, 1.0)
    c *= 1 + 0.05 * blur(rng.standard_normal(c.shape), 1.0)
    T['tread_c'] = np.repeat(np.clip(c, 0, 1)[..., None], 3, 2)
    return T


def image(name, a, folder):
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False)
    im.colorspace_settings.name = 'sRGB' if name.endswith('_c') else 'Non-Color'
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = a
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = os.path.join(folder, name + '.png')
    im.file_format = 'PNG'
    im.save()
    return im


def materials(imgs):
    out = {}
    for key, (name, col, rough, metal, o) in SURF.items():
        m = bpy.data.materials.new('mat.' + name)
        m.use_nodes = True
        m.use_backface_culling = not (o.get('two') or 'alpha' in o)
        t = m.node_tree
        b = t.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*lin(col), 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        if o.get('coat'):
            b.inputs['Coat Weight'].default_value = o['coat']
            b.inputs['Coat Roughness'].default_value = 0.05 if o['coat'] == 1 else 0.3
        if 'alpha' in o:
            b.inputs['Alpha'].default_value = o['alpha']
        if 'glow' in o:
            b.inputs['Emission Color'].default_value = (*lin(o['glow']), 1)
            b.inputs['Emission Strength'].default_value = 0.4
        if 'tex' in o:
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = imgs[o['tex']]
            nm = t.nodes.new('ShaderNodeNormalMap')
            nm.inputs['Strength'].default_value = o['depth']
            nm.uv_map = 'UVMap'
            t.links.new(n.outputs['Color'], nm.inputs['Color'])
            t.links.new(nm.outputs['Normal'], b.inputs['Normal'])
        if 'col' in o:
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = imgs[o['col']]
            x = t.nodes.new('ShaderNodeMix')
            x.data_type = 'RGBA'
            x.blend_type = 'MULTIPLY'
            x.inputs['Factor'].default_value = 1
            x.inputs[7].default_value = (*lin(col), 1)
            t.links.new(n.outputs['Color'], x.inputs[6])
            t.links.new(x.outputs[2], b.inputs['Base Color'])
        out[key] = m
    return out


# ---------------------------------------------------------------- mesh objects
R = Matrix(((0, 0, -1), (-1, 0, 0), (0, 1, 0)))  # bike frame -> Blender frame
RN = np.array(R)
TILE = {'leather': 60.0, 'grain': 45.0}


def make_object(pid, part, mats, lod):
    V, F, MI, UV = [], [], [], []
    n = 0
    slots = []
    for key, ms in part['bags'].items():
        slots.append(key)
        k = len(slots) - 1
        tile = TILE.get(SURF[key][4].get('tex'), 100.0)
        for m in ms:
            own = getattr(m, 'uv', None)
            if own is None:
                m = kit.clean(m, 0.004)
            v = m.v
            V.append(v)
            for f in m.f:
                F.append([i + n for i in f])
                MI.append(k)
                if own is not None:
                    UV.append(own[f])
                else:
                    p = v[f]
                    a = p[1] - p[0]
                    nn = np.zeros(3)
                    for i in range(1, len(p) - 1):
                        nn += np.cross(p[i] - p[0], p[i + 1] - p[0])
                    ax = int(np.argmax(np.abs(nn)))
                    UV.append(np.delete(p, ax, 1) / tile)
            n += len(v)
    V = (np.vstack(V) - np.array(part['pivot'], float)) @ RN.T * 0.001
    me = bpy.data.meshes.new('part.' + pid)
    me.from_pydata(V.tolist(), [], F)
    for key in slots:
        me.materials.append(mats[key])
    me.polygons.foreach_set('material_index', MI)
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.vstack(UV).astype(np.float32).ravel())
    me.uv_layers.new(name='AO')
    if me.validate(verbose=False):
        print('  repaired', pid)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(34))
    ob = bpy.data.objects.new('part.' + pid, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = R @ (Matrix.Identity(3) @ __import__('mathutils').Vector(part['pivot'])) * 0.001
    # triangulate first, so what is baked is what is drawn; then lean the shading towards the big faces
    t = ob.modifiers.new('tri', 'TRIANGULATE')
    t.quad_method = 'SHORTEST_DIAGONAL'
    w = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    w.keep_sharp = True
    w.weight = 60
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear()
    ob.data = new
    new.name = 'part.' + pid
    bpy.data.meshes.remove(me)
    return ob


def select(obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def bake(obs, mats, size, folder, lod):
    """soft shadow where parts meet, painted into one picture for the whole bike"""
    t0 = time.time()
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers['AO']
        o.data.uv_layers['AO'].active = True
    select(obs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=1.6 / size, shape_method='AABB', scale=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('  unwrapped in %.0fs' % (time.time() - t0), flush=True)
    im = bpy.data.images.new('ao', size, size, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    im.generated_color = (1, 1, 1, 1)
    nodes = []
    for m in mats.values():
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = im
        m.node_tree.nodes.active = n
        nodes.append((m, n))
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 48 if lod == 0 else 32
    s.cycles.use_denoising = False
    s.world = s.world or bpy.data.worlds.new('w')
    s.world.light_settings.distance = 0.22
    g = bpy.data.meshes.new('ground')
    g.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [[0, 1, 2, 3]])
    go = bpy.data.objects.new('ground', g)
    s.collection.objects.link(go)
    glass = [m for k, m in mats.items() if 'alpha' in SURF[k][4]]
    select(obs)
    # Blender reports every object on its own line; keep that out of the log
    bpy.ops.object.bake(type='AO', margin=3, margin_type='EXTEND', use_clear=False, target='IMAGE_TEXTURES', uv_layer='AO')
    bpy.data.objects.remove(go)
    for m, n in nodes:
        m.node_tree.nodes.remove(n)
    a = np.empty(size * size * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)[..., 0]
    a = np.clip(a, 0, 1) ** 0.85
    a[:4, :4] = 1
    from PIL import Image
    p = os.path.join(folder, 'ao%d.png' % lod)
    Image.fromarray((a[::-1] * 255).astype(np.uint8)).save(p)
    print('  baked in %.0fs' % (time.time() - t0), flush=True)
    return p


def build(bike, lod, a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('cycles')
    addon_utils.enable('io_scene_gltf2')
    kit.set_quality(lod)
    sp = importlib.util.spec_from_file_location('bike', os.path.join(HERE, bike, 'build.py'))
    mod = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(mod)
    SURF.clear()
    SURF.update(BASE)
    SURF.update(getattr(mod, 'SURF', {}))  # what this bike has in another colour or finish
    kit.Q *= getattr(mod, 'DETAIL', (1, 1, 1))[lod]  # to stay inside the triangle budget
    b = kit.Bike(bike)
    t0 = time.time()
    mod.make(b)
    only = set(a.only.split(',')) if a.only else None
    imgs = {k: image(k, v, a.out) for k, v in textures(getattr(mod, 'TREAD', 'road')).items()}
    mats = materials(imgs)
    obs, tris = [], {}
    for pid in b.order:
        if only and pid not in only:
            continue
        o = make_object(pid, b.parts[pid], mats, lod)
        tris[pid] = len(o.data.polygons)
        obs.append(o)
    total = sum(tris.values())
    print('LOD%d %s: %d parts, %d triangles, %.0fs' % (lod, bike, len(obs), total, time.time() - t0), flush=True)
    if not a.no_bake:
        bake(obs, mats, (2048, 1024, 512)[lod], a.out, lod)
    # assembly -> part
    top = {}
    for o in obs:
        pid = o.name[5:]
        g = ASSEMBLY.get(pid)
        if g is None:
            raise SystemExit('no assembly for part ' + pid)
        if g not in top:
            top[g] = bpy.data.objects.new('assembly.' + g, None)
            bpy.context.scene.collection.objects.link(top[g])
        o.parent = top[g]
        o['partId'] = pid
    f = os.path.join(a.out, 'raw%d.glb' % lod)
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(a.out, 'lod%d.blend' % lod))
    bpy.ops.export_scene.gltf(
        filepath=f, export_format='GLB', export_yup=True, export_apply=False, export_extras=True, export_normals=True,
        export_tangents=False, export_materials='EXPORT', export_image_format='AUTO', export_cameras=False, export_lights=False,
        export_animations=False, export_attributes=False,
    )
    json.dump(dict(lod=lod, triangles=total, parts=tris), open(os.path.join(a.out, 'raw%d.json' % lod), 'w'), indent=1)
    print('  wrote', f, os.path.getsize(f) // 1024, 'kB', flush=True)


if __name__ == '__main__':
    q = argparse.ArgumentParser()
    q.add_argument('bike')
    q.add_argument('--lod', type=int, nargs='*', default=[0, 1, 2])
    q.add_argument('--out', default=None)
    q.add_argument('--only', default='')
    q.add_argument('--no-bake', action='store_true')
    q.add_argument('--blend', action='store_true')
    a = q.parse_args()
    a.out = os.path.abspath(a.out or os.path.join(HERE, a.bike, '.raw'))
    os.makedirs(a.out, exist_ok=True)
    for l in a.lod:
        build(a.bike, l, a)
