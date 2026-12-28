"""Modelling kit for Thumper bikes, on top of Blender's Python module.

Everything is written in millimetres in the bike's own frame: x forward, y up, z to the rider's right, with x = 0
halfway between the axles and y = 0 on the ground. finish() turns it into Blender's frame (front is -Y, up is +Z), which
the glTF exporter writes as the standard +Z front, +Y up.
"""
import math
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from scipy.interpolate import PchipInterpolator, CubicSpline

PI, TAU = math.pi, math.pi * 2
Q = 1.0  # curve quality: 1 for LOD0, less for the lighter versions
LOD = 0


def set_quality(lod):
    global Q, LOD
    LOD = lod
    Q = (1.0, 0.56, 0.3)[lod]


def seg(n, least=6):
    """n is the count at full quality"""
    return max(least, int(round(n * Q)))


# ---------------------------------------------------------------- meshes as (verts, faces)
class M:
    """verts Nx3 in mm, faces as index lists"""

    def __init__(self, v, f):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.f = [list(map(int, q)) for q in f]

    def copy(self):
        return M(self.v.copy(), self.f)

    def move(self, x=0, y=0, z=0):
        self.v = self.v + np.array([x, y, z], float)
        return self

    def scale(self, x=1, y=None, z=None):
        s = np.array([x, x if y is None else y, x if z is None else z], float)
        self.v = self.v * s
        if s.prod() < 0:
            self.f = [q[::-1] for q in self.f]
        return self

    def rot(self, axis, deg, at=(0, 0, 0)):
        a = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}.get(axis, axis)
        R = np.array(Matrix.Rotation(math.radians(deg), 3, Vector(a)))
        c = np.array(at, float)
        self.v = (self.v - c) @ R.T + c
        return self

    def mirror(self):
        """to the other side of the bike"""
        c = self.copy()
        return c.scale(1, 1, -1)

    def __add__(self, o):
        n = len(self.v)
        return M(np.vstack([self.v, o.v]), self.f + [[i + n for i in q] for q in o.f])


def both(m):
    return m + m.mirror()


def join(ms):
    ms = list(ms)
    v, f, n = [], [], 0
    for m in ms:
        v.append(m.v)
        f += [[i + n for i in q] for q in m.f]
        n += len(m.v)
    return M(np.vstack(v), f)


def ring_copies(m, n, at=(0, 0, 0), axis='z', start=0):
    return join(m.copy().rot(axis, start + 360 * i / n, at) for i in range(n))


def grid(P, close_u=False, close_v=False, cap=False):
    """P[i][j] -> points. Quads between neighbours. Winding: u x v points out."""
    P = np.asarray(P, float)
    a, b = P.shape[:2]
    f = []
    for i in range(a if close_u else a - 1):
        for j in range(b if close_v else b - 1):
            i2, j2 = (i + 1) % a, (j + 1) % b
            f.append([i * b + j, i2 * b + j, i2 * b + j2, i * b + j2])
    if cap:
        f.append([j for j in range(b)])
        f.append([(a - 1) * b + j for j in range(b)][::-1])
    return M(P.reshape(-1, 3), f)


def axis_map(P, ax):
    """profile drawn around local z -> around the chosen axis"""
    P = np.asarray(P, float)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    if ax == 'z':
        return np.stack([x, y, z], -1)
    if ax == 'x':
        return np.stack([z, x, y], -1)
    return np.stack([y, z, x], -1)


def lathe(prof, ax='z', n=48, at=(0, 0, 0), closed=False, a0=0, a1=360):
    """prof: [(radius, along)]"""
    n = seg(n, 8) if n > 10 else n
    full = abs(a1 - a0 - 360) < 1e-6
    ang = np.radians(np.linspace(a0, a1, n, endpoint=not full))
    pts = [[(r * math.cos(t), r * math.sin(t), h) for t in ang] for r, h in prof]
    m = grid(axis_map(pts, ax), close_u=closed, close_v=full)
    return m.move(*at)


