"""Honda CB350RS, 2025 DLX Pro. Shape measured from side, front and rear reference views, scaled by the published
wheelbase. See references/README.md and measurements.json. Lengths are millimetres."""
import math
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np
from kit import *  # noqa

WB = 1441
XF, RF = WB / 2, 331
XR, RR = -WB / 2, 321
CRANK = (101, 360)
TILT = 3.0
LEG_Z = 100
RAKE = 26.0


def leg(y):
    """fork centreline"""
    return 712 - (y - RF) * math.tan(math.radians(RAKE))


def ph(x, y, z=0):
    """a point read off a side photograph -> true position, undoing perspective for how far out it sits.
    The sprung half is set 15 mm lower than photographed: the published heights are for a settled bike."""
    k = abs(z) / 6400
    return (x * (1 - k), y + 3 + k * (1300 - y), z)


def phs(pts, z):
    return [ph(x, y, z)[:2] for x, y in pts]


def up(h, dx=0, z=0):
    """a point along the cylinder axis, h above the crank"""
    a = math.radians(TILT)
    return (CRANK[0] + math.sin(a) * h + math.cos(a) * dx, CRANK[1] + math.cos(a) * h - math.sin(a) * dx, z)


def on_cyl(m, h=0):
    """lay a plate drawn flat (x, y) across the cylinder axis at height h"""
    return m.rot('x', -90).move(0, h, 0).rot('z', -TILT).move(CRANK[0], CRANK[1], 0)


def make(b):
    front_wheel(b)
    rear_wheel(b)
    fork(b)
    cockpit(b)
    lamp(b)
    front_guard(b)
    tank(b)
    seat(b)
    panels(b)
    tail(b)
    frame(b)
    rear_end(b)
    engine(b)
    intake(b)
    exhaust(b)
    controls(b)
    wiring(b)


# ---------------------------------------------------------------- wheels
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


def spokes(c, hub, y, end, wide, deep, start):
    """seven stems that each split in two, landing evenly round the rim"""
    out = []
    step = TAU / 14
    for i in range(7):
        a = math.radians(start) + TAU * i / 7
        P = lambda r, t: np.array([c[0] + math.cos(a + t) * r, c[1] + math.sin(a + t) * r, 0])
        out.append(bar([P(hub, 0), P(y * 0.55, 0), P(y * 1.04, 0)], [wide * 1.5, wide * 1.1, wide * 1.15], [deep * 1.25, deep, deep * 0.86], 3.5))
        for s in (-1, 1):
            q = spline([P(y * 0.86, 0), P(y * 1.12, s * step * 0.2), P((y + end) * 0.52, s * step * 0.42), P(end - 14, s * step * 0.497), P(end + 4, s * step * 0.505)], seg(12, 5))
            out.append(bar(q, [wide * 0.72, wide * 0.56, wide * 0.5, wide * 0.5, wide * 0.56, wide * 1.3], [deep * 0.84, deep * 0.72, deep * 0.62, deep * 0.6, deep * 0.62, deep * 0.8], 2.6))
    return join(out)


def disc(c, z, R, r, holes, t=4.5):
    H = []
    if LOD < 2:
        n = holes if LOD == 0 else holes // 2
        for i in range(n):
            a = TAU * i / n
            for q, d in ((0.24, 0), (0.5, 0.33), (0.76, 0.66)):
                b = a + TAU / n * d
                H.append(circle(3.6, 7, (math.cos(b) * (r + (R - r) * q), math.sin(b) * (r + (R - r) * q))))
        H = H if LOD == 0 else H[::2]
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


def front_wheel(b):
    C = (XF, RF, 0)
    t = b.part('front-tyre', C)
    t(tyre(RF, tyre_profile([(331, 0), (329.6, 13), (325, 26), (316.5, 37), (305, 45), (290, 49.6), (276, 49), (263, 44.5), (253, 38), (247, 33)], 19), 120, 26).move(*C), 'tyre')
    w = b.part('front-wheel', C)
    w(rim(255, 36, 221, 20).move(*C), 'rim')
    w(spokes(C, 28, 96, 222, 19, 30, 90), 'rim')
    w(lathe([(0, -44), (24, -44), (26, -40), (27, -20), (36, -12), (37, 12), (30, 22), (30, 47), (0, 47)], 'z', 40, C), 'rim')
    w(join([cyl(16, 22, 'z', (XF, RF, s * 58), 24) for s in (1, -1)]), 'dark')
    w(cyl(8.5, 236, 'z', C, 16), 'steel')
    w(rod((XF + 236, RF, 14), (XF + 206, RF, 26), 4.2, 3.2, 10).rot('z', 200, C), 'rubber')  # valve
    d = b.part('front-disc', C)
    d(disc(C, 62, 155, 118, 24), 'disc')
    lob = [(math.cos(t) * (96 + 10 * math.cos(7 * t) + (12 if math.cos(7 * t) > 0 else 0) * math.cos(7 * t)), math.sin(t) * (96 + 10 * math.cos(7 * t) + (12 if math.cos(7 * t) > 0 else 0) * math.cos(7 * t))) for t in np.linspace(0, TAU, seg(112, 42), endpoint=False)]
    inner = [(math.cos(t) * (88 - 13 * max(0, math.cos(7 * t))), math.sin(t) * (88 - 13 * max(0, math.cos(7 * t)))) for t in np.linspace(0, TAU, seg(112, 42), endpoint=False)]
    d(plate([(x, y) for x, y in circle(119, 84)], 5, 0.6, [inner]).move(XF, RF, 60).rot('z', 12.9, C), 'black')
    d(ring_copies(join([cyl(9, 26, 'z', (XF + 96, RF, 48), 14), allen((XF + 96, RF, 62.5), 'z', 6.5, 5)]), 7, C, start=12.9), 'steel')
    for m, k in caliper(C, 62, 1, 157, 142):
        b.part('front-caliper')(m, k)
    c = b.part('front-caliper')
    # bracket from the caliper to the fork leg
    lug = plate(rounded([(XF - 118, RF + 100), (XF - 76, RF + 118), (XF - 60, RF + 60), (XF - 82, RF + 24), (XF - 100, RF + 40)], 9), 9, 1.5, z=84)
    c(lug, 'black')
    c(join([bolt((XF - 90, RF + 96, 88)), bolt((XF - 74, RF + 40, 88))]), 'steel')
    c(tube(spline([(XF - 118, RF + 88, 88), (XF - 128, RF + 130, 100), (XF - 104, RF + 190, 112), (leg(560) - 36, 560, 108)]), 4.2, 8), 'rubber')


def rear_wheel(b):
    C = (XR, RR, 0)
    t = b.part('rear-tyre', C)
    t(tyre(RR, tyre_profile([(321, 0), (319.6, 19), (315, 38), (305, 55), (291, 68), (275, 74.5), (259, 74), (245, 68), (234, 59), (227, 52)], 19), 120, 20).move(*C), 'tyre')
    w = b.part('rear-wheel', C)
    w(rim(230, 57, 190, 30).move(*C), 'rim')
    w(spokes(C, 40, 88, 191, 19, 40, 77), 'rim')
    w(lathe([(0, -60), (52, -60), (56, -54), (56, -34), (44, -26), (44, 26), (34, 34), (32, 56), (0, 56)], 'z', 44, C), 'rim')
    w(rod((XR + 205, RR, 20), (XR + 176, RR, 34), 4.2, 3.2, 10).rot('z', 250, C), 'rubber')
    d = b.part('rear-disc', C)
    d(disc(C, 66, 120, 88, 22), 'disc')
    inner = [(math.cos(t) * (62 - 20 * max(0, math.cos(5 * t))), math.sin(t) * (62 - 20 * max(0, math.cos(5 * t)))) for t in np.linspace(0, TAU, seg(90, 30), endpoint=False)]
    d(plate(circle(89, 72), 5, 0.6, [inner]).move(XR, RR, 64), 'black')
    d(ring_copies(join([cyl(8, 16, 'z', (XR + 52, RR, 58), 12), allen((XR + 52, RR, 66.5), 'z', 6.5, 5)]), 5, C), 'steel')
    for m, k in caliper(C, 66, 1, 42, 106, (50, 74, 30)):
        b.part('rear-caliper')(m, k)
    c = b.part('rear-caliper')
    c(plate(rounded([(XR + 20, RR - 26), (XR - 22, RR - 14), (XR - 12, RR + 26), (XR + 40, RR + 64), (XR + 92, RR + 78), (XR + 106, RR + 40)], 10), 8, 1.5, [circle(12, 20, (XR, RR))], z=88), 'black')
    c(tube(spline([(XR + 74, RR + 96, 90), (XR + 120, RR + 104, 100), (XR + 260, RR + 88, 100), (XR + 420, RR + 110, 92), (-215, 420, 84)]), 4, 8), 'rubber')
    s = b.part('rear-sprocket', C)
    s(sprocket(38, 15.875, 7).move(XR, RR, -99), 'steel')
    s(ring_copies(join([cyl(9, 14, 'z', (XR + 58, RR, -94), 14), bolt((XR + 58, RR, -104), 'z', 7, 6, -1)]), 5, C, start=36), 'alu')


def sprocket(teeth, pitch, t):
    R = pitch / (2 * math.sin(PI / teeth))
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


# ---------------------------------------------------------------- front end
def along_leg(y0, y1, r, z, r2=None, n=28):
    return rod((leg(y0), y0, z), (leg(y1), y1, z), r, r2, n)


def leg_lathe(prof, z, n=32):
    """prof [(radius, height above ground)] turned round the fork leg"""
    y0 = prof[0][1]
    c = math.cos(math.radians(RAKE))
    m = lathe([(r, (y - y0) / c) for r, y in prof], 'y', n)
    return m.rot('z', RAKE).move(leg(y0), y0, z)


