/* Daimler and Maybach's 1885 riding car, assembled one step at a time. Dimensions approximate, from museum replicas. */
import * as T from 'three';
import { V, cyl, box, ring, tube, rod, ext, blob, gear, helix, loft, place, fuse, lathe } from '../../models/procedural/kit.js';
import * as S from '../../core/stage.js';
export function First() {
  S.init();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.05, 40);
  camera.position.set(2.5, 1.35, 3.1);
  const M = (c, r, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const wood = M(0x8a5a30, 0.62),
    wood2 = M(0x9c6b3c, 0.6),
    iron = M(0x3a3a3c, 0.5, 0.8),
    brass = M(0xb48a3e, 0.3, 0.9),
    leather = M(0x4a2a18, 0.7),
    belt = M(0x6b4526, 0.8),
    flame = M(0xffb060, 0.4, 0, { emissive: 0xff7a1a, emissiveIntensity: 1.6 });
  const steps = Array.from({ length: 6 }, () => new T.Group()),
    spin = [];
  steps.forEach(g => scene.add(g));
  const put = (i, geo, m, p, r) => {
    place(geo, p, r);
    const q = new T.Mesh(geo, m);
    q.castShadow = q.receiveShadow = true;
    steps[i].add(q);
    return q;
  };
  const wb = 0.52,
    Rw = 0.325;
  for (const z of [-0.085, 0.085]) {
    put(
      0,
      ext(
        blob(
          [
            [0.47, 0.5],
            [0.36, 0.6],
            [0.1, 0.63],
            [-0.18, 0.6],
            [-0.4, 0.47],
            [-0.6, 0.36],
            [-0.61, 0.29],
            [-0.42, 0.33],
            [-0.24, 0.3],
            [-0.1, 0.235],
            [0.1, 0.235],
            [0.22, 0.33],
            [0.3, 0.47],
          ],
          0.35,
        ),
        0.034,
        0.004,
      ),
      wood,
      [0, 0, z],
    );
    put(
      0,
      ext(
        blob(
          [
            [0.03, 0.58],
            [-0.12, 0.56],
            [-0.22, 0.46],
            [-0.16, 0.34],
            [-0.02, 0.3],
            [0.1, 0.36],
            [0.16, 0.47],
            [0.12, 0.56],
          ],
          0.5,
        ),
        0.036,
        0.001,
      ),
      iron,
      [0, 0, z * 1.02],
    ).visible = false;
    put(0, rod([0.45, 0.53, z], [-0.58, 0.33, z], 0.006), iron);
    for (const p of [
      [0.4, 0.55],
      [0.0, 0.61],
      [-0.4, 0.42],
      [0.1, 0.25],
      [-0.1, 0.25],
    ])
      put(0, cyl(0.011, 0.011, 0.05, 'z', 10), iron, [p[0], p[1], z]);
  }
  for (const p of [
    [0.36, 0.57],
    [-0.24, 0.56],
    [-0.46, 0.4],
    [0.12, 0.255],
  ])
    put(0, box(0.05, 0.035, 0.18, 0.004), wood2, [p[0], p[1], 0]);
  const wheel = x => {
    const g = new T.Group(),
      l = [],
      k = [];
    l.push(ring(Rw - 0.03, 0.019, 'z', 72, 12).scale(1, 1, 1.15));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      l.push(
        rod([Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0], [Math.cos(a) * (Rw - 0.035), Math.sin(a) * (Rw - 0.035), 0], 0.013, 0.009, 10),
      );
    }
    l.push(cyl(0.046, 0.046, 0.085, 'z', 24));
    k.push(
      lathe(
        [
          [Rw - 0.009, -0.022],
          [Rw, -0.022],
          [Rw, 0.022],
          [Rw - 0.009, 0.022],
          [Rw - 0.009, -0.022],
        ],
        'z',
        80,
      ),
    );
    k.push(cyl(0.022, 0.022, 0.11, 'z', 16));
    for (const [q, m] of [
      [l, wood2],
      [k, iron],
    ]) {
      const o = new T.Mesh(fuse(q), m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    }
    g.position.set(x, Rw, 0);
    steps[1].add(g);
    spin.push([g, Rw]);
  };
  wheel(wb);
  wheel(-wb);
  for (const z of [-0.068, 0.068]) {
    put(1, rod([wb, Rw, z], [wb, 0.74, z], 0.015), iron);
  }
  put(1, box(0.05, 0.03, 0.17, 0.004), iron, [wb, 0.72, 0]);
  put(1, cyl(0.017, 0.017, 0.22, 'y'), iron, [wb, 0.83, 0]);
  put(
    1,
    tube(
      [
        [wb - 0.06, 0.93, -0.26],
        [wb, 0.945, -0.1],
        [wb, 0.945, 0.1],
        [wb - 0.06, 0.93, 0.26],
      ],
      0.0115,
      40,
    ),
    iron,
  );
  for (const z of [-0.24, 0.24]) put(1, cyl(0.017, 0.015, 0.11, 'z'), wood2, [wb - 0.05, 0.933, z]);
  put(
    1,
    tube(
      [
        [0.36, 0.57, 0],
        [0.44, 0.7, 0],
        [wb, 0.74, 0],
      ],
      0.018,
      20,
    ),
    iron,
  );
  for (const z of [-1, 1]) {
    put(
      2,
      tube(
        [
          [-0.02, 0.3, z * 0.1],
          [-0.06, 0.27, z * 0.26],
          [-0.12, 0.17, z * 0.37],
        ],
        0.011,
        24,
      ),
      iron,
    );
    put(2, helix([-0.06, 0.28, z * 0.22], [-0.1, 0.2, z * 0.34], 0.02, 0.0035, 6), iron);
    const g = new T.Group(),
      o = new T.Mesh(
        fuse([
          ring(0.09, 0.012, 'z', 40, 8),
          ...Array.from({ length: 6 }, (_, i) => rod([0, 0, 0], [Math.cos(i * 1.047) * 0.085, Math.sin(i * 1.047) * 0.085, 0], 0.006)),
        ]),
        iron,
      );
    o.castShadow = true;
    g.add(o);
    g.position.set(-0.13, 0.102, z * 0.385);
    steps[2].add(g);
    spin.push([g, 0.102]);
  }
  put(3, cyl(0.115, 0.115, 0.15, 'z', 40), iron, [0, 0.36, 0]);
  for (const z of [-0.08, 0.08]) put(3, cyl(0.1, 0.1, 0.012, 'z', 40), brass, [0, 0.36, z]);
  put(3, cyl(0.052, 0.056, 0.22, 'y', 32), iron, [0, 0.565, 0]);
  for (let i = 0; i < 7; i++) put(3, cyl(0.066, 0.066, 0.005, 'y', 32), iron, [0, 0.49 + i * 0.024, 0]);
  put(3, cyl(0.045, 0.05, 0.05, 'y', 28), brass, [0, 0.69, 0]);
  put(
    3,
    tube(
      [
        [-0.045, 0.66, 0.03],
        [-0.1, 0.64, 0.06],
        [-0.13, 0.5, 0.07],
        [-0.12, 0.34, 0.075],
      ],
      0.012,
      30,
    ),
    iron,
  );
  put(3, box(0.075, 0.09, 0.06, 0.006), brass, [0.1, 0.62, 0.055]);
  put(3, cyl(0.0065, 0.0065, 0.03, 'y', 12), brass, [0.1, 0.685, 0.055]);
  const fl = put(3, new T.SphereGeometry(0.013, 14, 10).scale(1, 1.7, 1), flame, [0.1, 0.71, 0.055]);
  const pul = put(4, cyl(0.055, 0.055, 0.03, 'z', 32), iron, [0, 0.36, 0.135]),
    P = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * 6.283;
    const big = Math.cos(a) < 0;
    P.push([(big ? -0.3 : 0) + Math.cos(a) * (big ? 0.1 : 0.058), (big ? 0.4 : 0.36) + Math.sin(a) * (big ? 0.1 : 0.058), 0.135]);
  }
  put(
    4,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        P.map(p => V(...p)),
        true,
      ),
      120,
      0.007,
      6,
      true,
    ).scale(1, 1, 1),
    belt,
  );
  put(4, cyl(0.095, 0.095, 0.026, 'z', 40), wood2, [-0.3, 0.4, 0.135]);
  put(4, gear(0.034, 12, 0.02, 0.008, 0.008), iron, [-0.3, 0.4, 0.095]);
  put(4, cyl(0.01, 0.01, 0.16, 'z'), iron, [-0.3, 0.4, 0.07]);
  const rg = new T.Group(),
    ro = new T.Mesh(gear(0.2, 70, 0.014, 0.185, 0.009), iron);
  ro.castShadow = true;
  rg.add(ro);
  rg.position.set(-wb, Rw, 0.085);
  steps[4].add(rg);
  spin.push([rg, Rw]);
  put(
    5,
    loft(
      [
        [0.2, 0.8, 0.03, 0.012, 0.012, 0.8],
        [0.17, 0.8, 0.055, 0.028, 0.022, 0.8],
        [0.04, 0.775, 0.085, 0.024, 0.024, 0.75],
        [-0.12, 0.775, 0.125, 0.028, 0.026, 0.75],
        [-0.24, 0.81, 0.135, 0.045, 0.03, 0.8],
        [-0.29, 0.835, 0.09, 0.03, 0.02, 0.8],
        [-0.295, 0.835, 0.02, 0.008, 0.006, 0.8],
      ],
      { n: 40, K: 60 },
    ),
    leather,
  );
  for (const x of [0.1, -0.18]) for (const z of [-0.06, 0.06]) put(5, rod([x, 0.6, z], [x, 0.765, z], 0.008), iron);
  const k = S.keyLight(1024),
    f = S.room(0.42);
  f.userData.b.scale.set(0.55, 0.8, 1);
  scene.add(k, f);
  const ctl = S.orbit(camera);
  ctl.target.set(0, 0.45, 0);
  ctl.enabled = false;
  ctl.maxDistance = 7;
  let n = 1;
  const pose = steps.map((_, i) => (i < 1 ? 1 : 0)),
    Y = [0, 0, 0, 0.7, 0, 0.8],
    X = [0, 0.7, 0, 0, -0.6, 0],
    Z = [0, 0, 0.7, 0, 0.5, 0];
  let run = false,
    a = 0;
  return {
    scene,
    camera,
    ctl,
    set(v) {
      n = v;
    },
    get n() {
      return n;
    },
    run(v) {
      run = v;
    },
    enter() {
      ctl.enabled = true;
      scene.environment = S.studio(S.NIGHT);
      scene.environmentIntensity = 0.6;
    },
    leave() {
      ctl.enabled = false;
      run = false;
    },
    resize() {
      const d = camera.position.clone().sub(ctl.target).normalize(),
        t = Math.tan((camera.fov * Math.PI) / 360);
      camera.position.copy(ctl.target).addScaledVector(d, Math.max(0.86 / t / camera.aspect, 0.62 / t));
    },
    update(dt, t) {
      steps.forEach((g, i) => {
        pose[i] += ((i < n ? 1 : 0) - pose[i]) * Math.min(1, dt * 5);
        const u = 1 - pose[i];
        g.visible = pose[i] > 0.02;
        g.position.set(X[i] * u, Y[i] * u, Z[i] * u);
      });
      if (run) {
        a += dt * 3;
        spin.forEach(([g, r]) => (g.rotation.z = (-a / r) * 0.33));
        steps.forEach(g => (g.position.y += Math.sin(t * 34) * 0.0016));
      }
      fl.scale.y = 1 + Math.sin(t * 17) * 0.2;
      ctl.update();
    },
  };
}
