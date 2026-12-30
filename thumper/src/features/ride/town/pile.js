/* Growing lists of corners that become shapes. No three.js in here, so the builder can run beside the page.
   Places are kept in metres from the corner of the cell, which keeps the numbers small and exact. */
import RECTS from '../../../assets/ride/walls.json';
export { RECTS };
const UP = [0, 1, 0];

/* walls, windows, gates: flat pieces cut from the sheet of walls.
   aux: how lit it is at night, how much it mirrors, height above the ground, light from street lamps */
export class Pile {
  P = [];
  N = [];
  U = [];
  C = [];
  A = [];
  I = [];
  floor = 0;
  lamp = null; // (x, y, z, normal) -> light from the street lamps
  /* p: bottom left corner seen from the front, u: unit vector to the right, v: up or away. w, h in metres */
  quad(p, u, v, w, h, tile, col = [1, 1, 1], { lit = 0, gloss = 0, crop = null, flip = false } = {}) {
    if (w < 0.02 || h < 0.02) return;
    const R = RECTS[tile] || RECTS.concrete,
      k = this.P.length / 3,
      nx = u[1] * v[2] - u[2] * v[1],
      ny = u[2] * v[0] - u[0] * v[2],
      nz = u[0] * v[1] - u[1] * v[0];
    let [a, b, c, d] = crop || [0, 0, 1, 1];
    if (flip) [a, c] = [c, a];
    for (let q = 0; q < 4; q++) {
      const i = q === 1 || q === 2 ? 1 : 0,
        j = q > 1 ? 1 : 0,
        x = p[0] + u[0] * w * i + v[0] * h * j,
        y = p[1] + u[1] * w * i + v[1] * h * j,
        z = p[2] + u[2] * w * i + v[2] * h * j;
      this.P.push(x, y, z);
      this.N.push(nx, ny, nz);
      this.U.push(R[0] + R[2] * (i ? c : a), R[1] + R[3] * (j ? d : b));
      this.C.push(col[0], col[1], col[2]);
      this.A.push(lit, gloss, y - this.floor, this.lamp ? this.lamp(x, y, z, nx, ny, nz) : 0);
    }
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /* any four corners, anticlockwise from the front, each with its own way out: for arches and domes */
  patch(q, n, tile, col, lit = 0) {
    const R = RECTS[tile],
      k = this.P.length / 3,
      len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
      w = Math.min(1, Math.max(len(q[0], q[1]), len(q[3], q[2])) / R[4]),
      h = Math.min(1, Math.max(len(q[1], q[2]), len(q[0], q[3])) / R[5]),
      o = (Math.abs(q[0][0] * 0.31 + q[0][1] * 0.17) % 1) * (1 - w),
      e = (Math.abs(q[0][1] * 0.23 + q[0][2] * 0.29) % 1) * (1 - h);
    q.forEach((p, i) => {
      this.P.push(p[0], p[1], p[2]);
      this.N.push(n[i][0], n[i][1], n[i][2]);
      this.U.push(R[0] + R[2] * (o + (i === 1 || i === 2 ? w : 0)), R[1] + R[3] * (e + (i > 1 ? h : 0)));
      this.C.push(col[0], col[1], col[2]);
      this.A.push(lit, 0, p[1] - this.floor, this.lamp ? this.lamp(p[0], p[1], p[2], n[i][0], n[i][1], n[i][2]) : 0);
    });
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /* a stretch of plain wall: pieces no bigger than the picture, each cut from another place in it */
  wall(p, u, v, w, h, tile, col, r = Math.random, lit = 0) {
    if (w < 0.05 || h < 0.05) return;
    const R = RECTS[tile],
      nw = Math.max(1, Math.ceil(w / R[4] - 0.05)),
      nh = Math.max(1, Math.ceil(h / R[5] - 0.05)),
      a = w / nw,
      b = h / nh,
      fw = Math.min(1, a / R[4]),
      fh = Math.min(1, b / R[5]);
    for (let i = 0; i < nw; i++)
      for (let j = 0; j < nh; j++) {
        const x = r() * (1 - fw),
          y = r() * (1 - fh),
          q = [p[0] + u[0] * a * i + v[0] * b * j, p[1] + u[1] * a * i + v[1] * b * j, p[2] + u[2] * a * i + v[2] * b * j];
        this.quad(q, u, v, a, b, tile, col, { crop: [x, y, x + fw, y + fh], flip: r() > 0.5, lit });
      }
  }
  /* a box by its front bottom left corner: w to the right, h up, d away from you */
  box(p, u, w, h, d, tile, col, { front = tile, lit = 0, top = true, under = false, back = true } = {}) {
    const n = [-u[2], 0, u[0]], // towards you
      b = [u[2], 0, -u[0]],
      at = (i, j, k) => [p[0] + u[0] * i + b[0] * k, p[1] + j, p[2] + u[2] * i + b[2] * k],
      m = [-u[0], 0, -u[2]],
      crop = (x, y, t) => [0, 0, Math.min(1, x / RECTS[t][4]), Math.min(1, y / RECTS[t][5])];
    this.quad(at(0, 0, 0), u, UP, w, h, front, col, { lit, crop: front !== tile ? null : crop(w, h, front) });
    this.quad(at(w, 0, 0), b, UP, d, h, tile, col, { crop: crop(d, h, tile) });
    this.quad(at(0, 0, d), n, UP, d, h, tile, col, { crop: crop(d, h, tile) });
    if (back) this.quad(at(w, 0, d), m, UP, w, h, tile, col, { crop: crop(w, h, tile) });
    if (top) this.quad(at(0, h, 0), u, b, w, d, tile, col, { crop: crop(w, d, tile) });
    if (under) this.quad(at(0, 0, d), u, n, w, d, tile, [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], { crop: crop(w, d, tile) });
  }
  get data() {
    return this.I.length
      ? {
          position: new Float32Array(this.P),
          normal: Int8Array.from(this.N, v => Math.round(v * 127)),
          uv: new Float32Array(this.U),
          color: Uint8Array.from(this.C, v => Math.max(0, Math.min(255, v * 170))), // up to 1.5
          aux: Uint8Array.from(this.A, v => Math.max(0, Math.min(2, v)) * 127.5),
          index: this.P.length > 196605 ? new Uint32Array(this.I) : new Uint16Array(this.I),
        }
      : null;
  }
}

/* concrete, kerbs, posts, small things: a colour over the picture of concrete */
export class Solid {
  P = [];
  N = [];
  U = [];
  C = [];
  I = [];
  corner(x, y, z, nx, ny, nz, u, v, c) {
    this.P.push(x, y, z);
    this.N.push(nx, ny, nz);
    this.U.push(u, v);
    this.C.push(c[0], c[1], c[2]);
    return this.P.length / 3 - 1;
  }
  /* four corners, anticlockwise seen from the front */
  face(a, b, c, d, col, size = 2) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
      n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      L = Math.hypot(...n) || 1,
      w = Math.hypot(...e) / size,
      h = Math.hypot(...f) / size;
    [n[0], n[1], n[2]] = [n[0] / L, n[1] / L, n[2] / L];
    const o = (Math.abs(a[0] + a[2]) * 0.37) % 1,
      k = this.corner(...a, ...n, o, 0, col);
    this.corner(...b, ...n, o + w, 0, col);
    this.corner(...c, ...n, o + w, h, col);
    this.corner(...d, ...n, o, h, col);
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /* a box standing at x, y, z, turned by h: a along, b up, d across */
  box(x, y, z, h, a, b, d, col, { under = false } = {}) {
    const c = Math.cos(h),
      s = Math.sin(h),
      at = (i, j, k) => [x + (c * a * i - s * d * k) / 2, y + b * j, z + (s * a * i + c * d * k) / 2];
    this.face(at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1), col);
    this.face(at(1, 0, -1), at(-1, 0, -1), at(-1, 1, -1), at(1, 1, -1), col);
    this.face(at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1), col);
    this.face(at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1), col);
    this.face(at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1), col);
    if (under) this.face(at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1), col);
  }
  /* a post: round, r0 at the foot and r1 at the top */
  post(x, y, z, r0, r1, h, col, n = 6, lid = false) {
    const k = this.P.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.28319,
        c = Math.cos(a),
        s = Math.sin(a);
      this.corner(x + c * r0, y, z + s * r0, c, 0, s, i / n, 0, col);
      this.corner(x + c * r1, y + h, z + s * r1, c, 0, s, i / n, h / 2, col);
    }
    for (let i = 0; i < n; i++) this.I.push(k + i * 2, k + i * 2 + 1, k + i * 2 + 2, k + i * 2 + 2, k + i * 2 + 1, k + i * 2 + 3);
    if (lid) {
      const m = this.corner(x, y + h, z, 0, 1, 0, 0.5, 0.5, col);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.28319;
        this.corner(x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1, 0, 1, 0, 0.5, 0.5, col);
        if (i) this.I.push(m, m + i + 1, m + i);
      }
    }
  }
  get data() {
    return this.I.length
      ? {
          position: new Float32Array(this.P),
          normal: Int8Array.from(this.N, v => Math.round(v * 127)),
          uv: new Float32Array(this.U),
          color: Uint8Array.from(this.C, v => Math.max(0, Math.min(255, v * 170))),
          index: this.P.length > 196605 ? new Uint32Array(this.I) : new Uint16Array(this.I),
        }
      : null;
  }
}