def fork(b):
    f = b.part('forks')
    for z in (LEG_Z, -LEG_Z):
        s = 1 if z > 0 else -1
        f(leg_lathe([(0, 312), (17, 312), (22, 318), (23.5, 345), (24, 470), (26.5, 540), (27.5, 585), (29.5, 592), (29.5, 612), (0, 612)], z), 'fork')
        f(leg_lathe([(0, 600), (20.5, 600), (20.5, 962), (0, 962)], z, 28), 'chrome')
        f(leg_lathe([(29.5, 742), (32, 745), (32, 792), (29.5, 796), (0, 796)], z), 'satin')
        # axle clamp
        f(dome(rounded([(XF - 26, RF - 22), (XF + 22, RF - 24), (XF + 28, RF + 10), (XF + 6, RF + 52), (XF - 24, RF + 58), (XF - 34, RF + 20)], 14), [(0, 0), (0, 22), (3, 27), (8, 29)], s * 82, s), 'fork')
        f(cyl(15, 6, 'z', (XF + 2, RF - 2, s * 112), 28), 'fork')
        f(bolt((XF + 2, RF - 2, s * 115), 'z', 9, 9, s), 'steel')
        f(allen((XF - 16, RF + 30, s * 110), 'z', 5, 4, s), 'steel')
        # reflector and its bracket, just behind the leg
        c = np.array([leg(515) - 38, 515, s * (LEG_Z + 14)])
        f(box(7, 72, 4, (0, 0, -3), 1).rot('z', RAKE).move(*c), 'black')
        f(box(31, 60, 6, (0, 0, 2), 2.5, 3).rot('z', RAKE).move(*c), 'reflex')
        f(rod(c + [0, 26, -4], (leg(545), 545, s * LEG_Z), 5, n=8), 'black')
    g = b.part('gaiters')
    y0, y1, n = 604, 746, 13
    P = [(27, y0 - 4), (33, y0 - 2)]
    for i in range(n):
        y = y0 + (y1 - y0) * (i + 0.5) / n
        h = (y1 - y0) / n
        taper = 38.5 - 3.5 * i / n
        P += [(taper - 9, y - h * 0.48), (taper - 1, y - h * 0.14), (taper - 1, y + h * 0.14)]
    P += [(30, y1 + 1), (33, y1 + 2), (33, y1 + 9), (27, y1 + 10)]
    if LOD == 2:
        P = [(27, y0), (35, y0 + 4), (32, y1), (27, y1 + 8)]
    for z in (LEG_Z, -LEG_Z):
        g(leg_lathe(P, z, 28), 'rubber')
    t = b.part('triple-clamp')
    # lower clamp
    a = RAKE
    lo = plate(rounded([(-36, -132), (30, -132), (44, -70), (52, 0), (44, 70), (30, 132), (-36, 132), (-46, 60), (-60, 0), (-46, -60)], [26, 26, 20, 20, 20, 26, 26, 16, 24, 16]), 36, 5)
    t(lo.rot('x', 90).rot('z', a).move(leg(815) - 10, 812, 0), 'black')
    hi = plate(rounded([(-34, -134), (32, -134), (40, -80), (34, -40), (34, 40), (40, 80), (32, 134), (-34, 134), (-46, 70), (-72, 34), (-72, -34), (-46, -70)], [30, 30, 14, 10, 10, 14, 30, 30, 14, 20, 20, 14]), 22, 5)
    t(hi.rot('x', 90).rot('z', a).move(leg(958) - 6, 955, 0), 'black')
    for z in (LEG_Z, -LEG_Z):
        t(leg_lathe([(24, 962), (24, 971), (21, 975), (13, 975), (12, 972), (0, 972)], z, 28), 'alu')
        t(join([allen((leg(815) - 46, 806, z * 0.72), 'x', 5, 5, -1)]), 'steel')
    ax = lambda y: leg(y) - 62
    d = np.array([-math.sin(math.radians(a)), math.cos(math.radians(a)), 0])
    p = np.array([ax(955) + 6, 962, 0])
    t(rod(p, p + d * 12, 19, 17, 6), 'chrome')
    t(rod(p + d * 10, p + d * 16, 11, 9, 20), 'chrome')
    t(rod((ax(800), 800, 0), (ax(950), 950, 0), 24, n=24), 'black')
    # risers
    for z in (38, -38):
        t(bar([(leg(958) - 26, 966, z), (leg(958) - 34, 990, z), (350, 1012, z)], [46, 38, 34], [30, 27, 26], 7, (0, 0, 1)), 'black')
        t(box(44, 17, 27, (0, 0, 0), 5, 3).rot('z', 24).move(341, 1035, z), 'black')
        t(join([allen((357, 1036, z), 'y', 5, 7), allen((323, 1021.5, z), 'y', 5, 7)]).rot('z', 0), 'steel')


BAR = [(343, 1020, 0), (343, 1020, 62), (318, 1050, 122), (292, 1076, 178), (262, 1080, 232), (219, 1069, 390)]


def cockpit(b):
    h = b.part('handlebar')
    R = round_path(BAR, [40, 60, 60, 90], 8)
    L = (R * [1, 1, -1])[::-1]
    h(tube(np.vstack([L[:-1], R]), 11.1, 18), 'bar')
    g = b.part('grips')
    v = b.part('levers')
    m_ = b.part('mirrors')
    a, e = np.array(BAR[4], float), np.array(BAR[5], float)
    d = (e - a) / np.linalg.norm(e - a)
    along = lambda s: a + d * s
    LN = np.linalg.norm(e - a)

    def on_bar(m, s, side):
        """turn a shape drawn along z onto the grip axis at distance s from the bend"""
        yaw = math.degrees(math.atan2(d[0], d[2]))
        pit = math.degrees(math.asin(d[1]))
        m = m.rot('x', -pit).rot('y', yaw).move(*along(s))
        return m if side > 0 else m.mirror()

    for side in (1, -1):
        G0, G1 = LN - 128, LN - 7
        pr = [(12, G0), (19.5, G0 + 1), (19.5, G0 + 5), (16.4, G0 + 7)]
        if LOD == 0:
            k = 11
            for i in range(k):
                q = G0 + 12 + i * (G1 - G0 - 20) / k
                pr += [(16.4, q), (17.2, q + 1.2), (17.2, q + 6.6), (16.4, q + 7.8)]
        pr += [(16.4, G1 - 3), (18.4, G1 - 2), (18.4, G1), (12, G1)]
        g(on_bar(lathe([(r, s - G0) for r, s in pr], 'z', 18), G0, side), 'rubber')
        g(on_bar(lathe([(0, 0), (14, 0), (17, 3), (17, 10), (14.5, 15), (0, 16)], 'z', 26), G1, side), 'black')
        # switch pod
        pod = dome(rounded([(-24, -26), (18, -28), (26, -10), (24, 22), (6, 30), (-22, 26)], 9), [(3, 0), (0, 4), (0, 34), (4, 40)])
        g(on_bar(pod, G0 - 44, side), 'plastic')
        g(on_bar(box(2.4, 14, 12, (-25.4, 9, 20), 1), G0 - 44, side), 'red_plain' if side > 0 else 'alu')
        g(on_bar(join([box(3, 8, 14, (-25.6, -8, 22), 1), cyl(4.5, 4, 'x', (-25.6, -18, 14), 14)]), G0 - 44, side), 'alu')
        # perch, lever
        v(on_bar(lathe([(11, -12), (17, -12), (18.5, -10), (18.5, 10), (17, 12), (11, 12)], 'z', 24, closed=True), G0 - 62, side), 'black')
        base = along(G0 - 62) + [30, -8, 0]
        lv = spline([base + [0, 0, -8], base + [6, -3, 26], base + [2, -6, 74], base + [-6, -9, 128], base + [-8, -10, 168]], seg(20, 8))
        q = bar(lv, [15, 14, 11, 10, 9.5, 9], [9, 9, 8, 8, 8, 8], 3.2, (0, 1, 0))
        q = q + lathe([(0, -7.5), (5, -5.6), (7.5, 0), (5, 5.6), (0, 7.5)], 'z', 14, lv[-1])
        v(q if side > 0 else q.mirror(), 'alu')
        pv = bar([along(G0 - 62) + [14, -4, 0], base + [2, 0, -4]], [26, 20], [18, 14], 5, (0, 1, 0)) + cyl(5.5, 20, 'y', tuple(base + [0, 0, -4]), 12)
        v(pv if side > 0 else pv.mirror(), 'black')
        # mirror
        s0 = along(G0 - 78) + [2, 16, 0]
        c = np.array([268, 1252, 319])
        st = [s0, s0 + [2, 22, 2]]
        k = rod(s0 + [0, -8, 0], s0 + [2, 30, 2], 8.5, 7, 6) + cyl(10.5, 9, 'y', tuple(s0 + [0, -3, 0]), 6)
        m_(k if side > 0 else k.mirror(), 'black')
        arm = tube(round_path([s0 + [2, 24, 2], s0 + [2, 46, 6], c + [14, -36, -26], c + [16, -14, -8]], [16, 14]), 4.4, 12)
        m_(arm if side > 0 else arm.mirror(), 'chrome')
        back = lathe([(0, 26), (18, 25), (36, 20), (49, 10), (54, 1), (54, -3), (52, -5)], 'x', 48)
        glass = lathe([(52, -4), (0, -4.6)], 'x', 48)
        knob = lathe([(0, 34), (11, 32), (17, 22), (20, 12)], 'x', 20).move(0, -14, -6)
        for m, k in ((back, 'chrome'), (glass, 'mirror'), (knob, 'black')):
            m = clean(m).rot('y', 12).rot('z', -5).move(*c)
            m_(m if side > 0 else m.mirror(), k)
    # master cylinder and reservoir on the right
    v(on_bar(box(44, 22, 62, (0, 0, 0), 5, 3), G0 - 96, 1).move(20, 6, 0), 'black')
    v(on_bar(box(48, 20, 56, (0, 0, 0), 5, 3), G0 - 100, 1).move(16, 26, 0), 'black')
    v(on_bar(join([allen((-13, 10, 18), 'y', 3, 2), allen((13, 10, -18), 'y', 3, 2)]), G0 - 100, 1).move(16, 26, 0), 'steel')
    # instrument: housing only. The face is drawn live by the site
    i = b.part('dials')
    turn = lambda m: m.rot('z', 40).move(462, 1062, 0)
    i(turn(lathe([(0, -58), (30, -58), (44, -50), (52, -34), (54, -12), (54, 0)], 'y', 48)), 'satin')
    i(turn(lathe([(49, 0), (54.5, 0), (56, 2), (56, 7), (54, 9.5), (50.5, 9.5), (49, 6)], 'y', 56, closed=True)), 'chrome')
    i(turn(box(66, 40, 44, (-4, -22, 66), 9, 3)), 'satin')
    i(turn(box(52, 2, 30, (-4, -1.4, 68), 0.8)), 'glossblack')
    i(turn(lathe([(34, -62), (38, -60), (38, -50), (30, -46)], 'y', 40)), 'chrome')
    i(tube(spline([(430, 1010, 0), (405, 992, 0), (385, 978, 0)]), 9, 10), 'black')


