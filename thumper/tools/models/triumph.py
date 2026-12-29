"""What Triumph's Speed 400 and Scrambler 400 X share: the 398 cc TR engine, frame, side panels, footrest hangers and radiator.
Measured from both side views of the Speed 400 and the right side view of the Scrambler, scaled by their wheelbases.
The chain runs on the right and the clutch sits on the left. Everything here is in the Scrambler's place; O moves it."""
import math

import numpy as np

from common import *  # noqa

TILT = 9
RIGHT = [(-104, 78), (-58, 90), (2, 84), (60, 60), (92, 20), (80, -14), (54, -44), (10, -84), (-44, -98), (-84, -60), (-108, -2), (-113, 70)]
RIGHT_BOLTS = [(-58, 97), (2, 91), (60, 67), (96, 19), (57, -46), (9, -90), (-46, -104), (-90, -60), (-114, -2), (-116, 76)]
BULGE = [(-120, 82), (-122, 146), (-100, 172), (-66, 178), (-40, 162), (-24, 130), (-14, 100)]
GEAR = [(-236, 100), (-224, 140), (-190, 136), (-135, 92), (-119, 60), (-112, 0), (-122, -40), (-158, -54), (-214, -40), (-226, 0), (-220, 44)]
LEFT = [(110, 32), (112, -22), (80, -67), (38, -90), (-20, -105), (-120, -100), (-180, -80), (-220, -40), (-234, 10), (-230, 60), (-208, 100), (-168, 128), (-120, 136), (-60, 126), (10, 103), (70, 75)]
LEFT_BOLTS = [(58, 73), (9, 98), (-47, 119), (-106, 133), (-167, 131), (-212, 92), (-234, 38), (-224, -18), (-176, -86), (-20, -112), (62, -84), (112, 26), (117, -24)]


