"""What Royal Enfield's Classic 350 and Bullet 350 share: frame, wire wheels, forks under painted covers, the lamp housing that is one
piece with them, deep mudguards, exhaust, controls. Measured from the 36-frame turntable of the Classic, scaled by its wheelbase."""
import math

import numpy as np

from common import *  # noqa

G = Rig(1390, 331, 324.5, 26, 97, 4)
E = (61, 382)  # crankshaft


def wire_wheels(b, brake='caliper'):
    C, D = G.F, G.R
    b.part('front-tyre', C)(tyre(331, tyre_for(331, 100, 247), 120, 26).move(*C), 'tyre')
    w = b.part('front-wheel', C)
    w(round_rim(256, 29, 24).move(*C), 'rim')
    w(wires(C, 34, 236, 30, 36), 'chrome')
    w(lathe([(0, -46), (24, -46), (26, -40), (40, -34), (40, -27), (24, -20), (24, 20), (40, 27), (40, 34), (48, 38), (48, 50), (0, 50)], 'z', 44, C), 'alu')
    w(join([cyl(15, 24, 'z', (C[0], C[1], s * 60), 24) for s in (1, -1)]), 'dark')
    w(cyl(8.5, 230, 'z', C, 16), 'steel')
    w(valve(C, 232, 12, 268), 'rubber')
    d = b.part('front-disc', C)
    d(disc(C, 64, 150, 116, 24), 'disc')
    for m, k in carrier(C, 62, 117, 86, 5, 88, 20):
        d(m, k)
    d(tone_ring(C, 56, 60), 'dark')
    c = b.part('front-caliper')
    for m, k in caliper(C, 64, 1, 160, 152):
        c(m, k)
    x, y = C[0], C[1]
    c(plate(rounded([(x - 140, y + 92), (x - 84, y + 128), (x - 62, y + 74), (x - 74, y + 34), (x - 124, y + 6)], 9), 9, 1.5, z=88), 'black')
    c(join([bolt((x - 88, y + 98, 92)), bolt((x - 80, y + 44, 92))]), 'steel')
    c(tube(spline([(x - 146, y + 70, 90), (x - 172, y + 150, 104), (x - 236, y + 240, 112), (G.leg(700) - 60, 700, 98), (G.leg(840) - 50, 840, 70)]), 4, 8), 'rubber')
    b.part('rear-tyre', D)(tyre(324.5, tyre_for(324.5, 122, 238), 120, 23).move(*D), 'tyre')
    w = b.part('rear-wheel', D)
    w(round_rim(245, 34, 24).move(*D), 'rim')
    w(wires(D, 44, 225, 34, 36), 'chrome')
    w(lathe([(0, -60), (54, -60), (58, -54), (58, -38), (50, -34), (50, -28), (30, -22), (30, 20), (50, 28), (50, 36), (40, 40), (40, 56), (0, 56)], 'z', 44, D), 'alu')
    w(valve(D, 222, 14, 100), 'rubber')
    d = b.part('rear-disc', D)
    d(disc(D, 66, 135, 100, 24), 'disc')
    for m, k in carrier(D, 64, 101, 74, 5, 60, 0, lobe=18):
        d(m, k)
    c = b.part('rear-caliper')
    for m, k in caliper(D, 66, 1, 118, 137, (48, 70, 30)):
        c(m, k)
    x, y = D[0], D[1]
    c(plate(rounded([(x + 22, y - 24), (x - 20, y - 16), (x - 40, y + 60), (x - 88, y + 104), (x - 60, y + 138), (x - 4, y + 124), (x + 40, y + 64)], 11), 8, 1.5, [circle(12, 20, (x, y))], z=88), 'black')
    c(tube(spline([(x - 40, y + 136, 92), (x + 2, y + 150, 98), (x + 30, y + 96, 98), (x + 68, y + 56, 98), (x + 300, y + 62, 92), (-250, 380, 86)]), 4, 8), 'rubber')
    rear_drive(b, D, 42)


