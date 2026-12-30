"""The real Delhi, from open data on GitHub to the city pack that town.py reads. Only its main parts:
Paryavaran Complex, Saket, Mehrauli, Hauz Khas, the AIIMS corner, Lodhi, India Gate, Connaught Place and the Red Fort with every
street, and the main roads between them.

In:  https://github.com/Shivanshxsharma/vays-maps    every drivable road, parks, water and named places
     https://github.com/vaibhavgupta5/CarWala-Delhi  building outlines and land use of the centre and of Hauz Khas
     Both are made from OpenStreetMap, the places from Overture Maps too, and are under the Open Database License 1.0.
Out: city.json, roads.json, buildings.bin, land.png

What is real: roads, their names, flyovers, parks, water, and the outlines in the centre and in Hauz Khas.
What is made up here: houses along real streets where no outline is mapped, which is all of Saket and Paryavaran Complex.

python3 tools/ride/delhi.py <vays-maps> <CarWala-Delhi> <out folder>
python3 tools/ride/town.py <out folder> src/assets/delhi 9"""
import glob, gzip, heapq, json, math, os, re, struct, sys
from collections import Counter, defaultdict
import numpy as np
from PIL import Image, ImageDraw
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

VAYS, CARWALA, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
LAT0, LON0, MX, MZ = 28.581, 77.213, 97760.0, 110840.0
HALF, U, CH = 9000, 0.2, 400
rng = np.random.default_rng(7)
P = lambda lat, lon: ((lon - LON0) * MX, -(lat - LAT0) * MZ)
LL = lambda x, z: (LAT0 - z / MZ, LON0 + x / MX)
inside = lambda x, z: abs(x) < HALF - 20 and abs(z) < HALF - 20
def area(p): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2

# closed to traffic in life, open in the ride; the page says so
OPEN = {'Kartavya Path'}
# every street here: [south, west, north, east]
FULL = {
    'saket': [28.5030, 77.1935, 28.5335, 77.2235],
    'mehrauli': [28.5170, 77.1780, 28.5300, 77.1935],
    'hauz khas': [28.5385, 77.1900, 28.5600, 77.2130],
    'aiims': [28.5600, 77.2020, 28.5760, 77.2260],
    'lodhi': [28.5820, 77.2100, 28.6020, 77.2330],
    'india gate': [28.6020, 77.1960, 28.6240, 77.2440],
    'connaught place': [28.6240, 77.2060, 28.6420, 77.2300],
    'red fort': [28.6420, 77.2240, 28.6620, 77.2450],
}
# the main roads: [south, west, north, east]
MAIN = [[28.4998, 77.1760, 28.5360, 77.2330], [28.5360, 77.1700, 28.6620, 77.2560]]
hit = lambda b, la, lo: b[0] <= la <= b[2] and b[1] <= lo <= b[3]
full = lambda x, z: any(hit(b, *LL(x, z)) for b in FULL.values())
main = lambda x, z: any(hit(b, *LL(x, z)) for b in MAIN)

# ---- read ----
N, WAYS, GREEN, WATER, STATIONS = {}, {}, [], [], []
def coords(a):
    la, lo = a[0], a[1]; out = [P(la / 1e5, lo / 1e5)]
    for i in range(2, len(a) - 1, 2): la += a[i]; lo += a[i + 1]; out.append(P(la / 1e5, lo / 1e5))
    return out
once = set()
for r in range(math.floor((LAT0 - HALF / MZ) * 100), math.floor((LAT0 + HALF / MZ) * 100) + 1):
    for c in range(math.floor((LON0 - HALF / MX) * 100), math.floor((LON0 + HALF / MX) * 100) + 1):
        f = f'{VAYS}/data/tiles/{r}_{c}.json.gz'
        if not os.path.exists(f): continue
        t = json.load(gzip.open(f)); n = t['n']
        for i in range(0, len(n) - 3, 4): N[n[i]] = P(n[i + 1] / 1e7, n[i + 2] / 1e7)
        for w in t['w']: WAYS.setdefault(w[0], (w[1], w[2]))
        for a in t.get('a', []):
            k = json.dumps(a)
            if k not in once: once.add(k); (WATER if a[0] == 'W' else GREEN).append(coords(a[1]))
        for l in t.get('l', []):
            if l[1] == 'metro' and l[0] not in {s[0] for s in STATIONS}: STATIONS.append([l[0], *P(l[2], l[3])])
