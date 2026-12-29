/* Detailed models: made in Blender, stored as .glb, one folder per bike in assets/models.

   A detailed bike is the drawn bike with its visible parts replaced. Everything that moves inside the engine, the
   chain and the live dial still come from the drawn model, which is built from real bore, stroke and tooth counts.
   So both kinds have the same parts, the same paint areas and the same methods, and no page needs to know which it has. */
import * as T from 'three';
import { buildBike } from './procedural/models.js';
import { addNames } from './names.js';
import { grain } from './procedural/grain.js';
import { checkContents, checkManifest } from './manifest.js';
import { FINISH } from './procedural/paint.js';

const MANIFESTS = import.meta.glob('../assets/models/*/manifest.json', { eager: true, import: 'default' });
/* The files travel as script chunks, not as separate downloads, because Claude's viewer lets a page fetch nothing. */
const FILES = import.meta.glob('../assets/models/*/*.glb', { query: '?inline', import: 'default' });

export const DETAILED = Object.fromEntries(Object.values(MANIFESTS).map(m => [m.id, m]));
const LEVEL = ['lod0', 'lod1', 'lod2'];

const bytes = uri => Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer;

/* The file is stored the glTF way: +Z forward, +Y up, metres. Here x is forward. Turned once, on the way in. */
const TURN = new T.Matrix4().makeRotationY(Math.PI / 2);

export async function parse(buffer) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('meshoptimizer/decoder-reference'), // plain script: no WebAssembly, which some pages forbid
  ]);
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  l.register(p => {
    p.textureLoader = new T.TextureLoader(p.options.manager); // an <img>, not a fetch
    return { name: 'pictures' };
  });
  return l.parseAsync(buffer, '');
}
const nameOf = o => o.userData.name || o.name;

/* compressed whole numbers -> plain metres in our own frame */
function settle(geo, m) {
  const out = new T.BufferGeometry();
  for (const [k, n] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['uv1', 2],
  ]) {
    const a = geo.attributes[k];
    if (!a) continue;
    const f = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = a.getComponent(i, j);
    out.setAttribute(k, new T.BufferAttribute(f, n));
  }
  if (geo.index) out.setIndex(geo.index);
  return out.applyMatrix4(m);
}

/* gltf + manifest -> a bike object. Throws, with every reason in one message, if the file does not match. */
export function dress(id, gltf, manifest, lod = 0) {
  const nodes = [],
    materials = new Set();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (o.isMesh) materials.add(o.material.name);
    nodes.push(nameOf(o));
  });
  const bad = [...checkManifest(manifest), ...checkContents(manifest, nodes, [...materials])];
  if (bad.length) throw new Error(`The detailed model of ${id} cannot be used: ${bad.join('; ')}.`);

  const own = new Set(manifest.parts),
    keep = new Set(manifest.keep || []), // drawn pieces that stay inside a replaced part, by material
    absent = new Set(manifest.without || []), // drawn, but not on this version of the bike
    b = buildBike(id, { geo: manifest.geometry, skip: p => absent.has(p) || (own.has(p) && !manifest.mixed?.includes(p)) }),
    zoneOf = Object.fromEntries(Object.entries(manifest.paint).flatMap(([z, l]) => l.map(n => [n, z]))),
    lit = Object.fromEntries(Object.entries(manifest.lights || {}).map(([k, n]) => [n, k])),
    mine = new Map(); // material in the file -> material in use
  for (const p of absent) {
    b.parts[p]?.removeFromParent();
    delete b.parts[p];
  }
  let shade = null;
  const material = src => {
    if (mine.has(src)) return mine.get(src);
    shade ??= src.aoMap;
    const z = zoneOf[src.name] || lit[src.name];
    let m = src;
    if (z) {
      m = b.M[z]; // paint and lamps are controlled through the bike's own materials
      m.aoMap = src.aoMap;
      if (src.normalMap) {
        m.normalMap = src.normalMap;
        m.normalScale.copy(src.normalScale);
      }
    }
    m.envMapIntensity = 1;
    grain(m);
    mine.set(src, m);
    return m;
  };
  const box = new T.Box3();
  gltf.scene.traverse(node => {
    const n = nameOf(node);
    if (!n.startsWith('part.') || !own.has(n.slice(5))) return;
    const pid = n.slice(5);
    let P = b.parts[pid];
    if (!P) {
      P = new T.Group();
      P.name = pid;
      P.add(new T.Group());
      P.userData = { id: pid, ex: new T.Vector3(...(manifest.explode?.[pid] || [0, 0.4, 0])) };
      b.root.add(P);
      b.parts[pid] = P;
    } else if (manifest.explode?.[pid]) P.userData.ex.set(...manifest.explode[pid]);
    const inner = P.children[0];
    for (const c of [...inner.children])
      if (!(c.isMesh && keep.has(c.material.name))) {
        inner.remove(c);
        c.geometry?.dispose();
      }
    const to = new T.Matrix4().makeTranslation(inner.position.clone().negate()).multiply(TURN);
    node.traverse(o => {
      if (!o.isMesh) return;
      const m = new T.Mesh(settle(o.geometry, to.clone().multiply(o.matrixWorld)), material(o.material));
      m.castShadow = m.receiveShadow = !m.material.transparent;
      m.userData.pid = pid;
      inner.add(m);
      o.geometry.dispose();
      box.expandByObject(m);
    });
  });
  /* the live dial, set into the new housing */
  if (manifest.dial)
    for (const m of b.parts.dials.children[0].children) {
      if (m.material.name !== 'dial') continue;
      const { at, tilt, r } = manifest.dial,
        a = (tilt * Math.PI) / 180;
      m.geometry.dispose();
      m.geometry = new T.CircleGeometry(r, 48)
        .rotateZ(-Math.PI / 2)
        .rotateX(-Math.PI / 2)
        .rotateZ(a);
      m.position.set(...at);
    }
  if (manifest.dial) b.dialAt.set(...manifest.dial.at);
  for (const [pid, c] of Object.entries(manifest.tint || {})) b.parts[pid].traverse(o => o.isMesh && o.material.color.set(c));
  b.names = manifest.names;
  addNames(b);
  b.zones = b.zoneOrder.filter(z => manifest.paint[z]);
  Object.assign(b.base, Object.fromEntries(Object.entries(manifest.factory || {}).map(([k, v]) => [k, new T.Color(v).getHex()])));
  b.base.how = manifest.how || {}; // the finish of areas with a colour of their own
  if (manifest.finish) Object.assign(b.base, FINISH[manifest.finish]); // how the maker finishes the tank
  b.setPaint();
  /* The painted-in shadow belongs to a whole bike. It fades as the parts move away from each other. */
  const shaded = [...new Set(mine.values())].filter(m => m.aoMap);
  b.setApart = t => {
    const v = 1 - 0.85 * Math.min(1, Math.max(0, t) * 3);
    for (const m of shaded) m.aoMapIntensity = v;
  };
  b.lod = lod;
  b.detailed = true;
  b.manifest = manifest;
  return b;
}

export async function loadDetailed(id, lod) {
  const man = DETAILED[id],
    file = FILES[`../assets/models/${id}/${man.files[LEVEL[lod]]}`];
  if (!file) throw new Error(`There is no ${LEVEL[lod]} file for ${id}.`);
  return dress(id, await parse(bytes(await file())), man, lod);
}
