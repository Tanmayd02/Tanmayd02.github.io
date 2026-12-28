"""City traffic: a hatchback, an SUV, an auto, a bus, a lorry and a scooter with its rider. None is a copy of a real model.
x forward, y left, z up, metres. Shade is baked into the corners. Run: python cars.py <out.glb>"""
import sys, math
import numpy as np, bpy

OUT = sys.argv[1]
D = bpy.data
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'
S.cycles.samples = 24
w = D.worlds.new('w')
S.world = w
MAT = {}
for i, n in enumerate(['paint', 'dull', 'glass', 'lamp', 'metal']):
    MAT[n] = D.materials.new(n)
ORDER = list(MAT)


class Shape:
    def __init__(s):
        s.v, s.f, s.c, s.m = [], [], [], []

    def add(s, v, f, mat, col, turn=None, at=(0, 0, 0)):
        v = np.asarray(v, float)
        if turn is not None:
            v = v @ np.asarray(turn).T
        k = len(s.v)
        s.v += [tuple(p + np.array(at)) for p in v]
        for q in f:
            s.f.append(tuple(k + i for i in q))
            s.c.append(col)
            s.m.append(ORDER.index(mat))

    def box(s, at, size, mat='dull', col=(.1, .1, .1), r=.02, turn=None):
        """a box with its edges taken off"""
        a = np.array(size) / 2
        r = min(r, *(a * .98))
        v, f = [], []
        # each corner as three points
        idx = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for ax in range(3):
                        p = np.array([sx * (a[0] - r), sy * (a[1] - r), sz * (a[2] - r)])
                        p[ax] = [sx, sy, sz][ax] * a[ax]
                        idx[(sx, sy, sz, ax)] = len(v)
                        v.append(p)
        I = lambda x, y, z, q: idx[(x, y, z, q)]
        for q in (-1, 1):
            f.append((I(q, -1, -1, 0), I(q, 1, -1, 0), I(q, 1, 1, 0), I(q, -1, 1, 0))[::q])
            f.append((I(-1, q, -1, 1), I(-1, q, 1, 1), I(1, q, 1, 1), I(1, q, -1, 1))[::q])
            f.append((I(-1, -1, q, 2), I(1, -1, q, 2), I(1, 1, q, 2), I(-1, 1, q, 2))[::q])
        for p in (-1, 1):
            for q in (-1, 1):
                f.append((I(p, q, -1, 0), I(p, q, -1, 1), I(p, q, 1, 1), I(p, q, 1, 0))[::p * q])
                f.append((I(p, -1, q, 2), I(p, -1, q, 0), I(p, 1, q, 0), I(p, 1, q, 2))[::p * q])
                f.append((I(-1, p, q, 1), I(-1, p, q, 2), I(1, p, q, 2), I(1, p, q, 1))[::p * q])
        for x in (-1, 1):
            for y in (-1, 1):
                for z in (-1, 1):
                    f.append((I(x, y, z, 0), I(x, y, z, 1), I(x, y, z, 2))[::x * y * z])
        s.add(v, f, mat, col, turn, at)

    def lathe(s, prof, at, mat='dull', col=(.05, .05, .05), n=28, axis='y'):
        """prof: (distance along the axis, radius)"""
        v, f = [], []
        for t, r in prof:
            for i in range(n):
                a = i * 2 * math.pi / n
                c, d = r * math.cos(a), r * math.sin(a)
                v.append({'y': (c, t, d), 'x': (t, c, d), 'z': (c, d, t)}[axis])
        up = prof[-1][0] > prof[0][0]
        for j in range(len(prof) - 1):
            for i in range(n):
                q = (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
                f.append(q if (axis == 'y') != up else q[::-1])
        s.add(v, f, mat, col, None, at)

    def limb(s, a, b, r0, r1, mat='dull', col=(.1, .1, .1), n=12):
        a, b = np.array(a, float), np.array(b, float)
        d = b - a
        L = np.linalg.norm(d)
        d /= L
        x = np.cross(d, [0, 0, 1.0]) if abs(d[2]) < .9 else np.cross(d, [1.0, 0, 0])
        x /= np.linalg.norm(x)
        y = np.cross(d, x)
        v, f, rings = [], [], []
        for e, (c, r, sg) in enumerate(((a, r0, -1), (b, r1, 1))):
            for k in ((1, .6, .0) if e == 0 else (0, .6, 1)):
                rings.append((c + d * sg * r * math.sin(k * math.pi / 2) * .9, max(.004, r * math.cos(k * math.pi / 2 * .97))))
        for c, r in rings:
            for i in range(n):
                t = i * 2 * math.pi / n
                v.append(c + x * r * math.cos(t) + y * r * math.sin(t))
        for j in range(len(rings) - 1):
            for i in range(n):
                f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
        s.add(v, f, mat, col)

    def ball(s, at, r, mat='dull', col=(.1, .1, .1), n=20, sc=(1, 1, 1)):
        v, f, k = [], [], n // 2
        for i in range(k + 1):
            p = math.pi * i / k
            for j in range(n):
                q = 2 * math.pi * j / n
                v.append((r * sc[0] * math.sin(p) * math.cos(q), r * sc[1] * math.sin(p) * math.sin(q), r * sc[2] * math.cos(p)))
        for i in range(k):
            for j in range(n):
                f.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
        s.add(v, f, mat, col, None, at)

    def wheel(s, x, y, r, wd, rim=.62, spokes=5, steel=False):
        e = 1 if y > 0 else -1
        y0 = y - wd / 2
        s.lathe([(0, r * rim), (0, r * .94), (wd * .12, r), (wd * .88, r), (wd, r * .94), (wd, r * rim)], (x, y0, r), col=(.018, .018, .02), n=36)
        face = y + e * wd * .36
        s.lathe([(0, r * rim), (-e * wd * .3, r * rim * .92), (-e * wd * .34, 0.001)] if e > 0 else [(wd * .34, .001), (wd * .3, r * rim * .92), (0, r * rim)], (x, face, r), 'metal' if not steel else 'dull', (.1, .1, .11) if not steel else (.35, .36, .37), 30)
        s.lathe([(-.012, r * rim), (.012, r * rim * 1.04), (.012, r * rim * .93), (-.02, r * rim * .9)] if e < 0 else [(-.02, r * rim * .9), (-.012, r * rim * .93), (-.012, r * rim * 1.04), (.012, r * rim)], (x, face, r), 'metal', (.62, .63, .65), 36)
        if not steel:
            for i in range(spokes):
                a = i * 2 * math.pi / spokes
                c, d = math.cos(a), math.sin(a)
                m = np.array([[c, 0, -d], [0, 1, 0], [d, 0, c]])
                s.box((x + c * r * rim * .5, face, r + d * r * rim * .5), (r * rim * .95, .02, r * .13), 'metal', (.6, .61, .63), .008, m)
        s.lathe([(-.02, .001), (-.02, r * .14), (.03, r * .14), (.03, .001)], (x, face, r), 'metal', (.4, .4, .42), 16)

    def make(s, name, crease=38):
        me = D.meshes.new(name)
        me.from_pydata(s.v, [], s.f)
        for m in ORDER:
            me.materials.append(MAT[m])
        me.polygons.foreach_set('material_index', s.m)
        me.polygons.foreach_set('use_smooth', [True] * len(s.f))
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        cols = np.repeat(np.array([(*c, 1) for c in s.c], np.float32), [len(f) for f in s.f], 0)
        ob = D.objects.new(name, me)
        S.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(crease)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None
        # soft shade: how much sky each corner sees, with the road underneath
        bpy.ops.mesh.primitive_plane_add(size=30)
        road = bpy.context.object
        for o in D.objects:
            o.select_set(False)
            o.hide_render = o not in (ob, road)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        w.light_settings.distance = 1.6
        S.render.bake.target = 'VERTEX_COLORS'
        bpy.ops.object.bake(type='AO')
        me = ob.data
        ca = me.color_attributes['Col']          # the bake may have moved it
        ao = np.empty(len(ca.data) * 4, np.float32)
        ca.data.foreach_get('color', ao)
        ao = ao.reshape(-1, 4)[:, 0]
        k = np.clip(.28 + .78 * ao, 0, 1)[:, None]
        cols[:, :3] *= k
        ca.data.foreach_set('color', cols.ravel())
        D.objects.remove(road)
        if name in ('hatch', 'suv'):      # a light one for cars parked further off
            lo = ob.copy()
            lo.data = ob.data.copy()
            lo.name = name + '-lo'
            S.collection.objects.link(lo)
            for m in list(lo.modifiers):
                lo.modifiers.remove(m)
            q = lo.modifiers.new('d', 'DECIMATE')
            q.ratio = .15
        print(name, sum(len(f) - 2 for f in s.f), 'triangles')
        return ob


def car(name, st, glassx, pillars, L, wheels, r, tw, lampz, tailz, big=False):
    """st: stations from tail to nose: x, half width, bottom, belt, top, half width at the top"""
    s = Shape()
    st = np.array(st, float)
    xs = np.unique(np.concatenate([st[:, 0], *[np.linspace(a, b, 4) for a, b in zip(st[:-1, 0], st[1:, 0])], np.array(pillars).ravel()]))
    col = lambda i: np.interp(xs, st[:, 0], st[:, i])
    W, B, H, TT, WT = (col(i) for i in range(1, 6))
    rows = []
    for x, wd, b, h, t, wt in zip(xs, W, B, H, TT, WT):
        cab = t - h > .08
        wt = min(wt, wd * .99)
        e = .05
        rows.append([(x, 0, b), (x, wd * .86, b), (x, wd * .97, b + .09), (x, wd, b + (h - b) * .5), (x, wd * .985, h - .05), (x, wd * .955, h),
                     (x, wt + .02 if cab else wd * .9, t - .06 if cab else t - .012), (x, wt - .05 if cab else wd * .72, t - .008 if cab else t + .008), (x, wt * .5, t + .014), (x, 0, t + .02)])
    rows = np.array(rows)
    nx, nv = rows.shape[:2]
    v, idx = [], np.zeros((nx, 2 * nv - 2), int)
    ring = list(range(nv)) + list(range(nv - 2, 0, -1))
    for i in range(nx):
        for k, j in enumerate(ring):
            p = rows[i, j].copy()
            if k >= nv:
                p[1] *= -1
            idx[i, k] = len(v)
            v.append(p)
    K = len(ring)
    groups = {'paint': [], 'glass': [], 'dark': []}
    for i in range(nx - 1):
        xm = (xs[i] + xs[i + 1]) / 2
        tall = (TT[i] - H[i] > .08) or (TT[i + 1] - H[i + 1] > .08)
        full = (TT[i] - H[i] > .3) and (TT[i + 1] - H[i + 1] > .3)
        pil = any(a < xm < b for a, b in pillars)
        for k in range(K):
            j = min(ring[k], ring[(k + 1) % K])
            q = (idx[i, k], idx[i + 1, k], idx[i + 1, (k + 1) % K], idx[i, (k + 1) % K])
            g = 'paint'
            if j == 0:
                g = 'dark'
            elif j == 5 and tall and not pil and glassx[0] < xm < glassx[1]:
                g = 'glass'
            elif j in (7, 8) and tall and not full:
                g = 'glass'          # windscreen and tailgate glass
            elif j == 1 and not big or (big and j in (1, 2)):
                g = 'dark'
            groups[g].append(q[::-1])
    for i, rev in ((0, False), (nx - 1, True)):
        q = tuple(idx[i, :])
        groups['paint'].append(q if rev else q[::-1])
    for g, f in groups.items():
        s.add(v, f, {'paint': 'paint', 'glass': 'glass', 'dark': 'dull'}[g], {'paint': (1, 1, 1), 'glass': (.03, .035, .04), 'dark': (.03, .03, .032)}[g])
    ww = max(W)
    # doors: thin dark gaps, and handles
    for a, b in pillars:
        x = (a + b) / 2
        h, wd = np.interp(x, xs, H), np.interp(x, xs, W)
        for e in (-1, 1):
            s.box((x, e * wd * .985, .36 + (h - .36) / 2), (.008, .03, h - .4), col=(.02, .02, .02), r=.002)
            s.box((x - .18, e * (wd + .004), h - .13), (.17, .022, .03), 'metal', (.55, .55, .56), .008)
    nose, tail = xs[-1], xs[0]
    fw, rw = W[-1], W[0]
    s.box((nose - .03, 0, .33), (.12, fw * 1.7, .2), col=(.03, .03, .033), r=.05)
    s.box((nose + .0, 0, lampz - .02), (.05, fw * 1.0, .13), col=(.02, .02, .022), r=.02)
    for k in range(3):
        s.box((nose + .02, 0, lampz - .06 + k * .04), (.02, fw * .96, .012), 'metal', (.55, .56, .58), .004)
    s.box((tail + .02, 0, .35), (.12, rw * 1.8, .2), col=(.03, .03, .033), r=.05)
    s.box((nose + .035, 0, .42), (.012, .5, .11), col=(.82, .82, .8), r=.004)
    s.box((tail - .03, 0, .62 if not big else .78), (.012, .5, .11), col=(.82, .82, .8), r=.004)
    for e in (-1, 1):
        s.box((nose - .07, e * fw * .8, lampz), (.2, fw * .36, .13), 'lamp', (.9, .92, .95), .045)
        s.box((nose - .13, e * fw * .98, lampz), (.16, .05, .1), 'lamp', (.9, .92, .95), .02)
        s.box((tail + .05, e * rw * .88, tailz), (.12, rw * .22, .3 if not big else .42), 'lamp', (.6, .02, .015), .035)
        # mirrors
        x = glassx[1] - .08
        wd = np.interp(x, xs, W)
        h = np.interp(x, xs, H)
        s.box((x, e * (wd + .11), h + .06), (.1, .2, .13), 'paint', (1, 1, 1), .04)
        s.box((x - .052, e * (wd + .115), h + .06), (.008, .16, .1), 'glass', (.03, .03, .03), .003)
    if big:
        for e in (-1, 1):
            s.box((-.35, e * (np.interp(-.35, xs, WT) - .06), max(TT) + .06), (1.7, .035, .035), 'metal', (.5, .5, .52), .012)
    for x in wheels:
        for e in (-1, 1):
            wd = np.interp(x, xs, W)
            # wheel arch: a dark half disc behind the wheel, and a lip
            s.lathe([(-.09, r * 1.16), (0, r * 1.16), (.004, .001)] if e > 0 else [(-.004, .001), (0, r * 1.16), (.09, r * 1.16)], (x, e * (wd + .006), r + .01), col=(.012, .012, .013), n=32)
            s.wheel(x, e * (wd - .045), r, tw)
    return s.make(name)


# x, half width, bottom, belt, top, half width at the top
car('hatch', [(-1.86, .70, .34, .74, .76, .6), (-1.82, .77, .26, .86, .9, .62), (-1.72, .80, .22, .95, 1.36, .58), (-1.45, .82, .2, .97, 1.485, .6), (-.4, .83, .2, .94, 1.52, .62),
              (.18, .83, .2, .92, 1.49, .6), (.42, .83, .2, .91, 1.4, .585), (1.02, .82, .2, .9, .93, .7), (1.45, .8, .2, .84, .87, .66), (1.72, .74, .22, .74, .77, .6), (1.84, .62, .3, .62, .66, .5)],
    (-1.42, .72), [(-1.5, -1.42), (-.62, -.52), (.62, .74)], 3.7, (-1.14, 1.16), .3, .19, .66, .92)
car('suv', [(-2.12, .78, .42, .9, .93, .66), (-2.08, .85, .34, 1.02, 1.1, .68), (-2.02, .88, .3, 1.1, 1.6, .66), (-1.8, .9, .28, 1.12, 1.74, .68), (-.4, .91, .28, 1.1, 1.78, .7),
            (.25, .91, .28, 1.09, 1.75, .69), (.5, .91, .28, 1.08, 1.64, .67), (1.02, .9, .28, 1.07, 1.1, .76), (1.6, .89, .28, 1.02, 1.05, .74), (1.95, .85, .3, .93, .97, .7), (2.1, .74, .38, .78, .82, .6)],
    (-1.88, .74), [(-1.95, -1.86), (-1.12, -1.02), (-.3, -.2), (.68, .78)], 4.2, (-1.3, 1.34), .36, .23, .84, 1.12, True)


def person(s, hip, lean, shirt, trouser, hands, feet, helmet, skin=(.32, .2, .13), wide=.19, bend=.16):
    hip = np.array(hip, float)
    sh = hip + np.array([math.sin(lean) * .5, 0, math.cos(lean) * .5])
    s.limb(hip + [0, 0, .02], sh - (sh - hip) * .16, .15, .165, col=shirt, n=18)
    s.limb(sh + [0, -.13, -.05], sh + [0, .13, -.05], .085, .085, col=shirt)
    s.limb(sh, sh + [.02, 0, .12], .05, .05, col=skin)
    hd = sh + [.05, 0, .235]
    if helmet:
        s.ball(hd, .142, 'paint' if helmet == 'paint' else 'dull', helmet if helmet != 'paint' else (1, 1, 1), 24, (1.1, .92, 1))
        s.ball(hd + [.022, 0, .0], .136, 'glass', (.02, .02, .025), 24, (1.06, .88, .52))
    else:
        s.ball(hd, .105, col=skin, sc=(1, .85, 1.18))
        s.ball(hd + [-.016, 0, .035], .108, col=(.02, .017, .015), sc=(1, .9, 1.05))
    for i, e in enumerate((-1, 1)):
        a = sh + [0, e * wide, -.05]
        h = np.array(hands[i], float)
        m = (a + h) / 2 + [-.03, e * .06, -.1]
        s.limb(a, m, .056, .047, col=shirt)
        s.limb(m, h, .042, .034, col=skin)
        s.ball(h, .042, col=skin, n=12)
        p = hip + [.02, e * .09, 0]
        f = np.array(feet[i], float)
        k = (p + f) / 2 + [bend, e * .05 * bend / .16, .1 * bend / .16]
        s.limb(p, k, .085, .064, col=trouser)
        s.limb(k, f, .06, .045, col=trouser)
        s.limb(f + [-.03, 0, -.02], f + [.16, 0, -.045], .045, .035, col=(.03, .025, .02))


# --- auto: green tub, yellow top, one wheel in front
s = Shape()
G, Y = (.05, .22, .08), (.85, .56, .04)
prof = [(-1.2, .52, .36), (-1.24, .62, .5), (-1.2, .64, .86), (-.2, .65, .84)]
s.box((-.62, 0, .52), (1.22, 1.26, .36), col=G, r=.09)
s.box((-.05, 0, .36), (1.1, 1.2, .1), col=(.05, .05, .05), r=.03)
s.box((-1.12, 0, .82), (.2, 1.24, .5), col=G, r=.08)
s.box((.8, 0, .62), (.42, .74, .62), col=G, r=.16)
s.box((.93, 0, .98), (.2, .98, .34), col=G, r=.09)
s.box((1.02, 0, .8), (.1, .5, .2), col=Y, r=.04)
s.limb((.98, 0, .52), (1.06, 0, .3), .05, .045, 'metal', (.3, .3, .31))
s.box((1.08, 0, .5), (.5, .24, .06), col=(.03, .03, .03), r=.02)
for e in (-1, 1):
    s.box((-.68, e * .64, .66), (1.05, .03, .3), col=G, r=.012)
    s.box((-.68, e * .655, .56), (1.0, .01, .05), col=Y, r=.003)
    s.limb((.9, e * .5, 1.1), (.62, e * .56, 1.72), .02, .02, col=(.02, .02, .02))
    s.limb((-.1, e * .62, .8), (-.12, e * .6, 1.72), .018, .018, col=(.02, .02, .02))
    s.limb((-1.16, e * .6, 1.0), (-1.1, e * .58, 1.72), .02, .02, col=(.02, .02, .02))
    s.box((1.0, e * .3, .74), (.07, .15, .15), 'lamp', (.92, .92, .88), .04)
    s.box((-1.23, e * .5, .66), (.04, .1, .16), 'lamp', (.6, .02, .015), .015)
    s.box((.98, e * .62, 1.24), (.03, .13, .2), col=(.02, .02, .02), r=.015)
s.box((.79, 0, 1.4), (.02, 1.0, .56), 'glass', (.03, .035, .04), .008, np.array([[.91, 0, .41], [0, 1, 0], [-.41, 0, .91]]).T)
n = 9          # canvas roof over hoops
v, f = [], []
for i, x in enumerate(np.linspace(-1.2, .72, 7)):
    for j in range(n + 1):
        a = math.pi * j / n
        c = math.copysign(abs(math.cos(a)) ** .35, math.cos(a))
        v.append((x, .64 * c, 1.6 + .2 * math.sin(a) ** .6 - (.03 if i % 2 else 0) - (.05 if i in (0, 6) else 0)))
f = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(6) for j in range(n)]
s.add(v, f, 'dull', Y)
s.add([(p[0], p[1] * .985, p[2] - .02) for p in v], [q[::-1] for q in f], 'dull', (.06, .06, .06))
s.box((-1.19, 0, 1.28), (.04, 1.2, .72), col=Y, r=.02)
s.box((-1.215, 0, 1.42), (.01, .7, .3), 'glass', (.05, .06, .06), .004)
s.box((-1.26, 0, .42), (.012, .42, .12), col=(.85, .7, .1), r=.004)
s.box((-.85, 0, .86), (.5, 1.1, .16), col=(.16, .05, .04), r=.05)
s.box((-1.06, 0, 1.14), (.12, 1.1, .5), col=(.16, .05, .04), r=.05)
s.box((.2, 0, .8), (.36, .5, .14), col=(.05, .05, .05), r=.04)
person(s, (.16, 0, .96), .1, (.42, .4, .33), (.14, .14, .17), ((.66, -.28, 1.04), (.66, .28, 1.04)), ((.5, -.14, .46), (.5, .14, .46)), None)
s.limb((.68, -.34, 1.03), (.68, .34, 1.03), .016, .016, col=(.03, .03, .03))
person(s, (-.78, .24, 1.0), -.08, (.5, .12, .16), (.1, .12, .22), ((-.42, .1, .98), (-.42, .38, .98)), ((-.32, .12, .5), (-.32, .36, .5)), None)
s.wheel(1.1, 0, .23, .1, .55, 0, True)
for e in (-1, 1):
    s.wheel(-.78, e * .55, .23, .11, .55, 0, True)