HOUSING = [
    (317, 1028, 2, 1, 1, 2, 2), (318, 1028, 20, 6, 8, 2.1, 2.1), (322, 1026, 36, 12, 14, 2.2, 2.2), (330, 1022, 58, 26, 24, 2.4, 2.3), (350, 1014, 80, 42, 38, 2.6, 2.2), (384, 1002, 94, 66, 56, 2.7, 2.1), (420, 986, 99, 90, 80, 2.6, 2.05),
    (448, 970, 101, 100, 92, 2.4, 2), (478, 954, 101, 96, 96, 2.15, 2), (506, 946, 100, 98, 98, 2.02, 2), (528, 944, 99, 98, 98, 2, 2),
]


def front(b, slider='fork', paint='paint', rim='chrome', blinker='stalk', peak=False):
    f = b.part('forks')
    z = G.leg_z
    for s in (1, -1):
        f(G.turned([(0, 345), (21, 345), (23, 360), (24, 470), (25.5, 560), (26, 612), (0, 614)], s * z), slider)
        f(G.turned([(0, 606), (22, 606), (22, 640), (0, 640)], s * z, 24), 'chrome')
        f(G.turned([(26, 618), (29, 617), (30.5, 620), (30.5, 640), (29.5, 660), (29.5, 806)], s * z), paint)
        f(G.turned([(30.5, 802), (32.5, 804), (32.5, 860), (30.5, 862)], s * z), 'black')
        f(G.turned([(29.5, 858), (29.5, 984), (26, 1000), (15, 1010), (0, 1013)], s * z), paint)
    axle_end(b, G, slider)
    reflectors(b, G, 448, -2, 26, 78, 24)
    t = b.part('triple-clamp')
    o = rounded([(-40, -126), (26, -126), (36, -70), (28, 0), (36, 70), (26, 126), (-40, 126), (-50, 60), (-86, 24), (-86, -24), (-50, -60)], [24, 24, 14, 14, 14, 24, 24, 14, 18, 18, 14], 4)
    t(plate(o, 40, 5).rot('x', 90).rot('z', G.rake).move(G.leg(832), 832, 0), 'black')
    a, e = G.on_leg(832, 0, -58), G.on_leg(985, 0, -58)
    t(rod(a, e, 24, n=24), 'black')
    t(rod(e, e + G.d * 24, 17, 15, 6), 'chrome')
    t(plate(rounded([(-40, -110), (20, -110), (30, 0), (20, 110), (-40, 110), (-76, 24), (-76, -24)], 18, 4), 22, 4).rot('x', 90).rot('z', G.rake).move(G.leg(972), 972, 0), 'black')
    # the lamp housing is one piece with the fork covers and carries the clock
    h = b.part('headlamp')
    K = Loft(HOUSING)
    h(K.mesh(64, 40, ends=0.4, cap=False), paint)  # open where the lamp sits
    c = (530, 944)
    round_lamp(b, c, 98, [(0, -40), (70, -38), (94, -22), (97, -8), (97, 0)],
               [(97, -20), (100, -18), (101.5, 0), (100, 12), (94, 18), (91, 15), (90, 2)], paint, rim, 'bar', 24, 0, 90)
    if peak:
        a = np.linspace(-1.25, 1.25, seg(26, 11))
        h(solidify([[(c[0] + 2 + u * 38 * math.cos(t * 0.8) ** 1.2, c[1] + (103 - u * 5) * math.cos(t), (103 - u * 5) * math.sin(t)) for u in np.linspace(0, 1, seg(7, 4))] for t in a], 2, False), rim)
    for s in (1, -1):
        # the small pilot lamps in the shoulders
        q = (446, 1012, s * 88)
        h(clean(lathe([(0, -44), (10, -40), (17, -24), (19, -6), (19, 0)], 'x', 28)).move(*q), paint)
        h(clean(lathe([(15, 1), (19.5, 0), (20, 3), (18, 5), (15, 4)], 'x', 28, closed=True)).move(*q), rim)
        h(clean(lathe([(15, 2), (9, 6), (0, 7)], 'x', 24)).move(*q), 'lens')
        if blinker == 'stalk':
            round_blinker(b, 'headlamp', (492, 838), s, 208, 29, 40, 1, 7.5, 'black', 'lens', 60)
        else:
            m = clean(lathe([(0, -34), (12, -33), (24, -20), (30, 0), (31, 8), (29, 10)], 'x', 32))
            g = clean(lathe([(29, 8), (24, 16), (12, 20), (0, 21)], 'x', 30))
            h(m.move(446, 834, s * 148), rim)
            h(g.move(446, 834, s * 148), 'amber')
            h(rod((440, 834, s * 118), (440, 834, s * 146), 9, n=14), 'black')
    # bracket for the name plate under the lamp
    h(box(4, 34, 150, (0, 0, 0), 2, 2).rot('z', 26).move(512, 824, 0), paint)
    h(box(34, 6, 90, (496, 834, 0), 2), 'black')
    ho = b.part('horn')
    o = (318, 690, 66)
    ho(lathe([(0, -20), (20, -20), (22, -12), (40, -8), (45, -4), (46, 2), (44, 6), (38, 7), (34, 4), (14, 6), (0, 7)], 'x', 40, o), 'black')
    ho(bar([(o[0] - 16, o[1], o[2]), (o[0] - 26, o[1] + 40, o[2] - 26)], 18, 4, 1), 'black')


