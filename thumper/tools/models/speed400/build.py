"""Triumph Speed 400, India, 349 cc, Racing Yellow. Shape measured from the maker's 36-frame turntable, scaled by the published
wheelbase, then lifted 13 mm for the taller tyres of the Indian bike. Engine, frame and tail are the Scrambler's, moved. Millimetres."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np
from common import *  # noqa
from triumph import TR, chassis, cooling, drive_side, monoshock, pad, port, rear_arm, ribbed, spokes, tail

G = Rig(1386, 304, 321, 24.6, 101, -8)
O = (8, -34)  # from the Scrambler's frame to this one
E = (58 + O[0], 399 + O[1])
UP = 13
WHITE = 0xD9D7D0
DETAIL = (0.94, 1, 1)
SURF = {
    'paint': ('paint.tank', 0xE0A011, 0.3, 0.1, dict(coat=1)),
    'panel': ('paint.panel', 0xB9BBBB, 0.4, 0.4, dict(coat=0.6)),
    'guard': ('paint.guard', 0xB9BBBB, 0.4, 0.4, dict(coat=0.6)),
    'accent': ('paint.accent', WHITE, 0.32, 0.1, dict(two=True)),
    'fork': ('fork', 0xC58F1C, 0.3, 0.85, {}),
    'fork_low': ('fork.low', 0x1A1B1D, 0.5, 0.4, {}),
    'bar': ('bar', 0x1B1C1E, 0.42, 0.4, {}),
    'header': ('header', 0xA9A49A, 0.34, 0.95, {}),
    'exhaust': ('exhaust', 0xA19D95, 0.36, 0.92, {}),
    'can': ('can', 0x8E8B85, 0.3, 0.95, {}),
    'gun': ('gun', 0x5F6265, 0.5, 0.6, {}),
}


def make(b):
    wheels(b)
    front(b)
    cockpit(b)
    guards(b)
    tank(b)
    seat(b)
    tail(b, (-11, -70 + UP))
    P, A, p = TR(b, *E)
    chassis(b, G, O, 'gun', [(-291, 547), (-370, 640), (-466, 742), (-563, 808), (-648, 824), (-788, 850)])
    cooling(b, O, 118)
    rear(b)
    exhaust(b, p)
    controls(b)
    wiring(b)


def wheels(b):
    C, D = G.F, G.R
    b.part('front-tyre', C)(tyre(304, tyre_for(304, 112, 222), 120, 24).move(*C), 'tyre')
    w = b.part('front-wheel', C)
    w(rim(230, 40, 198, 20).move(*C), 'rim')
    w(spokes(C, 36, 199, 90, 14, 24), 'rim')
    w(lathe([(0, -44), (26, -44), (30, -40), (32, -24), (46, -16), (46, 16), (32, 26), (28, 44), (0, 44)], 'z', 44, C), 'rim')
    w(join([cyl(16, 34, 'z', (C[0], C[1], s * 60), 24) for s in (1, -1)]), 'dark')
    w(cyl(10, 220, 'z', C, 16), 'steel')
    w(valve(C, 206, 12, 300), 'rubber')
    d = b.part('front-disc', C)
    d(disc(C, -62, 150, 112, 26), 'disc')
    for m, k in carrier(C, -59, 114, 84, 6, 86, 10, mat='black'):
        d(m, k)
    d(tone_ring(C, 56, 56), 'dark')
    c = b.part('front-caliper')
    for m, k in radial_caliper(C, -62, -1, 162, 150):
        c(m, k)
    x, y = C[0], C[1]
    c(plate(rounded([(x - 132, y + 92), (x - 90, y + 104), (x - 54, y + 60), (x - 60, y + 26), (x - 118, y - 14), (x - 130, y + 10)], 10), 12, 2, z=-92), 'black')
    c(tube(spline([(x - 140, y + 96, -86), (x - 156, y + 190, -92), (G.leg(590) - 52, 590, -96), (G.leg(730) - 60, 730, -80), (G.leg(870) - 30, 870, -56)]), 4, 8), 'rubber')
    b.part('rear-tyre', D)(tyre(321, tyre_for(321, 152, 226), 120, 21).move(*D), 'tyre')
    w = b.part('rear-wheel', D)
    w(rim(230, 56, 196, 28).move(*D), 'rim')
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
    c(tube(spline([(x + 104, y + 84, -94), (x + 200, y + 100, -100), (x + 380, y + 108, -96), (x + 470, y + 64, -90)]), 4, 8), 'rubber')
    drive_side(b, G, 43)


def front(b):
    usd_fork(b, G, 528, 966, 26.5, 21.5, 430)
    clamps(b, G, 751, 954, G.leg_z, 27, -34, (50, 28), 'steel')
    g = b.part('front-mudguard')
    for s in (1, -1):  # the arm that holds the mudguard and guards the fork leg
        g(side(plate(rounded([(604, 596), (668, 600), (700, 618), (716, 612), (708, 592), (686, 572), (720, 462), (742, 400), (730, 384), (706, 396), (660, 500), (640, 560)], [10, 20, 12, 10, 12, 18, 20, 14, 12, 16, 20, 16], 4), 5, 1.6, z=G.leg_z - 26), s), 'plastic')
        g(side(join([allen((q[0], q[1], G.leg_z - 23), 'z', 6, 5) for q in ((700, 606), (694, 502), (728, 408))]), s), 'steel')
    reflectors(b, G, 628, 2, 27, 92, 22)
    h = (584, 868)
    round_lamp(b, h, 94, [(0, -112), (34, -110), (62, -94), (82, -66), (90, -36), (93, -14), (93, 0)],
               [(93, -20), (96, -18), (97.5, 0), (96, 9), (90, 13), (86, 8)], 'black', 'satin', 'ring', 12, 0, 87)
    p = b.part('headlamp')
    for s in (1, -1):
        T = [(452, 918, s * 88), (552, 868, s * 100), (512, 828, s * 88)]
        p(bar([(T[0][0] - 18, T[0][1] + 6, s * 84), T[0], T[1]], [18, 18, 26], [9, 9, 9], 3), 'sump')
        p(bar([T[1], T[2], (T[2][0] - 16, T[2][1] - 8, s * 84)], [24, 18, 18], [9, 9, 9], 3), 'sump')
        p(bar([T[0], T[2]], [13, 13], [8, 8], 3), 'sump')
        for q in T:
            p(cyl(13, 11, 'z', (q[0], q[1], q[2]), 24), 'sump')
            p(allen((q[0], q[1], q[2] + s * 6), 'z', 6, 4, s), 'steel')
        blade_blinker(b, 'headlamp', (538, 752), s, 128, 1, 'black', 'lens', 62, 80)


def cockpit(b):
    B = Bar([(360, 1000, 0), (360, 1000, 70), (310, 1032, 170), (276, 1052, 232), (214, 1064, 398)], [44, 60, 60], 14)
    h = b.part('handlebar')
    L = (B.R * [1, 1, -1])[::-1]
    Pth = np.vstack([L[:-1], B.R])
    h(tube(Pth, [11.1 + 2.9 * float(np.clip((190 - abs(p[2])) / 110, 0, 1)) for p in Pth], 18), 'bar')
    for s in (1, -1):
        h(bar([(G.leg(960) - 26, 962, s * 40), (362, 982, s * 40)], [46, 40], [34, 32], 8), 'black')
        h(box(50, 22, 34, (0, 0, 0), 6, 3).rot('z', 26).move(355, 1012, s * 40), 'black')
        h(join([allen((337, 1018, s * 40), 'y', 6, 6), allen((373, 1027, s * 40), 'y', 6, 6)]), 'steel')
    grips(b, B, 122, r=16.6)
    levers(b, B, 122, 'black', 'square')
    # mirrors stand on the ends of the bar
    m_ = b.part('mirrors')
    e = B.along(B.LN + 16)
    for s in (1, -1):
        m_(side(rod(e - B.d * 22, e + B.d * 6, 15, 15, 24), s), 'black')
        m_(side(tube(round_path([e + [6, 4, -4], e + [46, 34, -2], e + [54, 92, -8], e + [46, 146, -14]], [26, 40]), [7, 6, 5.5, 6], 12), s), 'black')
        c = np.array([236, 1216, e[2] - 14])
        for m, mat in (
            (lathe([(0, 26), (20, 25), (38, 20), (52, 10), (57, 0), (57, -4), (55, -6)], 'x', 48), 'black'),
            (lathe([(55, -5), (0, -5.6)], 'x', 48), 'mirror'),
            (lathe([(0, 31), (13, 30), (16, 26), (16, 20)], 'x', 28), 'alu'),
        ):
            m_(side(clean(m).rot('y', 8).rot('z', -8).move(*c), s), mat)
        m_(side(rod(e + [46, 146, -14], c + [22, 6, 0], 6.5, 6, 12), s), 'black')
    c = (482, 1021)
    dial_pod(b, c, 40, 50, 60, 'black', 'black', 0)
    i = b.part('dials')
    T = lambda m: m.rot('z', 40).move(*c, 0)
    i(T(box(70, 34, 60, (0, -10, 60), 9, 4)), 'black')
    i(T(box(54, 3, 44, (0, 7.6, 62), 1.4, 2)), 'glossblack')
    i(T(box(60, 30, 84, (8, -40, 10), 9, 3)), 'plastic')
    i(bar([(G.leg(960) + 10, 960, 10), (456, 978, 12)], [90, 80], [12, 12], 4), 'black')


def guards(b):
    g = b.part('front-mudguard')
    g(guard([(806, 596), (770, 612), (724, 621), (690, 622), (640, 618), (584, 600), (530, 570), (484, 532), (444, 484), (412, 432)],
            [30, 58, 68, 70, 70, 70, 70, 69, 66, 52], [8, 24, 32, 34, 34, 34, 34, 34, 32, 22], 2.4, 2.8), 'guard')
    for s in (1, -1):
        g(bar(spline([(690, 604, s * 74), (700, 598, s * 79)], seg(4, 2)), 24, 6, 2), 'black')
    r = b.part('rear-mudguard')
    r(guard([(-560, 634), (-510, 606), (-440, 556), (-394, 500), (-366, 436)], [66, 78, 82, 82, 78], [12, 34, 44, 40, 30], 3, 3.2), 'plastic')
    r(guard([(-990, 743), (-912, 763), (-812, 782), (-712, 780), (-610, 756), (-506, 706), (-428, 646)], [26, 34, 60, 86, 92, 94, 94], [10, 16, 26, 34, 40, 40, 34], 3, 3.4), 'plastic')


TANK = [(x, y + UP, *r) for x, y, *r in [
    (-142, 802, 50, 10, 24, 2.2, 2.4), (-138, 802, 78, 26, 36, 2.1, 2.7), (-126, 803, 96, 40, 40, 2.05, 3), (-100, 804, 112, 60, 50, 2, 3.2),
    (-60, 805, 128, 86, 58, 2, 3.5), (0, 806, 143, 115, 72, 1.98, 3.8), (60, 807, 155, 133, 88, 1.98, 4), (120, 808, 163, 139, 108, 2, 4),
    (170, 808, 165, 137, 118, 2, 3.8), (215, 807, 162, 129, 120, 2.05, 3.5), (260, 806, 152, 116, 114, 2.1, 3.2), (300, 805, 136, 99, 98, 2.1, 3),
    (335, 805, 114, 77, 78, 2.1, 2.8), (358, 805, 88, 52, 56, 2.1, 2.6), (371, 805, 58, 28, 32, 2.1, 2.3), (377, 805, 24, 10, 11, 2, 2),
]]
PAD = [(-132, 786), (-130, 812), (-100, 846), (-54, 878), (-4, 896), (30, 904), (44, 900), (6, 868), (-50, 822), (-98, 786), (-112, 777)]


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(TANK)
    t(K.mesh(60, 66, ends=0.7), 'paint')
    F = K.f(np.linspace(0.03, 0.9, seg(60, 22)) * K.L)
    row = np.array([Loft.ring(s, np.array([math.radians(132)]))[0] + [0, -2, 0] for s in F])
    P = np.vstack([row, (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-5, -2), (5, -2), (5, 2), (-5, 2)], (0, 0, 1)), 'paint')
    # everything behind a slanting line is white
    y0 = 845 + UP
    t(patch(K, lambda y: -139, lambda y: max(-134, 46 + (y - y0) * 1.23), -131, 131, 70, 16, 0.7), 'accent')
    ring = K.at_x(350)
    t(tube([Loft.ring(ring, np.array([a]), 1.2)[0] for a in np.linspace(0, TAU, seg(56, 22), endpoint=False)], 3.4, 8, closed=True), 'paint')
    pad(t, K, [(x, y + UP) for x, y in PAD], (-56, 840 + UP), 'rubber', 4.6)
    c = b.part('fuel-cap')
    y = K.top(206, 0)[1]
    T = lambda m: m.rot('z', -10).move(206, y - 5, 0)
    c(T(lathe([(0, 0), (44, 0), (46, 3), (45, 8), (40, 11), (34, 12.5), (0, 13)], 'y', 52)), 'polish')
    c(T(box(34, 5, 13, (4, 13.5, 0), 2.4, 3)), 'alu')
    c(T(ring_copies(allen((39, 10.5, 0), 'y', 3, 3), 6, axis='y')), 'steel')


SEAT = [(x, y + UP, *r) for x, y, *r in [
    (-138, 780, 70, 24, 36, 2.6, 2.6), (-144, 780, 92, 33, 42, 2.8, 3), (-172, 776, 106, 38, 44, 2.7, 3.2), (-230, 770, 122, 43, 40, 2.6, 3.2),
    (-310, 766, 134, 44, 38, 2.6, 3), (-390, 768, 138, 45, 36, 2.6, 3), (-450, 780, 134, 46, 38, 2.6, 3), (-500, 800, 126, 46, 36, 2.6, 3),
    (-535, 818, 118, 48, 34, 2.6, 2.8), (-552, 828, 108, 40, 26, 2.6, 2.6), (-560, 836, 80, 24, 18, 2.3, 2.3),
]]
PILLION = [(x, y + UP, *r) for x, y, *r in [
    (-546, 838, 84, 30, 26, 2.8, 2.8), (-552, 838, 106, 37, 38, 3, 3.2), (-576, 842, 113, 38, 42, 3.2, 3.4), (-650, 850, 114, 38, 38, 3.4, 3.4),
    (-720, 858, 108, 37, 34, 3.4, 3.4), (-776, 864, 98, 34, 28, 3.2, 3.2), (-802, 868, 84, 25, 22, 2.8, 2.8), (-814, 872, 56, 13, 14, 2.3, 2.3),
]]


def seat(b):
    s = b.part('seat')
    K, m = ribbed(SEAT)
    s(m, 'seat')
    p = b.part('pillion-seat')
    Q_, n = ribbed(PILLION, 48, 44)
    p(n, 'seat')
    for k in (1, -1):
        s(tube([Loft.ring(K.at_x(x), np.array([math.radians(50)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-162, -532, seg(34, 12))], 1.1, 5), 'stitch')
        p(tube([Loft.ring(Q_.at_x(x), np.array([math.radians(48)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-560, -796, seg(26, 10))], 1.1, 5), 'stitch')


def rear(b):
    ox, oy = O
    rear_arm(b, G, (-200 + ox, 440 + oy))
    monoshock(b, (-318 + ox, 664 + oy, -8), (-372 + ox, 448 + oy, -8))
    h = b.part('shocks')
    h(rod((-398 + ox, 604 + oy, 62), (-396 + ox, 536 + oy, 62), 26, n=26), 'black')
    h(rod((-390 + ox, 640 + oy, 50), (-330 + ox, 656 + oy, 20), 7, n=10), 'rubber')
    chain_guard(b, [(-292, 484), (-412, 462), (-552, 432), (-682, 422), (-682, 406), (-552, 412), (-412, 442), (-292, 464)], 116, 26)
    saree(b, [(-560, 606), (-900, 576), (-960, 506), (-900, 436), (-600, 436), (-540, 526)],
          [[(-600, 582), (-730, 570), (-730, 532), (-590, 536)], [(-760, 568), (-884, 556), (-916, 518), (-760, 528)], [(-600, 510), (-880, 498), (-866, 462), (-620, 460)]],
          [([(-600, 800, -108), (-606, 726, -168), (-600, 606, -190), (-560, 436, -190), (-470, 406, -186), (-420, 396, -140), (-400, 396, -112)], 6, 40)], -190)


def exhaust(b, p):
    q = (p[0] + 8, p[1] - 6, 18)
    port(b, q, 18)
    h = b.part('exhaust-header')
    h(tube(spline([(q[0] + 24, q[1] - 4, 18), (238, 562, 34), (274, 544, 70), (296, 508, 116), (299, 464, 136), (285, 404, 138), (260, 336, 134), (228, 272, 126), (188, 230, 118), (120, 212, 114), (40, 210, 114), (-100, 212, 114)], seg(74, 24)), 22, 24), 'header')
    s = b.part('silencer')
    A = spline([(176, 218, 114), (100, 209, 114), (-60, 208, 114), (-220, 216, 116), (-330, 236, 124)], seg(20, 8))
    k = np.linspace(0, 1, len(A))
    th = np.radians(np.linspace(-24, 156, seg(16, 8)))
    H = np.interp(k, (0, 0.1, 0.8, 1), (24, 32, 32, 26))
    s(solidify([[a + np.array([0, r * math.cos(t), 35 * math.sin(t)]) for t in th] for a, r in zip(A, H)], 2.4, True), 'header')
    s(join([allen((x, 208, 149), 'z', 7, 4) for x in (124, -44)]), 'steel')
    s(tube(spline([(-190, 214, 115), (-280, 226, 118), (-340, 246, 128), (-384, 268, 142), (-420, 290, 152)], seg(22, 9)), [24, 24, 25, 27, 30], 26), 'header')
    a, e, fl = (-392, 280, 152), (-742, 496, 196), (1.0, 0.66)
    m, hole, d, L, R = muffler(a, e, [(0, 34), (0.02, 44), (0.06, 50), (0.3, 56), (0.6, 62), (0.9, 66), (0.965, 66), (1, 58)], 44, fl, ((0.92, 3), (0.8, 4), (0.5, 4)))
    s(m, 'exhaust')
    sk = muffler_skin(a, e, R, fl)
    n = (sk(0.98, 0) - sk(0.98, 180)) / np.linalg.norm(sk(0.98, 0) - sk(0.98, 180))
    c = np.array(e) + d * 3 + n * 14
    s(turn_to(lathe([(18, 0), (27, 0), (27, 16), (25, 19), (22, 19), (21, 16), (20, 6)], 'z', 32), d, c), 'can')
    s(turn_to(lathe([(21, -26), (0, -26)], 'z', 24), d, c), 'void')
    ks, ts = np.linspace(0.44, 0.78, seg(16, 7)), np.linspace(4, 58, seg(8, 5))
    s(solidify([[sk(k, t, 6) for t in ts] for k in ks], 2, False), 'sump')
    for k in np.linspace(0.5, 0.68, 3):
        s(rod(sk(k, 16, 7.6), sk(k + 0.05, 44, 7.6), 4.5, n=8), 'void')
    s(join([rod(sk(k, 30, -4), sk(k, 30, 8.5), 7, n=12) for k in (0.46, 0.76)]), 'steel')
    s(bar([(-470, 430, 150), (-440, 456, 132), (-410, 480, 118)], [26, 24, 22], [8, 8, 8], 3), 'black')


def controls(b):
    ox, oy = O
    P = lambda *q: (q[0] + ox, q[1] + oy, *q[2:])
    pegs(b, P(-216, 330), 158, 86)
    f = b.part('footpegs')
    for s in (1, -1):
        f(plate(rounded([P(-262, 402), P(-196, 404), P(-190, 330), P(-206, 312), P(-236, 314)], 12), 10, 2.4, z=s * 134), 'black')
        f(rod(P(-336, 512, s * 134), P(-336, 512, s * 158), 10, n=14), 'black')
        f(side(bar([P(-336, 508, 160), P(-352, 548, 164), P(-366, 588, 166)], [26, 27, 24], [18, 19, 16], 6), s), 'rubber')
    toe_lever(b, [P(-206, 340, 146), P(-184, 292, 154), P(-130, 276, 160), P(-60, 276, 164)], 'pad', part='brake-pedal', mat='alu')
    p = b.part('brake-pedal')
    p(cyl(13, 18, 'z', P(-206, 340, 148), 20), 'steel')
    p(rod(P(-240, 352, 146), P(-250, 392, 146), 9, n=12), 'black')
    toe_lever(b, [P(-206, 316, -146), P(-190, 292, -152), P(-130, 284, -158), P(-58, 286, -162)], 'peg', part='gear-lever', mat='alu')
    g = b.part('gear-lever')
    g(rod(P(-196, 322, -148), P(-150, 352, -140), 4.5, n=8), 'steel')
    g(rod(P(-150, 352, -140), P(-138, 330, -138), 7, n=10), 'black')
    stand(b, P(-170, 286), (-330, 208), (-96, -170))


def wiring(b):
    w = b.part('cables')
    c = lambda P, r=4: w(tube(spline(P, step=16), r, 6), 'wire')
    c([(292, 1044, 226), (370, 1044, 170), (440, 1020, 100), (430, 944, 60), (376, 866, 48), (324, 806, 40)])
    c([(292, 1044, -226), (390, 1040, -160), (456, 980, -96), (440, 870, -66), (380, 766, -60), (324, 726, -60)])
    c([(296, 1046, 212), (410, 1040, 120), (486, 970, 90), (492, 830, 70), (466, 746, 60), (380, 726, 60)], 3.4)
    c([(-12, 708, 60), (68, 732, 48), (168, 726, 30)], 5)