s.make('auto')

# --- bus
s = Shape()
W = 1.22
s.box((0, 0, 1.72), (9.4, W * 2, 2.55), 'paint', (1, 1, 1), .16)
s.box((0, 0, .95), (9.42, W * 2 + .02, .5), col=(.05, .28, .16), r=.1)
s.box((0, 0, 1.24), (9.43, W * 2 + .025, .05), col=(.85, .6, .08), r=.01)
s.box((0, 0, .52), (8.9, W * 1.9, .3), col=(.03, .03, .03), r=.05)
for e in (-1, 1):
    for i in range(7):
        s.box((-3.75 + i * 1.12, e * (W + .004), 1.98), (1.02, .02, .92), 'glass', (.03, .035, .04), .03)
        s.box((-3.75 + i * 1.12, e * (W + .016), 1.98), (.03, .012, .92), 'metal', (.4, .41, .42), .004)
        s.box((-3.75 + i * 1.12, e * (W + .016), 2.14), (1.0, .012, .025), 'metal', (.4, .41, .42), .004)
    for x in (2.9, -2.6):
        s.lathe([(-.1, .6), (0, .6), (.004, .001)] if e > 0 else [(-.004, .001), (0, .6), (.1, .6)], (x, e * (W + .012), .52), col=(.012, .012, .012), n=32)
        s.wheel(x, e * (W - .1), .5, .28, .56, 0, True)
    s.box((4.68, e * .92, .92), (.08, .34, .2), 'lamp', (.92, .92, .9), .04)
    s.box((-4.7, e * 1.02, 1.0), (.05, .16, .42), 'lamp', (.6, .02, .015), .02)
    s.limb((4.6, e * 1.15, 2.5), (4.95, e * 1.32, 2.2), .02, .02, col=(.02, .02, .02))
    s.box((4.97, e * 1.33, 2.02), (.05, .18, .36), col=(.02, .02, .02), r=.02)
