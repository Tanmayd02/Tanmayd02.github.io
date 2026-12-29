import * as S from '../../core/stage.js';
import { BIKES } from '../../data/index.js';
import { $, $$, main, nf, press1, say } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { cur, setBike, store } from '../../app/state.js';
import { expose } from '../../app/debug.js';
import { Ride, ROUTES, TIMES } from './scene.js';
import { smooth } from './score.js';
import { FROM, PATHS, TO } from '../../data/gurgaon.js';
import { credit, kmOf, mapSVG, wayOf } from './map.js';
import { quality } from '../../app/graphics.js';
import { NAMES } from '../../core/quality.js';

let RD;
expose('RD', () => RD);

export default {
  id: 'ride',
  nav: 'Ride',
  mount(scope) {
    const saved = store.get('way', 's32-s31'),
      o = {
        route: 'city',
        time: 'dawn',
        wet: false,
        goal: true,
        way: PATHS[saved] ? saved : 's32-s31',
        easy: store.get('ride-easy', false) === true,
      };
    const pick = (k, list) =>
      Object.entries(list)
        .map(
          ([id, p]) =>
            `<button data-${k}="${id}" aria-pressed="${o.way.split('-')[k === 'from' ? 0 : 1] === id}">${p.name}<small>${p.place}</small></button>`,
        )
        .join('');
    main.innerHTML = `<section class="stage ride" id="rv"><div class="hud" id="hud" hidden><div class="spd"><b id="h-s">0</b><small>km/h</small></div><div class="gear"><span id="h-g"></span><br><span id="h-d"></span></div><p class="nav" id="h-n" hidden></p><div class="mini" id="h-m" hidden></div><div class="meters"><div>Revs<span id="h-r"></span><u><i id="m-r"></i></u></div><div>Lean<span id="h-l"></span><u><i id="m-l"></i></u></div><div>Grip used<span id="h-t"></span><u><i id="m-t"></i></u></div><div>Front travel<span id="h-f"></span><u><i id="m-f"></i></u></div><div>Rear travel<span id="h-b"></span><u><i id="m-b"></i></u></div></div><div class="acts"><button id="r-cam">Follow view</button><button id="r-gear">Manual gears</button><button id="r-end">Stop</button></div>
    <div class="pad"><div class="hands"><div class="shift"><button id="p-dn" hidden>Gear down</button><button id="p-up" hidden>Gear up</button></div><div class="steer" id="r-str" role="slider" aria-label="Steer" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" tabindex="0"><i></i><span>Slide to steer</span></div></div><div><button data-p="brk" data-v="1">Brake</button><button class="go" data-p="thr" data-v="1">Throttle</button></div></div>
    <div class="fallen" id="r-fall" role="alertdialog" aria-labelledby="f-h" aria-describedby="f-p" hidden><h2 id="f-h"></h2><p id="f-p"></p><button class="btn lg" id="f-up">Pick it up</button></div></div>
    <div class="setup" id="setup"><div><h1 id="r-h">Ride it</h1><p id="r-sum" class="soft" style="margin-top:8px">Each bike uses its own torque, gearing, weight and suspension travel. Best with headphones.</p></div><div class="opts"><fieldset><legend>Bike</legend>${chips(cur)}</fieldset><fieldset><legend>Road</legend><div class="seg">${Object.entries(
      ROUTES,
    )
      .sort((a, b) => !!b[1].city - !!a[1].city)
      .map(([k, r]) => `<button data-route="${k}" aria-pressed="${k === o.route}" title="${r.note}">${r.name}</button>`)
      .join('')}</div></fieldset><fieldset><legend>Time</legend><div class="seg">${Object.entries(TIMES)
      .map(([k, r]) => `<button data-time="${k}" aria-pressed="${k === o.time}">${r.name}</button>`)
      .join(
        '',
      )}</div></fieldset><fieldset><legend>Weather</legend><div class="seg"><button data-wet="0" aria-pressed="true">Dry</button><button data-wet="1" aria-pressed="false">Monsoon</button></div></fieldset><fieldset id="r-from"><legend>Start</legend><div class="seg">${pick('from', FROM)}</div></fieldset><fieldset id="r-to"><legend>Chai at</legend><div class="seg">${pick('to', TO)}</div></fieldset><fieldset id="r-goal"><legend>Ride</legend><div class="seg"><button data-goal="1" aria-pressed="true">Chai run, 3 km</button><button data-goal="0" aria-pressed="false">No finish line</button></div></fieldset><fieldset><legend>Riding</legend><div class="seg"><button data-easy="0" aria-pressed="${!o.easy}">Real<small>you do everything</small></button><button data-easy="1" aria-pressed="${o.easy}">Easy<small>steers and slows for bends</small></button></div></fieldset></div><div id="r-map"></div><div id="r-best"></div><div class="row"><button class="btn lg" id="go">Start riding</button><p id="r-keys" class="soft keys" style="font-size:14px;margin-left:8px">Arrows or WASD to ride, E and Q to shift up and down, H horn, C camera, Esc to stop</p><a class="soft" id="r-gfx" href="#graphics" style="font-size:14px">Graphics: ${NAMES[quality.choice]}</a></div></div></section>
  <section class="band"><div class="wrap split"><h2>What to try</h2><ul class="lines"><li><h3>CB350RS</h3><p class="soft">Leave it in fourth and roll on from 40 km/h. It pulls cleanly because peak torque sits at 3,000 rpm.</p></li><li><h3>Meteor 350</h3><p class="soft">Take the broken trail and watch the rear suspension run out at 90 mm. Then ride the highway at dusk, which suits it better.</p></li><li><h3>Scrambler 400 X</h3><p class="soft">Hold a gear past 7,000 rpm, where the power arrives. Then hit a speed breaker at 40 km/h: 150 mm of travel takes most of it.</p></li><li><h3>How to stay on</h3><p class="soft">Brake before the corner, not in it. Lean and braking share the same grip, and the Grip bar shows how much is left. Wet roads have about 60% of it. Stop within reach of the stall: nobody brakes for you.</p></li><li><h3>What is measured and what is not</h3><p class="soft">Power, gearing, weight and travel are published figures. Spring rates and vibration are my own tuning.</p></li><li><h3>How real is Gurgaon</h3><p class="soft">The shape and length of every road come from OpenStreetMap, at full size. The buildings, shops and traffic are made up. Google's 3D maps do not cover India, and its pictures may not be copied. U-turns round a divider are left out, so the dhaba is on your side of the road.</p></li></ul></div></section>`;
    const q = {};
    ['h-s', 'h-g', 'h-r', 'h-l', 'h-t', 'h-f', 'h-b', 'm-r', 'm-l', 'm-t', 'm-f', 'm-b'].forEach(i => (q[i] = $('#' + i)));
    let n = 0;
    const W = (e, v) => (e.style.transform = `scaleX(${Math.max(0, Math.min(1, v / 100))})`);
    const bk = () => o.route + (o.route === 'city' ? '-' + o.way : '') + (o.wet ? '-wet' : ''),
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
    /* the map and the choices that only make sense in the city */
    const place = () => {
      const city = o.route === 'city';
      $('#r-from').hidden = $('#r-to').hidden = !city;
      $('#r-goal').hidden = city;
      $('#r-map').innerHTML = city ? `${mapSVG(o.way)}<p>${kmOf(o.way)} km, at full scale. ${credit}</p>` : '';
      $('#h-m').hidden = !city;
      $('#h-m').innerHTML = city ? mapSVG(o.way, true) : '';
      me = $('#h-m [data-me]');
      $('#h-n').hidden = true;
    };
    let me = null;
    const hud = {
      say,
      /* where the bike is on the map, and the next turn */
      way(x, z, h, next, name) {
        if (n % 3 || !me) return;
        me.setAttribute('transform', `translate(${x.toFixed(0)} ${z.toFixed(0)}) rotate(${((h * 180) / Math.PI).toFixed(0)})`);
        const e = $('#h-n'),
          w = next?.back
            ? 'Wrong way, turn round'
            : next
              ? `${next.side < 0 ? 'Left' : 'Right'} ${next.m < 25 ? 'now' : `in ${Math.round(next.m / 10) * 10} m`}${next.name ? `, ${next.name}` : ''}`
              : name || '';
        if (e.textContent !== w) e.textContent = w;
        e.hidden = !w;
        e.classList.toggle('near', !!next && (next.back || next.m < 90));
      },
      goal(m) {
        const e = $('#h-d');
        const to = o.route === 'city' && o.way.endsWith('dhaba') ? 'the dhaba' : 'chai',
          w = m < 0 ? '' : m > 950 ? `${(m / 1000).toFixed(1)} km to ${to}` : `${Math.round(m / 10) * 10} m to ${to}`;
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
          (RD.manual && g && rpm > sp.pRpm * 1.02 && g < sp.gears
            ? ', shift up'
            : RD.manual && g > 1 && rpm < sp.tRpm * 0.42
              ? ', shift down'
              : '') +
          (s.t100 ? `, 0 to 100 in ${s.t100.toFixed(1)} s` : s.t60 ? `, 0 to 60 in ${s.t60.toFixed(1)} s` : '');
        q['h-r'].textContent = nf(Math.round(rpm / 50) * 50);
        W(q['m-r'], (rpm / sp.red) * 100);
        q['m-r'].parentNode.className = rpm > sp.red * 0.94 ? 'hot' : '';
        q['h-l'].textContent = Math.round(Math.abs(s.lean) * 57.3) + '°';
        W(q['m-l'], ((Math.abs(s.lean) * 57.3) / 48) * 100);
        q['m-l'].parentNode.className = Math.abs(s.lean) > 0.68 ? 'hot' : '';
        q['h-t'].textContent = Math.round(Math.min(1, s.grip) * 100) + '%';
        W(q['m-t'], Math.min(1, s.grip) * 100);
        q['m-t'].parentNode.className = s.grip > 0.88 ? 'hot' : '';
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
      /* the moment it goes wrong: clear the screen, so you can see it */
      crash() {
        $('#hud').classList.add('falling');
      },
      down(d) {
        const list = l => l.join(', '),
          hit = d.why === 'hit' && d.what;
        $('#f-h').textContent = hit ? `You hit ${d.what}` : d.why === 'lean' ? 'You leaned too far' : 'The tyres let go';
        $('#f-p').textContent =
          `Down at ${Math.round(d.kmh)} km/h.` +
          (d.broken.length ? ` Broken: ${list(d.broken)}.` : '') +
          (d.scratched.length ? ` Scratched: ${list(d.scratched)}.` : '') +
          (hit
            ? ''
            : d.why === 'lean'
              ? ' Hard parts touched the road and lifted the wheels.'
              : ' Too much braking or lean for the grip there was.');
        $('#r-fall').hidden = false;
        $('#f-up').focus({ preventScroll: true });
      },
      up() {
        $('#r-fall').hidden = true;
        $('#hud').classList.remove('falling');
        RD.pick();
      },
      sync() {
        const b = $('#r-cam');
        if (b) b.textContent = RD.chase ? 'Rider view' : 'Follow view';
      },
    };
    /* The choices are on screen at once and work. The road is built after that, and Start waits for it */
    const go$ = $('#go'),
      set = v => RD && RD.hud === hud && RD.set(v),
      label = t => {
        go$.disabled = !t;
        go$.textContent = t || 'Getting the road ready';
      };
    label('');
    (async () => {
      await S.painted();
      if (!scope.open) return;
      build();
      await S.painted();
      if (!scope.open) return;
      if (!S.show(RD, $('#rv'))) return label('Start riding');
      await S.ready();
      if (scope.open) label('Start riding');
    })();
    const build = () => {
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
      RD.set({ bike: cur, cm: store.get('cm', 172), ...o, manual: !o.easy, chase: true });
    };
    const gears = own => {
        RD.set({ manual: own });
        $('#r-gear').textContent = own ? 'Auto gears' : 'Manual gears';
        $('#p-up').hidden = $('#p-dn').hidden = !own;
      },
      go = () => {
        $('#toast').className = '';
        $('#setup').hidden = true;
        $('#setup').style.display = 'none';
        $('#hud').hidden = false;
        $('#r-fall').hidden = true;
        $('#hud').classList.remove('falling');
        RD.reset();
        RD.set({ chase: false, easy: o.easy });
        gears(!o.easy);
        hud.sync();
        RD.start();
        document.body.classList.add('riding'); // on a phone the ride takes the whole screen
        if (!S.coarse) $('#rv').scrollIntoView({ block: 'end' });
      },
      end = fin => {
        if (!RD?.on) return;
        const s = RD.st,
          d = (RD.m.dist / 1000).toFixed(1);
        RD.stop();
        document.body.classList.remove('riding');
        RD.set({ chase: true });
        $('#hud').hidden = true;
        $('#setup').style.display = '';
        $('#setup').hidden = false;
        $('#r-h').textContent = fin && fin.t ? `Chai in ${clock(fin.t)}` : 'Ride it';
        $('#r-sum').textContent =
          `${fin && fin.t ? `${o.route === 'city' ? `${FROM[o.way.split('-')[0]].name} to ${TO[o.way.split('-')[1]].name}, ${kmOf(o.way)} km. ` : ''}Smoothness ${fin.sc} of 100${fin.hits ? `, ${fin.hits} close call${fin.hits > 1 ? 's' : ''}` : ', no close calls'}${fin.rec ? '. A new best for this bike' : ''}. ` : `${d} km on the ${BIKES[cur].name}. `}Top speed ${Math.round(s.top)} km/h, furthest lean ${Math.round(s.maxLean * 57.3)}°, suspension bottomed out ${s.bott} time${s.bott === 1 ? '' : 's'}${s.falls ? `, went down ${s.falls === 1 ? 'once' : `${s.falls} times`}` : ''}.`;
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
      gears(!RD.manual);
      e.target.blur();
    };
    $('#p-up').onclick = () => RD.gear(1);
    $('#p-dn').onclick = () => RD.gear(-1);
    $('#f-up').onclick = () => hud.up();
    $('#setup').onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.bike) {
        setBike(b.dataset.bike);
        press1($('#setup'), 'bike', cur);
        set({ bike: cur });
      }
      for (const k of ['route', 'time'])
        if (b.dataset[k]) {
          o[k] = b.dataset[k];
          press1($('#setup'), k, o[k]);
          set({ [k]: o[k] });
        }
      for (const k of ['wet', 'goal', 'easy'])
        if (b.dataset[k]) {
          o[k] = b.dataset[k] === '1';
          press1($('#setup'), k, b.dataset[k]);
          set({ [k]: o[k] });
        }
      if (b.dataset.easy) store.set('ride-easy', o.easy);
      if (b.dataset.from || b.dataset.to) {
        const [f, t] = o.way.split('-');
        o.way = wayOf(b.dataset.from || f, b.dataset.to || t);
        store.set('way', o.way);
        for (const k of ['from', 'to']) if (b.dataset[k]) press1($('#setup'), k, b.dataset[k]);
        set({ way: o.way });
      }
      if (b.dataset.route || b.dataset.from || b.dataset.to) place();
      if (b.dataset.route || b.dataset.wet || b.dataset.from || b.dataset.to) bests();
    };
    place();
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
    let drop;
    /* a finger on the pad: how far from the middle is how hard you push the bar */
    {
      const e = $('#r-str'),
        knob = $('i', e),
        to = v => {
          RD.inp.str = v;
          knob.style.transform = `translateX(${v * 100}%)`;
          e.setAttribute('aria-valuenow', Math.round(v * 100));
        };
      let from = null;
      e.onpointerdown = ev => {
        ev.preventDefault();
        try {
          e.setPointerCapture(ev.pointerId);
        } catch {}
        from = ev.clientX;
        e.classList.add('on');
      };
      e.onpointermove = ev => from !== null && to(Math.max(-1, Math.min(1, (ev.clientX - from) / (e.clientWidth * 0.42))));
      drop =
        e.onpointerup =
        e.onpointercancel =
        e.onlostpointercapture =
          () => {
            from = null;
            e.classList.remove('on');
            to(0);
          };
      e.oncontextmenu = ev => ev.preventDefault();
    }
    const k = e => {
      if (e.key === 'Escape') end();
    };
    scope.listen(window, 'keydown', k);
    /* A call, a swipe to another app or a turned phone takes the finger away without telling the button */
    const letGo = () => {
      RD?.release();
      $$('.pad .on').forEach(b => b.classList.remove('on'));
      drop();
    };
    for (const [t, n] of [
      [window, 'blur'],
      [window, 'pagehide'],
      [window, 'orientationchange'],
      [document, 'visibilitychange'],
    ])
      scope.listen(t, n, letGo);
    scope.onLeave(() => {
      RD?.stop();
      document.body.classList.remove('riding');
    });
  },
};
