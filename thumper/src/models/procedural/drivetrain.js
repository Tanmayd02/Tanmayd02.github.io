/* Everything that turns between the piston and the rear tyre, as one connected machine.
   Every gear touches the one it drives: the size of each pair follows from its tooth counts and the distance between
   its shafts, and the teeth are set so a tooth always sits in a gap. The layout inside the cases is simplified. The
   ratios, bore and stroke are not. */
import * as T from 'three';
import { ball, box, circ, cyl, ext, fuse, gear, helix, poly, ring, rod, tube, V } from './kit.js';

const PI = Math.PI,
  TW = PI * 2;
/* a belt or chain round circles listed anticlockwise: [x, y, r] */
export function belt(circles) {
  const n = circles.length,
    out = [],
    side = circles.map((a, i) => {
      const b = circles[(i + 1) % n],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.acos((a[2] - b[2]) / L);
    });
  circles.forEach(([x, y, r], i) => {
    const from = side[(i + n - 1) % n];
    let to = side[i];
    while (to < from) to += TW;
    const k = Math.max(3, Math.ceil((to - from) / 0.22));
    for (let j = 0; j <= k; j++) {
      const a = from + ((to - from) * j) / k;
      out.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
  });
  return out;
}
/* where the second gear of a pair must start so its gaps meet the teeth of the first. `dir` points from first to second */
export const meshAt = (z1, z2, dir) => dir + PI + PI / z2 + (dir * z1) / z2;

export function buildDrivetrain({ part, M, g, D, sc, cb, cs, cx, cy, sp, tilt, up, deck, hh, cd, rod: L }) {
  const st = g.stroke / 2,
    c0 = Math.cos(tilt),
    s0 = Math.sin(tilt),
    A = [cx + g.clutch[0], cy + g.clutch[1]], // clutch and input shaft
    B = [sp[0], sp[1]], // output shaft
    zP = 0.086, // where the crank drives the clutch
    movers = {};
  M.path = new T.MeshStandardMaterial({
    color: 0xd9730d,
    emissive: 0x8a3800,
    emissiveIntensity: 0.5,
    metalness: 0.1,
    roughness: 0.62,
    envMapIntensity: 0.5,
  });
  M.friction = new T.MeshStandardMaterial({ color: 0x8a5a33, metalness: 0.05, roughness: 0.85 });
  /* a piece that turns or slides on its own inside a part */
  const piece = (G, pid, list, at = [0, 0, 0]) => {
    const q = new T.Group();
    for (const [mat, geos] of list) {
      const m = new T.Mesh(fuse(geos), mat);
      m.castShadow = m.receiveShadow = true;
      m.userData.pid = pid;
      q.add(m);
    }
    q.position.set(...at);
    G.add(q);
    return q;
  };
  const at = (geo, x = 0, y = 0, z = 0) => geo.translate(x, y, z);

  /* ---------- crank, rod, balancer ---------- */
  const [p1, p2] = D.primary.teeth,
    dP = Math.hypot(A[0] - cx, A[1] - cy),
    aP = Math.atan2(A[1] - cy, A[0] - cx),
    r1 = (dP * p1) / (p1 + p2),
    r2 = dP - r1,
    mP = (2 * dP) / (p1 + p2);
  const bal = [cx + 0.083, cy + 0.022],
    dB = Math.hypot(0.083, 0.022),
    aB = Math.atan2(0.022, 0.083),
    zB = sc ? -0.054 : 0.058,
    TB = 36;
  const conG = part(
    'conrod',
    [0.36, 0.1, 0],
    add => {
      const w0 = 0.0135,
        w1 = 0.0095,
        a = 0.019,
        b = L - 0.01;
      add(
        ext(
          poly([
            [-w0, a],
            [w0, a],
            [w1, b],
            [-w1, b],
          ]),
          0.006,
          0.001,
        ),
        M.steel,
      );
      for (const s of [-1, 1]) add(rod([s * w0, a - 0.004, 0], [s * w1, b, 0], 0.0042, 0.0034, 10), M.steel);
      add(ext(circ(0.0275, 0.0185), 0.019, 0.0015, 40), M.steel);
      add(ext(circ(0.0155, 0.0098), 0.021, 0.0012, 32), M.steel, [0, L, 0]);
      add(ext(circ(0.0184, 0.0168), 0.02, 0.0004, 40), M.brass);
      for (const s of [-1, 1]) add(cyl(0.0038, 0.0038, 0.03, 'y', 12), M.dark, [s * 0.0245, -0.004, 0]);
    },
    { local: true },
  );
  const crG = part(
    'crankshaft',
    [0.4, -0.16, 0],
    add => {
      /* one cheek: a round shoulder at the pin, one at the shaft, and the counterweight opposite */
      const web = new T.Shape(),
        R = st + 0.026;
      web.absarc(0, 0, R, PI + 0.32, TW - 0.32, false);
      web.lineTo(0.03, 0.004);
      web.lineTo(0.021, st + 0.004);
      web.absarc(0, st, 0.0215, 0.2, PI - 0.2, false);
      web.lineTo(-0.03, 0.004);
      for (const z of [-1, 1]) add(ext(web, 0.016, 0.0025, 30), M.steel, [0, 0, z * 0.0195]);
      add(cyl(0.0166, 0.0166, 0.05, 'z', 32), M.chrome, [0, st, 0]);
      add(cyl(0.0165, 0.0165, 0.08, 'z', 28), M.steel, [0, 0, 0.0675]);
      add(cyl(0.0165, 0.0165, 0.066, 'z', 28), M.steel, [0, 0, -0.0605]);
      for (const z of [0.041, -0.036]) add(ext(circ(0.031, 0.0172), 0.011, 0.001, 36), M.dark, [0, 0, z]);
      add(gear(r1, p1, 0.011, 0.012, mP * 2), M.path, [0, 0, zP]);
      add(gear(dB / 2, TB, 0.008, 0.016, (dB / TB) * 2), M.dark, [0, 0, zB]);
      add(cyl(0.011, 0.011, 0.01, 'z', 6), M.steel, [0, 0, zP + 0.011]);
    },
    { local: true },
  );
  const balG = part(
    'balancer',
    [0.52, -0.02, 0],
    (add, G) => {
      add(cyl(0.009, 0.009, 0.14, 'z'), M.steel);
      const w = new T.Shape();
      w.absarc(0, 0, 0.034, PI + 0.15, TW - 0.15, false);
      w.lineTo(0.013, 0.006);
      w.absarc(0, 0.004, 0.0135, 0.1, PI - 0.1, false);
      add(ext(w, 0.05, 0.003, 24), M.steel);
      add(gear(dB / 2, TB, 0.008, 0.008, (dB / TB) * 2), M.dark, [0, 0, zB]);
      if (cb) {
        /* Honda adds a second weight on the gearbox input shaft, behind the crank */
        const q = new T.Shape();
        q.absarc(0, 0, 0.032, PI + 0.2, TW - 0.2, false);
        q.lineTo(0.0165, 0);
        q.absarc(0, 0, 0.0165, 0, PI, false);
        movers.second = piece(G, 'balancer', [[M.steel, [ext(q, 0.009, 0.0015, 24)]]], [A[0], A[1], 0.068]);
      }
    },
    { local: true },
  );

  /* ---------- cams, rockers and their chain ---------- */
  const zT = sc ? cd / 2 - 0.025 : -(cd / 2 - 0.018),
    head = deck - 0.002,
    camAt = sc
      ? [
          [-0.05, 0.095],
          [0.05, 0.095],
        ]
      : [[0, hh + 0.014]],
    rc = sc ? 0.024 : 0.027,
    lobe = () =>
      poly(
        Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * TW,
            r = 0.0115 + 0.0075 * Math.pow(Math.max(0, Math.cos(a - PI / 2)), 3.2);
          return [Math.cos(a) * r, Math.sin(a) * r];
        }),
      );
  const world = ([x, y]) => {
    const [ox, oy] = up(head);
    return [ox + x * c0 - y * s0, oy + x * s0 + y * c0];
  };
  part(
    'camshaft',
    [0, 0.66, 0],
    (add, G) => {
      movers.cams = camAt.map((c, i) => {
        const p = world(c),
          list = [cyl(0.0085, 0.0085, cd - 0.03, 'z')];
        for (const [z, a] of sc
          ? [
              [-0.016, i ? -1.16 : 1.16],
              [0.016, i ? -1.16 : 1.16],
            ]
          : [
              [-0.013, 4.36],
              [0.013, 1.92],
            ])
          list.push(at(ext(lobe(), 0.011, 0.001, 8).rotateZ(a), 0, 0, z));
        return piece(
          G,
          'camshaft',
          [
            [M.steel, list],
            [M.dark, [at(gear(rc, D.camTeeth[1], 0.005, 0.007, 0.0035), 0, 0, zT)]],
          ],
          [p[0], p[1], 0],
        );
      });
      if (!sc)
        movers.rockers = [-1, 1].map(s => {
          const pv = world([s * 0.031, hh + 0.02]),
            z = s < 0 ? -0.013 : 0.013,
            tip = [s * 0.0445 - s * 0.031, 0.0765 - hh - 0.02],
            q = piece(
              G,
              'camshaft',
              [
                [
                  M.alu,
                  [
                    rod([s * -0.02, 0.0095, z], [0, 0.003, z], 0.0048, 0.0058, 12),
                    rod([0, 0.003, z], [tip[0], tip[1] + 0.006, 0], 0.0058, 0.0042, 12),
                  ],
                ],
                [
                  M.steel,
                  [
                    cyl(0.0062, 0.0062, 0.05, 'z', 18),
                    at(cyl(0.0055, 0.0055, 0.011, 'z', 18), s * -0.02, 0.0095, z),
                    at(cyl(0.0032, 0.0032, 0.012, 'y', 12), tip[0], tip[1] + 0.004, 0),
                  ],
                ],
              ],
              [pv[0], pv[1], 0],
            );
          q.userData.s = s;
          return q;
        });
    },
    { local: true },
  );
  part('timing-chain', [0, 0.3, -0.5], (add, G) => {
    const r0 = (rc * D.camTeeth[0]) / D.camTeeth[1],
      cams = camAt.map(world).map(p => [...p, rc]),
      P = belt([[cx, cy, r0], ...cams.reverse()]);
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          P.map(p => V(p[0], p[1], zT)),
          true,
          'chordal',
        ),
        260,
        0.0026,
        6,
        true,
      ),
      M.gold,
    );
    movers.camDrive = piece(G, 'timing-chain', [[M.dark, [gear(r0, D.camTeeth[0], 0.006, 0.01, 0.0032)]]], [cx, cy, zT]);
    /* the blade that keeps it tight, on the slack side */
    const s = -1,
      far = sc ? 0.062 : rc + 0.006;
    add(
      tube(
        [
          [...up(0.03).map((v, k) => v + (k ? 0 : s * (r0 + 0.007))), zT],
          [...up((head + hh) * 0.5).map((v, k) => v + (k ? 0 : s * (far * 0.62 + 0.004))), zT],
          [...up(head + hh * 0.7).map((v, k) => v + (k ? 0 : s * (far + 0.001))), zT],
        ],
        0.0038,
        24,
        8,
      ),
      M.plastic,
    );
  });

  /* ---------- clutch ---------- */
  const Rb = Math.min(r2 * 0.74, 0.062), // basket
    N = 5; // friction plates drawn. Makers do not print the count, so this is a picture, not a claim
  part(
    'clutch-pack',
    [0, -0.06, 0.66],
    (add, G) => {
      const slots = 12,
        wall = [];
      for (let i = 0; i < slots; i++) {
        const a = ((i + 0.5) / slots) * TW;
        wall.push(at(box(0.004, (Rb * TW) / slots - 0.008, 0.034, 0.0012).rotateZ(a), Math.cos(a) * Rb, Math.sin(a) * Rb, zP + 0.022));
      }
      const spr = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TW;
        return at(cyl(0.005, 0.005, 0.0115, 'z', 14), Math.cos(a) * r2 * 0.5, Math.sin(a) * r2 * 0.5, zP);
      });
      movers.basket = piece(
        G,
        'clutch-pack',
        [
          [
            M.dark,
            [at(gear(r2, p2, 0.009, Rb * 0.42, mP * 2), 0, 0, zP), at(ext(circ(Rb + 0.002, 0.013), 0.004, 0.0008, 40), 0, 0, zP + 0.0065)],
          ],
          [M.alu, wall],
          [M.brass, spr], // the small springs that soften each power stroke
        ],
        [...A, 0],
      );
      movers.friction = [];
      movers.steels = [];
      for (let i = 0; i < N * 2 - 1; i++) {
        const lined = i % 2 === 0;
        if (lined) {
          const tabs = Array.from({ length: slots }, (_, k) => {
            const a = (k / slots) * TW;
            return at(box(0.007, 0.0065, 0.0017, 0.0004).rotateZ(a), Math.cos(a) * (Rb - 0.0025), Math.sin(a) * (Rb - 0.0025), 0);
          });
          movers.friction.push(
            piece(G, 'clutch-pack', [[M.friction, [ext(circ(Rb - 0.0045, Rb * 0.62), 0.0019, 0.0003, 44), ...tabs]]], [...A, 0]),
          );
        } else movers.steels.push(piece(G, 'clutch-pack', [[M.steel, [ext(circ(Rb - 0.006, Rb * 0.545), 0.0013, 0.0002, 44)]]], [...A, 0]));
      }
      movers.hub = piece(
        G,
        'clutch-pack',
        [
          [
            M.alu,
            [
              at(gear(Rb * 0.52, 30, 0.024, 0.0095, 0.003), 0, 0, zP + 0.022),
              at(ext(circ(Rb - 0.006, 0.01), 0.003, 0.0006, 40), 0, 0, zP + 0.0105),
            ],
          ],
          [M.steel, [at(cyl(0.012, 0.012, 0.006, 'z', 6), 0, 0, zP + 0.0355)]],
        ],
        [...A, 0],
      );
      const lid = [ext(circ(Rb - 0.005, Rb * 0.34), 0.004, 0.0012, 44)],
        coils = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TW,
          x = Math.cos(a) * Rb * 0.42,
          y = Math.sin(a) * Rb * 0.42;
        coils.push(helix([x, y, 0.002], [x, y, 0.015], 0.0058, 0.0012, 4));
        lid.push(at(cyl(0.0072, 0.0072, 0.002, 'z', 20), x, y, 0.016), at(cyl(0.0032, 0.0032, 0.006, 'z', 6), x, y, 0.018));
      }
      movers.lid = piece(
        G,
        'clutch-pack',
        [
          [M.alu, lid],
          [M.steel, coils],
        ],
        [...A, 0],
      );
      movers.push = piece(
        G,
        'clutch-pack',
        [[M.brass, [at(cyl(0.004, 0.004, 0.012, 'z', 14), 0, 0, zP + 0.034), at(ball(0.0055), 0, 0, zP + 0.0405)]]],
        [...A, 0],
      );
    },
    { local: true },
  );

  /* ---------- gearbox ---------- */
  const dG = Math.hypot(B[0] - A[0], B[1] - A[1]),
    aG = Math.atan2(B[1] - A[1], B[0] - A[0]),
    pairs = D.gears.teeth,
    step = 0.0098,
    /* gear, sliding ring, gear | gear, ring, gear | ... Lower gears sit nearer the clutch */
    slot = i => Math.floor(i / 2) * 3 + (i % 2) * 2,
    zOf = i => 0.05 - slot(i) * step,
    ringZ = k => 0.05 - (k * 3 + 1) * step,
    rings = Math.ceil(pairs.length / 2);
  part(
    'gearbox-input',
    [-0.18, 0.16, 0.34],
    (add, G) => {
      const list = [cyl(0.0095, 0.0095, 0.2, 'z', 24).translate(0, 0, 0.026)];
      movers.input = piece(G, 'gearbox-input', [[M.steel, list]], [...A, 0]);
      movers.drivers = pairs.map(([a, b], i) => {
        const m = (2 * dG) / (a + b),
          geo = gear((m * a) / 2, a, 0.0082, 0.0085, m * 2);
        geo.translate(0, 0, zOf(i));
        return lit(G, 'gearbox-input', geo, M.steel, A);
      });
    },
    { local: true },
  );
  /* a gear drawn twice, plain and lit, so the chosen pair can glow */
  function lit(G, pid, geo, mat, at_) {
    const q = piece(G, pid, [[mat, [geo.clone()]]], [...at_, 0]),
      on = new T.Mesh(geo, M.path);
    on.userData.pid = pid;
    on.castShadow = true;
    on.visible = false;
    q.add(on);
    q.userData.on = v => ((q.children[0].visible = !v), (on.visible = v));
    return q;
  }
  part(
    'gearbox-output',
    [-0.24, 0.02, 0.3],
    (add, G) => {
      const zEnd = cs * (g.wr / 2 + 0.03),
        len = Math.abs(zEnd) + 0.062;
      movers.output = piece(
        G,
        'gearbox-output',
        [[M.steel, [cyl(0.0105, 0.0105, len, 'z', 24).translate(0, 0, zEnd - (Math.sign(zEnd) * len) / 2)]]],
        [...B, 0],
      );
      movers.driven = pairs.map(([a, b], i) => {
        const m = (2 * dG) / (a + b),
          r = (m * b) / 2,
          body = [gear(r, b, 0.0078, 0.0115, m * 2)];
        const s = i % 2 ? 1 : -1; // the side its ring comes from
        for (let k = 0; k < 4; k++) {
          const a_ = (k / 4) * TW;
          body.push(at(box(0.005, 0.005, 0.004, 0.0008), Math.cos(a_) * 0.0155, Math.sin(a_) * 0.0155, s * 0.0042));
        }
        const geo = fuse(body);
        geo.translate(0, 0, zOf(i));
        return lit(G, 'gearbox-output', geo, M.dark, B);
      });
      movers.rings = Array.from({ length: rings }, (_, k) => {
        const body = [ext(circ(0.0195, 0.0105), 0.0046, 0.0006, 30)];
        for (let j = 0; j < 4; j++) {
          const a = ((j + 0.5) / 4) * TW;
          body.push(at(box(0.0045, 0.0045, 0.0076, 0.0008), Math.cos(a) * 0.0155, Math.sin(a) * 0.0155, 0));
        }
        const q = lit(G, 'gearbox-output', fuse(body), M.brass, B);
        q.userData.z = ringZ(k);
        return q;
      });
    },
    { local: true },
  );
  /* the drum the gear lever turns, and the forks its grooves push from side to side */
  const uG = [Math.cos(aG), Math.sin(aG)],
    C = [B[0] + uG[0] * 0.052, B[1] + uG[1] * 0.052];
  part(
    'shift-drum',
    [-0.4, -0.02, 0.3],
    (add, G) => {
      const zc = ringZ((rings - 1) / 2),
        long = rings * 3 * step;
      const grooves = Array.from({ length: rings }, (_, k) => {
        const P = Array.from({ length: 48 }, (_, i) => {
          const a = (i / 48) * TW;
          return V(Math.cos(a) * 0.0142, Math.sin(a) * 0.0142, ringZ(k) + 0.0024 * Math.sin(a * 2 + k * 2.1));
        });
        return new T.TubeGeometry(new T.CatmullRomCurve3(P, true), 96, 0.0013, 6, true);
      });
      movers.drum = piece(
        G,
        'shift-drum',
        [
          [M.alu, [at(cyl(0.0138, 0.0138, long, 'z', 32), 0, 0, zc), at(cyl(0.006, 0.006, long + 0.03, 'z', 16), 0, 0, zc)]],
          [M.dark, grooves],
          [M.steel, [at(gear(0.012, 6, 0.004, 0.004, 0.005), 0, 0, zc + long / 2 + 0.006)]],
        ],
        [...C, 0],
      );
      movers.forks = Array.from({ length: rings }, (_, k) => {
        const arc = new T.Shape(),
          a0 = aG;
        arc.absarc(0, 0, 0.025, a0 - 1.25, a0 + 1.25, false);
        arc.absarc(0, 0, 0.0198, a0 + 1.25, a0 - 1.25, true);
        const q = piece(
          G,
          'shift-drum',
          [
            [
              M.gold,
              [
                ext(arc, 0.0034, 0.0006, 24),
                rod([uG[0] * 0.024, uG[1] * 0.024, 0], [uG[0] * 0.0375, uG[1] * 0.0375, 0], 0.0042, 0.0032, 12),
              ],
            ],
          ],
          [...B, 0],
        );
        q.userData.z = ringZ(k);
        return q;
      });
    },
    { local: true },
  );

  /* ---------- state ---------- */
  const R = { crank: 0, input: 0, output: 0 },
    S = { gear: 0, from: 0, k: 1, clutch: 0, hold: false, wi: 0, wo: 0 };
  const oB = meshAt(TB, TB, aB),
    oP = meshAt(p1, p2, aP),
    oG = pairs.map(([a, b]) => meshAt(a, b, aG));

  /* th: crank angle, positive the way the bike rolls (clockwise from its right side) */
  const pose = () => {
    const th = -R.crank,
      s = Math.sin(th),
      c = Math.cos(th),
      px = -s * st,
      py = c * st,
      a = Math.asin(px / L);
    const Q = [cx + px * c0 - py * s0, cy + px * s0 + py * c0];
    conG.children[0].position.set(Q[0], Q[1], 0);
    conG.children[0].rotation.z = tilt + a;
    crG.children[0].position.set(cx, cy, 0);
    crG.children[0].rotation.z = tilt + th;
    balG.children[0].position.set(0, 0, 0);
    balGroup.position.set(bal[0], bal[1], 0);
    balGroup.rotation.z = oB - (tilt + th);
    if (movers.second) movers.second.rotation.z = -th - PI * 0.2;
    movers.camDrive.rotation.z = th;
    movers.cams.forEach(q => (q.rotation.z = (sc ? 0 : tilt) + th / 2));

    movers.basket.rotation.z = oP - ((tilt + th) * p1) / p2;
    const lift = clutch();
    movers.friction.forEach((q, i) => {
      q.rotation.z = movers.basket.rotation.z;
      q.position.z = zP + 0.0135 + i * 2 * (0.00175 + lift * 0.0011);
    });
    movers.steels.forEach((q, i) => {
      q.rotation.z = R.input;
      q.position.z = zP + 0.0135 + (i * 2 + 1) * (0.00175 + lift * 0.0011);
    });
    movers.hub.rotation.z = movers.input.rotation.z = R.input;
    movers.lid.rotation.z = R.input;
    movers.lid.position.z = zP + 0.0135 + (N * 2 - 1) * 0.00175 + 0.0022 + lift * 0.0105;
    movers.push.position.z = lift * 0.0105 - 0.004;

    movers.drivers.forEach((q, i) => {
      q.rotation.z = R.input;
      movers.driven[i].rotation.z = oG[i] - (R.input * pairs[i][0]) / pairs[i][1];
    });
    movers.output.rotation.z = R.output;
    /* a ring slides towards the gear it is about to lock */
    movers.rings.forEach((q, k) => {
      const want = n => (n && Math.floor((n - 1) / 2) === k ? ((n - 1) % 2 ? -1 : 1) : 0),
        u = Math.min(1, Math.max(0, (S.k - 0.3) / 0.4)),
        z = want(S.from) + (want(S.gear) - want(S.from)) * (u * u * (3 - 2 * u));
      q.rotation.z = R.output;
      q.position.z = q.userData.z + z * 0.0042;
      movers.forks[k].position.z = q.position.z;
      q.userData.on(want(S.gear) !== 0 && S.k >= 0.7);
    });
    movers.drum.rotation.z = ((S.from + (S.gear - S.from) * Math.min(1, Math.max(0, (S.k - 0.3) / 0.4))) * PI) / 3;
    const live = S.k >= 0.7 ? S.gear : 0;
    movers.drivers.forEach((q, i) => (q.userData.on(live === i + 1), movers.driven[i].userData.on(live === i + 1)));
    return th;
  };
  /* the balancer's own pieces go into one group, so the second weight can turn about another shaft */
  const balGroup = new T.Group();
  for (const c of [...balG.children[0].children]) if (c !== movers.second) balGroup.add(c);
  balG.children[0].add(balGroup);

  const clutch = () => {
    const k = S.k,
      shift = k >= 1 ? 0 : k < 0.3 ? k / 0.3 : k < 0.7 ? 1 : (1 - k) / 0.3;
    return Math.max(shift, S.lever ?? 0);
  };
  return {
    pose,
    movers,
    angles: R,
    centres: {
      crank: [cx, cy, zP],
      clutch: [...A, zP + 0.03],
      input: [...A, 0.02],
      output: [...B, 0.02],
      drum: [...C, 0.02],
      sprocketZ: cs * (g.wr / 2 + 0.024),
    },
    get gear() {
      return S.gear;
    },
    /* 0 let go, 1 pulled in */
    get clutch() {
      return clutch();
    },
    get shifting() {
      return S.k < 1;
    },
    select(n, now = false) {
      if (n === S.gear) return;
      S.from = S.gear;
      S.gear = n;
      S.k = now ? 1 : 0;
    },
    pull(v) {
      S.hold = v;
    },
    reset() {
      Object.assign(S, { gear: 0, from: 0, k: 1, hold: false, lever: 0, wi: 0, wo: 0 });
    },
    /* turn the engine by dth and let everything after it follow. Returns how far the output shaft turned */
    turn(dth, dt, ratios) {
      S.k = Math.min(1, S.k + dt / 0.9);
      S.lever = (S.lever ?? 0) + ((S.hold ? 1 : 0) - (S.lever ?? 0)) * Math.min(1, dt * 7);
      const grip = 1 - clutch(),
        w = dt ? dth / dt : 0,
        locked = S.k >= 0.7 && S.gear ? ratios.g[S.gear - 1] : 0;
      const want = w / ratios.primary;
      S.wi += (want - S.wi) * (grip > 0.98 ? 1 : Math.min(1, dt * 9 * grip * grip));
      if (grip < 0.02) S.wi *= Math.exp(-dt * 0.8);
      if (locked) S.wo = S.wi / locked;
      else S.wo *= Math.exp(-dt * 1.2);
      R.crank += dth;
      R.input += S.wi * dt;
      R.output -= S.wo * dt;
      return S.wo * dt;
    },
  };
}
/* the rubber blocks between the rear sprocket and the wheel, and the axle through both */
export function cushDrive({ part, M, g, cs, xr }) {
  part(
    'cush-drive',
    [-0.62, 0, cs * 0.2],
    add => {
      const z = cs * (g.wr * 0.31 + 0.011);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TW;
        add(box(0.02, 0.0045, 0.016, 0.001), M.alu, [Math.cos(a) * 0.034, Math.sin(a) * 0.034, z], [0, 0, a]);
        for (const s of [-1, 1]) {
          const w = new T.Shape();
          w.absarc(0, 0, 0.0445, a + s * 0.09 + (s < 0 ? -0.5 : 0), a + s * 0.09 + (s < 0 ? 0 : 0.5), false);
          w.absarc(0, 0, 0.024, a + s * 0.09 + (s < 0 ? 0 : 0.5), a + s * 0.09 + (s < 0 ? -0.5 : 0), true);
          add(ext(w, 0.014, 0.0015, 12), M.friction, [0, 0, z]);
        }
      }
      add(ring(0.046, 0.002, 'z', 60, 8), M.alu, [0, 0, z]);
      add(cyl(0.0082, 0.0082, g.wr + 0.13, 'z', 24), M.chrome);
    },
    { pivot: [xr, g.Rr, 0], local: true, spin: 'r' },
  );
}
