import * as S from '../../core/stage.js';
import { BIKES, GARAGE } from '../../data/index.js';
import { icon } from '../../ui/icons.js';
import { $, $$, main, press1 } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { cur, setBike, store } from '../../app/state.js';
import { expose } from '../../app/debug.js';
import { GEO } from '../../models/procedural/geometry.js';
import { Sit } from './scene.js';

let ST;
expose('ST', () => ST);

export default {
  id: 'sit',
  nav: 'Sit',
  mount(scope) {
    const cm0 = store.get('cm', 172);
    main.innerHTML = `<section class="stage sit" id="sv"><div class="ang"><h1 id="sh"></h1><p id="sverd" class="soft" style="margin-top:8px"></p><dl id="sdl"></dl></div></section>
  <section class="sitctl"><div id="schips">${chips(cur)}</div><div class="slide"><label for="cm">Your height, <output id="cmo" class="num"></output></label><input type="range" id="cm" min="148" max="200" value="${cm0}"></div><div class="row" style="justify-content:space-between"><div class="seg"><button data-foot="0" aria-pressed="true">Feet on pegs</button><button data-foot="1" aria-pressed="false">Left foot down</button><button data-foot="2" aria-pressed="false">Both feet down</button></div><button class="btn ghost" id="eyes" aria-pressed="false">${icon('scan-eye')}Rider's view</button></div></section>
  <section class="band"><div class="wrap"><h2>All eight at your height</h2><div class="scroll"><table class="stack"><thead><tr><th>Bike</th><th>Feet at a stop</th><th>Knee bend</th><th>Lean of your back</th><th>What that means</th></tr></thead><tbody id="stab"></tbody></table></div><p class="src">Worked out from seat height, tyre width and average body proportions. Your inseam, boots and suspension sag change it by a few centimetres, so use this to choose what to test-ride, not to choose what to buy.</p></div></section>`;
    let cm = cm0;
    ST = ST || Sit(() => {});
    const reach = g =>
      g < -0.045
        ? ['Both feet flat', 'Easy at every stop']
        : g < 0.0
          ? ['Balls of both feet, or one flat', 'Comfortable once moving']
          : g < 0.05
            ? ['Toes, or slide across for one foot', 'Fine with practice']
            : ['Tiptoe on one side', 'Hard on a slope or gravel'];
    const upd = () => {
      ST.set({ cm });
      const o = ST.measure(GEO[cur], cm),
        r = reach(o.gap);
      ST.refit();
      $('#cmo').textContent = `${cm} cm (${Math.floor(cm / 30.48)} ft ${Math.round((cm / 2.54) % 12) % 12} in)`;
      $('#sh').textContent = BIKES[cur].name;
      $('#sverd').textContent = `At ${cm} cm: ${r[0].toLowerCase()}. ${r[1]}.`;
      $('#sdl').innerHTML = [
        ['Knee bend', o.knee],
        ['Hip', o.hip],
        ['Elbow', o.elbow],
        ['Back lean', o.lean],
      ]
        .map(([a, v]) => `<dt>${a}</dt><dd>${Math.round(v)}°</dd>`)
        .join('');
      $('#stab').innerHTML = GARAGE.map(i => {
        const q = ST.measure(GEO[i], cm),
          t = reach(q.gap);
        return `<tr><th>${BIKES[i].name}</th><td>${t[0]}</td><td>${Math.round(q.knee)}°</td><td>${Math.round(q.lean)}° forward</td><td>${t[1]}. ${q.knee < 78 ? 'Knees will want a stretch after an hour.' : q.knee > 104 ? 'Legs stretched out, cruiser style.' : 'Knees at an easy angle.'}</td></tr>`;
      }).join('');
      ST.refit();
    };
    ST.set({ bike: cur, eyes: false, foot: 0 });
    S.show(ST, $('#sv'));
    upd();
    $('#cm').oninput = e => {
      cm = +e.target.value;
      store.set('cm', cm);
      upd();
    };
    $('#schips').onclick = e => {
      const b = e.target.closest('[data-bike]');
      if (!b) return;
      setBike(b.dataset.bike);
      press1($('#schips'), 'bike', cur);
      ST.set({ bike: cur });
      upd();
    };
    $$('[data-foot]').forEach(
      b =>
        (b.onclick = () => {
          press1(main, 'foot', b.dataset.foot);
          ST.set({ foot: +b.dataset.foot });
        }),
    );
    $('#eyes').onclick = e => {
      const v = e.target.getAttribute('aria-pressed') !== 'true';
      e.target.setAttribute('aria-pressed', v);
      ST.set({ eyes: v });
      $('.ang').style.display = v ? 'none' : '';
    };
  },
};