def lamp(b):
    h = b.part('headlamp')
    c = (0, 914, 0)
    X = lambda prof, n=72: lathe([(r, x) for r, x in prof], 'x', n, c)
    h(X([(0, 462), (34, 463), (56, 470), (74, 488), (86, 512), (93, 538), (95, 553), (95, 575)]), 'plastic')
    h(X([(96.5, 572), (98, 575), (98, 596), (96, 603), (91, 607), (88, 606), (86, 598)]), 'glossblack')
    h(X([(95.5, 566), (98.5, 568), (98.5, 573), (95.5, 574)], 64), 'chrome')
    # side brackets that carry the lamp
    for s in (1, -1):
        for a0, a1 in ((-52, 52),):
            m = lathe([(95.5, 549), (98, 549), (98, 567), (95.5, 567)], 'x', 60, c, closed=True, a0=a0, a1=a1)
            # a = 0 is +y for axis x; turn it to the side
            h(m.rot('x', 90 * s, c), 'alu')
        for a in (-26, 0, 26):
            y, z = c[1] + math.sin(math.radians(a)) * 98.4, s * math.cos(math.radians(a)) * 98.4
            h(box(5, 26, 1.6, (558, y, z), 0.4).rot('x', -s * a, (558, y, z)), 'dark')
        h(bar([(548, 868, s * 92), (520, 850, s * 100), (leg(845) + 12, 846, s * 100)], [26, 24, 30], [10, 12, 16], 4), 'black')
        # front blinker
        o = np.array([528, 858, 0])
        h(rod(o + [0, 0, s * 96], o + [0, 0, s * 144], 9, 7.5, 14), 'black')
        body = [(0, 0), (9, 4), (13, 14), (13, 58), (9, 72), (0, 78)]
        q = lathe(body, 'z', 20).scale(1.15, 0.92, 1)
        q = q if s > 0 else q.mirror()
        h(q.copy().scale(1, 1, 1).move(o[0] - 3, o[1], s * 142), 'black')
        q2 = lathe([(0, 12), (11, 14), (12.6, 20), (12.6, 56), (8.6, 68), (0, 73)], 'z', 20).scale(1.15, 0.92, 1)
        q2 = q2 if s > 0 else q2.mirror()
        h(q2.move(o[0] + 2.5, o[1], s * 142), 'lens')
    # inside: two fluted reflectors split by a bar, in a frosted ring
    h(X([(84, 588), (60, 566), (0, 556)], 48), 'reflector')
    h(X([(75, 589), (87, 589), (88, 593), (86, 597), (76, 595), (74, 592)], 72), 'frost')
    for s in (1, -1):
        for k in range(-6, 7):
            top = math.sqrt(72**2 - (k * 9.6) ** 2)
            if top < 22:
                continue
            h(sweep([(570, 914 + s * 10, k * 9.6), (581, 914 + s * (10 + (top - 14) * 0.5), k * 9.6), (588, 914 + s * (top - 4), k * 9.6)], [(4.4, -1), (0, 3.4), (-4.4, -1)], (0, 0, 1)), 'reflector')
        h(box(3, 11, 88, (580, 914 + s * 17, 0), 2), 'lamp')
        h(box(5, 5, 62, (591, 914 + s * 66, 0), 2), 'drl')
    h(box(7, 3, 132, (594, 922.5, 0), 1, 1) + box(7, 3, 132, (594, 905.5, 0), 1, 1), 'frost')
    h(box(10, 15, 138, (592, 914, 0), 4, 2), 'satin')
    h(X([(88, 602), (70, 608), (40, 612), (0, 613.5)], 56), 'glass')
    # number plate carrier under the lamp
    h(bar([(560, 806, 0), (600, 798, 0), (622, 790, 0)], [60, 56, 60], [5, 5, 5], 2, (0, 1, 0)), 'plastic')
    h(box(3, 50, 236, (0, 0, 0), 1).rot('z', 32).move(628, 768, 0), 'plastic')


def front_guard(b):
    g = b.part('front-mudguard')
    a = np.radians(np.linspace(70, 161, seg(46, 14)))
    w = np.linspace(-1, 1, seg(20, 8) | 1)
    G = []
    for i, t in enumerate(a):
        e = min(1, min(i, len(a) - 1 - i) / (len(a) * 0.1))
        ww = 64 * (0.62 + 0.38 * math.sqrt(e))
        drop = 37 * (0.45 + 0.55 * e)
        G.append([(XF + math.cos(t) * (352 - drop * abs(s) ** 2.6), RF + math.sin(t) * (352 - drop * abs(s) ** 2.6), s * ww) for s in w])
    g(solidify(G, 2.6, True), 'guard')
    # stay: a hoop over the guard with a drilled leg each side
    t0 = math.radians(112)
    hoop = [(XF + math.cos(t0) * (361 - 44 * abs(s) ** 3.4), RF + math.sin(t0) * (361 - 44 * abs(s) ** 3.4), s * 72) for s in np.linspace(-1, 1, seg(18, 9))]
    g(bar(hoop, 26, 3, 1.2, (0, 1, 0)), 'alu')
    for s in (1, -1):
        L = plate(rounded([(leg(640) + 22, 652), (leg(640) + 48, 650), (leg(560) + 46, 552), (leg(560) + 26, 548)], 8), 4, 1).move(0, 0, s * 73)
        g(L, 'alu')
        g(join([allen((leg(632) + 34, 632, s * 75), 'z', 5.5, 5, s), allen((leg(568) + 36, 566, s * 75), 'z', 5.5, 5, s)]), 'steel')
        g(rod((leg(600) + 36, 600, s * 74), (leg(600), 600, s * 92), 8, n=10), 'black')


# ---------------------------------------------------------------- bodywork
TANK = [
    # x, widest at, half width, up, down, power up, power down
    (-214, 752, 62, 6, 22, 2.2, 2.4),
    (-206, 756, 94, 26, 30, 2.1, 2.8),
    (-190, 764, 108, 38, 40, 2.05, 3.2),
    (-165, 778, 117, 54, 53, 1.95, 3.4),
    (-130, 798, 128, 80, 77, 1.9, 3.5),
    (-95, 815, 139, 91, 97, 1.88, 3.6),
    (-50, 830, 153, 96, 116, 1.84, 3.8),
    (0, 839, 167, 104, 127, 1.8, 4),
    (50, 844, 178, 110, 133, 1.78, 4),
    (100, 847, 184, 113, 138, 1.78, 4),
    (150, 848, 187, 117, 141, 1.78, 4),
    (200, 848, 186, 118, 141, 1.8, 4),
    (250, 847, 177, 115, 136, 1.85, 3.8),
    (285, 846, 161, 101, 121, 1.95, 3.5),
    (315, 845, 136, 80, 94, 2.05, 3.2),
    (338, 844, 104, 55, 65, 2.1, 2.8),
    (352, 843, 66, 29, 34, 2.1, 2.4),
    (359, 843, 22, 6, 7, 2, 2),
]


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(TANK)
    t(K.mesh(60, 66, ends=0.75), 'paint')
    # folded seam along the lower edge
    row = []
    F = K.f(np.linspace(0.04, 0.985, seg(70, 24)) * K.L)
    for s in F:
        p = Loft.ring(s, np.array([math.radians(133)]))[0]
        row.append(p + [0, -2, 0])
    row = np.array(row)
    nose = np.array([[361, row[-1][1] + 6, 0]])
    P = np.vstack([row, nose, (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-6, -2), (6, -2), (6, 2), (-6, 2)], (0, 0, 1)), 'paint')
    # contrast patch on top, with its outline and twin stripe
    x0, x1, hw, r = -112, 300, 64, 24
    on = lambda x, z, l: K.top(x, z, l)
    X = np.unique(np.concatenate([x0 + r * (1 - np.cos(np.linspace(0, PI / 2, seg(9, 4)))), np.linspace(x0 + r, x1, seg(44, 12))]))
    wide = lambda x: hw if x > x0 + r else hw - r + math.sqrt(max(0, r * r - (r - (x - x0)) ** 2))
    Z = np.linspace(-1, 1, seg(22, 9))
    t(grid([[on(x, z * wide(x), 0.5) for z in Z[::-1]] for x in X]), 'patch')
    edge = [(x1, -hw + 5)] + [(x, -(wide(x) - 5)) for x in np.linspace(x1 - 8, x0 + r, seg(40, 12))]
    arc = [(x0 + r - math.sin(q) * (r - 5), -(hw - r + math.cos(q) * (r - 5))) for q in np.linspace(0, PI / 2, seg(10, 4))]
    half = np.array(edge + arc[1:])
    loop = np.vstack([half, (half * [1, -1])[::-1]])
    t(ribbon(loop, 4.2, on, 0.95), 'accent')
    for z, w in ((-9, 17), (9, 6)):
        q = [(x, z) for x in np.linspace(x0 + 20, x1, seg(44, 12))]
        t(ribbon(q[::-1], w, on, 0.95), 'accent')
    c = b.part('fuel-cap')
    base = K.top(176, 0)
    slope = -math.degrees(math.atan2(K.top(200, 0)[1] - K.top(150, 0)[1], 50))
    T = lambda m: m.rot('z', -slope).move(176, base[1] - 3, 0)
    c(T(lathe([(0, 0), (49, 0), (50, 3), (47, 6.5), (43, 7), (41, 9), (38, 15), (31, 19), (0, 20.5)], 'y', 52)), 'polish')
    c(T(box(34, 5, 13, (4, 21, 0), 2.4, 3)), 'chrome')
    c(T(cyl(6, 2, 'y', (-14, 21, 0), 18)), 'dark')
    c(T(ring_copies(allen((45.5, 5, 0), 'y', 2.6, 3), 6, axis='y')), 'steel')


