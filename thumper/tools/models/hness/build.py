"""Honda H'ness CB350, Athletic Blue with the white stripes. Engine, frame, forks, lamp and tank are the measured CB350RS.
What differs was built from published figures and from reviews that compare the two: 18-inch rear wheel, long chrome mudguards,
bench seat, chrome exhaust, chrome rear springs, round tail lamp and indicators, taller bar, pegs 112 mm further forward and
12 mm lower, heel and toe gear lever. No picture of this bike could be measured, so those shapes are estimates. Millimetres."""
import importlib.util
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
import numpy as np
from common import *  # noqa
from triumph import on_tank

sp = importlib.util.spec_from_file_location('rs', os.path.join(HERE, '..', 'cb350rs', 'build.py'))
rs = importlib.util.module_from_spec(sp)
sp.loader.exec_module(rs)
rs.RR = 319.5
rs.BAR = [(343, 1020, 0), (343, 1020, 62), (308, 1066, 130), (274, 1094, 190), (236, 1100, 244), (174, 1088, 392)]
rs.MIRROR = (222, 1274, 330)
XR, RR = rs.XR, rs.RR
BLUE = 0x163A63
WHITE = 0xD8DBDD
DETAIL = (0.96, 1, 1)
SURF = {
    'paint': ('paint.tank', BLUE, 0.3, 0.5, dict(coat=1)),
    'panel': ('paint.panel', BLUE, 0.3, 0.5, dict(coat=1)),
    'guard': ('paint.guard', 0xE4E6E8, 0.1, 1.0, dict(coat=0.6)),
    'accent': ('paint.accent', WHITE, 0.34, 0.2, dict(two=True)),
    'seat': ('paint.seat', 0x3A241A, 0.72, 0.0, dict(tex='leather', depth=0.55)),
    'engine': ('engine', 0x85888B, 0.5, 0.7, dict(tex='grain', depth=0.4)),
    'cover': ('cover', 0xB9BCBF, 0.3, 0.9, {}),
    'cap': ('cap', 0xB9BCBF, 0.3, 0.9, {}),
    'header': ('header', 0xE4E6E8, 0.09, 1.0, {}),
    'exhaust': ('exhaust', 0xE6E8EA, 0.08, 1.0, {}),
    'spring': ('spring', 0xE3E5E7, 0.12, 1.0, {}),
    'fork': ('fork', 0xA9ACAF, 0.36, 0.9, {}),
    'bar': ('bar', 0xDFE1E3, 0.12, 1.0, {}),
}


def make(b):
    rs.front_wheel(b)
    rear_wheel(b)
    fork(b)
    rs.cockpit(b)
    lamp(b)
    front_guard(b)
    tank(b)
    seat(b)
    panels(b)
    tail(b)
    rs.frame(b)
    rs.rear_end(b)
    rs.engine(b)
    rs.intake(b)
    exhaust(b)
    controls(b)
    rs.wiring(b)


def rear_wheel(b):
    C = (XR, RR, 0)
    b.part('rear-tyre', C)(tyre(RR, tyre_for(RR, 132, 238), 120, 22).move(*C), 'tyre')
    w = b.part('rear-wheel', C)
    w(rim(243, 50, 203, 28).move(*C), 'rim')
    w(rs.spokes(C, 40, 94, 204, 19, 38, 77), 'rim')
    w(lathe([(0, -60), (52, -60), (56, -54), (56, -34), (44, -26), (44, 26), (34, 34), (32, 56), (0, 56)], 'z', 44, C), 'rim')
    w(valve(C, 218, 18, 250), 'rubber')
    d = b.part('rear-disc', C)
    d(disc(C, 66, 120, 88, 22), 'disc')
    for m, k in carrier(C, 64, 89, 62, 5, 52, 0, lobe=18):
        d(m, k)
    c = b.part('rear-caliper')
    for m, k in caliper(C, 66, 1, 42, 106, (50, 74, 30)):
        c(m, k)
    c(plate(rounded([(XR + 20, RR - 26), (XR - 22, RR - 14), (XR - 12, RR + 26), (XR + 40, RR + 64), (XR + 92, RR + 78), (XR + 106, RR + 40)], 10), 8, 1.5, [circle(12, 20, (XR, RR))], z=88), 'black')
    c(tube(spline([(XR + 74, RR + 96, 90), (XR + 120, RR + 104, 100), (XR + 260, RR + 88, 100), (XR + 420, RR + 110, 92), (-215, 420, 84)]), 4, 8), 'rubber')
    s = b.part('rear-sprocket', C)
    s(sprocket(38, 15.875, 7).move(XR, RR, -99), 'steel')
    s(ring_copies(join([cyl(9, 14, 'z', (XR + 58, RR, -94), 14), bolt((XR + 58, RR, -104), 'z', 7, 6, -1)]), 5, C, start=36), 'alu')