def cockpit(b, bar_='bar', mirror='black', R=48):
    B = Bar([(304, 1028, 0), (304, 1028, 64), (262, 1082, 146), (240, 1093, 214), (168, 1080, 392)], [40, 46, 60])
    h = b.part('handlebar')
    h(B.tube(), bar_)
    for s in (1, -1):
        h(bar([(G.leg(985) - 40, 990, s * 44), (308, 1012, s * 44)], [44, 36], [30, 28], 7), 'black')
        h(box(44, 20, 28, (0, 0, 0), 5, 3).rot('z', 20).move(302, 1040, s * 44), 'black')
        h(join([allen((286, 1048, s * 44), 'y', 5, 5), allen((318, 1052, s * 44), 'y', 5, 5)]), 'steel')
    grips(b, B, 124, r=16.6)
    levers(b, B, 124)
    mirrors(b, B, (162, 1262, 404), 56, -88, mirror, mirror if mirror == 'chrome' else 'black', 124, (52, 0, -40), deep=28, rise=60, r=5)
    c = (374, 1072)
    dial_pod(b, c, 20, R, 34, 'black', 'chrome', 0)
    i = b.part('dials')
    i(plate(rounded([(-62, -58), (40, -78), (52, 0), (40, 78), (-62, 58)], 14, 4), 5, 2).rot('x', 90).rot('z', 20).move(c[0] - 2, c[1] - 8, 0), 'black')
    for s in (1, -1):
        i(clean(lathe([(0, 0), (9, 0), (9, 4), (6, 6), (0, 6)], 'y', 18)).rot('z', 20).move(c[0] - 38, c[1] - 20, s * 46), 'chrome')
    return c


def front_guard(b, mat='guard', stay='black', tip=(908, 612)):
    g = b.part('front-mudguard')
    g(guard([tip, (862, 640), (802, 664), (742, 676), (690, 677), (640, 671), (590, 657), (536, 630), (480, 590), (430, 535), (390, 470), (364, 400), (350, 330), (344, 268), (338, 216)],
            [24, 58, 71, 73, 73, 73, 73, 73, 73, 73, 73, 73, 72, 70, 66], [6, 34, 62, 70, 72, 72, 72, 72, 72, 72, 72, 72, 70, 66, 60], 2.4, 2.5, 15, 24), mat)
    for s in (1, -1):
        g(rod((746, 366, s * 88), (806, 580, s * 76), 6, n=10), stay)
        g(rod((650, 306, s * 92), (392, 262, s * 78), 6, n=10), stay)
        g(join([bolt((806, 582, s * 78), 'z', 7, 6, s), bolt((386, 262, s * 78), 'z', 7, 6, s)]), 'steel')
        g(plate(rounded([(520, 560), (560, 540), (590, 480), (572, 456), (548, 470)], 9), 4, 1, z=s * 80), 'alu' if stay != 'black' else 'black')
        g(bolt((574, 468, s * 82), 'z', 8, 7, s), 'steel')