SEAT = [
    (-158, 800, 60, 26, 40, 3, 2.6),
    (-168, 798, 84, 36, 58, 2.8, 3),
    (-190, 794, 98, 42, 66, 2.7, 3.2),
    (-240, 786, 112, 45, 57, 2.7, 3.2),
    (-300, 780, 124, 46, 48, 2.8, 3.2),
    (-350, 780, 131, 46, 42, 2.8, 3.2),
    (-400, 784, 136, 47, 42, 2.8, 3.2),
    (-450, 791, 139, 52, 44, 2.7, 3.2),
    (-500, 800, 140, 58, 45, 2.7, 3.2),
    (-545, 809, 140, 60, 46, 2.7, 3.2),
    (-600, 816, 139, 64, 45, 2.8, 3.2),
    (-660, 822, 138, 61, 42, 2.9, 3.2),
    (-740, 830, 135, 57, 37, 2.9, 3.2),
    (-795, 838, 128, 52, 28, 2.8, 3),
    (-825, 845, 116, 38, 20, 2.6, 2.6),
    (-840, 850, 96, 18, 10, 2.3, 2.3),
    (-845, 851, 60, 6, 5, 2, 2),
]


def seat(b):
    s = b.part('seat')
    K = Loft(SEAT)
    ribs = [-553, -510, -468, -427, -387, -346, -305, -264, -226]
    line = PchipInterpolator([-640, -590, -545, -480, -400, -300, -240, -215, -205], [830, 822, 792, 778, 768, 760, 762, 782, 830])

    def disp(G, t):
        x, y = G[..., 0], G[..., 1]
        o = np.zeros_like(x)
        top = np.clip((y - np.interp(x, np.linspace(-640, -205, 60), line(np.linspace(-640, -205, 60)))) / 7, 0, 1)
        zone = np.clip((x + 585) / 12, 0, 1) * np.clip((-205 - x) / 12, 0, 1)
        q = np.min([np.abs(x - r) for r in ribs], axis=0)
        puff = 3.2 * np.clip(q / 20, 0, 1) ** 0.6 - 2.4
        o += puff * top * zone
        # the edge roll of the pillion pad
        ed = np.exp(-(((y - (846 + (x + 740) * -0.05)) / 4.5) ** 2)) * np.clip((-628 - x) / 10, 0, 1) * np.clip((x + 835) / 20, 0, 1)
        return o - 2.6 * ed

    if LOD == 2:
        s(K.mesh(24, 40), 'seat')
        return
    rows = {-157.9, -160, -163, -168, -175, -184, -196}
    for r in ribs:
        rows |= {r, r - 4, r + 4, r - 11, r + 11, r + 20.5} if LOD == 0 else {r, r - 7, r + 7, r + 20.5}
    rows |= set(np.linspace(-585, -800, seg(24, 10)))
    rows |= {-808, -815, -822, -828, -833, -837, -840, -842.5, -844.5}
    s(K.mesh(56, rows=sorted(rows, reverse=True), disp=disp), 'seat')
    # strap between rider and pillion
    s(K.mesh(48, rows=[-586, -587, -594, -600, -606, -613, -614], grow=4, cap=True), 'seat')
    # stitching along the edge of the ribs
    for k in (1, -1):
        for off in (0, 7):
            P = []
            for x in np.linspace(-582, -212, seg(34, 14)):
                a = K.at_x(x)
                y = float(line(x)) - off
                c = np.clip((y - a[1]) / (a[3] if y > a[1] else a[4]), -1, 1)
                p = a[5] if y > a[1] else a[6]
                z = a[2] * (1 - abs(c) ** p) ** (1 / p)
                P.append((x, y, k * (z + 0.3)))
            s(tube(P, 0.9, 5), 'stitch')
    if LOD == 0:
        P = []
        for x in np.linspace(-632, -826, 40):
            a = K.at_x(x)
            y = 846 + (x + 740) * -0.05
            c = (y - a[1]) / a[3]
            P.append((x, y, a[2] * max(0, 1 - max(0, c) ** a[5]) ** (1 / a[5]) - 1.2))
        s(both(tube(P, 1.5, 6)), 'rubber')


PANEL = [(-489, 688), (-478, 700), (-160, 700), (-149, 694), (-152, 676), (-198, 532), (-216, 518), (-372, 524), (-396, 540)]


def panels(b):
    p = b.part('side-panels')
    for s in (1, -1):
        o = rounded(phs(PANEL, 150), [20, 20, 18, 18, 20, 22, 26, 28, 24], 5)
        p(dome(o, [(0, 0), (0, 26), (2, 31), (6, 34), (11, 34), (12.5, 31), (16, 31)], s * 112, s), 'black')
        # raised centre
        inn = rounded(phs([(-447, 676), (-436, 687), (-172, 687), (-164, 676), (-207, 540), (-225, 532), (-368, 537), (-386, 550)], 150), [10, 10, 8, 10, 14, 14, 18, 14], 4)
        p(dome(inn, [(0, 0), (0, 5), (2, 7.6), (7, 9.4)], s * 141, s), 'satin')
        # model plate, sunk in the raised part, with its outline
        bad = phs([(-388, 668), (-166, 668), (-190, 594), (-346, 594)], 155)
        p(dome(rounded(bad, [5, 6, 6, 10], 4), [(0, 0), (0, 1.6), (0.8, 2.2), (3, 2.2)], s * 150.4, s), 'panel')
        q = phs([(-222, 655), (-374, 655), (-350, 606), (-228, 606)], 155)
        line = round_path([(x, y, 0) for x, y in q], [5, 12], 5)[:, :2]
        p(ribbon(line if s > 0 else line[::-1], 4.6, lambda x, y, l: np.array([x, y, s * (152.7 + l)]), 0.5), 'accent')
        p(box(120, 3, 2, (*ph(-290, 578, 150)[:2], s * 151.5), 0.8), 'satin')
        p(cyl(9, 5, 'z', (*ph(-436, 660, 150)[:2], s * 150.5), 20), 'black')
        p(allen((*ph(-436, 660, 150)[:2], s * 152), 'z', 6.5, 3, s), 'steel')
    p(cyl(13, 6, 'z', (*ph(-205, 529, 150)[:2], -148), 24), 'chrome')
    p(box(2.4, 12, 2, (*ph(-205, 529, 150)[:2], -151.4), 0.5), 'dark')


