"""Pieces of houses, shops and towers: modelled small, lit by an open sky, photographed straight on.
Each piece is taken twice, by day and with its lights on, and packed into one picture.
Run: python walls.py <out folder> [only,these]      writes walls.webp, walls-lit.webp, walls.json"""
import sys, os, math, json, random
import numpy as np, cv2, bpy

OUT, ONLY = sys.argv[1], (sys.argv[2].split(',') if len(sys.argv) > 2 else None)
TMP = '/tmp/walls'
os.makedirs(TMP, exist_ok=True)
D = bpy.data
rnd = random.Random(1)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 28
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    w = D.worlds.new('w')
    s.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    # bright above, warm and darker below, a soft skyline to be mirrored in the glass
    tc, sep, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    mp = n.new('ShaderNodeMapRange')
    mp.inputs[1].default_value, mp.inputs[2].default_value = -1, 1
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = .4, (.19, .16, .13, 1)
    e[1].position, e[1].color = 1, (.75, .86, 1.05, 1)
    for p, c in ((.5, (.3, .27, .23, 1)), (.56, (.42, .4, .37, 1)), (.62, (.95, .95, .92, 1))):
        q = e.new(p)
        q.color = c
    l.new(tc.outputs['Generated'], sep.inputs[0])
    l.new(sep.outputs[2], mp.inputs[0])
    l.new(mp.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], n['Background'].inputs[0])
    return s


MATS = {}


def mat(name, c, rough=.8, metal=0, dirt=.25, scale=6, glow=0, bump=0):
    if name in MATS:
        return MATS[name]
    m = D.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    tc = n.new('ShaderNodeTexCoord')
    nz = n.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 9
    nz.inputs['Roughness'].default_value = .68
    l.new(tc.outputs['Object'], nz.inputs['Vector'])
    mx = n.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs[6].default_value = (*c, 1)
    mx.inputs[7].default_value = (*[x * (1 - dirt * 1.6) * k for x, k in zip(c, (1, .95, .86))], 1)
    rm = n.new('ShaderNodeMapRange')
    rm.inputs[1].default_value, rm.inputs[2].default_value = .42, .72
    l.new(nz.outputs[0], rm.inputs[0])
    l.new(rm.outputs[0], mx.inputs[0])
    l.new(mx.outputs[2], b.inputs['Base Color'])
    if bump:
        bp = n.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = .01
        l.new(nz.outputs[0], bp.inputs['Height'])
        l.new(bp.outputs[0], b.inputs['Normal'])
    if glow:
        b.inputs['Emission Color'].default_value = (*c, 1)
        b.inputs['Emission Strength'].default_value = glow
        m['glow'] = glow
    MATS[name] = m
    return m


def glass(name='glass', tint=(.55, .62, .62), keep=.86):
    if name in MATS:
        return MATS[name]
    m = D.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.remove(n['Principled BSDF'])
    fr, gl, tr, mx = n.new('ShaderNodeFresnel'), n.new('ShaderNodeBsdfGlossy'), n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader')
    ad = n.new('ShaderNodeMath')
    ad.inputs[1].default_value = 1 - keep
    gl.inputs['Roughness'].default_value = .02
    tr.inputs[0].default_value = (*tint, 1)
    l.new(fr.outputs[0], ad.inputs[0])
    l.new(ad.outputs[0], mx.inputs[0])
    l.new(tr.outputs[0], mx.inputs[1])
    l.new(gl.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], n['Material Output'].inputs[0])
    MATS[name] = m
    return m


def box(x, z, w, h, y, d, m, bev=.004, rot=0):
    """left, bottom, width, height; y is how far its front is behind the wall face, d how deep it is"""
    a, b, c = w / 2, d / 2, h / 2
    o = put([(sx * a, sy * b, sz * c) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)],
            [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, (x + a, y + b, z + c))
    o.rotation_euler[1] = rot
    if bev:
        q = o.modifiers.new('b', 'BEVEL')
        q.width, q.segments = min(bev, w / 3, h / 3, d / 3), 2
    return o


def put(vs, fs, m, at, smooth=False):
    """straight into the scene: the usual way of adding shapes gets slower with every one"""
    me = D.meshes.new('m')
    me.from_pydata(vs, [], fs)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(m)
    o = D.objects.new('o', me)
    o.location = at
    bpy.context.scene.collection.objects.link(o)
    return o