def frame(b):
    f = b.part('frame')
    T = lambda P, r=14, q=60, m=13: tube(round_path(P, q, 6), r, m)
    ax = lambda y: G.leg(y) - 60
    f(rod((ax(800), 800, 0), (ax(965), 965, 0), 31, n=30), 'black')
    f(join([rod((ax(y), y, 0), (ax(y + 10), y + 10, 0), 34, n=30) for y in (796, 957)]), 'black')
    f(T([(ax(900), 900, 0), (180, 850, 0), (0, 806, 0), (-130, 748, 0)], 21, 140, 16), 'black')
    for s in (1, -1):
        f(T([(ax(850), 850, s * 10), (333, 660, s * 40), (293, 537, s * 58), (247, 419, s * 70), (201, 308, s * 76), (164, 212, s * 80), (-150, 207, s * 90), (-262, 218, s * 96)], 14, [120, 200, 260, 260, 80, 120, 40]), 'black')
        f(T([(-150, 240, s * 106), (-330, 400, s * 110), (-480, 512, s * 112), (-510, 580, s * 112), (-482, 630, s * 112), (-410, 662, s * 110), (-226, 716, s * 98), (-70, 756, s * 40)], 12, [200, 60, 50, 46, 70, 200, 80]), 'black')
        f(T([(ax(814), 814, s * 6), (150, 762, s * 46), (-70, 748, s * 60)], 10, 120, 12), 'black')
        f(plate(rounded([(-160, 424), (-224, 440), (-340, 434), (-326, 392), (-232, 324), (-174, 346)], [20, 24, 12, 12, 16, 20], 4), 9, 2, z=s * 100), 'black')
        f(cyl(23, 10, 'z', (-210, 384, s * 108), 32), 'black')
        f(cyl(17.5, 6, 'z', (-210, 384, s * 114), 30), 'chrome')
        f(plate(rounded([(204, 452), (262, 462), (252, 404), (212, 396)], 8), 7, 1.5, z=s * 72), 'black')
        f(bolt((236, 430, s * 76), 'z', 8, 6, s), 'steel')
        # ears that carry seat, mudguard and shock
        f(plate(rounded([(-588, 706), (-520, 712), (-470, 672), (-476, 610), (-512, 596), (-540, 640), (-600, 652)], [16, 20, 20, 16, 14, 20, 16], 4), 9, 2, z=s * 116), 'black')
        f(cyl(16, 5, 'z', (-518, 664, s * 122), 26), 'black')
        f(rod((-262, 386, s * 104), (-512, 384, s * 122), 9, n=12), 'black')
        f(rod((-440, 470, s * 112), (-500, 392, s * 122), 9, n=12), 'black')
    f(join([cyl(12, 156, 'z', (236, 430, 0), 12), cyl(11, 200, 'z', (-210, 384, 0), 18), cyl(12, 190, 'z', (-258, 218, 0), 14)]), 'black')
    u = b.part('subframe')
    for s in (1, -1):
        u(T([(-80, 742, s * 66), (-220, 730, s * 100), (-440, 690, s * 112), (-580, 690, s * 100)], 11, [80, 160, 60]), 'black')
    u(box(130, 80, 84, (-300, 500, 0), 8), 'void')
    u(box(120, 200, 90, (-150, 600, 0), 10), 'void')
    u(box(280, 12, 180, (-360, 716, 0), 4), 'plastic')
    stand(b, (-170, 212), (-438, 184), (-98, -150))


def rear(b, cap='black', spring='alu'):
    w = b.part('swingarm')
    x, y = G.R[0], G.R[1]
    w(cyl(24, 188, 'z', (-210, 384, 0), 32), 'black')
    for s in (1, -1):
        w(bar(spline([(-216, 382, s * 80), (-340, 374, s * 96), (-520, 352, s * 104), (x + 20, y + 4, s * 104)], seg(16, 6)), [46, 50, 48, 46], [30, 30, 28, 24], 7), 'black')
        w(plate(rounded([(-640, 356), (-690, 370), (-716, 356), (-706, 334), (-640, 334)], 9), 12, 2, z=s * 118), 'black')
    w(cyl(18, 170, 'z', (-370, 366, 0), 20), 'black')
    swing_ends(b, G.R, 104)
    twin_shocks(b, (-566, 682), (-686, 376), 136, 23, 4.4, 9, (cap, 100), (27, 90), spring, 'black', 'dark', 62)
    chain_guard(b, [(-240, 440), (-410, 440), (-560, 432), (-668, 424), (-668, 406), (-560, 410), (-410, 416), (-240, 418)], -118, 28)