def tail(b):
    r = b.part('rear-mudguard')
    P = spline([(-700, 772), (-770, 786), (-835, 792), (-890, 784), (-940, 768), (-985, 750), (-1018, 735)], seg(28, 9))
    hw = np.interp(P[:, 0], [-1018, -1005, -960, -880, -800, -700], [50, 58, 66, 78, 88, 90])
    dn = np.interp(P[:, 0], [-1018, -960, -880, -800, -700], [10, 18, 30, 36, 38])
    W = np.linspace(-1, 1, seg(26, 9) | 1)
    G = [[(x + (6 * abs(w) ** 3 if x < -1000 else 0), y - d * abs(w) ** 3.2 - (3 if abs(w) < 0.32 else 0) * 0, w * h) for w in W] for (x, y), h, d in zip(P, hw, dn)]
    r(solidify(G, 3, False), 'guard')
    # inner guard over the wheel
    a = np.radians(np.linspace(26, 66, seg(18, 7)))
    w = np.linspace(-1, 1, seg(14, 7) | 1)
    r(solidify([[(XR + math.cos(t) * (352 - 14 * abs(s) ** 3), RR + math.sin(t) * (352 - 14 * abs(s) ** 3), s * 84) for s in w] for t in a], 3, True), 'plastic')
    # plate holder: cap, arm, board
    cap = superloft([(-985, 728, 22, 8, 8, 2.4, 2.4), (-1000, 728, 44, 12, 14, 2.6, 2.6), (-1040, 720, 48, 14, 18, 2.6, 2.6), (-1072, 708, 40, 9, 12, 2.6, 2.6), (-1086, 700, 20, 3, 4, 2, 2)], 32, 26)
    r(cap, 'plastic')
    r(bar([(-1022, 712, 0), (-1040, 672, 0), (-1056, 640, 0)], [40, 34, 26], [104, 104, 150], 8), 'plastic')
    r(bar([(-1052, 648, 0), (-1086, 556, 0)], [10, 8], [208, 176], 3), 'plastic')
    r(box(3, 112, 232, (0, 0, 0), 1).rot('z', -21).move(-1086, 606, 0), 'glossblack')
    r(box(4, 26, 84, (0, 0, 0), 1.5).rot('z', -21).move(-1058, 684, 0), 'red_plain')
    # hugger on the swingarm, ahead of the tyre
    t = b.part('tail-lamp')
    t(superloft([(-770, 812, 90, 12, 24, 3, 3), (-815, 816, 84, 14, 28, 3, 3), (-840, 820, 78, 16, 26, 3, 3), (-846, 820, 74, 14, 24, 3, 3)], 40, 14), 'plastic')
    o = rrect(140, 43, 19, 7)
    lens = dome(o, [(0, 0), (0, 7), (2, 11), (6, 13.5), (14, 14.5)]).rot('y', -90)
    t(lens.rot('z', 5).move(-843, 822, 0), 'red')
    if LOD == 0:
        t(join([box(1.2, 36, 1.4, (-858.6, 822.5, k * 12), 0.3) for k in range(-4, 5)]).rot('z', 5, (-843, 822, 0)), 'red')
    i = b.part('indicators')
    for s in (1, -1):
        o = np.array([-1034, 716, 0])
        i(rod(o + [0, 0, s * 44], o + [0, 0, s * 84], 9, 7.5, 14), 'black')
        q = lathe([(0, 0), (9, 4), (13, 14), (13, 58), (9, 72), (0, 78)], 'z', 20).scale(1.15, 0.92, 1)
        q2 = lathe([(0, 12), (11, 14), (12.6, 20), (12.6, 56), (8.6, 68), (0, 73)], 'z', 20).scale(1.15, 0.92, 1)
        i((q if s > 0 else q.mirror()).move(o[0] + 3, o[1], s * 82), 'black')
        i((q2 if s > 0 else q2.mirror()).move(o[0] - 2.5, o[1], s * 82), 'lens')
    # cast side rails
    g = b.part('grab-rail')
    out = [(-836, 760), (-826, 780), (-792, 785), (-660, 757), (-610, 737), (-578, 716), (-588, 696), (-618, 702), (-666, 730), (-812, 757)]
    slot = [(-764, 771), (-768, 762), (-628, 734), (-622, 744)]
    for s in (1, -1):
        m = plate(rounded(out, [12, 12, 16, 20, 14, 10, 10, 14, 20, 10], 4), 17, 3.5, [rounded(slot, 4, 3)])
        g(m.rot('y', s * 4, (-600, 0, 0)).move(0, 0, s * 139), 'satin')
        g(join([allen((-812, 768, s * 153), 'z', 8, 4, s), allen((-598, 714, s * 147), 'z', 8, 4, s)]), 'steel')
    saree(b)


def saree(b):
    """the guard and step every pillion bike sold in India carries on the left"""
    g = b.part('saree-guard')
    z = -172
    k = 1 - 172 / 6400
    f = lambda pts: [(x * k, y + 3 + (1300 - y) * (1 - k)) for x, y in pts]
    out = rounded(f([(-630, 640), (-765, 668), (-860, 630), (-945, 605), (-1072, 505), (-1085, 494), (-880, 455), (-838, 412), (-795, 412), (-738, 455), (-636, 616)]), [10, 14, 30, 30, 8, 8, 14, 10, 14, 16, 10], 3)
    holes = [rounded(f(h), 5, 2) for h in (
        [(-758, 632), (-780, 636), (-872, 612), (-862, 608), (-778, 611)],
        [(-728, 588), (-890, 592), (-950, 566), (-790, 556), (-752, 562)],
        [(-762, 538), (-1000, 534), (-1018, 512), (-846, 494), (-792, 510)],
        [(-684, 610), (-668, 602), (-752, 456), (-790, 440), (-800, 452)],
    )]
    g(plate(out, 9, 3, holes).move(0, 0, z), 'plastic')
    T = lambda P, r=6, q=20: tube(round_path([ph(x, y, z) for x, y, z in P], q), r, 10)
    g(T([(-790, 700, -128), (-800, 712, -150), (-900, 632, -160), (-1055, 492, -160), (-1066, 380, -160), (-1040, 366, -162), (-820, 358, -166), (-760, 445, -160)], 5.6, 24), 'black')
    g(T([(-1050, 422, -160), (-820, 392, -164)], 4.4), 'black')
    g(T([(-795, 712, -150), (-690, 650, -164)], 5.4), 'black')


# ---------------------------------------------------------------- chassis
def frame(b):
    f = b.part('frame')
    T = lambda P, r=14, q=60, m=13: tube(round_path(P, q, 6), r, m)
    ax = lambda y: leg(y) - 62
    f(rod((ax(792), 792, 0), (ax(945), 945, 0), 31, n=30), 'black')
    f(join([rod((ax(y), y, 0), (ax(y + 10), y + 10, 0), 34, n=30) for y in (788, 937)]), 'black')
    f(T([(ax(905), 905, 0), (190, 880, 0), (0, 820, 0), (-120, 742, 0)], 21, 140, 16), 'black')
    # one tube down from the headstock, then two round the engine
    f(T([(ax(830) - 4, 830, 0), (332, 700, 0), (312, 620, 0)], 20, 100, 20), 'black')
    for s in (1, -1):
        f(T([(318, 640, 0), (300, 570, s * 26), (262, 345, s * 58), (196, 214, s * 74), (-140, 214, s * 82), (-196, 262, s * 92), (-190, 372, s * 96)], 13.5, [70, 160, 90, 60, 50]), 'black')
        f(T([(-190, 372, s * 96), (-176, 470, s * 96), (-122, 610, s * 88), (-72, 728, s * 52), (-40, 770, s * 14)], 13.5, [80, 90, 50]), 'black')
        f(T([(ax(800), 800, s * 6), (150, 752, s * 44), (-60, 738, s * 60)], 10, 120, 12), 'black')
        # engine mounts
        f(plate(rounded([(300, 470), (268, 480), (228, 430), (236, 396), (282, 404)], 9), 7, 1.5, [circle(7, 12, (258, 440))], z=s * 52), 'black')
        f(join([bolt((258, 440, s * 56), 'z', 7, 6, s), bolt((280, 452, s * 56), 'z', 6, 5, s)]), 'steel')
        # footrest hangers: plate, two arms back to the pillion peg
        P = phs([(-162, 372), (-205, 388), (-290, 322), (-246, 296), (-172, 300), (-158, 332)], 118)
        f(plate(rounded(P, [16, 16, 14, 14, 14, 12], 4), 12, 3, z=s * 118), 'black')
        c = ph(-182, 366, 124)
        f(cyl(25, 12, 'z', (c[0], c[1], s * 124), 32), 'satin')
        f(cyl(17, 5, 'z', (c[0], c[1], s * 131), 28), 'black')
        for q in ((-238, 344), (-268, 324)):
            e = ph(*q, 124)
            f(allen((e[0], e[1], s * 124), 'z', 5.5, 4, s), 'dark')
        A = [ph(-205, 380, 122), ph(-330, 392, 128), ph(-460, 404, 136), ph(-496, 396, 138)]
        B = [ph(-280, 324, 122), ph(-380, 352, 128), ph(-478, 388, 136), ph(-505, 390, 138)]
        for Q_ in (A, B):
            Q_ = [(x, y, s * z) for x, y, z in Q_]
            f(bar(spline(Q_, seg(10, 5)), [20, 17, 18, 26], [11, 10, 10, 13], 3.5), 'satin')
        # charcoal canister and small brackets ahead of the engine
    f(cyl(37, 62, 'z', (306, 398, 0), 32, bev=5), 'plastic')
    f(cyl(30, 72, 'z', (306, 398, 0), 28, bev=3), 'plastic')
    f(join([cyl(14, 176, 'z', (258, 440, 0), 12), cyl(11, 200, 'z', (-190, 372, 0), 18)]), 'steel')
    u = b.part('subframe')
    for s in (1, -1):
        u(T([(-92, 716, s * 74), (-180, 706, s * 100), (-470, 712, s * 118), (-600, 742, s * 118), (-820, 786, s * 100), (-832, 788, s * 30)], 11, [80, 160, 100, 120, 40]), 'black')
        u(T([(-560, 730, s * 118), (-500, 668, s * 112), (-408, 540, s * 104), (-392, 430, s * 100), (-200, 400, s * 96)], 10.5, [60, 90, 60, 60]), 'black')
        u(plate(rounded([(-570, 735), (-520, 735), (-505, 690), (-545, 680), (-572, 700)], 9), 8, 2, z=s * 126), 'black')
        # solenoid, relay boxes and trays that fill the gap below the side panels
    u(tube([(-832, 788, -31), (-832, 788, 31)], 11, 14), 'black')
    u(box(120, 66, 84, (-300, 478, 0), 8), 'void')
    u(box(300, 12, 176, (-560, 742, 0), 4).rot('z', -8, (-560, 742, 0)), 'plastic')
    u(box(44, 50, 26, (-160, 508, 116), 5, 2), 'plastic')
    u(box(6, 34, 27, (-141, 508, 116.5), 1), 'alu')
    d = b.part('side-stand')
    d(plate(rounded([(-250, 252), (-176, 260), (-168, 206), (-226, 190), (-262, 208)], 12), 10, 2, z=-92), 'black')
    d(tube(round_path([(-226, 212, -104), (-330, 206, -112), (-486, 196, -128), (-538, 200, -150)], [60, 40]), [12, 11, 10, 10], 14), 'black')
    d(box(64, 7, 34, (-546, 204, -164), 3).rot('x', 12, (-546, 204, -164)), 'black')
    d(helix((-236, 224, -112), (-372, 214, -120), 7, 1.6, 22, 5, 9), 'steel')
    d(cyl(11, 26, 'z', (-226, 214, -102), 18), 'steel')


