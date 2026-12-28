/* Blueprint: the engines and drivetrains as technical drawings, to scale and moving. */
import * as S from '../../core/stage.js';
import { BIKES, GARAGE } from '../../data/index.js';
import { DRIVE, chainOf } from '../../data/drivetrain.js';
import { GEO } from '../../models/procedural/geometry.js';
import { cur, setBike } from '../../app/state.js';
import { inClaude, save } from '../../core/host.js';
import { zip } from '../../core/zip.js';
import { $, $$, links, main, nf, press1 } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { icon } from '../../ui/icons.js';
import { ENGINES, worked } from './facts.js';
import { drawEngine, PHASES } from './engine.js';
import { drawPower } from './power.js';
import { drawClutch, drawGears, drawWheel } from './sheets.js';

const TW = Math.PI * 2;
const familyOf = id => ENGINES.find(e => DRIVE[e.bike].family === DRIVE[id].family) || ENGINES[0];
const APART = {
  cb350rs: 'The Honda engine in its sportiest frame: pegs set back, a fat 150 rear tyre and a 17 inch rear wheel',
  hness: 'Same engine and gearbox as the CB350RS. Sits you upright, with pegs further forward and a slimmer 130 rear tyre on 18 inches',
  meteor350: 'The J-series engine in a cruiser. Pegs forward, the lowest seat of the eight, the longest Enfield wheelbase here',
  classic350: 'Same engine and gears as the Meteor. Upright, taller seat, 19 and 18 inch wheels, narrow 120 rear tyre',
  bullet350: 'The Classic’s engine and frame with one long bench seat and fewer extras',
  hunter350: 'The J-series engine in the shortest frame, on 17 inch wheels. The quickest-steering Enfield here',
  scrambler400x:
    'The Triumph engine on long suspension with a 19 inch front wheel. One tooth fewer on the front sprocket than the Speed, so it pulls harder and tops out sooner',
  speed400: 'The same Triumph engine, lower and shorter, on 17 inch wheels with taller gearing',
};
const tyreOf = s => {
  const [, w, ratio, rim] = s.match(/(\d+)\/(\d+)\D+(\d+)/).map(Number);
  return { w, ratio, rim };
};
const ROWS = [
  ['Engine', id => DRIVE[id].family],
  ['Bore × stroke', (id, s) => `${s.bore} × ${s.stroke} mm`],
  ['Valves', (id, s) => s.valves],
  ['Cooling', (id, s) => s.cool],
  ['Strongest pull', (id, s) => `${s.nm} Nm at ${nf(s.tRpm)}`],
  ['Most power', (id, s) => `${(s.kw * 1.35962).toFixed(1)} PS at ${nf(s.pRpm)}`],
  ['Gears', (id, s) => s.gears],
  ['Final drive', id => `${BIKES[id].ratios.final.toFixed(2)} : 1`],
  [
    'Engine speed at 80 km/h, top gear',
    (id, s) =>
      `${nf(Math.round(((80 / 3.6 / (TW * GEO[id].Rr)) * 60 * BIKES[id].ratios.primary * BIKES[id].ratios.final * BIKES[id].ratios.g[s.gears - 1]) / 10) * 10)} rpm`,
  ],
  ['Front tyre', (id, s) => s.tf],
  ['Rear tyre', (id, s) => s.tr],
  ['Wheelbase', (id, s) => `${nf(s.wb)} mm`],
  ['Rake', (id, s) => `${s.rake}°`],
  ['Seat', (id, s) => `${s.seat} mm`],
  ['Weight', (id, s) => `${s.kg} kg`],
  ['Rear suspension', (id, s) => (/mono/i.test(s.sr) ? 'One shock' : 'Two shocks')],
];
const HOW = { published: 'printed by the maker', derived: 'worked out from the printed ratio', drawn: 'not printed, drawn to look right' };

