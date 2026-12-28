"""Road, footpath and earth, worked out from noise and scattered stones. Every picture tiles.
Run: python ground.py <out folder>"""
import sys, os
import numpy as np, cv2

OUT = sys.argv[1]
rng = np.random.default_rng(4)


def noise(size, cells, octaves=5, fall=.5, seed=1):
    r = np.random.default_rng(seed)
    out = np.zeros((size, size), np.float32)
    for i in range(octaves):
        c = cells * 2 ** i
        if c > size // 2:
            break
        g = np.pad(r.random((c, c)).astype(np.float32), 2, 'wrap')
        k = size / c
        b = cv2.resize(g, (round((c + 4) * k), round((c + 4) * k)), interpolation=cv2.INTER_CUBIC)
        p = round(2 * k)
        out += fall ** i * b[p:p + size, p:p + size]
    out -= out.min()
    return out / out.max()


def stones(size, n, rmin, rmax, seed, squash=.7):
    """height map of n pebbles, each with its own shade; tiles"""
    r = np.random.default_rng(seed)
    h, tone = np.zeros((size, size), np.float32), np.zeros((size, size), np.float32)
    for _ in range(n):
        x, y, a = r.random() * size, r.random() * size, r.random() * np.pi
        R = rmin + (rmax - rmin) * r.random() ** 2.2
        q = R * (squash + (1 - squash) * r.random())
        s = int(R + 2)
        gy, gx = np.mgrid[-s:s + 1, -s:s + 1].astype(np.float32)
        fx, fy = x - int(x), y - int(y)
        u, v = (gx - fx) * np.cos(a) + (gy - fy) * np.sin(a), -(gx - fx) * np.sin(a) + (gy - fy) * np.cos(a)
        d = 1 - (np.abs(u / R) ** 2.6 + np.abs(v / q) ** 2.6)
        d = np.sqrt(np.clip(d, 0, 1)) * (.55 + .45 * R / rmax)
        iy, ix = (np.arange(-s, s + 1) + int(y)) % size, (np.arange(-s, s + 1) + int(x)) % size
        w = np.ix_(iy, ix)
        k = d > h[w]
        h[w] = np.where(k, d, h[w])
        tone[w] = np.where(k, r.random(), tone[w])
    return h, tone


def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * .5 + .5


def save(name, rgb, q=84):
    p = f'{OUT}/{name}.webp'
    cv2.imwrite(p, (np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])
    print(name, rgb.shape, os.path.getsize(p))


col = lambda *c: np.array(c, np.float32)[None, None]
mix = lambda a, b, t: a * (1 - t) + b * t

# --- tarmac: 2.6 metres across. Broken stone held in bitumen, polished on top
N = 1024
h, tone = stones(N, 15000, 1.6, 6.2, 2)
fine = noise(N, 128, 2, .6, 5)
h = h * .8 + fine * .2
top = np.clip((h - .34) * 2.4, 0, 1)[..., None]
bit = mix(col(.13, .13, .135), col(.2, .197, .19), fine[..., None])
stone = mix(col(.29, .285, .28), col(.5, .485, .46), tone[..., None] ** 1.5)
road = mix(bit, stone, top * .82)
road *= (.86 + .28 * noise(N, 5, 4, .55, 8))[..., None]
save('road', road, 86)
save('road-n', normal(cv2.GaussianBlur(h, (0, 0), .7), 2.1), 88)

# --- what traffic and weather do to it: u across the road, v 24 metres along. 0.5 leaves the road as it is
W, H = 512, 1024
v, u = np.mgrid[0:H, 0:W].astype(np.float32)
u /= W
v /= H
A = np.full((H, W), .5, np.float32)
big = cv2.resize(noise(1024, 3, 6, .6, 12), (W, H))
A += (big - .5) * .17
for lane in (.25, .75):
    for wheel in (-.105, .105):
        A -= .035 * np.exp(-((u - lane - wheel + .01 * np.sin(v * 6.28)) / .035) ** 2)         # polished by tyres
    A -= .05 * np.exp(-((u - lane + .008 * np.sin(v * 12.6)) / .03) ** 2) * (.6 + .8 * big)      # oil down the middle
A += .1 * np.exp(-(np.minimum(u, 1 - u) / .045)) * (.5 + big)                                   # dust at the edges
wrapy = lambda y: y % H
for i in range(5):       # patches laid by hand
    x, y, w, l = rng.random() * .75 * W, rng.random() * H, (.08 + .22 * rng.random()) * W, (.03 + .12 * rng.random()) * H
    m = np.zeros((H, W), np.uint8)
    for o in (-H, 0, H):
        pts = np.array([[x, y + o], [x + w, y + o + 6 * rng.random()], [x + w + 5 * rng.random(), y + l + o], [x - 4 * rng.random(), y + l + o]], np.int32)
        cv2.fillPoly(m, [pts], 255, cv2.LINE_AA)
    a = m.astype(np.float32) / 255
    d = rng.choice([-.11, -.08, .06])
    A = A * (1 - a) + (A * .5 + .25 + d) * a
    edge = cv2.morphologyEx(m, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).astype(np.float32) / 255
    A -= edge * .13