def fork(b):
    """the same fork without the rubber boots"""
    rs.fork(b)
    b.parts.pop('gaiters')
    b.order.remove('gaiters')
    f = b.part('forks')
    for z in (rs.LEG_Z, -rs.LEG_Z):
        f(rs.leg_lathe([(29.5, 786), (30.5, 790), (30.5, 944), (28, 948), (0, 948)], z), 'glossblack')
        f(rs.leg_lathe([(21, 610), (26, 611), (27, 616), (25, 622), (21, 623)], z), 'rubber')


def lamp(b):
    rs.lamp(b)
    bags = b.parts['headlamp']['bags']
    bags['chrome'] = bags.get('chrome', []) + bags.pop('glossblack')
    for k in ('black', 'lens'):  # the slim indicators of the RS make way for round ones
        bags[k] = [m for m in bags[k] if np.abs(m.v[:, 2]).max() < 135]
        if not bags[k]:
            bags.pop(k)
    for s in (1, -1):
        round_blinker(b, 'headlamp', (524, 858), s, 168, 29, 40, 1, 7.5, 'chrome', 'amber', 92)


def front_guard(b):
    g = b.part('front-mudguard')
    a = np.radians(np.linspace(48, 192, seg(54, 18)))
    P = [(rs.XF + math.cos(t) * 354, rs.RF + math.sin(t) * 354) for t in a]
    n = len(P)
    e = np.minimum(1, np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * 0.08))
    g(guard(P, list(68 * (0.5 + 0.5 * np.sqrt(e))), list(44 * (0.35 + 0.65 * e)), 2.4, 2.6, 15, 22), 'guard')
    for s in (1, -1):
        g(rod((rs.XF + 40, rs.RF + 30, s * 96), (rs.XF + math.cos(math.radians(66)) * 316, rs.RF + math.sin(math.radians(66)) * 316, s * 70), 5.5, n=10), 'chrome')
        g(rod((rs.XF - 34, rs.RF - 10, s * 96), (rs.XF + math.cos(math.radians(182)) * 316, rs.RF + math.sin(math.radians(182)) * 316, s * 70), 5.5, n=10), 'chrome')
        L = plate(rounded([(rs.leg(640) + 22, 652), (rs.leg(640) + 48, 650), (rs.leg(560) + 46, 552), (rs.leg(560) + 26, 548)], 8), 4, 1).move(0, 0, s * 73)
        g(L, 'alu')
        g(join([allen((rs.leg(632) + 34, 632, s * 75), 'z', 5.5, 5, s), allen((rs.leg(568) + 36, 566, s * 75), 'z', 5.5, 5, s)]), 'steel')
        g(rod((rs.leg(600) + 36, 600, s * 74), (rs.leg(600), 600, s * 92), 8, n=10), 'black')


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(rs.TANK)
    t(K.mesh(60, 66, ends=0.75), 'paint')
    F = K.f(np.linspace(0.04, 0.985, seg(70, 24)) * K.L)
    row = np.array([Loft.ring(s, np.array([math.radians(133)]))[0] + [0, -2, 0] for s in F])
    P = np.vstack([row, [[361, row[-1][1] + 6, 0]], (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-6, -2), (6, -2), (6, 2), (-6, 2)], (0, 0, 1)), 'paint')
    # a broad stripe along each flank with a thin one above it
    for s in (1, -1):
        on = on_tank(K, s)
        for up, w in ((0, 26), (22, 6)):
            q = spline([(x, y + up) for x, y in ((-186, 764), (-130, 782), (-60, 794), (40, 800), (150, 803), (250, 808), (318, 822))], seg(60, 20))
            t(ribbon(q if s < 0 else q[::-1], w, on, 0.8), 'accent')
    c = b.part('fuel-cap')
    base = K.top(176, 0)
    slope = -math.degrees(math.atan2(K.top(200, 0)[1] - K.top(150, 0)[1], 50))
    T = lambda m: m.rot('z', -slope).move(176, base[1] - 3, 0)
    c(T(lathe([(0, 0), (49, 0), (50, 3), (47, 6.5), (43, 7), (41, 9), (38, 15), (31, 19), (0, 20.5)], 'y', 52)), 'polish')
    c(T(box(34, 5, 13, (4, 21, 0), 2.4, 3)), 'chrome')
    c(T(ring_copies(allen((45.5, 5, 0), 'y', 2.6, 3), 6, axis='y')), 'steel')