/* what lies flat: road, paving, paint, ground. kind of data by need */
export class Flat {
  P = [];
  U = [];
  L = [];
  C = [];
  I = [];
  /* two rails of corners a and b at the same places along; each { x, y, z, u, v, l?, c? } */
  band(rows, flip = false) {
    const k = this.P.length / 3;
    for (const row of rows)
      for (const q of row) {
        this.P.push(q[0], q[1], q[2]);
        this.U.push(q[3], q[4]);
        if (q.length > 5) this.L.push(q[5], q[6]);
        if (q.length > 7) this.C.push(q[7], q[8], q[9]);
      }
    const w = rows[0].length;
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < w; j++) {
        const a = k + i * w + j;
        flip ? this.I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : this.I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
  }
  get data() {
    if (!this.I.length) return null;
    const n = this.P.length / 3,
      normal = new Int8Array(n * 3);
    for (let i = 0; i < n; i++) normal[i * 3 + 1] = 127;
    const out = {
      position: new Float32Array(this.P),
      normal,
      uv: new Float32Array(this.U),
      index: this.P.length > 196605 ? new Uint32Array(this.I) : new Uint16Array(this.I),
    };
    if (this.L.length) out.lane = new Float32Array(this.L);
    if (this.C.length) out.color = Uint8Array.from(this.C, v => Math.max(0, Math.min(255, v * 170)));
    return out;
  }
}