def rear_end(b):
    w = b.part('swingarm')
    w(cyl(24, 230, 'z', (-190, 372, 0), 32), 'black')
    w(cyl(9, 252, 'z', (-190, 372, 0), 18), 'steel')
    for s in (1, -1):
        w(bar(spline([(-196, 370, s * 88), (-330, 358, s * 98), (-560, 336, s * 104), (-700, 323, s * 104)], seg(16, 6)), [54, 50, 46, 44], [34, 32, 30, 26], 8), 'black')
        # axle block, adjuster and nut
        w(plate(rounded([(-690, 352), (-690, 292), (-800, 300), (-806, 322), (-798, 342)], [8, 8, 8, 8, 8]), 18, 3, z=s * 106), 'black')
        w(dome(rounded([(-698, 338), (-706, 346), (-738, 346), (-812, 334), (-816, 314), (-738, 298), (-704, 298), (-696, 306)], 9), [(0, 0), (0, 4), (1, 5.5)], s * 115, s), 'alu')
        w(box(44, 9, 3, (-776, 322, s * 121), 1), 'dark')
        w(rod((-812, 324, s * 113), (-838, 326, s * 113), 4.5, n=8) + bolt((-822, 325, s * 113), 'x', 7, 6, -1, False), 'steel')
        w(bolt((XR - 4, RR + 1, s * 120), 'z', 14, 12, s), 'steel')
        # shock mount
        w(plate(rounded([(-690, 344), (-628, 350), (-640, 372), (-668, 376)], 9), 12, 2, z=s * 122), 'black')
    w(cyl(9, 250, 'z', (XR, RR, 0), 16), 'steel')
    w(cyl(20, 150, 'z', (-360, 356, 0), 20), 'black')
    h = b.part('shocks')
    for s in (1, -1):
        z = s * 141
        a, e = np.array([-548, 703, z], float), np.array([-658, 360, z], float)
        d = (e - a) / np.linalg.norm(e - a)
        L = np.linalg.norm(e - a)
        ang = math.degrees(math.atan2(d[1], d[0])) + 90
        P = lambda k: a + d * k
        lt = lambda pr, n=30: lathe([(r, -k) for r, k in pr], 'y', n).rot('z', ang).move(*a)
        h(lathe([(9, -13), (20, -13), (21, -11), (21, 11), (20, 13), (9, 13)], 'z', 30, tuple(a), closed=True), 'alu')
        h(cyl(9.5, 30, 'z', tuple(a), 16), 'black')
        h(bolt(tuple(a + [0, 0, s * 14]), 'z', 9, 8, s), 'steel')
        h(lathe([(8, -12), (17, -12), (18, -10), (18, 10), (17, 12), (8, 12)], 'z', 28, tuple(e), closed=True), 'alu')
        h(bolt(tuple(e + [0, 0, s * 13]), 'z', 8, 8, s), 'steel')
        h(lt([(0, 16), (13, 16), (20, 28), (29, 36), (31, 42), (31, 78), (30, 82), (24, 84)]), 'chrome')
        h(rod(P(80), P(L - 90), 6.5, n=14), 'chrome')
        h(lt([(16, L - 150), (18, L - 146), (18, L - 20), (12, L - 14)]), 'alu')
        h(lt([(18, L - 98), (29, L - 96), (30, L - 90), (29, L - 84), (18, L - 80)]), 'black')
        if LOD < 2:
            h(helix(P(86), P(L - 92), 25, 4.1, 11.5, 7, 14), 'spring')
        else:
            h(lt([(26, 86), (26, L - 92)], 14), 'spring')
    g = b.part('chain-guard')
    P = phs([(-148, 446), (-380, 452), (-600, 446), (-668, 440), (-762, 402), (-812, 352), (-792, 348), (-740, 388), (-668, 404), (-560, 392), (-380, 384), (-160, 380)], 118)
    g(plate(rounded(P, [12, 40, 40, 30, 40, 8, 8, 40, 30, 40, 40, 12], 4), 5, 1.2, z=-122), 'plastic')
    g(plate(rounded(phs([(-148, 446), (-380, 452), (-600, 446), (-600, 440), (-380, 446), (-148, 440)], 118), 2, 2), 30, 1, z=-107), 'plastic')
    q = ph(-280, 412, 124)
    g(plate(rounded([(-30, -14), (-18, 14), (18, 14), (32, -14)], 8), 5, 1.4).move(q[0], q[1], -126), 'plastic')
    g(allen((q[0], q[1], -127), 'z', 5, 4, -1), 'steel')


# ---------------------------------------------------------------- engine
def fins(b, pid, H, X_, Z_, R_, t, edge=None, hole=36):
    c = b.part(pid)
    for h, x, z, r in zip(H, X_, Z_, R_):
        o = rrect(x * 2, z * 2, r, 8)
        if LOD == 2:
            c(on_cyl(plate(o, t * 2.2, 0), h), 'engine')
            continue
        c(on_cyl(plate(o, t, 0.7 if LOD == 0 else 0, [circle(hole, 28)] if LOD == 0 else (), res=1), h), 'engine')
        if edge:
            e = rrect(x * 2 + 0.9, z * 2 + 0.9, r + 0.4, 8)
            P = np.array([(p[0], p[1], 0) for p in e])
            k = len(P)
            m = grid([[*(P + [0, 0, -t * 0.34])], [*(P + [0, 0, t * 0.34])]], close_v=True)
            m.f = [q[::-1] for q in m.f]
            c(on_cyl(m, h), 'fin')


def engine(b):
    c = b.part('crankcase')
    o = [(240, 350), (226, 405), (186, 452), (166, 470), (42, 474), (-20, 484), (-72, 476), (-126, 428), (-144, 372), (-128, 304), (-84, 268), (40, 250), (150, 256), (214, 292)]
    c(plate(smooth_outline(o, 12), 176, 8, res=3), 'engine')
    c(plate(rounded([(-60, 268), (170, 268), (150, 232), (110, 222), (-20, 222), (-50, 236)], 12), 120, 6), 'engine')
    c(join([box(4, 26, 128, (110 - i * 17, 233, 0), 1) for i in range(9)]) if LOD == 0 else box(140, 20, 120, (40, 233, 0), 2), 'engine')
    c(on_cyl(plate(rrect(150, 136, 26, 6), 12, 2), 108), 'engine')
    c(cyl(12, 12, 'y', (30, 219, 24), 6), 'steel')
    c(cyl(46, 44, 'y', (-62, 482, -20), 28, 40), 'engine')
    # joint line between the halves
    c(plate(smooth_outline([(x * 1.01 + (0.8 if x > 0 else -0.8), (y - 360) * 1.008 + 360) for x, y in o], 12), 3, 0.6), 'dark')
    clutch_side(b)
    generator_side(b)
    barrel(b)
    s = b.part('starter-motor')
    s(cyl(27, 96, 'z', (-24, 506, 6), 30, bev=4), 'engine')
    s(cyl(24, 12, 'z', (-24, 506, 58), 28, 19, bev=2), 'dark')
    s(cyl(7, 14, 'y', (-24, 536, 30), 10), 'steel')
    s(rod((-24, 540, 30), (-70, 566, 40), 4, n=8), 'rubber')


def case_bolts(pts, z, s, r=5.5):
    return join([bolt((x, y, s * z), 'z', r, 5, s) for x, y in pts])


def boss_cap(c, z, s, R, r):
    """black collar and the polished round plate inside it"""
    collar = lathe([(R - 2, 0), (R + 7, 2), (R + 7, 14), (R + 4, 20), (R - 1, 22), (R - 6, 21), (r + 1, 18), (r, 14)], 'z', 72)
    cap = lathe([(r + 0.5, 12), (r + 0.5, 21), (r - 1.5, 25), (r - 7, 26.5), (r * 0.5, 28), (0, 28.6)], 'z', 72)
    f = (lambda m: m if s > 0 else m.scale(1, 1, -1))
    return f(clean(collar)).move(c[0], c[1], s * z), f(clean(cap)).move(c[0], c[1], s * z)


def clutch_side(b):
    k = b.part('clutch-cover')
    P = phs([(-136, 352), (-128, 410), (-98, 456), (-50, 480), (0, 480), (52, 462), (104, 425), (160, 402), (204, 366), (221, 326), (206, 290), (168, 268), (80, 256), (-20, 252), (-86, 262), (-124, 302)], 140)
    o = smooth_outline(P, 9)
    k(dome(o, [(0, 0), (0, 9), (2, 11), (6, 11), (7, 13), (9.5, 44), (15, 57), (25, 65), (42, 69)], 86, 1), 'cover')
    C = ph(-42, 358, 178)
    a, d = boss_cap(C, 152, 1, 86, 71)
    k(a, 'cover')
    k(d, 'cap')
    for t in (92, 212, 328):
        q = math.radians(t)
        k(cyl(9.5, 3, 'z', (C[0] + math.cos(q) * 56, C[1] + math.sin(q) * 56, 179.5), 20), 'chrome')
        k(allen((C[0] + math.cos(q) * 56, C[1] + math.sin(q) * 56, 180.5), 'z', 6.5, 4), 'steel')
    k(plate(rrect(84, 17, 8, 5), 3, 1).move(C[0], C[1] - 2, 180.6), 'glossblack')
    # filler cap and its boss
    f = ph(143, 382, 150)
    k(cyl(36, 26, 'z', (f[0], f[1], 140), 40, bev=4), 'cover')
    k(cyl(27, 8, 'z', (f[0], f[1], 156), 32, bev=2), 'plastic')
    k(box(34, 7, 8, (f[0], f[1], 162), 2.5), 'plastic')
    g = ph(150, 292, 150)
    k(cyl(15, 5, 'z', (g[0], g[1], 146), 28), 'steel')
    k(cyl(11.5, 6, 'z', (g[0], g[1], 146.6), 24), 'glass')
    n = np.array(spline(o, 14, closed=True))
    mid = n.mean(0)
    k(join([cyl(9.5, 14, 'z', (*(p + (mid - p) * 0.015), 92), 16) for p in n]), 'cover')
    k(case_bolts([p + (mid - p) * 0.015 for p in n], 99, 1), 'steel')