def places():
    b = open(f'{VAYS}/app/src/main/assets/places.db', 'rb').read(); I = lambda o: struct.unpack_from('>i', b, o)[0]
    s = [I(20 + 4 * i) for i in range(16)]; oc = I(s[15] + 8)
    kinds = [l.split('\t') for l in b[oc + 4:oc + 4 + I(oc)].decode().split('\n') if l]
    for i in range(I(8)):
        la, lo = I(s[0] + 4 * i) / 1e6, I(s[1] + 4 * i) / 1e6; x, z = P(la, lo)
        if inside(x, z): yield b[s[6] + I(s[5] + 4 * i):s[6] + I(s[5] + 4 * i + 4)].decode(), x, z, kinds[struct.unpack_from('>H', b, s[2] + 2 * i)[0]], b[s[3] + i]
POI = list(places())
OSM = {}
for f in sorted(glob.glob(f'{CARWALA}/data/osm/*.json')):
    if re.search(r'areas|stations|buddh|airport', f): continue
    for e in json.load(open(f)).get('elements', []): OSM.setdefault((e['type'], e['id']), e)
geo = lambda e: [P(g['lat'], g['lon']) for g in e.get('geometry', []) if g]

for (kind, i), e in OSM.items():
    t = e.get('tags') or {}
    if kind == 'way' and t.get('name') in OPEN and i not in WAYS and e.get('nodes'):
        for n, g in zip(e['nodes'], geo(e)): N.setdefault(n, g)
        WAYS[i] = (e['nodes'], t)
# ---- roads: which ones, then bridges lifted with ramps, as in the Gurgaon pack ----
W = dict(motorway=15, trunk=12, primary=10.5, secondary=9.5, tertiary=8, unclassified=6.5, residential=5.6,
         living_street=4.6, service=4.4, motorway_link=7.5, trunk_link=7, primary_link=6.5, secondary_link=6.5,
         tertiary_link=6, track=3.5)
CLS = list(W); BIG = set(CLS[:5] + CLS[9:14])
length = lambda p: sum(math.dist(a, b) for a, b in zip(p, p[1:]))
cand, others = [], []
for ns, t in WAYS.values():
    c = t['highway']
    if c not in W or t.get('area') == 'yes': continue
    ns = [n for n in ns if n in N]
    if len(ns) < 2: continue
    p = [N[n] for n in ns]; mid = p[len(p) // 2]
    if t.get('name') not in OPEN and (any(t.get(k) == 'no' for k in ('access', 'motor_vehicle', 'motorcar')) or t.get('access') == 'military'): continue
    if c == 'service' and (t.get('access') == 'private' or t.get('service') in ('driveway', 'parking_aisle', 'drive-through') and length(p) < 60): continue
    if t.get('tunnel', 'no') != 'no' and length(p) > 160: continue  # it would be drawn at street level, right through what stands above it
    way = -1 if t.get('oneway') == '-1' else 1 if t.get('oneway') in ('yes', '1', 'true') or t.get('junction') == 'roundabout' or c == 'motorway' else 0
    if way < 0: ns, p = ns[::-1], p[::-1]
    r = dict(c=c, k=ns, p=p, one=way != 0, t=t)
    near = main(*mid) and (c in BIG or full(*mid))
    if near and all(inside(*q) for q in p): cand.append(r)
    elif main(*mid): others.append(r)  # not drawn, but houses stand along it
# nobody should be put on a road that leads nowhere: only what can be reached and left again
while True:
    idx = {k: i for i, k in enumerate({n for r in cand for n in r['k']})}; a, b = [], []
    for r in cand:
        for u, v in zip(r['k'], r['k'][1:]):
            a.append(idx[u]); b.append(idx[v])
            if not r['one']: a.append(idx[v]); b.append(idx[u])
    comp = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(len(idx),) * 2), directed=True, connection='strong')[1]
    top = Counter(comp).most_common(1)[0][0]
    left = [r for r in cand if all(comp[idx[n]] == top for n in r['k'])]
    if len(left) == len(cand): break
    cand = left
names, nid, roads = [], {}, []
def name_id(s):
    if not s: return -1
    if s not in nid: nid[s] = len(names); names.append(s)
    return nid[s]
