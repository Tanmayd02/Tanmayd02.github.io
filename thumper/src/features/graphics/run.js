/* The speed test: the real garage and the real ride, at each level, lightest first. If a level is too much and the phone
   throws the page out, the test finds that out when the page comes back, and stops there. */
import * as S from '../../core/stage.js';
import { meter } from '../../core/meter.js';
import { LEVELS, NAMES } from '../../core/quality.js';
import { stages } from '../../core/stages.js';
import { debug } from '../../app/debug.js';
import { quality } from '../../app/graphics.js';
import { store } from '../../app/state.js';
import { $ } from '../../ui/dom.js';
import { SCENES, advise, rate, steady } from './report.js';
import { note, progress } from './state.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
let count = null;
export const prepare = () => (count = meter());

const until = async (f, ms = 20000) => {
  const t = performance.now();
  while (!f()) {
    if (performance.now() - t > ms) throw new Error('took too long');
    await wait(50);
  }
};
/* how long each frame takes for a while. The first moment is left out: that is when things are sent to the card */
async function time(seconds, settle = 700) {
  await wait(settle);
  const l = [],
    stop = S.onFrame(ms => l.push(ms));
  await wait(seconds * 1000);
  stop();
  return rate(l.slice(1));
}

/* A page that has only just opened stumbles whatever it draws: scripts are still being made fast, and the card meets every
   shader for the first time. That belongs to opening, not to the level, so the test waits for it to pass, but not for ever */
async function warm(longest = 8000) {
  const t = performance.now();
  let worst = 0;
  while (performance.now() - t < longest) {
    const l = [],
      stop = S.onFrame(ms => l.push(ms));
    await wait(1000);
    stop();
    worst = Math.max(worst, ...l.slice(1));
    if (steady(l.slice(1))) break;
  }
  return { after: Math.round(performance.now() - t), worst: Math.round(worst) };
}

export async function run(router) {
  const s = progress(),
    bar = document.createElement('div');
  let off = false;
  if (s.now) s.levels[s.now] = { stopped: true }; // this level took the page down
  bar.className = 'testing';
  bar.innerHTML = '<span role="status"></span><button class="btn ghost">Stop the test</button>';
  document.body.append(bar);
  const tell = t => ($('span', bar).textContent = t);
  $('button', bar).onclick = () => (off = true);
  const check = () => {
    if (off) throw new Error('stopped');
  };
  try {
    if (!s.first) {
      await until(() => debug.G?.bike && !debug.G.busy, 60000);
      s.first = stages.bike ?? Math.round(performance.now());
      s.steps = { ...stages, stands: Math.round(performance.now()) };
      s.kb = Math.round(performance.getEntriesByType('resource').reduce((n, e) => n + (e.transferSize || 0), 0) / 1000);
    }
    const left = s.now ? [] : LEVELS.filter(l => !s.levels[l]);
    for (const [i, level] of left.entries()) {
      const q = {};
      note({ ...s, now: level });
      quality.pin(level);
      const step = n => (check(), tell(`${NAMES[level]}, ${i * 4 + n} of ${left.length * 4}`));

      step(1);
      if (router.current !== 'garage') location.hash = 'garage';
      await until(() => router.current === 'garage' && debug.G?.bike && !debug.G.busy);
      if (quality.get('lod') === 0) await until(() => debug.G.bike.lod === 0 || !debug.G.bike.detailed, 30000).catch(() => {});
      debug.G.turntable = true;
      const w = await warm();
      s.warm ??= w;
      q.garage = await time(4);
      step(2);
      debug.G.play(1);
      q.apart = await time(3.2, 100);
      debug.G.play(0);

      step(3);
      location.hash = 'ride';
      await until(() => router.current === 'ride' && $('#go') && !$('#go').disabled); // the road is built after the page opens
      const R = debug.RD,
        go = async (when, at) => {
          R.stop();
          R.set({ route: 'city', way: 's32-s31', time: when, wet: false, easy: true, manual: false, chase: false });
          R.reset();
          $('#setup').hidden = true;
          $('#hud').hidden = false;
          document.body.classList.add('riding');
          R.place(at);
          await S.ready();
          R.start(true);
          R.inp.thr = 0.45;
          return time(when === 'noon' ? 6 : 5, 1600);
        };
      q.day = await go('noon', 420);
      step(4);
      q.night = await go('night', 1080);
      q.memory = count?.held(S.R.getContext()).total;
      R.stop();
      $('#setup').hidden = false;
      $('#hud').hidden = true;
      document.body.classList.remove('riding');
      s.levels[level] = q;
      note(s);
      /* no point in going on to heavier levels once this one is a slide show */
      if (Object.keys(SCENES).some(k => q[k] && q[k].fps < 12)) break;
    }
    finish(s);
  } catch (e) {
    if (!off) console.warn('Speed test ended early', e);
    if (Object.keys(s.levels).length) finish(s);
  }
  note(null);
  quality.pin(null);
  bar.remove();
  document.body.classList.remove('riding');
  if (debug.G) debug.G.turntable = false;
  if (router.current === 'graphics') router.open('graphics');
  else location.hash = 'graphics';
}

function finish(s) {
  const gl = S.R?.getContext(),
    x = gl?.getExtension('WEBGL_debug_renderer_info'),
    advice = advise(s.levels, quality.touch);
  store.set('speed', {
    at: Date.now(),
    version: __VERSION__,
    device: navigator.userAgent,
    card: gl ? String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'none',
    screen: `${screen.width} by ${screen.height} at ${devicePixelRatio}x, window ${innerWidth} by ${innerHeight}`,
    first: s.first,
    kb: s.kb,
    steps: s.steps,
    warm: s.warm,
    levels: s.levels,
    advice,
    extras: quality.extras,
  });
  quality.settle(advice);
}