def drum(r, L, m, at, n=10, turn=(0, 0, 0)):
    a = [i * 2 * math.pi / n for i in range(n)]
    vs = [(r * math.cos(q), r * math.sin(q), s * L / 2) for s in (-1, 1) for q in a]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    o = put(vs, fs, m, at, True)
    o.rotation_euler = turn
    return o


def rod(x0, z0, x1, z1, r, y, m):
    return drum(r, math.hypot(x1 - x0, z1 - z0), m, ((x0 + x1) / 2, y, (z0 + z1) / 2), 10, (0, math.atan2(x1 - x0, z1 - z0), 0))


def ball(r, m, at, sc=(1, 1, 1)):
    n, k = 20, 12
    vs = [(r * sc[0] * math.sin(p) * math.cos(q), r * sc[1] * math.sin(p) * math.sin(q), r * sc[2] * math.cos(p))
          for p in [i * math.pi / k for i in range(k + 1)] for q in [j * 2 * math.pi / n for j in range(n)]]
    fs = [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(k) for j in range(n)]
    return put(vs, fs, m, at, True)


LAMPS = []


def lamp(x, z, y, w=.8, power=60, c=(1, .82, .58)):
    l = D.lights.new('l', 'AREA')
    l.size, l.color = w, c
    o = D.objects.new('l', l)
    o.location = (x, y, z)
    bpy.context.scene.collection.objects.link(o)
    LAMPS.append((l, power))
    l.energy = 0


ALU = lambda: mat('alu', (.62, .63, .62), .4, .6, .12)
WHITE = lambda: mat('white', (.8, .79, .75), .6, 0, .16)
BROWN = lambda: mat('brown', (.17, .1, .06), .5, 0, .3)
STEEL = lambda: mat('steel', (.6, .61, .62), .25, 1, .1)
IRON = lambda: mat('iron', (.05, .05, .055), .5, .3, .2)
SILL = lambda: mat('sill', (.55, .5, .45), .35, 0, .3)
DARK = lambda: mat('dark', (.02, .02, .022), .9)


def room(w, h, deep=1.6, wall=(.62, .52, .4)):
    m = mat('room%g' % wall[0], wall, .9)
    box(-1, -.5, w + 2, h + 1, deep, .05, m, 0)
    box(-1, -.55, w + 2, .05, .1, deep, mat('floor', (.4, .34, .28), .5), 0)
    box(-1, h + .4, w + 2, .05, .1, deep, m, 0)


def surround(x, z, w, h, W, H, m, y=0, d=.22):
    """the wall round an opening"""
    box(-.02, -.02, x + .02, H + .04, y, d, m, 0)
    box(x + w, -.02, W - x - w + .02, H + .04, y, d, m, 0)
    box(x, -.02, w, z + .02, y, d, m, 0)
    box(x, z + h, w, H - z - h + .02, y, d, m, 0)


def curtain(x, z, w, h, y, c):
    m = mat('cur%.3f%.3f' % (c[0], c[2]), c, .95, 0, .1, 20)
    n = max(3, int(w / .07))
    for i in range(n):
        drum(w / n * .62, h, m, (x + (i + .5) * w / n, y + .02 * math.sin(i * 2.1), z + h / 2), 12)


def slider(x, z, w, h, frame, y=.09, panes=2, bars=0):
    f = .045
    for a in ((x + f, z, w - 2 * f, f), (x + f, z + h - f, w - 2 * f, f), (x, z, f, h), (x + w - f, z, f, h)):
        box(*a, y, .07, frame)
    for i in range(panes):
        pw = (w - 2 * f) / panes
        px = x + f + i * pw
        yy = y + .015 + (i % 2) * .022
        for a in ((px, z + f, .035, h - 2 * f), (px + pw - .035, z + f, .035, h - 2 * f), (px + .035, z + f, pw - .07, .035), (px + .035, z + h - f - .035, pw - .07, .035)):
            box(*a, yy, .02, frame, .002)
        box(px + .03, z + f + .03, pw - .06, h - 2 * f - .06, yy + .008, .004, glass(), 0)
    if bars:
        for i in range(int(w / .11)):
            rod(x + f + (i + .5) * .11, z + f, x + f + (i + .5) * .11, z + h - f, .006, y - .025, IRON())
        for k in (.33, .66):
            rod(x + f, z + h * k, x + w - f, z + h * k, .008, y - .025, IRON())


