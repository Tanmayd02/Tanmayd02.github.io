/* Wallpaper press: composes a 2D backdrop with a fresh render at the exact pixel size asked for. */
import * as T from 'three';
import * as S from '../../core/stage.js';
import { bike, paints, showing } from '../../models/bikes.js';
import { rest } from '../../core/rest.js';
import { BIKES } from '../../data/bikes.js';
export const FORMATS = {
  phone: ['Phone', 1290, 2796],
  desktop: ['Desktop 4K', 3840, 2160],
  laptop: ['Laptop', 2560, 1600],
  tablet: ['Tablet', 2048, 2732],
  ultra: ['Ultrawide', 3440, 1440],
};
export const SCENES = {
  paint: 'Paint',
  profile: 'Side profile',
  dusk: 'Last light',
  night: 'Headlamp',
  apart: 'In pieces',
  heart: 'The engine',
  close: 'Close up',
};
const HEART = [
  'crankshaft',
  'piston',
  'conrod',
  'camshaft',
  'valves',
  'timing-chain',
  'alternator',
  'clutch-pack',
  'gearbox-input',
  'gearbox-output',
  'balancer',
  'spark-plug',
  'oil-filter',
];
const shade = c => {
  const k = new T.Color(c),
    h = {};
  k.getHSL(h);
  k.setHSL(h.h, Math.min(0.8, h.s), Math.max(0.12, Math.min(0.36, h.l * 0.9)));
  const f = '#' + k.getHexString();
  k.multiplyScalar(0.45);
  return { field: f, deep: '#' + k.getHexString() };
};
let scene, cam, ortho, key, fl, rim;
/* pictures come in bursts. A moment after the last one, the bikes and the backdrop leave the graphics card */
let later = 0;
const letGo = () => {
  clearTimeout(later);
  later = setTimeout(() => {
    showing('press', null);
    rest(scene);
  }, 900);
};
export function press(id, sc, w, h, o = {}) {
  S.init();
  if (!S.R) return null;
  const B = paints[id] ? { ...BIKES[id], ...shade(paints[id].color) } : BIKES[id],
    b = bike(id),
    c = document.createElement('canvas');
  showing('press', id);
  letGo();
  c.width = w;
  c.height = h;
  const x = c.getContext('2d'),
    tall = h > w,
    u = Math.min(w, h) / 1000,
    hex = q => q,
    mix = (a, d, t) => '#' + new T.Color(a).lerp(new T.Color(d), t).getHexString();
  if (!scene) {
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(20, 1, 0.05, 60);
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    key = S.keyLight(2048);
    rim = new T.DirectionalLight(0xffffff, 1);
    fl = S.floor(0.4);
    scene.add(key, fl, rim);
  }
  const par = b.root.parent,
    vis = {};
  for (const k in b.parts) {
    vis[k] = b.parts[k].visible;
    b.parts[k].visible = sc === 'bits' ? o.parts.includes(k) : sc !== 'heart' || HEART.includes(k);
    b.parts[k].position.set(0, 0, 0);
    if (sc === 'apart') b.parts[k].position.copy(b.parts[k].userData.ex).multiplyScalar(tall ? 0.55 : 0.82);
  }
  b.root.position.set(0, 0, 0);
  b.root.rotation.set(0, 0, 0);
  b.setSteer(sc === 'paint' || sc === 'night' ? 0.16 : 0);
  if (sc === 'heart') b.setCrank(0.7);
  scene.add(b.root);
  scene.environment = S.studio(new T.Color(BIKES[id].field).lerp(new T.Color(0x777777), 0.4).getHex());
  scene.environmentIntensity = 0.6;
  key.intensity = 2.2;
  key.color.set(0xffffff);
  key.position.set(1.4, 3.6, 2.4);
  rim.intensity = 0.8;
  rim.position.set(-3, 2, -3);
  rim.color.set(0xffffff);
  fl.visible = true;
  fl.userData.s.material.opacity = 0.4;
  b.M.lamp.emissiveIntensity = 0.35;
  b.M.red.emissiveIntensity = 0.45;
  const f = B.field,
    d = B.deep,
    light = mix(f, '#ffffff', 0.16);
  x.fillStyle = f;
  x.fillRect(0, 0, w, h);
  const F = (wt, s, wd = 118) => `${wt} ${Math.round(s)}px "Archivo", "Archivo Expanded", sans-serif`;
  let C = cam,
    tgt = [0, 0.56, 0],
    dir = [0.72, 0.22, 0.84],
    dist,
    span = 2.5,
    vs = 1.6;
  const horizon = sc === 'cut' ? 0.94 : tall ? 0.6 : 0.66;
  if (sc === 'paint') {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, f);
    g.addColorStop(1, d);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
  if (sc === 'profile') {
    x.fillStyle = f;
    x.fillRect(0, 0, w, h);
    x.fillStyle = d;
    x.fillRect(0, h * horizon, w, h);
    C = ortho;
    dir = [0, 0, 1];
    span = 2.5;
  }
  if (sc === 'dusk') {
    const P = {
        cb350rs: ['#2a1230', '#8c2436', '#f08a4b', '#ffd9a0'],
        meteor350: ['#1c2733', '#4d6172', '#c9b3a0', '#f3e3cc'],
        scrambler400x: ['#22301f', '#5f6b34', '#d9a648', '#f7e2a4'],
        hness: ['#101a33', '#35507f', '#e59a78', '#ffe0bd'],
        classic350: ['#13261d', '#3f6b4d', '#e0b06a', '#fbe8bd'],
        bullet350: ['#17120f', '#5b3a24', '#d98a3e', '#ffd894'],
        hunter350: ['#0f1f45', '#3b63ad', '#f0a37f', '#ffe3cc'],
        speed400: ['#2a1c08', '#8a5a10', '#f0b23a', '#ffeab0'],
      }[id],
      g = x.createLinearGradient(0, 0, 0, h * horizon);
    P.forEach((q, i) => g.addColorStop(i / 3, q));
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = P[3];
    x.beginPath();
    x.arc(w * (tall ? 0.5 : 0.68), h * (horizon - 0.1), Math.min(w, h) * 0.13, 0, 7);
    x.fill();
    for (let k = 0; k < 4; k++) {
      x.fillStyle = mix(P[1], P[0], 0.25 + k * 0.25);
      x.beginPath();
      x.moveTo(0, h);
      const y0 = h * (horizon - 0.1 + k * 0.035);
      for (let i = 0; i <= 120; i++) {
        const t = i / 120,
          X = ((t * w) / Math.min(w, h)) * 3 + k * 7.3;
        x.lineTo(
          t * w,
          y0 - h * (0.055 - k * 0.009) * (Math.sin(X * 1.3) * 0.6 + Math.sin(X * 2.9 + 1) * 0.35 + Math.sin(X * 7.1) * 0.08 + 0.4),
        );
      }
      x.lineTo(w, h);
      x.fill();
    }
    const q = x.createLinearGradient(0, h * horizon, 0, h);
    q.addColorStop(0, mix(P[0], '#000000', 0.1));
    q.addColorStop(1, mix(P[0], '#000000', 0.5));
    x.fillStyle = q;
    x.fillRect(0, h * (horizon + 0.012), w, h);
    key.color.set(P[2]);
    key.position.set(-1.2, 1.8, -2.6);
    key.intensity = 3.4;
    rim.color.set(P[3]);
    rim.position.set(2, 1.4, 3);
    rim.intensity = 1.1;
    scene.environmentIntensity = 0.62;
    dir = [0.25, 0.1, 1];
  }
  if (sc === 'night') {
    x.fillStyle = '#08090b';
    x.fillRect(0, 0, w, h);
    const g = x.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.6);
    g.addColorStop(0, mix(d, '#08090b', 0.45));
    g.addColorStop(1, '#08090b');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    key.intensity = 0.25;
    rim.intensity = 5;
    rim.position.set(-2.5, 2.6, -2);
    scene.environmentIntensity = 0.16;
    b.M.lamp.emissiveIntensity = 5;
    dir = [1, 0.1, 0.5];
    fl.userData.s.material.opacity = 0.1;
  }
  if (sc === 'apart') {
    x.fillStyle = d;
    x.fillRect(0, 0, w, h);
    x.fillStyle = f;
    if (tall) x.fillRect(0, h * 0.22, w, h * 0.56);
    else x.fillRect(0, h * 0.12, w, h * 0.76);
    span = tall ? 3.3 : 4.3;
    vs = 2.5;
    tgt = [0, 0.72, 0];
    dir = [0.42, 0.3, 1];
    fl.visible = false;
  }
  if (sc === 'heart') {
    const g = x.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.62);
    g.addColorStop(0, light);
    g.addColorStop(0.6, f);
    g.addColorStop(1, d);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    span = 0.62;
    vs = 0.6;
    tgt = [b.geo.crank[0] - 0.05, b.geo.crank[1] + 0.13, 0];
    dir = [0.55, 0.25, 1];
    fl.visible = false;
  }
  if (sc === 'close') {
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, light);
    g.addColorStop(1, d);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    span = tall ? 0.95 : 1.25;
    vs = tall ? 1.3 : 0.7;
    tgt = [0.22, tall ? 0.74 : 0.86, 0];
    dir = [0.8, 0.22, 0.72];
    fl.visible = false;
  }
  if (sc === 'cut') {
    x.clearRect(0, 0, w, h);
    C = ortho;
    dir = [0, 0, 1];
    span = 2.3;
    vs = 1.3;
    fl.visible = false;
    scene.environmentIntensity = 0.95;
    key.intensity = 3.4;
  }
  if (sc === 'bits') {
    x.clearRect(0, 0, w, h);
    fl.visible = false;
    scene.environmentIntensity = 0.9;
    key.intensity = 3;
    rim.intensity = 2;
    b.root.updateMatrixWorld(true);
    const bx = new T.Box3();
    o.parts.forEach(k => b.parts[k] && bx.expandByObject(b.parts[k]));
    const c0 = bx.getCenter(new T.Vector3()),
      s0 = bx.getSize(new T.Vector3());
    tgt = c0.toArray();
    dir = o.dir || [0.6, 0.3, 1];
    const r = s0.length() * 0.98;
    span = r;
    vs = r;
  }
  const n = Math.hypot(...dir),
    as = w / h;
  if (C === cam) {
    const t = Math.tan((cam.fov * Math.PI) / 360);
    dist = Math.max(span / 2 / t / as, vs / 2 / t) * 1.1;
    cam.aspect = as;
    cam.position.set(tgt[0] + (dir[0] / n) * dist, Math.max(0.15, tgt[1] + (dir[1] / n) * dist), tgt[2] + (dir[2] / n) * dist);
    cam.lookAt(...tgt);
    if (sc === 'dusk' || sc === 'night' || sc === 'paint')
      cam.setViewOffset(w, h, 0, -h * ((tall ? 0.5 : 0.5) - 0.5 + (sc === 'dusk' ? horizon - 0.5 + 0.02 : 0.02)), w, h);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  } else {
    const hw = Math.max(span / 2, (vs / 2) * as) * 1.05,
      hh = hw / as,
      cy = hh * (2 * horizon - 1);
    Object.assign(ortho, { left: -hw, right: hw, top: cy * 1 + hh, bottom: cy - hh });
    ortho.top = 2 * hh * horizon;
    ortho.bottom = -2 * hh * (1 - horizon);
    ortho.position.set(0, 0, 8);
    ortho.rotation.set(0, 0, 0);
    ortho.updateProjectionMatrix();
    fl.userData.s.visible = false;
    o.px = w / (2 * hw);
  }
  const pr = S.R.getPixelRatio(),
    sz = S.R.getSize(new T.Vector2());
  S.R.setPixelRatio(1);
  S.R.setSize(w, h, false);
  const sm = S.R.shadowMap.autoUpdate;
  S.R.shadowMap.needsUpdate = true;
  S.R.render(scene, C);
  x.drawImage(S.canvas, 0, 0, w, h);
  S.R.setPixelRatio(pr);
  S.R.setSize(sz.x, sz.y, false);
  fl.userData.s.visible = true;
  cam.clearViewOffset();
  if (sc === 'night') {
    const p = new T.Vector3(b.dialAt.x + 0.08, 0.87, 0).project(cam),
      X = ((p.x + 1) / 2) * w,
      Y = ((1 - p.y) / 2) * h,
      g = x.createRadialGradient(X, Y, 0, X, Y, 330 * u);
    g.addColorStop(0, 'rgba(255,240,214,.75)');
    g.addColorStop(0.12, 'rgba(255,232,196,.28)');
    g.addColorStop(1, 'rgba(255,226,180,0)');
    x.globalCompositeOperation = 'screen';
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
  }
  if (sc === 'profile') {
    const g0 = h * horizon,
      m = o.px,
      X = q => w / 2 + q * m,
      W = b.geo.wb / 2;
    x.strokeStyle = 'rgba(255,255,255,.85)';
    x.fillStyle = '#fff';
    x.lineWidth = 2 * u;
    const y = g0 + 74 * u;
    x.beginPath();
    for (const q of [-W, W]) {
      x.moveTo(X(q), g0 + 30 * u);
      x.lineTo(X(q), y + 16 * u);
    }
    x.moveTo(X(-W), y);
    x.lineTo(X(W), y);
    x.stroke();
    x.textAlign = 'center';
    x.font = F(600, 28 * u);
    x.fillText(`${B.spec.wb.toLocaleString('en-IN')} mm`, w / 2, y + 40 * u);
  }
  if (o.name !== false) {
    x.fillStyle = '#fff';
    const X = tall ? w / 2 : w * 0.05;
    x.textAlign = tall ? 'center' : 'left';
    const s = tall ? 74 * u : 58 * u,
      y = tall ? h * 0.845 : h * 0.9;
    x.font = F(500, s);
    try {
      x.fontStretch = 'expanded';
    } catch {}
    x.fillText(B.name, X, y);
    x.font = F(400, 26 * u);
    x.globalAlpha = 0.86;
    x.fillText(paints[id] ? 'Custom paint' : B.paintName, X, y + 44 * u);
    x.globalAlpha = 1;
  }
  for (const k in b.parts) {
    b.parts[k].position.set(0, 0, 0);
    b.parts[k].visible = vis[k];
  }
  b.setSteer(0);
  b.setCrank(0);
  scene.remove(b.root);
  par && par.add(b.root);
  b.M.lamp.emissiveIntensity = 0.35;
  return c;
}
