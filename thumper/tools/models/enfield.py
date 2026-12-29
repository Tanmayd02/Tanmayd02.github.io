"""Royal Enfield's J engine, shared by the Meteor, Classic, Bullet and Hunter 350. Shape measured from both side views of the
Classic 350, scaled by its wheelbase. Drawn round the crankshaft: u forward, v up; J(b, cx, cy) puts it into a bike."""
import math

import numpy as np

import kit
from common import *  # noqa

CLUTCH = [(-205, 12), (-203, 52), (-186, 84), (-152, 110), (-95, 118), (-36, 111), (-4, 98), (52, 80), (88, 58), (117, 28), (126, -4), (119, -40), (86, -72), (62, -103), (34, -121), (-60, -118), (-168, -100), (-196, -40)]
CLUTCH_BOLTS = [(-190, 72), (-152, 104), (-92, 112), (-43, 105), (-5, 94), (51, 74), (85, 54), (115, 22), (111, -34), (69, -68), (44, -109), (-165, -88), (-190, -35)]
GENERATOR = [(119, 37), (105, 74), (48, 97), (-24, 97), (-58, 116), (-88, 150), (-118, 166), (-149, 153), (-155, 122), (-137, 82), (-112, 47), (-104, -3), (-102, -62), (-86, -92), (-12, -102), (54, -96), (88, -64), (112, -14)]
GENERATOR_BOLTS = [(99, 72), (44, 95), (-14, 101), (-63, 128), (-112, 155), (-142, 132), (-120, 78), (-99, 18), (-94, -38), (-72, -86), (-20, -95), (53, -87), (85, -53), (99, 0), (100, 50)]
SPROCKET = [(-110, -13), (-117, 47), (-136, 84), (-170, 98), (-214, 95), (-238, 76), (-240, 46), (-229, 16), (-231, -44), (-214, -64), (-110, -64)]