s.box((4.09, -(W + .006), 1.62), (.78, .02, 1.9), 'glass', (.03, .035, .04), .03)
s.box((4.695, 0, 1.92), (.03, 2.2, 1.15), 'glass', (.03, .035, .04), .06)
s.box((4.7, 0, 2.72), (.03, 1.7, .26), 'lamp', (.9, .42, .05), .02)
s.box((-4.7, 0, 2.05), (.03, 1.9, .8), 'glass', (.03, .035, .04), .05)
s.box((4.73, 0, .62), (.08, 2.36, .3), col=(.05, .05, .05), r=.05)
s.box((-4.73, 0, .62), (.08, 2.36, .3), col=(.05, .05, .05), r=.05)
for x in (-2, 1):
    s.box((x, 0, 3.05), (1.5, 1.5, .2), 'paint', (.9, .9, .9), .06)
s.make('bus')

# --- lorry, painted and loaded
s = Shape()
C, Y = (.5, .06, .03), (.85, .5, .03)
s.box((2.35, 0, 1.75), (1.6, 2.2, 1.75), col=Y, r=.16)
s.box((2.5, 0, 2.72), (1.2, 2.1, .3), col=C, r=.1)
s.box((3.17, 0, 2.05), (.03, 1.95, .72), 'glass', (.03, .035, .04), .05)
s.box((3.2, 0, 1.32), (.08, 1.3, .42), col=(.03, .03, .03), r=.03)
for k in range(4):
    s.box((3.25, 0, 1.18 + k * .09), (.02, 1.25, .025), 'metal', (.55, .56, .57), .006)