def handholds(b, mat='black', stay='black'):
    """the bent tubes beside the shocks and the long stays of the rear mudguard"""
    g = b.part('grab-rail')
    for s in (1, -1):
        g(tube(round_path([(-640, 694, s * 112), (-672, 632, s * 138), (-590, 530, s * 146), (-552, 484, s * 144), (-552, 430, s * 136), (-524, 394, s * 126)], [22, 60, 30, 24]), 6.4, 12), mat)
        r = b.part('rear-mudguard')
        r(rod((-948, 590, s * 90), (-690, 480, s * 120), 6, n=10), stay)
        r(rod((-690, 480, s * 120), (-530, 398, s * 124), 6, n=10), stay)


def saree_guard(b, mat='plastic'):
    saree(b, [(-690, 640), (-880, 622), (-985, 540), (-1000, 440), (-880, 372), (-770, 376), (-700, 440), (-664, 580)],
          [[(-716, 604), (-866, 592), (-936, 540), (-740, 550)], [(-724, 520), (-950, 514), (-966, 450), (-746, 456)], [(-764, 428), (-930, 424), (-880, 396), (-790, 396)]],
          [([(-620, 690, -120), (-644, 706, -150), (-720, 664, -168), (-866, 642, -168), (-1002, 544, -168), (-1016, 430, -168), (-880, 360, -168), (-700, 364, -164), (-620, 380, -130)], 5.4, 30)], -174, mat)


def exhaust(b, P, pipe_='header', can='exhaust'):
    h = b.part('exhaust-header')
    p = P(128, 262, 34)
    h(cyl(33, 9, 'x', (p[0] + 24, p[1], p[2]), 30, bev=2), 'steel')
    h(tube(spline([(p[0] + 16, p[1], p[2]), (222, 646, 44), (262, 634, 70), (290, 598, 92), (296, 550, 106), (280, 480, 122), (252, 398, 134), (222, 318, 142), (194, 266, 146), (150, 234, 149), (100, 228, 150), (60, 230, 151)], seg(66, 22)), 21, 24), pipe_)
    s = b.part('silencer')
    s(tube(spline([(92, 229, 150), (40, 232, 152), (-80, 238, 160), (-260, 248, 180), (-440, 258, 198)]), [22, 26, 27.5, 28, 28.5], 28), can)
    A = spline([(82, 230, 151), (-80, 239, 161), (-260, 249, 181), (-428, 258, 197)], seg(20, 8))
    th = np.linspace(-1.0, 1.5, seg(14, 7))
    s(solidify([[p_ + 31.5 * np.array([0, math.sin(t), math.cos(t)]) for t in th] for p_ in A], 2.2, True), can)
    for x, y, z in ((-22, 236, 190), (-350, 254, 224)):
        s(cyl(9, 3, 'z', (x, y, z - 1), 20), can)
        s(allen((x, y, z), 'z', 6, 5), 'steel')
    a, e = (-426, 257, 197), (-912, 291, 222)
    m, hole, d, L, R = muffler(a, e, [(0, 30), (0.015, 42), (0.05, 46), (0.3, 48), (0.7, 51), (0.9, 51), (0.955, 46), (0.985, 34), (1, 24)], 44, (1, 1), ((0.9, 1), (0.8, 4)))
    s(m, can)
    q = np.array(e)
    s(turn_to(lathe([(16.5, -6), (18.5, -6), (18.5, 80), (17.5, 82), (15, 82), (15, -4)], 'z', 32), d, q), can)
    s(turn_to(lathe([(15.4, 30), (0, 30)], 'z', 20), d, q), 'void')
    # the slashed skin over its upper half
    ks, ts = np.linspace(0.02, 0.84, seg(24, 10)), np.linspace(0, 1, seg(18, 9))
    G_ = []
    for k in ks:
        lo = -1.3 + 1.9 * max(0, (k - 0.45) / 0.39) ** 1.3
        c = np.array(a) + d * L * k
        G_.append([c + (float(R(k)) + 2.4) * np.array([0, math.sin(t), math.cos(t)]) for t in lo + (1.75 - lo) * ts])
    s(solidify(G_, 2, True), can)
    s(allen(tuple(np.array(a) + d * L * 0.33 + [0, 6, 50]), 'z', 7, 5), 'steel')
    s(plate(rounded([(-486, 396), (-526, 388), (-556, 306), (-516, 302)], 9), 6, 1.4, z=162), 'black')
    s(rod((-520, 336, 118), (-520, 336, 162), 9, n=12), 'black')


