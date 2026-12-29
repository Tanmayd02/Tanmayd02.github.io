/* Light and shade that lie flat on the ground, worked out once when a stretch of road is built: the pool under each street
   lamp, and the dark line where a wall, a car or a tree meets the ground. One mesh per stretch does both: what it adds is
   lamp light, what it takes away is shade. */
import * as T from 'three';
import { night } from './air.js';

let M = null;
export function material() {
  if (M) return M;
  M = new T.ShaderMaterial({
    name: 'ground',
    transparent: true,
    depthWrite: false,
    fog: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: T.UniformsUtils.clone(T.UniformsLib.fog),
    vertexShader: `
attribute vec2 soft, amount; varying vec2 vSoft, vAmount;
#include <fog_pars_vertex>
void main() {
  vSoft = soft; vAmount = amount;
  vec4 at = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    at = instanceMatrix * at;
  #endif
  vec4 mvPosition = modelViewMatrix * at;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `
uniform float night; varying vec2 vSoft, vAmount;
#include <common>
#include <fog_pars_fragment>
void main() {
  float r = min( 1.0, length( vSoft ) ), f = 1.0 - r;
  /* one over distance squared, eased out at the rim */
  float pool = f * f * ( 0.16 + 0.84 / ( 1.0 + 9.0 * r * r ) );
  gl_FragColor = vec4( vec3( 1.0, 0.63, 0.31 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= pool * vAmount.x * night;
  gl_FragColor.a = vAmount.y * f * f * ( 3.0 - 2.0 * f );
  #ifdef USE_FOG
    gl_FragColor *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #endif
}`,
  });
  M.uniforms.night = night;
  return M;
}
/* soft: how far from the middle each corner is, 1 at the rim; the shader makes that round. amount: lamp light, shade */
const build = (P, S, A, I) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('soft', new T.Float32BufferAttribute(S, 2));
  g.setAttribute('amount', new T.Float32BufferAttribute(A, 2));
  g.setIndex(I);
  return g;
};

export class Ground {
  P = [];
  S = [];
  A = [];
  I = [];
  corner(x, y, z, sx, sy, light, shade) {
    this.P.push(x, y, z);
    this.S.push(sx, sy);
    this.A.push(light, shade);
  }
  face(k = this.P.length / 3 - 4) {
    this.I.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  /* a round patch. h: which way the road runs, a and b: half its length along and across the road */
  round([x, y, z, h], a, b, light, shade = 0) {
    const c = Math.cos(h),
      s = Math.sin(h);
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      this.corner(x + c * a * i - s * b * j, y, z + s * a * i + c * b * j, i, j, light, shade);
    this.face();
  }
  /* a dark edge along a line on the ground from p to q, fading out over w metres to the side n points to */
  edge(p, q, n, w, shade) {
    this.corner(p[0], p[1], p[2], 0, 0, 0, shade);
    this.corner(q[0], q[1], q[2], 0, 0, 0, shade);
    this.corner(q[0] + n[0] * w, q[1], q[2] + n[2] * w, 1, 0, 0, shade);
    this.corner(p[0] + n[0] * w, p[1], p[2] + n[2] * w, 1, 0, 0, shade);
    const k = this.P.length / 3 - 4,
      [a, b, c] = [k, k + 1, k + 2].map(i => [this.P[i * 3], this.P[i * 3 + 2]]),
      up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    if (up) this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    else this.I.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  /* round the foot of a building. o: front left corner seen from the road, u: to the right, W wide, D deep */
  foot(o, u, W, D, w, shade, y) {
    const n = [-u[2], 0, u[0]],
      at = (a, b) => [o[0] + u[0] * a - n[0] * b, y, o[2] + u[2] * a - n[2] * b],
      back = u.map(v => -v);
    this.edge(at(0, 0), at(W, 0), n, w, shade);
    this.edge(at(0, D), at(0, 0), back, w, shade);
    this.edge(at(W, 0), at(W, D), u, w, shade);
  }
  mesh() {
    if (!this.I.length) return null;
    const q = new T.Mesh(build(this.P, this.S, this.A, this.I), material());
    q.renderOrder = 2;
    return q;
  }
}

/* the shade under everything that moves: one list, one draw call */
const MAX = 90,
  /* half length, half width */
  UNDER = { hatch: [2.15, 1.05], suv: [2.4, 1.15], auto: [1.6, 0.95], bus: [5.2, 1.55], truck: [3.8, 1.4], scooter: [0.95, 0.34] };
export function createUnder(scene) {
  /* flat in the middle, soft towards the rim: a ring of eight corners round an inner one of four */
  const P = [],
    S = [],
    A = [],
    I = [0, 2, 1, 0, 3, 2];
  for (const [k, s] of [
    [0.74, 0],
    [1.12, 1],
  ])
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      P.push(i * k, 0, j * k);
      S.push(s, 0);
      A.push(0, 0.66);
    }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    I.push(i, j, j + 4, i, j + 4, i + 4);
  }
  const im = new T.InstancedMesh(build(P, S, A, I), material(), MAX),
    m = new T.Matrix4(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    k = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  im.instanceMatrix.setUsage(T.DynamicDrawUsage);
  im.frustumCulled = false;
  im.renderOrder = 2;
  scene.add(im);
  let n = 0;
  const put = (x, y, z, turn, a, b) => {
    if (n < MAX) im.setMatrixAt(n++, m.compose(v.set(x, y, z), q.setFromAxisAngle(up, turn), k.set(a, 1, b)));
  };
  return {
    mesh: im,
    /* cars: { g }. bike: [x, y, z, turn, wheelbase / 2] or null */
    gather(cars, bike) {
      n = 0;
      if (bike)
        for (const e of [-1, 1])
          put(bike[0] + Math.cos(bike[3]) * bike[4] * e, bike[1] + 0.016, bike[2] - Math.sin(bike[3]) * bike[4] * e, bike[3], 0.24, 0.1);
      for (const { g: c } of cars) {
        const u = c.visible && (UNDER[c.userData.kind] || UNDER.hatch);
        if (u) put(c.position.x, c.position.y + 0.02, c.position.z, c.rotation.y, u[0], u[1]);
      }
      im.count = n;
      im.visible = n > 0;
      im.instanceMatrix.needsUpdate = true;
    },
  };
}
