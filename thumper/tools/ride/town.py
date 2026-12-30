"""A real city, packed for the ride.

In:  a city pack. Gurgaon: folder city/ of https://github.com/karanb192/gurgaon, made from OpenStreetMap and Overture Maps data
     under the Open Database License 1.0. Delhi: what tools/ride/delhi.py wrote.
Out: <out>/net.bin   every road, with names and labels
     <out>/bNN.bin   buildings and land use, one file per block of about two kilometres

The files made here are a database derived from that data, so they are under the Open Database License too.

python3 tools/ride/town.py <city folder> src/assets/town
python3 tools/ride/town.py <city folder> src/assets/delhi 9      nine blocks each way instead of six"""
import json, math, sys, os, re, struct
from collections import Counter
import numpy as np
from PIL import Image
from shapely import LineString, Polygon, STRtree, unary_union

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
C = json.load(open(f'{SRC}/city.json')); R = json.load(open(f'{SRC}/roads.json'))
HALF, U, N = C['half'], 0.2, int(sys.argv[3]) if len(sys.argv) > 3 else 6
WIDE, STEP = ('<i4', 8) if C.get('wide') else ('<i2', 4)  # places further out than 6.5 km need larger numbers
SIDE = 2 * HALF / N

def varint(n):
    out = bytearray()
    while n > 127: out.append(n & 127 | 128); n >>= 7
    out.append(n); return bytes(out)
zig = lambda n: varint(n * 2 if n >= 0 else -n * 2 - 1)
q = lambda v: round(v / U)

# ---- roads ----
KEEP = {c: i for i, c in enumerate(R['classes'])}
roads = []
for r in R['roads']:
    p = np.array(r['p']).reshape(-1, 2)
    y = r.get('y') or [0] * len(p)
    roads.append(dict(c=r['c'], w=r['w'], o=r.get('o', 0), b=r.get('b', 0), n=r.get('n', -1), p=[(q(a), q(b)) for a, b in p], y=[max(0, v) for v in y]))
use = Counter(p for r in roads for p in set(r['p']))
def thin(r):
    """leave out points on a straight line, but never one where roads meet"""
    p, y = r['p'], r['y']; keep = [0]
    for i in range(1, len(p) - 1):
        a, b, c = p[keep[-1]], p[i], p[i + 1]
        L = math.dist(a, c) or 1
        off = abs((c[0]-a[0]) * (b[1]-a[1]) - (c[1]-a[1]) * (b[0]-a[0])) / L * U
        bend = off > 0.15 or math.dist(a, b) * U > 160 or abs((y[keep[-1]] + (y[i+1]-y[keep[-1]]) * math.dist(a, b) / L) - y[i]) > 0.1
        if use[b] > 1 or bend: keep.append(i)
    keep.append(len(p) - 1)
    r['p'] = [p[i] for i in keep]; r['y'] = [y[i] for i in keep]
    q2 = [0] + [i for i in range(1, len(r['p'])) if r['p'][i] != r['p'][i-1]]
    r['p'] = [r['p'][i] for i in q2]; r['y'] = [r['y'][i] for i in q2]
for r in roads: thin(r)
roads = [r for r in roads if len(r['p']) > 1 and R['classes'][r['c']] != 'track']
names = [n for n in R['names']]
used = sorted({r['n'] for r in roads if r['n'] >= 0}); at = {n: i + 1 for i, n in enumerate(used)}
labels = [l for l in C['labels'] if l[4] in ('suburb', 'park', 'commercial', 'building', 'neighbourhood', 'quarter', 'locality') and not re.search(r'fresco|club house', l[0], re.I)]
head = json.dumps(dict(origin=C['origin'], per=C['mPerDeg'], half=HALF, unit=U, blocks=N, classes=R['classes'],
    names=[''] + [names[i] for i in used], labels=[[l[0], l[1], l[2], l[4]] for l in labels],
    stations=C['stations'], metro=[m['p'] for m in C['metro'] if not m['u']]), separators=(',', ':'), ensure_ascii=False).encode()
b = bytearray(struct.pack('<II', len(head), len(roads))) + head
for r in roads:
    high = any(v > 0.04 for v in r['y'])
    b += bytes([r['c'], (1 if r['o'] else 0) | (2 if r['b'] > 0 else 0) | (4 if high else 0), min(255, round(r['w'] * 10))])
    b += varint(at.get(r['n'], 0)) + varint(len(r['p']))
    x = z = 0
    for px, pz in r['p']: b += zig(px - x) + zig(pz - z); x, z = px, pz
    if high: b += bytes(min(255, round(v * 10)) for v in r['y'])
open(f'{OUT}/net.bin', 'wb').write(b)

# ---- buildings and land, block by block ----
# Road widths are estimates, and some houses would stand on the tarmac. Such a house loses the strip that is in the way.
wide, high = [], []
for r in roads:
    if len(r['p']) < 2: continue
    pts = [(a * U, b * U) for a, b in r['p']]
    if max(r['y']) < 1: wide.append(LineString(pts).buffer(r['w'] / 2 + 0.5, cap_style='flat'))
    else: # a flyover: only what would come through it, or stands on the ramp
        for i in range(len(pts) - 1):
            if pts[i] != pts[i+1]: high.append((LineString(pts[i:i+2]).buffer(r['w'] / 2 + 0.8, cap_style='flat'), min(r['y'][i:i+2])))