def TR(b, cx, cy, fins='fin'):
    O = lambda pts: [(cx + u, cy + v) for u, v in pts]
    P = lambda u, v, z=0: (cx + u, cy + v, z)
    # parts of the leaning cylinder are drawn upright round the crankshaft, then turned
    T = lambda m: m.rot('z', -TILT).move(cx, cy, 0)
    flat = lambda m, a: T(m.rot('x', -90).move(0, a, 0))
    A = lambda u, a, z=0: tuple(np.array([cx, cy, 0]) + np.array([u * math.cos(math.radians(TILT)) + a * math.sin(math.radians(TILT)), a * math.cos(math.radians(TILT)) - u * math.sin(math.radians(TILT)), z]))
    c = b.part('crankcase')
    c(plate(smooth_outline(O([(112, 0), (104, 60), (82, 96), (-20, 112), (-60, 170), (-112, 168), (-160, 140), (-226, 112), (-236, 20), (-222, -46), (-170, -92), (-60, -112), (40, -100), (92, -62)]), 12), 156, 8, res=3), 'engine')
    c(plate(rounded(O([(56, -90), (40, -122), (-140, -122), (-160, -88)]), 12), 120, 5), 'engine')
    c(plate(smooth_outline(O([(114, 0), (106, 61), (83, 97.5), (-20, 113.5), (-60, 171.5), (-112, 169.5), (-160, 141.5), (-227.5, 113), (-237.5, 20), (-223.5, -46), (-170, -93.5), (-60, -113.5), (40, -101.5), (93, -63)]), 12), 3, 0.6), 'dark')
    c(cyl(11, 12, 'y', P(-60, -126, 20), 6), 'steel')
    if lod() < 2:
        c(join([box(5, 34, 120, P(-120 + i * 34, -106, 0), 1.4) for i in range(5)]), 'engine')
    # ---- right: generator cover with its flat triangular face, starter gears above, sprocket cover behind
    g = b.part('alternator-cover')
    o = smooth_outline(O(RIGHT), 8)
    g(pillow(o, [(0, 0), (0, 12), (2, 14), (7, 15), (13, 26), (34, 45), (40, 47), (90, 49)], 78, P(-12, 6)[:2], 15), 'cover')
    # the flat top, a triangle pointing down
    g(dome(rounded(O([(-84, 44), (-10, 52), (66, 30), (30, -32), (-24, -74), (-52, -60)]), [16, 60, 18, 40, 16, 20], 5), [(0, -12), (0, 3), (2, 5), (8, 5.6)], 122), 'cover')
    g(dome(smooth_outline(O(BULGE), 8), [(0, 0), (0, 14), (3, 20), (12, 26), (24, 28)], 76), 'cover')
    g(join([cyl(9, 16, 'z', P(u, v, 82), 16) for u, v in RIGHT_BOLTS + [(-122, 150), (-122, 104), (-26, 122)]]), 'cover')
    g(join([bolt(P(u, v, 90), 'z', 5.5, 5) for u, v in RIGHT_BOLTS + [(-122, 150), (-122, 104), (-26, 122)]]), 'steel')
    o = smooth_outline(O(GEAR), 8)
    g(pillow(o, [(0, 0), (0, 16), (3, 22), (10, 27), (30, 30), (70, 31)], 76, P(-172, 40)[:2], 11), 'plastic')
    t = [(-226, 88), (-140, 46), (-137, 30), (-150, 18), (-222, 0)]
    t = [(q[0], q[1]) for q in O(t)]
    m = np.mean(t, 0)
    for k in (0,):
        inner = [tuple(m + (np.array(q) - m) * 0.62) for q in t]
        g(plate(rounded(t, 9, 4), 9, 2, [rounded(inner, 5, 3)], z=109), 'sump')
        g(bar([(*t[0], 109), (m[0] - 14, m[1] - 2, 109), (m[0] + 16, m[1] - 2, 109)], [9, 7, 6], [7, 7, 7], 2), 'sump')
        g(bar([(*t[4], 109), (m[0] - 14, m[1] - 2, 109)], [9, 7], [7, 7], 2), 'sump')
    # ---- left: the wide clutch cover with the oil filter's round lid
    k = b.part('clutch-cover')
    o = smooth_outline(O(LEFT), 9)
    k(pillow(o, [(0, 0), (0, 12), (2, 14), (7, 15), (12, 28), (22, 42), (36, 49), (56, 52), (120, 53)], 78, P(-62, 10)[:2], 16, -1), 'cover')
    k(side(lathe([(0, 0), (100, 0), (97, 6), (88, 11), (74, 13), (0, 14)], 'z', 72, P(-128, -2, 128)), -1), 'cover')
    q = P(26, -7)
    k(side(lathe([(0, 0), (49, 0), (48, 12), (44, 17), (36, 18), (35, 15), (0, 15)], 'z', 60, (*q[:2], 112)), -1), 'cover')
    k(side(lathe([(0, 15), (34, 15), (34, 19), (31, 21), (0, 22)], 'z', 52, (*q[:2], 112)), -1), 'alu')
    k(join([side(bolt((q[0] + s * 9, q[1] + s * 39, 130), 'z', 5, 5), -1) for s in (1, -1)]), 'steel')
    k(join([side(cyl(9, 16, 'z', P(u, v, 82), 16), -1) for u, v in LEFT_BOLTS]), 'cover')
    k(join([side(bolt(P(u, v, 90), 'z', 5.5, 5), -1) for u, v in LEFT_BOLTS]), 'steel')
    k(side(lathe([(0, 0), (12, 0), (12, 6), (9, 9), (0, 9)], 'z', 24, P(-60, 108, 128)), -1), 'black')
    # ---- barrel: water jacket, plain, with a few cast ribs
    y = b.part('cylinder')
    y(flat(plate(rrect(150, 136, 22, 6), 12, 1.5), 104), 'engine')
    y(flat(plate(rrect(134, 124, 30, 8), 74, 1.5), 144), 'engine')
    y(join([flat(plate(rrect(140, 130, 31, 7), 3.4, 1), 122 + i * 12) for i in range(4)]), 'engine')
    y(T(box(58, 16, 14, (0, 146, 66), 5, 3).rot('z', 5, (0, 146, 66))), 'cover')
    # ---- head: four bright edged fins, then the cast top
    h = b.part('cylinder-head')
    for i, a in enumerate((184, 197, 210, 223, 236)):
        if i == 4:
            h(flat(plate(rrect(54, 140, 12, 5), 3.6, 0.8).move(50, 0, 0), a), 'engine')
            h(flat(rim_line(rrect(54.8, 140.8, 12.4, 5), 2.6).move(50, 0, 0), a), fins)
            continue
        h(flat(plate(rrect(150, 144, 24, 8), 3.6, 0.8), a), 'engine')
        h(flat(rim_line(rrect(150.9, 144.9, 24.4, 8), 2.6), a), fins)
    h(flat(plate(rrect(138, 124, 24, 7), 64, 2), 210), 'engine')
    h(flat(plate(rrect(160, 138, 34, 7), 52, 5), 268), 'engine')
    for s in (1, -1):
        h(T(cyl(20, 10, 'z', (-46, 268, s * 70), 26, bev=3)), 'engine')
        h(T(cyl(11, 6, 'z', (-46, 268, s * 76), 20, bev=2)), 'engine')
        h(T(plate(rounded([(-20, 250), (56, 246), (66, 262), (40, 284), (-10, 286)], 12), 8, 3, z=s * 69)), 'engine')
        h(T(join([bolt((58, 252, s * 73), 'z', 5.5, 5, s), bolt((-14, 254, s * 73), 'z', 5.5, 5, s)])), 'steel')
    p = A(92, 196, 18)
    h(T(cyl(31, 36, 'x', (80, 196, 18), 30, bev=3)), 'engine')
    h(T(cyl(29, 34, 'x', (-86, 236, 0), 28, bev=3)), 'engine')
    v = b.part('head-cover')
    o = [(x + (12 if x > 0 else 0), y_) for x, y_ in rrect(158, 142, 44, 9)]
    v(flat(dome(o, [(0, 0), (0, 10), (3, 18), (12, 30), (26, 38), (44, 41), (58, 42)]), 294), 'cover')
    v(flat(plate([(x + (12 if x > 0 else 0), y_) for x, y_ in rrect(163, 146, 45, 9)], 5, 1.5), 295), 'engine')
    v(T(join([cyl(11, 14, 'y', (x, 322, z), 18) for x in (-46, 60) for z in (-44, 44)])), 'cover')
    v(T(join([bolt((x, 329, z), 'y', 6, 6) for x in (-46, 60) for z in (-44, 44)])), 'steel')
    s = b.part('spark-plug')
    s(T(cyl(17, 34, 'y', (8, 338, 0), 24)), 'rubber')
    s(T(box(46, 14, 26, (-4, 356, 0), 5, 3)), 'plastic')
    m = b.part('starter-motor')
    m(cyl(29, 104, 'z', P(-82, 146, -14), 30, bev=4), 'engine')
    m(side(lathe([(0, 0), (29, 0), (29, 6), (22, 14), (0, 16)], 'z', 32, P(-82, 146, 64)), -1), 'engine')
    f = b.part('throttle-body')
    a, e = np.array(A(-100, 238)), np.array(A(-190, 262))
    f(rod(a, a + (e - a) * 0.3, 30, 30, 28), 'rubber')
    f(rod(a + (e - a) * 0.3, a + (e - a) * 0.74, 31, 31, 30), 'alu')
    f(rod(a + (e - a) * 0.74, e, 32, 36, 28), 'rubber')
    f(turn_to(torus(31, 2.4, 'z', (0, 0, 0), 32, 8), e - a, a + (e - a) * 0.08), 'steel')
    f(box(34, 42, 26, tuple((a + e) / 2 + [0, 0, 42]), 5), 'black')
    return P, A, p