def plain(c, name):
    return mat(name, c, .92, 0, .14, 3.2, bump=.25)


def win(wall, name, frame, W=2.2, H=2.0, w=1.7, h=1.3, bars=0, cur=(.62, .5, .36), panes=2):
    m = plain(wall, name)
    x, z = (W - w) / 2, .35
    surround(x, z, w, h, W, H, m)
    room(W, H)
    slider(x, z, w, h, frame, panes=panes, bars=bars)
    curtain(x, z, w * .3, h, .32, cur)
    curtain(x + w * .72, z, w * .28, h, .32, cur)
    box(x - .06, z - .06, w + .12, .05, -.07, .2, SILL())
    box(x - .1, z + h + .06, w + .2, .07, -.3, .4, m)
    lamp(W / 2, H + .1, .9, 1, 42)


def door(wall, name, frame, W=3.0, H=2.7, w=2.5, h=2.45, panes=3, cur=(.7, .66, .58)):
    m = plain(wall, name)
    x = (W - w) / 2
    surround(x, 0, w, h, W, H, m)
    room(W, H, 2.6, (.7, .63, .52))
    slider(x, .02, w, h, frame, panes=panes)
    curtain(x, 0, w * .26, h, .4, cur)
    curtain(x + w * .78, 0, w * .22, h, .4, cur)
    lamp(W / 2, H + .1, 1.2, 1.2, 70)


