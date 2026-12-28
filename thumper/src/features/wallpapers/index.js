import * as S from '../../core/stage.js';
import { BIKES } from '../../data/index.js';
import { $, $$, main, nf, press1 } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { save } from '../../core/host.js';
import { cur, setBike } from '../../app/state.js';
import { improve, isReady, onChange, ready as bikeReady } from '../../models/bikes.js';
import { press, FORMATS, SCENES } from './press.js';

export default {
  id: 'wallpapers',
  nav: 'Wallpapers',
  mount(scope) {
    const o = { sc: 'dusk', f: innerWidth < 760 ? 'phone' : 'desktop', name: true };
    main.innerHTML = `<section class="band"><div class="wrap"><h1>Wallpapers</h1><p class="lede">Drawn at full size for your screen when you save</p><div class="walls"><div class="prev" id="wp"></div><div class="ctl"><fieldset><legend>Bike</legend><div id="wc">${chips(cur)}</div></fieldset><fieldset><legend>Scene</legend><div class="seg" id="ws">${Object.entries(
      SCENES,
    )
      .map(([k, n]) => `<button data-sc="${k}" aria-pressed="${k === o.sc}">${n}</button>`)
      .join('')}</div></fieldset><fieldset><legend>Screen</legend><div class="seg" id="wf">${Object.entries(FORMATS)
      .map(([k, n]) => `<button data-f="${k}" aria-pressed="${k === o.f}">${n[0]}</button>`)
      .join(
        '',
      )}</div></fieldset><label class="check" for="wn"><input type="checkbox" id="wn" checked>Show the name</label><div><button class="btn lg" id="wd">Save wallpaper</button><p id="wi" class="src num" style="margin-top:12px"></p></div></div></div></div></section><section class="band"><div class="wrap"><h2>Phone set</h2><div id="wall"></div></div></section>`;
    if (!S.init()) {
      $('#wp').textContent = 'This browser cannot draw 3D, so wallpapers are not available here.';
      return;
    }
    const url = (c, q = 0.9) => c.toDataURL('image/jpeg', q);
    let job = 0;
    const pv = () => {
      if (!isReady(cur)) {
        const id = cur;
        bikeReady(id).then(() => id === cur && $('#wp') && pv());
        return;
      }
      const [n, w, h] = FORMATS[o.f],
        k = 1100 / Math.max(w, h),
        im = $('#wp img') || new Image();
      im.alt = `${BIKES[cur].name}, ${SCENES[o.sc]}`;
      im.src = url(press(cur, o.sc, Math.round(w * k), Math.round(h * k), o));
      if (!im.isConnected) $('#wp').replaceChildren(im);
      $('#wi').textContent = `${nf(w)} × ${nf(h)} pixels, PNG`;
    };
    const ready = (
      document.fonts?.load
        ? Promise.race([
            Promise.all([document.fonts.load('700 40px Archivo'), document.fonts.load('500 20px Archivo')]),
            new Promise(r => setTimeout(r, 1500)),
          ])
        : Promise.resolve()
    ).catch(() => {});
    ready.then(() => {
      if ($('#wp')) pv();
    });
    scope.onLeave(onChange(id => id === cur && $('#wp img') && pv()));
    const lay = () => {
      $('#wall').innerHTML = `<div class="grid">${Object.keys(SCENES)
        .map(
          s => `<button data-w="${cur}|${s}" aria-label="${BIKES[cur].name}, ${SCENES[s]}"><img alt="" width="270" height="480"></button>`,
        )
        .join('')}</div>`;
    };
    lay();
    let near = false;
    job = 1;
    const go = async () => {
      near = true;
      const me = ++job;
      await ready;
      for (const b of $$('[data-w]')) {
        await new Promise(r => setTimeout(r, 30));
        if (!b.isConnected || job !== me) return;
        const [i, s] = b.dataset.w.split('|');
        await bikeReady(i);
        $('img', b).src = url(press(i, s, 324, 576, { name: true }), 0.82);
      }
    };
    const io = new IntersectionObserver(
      e => {
        if (e.some(x => x.isIntersecting)) {
          io.disconnect();
          go();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe($('#wall'));
    scope.onLeave(() => {
      job = 0;
      io.disconnect();
    });
    $('#wall').onclick = e => {
      const b = e.target.closest('[data-w]');
      if (!b) return;
      const [i, s] = b.dataset.w.split('|');
      setBike(i);
      o.sc = s;
      o.f = 'phone';
      press1($('#wc'), 'bike', i);
      press1($('#ws'), 'sc', s);
      press1($('#wf'), 'f', 'phone');
      pv();
      scrollTo({ top: 0, behavior: S.reduce ? 'auto' : 'smooth' });
    };
    $('#wc').onclick = e => {
      const b = e.target.closest('[data-bike]');
      if (b) {
        setBike(b.dataset.bike);
        press1($('#wc'), 'bike', cur);
        pv();
        lay();
        if (near) go();
      }
    };
    $('#ws').onclick = e => {
      const b = e.target.closest('[data-sc]');
      if (b) {
        o.sc = b.dataset.sc;
        press1($('#ws'), 'sc', o.sc);
        pv();
      }
    };
    $('#wf').onclick = e => {
      const b = e.target.closest('[data-f]');
      if (b) {
        o.f = b.dataset.f;
        press1($('#wf'), 'f', o.f);
        pv();
      }
    };
    $('#wn').onchange = e => {
      o.name = e.target.checked;
      pv();
    };
    $('#wd').onclick = async e => {
      const b = e.target;
      b.disabled = true;
      b.textContent = 'Rendering';
      await Promise.all([improve(cur), new Promise(r => setTimeout(r, 40))]); // a saved picture gets the finest model
      const [n, w, h] = FORMATS[o.f],
        mxs = S.R.capabilities.maxTextureSize,
        k = Math.min(1, Math.min(mxs, 4096) / Math.max(w, h));
      const c = press(cur, o.sc, Math.round(w * k), Math.round(h * k), o);
      c.toBlob(async bl => {
        await save(`${cur}-${o.sc}-${o.f}.png`, bl);
        b.disabled = false;
        b.textContent = 'Save wallpaper';
      }, 'image/png');
    };
  },
};
