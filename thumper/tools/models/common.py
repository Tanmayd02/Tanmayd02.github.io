"""Pieces most of the bikes need, on top of kit.py: wheels, brakes, forks, bars, lamps, shocks, tubes. Every one is told its sizes;
none knows which bike it is for. Same frame as kit.py: millimetres, x forward, y up, z to the rider's right."""
import math

import numpy as np

from kit import *  # noqa
import kit

def tyre(R, prof, n, reps):
    """prof: [(radius, z, v)] across; v is the place in the tread picture"""
    k = seg(n, 24)
    a = np.linspace(0, TAU, k + 1)
    P = np.array(prof, float)
    half = P[:, 1]
    G = np.stack([np.stack([np.cos(t) * P[:, 0], np.sin(t) * P[:, 0], half], 1) for t in a])
    m = grid(G)
    m.uv = np.stack([np.stack([np.full(len(P), t / TAU * reps), P[:, 2]], 1) for t in a]).reshape(-1, 2)
    return m


def tyre_profile(crown, n):
    """half section [(r, z)] from crown to bead -> full, smoothly resampled, with v by distance"""
    half = spline(crown, seg(n, 7))
    full = np.vstack([half[::-1] * [1, -1], half[1:]])
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(full, axis=0), axis=1))])
    return np.column_stack([full, d / d[-1]])


def rim(R, w, face, web):
    """closed section. R: lip radius, w: half width at the lip, face: radius where the spokes land, web: half width there"""
    h = [
        (R, w - 1), (R - 1, w), (R - 4, w + 0.6), (R - 7, w - 1), (R - 9, w - 5), (R - 15, w - 8), (R - 19, w - 9), (R - 21, w - 13),
        (face + 7, web + 5), (face + 2, web), (face, web - 4), (face - 1, 0),
    ]
    o = [(R - 14, 0), (R - 14, w - 20), (R - 6, w - 9), (R - 2, w - 4)]
    side = h[:-1]
    prof = [*side, h[-1], *[(r, -z) for r, z in side[::-1]], *[(r, -z) for r, z in o[::-1]], *o[1:]]
    return lathe(prof, 'z', 84, closed=True)


def disc(c, z, R, r, holes, t=4.5):
    H = []
    if kit.LOD < 2:
        n = holes if kit.LOD == 0 else holes // 2
        for i in range(n):
            a = TAU * i / n
            for q, d in ((0.24, 0), (0.5, 0.33), (0.76, 0.66)):
                b = a + TAU / n * d
                H.append(circle(3.6, 7, (math.cos(b) * (r + (R - r) * q), math.sin(b) * (r + (R - r) * q))))
        H = H if kit.LOD == 0 else H[::2]
    return plate(circle(R, 84), t, 0.4, [circle(r, 60), *H], res=1).move(c[0], c[1], z)


def caliper(c, z, side, ang, R, body=(58, 92, 34)):
    """two-piston sliding caliper astride the disc, at angle `ang` round the wheel"""
    w, h, d = body
    L = []
    outer = dome(rounded([(-w / 2, -h / 2), (w / 2 - 8, -h / 2), (w / 2, -h / 2 + 14), (w / 2, h / 2 - 14), (w / 2 - 8, h / 2), (-w / 2, h / 2)], 9), [(0, 0), (0, d * 0.5), (3, d * 0.74), (9, d * 0.86)])
    L.append((outer.move(0, 0, 8), 'caliper'))
    L.append((box(w * 0.6, h * 0.86, 22, (w * 0.18, 0, 0), 4), 'caliper'))
    L.append((box(w * 0.86, h * 0.8, 15, (-2, 0, -14), 4), 'caliper'))
    for s in (-1, 1):
        L.append((cyl(14, 5, 'z', (-4, s * h * 0.23, 8 + d * 0.88), 24), 'caliper'))
        L.append((cyl(9, 3, 'z', (-4, s * h * 0.23, 8 + d * 0.98), 18), 'dark'))
        L.append((allen((w * 0.36, s * h * 0.36, 8 + d * 0.72), 'z', 5.5, 5), 'steel'))
    L.append((cyl(3.4, 16, 'z', (w * 0.34, h * 0.05, 8 + d * 0.9), 8), 'steel'))
    out = []
    for m, k in L:
        if side < 0:
            m = m.scale(1, 1, -1)
        a = math.radians(ang)
        m = m.rot('z', ang).move(c[0] + math.cos(a) * (R - 14), c[1] + math.sin(a) * (R - 14), z)
        out.append((m, k))
    return out


def sprocket(teeth, pitch, t):
    R = pitch / (2 * math.sin(PI / teeth))
    if kit.LOD == 2:
        return plate(circle(R, 60), t, 0, [circle(R - 20, 40), circle(44, 30)][:1], res=1) + plate(circle(R - 18, 40), t * 0.8, 0, [circle(44, 30)], res=1)
    o = []
    for i in range(teeth):
        a = TAU * i / teeth
        for da, r in ((-0.33, R - 4.2), (-0.14, R + 3.6), (0.14, R + 3.6), (0.33, R - 4.2)):
            q = a + da * TAU / teeth
            o.append((math.cos(q) * r, math.sin(q) * r))
    H = [circle(44, 40)]
    for i in range(5):
        a0 = TAU * i / 5 + 0.2
        arc = [(math.cos(a0 + k) * (R - 18), math.sin(a0 + k) * (R - 18)) for k in np.linspace(0, 0.86, seg(8, 4))]
        arc += [(math.cos(a0 + k) * 62, math.sin(a0 + k) * 62) for k in np.linspace(0.86, 0, seg(8, 4))]
        H.append(rounded(arc, 4, 2))
    return plate(o, t, 0.8, H, res=1)


def case_bolts(pts, z, s, r=5.5):
    return join([bolt((x, y, s * z), 'z', r, 5, s) for x, y in pts])


def boss_cap(c, z, s, R, r):
    """black collar and the polished round plate inside it"""
    collar = lathe([(R - 2, 0), (R + 7, 2), (R + 7, 14), (R + 4, 20), (R - 1, 22), (R - 6, 21), (r + 1, 18), (r, 14)], 'z', 72)
    cap = lathe([(r + 0.5, 12), (r + 0.5, 21), (r - 1.5, 25), (r - 7, 26.5), (r * 0.5, 28), (0, 28.6)], 'z', 72)
    f = (lambda m: m if s > 0 else m.scale(1, 1, -1))
    return f(clean(collar)).move(c[0], c[1], s * z), f(clean(cap)).move(c[0], c[1], s * z)