s.box((3.28, 0, .78), (.16, 2.3, .28), 'metal', (.35, .36, .37), .05)
s.box((.0, 0, .92), (6.2, .9, .22), col=(.04, .04, .04), r=.03)
s.box((-.9, 0, 1.2), (4.7, 2.3, .14), col=(.2, .11, .05), r=.02)
for e in (-1, 1):
    for k in range(4):
        s.box((-.9, e * 1.13, 1.42 + k * .3), (4.7, .05, .26), col=(C, Y, (.05, .2, .32), C)[k], r=.015)
    for i in range(6):
        s.box((-3.15 + i * .9, e * 1.17, 1.88), (.08, .05, 1.35), col=(.9, .85, .7), r=.012)
    s.box((2.35, e * 1.11, 2.1), (.9, .02, .55), 'glass', (.03, .035, .04), .04)
    s.box((3.24, e * .85, 1.12), (.08, .24, .2), 'lamp', (.92, .92, .88), .05)
    s.box((-3.3, e * .95, 1.05), (.05, .2, .16), 'lamp', (.6, .02, .015), .02)
    s.limb((3.1, e * 1.1, 2.5), (3.4, e * 1.32, 2.4), .02, .02, col=(.02, .02, .02))
    s.box((3.42, e * 1.34, 2.15), (.05, .2, .42), col=(.02, .02, .02), r=.02)
    for x in (2.35, -1.5, -2.6):
        s.wheel(x, e * .95, .5, .3, .56, 0, True)
    s.box((2.35, e * 1.02, 1.05), (1.25, .3, .06), col=C, r=.02)
