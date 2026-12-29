"""Royal Enfield Classic 350, green with gold lines, polished engine and wire wheels. Shape measured from the maker's 36-frame
turntable, scaled by the published wheelbase. The pillion seat is an estimate: the turntable shows the single seat. Millimetres."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np
from common import *  # noqa
from enfield import J
from retro import E, G, cockpit, controls, exhaust, frame, front, front_guard, handholds, line_on, pinstripe, rear, saree_guard, wire_wheels, wiring
from triumph import on_tank, pad

GOLD = 0xC9A24A
DETAIL = (0.93, 1, 1)
SURF = {
    'paint': ('paint.tank', 0x1D3A2B, 0.3, 0.3, dict(coat=1)),
    'panel': ('paint.panel', 0x1D3A2B, 0.3, 0.3, dict(coat=1)),
    'guard': ('paint.guard', 0x1D3A2B, 0.3, 0.3, dict(coat=1)),
    'accent': ('paint.accent', GOLD, 0.4, 0.2, dict(two=True)),
    'rim': ('paint.rim', 0xE4E6E8, 0.1, 1.0, dict(coat=0.6)),
    'seat': ('paint.seat', 0x3F2718, 0.72, 0.0, dict(tex='leather', depth=0.55)),
    'cover': ('cover', 0xD5D7D9, 0.14, 1.0, {}),
    'cast': ('cast', 0x8F9295, 0.5, 0.75, dict(tex='grain', depth=0.4)),
    'exhaust': ('exhaust', 0xE6E8EA, 0.08, 1.0, {}),
    'header': ('header', 0xE6E8EA, 0.08, 1.0, {}),
    'fork': ('fork', 0xA9ACAF, 0.36, 0.9, {}),
    'bar': ('bar', 0xDFE1E3, 0.12, 1.0, {}),
}


def make(b):
    wire_wheels(b)
    front(b, 'fork', 'paint', 'chrome', 'stalk', True)
    cockpit(b, 'bar', 'chrome')
    front_guard(b, 'guard', 'chrome')
    rear_guard(b)
    tank(b)
    seat(b)
    panels(b)
    P = J(b, *E, fins='fin', cover='cover', head_cover='engine', case='cast')
    frame(b)
    rear(b, 'black')
    handholds(b, 'chrome', 'chrome')
    saree_guard(b)
    exhaust(b, P)
    controls(b)
    wiring(b)


def rear_guard(b):
    r = b.part('rear-mudguard')
    r(guard([(-1072, 420), (-1064, 490), (-1040, 565), (-1000, 632), (-950, 692), (-880, 742), (-800, 773), (-710, 785), (-640, 779), (-560, 754), (-490, 714), (-440, 672)],
            [70, 80, 84, 86, 87, 87, 87, 87, 87, 86, 84, 78], [50, 72, 78, 80, 80, 80, 80, 80, 78, 72, 62, 48], 2.6, 2.6), 'guard')
    t = b.part('tail-lamp')
    o = (-1000, 642, 0)
    t(lathe([(0, 74), (30, 70), (40, 40), (44, 0), (46, -50)], 'x', 48, o), 'guard')
    t(lathe([(44, -44), (49, -46), (50, -58), (48, -64), (43, -64), (42, -50)], 'x', 48, o, closed=True), 'chrome')
    t(clean(lathe([(43.5, 0), (40, 12), (27, 18), (0, 20)], 'x', 44)).scale(-1, 1, 1).move(o[0] - 60, o[1], 0), 'red')
    for s in (1, -1):
        round_blinker(b, 'indicators', (-1046, 606), s, 186, 28, 38, -1, 7, 'black', 'lens', 20)
    r(bar([(-1050, 590, 0), (-1082, 574, 0), (-1090, 540, 0)], [10, 10, 10], [90, 80, 70], 4), 'black')
    r(box(4, 128, 210, (0, 0, 0), 1.5).rot('z', -7).move(-1096, 506, 0), 'glossblack')
    r(box(4, 24, 70, (0, 0, 0), 1.5).rot('z', -7).move(-1100, 424, 0), 'red_plain')


TANK = [
    (-178, 776, 34, 8, 14, 2.2, 2.2), (-173, 778, 70, 24, 24, 2.1, 2.5), (-158, 784, 98, 34, 32, 2.05, 3), (-126, 794, 118, 52, 44, 2, 3.3),
    (-84, 804, 133, 70, 58, 1.96, 3.6), (-40, 814, 145, 82, 71, 1.94, 3.8), (10, 822, 155, 97, 82, 1.92, 4), (60, 830, 162, 109, 91, 1.92, 4),
    (110, 836, 165, 113, 98, 1.94, 4), (160, 840, 165, 112, 103, 1.96, 4), (205, 843, 161, 108, 106, 2, 3.8), (244, 845, 149, 98, 104, 2.05, 3.5),
    (274, 846, 130, 79, 92, 2.1, 3.2), (296, 846, 102, 54, 72, 2.1, 2.9), (311, 846, 66, 30, 44, 2.1, 2.5), (318, 846, 26, 10, 14, 2, 2),
]
PAD = [(-134, 788), (-112, 814), (-70, 846), (-22, 870), (12, 879), (28, 872), (32, 850), (24, 816), (8, 786), (-10, 775), (-70, 776)]


def tank(b):
    t = b.part('fuel-tank')
    K = Loft(TANK)
    t(K.mesh(60, 66, ends=0.75), 'paint')
    F = K.f(np.linspace(0.02, 0.9, seg(60, 22)) * K.L)
    row = np.array([Loft.ring(s, np.array([math.radians(136)]))[0] + [0, -3, 0] for s in F])
    P = np.vstack([row, (row * [1, 1, -1])[::-1]])
    t(sweep(spline(P, seg(96, 40)), [(-6, -2), (6, -2), (6, 2), (-6, 2)], (0, 0, 1)), 'paint')
    for s in (1, -1):
        t(pinstripe(K, [(-146, 790), (-118, 824), (-66, 862), (0, 894), (80, 914), (170, 916), (230, 900), (268, 862), (276, 820), (256, 784), (210, 768), (80, 764), (-60, 768), (-126, 774)], s, 3.4), 'accent')
        t(pinstripe(K, [(-138, 791), (-112, 820), (-62, 855), (0, 886), (80, 906), (168, 908), (224, 893), (259, 860), (266, 822), (249, 791), (207, 776), (80, 772), (-60, 775), (-120, 781)], s, 1.6), 'accent')
    pad(t, K, PAD, (-46, 822), 'rubber', 5)
    if lod() == 0:
        for s in (1, -1):
            f = on_tank(K, s)
            for i in range(8):
                y = 790 + i * 10
                x0, x1 = np.interp(y, (788, 814, 846, 870), (-112, -96, -54, -8)), np.interp(y, (786, 816, 850, 872), (2, 14, 22, 18))
                t(tube([f(x, y + (x - x0) * 0.04, 6.2) for x in np.linspace(x0, x1, 9)], 1.6, 6), 'rubber')
    c = b.part('fuel-cap')
    y = K.top(160, 0)[1]
    T = lambda m: m.rot('z', 1).move(160, y - 4, 0)
    c(T(lathe([(0, 0), (47, 0), (49, 3), (47, 7), (42, 9), (38, 14), (30, 17), (0, 18.5)], 'y', 52)), 'chrome')
    c(T(box(32, 5, 12, (4, 18.5, 0), 2.4, 3)), 'chrome')


SEAT = [
    (-160, 804, 58, 22, 24, 2.6, 2.4), (-166, 802, 88, 34, 36, 2.6, 2.6), (-184, 798, 104, 42, 40, 2.5, 2.8), (-230, 784, 124, 52, 44, 2.5, 2.8),
    (-290, 774, 146, 53, 50, 2.5, 2.7), (-350, 770, 162, 57, 52, 2.5, 2.6), (-400, 772, 170, 63, 54, 2.5, 2.6), (-440, 780, 168, 68, 50, 2.5, 2.6),
    (-478, 792, 156, 68, 42, 2.6, 2.6), (-506, 804, 136, 58, 34, 2.6, 2.6), (-522, 812, 106, 40, 26, 2.4, 2.4), (-529, 816, 60, 18, 14, 2.2, 2.2),
]
PILLION = [
    (-552, 812, 70, 18, 16, 2.6, 2.6), (-558, 812, 98, 28, 22, 3, 3), (-576, 814, 112, 34, 26, 3.4, 3.2), (-640, 820, 118, 36, 28, 3.6, 3.4), (-720, 824, 116, 36, 28, 3.6, 3.4),
    (-776, 824, 106, 34, 26, 3.4, 3.2), (-800, 822, 90, 26, 20, 3, 3), (-812, 820, 54, 12, 12, 2.4, 2.4),
]


def seat(b):
    s = b.part('seat')
    K = Loft(SEAT)
    s(K.mesh(52, 58, ends=0.7), 'seat')
    for k in (1, -1):
        s(tube([Loft.ring(K.at_x(x), np.array([math.radians(46)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-178, -512, seg(34, 12))], 1.2, 5), 'stitch')
    p = b.part('pillion-seat')
    Q_ = Loft(PILLION)
    p(Q_.mesh(48, 44, ends=0.7), 'seat')
    for k in (1, -1):
        p(tube([Loft.ring(Q_.at_x(x), np.array([math.radians(50)]), 0.5)[0] * [1, 1, k] for x in np.linspace(-566, -802, seg(26, 10))], 1.2, 5), 'stitch')
        p(tube(round_path([(-590, 700, k * 96), (-600, 776, k * 88), (-690, 792, k * 86), (-790, 792, k * 76)], [30, 30]), 7, 10), 'black')
    p(box(200, 12, 170, (-682, 794, 0), 4), 'plastic')


PANEL = [(-496, 588), (-490, 606), (-466, 626), (-400, 652), (-306, 680), (-274, 680), (-256, 660), (-251, 620), (-254, 550), (-264, 488), (-282, 456), (-312, 450), (-354, 470), (-424, 512), (-482, 556)]


def panels(b):
    p = b.part('side-panels')
    K = [(0, 0), (0, 16), (3, 26), (9, 34), (20, 40), (40, 44), (90, 46)]
    a = b.part('airbox')
    for s in (1, -1):
        o = smooth_outline(PANEL, 9)
        p(pillow(o, K, 100, (-344, 580), 12, s), 'panel')
        inner = [(-474, 588), (-462, 604), (-398, 630), (-326, 650), (-300, 624), (-276, 610), (-272, 580), (-278, 520), (-292, 480), (-312, 474), (-350, 490), (-418, 530), (-466, 566)]
        p(line_on(o, K, 100, inner, s, 3), 'accent')
        p(cyl(26, 5, 'z', (-288, 646, s * 138), 32), 'black')
        p(cyl(19, 12, 'z', (-288, 648, s * 142), 30), 'chrome')
        p(box(5, 16, 3, (-288, 648, s * 149), 1), 'dark')
        # the oval covers on both sides, in front of the panels
        o = [(-146 + 75 * math.cos(t), 623 + 102 * math.sin(t)) for t in np.linspace(0, TAU, seg(64, 26), endpoint=False)]
        a(pillow(o, [(0, 0), (0, 40), (2, 46), (7, 51), (16, 55), (40, 58), (80, 60)], 84, (-146, 623), 11, s), 'panel')
        a(side(sweep([(x, y, 128) for x, y in o], [(-2, -3), (2, -3), (2.6, 0), (2, 3), (-2, 3)], (0, 0, 1)), s), 'chrome')
    a(cyl(66, 170, 'z', (-146, 623, 0), 40), 'plastic')
    a(tube(spline([(-90, 644, 0), (-110, 640, 0), (-130, 632, 0)]), [29, 32, 36], 22), 'rubber')
    c = b.part('throttle-cover')
    for s in (1, -1):
        c(plate(rounded([(-86, 700), (-52, 704), (-48, 630), (-78, 622)], 8), 7, 2, z=s * 62), 'black')