def cyl(r, h, ax='z', at=(0, 0, 0), n=24, r2=None, bev=None):
    """solid, centred on `at`, edges softened"""
    n = min(n, max(8, int(9 + r * 0.75)))
    r2 = r if r2 is None else r2
    b = min(0.8, r * 0.12, h * 0.2) if bev is None else bev
    p = [(0.0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0.0, h / 2)]
    if b <= 0 or LOD == 2:
        p = [(0.0, -h / 2), (r, -h / 2), (r2, h / 2), (0.0, h / 2)]
    return lathe(p, ax, n, at)


def pipe_ring(R, r, h, ax='z', at=(0, 0, 0), n=48, b=0.6):
    """a thick ring: outer R, inner r, height h"""
    p = [(r, -h / 2 + b), (r + b, -h / 2), (R - b, -h / 2), (R, -h / 2 + b), (R, h / 2 - b), (R - b, h / 2), (r + b, h / 2), (r, h / 2 - b)]
    return lathe(p, ax, n, at, closed=True)


def torus(R, r, ax='z', at=(0, 0, 0), n=48, m=10):
    m = seg(m, 5)
    p = [(R + r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, TAU, m, endpoint=False)]
    return lathe(p, ax, n, at, closed=True)


def bolt(at, ax='z', r=5.5, h=5, side=1, flange=True):
    """flanged hex bolt whose head points along +axis (side=1) or -axis"""
    if LOD == 2:
        return cyl(r * 1.2, h, ax, at, 6, bev=0)
    a = [(0, -1), (r * 1.55, -1), (r * 1.55, 0.6), (r * 1.2, 1.4)] if flange else [(0, -1), (r, -1), (r, 1.4)]
    rim = lathe(a, ax, 10)
    hexa = lathe([(r, 1), (r, h - 1), (r * 0.86, h), (r * 0.45, h), (r * 0.42, h - 0.9), (0, h - 0.9)], ax, 6)
    m = rim + hexa
    if side < 0:
        m.rot('y' if ax != 'y' else 'x', 180)
    return m.move(*at)


def allen(at, ax='z', r=6, h=5, side=1):
    """socket-head bolt"""
    if LOD == 2:
        return cyl(r, h, ax, at, 8, bev=0)
    m = lathe([(0, -1), (r, -1), (r, h - 0.8), (r - 0.8, h), (r * 0.56, h), (r * 0.52, h - 2.2), (0, h - 2.2)], ax, 10)
    if side < 0:
        m.rot('y' if ax != 'y' else 'x', 180)
    return m.move(*at)


# ---------------------------------------------------------------- curves
def spline(pts, n=None, closed=False, step=None):
    """smooth curve through points, evenly spaced by length (centripetal, so no loops)"""
    P = np.asarray(pts, float)
    if len(P) == 2 and not closed:
        n = n or 2
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    if closed:
        P = np.vstack([P, P[:1]])
    d = np.sqrt(np.linalg.norm(np.diff(P, axis=0), axis=1))
    t = np.concatenate([[0], np.cumsum(np.maximum(d, 1e-6))])
    cs = CubicSpline(t, P, bc_type='periodic' if closed else 'natural')
    fine = cs(np.linspace(0, t[-1], 40 * len(P)))
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    n = n or max(3, seg(L[-1] / (step or 9), 4))
    s = np.linspace(0, L[-1], n, endpoint=not closed)
    return np.stack([np.interp(s, L, fine[:, k]) for k in range(P.shape[1])], 1)


def round_path(pts, r, n=6):
    """straight runs joined by arcs, the way tube is really bent. r: one radius, or one per corner"""
    P = [np.asarray(p, float) for p in pts]
    out = [P[0]]
    n = max(2, seg(n, 2))
    for i in range(1, len(P) - 1):
        R = r[i - 1] if hasattr(r, '__len__') else r
        a, b, c = P[i - 1], P[i], P[i + 1]
        u, w = a - b, c - b
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        u, w = u / lu, w / lw
        ang = math.acos(np.clip(u @ w, -1, 1))
        if ang > PI - 0.02:
            continue
        d = min(R / math.tan(ang / 2), lu * 0.48, lw * 0.48)
        rr = d * math.tan(ang / 2)
        bis = (u + w) / np.linalg.norm(u + w)
        c0 = b + bis * (rr / math.sin(ang / 2))
        p0, p1 = b + u * d, b + w * d
        e0, e1 = p0 - c0, p1 - c0
        sweep = PI - ang
        for k in range(n + 1):
            s = k / n
            out.append(c0 + (math.sin((1 - s) * sweep) * e0 + math.sin(s * sweep) * e1) / math.sin(sweep))
    out.append(P[-1])
    return np.array(out)