def turn_to(m, d, a):
    """a lathe drawn along +z, turned to point along d from a"""
    from mathutils import Vector as V_
    q = V_((0, 0, 1)).rotation_difference(V_(tuple(d)))
    R = np.array(q.to_matrix())
    m.v = m.v @ R.T + np.asarray(a, float)
    return m


# ---------------------------------------------------------------- where things are
class Rig:
    """axles, tyres and fork line of one bike. leg(y): the fork's middle at height y. d: along the fork, upwards"""

    def __init__(self, wb, rf, rr, rake, leg_z, offset=0):
        self.wb, self.rf, self.rr, self.rake, self.leg_z = wb, rf, rr, rake, leg_z
        self.xf, self.xr = wb / 2, -wb / 2
        self.lx = self.xf + offset
        self.F, self.R = (self.xf, rf, 0), (self.xr, rr, 0)
        a = math.radians(rake)
        self.d = np.array([-math.sin(a), math.cos(a), 0])

    def leg(self, y):
        return self.lx - (y - self.rf) * math.tan(math.radians(self.rake))

    def on_leg(self, y, z=0, dx=0):
        return np.array([self.leg(y) + dx, y, z], float)

    def turned(self, prof, z, n=32):
        """prof [(radius, height above ground)] turned round the fork leg"""
        y0 = prof[0][1]
        c = math.cos(math.radians(self.rake))
        return lathe([(r, (y - y0) / c) for r, y in prof], 'y', n).rot('z', self.rake).move(self.leg(y0), y0, z)


def lod():
    return kit.LOD


def side(m, s):
    """drawn for the right side; s = -1 puts it on the left"""
    return m if s > 0 else m.mirror()


# ---------------------------------------------------------------- wheels
def tyre_for(R, W, bead):
    """section of a tyre from its three sizes: outer radius, width, bead radius"""
    h = [(1, 0), (0.983, 0.26), (0.929, 0.525), (0.827, 0.746), (0.69, 0.907), (0.512, 1), (0.345, 0.988), (0.19, 0.897), (0.071, 0.766), (0, 0.665)]
    return tyre_profile([(bead + k * (R - bead), z * W / 2) for k, z in h], 19)


def arms(c, hub, end, n, wide, deep, start=90, flare=2.6, waist=0.8, r=2.6, bow=0.0):
    """straight spokes, thin in the middle and spread out where they meet the rim. bow: sideways bend in mm"""
    out = []
    for i in range(n):
        a = math.radians(start) + TAU * i / n
        u = np.array([math.cos(a), math.sin(a), 0])
        P = [np.array(c, float) + u * q for q in (hub, hub + (end - hub) * 0.3, hub + (end - hub) * 0.62, end - 26, end - 10, end + 4)]
        P = np.array(P) + np.array([[0, 0, bow * k] for k in (1, 0.8, 0.4, 0.1, 0, 0)])
        w = [wide * 1.25, wide, wide * waist, wide * 0.95, wide * 1.5, wide * flare]
        d = [deep * 1.2, deep, deep * 0.82, deep * 0.74, deep * 0.74, deep * 0.8]
        if kit.LOD == 2:
            P, w, d = P[[0, 3, 5]], [w[0], w[3], w[5]], [d[0], d[3], d[5]]
        out.append(bar(P, w, d, r, n=1 if kit.LOD == 2 else 2))
    return join(out)


def pairs(c, hub, end, n, wide, deep, start=90, open_=0.5, root=0.16, r=2.4):
    """n pairs of slim arms, each pair leaving the hub together and opening towards the rim"""
    out = []
    step = TAU / n / 2
    for i in range(n):
        a = math.radians(start) + TAU * i / n
        P = lambda q, t: np.array([c[0] + math.cos(a + t) * q, c[1] + math.sin(a + t) * q, 0])
        for s in (-1, 1):
            q = [P(hub, s * step * root), P(hub + (end - hub) * 0.35, s * step * (root + (open_ - root) * 0.45)), P(hub + (end - hub) * 0.7, s * step * (root + (open_ - root) * 0.8)), P(end - 12, s * step * open_), P(end + 4, s * step * open_)]
            out.append(bar(q, [wide * 1.2, wide, wide * 0.9, wide * 1.1, wide * 2.2], [deep * 1.15, deep, deep * 0.8, deep * 0.72, deep * 0.78], r))
    return join(out)