def shop(kind, W=3.3, H=2.9):
    pil = plain((.6, .57, .52), 'pil')
    box(-.02, -.02, .2, H + .04, 0, .3, pil, 0)
    box(W - .18, -.02, .2, H + .04, 0, .3, pil, 0)
    box(.18, H - .3, W - .36, .32, 0, .3, pil, 0)
    box(0, -.02, W, .14, -.06, 1.2, mat('step', (.42, .4, .38), .5, 0, .4), .01)
    if kind == 'shut' or kind == 'half':
        c = {'shut': (.36, .4, .43), 'half': (.2, .33, .27)}[kind]
        m = mat('sh' + kind, c, .45, .4, .4, 5)
        base = .12 if kind == 'shut' else 1.75
        n = int((H - .3 - base) / .075)
        for i in range(n):
            rod(.18, base + (i + .5) * .075, W - .18, base + (i + .5) * .075, .042, .16, m)
        box(.18, base, W - .36, .07, .09, .07, IRON())
        if kind == 'shut':
            for x in (.5, W - .6):
                box(x, .16, .1, .06, .06, .06, STEEL())
            return
    room(W, H, 2.4, (.82, .8, .74))
    for x in (.2, W - .25):
        box(x, .1, .05, H - .4, .3, 2, mat('sidew', (.72, .7, .64), .9), 0)
    lamp(W / 2, H - .35, 1.1, 1.6, 95, (1, .96, .9))
    box(.7, H - .42, W - 1.4, .03, 1.2, .03, mat('tube', (1, .98, .92), .5, glow=3.5), 0)
    hue = lambda: rnd.choice([(.7, .1, .08), (.85, .6, .05), (.08, .3, .6), (.1, .45, .2), (.85, .85, .8), (.8, .35, .05), (.5, .1, .35), (.05, .5, .55), (.9, .8, .3)])

    def shelves(y, z0, z1, step, item, x0=.3, x1=None):
        x1 = x1 or W - .3
        z = z0
        while z < z1:
            box(x0, z - .02, x1 - x0, .02, y, .34, WHITE(), 0)
            x = x0 + .02
            while x < x1 - .05:
                w, h = item()
                c = hue()
                k = rnd.randint(1, 5)
                if x + w > x1:
                    break
                mm = mat('p%.2f%.2f%.2f' % c, c, .45, 0, .08)
                for _ in range(k):
                    if x + w > x1:
                        break
                    box(x, z, w * .93, min(h, step - .05), y + .02 + rnd.random() * .03, .16, mm, .003)
                    x += w
            z += step
    if kind == 'chemist':
        shelves(1.9, .3, 2.45, .25, lambda: (.05 + rnd.random() * .07, .08 + rnd.random() * .12))
        box(.3, .12, W - .6, .95, .75, .5, glass('case', (.75, .85, .82), .85), 0)
        shelves(.85, .2, 1.0, .28, lambda: (.06 + rnd.random() * .06, .07 + rnd.random() * .13), .34, W - .34)
        box(.28, 1.05, W - .56, .04, .7, .6, ALU())
    elif kind == 'kirana':
        shelves(1.7, .3, 2.4, .32, lambda: (.09 + rnd.random() * .12, .14 + rnd.random() * .14))
        for i in range(17):             # strips of packets hung across the front
            x = .3 + i * .165
            c = hue()
            mm = mat('p%.2f%.2f%.2f' % c, c, .3, .1, .08)
            for k in range(rnd.randint(4, 8)):
                box(x, H - .5 - k * .15, .13, .14, .3 + rnd.random() * .05, .02, mm, .006, rnd.uniform(-.06, .06))
        for i in range(6):              # sacks and jars on the counter
            c = rnd.choice([(.75, .65, .45), (.6, .45, .25), (.8, .75, .6)])
            ball(.24, mat('sack%.2f' % c[0], c, .95, 0, .2, 30), (.55 + i * .43, .55, .32), (1, .8, .9))
        box(1.0, .55, W - 1.3, .4, .9, .4, mat('ctr', (.35, .2, .1), .5))
    elif kind == 'mobile':
        shelves(1.6, .9, 2.4, .3, lambda: (.09, .18))
        box(.3, .12, W - .6, .9, .6, .6, mat('mctr', (.85, .86, .88), .2, 0, .06))
        for i in range(8):
            c = hue()
            box(.38 + i * .33, 1.25 + (i % 2) * .5, .27, .42, 1.3, .02, mat('po%.2f%.2f' % c[:2], c, .4, 0, .05, glow=.25))
        slider(.2, .12, W - .4, H - .45, ALU(), .1, 3)
    elif kind == 'cloth':
        for i in range(24):
            c = hue()
            box(.3 + i * .113, 1.35 + (i % 3) * .02, .1, .85, .9, .3, mat('cl%.2f%.2f%.2f' % c, c, .95, 0, .15, 18), .03)
        rod(.25, 2.25, W - .25, 2.25, .014, 1.05, STEEL())
        shelves(1.9, .3, 1.3, .24, lambda: (.24, .16))
    elif kind == 'food':
        shelves(1.9, 1.2, 2.4, .3, lambda: (.12, .2))
        box(.25, .12, W - .5, .95, .35, .7, STEEL(), .01)
        for i in range(7):
            c = rnd.choice([(.85, .5, .1), (.7, .35, .1), (.9, .8, .6), (.55, .25, .1), (.9, .65, .2)])
            for k in range(3):
                ball(.1, mat('sw%.2f' % c[1], c, .45, 0, .2), (.5 + i * .38 + k * .05, .65 + k * .12, 1.13 + (k % 2) * .05))
        box(.3, 1.08, W - .6, .42, .38, .01, glass('case', (.75, .85, .82), .85), 0)
    elif kind == 'half':
        shelves(1.6, .3, 1.7, .3, lambda: (.12 + rnd.random() * .1, .16))