def frames(P, up=(0, 0, 1), closed=False):
    """a steady frame along a path: no twist"""
    T = np.gradient(P, axis=0)
    if closed:
        T = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) / 2
    T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]
    u = np.asarray(up, float)
    if abs(T[0] @ u) > 0.95:
        u = np.array([1.0, 0, 0]) if abs(T[0][0]) < 0.9 else np.array([0, 1.0, 0])
    N = [u - T[0] * (T[0] @ u)]
    N[0] /= np.linalg.norm(N[0])
    for i in range(1, len(P)):
        v = np.cross(T[i - 1], T[i])
        s = np.linalg.norm(v)
        q = N[-1]
        if s > 1e-9:
            a = math.atan2(s, T[i - 1] @ T[i])
            k = v / s
            q = q * math.cos(a) + np.cross(k, q) * math.sin(a) + k * (k @ q) * (1 - math.cos(a))
        q = q - T[i] * (T[i] @ q)
        N.append(q / np.linalg.norm(q))
    N = np.array(N)
    return T, N, np.cross(T, N)


def tube(path, r, m=12, cap=True, closed=False, up=(0, 0, 1)):
    """round tube along points. r: one radius or one per point"""
    P = np.asarray(path, float)
    m = seg(m, 5)
    T, N, B = frames(P, up, closed)
    R = np.full(len(P), r, float) if np.isscalar(r) else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
    t = np.linspace(0, TAU, m, endpoint=False)
    G = P[:, None, :] + R[:, None, None] * (np.cos(t)[None, :, None] * N[:, None, :] + np.sin(t)[None, :, None] * B[:, None, :])
    g = grid(G, close_u=closed, close_v=True, cap=cap and not closed)
    g.f = [q[::-1] for q in g.f]
    return g


def sweep(path, section, up=(0, 0, 1), cap=True, scale=None):
    """any closed 2D outline along a path. section: [(a, b)], a along `up`, b sideways"""
    P = np.asarray(path, float)
    T, N, B = frames(P, up)
    s = np.asarray(section, float)
    k = np.ones(len(P)) if scale is None else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(scale)), scale)
    G = P[:, None, :] + k[:, None, None] * (s[None, :, 0:1] * N[:, None, :] + s[None, :, 1:2] * B[:, None, :])
    g = grid(G, close_v=True, cap=cap)
    g.f = [q[::-1] for q in g.f]
    return g


def rod(a, b, r, r2=None, n=12, cap=True):
    r2 = r if r2 is None else r2
    return tube(np.array([a, b], float), [r, r2], n, cap)


def helix(a, b, R, r, turns, m=8, per=16, ends=0.6):
    """coil spring from a to b, closed at the ends"""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    u = np.cross(d, [0, 0, 1.0])
    u = u / np.linalg.norm(u) if np.linalg.norm(u) > 1e-3 else np.array([1.0, 0, 0])
    w = np.cross(d, u)
    n = int(turns * seg(per, 8))
    t = np.linspace(0, 1, n)
    h = np.interp(t, [0, ends / turns, 1 - ends / turns, 1], [r / L, 1.6 * r / L, 1 - 1.6 * r / L, 1 - r / L])
    P = a + np.outer(h * L, d) + R * (np.outer(np.cos(t * turns * TAU), u) + np.outer(np.sin(t * turns * TAU), w))
    return tube(P, r, m)


