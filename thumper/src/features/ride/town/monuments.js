/* What a city is known by, built from plain shapes at its real place and size: India Gate, Qutub Minar, the Red Fort.
   Drawn here from published heights and the outlines in the map. No model and no picture of anybody else is in it.

   Each kind is a function of its own frame: at(i, j, k) is i metres to the right, j up and k towards whoever stands in front. */
const TAU = Math.PI * 2,
  CREAM = [1.02, 0.93, 0.78],
  RED = [0.98, 0.5, 0.36],
  SAND = [1.24, 0.6, 0.44], // the same red on the rough stone
  WHITE = [1.32, 1.29, 1.22],
  DARK = [0.42, 0.42, 0.4];

export function mason({ walls, solid, X, Z, near, r }) {
  const frame = (x, z, h) => {
    const c = Math.cos(h),
      s = Math.sin(h);
    return {
      at: (i, j, k = 0) => [x + c * i - s * k - X, j, z + s * i + c * k - Z],
      u: [c, 0, s],
      n: [-s, 0, c],
    };
  };
  const UP = [0, 1, 0],
    minus = v => [-v[0], -v[1], -v[2]];
  /* a block: its middle at i, k; y is its foot */
  const block = (f, i, y, k, w, h, d, tile, col, lit = 0.5, lid = true) => {
    for (const [p, u, L] of [
      [f.at(i - w / 2, y, k + d / 2), f.u, w],
      [f.at(i + w / 2, y, k + d / 2), minus(f.n), d],
      [f.at(i - w / 2, y, k - d / 2), f.n, d],
      [f.at(i + w / 2, y, k - d / 2), minus(f.u), w],
    ])
      walls.wall(p, u, UP, L, h, tile, col, r, lit);
    if (lid) walls.quad(f.at(i - w / 2, y + h, k + d / 2), f.u, minus(f.n), w, d, 'concrete', col, { lit: lit * 0.3 });
  };
  /* something round: profile is a list of [radius, height], from the foot to the top. ripple: how deep its flutes are */
  const round = (f, i, k, profile, tile, col, { lit = 0.5, sides = near ? 20 : 10, ripple = 0, bands = null } = {}) => {
    const dir = q => (q / sides) * TAU,
      rad = (R, q) => R * (1 - (q % 2 ? ripple : 0));
    for (let p = 0; p + 1 < profile.length; p++) {
      const [r0, y0] = profile[p],
        [r1, y1] = profile[p + 1],
        lean = Math.atan2(r0 - r1, y1 - y0 || 1e-3),
        c = bands ? bands(p) : col;
      for (let q = 0; q < sides; q++) {
        const pt = (R, y, a) => f.at(i + Math.cos(dir(a)) * rad(R, a), y, k + Math.sin(dir(a)) * rad(R, a)),
          nm = a => {
            const e = Math.cos(lean),
              v = [Math.cos(dir(a)) * e, Math.sin(lean), Math.sin(dir(a)) * e];
            return [f.u[0] * v[0] + f.n[0] * v[2], v[1], f.u[2] * v[0] + f.n[2] * v[2]];
          };
        walls.patch(
          [pt(r0, y0, q + 1), pt(r0, y0, q), pt(r1, y1, q), pt(r1, y1, q + 1)],
          [nm(q + 1), nm(q), nm(q), nm(q + 1)],
          tile,
          c,
          lit,
        );
      }
    }
  };
  /* an onion or a half ball on a drum, with its spike */
  const dome = (f, i, y, k, R, col, { drum = R * 0.5, onion = 0.06, spike = R * 0.45, lit = 0.6 } = {}) => {
    const p = [
        [R * 0.96, y],
        [R * 0.96, y + drum],
      ],
      n = near ? 9 : 5;
    for (let a = 0; a <= n; a++) {
      const q = (a / n) * (Math.PI / 2);
      p.push([Math.max(0.02, R * Math.cos(q) * (1 + onion * Math.sin(q * 2))), y + drum + R * 1.08 * Math.sin(q)]);
    }
    round(f, i, k, p, 'plasterA', col, { lit });
    const t = f.at(i, y + drum + R * 1.06, k);
    if (spike > 0.3) solid.post(...t, R * 0.05 + 0.05, 0.03, spike, [0.8, 0.62, 0.25], 6);
  };
  /* a wall with an arched way through it: w wide, h high; the way is o wide, its sides end at y1 and its crown is at y2 */
  const arch = (f, i, y, k, w, h, d, o, y1, y2, tile, col, lit = 0.5) => {
    const n = near ? 12 : 6,
      side = (w - o) / 2,
      curve = q => y + y1 + (y2 - y1) * Math.sqrt(Math.max(0, 1 - ((q * 2) / o) ** 2));
    for (const e of [1, -1]) {
      const at = (a, b) => f.at(i + a * e, b, k + (d / 2) * e),
        u = e > 0 ? f.u : minus(f.u),
        m = e > 0 ? f.n : minus(f.n);
      walls.wall(at(-w / 2, y), u, UP, side, h, tile, col, r, lit);
      walls.wall(at(o / 2, y), u, UP, side, h, tile, col, r, lit);
      for (let q = 0; q < n; q++) {
        const a = -o / 2 + (o * q) / n,
          b = a + o / n,
          rows = Math.max(1, Math.round((y + h - curve(a)) / 5));
        for (let j = 0; j < rows; j++) {
          const lo = (v, g) => curve(v) + ((y + h - curve(v)) * g) / rows;
          walls.patch([at(a, lo(a, j)), at(b, lo(b, j)), at(b, lo(b, j + 1)), at(a, lo(a, j + 1))], [m, m, m, m], tile, col, lit);
        }
      }
    }
    /* inside the way */
    const shadeC = col.map(c => c * 0.72);
    walls.wall(f.at(i - o / 2, y, k + d / 2), minus(f.n), UP, d, y1, tile, shadeC, r, lit * 1.3);
    walls.wall(f.at(i + o / 2, y, k - d / 2), f.n, UP, d, y1, tile, shadeC, r, lit * 1.3);
    for (let q = 0; q < n; q++) {
      const a = -o / 2 + (o * q) / n,
        b = a + o / n,
        m = [0, -1, 0];
      walls.patch(
        [
          f.at(i + a, curve(a), k + d / 2),
          f.at(i + a, curve(a), k - d / 2),
          f.at(i + b, curve(b), k - d / 2),
          f.at(i + b, curve(b), k + d / 2),
        ].reverse(),
        [m, m, m, m],
        tile,
        shadeC,
        lit * 1.3,
      );
    }
    for (const [a, b] of [
      [-w / 2, -1],
      [w / 2, 1],
    ])
      walls.wall(b < 0 ? f.at(i + a, y, k - d / 2) : f.at(i + a, y, k + d / 2), b < 0 ? f.n : minus(f.n), UP, d, h, tile, col, r, lit);
    walls.quad(f.at(i - w / 2, y + h, k + d / 2), f.u, minus(f.n), w, d, 'concrete', col, { lit: 0.1 });
  };
  /* a small pavilion on four legs, as they stand on every Mughal roof */
  const kiosk = (f, i, y, k, R, col = WHITE) => {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        solid.post(...f.at(i + a * R * 0.62, y, k + b * R * 0.62), R * 0.13, R * 0.13, R * 1.5, [0.8, 0.5, 0.4], near ? 6 : 4);
    block(f, i, y + R * 1.5, k, R * 1.9, R * 0.18, R * 1.9, 'plasterA', col, 0.5);
    dome(f, i, y + R * 1.6, k, R * 0.85, col, { drum: R * 0.1 });
  };
  const flag = (f, i, y, k, tall, w) => {
    const h = w / 1.5;
    solid.post(...f.at(i, y, k), 0.16 + tall * 0.004, 0.1, tall, [0.86, 0.87, 0.88], 8);
    const n = near ? 8 : 4,
      wave = a => Math.sin(a * 0.55) * w * 0.035 * Math.min(1, a / 3),
      put = (a, b, y0, y1, c) => {
        const A = [f.at(i + a, y0, k + wave(a)), f.at(i + b, y0, k + wave(b)), f.at(i + b, y1, k + wave(b)), f.at(i + a, y1, k + wave(a))];
        solid.face(...A, c, 60);
        solid.face(A[1], A[0], A[3], A[2], c, 60);
      };
    [
      [0.05, 0.36, 0.1],
      [1.25, 1.25, 1.22],
      [1.35, 0.52, 0.1],
    ].forEach((c, j) => {
      const y0 = y + tall - h + (h / 3) * j;
      for (let q = 0; q < n; q++) put((w * q) / n, (w * (q + 1)) / n, y0, y0 + h / 3, c);
    });
    /* the wheel in the middle */
    const R = h / 6.6,
      cy = y + tall - h / 2,
      cx = w / 2;
    for (let q = 0; q < (near ? 16 : 0); q++) {
      const a = (q / 16) * TAU,
        b = ((q + 1) / 16) * TAU,
        p = (t, g) => f.at(i + cx + Math.cos(t) * R * g, cy + Math.sin(t) * R * g, k + wave(cx + Math.cos(t) * R) + 0.03),
        m = (t, g) => f.at(i + cx + Math.cos(t) * R * g, cy + Math.sin(t) * R * g, k + wave(cx + Math.cos(t) * R) - 0.03);
      solid.face(p(a, 0.82), p(a, 1), p(b, 1), p(b, 0.82), [0.05, 0.1, 0.42], 60);
      solid.face(m(b, 0.82), m(b, 1), m(a, 1), m(a, 0.82), [0.05, 0.1, 0.42], 60);
    }
  };
  return { frame, block, round, dome, arch, kiosk, flag };
}

