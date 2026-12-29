"""Royal Enfield Meteor 350, Fireball Grey. Shape measured from the maker's right side view, scaled by the published wheelbase;
widths and the left side from the Classic 350's turntable, which shares its engine. See measurements.json. Millimetres."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np
from common import *  # noqa
from enfield import J, header

G = Rig(1400, 331, 314, 26, 95, 2)
E = (74, 371)  # crankshaft
LINES = 0x17181A
DETAIL = (0.94, 1, 1)
SURF = {
    'bar': ('bar', 0x17181A, 0.4, 0.35, dict(coat=1)),
    'paint': ('paint.tank', 0x323231, 0.6, 0.06, dict(coat=0.08)),
    'panel': ('paint.panel', 0x323231, 0.6, 0.06, dict(coat=0.08)),
    'guard': ('paint.guard', 0x323231, 0.6, 0.06, dict(coat=0.08)),
    'accent': ('paint.accent', LINES, 0.42, 0.0, dict(two=True)),
}


def make(b):
    wheels(b)
    front(b)
    cockpit(b)
    guards(b)
    tank(b)
    seat(b)
    panels(b)
    P = J(b, *E, fins='fin')
    airbox(b)
    frame(b)
    rear(b)
    exhaust(b, P)
    controls(b)
    wiring(b)


def wheels(b):
    C, D = G.F, G.R
    b.part('front-tyre', C)(tyre(331, tyre_for(331, 100, 247), 120, 26).move(*C), 'tyre')
    w = b.part('front-wheel', C)
    w(rim(255, 34, 222, 19).move(*C), 'rim')
    w(arms(C, 34, 223, 10, 15, 26, 90, 2.0), 'rim')
    w(lathe([(0, -46), (26, -46), (28, -42), (29, -24), (44, -16), (46, 14), (36, 24), (34, 46), (0, 46)], 'z', 44, C), 'rim')
    stripe(w, C, 256.5, 27)
    w(join([cyl(15, 22, 'z', (C[0], C[1], s * 58), 24) for s in (1, -1)]), 'dark')
    w(cyl(8.5, 226, 'z', C, 16), 'steel')
    w(valve(C, 232, 12, 285), 'rubber')
    d = b.part('front-disc', C)
    d(disc(C, 62, 150, 113, 24), 'disc')
    for m, k in carrier(C, 60, 114, 86, 5, 88, 20):
        d(m, k)
    d(tone_ring(C, 54, 60), 'dark')
    for m, k in caliper(C, 62, 1, 152, 172):
        b.part('front-caliper')(m, k)
    c = b.part('front-caliper')
    x, y = C[0], C[1]
    c(plate(rounded([(x - 148, y + 62), (x - 96, y + 112), (x - 74, y + 60), (x - 84, y + 20), (x - 128, y - 22)], 9), 9, 1.5, z=84), 'black')
    c(join([bolt((x - 97, y + 84, 88)), bolt((x - 88, y + 30, 88))]), 'steel')
    c(tube(spline([(x - 150, y + 40, 88), (x - 172, y + 120, 100), (x - 190, y + 260, 112), (G.leg(640) - 74, 660, 100), (G.leg(800) - 40, 800, 74)]), 4, 8), 'rubber')
    b.part('rear-tyre', D)(tyre(314, tyre_for(314, 140, 226), 120, 20).move(*D), 'tyre')
    w = b.part('rear-wheel', D)
    w(rim(230, 52, 194, 28).move(*D), 'rim')
    w(arms(D, 44, 195, 10, 16, 34, 72, 2.0), 'rim')
    w(lathe([(0, -58), (54, -58), (58, -52), (58, -32), (46, -24), (46, 26), (38, 36), (36, 54), (0, 54)], 'z', 44, D), 'rim')
    stripe(w, D, 231.5, 44)
    w(valve(D, 206, 18, 92), 'rubber')
    d = b.part('rear-disc', D)
    d(disc(D, 66, 135, 100, 24), 'disc')
    for m, k in carrier(D, 64, 101, 74, 5, 60, 0, lobe=18):
        d(m, k)
    for m, k in caliper(D, 66, 1, 137, 128, (48, 70, 30)):
        b.part('rear-caliper')(m, k)
    c = b.part('rear-caliper')
    x, y = D[0], D[1]
    c(plate(rounded([(x + 22, y - 24), (x - 20, y - 16), (x - 30, y + 60), (x - 92, y + 96), (x - 70, y + 132), (x - 10, y + 124), (x + 40, y + 64)], 11), 8, 1.5, [circle(12, 20, (x, y))], z=88), 'black')
    c(tube(spline([(x - 50, y + 134, 92), (x - 8, y + 150, 98), (x + 22, y + 96, 98), (x + 60, y + 56, 98), (x + 300, y + 62, 92), (-250, 380, 86)]), 4, 8), 'rubber')
    rear_drive(b, D, 42)


def stripe(w, C, R, z):
    """the red band at the edge of the rim, on both sides"""
    for k in (1, -1):
        w(lathe([(R - 6.4, k * (z + 3.2)), (R - 5, k * (z + 7.6)), (R - 0.8, k * (z + 8.8)), (R + 0.6, k * (z + 6)), (R - 1, k * (z + 3))], 'z', 84, C, closed=True), 'accent')


def front(b):
    f = b.part('forks')
    z = G.leg_z
    for s in (1, -1):
        f(G.turned([(0, 345), (21, 345), (23, 360), (23.5, 470), (25, 540), (27, 600), (28.5, 612), (28.5, 645), (26, 650), (0, 650)], s * z), 'fork')
        f(G.turned([(0, 640), (20.5, 640), (20.5, 800), (0, 800)], s * z, 28), 'chrome')
        f(G.turned([(0, 806), (28.5, 806), (28.5, 970), (0, 970)], s * z), 'black')
        f(G.turned([(28.5, 964), (30.5, 966), (30.5, 976), (28.5, 978)], s * z), 'alu')
    axle_end(b, G)
    reflectors(b, G, 512, -2, 26, 104, 24)
    clamps(b, G, 794, 990, z, 28.5, -60, (30, 26))
    h = (560, 915)
    round_lamp(b, h, 98, [(0, -128), (30, -126), (60, -112), (84, -84), (94, -50), (97, -14), (97, 0)],
               [(97, -16), (99.5, -14), (101, 6), (99, 20), (93, 28), (90, 27), (89, 6)], 'glossblack', 'chrome', 'bar', 34, 0, 90)
    p = b.part('headlamp')
    for s in (1, -1):
        p(bar([(500, 916, s * 97), (478, 912, s * 101), (G.leg(912) + 8, 912, s * 101)], [30, 26, 34], [8, 9, 12], 4), 'black')
        p(cyl(15, 6, 'z', (516, 914, s * 98), 24), 'black')
        p(allen((516, 914, s * 101), 'z', 7, 5, s), 'steel')
        bullet_blinker(b, 'headlamp', (504, 914), s, 118, 1, 'black', 'lens', 58, 21, 98)
    ho = b.part('horn')
    o = (330, 660, 64)
    ho(lathe([(0, -20), (20, -20), (22, -12), (40, -8), (45, -4), (46, 2), (44, 6), (38, 7), (34, 4), (14, 6), (0, 7)], 'x', 40, o), 'black')
    ho(torus(44, 1.8, 'x', (336, 660, 64), 40, 6), 'satin')


def cockpit(b):
    B = Bar([(352, 1034, 0), (352, 1034, 60), (316, 1072, 132), (270, 1102, 206), (230, 1104, 268), (138, 1096, 416)], [40, 60, 60, 90])
    h = b.part('handlebar')
    h(B.tube(), 'bar')
    for s in (1, -1):
        h(bar([(G.leg(990) - 30, 1000, s * 44), (358, 1020, s * 44)], [42, 34], [30, 27], 7), 'black')
        h(box(44, 20, 28, (0, 0, 0), 5, 3).rot('z', 20).move(351, 1046, s * 44), 'black')
        h(join([allen((334, 1054, s * 44), 'y', 5, 5), allen((367, 1056, s * 44), 'y', 5, 5)]), 'steel')
    grips(b, B, 126, r=17)
    levers(b, B, 126)
    mirrors(b, B, (158, 1236, 372), 56, -84, 'black', 'black', 126, (18, -34, -28), deep=28)
    dial_pod(b, (430, 1056), 53, 54, 56, 'black', 'chrome', -36)
    dial_pod(b, (424, 1050), 53, 33, 38, 'black', 'black', 62)
    i = b.part('dials')
    i(lathe([(0, 1.5), (28, 1.5), (28.6, 0)], 'y', 40).rot('z', 53).move(424, 1050, 62), 'glossblack')
    i(bar([(G.leg(985) + 6, 994, -10), (438, 1016, -10)], [120, 130], [10, 10], 4), 'black')


def guards(b):
    g = b.part('front-mudguard')
    g(guard([(826, 640), (792, 670), (746, 690), (690, 697), (620, 690), (552, 662), (486, 612), (426, 542), (380, 458), (350, 376), (337, 326)],
            [40, 66, 70, 70, 70, 70, 70, 69, 68, 64, 52], [12, 40, 46, 48, 48, 48, 48, 48, 46, 40, 30], 2.4, 2.7), 'guard')
    for s in (1, -1):
        g(plate(rounded([(596, 628), (640, 640), (628, 596), (600, 586), (560, 560), (552, 580)], 8), 4, 1, z=s * 71), 'black')
        g(join([allen((622, 612, s * 73), 'z', 6, 5, s), allen((566, 572, s * 73), 'z', 6, 5, s), allen((612, 634, s * 73), 'z', 5, 4, s)]), 'steel')
        g(rod((590, 600, s * 71), (G.leg(590), 590, s * 90), 9, n=10), 'black')
    r = b.part('rear-mudguard')
    r(guard([(-1040, 568), (-1024, 596), (-992, 640), (-944, 690), (-890, 730), (-830, 757), (-756, 769), (-690, 764), (-630, 742), (-588, 706), (-560, 662)],
            [80, 87, 88, 88, 88, 88, 88, 86, 82, 76, 70], [30, 62, 84, 100, 108, 112, 114, 112, 96, 70, 40], 2.6, 3.0), 'guard')
    a = np.radians(np.linspace(20, 58, seg(16, 7)))
    w = np.linspace(-1, 1, seg(14, 7) | 1)
    x, y = G.R[0], G.R[1]
    r(solidify([[(x + math.cos(t) * (346 - 14 * abs(q) ** 3), y + math.sin(t) * (346 - 14 * abs(q) ** 3), q * 76) for q in w] for t in a], 3, True), 'plastic')
    # number plate and what carries it
    r(bar([(-1022, 566, 0), (-1048, 540, 0), (-1062, 500, 0)], [10, 10, 10], [70, 60, 50], 4), 'plastic')
    r(box(4, 128, 210, (0, 0, 0), 1.5).rot('z', -9).move(-1078, 452, 0), 'glossblack')
    r(box(4, 24, 84, (0, 0, 0), 1.5).rot('z', -9).move(-1070, 524, 0), 'red_plain')
    for s in (1, -1):
        bullet_blinker(b, 'indicators', (-1040, 545), s, 96, -1, 'black', 'lens', 56, 18, 20)
    t = b.part('tail-lamp')
    o = (-950, 734, 0)
    t(lathe([(0, 62), (20, 58), (36, 40), (45, 12), (47, -14), (47, -34)], 'x', 48, o), 'black')
    t(lathe([(46, -30), (48.5, -30), (49, -40), (47, -46), (43, -46), (43, -34)], 'x', 48, o, closed=True), 'chrome')
    t(clean(lathe([(43.5, 0), (40, 9), (28, 13), (0, 14)], 'x', 44)).scale(-1, 1, 1).move(o[0] - 42, o[1], 0), 'red')
    t(bar([(-920, 716, 0), (-894, 700, 0)], [30, 20], [40, 60], 8), 'black')
    # pillion rail on both sides, joined behind the seat
    q = b.part('grab-rail')
    for s in (1, -1):
        q(bar(spline([(-566, 752, s * 116), (-596, 776, s * 126), (-640, 784, s * 128), (-760, 784, s * 126), (-838, 784, s * 112), (-858, 782, s * 70), (-862, 782, 0)], seg(26, 9)), 22, 13, 5, (0, 1, 0)), 'black')
        for x, y in ((-758, 746), (-592, 738)):
            q(rod((x, y, s * 90), (x, y, s * 116), 13, n=16), 'black')
            q(allen((x, y, s * 116), 'z', 8, 5, s), 'steel')
            q(bar([(x, y, s * 112), (x + 4, 782, s * 118)], [26, 20], [8, 8], 3), 'black')


TANK = [
    (-178, 782, 40, 8, 22, 2.2, 2.4), (-173, 784, 84, 22, 36, 2.1, 2.8), (-158, 788, 102, 38, 43, 2.05, 3.2), (-128, 797, 116, 57, 52, 2, 3.4),
    (-88, 807, 128, 74, 62, 1.95, 3.6), (-40, 817, 139, 92, 72, 1.92, 3.8), (10, 826, 148, 108, 82, 1.9, 4), (60, 834, 154, 124, 90, 1.9, 4),
    (110, 840, 157, 138, 96, 1.9, 4), (160, 844, 157, 145, 100, 1.92, 4), (205, 846, 152, 139, 101, 1.95, 3.8), (240, 848, 140, 122, 99, 2, 3.5),
    (268, 850, 121, 97, 90, 2.05, 3.2), (288, 851, 95, 69, 72, 2.1, 2.9), (301, 852, 62, 41, 46, 2.1, 2.5), (307, 852, 24, 13, 15, 2, 2),
]


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(TANK)
    t(K.mesh(60, 66, ends=0.75), 'paint')
    F = K.f(np.linspace(0.03, 0.86, seg(60, 22)) * K.L)
    row = np.array([Loft.ring(s, np.array([math.radians(134)]))[0] + [0, -3, 0] for s in F])
    P = np.vstack([row, (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-6, -2), (6, -2), (6, 2), (-6, 2)], (0, 0, 1)), 'paint')
    c = b.part('fuel-cap')
    y = K.top(150, 0)[1]
    T = lambda m: m.rot('z', 3).move(150, y - 4, 0)
    c(T(lathe([(0, 0), (47, 0), (49, 3), (47, 7), (42, 9), (38, 14), (30, 17), (0, 18.5)], 'y', 52)), 'polish')
    c(T(box(32, 5, 12, (4, 18.5, 0), 2.4, 3)), 'chrome')
    c(T(ring_copies(allen((44, 6, 0), 'y', 2.6, 3), 6, axis='y')), 'steel')


SEAT = [
    (-176, 772, 66, 30, 26, 2.8, 2.6), (-182, 770, 96, 44, 40, 2.7, 3), (-200, 764, 112, 42, 48, 2.6, 3.2), (-250, 742, 130, 41, 46, 2.6, 3),
    (-300, 728, 148, 42, 48, 2.6, 2.8), (-350, 720, 160, 46, 50, 2.6, 2.7), (-400, 716, 166, 53, 54, 2.6, 2.6), (-440, 718, 165, 64, 56, 2.6, 2.6),
    (-480, 728, 158, 72, 56, 2.6, 2.6), (-515, 744, 148, 74, 48, 2.7, 2.6), (-540, 762, 138, 70, 40, 2.8, 2.6), (-556, 778, 124, 50, 34, 2.6, 2.4), (-562, 784, 84, 28, 22, 2.2, 2.2),
]
PILLION = [
    (-548, 800, 84, 22, 14, 3, 3), (-553, 800, 106, 32, 20, 3.4, 3.4), (-566, 800, 116, 37, 22, 3.8, 3.6), (-620, 802, 119, 36, 22, 4, 3.6), (-740, 803, 116, 35, 22, 4, 3.6),
    (-812, 803, 108, 34, 22, 3.8, 3.4), (-842, 803, 96, 29, 20, 3.4, 3.2), (-855, 803, 78, 20, 14, 2.8, 2.8), (-860, 803, 44, 8, 7, 2.2, 2.2),
]


def seat(b):
    s = b.part('seat')
    K = Loft(SEAT)
    s(K.mesh(52, 58, ends=0.7), 'seat')
    # the seam that runs from the pillion step down to the front corner
    for k in (1, -1):
        P = []
        for x in np.linspace(-520, -318, seg(30, 12)):
            f = (x + 520) / 202
            a = K.at_x(x)
            y = 802 - 128 * f ** 1.15
            y = min(y, a[1] + a[3] - 3)
            c = np.clip((y - a[1]) / (a[3] if y > a[1] else a[4]), -1, 1)
            p = a[5] if y > a[1] else a[6]
            P.append((x, y, k * (a[2] * (1 - abs(c) ** p) ** (1 / p) + 0.4)))
        s(tube(P, 1.1, 5), 'stitch')
    p = b.part('pillion-seat')
    Q_ = Loft(PILLION)
    p(Q_.mesh(48, 44, ends=0.7), 'seat')
    if lod() < 2:
        for k in (1, -1):
            row = [Loft.ring(Q_.at_x(x), np.array([math.radians(52)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-566, -846, seg(28, 10))]
            p(tube(row, 1.1, 5), 'stitch')
    p(box(280, 16, 196, (-704, 772, 0), 6), 'plastic')


PANEL = [(-494, 578), (-482, 604), (-440, 624), (-300, 668), (-222, 690), (-190, 686), (-172, 660), (-172, 624), (-196, 556), (-224, 492), (-250, 470), (-310, 462), (-376, 480), (-440, 520), (-480, 552)]

LINES = [[(-420, 602), (-366, 607), (-300, 609), (-258, 607), (-240, 600)], [(-416, 548), (-340, 548), (-322, 542)]]


def on_panel(o, s):
    """a point on the bulge of the side panel, for what is painted on it"""
    from shapely.geometry import LineString, Point
    from kit import PchipInterpolator
    e = LineString([*o, o[0]])
    f = PchipInterpolator((0, 3, 9, 20, 38, 60, 100), (14, 24, 34, 42, 48, 51, 52))
    return lambda x, y, l: np.array([x, y, s * (96 + float(f(min(100, e.distance(Point(x, y))))) + l)])


def panels(b):
    p = b.part('side-panels')
    for s in (1, -1):
        o = smooth_outline(PANEL, 9)
        p(pillow(o, [(0, 0), (0, 14), (3, 24), (9, 34), (20, 42), (38, 48), (60, 51), (100, 52)], 96, (-320, 584), 13, s), 'panel')
        on = on_panel(o, s)
        for q, w in ((LINES[0], 6), (LINES[1], 5)):
            q = q if s > 0 else q[::-1]
            p(ribbon(spline(q, seg(18, 7)), w, on, 0.6), 'accent')
        p(cyl(15, 8, 'z', (-307, 446, s * 108), 28), 'chrome')


def airbox(b):
    c = b.part('throttle-cover')
    for s in (1, -1):
        o = rounded([(-138, 682), (-126, 692), (-72, 692), (-62, 680), (-60, 610), (-68, 600), (-128, 600), (-136, 612)], 9, 4)
        c(side(dome(o, [(0, 0), (0, 26), (3, 34), (8, 38), (14, 39)], 74, 1), s), 'black')
        for y in (616, 630):
            c(box(56, 5, 2, (-99, y, s * 113), 1), 'void')
        c(plate(rounded([(-126, 600), (-72, 600), (-74, 582), (-122, 582)], 5), 6, 1, z=s * 92), 'black')
        c(join([allen((-116, 590, s * 95), 'z', 6, 5, s), allen((-84, 590, s * 95), 'z', 6, 5, s)]), 'steel')
    a = b.part('airbox')
    a(box(190, 170, 150, (-262, 604, 0), 16, 3), 'plastic')
    a(tube(spline([(-140, 633, 0), (-170, 630, 0), (-196, 622, 0)]), [29, 34, 40], 22), 'rubber')
    a(join([box(110, 4, 153, (-262, 566 + i * 18, 0), 1) for i in range(5)]), 'plastic')


def frame(b):
    f = b.part('frame')
    T = lambda P, r=14, q=60, m=13: tube(round_path(P, q, 6), r, m)
    ax = lambda y: G.leg(y) - 60
    f(rod((ax(790), 790, 0), (ax(985), 985, 0), 31, n=30), 'black')
    f(join([rod((ax(y), y, 0), (ax(y + 10), y + 10, 0), 34, n=30) for y in (786, 977)]), 'black')
    f(T([(ax(900), 900, 0), (180, 860, 0), (0, 812, 0), (-120, 752, 0)], 21, 140, 16), 'black')
    for s in (1, -1):
        f(T([(ax(846), 846, s * 8), (338, 740, s * 34), (268, 560, s * 58), (196, 330, s * 72), (150, 214, s * 78), (-150, 214, s * 88), (-250, 226, s * 94)], 14, [90, 260, 260, 90, 120]), 'black')
        # the loop round the side panel: peg, up behind it, forward under the seat
        f(T([(-150, 262, s * 104), (-330, 402, s * 108), (-478, 506, s * 112), (-506, 566, s * 112), (-478, 612, s * 112), (-420, 638, s * 110), (-190, 708, s * 92), (-60, 762, s * 40)], 13, [200, 60, 50, 46, 60, 200, 80]), 'black')
        f(T([(ax(806), 806, s * 6), (150, 760, s * 46), (-60, 748, s * 60)], 10, 120, 12), 'black')
        # plates round the swingarm pivot and at the engine
        f(plate(rounded([(-150, 430), (-214, 446), (-330, 440), (-316, 398), (-222, 330), (-164, 352)], [20, 24, 12, 12, 16, 20], 4), 9, 2, z=s * 100), 'black')
        f(cyl(23, 10, 'z', (-200, 390, s * 108), 32), 'black')
        f(cyl(17.5, 6, 'z', (-200, 390, s * 114), 30), 'chrome')
        f(plate(rounded([(214, 446), (262, 456), (252, 398), (222, 390)], 8), 7, 1.5, z=s * 70), 'black')
        f(bolt((238, 424, s * 74), 'z', 8, 6, s), 'steel')
        f(rod((-150, 262, s * 104), (-150, 262, s * 122), 16, n=20), 'black')
        f(plate(rounded([(-560, 700), (-508, 690), (-470, 640), (-486, 600), (-520, 612), (-548, 650), (-592, 652), (-596, 688)], [14, 16, 12, 10, 16, 16, 12, 12], 4), 9, 2, z=s * 118), 'black')
        # pillion peg strut
        f(rod((-430, 462, s * 112), (-478, 384, s * 128), 9, n=12), 'black')
        f(rod((-250, 388, s * 104), (-474, 378, s * 126), 8.5, n=12), 'black')
    f(join([cyl(12, 150, 'z', (238, 424, 0), 12), cyl(11, 200, 'z', (-200, 390, 0), 18), cyl(12, 190, 'z', (-245, 226, 0), 14)]), 'black')
    u = b.part('subframe')
    for s in (1, -1):
        u(T([(-70, 742, s * 66), (-200, 716, s * 96), (-470, 690, s * 112), (-600, 716, s * 108), (-820, 770, s * 88), (-850, 772, s * 30)], 11, [80, 160, 100, 120, 40]), 'black')
        u(T([(-600, 716, s * 108), (-540, 660, s * 114), (-500, 600, s * 114)], 10, 50), 'black')
    u(tube([(-850, 772, -31), (-850, 772, 31)], 11, 14), 'black')
    u(box(150, 200, 90, (-232, 500, 0), 8), 'void')
    u(box(260, 12, 160, (-560, 726, 0), 4), 'plastic')
    # the fluid bottle and small boxes between panel and engine
    u(box(34, 44, 26, (-172, 478, 112), 4, 2), 'frost')
    u(box(36, 10, 28, (-172, 503, 112), 3, 2), 'black')
    stand(b, (-160, 214), (-430, 186), (-96, -148))


def rear(b):
    w = b.part('swingarm')
    x, y = G.R[0], G.R[1]
    w(cyl(24, 188, 'z', (-200, 390, 0), 32), 'black')
    for s in (1, -1):
        w(bar(spline([(-206, 388, s * 80), (-330, 376, s * 96), (-520, 350, s * 104), (x + 20, y + 4, s * 104)], seg(16, 6)), [46, 50, 48, 46], [30, 30, 28, 24], 7), 'black')
        w(plate(rounded([(-640, 352), (-690, 366), (-716, 352), (-706, 330), (-640, 330)], 9), 12, 2, z=s * 118), 'black')
    w(cyl(18, 170, 'z', (-360, 366, 0), 20), 'black')
    swing_ends(b, G.R, 104)
    twin_shocks(b, (-560, 668), (-684, 374), 136, 23, 4.4, 9, ('black', 82), (27, 96), 'alu', 'black', 'dark', 66)
    chain_guard(b, [(-230, 440), (-400, 436), (-560, 424), (-668, 416), (-668, 398), (-560, 402), (-400, 412), (-230, 418)], -118, 28)
    saree(b, [(-690, 612), (-850, 600), (-968, 520), (-1000, 420), (-880, 352), (-770, 356), (-700, 420), (-664, 560)],
          [[(-716, 582), (-846, 572), (-920, 520), (-740, 528)], [(-724, 500), (-944, 494), (-962, 430), (-746, 436)], [(-764, 408), (-930, 404), (-880, 376), (-790, 376)]],
          [([(-610, 700, -120), (-640, 690, -150), (-720, 640, -166), (-850, 622, -166), (-986, 520, -166), (-1010, 410, -166), (-880, 340, -166), (-700, 344, -162), (-640, 356, -130)], 5.4, 30)], -172)


def exhaust(b, P):
    header(b, P, [(222, 638, 44), (262, 622, 70), (290, 584, 92), (296, 540, 106), (282, 470, 122), (256, 392, 134), (232, 312, 142), (208, 262, 146), (170, 234, 148), (120, 224, 150), (80, 222, 151)], 21)
    s = b.part('silencer')
    s(tube(spline([(110, 223, 150), (60, 224, 152), (-60, 228, 160), (-240, 238, 180), (-420, 250, 198)]), [22, 26, 27, 27.5, 28], 28), 'exhaust')
    # a shield over the pipe
    A = spline([(40, 225, 153), (-60, 229, 161), (-240, 239, 181), (-404, 249, 197)], seg(20, 8))
    th = np.linspace(-1.0, 1.5, seg(14, 7))
    s(solidify([[p + 31 * np.array([0, math.sin(t), math.cos(t)]) for t in th] for p in A], 2.2, True), 'exhaust')
    for x, y, z in ((-18, 227, 189), (-338, 245, 222)):
        s(cyl(9, 3, 'z', (x, y, z - 1), 20), 'exhaust')
        s(allen((x, y, z), 'z', 6, 5), 'steel')
    m, hole, d, L, R = muffler((-404, 251, 197), (-842, 268, 218), [(0, 30), (0.02, 44), (0.06, 50), (0.12, 52), (0.6, 52.5), (0.9, 52), (0.96, 47), (0.985, 40), (1, 32)], 44)
    s(m, 'exhaust')
    s(hole, 'void')
    # the slashed skin over its upper half
    a = np.array([-404, 251, 197.0])
    ks = np.linspace(0.05, 0.84, seg(22, 9))
    ts = np.linspace(-1.35, 1.75, seg(18, 9))
    Q_ = a + np.outer(ks * L, d)
    G_ = []
    for i, k in enumerate(ks):
        lo = -1.35 + 1.9 * max(0, (k - 0.5) / 0.34) ** 1.3
        G_.append([Q_[i] + (R(k) + 2.6) * np.array([0, math.sin(t), math.cos(t)]) for t in np.linspace(lo, 1.75, len(ts))])
    s(solidify(G_, 2, True), 'exhaust')
    p = a + d * L * 0.36 + [0, 6, 54]
    s(allen(tuple(p), 'z', 7, 5), 'steel')
    s(plate(rounded([(-470, 392), (-510, 384), (-540, 300), (-500, 296)], 9), 6, 1.4, z=160), 'black')
    s(rod((-505, 330, 118), (-505, 330, 160), 9, n=12), 'black')


def controls(b):
    pegs(b, (196, 262), 168, 92)
    f = b.part('footpegs')
    for s in (1, -1):
        f(bar([(120, 226, s * 84), (168, 246, s * 120), (196, 262, s * 146)], [26, 24, 22], [14, 14, 14], 5), 'black')
        q = [(-478, 386, s * 126), (-512, 388, s * 150), (-560, 392, s * 172)]
        f(bar(spline(q, seg(8, 4)), [26, 26, 22], [16, 15, 13], 5), 'black')
        f(cyl(9, 30, 'z', (-480, 386, s * 134), 16), 'steel')
    toe_lever(b, [(66, 292, 158), (110, 332, 166), (168, 306, 172), (196, 292, 176)], 'pad', part='brake-pedal')
    p = b.part('brake-pedal')
    p(cyl(17, 26, 'z', (62, 290, 154), 26), 'black')
    p(cyl(22, 18, 'z', (86, 276, 150), 28), 'black')
    p(bolt((86, 276, 159), 'z', 7, 6), 'steel')
    p(box(46, 5, 30, (212, 322, 176), 2), 'black')
    if lod() == 0:
        p(join([box(3, 6, 28, (192 + i * 7, 326, 176), 0.6) for i in range(7)]), 'alu')
    p(tube(round_path([(188, 300, 176), (186, 322, 176), (202, 352, 176), (214, 324, 176)], 8), 2.4, 8), 'steel')
    toe_lever(b, [(70, 268, -140), (110, 272, -152), (176, 300, -160), (222, 318, -164)], 'peg', part='gear-lever')
    g = b.part('gear-lever')
    g(cyl(14, 24, 'z', (70, 268, -136), 22), 'black')
    g(rod((60, 282, -132), (-86, 306, -126), 4.5, n=8), 'steel')
    g(rod((-86, 306, -122), (-110, 276, -122), 7, n=10), 'black')


def wiring(b):
    w = b.part('cables')
    c = lambda P, r=4: w(tube(spline(P, step=16), r, 6), 'wire')
    c([(246, 1086, 214), (330, 1086, 176), (424, 1050, 120), (452, 960, 74), (430, 850, 40), (330, 790, 30)])
    c([(246, 1084, -214), (340, 1070, -170), (430, 1020, -110), (440, 920, -70), (380, 820, -40), (300, 780, -30)])
    c([(250, 1090, 206), (350, 1070, 150), (400, 990, 76), (372, 880, 52), (300, 700, 60), (262, 560, 84), (250, 498, 92), (120, 498, 108), (8, 497, 112), (-40, 497, 110)], 3.4)
    c([(-30, 716, 60), (60, 740, 48), (160, 746, 30)], 5)