def superloft(secs, n=48, along=60, cap=True, ends=None):
    """skin over cross-sections across the bike. Each: dict or tuple
    (x, y_mid, half_width, up, down, p_up, p_down[, z]) - superellipse above and below the widest line."""
    S = np.array([list(s) + [0] * (8 - len(s)) for s in secs], float)
    d = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(S[:, :5], axis=0), axis=1), 1e-3))])
    f = PchipInterpolator(d, S)
    K = max(len(secs), seg(along, 8))
    s = np.linspace(0, d[-1], K)
    if ends is not None:  # crowd rows towards the ends, where a shape closes
        w = 0.5 - 0.5 * np.cos(np.linspace(0, PI, K))
        s = (ends * w + (1 - ends) * np.linspace(0, 1, K)) * d[-1]
    A = f(s)
    n = seg(n, 12)
    n += n % 2
    t = np.linspace(0, TAU, n, endpoint=False)
    G = []
    for x, ym, hw, u, dn, pu, pd, z in A:
        c, si = np.cos(t), np.sin(t)
        p = np.where(c >= 0, pu, pd)
        yy = np.sign(c) * np.abs(c) ** (2 / p) * np.where(c >= 0, u, dn)
        zz = np.sign(si) * np.abs(si) ** (2 / p) * hw
        G.append(np.stack([np.full(n, x), ym + yy, z + zz], 1))
    g = grid(G, close_v=True, cap=cap)
    return g


