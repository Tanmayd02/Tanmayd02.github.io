/* A fall on screen: takes the bike and the rider from the ride, lets tumble.js move them, and adds what comes off and
   what is left on the road. begin(), then update() every frame, then end() gives both back. */
import * as T from 'three';
import { limp, stiff } from './tumble.js';
import * as A from '../../audio/engine.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  STEP = 1 / 240,
  SPARKS = 140,
  BITS = 54,
  PUFFS = 26,
  MARKS = 260;
/* the hard points of a bike, and what each one breaks. Left is minus z, where the clutch is */
const pointsOf = g => {
  const f = g.wb / 2,
    [gx, gy, gz] = g.grip,
    [px, py, pz] = g.peg,
    both = (x, y, z, o, l, r) => [
      [x, y, z, { ...o, name: r }],
      [x, y, -z, { ...o, name: l }],
    ];
  return [
    [f, 0.01, 0, { mu: 0.85 }],
    [-f, 0.01, 0, { mu: 0.85 }],
    [f + g.Rf, g.Rf, 0, { mu: 0.8, name: 'front rim' }],
    [-f - g.Rr, g.Rr, 0, { mu: 0.8 }],
    ...both(gx, gy, gz + 0.07, { mu: 0.42, metal: 1 }, 'clutch lever', 'brake lever'),
    ...both(gx + 0.08, gy + 0.2, gz - 0.06, { mu: 0.3, soft: 1 }, 'left mirror', 'right mirror'),
    ...both(px, py, pz, { mu: 0.36, metal: 1 }, 'left footpeg', 'right footpeg'),
    ...both(0.06, 0.36, 0.24, { mu: 0.36, metal: 1, tough: 1 }, 'engine cover', 'clutch cover'),
    [-0.55, 0.42, 0.27, { mu: 0.36, metal: 1, tough: 1, name: 'silencer' }],
    ...both(-f - 0.12, g.seatH + 0.02, 0.12, { mu: 0.4 }, 'rear indicator', 'rear indicator'),
    [f - 0.1, gy - 0.12, 0, { mu: 0.4, name: 'headlamp' }],
    [0.16, g.seatH + 0.24, 0, { mu: 0.4, tough: 1, name: 'tank' }],
  ];
};

