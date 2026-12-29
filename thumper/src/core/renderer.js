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
import { createPacer } from './pacer.js';

const shaded = install();
/* tests want to hear about a broken shader */
const checking = typeof navigator !== 'undefined' && !!navigator.webdriver;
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

/* Drop resolution when frames run late, bring it back when there is room. If the softest picture is still late, ask for a
   lower quality level */
let top = 2,
  pr = 2;
const pacer = createPacer();
/* dots per CSS pixel at which the picture has this many million dots */
const spread = mp => {
  const w = host?.clientWidth || innerWidth,
    h = host?.clientHeight || innerHeight;
  return Math.sqrt((mp * 1e6) / Math.max(1, w * h));
};
const sharpest = () => Math.min(devicePixelRatio || 1, quality.get('ratio'), spread(quality.get('dots'))),
  softest = () => Math.min(top, Math.max(0.6, spread(coarse ? 0.4 : 0.55)));
const setPr = v => {
  pr = v;
  pacer.clear();
  R.setPixelRatio(pr);
  fit();
};
const pace = ms => {
  const k = pacer.frame(ms);
  if (k < 1) {
    if (pr > softest() + 0.01) setPr(Math.max(softest(), pr * k));
    else quality.struggle();
  } else if (k > 1 && pr < top) setPr(Math.min(top, pr * k));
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

/* Every kind of material a view is about to draw, as one small job each: ask the graphics card to prepare it. Left alone,
   three.js asks for one program, waits for it, then asks for the next. Hidden pieces are left out: many never show */
function shaders({ scene, camera }) {
  const seen = new Set(),
    jobs = [];
  scene.traverseVisible(o => {
    if (!o.material || !o.layers.test(camera.layers)) return;
    for (const m of [].concat(o.material)) {
      const k = [m.uuid, o.isInstancedMesh, !!o.instanceColor, o.receiveShadow, Object.keys(o.geometry.attributes)].join();
      if (seen.has(k)) continue;
      seen.add(k);
      jobs.push(() => {
        const inside = o.children;
        o.children = []; // compile() would walk into them, hidden ones included
        R.compile(o, camera, scene);
        o.children = inside;
      });
    }
  });
  return jobs;
}
/* off: draw as if there were no effects. broken: this device could not do them, and the picture goes on without */
export const effects = {
  off: false,
  get broken() {
    return !!fx?.broken;
  },
};
let cast = null; // what threw the shadows that are on the card now
const draw = () => {
  /* a view may say what throws its shadows; while that stays the same, they stay too */
  const now = view.casts ? view.casts() : NaN;
  R.shadowMap.autoUpdate = false;
  R.shadowMap.needsUpdate = now !== cast; // NaN is never the same
  cast = now;
  const { scene, camera } = view,
    extra = !effects.off && !fx.broken && crisp(),
    motion = extra && quality.get('blur') && !reduce && view.motion?.();
  if (motion) {
    const all = camera.layers.mask;
    camera.layers.disable(NEAR);
    R.render(scene, camera);
    fx.smear(motion, camera);
    camera.layers.set(NEAR);
    R.autoClear = false;
    R.render(scene, camera);
    R.autoClear = true;
    camera.layers.mask = all;
  } else R.render(scene, camera);
  if (extra && quality.get('bloom')) fx.finish(look);
};
const loop = createLoop((dt, t, ms) => {
  if (!quality.pinned) pace(ms);
  timers.forEach(f => f(ms));
  view.update(dt, t);
  if (loop.running) draw(); // it may just have asked to be prepared again
});
const nap = ms => new Promise(r => setTimeout(r, ms));
/* resolves once the page has had a chance to show what it already has */
export const painted = () =>
  new Promise(r => {
    const late = setTimeout(r, 150); // no frames come while the tab is hidden
    requestAnimationFrame(() => requestAnimationFrame(() => (clearTimeout(late), r())));
  });

/* Gets a view ready to be drawn without freezing the page. A phone needs seconds to prepare the shaders of the ride. Drawing
   before that is done makes everything wait: no button works and the screen stays as it was. So shapes are laid out bit by
   bit, pictures go to the card one at a time, and shaders are asked for all at once and then left alone until the card says
   they are done. Only then does the first frame come. */
let turn = 0,
  opening = Promise.resolve();
const LONGEST_WAIT = 15000;
export const ready = () => opening;
/* same: the page around the view does not change, so there is nothing to show first */
export function prepare({ same = false } = {}) {
  if (!R || !view || !host) return opening;
  const mine = ++turn,
    v = view,
    el = host,
    left = () => mine !== turn || view !== v,
    until = performance.now() + LONGEST_WAIT;
  loop.allow('ready', false);
  el.classList.add('making');
  return (opening = (async () => {
    try {
      if (!same) await painted();
      if (!left()) await v.lay?.(painted, left);
      if (left()) return;
      let since = performance.now();
      /* true when the page should get a turn: more than a frame's worth of work in one go */
      const long = () => performance.now() - since > 9;
      for (const job of [...shaders(v), ...fx.jobs(quality.get('blur') && !reduce && v.motion, quality.get('bloom'))]) {
        job();
        if (long()) {
          await nap(0);
          if (left()) return;
          since = performance.now();
        }
      }
      const pictures = new Set();
      v.scene.traverseVisible(o => {
        for (const m of [].concat(o.material || []))
          for (const k in m) if (m[k]?.isTexture && !m[k].isRenderTargetTexture) pictures.add(m[k]);
      });
      for (const t of pictures) {
        await t.image?.decode?.().catch(() => {}); // otherwise it is unpacked during the upload, and everything waits
        if (left()) return;
        since = performance.now();
        R.initTexture(t);
        if (long()) await nap(0);
        if (left()) return;
      }
      while (performance.now() < until && R.info.programs.some(p => !p.isReady())) {
        await nap(16);
        if (left()) return;
      }
    } catch (e) {
      console.error(e);
    }
    if (left()) return;
    cast = null;
    el.classList.remove('making');
    loop.allow('ready', true);
  })());
}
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
  /* asking after every shader whether it is fine makes the page wait for each one */
  R.debug.checkShaderErrors = checking;
  {
    const gl = R.getContext(),
      name = gl.getExtension('WEBGL_debug_renderer_info');
    quality.meet(String(gl.getParameter(name ? name.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  }
  watchCard();
  fx = createEffects(R);
  R.toneMapping = shaded ? T.CustomToneMapping : T.ACESFilmicToneMapping;
  grade();
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  top = pr = sharpest();
  quality.onChange(() => {
    cast = null;
    fx.rest();
    top = sharpest();
    setPr(top);
  });
  R.setPixelRatio(pr);
  R.setClearColor(0, 0);
  /* these three last as long as the renderer, and the renderer is only made once */
  resizer = new ResizeObserver(fit);
  seer = new IntersectionObserver(list => loop.allow('inWindow', list[list.length - 1].isIntersecting));
  /* coming back to the tab, the page is shown first and drawn after: on a phone the first frame can take long */
  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden) await painted();
    loop.allow('tab', !document.hidden);
  });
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
    prepare();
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
  /* the box changed: another number of dots fits in it */
  const most = sharpest();
  if (Math.abs(most - top) > 0.01) {
    pr = Math.min(most, pr >= top - 0.01 ? most : pr);
    top = most;
    R.setPixelRatio(pr);
  }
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
  cast = null;
  host = el;
  el.prepend(canvas);
  resizer.observe(el);
  fit();
  grade();
  v.enter && v.enter();
  prepare();
  loop.allow('inWindow', true);
  seer.observe(el);
  loop.allow('view', true);
  return true;
}

export function hide() {
  turn++;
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
/* something lies over the view and it should wait, such as the large map */
export const hold = v => loop.allow('hold', !v);