s.box((-3.24, 0, 1.88), (.06, 2.3, 1.35), col=C, r=.02)
s.box((-3.28, 0, 2.05), (.02, 1.5, .5), col=(.9, .82, .55), r=.01)
# a load under a tied sheet
v, f, a, b = [], [], 13, 9
r = np.random.default_rng(2)
for i in range(a):
    for j in range(b):
        x, y = -3.1 + 4.4 * i / (a - 1), -1.08 + 2.16 * j / (b - 1)
        k = min(i, a - 1 - i, 3) / 3 * min(j, b - 1 - j, 2) / 2
        v.append((x, y, 2.52 + .62 * k ** .6 + r.normal() * .035))
f = [(i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1) for i in range(a - 1) for j in range(b - 1)]
s.add(v, f, 'dull', (.13, .16, .13))
s.make('truck')

# --- scooter, once with its rider and once parked
for ridden in (True, False):
    s = Shape()
    s.wheel(.62, 0, .235, .1, .6, 5)
    s.wheel(-.6, 0, .235, .11, .6, 5)
    s.limb((.6, 0, .26), (.44, 0, .92), .04, .04, 'metal', (.3, .3, .31))
    s.box((.5, 0, .62), (.1, .38, .5), 'paint', (1, 1, 1), .045, np.array([[.97, 0, -.24], [0, 1, 0], [.24, 0, .97]]))
    s.box((.62, 0, .5), (.36, .13, .1), 'paint', (1, 1, 1), .045)
    s.box((.1, 0, .3), (.62, .3, .07), col=(.06, .06, .06), r=.03)
    s.box((-.42, 0, .56), (.72, .32, .36), 'paint', (1, 1, 1), .13)
    s.box((-.36, 0, .78), (.74, .28, .1), col=(.03, .03, .03), r=.045)
    s.box((.47, 0, .98), (.16, .26, .16), 'paint', (1, 1, 1), .06)
    s.box((.555, 0, .98), (.03, .16, .1), 'lamp', (.92, .92, .9), .03)
    s.box((-.79, 0, .62), (.04, .18, .08), 'lamp', (.6, .02, .015), .02)
    s.limb((.4, -.34, 1.02), (.4, .34, 1.02), .015, .015, col=(.03, .03, .03))
    s.box((-.5, -.19, .33), (.46, .07, .12), 'metal', (.2, .2, .21), .03)
    for e in (-1, 1):
        s.limb((.42, e * .22, 1.02), (.4, e * .32, 1.24), .008, .008, col=(.03, .03, .03))
        s.ball((.4, e * .33, 1.28), .055, col=(.03, .03, .03), sc=(.3, 1, .8), n=14)
    if ridden:
        person(s, (-.3, 0, .9), .12, (.12, .2, .33), (.09, .09, .1), ((.36, -.3, 1.04), (.36, .3, 1.04)), ((.16, -.12, .4), (.16, .12, .4)), 'paint')
        s.box((-.5, 0, 1.2), (.2, .3, .4), col=(.05, .05, .06), r=.07)
    s.make('scooter' if ridden else 'moped')

