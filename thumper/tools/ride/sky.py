"""Four skies over a dusty city, one per time of day. Physically based sky from Blender with extra dust, thin high cloud added here.
The sun itself is left out: the ride has its own. Run: python sky.py <out folder>"""
import sys, os, math
import numpy as np, cv2, bpy

OUT = sys.argv[1]
W, H = 2048, 1024
# name: sun height and direction in degrees (as in scene.js TIMES), dust, brightness, cloud, cloud colour
SKY = {
    'dawn': (13.8, 28.6, 4.2, 1.9, .55, (1.25, .93, .74)),
    'noon': (54.4, 68.8, 3.0, .62, .42, (1.0, 1.0, 1.0)),
    'dusk': (8.6, -22.9, 5.0, .16, .6, (1.7, .7, .42)),
}


HAZE = {'dawn': (1.12, .98, .86), 'noon': (1.03, 1., .95), 'dusk': (1.3, .92, .7)}


def render(el, az, dust):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 4
    s.cycles.use_denoising = False
    s.render.resolution_x, s.render.resolution_y = W, H
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.filepath = '/tmp/sky.exr'
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    n = w.node_tree.nodes
    n.clear()
    sky = n.new('ShaderNodeTexSky')
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_disc = False
    sky.sun_elevation = math.radians(el)
    sky.sun_rotation = 0
    sky.altitude = 200
    sky.air_density = 1.15
    for k in ('aerosol_density', 'dust_density'):
        if hasattr(sky, k):
            setattr(sky, k, dust)
    sky.ozone_density = 1.2
    bg, o = n.new('ShaderNodeBackground'), n.new('ShaderNodeOutputWorld')
    bg.inputs[1].default_value = .1
    w.node_tree.links.new(sky.outputs[0], bg.inputs[0])
    w.node_tree.links.new(bg.outputs[0], o.inputs[0])
    c = bpy.data.cameras.new('c')
    c.type = 'PANO'
    (c if hasattr(c, 'panorama_type') else c.cycles).panorama_type = 'EQUIRECTANGULAR'
    ob = bpy.data.objects.new('c', c)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    s.collection.objects.link(ob)
    s.camera = ob
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load('/tmp/sky.exr')
    a = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[::-1, :, :3]
    return a


def noise(size, seed, octaves=8, fall=.55):
    """tiles both ways"""
    rng = np.random.default_rng(seed)
    out = np.zeros((size, size), np.float32)
    for i in range(octaves):
        c = 4 * 2 ** i
        if c > size // 2:
            break
        g = rng.random((c, c)).astype(np.float32)
        g = np.pad(g, 2, 'wrap')
        b = cv2.resize(g, None, fx=size / c, fy=size / c, interpolation=cv2.INTER_CUBIC)
        p = 2 * size // c
        out += fall ** i * b[p:p + size, p:p + size]
    return (out - out.mean()) / out.std()


for name, (el, az, dust, gain, cloud, tint) in SKY.items():
    a = render(el, az, dust)
    # brightest column is the sun: turn it to where the ride's sun stands. Column 0 looks along -x in three's equirect
    col = int(np.argmax(cv2.GaussianBlur(a[H // 2 - 60:H // 2].mean((0, 2))[None], (1, 1), 0)))
    want = int(((math.degrees(math.radians(az)) / 360 + .5) % 1) * W)
    a = np.roll(a, want - col, 1)[:H // 2 + 40]
    h = a.shape[0]
    v, u = np.mgrid[0:h, 0:W].astype(np.float32)
    e = np.clip((H / 2 - v) / (H / 2), 0.02, 1) * math.pi / 2      # height above the horizon
    # below the horizon the haze simply goes on
    cut = H // 2 - 10
    a[cut:] = a[cut]
    # thin cloud on a flat layer overhead, drawn out by the wind
    k = 1 / np.tan(e + .035)
    ang = u / W * 2 * math.pi
    N = 2048
    X, Y = np.cos(ang) * k, np.sin(ang) * k
    # neighbouring noise, bent by a slower one
    warp = noise(N, 3, 4)
    look = lambda im, s, dx=0, dy=0: cv2.remap(im, ((X * s * .42 + dx) % 1 * N).astype(np.float32), ((Y * s + dy) % 1 * N).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    q = look(warp, .05) * .03
    n = look(noise(N, 7), .11, q, q) * .75 + look(noise(N, 9, 7, .7), .55, q * 3) * .33
    big = look(noise(N, 21, 3), .035, .3, .1)
    m = np.clip((n + big * .7 - .9 + cloud) * .55, 0, 1) ** 1.4 * np.clip((e - .05) * 5, 0, 1) * .8
    lum = a.mean(2, keepdims=True)
    lit = lum * 1.35 + np.percentile(a, 90) * .16
    a = a * (1 - m[..., None]) + lit * np.array(tint, np.float32) * m[..., None]
    # city haze: grey-brown, thickest at the bottom
    hz = np.exp(-e * 5.5)[..., None] * .55 + .1
    low = a[cut - 30:cut].mean((0, 1)).mean() * np.array(HAZE[name], np.float32)
    a = a * (1 - hz) + (low * .55 + lum * .45 * np.array(HAZE[name], np.float32)) * hz
    a = a / np.percentile(a, 60) * .42 * gain ** .25
    # low sun reddens the side it is on
    if name != 'noon':
        side = .5 + .5 * np.cos(((u - want + W / 2) % W - W / 2) / W * 2 * math.pi)
        w = (np.exp(-e * (1.9 if name == 'dusk' else 3.2)) * (.35 + .65 * side ** 2))[..., None]
        a = a * (1 - w + w * np.array({'dawn': (1.06, .84, .66), 'dusk': (1.04, .58, .32)}[name], np.float32))
    # film curve, then to screen values
    b = np.clip((a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14), 0, 1)
    b = np.where(b < .0031308, b * 12.92, 1.055 * np.power(b, 1 / 2.4) - .055)
    b = b + (np.random.default_rng(1).random(b.shape) - .5) / 255 * 1.5
    out = (np.clip(b, 0, 1) * 255 + .5).astype(np.uint8)[:, :, ::-1]
    cv2.imwrite(f'{OUT}/sky-{name}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 90])
    print(name, col, want, os.path.getsize(f'{OUT}/sky-{name}.webp'))