def port(b, a, z):
    """the ribbed clamp that holds the header to the head. a: its middle, 3D"""
    h = b.part('exhaust-header')
    d = np.array([math.cos(math.radians(-TILT)), math.sin(math.radians(-TILT)), 0.0])
    a = np.array(a, float)
    h(rod(a, a + d * 8, 40, 40, 32), 'steel')
    h(join([turn_to(torus(31, 3.6, 'z', (0, 0, 0), 32, 8), d, a + d * (12 + i * 7)) for i in range(4)]), 'steel')
    h(join([rod(a + [0, k * 33, 0], a + [0, k * 33, 0] + d * 24, 5, n=8) for k in (1, -1)]), 'steel')


def cooling(b, O, wide=146):
    """radiator, fan, hoses and side shields, in front of the engine"""
    r = b.part('radiator')
    x, y = O
    a, e = np.array([x + 282, y + 352, 0]), np.array([x + 318, y + 668, 0])
    d = (e - a) / np.linalg.norm(e - a)
    ang = math.degrees(math.atan2(d[0], d[1]))
    T = lambda m: m.rot('z', -ang).move(*((a + e) / 2))
    H = np.linalg.norm(e - a)
    r(T(box(30, H - 60, wide * 2 - 50, (0, 0, 0), 2)), 'void')
    for s in (1, -1):
        r(T(box(36, H - 30, 26, (0, 0, s * (wide - 16)), 6, 3)), 'black')
        r(T(plate(rounded([(-20, -H / 2), (20, -H / 2 + 12), (24, H / 2 - 20), (10, H / 2), (-18, H / 2 - 8), (-22, 0)], 9), 5, 1.5, z=s * (wide + 2))), 'plastic')
        r(T(join([allen((0, k * H * 0.38, s * (wide + 5)), 'z', 6, 4, s) for k in (1, -1)])), 'steel')
    r(T(join([box(32, 24, wide * 2 - 30, (0, k * (H / 2 - 18), 0), 5) for k in (1, -1)])), 'black')
    if lod() < 2:
        n = 22 if lod() == 0 else 11
        r(T(join([box(3, 3, wide * 2 - 56, (15.5, (i / (n - 1) - 0.5) * (H - 76), 0), 0) for i in range(n)])), 'dark')
        r(T(join([box(2, H - 70, 1.6, (15, 0, (i / 23 - 0.5) * (wide * 2 - 66)), 0) for i in range(24)])), 'black')
    r(T(clean(lathe([(0, -46), (30, -46), (34, -40), (34, -30), (92, -26), (96, -20), (96, -14)], 'x', 40))), 'plastic')
    r(tube(round_path([(x + 300, y + 640, 90), (x + 262, y + 660, 84), (x + 214, y + 640, 66), (x + 176, y + 636, 52)], 26), 14, 16), 'rubber')
    r(tube(round_path([(x + 268, y + 372, -92), (x + 226, y + 352, -96), (x + 190, y + 392, -90), (x + 150, y + 424, -78)], 26), 14, 16), 'rubber')
    r(join([cyl(16, 8, 'x', (x + 196, y + 638, 60), 20), cyl(16, 8, 'x', (x + 238, y + 356, -95), 20)]), 'steel')
    h = b.part('horn')
    o = (x + 344, y + 560, -70)
    h(lathe([(0, -20), (20, -20), (22, -12), (38, -8), (43, -4), (44, 2), (36, 7), (14, 6), (0, 7)], 'x', 36, o), 'black')
    h(bar([(o[0] - 18, o[1], o[2]), (o[0] - 30, o[1] + 50, o[2] + 30)], 18, 4, 1), 'black')