def tower(kind, W=3.0, H=3.6):
    if kind in ('glassA', 'glassB'):
        g = glass(kind, (.34, .46, .52) if kind == 'glassA' else (.52, .45, .34), .8)
        room(W, H, 3, (.55, .55, .55))
        box(0, H - .5, W, .05, .5, 2.4, WHITE(), 0)
        for i in range(4):
            box(.1 + i * .74, .1 + rnd.random() * 1.4, .7, H, .32, .01, mat('blind', (.6, .58, .52), .9), 0)
        box(-.02, .75, W + .04, H - .7, .1, .012, g, 0)
        box(-.02, -.02, W + .04, .78, .09, .04, mat('sp' + kind, (.09, .12, .14) if kind == 'glassA' else (.2, .18, .15), .12, .2, .1), 0)
        for x in (0, W / 2):
            box(x - .03, -.02, .06, H + .04, .0, .14, ALU(), .004)
        for z in (0, .75):
            box(-.02, z - .025, W + .04, .05, .04, .1, ALU(), .004)
        lamp(W / 2, H - .4, 1.4, 2, 190, (1, .97, .9))
    else:
        c = (.66, .6, .5) if kind == 'flatA' else (.58, .55, .52)
        m = plain(c, 'w' + kind)
        a = 1.7
        # a balcony set back, and a window
        box(-.02, -.02, .12, H + .04, 0, .3, m, 0)
        box(a, -.02, .34, H + .04, 0, .3, m, 0)
        box(W - .1, -.02, .12, H + .04, 0, .3, m, 0)
        box(a + .34, -.02, W - a - .44, .95, 0, .3, m, 0)
        box(a + .34, H - .75, W - a - .44, .8, 0, .3, m, 0)
        box(-.02, -.02, a + .05, .16, -.02, 1.4, m, .004)
        box(.1, H - .2, a - .1, .22, 0, 1.4, m, 0)
        box(0, 0, a, H, 1.3, .1, plain([x * .85 for x in c], 'in' + kind), 0)
        slider(.35, .16, 1.1, 2.1, BROWN(), 1.22, 2)
        box(.38, .2, 1.05, 2.0, 1.27, .01, mat('dimroom', (.12, .1, .08), .9), 0)
        for z in (.35, .55, .75, .95, 1.12):
            rod(.08, z, a, z, .012 if z < 1 else .022, .04, STEEL())
        for x in (.1, a / 2, a):
            rod(x, .15, x, 1.12, .018, .05, STEEL())
        room(W, H, 2.2)
        slider(a + .34, .93, W - a - .44, H - 1.68, BROWN(), .1, 2)
        curtain(a + .4, .95, .3, H - 1.7, .4, (.55, .45, .35))
        lamp(a + .7, H - .5, 1, .8, 34)
        lamp(a / 2, H - .35, .6, .5, 16)
        if kind == 'flatB':
            box(.2, 1.3, .8, .55, .9, .3, mat('ac', (.78, .77, .72), .5, 0, .3))


def surface(kind, W=4.0, H=3.2):
    if kind.startswith('plaster'):
        c = {'plasterA': (.74, .72, .68), 'plasterB': (.7, .67, .62)}[kind]
        box(-.1, -.1, W + .2, H + .2, 0, .1, mat(kind, c, .95, 0, .16, 1.6, bump=.5), 0)
        if kind == 'plasterB':
            rod(3.6, -.1, 3.6, H + .1, .055, -.07, mat('pvc', (.55, .53, .5), .6, 0, .35))
    elif kind == 'stone':
        r = random.Random(3)
        z = 0
        while z < H:
            h = .3
            x = -r.random() * .6
            while x < W:
                w = r.choice([.6, .75, .9])
                k = .82 + r.random() * .3
                box(x + .004, z + .004, w - .008, h - .008, r.random() * .012, .1, mat('st%.1f' % k, (.66 * k, .52 * k, .36 * k), .8, 0, .25, 3, bump=.3), .004)
                x += w
            z += h
        box(-.1, -.1, W + .2, H + .2, .03, .1, DARK(), 0)
    elif kind == 'brick':
        r = random.Random(4)
        for j in range(int(H / .08) + 1):
            for i in range(-1, int(W / .24) + 1):
                k = .75 + r.random() * .45
                box(i * .24 + (j % 2) * .12 + .005, j * .08 + .005, .23, .07, r.random() * .008, .08, mat('br%.1f' % k, (.44 * k, .17 * k, .1 * k), .9, 0, .3, 9), .003)
        box(-.1, -.1, W + .2, H + .2, .012, .1, mat('mort', (.42, .39, .35), .95), 0)
    elif kind == 'wood':
        r = random.Random(5)
        for j in range(int(H / .2) + 1):
            k = .8 + r.random() * .35
            box(-.1, j * .2 + .004, W + .2, .192, 0, .06, mat('wd%.1f' % k, (.3 * k, .15 * k, .07 * k), .45, 0, .35, 2.5), .006)
        box(-.1, -.1, W + .2, H + .2, .03, .1, DARK(), 0)
    elif kind == 'concrete':
        box(-.1, -.1, W + .2, H + .2, 0, .1, mat('conc', (.46, .45, .43), .95, 0, .3, 2.2, bump=.7), 0)
        for x in (.0, 2.0):
            box(x - .006, -.1, .012, H + .2, -.001, .01, DARK(), 0)


