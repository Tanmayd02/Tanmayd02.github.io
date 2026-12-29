"""Whole house fronts for buildings far away, put together from the pieces walls.py made: four bays wide, four floors high.
They go into the empty band at the bottom of the same sheet, so near and far buildings share one picture.
Run after walls.py: python3 tools/ride/far.py src/assets/ride"""
import json, random, sys
from PIL import Image
D = sys.argv[1]
R = json.load(open(f'{D}/walls.json')); r = random.Random(4)
day, lit = Image.open(f'{D}/walls.webp').convert('RGBA'), Image.open(f'{D}/walls-lit.webp').convert('RGB')
W, H = 504, 476
WIN, DOOR, SHOP = ['winA', 'winB', 'winC'], ['doorA', 'doorB'], ['chemist', 'kirana', 'mobile', 'cloth', 'food', 'half', 'shut']
rows = {  # bottom floor first
    'farA': [[['plasterB', 'winB', 'doorA', 'winB'][(i + 0) % 4] if f == 0 else ['doorA', 'winB', 'doorA', 'winA'][i] for i in range(4)] for f in range(4)],
    'farB': [[['winC', 'doorB', 'plasterB', 'doorB'][i] if f == 0 else ['winC', 'doorB', 'winC', 'doorB'][i] for i in range(4)] for f in range(4)],
    'farC': [[r.choice(['winA', 'plasterB', 'plasterA']) for _ in range(4)] for f in range(4)],
    'farD': [[['flatA', 'flatB', 'flatA', 'flatB'][i] for i in range(4)] for f in range(4)],
    'farE': [['glassA'] * 4 for f in range(4)],
    'farF': [['glassB'] * 4 for f in range(4)],
    'farG': [[r.choice(SHOP) if f == 0 else ['winA', 'winB', 'winC', 'winB'][(i + f) % 4] for i in range(4)] for f in range(4)],
    'farH': [['winB'] * 4 for f in range(4)],
}
base = R['concrete']
for sheet, name in ((day, 'walls'), (lit, 'walls-lit')):
    k = sheet.width / 4096
    for n, (key, grid) in enumerate(rows.items()):
        x0, y0 = 4 + n * 510, 2048 - H - 4
        w, h = round(W * k), round(H * k); tile = Image.new(sheet.mode, (w, h), (200, 194, 182, 255) if sheet.mode == 'RGBA' else (0, 0, 0))
        for f, row in enumerate(grid):
            for i, t in enumerate(row):
                u, v, a, b = R[t][:4]
                src = sheet.crop((round(u * sheet.width) + 1, round((1 - v - b) * sheet.height) + 1, round((u + a) * sheet.width) - 1, round((1 - v) * sheet.height) - 1))
                xa, xb, ya, yb = round(i * w / 4), round((i + 1) * w / 4), round(h - (f + 1) * h / 4), round(h - f * h / 4)
                s = src.resize((xb - xa, yb - ya), Image.LANCZOS)
                if sheet.mode == 'RGBA': s.putalpha(255)
                tile.paste(s, (xa, ya))
        # a border of its own colour, so that neighbours do not bleed in when it is drawn small
        px, py = round(x0 * k), round(y0 * k); m = max(1, round(3 * k))
        sheet.paste(tile.resize((w + 2 * m, h + 2 * m)), (px - m, py - m)); sheet.paste(tile, (px, py))
        R[key] = [round(x0 / 4096, 5), round(4 / 2048, 5), round(W / 4096, 5), round(H / 2048, 5), 13.2, 12.4]
    sheet.save(f'{D}/{name}.webp', quality=90, method=6)
json.dump(R, open(f'{D}/walls.json', 'w'), indent=1)