const engineCard = e => {
  const { spec: s, was } = BIKES[e.bike],
    w = worked(s),
    d = drawEngine(e.bike, s, { ...e.draw, label: e.name, was });
  e.live = d;
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<article class="eng" data-eng="${e.bike}"><header><h3>${e.name}</h3><p>${e.kind}</p></header>${d.svg}
  <p class="now" data-phase>Power</p>
  <dl class="num">${[
    row('Stroke ÷ bore', w.shape.toFixed(2)),
    row('Swept volume', `${w.swept.toFixed(1)} cc`),
    row('Squeezed to', `1/${s.cr}`),
    row('Best pull', `${s.nm} Nm at ${nf(s.tRpm)} rpm`),
    row('Most power', `${w.ps.toFixed(1)} PS at ${nf(s.pRpm)} rpm`),
    row('Piston speed there', `${w.piston.toFixed(1)} m/s`),
    row('Average push on the piston', `${w.bmep.toFixed(1)} bar`),
  ].join('')}</dl><p class="soft">${e.say}</p></article>`;
};

export default {
  id: 'blueprint',
  nav: 'Blueprint',
  mount(scope) {
    const clutch = drawClutch();
    main.innerHTML = `<section class="band bp"><div class="wrap"><h1>Three engines, eight bikes</h1><p class="lede">Every drawing uses the maker’s own figures. The engines share one scale, so what looks taller is taller.</p>
    <div class="bpctl"><button class="btn" id="b-run" aria-pressed="true">${icon('power')}<span>Stop</span></button><div class="slide"><label for="b-pace">Speed</label><input type="range" id="b-pace" min="5" max="100" value="38"></div></div>
    <div class="sheet engines" id="b-eng">${ENGINES.map(engineCard).join('')}</div>
    <p class="cap">Cut along the bike, seen from its right side. Millimetres. Rod length and castings are drawn, not measured. Balance shafts are left out.</p>
    <div class="two bpnote"><div><h3>What a long stroke does</h3><p class="soft">The crank throws the piston further, so each piston has to travel faster to rev. Honda’s piston averages 16.6 metres a second at 5,500 rpm. The Triumph’s short stroke lets it reach 8,500 rpm at about the same piston speed. More pushes each second is where its extra power comes from.</p></div><div><h3>What it does not do</h3><p class="soft">A long stroke alone does not make more pull. All three are about 349 cc and pull with 27 to 32 Nm. The long-stroke engines have small valves and gentle cams that fill the cylinder best when it turns slowly, so the pull arrives early.</p></div></div>
    </div></section>
    <section class="band bp"><div class="wrap"><h2>From the piston to the road</h2><p class="lede">Pick a bike and a gear. The bright line is the power, and every number changes with it.</p>
    <div id="b-chips">${chips(cur)}</div>
    <div class="bpctl"><div class="gearbar" id="b-gears" role="group" aria-label="Gear"></div><button class="btn ghost" id="b-cl" aria-pressed="false">Pull the clutch</button><div class="slide"><label for="b-rpm">Engine at <output id="b-rpmo" class="num"></output></label><input type="range" id="b-rpm" step="100"></div></div>
    <div class="sheet scroll" id="b-pow" tabindex="0" role="region" aria-label="Power path drawing"></div>
    <p class="cap" id="b-powcap"></p>
    <ol class="stages num" id="b-stages" aria-live="polite"></ol></div></section>
    <section class="band bp"><div class="wrap split"><div><h2>How the clutch lets go</h2><p class="lede">Two sets of plates, stacked in turn. One set can only turn with the engine, the other only with the gearbox. Springs squeeze them together until they move as one.</p><p class="soft">Pull the lever and the push rod lifts the end plate. The gaps are a fraction of a millimetre in real life. Here they are drawn wide so you can see them.</p><button class="btn ghost" id="b-cl2" aria-pressed="false">Pull the clutch</button><p class="soft">All three makers print “wet, multi-plate” but not how many plates, so the count is only a picture. The Hondas, the Triumphs and the 2025 Meteor also have slopes cut into the hub. They squeeze the plates harder when you pull away and slip a little when you shift down too fast. That is the assist and slipper part.</p></div><div class="sheet scroll" id="b-clu" tabindex="0" role="region" aria-label="Clutch drawing">${clutch.svg}</div></div></section>
    <section class="band bp"><div class="wrap split"><div><h2>Where it meets the road</h2><p class="lede" id="b-whl"></p></div><div><div class="sheet scroll" id="b-whe" tabindex="0" role="region" aria-label="Rear wheel drawing"></div><div id="b-whn"></div></div></div></section>
    <section class="band bp"><div class="wrap"><h2>What each gear is for</h2><p class="lede">Each line is a gear. A steep line pulls hard and runs out early. A flat one goes far with the engine turning slowly.</p>
    <div class="bpctl"><label class="against">Compare with <select id="b-vs"></select></label></div><div class="sheet scroll" id="b-chart" tabindex="0" role="region" aria-label="Gearing chart"></div><p class="cap" id="b-chartcap"></p></div></section>
    <section class="band bp"><div class="wrap"><h2>What makes each one different</h2><p class="lede">Bikes that share an engine differ in frame, wheels and gearing. Anything that is not the same as the <span id="b-dname"></span> is bright.</p>
    <div class="scroll" tabindex="0" role="region" aria-label="Differences"><table class="diff" id="b-diff"></table></div></div></section>
    <section class="band bp"><div class="wrap split"><div><h2>Where the numbers come from</h2></div><div><ul class="lines" id="b-src"></ul><button class="btn ghost" id="b-json">${icon('download')}<span>Download the data (JSON)</span></button></div></div></section>`;

    /* ---------- moving parts ---------- */
    const runs = Object.fromEntries(ENGINES.map(e => [e.bike, e.live.bind($(`[data-eng=${e.bike}]`))])),
      setClutch = clutch.bind($('#b-clu'));
    const st = { crank: 0, input: 0, output: 0, gear: 1, from: 1, k: 1, clutch: 0, lever: 0, pulled: false };
    let bike = cur,
      power,
      pace = 0.45,
      going = !S.reduce,
      th = 0.5,
      rpm = 3000,
      wi = 0,
      wo = 0,
      last = '';
    const seen = new Set();
    const value = () => chainOf(BIKES[bike].ratios, st.clutch > 0.5 || st.k < 0.7 ? 0 : st.gear, rpm, BIKES[bike].spec.nm, GEO[bike].Rr);
    const paint = () => {
      ENGINES.forEach(e => {
        const phase = PHASES[runs[e.bike](th)],
          p = $(`[data-eng=${e.bike}] [data-phase]`);
        if (p.textContent !== phase) p.textContent = phase;
      });
      if (!power) return;
      const v = value();
      power(st, v);
      setClutch(st.clutch);
      const key = [bike, rpm, st.gear, st.clutch > 0.5, st.k < 0.7].join();
      if (key !== last) {
        last = key;
        stages(v);
      }
    };
    const stages = v => {
      const r = BIKES[bike].ratios,
        open = st.clutch > 0.5,
        n = st.k < 0.7 ? 0 : st.gear,
        li = (a, b) => `<li><b>${a}</b><span>${b}</span></li>`;
      $('#b-stages').innerHTML =
        n && !open
          ? li('The engine turns', `${nf(rpm)} rpm`) +
            li('First step down', `÷ ${r.primary.toFixed(3)}`) +
            li(`Gear ${n}`, `÷ ${r.g[n - 1].toFixed(3)}`) +
            li('Chain', `÷ ${r.final.toFixed(3)}`) +
            li('The wheel turns', `${nf(Math.round(v.wheel.rpm))} rpm`) +
            li('Road speed', `${Math.round(v.kmh)} km/h`) +
            li('Push at full throttle', `${nf(Math.round(v.push))} N`)
          : li(open ? 'Clutch pulled' : 'Neutral', 'The engine turns, the wheel is not driven');
    };
    const frame = dt => {
      const r = BIKES[bike].ratios;
      st.k = Math.min(1, st.k + dt / 1.1);
      st.lever += ((st.pulled ? 1 : 0) - st.lever) * Math.min(1, dt * 7);
      const k = st.k,
        shift = k >= 1 ? 0 : k < 0.3 ? k / 0.3 : k < 0.7 ? 1 : (1 - k) / 0.3;
      st.clutch = Math.max(shift, st.lever < 0.004 ? 0 : st.lever);
      const w = going ? pace : 0,
        grip = 1 - st.clutch;
      wi += (w / r.primary - wi) * (grip > 0.98 ? 1 : Math.min(1, dt * 9 * grip * grip));
      if (st.gear && k >= 0.7) wo = wi / r.g[st.gear - 1];
      else wo *= Math.exp(-dt);
      th += w * TW * dt;
      st.crank = (th / TW) % 1e4;
      st.input = (st.input - wi * dt) % 1e4;
      st.output = (st.output + wo * dt) % 1e4;
      paint();
    };
    /* only runs while a moving drawing is on screen */
    let raf = 0,
      t0 = 0;
    const loop = t => {
      raf = 0;
      const dt = Math.min(0.05, (t - t0) / 1000 || 0.016);
      t0 = t;
      frame(dt);
      wake();
    };
    const wake = () => {
      const busy = going || st.k < 1 || Math.abs(st.lever - (st.pulled ? 1 : 0)) > 0.003;
      if (!raf && scope.open && seen.size && busy && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(l => {
      l.forEach(e => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      t0 = performance.now();
      wake();
    });
    for (const s of ['#b-eng', '#b-pow', '#b-clu']) scope.observe(io, $(s));
    scope.listen(document, 'visibilitychange', wake);
    scope.onLeave(() => cancelAnimationFrame(raf));

    /* ---------- the chosen bike ---------- */
    const show = id => {
      bike = id;
      const B = BIKES[id],
        s = B.spec,
        D = DRIVE[id],
        ty = tyreOf(s.tr);
      press1($('#b-chips'), 'bike', id);
      $$('[data-eng]').forEach(e => e.classList.toggle('mine', e.dataset.eng === familyOf(id).bike));
      const box = $('#b-pow'),
        p = drawPower(id, B, D, ty);
      box.innerHTML = p.svg;
      power = p.bind(box);
      box.scrollLeft = 60;
      if (st.gear > s.gears) st.gear = st.from = s.gears;
      $('#b-gears').innerHTML = ['N', ...B.ratios.g.map((_, i) => i + 1)]
        .map((g, i) => `<button data-gear="${i}" aria-pressed="${st.gear === i}">${g}</button>`)
        .join('');
      const R = $('#b-rpm');
      R.min = s.idle;
      R.max = s.red;
      R.value = rpm = s.tRpm;
      $('#b-rpmo').textContent = `${nf(rpm)} rpm`;
      const teeth = D.gears.teeth.map(([a, b]) => `${a}/${b}`).join(', ');
      $('#b-powcap').textContent =
        `Seen from above with the shafts laid flat. Gearbox teeth ${teeth}: ${HOW[D.gears.how]}. First step ${D.primary.teeth.join('/')}: ${HOW[D.primary.how]}. ${D.final.teeth ? `Sprockets ${D.final.teeth.join('/')}: ${HOW[D.final.how]}.` : 'Sprocket teeth are not printed, only the ratio.'} The order of the gears along the shafts is simplified.`;
      const psi = B.fluids.find(f => /rear/i.test(f[0]))?.[1].match(/(\d+) psi/)?.[1] || 33,
        whole = drawWheel({ tyre: ty, kg: s.kg, kpa: psi * 6.895 }, GEO[id]),
        cut = whole.indexOf('</svg>') + 6;
      $('#b-whe').innerHTML = whole.slice(0, cut);
      $('#b-whn').innerHTML = whole.slice(cut);
      $('#b-whl').textContent =
        `The chain turns the sprocket. The sprocket pushes rubber blocks, the blocks push the hub, the hub turns the rim, and the rim turns the ${ty.w} mm tyre. The blocks soften the kick of a single-cylinder engine.`;
      $('#b-dname').textContent = B.name;
      vs();
      diff();
      sources();
      last = '';
      frame(0);
      wake();
    };
    const fan = id => {
      const { spec: s, ratios: r, name } = BIKES[id];
      return { name, red: s.red, tRpm: s.tRpm, k: r.g.map(g => (TW * GEO[id].Rr * 3.6) / 60 / (r.primary * g * r.final)) };
    };
    let other = '';
    const vs = () => {
      const e = $('#b-vs');
      if (!other || other === bike) other = familyOf(bike).bike === 'scrambler400x' ? 'cb350rs' : 'scrambler400x';
      e.innerHTML = GARAGE.filter(i => i !== bike)
        .map(i => `<option value="${i}"${i === other ? ' selected' : ''}>${BIKES[i].name}</option>`)
        .join('');
      $('#b-chart').innerHTML = drawGears(fan(bike), fan(other));
      const hi = id => fan(id).k.at(-1) * 1000;
      $('#b-chartcap').textContent =
        `Bright: ${BIKES[bike].name}. Dim: ${BIKES[other].name}. In top gear, every 1,000 rpm is ${hi(bike).toFixed(0)} km/h on the first and ${hi(other).toFixed(0)} km/h on the second. Lines end at the rev limit used on this site. No bike here has the power to reach the end of its top gear on a flat road.`;
    };
    const diff = () => {
      const val = (id, f) => String(f(id, BIKES[id].spec));
      $('#b-diff').innerHTML =
        `<thead><tr><th></th>${GARAGE.map(i => `<th scope="col"${i === bike ? ' class="mine"' : ''}>${BIKES[i].name}</th>`).join('')}</tr></thead><tbody><tr class="say"><th scope="row">In a sentence</th>${GARAGE.map(i => `<td${i === bike ? ' class="mine"' : ''}>${APART[i]}</td>`).join('')}</tr>${ROWS.map(([n, f]) => `<tr><th scope="row">${n}</th>${GARAGE.map(i => `<td class="${i === bike ? 'mine' : val(i, f) === val(bike, f) ? 'same' : 'other'}">${val(i, f)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    };
    const sources = () => {
      const f = familyOf(bike),
        B = BIKES[f.bike];
      $('#b-src').innerHTML =
        `<li><h3>${f.name}</h3><p class="soft">Bore, stroke, compression, output: ${links(B.src)}</p></li><li><h3>Gear ratios</h3><p class="soft">${B.ratios.src}</p></li>` +
        (BIKES[bike].extra && f.bike !== bike
          ? `<li><h3>${BIKES[bike].name}</h3><p class="soft">Chassis figures are maker figures from general knowledge, not re-checked against a brochure</p></li>`
          : '') +
        `<li><h3>Worked out here</h3><p class="soft">Piston speed, push, road speed and swept volume follow from those figures by arithmetic. Friction is left out, which costs a real bike around a tenth</p></li><li><h3>Only drawn</h3><p class="soft">Rod length, castings, plate count, gear order and balance weights. Do not use these drawings to repair or make anything</p></li>`;
    };
    const pull = v => {
      st.pulled = v;
      for (const b of $$('#b-cl, #b-cl2')) {
        b.setAttribute('aria-pressed', v);
        b.textContent = v ? 'Let the clutch out' : 'Pull the clutch';
      }
      if (S.reduce) st.lever = v ? 1 : 0;
      frame(0);
      wake();
    };
    $('#b-cl').onclick = $('#b-cl2').onclick = () => pull(!st.pulled);
    $('#b-gears').onclick = e => {
      const b = e.target.closest('[data-gear]');
      if (!b || +b.dataset.gear === st.gear) return;
      st.from = st.gear;
      st.gear = +b.dataset.gear;
      st.k = S.reduce ? 1 : 0;
      press1($('#b-gears'), 'gear', st.gear);
      frame(0);
      wake();
    };
    $('#b-chips').onclick = e => {
      const b = e.target.closest('[data-bike]');
      if (!b) return;
      setBike(b.dataset.bike);
      show(b.dataset.bike);
    };
    $('#b-rpm').oninput = e => {
      rpm = +e.target.value;
      $('#b-rpmo').textContent = `${nf(rpm)} rpm`;
      frame(0);
    };
    $('#b-vs').onchange = e => {
      other = e.target.value;
      vs();
    };
    $('#b-pace').oninput = e => (pace = (e.target.value / 100) * 1.2);
    const run = v => {
      going = v;
      $('#b-run').setAttribute('aria-pressed', v);
      $('#b-run span').textContent = v ? 'Stop' : 'Run';
      t0 = performance.now();
      wake();
    };
    $('#b-run').onclick = () => run(!going);
    $('#b-json').onclick = async () => {
      const data = {
        about: 'Thumper blueprint data. Sizes in mm, speeds in rpm, torque in Nm. "how" says where a tooth count comes from.',
        how: HOW,
        bikes: GARAGE.map(id => {
          const { name, maker, spec, ratios, was, src } = BIKES[id];
          return {
            id,
            maker,
            name,
            spec,
            ratios,
            previousEngine: was,
            teeth: DRIVE[id],
            workedOut: worked(spec),
            rearTyreRadius: GEO[id].Rr * 1000,
            sources: src,
          };
        }),
      };
      const buf = new TextEncoder().encode(JSON.stringify(data, null, 2));
      if (inClaude()) await save('thumper-blueprint.zip', zip('thumper-blueprint.json', buf));
      else await save('thumper-blueprint.json', new Blob([buf], { type: 'application/json' }));
    };
    show(cur);
    run(going);
  },
};
