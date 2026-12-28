"""Sprays of leaves for the trees, modelled leaf by leaf and photographed on nothing. Four in one picture:
neem, broad fig leaves, long ashoka leaves and a thin dusty shrub. Run: python leaves.py <out folder>"""
import sys, os, math, random
import numpy as np, cv2, bpy
from mathutils import Vector, Matrix, Euler

OUT = sys.argv[1]
D = bpy.data
N = 512


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 48
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.render.resolution_x = s.render.resolution_y = N
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    w = D.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.85, .92, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .95
    l = D.lights.new('s', 'SUN')
    l.energy, l.angle = 1.5, .6
    o = D.objects.new('s', l)
    o.rotation_euler = (math.radians(38), math.radians(18), 0)
    s.collection.objects.link(o)
    c = D.cameras.new('c')
    c.type, c.ortho_scale = 'ORTHO', 1.04
    o = D.objects.new('c', c)
    o.location = (0, 0, 5)
    s.collection.objects.link(o)
    s.camera = o
    return s


def leafmat(name, c):
    m = D.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = .5
    b.inputs['Transmission Weight'].default_value = 0
    return m


def leaf(L, w, bend, tip=.55, n=6):
    """a flat blade folded along its middle, pointing along +y"""
    vs, fs = [], []
    for i in range(n + 1):
        t = i / n
        hw = w * math.sin(math.pi * min(1, t ** tip)) ** .8 * .5
        z = -bend * L * t * t
        vs += [(-hw, t * L, z + hw * .35), (0, t * L, z), (hw, t * L, z + hw * .35)]
        if i:
            a = (i - 1) * 3
            fs += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return vs, fs


def build(kind, seed):
    r = random.Random(seed)
    s = scene()
    green = {'neem': [(.1, .2, .035), (.14, .26, .05), (.2, .3, .07), (.07, .15, .03)],
             'fig': [(.07, .17, .04), (.1, .23, .05), (.13, .25, .07), (.24, .29, .08)],
             'ashoka': [(.05, .14, .035), (.08, .2, .04), (.14, .27, .06)],
             'shrub': [(.2, .22, .08), (.27, .27, .11), (.16, .2, .07), (.33, .28, .13)]}[kind]
    ms = [leafmat(f'l{i}', c) for i, c in enumerate(green)]
    wood = leafmat('wood', (.12, .085, .055))
    V, F, M = [], [], []

    def add(vs, fs, mx, m):
        k = len(V)
        V.extend([tuple(mx @ Vector(v)) for v in vs])
        F.extend([tuple(k + i for i in f) for f in fs])
        M.extend([m] * len(fs))

    def stick(a, b, w):
        d = (b - a)
        n = Vector((-d.y, d.x, 0)).normalized() * w
        add([a - n, a + n, b + n * .6, b - n * .6], [(0, 1, 2, 3)], Matrix(), len(ms))

    def twig(p, a, L, depth, w):
        n = 7
        for i in range(n):
            a += r.gauss(0, .13)
            q = p + Vector((math.sin(a), math.cos(a), r.gauss(0, .18))) * L / n
            if (q.xy - Vector((0, .03))).length > .315 + .05 * math.sin(a * 9) + r.random() * .03 and q.y > -.3:
                return
            stick(p, q, w * (1 - i / n * .6))
            if depth and i > 0:
                twig(q, a + r.choice([-1, 1]) * (.5 + r.random() * .6), L * (.45 + .3 * r.random()), depth - 1, w * .6)
            if depth < 2:
                for _ in range({'neem': 2, 'fig': 2, 'ashoka': 3, 'shrub': 2}[kind]):
                    side = r.choice([-1, 1])
                    la = a + side * (.6 + r.random() * .7)
                    tilt = Euler((r.gauss(0, .45), r.gauss(0, .55), -la))
                    if kind == 'neem':              # small leaflets either side of a stalk
                        LL = .1 + r.random() * .05
                        for k in range(6):
                            for sd in (-1, 1):
                                mx = Matrix.Translation(q) @ tilt.to_matrix().to_4x4() @ Matrix.Translation((0, LL * (k + 1) / 6, 0)) @ Euler((0, r.gauss(0, .3), sd * -1.05)).to_matrix().to_4x4()
                                add(*leaf(.034, .012, .25, .7, 3), mx, r.randrange(len(ms)))
                    else:
                        LL, ww, bd = {'fig': (.075, .042, .3), 'ashoka': (.12, .022, .55), 'shrub': (.03, .014, .2)}[kind]
                        k = .7 + r.random() * .6
                        mx = Matrix.Translation(q) @ tilt.to_matrix().to_4x4()
                        add(*leaf(LL * k, ww * k, bd, .6), mx, r.randrange(len(ms)))
            p = q
    for k in range(5 if kind != 'ashoka' else 7):
        twig(Vector((r.gauss(0, .03), -.46 + r.random() * .06, r.gauss(0, .04))), (k - 2) * .3 + r.gauss(0, .1), .62 + r.random() * .2, 2, .006)
    me = D.meshes.new('m')
    me.from_pydata(V, [], F)
    for m in ms + [wood]:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', M)
    s.collection.objects.link(D.objects.new('o', me))
    s.render.filepath = f'/tmp/leaf-{kind}.png'
    bpy.ops.render.render(write_still=True)
    im = cv2.imread(f'/tmp/leaf-{kind}.png', cv2.IMREAD_UNCHANGED).astype(np.float32)
    # keep the card's edge clear, and spread leaf colour under the cut-out so no dark rim shows from far away
    im[:3] = im[-3:] = 0
    im[:, :3] = im[:, -3:] = 0
    a = im[:, :, 3:] / 255
    acc, wt = im[:, :, :3] * a, a.copy()
    for k in (3, 9, 27, 81, 243):
        b, w = cv2.blur(acc, (k, k)), cv2.blur(wt, (k, k))[..., None] if wt.ndim == 2 else cv2.blur(wt[..., 0], (k, k))[..., None]
        fill = b / np.maximum(w, 1e-4)
        im[:, :, :3] = np.where((a > .02) | (im[:, :, :3].sum(2, keepdims=True) > 0) & (a == 0), im[:, :, :3], np.where(w > 1e-3, fill, im[:, :, :3]))
    return im


A = np.zeros((N * 2, N * 2, 4), np.float32)
for i, k in enumerate(['neem', 'fig', 'ashoka', 'shrub']):
    A[(i // 2) * N:(i // 2 + 1) * N, (i % 2) * N:(i % 2 + 1) * N] = build(k, 5 + i)
cv2.imwrite(f'{OUT}/leaves.webp', A.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
print('leaves', os.path.getsize(f'{OUT}/leaves.webp'), 'cover', [(round(float((A[(i // 2) * N:(i // 2 + 1) * N, (i % 2) * N:(i % 2 + 1) * N, 3] > 127).mean()), 2)) for i in range(4)])
