/* One WebGL renderer for the whole site.

   A view is { scene, camera, update(dt, t), enter?, leave?, resize?(w, h) }.
   show() puts it on screen, hide() takes it off. Frames are only asked for while a view is on screen, its box is
   in the window and the tab is visible. With nothing to draw there is no pending frame at all. */
import * as T from 'three';
import { DETAIL } from '../models/procedural/kit.js';
import { createLoop } from './loop.js';
import { rest } from './rest.js';

export const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const phone = () => innerWidth < 760;
export let R = null,
  canvas,
  failed = false;
export const coarse = matchMedia('(pointer:coarse)').matches;
if (coarse) DETAIL.k = 0.62;

let view = null,
  last = null, // the view shown before; its things are taken off the card when another one comes
  host = null,
  resizer,
  seer;

/* drop resolution when frames run late, bring it back when there is room */
let top = 2,
  pr = 2,
  slow = 0,
  fast = 0;
const setPr = v => {
  pr = v;
  slow = fast = 0;
  R.setPixelRatio(pr);
  fit();
};
const pace = ms => {
  if (ms > 27) {
    slow++;
    fast = 0;
  } else if (ms < 19) {
    fast++;
    slow = Math.max(0, slow - 1);
  }
  if (slow > 24 && pr > 0.8) setPr(Math.max(0.8, pr * 0.84));
  else if (fast > 420 && pr < top) setPr(Math.min(top, pr * 1.12));
};
export const quality = () => pr;
/* true while the device is keeping up; extras such as the floor mirror ask before they draw */
export const crisp = () => pr >= top * 0.72;

const loop = createLoop((dt, t, ms) => {
  if (ms < 120) pace(ms);
  view.update(dt, t);
  R.render(view.scene, view.camera);
});
export const looping = () => loop.running;

export function init() {
  if (R || failed) return R;
  canvas = document.createElement('canvas');
  canvas.className = 'gl';
  try {
    R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  } catch {
    failed = true;
    return null;
  }
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  top = pr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2);
  R.setPixelRatio(pr);
  R.setClearColor(0, 0);
  /* these three last as long as the renderer, and the renderer is only made once */
  resizer = new ResizeObserver(fit);
  seer = new IntersectionObserver(list => loop.allow('inWindow', list[list.length - 1].isIntersecting));
  document.addEventListener('visibilitychange', () => loop.allow('tab', !document.hidden));
  loop.allow('tab', !document.hidden);
  return R;
}

export function fit() {
  if (!view || !host) return;
  const w = host.clientWidth,
    h = host.clientHeight;
  if (!w || !h) return;
  R.setSize(w, h, false);
  view.camera.aspect = w / h;
  view.resize && view.resize(w, h);
  view.camera.updateProjectionMatrix();
}

const unhost = () => {
  if (!host) return;
  resizer.unobserve(host);
  seer.unobserve(host);
  host = null;
};

export function show(v, el) {
  if (!init()) {
    el.classList.add('nogl');
    return false;
  }
  if (view && view !== v && view.leave) view.leave();
  unhost();
  if (last && last !== v) rest(last.scene);
  view = last = v;
  host = el;
  el.prepend(canvas);
  resizer.observe(el);
  fit();
  v.enter && v.enter();
  loop.allow('inWindow', true);
  seer.observe(el);
  loop.allow('view', true);
  return true;
}

export function hide() {
  loop.allow('view', false);
  if (view && view.leave) view.leave();
  view = null;
  unhost();
  canvas && canvas.remove();
}

/* tests drive frames by hand */
export const step = (dt = 0.016, t = 0, quiet) => {
  if (!view) return;
  view.update(dt, t);
  if (!quiet) R.render(view.scene, view.camera);
};
export const pause = v => loop.allow('test', !v);
