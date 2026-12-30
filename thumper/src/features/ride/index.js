import * as S from '../../core/stage.js';
import { BIKES } from '../../data/index.js';
import { $, $$, main, nf, press1, say } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { cur, setBike, store } from '../../app/state.js';
import { expose } from '../../app/debug.js';
import { Ride, ROUTES, TIMES } from './scene.js';
import { smooth } from './score.js';
import { CITIES, known } from '../../data/cities.js';
import { createChart, createMini } from './town/chart.js';
import { toWorld } from './town/data.js';
import { quality } from '../../app/graphics.js';
import { NAMES } from '../../core/quality.js';

let RD;
expose('RD', () => RD);

const credit = CITIES.city.credit.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ');
/* the way chosen last time in this city, if it still exists */
const kept = c => {
  const w = store.get(c.key, c.way);
  return known(c, w) ? w : c.way;
};

export default {
  id: 'ride',
  nav: 'Ride',
  mount(scope) {
    const last = store.get('city', 'city'),
      route = CITIES[last] ? last : 'city',
      o = {
        route,
        time: 'dawn',
        wet: false,
        goal: true,
        way: kept(CITIES[route]),
        easy: store.get('ride-easy', false) === true,
      };
    /* the city you ride in, or nothing on the other roads */
    const town = () => CITIES[o.route];
    const pick = (k, list) =>
      Object.entries(list)
        .map(
          ([id, p]) =>
            `<button data-${k}="${id}" aria-pressed="${o.way.split('-')[k === 'from' ? 0 : 1] === id}">${p.name}<small>${p.place}</small></button>`,
        )
        .join('');
    main.innerHTML = `<section class="stage ride" id="rv"><div class="hud" id="hud" hidden><div class="spd"><b id="h-s">0</b><small>km/h</small></div><div class="gear"><span id="h-g"></span><br><span id="h-d"></span></div><p class="nav" id="h-n" hidden></p><canvas class="mini" id="h-m" aria-hidden="true" hidden></canvas><div class="meters"><div>Revs<span id="h-r"></span><u><i id="m-r"></i></u></div><div>Lean<span id="h-l"></span><u><i id="m-l"></i></u></div><div>Grip used<span id="h-t"></span><u><i id="m-t"></i></u></div><div>Front travel<span id="h-f"></span><u><i id="m-f"></i></u></div><div>Rear travel<span id="h-b"></span><u><i id="m-b"></i></u></div></div><div class="acts"><button id="r-cam">Follow view</button><button id="r-gear">Manual gears</button><button id="r-open" hidden>Map</button><button id="r-end">Stop</button></div>
    <div class="pad"><div class="hands"><div class="shift"><button id="p-dn" hidden>Gear down</button><button id="p-up" hidden>Gear up</button></div><div class="steer" id="r-str" role="slider" aria-label="Steer" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" tabindex="0"><i></i><span>Slide to steer</span></div></div><div><button data-p="brk" data-v="1">Brake</button><button class="go" data-p="thr" data-v="1">Throttle</button></div></div>
    <div class="fallen" id="r-fall" role="alertdialog" aria-labelledby="f-h" aria-describedby="f-p" hidden><h2 id="f-h"></h2><p id="f-p"></p><button class="btn lg" id="f-up">Pick it up</button></div></div>
    <div class="atlas" id="r-atlas" role="dialog" aria-label="Map" hidden><canvas id="a-map" tabindex="0" role="img" aria-label="Map. Arrow keys move it, plus and minus zoom"></canvas><p class="hint" id="a-t">Tap a road to choose a place</p><div class="zoom"><button id="a-in" aria-label="Zoom in">+</button><button id="a-out" aria-label="Zoom out">−</button></div><div class="row"><button class="btn" id="a-go" disabled>Take me there</button><button class="btn ghost" id="a-put" disabled>Put me there</button><button class="btn ghost" id="a-no">Back to the ride</button></div></div>
    <div class="setup" id="setup"><div><h1 id="r-h">Ride it</h1><p id="r-sum" class="soft" style="margin-top:8px">Each bike uses its own torque, gearing, weight and suspension travel. Best with headphones.</p></div><div class="opts"><fieldset><legend>Bike</legend>${chips(cur)}</fieldset><fieldset><legend>Road</legend><div class="seg">${Object.entries(
      ROUTES,
    )
      .sort((a, b) => !!b[1].city - !!a[1].city)
      .map(([k, r]) => `<button data-route="${k}" aria-pressed="${k === o.route}" title="${r.note}">${r.name}</button>`)
      .join('')}</div></fieldset><fieldset><legend>Time</legend><div class="seg">${Object.entries(TIMES)
      .map(([k, r]) => `<button data-time="${k}" aria-pressed="${k === o.time}">${r.name}</button>`)
      .join(
        '',
      )}</div></fieldset><fieldset><legend>Weather</legend><div class="seg"><button data-wet="0" aria-pressed="true">Dry</button><button data-wet="1" aria-pressed="false">Monsoon</button></div></fieldset><fieldset id="r-from"><legend>Start</legend><div class="seg">${pick('from', town().from)}</div></fieldset><fieldset id="r-to"><legend>Ride to</legend><div class="seg">${pick('to', town().to)}</div></fieldset><fieldset id="r-goal"><legend>Ride</legend><div class="seg"><button data-goal="1" aria-pressed="true">Chai run, 3 km</button><button data-goal="0" aria-pressed="false">No finish line</button></div></fieldset><fieldset><legend>Riding</legend><div class="seg"><button data-easy="0" aria-pressed="${!o.easy}">Real<small>you do everything</small></button><button data-easy="1" aria-pressed="${o.easy}">Easy<small>steers and slows for bends</small></button></div></fieldset></div><div id="r-map"></div><div id="r-best"></div><div class="row"><button class="btn lg" id="go">Start riding</button><p id="r-keys" class="soft keys" style="font-size:14px;margin-left:8px">Arrows or WASD to ride, E and Q to shift up and down, H horn, C camera, M map, Esc to stop</p><a class="soft" id="r-gfx" href="#graphics" style="font-size:14px">Graphics: ${NAMES[quality.choice]}</a></div></div></section>
  <section class="band"><div class="wrap split"><h2>What to try</h2><ul class="lines"><li><h3>CB350RS</h3><p class="soft">Leave it in fourth and roll on from 40 km/h. It pulls cleanly because peak torque sits at 3,000 rpm.</p></li><li><h3>Meteor 350</h3><p class="soft">Take the broken trail and watch the rear suspension run out at 90 mm. Then ride the highway at dusk, which suits it better.</p></li><li><h3>Scrambler 400 X</h3><p class="soft">Hold a gear past 7,000 rpm, where the power arrives. Then hit a speed breaker at 40 km/h: 150 mm of travel takes most of it.</p></li><li><h3>How to stay on</h3><p class="soft">Brake before the corner, not in it. Lean and braking share the same grip, and the Grip bar shows how much is left. Wet roads have about 60% of it. Stop within reach of the stall: nobody brakes for you.</p></li><li><h3>What is measured and what is not</h3><p class="soft">Power, gearing, weight and travel are published figures. Spring rates and vibration are my own tuning.</p></li>${Object.values(
    CITIES,
  )
    .map(
      c =>
        `<li><h3>How real is ${c.name}</h3><p class="soft">${c.real} What a house looks like, the shop signs, parked cars and trees are made up. Underpasses are drawn at street level. Map data: ${credit}.</p></li>`,
    )
    .join('')}</ul></div></section>`;
    const q = {};
    ['h-s', 'h-g', 'h-r', 'h-l', 'h-t', 'h-f', 'h-b', 'm-r', 'm-l', 'm-t', 'm-f', 'm-b'].forEach(i => (q[i] = $('#' + i)));
    let n = 0;
    const W = (e, v) => (e.style.transform = `scaleX(${Math.max(0, Math.min(1, v / 100))})`);
    const bk = () => o.route + (town() ? '-' + o.way : '') + (o.wet ? '-wet' : ''),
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
    let chart = null,
      mini = null,
      here = null; // the start picked on the map
    const net = () => RD?.town?.net,
      free = () => !!town() && o.way.endsWith('-free'),
      spot = id => {
        const [lon, lat] = town().from[id].at,
          [x, z] = toWorld(lat, lon, net().map);
        return { x, z };
      };
    /* the map in the set-up: the way to the chai, or where a free ride starts */
    const chartIt = () => {
      if (!town() || !net() || RD.town.city !== o.route) return;
      const cv = $('#r-map canvas');
      if (!cv) return;
      chart ??= createChart(cv, net(), {
        onPick(p) {
          if (!free()) return;
          here = { x: p.x, z: p.z };
          set({ here });
          chartIt();
        },
      });
      const [f] = o.way.split('-'),
        from = here || spot(f),
        l = RD.line;
      if (free()) {
        chart.set({ route: null, to: null, from: { ...from, name: here ? 'Start here' : town().from[f].name } });
        if (!here) chart.look([from], 0.22);
      } else {
        const d = RD.dest;
        chart.set({ route: l?.pts, from: { ...from, name: town().from[f].name }, to: d && { ...d.on, name: d.name } });
        if (l) chart.look(l.pts);
      }
      $('#r-map p').innerHTML =
        `${free() ? `Tap the map to start anywhere${here ? '. <button class="link" id="r-back">Use the list instead</button>' : ''}` : `${km()} km, at full scale`}. Map data: ${credit}`;
    };
    const km = () => (((RD?.line?.length || 0) - (RD?.line?.start || 0)) / 1000).toFixed(1);
    const place = () => {
      const city = !!town();
      $('#r-from').hidden = $('#r-to').hidden = !city;
      $('#r-goal').hidden = city;
      chart?.rest();
      chart = mini = null;
      $('#r-map').innerHTML = city
        ? `<canvas tabindex="0" role="img" aria-label="Map of the ride. Arrow keys move it, plus and minus zoom"></canvas><p>Getting the map</p>`
        : '';
      $('#h-m').hidden = $('#r-open').hidden = !city;
      $('#h-n').hidden = true;
      chartIt();
    };
    const hud = {
      say,
      /* where the bike is on the map, and the next turn */
      way(x, z, h, next, name, road, at) {
        if (n % 3) return;
        const cv = $('#h-m');
        if (!cv || cv.hidden) return;
        mini ??= createMini(cv, net());
        mini({ x, z, h }, road, at, RD.dest?.on);
        const e = $('#h-n'),
          w = next
            ? `${next.side < 0 ? 'Left' : 'Right'} ${next.m < 25 ? 'now' : `in ${Math.round(next.m / 10) * 10} m`}${next.name ? `, ${next.name}` : ''}`
            : name || '';
        if (e.textContent !== w) e.textContent = w;
        e.hidden = !w;
        e.classList.toggle('near', !!next && next.m < 90);
        e.classList.toggle('name', !next);
      },
      goal(m, name) {
        const e = $('#h-d'),
          to = !name || /market/.test(name) ? 'chai' : /Dhaba/.test(name) ? 'the dhaba' : name,
          w =
            m < 0
              ? free()
                ? 'Free roam'
                : ''
              : m > 950
                ? `${(m / 1000).toFixed(1)} km to ${to}`
                : `${Math.round(m / 10) * 10} m to ${to}`;
        if (e && e.textContent !== w) e.textContent = w;
      },
      arrived(name) {
        say(
          name === 'your pin'
            ? 'You are there. Ride on, or pick another place on the map'
            : `${name}. Ride on, or pick another place on the map`,
        );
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
      if (!scope.open) return;
      label('Start riding');
      chartIt();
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
      RD.set({ bike: cur, cm: store.get('cm', 172), ...o, here, manual: !o.easy, chase: true });
    };
    /* after a choice that moves you to another part of town */
    const again = async () => {
      if (!town()) return;
      label('');
      await S.painted();
      await S.ready();
      if (!scope.open) return;
      label('Start riding');
      chartIt();
    };
    let far = '';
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
        far = town() ? km() : '';
        RD.set({ chase: false, easy: o.easy });
        gears(!o.easy);
        hud.sync();
        RD.start();
        document.body.classList.add('riding'); // on a phone the ride takes the whole screen
        if (!S.coarse) $('#rv').scrollIntoView({ block: 'end' });
      },
      end = fin => {
        if (!RD?.on) return;
        atlas(false);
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
          `${fin && fin.t ? `${town() ? `${town().from[o.way.split('-')[0]].name} to ${town().to[o.way.split('-')[1]].name}, ${far} km. ` : ''}Smoothness ${fin.sc} of 100${fin.hits ? `, ${fin.hits} close call${fin.hits > 1 ? 's' : ''}` : ', no close calls'}${fin.rec ? '. A new best for this bike' : ''}. ` : `${d} km on the ${BIKES[cur].name}. `}Top speed ${Math.round(s.top)} km/h, furthest lean ${Math.round(s.maxLean * 57.3)}°, suspension bottomed out ${s.bott} time${s.bott === 1 ? '' : 's'}${s.falls ? `, went down ${s.falls === 1 ? 'once' : `${s.falls} times`}` : ''}.`;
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
          if (k === 'route' && town()) {
            /* another city: its own places, and the way you chose there last time */
            store.set('city', o.route);
            o.way = kept(town());
            here = null;
            $('#r-from .seg').innerHTML = pick('from', town().from);
            $('#r-to .seg').innerHTML = pick('to', town().to);
            set({ route: o.route, way: o.way, here });
          } else set({ [k]: o[k] });
        }
      for (const k of ['wet', 'goal', 'easy'])
        if (b.dataset[k]) {
          o[k] = b.dataset[k] === '1';
          press1($('#setup'), k, b.dataset[k]);
          set({ [k]: o[k] });
        }
      if (b.dataset.easy) store.set('ride-easy', o.easy);
      if (b.dataset.from || b.dataset.to || b.id === 'r-back') {
        let [f, t] = o.way.split('-');
        f = b.dataset.from || f;
        t = b.dataset.to || t;
        /* already there: ride somewhere else, or come from somewhere else */
        if (f === t) b.dataset.to ? (f = Object.keys(town().from).find(k => k !== t)) : (t = 'free');
        o.way = `${f}-${t}`;
        if (b.dataset.from || t !== 'free' || b.id) here = null;
        store.set(town().key, o.way);
        press1($('#setup'), 'from', f);
        press1($('#setup'), 'to', t);
        set({ way: o.way, here });
      }
      if (b.dataset.route || b.dataset.from || b.dataset.to || b.id === 'r-back') (place(), again());
      if (b.dataset.route || b.dataset.wet || b.dataset.from || b.dataset.to) bests();
    };
    place();
    bests();
    /* the large map while you ride. The ride waits as long as it is open */
    let big = null,
      goal = null;
    const atlas = open => {
      const e = $('#r-atlas');
      if (e.hidden === !open) return;
      e.hidden = !open;
      S.hold(open);
      RD?.release();
      if (!open) {
        big?.rest();
        big = null;
        return;
      }
      goal = null;
      $('#a-go').disabled = $('#a-put').disabled = true;
      $('#a-t').textContent = 'Tap a road to choose a place';
      big = createChart($('#a-map'), net(), {
        onPick(p) {
          goal = p;
          big.set({ pin: { x: p.x, z: p.z, name: p.road.name || '' } });
          $('#a-t').textContent = p.road.name || 'A road without a name';
          $('#a-go').disabled = $('#a-put').disabled = false;
        },
      });
      const me = { x: RD.road.x, z: RD.road.z, h: RD.road.psi };
      big.set({ me, route: RD.dest ? RD.line.pts : null, to: RD.dest ? { ...RD.dest.on, name: RD.dest.name } : null, pin: null });
      big.look([me], 0.4);
      $('#a-map').focus({ preventScroll: true });
    };
    $('#r-open').onclick = e => {
      if (net()) atlas(true);
      e.target.blur();
    };
    $('#a-no').onclick = () => atlas(false);
    $('#a-in').onclick = () => big?.zoom(1.5);
    $('#a-out').onclick = () => big?.zoom(1 / 1.5);
    $('#a-go').onclick = () => {
      const ok = goal && RD.goTo(goal, goal.road.name || 'your pin');
      atlas(false);
      say(ok ? 'Follow the line on the small map' : 'No road leads there from here');
    };
    $('#a-put').onclick = () => {
      if (!goal) return;
      const p = { x: goal.x, z: goal.z };
      atlas(false);
      RD.land(p);
    };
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
      if (e.key === 'Escape') $('#r-atlas').hidden ? end() : atlas(false);
      if (e.key.toLowerCase() === 'm' && RD?.on && town()) atlas($('#r-atlas').hidden);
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
      atlas(false);
      chart?.rest();
      RD?.stop();
      document.body.classList.remove('riding');
    });
  },
};