/* kind -> what to build, and what of it can be hit: [i, k, half width, half depth, height] */
export const KINDS = {
  gate(m, { block, arch, round }) {
    const f = m.f;
    block(f, 0, 0, 0, 34, 1.1, 24, 'stone', CREAM, 0.3);
    arch(f, 0, 1.1, 0, 27, 27, 17, 9.1, 17.2, 21.7, 'stone', CREAM, 0.75);
    /* the lower arches at the ends, as deep niches */
    for (const e of [-1, 1]) block(f, e * 13.45, 1.1, 0, 0.25, 13, 5.4, 'concrete', DARK, 0.25);
    block(f, 0, 28.1, 0, 29, 1.3, 19, 'stone', CREAM, 0.6);
    block(f, 0, 29.4, 0, 26, 6, 16.4, 'stone', CREAM, 0.7);
    block(f, 0, 35.4, 0, 27.4, 0.9, 17.8, 'stone', CREAM, 0.6);
    block(f, 0, 36.3, 0, 19, 2.4, 12.4, 'stone', CREAM, 0.6);
    block(f, 0, 38.7, 0, 12.5, 1.7, 9, 'stone', CREAM, 0.6);
    round(
      f,
      0,
      0,
      [
        [3.6, 40.4],
        [4.4, 41.9],
        [0.1, 41.95],
      ],
      'stone',
      CREAM,
      { lit: 0.5 },
    );
    return {
      solid: [
        [-9, 0, 4.6, 8.6, 30],
        [9, 0, 4.6, 8.6, 30],
      ],
      what: 'India Gate',
    };
  },
  canopy(m, { block, round, dome }) {
    const f = m.f;
    block(f, 0, 0, 0, 13, 3, 13, 'stone', RED, 0.3);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        for (const [c, d] of [
          [0, 0],
          [1.3, 0],
        ])
          round(
            f,
            a * (4.6 - c),
            b * (4.6 - d),
            [
              [0.5, 3],
              [0.42, 13.5],
            ],
            'plasterA',
            CREAM,
            { sides: 8 },
          );
    block(f, 0, 13.5, 0, 12, 2.2, 12, 'stone', CREAM, 0.6);
    dome(f, 0, 15.7, 0, 4, CREAM, { drum: 0.8, spike: 1.6 });
    return { solid: [[0, 0, 6.5, 6.5, 15]], what: 'the canopy' };
  },
  minar(m, { round, block, near }) {
    const f = m.f,
      S = [
        [7.15, 0],
        [4.95, 29],
        [4.6, 29],
        [3.75, 44.6],
        [3.5, 44.6],
        [2.95, 57],
        [2.75, 57],
        [2.2, 64.4],
        [2.1, 64.4],
        [1.35, 71.6],
      ];
    block(f, 0, 0, 0, 17, 0.8, 17, 'stone', RED, 0.3);
    for (let i = 0; i < S.length; i += 2) {
      const [a, b] = [S[i], S[i + 1]],
        pale = i >= 6,
        steps = near ? 6 : 2,
        p = Array.from({ length: steps + 1 }, (_, q) => [a[0] + ((b[0] - a[0]) * q) / steps, a[1] + ((b[1] - a[1]) * q) / steps]);
      round(f, 0, 0, p, 'stone', RED, {
        sides: near ? 32 : 16,
        ripple: pale ? 0 : 0.075,
        lit: 0.7,
        bands: q => (pale && q % 3 !== 2 ? WHITE : i === 0 && q % 3 === 2 ? [0.86, 0.44, 0.32] : RED),
      });
      /* the balcony over it */
      round(
        f,
        0,
        0,
        [
          [b[0], b[1] - 1.7],
          [b[0] + 1.15, b[1] - 0.2],
          [b[0] + 1.15, b[1] + 0.9],
          [b[0] * 0.8, b[1] + 0.9],
        ],
        'stone',
        pale ? CREAM : RED,
        { sides: near ? 24 : 12, lit: 0.8 },
      );
    }
    round(
      f,
      0,
      0,
      [
        [1.5, 72.4],
        [0.1, 73.1],
      ],
      'stone',
      RED,
      { sides: 10 },
    );
    return { solid: [[0, 0, 7.4, 7.4, 60]], what: 'Qutub Minar' };
  },
  lahori(m, { block, arch, round, dome, kiosk, flag }) {
    const f = m.f;
    arch(f, 0, 0, 0, 24, 23, 14, 8, 8.6, 13, 'stone', SAND, 0.7);
    block(f, 0, 23, 6, 24, 1.6, 1, 'stone', SAND, 0.6);
    for (let i = -3; i <= 3; i++) dome(f, i * 2.6, 24.4, 5.5, 1.05, WHITE, { drum: 0.9, onion: 0.16, spike: 0.7 });
    for (const e of [-1, 1]) {
      round(
        f,
        e * 16.4,
        3,
        [
          [5.8, 0],
          [5.4, 24],
          [6, 24.4],
          [6, 26],
          [4.4, 26],
        ],
        'stone',
        SAND,
        { sides: 8, lit: 0.7 },
      );
      kiosk(f, e * 16.4, 26, 3, 3.6);
      block(f, e * 27, 0, 0, 14, 17, 10, 'stone', SAND, 0.6);
    }
    flag(f, 0, 23, -2, 17, 8);
    return {
      solid: [
        [-16, 0, 12, 9, 25],
        [16, 0, 12, 9, 25],
      ],
      what: 'the Red Fort',
    };
  },
  /* the hall with three domes and two minarets, on its high base; three sides of the court are open galleries */
  jama(m, { frame, block, arch, round, dome, kiosk, near }) {
    const f = m.f;
    block(f, 0, 0, 0, 104, 8.5, 104, 'stone', SAND, 0.35);
    block(f, 0, 7.6, 0, 105, 0.5, 105, 'stone', CREAM, 0.4, false);
    /* the way up to the gate */
    const n = near ? 12 : 4;
    for (let q = 0; q < n; q++) block(f, 0, 0, 52 + ((q + 0.5) * 11) / n, 30, 8.5 * (1 - (q + 0.5) / n), 11 / n, 'stone', SAND, 0.4);
    /* open galleries: a row of arches in front, a roof over them */
    const c = Math.cos(m.h),
      e = Math.sin(m.h);
    for (const [i, k, h, from, to] of [
      [0, 51, 0, -51.5, 51.5],
      [-51, 2, Math.PI / 2, -49, 46],
      [51, 2, -Math.PI / 2, -46, 49],
    ]) {
      const g = frame(m.x + c * i - e * k, m.z + e * i + c * k, m.h + h),
        L = near ? 5.15 : 10.3;
      for (let q = from + L / 2; q < to; q += L) {
        if (h === 0 && Math.abs(q) < 9) continue;
        arch(g, q, 8.5, 0, L, 5.2, 0.9, L * 0.66, 2.3, 4.2, 'stone', SAND, 0.5);
      }
      block(g, (from + to) / 2, 13.2, -2.4, to - from, 0.5, 4.4, 'stone', SAND, 0.4);
    }
    arch(f, 0, 8.5, 48, 17, 13.5, 9, 5.5, 6, 8.6, 'stone', SAND, 0.6);
    for (const [i, k] of [
      [-49, 49],
      [49, 49],
      [-49, -45],
      [49, -45],
    ])
      kiosk(f, i, 13.7, k, 3);
    block(f, 0, 8.5, -38, 62, 13, 24, 'stone', SAND, 0.6);
    arch(f, 0, 8.5, -24.5, 17, 19, 4, 9, 9.5, 14.5, 'plasterA', WHITE, 0.7);
    for (const i of [-24, -17.5, -11.5, 11.5, 17.5, 24]) arch(f, i, 8.5, -25.8, 5.6, 11, 1.2, 3.8, 5, 7.6, 'stone', SAND, 0.5);
    dome(f, 0, 21.5, -39, 8.6, WHITE, { drum: 4.6, onion: 0.14, spike: 5 });
    for (const e of [-1, 1]) {
      dome(f, e * 20, 21.5, -39, 6.9, WHITE, { drum: 3, onion: 0.14, spike: 4 });
      round(
        f,
        e * 33,
        -26,
        [
          [3, 8.5],
          [2.6, 20],
          [2.4, 32],
          [2.1, 44],
        ],
        'stone',
        SAND,
        { bands: q => (q % 2 ? WHITE : SAND), lit: 0.7, sides: 12 },
      );
      for (const y of [20, 32, 44])
        round(
          f,
          e * 33,
          -26,
          [
            [2.2, y - 0.9],
            [3.4, y],
            [3.4, y + 0.8],
            [2, y + 0.8],
          ],
          'stone',
          SAND,
          { sides: 12 },
        );
      kiosk(f, e * 33, 44.6, -26, 2.1);
    }
    return { solid: [[0, 0, 52, 52, 14]], what: 'Jama Masjid' };
  },
  tomb(m, { block, arch, dome, kiosk }) {
    const f = m.f,
      w = m.size || 28;
    block(f, 0, 0, 0, w * 1.25, 3.2, w * 1.25, 'stone', SAND, 0.35);
    block(f, 0, 3.2, 0, w, w * 0.62, w, 'stone', SAND, 0.6);
    for (const [i, k, turn] of [
      [0, w / 2 + 0.4, 0],
      [0, -w / 2 - 0.4, 0],
    ])
      (arch(f, i, 3.2, k, w * 0.36, w * 0.7, 1.4, w * 0.2, w * 0.3, w * 0.46, 'plasterA', CREAM, 0.7), void turn);
    for (const a of [-1, 1]) for (const b of [-1, 1]) kiosk(f, a * w * 0.42, 3.2 + w * 0.62, b * w * 0.42, w * 0.085);
    dome(f, 0, 3.2 + w * 0.62, 0, w * 0.29, WHITE, { drum: w * 0.2, onion: 0.14, spike: w * 0.13 });
    return { solid: [[0, 0, w * 0.63, w * 0.63, w * 0.8]], what: 'the tomb' };
  },
  /* only the dome: the building under it is in the map */
  cupola(m, { block, dome, kiosk }) {
    const f = m.f;
    block(f, 0, m.on, 0, 22, 5, 22, 'stone', CREAM, 0.6);
    for (const a of [-1, 1]) for (const b of [-1, 1]) kiosk(f, a * 8.6, m.on + 5, b * 8.6, 1.9, CREAM);
    dome(f, 0, m.on + 5, 0, 8.4, CREAM, { drum: 6, spike: 3.4 });
    return { solid: [], what: 'the ministry' };
  },
  bhavan(m, { block, round, dome }) {
    const f = m.f;
    for (const [i, w, d] of [
      [0, 74, 60],
      [-62, 50, 44],
      [62, 50, 44],
    ]) {
      block(f, i, 0, -d / 2, w, 6.5, d, 'plasterA', RED, 0.4);
      block(f, i, 6.5, -d / 2, w, 12, d, 'stone', CREAM, 0.6);
      block(f, i, 18.5, -d / 2, w + 2, 1, d + 2, 'stone', RED, 0.5);
    }
    for (let i = -5.5; i <= 5.5; i++)
      round(
        f,
        i * 5.6,
        3,
        [
          [0.95, 6.5],
          [0.8, 18],
        ],
        'plasterA',
        CREAM,
        { sides: 10, lit: 0.7 },
      );
    block(f, 0, 0, 2.5, 66, 6.5, 5, 'plasterA', CREAM, 0.4);
    block(f, 0, 18, 2, 66, 1.6, 6, 'stone', CREAM, 0.6);
    block(f, 0, 19.5, -26, 30, 6, 30, 'stone', CREAM, 0.6);
    round(
      f,
      0,
      -26,
      [
        [12.6, 25.5],
        [12.6, 34],
        [13.4, 34],
        [13.4, 36.5],
      ],
      'stone',
      CREAM,
      { lit: 0.7 },
    );
    dome(f, 0, 36.5, -26, 11.8, [0.5, 0.56, 0.5], { drum: 1, spike: 9, onion: 0 });
    return { solid: [[0, -26, 88, 30, 18]], what: 'Rashtrapati Bhavan' };
  },
  mast(m, { flag, block }) {
    block(m.f, 0, 0, 0, 5, 0.9, 5, 'stone', CREAM, 0.3);
    flag(m.f, 0, 0.9, 0, 62, 27);
    return { solid: [[0, 0, 2.5, 2.5, 20]], what: 'the flagpole' };
  },
};