HANGER = [(-352, 530), (-318, 520), (-236, 490), (-218, 470), (-198, 398), (-206, 386), (-246, 388), (-268, 398), (-344, 498)]
PANEL = [(-398, 742), (-372, 752), (-150, 752), (-88, 728), (-84, 712), (-132, 664), (-196, 592), (-226, 580), (-290, 584), (-322, 600), (-398, 716)]
BADGE = [(-322, 744), (-240, 748), (-142, 738), (-104, 722), (-100, 712), (-128, 690), (-166, 690), (-186, 700), (-196, 716), (-318, 736)]


REAR = [(-288, 556), (-370, 648), (-470, 760), (-560, 832), (-640, 852), (-770, 880)]


def chassis(b, G, O, tube_mat='alu', rear=REAR):
    """frame, rear subframe, hangers and side panels"""
    ox, oy = O
    Q = lambda P: [(p[0] + ox, p[1] + oy, *p[2:]) for p in P]
    f = b.part('frame')
    t = lambda P, r=14, q=60, m=14: tube(round_path(Q(P), q, 6), r, m)
    sx = lambda y: G.leg(y) - 34
    f(rod((sx(800), 800, 0), (sx(966), 966, 0), 31, n=30), 'black')
    f(join([rod((sx(y), y, 0), (sx(y + 12), y + 12, 0), 35, n=30) for y in (796, 956)]), 'black')
    X, Y = sx(880) - ox, 880 - oy
    for s in (1, -1):
        f(t([(X - 8, Y + 30, s * 22), (180, 838, s * 74), (0, 764, s * 104), (-80, 690, s * 112), (-214, 548, s * 112), (-236, 470, s * 106), (-214, 400, s * 104)], 15, [200, 200, 160, 200, 60, 60], 16), 'black')
        f(t([(X + 10, Y - 40, s * 24), (300, 740, s * 80), (232, 660, s * 90), (150, 560, s * 92)], 13, [120, 80, 100]), 'black')
        f(t([(300, 744, s * 78), (90, 768, s * 92), (-40, 730, s * 106)], 10, 120, 12), 'black')
        f(plate(rounded(Q([(-250, 480), (-190, 500), (-150, 470), (-164, 392), (-206, 372), (-252, 396)]), 16), 12, 2.4, z=s * 96), 'black')
        f(plate(rounded(Q([(130, 584), (172, 580), (176, 536), (140, 530)]), 9), 8, 2, z=s * 88), 'black')
        f(bolt((156 + ox, 556 + oy, s * 93), 'z', 8, 7, s), 'steel')
        f(cyl(24, 10, 'z', (-200 + ox, 440 + oy, s * 104), 30), 'black')
        f(cyl(14, 6, 'z', (-200 + ox, 440 + oy, s * 111), 6), 'steel')
    f(join([cyl(11, 212, 'z', (-200 + ox, 440 + oy, 0), 18), cyl(12, 180, 'z', (156 + ox, 556 + oy, 0), 12), cyl(13, 200, 'z', (-214 + ox, 548 + oy, 0), 14)]), 'black')
    f(box(60, 150, 150, (-262 + ox, 500 + oy, 0), 8), 'void')
    # alloy hangers with two windows, and the pillion pegs folded up behind them
    p = b.part('footpegs')
    H = rounded(Q(HANGER), [14, 40, 30, 16, 10, 12, 12, 20, 20], 4)
    W = [rounded(Q([(-282, 482), (-240, 470), (-238, 456), (-262, 454), (-278, 466)]), 5, 3), rounded(Q([(-256, 436), (-222, 432), (-222, 422), (-240, 418)]), 4, 3)]
    for s in (1, -1):
        p(plate(H, 11, 3, W, z=s * 128), 'sump')
        p(join([allen((q[0], q[1], s * 134), 'z', 6, 5, s) for q in Q([(-222, 402), (-334, 520)])]), 'steel')
        p(join([rod((q[0], q[1], s * 100), (q[0], q[1], s * 124), 9, n=12) for q in Q([(-222, 402), (-334, 520)])]), 'black')
    # the bolted rear frame, in a lighter colour than the rest
    u = b.part('subframe')
    for s in (1, -1):
        u(t([(q[0], q[1], s * z) for q, z in zip(rear, (112, 116, 116, 110, 102, 86))], 12, [300, 200, 80, 90, 100], 14), tube_mat)
        u(cyl(19, 26, 'z', (rear[0][0] + ox, rear[0][1] + oy, s * 112), 26), 'black')
        u(bolt((rear[0][0] + ox, rear[0][1] + oy, s * 126), 'z', 10, 8, s), 'steel')
        u(t([(-60, 744, s * 96), (-200, 752, s * 104), (-420, 760, s * 100), (rear[3][0] - 40, rear[3][1] + 6, s * 92)], 10, 140, 12), 'black')
    u(box(300, 14, 170, (-420 + ox, 778 + oy, 0), 5).rot('z', -14, (-420 + ox, 778 + oy, 0)), 'plastic')
    u(box(150, 110, 150, (-300 + ox, 690 + oy, 0), 12), 'plastic')
    # ---- side panels: black, with a light badge plate and two louvres
    S = b.part('side-panels')
    o = smooth_outline(Q(PANEL), 9)
    L = [(0, 0), (0, 12), (3, 20), (10, 26), (24, 31), (60, 34)]
    for s in (1, -1):
        S(pillow(o, L, 100, (-260 + ox, 682 + oy), 11, s), 'plastic')
        d = dome(rounded(Q(BADGE), [6, 20, 12, 10, 8, 14, 12, 12, 10, 4], 4), [(0, 0), (0, 5), (2, 7), (5, 7.6)], 128)
        S(side(d, s), 'panel')
        S(join([side(cyl(7, 3, 'z', (x + ox, y + oy, 135.6), 20), s) for x, y in ((-226, 732), (-196, 728), (-167, 722))]), 'void')
        for (x, y), w in (((-248, 662), 92), ((-244, 638), 52)):
            S(side(box(w, 12, 5, (x + ox, y + oy, 133), 2.2, 2).rot('z', -14, (x + ox, y + oy, 133)), s), 'dark')
        # cover between tank and panel
        S(side(dome(rounded(Q([(-196, 766), (-120, 778), (-30, 770), (34, 756), (24, 732), (-20, 726), (-80, 734), (-150, 752)]), 10, 4), [(0, 0), (0, 10), (4, 18), (12, 22)], 86), s), 'plastic')
    a = b.part('airbox')
    a(box(120, 150, 170, (-190 + ox, 668 + oy, 0), 14, 3), 'plastic')
    c = b.part('throttle-cover')
    o = smooth_outline(Q([(-46, 694), (-20, 702), (4, 696), (17, 676), (12, 650), (-18, 612), (-46, 598), (-130, 588), (-134, 594)]), 8)
    for s in (1, -1):
        c(pillow(o, [(0, 0), (0, 14), (3, 24), (10, 33), (24, 40), (50, 42)], 80, (-40 + ox, 640 + oy), 9, s), 'sump')
        c(side(tube(spline(Q([(-50, 632, 119.5), (-32, 634, 120.6), (-8, 656, 119)])), 2.4, 6), s), 'dark')