for r in cand:
    t, c = r['t'], r['c']; k, p = r['k'], r['p']
    if c in BIG or 'bridge' in t:
        q, kk = [p[0]], [k[0]]
        for i, (a, b) in enumerate(zip(p, p[1:])):
            n = max(1, math.ceil(math.dist(a, b) / 15))
            for j in range(1, n + 1):
                q.append((a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n)); kk.append(k[i + 1] if j == n else (k[i], k[i + 1], j, n))
        p, k = q, kk
    try: lanes = int(t.get('lanes', 0))
    except ValueError: lanes = 0
    width = min(max(W[c], lanes * 3.3 if c in BIG else 0), 18)
    if c in BIG and not r['one'] and not c.endswith('_link') and c != 'motorway': width = max(width, 10)
    try: layer = int(t.get('layer', 0))
    except ValueError: layer = 0
    h = 6.5 * max(1, min(layer, 3)) if t.get('bridge', 'no') != 'no' and layer >= 0 else 0
    # a road over a drain is a bridge on the map and level in life
    if h and c not in ('motorway', 'trunk', 'primary', 'secondary', 'trunk_link', 'primary_link', 'secondary_link') and layer < 2 and length(r['p']) < 60: h = 0
    if h and length(r['p']) < 26 and 'flyover' not in (t.get('name') or '').lower(): h = 0
    roads.append(dict(c=c, p=p, k=k, w=width, one=r['one'], n=name_id(t.get('name:en') or t.get('name')), h=h))
adj, off = defaultdict(list), {}
for r in roads:
    if r['c'] in BIG or r['h']:
        for a, b, u, v in zip(r['k'], r['k'][1:], r['p'], r['p'][1:]):
            d = math.dist(u, v); adj[a].append((b, d)); adj[b].append((a, d))
    if r['h']:
        for k in r['k']: off[k] = max(r['h'], off.get(k, 0))
# down from every bridge at 5 in 100, and steeper where that would still be in the air above the road it leaves
def ramps(steep):
    best = dict(off); heap = [(-v, repr(k), k) for k, v in off.items()]; heapq.heapify(heap)
    while heap:
        v, _, k = heapq.heappop(heap); v = -v
        if v < best.get(k, 0): continue
        for m, d in adj[k]:
            nv = v - d * (0.1 if k in steep or m in steep else 0.05)
            if nv > 0.05 and nv > best.get(m, 0): best[m] = nv; heapq.heappush(heap, (-nv, repr(m), m))
    return best
SEG = [(a, b, u, v, r) for r in roads if r['c'] in BIG for a, b, u, v in zip(r['p'], r['p'][1:], r['k'], r['k'][1:])]
mids = cKDTree(np.array([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b, *_ in SEG]))
def clash(best):  # places of a ramp that lie over the edge of a lower road going the same way
    hit = []
    for r in roads:
        for i, (k, q) in enumerate(zip(r['k'], r['p'])):
            y = best.get(k, 0)
            if not 0.3 < y < 4.3: continue
            a, b = r['p'][max(0, i - 1)], r['p'][min(len(r['p']) - 1, i + 1)]; h = math.atan2(b[1] - a[1], b[0] - a[0])
            for j in mids.query_ball_point(q, 24):
                a, b, u, v, o = SEG[j]
                if o is r: continue
                ux, uz = b[0] - a[0], b[1] - a[1]; L = ux * ux + uz * uz
                if L < 1e-6: continue
                f = min(1, max(0, ((q[0] - a[0]) * ux + (q[1] - a[1]) * uz) / L)); yy = best.get(u, 0) * (1 - f) + best.get(v, 0) * f
                turn = abs((math.atan2(uz, ux) - h + math.pi / 2) % math.pi - math.pi / 2)
                if y - yy > 0.3 and turn < 0.6 and math.hypot(a[0] + ux * f - q[0], a[1] + uz * f - q[1]) < (r['w'] + o['w']) / 2 - 0.2: hit.append(k); break
    return hit
best = ramps(set()); bad = clash(best); steep, edge = set(bad), [(k, 0) for k in bad]
while edge:  # the whole ramp, not only the part that clashes
    k, far = edge.pop()
    for m, d in adj[k]:
        if m not in steep and far + d < 140 and best.get(m, 0) > 0: steep.add(m); edge.append((m, far + d))
best = ramps(steep); print(len(bad), 'places where a ramp lay over the road beside it, now', len(clash(best)))
out = []
for r in roads:
    o = dict(c=CLS.index(r['c']), w=round(r['w'], 1), p=[round(v, 1) for q in r['p'] for v in q])
    if r['one']: o['o'] = 1
    if r['n'] >= 0: o['n'] = r['n']
    if r['h']: o['b'] = 1
    y = [best.get(k, 0) for k in r['k']]
    if max(y) > 0.04: o['y'] = [round(v, 2) for v in y]
    out.append(o)