cr = np.zeros((H, W), np.uint8)
for i in range(13):      # cracks wander and branch
    x, y, a = rng.random() * W, rng.random() * H, rng.choice([0, np.pi / 2, np.pi / 2]) + rng.normal() * .3
    for _ in range(rng.integers(14, 60)):
        a += rng.normal() * .28
        nx, ny = x + np.cos(a) * 5, y + np.sin(a) * 5
        for o in (-H, 0, H):
            cv2.line(cr, (int(x), int(y % H + o)), (int(nx), int(y % H + o + ny - y)), 255, 1, cv2.LINE_AA)
        x, y = nx, ny
A -= cr.astype(np.float32) / 255 * .22
save('road-wear', np.dstack([A] * 3), 80)

# --- paint lines, chipped: white where paint is left (used as a mask)
p = noise(256, 16, 5, .65, 31) * .6 + noise(256, 90, 2, .5, 32) * .4
save('paint', np.dstack([np.clip((p - .3) * 7, 0, 1)] * 3), 80)

# --- footpath: interlocking blocks, two metres across
N = 512
v, u = np.mgrid[0:N, 0:N].astype(np.float32) / N * 10
row = np.floor(v)
uu = u / 2 + (row % 2) * .5
gap = np.minimum(np.minimum(uu % 1, 1 - uu % 1) * 2, np.minimum(v % 1, 1 - v % 1))
wob = (noise(N, 24, 3, .5, 3) - .5) * .06
g = np.clip((gap + wob - .035) * 14, 0, 1)
idx = (np.floor(uu) % 5 * 7 + row * 13).astype(int) % 97
shade = np.random.default_rng(6).random(97)[idx].astype(np.float32)
redd = (np.random.default_rng(8).random(97)[idx] > .72).astype(np.float32)[..., None]
b = mix(col(.56, .53, .49), col(.62, .43, .35), redd) * (.8 + .3 * shade)[..., None]
b *= (.78 + .4 * noise(N, 6, 6, .62, 9))[..., None]
sand = col(.5, .43, .34) * (.7 + .5 * noise(N, 60, 3, .6, 10))[..., None]
save('paver', mix(sand, b, g[..., None]), 84)
save('paver-n', normal(cv2.GaussianBlur(g * .8 + noise(N, 64, 3, .6, 11) * .12, (0, 0), 1), 2.2), 84)

# --- dusty ground with dry grass, five metres across
N = 1024
h, tone = stones(N, 5200, 1.2, 5.5, 14)
soil = mix(col(.45, .37, .28), col(.63, .54, .42), noise(N, 6, 7, .6, 15)[..., None])
soil *= (.86 + .22 * noise(N, 100, 2, .5, 16))[..., None]
soil = mix(soil, mix(col(.4, .36, .31), col(.68, .62, .54), tone[..., None]), (np.clip(h * 1.8, 0, 1) * (noise(N, 9, 3, .5, 17) > .5))[..., None] * .7)
im = soil.astype(np.float32).copy()
veg = noise(N, 5, 5, .55, 18)
r = np.random.default_rng(19)
for _ in range(30000):
    x, y = r.random(2) * N
    d = veg[int(y), int(x)]
    if d < .47 + r.random() * .2:
        continue
    a, L = r.random() * 6.283, 5 + r.random() * 14
    dry = r.random()
    c = (np.array([.42, .42, .2]) * dry + np.array([.27, .35, .13]) * (1 - dry)) * (.55 + .75 * r.random())
    if r.random() < .25:
        c = np.array([.66, .57, .36]) * (.7 + .4 * r.random())
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            p0, p1 = (x + ox, y + oy), (x + ox + np.cos(a) * L, y + oy + np.sin(a) * L)
            if max(p0[0], p1[0]) < 0 or min(p0[0], p1[0]) > N or max(p0[1], p1[1]) < 0 or min(p0[1], p1[1]) > N:
                continue
            cv2.line(im, (int(p0[0]), int(p0[1])), (int(p1[0]), int(p1[1])), c.tolist(), 1, cv2.LINE_AA)
save('earth', im, 80)

# --- bare concrete, three metres across, with water stains
N = 512
c = col(.55, .54, .51) * (.8 + .3 * noise(N, 4, 7, .62, 21))[..., None] * (.93 + .14 * noise(N, 100, 2, .6, 22))[..., None]
st = noise(N, 24, 3, .6, 23)
c *= (1 - .16 * np.clip((cv2.blur(st, (3, 121)) - .5) * 5, 0, 1))[..., None]
save('concrete', c, 82)
