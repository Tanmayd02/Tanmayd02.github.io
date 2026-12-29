"""Triumph Scrambler 400 X, Matt Khaki Green and Fusion White. Shape measured from the maker's right side view, scaled by the
published wheelbase; widths, front, rear and left side from the Speed 400's turntable, which shares engine and frame. Millimetres."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np
from common import *  # noqa
from triumph import TR, chassis, cooling, drive_side, monoshock, on_tank, pad, port, rear_arm, ribbed, spokes, tail

G = Rig(1418, 331, 328, 23.2, 101, -19)
E = (58, 399)  # crankshaft
WHITE = 0xC4C2B8
TREAD = 'block'
DETAIL = (0.92, 1, 1)
SURF = {
    'paint': ('paint.tank', 0x3F4A2B, 0.55, 0.25, dict(coat=0.2)),
    'panel': ('paint.panel', WHITE, 0.5, 0.3, dict(coat=0.2)),
    'guard': ('paint.guard', WHITE, 0.5, 0.3, dict(coat=0.2)),
    'accent': ('paint.accent', WHITE, 0.55, 0.15, dict(two=True)),
    'seat': ('paint.seat', 0x43291F, 0.72, 0.0, dict(tex='leather', depth=0.55)),
    'fork': ('fork', 0xC58F1C, 0.3, 0.85, {}),
    'fork_low': ('fork.low', 0x1A1B1D, 0.5, 0.4, {}),
    'bar': ('bar', 0xB9BBBD, 0.34, 0.9, {}),
    'header': ('header', 0xA9A49A, 0.34, 0.95, {}),
    'exhaust': ('exhaust', 0x17181A, 0.55, 0.4, {}),
    'gun': ('gun', 0x5F6265, 0.5, 0.6, {}),
    'can': ('can', 0xAEABA4, 0.3, 0.95, {}),
}


def make(b):
    wheels(b)
    front(b)
    cockpit(b)
    guards(b)
    tank(b)
    seat(b)
    tail(b, (0, 0))
    P, A, p = TR(b, *E)
    chassis(b, G, (0, 0), 'gun')
    cooling(b, (0, 0), 118)
    rear(b)
    exhaust(b, p)
    controls(b)
    wiring(b)


def wheels(b):
    C, D = G.F, G.R
    b.part('front-tyre', C)(tyre(331, tyre_for(331, 104, 247), 120, 15).move(*C), 'tyre')
    w = b.part('front-wheel', C)
    w(rim(255, 34, 224, 18).move(*C), 'rim')
    w(spokes(C, 36, 225, 90, 14, 24), 'rim')
    w(lathe([(0, -44), (26, -44), (30, -40), (32, -24), (46, -16), (46, 16), (32, 26), (28, 44), (0, 44)], 'z', 44, C), 'rim')
    w(join([cyl(16, 34, 'z', (C[0], C[1], s * 60), 24) for s in (1, -1)]), 'dark')
    w(cyl(10, 220, 'z', C, 16), 'steel')
    w(valve(C, 232, 12, 300), 'rubber')
    d = b.part('front-disc', C)
    d(disc(C, -62, 160, 122, 28), 'disc')
    for m, k in carrier(C, -59, 124, 88, 6, 90, 10, mat='black'):
        d(m, k)
    d(tone_ring(C, 56, 56), 'dark')
    c = b.part('front-caliper')
    for m, k in radial_caliper(C, -62, -1, 164, 160):
        c(m, k)
    x, y = C[0], C[1]
    c(plate(rounded([(x - 142, y + 92), (x - 96, y + 104), (x - 60, y + 60), (x - 62, y + 26), (x - 128, y - 18), (x - 140, y + 10)], 10), 12, 2, z=-92), 'black')
    c(tube(spline([(x - 150, y + 96, -86), (x - 164, y + 190, -92), (G.leg(620) - 52, 620, -96), (G.leg(760) - 60, 760, -80), (G.leg(900) - 30, 900, -56)]), 4, 8), 'rubber')
    b.part('rear-tyre', D)(tyre(328, tyre_for(328, 142, 226), 120, 13).move(*D), 'tyre')
    w = b.part('rear-wheel', D)
    w(rim(230, 52, 196, 27).move(*D), 'rim')
    w(spokes(D, 50, 197, 90, 15, 32), 'rim')
    w(lathe([(0, -56), (50, -56), (56, -50), (56, -30), (52, -22), (52, 24), (60, 34), (66, 60), (62, 66), (0, 66)], 'z', 48, D), 'rim')
    w(valve(D, 206, 18, 60), 'rubber')
    d = b.part('rear-disc', D)
    d(disc(D, -72, 115, 84, 22), 'disc')
    for m, k in carrier(D, -70, 85, 62, 5, 50, 0, lobe=15):
        d(m, k)
    c = b.part('rear-caliper')
    for m, k in caliper(D, -72, -1, 40, 118, (46, 66, 28)):
        c(m, k)
    x, y = D[0], D[1]
    c(plate(rounded([(x + 26, y - 22), (x - 20, y - 18), (x - 16, y + 34), (x + 60, y + 104), (x + 104, y + 92), (x + 96, y + 44), (x + 40, y + 20)], 11), 8, 1.5, [circle(12, 20, (x, y))], z=-92), 'black')
    c(tube(spline([(x + 104, y + 84, -94), (x + 200, y + 110, -100), (x + 380, y + 130, -96), (x + 470, y + 90, -90)]), 4, 8), 'rubber')
    drive_side(b, G, 43)


def front(b):
    usd_fork(b, G, 548, 1000, 26.5, 21.5, 470)
    clamps(b, G, 788, 972, G.leg_z, 27, -34, (50, 28), 'alu')
    # black shields that run down from the clamp of the mudguard to the axle
    g = b.part('front-mudguard')
    for s in (1, -1):
        g(side(plate(rounded([(570, 664), (612, 672), (630, 660), (704, 452), (700, 420), (676, 424), (648, 470)], [10, 14, 16, 12, 12, 12, 12], 4), 5, 1.6, z=G.leg_z - 26), s), 'plastic')
        g(side(join([allen((604, 658, G.leg_z - 23), 'z', 6, 5), allen((664, 528, G.leg_z - 23), 'z', 6, 5)]), s), 'steel')
    reflectors(b, G, 652, 2, 27, 92, 22)
    h = (598, 897)
    round_lamp(b, h, 94, [(0, -118), (34, -116), (62, -100), (82, -72), (91, -40), (94, -10), (94, 0)],
               [(94, -12), (96.5, -10), (97.5, 4), (95, 14), (89, 17), (86, 12)], 'satin', 'black', 'ring', 20, 0, 87)
    p = b.part('headlamp')
    for s in (1, -1):  # the light alloy triangle that carries the lamp
        T = [(478, 946, s * 88), (572, 897, s * 101), (528, 822, s * 88)]
        p(bar([(T[0][0] - 18, T[0][1] + 6, s * 84), T[0], T[1]], [16, 15, 24], [9, 9, 9], 3), 'sump')
        p(bar([T[1], T[2], (T[2][0] - 14, T[2][1] - 16, s * 84)], [22, 14, 16], [9, 9, 9], 3), 'sump')
        p(cyl(15, 11, 'z', (572, 897, s * 101), 26), 'sump')
        p(allen((572, 897, s * 107), 'z', 8, 5, s), 'steel')
        blade_blinker(b, 'headlamp', (548, 792), s, 128, 1, 'black', 'lens', 62, 80)
    # stone guard over the glass
    k = b.part('lamp-guard')
    c = (h[0], h[1], 0)
    bulge = lambda y, z: 30 - 0.0016 * (y * y + z * z)
    k(torus(93, 3.2, 'x', (c[0] + 17, c[1], 0), 56, 8), 'black')
    for q in (-52, -26, 0, 26, 52):
        w = math.sqrt(93 ** 2 - q * q)
        L = np.linspace(-w, w, seg(12, 6))
        k(tube([(c[0] + bulge(q, v), c[1] + q, v) for v in L], 1.8, 6), 'black')
        k(tube([(c[0] + bulge(v, q), c[1] + v, q) for v in L], 1.8, 6), 'black')
    for a in (45, 135, 225, 315):
        a = math.radians(a)
        k(rod((c[0] - 6, c[1] + math.sin(a) * 95, math.cos(a) * 95), (c[0] + 17, c[1] + math.sin(a) * 94, math.cos(a) * 94), 4.5, n=8), 'black')


def cockpit(b):
    B = Bar([(362, 1062, 0), (362, 1062, 66), (300, 1112, 176), (278, 1130, 236), (214, 1137, 422)], [44, 60, 60], 14)
    # tapered: thick at the clamp, normal at the grips
    h = b.part('handlebar')
    L = (B.R * [1, 1, -1])[::-1]
    Pth = np.vstack([L[:-1], B.R])
    r = [11.1 + 2.9 * float(np.clip((190 - abs(p[2])) / 110, 0, 1)) for p in Pth]
    h(tube(Pth, r, 18), 'bar')
    h(rod((300, 1118, -168), (300, 1118, 168), 6.5, n=14), 'bar')
    for s in (1, -1):
        h(bar([(G.leg(980) - 26, 986, s * 40), (366, 1036, s * 40)], [46, 40], [34, 32], 8), 'bar')
        h(box(50, 24, 34, (0, 0, 0), 6, 3).rot('z', 26).move(357, 1074, s * 40), 'bar')
        h(join([allen((338, 1080, s * 40), 'y', 6, 6), allen((374, 1090, s * 40), 'y', 6, 6)]), 'steel')
    grips(b, B, 122, r=16.6)
    levers(b, B, 122, 'black', 'square')
    mirrors(b, B, (252, 1304, 388), 58, -78, 'black', 'black', 122, (20, -30, -22), rise=60)
    g = b.part('handguards')
    for s in (1, -1):
        o = [(222, 1150), (300, 1170), (376, 1182), (420, 1144), (420, 1078), (390, 1064), (304, 1088), (240, 1106)]
        n = seg(22, 9)
        top = spline([(226, 1152, 446), (300, 1170, 440), (380, 1181, 404), (418, 1150, 330), (420, 1132, 268)], n)
        bot = spline([(232, 1110, 446), (300, 1090, 438), (384, 1066, 400), (420, 1074, 326), (424, 1090, 268)], n)
        rows = [[top[i] * (1 - v) + bot[i] * v + np.array([10, 0, 8]) * math.sin(v * PI) for v in np.linspace(0, 1, seg(9, 5))] for i in range(n)]
        m = solidify(rows, 3, False)
        g(side(m, s), 'plastic')
        g(side(bar([(216, 1137, 430), (232, 1136, 446), (276, 1132, 444)], [22, 24, 20], [10, 8, 6], 3), s), 'black')
        g(side(bar([(300, 1112, 214), (350, 1112, 240), (408, 1112, 290)], [20, 20, 18], [10, 8, 6], 3), s), 'black')
    # one round clock with a screen beside it, in one housing
    c = (492, 1052)
    dial_pod(b, c, 41, 50, 60, 'black', 'black', 0)
    i = b.part('dials')
    T = lambda m: m.rot('z', 41).move(*c, 0)
    i(T(box(70, 34, 60, (0, -10, 60), 9, 4)), 'black')
    i(T(box(54, 3, 44, (0, 7.6, 62), 1.4, 2)), 'glossblack')
    i(T(box(60, 30, 84, (8, -40, 10), 9, 3)), 'plastic')
    i(bar([(G.leg(985) + 10, 984, 10), (468, 1008, 12)], [90, 80], [12, 12], 4), 'black')


def guards(b):
    g = b.part('front-mudguard')
    g(guard([(812, 652), (780, 668), (740, 682), (690, 686), (640, 684), (590, 672), (530, 645), (478, 606), (426, 549), (384, 468), (362, 398), (354, 341)],
            [34, 58, 66, 68, 68, 68, 68, 67, 66, 62, 56, 48], [8, 24, 32, 34, 34, 34, 34, 34, 34, 32, 28, 20], 2.4, 2.8), 'guard')
    for s in (1, -1):
        g(bar(spline([(596, 660, s * 72), (610, 640, s * 80), (640, 600, s * 84)], seg(6, 3)), 26, 6, 2), 'black')
        g(bar([(392, 470, s * 60), (430, 456, s * 74), (560, 420, s * 86), (660, 396, s * 90)], [30, 22, 18, 18], [5, 5, 5, 6], 2), 'black')
    # inner guard behind the engine, over the front of the rear tyre
    r = b.part('rear-mudguard')
    r(guard([(-600, 662), (-552, 644), (-480, 598), (-420, 540), (-388, 470)], [66, 76, 80, 80, 76], [12, 34, 44, 40, 30], 3, 3.2), 'plastic')
    # the skin under the seat
    r(guard([(-980, 800), (-900, 820), (-800, 838), (-700, 836), (-600, 806), (-500, 750), (-424, 684)], [26, 34, 60, 86, 92, 94, 94], [10, 16, 26, 34, 40, 40, 34], 3, 3.4), 'plastic')


TANK = [
    (-150, 842, 50, 10, 24, 2.2, 2.4), (-146, 842, 78, 26, 38, 2.1, 2.7), (-134, 842, 96, 46, 40, 2.05, 3), (-108, 842, 112, 70, 44, 2, 3.2),
    (-60, 844, 128, 101, 52, 2, 3.5), (0, 846, 143, 122, 68, 1.98, 3.8), (60, 848, 155, 132, 86, 1.98, 4), (120, 849, 162, 136, 101, 2, 4),
    (170, 849, 163, 136, 112, 2, 3.8), (215, 848, 159, 128, 116, 2.05, 3.5), (260, 847, 149, 112, 110, 2.1, 3.2), (300, 846, 133, 94, 96, 2.1, 3),
    (332, 845, 112, 72, 78, 2.1, 2.8), (354, 845, 88, 48, 56, 2.1, 2.6), (367, 845, 58, 26, 32, 2.1, 2.3), (373, 845, 24, 9, 11, 2, 2),
]
PAD = [(-100, 842), (-92, 856), (-58, 872), (-8, 886), (40, 893), (82, 894), (100, 884), (98, 852), (82, 826), (42, 812), (0, 815), (-50, 824), (-90, 832)]


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(TANK)
    t(K.mesh(60, 66, ends=0.7), 'paint')
    F = K.f(np.linspace(0.03, 0.9, seg(60, 22)) * K.L)
    row = np.array([Loft.ring(s, np.array([math.radians(132)]))[0] + [0, -2, 0] for s in F])
    P = np.vstack([row, (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-5, -2), (5, -2), (5, 2), (-5, 2)], (0, 0, 1)), 'paint')
    # the light band that leans over the tank, both sides in one piece
    lean = lambda x0: (lambda y: x0 + (y - 848) * 0.83)
    t(patch(K, lean(160), lean(238), -131, 131, 64, 7, 0.7), 'accent')
    # the front seam: a rolled edge that follows the nose
    ring = K.at_x(346)
    t(tube([Loft.ring(ring, np.array([a]), 1.5)[0] for a in np.linspace(0, TAU, seg(56, 22), endpoint=False)], 4, 8, closed=True), 'paint')
    pad(t, K, PAD, (6, 852))
    c = b.part('fuel-cap')
    y = K.top(208, 0)[1]
    T = lambda m: m.rot('z', -10).move(208, y - 5, 0)
    c(T(lathe([(0, 0), (44, 0), (46, 3), (45, 8), (40, 11), (34, 12.5), (0, 13)], 'y', 52)), 'polish')
    c(T(box(34, 5, 13, (4, 13.5, 0), 2.4, 3)), 'alu')
    c(T(ring_copies(allen((39, 10.5, 0), 'y', 3, 3), 6, axis='y')), 'steel')


SEAT = [
    (-126, 812, 70, 24, 30, 2.6, 2.6), (-132, 812, 92, 36, 40, 2.8, 3), (-160, 808, 106, 42, 44, 2.7, 3.2), (-220, 804, 122, 46, 42, 2.6, 3.2),
    (-300, 802, 134, 46, 44, 2.6, 3), (-380, 804, 138, 48, 44, 2.6, 3), (-440, 816, 134, 50, 46, 2.6, 3), (-490, 838, 126, 54, 46, 2.6, 3),
    (-525, 858, 118, 58, 40, 2.6, 2.8), (-540, 868, 108, 48, 30, 2.6, 2.6), (-548, 876, 80, 28, 20, 2.3, 2.3),
]
PILLION = [
    (-540, 888, 84, 28, 24, 2.8, 2.8), (-546, 890, 106, 36, 32, 3, 3.2), (-570, 898, 113, 40, 36, 3.2, 3.4), (-640, 910, 114, 40, 34, 3.4, 3.4),
    (-710, 920, 108, 40, 32, 3.4, 3.4), (-764, 928, 98, 36, 28, 3.2, 3.2), (-792, 934, 84, 26, 22, 2.8, 2.8), (-804, 938, 56, 14, 14, 2.3, 2.3),
]


def seat(b):
    s = b.part('seat')
    K, m = ribbed(SEAT)
    s(m, 'seat')
    for k in (1, -1):
        row = [Loft.ring(K.at_x(x), np.array([math.radians(50)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-150, -520, seg(34, 12))]
        s(tube(row, 1.1, 5), 'stitch')
    p = b.part('pillion-seat')
    Q_, m = ribbed(PILLION, 48, 44)
    p(m, 'seat')
    for k in (1, -1):
        row = [Loft.ring(Q_.at_x(x), np.array([math.radians(48)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-556, -786, seg(26, 10))]
        p(tube(row, 1.1, 5), 'stitch')


def rear(b):
    rear_arm(b, G, (-200, 440))
    monoshock(b, (-318, 664, -8), (-372, 448, -8))
    h = b.part('shocks')
    h(rod((-398, 604, 62), (-396, 536, 62), 26, n=26), 'black')
    h(rod((-390, 640, 50), (-330, 656, 20), 7, n=10), 'rubber')
    chain_guard(b, [(-300, 520), (-420, 490), (-560, 444), (-690, 430), (-690, 414), (-560, 424), (-420, 470), (-300, 500)], 116, 26)
    saree(b, [(-560, 640), (-900, 610), (-960, 540), (-900, 470), (-600, 470), (-540, 560)],
          [[(-600, 616), (-730, 604), (-730, 566), (-590, 570)], [(-760, 602), (-884, 590), (-916, 552), (-760, 562)], [(-600, 544), (-880, 532), (-866, 496), (-620, 494)]],
          [([(-600, 838, -108), (-606, 760, -168), (-600, 640, -190), (-560, 470, -190), (-470, 440, -186), (-420, 430, -140), (-400, 430, -112)], 6, 40)], -190)


def exhaust(b, p):
    q = (p[0] + 8, p[1] - 6, 18)
    port(b, q, 18)
    h = b.part('exhaust-header')
    h(tube(spline([(q[0] + 24, q[1] - 4, 18), (222, 592, 30), (258, 574, 66), (281, 536, 116), (283, 492, 136), (266, 438, 138), (238, 374, 134), (206, 316, 126), (168, 278, 118), (120, 256, 114), (40, 250, 114), (-100, 255, 114)], seg(74, 24)), 22, 24), 'header')
    h(cyl(9, 12, 'z', (242, 380, 158), 16), 'header')
    # the broad shield under the engine, with its slots
    A = spline([(136, 252, 114), (40, 248, 114), (-80, 252, 114), (-176, 258, 116)], seg(16, 7))
    k = np.linspace(0, 1, len(A))
    th = np.radians(np.linspace(-40, 150, seg(16, 8)))
    H = np.interp(k, (0, 0.12, 0.8, 1), (26, 36, 37, 30))
    s = b.part('silencer')
    s(solidify([[a + np.array([0, r * math.cos(t), 36 * math.sin(t)]) for t in th] for a, r in zip(A, H)], 2.4, True), 'header')
    for i, x in enumerate((-36, 0, 36)):
        s(box(8, 30, 3, (0, 0, 0), 1.4, 2).rot('z', -38).move(x, 262, 150), 'void')
    s(allen((98, 248, 150), 'z', 7, 4), 'steel')
    s(tube(spline([(-150, 257, 115), (-230, 266, 118), (-300, 282, 128), (-356, 310, 144), (-404, 342, 160)], seg(22, 9)), [24, 24, 25, 27, 30], 26), 'header')
    a, e, fl = (-388, 330, 158), (-664, 536, 196), (1.0, 0.8)
    m, hole, d, L, R = muffler(a, e, [(0, 30), (0.03, 46), (0.1, 58), (0.22, 64), (0.6, 65), (0.94, 65), (0.98, 62), (1, 56)], 44, fl, ((0.8, 1), (0.6, 0), (0.45, -4)))
    s(m, 'exhaust')
    sk = muffler_skin(a, e, R, fl)
    # brushed end cap with two outlets, one above the other
    n = (sk(0.98, 0) - sk(0.98, 180)) / np.linalg.norm(sk(0.98, 0) - sk(0.98, 180))
    M_, _, _, _, _ = muffler(np.array(a) + d * L * 0.94, np.array(e) + d * 14, [(0, 66.5), (0.5, 66), (0.8, 60), (1, 50)], 44, fl, ((0.7, 1), (0.4, 0)))
    s(M_, 'can')
    for k_, ln in ((28, 58), (-28, 30)):
        c = np.array(e) + d * 4 + n * k_
        s(turn_to(lathe([(22, 0), (30, 0), (30, ln - 3), (28, ln), (25, ln), (24, ln - 3), (23, 10)], 'z', 34), d, c), 'can')
        s(turn_to(lathe([(24, ln - 40), (0, ln - 40)], 'z', 24), d, c), 'void')
    # slotted shield on the outer side
    ks, ts = np.linspace(0.1, 0.72, seg(20, 8)), np.linspace(28, 98, seg(10, 5))
    s(solidify([[sk(k, t + 10 * (1 - (k - 0.1) / 0.62), 7) for t in ts] for k in ks], 2, False), 'sump')
    for k in np.linspace(0.18, 0.64, 5):
        for t0, t1 in ((42, 58), (68, 84)):
            c0, c1 = sk(k, t0 + 5, 8.6), sk(k + 0.05, t1 + 5, 8.6)
            s(rod(c0, c1, 4, n=8), 'void')
    s(join([rod(sk(k, 62, -4), sk(k, 62, 9.5), 7, n=12) for k in (0.14, 0.68)]), 'steel')
    s(bar([(-470, 470, 150), (-440, 500, 132), (-410, 520, 118)], [26, 24, 22], [8, 8, 8], 3), 'black')
    g = b.part('sump-guard')
    P = [(168, 372), (150, 330), (110, 286), (40, 268), (-60, 266), (-130, 274)]
    g(solidify([[(x, y, z) for z in np.linspace(-84, 84, seg(8, 5))] for x, y in spline(P, seg(16, 7))], 4, True), 'black')


def controls(b):
    pegs(b, (-216, 330), 158, 86)
    f = b.part('footpegs')
    for s in (1, -1):
        f(plate(rounded([(-262, 402), (-196, 404), (-190, 330), (-206, 312), (-236, 314)], 12), 10, 2.4, z=s * 134), 'black')
        # pillion pegs, folded up
        f(rod((-336, 512, s * 134), (-336, 512, s * 158), 10, n=14), 'black')
        f(side(bar([(-336, 508, 160), (-352, 548, 164), (-366, 588, 166)], [26, 27, 24], [18, 19, 16], 6), s), 'rubber')
    toe_lever(b, [(-206, 340, 146), (-190, 306, 154), (-150, 292, 160), (-112, 300, 164)], 'pad', part='brake-pedal')
    p = b.part('brake-pedal')
    p(cyl(13, 18, 'z', (-206, 340, 148), 20), 'steel')
    p(rod((-240, 352, 146), (-250, 392, 146), 9, n=12), 'black')
    toe_lever(b, [(-206, 316, -146), (-190, 292, -152), (-130, 284, -158), (-58, 286, -162)], 'peg', part='gear-lever', mat='alu')
    g = b.part('gear-lever')
    g(rod((-196, 322, -148), (-150, 352, -140), 4.5, n=8), 'steel')
    g(rod((-150, 352, -140), (-138, 330, -138), 7, n=10), 'black')
    stand(b, (-170, 286), (-330, 236), (-96, -170))


def wiring(b):
    w = b.part('cables')
    c = lambda P, r=4: w(tube(spline(P, step=16), r, 6), 'wire')
    c([(292, 1122, 226), (380, 1112, 170), (452, 1060, 100), (440, 980, 60), (380, 900, 48), (320, 840, 40)])
    c([(292, 1122, -226), (400, 1096, -160), (470, 1010, -96), (450, 900, -66), (380, 800, -60), (320, 760, -60)])
    c([(296, 1124, 212), (420, 1100, 120), (500, 1000, 90), (506, 860, 70), (470, 780, 60), (380, 760, 60)], 3.4)
    c([(-20, 742, 60), (60, 766, 48), (160, 760, 30)], 5)