def gate(kind, W=3.4, H=2.0):
    m = mat('g' + kind, (.05, .05, .055) if kind == 'gateA' else (.24, .12, .06), .45, .3, .25)
    for x in (0, W / 2):
        w = W / 2 - .02
        for a in ((x + .01, .06, .06, H - .1), (x + w - .05, .06, .06, H - .1), (x + .07, .06, w - .12, .06), (x + .07, H - .1, w - .12, .06), (x + .07, 1.05, w - .12, .05)):
            box(*a, 0, .05, m)
        if kind == 'gateA':
            box(x + .06, .1, w - .1, .95, .02, .012, m, 0)
            for i in range(11):
                rod(x + .1 + i * .15, 1.08, x + .1 + i * .15, H - .08, .009, .025, m)
        else:
            for i in range(9):
                box(x + .07, .13 + i * .205, w - .12, .16, .015, .02, m)


def rail(kind, W=2.0, H=1.05):
    if kind == 'railG':
        box(0, .12, W, H - .2, .02, .012, glass('rg', (.72, .85, .82), .78), 0)
        rod(0, H - .04, W, H - .04, .025, .02, STEEL())
        for x in (.02, W / 2, W - .02):
            rod(x, 0, x, H - .04, .02, .03, STEEL())
        box(0, 0, W, .1, 0, .08, WHITE(), 0)
    else:
        m = IRON()
        for z in (.1, H - .04):
            box(0, z - .02, W, .04, 0, .04, m)
        for i in range(17):
            rod((i + .5) * W / 17, .1, (i + .5) * W / 17, H - .05, .009, .02, m)
        box(0, 0, W, .06, 0, .08, WHITE(), 0)