def J(b, cx, cy, fins='engine', cover='cover', head_cover='cover', plug_side=1):
    O = lambda pts: [(cx + u, cy + v) for u, v in pts]
    P = lambda u, v, z=0: (cx + u, cy + v, z)
    flat = lambda m, v: m.rot('x', -90).move(cx, cy + v, 0)  # a plate drawn (u, z) laid across the cylinder at height v
    # ---- cases
    c = b.part('crankcase')
    c(plate(smooth_outline(O([(108, -20), (96, 60), (66, 96), (62, 118), (-62, 118), (-90, 160), (-150, 168), (-196, 116), (-214, 60), (-222, -20), (-206, -90), (-150, -112), (40, -112), (90, -80)]), 12), 150, 8, res=3), 'engine')
    c(plate(rounded(O([(70, -86), (60, -140), (30, -153), (-150, -153), (-172, -136), (-176, -86)]), 14), 132, 6), 'engine')
    if lod() == 0:
        c(join([box(196, 4, 139, P(-54, -96 - i * 12), 1) for i in range(4)]), 'engine')
    c(flat(plate([(x, z) for x, z in rrect(166, 150, 26, 6)], 9, 2), 118), 'engine')
    c(join([flat(plate(rrect(182 - i * 8, 148, 24, 6), 4, 1), 98 + i * 7).move(-4 + i * 2, 0, 0) for i in range(3)]), 'engine')
    c(plate(smooth_outline(O([(109.5, -20), (97.5, 60), (67, 97), (62, 119), (-62, 119), (-90, 161.5), (-150, 169.5), (-197.5, 117), (-215.5, 60), (-223.5, -20), (-207, -91), (-150, -113.5), (40, -113.5), (91, -81)]), 12), 3, 0.6), 'dark')
    c(cyl(12, 12, 'y', P(-34, -157, 20), 6), 'steel')
    # ---- right: clutch cover
    k = b.part('clutch-cover')
    o = smooth_outline(O(CLUTCH), 9)
    k(pillow(o, [(0, 0), (0, 10), (2, 12), (6, 12.4), (8, 15), (11, 34), (17, 46), (27, 53), (46, 57), (80, 57)], 74, P(-40, 0)[:2], 15), cover)
    D = P(-118, 19)
    k(lathe([(0, 0), (74, 0), (74, 6), (71, 22), (66, 27), (60, 29), (0, 30.5)], 'z', 72, (D[0], D[1], 122)), cover)
    k(lathe([(60, 29), (61.5, 29.6), (60.5, 30.6), (59, 30)], 'z', 72, (D[0], D[1], 122), closed=True), cover)
    F = P(10, 39)
    k(lathe([(0, 0), (36, 0), (36, 10), (33, 13), (0, 14)], 'z', 48, (F[0], F[1], 124)), cover)
    k(lathe([(0, 13), (31, 13), (31.6, 12), (31.6, 15.5), (30, 17), (0, 18)], 'z', 48, (F[0], F[1], 124)), cover)
    for u, v in ((-22, 74), (43, 53), (-9, 5)):
        k(cyl(9.5, 14, 'z', P(u, v, 128), 18), cover)
        k(allen(P(u, v, 135), 'z', 6, 5), 'steel')
    k(cyl(11, 40, 'y', P(-122, 96, 112), 20), cover)
    k(cyl(13.5, 6, 'y', P(-122, 77, 112), 20), cover)
    k(cyl(7, 18, 'y', P(-122, 124, 112), 14), 'steel')
    k(bar([P(-122, 128, 112), P(-104, 127, 108), P(-84, 126, 106)], [12, 11, 10], [7, 6, 6], 2, (0, 1, 0)), 'steel')
    k(cyl(12, 5, 'z', P(-65, -92, 126), 24), 'steel')
    k(cyl(9.5, 6, 'z', P(-65, -92, 126.6), 20), 'glass')
    k(join([cyl(9.5, 14, 'z', P(u, v, 80), 16) for u, v in CLUTCH_BOLTS]), cover)
    k(join([bolt(P(u, v, 87), 'z', 5.5, 5) for u, v in CLUTCH_BOLTS]), 'steel')
    # ---- left: generator, and the cover over the front sprocket
    g = b.part('alternator-cover')
    o = smooth_outline(O(GENERATOR), 9)
    g(pillow(o, [(0, 0), (0, 10), (2, 12), (6, 12.4), (8, 15), (13, 32), (21, 46), (33, 54), (48, 57), (90, 57)], 74, P(-62, 58)[:2], 16, -1), cover)
    q = P(-5, -6)
    g(side(lathe([(0, 0), (29, 0), (28, 4.5), (25, 5.5), (17, 5), (15, 3.4), (0, 3)], 'z', 48, (q[0], q[1], 130)), -1), cover)
    g(side(lathe([(0, 3), (12.5, 3), (12.5, 6), (10, 7), (6.5, 7), (6, 4), (0, 4)], 'z', 36, (q[0], q[1], 130)), -1), 'dark')
    g(side(dome(rounded(O(SPROCKET), [16, 20, 30, 34, 34, 24, 20, 20, 24, 18, 14], 5), [(0, 0), (0, 40), (2, 46), (6, 49), (12, 50)], 74, 1), -1), cover)
    g(join([side(cyl(9.5, 14, 'z', P(u, v, 80), 16), -1) for u, v in GENERATOR_BOLTS]), cover)
    g(join([side(bolt(P(u, v, 87), 'z', 5.5, 5), -1) for u, v in GENERATOR_BOLTS]), 'steel')
    g(side(bolt(P(-173, 90, 122), 'z', 5.5, 5), -1), 'steel')
    # ---- barrel: nine black fins, a little wider upwards
    y = b.part('cylinder')
    H = np.linspace(138, 214, 10)
    t = np.linspace(0, 1, 10)
    fin_stack(y, flat, H, 78 + 14 * t ** 0.6, 66 + 10 * t ** 0.6, 20 + 8 * t, 2.6, 'engine')
    y(flat(plate(rrect(150, 128, 18, 5), 14, 1.5), 126), 'engine')
    y(flat(plate(rrect(132, 112, 26, 6), 92, 0.5), 172), 'engine')
    y(join([rod(P(u, 118, z), P(u * 1.05, 218, z * 1.02), 6.5, n=10) for u in (-56, 56) for z in (-50, 50)]), 'engine')
    y(cyl(9, 26, 'x', P(-104, 210, -46), 16), 'engine')
    # ---- head: the upper fins are split by the plug recess on the right
    h = b.part('cylinder-head')
    HH = np.linspace(230, 304, 9)
    XX = np.array([112, 117, 121, 123, 124, 124, 122, 119, 116])
    for i, (v, x) in enumerate(zip(HH, XX)):
        if i < 4 or lod() == 2:
            fin_stack(h, flat, [v], [x], [82], [28], 3.4, 'engine', edge=fins)
        else:
            fin_split(h, flat, v, x, 82, 28, 3.4, fins, 24, 34)
    h(flat(plate(rrect(182, 126, 24, 6), 82, 2), 268), 'engine')
    h(flat(plate(rrect(66, 150, 8, 4), 60, 3), 256).move(4, 0, -9), 'engine')
    p = P(128, 262, 34)
    h(cyl(30, 34, 'x', p, 30, bev=3), 'engine')
    h(join([cyl(6, 18, 'x', (p[0] + 20, p[1] + s * 30, p[2]), 10) + bolt((p[0] + 29, p[1] + s * 30, p[2]), 'x', 6, 5) for s in (1, -1)]), 'steel')
    h(cyl(30, 30, 'x', P(-126, 262, 0), 28, bev=3), 'engine')
    # ---- cam cover, with the step for the plug
    v = b.part('head-cover')
    o = rrect(216, 150, 52, 9)
    v(flat(dome(o, [(0, 0), (0, 9), (3, 16), (10, 26), (22, 33), (38, 36), (52, 36.6)]), 308), head_cover)
    v(flat(dome(rrect(70, 26, 6, 3, (-10, 0)), [(0, 0), (0, 5), (2, 7)]), 342), head_cover)
    v(join([bolt(P(u, 318, z * 74), 'z', 6, 6, z) for u in (-18, 24) for z in (1, -1)]), 'steel')
    s = b.part('spark-plug')
    a, e = np.array(P(4, 250, 62)), np.array(P(4, 292, 92))
    d = (e - a) / np.linalg.norm(e - a)
    s(rod(a, a + d * 14, 6, n=12), 'steel')
    s(rod(a + d * 12, a + d * 22, 10.5, n=6), 'steel')
    s(rod(a + d * 20, a + d * 66, 9.5, 11, 16), 'rubber')
    s(tube(spline([a + d * 64, a + d * 84 + [0, 8, 0], P(-12, 346, 78), P(-44, 356, 40)]), 3.8, 8), 'wire')
    m = b.part('starter-motor')
    m(cyl(27, 96, 'z', P(-124, 146, 26), 30, bev=4), 'engine')
    m(lathe([(0, 0), (27, 0), (27, 6), (22, 16), (10, 20), (0, 20)], 'z', 32, P(-124, 146, 72)), 'engine')
    m(cyl(7, 14, 'y', P(-124, 178, 40), 10), 'steel')
    m(rod(P(-124, 184, 40), P(-160, 210, 46), 4, n=8), 'rubber')
    # ---- throttle body between head and air box
    f = b.part('throttle-body')
    f(cyl(28, 26, 'x', P(-150, 262), 28), 'rubber')
    f(torus(29, 2.4, 'x', P(-148, 262), 32, 8), 'steel')
    f(cyl(30, 46, 'x', P(-184, 262), 32), 'alu')
    f(cyl(29, 22, 'x', P(-216, 262), 28), 'rubber')
    f(box(30, 40, 24, P(-184, 262, 38), 5), 'black')
    return P


