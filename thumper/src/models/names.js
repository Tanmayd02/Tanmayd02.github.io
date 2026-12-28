/* The maker's name on the tank and the model's name on the side panel, wrapped onto the surface that is there.
   Set in this site's own typeface. They name the bike; they are not copies of the makers' logos. */
import * as T from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { BIKES } from '../data/bikes.js';

/* where along the part (0 back, 1 front), how high (0 bottom, 1 top), letter height in metres, slope in degrees */
const PLACE = {
  cb350rs: { tank: [0.6, 0.56, 0.03, 0], panel: [0.47, 0.2, 0.0125, 0] },
  hness: { tank: [0.62, 0.74, 0.024, 0], panel: [0.495, 0.755, 0.012, 0] },
  meteor350: { tank: [0.6, 0.55, 0.022, 0], panel: [0.5, 0.62, 0.016, 0] },
  classic350: { tank: [0.58, 0.55, 0.021, 0], panel: [0.5, 0.62, 0.016, 0], gold: true },
  bullet350: { tank: [0.58, 0.55, 0.021, 0], panel: [0.5, 0.62, 0.016, 0], gold: true },
  hunter350: { tank: [0.37, 0.5, 0.021, 0], panel: [0.5, 0.62, 0.016, 0] },
  scrambler400x: { tank: [0.24, 0.52, 0.02, 0], panel: [0.5, 0.6, 0.011, 0] },
  speed400: { tank: [0.38, 0.5, 0.024, 0], panel: [0.5, 0.6, 0.014, 0] },
};
/* letters on a clear plate that is exactly as wide as the word */
function plate(text, colour) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    PX = 128,
    face = () => {
      x.fontStretch = 'expanded';
      x.font = `700 ${PX}px Archivo, Arial, sans-serif`;
    };
  face();
  c.width = Math.min(2048, Math.ceil(x.measureText(text).width * 1.12) + 24);
  c.height = Math.round(PX * 1.1);
  const map = new T.CanvasTexture(c);
  const draw = () => {
    x.clearRect(0, 0, c.width, c.height);
    face();
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, c.width / 2, c.height * 0.53, c.width - 8);
    map.needsUpdate = true;
  };
  draw();
  document.fonts?.load?.('700 100px Archivo').then(draw, () => {}); // drawn again once the typeface is in
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new T.MeshStandardMaterial({
    map,
    color: colour,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    metalness: 0.5,
    roughness: 0.38,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  /* letter height is about 0.7 of the plate's */
  m.userData.shape = [c.width / c.height / 0.64, 1 / 0.64];
  return m;
}

const ray = new T.Raycaster(),
  box = new T.Box3();
function stick(P, pid, side, [u, v, h, slope], make) {
  P.updateWorldMatrix(true, true);
  box.setFromObject(P);
  if (box.isEmpty()) return;
  const at = new T.Vector3(T.MathUtils.lerp(box.min.x, box.max.x, u), T.MathUtils.lerp(box.min.y, box.max.y, v), side * 2);
  ray.set(at, new T.Vector3(0, 0, -side));
  const solid = [];
  P.traverse(o => o.isMesh && !o.isInstancedMesh && !o.userData.decal && solid.push(o));
  const hit = ray.intersectObjects(solid, false).find(h => h.face && Math.sign(h.point.z) === side);
  if (!hit) return;
  /* light letters on dark paint, dark ones on light */
  const under = hit.object.material.color,
    material = make(under && under.r * 0.3 + under.g * 0.6 + under.b * 0.1 > 0.42),
    [kw, kh] = material.userData.shape;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (n.z * side < 0) n.negate();
  n.x *= 0.5; // follow the tank's lean, but keep the name level from front to back
  const look = new T.Matrix4().lookAt(n.normalize(), new T.Vector3(), new T.Vector3(0, 1, 0)),
    turn = new T.Euler().setFromRotationMatrix(look.multiply(new T.Matrix4().makeRotationZ((side * slope * Math.PI) / 180))),
    geo = new DecalGeometry(hit.object, hit.point, turn, new T.Vector3(h * kw, h * kh, 0.07));
  if (!geo.attributes.position.count) return;
  const inner = P.children[0];
  geo.applyMatrix4(inner.matrixWorld.clone().invert());
  const m = new T.Mesh(geo, material);
  m.userData = { pid, decal: true };
  m.renderOrder = 1;
  inner.add(m);
}
export function addNames(b) {
  const { maker, name } = BIKES[b.id],
    place = PLACE[b.id];
  if (!place) return;
  for (const [pid, text, where] of [
    ['fuel-tank', maker.toUpperCase(), place.tank],
    ['side-panels', name.toUpperCase(), place.panel],
  ]) {
    if (!b.parts[pid]) continue;
    const made = {};
    for (const side of [1, -1])
      stick(b.parts[pid], pid, side, where, dark => (made[dark] ??= plate(text, dark ? 0x17181a : place.gold ? 0xe0bd6b : 0xf0f1f3)));
  }
}