/* light and shade lying on the ground: the pool under a lamp, the dark line at the foot of a wall. See ground.js */
export class Shade {
  P = [];
  S = [];
  A = [];
  I = [];
  corner(x, y, z, sx, sy, light, shade) {
    this.P.push(x, y, z);
    this.S.push(sx, sy);
    this.A.push(light, shade);
  }
  round(x, y, z, h, a, b, light, shade = 0) {
    const c = Math.cos(h),
      s = Math.sin(h),
      k = this.P.length / 3;
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      this.corner(x + c * a * i - s * b * j, y, z + s * a * i + c * b * j, i, j, light, shade);
    this.I.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  edge(p, q, n, w, y, shade) {
    const k = this.P.length / 3;
    this.corner(p[0], y, p[1], 0, 0, 0, shade);
    this.corner(q[0], y, q[1], 0, 0, 0, shade);
    this.corner(q[0] + n[0] * w, y, q[1] + n[1] * w, 1, 0, 0, shade);
    this.corner(p[0] + n[0] * w, y, p[1] + n[1] * w, 1, 0, 0, shade);
    const up = (q[1] - p[1]) * n[0] - (q[0] - p[0]) * n[1] > 0;
    if (up) this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    else this.I.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  get data() {
    return this.I.length
      ? {
          position: new Float32Array(this.P),
          soft: new Float32Array(this.S),
          amount: new Float32Array(this.A),
          index: new Uint16Array(this.I),
        }
      : null;
  }
}
