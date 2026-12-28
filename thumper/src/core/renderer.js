/* One WebGL renderer for the whole site.

   A view is { scene, camera, update(dt, t), enter?, leave?, resize?(w, h) }.
   show() puts it on screen, hide() takes it off. Frames are only asked for while a view is on screen, its box is
   in the window and the tab is visible. With nothing to draw there is no pending frame at all. */
import * as T from 'three';
import { DETAIL } from '../models/procedural/kit.js';
import { quality } from '../app/graphics.js';
import { createLoop } from './loop.js';
import { rest } from './rest.js';
import { install, pack } from './shade.js';
import { createEffects } from './effects.js';

const shaded = install();
export const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const phone = () => innerWidth < 760;
export let R = null,
  canvas,
  failed = false;
export const coarse = quality.touch;
if (coarse) DETAIL.k = 0.62;

let fx = null, // what is laid over the finished picture
  look = 'none';
let view = null,
  last = null, // the view shown before; its things are taken off the card when another one comes
  host = null,
  resizer,
  seer;

/* drop resolution when frames run late, bring it back when there is room. If the softest picture is still late,
   ask for a lower quality level */
let top = 2,
  pr = 2,
  slow = 0,
  fast = 0;
const sharpest = () => Math.min(devicePixelRatio || 1, quality.get('ratio')),
  softest = () => Math.min(top, Math.max(0.75, top * 0.6));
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
  if (slow > 24) {
    if (pr > softest() + 0.01) setPr(Math.max(softest(), pr * 0.84));
    else if (!quality.struggle()) slow = 0;
  } else if (fast > 420 && pr < top) setPr(Math.min(top, pr * 1.12));
};
export const ratio = () => pr;
/* someone who wants to know how long each frame took. Returns a function that stops it */
const timers = new Set();
export const onFrame = f => (timers.add(f), () => timers.delete(f));
/* true while the device is keeping up; extras such as the floor mirror ask before they draw */
export const crisp = () => pr >= top * 0.72;

/* A bike stays sharp while the road behind it blurs. For that it is drawn after the road, on a layer of its own. Only while
   shadows and reflections are made, which are drawn to somewhere else than the canvas, is it on every layer. */
const NEAR = 5;
class Near extends T.Layers {
  mask = 1 << NEAR;
  test(l) {
    return R.getRenderTarget() !== null || super.test(l);
  }
}
/* root: everything that belongs to the bike and its rider. Returns a function that puts it back */
export function near(root) {
  const mine = [];
  root.traverse(o => {
    if (!(o.isMesh || o.isLine || o.isPoints) || o.layers.mask !== 1) return;
    mine.push([o, o.layers]);
    o.layers = new Near();
  });
  return () => mine.splice(0).forEach(([o, l]) => (o.layers = l));
}
/* a view with something near: its camera sees that layer too, and its lights shine on it */
export function twoLayers(scene, camera) {
  camera.layers.enable(NEAR);
  scene.traverse(o => o.isLight && o.layers.enable(NEAR));
}

/* Has the graphics card prepare everything a view is about to draw, all of it at once. Left alone, three.js asks for one
   program, waits for it, then asks for the next. Hidden pieces are left out: many never show */
export function warm(root = view?.scene) {
  if (!R || !view || !root) return 0;
  const { scene, camera } = view,
    seen = new Set();
  root.traverseVisible(o => {
    if (!o.material || !o.layers.test(camera.layers)) return;
    for (const m of [].concat(o.material)) {
      const k = [m.uuid, o.isInstancedMesh, !!o.instanceColor, o.receiveShadow, Object.keys(o.geometry.attributes)].join();
      if (seen.has(k)) continue;
      seen.add(k);
      const inside = o.children;
      o.children = []; // compile() would walk into them, hidden ones included
      R.compile(o, camera, scene);
      o.children = inside;
    }
  });
  return seen.size;
}
/* off: draw as if there were no effects. broken: this device could not do them, and the picture goes on without */
export const effects = {
  off: false,
  get broken() {
    return !!fx?.broken;
  },
};
const draw = () => {
  const { scene, camera } = view,
    extra = !effects.off && !fx.broken && crisp(),
    motion = extra && quality.get('blur') && !reduce && view.motion?.();
  if (motion) {
    const all = camera.layers.mask;
    camera.layers.disable(NEAR);
    R.render(scene, camera);
    fx.smear(motion, camera);
    camera.layers.set(NEAR);
    R.autoClear = R.shadowMap.autoUpdate = false;
    R.render(scene, camera);
    R.autoClear = R.shadowMap.autoUpdate = true;
    camera.layers.mask = all;
  } else R.render(scene, camera);
  if (extra && quality.get('bloom')) fx.finish(look);
};
const loop = createLoop((dt, t, ms) => {
  if (ms < 120 && !quality.pinned) pace(ms);
  timers.forEach(f => f(ms));
  view.update(dt, t);
  draw();
});
export const looping = () => loop.running;
export const current = () => view;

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
  watchCard();
  fx = createEffects(R);
  R.toneMapping = shaded ? T.CustomToneMapping : T.ACESFilmicToneMapping;
  grade();
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  top = pr = sharpest();
  quality.onChange(() => {
    fx.rest();
    top = sharpest();
    setPr(top);
  });
  R.setPixelRatio(pr);
  R.setClearColor(0, 0);
  /* these three last as long as the renderer, and the renderer is only made once */
  resizer = new ResizeObserver(fit);
  seer = new IntersectionObserver(list => loop.allow('inWindow', list[list.length - 1].isIntersecting));
  document.addEventListener('visibilitychange', () => loop.allow('tab', !document.hidden));
  loop.allow('tab', !document.hidden);
  return R;
}

/* A phone may take the graphics card away: after a long time in the background, or when memory runs out. three.js sends
   shapes and pictures again by itself. Light that was worked out on the card has to be made again, by whoever made it. */
const repairs = [];
export const onReset = f => repairs.push(f);
function watchCard() {
  let timer = 0;
  canvas.addEventListener('webglcontextlost', () => {
    loop.allow('card', false);
    timer = setTimeout(() => host?.classList.add('lost'), 4000);
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    clearTimeout(timer);
    quality.struggle();
    try {
      for (const f of repairs) await f();
      view?.relit?.();
    } catch (e) {
      console.warn('Light not made again', e);
    }
    host?.classList.remove('lost');
    loop.allow('card', true);
  });
}

/* the colour of a whole view: a look from shade.js, and how bright. Without a name, the plain curve */
export function grade(name = 'none', exposure = 1.05) {
  look = name;
  if (R) R.toneMappingExposure = shaded ? pack(look, exposure) : exposure;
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
  if (last && last !== v) {
    rest(last.scene);
    fx.rest();
  }
  view = last = v;
  host = el;
  el.prepend(canvas);
  resizer.observe(el);
  fit();
  grade();
  v.enter && v.enter();
  warm();
  loop.allow('inWindow', true);
  seer.observe(el);
  loop.allow('view', true);
  return true;
}

export function hide() {
  loop.allow('view', false);
  if (view && view.leave) view.leave();
  view = null;
  grade();
  unhost();
  canvas && canvas.remove();
}

/* tests drive frames by hand */
export const step = (dt = 0.016, t = 0, quiet) => {
  if (!view) return;
  view.update(dt, t);
  if (!quiet) draw();
};
export const pause = v => loop.allow('test', !v);