def rear_arm(b, G, piv, z=112):
    """cast swingarm with a brace, axle plates, chain on the right"""
    w = b.part('swingarm')
    x, y = G.R[0], G.R[1]
    w(cyl(27, 184, 'z', (*piv, 0), 34), 'black')
    for s in (1, -1):
        P = spline([(piv[0] - 6, piv[1], s * 78), (piv[0] - 110, piv[1] - 14, s * 94), (piv[0] - 260, piv[1] - 52, s * z), (x + 26, y + 6, s * z)], seg(18, 7))
        w(bar(P, [58, 74, 62, 46], [28, 26, 24, 24], 9), 'black')
        w(plate(rounded([(x + 40, y + 24), (x + 40, y - 24), (x - 58, y - 20), (x - 66, y), (x - 58, y + 20)], 9), 20, 4, z=s * z), 'black')
        w(side(dome(rounded([(x + 26, y + 14), (x - 58, y + 13), (x - 63, y - 4), (x - 54, y - 15), (x + 26, y - 15)], 8), [(0, 0), (0, 4), (1, 5.5)], z + 10), s), 'alu')
        w(box(46, 9, 3, (x - 30, y, s * (z + 16)), 1), 'dark')
        w(bolt((x, y, s * (z + 15)), 'z', 14, 12, s), 'steel')
        w(rod((x - 62, y, s * z), (x - 82, y, s * z), 5, n=8), 'steel')
        w(bar([(piv[0] - 70, piv[1] + 26, s * 88), (piv[0] - 130, piv[1] + 44, s * 50), (piv[0] - 136, piv[1] + 46, 0)], [44, 34, 30], [18, 18, 18], 6), 'black')
    w(cyl(9, 2 * z + 44, 'z', G.R, 16), 'steel')