def controls(b, lever='black'):
    pegs(b, (-38, 310), 168, 96)
    f = b.part('footpegs')
    for s in (1, -1):
        f(bar([(-60, 214, s * 92), (-50, 268, s * 120), (-38, 304, s * 146)], [26, 24, 22], [14, 14, 14], 5), 'black')
        f(rod((-500, 388, s * 122), (-502, 388, s * 160), 10, n=14), 'steel')
        f(side(bar([(-502, 388, 158), (-512, 388, 200), (-518, 388, 244)], [26, 28, 24], [18, 19, 16], 6), s), 'rubber')
    toe_lever(b, [(-52, 262, 158), (0, 262, 166), (50, 296, 172), (84, 322, 176)], 'pad', part='brake-pedal', mat=lever)
    p = b.part('brake-pedal')
    p(cyl(15, 24, 'z', (-52, 262, 154), 24), 'black')
    p(rod((-52, 262, 146), (-90, 224, 110), 10, n=12), 'black')
    g = b.part('gear-lever')
    # heel and toe
    toe_lever(b, [(-18, 262, -142), (30, 270, -154), (84, 304, -160), (118, 316, -164)], 'peg', part='gear-lever', mat=lever)
    g(bar(spline([(-18, 262, -142), (-70, 262, -154), (-124, 288, -160), (-156, 306, -162)], seg(10, 5)), [18, 13, 12, 13], [11, 10, 10, 10], 3.2), lever)
    g(box(40, 8, 34, (-160, 312, -168), 3), 'rubber')
    g(cyl(14, 26, 'z', (-18, 262, -138), 22), 'black')


def wiring(b):
    w = b.part('cables')
    c = lambda P, r=4: w(tube(spline(P, step=16), r, 6), 'wire')
    c([(228, 1080, 206), (290, 1060, 150), (330, 1010, 96), (330, 920, 60), (326, 840, 44), (300, 790, 30)])
    c([(228, 1080, -206), (296, 1056, -150), (336, 1000, -96), (330, 900, -66), (320, 830, -46), (290, 780, -30)])
    c([(232, 1086, 196), (300, 1050, 130), (336, 960, 70), (330, 840, 56), (292, 700, 62), (250, 560, 84), (236, 508, 92), (107, 509, 108), (-5, 508, 112), (-53, 508, 110)], 3.4)
    c([(-40, 720, 60), (50, 742, 48), (150, 746, 30)], 5)


def pinstripe(K, outline, s, w=2.6, lift=0.8):
    """a painted line on the flank of a tank or panel: a closed ribbon that follows the surface"""
    def on(x, y, l):
        a = K.at_x(x)
        up = y > a[1]
        c = np.clip((y - a[1]) / (a[3] if up else a[4]), -1, 1)
        p = a[5] if up else a[6]
        return np.array([x, y, s * (a[2] * (1 - abs(c) ** p) ** (1 / p) + l)])
    P = np.array(smooth_outline(outline, 14 if lod() == 0 else 24 if lod() == 1 else 40))
    P = P if s > 0 else P[::-1]
    P = np.vstack([P, P[:1]])
    return ribbon(P, w, on, lift)


def line_on(o, K, z0, inner, s, w):
    """a line inside the edge of a pressed panel"""
    from shapely.geometry import LineString, Point
    e = LineString([*o, o[0]])
    d, h = {}, {}
    for q, v in K:
        d[q] = v
    f = PchipInterpolator(list(d), list(d.values()))
    far = max(d)
    on = lambda x, y, l: np.array([x, y, s * (z0 + float(f(min(far, e.distance(Point(x, y))))) + l)])
    P = np.array(smooth_outline(inner, 14 if lod() == 0 else 26 if lod() == 1 else 44))
    P = P if s > 0 else P[::-1]
    return ribbon(np.vstack([P, P[:1]]), w, on, 0.8)
