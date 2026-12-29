import * as S from '../../core/stage.js';
import * as A from '../../audio/engine.js';
import { HISTORY, REITWAGEN } from '../../data/index.js';
import { $, $$, main, press1 } from '../../ui/dom.js';
import { shot, side } from '../../ui/pieces.js';
import { expose } from '../../app/debug.js';
import { First } from './scene.js';

let FI;
expose('FI', () => FI);

export default {
  id: 'history',
  nav: 'History',
  mount(scope) {
    let n = 1,
      f = '';
    const K = [
      ['', 'Everything'],
      ['tech', 'Turning points'],
      ['india', 'India'],
      ['maker', 'Makers'],
    ];
    /* pictures are real parts from the garage bikes, standing in for the idea each year introduced */
    const PIC = {
      1935: ['cb350rs', ['forks', 'gaiters', 'triple-clamp'], [0.7, 0.1, 1], 'A telescopic fork'],
      1969: ['cb350rs', ['front-disc', 'front-caliper', 'front-wheel'], [0.55, 0.12, 1], 'A front disc brake'],
      1932: [
        'meteor350',
        ['crankshaft', 'piston', 'conrod', 'cylinder', 'cylinder-head', 'head-cover', 'valves', 'camshaft'],
        [0.6, 0.25, 1],
        'A long-stroke single',
      ],
      1988: ['scrambler400x', ['front-disc', 'front-caliper'], [-0.6, 0.12, -1], 'Disc and caliper'],
      2020: ['meteor350', null, 0, 'Meteor 350'],
      2023: ['scrambler400x', null, 0, 'Scrambler 400 X'],
    };
    main.innerHTML = `<div class="firstwrap"><section class="stage first" id="fv"></section><section class="fcopy"><h1>The first motorcycle</h1><div><p class="soft num" id="fs"></p><h2 id="fh" style="margin-top:4px"></h2></div><p id="fp" class="soft"></p><div class="row" style="margin-top:8px"><button class="btn" id="fn">Next step</button><button class="btn ghost" id="fb">Back</button></div></section></div><section class="band"><div class="wrap"><h2>What changed after 1885</h2><div class="seg" id="hf">${K.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === f}">${t}</button>`).join('')}</div><ul class="tl" id="tl" style="margin-top:16px"></ul><p class="src">Pictures show parts from the bikes in the garage, not the originals. Engine and first-ride details: <a href="https://en.wikipedia.org/wiki/Daimler_Reitwagen" target="_blank" rel="noopener">Wikipedia, Daimler Reitwagen</a> and <a href="https://www.guinnessworldrecords.com/world-records/first-motorcycle" target="_blank" rel="noopener">Guinness World Records</a>. Steam-powered two-wheelers came earlier, from the 1860s, so some people date the first motorcycle to them.</p></div></section>`;
    const im = {};
    /* pictures of single parts are drawn one at a time once the page is up, each in its own moment */
    const draw = async () => {
      await S.ready();
      for (const y in PIC) {
        const [b, p, d] = PIC[y];
        await S.painted();
        if (!scope.open || !S.init()) return;
        im[y] = p ? shot(b, p, 240, 180, d) : side(b, 240, 133);
        for (const e of $$(`[data-pic="${y}"]`)) e.src = im[y];
      }
    };
    FI = FI || First();
    const upd = () => {
      FI.set(n);
      FI.run(false);
      $('#fh').textContent = REITWAGEN[n - 1][0];
      $('#fp').textContent = REITWAGEN[n - 1][1];
      $('#fs').textContent = `Step ${n} of 6`;
      $('#fb').disabled = n === 1;
      $('#fn').textContent = n === 6 ? 'Start the engine' : 'Next step';
    };
    S.show(FI, $('#fv'));
    upd();
    let snd = null;
    const stop = () => {
      snd && snd.stop();
      snd = null;
    };
    $('#fn').onclick = () => {
      if (n < 6) {
        n++;
        upd();
      } else if (snd) {
        stop();
        FI.run(false);
        $('#fn').textContent = 'Start the engine';
      } else {
        snd = A.engine({ fire: [0], cc: 264, idle: 420, red: 900, tone: 74, rasp: 0.35 });
        snd.set(600, 0.5, 0.9);
        FI.run(true);
        $('#fn').textContent = 'Stop the engine';
      }
    };
    $('#fb').onclick = () => {
      stop();
      n--;
      upd();
    };
    const tl = () =>
      ($('#tl').innerHTML = HISTORY.filter(
        h => h[0] > 1885 && (!f || h[3] === f || (f === 'maker' && (h[3] === 'sport' || h[3] === 'birth'))),
      )
        .map(
          ([y, t, d]) =>
            `<li><b>${y}</b><div><h3>${t}</h3><p>${d}</p></div>${PIC[y] ? `<img data-pic="${y}" ${im[y] ? `src="${im[y]}"` : ''} alt="${PIC[y][3]}" width="240" height="${PIC[y][1] ? 180 : 133}">` : ''}</li>`,
        )
        .join(''));
    tl();
    draw();
    $('#hf').onclick = e => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      f = b.dataset.k;
      press1($('#hf'), 'k', f);
      tl();
    };
    scope.onLeave(stop);
  },
};