print(len(out), 'roads', round(sum(length(r['p']) for r in cand) / 1000), 'km,', Counter(r['c'] for r in cand).most_common(6), len(others), 'more streets with houses only')

# ---- land ----
R = 2304; S = R / (2 * HALF); land = Image.new('L', (R, R), 0); dr = ImageDraw.Draw(land)
pix = lambda p: [((x + HALF) * S, (z + HALF) * S) for x, z in p]
KIND = {'residential': 1, 'commercial': 2, 'retail': 2, 'education': 1, 'industrial': 8, 'construction': 9, 'grass': 3, 'village_green': 3,
        'recreation_ground': 3, 'park': 3, 'garden': 3, 'common': 3, 'playground': 3, 'forest': 4, 'wood': 4, 'scrub': 4, 'grassland': 4,
        'nature_reserve': 4, 'golf_course': 5, 'water': 6, 'basin': 6, 'wetland': 6, 'pitch': 7}
for r in roads + others:  # where people live: a strip along every small street
    if r['c'] in ('residential', 'living_street', 'unclassified', 'tertiary'): dr.line(pix(r['p']), fill=1, width=max(1, round(60 * S)))
# where they shop: squares with many shops in them
trade = Counter()
for n, x, z, k, rank in POI:
    if k[0] in ('SHOP', 'FOOD', 'CAFE', 'MALL', 'MARKET', 'SALON', 'PHARMACY', 'BANK') and rank < 6: trade[int((x + HALF) // 40), int((z + HALF) // 40)] += 1
for (i, j), n in trade.items():
    if n >= 5: dr.rectangle([i * 40 * S, j * 40 * S, (i + 1) * 40 * S, (j + 1) * 40 * S], fill=2)
zones = []
for (ty, _), e in OSM.items():
    t = e.get('tags') or {}; k = next((KIND[t[a]] for a in ('natural', 'leisure', 'landuse') if t.get(a) in KIND), None)
    if k is None: continue
    rings = [geo(e)] if ty == 'way' else [geo(m) for m in e.get('members', []) if m.get('role') == 'outer']
    zones += [(k, area(p), p, t.get('name:en') or t.get('name')) for p in rings if len(p) > 3]
zones += [(4 if area(p) > 450_000 else 3, area(p), p, None) for p in GREEN] + [(6, area(p), p, None) for p in WATER]
for k, a, p, _ in sorted(zones, key=lambda z: (z[0] == 6, -z[1])):
    if k == 2 or k == 1 and a > 60_000: continue  # too coarse; the squares above know better
    dr.polygon(pix(p), fill=k)
land_a = np.asarray(land)
def landat(x, z): return int(land_a[min(R - 1, max(0, int((z + HALF) * S))), min(R - 1, max(0, int((x + HALF) * S)))])

# ---- buildings: the outlines that are mapped ----
B = []
def num(v):
    try: return float(str(v).replace('m', '').split(';')[0])
    except ValueError: return 0
reach = cKDTree(np.array([q for r in roads for q in r['p']]))
for (ty, _), e in OSM.items():
    t = e.get('tags') or {}; c = t.get('building')
    if not c or c in ('no', 'roof', 'ruins') or t.get('building:levels') == '0': continue
    for p in [geo(e)] if ty == 'way' else [geo(m) for m in e.get('members', []) if m.get('role') == 'outer']:
        if len(p) > 1 and p[0] == p[-1]: p = p[:-1]
        if not 3 <= len(p) <= 200: continue
        A = area(p); x, z = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)
        if A < 24 or not all(inside(*q) for q in p) or reach.query((x, z))[0] > 190 + math.sqrt(A) / 2: continue
        lk = landat(x, z); q = rng.random(); h = num(t.get('height', 0)) or num(t.get('building:levels', 0)) * 3.3
        if c in ('apartments',): y, g = 1, 12 + q * 12
        elif c in ('office', 'commercial', 'government') or lk == 2 and A > 500: y, g = 2, 12 + q * 14
        elif c in ('industrial', 'shed', 'warehouse', 'garage', 'garages'): y, g = 3, 5 + q * 3
        elif c in ('retail', 'hotel', 'hospital', 'school', 'college', 'university', 'train_station', 'public', 'civic', 'mosque', 'temple', 'church') or A > 1400: y, g = 4, 9 + q * 6
        else: y, g = 0, 3.4 + q * 3 if A < 55 else 6.6 + q * 5
        B.append([y, min(h or g, 120), p])
mapped = len(B)

# ---- and houses along every street where none is mapped ----
TILE, PX, PAD = 500, 0.4, 40
bins = defaultdict(list)
for r in roads: bins_ = {(int((x + HALF) // TILE), int((z + HALF) // TILE)) for x, z in r['p']}; [bins[k].append(('r', r)) for i, j in bins_ for k in [(i + a, j + b) for a in (-1, 0, 1) for b in (-1, 0, 1)]]
for b in B: x, z = b[2][0]; i, j = int((x + HALF) // TILE), int((z + HALF) // TILE); [bins[i + a, j + c].append(('b', b)) for a in (-1, 0, 1) for c in (-1, 0, 1)]
for r in others: bins_ = {(int((x + HALF) // TILE), int((z + HALF) // TILE)) for x, z in r['p']}; [bins[k].append(('o', r)) for k in bins_]
small = cKDTree(np.array([q for r in roads if r['c'] not in BIG for q in r['p']])); big = cKDTree(np.array([q for r in roads if r['c'] in BIG for q in r['p']]))
KEEP = [(P(28.612941, 77.229485), 300), (P(28.5245, 77.1855), 330), (P(28.6143, 77.1990), 420), (P(28.6562, 77.2410), 330)]  # nothing made up beside a monument
def dense(x, z): la, lo = LL(x, z); return la < 28.5195 or 28.525 < la < 28.534 and 77.2115 < lo < 77.2165 or la > 28.643
made = 0; n = round(2 * HALF / TILE); size = round((TILE + 2 * PAD) / PX)
for i in range(n):
    for j in range(n):
        here = bins.get((i, j))
        if not here: continue
        ox, oz = i * TILE - HALF - PAD, j * TILE - HALF - PAD; T = lambda p: [((x - ox) / PX, (z - oz) / PX) for x, z in p]
        full_ = Image.new('L', (size, size), 0); d = ImageDraw.Draw(full_)
        for kind, r in here:
            if kind == 'b': d.polygon(T(r[2]), fill=1)
            else:
                q = T(r['p']); w = (r['w'] if kind == 'r' else W[r['c']]) + (1.2 if r['c'] not in BIG else 7)
                d.line(q, fill=1, width=max(1, round(w / PX)), joint='curve')
        done = np.array(full_)
        rows = [(k, r) for k, r in here if k != 'b' and r['c'] in ('residential', 'living_street', 'unclassified', 'tertiary', 'service', 'secondary', 'primary')]
        rows.sort(key=lambda a: (CLS.index(a[1]['c']), a[1]['p'][0]))
        for kind, r in rows:
            wide = r['w'] if kind == 'r' else W[r['c']]
            for e in (-1, 1):
                s, next_ = 0, 1.5 + rng.random() * 3
                for a, b in zip(r['p'], r['p'][1:]):
                    L = math.dist(a, b)
                    if L < 0.5: continue
                    ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = -uz * e, ux * e
                    while next_ < s + L:
                        mx, mz = a[0] + ux * (next_ - s), a[1] + uz * (next_ - s)
                        packed = dense(mx, mz); broad = r['c'] in BIG
                        fw = 5.5 + rng.random() * 4.5 if packed else 8 + rng.random() * 6; dp = 9 + rng.random() * 5 if packed else 12 + rng.random() * 6
                        back = wide / 2 + (4.2 + rng.random() * 2 if broad else 0.9 + rng.random() * 0.7 if packed else 2.6 + rng.random() * 1.2)
                        cx, cz = mx + ux * fw / 2 + nx * (back + dp / 2), mz + uz * fw / 2 + nz * (back + dp / 2)
                        mine = int((mx + HALF) // TILE) == i and int((mz + HALF) // TILE) == j
                        lk = landat(cx, cz); ok = mine and inside(cx, cz) and lk in (0, 1, 2, 8) and (lk or not broad)
                        ok = ok and (small.query((cx, cz))[0] < 34 or big.query((cx, cz))[0] < 75) and all(math.dist((cx, cz), c) > q for c, q in KEEP)
                        # Lutyens' Delhi is bungalows behind trees, not rows of houses
                        la, lo = LL(cx, cz); ok = ok and not (28.588 < la < 28.6285 and lo < 77.240 and rng.random() < 0.85)
                        if ok:
                            box = [(cx + ux * fw / 2 * p + nx * dp / 2 * q, cz + uz * fw / 2 * p + nz * dp / 2 * q) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                            t = T(box); x0, x1 = int(min(v[0] for v in t)), int(max(v[0] for v in t)) + 2; z0, z1 = int(min(v[1] for v in t)), int(max(v[1] for v in t)) + 2
                            if x0 < 0 or z0 < 0 or x1 >= size or z1 >= size: next_ += 4; continue
                            m = Image.new('L', (x1 - x0, z1 - z0), 0); ImageDraw.Draw(m).polygon([(u - x0, v - z0) for u, v in t], fill=1); m = np.array(m, bool)
                            if done[z0:z1, x0:x1][m].any(): next_ += 2.5; continue
                            done[z0:z1, x0:x1][m] = 1
                            q = rng.random()
                            y = 2 if lk == 2 and broad and q > 0.6 else 0; h = (10 + q * 6 if packed else 7 + q * 6) if y == 0 else 12 + q * 10
                            B.append([y, h, box]); made += 1; next_ += fw + (0.15 if packed or rng.random() < 0.6 else 2 + rng.random() * 2)
                        else: next_ += 7
                    s += L
B = [b for b in B if len(b[2]) < 201]
rows = defaultdict(list)
for y, h, p in B:
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) < 0: p = p[::-1]
    x, z = np.mean(p, 0); rows[int((x + HALF) // CH), int((z + HALF) // CH)].append((y, h, p))
buf, index = bytearray(), []
for (cx, cz), l in sorted(rows.items(), key=lambda q: (q[0][1], q[0][0])):
    index.append([cx, cz, len(buf), len(l)])
    for y, h, p in l: buf += bytes([len(p), y]) + int(h * 10).to_bytes(2, 'little') + np.round(np.array(p) / U).astype('<i4').tobytes()
open(f'{OUT}/buildings.bin', 'wb').write(buf)
land.save(f'{OUT}/land.png', optimize=True)

# ---- names on the map ----
labels, said = [], set()
def label(n, x, z, k):
    if n and n not in said and re.match(r'^[ -~é]+$', n) and len(n) < 34: said.add(n); labels.append([n, round(x), round(z), 0, k])
for n, la, lo, k in (('Paryavaran Complex', 28.5148, 77.2020, 'suburb'), ('Saket', 28.5244, 77.2098, 'suburb'), ('Mehrauli', 28.5205, 77.1805, 'suburb'), ('Hauz Khas', 28.5490, 77.2010, 'suburb'),
                     ('Connaught Place', 28.6315, 77.2195, 'suburb'), ('Chandni Chowk', 28.6560, 77.2310, 'suburb'), ('India Gate', 28.612941, 77.229485, 'quarter'), ('Red Fort', 28.6560, 77.2410, 'quarter'),
                     ('Qutub Minar', 28.52446, 77.18550, 'quarter'), ('Rashtrapati Bhavan', 28.6143, 77.1994, 'quarter'), ('AIIMS', 28.5672, 77.2100, 'quarter'), ('Ashutosh Apartments', 28.5139, 77.2027, 'building')): label(n, *P(la, lo), k)
for n, x, z, k, rank in sorted(POI, key=lambda p: p[4]):
    if main(x, z) and k[0] == 'AREA' and rank <= 2: label(n, x, z, 'neighbourhood')
    elif main(x, z) and k[0] in ('MALL', 'MARKET') and rank <= 2 or k[0] == 'LANDMARK' and rank <= 1 and main(x, z): label(n, x, z, 'commercial')
for k, a, p, n in zones:
    if n and k in (3, 4, 5) and a > 40_000 and main(*p[0]): label(n, sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p), 'park')
J = lambda n, o: json.dump(o, open(f'{OUT}/{n}.json', 'w'), separators=(',', ':'), ensure_ascii=False)
J('roads', dict(classes=CLS, names=names, roads=out))
J('city', dict(origin=[LAT0, LON0], mPerDeg=[MX, MZ], half=HALF, unit=U, wide=True, chunk=CH, chunks=index, metro=[], labels=labels,
               stations=[[n, round(x, 1), round(z, 1)] for n, x, z in STATIONS if main(x, z)]))
print(mapped, 'outlines from the map,', made, 'houses set along streets,', len(labels), 'names')
