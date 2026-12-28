import * as A from '../../audio/engine.js';
import { BIKES, GARAGE, QUIZ, PERSONAS } from '../../data/index.js';
import { ALL } from '../../data/catalogue.js';
import { $, $$, main, esc } from '../../ui/dom.js';
import { side } from '../../ui/pieces.js';
import { setBike, store } from '../../app/state.js';

export default {
  id: 'match',
  nav: 'Match',
  mount(scope) {
    const T = Object.keys(BIKES.cb350rs.traits);
    let i = -1,
      got = [],
      cm = store.get('cm', 172),
      snd = null;
    const stop = () => {
      snd && snd.stop();
      snd = null;
    };
    const tally = g => {
        const me = {};
        T.forEach(k => (me[k] = 0));
        g.forEach(x => {
          for (const k in x) me[k] += x[k];
        });
        return me;
      },
      near = me => {
        const mx = Math.max(1, ...Object.values(me));
        return ALL.map(b => ({
          b,
          d: Math.sqrt(T.reduce((s, k) => s + (0.35 + me[k] / mx) * ((b.traits[k] - (me[k] / mx) * 10) / 10) ** 2, 0)),
        })).sort((a, b) => a.d - b.d);
      };
    /* the shortlist thins out as you answer */
    const field = () => {
      const n = near(tally(got.slice(0, i))),
        keep = Math.max(4, Math.round(27 - i * 3)),
        pos = new Map(n.map((x, k) => [x.b.id, k]));
      return `<div><p class="soft num">${i ? `${keep} bikes still likely` : '27 bikes to start with'}</p><ul class="field27" style="margin-top:12px">${ALL.map(
        b => {
          const p = pos.get(b.id);
          return `<li class="${i && p === 0 ? 'lead' : ''}" style="opacity:${!i || p < keep ? 1 : 0.22}">${esc(b.name)}</li>`;
        },
      ).join('')}</ul></div>`;
    };
    const ask = () => {
      const Q = QUIZ[i];
      main.innerHTML = `<section class="quiz"><div><p class="soft num" style="margin-bottom:12px">Question ${i + 1} of ${QUIZ.length}</p><h1>${Q.q.replace(/\.$/, '')}</h1><div class="ans">${Q.a.map((a, k) => `<button data-k="${k}"><span>${'ABCD'[k]}</span>${a[0]}</button>`).join('')}</div>${i ? '<button class="back" id="prev" style="margin-top:16px">Previous question</button>' : ''}</div>${field()}</section>`;
      $$('[data-k]').forEach(
        b =>
          (b.onclick = () => {
            got[i] = Q.a[b.dataset.k][1];
            i++;
            i < QUIZ.length ? ask() : fin();
          }),
      );
      if ($('#prev'))
        $('#prev').onclick = () => {
          i--;
          got.length = i;
          ask();
        };
      scrollTo(0, 0);
    };
    const fin = () => {
      const me = {};
      T.forEach(k => (me[k] = 0));
      got.forEach(g => {
        for (const k in g) me[k] += g[k];
      });
      const mx = Math.max(...Object.values(me)),
        v = T.map(k => (me[k] / mx) * 10);
      const score = b => {
        let s = 0,
          w = 0;
        T.forEach((k, n) => {
          const wt = 0.35 + v[n] / 10;
          s += wt * Math.pow((b.traits[k] - v[n]) / 10, 2);
          w += wt;
        });
        let r = 1 - Math.sqrt(s / w);
        const gap = b.seat * 1.03 - cm * 4.7 - 0;
        if (gap > 40) r -= 0.05;
        return r;
      };
      const R = ALL.map(b => ({ b, s: score(b) })).sort((a, b) => b.s - a.s),
        top = R[0],
        lo = R[R.length - 1].s,
        pc = s => Math.round(52 + (46 * (s - lo)) / (top.s - lo || 1)),
        ord = [...T].sort((a, b) => me[b] - me[a]),
        P = PERSONAS.map(p => ({ p, s: (me[p[0]] || 0) + (me[p[1]] || 0) + (ord[0] === p[0] || ord[0] === p[1] ? 2 : 0) })).sort(
          (a, b) => b.s - a.s,
        )[0].p,
        mine = R.filter(x => x.b.main);
      const word = {
        calm: 'calm',
        speed: 'speed',
        dirt: 'dirt',
        tour: 'distance',
        city: 'city riding',
        style: 'style',
        power: 'power',
        herit: 'heritage',
        tech: 'technology',
      };
      const info = b => (b.main ? BIKES[b.id].verdict : b.verdict);
      const tall = top.b.seat * 1.03 - cm * 4.7 > 40;
      const pic = GARAGE.includes(top.b.id) ? side(top.b.id, 420, 233) : '';
      main.innerHTML = `<section class="quiz" style="align-items:start;padding-block:64px"><div><p class="soft">${P[2]}</p><h1 style="margin-top:4px">${esc(top.b.name)}</h1>${pic ? `<img src="${pic}" alt="${top.b.name} from the side" width="420" height="233" style="max-width:100%;height:auto;margin:16px 0 0 -16px">` : ''}<p class="lede">${P[3]}</p><p style="margin-top:16px">${info(top.b)}${/\.$/.test(info(top.b)) ? '' : '.'} You leaned towards ${word[ord[0]]}, ${word[ord[1]]} and ${word[ord[2]]}.${tall ? ` The seat is ${top.b.seat} mm, which is a stretch at ${cm} cm.` : ''}</p><div class="row" style="margin-top:24px"><button class="btn" id="hear">Hear it</button>${GARAGE.includes(top.b.id) ? `<button class="btn ghost" id="see">See it in the garage</button>` : ''}<button class="btn ghost" id="again">Start again</button></div><div class="slide" style="max-width:460px;margin-top:24px"><label for="qcm">Your height, <output id="qcmo" class="num">${cm}</output> cm</label><input type="range" id="qcm" min="148" max="200" value="${cm}"></div></div>
      <div><h3>Close behind</h3><ul class="rank num" style="margin-top:12px">${R.slice(1, 5)
        .map(
          x =>
            `<li><span>${pc(x.s)}</span><span>${esc(x.b.name)}<small>${x.b.cls}</small></span><button data-h="${x.b.id}">Hear</button></li>`,
        )
        .join(
          '',
        )}</ul><h3 style="margin-top:40px">The main three</h3><ul class="rank num" style="margin-top:12px">${mine.map(x => `<li><span>${pc(x.s)}</span><span>${x.b.name}<small>${BIKES[x.b.id].cls}</small></span><button data-h="${x.b.id}">Hear</button></li>`).join('')}</ul><p class="src">Match score, highest possible 98. A game, so take a test ride before you decide.</p></div></section>`;
      const hear = (b, el) => {
        if (snd) {
          const same = snd.id === b.id;
          stop();
          $$('[data-h],#hear').forEach(q => (q.textContent = q.id ? 'Hear it' : 'Hear'));
          if (same) return;
        }
        snd = A.engine(b.eng);
        snd.id = b.id;
        el.textContent = 'Stop';
        const me = snd,
          t0 = performance.now();
        let r = b.eng.idle;
        const f = t => {
          if (snd !== me) return;
          const q = (t - t0) / 1000;
          if (q > 9) {
            stop();
            el.textContent = el.id ? 'Hear it' : 'Hear';
            return;
          }
          const th = q < 1.4 ? 0 : q < 3.2 ? 0.8 : q < 4.6 ? 0 : q < 7 ? 1 : 0;
          r += (b.eng.idle + th * (b.eng.red - b.eng.idle) * 0.95 - r) * 0.045;
          me.set(r, th);
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      };
      $('#hear').onclick = e => hear(top.b, e.target);
      $$('[data-h]').forEach(
        b =>
          (b.onclick = () =>
            hear(
              ALL.find(x => x.id === b.dataset.h),
              b,
            )),
      );
      if ($('#see'))
        $('#see').onclick = () => {
          setBike(top.b.id);
          location.hash = 'garage';
        };
      $('#again').onclick = () => {
        stop();
        i = 0;
        got = [];
        ask();
      };
      $('#qcm').oninput = e => {
        cm = +e.target.value;
        $('#qcmo').textContent = cm;
        store.set('cm', cm);
      };
      $('#qcm').onchange = () => {
        stop();
        fin();
      };
    };
    main.innerHTML = `<section class="quiz"><div><h1>Which bike suits you</h1><p class="lede">Eight questions about how you ride, matched against ${ALL.length} bikes from a 97 cc commuter to a V4</p><div style="margin-top:32px"><button class="btn lg" id="qgo">Start</button></div></div><div><ul class="field27">${ALL.map(b => `<li class="soft">${esc(b.name)}</li>`).join('')}</ul></div></section>`;
    $('#qgo').onclick = () => {
      i = 0;
      ask();
    };
    scope.onLeave(stop);
  },
};
