import * as A from '../../audio/engine.js';
import { BIKES, GARAGE, MAIN, OTHERS, SALES } from '../../data/index.js';
import { ALL, layout } from '../../data/catalogue.js';
import { icon } from '../../ui/icons.js';
import { $, $$, main, esc, nf, links } from '../../ui/dom.js';
import { fire, side, fillSides } from '../../ui/pieces.js';
import { setBike, store } from '../../app/state.js';
import { sprint } from '../../physics/machine.js';

export default {
  id: 'bikes',
  nav: 'All bikes',
  mount(scope) {
    const cmp = [
        ['Power, PS', s => Math.round(s.kw * 13.5962) / 10, 1],
        ['Torque, Nm', s => s.nm, 1],
        ['Kerb weight, kg', s => s.kg, -1],
        ['Power to weight, PS per tonne', s => Math.round((s.kw * 1359.62) / s.kg), 1],
        ['Seat height, mm', s => s.seat, -1],
        ['Ground clearance, mm', s => s.gc, 1],
        ['Rear wheel travel, mm', s => s.travelR, 1],
        ['Fuel tank, litres', s => s.tank, 1],
        ['Gears', s => s.gears, 1],
        ['Cooling', s => s.cool, 0],
      ],
      fyT = SALES.fy;
    main.innerHTML = `<section class="band"><div class="wrap"><h1>Compare any three</h1><div class="scroll"><table class="spec" id="spec"></table></div><p class="src">The dot marks the best of the three: more power, less weight, lower seat, longer travel</p></div></section>
  <section class="band"><div class="wrap"><div class="row" style="justify-content:space-between;align-items:end"><div><h2>Drag strip</h2><p class="lede">Full throttle over 402 metres, using the same physics as the ride</p></div><button class="btn" id="race">${icon('play')}Run it</button></div><div class="strip" style="margin-top:24px">${GARAGE.map(i => `<div class="lane" data-lane="${i}"><span>${BIKES[i].name}</span><div class="trk"><img data-side="${i}" alt=""></div><b></b></div>`).join('')}</div><p class="src" id="raceout">Modelled, not timed on a real strip</p></div></section>
  <section class="band"><div class="wrap"><h2>Classic 350 leads, Honda grows fastest</h2><p class="lede">${nf(SALES.total)} bikes from 350 to 500 cc went to Indian dealers in ${SALES.month}, up 18.6% vs November 2025. The upright line on each bar is that earlier month.</p><div class="sales">${SALES.rows.map(([n, v, p, id]) => `<div class="sale ${MAIN.includes(id) ? 'mine' : ''}" style="--c:${MAIN.includes(id) ? BIKES[id].mark : ''}"><span>${n}</span><span class="trk"><i style="width:${(v / 37024) * 100}%"></i>${p ? `<u style="left:${(p / 37024) * 100}%"></u>` : ''}</span><span>${nf(v)}</span></div>`).join('')}</div>
    <div class="two" style="margin-top:56px"><div><h3>Royal Enfield holds 84.5% of the class</h3><div class="share" role="img" aria-label="${SALES.brand.map(([n, v]) => `${n} ${v}%`).join(', ')}">${SALES.brand.map(([n, v]) => `<i style="flex:${v}" class="${n === 'Honda' ? 'hot' : ''}"></i>`).join('')}</div><p class="soft">Honda 7.0%, more than double its 3.3% a year earlier. Triumph 3.9%, Bajaj 2.2%, KTM 1.2%, Harley-Davidson 0.8%.</p></div><div><h3>Why 350 cc matters</h3><p class="soft">Since September 2025 India taxes bikes above 350 cc at 40% GST and the rest at 18%. Triumph's new 350s went from nothing to 4,010 a month while its 400s fell 88%.</p></div></div>
    <h3 style="margin-top:56px">Royal Enfield, year to March 2026</h3><div class="scroll" style="margin-top:12px"><table class="num"><thead><tr><th>Model</th><th>Year to March 2025</th><th>Year to March 2026</th><th>Change</th></tr></thead><tbody>${fyT.map(([n, a, b]) => `<tr><td>${n}</td><td class="soft">${nf(a)}</td><td>${nf(b)}</td><td class="${b < a ? '' : 'soft'}">${b > a ? '+' : '−'}${Math.abs(Math.round((b / a - 1) * 100))}%</td></tr>`).join('')}</tbody></table></div><p class="src">Dispatches to dealers, not registrations. Sources: ${links(SALES.src)}.</p></div></section>
  <section class="band"><div class="wrap"><h2>${OTHERS.length} more bikes</h2><p class="lede">The small ruler shows when each engine fires over two turns of the crank. Uneven gaps are what give a twin its lope.</p><div class="row"><input class="field" id="bq" type="search" placeholder="Search" aria-label="Search bikes" style="max-width:320px"><select class="field" id="bs" aria-label="Sort bikes" style="max-width:200px"><option value="">Catalogue order</option><option value="ps">Most power</option><option value="kg">Lightest</option><option value="seat">Lowest seat</option><option value="cc">Smallest engine</option></select></div><div class="cat" style="margin-top:24px"><div class="h"><span>Bike</span><span class="f">Fires at</span><span class="x">Engine</span><span class="n x">cc</span><span class="n">PS</span><span class="n">kg</span><span class="n x">Seat, mm</span></div><div id="cards"></div></div><p class="src">Figures in this list are maker claims from general knowledge and were not re-checked one by one. Confirm with a dealer before you buy.</p></div></section><dialog id="dlg"></dialog>`;
    const three = store.get('three', [...MAIN]).map((x, i) => (GARAGE.includes(x) ? x : MAIN[i]));
    const spec = () => {
      $('#spec').innerHTML =
        `<thead><tr><th></th>${three.map((i, n) => `<th><img data-side="${i}" alt="" width="250" height="138"><select class="field" data-col="${n}" aria-label="Bike ${n + 1}">${GARAGE.map(g => `<option value="${g}" ${g === i ? 'selected' : ''}>${BIKES[g].name}</option>`).join('')}</select></th>`).join('')}</tr></thead><tbody>${cmp
          .map(([n, f, d]) => {
            const v = three.map(i => f(BIKES[i].spec)),
              b = d ? (d > 0 ? Math.max(...v) : Math.min(...v)) : null;
            return `<tr><th>${n}</th>${v.map(x => `<td class="${x === b && new Set(v).size > 1 ? 'top1' : ''}">${typeof x === 'number' ? nf(x) : x}</td>`).join('')}</tr>`;
          })
          .join('')}</tbody>`;
      $$('[data-col]').forEach(
        s =>
          (s.onchange = () => {
            three[+s.dataset.col] = s.value;
            store.set('three', three);
            spec();
            fillSides($('#spec'), 250, 138);
          }),
      );
    };
    spec();
    const cards = () => {
      const q = $('#bq').value.toLowerCase(),
        s = $('#bs').value;
      let l = OTHERS.filter(b => (b.name + b.maker + b.cls + layout(b.eng)).toLowerCase().includes(q));
      if (s) l = [...l].sort((a, b) => (s === 'ps' ? b.ps - a.ps : a[s] - b[s]));
      $('#cards').innerHTML =
        l
          .map(
            b =>
              `<button data-b="${b.id}"><span><b>${esc(b.name)}</b><small>${b.maker}, ${b.cls.toLowerCase()}${GARAGE.includes(b.id) ? ', in 3D' : ''}</small></span><span class="f">${fire(b.eng)}</span><span class="x"><small>${layout(b.eng)}</small></span><span class="n x">${nf(b.cc)}</span><span class="n">${b.ps}</span><span class="n">${b.kg}</span><span class="n x">${b.seat}</span></button>`,
          )
          .join('') || '<p class="soft" style="padding:16px 8px">No bike by that name here</p>';
    };
    cards();
    $('#bq').oninput = $('#bs').onchange = cards;
    let snd = null;
    const stop = () => {
        snd && snd.stop();
        snd = null;
      },
      D = $('#dlg');
    $('#cards').onclick = e => {
      const c = e.target.closest('[data-b]');
      if (!c) return;
      const b = OTHERS.find(x => x.id === c.dataset.b),
        near = ALL.filter(x => x.id !== b.id)
          .map(x => [x, Object.keys(b.traits).reduce((s, k) => s + (x.traits[k] - b.traits[k]) ** 2, 0)])
          .sort((a, c) => a[1] - c[1])
          .slice(0, 3)
          .map(x => x[0].name),
        sale = SALES.rows.find(r => r[3] === b.id);
      D.innerHTML = `<div class="in"><header><div><h2>${esc(b.name)}</h2><p class="soft">${b.maker}, ${b.cls.toLowerCase()}</p></div><button class="btn ghost" id="dx" aria-label="Close">${icon('x')}</button></header><p>${b.story}</p><div class="figs">${[
        [nf(b.cc), 'cc'],
        [b.ps, 'PS'],
        [b.nm, 'Nm'],
        [b.kg, 'kg'],
        [b.seat, 'mm seat'],
      ]
        .map(([a, u]) => `<div><b>${a}</b><span>${u}</span></div>`)
        .join(
          '',
        )}</div><p>${b.verdict}</p><div class="two" style="gap:20px 32px"><div><h3>For it</h3><p class="soft">${b.good}</p></div><div><h3>Against it</h3><p class="soft">${b.bad}</p></div></div><div class="traits num">${[
        ['Calm', 'calm'],
        ['Speed', 'speed'],
        ['Dirt', 'dirt'],
        ['Distance', 'tour'],
        ['City', 'city'],
        ['Heritage', 'herit'],
      ]
        .map(([n, k]) => `<div><span>${n}</span>${b.traits[k]} of 10</div>`)
        .join(
          '',
        )}</div>${sale ? `<p>${nf(sale[1])} went to dealers in ${SALES.month}${sale[2] ? `, vs ${nf(sale[2])} a year earlier` : ''}.</p>` : ''}<p class="soft">Similar: ${near.join(', ')}</p>${GARAGE.includes(b.id) ? `<img src="${side(b.id, 250, 138)}" alt="" width="250" height="138">` : ''}<div class="row">${GARAGE.includes(b.id) ? `<button class="btn ghost" id="dg">${icon('warehouse')}Open in the garage</button>` : ''}<button class="btn" id="dh">${icon('volume-2')}<span>Hear it</span></button>${fire(b.eng)}</div></div>`;
      D.showModal();
      if ($('#dg'))
        $('#dg').onclick = () => {
          D.close();
          setBike(b.id);
          location.hash = 'garage';
        };
      $('#dx').onclick = () => D.close();
      $('#dh').onclick = ev => {
        const l = $('#dh span');
        if (snd) {
          stop();
          l.textContent = 'Hear it';
          return;
        }
        snd = A.engine(b.eng);
        l.textContent = 'Stop';
        const me = snd,
          t0 = performance.now();
        let r = b.eng.idle;
        const f = t => {
          if (snd !== me) return;
          const q = ((t - t0) / 1000) % 6,
            th = q < 1.3 ? 0 : q < 3 ? 0.7 : q < 4 ? 0 : 1;
          r += (b.eng.idle + th * (b.eng.red - b.eng.idle) * 0.9 - r) * 0.04;
          me.set(r, th);
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      };
    };
    D.onclose = stop;
    D.onclick = e => {
      if (e.target === D) D.close();
    };
    fillSides(main, 250, 138);
    const runs = {};
    GARAGE.forEach(i => (runs[i] = sprint(i, 24)));
    const lanes = $$('[data-lane]');
    let raf = 0;
    const race = () => {
      cancelAnimationFrame(raf);
      $('#raceout').textContent = 'Running';
      const t0 = performance.now();
      const f = t => {
        const s = (t - t0) / 1000;
        let done = 0;
        lanes.forEach(l => {
          const r = runs[l.dataset.lane],
            k = Math.min(r.out.length - 1, Math.floor(s / 0.05)),
            p = r.out[k],
            im = $('img', l),
            w = $('.trk', l).clientWidth;
          im.style.transform = `translateX(${Math.min(1, p[1] / 402) * (w - 96)}px)`;
          const fin = s >= r.q;
          done += fin;
          $('b', l).textContent = fin ? r.q.toFixed(1) + ' s' : Math.round(p[2]) + ' km/h';
        });
        if (done < GARAGE.length) raf = requestAnimationFrame(f);
        else {
          const o = [...GARAGE].sort((a, b) => runs[a].q - runs[b].q);
          $('#raceout').textContent =
            `${BIKES[o[0]].name} wins by ${(runs[o[1]].q - runs[o[0]].q).toFixed(1)} s. 0 to 100 km/h takes it ${runs[o[0]].t100.toFixed(1)} s and the ${BIKES[o[o.length - 1]].name} ${runs[o[o.length - 1]].t100.toFixed(1)} s. Modelled, not timed on a real strip.`;
        }
      };
      raf = requestAnimationFrame(f);
    };
    $('#race').onclick = race;
    scope.onLeave(() => cancelAnimationFrame(raf), stop);
  },
};
