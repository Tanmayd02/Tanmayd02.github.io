/* The garage page: the studio with its controls, the collection strip, the side panel, and what is below. */
import { BIKES } from '../../data/bikes.js';
import { GARAGE } from '../../data/garage.js';
import { ASSEMBLIES, ONLY, partsOf, assemblyOf } from '../../data/assemblies.js';
import * as S from '../../core/stage.js';
import { icon } from '../../ui/icons.js';
import { $, $$, main, press1, say } from '../../ui/dom.js';
import { cur, setBike } from '../../app/state.js';
import { expose } from '../../app/debug.js';
import { thumb } from '../../ui/thumbs.js';
import { detailFailed, paints } from '../../models/bikes.js';
import { toGLB } from '../../models/glb.js';
import { Garage } from './scene.js';
import { STOPS, nearestStop } from './explode.js';
import { createOverlay } from './overlay.js';
import { createStarter } from './starter.js';
import { below } from './below.js';
import { PATH } from '../../data/assemblies.js';
import { numbered, tree, presets, card, figures, paintShop, inside, powerPath, SIGHTS } from './panels.js';

const VIEWS = [
  ['three', 'Three-quarter view'],
  ['right', 'Right side'],
  ['left', 'Left side'],
  ['front', 'Front'],
  ['rear', 'Rear'],
  ['top', 'Top'],
];

let G; // one scene, kept between visits
expose('G', () => G);
expose('toGLB', () => toGLB);

const page = () => {
  const tool = (id, ic, text, more = '') =>
    `<button class="btn ghost" id="${id}" title="${text}" ${more}>${icon(ic)}<span>${text}</span></button>`;
  return `<section class="stage garage" aria-label="Studio"><div class="view" id="view"></div>
<div class="title"><p id="gmaker"></p><h1 id="gname"></h1><dl class="gmeta num" id="gnums"></dl></div>
<div class="deck">
  <div class="dock">
    <div class="take"><input type="range" id="apart" min="0" max="100" value="0" aria-label="Take apart"><div class="stops">${STOPS.map(([v, n]) => `<button data-stop="${v}" aria-pressed="${!v}">${n}</button>`).join('')}</div></div>
    ${tool('t-play', 'play', 'Take apart')}${tool('t-xray', 'scan-eye', 'See inside', 'aria-pressed="false"')}${tool('t-run', 'power', 'Start', 'aria-pressed="false"')}${tool('t-dims', 'ruler', 'Measure', 'aria-pressed="false"')}
    <div class="pop"><button class="btn ghost" id="t-more" aria-expanded="false" aria-controls="more" aria-label="More views and tools">${icon('ellipsis')}</button><div id="more" hidden>${VIEWS.map(([k, n]) => `<button data-look="${k}">${n}</button>`).join('')}<hr><button id="t-grab" aria-pressed="false">Move parts by hand</button><button id="t-bare" aria-pressed="false">Strip bodywork</button><button id="t-table" aria-pressed="true">Turntable</button></div></div>
    <button class="btn ghost" id="t-full" aria-label="Full screen">${icon('maximize')}</button>
    <button class="btn" id="t-back" hidden>${icon('rotate-ccw')}Put back</button>
  </div>
  <div class="rail" id="gchips" aria-label="Collection">${GARAGE.map(i => `<button data-bike="${i}" aria-pressed="false"><img src="${thumb(i)}" alt="" width="132" height="74" loading="lazy"><span>${BIKES[i].name}</span></button>`).join('')}</div>
</div>
<aside class="side" id="parts"><div class="tabs" role="tablist" aria-label="Panel">${[
    ['parts', 'Parts'],
    ['paint', 'Paint'],
    ['figures', 'Figures'],
  ]
    .map(([k, n]) => `<button role="tab" id="t-${k}" data-tab="${k}" aria-controls="pane" aria-selected="false">${n}</button>`)
    .join('')}</div><div class="pane" id="pane" role="tabpanel"></div></aside></section><div id="below"></div>`;
};

