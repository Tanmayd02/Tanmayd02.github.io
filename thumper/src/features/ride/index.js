import * as S from '../../core/stage.js';
import { BIKES } from '../../data/index.js';
import { $, $$, main, nf, press1, say } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { cur, setBike, store } from '../../app/state.js';
import { expose } from '../../app/debug.js';
import { Ride, ROUTES, TIMES } from './scene.js';
import { smooth } from './score.js';

let RD;
expose('RD', () => RD);

export default {
  id: 'ride',
  nav: 'Ride',
  mount(scope) {
    const o = { route: 'ghat', time: 'dawn', wet: false, goal: true };
    main.innerHTML = `<section class="stage ride" id="rv"><div class="hud" id="hud" hidden><div class="spd"><b id="h-s">0</b><small>km/h</small></div><div class="gear"><span id="h-g"></span><br><span id="h-d"></span></div><div class="meters"><div>Revs<span id="h-r"></span><u><i id="m-r"></i></u></div><div>Lean<span id="h-l"></span><u><i id="m-l"></i></u></div><div>Front travel<span id="h-f"></span><u><i id="m-f"></i></u></div><div>Rear travel<span id="h-b"></span><u><i id="m-b"></i></u></div></div><div class="acts"><button id="r-cam">Follow view</button><button id="r-gear">Manual gears</button><button id="r-end">Stop</button></div>
    <div class="pad"><div><button data-p="str" data-v="-1">Left</button><button data-p="str" data-v="1">Right</button></div><div><button id="p-dn" hidden>Gear down</button><button id="p-up" hidden>Gear up</button><button data-p="brk" data-v="1">Brake</button><button class="go" data-p="thr" data-v="1">Throttle</button></div></div></div>
    <div class="setup" id="setup"><div><h1 id="r-h">Ride it</h1><p id="r-sum" class="soft" style="margin-top:8px">Each bike uses its own torque, gearing, weight and suspension travel. Best with headphones.</p></div><div class="opts"><fieldset><legend>Bike</legend>${chips(cur)}</fieldset><fieldset><legend>Road</legend><div class="seg">${Object.entries(
      ROUTES,
    )
      .map(([k, r]) => `<button data-route="${k}" aria-pressed="${k === o.route}" title="${r.note}">${r.name}</button>`)
      .join('')}</div></fieldset><fieldset><legend>Time</legend><div class="seg">${Object.entries(TIMES)
      .map(([k, r]) => `<button data-time="${k}" aria-pressed="${k === o.time}">${r.name}</button>`)
      .join(
        '',
      )}</div></fieldset><fieldset><legend>Weather</legend><div class="seg"><button data-wet="0" aria-pressed="true">Dry</button><button data-wet="1" aria-pressed="false">Monsoon</button></div></fieldset><fieldset><legend>Ride</legend><div class="seg"><button data-goal="1" aria-pressed="true">Chai run, 3 km</button><button data-goal="0" aria-pressed="false">No finish line</button></div></fieldset></div><div id="r-best"></div><div class="row"><button class="btn lg" id="go">Start riding</button><p id="r-keys" class="soft keys" style="font-size:14px;margin-left:8px">Arrows or WASD to ride, E and Q for gears, H horn, C camera, Esc to stop</p></div></div></section>
  <section class="band"><div class="wrap split"><h2>What to try</h2><ul class="lines"><li><h3>CB350RS</h3><p class="soft">Leave it in fourth and roll on from 40 km/h. It pulls cleanly because peak torque sits at 3,000 rpm.</p></li><li><h3>Meteor 350</h3><p class="soft">Take the broken trail and watch the rear suspension run out at 90 mm. Then ride the highway at dusk, which suits it better.</p></li><li><h3>Scrambler 400 X</h3><p class="soft">Hold a gear past 6,000 rpm, where the power arrives. Then hit a speed breaker at 40 km/h: 150 mm of travel takes most of it.</p></li><li><h3>What is measured and what is not</h3><p class="soft">Power, gearing, weight and travel are published figures, except Triumph's gear ratios, which are estimated. Spring rates and vibration are my own tuning.</p></li></ul></div></section>`;
    const q = {};
    ['h-s', 'h-g', 'h-r', 'h-l', 'h-f', 'h-b', 'm-r', 'm-l', 'm-f', 'm-b'].forEach(i => (q[i] = $('#' + i)));
    let n = 0;
    const W = (e, v) => (e.style.transform = `scaleX(${Math.max(0, Math.min(1, v / 100))})`);
    const bk = () => o.route + (o.wet ? '-wet' : ''),
      clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
      bests = () => {
        const b = store.get('best-' + bk(), {}),
          l = Object.entries(b)
            .filter(([i]) => BIKES[i])
            .sort((a, c) => a[1].t - c[1].t);
        $('#r-best').innerHTML = l.length
          ? `<p class="soft num" style="font-size:14px">Best on this road: ${l
              .slice(0, 4)
              .map(([i, v]) => `${BIKES[i].name} ${clock(v.t)} (smooth ${v.s})`)
              .join(', ')}</p>`
          : '';
      };
    const hud = {
      say,
      goal(m) {
        const e = $('#h-d');
        const w = m < 0 ? '' : m > 950 ? `${(m / 1000).toFixed(1)} km to chai` : `${Math.round(m / 10) * 10} m to chai`;
        if (e && e.textContent !== w) e.textContent = w;
      },
      finish(s) {
        const k = 'best-' + bk(),
          b = store.get(k, {}),
          sc = smooth(s),
          was = b[cur];
        const rec = !was || s.time < was.t;
        if (rec) {
          b[cur] = { t: Math.round(s.time * 10) / 10, s: sc };
          store.set(k, b);
        }
        setTimeout(() => end({ t: s.time, sc, rec: rec && was, hits: s.hits }), 1400);
      },
      tick(v, rpm, g, s, sp) {
        if (++n % 3 || !q['h-s'].isConnected) return;
        q['h-s'].textContent = Math.round(v);
        q['h-g'].textContent =
          (g ? 'Gear ' + g : 'Neutral') +
          (s.t100 ? `, 0 to 100 in ${s.t100.toFixed(1)} s` : s.t60 ? `, 0 to 60 in ${s.t60.toFixed(1)} s` : '');
        q['h-r'].textContent = nf(Math.round(rpm / 50) * 50);
        W(q['m-r'], (rpm / sp.red) * 100);
        q['m-r'].parentNode.className = rpm > sp.red * 0.94 ? 'hot' : '';
        q['h-l'].textContent = Math.round(Math.abs(s.lean) * 57.3) + '°';
        W(q['m-l'], ((Math.abs(s.lean) * 57.3) / 45) * 100);
        [
          ['f', 0, sp.travelF],
          ['b', 1, sp.travelR],
        ].forEach(([k, i, t]) => {
          const u = (s.f[i] + (t / 1000) * 0.32) * 1000;
          q['h-' + k].textContent = `${Math.max(0, Math.round(u))} of ${t} mm`;
          const p = (u / t) * 100;
          W(q['m-' + k], p);
          q['m-' + k].parentNode.className = p > 94 ? 'hot' : '';
        });
      },
      sync() {
        const b = $('#r-cam');
        if (b) b.textContent = RD.chase ? 'Rider view' : 'Follow view';
      },
    };
    RD =
      RD ||
      Ride(
        new Proxy(
          {},
          {
            get:
              (_, k) =>
              (...a) =>
                RD.hud && RD.hud[k] && RD.hud[k](...a),
          },
        ),
      );
    RD.hud = hud;
    RD.set({ bike: cur, cm: store.get('cm', 172), ...o, chase: true });
    if (!S.show(RD, $('#rv'))) return;
    const go = () => {
        $('#toast').className = '';
        $('#setup').hidden = true;
        $('#setup').style.display = 'none';
        $('#hud').hidden = false;
        RD.reset();
        RD.set({ chase: false });
        hud.sync();
        RD.start();
        $('#rv').scrollIntoView({ block: 'end' });
      },
      end = fin => {
        if (!RD.on) return;
        const s = RD.st,
          d = (RD.m.dist / 1000).toFixed(1);
        RD.stop();
        RD.set({ chase: true });
        $('#hud').hidden = true;
        $('#setup').style.display = '';
        $('#setup').hidden = false;
        $('#r-h').textContent = fin && fin.t ? `Chai in ${clock(fin.t)}` : 'Ride it';
        $('#r-sum').textContent =
          `${fin && fin.t ? `Smoothness ${fin.sc} of 100${fin.hits ? `, ${fin.hits} close call${fin.hits > 1 ? 's' : ''}` : ', no close calls'}${fin.rec ? '. A new best for this bike' : ''}. ` : `${d} km on the ${BIKES[cur].name}. `}Top speed ${Math.round(s.top)} km/h, furthest lean ${Math.round(s.maxLean * 57.3)}°, suspension bottomed out ${s.bott} time${s.bott === 1 ? '' : 's'}.`;
        bests();
        $('#go').textContent = 'Ride again';
      };
    $('#go').onclick = go;
    $('#r-end').onclick = () => end();
    $('#r-cam').onclick = () => {
      RD.set({ chase: !RD.chase });
      hud.sync();
    };
    $('#r-gear').onclick = e => {
      RD.set({ manual: !RD.manual });
      e.target.textContent = RD.manual ? 'Auto gears' : 'Manual gears';
      $('#p-up').hidden = $('#p-dn').hidden = !RD.manual;
    };
    $('#p-up').onclick = () => RD.gear(1);
    $('#p-dn').onclick = () => RD.gear(-1);
    RD.set({ manual: false });
    $('#setup').onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.bike) {
        setBike(b.dataset.bike);
        press1($('#setup'), 'bike', cur);
        RD.set({ bike: cur });
      }
      for (const k of ['route', 'time'])
        if (b.dataset[k]) {
          o[k] = b.dataset[k];
          press1($('#setup'), k, o[k]);
          RD.set({ [k]: o[k] });
        }
      for (const k of ['wet', 'goal'])
        if (b.dataset[k]) {
          o[k] = b.dataset[k] === '1';
          press1($('#setup'), k, b.dataset[k]);
          RD.set({ [k]: o[k] });
        }
      if (b.dataset.route || b.dataset.wet) bests();
    };
    bests();
    $$('[data-p]').forEach(b => {
      const s = v => {
        b.classList.toggle('on', !!v);
        RD.inp[b.dataset.p] = v ? +b.dataset.v : 0;
      };
      b.onpointerdown = e => {
        e.preventDefault();
        try {
          b.setPointerCapture(e.pointerId);
        } catch {}
        s(1);
      };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => s(0);
      b.oncontextmenu = e => e.preventDefault();
    });
    const k = e => {
      if (e.key === 'Escape') end();
    };
    scope.listen(window, 'keydown', k);
    scope.onLeave(() => RD.stop());
  },
};