# --- people with a glass of chai, and what they sit on
def glass(s, at):
    s.lathe([(0, .001), (0, .026), (.075, .034), (.07, .03), (.066, .001)], at, 'dull', (.45, .2, .06), 14, 'z')


s = Shape()
person(s, (0, 0, .93), .05, (.55, .52, .44), (.08, .09, .13), ((.1, -.26, .8), (.3, .12, 1.18)), ((-.02, -.13, .07), (.06, .12, .07)), None, bend=.03)
glass(s, (.33, .12, 1.19))
s.make('stand')
s = Shape()
person(s, (-.05, 0, .52), .12, (.3, .1, .09), (.12, .13, .16), ((.3, -.14, .72), (.32, .14, .86)), ((.36, -.13, .07), (.42, .13, .07)), None, (.25, .15, .1), bend=.2)
glass(s, (.35, .14, .87))
s.lathe([(0, .17), (.4, .14), (.44, .17), (.45, .16), (.45, .001)], (-.06, 0, 0), 'dull', (.55, .07, .05), 20, 'z')
s.make('sit')
s = Shape()                               # a rope cot
W = (.24, .13, .06)
for x in (-.9, .9):
    for y in (-.45, .45):
        s.lathe([(0, .03), (.2, .045), (.42, .032), (.48, .045), (.5, .001)], (x, y, 0), 'dull', W, 14, 'z')
    s.limb((x, -.45, .4), (x, .45, .4), .026, .026, col=W)
