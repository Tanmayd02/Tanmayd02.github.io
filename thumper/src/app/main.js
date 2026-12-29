/* Start-up: menu, router, first section. */
import '../ui/style.css';
import * as S from '../core/stage.js';
import { assets } from '../core/assets.js';
import { stage } from '../core/stages.js';
import { ready, tidy } from '../models/bikes.js';
import { icon } from '../ui/icons.js';
import { $, $$, main, hush } from '../ui/dom.js';
import { createRouter } from './router.js';
import { SECTIONS, HOME } from './sections.js';
import { cur, store } from './state.js';
import { expose } from './debug.js';
import { quality } from './graphics.js';
import { underway } from '../features/graphics/state.js';

stage('code');
const nav = $('#nav'),
  button = $('#menu');
nav.innerHTML = Object.entries(SECTIONS)
  .map(([id, s]) => `<a href="#${id}">${s.nav}</a>`)
  .join('');
const menu = open => {
  nav.classList.toggle('open', open);
  button.setAttribute('aria-expanded', open);
  button.setAttribute('aria-label', 'Menu');
  button.innerHTML = `<span>${($('#nav a[aria-current]') || {}).textContent || ''}</span>${icon(open ? 'x' : 'menu')}`;
};
button.onclick = () => menu(!nav.classList.contains('open'));
nav.onclick = () => menu(false);

/* A tab left open across a deployment asks for files that are gone. One reload fetches the new build. */
function staleBuild(error) {
  if (!/import|module/i.test(error.message) || !navigator.onLine) return false;
  try {
    const last = +sessionStorage.getItem('thumper-reload') || 0;
    sessionStorage.setItem('thumper-reload', Date.now());
    return Date.now() - last > 60_000;
  } catch {
    return false;
  }
}

const router = createRouter({
  sections: SECTIONS,
  home: HOME,
  outlet: main,
  /* the tap is answered first: the menu closes and names the new section, then the work starts */
  asked(id) {
    for (const a of $$('#nav a'))
      if (a.hash === '#' + id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    menu(false);
    main.setAttribute('aria-busy', 'true');
  },
  pause: S.painted,
  before() {
    S.hide();
    hush();
    main.onclick = null;
    tidy();
  },
  after() {
    main.removeAttribute('aria-busy');
    scrollTo(0, 0);
  },
  failed(id, error) {
    if (staleBuild(error)) return location.reload();
    main.innerHTML =
      '<section class="boot"><h1>This section did not load</h1><p class="soft">Try another from the menu, or reload the page.</p></section>';
  },
});

expose('S', () => S);
expose('router', () => router);
expose('assets', () => assets);
expose('store', () => store);

expose('quality', () => quality);

/* a speed test reloads the page, so that it can time the loading and count from an empty graphics card */
const test = underway() ? await import('../features/graphics/run.js') : null;
test?.prepare();

/* the bike takes longest to fetch, so where it is needed it does not wait for the light */
if (['garage', 'sit', 'ride'].includes(router.idOf(location.hash))) ready(cur).then(() => stage('model'));
/* the light is small; wait for it so the first bike does not change colour after it appears, but never for long */
await Promise.race([S.loadLight(), new Promise(r => setTimeout(r, 6000))]);
stage('light');
await router.start();
test?.run(router);
/* then fetch the other sections quietly, so moving around is instant */
if (!test) (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => router.preload());
