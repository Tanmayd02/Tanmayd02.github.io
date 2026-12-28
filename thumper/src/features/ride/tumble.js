/* What happens after control is lost. The bike becomes one stiff, heavy body with a few hard points; the rider becomes
   a chain of joints. Both fall, slide, bounce and hit things by ordinary mechanics. Nothing is a canned animation. */
import * as T from 'three';
import { touch } from './solids.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  UP = V(0, 1, 0);

export function stiff({ mass, inertia, com, points }) {
  const p = V(),
    q = new T.Quaternion(),
    v = V(),
    w = V(),
    t = V(),
    r = V(),
    n = V(),
    u = V(),
    c1 = V(),
    c2 = V(),
    dq = new T.Quaternion(),
    qi = new T.Quaternion();
  /* turning force to change in spin, in world axes */
  const spin = a => {
    a.applyQuaternion(qi.copy(q).invert());
    a.set(a.x / inertia.x, a.y / inertia.y, a.z / inertia.z);
    return a.applyQuaternion(q);
  };
  const speedAt = (a, out) => out.crossVectors(w, a).add(v);
  const weightAt = (a, dir) => 1 / mass + dir.dot(c2.crossVectors(spin(c1.crossVectors(a, dir)), a));
  const kick = (a, dir, j) => {
    v.addScaledVector(dir, j / mass);
    w.add(spin(c1.crossVectors(a, dir).multiplyScalar(j)));
  };
  /* one hard point against one flat face */
  const meet = (P, dir, depth, dt, e, mu, hit) => {
    speedAt(r, t);
    const vn = t.dot(dir),
      bias = Math.min(1.6, Math.max(0, depth - 0.004) * 12);
    if (vn > bias) return;
    const j = Math.max(0, (-(1 + (vn < -0.8 ? e : 0)) * vn + bias) / weightAt(r, dir));
    kick(r, dir, j);
    speedAt(r, t);
    u.copy(t).addScaledVector(dir, -t.dot(dir));
    const slip = u.length();
    if (slip > 1e-4) {
      u.divideScalar(slip);
      kick(r, u, -Math.min(mu * j, slip / weightAt(r, u)));
    }
    P.shock = Math.max(P.shock || 0, j / mass);
    hit?.(P, slip, j / mass, r);
  };
  return {
    p,
    q,
    v,
    w,
    points,
    /* the place the model is drawn from: on the ground, between the wheels */
    origin: out => out.copy(com).negate().applyQuaternion(q).add(p),
    start(origin, turn, vel, spinNow) {
      q.copy(turn);
      p.copy(com).applyQuaternion(q).add(origin);
      v.copy(vel);
      w.copy(spinNow);
      points.forEach(o => (o.shock = 0));
    },
    step(dt, floor, solids, hit) {
      v.y -= 9.81 * dt;
      for (const P of points) {
        r.copy(P.at).applyQuaternion(q);
        const x = p.x + r.x,
          y = p.y + r.y,
          z = p.z + r.z,
          g = floor(x, z);
        if (y < g) meet(P, UP, g - y, dt, 0.22, P.mu, hit);
        for (const o of solids) {
          if (y > o.h + g) continue;
          const c = touch(o, x, z, 0.05);
          if (c) {
            n.set(c.nx, 0, c.nz);
            meet(P, n, Math.min(c.depth, 0.3), dt, 0.18, 0.4, hit);
          }
        }
      }
      w.multiplyScalar(1 - 0.25 * dt);
      const cap = w.length();
      if (cap > 14) w.multiplyScalar(14 / cap);
      p.addScaledVector(v, dt);
      dq.set((w.x * dt) / 2, (w.y * dt) / 2, (w.z * dt) / 2, 0).multiply(q);
      q.set(q.x + dq.x, q.y + dq.y, q.z + dq.z, q.w + dq.w).normalize();
    },
    still: () => v.length() < 0.25 && w.length() < 0.35,
  };
}