def monoshock(b, a, e, r=33):
    """one spring in the middle, with its gas bottle beside it"""
    h = b.part('shocks')
    a, e = np.array(a, float), np.array(e, float)
    d = (e - a) / np.linalg.norm(e - a)
    L = np.linalg.norm(e - a)
    P = lambda k: a + d * k
    ang = math.degrees(math.atan2(d[1], d[0])) + 90
    lt = lambda pr, n=30: lathe([(q, -k) for q, k in pr], 'y', n).rot('z', ang).move(*a)
    for o in (a, e):
        h(cyl(17, 40, 'z', tuple(o), 24), 'black')
        h(cyl(8, 52, 'z', tuple(o), 8), 'steel')
    h(lt([(0, 12), (30, 14), (40, 22), (40, 36), (34, 40), (20, 41)]), 'black')
    h(rod(P(38), P(L * 0.62), 24, n=26), 'black')
    h(rod(P(L * 0.6), P(L - 12), 8, n=14), 'chrome')
    h(lt([(12, L - 30), (39, L - 30), (39, L - 20), (18, L - 10)]), 'black')
    if lod() < 2:
        h(helix(P(42), P(L - 32), r, 5.4, 6.5, 8, 18), 'spring')
    else:
        h(lt([(r, 42), (r, L - 32)], 14), 'spring')