SEAT = [
    (-158, 798, 60, 26, 38, 3, 2.6), (-166, 796, 88, 34, 50, 2.8, 3), (-190, 790, 104, 40, 56, 2.8, 3.4), (-250, 782, 118, 43, 52, 2.9, 3.6), (-320, 778, 130, 44, 48, 3, 3.6),
    (-400, 780, 138, 45, 46, 3, 3.6), (-470, 786, 141, 50, 46, 3, 3.6), (-520, 796, 141, 58, 48, 3, 3.6), (-560, 804, 140, 62, 50, 3, 3.6), (-640, 810, 138, 60, 48, 3.1, 3.6),
    (-740, 814, 134, 58, 44, 3.1, 3.6), (-810, 818, 126, 54, 40, 3, 3.4), (-840, 822, 112, 42, 32, 2.8, 3), (-854, 826, 84, 22, 18, 2.4, 2.4), (-860, 828, 44, 8, 8, 2, 2),
]


def seat(b):
    s = b.part('seat')
    K = Loft(SEAT)
    ribs = np.array([-230, -272, -314, -356, -398, -440, -590, -632, -674, -716, -758, -800])

    def f(G_, t):
        x = G_[..., 0]
        d = np.zeros(x.shape)
        for r in ribs:
            d -= 3.4 * np.exp(-((x - r) / 6) ** 2) * np.clip(np.cos(t) * 2.4 + 0.1, 0, 1)
        return d
    if lod() == 2:
        s(K.mesh(24, 36), 'seat')
    else:
        rows = {-158.2, -161, -166, -176, -190, -205, -500, -520, -540, -560, -820, -832, -842, -850, -856, -859.5}
        for r in ribs:
            rows |= {r, r - 5, r + 5, r - 12, r + 12, r + 21} if lod() == 0 else {r, r - 8, r + 8, r + 21}
        s(K.mesh(54, rows=sorted(rows, reverse=True), disp=f), 'seat')
    # bright trim round the lower edge
    for k in (1, -1):
        s(tube([Loft.ring(K.at_x(x), np.array([math.radians(118)]), 1.0)[0] * [1, 1, k] for x in np.linspace(-172, -850, seg(44, 16))], 2.6, 8), 'chrome')


def panels(b):
    p = b.part('side-panels')
    for s in (1, -1):
        o = rounded(rs.phs(rs.PANEL, 150), [20, 20, 18, 18, 20, 22, 26, 28, 24], 5)
        p(dome(o, [(0, 0), (0, 26), (2, 31), (6, 34), (11, 34), (12.5, 31), (16, 31)], s * 112, s), 'black')
        inn = rounded(rs.phs([(-447, 676), (-436, 687), (-172, 687), (-164, 676), (-207, 540), (-225, 532), (-368, 537), (-386, 550)], 150), [10, 10, 8, 10, 14, 14, 18, 14], 4)
        p(dome(inn, [(0, 0), (0, 5), (2, 7.6), (7, 9.4)], s * 141, s), 'panel')
        q = rs.phs([(-424, 616), (-196, 616)], 155)
        p(box(q[1][0] - q[0][0], 3, 2, ((q[0][0] + q[1][0]) / 2 + 8, q[0][1], s * 151), 0.8), 'chrome')
    p(cyl(13, 6, 'z', (*rs.ph(-205, 529, 150)[:2], -148), 24), 'chrome')
    p(box(2.4, 12, 2, (*rs.ph(-205, 529, 150)[:2], -151.4), 0.5), 'dark')


def tail(b):
    r = b.part('rear-mudguard')
    r(guard([(-1052, 548), (-1036, 596), (-1008, 646), (-966, 694), (-910, 728), (-840, 748), (-760, 756), (-690, 752), (-620, 736), (-560, 706), (-510, 660)],
            [66, 78, 82, 84, 84, 84, 84, 84, 84, 82, 74], [30, 48, 56, 58, 58, 58, 58, 58, 56, 50, 36], 2.6, 2.8), 'guard')
    for s in (1, -1):
        r(rod((-966, 640, s * 84), (-640, 560, s * 124), 6, n=10), 'chrome')
    t = b.part('tail-lamp')
    o = (-1000, 702, 0)
    t(lathe([(0, 46), (24, 42), (40, 24), (46, 0), (47, -40)], 'x', 48, o), 'chrome')
    t(lathe([(45, -34), (50, -36), (51, -48), (49, -54), (44, -54), (43, -40)], 'x', 48, o, closed=True), 'chrome')
    t(clean(lathe([(44.5, 0), (41, 10), (28, 15), (0, 17)], 'x', 44)).scale(-1, 1, 1).move(o[0] - 51, o[1], 0), 'red')
    t(bar([(-984, 664, 0), (-1000, 640, 0)], [16, 14], [60, 70], 5), 'black')
    for s in (1, -1):
        round_blinker(b, 'indicators', (-1024, 640), s, 134, 29, 40, -1, 7.5, 'chrome', 'amber', 20)
    r(bar([(-1036, 640, 0), (-1070, 622, 0), (-1084, 590, 0)], [10, 10, 10], [90, 86, 80], 4), 'black')
    r(box(4, 128, 210, (0, 0, 0), 1.5).rot('z', -10).move(-1092, 540, 0), 'glossblack')
    r(box(4, 24, 70, (0, 0, 0), 1.5).rot('z', -10).move(-1104, 458, 0), 'red_plain')
    # one chrome tube round the pillion's seat
    g = b.part('grab-rail')
    P = [(-560, 742, 128), (-640, 772, 146), (-760, 800, 146), (-850, 838, 128), (-884, 858, 84), (-892, 862, 0)]
    R = round_path(P, [40, 60, 50, 50], 7)
    g(tube(np.vstack([R * [1, 1, -1], R[::-1][1:]]), 9, 14), 'chrome')
    for s in (1, -1):
        g(join([rod((x, y - 4, s * 104), (x, y, s * 140), 9, n=12) for x, y in ((-640, 770), (-790, 808))]), 'black')
    rs.saree(b)