export default {
  id: 'garage',
  nav: 'Garage',
  mount(scope) {
    main.innerHTML = page();
    G = G || Garage();
    const pane = $('#pane'),
      stage = $('.garage');
    let N = {},
      open = new Set(['body']),
      query = '',
      view = '',
      pace = 2.2,
      clear = 0.45,
      dims = false,
      release = null, // ends a held paint comparison
      stopNow = 0,
      busyNow = false,
      outNow = false,
      stroke = -1,
      flow = '',
      see = 'path';

    /* ---------- side panel ---------- */
    const drawTree = () => {
      const l = $('#plist'),
        p = $('#ponly');
      if (l) l.innerHTML = tree(G, N, { query, open });
      if (p) p.innerHTML = presets(G);
    };
    /* On a phone the bike stays pinned above an open tool, and while parts are hidden, so you see what you changed.
       `keep` is the button just pressed: it stays under the finger although the page above it got shorter. */
    const pin = keep => {
      const was = keep?.getBoundingClientRect().top;
      stage.classList.toggle('tool', view !== 'parts' || !!G.only || G.hidden.size > 0);
      S.fit(); // the camera has to know the new size before it is told where to go
      if (keep && innerWidth <= 1000) {
        const now = keep.getBoundingClientRect().top;
        scrollBy(0, now - Math.max(was, 56 + $('#view').clientHeight + 16));
      }
    };
    const show = (what, id) => {
      release?.();
      release = null;
      view = what;
      pane.onclick = null;
      const tab = { parts: 'parts', card: 'parts', inside: 'parts' }[what] || what;
      $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
      pin();
      if (what !== 'parts' && innerWidth <= 1000) scrollTo(0, 0);
      pane.scrollTop = 0;
      if (what === 'parts') {
        pane.innerHTML = `<div class="find"><input class="field" id="find" type="search" placeholder="Find a part" aria-label="Find a part" value=""></div><div class="pills" id="ponly" role="group" aria-label="Show only"></div><ul class="tree" id="plist"></ul>`;
        $('#find').value = query;
        $('#find').oninput = e => {
          query = e.target.value;
          drawTree();
        };
        drawTree();
        pane.onclick = onTree;
      } else if (what === 'card') {
        pane.innerHTML = card(G, id, cur, N);
        pane.onclick = e => {
          const a = e.target.closest('[data-act]')?.dataset.act;
          if (a === 'solo') only([id], id);
          if (a === 'hide') {
            G.hide([id]);
            show('parts');
          }
        };
        $('#pback').onclick = () => pick(null);
      } else if (what === 'paint') release = paintShop(pane, G, cur, scope);
      else if (what === 'figures')
        pane.innerHTML = figures(cur) + `<button class="btn ghost" id="fdims">${icon('ruler')}Show on the bike</button>`;
      else if (what === 'inside') {
        stroke = -1;
        pane.innerHTML = inside(G, pace, clear, cur, see);
        flow = '';
        $('#lever').onclick = e => {
          const v = e.currentTarget.getAttribute('aria-pressed') !== 'true';
          e.currentTarget.setAttribute('aria-pressed', v);
          e.currentTarget.textContent = v ? 'Let the clutch out' : 'Pull the clutch';
          G.bike.drive.pull(v);
        };
        pane.onclick = e => {
          const s = e.target.closest('[data-see]');
          if (s) {
            sight(s.dataset.see);
            press1(pane, 'see', see);
          }
          const g = e.target.closest('[data-gear]');
          if (g) {
            G.bike.drive.select(+g.dataset.gear);
            $$('[data-gear]', pane).forEach(x => x.setAttribute('aria-pressed', x === g));
          }
          const b = e.target.closest('[data-glass]');
          if (!b) return;
          const on = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', on);
          G.xray($$('[data-glass][aria-pressed=true]', pane).map(x => x.dataset.glass));
        };
        $('#clr').oninput = e => G.clearness((clear = e.target.value / 100));
        $('#pace').oninput = e => {
          pace = (e.target.value / 100) * 9;
          if (!starter.on) G.run(pace);
        };
        $('#pback').onclick = () => show('parts');
      }
      if ($('#fdims')) $('#fdims').onclick = () => measure(true);
    };

    /* ---------- choosing parts ---------- */
    const only = (ids, name) => {
      G.onlyName = ids ? name : null;
      measure(false, true);
      G.isolate(ids);
      if (view === 'parts') drawTree();
    };
    /* in glass mode: fly to a part of the drivetrain, and show only what carries the power unless the whole engine is wanted */
    const sight = k => {
      const [, , from, off, dir, dist] = SIGHTS.find(s => s[0] === k),
        V = G.camera.position.constructor,
        B = G.bike,
        c = from === 'axle' ? [-B.geo.wb / 2, B.geo.Rr, 0] : B.drive.centres[from],
        side = B.geo.chain > 0 ? -1 : 1; // the Triumphs have chain and clutch the other way round
      see = k;
      G.path = k !== 'engine';
      G.isolate(G.path ? PATH.flatMap(p => p.parts) : null, false);
      G.fly(
        new V(c[0] + off[0], c[1] + off[1], (from === 'clutch' ? c[2] : 0) + off[2] * side),
        new V(dir[0], dir[1], dir[2] * side).normalize(),
        dist * (S.phone() ? 1.25 : 1),
      );
    };
    const pick = id => {
      if (G.busy) return;
      if (!id) {
        if (G.sel) G.select(null);
        if (view === 'card') show('parts');
        return;
      }
      if (assemblyOf[id]) open.add(assemblyOf[id].id);
      measure(false, true);
      G.select(id);
      show('card', id);
    };
    const onTree = e => {
      press(e);
      if (view === 'parts') pin(pane.contains(document.activeElement) ? document.activeElement : null);
    };
    const press = e => {
      const at = s => e.target.closest(s)?.dataset;
      let d;
      if ((d = at('[data-part]'))) pick(d.part);
      else if ((d = at('[data-fold]'))) {
        if (!open.delete(d.fold)) open.add(d.fold);
        drawTree();
        $(`[data-fold=${d.fold}]`)?.focus();
      } else if ((d = at('[data-eye]'))) {
        const ids = d.eye.split(' ');
        G.hide(ids, !ids.every(p => G.hidden.has(p)));
        drawTree();
        $(`[data-eye="${d.eye}"]`)?.focus();
      } else if ((d = at('[data-solo]'))) {
        const a = ASSEMBLIES.find(x => x.id === d.solo),
          again = G.onlyName === a.name;
        open.add(a.id);
        only(again ? null : partsOf(a), a.name);
        $(`[data-solo=${d.solo}]`)?.focus();
      } else if ((d = at('[data-only]'))) {
        const [name, ids] = ONLY.find(o => o[0] === d.only);
        only(G.onlyName === name ? null : ids, name);
        $(`[data-only="${name}"]`)?.focus();
      }
    };

    /* ---------- drawing over the bike ---------- */
    const over = createOverlay($('#view'), {
      onPart: pick,
      onAssembly: id => {
        const a = ASSEMBLIES.find(x => x.id === id);
        open.add(id);
        show('parts');
        only(partsOf(a), a.name);
      },
    });
    const measure = (v, quiet) => {
      if (dims === v) return;
      dims = v;
      $('#t-dims').setAttribute('aria-pressed', v);
      if (v) {
        G.select(null, false);
        G.showAll();
        G.onlyName = null;
        G.explode(0);
        if (view === 'card') show('parts');
        G.look('right', S.phone() ? 1.45 : 1.16);
      } else if (!quiet) G.look('three');
    };

    G.on = {
      picked: pick,
      changed() {
        N = numbered(G.bike.parts);
        if (view === 'parts') drawTree();
      },
      frame() {
        if (!G.bike) return;
        over.draw(G, N, { dims });
        /* controls follow the bike, whoever moved it */
        const a = $('#apart'),
          t = Math.round(G.amount * 100);
        if (document.activeElement !== a || G.playing) a.value = t;
        a.style.setProperty('--v', a.value + '%');
        const near = nearestStop(G.exploded);
        if (stopNow !== near) {
          stopNow = near;
          press1(stage, 'stop', near);
        }
        /* on a phone the name steps back when parts fill the picture */
        const busy = G.exploded > 0.02 || view === 'inside';
        if (busyNow !== busy) stage.classList.toggle('busy', (busyNow = busy));
        const out = G.exploded > 0.5;
        if (outNow !== out) {
          outNow = out;
          $('#t-play span').textContent = $('#t-play').title = out ? 'Put together' : 'Take apart';
        }
        $('#t-back').hidden = !(G.exploded > 0.01 || G.sel || G.moved || G.only || G.hidden.size);
        if (view === 'inside') {
          const d = G.bike.drive,
            now = `${d.gear}${d.clutch > 0.5}`;
          if (flow !== now) {
            flow = now;
            $('#flow').innerHTML = powerPath(G, cur);
          }
          const k = Math.floor(G.bike.live.stroke * 2) % 4;
          if (k !== stroke) {
            stroke = k;
            $$('.four li', pane).forEach((e, i) => e.classList.toggle('on', i === k));
          }
        }
      },
    };

    /* ---------- engine ---------- */
    const starter = createStarter({
      turn: v => G.run(v),
      changed(on) {
        if (!on) G.run(G.glass ? pace : 0);
        const b = $('#t-run');
        if (!b) return;
        b.setAttribute('aria-pressed', on);
        $('span', b).textContent = on ? 'Stop' : 'Start';
      },
    });
    $('#t-run').onclick = () => {
      if (G.busy) return;
      starter.toggle(cur);
      if (starter.on) say('Real-speed sound, slowed-down parts');
    };

    /* ---------- one bike or another ---------- */
    const colour = id => paints[id]?.color || BIKES[id].mark;
    const name = id => {
      const { spec: s, name: n, maker } = BIKES[id];
      $('#gmaker').textContent = maker;
      $('#gname').textContent = n;
      $('#gnums').innerHTML = [
        [Math.round(s.cc), 'cc'],
        [Math.round(s.kw * 13.5962) / 10, 'PS'],
        [s.nm, 'Nm'],
        [s.kg, 'kg'],
      ]
        .map(([v, u]) => `<div><dt>${u}</dt><dd>${v}</dd></div>`)
        .join('');
      press1($('#gchips'), 'bike', id);
      const r = $('#gchips'),
        c = $(`[data-bike=${id}]`, r);
      r.scrollTo({ left: c.offsetLeft - r.offsetLeft - (r.clientWidth - c.clientWidth) / 2, behavior: S.reduce ? 'auto' : 'smooth' });
    };
    const arrived = () => {
      N = numbered(G.bike.parts);
      G.onlyName = null;
      below(cur, G);
      show(['paint', 'figures'].includes(view) ? view : 'parts');
      if (detailFailed(cur)) say(`The detailed ${BIKES[cur].name} did not load, so this is the simpler one. Reload to try again`);
    };
    const calm = () => {
      release?.();
      starter.stop();
      measure(false, true);
      for (const t of ['grab', 'xray', 'bare']) $('#t-' + t).setAttribute('aria-pressed', false);
      G.mode('turn');
    };
    const choose = id => {
      if (id === cur && !G.busy) return;
      calm();
      setBike(id);
      name(id);
      if (innerWidth <= 1000) scrollTo({ top: 0, behavior: S.reduce ? 'auto' : 'smooth' });
      G.swap(id, colour(id), arrived);
      G.look('three');
    };
    $('#gchips').onclick = e => {
      const b = e.target.closest('[data-bike]');
      if (b) choose(b.dataset.bike);
    };

    /* ---------- controls ---------- */
    const settle = () => !G.sel && !G.only && (dims ? G.look('right', S.phone() ? 1.45 : 1.16) : G.look('three'));
    const apart = (v, how = 'explode') => {
      if (G.busy) return;
      if (v) measure(false, true);
      G[how](v);
      settle();
    };
    $('#apart').oninput = e => {
      if (G.busy) return;
      measure(false, true);
      G.explode(e.target.value / 100);
    };
    $('#apart').onchange = settle;
    $('.stops').onclick = e => {
      const b = e.target.closest('[data-stop]');
      if (b) apart(+b.dataset.stop);
    };
    $('#t-play').onclick = () => apart(G.exploded > 0.5 ? 0 : 1, 'play');
    const tog = (id, f) =>
      ($('#' + id).onclick = e => {
        if (G.busy) return;
        const b = e.currentTarget,
          v = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', v);
        f(v);
      });
    tog('t-grab', v => {
      G.mode(v ? 'pull' : 'turn');
      if (v) say('Drag a part to move it, drag empty floor to turn the bike');
    });
    tog('t-bare', v => {
      G.bare(v);
      if (view === 'parts') drawTree();
    });
    tog('t-table', v => (G.turntable = v));
    tog('t-xray', v => {
      measure(false, true);
      G.xray(v);
      stage.classList.toggle('glass', v);
      G.bike.drive.pull(false);
      G.bike.drive.select(v ? 1 : 0, true);
      if (!starter.on) G.run(v ? pace : 0);
      show(v ? 'inside' : 'parts');
      if (v) {
        G.clearness(clear);
        sight('path');
      } else {
        G.isolate(null, false);
        G.path = false;
        G.look('three');
      }
    });
    $('#t-dims').onclick = () => !G.busy && measure(!dims);
    const more = v => {
      $('#more').hidden = !v;
      $('#t-more').setAttribute('aria-expanded', v);
    };
    $('#t-more').onclick = () => more($('#more').hidden);
    scope.listen(window, 'click', e => !e.target.closest('.pop') && more(false));
    scope.listen(window, 'keydown', e => {
      if (e.key !== 'Escape') return;
      if (!$('#more').hidden) {
        more(false);
        $('#t-more').focus();
      } else if (stage.classList.contains('full') && !document.fullscreenElement) full(false);
    });
    $$('[data-look]').forEach(
      b =>
        (b.onclick = () => {
          pick(null);
          G.look(b.dataset.look);
          more(false);
        }),
    );
    $('#t-back').onclick = () => {
      G.home();
      G.explode(0);
      G.showAll();
      G.onlyName = null;
      G.select(null, false);
      $('#t-bare').setAttribute('aria-pressed', false);
      if ($('#t-xray').getAttribute('aria-pressed') === 'true') $('#t-xray').click();
      else show('parts');
      G.look('three');
    };
    $$('[data-tab]').forEach(
      b =>
        (b.onclick = () => {
          if (G.busy) return;
          if ($('#t-xray').getAttribute('aria-pressed') === 'true') $('#t-xray').click();
          if (b.dataset.tab !== 'parts' && G.sel) G.select(null);
          show(b.dataset.tab);
        }),
    );
    $('.tabs').onkeydown = e => {
      const l = $$('[data-tab]'),
        i = l.indexOf(document.activeElement) + { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (i >= 0) l[i % l.length].focus();
    };

    /* full screen: the real thing where the browser allows it, otherwise the page itself steps aside */
    const full = v => {
      stage.classList.toggle('full', v);
      document.documentElement.classList.toggle('locked', v);
      G.clean = v;
      $('#t-full').innerHTML = icon(v ? 'minimize' : 'maximize');
      $('#t-full').setAttribute('aria-label', v ? 'Leave full screen' : 'Full screen');
      S.fit();
      settle();
    };
    $('#t-full').onclick = async () => {
      if (stage.classList.contains('full')) {
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        full(false);
        return;
      }
      full(true);
      await stage.requestFullscreen?.().catch(() => {});
    };
    scope.listen(document, 'fullscreenchange', () => !document.fullscreenElement && stage.classList.contains('full') && full(false));

    /* ---------- open ---------- */
    name(cur);
    pane.innerHTML = `<p class="soft">Bringing out the ${BIKES[cur].name}</p>`;
    G.load(cur, colour(cur), arrived);
    S.show(G, $('#view'));
    G.look('three');
    scope.onLeave(
      () => release?.(),
      starter.stop,
      () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        document.documentElement.classList.remove('locked');
        G.clean = false;
        G.on = {};
        G.clearCustom();
        over.remove();
      },
    );
  },
};