tree, over = STRtree(wide), STRtree([g for g, _ in high])
def clear(p, h):
    """p in metres. The footprint without what stands on a road, None when little would be left"""
    a = Polygon(p)
    if not a.is_valid or a.area < 1: return p
    road = [wide[i] for i in tree.query(a, 'intersects')] + [high[i][0] for i in over.query(a, 'intersects') if h > high[i][1] - 1.6]
    if not road: return p
    road = unary_union(road)
    whole = a.minimum_rotated_rectangle
    if (whole if a.area > 0.8 * whole.area else a).intersection(road).area < 0.4: return p
    first = a.area
    # the ride draws a nearly square footprint as its box, so the box is what has to be clear
    if first / a.minimum_rotated_rectangle.area > 0.8: a = a.minimum_rotated_rectangle
    box = np.array(a.minimum_rotated_rectangle.exterior.coords); u = box[1] - box[0]; u = u / np.hypot(*u); v = np.array([-u[1], u[0]])
    for _ in range(4):
        hit = a.intersection(road)
        if hit.area < 0.3: break
        parts = [g for g in getattr(hit, 'geoms', [hit]) if g.area > 0.05]
        if not parts: break
        c = np.array(max(parts, key=lambda g: g.area).exterior.coords); best = None
        for d in (u, -u, v, -v):
            lim = (c @ d).min() - 0.02; w = np.array([-d[1], d[0]]); o = d * lim
            keep = a.intersection(Polygon([o + w * 2e4, o - w * 2e4, o - w * 2e4 - d * 2e4, o + w * 2e4 - d * 2e4]))
            keep = max(getattr(keep, 'geoms', [keep]), key=lambda g: g.area)
            if keep.geom_type == 'Polygon' and (best is None or keep.area > best.area): best = keep
        if best is None: break
        a = best
    if a.area < first * 0.3 or a.area < 8 or a.intersection(road).area > 2:
        # straight cuts take too much of it, or not enough: cut along the road, and keep the largest piece
        b = Polygon(p).difference(road.buffer(0.2)); b = max(getattr(b, 'geoms', [b]), key=lambda g: g.area)
        if b.area < 12 or b.area < first * 0.1: return None
        a = Polygon(b.exterior).simplify(0.4)
    out = list(a.simplify(0.05).exterior.coords)[:-1]
    return out if len(out) > 2 else p

buf = open(f'{SRC}/buildings.bin', 'rb').read(); blocks = {}
count = moved = gone = 0
for cx, cz, o, n in C['chunks']:
    for _ in range(n):
        k, ty = buf[o], buf[o+1]; h = int.from_bytes(buf[o+2:o+4], 'little') / 10
        p = np.frombuffer(buf, WIDE, k * 2, o + 4).reshape(-1, 2).astype(int); o += 4 + k * STEP
        flat = clear([(a * C['unit'], b * C['unit']) for a, b in p.tolist()], h)
        if flat is None: gone += 1; continue
        if len(flat) != len(p) or any(abs(a - b) > C['unit'] / 2 for f, g in zip(flat, p * C['unit']) for a, b in zip(f, g)):
            moved += 1; p = np.array([[round(a / C['unit']), round(b / C['unit'])] for a, b in flat]); k = len(p)
        x, z = p.mean(0) * C['unit']
        key = (min(N-1, int((x + HALF) // SIDE)), min(N-1, int((z + HALF) // SIDE)))
        e = bytes([ty, min(255, max(1, round(h * 2))), k]); a = d = 0
        for px, pz in p: e += zig(int(px) - a) + zig(int(pz) - d); a, d = int(px), int(pz)
        blocks.setdefault(key, []).append(e); count += 1
land = np.asarray(Image.open(f'{SRC}/land.png')); S = land.shape[0]
for i in range(N):
    for j in range(N):
        a = land[j * S // N:(j + 1) * S // N, i * S // N:(i + 1) * S // N]; runs = bytearray(); flat = a.reshape(-1); s = 0
        edge = np.flatnonzero(np.diff(flat)) + 1
        for e in [*edge, len(flat)]: runs += bytes([int(flat[s])]) + varint(int(e) - s); s = int(e)
        l = blocks.get((i, j), []); body = b''.join(l)
        open(f'{OUT}/b{i}{j}.bin', 'wb').write(struct.pack('<IHHI', len(l), a.shape[1], a.shape[0], len(body)) + body + runs)
size = {f: os.path.getsize(f'{OUT}/{f}') for f in sorted(os.listdir(OUT))}
print(len(roads), 'roads', sum(len(r['p']) for r in roads), 'points', count, 'buildings,', moved, 'trimmed at the road,', gone, 'left out,', sum(size.values()) // 1024, 'KB', 'net', size['net.bin'] // 1024, 'largest block', max(size.values()) // 1024)
