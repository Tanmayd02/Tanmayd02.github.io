/* The room the bike stands in: concrete, a wall, a soft light behind the bike in its own colour, and a floor that
   mirrors it. level() brings all of it up and down together. */
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as S from '../../core/stage.js';
import { quality } from '../../app/graphics.js';

const halo = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${(Math.cos((i / 12) * Math.PI) * 0.5 + 0.5) ** 1.6})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(c);
};

/* a blurred, fading mirror; it is blended over the concrete */
const MIRROR = {
  name: 'FloorMirror',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    strength: { value: 0.2 },
    texel: { value: 1 / 768 },
  },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vAt;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vUv = textureMatrix * vec4(position, 1.); vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
#include <logdepthbuf_vertex>
}`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float strength, texel; varying vec4 vUv; varying vec2 vAt;
#include <logdepthbuf_pars_fragment>
void main() {
#include <logdepthbuf_fragment>
  vec2 p = vUv.xy / vUv.w; vec3 c = vec3(0.); float n = 0.;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { float w = 1. / (1. + float(x * x + y * y)); c += min(texture2D(tDiffuse, p + vec2(float(x), float(y) * 1.6) * texel * 1.7).rgb, vec3(4.)) * w; n += w; }
  float far = 1. - smoothstep(.15, 1.5, length(vAt * vec2(.8, 1.7)));
  gl_FragColor = vec4(c / n, strength * far);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
};

export function createStudio(scene, camera) {
  const key = S.keyLight(quality.get('lamp')),
    room = S.room(),
    lights = [];
  scene.add(key, room);
  const before = scene.children.length;
  S.rims(scene);
  lights.push(key, ...scene.children.slice(before));
  lights.forEach(l => (l.userData.full = l.intensity));

  const tint = new T.Color(0xffffff),
    goal = new T.Color(0xffffff),
    back = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: halo(), transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }),
    );
  back.renderOrder = -1;
  scene.add(back);
  const kick = new T.DirectionalLight(0xffffff, 1.5); // the same colour, catching the edge of the bike
  kick.userData.full = 1.5;
  scene.add(kick);
  lights.push(kick);

  let mirror = null;
  const glaze = () => {
    if (mirror || !quality.get('mirror')) return;
    mirror = new Reflector(new T.PlaneGeometry(6, 4.4), {
      textureWidth: 768,
      textureHeight: 768,
      clipBias: 0.002,
      shader: MIRROR,
      multisample: 2,
    });
    mirror.material.transparent = true;
    mirror.material.depthWrite = false;
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.001;
    mirror.renderOrder = -1;
    scene.add(mirror);
  };
  glaze();
  quality.onChange(() => {
    const n = quality.get('lamp');
    key.shadow.mapSize.set(n, n);
    key.shadow.map?.dispose();
    key.shadow.map = null;
    glaze();
    if (mirror && !quality.get('mirror')) mirror.getRenderTarget().dispose(); // made again if it is wanted again
  });
  /* Light baked onto the floor: a wide pool from the lamps above, and a hint of the bike's own colour thrown back up.
     The same soft disc as the halo, so it costs no memory. */
  const flat = (w, h, y) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({
          map: back.material.map,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          blending: T.AdditiveBlending,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = y;
      m.renderOrder = -1;
      scene.add(m);
      return m;
    },
    pool = flat(6.4, 4.2, 0.0006),
    bounce = flat(3, 1.5, 0.0009);
  /* the dark patch where each tyre meets the floor, which no moving light can take away */
  const feet = [-1, 1].map(s => {
    const f = new T.Mesh(
      new T.PlaneGeometry(0.62, 0.3),
      new T.MeshBasicMaterial({ map: back.material.map, color: 0x000000, transparent: true, depthWrite: false, toneMapped: false }),
    );
    f.rotation.x = -Math.PI / 2;
    f.position.y = 0.0015;
    f.userData.side = s;
    scene.add(f);
    return f;
  });
  const dir = new T.Vector3(),
    floor = room.children.filter(o => o.material?.map);
  let level = 1;
  return {
    get level() {
      return level;
    },
    /* the room takes on a hint of the bike's paint; never enough to colour the bike itself */
    colour(hex, now) {
      goal.set(hex).lerp(new T.Color(0xffffff), 0.6);
      if (now) tint.copy(goal);
    },
    dim(v) {
      level = v;
      lights.forEach(l => (l.intensity = l.userData.full * v));
      scene.environmentIntensity = 0.62 * (0.12 + 0.88 * v);
      floor.forEach(o => o.material.color?.setScalar(0.25 + 0.75 * v));
    },
    update(dt, target) {
      tint.lerp(goal, 1 - Math.exp(-dt * 4));
      dir.copy(camera.position).sub(target);
      dir.y *= 0.2;
      dir.normalize();
      back.position.set(target.x - dir.x * 5, 0.85, target.z - dir.z * 5);
      back.quaternion.copy(camera.quaternion);
      back.scale.set(7, 3.4, 1);
      back.material.color.copy(tint).multiplyScalar(0.085 * level);
      pool.material.color.setScalar(0.07 * level);
      bounce.material.color.copy(tint).multiplyScalar(0.075 * level);
      kick.color.copy(tint);
      kick.position.set(-dir.x * 3 + dir.z * 2, 1.6, -dir.z * 3 - dir.x * 2);
      if (mirror) {
        mirror.visible = quality.get('mirror') && S.crisp() && camera.position.y > 0.05;
        mirror.material.uniforms.strength.value = 0.2 * (0.3 + 0.7 * level);
      }
    },
    touch(wheelbase, x, k) {
      for (const f of feet) {
        f.visible = k > 0.01;
        f.position.x = x + (f.userData.side * wheelbase) / 2;
        f.material.opacity = 0.85 * k;
      }
    },
    /* the matching soft shadow under the bike goes with it */
    ground(x, k) {
      room.userData.b.position.x = x;
      room.userData.b.material.opacity = k;
    },
  };
}
