import * as T from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { assets } from './assets.js';
import { R, init, onReset } from './renderer.js';

let envs = {},
  real = null;
/* A photographed studio (CC0, from pmndrs/assets) lights every bike. If it cannot be read, the drawn softboxes below still work. */
export async function loadLight() {
  if (real) return true;
  if (!init()) return false;
  try {
    real = await assets.load('light:studio', readStudio);
    envs = {};
  } catch (e) {
    console.warn('Studio light not loaded', e);
  }
  return !!real;
}
/* the graphics card was reset, and the light on it with it */
onReset(() => {
  real = null;
  envs = {};
  assets.drop('light:studio');
  return loadLight();
});
async function readStudio() {
  const { default: uri } = await import('../assets/light/studio.exr.js');
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0));
  const d = new EXRLoader().parse(bytes.buffer),
    t = new T.DataTexture(d.data, d.width, d.height, d.format, d.type);
  t.colorSpace = d.colorSpace || T.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.mapping = T.EquirectangularReflectionMapping;
  t.needsUpdate = true;
  const p = new T.PMREMGenerator(R),
    map = p.fromEquirectangular(t).texture;
  p.dispose();
  t.dispose();
  return map;
}
export function studio(tint = 0x55585c, plain = false) {
  // softbox lighting for paint and metal
  if (real && !plain) return real;
  if (envs[tint]) return envs[tint];
  const e = new T.Scene();
  e.background = new T.Color(tint).multiplyScalar(0.55);
  const L = (x, y, z, w, h, i) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: 2 }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    e.add(m);
  };
  L(0, 5, 0, 6, 3, 10);
  L(4, 2, 5, 3.4, 1.3, 7);
  L(-5, 2, 4, 1.2, 4.4, 6);
  L(0, 2.2, -6, 7, 1.5, 5);
  L(6, 1.5, -2, 1, 4, 5);
  L(-3, 3, -5, 2, 1, 5);
  const f = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(0.45) }));
  f.rotation.x = -Math.PI / 2;
  f.position.y = -1.5;
  e.add(f);
  const p = new T.PMREMGenerator(R),
    t = p.fromScene(e, 0.02).texture;
  p.dispose();
  return (envs[tint] = t);
}
export function keyLight(size = 2048) {
  const k = new T.DirectionalLight(0xffffff, 2.2);
  k.position.set(1.4, 3.6, 2.4);
  k.castShadow = true;
  k.shadow.mapSize.set(size, size);
  Object.assign(k.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 9 });
  k.shadow.bias = -0.0004;
  k.shadow.normalBias = 0.012;
  return k;
}
export const NIGHT = 0x3c3e42;
export function rims(scene) {
  for (const [x, y, z, i] of [
    [-3.2, 2.4, -2.6, 2.4],
    [3.4, 1.8, -2.8, 1.8],
    [-2.5, 1.2, 3.4, 0.5],
  ]) {
    const l = new T.DirectionalLight(0xffffff, i);
    l.position.set(x, y, z);
    scene.add(l);
  }
}