def generator_side(b):
    k = b.part('alternator-cover')
    P = phs([(254, 350), (238, 386), (205, 422), (165, 452), (110, 470), (58, 472), (18, 458), (-2, 430), (-6, 370), (0, 312), (30, 262), (100, 234), (170, 250), (218, 288), (242, 322)], 140)
    o = smooth_outline(P, 9)
    k(dome(o, [(0, 0), (0, 10), (2, 12), (6, 12), (7, 14), (13, 30), (26, 52), (40, 64), (52, 67)], -86, -1), 'cover')
    C = ph(103, 333, 178)
    a, d = boss_cap(C, 152, -1, 80, 66)
    k(a, 'cover')
    k(d, 'cap')
    for t, r in ((92, 74), (152, 54), (28, 54), (268, 54)):
        q = math.radians(t)
        k(cyl(9, 3, 'z', (C[0] + math.cos(q) * r, C[1] + math.sin(q) * r, -(179.5 if r < 60 else 175)), 20), 'chrome')
        k(allen((C[0] + math.cos(q) * r, C[1] + math.sin(q) * r, -(180.5 if r < 60 else 176)), 'z', 6.5, 4, -1), 'steel')
    k(plate(rrect(84, 17, 8, 5), 3, 1).move(C[0], C[1], -180.6), 'glossblack')
    # the box over the front sprocket
    S = phs([(-4, 452), (-34, 454), (-74, 446), (-126, 404), (-136, 364), (-114, 306), (-76, 282), (-20, 286), (4, 330)], 140)
    k(dome(rounded(S, [26, 22, 34, 34, 34, 30, 30, 30, 30], 8), [(0, 0), (0, 30), (4, 40), (17, 55), (22, 57.5), (30, 58)], -86, -1), 'cover')
    n = np.array(spline(o, 12, closed=True))
    mid = n.mean(0)
    k(join([cyl(9.5, 14, 'z', (*(p + (mid - p) * 0.015), -92), 16) for p in n]), 'cover')
    k(case_bolts([p + (mid - p) * 0.015 for p in n], 99, -1), 'steel')


def barrel(b):
    n = 11
    H = np.linspace(119, 211, n)
    t = np.linspace(0, 1, n)
    fins(b, 'cylinder', H, 48 + 38 * t ** 0.8, 50 + 20 * t ** 0.8, 18 + 14 * t, 2.6)
    c = b.part('cylinder')
    sl = [on_cyl(plate(rrect(2 * x, 2 * z, r, 6), 58, 0.5, [circle(36, 30)] if LOD == 0 else ()), h) for h, x, z, r in ((139, 40, 42, 14), (190, 52, 52, 20))]
    c(sl, 'engine')
    c(on_cyl(plate(rrect(26, 6, 2), 96, 1), 166).move(10, 0, 0), 'engine')
    for x in (-34, 34):
        for z in (-46, 46):
            c(rod(up(112, x, z), up(214, x * 1.35, z * 1.1), 6.5, n=10), 'engine')
    # head: the lower fins run right round, the upper ones are split by the cam chain tunnel and the plug recess
    h = b.part('cylinder-head')
    hh = np.array([221, 234, 247, 260.5, 274, 287.5, 300])
    fins(b, 'cylinder-head', hh, [104, 106, 107, 106, 105, 103, 100], [79, 81, 82, 82, 81, 80, 78], [34] * 7, 3.6, edge=True)
    h(on_cyl(plate(rrect(158, 124, 26, 6), 98, 2), 262), 'engine')
    h(on_cyl(plate(rrect(60, 168, 10, 4), 70, 3), 268), 'engine')
    for x in (-21, 21):
        h(join([on_cyl(plate(rrect(7, 172, 2, 2), 74, 1), 268).move(x, 0, 0)]), 'engine')
    # ports
    p = up(248, 104)
    h(cyl(31, 30, 'x', (p[0] + 6, p[1], 22), 30, bev=3), 'engine')
    h(join([cyl(6, 12, 'x', (p[0] + 20, p[1], 22 + s * 33), 10) + bolt((p[0] + 27, p[1], 22 + s * 33), 'x', 6, 5) for s in (1, -1)]), 'steel')
    q = up(262, -100)
    h(cyl(29, 26, 'x', (q[0] - 4, q[1], 0), 28, bev=3), 'engine')
    # cam cover
    v = b.part('head-cover')
    lv = [(0, 0), (0, 10), (3, 18), (10, 30), (20, 38), (32, 42), (46, 43)]
    v(on_cyl(dome(rrect(202, 156, 46, 9), lv), 306), 'cover')
    if LOD < 2:
        rib = lambda x: superloft([(x - 3.5, 0, 74, 40, 4, 5, 5), (x + 3.5, 0, 74, 40, 4, 5, 5)], 28, 2)
        for x in (-58, -30, 30, 58):
            m = plate(rounded([(-76, 0), (-70, 22), (-54, 38), (54, 38), (70, 22), (76, 0)], 8, 3), 7, 1.6).rot('y', 90).move(x, 308, 0)
            v(m.rot('z', -TILT).move(CRANK[0], CRANK[1], 0), 'cover')
        for x in (-78, 78):
            for z in (-1, 1):
                a = up(310, x, z * 58)
                e = up(334, x, z * 58)
                v(rod(a, e, 13, 11, 18), 'cover')
                v(bolt(up(335, x, z * 58), 'y', 7, 8), 'steel')
    s = b.part('spark-plug')
    a, e = np.array(up(250, 4, -72)), np.array(up(278, 4, -104))
    d = (e - a) / np.linalg.norm(e - a)
    s(rod(a - d * 18, a, 6, n=12), 'steel')
    s(rod(a - d * 2, a + d * 8, 10.5, n=6), 'steel')
    s(rod(a + d * 6, a + d * 48, 9.5, 11, 16), 'rubber')
    s(tube(spline([a + d * 46, a + d * 62 + [-6, 10, 0], up(330, -36, -92), up(352, -60, -40)]), 3.8, 8), 'wire')


def intake(b):
    y = up(262)[1]
    t = b.part('throttle-body')
    t(cyl(27, 34, 'x', (-26, y + 2, 0), 28), 'rubber')
    t(torus(28, 2.6, 'x', (-26, y + 2, 0), 32, 8), 'steel')
    t(cyl(30, 56, 'x', (-68, y + 2, 0), 32), 'alu')
    t(cyl(28, 26, 'x', (-108, y + 2, 0), 28), 'rubber')
    t(box(34, 42, 26, (-66, y + 2, 38), 5), 'black')
    c = b.part('throttle-cover')
    for s in (1, -1):
        o = rounded(phs([(-108, 652), (-92, 660), (-26, 658), (-16, 646), (-18, 612), (-28, 602), (-98, 606), (-112, 618)], 110), [6, 9, 9, 8, 8, 9, 9, 8], 4)
        c(dome(o, [(0, 0), (0, 22), (2.5, 28), (7, 31)], s * 84, s), 'plastic')
        q = ph(-56, 612, 114)
        c(box(46, 4.5, 2, (q[0], q[1], s * 116), 1), 'alu')
        c(allen((*ph(-97, 648, 114)[:2], s * 114), 'z', 5, 3, s), 'steel')
        r = ph(-88, 548, 100)
        c(cyl(43, 34, 'z', (r[0], r[1], s * 92), 40, bev=5), 'plastic')
        c(cyl(34, 6, 'z', (r[0], r[1], s * 110), 36, bev=1.5), 'plastic')
        c(box(62, 7, 7, (r[0], r[1], s * 114), 2).rot('z', 48, r), 'plastic')
    c(cyl(22, 120, 'z', (-86, 566, 0), 24), 'plastic')
    a = b.part('airbox')
    a(box(190, 176, 196, (-262, 628, 0), 16, 3), 'plastic')
    a(tube(spline([(-120, y + 2, 0), (-150, 640, 0), (-176, 632, 0)]), [28, 32, 38], 22), 'rubber')
    a(join([box(110, 4, 199, (-262, 580 + i * 18, 0), 1) for i in range(5)]), 'plastic')
    h = b.part('horn')
    c0 = (300, 640, 72)
    h(lathe([(0, -20), (20, -20), (22, -12), (40, -8), (45, -4), (46, 2), (44, 6), (38, 7), (34, 4), (14, 6), (0, 7)], 'x', 40, c0), 'black')
    h(torus(44, 1.8, 'x', (306, 640, 72), 40, 6), 'satin')
    h(cyl(6, 4, 'x', (308, 640, 72), 14), 'steel')
    h(plate([(292, 640), (322, 700), (334, 694), (304, 634)], 4, 0.8, z=46), 'black')