for y in (-.45, .45):
    s.limb((-.9, y, .4), (.9, y, .4), .026, .026, col=W)
for i in range(17):
    s.box((-.84 + i * .105, 0, .415), (.05, .9, .012), col=(.62, .54, .4) if i % 2 else (.5, .42, .3), r=.004)
for i in range(8):
    s.box((0, -.4 + i * .115, .425), (1.76, .05, .012), col=(.66, .58, .44), r=.004)
s.make('cot')
s = Shape()                               # the counter: steel top, stove, pot, kettle, jars
s.box((0, 0, .45), (.75, 2.6, .9), col=(.1, .27, .34), r=.02)
s.box((0, 0, .92), (.85, 2.7, .05), 'metal', (.6, .61, .62), .015)
s.box((-.02, -.75, 1.0), (.45, .6, .12), 'metal', (.3, .3, .31), .02)
s.lathe([(0, .001), (0, .17), (.03, .19), (.25, .2), (.27, .22), (.26, .19), (.2, .18), (.2, .001)], (-.02, -.75, 1.06), 'metal', (.62, .63, .64), 30, 'z')
s.lathe([(0, .001), (0, .1), (.05, .13), (.16, .11), (.2, .05), (.23, .025), (.25, .001)], (0, -.2, .945), 'metal', (.55, .56, .58), 26, 'z')
s.limb((.1, -.2, 1.02), (.23, -.2, 1.14), .016, .01, 'metal', (.55, .56, .58))
for i in range(5):
    s.lathe([(0, .001), (0, .075), (.2, .075), (.22, .06), (.22, .001)], (-.12, .15 + i * .19, .945), 'dull', ((.75, .5, .16), (.6, .3, .1), (.8, .7, .5), (.5, .2, .08), (.8, .62, .3))[i], 20, 'z')
    s.lathe([(.22, .001), (.22, .068), (.26, .068), (.27, .001)], (-.12, .15 + i * .19, .945), 'dull', (.6, .06, .04), 20, 'z')
for i in range(6):
    glass(s, (.22, .1 + i * .1, .945))
s.make('counter')

for o in D.objects:
    o.hide_render = False
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_yup=True, export_apply=True, export_animations=False)