def misc(kind):
    if kind == 'ac':
        box(0, 0, .85, .58, 0, .3, mat('ac', (.78, .77, .72), .5, 0, .3), .02)
        bpy.ops.mesh.primitive_torus_add(major_radius=.21, minor_radius=.012, location=(.31, -.005, .29), rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(DARK())
        for i in range(9):
            rod(.31 - .2 * math.sin(math.acos(max(-1, min(1, (i - 4) / 4.6)))), .29 + (i - 4) * .045, .31 + .2 * math.sin(math.acos(max(-1, min(1, (i - 4) / 4.6)))), .29 + (i - 4) * .045, .005, -.005, DARK())
        for i in range(12):
            box(.6, .06 + i * .04, .19, .018, -.002, .01, DARK(), 0)
    elif kind == 'tank':
        drum(.55, 1.2, mat('tk', (.02, .02, .022), .5, 0, .3), (.55, .55, .6), 48)
        for i in range(6):
            bpy.ops.mesh.primitive_torus_add(major_radius=.55, minor_radius=.018, location=(.55, .55, .12 + i * .19), major_segments=48)
            bpy.context.object.data.materials.append(mat('tk', (.02, .02, .022), .5, 0, .3))


# name: (width, height in metres, pixels per metre, maker)
T = {}
P = 170
for n, a in {
    'winA': ((.72, .69, .63), 'cream', ALU, dict(bars=1)),
    'winB': ((.72, .69, .63), 'cream', WHITE, dict(cur=(.35, .45, .5))),
    'winC': ((.72, .69, .63), 'cream', BROWN, dict(bars=1, cur=(.55, .2, .15), panes=3)),
}.items():
    T[n] = (2.2, 2.0, P, lambda a=a: win(a[0], a[1], a[2](), **a[3]))
T['doorA'] = (3.0, 2.7, P, lambda: door((.72, .69, .63), 'cream', ALU()))
T['doorB'] = (3.0, 2.7, P, lambda: door((.72, .69, .63), 'cream', BROWN(), cur=(.5, .4, .28)))
for k in ('chemist', 'kirana', 'mobile', 'cloth', 'food', 'half', 'shut'):
    T[k] = (3.3, 2.9, P, lambda k=k: shop(k))
for k in ('glassA', 'glassB', 'flatA', 'flatB'):
    T[k] = (3.0, 3.6, 120, lambda k=k: tower(k))
for k in ('plasterA', 'plasterB', 'stone', 'brick', 'wood', 'concrete'):
    T[k] = (4.0, 3.2, 110, lambda k=k: surface(k))
for k in ('gateA', 'gateB'):
    T[k] = (3.4, 2.0, 130, lambda k=k: gate(k))
for k in ('railG', 'railB'):
    T[k] = (2.0, 1.05, 170, lambda k=k: rail(k))
T['ac'] = (.85, .58, 190, lambda: misc('ac'))
T['tank'] = (1.1, 1.2, 110, lambda: misc('tank'))

for name, (w, h, ppm, make) in T.items():
    if (ONLY and name not in ONLY) or (not ONLY and os.environ.get('KEEP') and os.path.exists(f'{TMP}/{name}.png')):
        continue
    MATS.clear()
    LAMPS.clear()
    rnd.seed(name)
    s = reset()
    make()
    c = D.cameras.new('c')
    c.type = 'ORTHO'
    c.ortho_scale = max(w, h)
    ob = D.objects.new('c', c)
    ob.location, ob.rotation_euler = (w / 2, -8, h / 2), (math.pi / 2, 0, 0)
    s.collection.objects.link(ob)
    s.camera = ob
    s.render.resolution_x, s.render.resolution_y = round(w * ppm), round(h * ppm)
    s.render.filepath = f'{TMP}/{name}.png'
    s.view_settings.exposure = .7
    glow = [m for m in MATS.values() if m.get('glow')]
    for m in glow:
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value *= .3
    bpy.ops.render.render(write_still=True)
    if LAMPS:
        for l, e in LAMPS:
            l.energy = e
        for m in glow:
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value *= 3
        s.world.node_tree.nodes['Background'].inputs[1].default_value = .012
        s.view_settings.exposure = 0
        s.render.resolution_percentage = 50
        s.render.filepath = f'{TMP}/{name}-lit.png'
        bpy.ops.render.render(write_still=True)
        s.render.resolution_percentage = 100
    print('made', name, flush=True)

# --- pack
AW, AH, PAD = 4096, 2048, 8
rects, x, y, row = {}, PAD, PAD, 0
A, L = np.zeros((AH, AW, 4), np.uint8), np.zeros((AH // 2, AW // 2, 3), np.uint8)
for name in sorted(T, key=lambda n: -round(T[n][1] * T[n][2])):
    im = cv2.imread(f'{TMP}/{name}.png', cv2.IMREAD_UNCHANGED)
    h, w = im.shape[:2]
    if x + w + PAD > AW:
        x, y, row = PAD, y + row + 2 * PAD, 0
    assert y + h + PAD <= AH, 'the picture is full'
    im = cv2.copyMakeBorder(im, PAD, PAD, PAD, PAD, cv2.BORDER_REPLICATE)
    A[y - PAD:y + h + PAD, x - PAD:x + w + PAD] = im
    if os.path.exists(f'{TMP}/{name}-lit.png'):
        q = cv2.resize(cv2.imread(f'{TMP}/{name}-lit.png'), (w // 2, h // 2))
        L[y // 2:y // 2 + h // 2, x // 2:x // 2 + w // 2] = q
    rects[name] = [round(v, 5) for v in (x / AW, 1 - (y + h) / AH, w / AW, h / AH)] + [T[name][0], T[name][1]]
    x += w + 2 * PAD
    row = max(row, h)
print('used', y + row, 'of', AH)
cv2.imwrite(f'{OUT}/walls.webp', A, [cv2.IMWRITE_WEBP_QUALITY, 80])
cv2.imwrite(f'{OUT}/walls-lit.webp', L, [cv2.IMWRITE_WEBP_QUALITY, 74])
json.dump(rects, open(f'{OUT}/walls.json', 'w'), indent=1)
for f in ('walls.webp', 'walls-lit.webp'):
    print(f, os.path.getsize(f'{OUT}/{f}'))