def drive_side(b, G, teeth, z=98):
    s = b.part('rear-sprocket', G.R)
    x, y = G.R[0], G.R[1]
    s(sprocket(teeth, 15.875, 7).move(x, y, z), 'steel')
    s(ring_copies(join([cyl(9, 14, 'z', (x + 56, y, z - 5), 14), bolt((x + 56, y, z + 5), 'z', 7, 6)]), 6, G.R, start=30), 'alu')
    s(lathe([(20, 0), (74, 0), (74, 5), (66, 8), (20, 8)], 'z', 40, (x, y, z - 13), closed=True), 'black')


def spokes(C, hub, end, start, wide, deep):
    """ten spokes that stand in five loose pairs"""
    return join([arms(C, hub, end, 5, wide, deep, start + k * 15.5, 2.0) for k in (1, -1)])


def on_tank(K, s):
    """a point on the flank of the tank at (x, y)"""
    def f(x, y, l):
        a = K.at_x(x)
        up = y > a[1]
        c = np.clip((y - a[1]) / (a[3] if up else a[4]), -1, 1)
        p = a[5] if up else a[6]
        return np.array([x, y, s * ((a[2]) * (1 - abs(c) ** p) ** (1 / p) + l)])
    return f


def pad(t, K, outline, c, mat='rubber', h=5.4):
    """a rubber knee pad laid on both flanks of the tank"""
    for s in (1, -1):
        o = np.array(smooth_outline(outline, 9))
        c = np.array(c, float)
        f = on_tank(K, s)
        G_ = [[f(*(c + (q - c) * k), l) for q in o] for k, l in ((1, -2), (1, h * 0.37), (0.96, h * 0.8), (0.86, h * 0.93), (0.6, h * 0.96), (0.3, h), (0.02, h))]
        m = grid(G_, close_v=True)
        n = np.cross(m.v[m.f[-3][1]] - m.v[m.f[-3][0]], m.v[m.f[-3][2]] - m.v[m.f[-3][0]])
        if n[2] * s < 0:
            m.f = [q[::-1] for q in m.f]
        t(m, mat)


