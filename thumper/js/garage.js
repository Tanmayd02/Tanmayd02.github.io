/* The garage: turn it, pull it apart, see inside, load a real scan. */
import * as T from 'three';
import { buildBike } from './models.js';
import { PARTS } from './data.js';
import * as S from './stage.js';
const built = {}; export const paints = {};                      // colours chosen in the paint shop, per bike
try { Object.assign(paints, JSON.parse(localStorage.getItem('thumper-paint') || '{}')); } catch {}
export const bike = id => { if (!built[id]) { built[id] = buildBike(id); if (paints[id]) built[id].setPaint(paints[id]); } return built[id]; };
export const repaint = (id, o) => { if (o) paints[id] = o; else delete paints[id]; bike(id).setPaint(o); try { localStorage.setItem('thumper-paint', JSON.stringify(paints)); } catch {} };
const BODY = ['Bodywork'], GHOST = ['crankcase', 'clutch-cover', 'alternator-cover', 'cylinder', 'cylinder-head', 'head-cover', 'frame', 'airbox', 'exhaust-header', 'sump-guard', 'fuel-tank', 'side-panels', 'radiator', 'silencer', 'starter-motor', 'horn', 'cables', 'throttle-body', 'battery'];
export function Garage(cb) {
  S.init(); const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .05, 60); camera.position.set(3.6, 1.35, 4.4);
  const key = S.keyLight(S.phone() ? 1024 : 2048), fl = S.room(); scene.add(key, fl); S.rims(scene);
  const ctl = S.orbit(camera); ctl.target.set(0, .56, 0); ctl.enabled = false; let idle = !S.reduce;
  const burn = new T.Mesh(new T.SphereGeometry(.034, 20, 14), new T.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); burn.scale.y = .5; scene.add(burn);
  const ghost = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .10, roughness: .15, depthWrite: false, side: T.DoubleSide }), hiCache = new Map();
  let moved = false, b = null, custom = null, amount = 0, target = 0, sel = null, mode = 'turn', xray = false, bare = false, run = 0, th = 0, tween = null; const off = {}, cur = {};
  const meshes = () => { const l = []; (custom ? custom.group : b.root).traverse(o => o.isMesh && o.visible && o.material !== ghost && l.push(o)); return l; };
  const hi = m => { if (!hiCache.has(m)) { const c = m.clone(); if (c.emissive) { c.emissive.set(0xffffff); c.emissiveIntensity = .2; } hiCache.set(m, c); } return hiCache.get(m); };
  const paintMats = () => { if (custom) return; for (const id in b.parts) b.parts[id].traverse(o => { if (!o.isMesh) return; o.userData.m0 = o.userData.m0 || o.material; const g = xray && GHOST.includes(id) && id !== sel; o.material = g ? ghost : id === sel ? hi(o.userData.m0) : o.userData.m0; o.castShadow = !g && o.userData.m0.opacity === 1; b.parts[id].visible = !(bare && BODY.includes(PARTS[id][1]) && id !== sel); }); };
  const api = { on: {},
    scene, camera, ctl, get bike() { return b; }, get exploded() { return target; }, get sel() { return sel; }, get running() { return run; }, get moved() { return moved; },
    load(id) { if (custom) api.clearCustom(); if (b) scene.remove(b.root); b = bike(id); scene.add(b.root); scene.environment = S.studio(S.NIGHT); scene.environmentIntensity = 1.25; b.setSteer(0); b.setSpin(0, 0); for (const k in b.parts) { off[k] = off[k] || new T.Vector3(); off[k].set(0, 0, 0); cur[k] = cur[k] || new T.Vector3(); } sel = null; paintMats(); },
    explode(v) { target = v; }, mode(m) { mode = m; }, xray(v) { xray = v; paintMats(); }, bare(v) { bare = v; paintMats(); }, run(v) { run = v; },
    home() { moved = false; for (const k in off) off[k].set(0, 0, 0); if (custom) custom.items.forEach(i => i.off.set(0, 0, 0)); },
    select(id, fly = true) { sel = id; if (custom) return; paintMats(); if (id && fly) { const bx = new T.Box3().setFromObject(b.parts[id]), c = bx.getCenter(new T.Vector3()), r = Math.max(.16, bx.getSize(new T.Vector3()).length()), d = b.parts[id].userData.ex.clone(); const dir = camera.position.clone().sub(ctl.target).normalize(); if (Math.abs(d.z) > .15) dir.set(dir.x * .5, .28, Math.sign(d.z) * 1).normalize(); if (amount < .3 && !xray) c.lerp(new T.Vector3(0, .56, 0), .35); api.fly(c, dir, Math.max(1.15, r * (S.phone() ? 4.2 : 3.4))); } else if (!id && fly) api.fly(new T.Vector3(0, .6, 0), null, null); },
    fly(c, dir, dist) { const p0 = camera.position.clone(), t0 = ctl.target.clone(); dir = dir || p0.clone().sub(t0).normalize(); dist = dist || api.fit(); const p1 = c.clone().addScaledVector(dir, dist); p1.y = Math.max(.12, p1.y); idle = false; tween = { p0, t0, p1, t1: c.clone(), k: S.reduce ? 1 : 0 }; },
    fit() { const a = camera.userData.a || camera.aspect, w = 2.45 + target * 1.9, h = 1.55 + target * 1.2, f = Math.tan(camera.fov * Math.PI / 360); return Math.max(w / 2 / f / a, h / 2 / f) * 1.06; },
    look(name) { const D = { right: [0, .06, 1], left: [0, .06, -1], front: [1, .14, .12], rear: [-1, .16, .1], three: [.72, .26, .82], top: [.02, 1, .25] }[name]; api.fly(new T.Vector3(0, .56 + target * .12, 0), new T.Vector3(...D).normalize(), api.fit()); },
    /* someone's own .glb: scaled to the bike's length, exploded mesh by mesh from its centre */
    custom(gltf, len) { const g = gltf.scene, bx = new T.Box3().setFromObject(g), s = bx.getSize(new T.Vector3()); const w = new T.Group(); w.add(g); const k = len / Math.max(s.x, s.z), c = bx.getCenter(new T.Vector3()); g.position.sub(new T.Vector3(c.x, bx.min.y, c.z)); if (s.z > s.x) w.rotation.y = Math.PI / 2; w.scale.setScalar(k); w.updateMatrixWorld(true); const items = []; let tri = 0; const mid = new T.Vector3(0, .5, 0); g.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; tri += n / 3; const q = new T.Box3().setFromObject(o).getCenter(new T.Vector3()); const inv = o.parent.matrixWorld.clone().invert(), d = q.clone().sub(mid).multiplyScalar(1.1); const loc = q.clone().add(d).applyMatrix4(inv).sub(q.clone().applyMatrix4(inv)); items.push({ o, base: o.position.clone(), ex: loc, off: new T.Vector3() }); }); if (b) b.root.visible = false; scene.add(w); custom = { group: w, items, tri }; return { meshes: items.length, tri: Math.round(tri) }; },
    clearCustom() { if (custom) scene.remove(custom.group); custom = null; if (b) b.root.visible = true; }, get hasCustom() { return !!custom; },
    resize(vw, vh) { if (vw > 1000) { camera.setViewOffset(vw, vh, 160, -vh * .02, vw, vh); camera.userData.a = (vw - 380) / vh; } else { camera.clearViewOffset(); camera.userData.a = 0; } if (!tween) { const d = camera.position.clone().sub(ctl.target).normalize(); camera.position.copy(ctl.target).addScaledVector(d, sel ? camera.position.distanceTo(ctl.target) : api.fit()); } },
    enter() { ctl.enabled = true; bind(1); if (b) { if (!scene.children.includes(b.root)) scene.add(b.root); b.setSteer(0); paintMats(); b.root.position.set(0, 0, 0); b.root.rotation.set(0, 0, 0); } }, leave() { ctl.enabled = false; bind(0); sel = null; xray = false; bare = false; target = amount = 0; run = 0; if (b) { paintMats(); for (const k in b.parts) { b.parts[k].position.set(0, 0, 0); b.parts[k].visible = true; } scene.remove(b.root); } },
    update(dt, t) {
      amount += (target - amount) * Math.min(1, dt * 5.5); if (Math.abs(target - amount) < .0005) amount = target; const e = amount;
      if (custom) custom.items.forEach(i => i.o.position.copy(i.base).addScaledVector(i.ex, e).add(i.off));
      else if (b) { let n = 0; for (const k in b.parts) { const P = b.parts[k], d = Math.min(.35, P.userData.ex.length() * .25), u = Math.max(0, Math.min(1, (e - (.35 - d)) / (1 - .35))), v = Math.max(0, Math.min(1, e * 1.25 - (n++ % 7) * .035)); P.position.copy(P.userData.ex).multiplyScalar(e >= 1 ? 1 : e <= 0 ? 0 : (u * .4 + v * .6)).add(off[k]); }
        if (run) { th += dt * run; b.setSpin(th * .09, th); } }
      if (b && !custom) { const s = b.live.stroke, k = xray && run ? Math.max(0, 1 - s / .3) : 0; burn.visible = k > 0; burn.material.opacity = k; burn.position.set(b.chamber[0], b.chamber[1], 0); burn.scale.setScalar(.6 + (1 - k) * .5); burn.scale.y *= .5; } else burn.visible = false;
      if (tween) { tween.k = Math.min(1, tween.k + dt * 1.7); const s = tween.k * tween.k * (3 - 2 * tween.k); camera.position.lerpVectors(tween.p0, tween.p1, s); ctl.target.lerpVectors(tween.t0, tween.t1, s); if (tween.k >= 1) tween = null; }
      else if (idle) { const a = dt * .12, p = camera.position.sub(ctl.target); p.applyAxisAngle(new T.Vector3(0, 1, 0), a); camera.position.add(ctl.target); }
      ctl.update(); api.on.frame && api.on.frame(api, e);
    }
  };
  /* tap to pick, drag to turn, or drag parts in pull mode */
  const ray = new T.Raycaster(), nd = new T.Vector2(); let down = null, drag = null; const plane = new T.Plane();
  const pick = ev => { const r = S.canvas.getBoundingClientRect(); nd.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(nd, camera); return ray.intersectObjects(meshes(), false)[0]; };
  const h = {
    pointerdown(ev) { idle = false; tween = null; down = { x: ev.clientX, y: ev.clientY, t: performance.now() }; if (mode === 'pull') { const i = pick(ev); if (i) { const it = custom ? custom.items.find(q => q.o === i.object) : null, id = i.object.userData.pid; if (it || id) { drag = { it, id, p: i.point.clone(), o: (it ? it.off : off[id]).clone() }; plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()), i.point); ctl.enabled = false; try { S.canvas.setPointerCapture(ev.pointerId); } catch {} } } } },
    pointermove(ev) { if (!drag) return; const r = S.canvas.getBoundingClientRect(); nd.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(nd, camera); const q = new T.Vector3(); if (!ray.ray.intersectPlane(plane, q)) return; moved = true; q.sub(drag.p); if (drag.it) { const m = drag.it.o.parent.matrixWorld.clone().invert(), a = new T.Vector3().applyMatrix4(m); drag.it.off.copy(drag.o).add(q.applyMatrix4(m).sub(a)); } else off[drag.id].copy(drag.o).add(q);  },
    pointerup(ev) { const moved = down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6; if (drag) { ctl.enabled = true; } if (down && !moved && performance.now() - down.t < 500) { const i = pick(ev); api.on.picked && api.on.picked(i && !custom ? i.object.userData.pid : null); } drag = down = null; },
    pointercancel() { drag = down = null; ctl.enabled = true; }, wheel() { idle = false; tween = null; }
  };
  let on = 0; const bind = v => { if (v === on) return; on = v; for (const k in h) S.canvas[v ? 'addEventListener' : 'removeEventListener'](k, h[k], { passive: true }); };
  return api;
}
/* pack a bike as a real .glb: named nodes, welded meshes, chain baked */
export async function toGLB(id) {
  const [{ GLTFExporter }, { mergeVertices, mergeGeometries }] = await Promise.all([import('./vendor/GLTFExporter.js'), import('./vendor/BufferGeometryUtils.js')]);
  const src = buildBike(id); if (paints[id]) src.setPaint(paints[id]); const out = new T.Group(); out.name = id; src.root.updateMatrixWorld(true);
  for (const k in src.parts) { const g = new T.Group(); g.name = PARTS[k] ? PARTS[k][0] : k; src.parts[k].traverse(o => { if (!o.isMesh) return; let q = o.geometry; if (o.isInstancedMesh) { const l = [], m = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); l.push(q.clone().applyMatrix4(m)); } q = mergeGeometries(l); } else q = q.clone(); q.applyMatrix4(o.matrixWorld); q = mergeVertices(q, 1e-4); const m = o.material.clone(); m.side = o.material.side; const n = new T.Mesh(q, m); n.name = o.material.name || k; g.add(n); }); out.add(g); }
  return new Promise((ok, no) => new GLTFExporter().parse(out, ok, no, { binary: true }));
}
export function zip(name, buf) {                                 // one stored file is all a zip needs to be
  const d = new Uint8Array(buf), n = new TextEncoder().encode(name); let c = ~0; const tb = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i; }); for (let i = 0; i < d.length; i++) c = tb[(c ^ d[i]) & 255] ^ (c >>> 8); c = ~c >>> 0;
  const h = (sig, cen) => { const v = new DataView(new ArrayBuffer(cen ? 46 : 30)); let p = 0; const w = x => { v.setUint16(p, x, true); p += 2; }, q = x => { v.setUint32(p, x, true); p += 4; }; q(sig); if (cen) w(20); w(20); w(0); w(0); w(0); w(0x5d9c); q(c); q(d.length); q(d.length); w(n.length); w(0); if (cen) { w(0); w(0); w(0); q(0); q(0); } return new Uint8Array(v.buffer); };
  const a = h(0x04034b50), b = h(0x02014b50, 1), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, 1, true); e.setUint16(10, 1, true); e.setUint32(12, b.length + n.length, true); e.setUint32(16, a.length + n.length + d.length, true);
  return new Blob([a, n, d, b, n, e.buffer], { type: 'application/zip' });
}