/* the rider, as joints. J holds the same names buildRider().place() reads */
const SIDE = ['L', 'R'],
  STICKS = [
    ['hip', 'sh'],
    ['sh', 'nk'],
    ['nk', 'hd'],
    ['sh', 'hd'],
    ['hL', 'hR'],
    ['s1L', 's1R'],
    ['hL', 's1R'],
    ['hR', 's1L'],
    ...SIDE.flatMap(s => [
      ['hip', 'h' + s],
      ['sh', 'h' + s],
      ['sh', 's1' + s],
      ['nk', 's1' + s],
      ['h' + s, 's1' + s],
      ['h' + s, 'kn' + s],
      ['kn' + s, 'an' + s],
      ['an' + s, 'to' + s],
      ['kn' + s, 'to' + s],
      ['s1' + s, 'el' + s],
      ['el' + s, 'wr' + s],
      ['wr' + s, 'ha' + s],
      ['el' + s, 'ha' + s],
    ]),
  ],
  /* joints that fold only so far */
  APART = [
    ['knL', 'knR', 0.14],
    ['hd', 'hip', 0.5],
    ...SIDE.flatMap(s => [
      ['h' + s, 'an' + s, 0.42],
      ['s1' + s, 'wr' + s, 0.24],
      ['kn' + s, 's1' + s, 0.3],
      ['hd', 'kn' + s, 0.3],
    ]),
  ],
  THICK = { hd: 0.135, hip: 0.12, sh: 0.12, nk: 0.08, hL: 0.1, hR: 0.1, s1L: 0.07, s1R: 0.07 };
export function limp() {
  const now = {},
    was = {};
  let bones = [];
  const d = V();
  return {
    now,
    start(J, vel, spin, about) {
      for (const k in J) {
        now[k] = J[k].clone();
        d.copy(J[k]).sub(about);
        was[k] = V().crossVectors(spin, d).add(vel); // a speed for now, turned into a place on the first step
      }
      bones = STICKS.map(([a, b]) => [a, b, now[a].distanceTo(now[b])]);
      this.fresh = true;
    },
    step(dt, floor, solids) {
      for (const k in now) {
        const P = now[k],
          O = was[k];
        if (this.fresh) O.multiplyScalar(-dt).add(P);
        const x = P.x,
          y = P.y,
          z = P.z,
          f = 0.9995;
        P.x += (P.x - O.x) * f;
        P.y += (P.y - O.y) * f - 9.81 * dt * dt;
        P.z += (P.z - O.z) * f;
        O.set(x, y, z);
      }
      this.fresh = false;
      for (let i = 0; i < 5; i++) {
        for (const [a, b, L] of bones) {
          d.copy(now[b]).sub(now[a]);
          const l = d.length() || 1e-6;
          d.multiplyScalar((l - L) / l / 2);
          now[a].add(d);
          now[b].sub(d);
        }
        for (const [a, b, L] of APART) {
          d.copy(now[b]).sub(now[a]);
          const l = d.length() || 1e-6;
          if (l >= L) continue;
          d.multiplyScalar((l - L) / l / 2);
          now[a].add(d);
          now[b].sub(d);
        }
      }
      for (const k in now) {
        const P = now[k],
          O = was[k],
          r = THICK[k] || 0.05,
          g = floor(P.x, P.z) + r;
        for (const o of solids) {
          if (P.y - r > o.h + g - r) continue;
          const c = touch(o, P.x, P.z, r);
          if (c) {
            P.x += c.nx * c.depth;
            P.z += c.nz * c.depth;
            /* most of the speed into a wall is lost, not returned */
            const vn = (P.x - O.x) * c.nx + (P.z - O.z) * c.nz;
            O.x += c.nx * vn * 0.9;
            O.z += c.nz * vn * 0.9;
          }
        }
        if (P.y < g) {
          const pen = g - P.y;
          P.y = g;
          const vx = P.x - O.x,
            vz = P.z - O.z,
            s = Math.hypot(vx, vz) || 1e-9,
            k2 = Math.min(1, (pen * 0.75) / s); // cloth on tarmac
          O.x += vx * k2;
          O.z += vz * k2;
          O.y = P.y + (O.y - P.y) * 0.25;
        }
      }
    },
    speed(dt) {
      let m = 0;
      for (const k of ['hip', 'sh', 'hd']) m = Math.max(m, now[k].distanceTo(was[k]) / dt);
      return m;
    },
  };
}
