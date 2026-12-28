/* The glow round a lamp at night: a soft disc that always faces you, added on top. All of them, along the whole street and on
   every vehicle, are one draw call. Phones have only this; computers add real bloom to it. */
import * as T from 'three';

const MAX = 360,
  STRIDE = 10; // x y z, size, r g b, dx dy dz (the way the lamp shines; 0 0 0 for all round)

export const LAMP = [1.0, 0.72, 0.4],
  HEAD = [1.0, 0.95, 0.82],
  TAIL = [1.0, 0.09, 0.05];
/* where the lamps of each vehicle are, in its own frame: front x, height, half width; back x, height, half width */
export const LIGHTS = {
  hatch: [1.86, 0.68, 0.62, -1.86, 0.86, 0.68],
  suv: [2.1, 0.86, 0.7, -2.12, 1.0, 0.74],
  auto: [1.05, 0.74, 0.3, -1.26, 0.66, 0.5],
  bus: [4.74, 0.92, 0.92, -4.74, 1.0, 1.02],
  truck: [3.3, 1.12, 0.85, -3.34, 1.05, 0.95],
  scooter: [0.6, 0.98, 0, -0.82, 0.62, 0],
};

export function createGlows(scene) {
  const g = new T.InstancedBufferGeometry(),
    data = new T.InstancedInterleavedBuffer(new Float32Array(MAX * STRIDE), STRIDE);
  data.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('spot', new T.InterleavedBufferAttribute(data, 4, 0));
  g.setAttribute('tint', new T.InterleavedBufferAttribute(data, 3, 4));
  g.setAttribute('aim', new T.InterleavedBufferAttribute(data, 3, 7));
  g.instanceCount = 0;
  const m = new T.ShaderMaterial({
    name: 'glow',
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
    uniforms: { strength: { value: 0 }, haze: { value: 0 } },
    vertexShader: `
attribute vec4 spot; attribute vec3 tint, aim; uniform float strength, haze; varying vec2 at; varying vec3 light;
void main() {
  at = position.xy;
  vec4 c = viewMatrix * vec4( spot.xyz, 1.0 );
  float d = length( c.xyz );
  float seen = dot( aim, aim ) < 0.1 ? 1.0 : smoothstep( 0.05, 0.75, dot( normalize( cameraPosition - spot.xyz ), aim ) );
  /* haze eats the light and spreads it */
  float far_ = d * haze;
  light = tint * strength * seen * smoothstep( 0.6, 4.0, d ) * exp( - far_ * far_ );
  c.xyz += normalize( - c.xyz ) * min( 0.5, d * 0.08 );
  c.xy += position.xy * spot.w * ( 1.0 + min( d, 160.0 ) * 0.011 );
  gl_Position = dot( light, light ) < 0.00001 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * c;
}`,
    fragmentShader: `
varying vec2 at; varying vec3 light;
void main() {
  float r = length( at );
  if ( r > 1.0 ) discard;
  float edge = 1.0 - r;
  gl_FragColor = vec4( light * ( exp( - r * r * 26.0 ) * 0.85 + edge * edge * edge * 0.24 ), 1.0 );
}`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  scene.add(mesh);
  const A = data.array,
    v = new T.Vector3();
  let still = 0,
    n = 0,
    was = '';
  const put = (x, y, z, size, c, k = 1, dx = 0, dy = 0, dz = 0) => {
    if (n < MAX) A.set([x, y, z, size, c[0] * k, c[1] * k, c[2] * k, dx, dy, dz], n++ * STRIDE);
  };
  return {
    mesh,
    get count() {
      return g.instanceCount;
    },
    /* level: 0 by day. haze: how thick the air is */
    set(level, haze) {
      m.uniforms.strength.value = level;
      m.uniforms.haze.value = haze * 0.8;
      mesh.visible = level > 0;
    },
    /* chunks: stretches of road, each with userData.lamps: [x, y, z, size]. cars: { g }. tail: the bike itself, or null */
    gather(chunks, cars, bike) {
      if (!mesh.visible) return;
      const is = [...chunks.values()].map(G => G.id).join();
      if (is !== was) {
        was = is;
        n = 0;
        chunks.forEach(G => (G.userData.lamps || []).forEach(([x, y, z, size, k]) => put(x, y, z, size, LAMP, k)));
        still = n;
      }
      n = still;
      for (const { g: c } of cars) {
        const l = c.visible && LIGHTS[c.userData.kind];
        if (!l) continue;
        const a = c.rotation.y,
          cx = Math.cos(a),
          cz = -Math.sin(a),
          { x, y, z } = c.position;
        for (const e of l[2] ? [-1, 1] : [0]) {
          put(x + cx * l[0] - cz * l[2] * e, y + l[1], z + cz * l[0] + cx * l[2] * e, 0.62, HEAD, 1, cx, 0, cz);
          put(x + cx * l[3] - cz * l[5] * e, y + l[4], z + cz * l[3] + cx * l[5] * e, 0.34, TAIL, 0.9, -cx, 0, -cz);
        }
      }
      if (bike) {
        bike.getWorldDirection(v); // its own z, the rider's right
        const fx = v.z,
          fz = -v.x;
        v.set(-0.93, 0.8, 0).applyMatrix4(bike.matrixWorld);
        put(v.x, v.y, v.z, 0.3, TAIL, 0.8, -fx, 0, -fz);
      }
      g.instanceCount = n;
      data.needsUpdate = true;
    },
  };
}