# ---------------------------------------------------------------- Blender-made shapes
def _to_m(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    e = ob.evaluated_get(dg)
    me = e.to_mesh()
    m = M([v.co[:] for v in me.vertices], [p.vertices[:] for p in me.polygons])
    e.to_mesh_clear()
    d = ob.data
    bpy.data.objects.remove(ob)
    if isinstance(d, bpy.types.Mesh):
        bpy.data.meshes.remove(d)
    else:
        bpy.data.curves.remove(d)
    return m


def _ob(m, name='tmp'):
    me = bpy.data.meshes.new(name)
    me.from_pydata(m.v.tolist(), [], m.f)
    me.validate()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def plate(outline, d, bev=1.0, holes=(), at=(0, 0, 0), res=2, z=None):
    """flat shape in the side plane (x, y), d thick along z, edges rounded inside its own outline"""
    c = bpy.data.curves.new('p', 'CURVE')
    c.dimensions = '2D'
    c.fill_mode = 'BOTH'
    b = min(bev, d * 0.45)
    c.extrude = d / 2 - b
    c.bevel_depth = b
    c.bevel_resolution = 0 if LOD else max(0, res - 1)
    c.offset = -b
    for o in [outline, *holes]:
        s = c.splines.new('POLY')
        s.points.add(len(o) - 1)
        for q, p in zip(s.points, o):
            q.co = (p[0], p[1], 0, 1)
        s.use_cyclic_u = True
    ob = bpy.data.objects.new('p', c)
    bpy.context.scene.collection.objects.link(ob)
    m = clean(_to_m(ob))
    return m.move(at[0], at[1], at[2] if z is None else z)


def clean(m, dist=0.01):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in m.v]
    for f in m.f:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if any(len(e.link_faces) != 2 for e in bm.edges):
        # an open shell has no inside, so take its middle as the inside
        bm.normal_update()
        c = sum((v.co for v in bm.verts), Vector()) / max(1, len(bm.verts))
        if sum(f.normal.dot(f.calc_center_median() - c) * f.calc_area() for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    r = M([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    return r


def mod(m, *mods):
    """run Blender modifiers: ('BEVEL', {...}), ('SUBSURF', {...}), ..."""
    ob = _ob(m)
    for kind, o in mods:
        q = ob.modifiers.new(kind, kind)
        for k, v in o.items():
            setattr(q, k, v)
    bpy.context.view_layer.update()
    return _to_m(ob)


def bevel(m, w=1.5, segs=2, angle=35):
    if LOD == 2:
        return m
    return mod(clean(m), ('BEVEL', dict(width=w, segments=segs if LOD == 0 else 1, limit_method='ANGLE', angle_limit=math.radians(angle), harden_normals=False)))


def subd(m, lv=2):
    return mod(m, ('SUBSURF', dict(levels=max(1, lv - LOD), render_levels=max(1, lv - LOD))))


def cut(a, b, op='DIFFERENCE'):
    A, B = _ob(clean(a)), _ob(clean(b))
    q = A.modifiers.new('b', 'BOOLEAN')
    q.operation = op
    q.solver = 'EXACT'
    q.object = B
    bpy.context.view_layer.update()
    r = _to_m(A)
    d = B.data
    bpy.data.objects.remove(B)
    bpy.data.meshes.remove(d)
    return r


def box(w, h, d, at=(0, 0, 0), bev=1.5, segs=2):
    x, y, z = w / 2, h / 2, d / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]
    m = M(v, f)
    if bev and LOD < 2:
        m = bevel(m, min(bev, w * 0.45, h * 0.45, d * 0.45), segs)
    return m.move(*at)


def rrect(w, h, r, n=5, at=(0, 0)):
    n = max(1, seg(n, 1))
    r = min(r, w / 2 - 0.01, h / 2 - 0.01)
    P = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            t = math.radians(a + 90 * k / n)
            P.append((at[0] + cx + r * math.cos(t), at[1] + cy + r * math.sin(t)))
    return P


def circle(r, n=32, at=(0, 0)):
    n = seg(n, 8)
    return [(at[0] + r * math.cos(t), at[1] + r * math.sin(t)) for t in np.linspace(0, TAU, n, endpoint=False)]


def rounded(pts, r, n=5):
    """polygon with rounded corners. r: one radius or one per corner"""
    P = [np.asarray(p, float) for p in pts]
    out = []
    n = max(1, seg(n, 1))
    for i, b in enumerate(P):
        R = r[i] if hasattr(r, '__len__') else r
        a, c = P[i - 1], P[(i + 1) % len(P)]
        u, w = a - b, c - b
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        u, w = u / lu, w / lw
        ang = math.acos(np.clip(u @ w, -1, 1))
        if R <= 0 or ang > PI - 0.02:
            out.append(tuple(b))
            continue
        d = min(R / math.tan(ang / 2), lu * 0.49, lw * 0.49)
        for k in range(n + 1):
            s = k / n
            p0, p1 = b + u * d, b + w * d
            out.append(tuple((1 - s) ** 2 * p0 + 2 * s * (1 - s) * b + s * s * p1))
    return out


def smooth_outline(pts, step=8):
    P = spline([tuple(p) for p in pts], closed=True, step=step)
    return [tuple(p) for p in P]


def dome(outline, levels, z0=0, sign=1):
    """a shape that rises from its outline in steps: levels = [(inset, height)]. Good for covers and panels.
    Rings are the outline pulled inward along its own normals, so rounded edges stay even."""
    P = np.asarray(outline, float)
    area = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    if area < 0:
        P = P[::-1]
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)  # inward for counter-clockwise
    c = P.mean(0)
    rows = []
    for inset, h in levels:
        R = P + nrm * inset
        rows.append(np.column_stack([R, np.full(len(R), z0 + sign * h)]))
    g = grid(rows, close_v=True)
    k = len(g.v)
    top = levels[-1][1]
    g.v = np.vstack([g.v, [[c[0], c[1], z0 + sign * top]]])
    b = len(P)
    o = (len(levels) - 1) * b
    g.f += [[o + j, o + (j + 1) % b, k] for j in range(b)]
    g.f.append(list(range(b))[::-1])
    if sign < 0:
        g.f = [q[::-1] for q in g.f]
    return g


# ---------------------------------------------------------------- parts
class Bike:
    def __init__(self, name):
        self.name = name
        self.parts = {}  # id -> dict(pivot, bags{mat: [M]})
        self.order = []

    def part(self, pid, pivot=(0, 0, 0)):
        p = self.parts.setdefault(pid, dict(pivot=pivot, bags={}, sharp={}))
        if pid not in self.order:
            self.order.append(pid)

        def add(m, mat):
            p['bags'].setdefault(mat, []).append(m if isinstance(m, M) else join(m))

        return add




class Loft:
    """a skin whose cross-sections can be asked for again, so trim can be laid exactly on it"""

    def __init__(self, secs):
        S = np.array([list(s) + [0] * (8 - len(s)) for s in secs], float)
        d = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(S[:, :5], axis=0), axis=1), 1e-3))])
        self.f, self.L = PchipInterpolator(d, S), d[-1]
        self.fine = self.f(np.linspace(0, d[-1], 1500))

    def at_x(self, x):
        """the section at x (only where x keeps growing along the skin)"""
        F = self.fine
        o = np.argsort(F[:, 0], kind='stable')
        return np.array([np.interp(x, F[o, 0], F[o, k]) for k in range(8)])

    @staticmethod
    def ring(sec, t, grow=0.0):
        x, ym, hw, u, dn, pu, pd, z = sec
        c, s = np.cos(t), np.sin(t)
        p = np.where(c >= 0, pu, pd)
        yy = np.sign(c) * np.abs(c) ** (2 / p) * (np.where(c >= 0, u, dn) + grow)
        zz = np.sign(s) * np.abs(s) ** (2 / p) * (hw + grow)
        return np.stack([np.full_like(t, x), ym + yy, z + zz], -1)

    def top(self, x, z, lift=0.0):
        """a point on the upper skin, by x and sideways distance"""
        s = self.at_x(x)
        k = min(1.0, abs(z - s[7]) / s[2])
        return np.array([x, s[1] + s[3] * (1 - k ** s[5]) ** (1 / s[5]) + lift, z])

    def mesh(self, n=48, along=60, ends=0.0, rows=None, disp=None, grow=0.0, cap=True, angles=None):
        if rows is not None:
            A = np.array([self.at_x(x) for x in rows])
        else:
            K = seg(along, 8)
            u = np.linspace(0, 1, K)
            w = 0.5 - 0.5 * np.cos(u * PI)
            A = self.f((ends * w + (1 - ends) * u) * self.L)
        n = seg(n, 12)
        n += n % 2
        t = np.linspace(0, TAU, n, endpoint=False) if angles is None else np.asarray(angles)
        G = np.stack([self.ring(a, t, grow) for a in A])
        if disp is not None:
            N = surface_normals(G, True)
            G = G + N * disp(G, np.broadcast_to(t, G.shape[:2]))[..., None]
        g = grid(G, close_v=angles is None, cap=cap)
        return g


