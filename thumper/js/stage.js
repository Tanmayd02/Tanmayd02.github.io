/* One WebGL renderer shared by every 3D view. */
import * as T from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DETAIL } from './kit.js';
export const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
export let R = null, canvas, failed = false; let view = null, last = 0, host, ro, raf = 0;
export const phone = () => innerWidth < 760;
const coarse = matchMedia('(pointer:coarse)').matches; if (coarse) DETAIL.k = .62;
/* drop resolution when frames run late, bring it back when there is room */
let top = 2, pr = 2, slow = 0, fast = 0; const pace = ms => { if (ms > 27) { slow++; fast = 0; } else if (ms < 19) { fast++; slow = Math.max(0, slow - 1); } if (slow > 24 && pr > .8) { pr = Math.max(.8, pr * .84); slow = 0; R.setPixelRatio(pr); fit(); } else if (fast > 420 && pr < top) { pr = Math.min(top, pr * 1.12); fast = 0; R.setPixelRatio(pr); fit(); } }; export const quality = () => pr;
export function init() {
  if (R || failed) return R; canvas = document.createElement('canvas'); canvas.className = 'gl';
  try { R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch { failed = true; return null; }
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; top = pr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2); R.setPixelRatio(pr); R.setClearColor(0, 0);
  ro = new ResizeObserver(fit); return R;
}
function fit() { if (!view || !host) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h, false); view.camera.aspect = w / h; view.resize && view.resize(w, h); view.camera.updateProjectionMatrix(); }
const loop = t => { raf = requestAnimationFrame(loop); if (!view || document.hidden || window.__hold) return; const ms = t - last, dt = Math.min(.05, ms / 1000 || .016); if (ms < 120) pace(ms); last = t; view.update(dt, t / 1000); R.render(view.scene, view.camera); };
export function show(v, el) { if (!init()) { el.classList.add('nogl'); return false; } if (view && view !== v && view.leave) view.leave(); view = v; if (host) ro.unobserve(host); host = el; el.prepend(canvas); ro.observe(el); fit(); v.enter && v.enter(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } return true; }
export function hide() { if (view && view.leave) view.leave(); view = null; if (host) ro.unobserve(host); host = null; canvas && canvas.remove(); }
export const step = (dt = .016, t = 0, quiet) => { if (view) { view.update(dt, t); if (!quiet) R.render(view.scene, view.camera); } };
let envs = {}, real = null;
/* A photographed studio (CC0, from pmndrs/assets) lights every bike. If it cannot be read, the drawn softboxes below still work. */
export async function loadLight() {
  if (real || !init()) return !!real;
  try { const [{ EXRLoader }, { default: uri }] = await Promise.all([import('./vendor/EXRLoader.js'), import('./env/studio.exr.js')]); const bin = atob(uri.slice(uri.indexOf(',') + 1)), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const d = new EXRLoader().parse(u.buffer), t = new T.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = d.colorSpace || T.LinearSRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.flipY = false; t.mapping = T.EquirectangularReflectionMapping; t.needsUpdate = true; const p = new T.PMREMGenerator(R); real = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); envs = {}; } catch (e) { console.warn('Studio light not loaded', e); }
  return !!real;
}
export function studio(tint = 0x55585c, plain = false) {                       // softbox lighting for paint and metal
  if (real && !plain) return real; if (envs[tint]) return envs[tint]; const e = new T.Scene(); e.background = new T.Color(tint).multiplyScalar(.55);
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

/* Night garage: a lit patch of concrete with a wall falling away into the dark. Shared by every still view. */
let tx; const rand = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
function concrete() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#77787a'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const r = 20 + rand(i) * 130, a = rand(i + .2) * 1024, b = rand(i + .4) * 1024, g = x.createRadialGradient(a, b, 0, a, b, r), d = rand(i + .6) > .5 ? '255,255,255' : '0,0,0'; g.addColorStop(0, `rgba(${d},.05)`); g.addColorStop(1, `rgba(${d},0)`); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }
  for (let i = 0; i < 15000; i++) { x.fillStyle = rand(i + .1) > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.10)'; const s = 1 + rand(i + .7) * 1.6; x.fillRect(rand(i) * 1024, rand(i + .5) * 1024, s, s); }
  x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = 3; for (const q of [262, 762]) { x.beginPath(); x.moveTo(0, q); x.lineTo(1024, q); x.moveTo(q, 0); x.lineTo(q, 1024); x.stroke(); }
  x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(512, 512, 40, 512, 512, 512); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(.35, 'rgba(0,0,0,.72)'); m.addColorStop(.7, 'rgba(0,0,0,.24)'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, 1024, 1024); return c;
}
export function room(op = .5) {
  if (!tx) { const c = document.createElement('canvas'); c.width = 4; c.height = 512; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#111112'); g.addColorStop(.36, '#141415'); g.addColorStop(.47, '#26272a'); g.addColorStop(.505, '#2e3033'); g.addColorStop(.56, '#1d1e20'); g.addColorStop(.72, '#131314'); g.addColorStop(1, '#111112'); x.fillStyle = g; x.fillRect(0, 0, 4, 512); tx = { w: new T.CanvasTexture(c), f: new T.CanvasTexture(concrete()) }; tx.w.colorSpace = tx.f.colorSpace = T.SRGBColorSpace; tx.f.anisotropy = 8; }
  const g = floor(op), w = new T.Mesh(new T.SphereGeometry(24, 32, 24), new T.MeshBasicMaterial({ map: tx.w, side: T.BackSide, toneMapped: false, depthWrite: false })); w.position.y = .6; w.renderOrder = -3;
  const f = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ map: tx.f, transparent: true, toneMapped: false, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.position.y = -.004; f.renderOrder = -2; g.add(w, f); return g;
}
export const NIGHT = 0x3c3e42;
export function rims(scene) { for (const [x, y, z, i] of [[-3.2, 2.4, -2.6, 2.4], [3.4, 1.8, -2.8, 1.8], [-2.5, 1.2, 3.4, .5]]) { const l = new T.DirectionalLight(0xffffff, i); l.position.set(x, y, z); scene.add(l); } }
