"""Royal Enfield Bullet 350, black with gold lines, polished engine and wire wheels. Shape measured from the maker's right side view,
scaled by the published wheelbase; widths, front and left side from the Classic 350, which shares frame, forks and engine. Millimetres."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np
from common import *  # noqa
from enfield import J
from retro import E, G, cockpit, controls, exhaust, frame, front, front_guard, handholds, line_on, pinstripe, rear, saree_guard, wire_wheels, wiring
from triumph import ribbed

GOLD = 0xC9A24A
BLACK = 0x101113
DETAIL = (0.93, 1, 1)
SURF = {
    'paint': ('paint.tank', BLACK, 0.26, 0.1, dict(coat=1)),
    'panel': ('paint.panel', BLACK, 0.26, 0.1, dict(coat=1)),
    'guard': ('paint.guard', BLACK, 0.26, 0.1, dict(coat=1)),
    'accent': ('paint.accent', GOLD, 0.4, 0.2, dict(two=True)),
    'rim': ('paint.rim', 0xE4E6E8, 0.1, 1.0, dict(coat=0.6)),
    'cover': ('cover', 0xD5D7D9, 0.14, 1.0, {}),
    'cast': ('cast', 0x8F9295, 0.5, 0.75, dict(tex='grain', depth=0.4)),
    'exhaust': ('exhaust', 0xE6E8EA, 0.08, 1.0, {}),
    'header': ('header', 0xE6E8EA, 0.08, 1.0, {}),
    'fork': ('fork', 0xB9BCBF, 0.34, 0.9, {}),
    'bar': ('bar', 0xDFE1E3, 0.12, 1.0, {}),
}
# what was read off the picture -> millimetres, once the axles had been found exactly
B = lambda x, y: (1.025 * x + 15.8, 1.025 * y - 12.3)


def make(b):
    wire_wheels(b)
    front(b, 'fork', 'paint', 'chrome', 'short')
    cockpit(b, 'bar', 'black')
    front_guard(b, 'guard', 'black', (892, 606))
    rear_guard(b)
    tank(b)
    seat(b)
    panels(b)
    P = J(b, *E, fins='fin', cover='cover', head_cover='engine', case='cast')
    frame(b)
    rear(b, 'chrome', 'chrome')
    handholds(b, 'black', 'black')
    saree_guard(b)
    exhaust(b, P)
    controls(b, 'black')
    wiring(b)


def rear_guard(b):
    r = b.part('rear-mudguard')
    top = [B(*q) for q in ((-1092, 526), (-1062, 578), (-1010, 652), (-950, 722), (-890, 762), (-800, 778), (-710, 778), (-640, 762), (-570, 724), (-510, 684), (-462, 656))]
    r(guard(top, [84, 87, 88, 88, 88, 88, 88, 88, 86, 82, 76], [34, 70, 88, 94, 94, 94, 94, 90, 80, 64, 44], 2.6, 2.9), 'guard')
    # the pressed bead that follows its lower edge
    bead = spline([B(*q) for q in ((-1040, 566), (-980, 612), (-920, 662), (-870, 688), (-820, 692), (-700, 690), (-640, 676), (-600, 650))], seg(40, 14))
    for s in (1, -1):
        r(tube([(x, y, s * 87) for x, y in bead], 5, 8), 'guard')
    t = b.part('tail-lamp')
    x, y = -1052, 690
    t(box(96, 46, 84, (x + 22, y - 4, 0), 7, 3), 'guard')
    t(box(66, 6, 92, (x + 24, y + 20, 0), 2, 2), 'guard')
    t(box(14, 72, 92, (x - 30, y, 0), 5, 3), 'chrome')
    t(box(40, 62, 82, (x - 52, y, 0), 9, 4), 'red')
    t(box(8, 14, 84, (x - 46, y - 8, 0), 2, 2), 'red_plain')
    for s in (1, -1):
        k = (-1090, 612)
        m = clean(lathe([(0, -30), (11, -29), (22, -18), (27, 0), (28, 8), (26, 10)], 'x', 30)).scale(-1, 1, 1)
        g = clean(lathe([(26, 8), (22, 15), (11, 19), (0, 20)], 'x', 28)).scale(-1, 1, 1)
        i = b.part('indicators')
        i(m.move(k[0], k[1], s * 108), 'chrome')
        i(g.move(k[0], k[1], s * 108), 'lens')
        i(rod((k[0] + 6, k[1], s * 30), (k[0] + 6, k[1], s * 90), 8, n=14), 'black')
    r(bar([(-1064, 636, 0), (-1092, 610, 0), (-1104, 570, 0)], [10, 10, 10], [84, 80, 74], 4), 'black')
    r(box(4, 128, 210, (0, 0, 0), 1.5).rot('z', -10).move(-1114, 516, 0), 'glossblack')
    r(box(4, 24, 70, (0, 0, 0), 1.5).rot('z', -10).move(-1126, 434, 0), 'red_plain')


TANK = [
    (-176, 772, 34, 8, 14, 2.2, 2.2), (-171, 774, 72, 24, 22, 2.1, 2.5), (-156, 780, 100, 40, 32, 2.05, 3), (-124, 790, 118, 64, 43, 2, 3.3),
    (-82, 800, 133, 86, 56, 1.96, 3.6), (-38, 808, 145, 102, 66, 1.94, 3.8), (12, 815, 155, 116, 76, 1.92, 4), (60, 821, 161, 125, 82, 1.92, 4),
    (110, 826, 163, 129, 87, 1.94, 4), (156, 829, 162, 127, 90, 1.96, 4), (198, 831, 157, 119, 91, 2, 3.8), (234, 832, 146, 104, 88, 2.05, 3.5),
    (262, 833, 128, 82, 78, 2.1, 3.2), (284, 833, 102, 56, 62, 2.1, 2.9), (299, 833, 66, 31, 38, 2.1, 2.5), (306, 833, 26, 10, 14, 2, 2),
]


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(TANK)
    t(K.mesh(60, 66, ends=0.75), 'paint')
    F = K.f(np.linspace(0.02, 0.9, seg(60, 22)) * K.L)
    row = np.array([Loft.ring(s, np.array([math.radians(136)]))[0] + [0, -3, 0] for s in F])
    P = np.vstack([row, (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-7, -2), (7, -2), (7, 2), (-7, 2)], (0, 0, 1)), 'paint')
    outer = [B(*q) for q in ((-112, 800), (-100, 830), (-60, 864), (0, 890), (80, 910), (160, 917), (204, 910), (240, 886), (258, 850), (254, 812), (230, 782), (184, 768), (60, 767), (-40, 769), (-92, 780))]
    inner = [B(*q) for q in ((-100, 801), (-90, 826), (-54, 856), (4, 880), (80, 899), (158, 906), (198, 900), (230, 878), (247, 849), (243, 816), (222, 791), (180, 778), (60, 777), (-38, 779), (-84, 788))]
    for s in (1, -1):
        t(pinstripe(K, outer, s, 4.2), 'accent')
        t(pinstripe(K, inner, s, 2.2), 'accent')
    c = b.part('fuel-cap')
    y = K.top(158, 0)[1]
    T = lambda m: m.rot('z', 1).move(158, y - 4, 0)
    c(T(lathe([(0, 0), (47, 0), (49, 3), (47, 7), (42, 9), (38, 14), (30, 17), (0, 18.5)], 'y', 52)), 'chrome')
    c(T(box(32, 5, 12, (4, 18.5, 0), 2.4, 3)), 'chrome')


SEAT = [
    (-164, 822, 60, 10, 22, 2.6, 2.4), (-172, 814, 90, 18, 40, 2.8, 2.6), (-196, 798, 108, 24, 44, 3, 2.8), (-250, 776, 124, 34, 44, 3, 3), (-320, 752, 140, 44, 42, 3, 3),
    (-390, 736, 150, 50, 42, 3, 3), (-440, 732, 152, 51, 44, 3, 3), (-480, 736, 150, 56, 46, 3, 3), (-516, 750, 144, 64, 50, 3, 3), (-544, 768, 136, 76, 54, 3, 3),
    (-566, 786, 128, 80, 56, 3, 3), (-582, 802, 118, 74, 54, 3, 3), (-592, 812, 96, 56, 42, 2.6, 2.6), (-598, 816, 60, 26, 24, 2.2, 2.2),
]
PILLION = [
    (-586, 822, 80, 40, 40, 2.8, 2.8), (-591, 822, 108, 56, 64, 3.4, 3.4), (-604, 824, 118, 62, 76, 3.8, 3.8), (-680, 832, 122, 58, 66, 4, 4), (-780, 840, 122, 57, 60, 4, 4),
    (-880, 844, 118, 59, 62, 4, 4), (-918, 846, 110, 56, 62, 3.8, 3.8), (-932, 846, 94, 46, 54, 3.2, 3.2), (-938, 844, 56, 24, 30, 2.4, 2.4),
]


def seat(b):
    s = b.part('seat')
    K, m = ribbed(SEAT, 52, 76, (-252, -304, -356, -408, -460, -510), 5, 7)
    s(m, 'seat')
    p = b.part('pillion-seat')
    Q_ = Loft(PILLION)
    p(Q_.mesh(52, 40, ends=0.7), 'seat')
    for k in (1, -1):
        p(tube([Loft.ring(Q_.at_x(x), np.array([math.radians(58)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-596, -932, seg(30, 10))], 1.2, 5), 'stitch')
        s(tube([Loft.ring(K.at_x(x), np.array([math.radians(120)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-184, -586, seg(34, 12))], 1.2, 5), 'stitch')
    g = b.part('grab-rail')
    P = [(-752, 798, 126), (-880, 797, 126), (-904, 818, 124), (-940, 904, 118), (-956, 928, 104), (-960, 934, 60), (-960, 934, 0)]
    R = round_path(P, [30, 60, 30, 26, 40], 7)
    g(tube(np.vstack([R * [1, 1, -1], R[::-1][1:]]), 8, 14, cap=True), 'chrome')
    for s_ in (1, -1):
        g(join([bolt((x, 798, s_ * 133), 'z', 10, 8, s_) for x in (-768, -824)]), 'chrome')


PANEL = [B(*q) for q in ((-516, 572), (-506, 594), (-480, 612), (-400, 640), (-322, 666), (-300, 666), (-284, 644), (-282, 590), (-294, 510), (-322, 448), (-344, 430), (-368, 436), (-440, 490), (-504, 542))]
LINE = [B(*q) for q in ((-486, 576), (-478, 588), (-390, 622), (-366, 626), (-352, 602), (-330, 590), (-304, 588), (-306, 560), (-318, 500), (-338, 462), (-352, 454), (-376, 466), (-440, 514), (-482, 552))]


def panels(b):
    p = b.part('side-panels')
    K = [(0, 0), (0, 16), (3, 26), (9, 34), (20, 40), (40, 44), (90, 46)]
    a = b.part('airbox')
    for s in (1, -1):
        o = smooth_outline(PANEL, 9)
        p(pillow(o, K, 100, (-370, 556), 12, s), 'panel')
        p(line_on(o, K, 100, LINE, s, 3), 'accent')
        k = B(-312, 640)
        p(cyl(27, 5, 'z', (*k, s * 138), 32), 'panel')
        p(cyl(19, 14, 'z', (*k, s * 143), 30), 'chrome')
        p(box(5, 16, 3, (*k, s * 151), 1), 'dark')
        # square boxes instead of the Classic's ovals, with a bright upper edge
        x0, y0 = B(-228, 524)
        x1, y1 = B(-104, 716)
        q = rounded([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 12, 4)
        a(side(dome(q, [(0, 0), (0, 40), (3, 48), (8, 52), (11, 53)], 82), s), 'panel')
        a(side(box(x1 - x0 - 8, 9, 52, ((x0 + x1) / 2, y1 - 3, 108), 4, 3), s), 'chrome')
    a(box(118, 180, 160, (-155, 622, 0), 14, 3), 'plastic')
    a(tube(spline([(-90, 644, 0), (-104, 641, 0), (-120, 636, 0)]), [29, 32, 36], 22), 'rubber')
    a(tube(spline([(-210, 610, 0), (-250, 600, 0), (-290, 590, 0)]), [44, 46, 44], 22), 'plastic')
    c = b.part('throttle-cover')
    for s in (1, -1):
        c(plate(rounded([(-84, 700), (-52, 704), (-48, 630), (-78, 622)], 8), 7, 2, z=s * 62), 'black')