def surface_normals(G, close_v=False):
    du = np.gradient(G, axis=0)
    dv = (np.roll(G, -1, 1) - np.roll(G, 1, 1)) if close_v else np.gradient(G, axis=1)
    N = np.cross(du, dv)
    return N / np.maximum(np.linalg.norm(N, axis=2), 1e-9)[..., None]


def solidify(G, t, flip=False):
    """an open sheet of points -> a closed shell t thick (grown to the inside)"""
    G = np.asarray(G, float)
    N = surface_normals(G) * (-1 if flip else 1)
    I = G - N * t
    R = np.concatenate([G, I[:, ::-1]], 1)
    return clean(grid(R, close_v=True, cap=True))


def bar(path, w, d, r=2.5, up=(0, 0, 1), n=2):
    """cast arm: rounded-rectangle section along a path. w across, d along `up`; both may vary"""
    P = np.asarray(path, float)
    T, N, B = frames(P, up)
    s = np.linspace(0, 1, len(P))
    W = np.interp(s, np.linspace(0, 1, len(w)), w) if hasattr(w, '__len__') else np.full(len(P), w, float)
    D = np.interp(s, np.linspace(0, 1, len(d)), d) if hasattr(d, '__len__') else np.full(len(P), d, float)
    G = []
    for i in range(len(P)):
        q = np.array(rrect(D[i], W[i], r, n))
        G.append(P[i] + q[:, 0:1] * N[i] + q[:, 1:2] * B[i])
    g = grid(G, close_v=True, cap=True)
    return clean(g)


def ribbon(path2, width, on, lift=0.6):
    """a flat stripe laid on a surface. path2: [(a, b)]; on(a, b, lift) -> xyz"""
    P = np.asarray(path2, float)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    n = np.stack([-t[:, 1], t[:, 0]], 1)
    G = [[on(*(p + q * s), lift) for s in (width / 2, -width / 2)] for p, q in zip(P, n)]
    return grid(G)