def ribbed(P, n=60, along=60, ribs=(), depth=4, w=9):
    """a seat skin with stitched channels across it"""
    K = Loft(P)

    def f(G_, t):
        x = G_[..., 0]
        d = np.zeros(x.shape)
        for r in ribs:
            d -= depth * np.exp(-((x - r) / w) ** 2) * np.clip(np.cos(t) * 2.2 + 0.2, 0, 1)
        return d
    return K, K.mesh(n, along, ends=0.6, disp=f if ribs and lod() < 2 else None)


def tail(b, O, tip=(-1050, 674), skin='guard'):
    """end of the bike: cowl, wrapped lamp, plate arm, indicators, and the rail behind the pillion"""
    ox, oy = O
    M_ = lambda m: m.move(ox, oy, 0)
    R_ = lambda f: (lambda m, k: f(M_(m), k))
    r = R_(b.part('rear-mudguard'))
    S = [(-748, 880, 60, 8, 14, 3, 3), (-756, 884, 84, 14, 26, 3, 3), (-800, 888, 84, 22, 32, 3, 3), (-850, 892, 72, 22, 34, 2.8, 3), (-878, 898, 56, 14, 26, 2.6, 2.8), (-888, 902, 30, 6, 10, 2.2, 2.2)]
    r(Loft(S).mesh(36, 26, ends=0.6), skin)
    t = R_(b.part('tail-lamp'))
    # the lens wraps round the lower rear edge of the tail
    K = Loft(S)
    xs = np.linspace(-887.5, -826, seg(12, 6))
    G_ = []
    for x in xs:
        a = np.interp(x, (-888, -826), (48, 118))
        G_.append(Loft.ring(K.at_x(x), np.radians(np.linspace(a, 360 - a, seg(28, 12))), 2.2))
    m = solidify(G_, 5, False)
    c = m.v.mean(0)
    n = surface_normals(np.array(G_))
    if (n[len(xs) // 2, 0] @ (np.array(G_)[len(xs) // 2, 0] - [xs[len(xs) // 2], 892, 0])) < 0:
        m = solidify(G_, 5, True)
    t(m, 'red')
    t(box(70, 8, 130, (-846, 858, 0), 3), 'black')
    # long arm to the number plate
    a = R_(b.part('rear-mudguard'))
    a(bar(spline([(-700, 838, 0), (-800, 836, 0), (-900, 814, 0), (-980, 786, 0), (-1010, 750, 0)], seg(14, 6)), [16, 18, 18, 18, 14], [110, 80, 56, 50, 60], 6), 'plastic')
    a(box(4, 130, 210, (0, 0, 0), 1.5).rot('z', -24).move(-1050, 674, 0), 'glossblack')
    a(box(16, 40, 70, (-1024, 742, 0), 5), 'plastic')
    t(box(10, 22, 66, (-1034, 762, 0), 4, 2), 'red_plain')
    for s in (1, -1):
        blade_blinker(b, 'indicators', (-1006 + ox, 790 + oy), s, 78, -1, 'black', 'lens', 62, 14)
    q = R_(b.part('grab-rail'))
    for k in (1, -1):
        q(bar(spline([(-560, 852, k * 104), (-640, 866, k * 116), (-740, 888, k * 112), (-800, 926, k * 104), (-838, 968, k * 88), (-856, 984, k * 52), (-860, 986, 0)], seg(26, 9)), [34, 40, 40, 34, 26, 24, 24], 11, 5, (0, 1, 0)), 'black')
        q(join([allen((x, y, k * 121), 'z', 8, 6, k) for x, y in ((-638, 850), (-752, 878))]), 'steel')