def exhaust(b):
    h = b.part('exhaust-header')
    p = rs.up(248, 104)
    A = [(p[0] + 14, p[1], 22), (p[0] + 44, p[1] - 4, 34), (312, 556, 76), (322, 500, 104), (308, 400, 130), (276, 290, 140), (236, 238, 144), (180, 218, 146), (120, 214, 148)]
    h(tube(spline(A, seg(64, 20)), 22, 24), 'header')
    h(cyl(34, 9, 'x', (p[0] + 21, p[1], 22), 30, bev=2), 'steel')
    s = b.part('silencer')
    s(tube(spline([(150, 216, 147), (90, 215, 149), (-60, 219, 156), (-240, 226, 172), (-430, 238, 190)]), [22, 25, 26, 27, 28], 28), 'exhaust')
    th = np.linspace(-1.0, 1.5, seg(14, 7))
    S = spline([(70, 215, 149), (-60, 219, 156), (-240, 226, 172), (-410, 237, 188)], seg(20, 8))
    s(solidify([[q + 30 * np.array([0, math.sin(t), math.cos(t)]) for t in th] for q in S], 2.2, True), 'exhaust')
    s(join([allen((x, y, z), 'z', 6, 5) for x, y, z in ((-10, 218, 184), (-330, 232, 214))]), 'steel')
    a, e = (-416, 237, 189), (-944, 300, 222)
    m, hole, d, L, R = muffler(a, e, [(0, 29), (0.02, 40), (0.06, 44), (0.35, 48), (0.75, 53), (0.92, 54), (0.97, 50), (1, 42)], 44, (1, 1), ((0.9, 2), (0.76, 3), (0.62, 0), (0.6, -60)))
    s(m, 'exhaust')
    s(hole, 'void')
    s(allen(tuple(np.array(a) + d * L * 0.3 + [0, 6, 50]), 'z', 7, 5), 'steel')
    s(plate(rounded([(-560, 400), (-520, 418), (-486, 300), (-520, 290)], 9), 6, 1.4, z=154), 'black')


def controls(b):
    pegs(b, (-88, 312), 160, 92)
    f = b.part('footpegs')
    for s in (1, -1):
        f(bar([(-120, 236, s * 100), (-104, 280, s * 128), (-88, 306, s * 146)], [26, 24, 22], [14, 14, 14], 5), 'black')
        p0, p1 = np.array(rs.ph(-480, 402, 150)), np.array(rs.ph(-545, 478, 168))
        f(bar([p0 * [1, 1, s], (p0 * 0.4 + p1 * 0.6) * [1, 1, s], p1 * [1, 1, s]], [30, 27, 24], [18, 17, 15], 5), 'alu')
        f(cyl(9, 34, 'z', (p0[0] - 4, p0[1] - 6, s * 146), 16), 'steel')
    toe_lever(b, [(-104, 268, 152), (-60, 262, 160), (0, 276, 168), (44, 290, 172)], 'pad', part='brake-pedal', mat='chrome')
    b.part('brake-pedal')(cyl(14, 22, 'z', (-104, 268, 148), 22), 'black')
    toe_lever(b, [(-70, 262, -142), (-20, 268, -152), (30, 292, -158), (66, 304, -162)], 'peg', part='gear-lever', mat='chrome')
    g = b.part('gear-lever')
    g(bar(spline([(-70, 262, -142), (-120, 262, -152), (-174, 286, -158), (-208, 302, -160)], seg(10, 5)), [18, 13, 12, 13], [11, 10, 10, 10], 3.2), 'chrome')
    g(box(40, 8, 34, (-212, 308, -166), 3), 'rubber')
    g(cyl(14, 26, 'z', (-70, 262, -138), 22), 'black')