def wires(c, flange, end, half, n=36, r=1.9):
    """crossed wire spokes with their nipples. flange: hub radius, half: how far apart the flanges are"""
    n = n if kit.LOD == 0 else n if kit.LOD == 1 else n // 2
    out = []
    for i in range(n):
        a = TAU * i / n
        s = 1 if i % 2 else -1
        k = 1 if (i // 2) % 2 else -1
        b = a + k * 0.62
        p = (c[0] + math.cos(b) * flange, c[1] + math.sin(b) * flange, s * half)
        q = (c[0] + math.cos(a) * end, c[1] + math.sin(a) * end, s * 5)
        out.append(rod(p, q, r, n=6, cap=False))
        if kit.LOD < 2:
            u = (np.array(q) - np.array(p)) / np.linalg.norm(np.array(q) - np.array(p))
            out.append(rod(np.array(q) - u * 15, np.array(q) + u * 2, r * 1.7, n=6, cap=False))
    return join(out)


def round_rim(R, w, d=20):
    """rolled steel rim for wire spokes: two rolled lips and a deep bed. R: lip radius, w: half width"""
    h = [(R - 1, w - 1), (R + 1, w + 1), (R - 1, w + 3), (R - 5, w + 2.4), (R - 7, w - 1), (R - 10, w - 6), (R - d * 0.7, w * 0.55), (R - d, w * 0.2), (R - d - 1, 0)]
    o = [(R - d + 3, 0), (R - d * 0.62, w * 0.5), (R - 6, w - 6)]
    prof = [*h, *[(r, -z) for r, z in h[:-1][::-1]], *[(r, -z) for r, z in o[::-1]], *o[1:]]
    return lathe(prof, 'z', 84, closed=True)


def valve(c, r0, z, at):
    return rod((c[0] + r0, c[1], z), (c[0] + r0 - 32, c[1], z + 9), 4.2, 3.2, 10).rot('z', at, c)


def carrier(C, z, R, r, n, bolts, start=0, t=5, lobe=13, mat='black'):
    """the part between hub and brake disc, with its bolts. Gives [(mesh, material)]"""
    k = seg(16 * n, 6 * n)
    inner = [(math.cos(t_) * (r - lobe * max(0, math.cos(n * t_))), math.sin(t_) * (r - lobe * max(0, math.cos(n * t_)))) for t_ in np.linspace(0, TAU, k, endpoint=False)]
    s = 1 if z > 0 else -1
    a = plate(circle(R, 84), t, 0.6, [inner]).move(C[0], C[1], z).rot('z', start, C)
    b = ring_copies(join([cyl(8.5, 20, 'z', (C[0] + bolts, C[1], z - s * 8), 14), allen((C[0] + bolts, C[1], z + s * (t / 2 + 0.5)), 'z', 6.5, 5, s)]), n, C, start=start)
    return [(a, mat), (b, 'steel')]


def tone_ring(C, z, r=52, n=36):
    """the slotted ring the ABS counts"""
    if kit.LOD == 2:
        return plate(circle(r, 40), 2, 0, [circle(r - 12, 32)]).move(C[0], C[1], z)
    H = [rrect(9, 2.6, 0.6, 1, (r - 7, 0)) for _ in range(1)]
    out = []
    for i in range(n if kit.LOD == 0 else 0):
        a = TAU * i / n
        out.append([(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in H[0]])
    return plate(circle(r, 60), 2, 0.2, [circle(r - 14, 40), *out], res=1).move(C[0], C[1], z)


# ---------------------------------------------------------------- fork
def reflectors(b, g, y, dx=-4, out=30, tall=62, wide=26, on='forks'):
    """the amber strip on each leg"""
    f = b.part(on)
    for s in (1, -1):
        c = g.on_leg(y, s * (g.leg_z + out), dx)
        f(box(wide + 4, tall + 5, 5, (0, 0, -1), 2.5).rot('z', g.rake).move(*c), 'black')
        o = rrect(wide, tall, wide * 0.42, 6)
        f(dome(o, [(0, 0), (0, 2.5), (1.5, 4)], 0, 1).rot('z', g.rake).move(c[0], c[1], abs(c[2])) if s > 0 else dome(o, [(0, 0), (0, 2.5), (1.5, 4)], 0, 1).rot('z', g.rake).move(c[0], c[1], abs(c[2])).mirror(), 'reflex')


def axle_end(b, g, mat='fork', z=82, r=24, up=66):
    """the foot of a conventional leg, with the axle through it"""
    f = b.part('forks')
    x, y = g.xf, g.rf
    for s in (1, -1):
        o = rounded([(x - r - 3, y - r + 2), (x + r - 2, y - r), (x + r + 4, y + 8), (x + r * 0.2, y + up * 0.8), (x - r, y + up * 0.86), (x - r - 9, y + 18)], 13)
        f(side(dome(o, [(0, 0), (0, 24), (3, 29), (8, 31)], z), s), mat)
        f(side(cyl(r * 0.72, 6, 'z', (x, y, z + 33), 28), s), 'steel')
        f(side(cyl(r * 0.34, 8, 'z', (x, y, z + 36), 14), s), 'chrome')
        f(side(allen((x - r * 0.6, y + up * 0.5, z + 31), 'z', 5, 4), s), 'steel')


def clamps(b, g, lo, hi, z, r=30, stem=-58, tk=(34, 24), nut='chrome', deep=1.0):
    """lower and upper fork clamp with the steering stem. lo, hi: heights on the leg"""
    t = b.part('triple-clamp')
    w = z + r + 2
    for y, k in ((lo, tk[0]), (hi, tk[1])):
        o = rounded([(-r - 4, -w), (r, -w), (r + 8, -z * 0.6), (r * 0.9, 0), (r + 8, z * 0.6), (r, w), (-r - 4, w), (-r - 14, z * 0.55), ((stem - 12) * deep, 22), ((stem - 12) * deep, -22), (-r - 14, -z * 0.55)], [24, 24, 14, 14, 14, 24, 24, 14, 18, 18, 14], 4)
        t(plate(o, k, 5).rot('x', 90).rot('z', g.rake).move(g.leg(y), y, 0), 'black')
        for s in (1, -1):
            t(allen((g.leg(y) - r - 12, y - 6, s * z * 0.86), 'x', 5, 5, -1), 'steel')
    a = g.on_leg(lo, 0, stem)
    e = g.on_leg(hi, 0, stem)
    t(rod(a, e, 24, n=24), 'black')
    t(rod(e, e + g.d * (tk[1] / 2 + 10), 17, 15, 6), nut)
    t(rod(e, e + g.d * (tk[1] / 2 + 15), 10, 8, 20), nut)
    for s in (1, -1):
        q = g.on_leg(hi, s * z)
        t(rod(q + g.d * tk[1] * 0.4, q + g.d * (tk[1] / 2 + 6), 19, 17, 28), 'alu' if nut == 'chrome' else 'black')
        t(rod(q + g.d * tk[1] * 0.4, q + g.d * (tk[1] / 2 + 8), 8, 8, 6), 'dark')


# ---------------------------------------------------------------- handlebar and what hangs on it
class Bar:
    """a handlebar given by the points of its right half; everything on it is placed by distance from the inner end of the grip"""

    def __init__(self, pts, radii, r=11.1):
        self.R = round_path(pts, radii, 8)
        self.r = r
        a, e = np.array(pts[-2], float), np.array(pts[-1], float)
        self.LN = np.linalg.norm(e - a)
        self.a, self.d = a, (e - a) / self.LN

    def tube(self):
        L = (self.R * [1, 1, -1])[::-1]
        return tube(np.vstack([L[:-1], self.R]) if abs(self.R[0][2]) < 1e-6 else self.R, self.r, 18)

    def along(self, s):
        return self.a + self.d * s

    def on(self, m, s, k=1):
        """turn a shape drawn along z onto the grip axis at distance s from the last bend; k = -1: the left grip"""
        d = self.d
        m = m.rot('x', -math.degrees(math.asin(d[1]))).rot('y', math.degrees(math.atan2(d[0], d[2]))).move(*self.along(s))
        return m if k > 0 else m.mirror()


def grips(b, B, long=124, mat='rubber', end='black', ribs=11, r=16.4):
    g = b.part('grips')
    for k in (1, -1):
        G0, G1 = B.LN - long - 4, B.LN - 6
        pr = [(12, G0), (r + 3.2, G0 + 1), (r + 3.2, G0 + 5), (r, G0 + 7)]
        if kit.LOD == 0:
            for i in range(ribs):
                q = G0 + 12 + i * (G1 - G0 - 20) / ribs
                pr += [(r, q), (r + 0.9, q + 1.2), (r + 0.9, q + 6.6), (r, q + 7.8)]
        pr += [(r, G1 - 3), (r + 2, G1 - 2), (r + 2, G1), (12, G1)]
        g(B.on(lathe([(q, s - G0) for q, s in pr], 'z', 18), G0, k), mat)
        g(B.on(lathe([(0, 0), (r - 2, 0), (r + 1, 3), (r + 1, 11), (r - 1.5, 16), (0, 17)], 'z', 26), G1, k), end)
        pod = dome(rounded([(-24, -26), (18, -28), (26, -10), (24, 22), (6, 30), (-22, 26)], 9), [(3, 0), (0, 4), (0, 34), (4, 40)])
        g(B.on(pod, G0 - 44, k), 'plastic')
        g(B.on(box(2.4, 14, 12, (-25.4, 9, 20), 1), G0 - 44, k), 'red_plain' if k > 0 else 'alu')
        g(B.on(join([box(3, 8, 14, (-25.6, -8, 22), 1), cyl(4.5, 4, 'x', (-25.6, -18, 14), 14)]), G0 - 44, k), 'alu')


def levers(b, B, long=124, mat='alu', tank='round', reach=30, drop=8):
    """clutch and brake lever, their perches, and the brake fluid pot"""
    v = b.part('levers')
    G0 = B.LN - long - 4
    for k in (1, -1):
        v(B.on(lathe([(11, -12), (17, -12), (18.5, -10), (18.5, 10), (17, 12), (11, 12)], 'z', 24, closed=True), G0 - 62, k), 'black')
        o = B.along(G0 - 62) + [reach, -drop, 0]
        lv = spline([o + [0, 0, -8], o + [6, -3, 26], o + [2, -6, 74], o + [-6, -9, 128], o + [-8, -10, 168]], seg(20, 8))
        q = bar(lv, [15, 14, 11, 10, 9.5, 9], [9, 9, 8, 8, 8, 8], 3.2, (0, 1, 0)) + lathe([(0, -7.5), (5, -5.6), (7.5, 0), (5, 5.6), (0, 7.5)], 'z', 14, lv[-1])
        v(side(q, k), mat)
        v(side(bar([B.along(G0 - 62) + [reach * 0.46, -drop / 2, 0], o + [2, 0, -4]], [26, 20], [18, 14], 5, (0, 1, 0)) + cyl(5.5, 20, 'y', tuple(o + [0, 0, -4]), 12), k), 'black')
    v(B.on(box(44, 22, 58, (0, 0, 0), 5, 3), G0 - 92, 1).move(20, 6, 0), 'black')
    if tank == 'round':
        c = B.along(G0 - 98) + [22, 0, 0]
        v(lathe([(0, 14), (22, 14), (25, 18), (25, 44), (0, 44)], 'y', 32, tuple(c)), 'black')
        v(lathe([(0, 42), (27, 42), (28, 44), (28, 52), (26, 55), (0, 56)], 'y', 32, tuple(c)), 'black')
        v(join([allen(tuple(c + [q * 14, 55, -q * 14]), 'y', 3, 2) for q in (1, -1)]), 'steel')
    else:
        v(B.on(box(48, 22, 56, (0, 0, 0), 5, 3), G0 - 96, 1).move(18, 27, 0), 'black')
        v(B.on(join([allen((-13, 11, 18), 'y', 3, 2), allen((13, 11, -18), 'y', 3, 2)]), G0 - 96, 1).move(18, 27, 0), 'steel')


def mirrors(b, B, c, R=54, s0=-80, back='black', stem='black', long=124, bend=(14, -36, -26), yaw=12, pitch=-5, deep=26, rise=46, r=4.6):
    """round mirrors on a bent stalk. c: middle of the right glass"""
    m_ = b.part('mirrors')
    G0 = B.LN - long - 4
    c = np.array(c, float)
    s = B.along(G0 + s0) + [2, 16, 0]
    k = R / 54
    for q in (1, -1):
        m_(side(rod(s + [0, -8, 0], s + [2, 30, 2], 8.5, 7, 6) + cyl(10.5, 9, 'y', tuple(s + [0, -3, 0]), 6), q), 'black')
        arm = tube(round_path([s + [2, 24, 2], s + [2, rise, 6], c + np.array(bend), c + [16, -14 * k, -8]], [16, 14]), r, 12)
        m_(side(arm, q), stem)
        for m, mat in (
            (lathe([(0, deep), (18 * k, deep - 1), (36 * k, deep * 0.77), (49 * k, deep * 0.4), (54 * k, 1), (54 * k, -3), (52 * k, -5)], 'x', 48), back),
            (lathe([(52 * k, -4), (0, -4.6)], 'x', 48), 'mirror'),
            (lathe([(0, deep + 8), (11, deep + 6), (17, deep - 4), (20, deep - 14)], 'x', 20).move(0, -14 * k, -6), 'black'),
        ):
            m_(side(clean(m).rot('y', yaw).rot('z', pitch).move(*c), q), mat)


def dial_pod(b, c, tilt, R=54, deep=58, body='satin', ring='chrome', z=0, part='dials', base=0.6):
    """a round instrument: housing and ring only, the face is drawn live by the site"""
    i = b.part(part)
    T = lambda m: m.rot('z', tilt).move(c[0], c[1], z)
    k = R / 54
    i(T(lathe([(0, -deep), (R * base, -deep), (R * 0.84, -deep * 0.84), (R * 0.97, -deep * 0.55), (R, -deep * 0.2), (R, 0)], 'y', 48)), body)
    i(T(lathe([(R - 5 * k, 0), (R + 0.5, 0), (R + 2, 2), (R + 2, 7), (R, 9.5), (R - 3.5, 9.5), (R - 5 * k, 6)], 'y', 56, closed=True)), ring)
    return T


# ---------------------------------------------------------------- lamps
def round_lamp(b, c, R, prof, bezel, shell='glossblack', trim='chrome', inside='bar', glass=8, turn=0, lens=None):
    """c: (x of the lens edge, height). prof: shell [(radius, x behind the lens edge)], bezel: ring round the glass [(radius, x)], x forward"""
    h = b.part('headlamp')
    o = (c[0], c[1], 0)
    X = lambda pr, n=72: lathe([(r, x) for r, x in pr], 'x', n, o).rot('z', turn, o)
    h(X(prof), shell)
    h(X(bezel), trim)
    q = lens or R - 9
    h(X([(q, -14), (q * 0.7, -34), (0, -46)], 48), 'reflector')
    if inside == 'bar':  # a bar across the middle, a lamp above and one below
        h(X([(q - 9, -12), (q, -12), (q + 1, -6), (q - 3, -3), (q - 9, -5)], 72), 'drl')
        h(box(9, R * 0.17, q * 1.8, (o[0] - 9, o[1], 0), 4, 2).rot('z', turn, o), 'polish')
        h(cyl(R * 0.17, 12, 'x', (o[0] - 7, o[1], 0), 32).rot('z', turn, o), 'polish')
        for s in (1, -1):
            for k in range(-6, 7):
                z = k * q / 7.6
                top = math.sqrt(max(0, (q - 10) ** 2 - z * z))
                if top > R * 0.24:
                    h(sweep([(o[0] - 34, o[1] + s * R * 0.12, z), (o[0] - 16, o[1] + s * top, z)], [(q / 17, -1), (0, 3.2), (-q / 17, -1)], (0, 0, 1)).rot('z', turn, o), 'reflector')
            h(box(4, R * 0.2, q * 0.86, (o[0] - 24, o[1] + s * R * 0.36, 0), 3).rot('z', turn, o), 'lamp')
    elif inside == 'bulb':  # a fluted glass over one bulb
        h(cyl(R * 0.2, 14, 'x', (o[0] - 20, o[1], 0), 28).rot('z', turn, o), 'lamp')
        h(X([(R * 0.22, -10), (R * 0.27, -10), (R * 0.27, -30), (R * 0.22, -30)], 32), 'polish')
    elif inside == 'ring':  # a light ring and a projector in two halves
        h(X([(q - 13, -10), (q - 2, -10), (q - 1, -5), (q - 4, -2), (q - 12, -3)], 72), 'drl')
        h(box(12, R * 0.12, q * 1.66, (o[0] - 12, o[1], 0), 4, 2).rot('z', turn, o), 'satin')
        for s in (1, -1):
            h(X([(0, -14), (q * 0.3, -14), (q * 0.36, -24), (q * 0.4, -36)], 36).move(0, s * q * 0.36, 0), 'polish')
            h(cyl(q * 0.25, 5, 'x', (o[0] - 12, o[1] + s * q * 0.36, 0), 30).rot('z', turn, o), 'lamp')
    h(X([(q, -1), (q * 0.8, glass * 0.36), (q * 0.45, glass * 0.8), (0, glass)], 56), 'glass')


def round_blinker(b, part, at, s, out=64, R=26, deep=34, ahead=1, stalk=6.5, body='black', lens='lens', foot=0, up=0):
    """a round indicator on a stalk, looking forwards (ahead = 1) or back"""
    p = b.part(part)
    o = np.array([at[0], at[1], 0.0])
    p(rod(o + [0, 0, s * foot], o + [0, up, s * (out - R * 0.6)], stalk * 1.25, stalk, 14), 'black')
    m = lathe([(0, -deep), (R * 0.5, -deep * 0.95), (R * 0.86, -deep * 0.6), (R, -deep * 0.1), (R, 2), (R - 2, 4), (R - 3, 2)], 'x', 32)
    g = lathe([(R - 2.5, 1), (R * 0.75, 4.5), (0, 6)], 'x', 30)
    for q, k in ((m, body), (g, lens)):
        q = clean(q)
        q = q if ahead > 0 else q.scale(-1, 1, 1)
        p(q.move(o[0], o[1] + up, s * out), k)


def bullet_blinker(b, part, at, s, out=60, ahead=1, body='black', lens='amber', L=62, R=17, foot=0):
    """a cone lying along the bike with its lens at the wide end"""
    p = b.part(part)
    o = np.array([at[0], at[1], 0.0])
    p(rod(o + [0, 0, s * foot], o + [0, 0, s * out], 8, 7, 14), 'black')
    m = clean(lathe([(0, -L), (R * 0.35, -L * 0.96), (R * 0.8, -L * 0.5), (R, -8), (R + 1.5, -6), (R + 1.5, 0), (R - 1, 1)], 'x', 28))
    g = clean(lathe([(R, 0), (R * 0.86, 7), (R * 0.45, 12), (0, 13)], 'x', 28))
    for q, k in ((m, body), (g, lens)):
        q = q if ahead > 0 else q.scale(-1, 1, 1)
        p(q.move(o[0], o[1], s * (out + R * 0.7)), k)


# ---------------------------------------------------------------- sheet metal
def guard(path, wide, drop, t=2.4, power=2.6, step=15, n=22, lip=0, flat=0.0):
    """a mudguard: `path` is the middle line of its top in the side view, wide: half width, drop: how far the sides hang; both may vary"""
    P = spline(path, step=step)
    s = np.linspace(0, 1, len(P))
    v = lambda q: np.interp(s, np.linspace(0, 1, len(q)), q) if hasattr(q, '__len__') else np.full(len(P), q, float)
    W, D = v(wide), v(drop)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.stack([-T[:, 1], T[:, 0]], 1)  # one side of the path
    if N[:, 1].mean() < 0:
        N = -N
    u = np.linspace(-1, 1, seg(n, 9) | 1)
    # round over the top, then straight down the sides
    th = u * PI / 2
    cx = np.sign(np.sin(th)) * np.abs(np.sin(th)) ** (2 / power)
    cy = 1 - np.abs(np.cos(th)) ** (2 / power)
    G = [[(p[0] - q[0] * d * k, p[1] - q[1] * d * k, w * h) for h, k in zip(cx, cy)] for p, q, w, d in zip(P, N, W, D)]
    m = solidify(G, t, False)
    if np.cross(np.append(T[0], 0), np.append(N[0], 0))[2] < 0:
        m = solidify(G, t, True)
    return m


def ribbon_on(path, w, z, t=2, mat=None):
    return plate(ribbon2(path, w), t, 0.6, z=z)


def ribbon2(path, w):
    """outline of a strip of constant width along a 2D path"""
    P = np.asarray(path, float)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.stack([-T[:, 1], T[:, 0]], 1)
    return [tuple(p) for p in np.vstack([P + N * w / 2, (P - N * w / 2)[::-1]])]


def cover(outline, z0, levels, s=1, smooth=0, step=9):
    """a pressed cover on one side: outline, starting depth, [(inset, height)]"""
    o = smooth_outline(outline, step) if smooth else outline
    m = dome(o, levels, z0, 1)
    return side(m, s)


# ---------------------------------------------------------------- rear
def twin_shocks(b, a, e, z, r=25, wire=4.1, turns=11, cap=('black', 84), can=(29, 100), spring='spring', body='black', rod_='chrome', lower=60):
    """a: upper eye, e: lower eye (x, y). cap: material and length of the shroud at the top, can: radius and length of the damper at the bottom"""
    h = b.part('shocks')
    for s in (1, -1):
        A, B_ = np.array([a[0], a[1], s * z], float), np.array([e[0], e[1], s * z], float)
        d = (B_ - A) / np.linalg.norm(B_ - A)
        L = np.linalg.norm(B_ - A)
        ang = math.degrees(math.atan2(d[1], d[0])) + 90
        P = lambda k: A + d * k
        lt = lambda pr, n=30: lathe([(q, -k) for q, k in pr], 'y', n).rot('z', ang).move(*A)
        for o in (A, B_):
            h(lathe([(8, -13), (18, -13), (19.5, -11), (19.5, 11), (18, 13), (8, 13)], 'z', 30, tuple(o), closed=True), body)
            h(bolt(tuple(o + [0, 0, s * 14]), 'z', 9, 8, s), 'steel')
        c = cap[1]
        h(lt([(0, 14), (14, 15), (r + 1, 20), (r + 4, 26), (r + 4, c - 4), (r + 2, c), (r - 4, c + 1)]), cap[0])
        h(rod(P(c), P(L - can[1]), 6.5, n=14), rod_)
        h(lt([(16, L - can[1] - 46), (19, L - can[1] - 42), (19, L - 20), (12, L - 13)]), body)
        y1 = L - lower
        h(lt([(18, y1 - 6), (r + 4, y1 - 4), (r + 5, y1 + 1), (r + 4, y1 + 6), (18, y1 + 9)]), body)
        if kit.LOD < 2:
            h(helix(P(c + 2), P(y1 - 4), r, wire, turns, 7, 14), spring)
        else:
            h(lt([(r, c), (r, y1)], 14), spring)


def chain_guard(b, P, z=-120, deep=30, mat='plastic'):
    g = b.part('chain-guard')
    g(plate(rounded(P, 10, 4), 4, 1.2, z=z), mat)
    n = len(P) // 2
    top = P[:n]
    g(plate(ribbon2(spline(top, step=20), 4), deep, 0.8, z=z + deep / 2), mat)


def rear_drive(b, C, teeth, z=-98, hub=58):
    s = b.part('rear-sprocket', C)
    s(sprocket(teeth, 15.875, 7).move(C[0], C[1], z), 'steel')
    s(ring_copies(join([cyl(9, 14, 'z', (C[0] + hub, C[1], z + 5), 14), bolt((C[0] + hub, C[1], z - 5), 'z', 7, 6, -1)]), 5, C, start=36), 'alu')


def swing_ends(b, C, z=106, r=1.0):
    """axle plates, adjusters and nuts at the end of the swingarm"""
    w = b.part('swingarm')
    x, y = C[0], C[1]
    for s in (1, -1):
        w(plate(rounded([(x + 34, y + 26 * r), (x + 34, y - 26 * r), (x - 66, y - 22 * r), (x - 74, y), (x - 66, y + 20 * r)], 8), 18, 3, z=s * z), 'black')
        w(side(dome(rounded([(x + 24, y + 15), (x - 66, y + 13), (x - 72, y - 4), (x - 60, y - 18), (x + 22, y - 18)], 8), [(0, 0), (0, 4), (1, 5.5)], z + 9), s), 'alu')
        w(box(44, 9, 3, (x - 42, y, s * (z + 15)), 1), 'dark')
        w(rod((x - 70, y + 2, s * (z + 6)), (x - 96, y + 3, s * (z + 6)), 4.5, n=8), 'steel')
        w(bolt((x, y, s * (z + 14)), 'z', 14, 12, s), 'steel')
    w(cyl(9, 2 * z + 40, 'z', C, 16), 'steel')


# ---------------------------------------------------------------- feet
def pegs(b, at, z0=150, long=88, mat='rubber', tip=0, s_=(1, -1), up=0):
    """rubber pegs on their arms. at: (x, y)"""
    f = b.part('footpegs')
    for s in s_:
        c = np.array([at[0], at[1], 0])
        f(rod(c + [0, 0, s * (z0 - 26)], c + [0, 0, s * (z0 + 8)], 12, 10, 14), 'black')
        f(box(16, 26, 22, tuple(c + [0, -2, s * (z0 + 4)]), 4), 'alu')
        m = lathe([(0, 0), (11, 0), (13, 4), (14, 14), (15, long - 16), (17, long - 6), (15, long), (0, long + 1)], 'z', 20).scale(1.25, 0.72, 1)
        f(side(m.move(c[0], c[1] + up, z0 + 14), s), mat)
        if kit.LOD == 0:
            f(join([side(box(24, 2.6, 4, (c[0], c[1] + up + 10.6, z0 + 26 + i * 10), 0.8), s) for i in range(6)]), mat)


def toe_lever(b, P, foot, z=-150, part='gear-lever', mat='black', tip='rubber', wide=13, deep=10):
    """gear lever (left) or brake pedal (right): an arm along P [(x, y, z)] with something for the foot at its end"""
    g = b.part(part)
    g(bar(spline(P, seg(12, 5)), [wide * 1.6, wide, wide * 0.92, wide], [deep * 1.1, deep, deep, deep], 3.2), mat)
    e = np.array(P[-1], float)
    if foot == 'peg':
        s = 1 if e[2] > 0 else -1
        m = lathe([(0, 0), (9, 0), (10.5, 3), (10.5, 34), (8, 38), (0, 38)], 'z', 20)
        g(side(m.move(e[0], e[1], abs(e[2]) + 4), s), tip)
        g(rod(e, e + [0, 0, s * 8], 6, n=10), 'steel')
    else:
        g(box(44, 8, 34, tuple(e + [8, 5, 6]), 3), mat)
        if kit.LOD == 0:
            g(join([box(3, 4, 32, tuple(e + [-7 + i * 7, 10, 6]), 0.6) for i in range(5)]), 'steel')


def stand(b, piv, foot, z=(-96, -150), mat='black', spring=True):
    d = b.part('side-stand')
    x, y = piv
    d(plate(rounded([(x - 34, y + 30), (x + 34, y + 34), (x + 38, y - 14), (x - 10, y - 26), (x - 40, y - 8)], 11), 10, 2, z=z[0]), mat)
    m = ((x + foot[0]) / 2, (y + foot[1]) / 2 - 4, (z[0] + z[1]) / 2)
    d(tube(round_path([(x, y, z[0] - 10), m, (foot[0], foot[1], z[1])], [90]), [12, 11, 10, 10], 14), mat)
    d(box(62, 7, 34, (foot[0] - 6, foot[1] + 4, z[1] - 12), 3).rot('x', 12, (foot[0], foot[1], z[1])), mat)
    if spring and kit.LOD < 2:
        d(helix((x - 14, y + 12, z[0] - 14), (x + (foot[0] - x) * 0.5, y + 6, z[0] - 24), 7, 1.6, 20, 5, 9), 'steel')
    d(cyl(11, 24, 'z', (x, y, z[0] - 8), 18), 'steel')


def saree(b, plate_, holes, rails, z=-172, mat='plastic', part='saree-guard'):
    """what every bike sold in India carries on the left behind the rider"""
    g = b.part(part)
    if plate_:
        g(plate(rounded(plate_, 12, 3), 7, 2.4, [rounded(h, 5, 2) for h in holes], z=z), mat)
    for P, r, q in rails:
        g(tube(round_path(P, q), r, 10), 'black')


def pipe(P, r, m=24, step=9):
    return tube(spline(P, step=step), r, m)


def muffler(a, e, prof, n=40, flat=(1.0, 1.0), over=((0.7, 1.5), (0.62, 2.5), (0.5, 1.5), (0.46, -3), (0.45, -70))):
    """a silencer body from a to e. prof [(share of the length, radius)]; the lip turns in at the end. Gives (body, inside, d, length, radius at)"""
    a, e = np.array(a, float), np.array(e, float)
    d = (e - a) / np.linalg.norm(e - a)
    L = np.linalg.norm(e - a)
    T = np.array(prof, float)
    f = PchipInterpolator(T[:, 0], T[:, 1])
    k = np.unique(np.concatenate([np.linspace(0, 1, seg(30, 10)), T[:, 0]]))
    P = a + np.outer(k * L, d)
    _, N, B_ = frames(P, (0, 1, 0))
    th = np.linspace(0, TAU, seg(n, 14), endpoint=False)
    R = f(k)
    G = [[P[i] + R[i] * (flat[0] * math.cos(t) * N[i] + flat[1] * math.sin(t) * B_[i]) for t in th] for i in range(len(P))]
    last = R[-1]
    for r_, k_ in over:
        G.append([a + d * (L + k_) + r_ * last * (flat[0] * math.cos(t) * N[-1] + flat[1] * math.sin(t) * B_[-1]) for t in th])
    m = grid(G, close_v=True)
    m.f = [q[::-1] for q in m.f]
    hole = turn_to(lathe([(last * over[-1][0] + 1, L - 60), (0, L - 60)], 'z', 20), d, a)
    return m, hole, d, L, f


def muffler_skin(a, e, f, flat=(1.0, 1.0)):
    """skin(k, t, lift): a point on a silencer body, k along it, t in degrees from its upper edge towards the rider's right"""
    a, e = np.array(a, float), np.array(e, float)
    _, N, B_ = frames(np.array([a, (a + e) / 2, e]), (0, 1, 0))
    n, q = N[1], B_[1] * (1 if B_[1][2] > 0 else -1)

    def skin(k, t, lift=0.0):
        r, t = float(f(k)), math.radians(t)
        return a + (e - a) * k + (r * flat[0] + lift) * math.cos(t) * n + (r * flat[1] + lift) * math.sin(t) * q
    return skin


def pillow(outline, levels, z0=0, c=None, rings=11, s=1):
    """a pressed cover whose height depends on how far a point is from its edge, so it never folds over itself.
    outline must be visible from c (a point inside). levels: [(distance from the edge, height)]"""
    from shapely.geometry import LineString, Point, Polygon
    o = np.array(outline, float)
    pg = Polygon(o)
    if not pg.exterior.is_ccw:
        o = o[::-1]
    c = np.array(c if c is not None else pg.representative_point().coords[0] if not pg.contains(pg.centroid) else pg.centroid.coords[0], float)
    a = np.unwrap(np.arctan2(o[:, 1] - c[1], o[:, 0] - c[0]))
    if (np.diff(a) < -1e-3).any():
        raise ValueError('pillow: part of the outline cannot be seen from %s' % c)
    wall = [h for q, h in levels if q == 0]
    prof = {}
    for q, h in levels:
        prof[q] = h
    f = PchipInterpolator(list(prof), list(prof.values()), extrapolate=False)
    far = max(prof)
    edge = LineString([*o, o[0]])
    top = max(prof.values())
    G = [[(x, y, h) for x, y in o] for h in wall]
    r = np.linalg.norm(o - c, axis=1).mean()
    ks = 1 - (np.linspace(0, 1, seg(rings, 5) + 1)[1:-1] ** 1.7)
    for k in ks:
        P = c + (o - c) * k
        G.append([(x, y, float(f(min(edge.distance(Point(x, y)), far)))) for x, y in P])
    h = float(f(min(edge.distance(Point(*c)), far)))
    G.append([(c[0], c[1], h)] * len(o))
    m = clean(grid(G, close_v=True)).move(0, 0, z0)
    # outward normals: the top must look towards +z
    n = sum(np.cross(np.array(m.v[q[1]]) - m.v[q[0]], np.array(m.v[q[2]]) - m.v[q[0]])[2] for q in m.f[len(m.f) // 2: len(m.f) // 2 + 40])
    if n < 0:
        m.f = [q[::-1] for q in m.f]
    return side(m, s)


def dome(outline, levels, z0=0, sign=1):
    """kit.dome, but points that would cross over in tight corners stop at the corner of the smaller outline"""
    from shapely.geometry import LineString, Point, Polygon
    m = kit.dome(outline, levels, z0, sign)
    pg = Polygon(outline)
    edge = LineString([*outline, outline[0]])
    n = len(outline)
    for i, (d, h) in enumerate(levels):
        if d < 3:
            continue
        q = pg.buffer(-d, join_style=2)
        if q.is_empty:
            q = pg.buffer(-d * 0.7, join_style=2)
        if q.is_empty:
            continue
        q = max(q.geoms, key=lambda g: g.area) if hasattr(q, 'geoms') else q
        ring = LineString(q.exterior.coords)
        for j in range(n):
            v = m.v[i * n + j]
            if edge.distance(Point(v[0], v[1])) < d - 0.25:
                t = ring.interpolate(ring.project(Point(v[0], v[1])))
                m.v[i * n + j][:2] = (t.x, t.y)
    return m


def patch(K, back, front, a0, a1, n=30, m=6, lift=0.7, s=1):
    """a painted area on a Loft: between the lines x = back(y) and x = front(y), from angle a0 to a1 in degrees (0 top, 90 right, 180 bottom)"""
    G = []
    for t in np.radians(np.linspace(a0, a1, seg(n, 10))):
        row = []
        for k in np.linspace(0, 1, seg(m, 2) + 1):
            y = K.at_x((back(900) + front(900)) / 2)[1]
            for _ in range(14):
                x = back(y) + (front(y) - back(y)) * k
                p = Loft.ring(K.at_x(x), np.array([t]), lift)[0]
                y = y * 0.4 + p[1] * 0.6
            row.append(p)
        G.append(row)
    g = grid(G)
    c = K.at_x(G[len(G) // 2][0][0])
    q = g.f[len(g.f) // 2]
    nrm = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]])
    if np.dot(nrm, g.v[q[0]] - [g.v[q[0]][0], c[1], c[7]]) < 0:
        g.f = [f[::-1] for f in g.f]
    return side(g, s)


def usd_fork(b, g, lo, hi, r=26.5, inner=21.5, foot=430, mat='fork', low='fork_low'):
    """upside-down fork: the thick coloured tube on top, the bright one below, the cast foot round the axle"""
    f = b.part('forks')
    for s in (1, -1):
        z = s * g.leg_z
        f(g.turned([(0, lo), (r - 3, lo), (r + 0.5, lo + 3), (r + 0.5, lo + 34), (r - 1, lo + 38), (r - 1, hi - 4), (r - 4, hi), (0, hi)], z), mat)
        f(g.turned([(inner + 1, lo - 3), (r - 2, lo - 2), (r - 2, lo + 2)], z), 'rubber')
        f(g.turned([(0, foot - 20), (inner, foot - 20), (inner, lo + 4), (0, lo + 4)], z, 28), 'chrome')
        f(g.turned([(0, foot - 60), (inner + 6, foot - 60), (inner + 6, foot - 6), (inner + 3, foot), (inner, foot + 2)], z), low)
        x, y = g.xf, g.rf
        q = g.leg(foot - 40)
        o = rounded([(q - 27, foot - 26), (q + 27, foot - 26), (x + 30, y + 34), (x + 32, y - 12), (x + 14, y - 32), (x - 14, y - 32), (x - 30, y - 8), (q - 32, y + 54)], 14, 4)
        f(side(dome(o, [(0, 0), (0, 30), (4, 38), (9, 41)], g.leg_z - 22), s), low)
        f(side(cyl(19, 7, 'z', (x, y, g.leg_z + 21), 28), s), 'steel')
        f(side(cyl(9, 9, 'z', (x, y, g.leg_z + 24), 14), s), 'chrome')
        f(side(join([allen((x + 22, y - 20, g.leg_z + 18), 'z', 5, 4), allen((x - 20, y - 18, g.leg_z + 18), 'z', 5, 4)]), s), 'steel')


def radial_caliper(c, z, side_, ang, R, body=(64, 112, 40)):
    """a one-piece four-piston caliper bolted from behind"""
    w, h, d = body
    o = rounded([(-w * 0.5, -h * 0.5), (w * 0.34, -h * 0.5), (w * 0.5, -h * 0.36), (w * 0.5, h * 0.36), (w * 0.34, h * 0.5), (-w * 0.5, h * 0.5), (-w * 0.36, 0)], 9)
    L = [(dome(o, [(0, 0), (0, d * 0.4), (3, d * 0.62), (10, d * 0.8), (16, d * 0.84)], 5), 'caliper'),
         (dome(o, [(0, 0), (0, d * 0.3), (4, d * 0.5)], 5).mirror(), 'caliper'), (box(w * 0.5, h * 0.9, 16, (w * 0.2, 0, 0), 4), 'caliper')]
    for s in (-1, 1):
        L.append((cyl(15, 5, 'z', (-3, s * h * 0.23, 5 + d * 0.82), 26), 'caliper'))
        L.append((cyl(10, 3, 'z', (-3, s * h * 0.23, 5 + d * 0.92), 20), 'dark'))
        L.append((allen((w * 0.36, s * h * 0.4, 5 + d * 0.62), 'z', 6, 5), 'steel'))
    out = []
    for m, k in L:
        m = m if side_ > 0 else m.scale(1, 1, -1)
        a = math.radians(ang)
        out.append((m.rot('z', ang).move(c[0] + math.cos(a) * (R - 14), c[1] + math.sin(a) * (R - 14), z), k))
    return out


def blade_blinker(b, part, at, s, out=70, ahead=1, body='black', lens='lens', L=62, foot=0, drop=0):
    """a slim flat indicator reaching out from the bike"""
    p = b.part(part)
    x, y = at
    p(rod((x, y, s * foot), (x, y - drop, s * out), 8, 6.5, 12), 'black')
    m = lathe([(0, 0), (8, 1), (14, 10), (17, L * 0.35), (16, L * 0.75), (9, L * 0.96), (0, L)], 'z', 24).scale(1, 0.56, 1)
    g = lathe([(0, 6), (12, 12), (15.5, L * 0.35), (14.5, L * 0.75), (7, L * 0.93), (0, L - 2)], 'z', 22).scale(0.72, 0.5, 1).move(ahead * 6.4, 0, 0)
    for q, k in ((clean(m), body), (clean(g), lens)):
        p(side(q.move(x, y - drop, out - 4), s), k)


def rim_line(o, t):
    """the machined edge of a fin"""
    P = np.array([(p[0], p[1], 0) for p in o])
    m = grid([[*(P + [0, 0, -t / 2])], [*(P + [0, 0, t / 2])]], close_v=True)
    m.f = [q[::-1] for q in m.f]
    return m