def fin_stack(add, flat, H, X, Z, R, t, mat, edge=None, hole=38):
    for v, x, z, r in zip(H, X, Z, R):
        o = rrect(x * 2, z * 2, r, 8)
        if lod() == 2:
            add(flat(plate(o, t * 2, 0), v), mat)
            continue
        add(flat(plate(o, t, 0.7 if lod() == 0 else 0, [circle(hole, 28)] if lod() == 0 else (), res=1), v), mat)
        if edge and edge != mat:
            add(flat(rim_of(rrect(x * 2 + 0.9, z * 2 + 0.9, r + 0.4, 8), t * 0.68), v), edge)


def rim_of(o, t):
    """the machined edge of a fin"""
    P = np.array([(p[0], p[1], 0) for p in o])
    m = grid([[*(P + [0, 0, -t / 2])], [*(P + [0, 0, t / 2])]], close_v=True)
    m.f = [q[::-1] for q in m.f]
    return m


def fin_split(add, flat, v, x, z, r, t, edge, gap, deep):
    """a fin with a notch in its right side, from u = 4 - gap to 4 + gap"""
    o = rrect(x * 2, z * 2, r, 8)
    a, e = 4 - gap, 4 + gap
    # in the plate's own plane the bike's right (+z) is -y once it is laid flat
    P = [p for p in o if not (a < p[0] < e and p[1] < -z + 2)]
    i = max(range(len(P)), key=lambda k: math.dist(P[k], P[(k + 1) % len(P)]) if P[k][1] < -z + 2 and P[(k + 1) % len(P)][1] < -z + 2 else -1)
    left = P[i][0] < P[(i + 1) % len(P)][0]
    n = [(a, -z), (a, -z + deep), (e, -z + deep), (e, -z)]
    P = P[: i + 1] + (n if left else n[::-1]) + P[i + 1:]
    add(flat(plate(P, t, 0.6 if lod() == 0 else 0, res=1), v), 'engine')
    if edge != 'engine':
        add(flat(rim_of(P, t * 0.68), v), edge)


def header(b, P, path, r=22, mat='header'):
    """from the exhaust port forward, down and back under the engine"""
    h = b.part('exhaust-header')
    p = P(128, 262, 34)
    h(cyl(33, 9, 'x', (p[0] + 24, p[1], p[2]), 30, bev=2), 'steel')
    h(tube(spline([(p[0] + 16, p[1], p[2]), *path], seg(64, 20)), r, 24), mat)