def exhaust(b):
    h = b.part('exhaust-header')
    p = up(248, 104)
    A = [(p[0] + 14, p[1], 22), (p[0] + 44, p[1] - 4, 34), (312, 556, 76), (322, 500, 104), (308, 400, 130), (276, 290, 140), (236, 238, 138), (180, 222, 136), (140, 221, 136)]
    h(tube(spline(A, seg(64, 20)), 24.5, 24), 'header')
    h(cyl(34, 9, 'x', (p[0] + 21, p[1], 22), 30, bev=2), 'steel')
    s = b.part('silencer')
    # collector box under the engine
    C = [(170, 221, 136), (152, 220, 137), (0, 219, 138), (-150, 222, 142), (-222, 238, 150)]
    s(tube(spline(C, seg(26, 8)), [26, 33, 34.5, 34.5, 34, 34], 30), 'exhaust')
    q = ph(-187, 215, 170)
    for x, y, z in ((-186, 236, 176), (96, 226, 170)):
        s(cyl(11, 5, 'z', (x, y, z), 22), 'exhaust')
        s(allen((x, y, z + 1), 'z', 7, 4), 'steel')
    a, e = np.array([-206, 234, 149.0]), np.array([-796, 470, 236.0])
    d = (e - a) / np.linalg.norm(e - a)
    L = np.linalg.norm(e - a)
    T = np.array([(0, 33), (0.05, 34), (0.14, 38), (0.28, 45), (0.45, 52), (0.6, 55.5), (0.86, 56), (0.93, 55), (0.965, 51), (0.985, 44), (1.0, 38)])
    k = np.unique(np.concatenate([np.linspace(0, 0.9, seg(26, 9)), np.linspace(0.9, 1.0, seg(10, 5))]))
    R = PchipInterpolator(T[:, 0], T[:, 1])(k)
    P = a + np.outer(k * L, d)
    Tn, N, B = frames(P, (0, 1, 0))
    th = np.linspace(0, TAU, seg(40, 14), endpoint=False)
    # slightly taller than wide
    G = [[P[i] + R[i] * (1.05 * math.cos(t) * N[i] + 0.96 * math.sin(t) * B[i]) for t in th] for i in range(len(P))]
    for r_, k_ in ((36, L + 1.5), (32, L + 2.5), (27, L + 1.5), (25, L - 3), (24.5, L - 70)):  # over the lip and down the tip
        G.append([a + d * k_ + r_ * (1.05 * math.cos(t) * N[-1] + 0.96 * math.sin(t) * B[-1]) for t in th])
    m = grid(G, close_v=True)
    m.f = [q[::-1] for q in m.f]
    s(m, 'exhaust')
    f = lambda pr, n=40: turn_to(lathe(pr, 'z', n), d, a)
    s(f([(26, L - 60), (0, L - 60)], 20), 'void')
    # end cap joint
    s(f([(56.6, L * 0.868), (57.4, L * 0.872), (57.4, L * 0.878), (56.6, L * 0.882)]), 'dark')
    # heat shield: a second skin over the front half, slotted
    ks = np.linspace(0.045, 0.52, seg(20, 9))
    ts = np.linspace(-0.62, 2.3, seg(18, 9))  # from below the outside to over the top
    Ro = PchipInterpolator(T[:, 0], T[:, 1])(ks) + 3.4
    Q_ = a + np.outer(ks * L, d)
    _, N2, B2 = frames(Q_, (0, 1, 0))
    side = 1 if (B2[0] @ np.array([0, 0, 1])) > 0 else -1
    G = []
    for i, kk in enumerate(ks):
        cut_ = 0.10 * max(0, (kk - 0.40) / 0.12) ** 2  # the rear edge slants
        row = []
        for t in ts:
            c0, s0 = math.sin(t), math.cos(t)  # t = 0 straight out, + upwards
            row.append(Q_[i] - d * L * cut_ * (t + 0.62) / 3 + Ro[i] * (1.05 * c0 * N2[i] + 0.96 * s0 * side * B2[i]))
        G.append(row)
    s(solidify(G, 2.4, side < 0), 'exhaust')
    out = np.cross(d, [0, 1, 0])
    out = out / np.linalg.norm(out)
    out = out if out[2] > 0 else -out
    upv = np.cross(out, d)
    upv = upv if upv[1] > 0 else -upv
    ang = math.degrees(math.atan2(d[1], -d[0]))
    for kk in (0.10, 0.165, 0.23):
        r = float(PchipInterpolator(T[:, 0], T[:, 1])(kk)) + 3.4
        for t in np.linspace(0.05, 1.1, seg(9, 4)):
            c0 = a + d * L * kk + (r + 0.2) * (1.05 * math.sin(t) * upv + 0.96 * math.cos(t) * out)
            s(box(8, r * 0.2, 1.2, (0, 0, 0), 0).rot('x', -math.degrees(t)).rot('z', -ang).move(*c0), 'void')
    c0 = a + d * L * 0.31 + 49.5 * (0.3 * upv + 0.93 * out)
    s(allen((0, 0, 0), 'z', 8, 5).move(*c0), 'steel')
    s(cyl(12, 3, 'z', tuple(c0), 22), 'exhaust')
    # hanger to the pillion bracket
    s(plate(rounded([(-560, 400), (-520, 418), (-470, 400), (-520, 372)], 9), 6, 1.4, z=150), 'black')
    # bash plate
    g = b.part('sump-guard')
    P = spline([(270, 330), (262, 296), (240, 252), (206, 220), (160, 203), (96, 199)], seg(22, 8))
    wd = np.interp(P[:, 0], [96, 170, 230, 270], [70, 92, 92, 74])
    W = np.linspace(-1, 1, seg(22, 9) | 1)
    G = [[(x + (6 - 10 * abs(w) ** 6 * 0) * (1 - abs(w) ** 4), y - 5 * (1 - abs(w) ** 4) + 16 * abs(w) ** 7, w * h) for w in W] for (x, y), h in zip(P, wd)]
    g(solidify(G, 3, False), 'sump')
    for s0 in (1, -1):
        g(join([allen((262, 306, s0 * 54), 'x', 7, 5), allen((112, 198, s0 * 60), 'y', 7, 5, -1)]), 'steel')


def turn_to(m, d, a):
    """a lathe drawn along +z, turned to point along d from a"""
    from mathutils import Vector as V_
    q = V_((0, 0, 1)).rotation_difference(V_(tuple(d)))
    R = np.array(q.to_matrix())
    m.v = m.v @ R.T + np.asarray(a, float)
    return m


def controls(b):
    f = b.part('footpegs')
    for s in (1, -1):
        c = np.array([*ph(-205, 289, 200)[:2], 0])
        f(rod(c + [0, 2, s * 128], c + [0, 2, s * 176], 12, 10, 14), 'black')
        f(box(34, 9, 92, tuple(c + [0, -5, s * 226]), 3), 'alu')
        f(box(32, 11, 88, tuple(c + [0, 4, s * 227]), 3), 'rubber')
        if LOD == 0:
            f(join([box(33, 3, 3, tuple(c + [0, 10.5, s * (192 + i * 11)]), 0.8) for i in range(7)]), 'rubber')
        f(rod(c + [0, -8, s * 222], c + [2, -52, s * 224], 5, 6, 10), 'chrome')
        # pillion pegs, folded up
        p0, p1 = np.array(ph(-480, 402, 150)), np.array(ph(-545, 478, 168))
        q = bar([p0 * [1, 1, s], (p0 * 0.4 + p1 * 0.6) * [1, 1, s], p1 * [1, 1, s]], [30, 27, 24], [18, 17, 15], 5)
        f(q, 'alu')
        f(cyl(9, 34, 'z', (p0[0] - 4, p0[1] - 6, s * 146), 16), 'steel')
    g = b.part('gear-lever')
    P = [(-186, 296, -138), (-140, 300, -150), (-70, 316, -158), (-40, 322, -166)]
    g(bar(spline(P, seg(12, 5)), [22, 13, 12, 14], [12, 10, 10, 10], 3.5), 'black')
    g(rod((-40, 322, -166), (-40, 322, -176), 6, n=10), 'steel')
    g(lathe([(0, 0), (9, 0), (10.5, 3), (10.5, 36), (8, 40), (0, 40)], 'z', 20).scale(1, 1, -1).move(-40, 322, -176), 'rubber')
    g(rod((-190, 290, -120), (-112, 338, -120), 4.5, n=8), 'steel')
    p = b.part('brake-pedal')
    P = [(-190, 300, 150), (-160, 282, 156), (-104, 272, 166), (-66, 276, 172)]
    p(bar(spline(P, seg(12, 5)), [24, 14, 12, 14], [11, 10, 9, 9], 3.5), 'black')
    p(box(44, 8, 34, (-54, 281, 180), 3), 'black')
    if LOD == 0:
        p(join([box(3, 3, 32, (-68 + i * 7, 286, 180), 0.6) for i in range(5)]), 'steel')
    p(rod((-196, 306, 134), (-232, 372, 116), 4, n=8), 'steel')


def wiring(b):
    w = b.part('cables')
    c = lambda P, r=4.2: w(tube(spline(P, step=16), r, 6), 'wire')
    s = 1
    c([(292, 1078, -176), (356, 1090, -160), (440, 1030, -112), (452, 940, -70), (398, 830, -46), (300, 640, -46), (150, 500, -70), (70, 492, -84)], 4.6)
    c([(306, 1074, 168), (372, 1088, 150), (452, 1020, 108), (470, 910, 82), (505, 760, 92), (548, 640, 104), (leg(560) - 34, 560, 108)], 4.6)
    c([(286, 1072, 188), (350, 1072, 160), (424, 996, 96), (392, 880, 40), (280, 790, 36), (40, 716, 44), (-40, 650, 56)], 3.6)
    c([(286, 1066, 192), (346, 1062, 160), (416, 990, 90), (384, 880, 34), (272, 786, 30), (30, 708, 40), (-50, 640, 58)], 3.6)
    c([(260, 1064, -210), (330, 1040, -140), (404, 960, -52), (376, 860, -30), (330, 700, -24), (300, 560, -48)], 5)
    c([(-150, 520, 104), (-190, 490, 96), (-226, 440, 92), (-250, 396, 88)], 4)
    c([(-210, 520, 92), (-246, 470, 100), (-286, 430, 98)], 5)
    c([(-150, 486, -100), (-190, 440, -98), (-250, 420, -96)], 5)
    c([(196, 470, -70), (256, 560, -60), (292, 632, 20), (296, 640, 52)], 3.4)
