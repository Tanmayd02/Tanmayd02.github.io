/* One WebGL renderer shared by every 3D view. */
import * as T from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
export const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
export let R = null, canvas, failed = false; let view = null, last = 0, host, ro, raf = 0;
export const phone = () => innerWidth < 760;
export function init() {
  if (R || failed) return R; canvas = document.createElement('canvas'); canvas.className = 'gl';
  try { R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch { failed = true; return null; }
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio || 1, phone() ? 1.75 : 2)); R.setClearColor(0, 0);
  ro = new ResizeObserver(fit); return R;
}
function fit() { if (!view || !host) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h, false); view.camera.aspect = w / h; view.resize && view.resize(w, h); view.camera.updateProjectionMatrix(); }
const loop = t => { raf = requestAnimationFrame(loop); if (!view || document.hidden || window.__hold) return; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; view.update(dt, t / 1000); R.render(view.scene, view.camera); };
export function show(v, el) { if (!init()) { el.classList.add('nogl'); return false; } if (view && view !== v && view.leave) view.leave(); view = v; if (host) ro.unobserve(host); host = el; el.prepend(canvas); ro.observe(el); fit(); v.enter && v.enter(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } return true; }
export function hide() { if (view && view.leave) view.leave(); view = null; if (host) ro.unobserve(host); host = null; canvas && canvas.remove(); }
export const step = (dt = .016, t = 0) => { if (view) { view.update(dt, t); R.render(view.scene, view.camera); } };
let envs = {};
export function studio(tint = 0x55585c) {                       // softbox lighting for paint and metal
  if (envs[tint]) return envs[tint]; const e = new T.Scene(); e.background = new T.Color(tint).multiplyScalar(.55);
  const L = (x, y, z, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  L(0, 5, 0, 6, 3, 10); L(4, 2, 5, 3.4, 1.3, 7); L(-5, 2, 4, 1.2, 4.4, 6); L(0, 2.2, -6, 7, 1.5, 5); L(6, 1.5, -2, 1, 4, 5); L(-3, 3, -5, 2, 1, 5);
  const f = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(.45) })); f.rotation.x = -Math.PI / 2; f.position.y = -1.5; e.add(f);
  const p = new T.PMREMGenerator(R), t = p.fromScene(e, .02).texture; p.dispose(); return envs[tint] = t;
}
export function keyLight(size = 2048) { const k = new T.DirectionalLight(0xffffff, 2.2); k.position.set(1.4, 3.6, 2.4); k.castShadow = true; k.shadow.mapSize.set(size, size); Object.assign(k.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: .5, far: 9 }); k.shadow.bias = -.0004; k.shadow.normalBias = .012; return k; }
export function floor(op = .42) {
  const g = new T.Group(), s = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ opacity: op })); s.rotation.x = -Math.PI / 2; s.receiveShadow = true; g.add(s);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(128, 64, 4, 128, 64, 64); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(.55, 'rgba(0,0,0,.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.setTransform(2, 0, 0, 1, -128, 0); x.fillStyle = q; x.fillRect(0, 0, 256, 128);
  const b = new T.Mesh(new T.PlaneGeometry(3.1, 1.15), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); b.rotation.x = -Math.PI / 2; b.position.y = .002; g.add(b); g.userData = { s, b }; return g;
}
export const orbit = (cam, o = {}) => { const c = new OrbitControls(cam, canvas); c.enableDamping = true; c.dampingFactor = .08; c.enablePan = false; c.minDistance = 1; c.maxDistance = 11; c.maxPolarAngle = 1.56; c.minPolarAngle = .25; c.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN }; Object.assign(c, o); return c; };