export function createFall(scene, calm) {
  const all = new T.Group();
  all.visible = false;
  scene.add(all);
  /* sparks: short bright lines */
  const sp = new Float32Array(SPARKS * 6),
    sc = new Float32Array(SPARKS * 6),
    sg = new T.BufferGeometry();
  sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  sg.setAttribute('color', new T.BufferAttribute(sc, 3));
  const sparks = new T.LineSegments(
    sg,
    new T.LineBasicMaterial({ vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
  );
  sparks.frustumCulled = false;
  /* bits of plastic, glass and metal */
  const bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }), BITS);
  bits.castShadow = true;
  bits.frustumCulled = false;
  /* dust */
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.55)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.2)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  const soft = new T.CanvasTexture(c),
    puffs = Array.from({ length: PUFFS }, () => {
      const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xb8a88c, transparent: true, depthWrite: false, opacity: 0 }));
      m.userData = { v: V(), t: 9 };
      all.add(m);
      return m;
    });
  /* scratches left on the road */
  const mp = new Float32Array(MARKS * 12),
    mg = new T.BufferGeometry();
  mg.setAttribute('position', new T.BufferAttribute(mp, 3));
  mg.setIndex(Array.from({ length: MARKS }, (_, i) => [0, 1, 2, 2, 1, 3].map(k => i * 4 + k)).flat());
  const marks = new T.Mesh(
    mg,
    new T.MeshBasicMaterial({
      color: 0x0c0c0d,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      side: 2,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  marks.frustumCulled = false;
  all.add(sparks, bits, marks);

  const S = Array.from({ length: SPARKS }, () => ({ p: V(), v: V(), t: 9 })),
    B = Array.from({ length: BITS }, () => ({ p: V(), v: V(), r: new T.Euler(), w: V(), s: V(), on: false })),
    rnd = (a = 1) => (Math.random() - 0.5) * 2 * a,
    mt = new T.Matrix4(),
    qt = new T.Quaternion(),
    col = new T.Color(),
    tmp = V(),
    from = V();
  let body,
    man,
    ragdoll = limp(),
    rig,
    noise = null,
    left = 0,
    t = 0,
    ns = 0,
    nb = 0,
    np = 0,
    nm = 0,
    scrape = 0,
    floor,
    solids,
    paint = 0x999999,
    said = 0;
  const trail = new Map();

  const spark = (p, v) => {
    const o = S[ns++ % SPARKS];
    o.p.copy(p);
    o.v.copy(v).multiplyScalar(0.55 + Math.random() * 0.3);
    o.v.x += rnd(1.3);
    o.v.z += rnd(1.3);
    o.v.y = 0.6 + Math.random() * 2.2;
    o.t = 0;
    o.life = 0.18 + Math.random() * 0.4;
  };
  const puff = (p, v, size) => {
    const m = puffs[np++ % PUFFS];
    m.position.copy(p);
    m.userData.v
      .copy(v)
      .multiplyScalar(0.25)
      .setY(0.35 + Math.random() * 0.4);
    m.userData.t = 0;
    m.userData.size = size * (0.7 + Math.random() * 0.6);
  };
  const burst = (p, v, n, hard) => {
    for (let i = 0; i < n; i++) {
      const o = B[nb++ % BITS],
        k = Math.random();
      o.p.copy(p).add(tmp.set(rnd(0.2), rnd(0.15), rnd(0.2)));
      o.v
        .copy(v)
        .multiplyScalar(0.3 + Math.random() * 0.6)
        .add(tmp.set(rnd(hard * 0.35), 1 + Math.random() * hard * 0.35, rnd(hard * 0.35)));
      o.r.set(rnd(3), rnd(3), rnd(3));
      o.w.set(rnd(16), rnd(16), rnd(16));
      o.s.set(0.02 + k * 0.07, 0.004 + Math.random() * 0.01, 0.015 + Math.random() * 0.05);
      o.on = true;
      bits.setColorAt((nb - 1) % BITS, col.set(k > 0.72 ? paint : k > 0.5 ? 0xd9e2e6 : k > 0.42 ? 0xe07a1a : 0x17181a));
    }
    bits.instanceColor.needsUpdate = true;
  };
  const mark = (P, x0, z0) => {
    const o = trail.get(P);
    trail.set(P, [x0, z0]);
    if (!o || Math.hypot(o[0] - x0, o[1] - z0) > 0.9 || Math.hypot(o[0] - x0, o[1] - z0) < 0.06) {
      if (o && Math.hypot(o[0] - x0, o[1] - z0) < 0.06) trail.set(P, o);
      return;
    }
    const dx = x0 - o[0],
      dz = z0 - o[1],
      l = Math.hypot(dx, dz),
      a = (-dz / l) * (P.metal ? 0.012 : 0.05),
      b = (dx / l) * (P.metal ? 0.012 : 0.05),
      i = (nm++ % MARKS) * 12,
      y0 = floor(o[0], o[1]) + 0.012,
      y1 = floor(x0, z0) + 0.012;
    mp.set([o[0] - a, y0, o[1] - b, o[0] + a, y0, o[1] + b, x0 - a, y1, z0 - b, x0 + a, y1, z0 + b], i);
    mg.attributes.position.needsUpdate = true;
  };
  const hit = (P, slip, shock, r) => {
    from.copy(body.p).add(r);
    const low = from.y < floor(from.x, from.z) + 0.12;
    if (low && slip > 1.5) {
      if (P.metal) {
        scrape = Math.max(scrape, slip);
        if (Math.random() < slip * 0.012) spark(from, tmp.copy(body.v));
      } else if (P.mu > 0.6 && Math.random() < 0.02) puff(from, body.v, 0.5);
      mark(P, from.x, from.z);
    }
    if (shock > 0.55 && t - said > 0.09) {
      said = t;
      A.smash(shock * 6);
      if (low) puff(from, body.v, 0.9);
      if (!P.tough) burst(from, body.v, Math.min(12, 3 + shock * 5), 2 + shock * 3);
    }
  };

  return {
    on: false,
    /* where to look */
    mid: V(),
    begin(o) {
      ({ rig, rider: man, floor, solids } = o);
      paint = o.paint;
      const { b, vel, psi, lean, why, strike } = o,
        g = b.geo;
      all.visible = true;
      this.on = true;
      this.why = why;
      t = said = scrape = left = 0;
      trail.clear();
      rig.updateMatrixWorld(true);
      const com = V(0.02, 0.5, 0);
      body = stiff({
        mass: o.kg,
        inertia: V(13, 36, 33),
        com,
        points: pointsOf(g).map(([a, c1, d, m]) => ({ at: V(a, c1, d).sub(com), ...m })),
      });
      const fwd = V(Math.cos(psi), 0, Math.sin(psi)),
        right = V(-Math.sin(psi), 0, Math.cos(psi)),
        side = Math.sign(lean) || (Math.random() < 0.5 ? -1 : 1),
        vb = vel.clone(),
        vr = vel.clone(),
        wb = V(),
        wr = V();
      if (strike) {
        /* the bike stops against it, the tail lifts and swings; the rider does not stop */
        const n = V(strike.nx, 0, strike.nz),
          into = strike.closing,
          square = Math.min(1, Math.abs(fwd.dot(n)));
        vb.addScaledVector(n, into * 1.12);
        vb.y = 0.4 + into * 0.07 * square;
        vr.addScaledVector(n, into * (0.22 + 0.45 * (1 - square)));
        vr.y = Math.min(3.4, 0.5 + into * 0.2 * square);
        wb.addScaledVector(right, -Math.min(6.5, into * 0.42) * square * Math.sign(-fwd.dot(n) || 1));
        wb.y += -Math.sign(right.dot(n) || side) * into * (0.1 + 0.22 * (1 - square));
        wb.addScaledVector(fwd, side * (1.2 + into * 0.08));
        wr.addScaledVector(right, -Math.min(4.5, into * 0.32) * square);
        burst(
          from
            .copy(rig.position)
            .addScaledVector(fwd, 0.8)
            .setY(rig.position.y + 0.75),
          vb,
          Math.min(30, 8 + into * 1.6),
          into,
        );
        A.smash(into);
        said = 0.12;
      } else {
        /* the tyres let go: over it goes, still at full speed */
        wb.addScaledVector(fwd, side * (why === 'lean' ? 1.6 : 2.6));
        wb.y += side * 0.7;
        wr.addScaledVector(fwd, side * 1.5);
        vr.multiplyScalar(0.96);
        vr.y = 0.25;
        A.hit('thud');
      }
      body.start(rig.position, rig.quaternion, vb, wb);
      /* the first blow lands on the nose */
      if (strike?.front)
        for (const P of body.points)
          if (/rim|headlamp|mirror/.test(P.name || '')) P.shock = strike.closing / (/mirror/.test(P.name) ? 60 : 9);
      /* the rider lets go: joints from where they sat, now in the open */
      const J = {},
        seat = o.joints;
      for (const k in seat) J[k] = man.root.localToWorld(seat[k].clone());
      scene.add(man.root);
      man.root.position.set(0, 0, 0);
      man.root.rotation.set(0, 0, 0);
      man.root.scale.setScalar(1);
      ragdoll.start(J, vr, wr, J.hip.clone());
      noise = A.grind();
      this.mid.copy(rig.position).setY(rig.position.y + 0.6);
    },
    update(dt) {
      left += dt;
      t += dt;
      scrape *= Math.pow(0.0004, dt);
      let guard = 0;
      while (left > STEP && guard++ < 24) {
        left -= STEP;
        body.step(STEP, floor, solids, hit);
        ragdoll.step(STEP, floor, solids);
      }
      if (guard >= 24) left = 0;
      body.origin(rig.position);
      rig.quaternion.copy(body.q);
      man.place(ragdoll.now);
      noise?.set(scrape);
      this.mid.lerp(tmp.copy(body.p).lerp(ragdoll.now.hip, 0.55), Math.min(1, dt * 7));
      S.forEach((o, i) => {
        o.t += dt;
        const k = Math.max(0, 1 - o.t / (o.life || 1));
        if (!k) return sc.fill(0, i * 6, i * 6 + 6);
        o.v.y -= 9.81 * dt;
        o.p.addScaledVector(o.v, dt);
        if (o.p.y < floor(o.p.x, o.p.z)) o.v.y = Math.abs(o.v.y) * 0.4;
        sp.set([o.p.x, o.p.y, o.p.z, o.p.x - o.v.x * 0.022, o.p.y - o.v.y * 0.022, o.p.z - o.v.z * 0.022], i * 6);
        sc.set([3 * k, 1.7 * k * k, 0.5 * k * k, 1.2 * k, 0.4 * k, 0], i * 6);
      });
      sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
      B.forEach((o, i) => {
        if (o.on) {
          const g = floor(o.p.x, o.p.z) + 0.006;
          o.v.y -= 9.81 * dt;
          o.p.addScaledVector(o.v, dt);
          if (o.p.y < g) {
            o.p.y = g;
            o.v.y = Math.abs(o.v.y) > 0.7 ? -o.v.y * 0.3 : 0;
            o.v.x *= 0.72;
            o.v.z *= 0.72;
            o.w.multiplyScalar(0.55);
            if (!o.v.y) o.r.set(0, o.r.y, 0);
          }
          o.r.x += o.w.x * dt;
          o.r.y += o.w.y * dt;
          o.r.z += o.w.z * dt;
        }
        bits.setMatrixAt(i, mt.compose(o.p, qt.setFromEuler(o.r), o.on ? o.s : tmp.set(0, 0, 0)));
      });
      bits.instanceMatrix.needsUpdate = true;
      for (const m of puffs) {
        const u = m.userData;
        u.t += dt;
        const k = u.t / 1.3;
        m.visible = k < 1;
        if (k >= 1) continue;
        u.v.multiplyScalar(1 - dt * 1.4);
        m.position.addScaledVector(u.v, dt);
        m.scale.setScalar((u.size || 0.5) * (0.5 + k * 2.2));
        m.material.opacity = 0.5 * (1 - k) * Math.min(1, k * 8);
      }
      this.t = t;
      this.over = t > 1.1 && ((body.still() && ragdoll.speed(STEP) < 0.35) || t > 6.5);
      if (this.over && noise) {
        noise.stop();
        noise = null;
      }
      return this.over;
    },
    /* what broke and what only got scratched, worst first */
    damage() {
      const broken = new Set(),
        scratched = new Set();
      for (const P of body?.points || []) {
        if (!P.name || !P.shock) continue;
        if (P.shock > (P.tough ? 2.4 : P.soft ? 0.12 : 0.5)) broken.add(P.name);
        else if (P.shock > 0.05) scratched.add(P.name);
      }
      for (const n of broken) scratched.delete(n);
      return { broken: [...broken], scratched: [...scratched] };
    },
    end() {
      if (!this.on) return;
      this.on = false;
      noise?.stop();
      noise = null;
      rig.rotation.set(0, 0, 0);
      rig.add(man.root);
      for (const o of S) o.t = 9;
      sc.fill(0);
      sg.attributes.color.needsUpdate = true;
      for (const m of puffs) m.visible = false;
    },
    /* a new ride starts on a clean road */
    clear() {
      this.end();
      all.visible = false;
      for (const o of B) o.on = false;
      mp.fill(0);
      mg.attributes.position.needsUpdate = true;
      nm = 0;
    },
    calm,
  };
}
