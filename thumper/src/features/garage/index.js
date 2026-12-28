import { BIKES, SALES, PARTS, SYSTEMS, REAL } from '../../data/index.js';
import * as S from '../../core/stage.js';
import * as A from '../../audio/engine.js';
import { icon } from '../../ui/icons.js';
import { $, $$, esc, nf, press1, links, say } from '../../ui/dom.js';
import { chips, numbers, realBand } from '../../ui/pieces.js';
import { save, inClaude } from '../../core/host.js';
import { cur, setBike } from '../../app/state.js';
import { expose } from '../../app/debug.js';
import { paints, repaint } from '../../models/bikes.js';
import { toGLB, zip, readModel } from '../../models/glb.js';
import { main } from '../../ui/dom.js';
import { Garage } from './scene.js';

let G;
expose('G', () => G);
expose('toGLB', () => toGLB);

export default {
  id: 'garage',
  nav: 'Garage',
  mount(scope) {
    main.innerHTML = `<section class="stage garage"><div class="view" id="view"></div>
    <div class="title"><h1 id="gname"></h1><div class="gmeta num" id="gnums"></div><div id="gchips" style="margin-top:12px">${chips(cur)}</div></div>
    <div class="dock"><div class="slide"><label for="apart">Pull apart</label><input type="range" id="apart" min="0" max="100" value="0"></div>
      <button class="btn ghost" id="t-xray" aria-pressed="false">${icon('scan-eye')}See inside</button><button class="btn ghost" id="t-run" aria-pressed="false">${icon('power')}<span>Start</span></button><button class="btn ghost" id="t-paint">${icon('palette')}Paint</button>
      <div class="pop"><button class="btn ghost" id="t-more" aria-expanded="false" aria-label="More views and tools">${icon('ellipsis')}</button><div id="more" hidden><button id="t-grab" aria-pressed="false">Move parts by hand</button><button id="t-bare" aria-pressed="false">Strip bodywork</button><hr>${[
        ['three', 'Three-quarter view'],
        ['right', 'Right side'],
        ['left', 'Left side'],
        ['front', 'Front'],
        ['rear', 'Rear'],
        ['top', 'Top'],
      ]
        .map(([k, n]) => `<button data-look="${k}">${n}</button>`)
        .join('')}</div></div>
      <button class="btn" id="t-back" hidden>${icon('rotate-ccw')}Put back</button></div>
    <aside class="parts" id="parts" aria-label="Parts"></aside></section><div id="below"></div>`;
    let N = numbers(cur);
    const list = (q = '') => {
      const m = Object.entries(PARTS).filter(
        ([k, p]) => N[k] && (!q || (N[k] + ' ' + p[0] + p[1] + p[2]).toLowerCase().includes(q.toLowerCase())),
      );
      return (
        SYSTEMS.map(s => {
          const l = m.filter(([, p]) => p[1] === s);
          return l.length
            ? `<h3>${s}</h3><ul>${l.map(([k, p]) => `<li><button data-part="${k}"><span>${N[k]}</span>${p[0]}</button></li>`).join('')}</ul>`
            : '';
        }).join('') || '<p class="soft" style="padding:16px 8px">No part by that name on this bike</p>'
      );
    };
    const panel = $('#parts'),
      showList = () => {
        panel.innerHTML = `<div class="find"><input class="field" id="find" type="search" placeholder="Find a part" aria-label="Find a part"></div><div class="list" id="plist">${list()}</div>`;
        $('#find').oninput = e => ($('#plist').innerHTML = list(e.target.value));
      };
    const facts = (id, k) => {
      const s = BIKES[id].spec,
        f = BIKES[id].fluids,
        F = n => f.find(x => x[0].toLowerCase().includes(n)) || (n === 'coolant' || n === 'battery' ? undefined : ['', '', '']);
      const sv = n => {
        const i = BIKES[id].service.items.find(x => x[0].toLowerCase().includes(n));
        return i ? `${{ R: 'Replace', I: 'Inspect', C: 'Clean', L: 'Lubricate', A: 'Adjust' }[i[2]]} every ${nf(i[1])} km` : '';
      };
      const tf = F('front'),
        tr = F('rear'),
        pl = F('spark'),
        o = F('engine oil');
      const M = {
        'front-tyre': `${s.tf}, ${tf ? tf[1] : ''}`,
        'rear-tyre': `${s.tr}, ${tr ? tr[1] : ''}`,
        'front-disc': s.bf,
        'rear-disc': s.br,
        forks: `${s.sf}${id === 'cb350rs' ? '' : ''}`,
        shocks: s.sr,
        piston: `${s.bore} mm bore`,
        crankshaft: `${s.stroke} mm stroke`,
        cylinder: `${s.cc} cc, ${s.bore} × ${s.stroke} mm`,
        'cylinder-head': `${s.valves}, ${s.cr}:1 compression`,
        valves: `${s.valves}. ${sv('valve')}`,
        'spark-plug': `${pl[1]}. ${sv('spark')}`,
        'oil-filter': sv('oil filter'),
        crankcase: `${o[1]}. ${o[2]}`,
        'air-filter': sv('air'),
        'fuel-tank': `${s.tank} litres`,
        seat: `${s.seat} mm high`,
        chain: sv('chain'),
        'front-sprocket': `${G.bike.geo.sprF} teeth on this model`,
        'rear-sprocket': `${G.bike.geo.sprR} teeth on this model`,
        'gearbox-input': `${s.gears} speeds`,
        'gearbox-output': `${s.gears} speeds: ${BIKES[id].ratios.g.join(', ')}${BIKES[id].ratios.est ? ' (estimated)' : ''}`,
        radiator: F('coolant')?.[1] + ', every 4 years',
        battery: F('battery')?.[1] || '12 V',
        frame: `${s.wb} mm wheelbase, ${s.rake}° rake`,
        'triple-clamp': `${s.rake}° rake, ${s.trail} mm trail${id === 'meteor350' ? ' (both approximate)' : ''}`,
        'front-caliper': 'Fluid: DOT 4',
        'clutch-pack': 'Assist and slipper type',
        handlebar: `${s.wid} mm overall width`,
      };
      return M[k] && M[k].replace(/^[,. ]+|[,. ]+$/g, '').replace(/, undefined.*/, '');
    };
    const card = k => {
      const p = PARTS[k],
        f = facts(cur, k);
      panel.innerHTML = `<div class="card"><button class="back" id="pback">All parts</button><p class="num soft">Part ${N[k]}, ${p[1].toLowerCase()}</p><h3>${p[0]}</h3><p>${p[2]}</p><dl>${f ? `<dt>On the ${BIKES[cur].name}</dt><dd>${f}</dd>` : ''}<dt>Looking after it</dt><dd>${p[3]}</dd><dt>What goes wrong</dt><dd>${p[4]}</dd></dl></div>`;
      $('#pback').onclick = () => {
        showList();
        G.select(null);
      };
    };
    /* paint shop */
    const COL = [
        ['#9d0a14', 'Rebel red'],
        ['#d23a1c', 'Signal orange'],
        ['#c79206', 'Racing yellow'],
        ['#4b4d2c', 'Khaki'],
        ['#1d3a2b', 'Forest'],
        ['#2f7d78', 'Teal'],
        ['#1c4f9c', 'Blue'],
        ['#122744', 'Midnight'],
        ['#5d3a6b', 'Plum'],
        ['#5d6267', 'Gunmetal'],
        ['#e4e1d8', 'Ivory'],
        ['#0f1012', 'Black'],
      ],
      STR = ['#141416', '#e4e1d8', '#b9bec4', '#c9a24a', '#9d0a14', '#1c4f9c'],
      SEA = [
        ['#18181a', 'Black'],
        ['#4d3222', 'Brown'],
        ['#7a4a26', 'Tan'],
        ['#3a1416', 'Oxblood'],
      ],
      hx = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
    const shop = () => {
      const B = G.bike.base,
        o = { color: hx(B.color), finish: '', accent: hx(B.accent), seat: hx(B.seat), ...(paints[cur] || {}) };
      const sw = (k, list) =>
        `<div class="sw">${list
          .map(c => {
            const [h, n] = Array.isArray(c) ? c : [c, c];
            return `<button data-k="${k}" data-v="${h}" style="background:${h}" aria-label="${n}" title="${n}" aria-pressed="${o[k].toLowerCase() === h}"></button>`;
          })
          .join('')}</div>`;
      panel.innerHTML = `<div class="card"><button class="back" id="pback">All parts</button><h3>Paint shop</h3><p class="soft">Your colours stay with this bike in the ride, wallpapers and .glb file</p><dl><dt>Tank and panels</dt><dd>${sw('color', COL)}<label class="cust">Any colour<input type="color" id="pc" value="${o.color}"></label></dd><dt>Finish</dt><dd><div class="seg">${[
        ['', 'Factory'],
        ['gloss', 'Gloss'],
        ['metallic', 'Metallic'],
        ['matt', 'Matt'],
      ]
        .map(([v, n]) => `<button data-k="finish" data-v="${v}" aria-pressed="${o.finish === v}">${n}</button>`)
        .join(
          '',
        )}</div></dd><dt>Stripe</dt><dd>${sw('accent', STR)}</dd><dt>Seat</dt><dd>${sw('seat', SEA)}</dd></dl><button class="btn ghost" id="preset" style="margin-top:24px">Factory ${BIKES[cur].paintName}</button></div>`;
      const put = () => {
        repaint(cur, { ...o });
        G.select(null, false);
      };
      $('#pback').onclick = showList;
      $('.card', panel).onclick = e => {
        const b = e.target.closest('[data-k]');
        if (!b) return;
        o[b.dataset.k] = b.dataset.v;
        $$(`[data-k="${b.dataset.k}"]`, panel).forEach(q => q.setAttribute('aria-pressed', q === b));
        put();
      };
      $('#pc').oninput = e => {
        o.color = e.target.value;
        $$('[data-k="color"]', panel).forEach(q => q.setAttribute('aria-pressed', false));
        put();
      };
      $('#preset').onclick = () => {
        repaint(cur, null);
        G.select(null, false);
        shop();
      };
    };
    $('#t-paint').onclick = () => {
      G.select(null, false);
      shop();
      setTimeout(() => G.look('three'), 90);
    };
    /* four strokes, following the real crank angle */
    const ST4 = [
      ['Power', 'The spark lights the mixture. Burning gas shoves the piston down: the only stroke that pushes the bike.'],
      ['Exhaust', 'The piston comes back up and sweeps the burnt gas out past the open exhaust valve.'],
      ['Intake', 'The piston drops and draws in fresh air and petrol through the intake valve.'],
      ['Compression', 'Both valves shut. The piston squeezes the mixture to about a tenth of its volume.'],
    ];
    let pace = 2.2,
      last4 = -1;
    const four = () => {
      last4 = -1;
      panel.innerHTML = `<div class="card"><button class="back" id="pback">All parts</button><h3>Four strokes</h3><p class="soft">Two turns of the crank for every push. Slow it down to see which valve is open.</p><ol class="four">${ST4.map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join('')}</ol><div class="slide" style="margin-top:16px"><label for="pace">Speed</label><input type="range" id="pace" min="0" max="100" value="${Math.round((pace / 9) * 100)}"></div></div>`;
      $('#pback').onclick = showList;
      $('#pace').oninput = e => {
        pace = (e.target.value / 100) * 9;
        if (!snd) G.run(pace);
      };
    };
    /* catalogue callouts: a number on a leader line, drawn outward from the middle of the bike */
    const NS = 'http://www.w3.org/2000/svg',
      svg = document.createElementNS(NS, 'svg'),
      call = {};
    svg.setAttribute('class', 'call');
    $('#view').append(svg);
    const mk = k => {
      const g = document.createElementNS(NS, 'g');
      g.innerHTML = `<title>${PARTS[k][0]}</title><line/><circle r="12"/><text></text>`;
      g.dataset.c = k;
      g.style.display = 'none';
      svg.append(g);
      return (call[k] = g);
    };
    Object.keys(PARTS).forEach(mk);
    svg.onclick = e => {
      const g = e.target.closest('[data-c]');
      if (g) G.on.picked(g.dataset.c);
    };
    const mid = {},
      V3 = () => new G.camera.position.constructor();
    let tick = 0;
    G = G || Garage({});
    const centre = k =>
      mid[cur + k] ||
      (mid[cur + k] = (() => {
        const P = G.bike.parts[k],
          b = V3();
        let n = 0;
        P.traverse(o => {
          if (o.isMesh) {
            o.geometry.computeBoundingSphere();
            b.add(o.geometry.boundingSphere.center.clone().add(P.children[0].position));
            n++;
          }
        });
        return b.divideScalar(n || 1);
      })());
    const frame = () => {
      if (++tick % 2 || !svg.isConnected) return;
      const sel = G.sel,
        on = (G.exploded > 0.55 || sel) && !G.hasCustom,
        w = svg.clientWidth,
        h = svg.clientHeight,
        wide = w > 1000,
        R = wide ? w - 340 : w,
        ox = R / 2,
        oy = h * 0.5,
        used = [];
      {
        const L = $$('.four li', panel);
        if (L.length) {
          const k = Math.floor(G.bike.live.stroke * 2) % 4;
          if (k !== last4) {
            last4 = k;
            L.forEach((e, i) => e.classList.toggle('on', i === k));
          }
        }
      }
      $('#t-back').hidden = !(G.exploded > 0.01 || sel || G.moved);
      for (const k in call) {
        const g = call[k],
          P = G.bike.parts[k];
        if (!on || !P || !P.visible || (sel && k !== sel)) {
          g.style.display = 'none';
          continue;
        }
        const p = centre(k).clone().add(P.position).project(G.camera),
          x = ((p.x + 1) / 2) * w,
          y = ((1 - p.y) / 2) * h,
          dx = x - ox,
          dy = y - oy,
          d = Math.hypot(dx, dy) || 1,
          L = sel ? 64 : 34,
          X = x + (dx / d) * L,
          Y = y + (dy / d) * L;
        const bad =
          p.z > 1 ||
          X < 16 ||
          X > R - 16 ||
          Y < (X < 380 ? 150 : 20) ||
          Y > h - (wide ? 96 : 16) ||
          used.some(u => Math.hypot(u[0] - X, u[1] - Y) < 27);
        g.style.display = bad && !sel ? 'none' : '';
        if (bad && !sel) continue;
        used.push([X, Y]);
        const [ln, c, t] = [g.children[1], g.children[2], g.children[3]];
        ln.setAttribute('x1', x);
        ln.setAttribute('y1', y);
        ln.setAttribute('x2', X);
        ln.setAttribute('y2', Y);
        c.setAttribute('cx', X);
        c.setAttribute('cy', Y);
        t.setAttribute('x', X);
        t.setAttribute('y', Y);
        if (t.textContent !== String(N[k])) t.textContent = N[k];
        g.classList.toggle('on', k === sel);
      }
    };
    /* on a phone the bike stays pinned above whatever panel is open */
    const mo = new MutationObserver(() => {
      const g = $('.garage'),
        v = !!$('.card', panel);
      if (!g || g.classList.contains('tool') === v) return;
      g.classList.toggle('tool', v);
      if (v && innerWidth <= 1000) scrollTo(0, 0);
    });
    mo.observe(panel, { childList: true });
    scope.onLeave(() => mo.disconnect());
    G.on = {
      picked(id) {
        if (id) {
          card(id);
          G.select(id);
        }
      },
      frame,
    };
    let snd = null;
    const stopE = () => {
      snd && snd.stop();
      snd = null;
      G.run($('.four') ? pace : 0);
      const b = $('#t-run');
      if (b) {
        b.setAttribute('aria-pressed', false);
        $('span', b).textContent = 'Start';
      }
    };
    const fill = () => {
      const B = BIKES[cur],
        s = B.spec;
      N = numbers(cur);
      $('#gname').textContent = B.name;
      $('#gnums').innerHTML = [`${Math.round(s.cc)} cc`, `${Math.round(s.kw * 13.5962) / 10} PS`, `${s.kg} kg`]
        .map(a => `<span>${a}</span>`)
        .join('');
      press1($('#gchips'), 'bike', cur);
      showList();
      below();
    };
    const setB = id => {
      stopE();
      setBike(id);
      G.load(id);
      fill();
      $('#apart').value = 0;
      G.explode(0);
      ['grab', 'xray', 'bare'].forEach(t => $('#t-' + t).setAttribute('aria-pressed', false));
      G.mode('turn');
      G.xray(false);
      G.bare(false);
      G.select(null, false);
      G.look('three');
    };
    G.load(cur);
    fill();
    S.show(G, $('#view'));
    G.look('three');
    $('#gchips').onclick = e => {
      const b = e.target.closest('[data-bike]');
      if (b) setB(b.dataset.bike);
    };
    $('#apart').oninput = e => G.explode(e.target.value / 100);
    $('#apart').onchange = () => {
      if (!G.sel) G.look('three');
    };
    const tog = (id, f) =>
      ($('#' + id).onclick = e => {
        const b = e.currentTarget,
          v = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', v);
        f(v);
      });
    tog('t-grab', v => {
      G.mode(v ? 'pull' : 'turn');
      if (v) say('Drag a part to move it, drag empty floor to turn the bike');
    });
    tog('t-bare', v => G.bare(v));
    tog('t-xray', v => {
      G.xray(v);
      if (!snd) G.run(v ? pace : 0);
      if (v) four();
      else showList();
      if (v) {
        const c = G.bike.geo.crank,
          C = G.camera.position.constructor;
        G.fly(new C(c[0] - 0.02, c[1] + 0.14, 0), new C(0.5, 0.22, 1).normalize(), S.phone() ? 2.5 : 1.9);
      } else G.look('three');
    });
    const more = v => {
      $('#more').hidden = !v;
      $('#t-more').setAttribute('aria-expanded', v);
    };
    $('#t-more').onclick = e => {
      e.stopPropagation();
      more($('#more').hidden);
    };
    const shut = e => {
      if ($('#more') && !e.target.closest('.pop')) more(false);
    };
    scope.listen(window, 'click', shut);
    $('#t-run').onclick = () => {
      if (snd) return stopE();
      A.hit('crank');
      snd = { stop() {} };
      $('#t-run').setAttribute('aria-pressed', true);
      $('#t-run span').textContent = 'Stop';
      G.run(7);
      setTimeout(() => {
        if (!snd || !$('#t-run')) return;
        snd = A.engine(A.MAIN_SOUND[cur]);
        let r = BIKES[cur].spec.idle;
        const blip = [
            [0, 0.1],
            [900, 0.9],
            [1250, 0.05],
            [2300, 0.8],
            [2600, 0.05],
          ],
          t0 = performance.now(),
          me = snd;
        const f = () => {
          if (snd !== me) return;
          const t = performance.now() - t0;
          let th = 0;
          blip.forEach(([a, b]) => {
            if (t > a) th = b;
          });
          if (t > 3200) th = 0;
          const q = BIKES[cur].spec.idle + th * BIKES[cur].spec.tRpm * 0.9;
          r += (q - r) * 0.07;
          me.set(r + Math.sin(t / 90) * 25, th, 0.9);
          G.run((7 * r) / BIKES[cur].spec.idle);
          requestAnimationFrame(f);
        };
        f();
      }, 480);
      say('Real-speed sound, slowed-down parts');
    };
    $('#t-back').onclick = () => {
      G.home();
      $('#apart').value = 0;
      G.explode(0);
      G.select(null);
      showList();
      if ($('#t-xray').getAttribute('aria-pressed') === 'true') $('#t-xray').click();
      showList();
      G.look('three');
    };
    $$('[data-look]').forEach(
      b =>
        (b.onclick = () => {
          G.select(null);
          showList();
          G.look(b.dataset.look);
          more(false);
        }),
    );
    panel.onclick = e => {
      const b = e.target.closest('[data-part]');
      if (b) {
        card(b.dataset.part);
        G.select(b.dataset.part);
      }
    };
    function below() {
      const B = BIKES[cur];
      const X = B.extra;
      $('#below').innerHTML =
        `<section class="band"><div class="wrap split"><div><h2>What the ${B.name} is like</h2><p class="lede">${B.verdict}</p></div><div class="two"><div><h3>For it</h3><ul class="lines">${B.good.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h3>Against it</h3><ul class="lines">${B.bad.map(x => `<li>${x}</li>`).join('')}</ul></div></div></div></section>
    ${REAL[cur] ? realBand(cur) : ''}<section class="band"><div class="wrap split"><h2>How it got here</h2><ul class="story">${B.story.map(([y, h, t]) => `<li><b>${y}</b><div><h3>${h}</h3><p>${t}</p></div></li>`).join('')}</ul></div></section>
    <section class="band"><div class="wrap split"><h2>How it sells</h2><div><p>${SALES.notes[cur]}</p><p style="margin-top:12px"><a href="#bikes">Compare with the whole class</a></p><p class="src">Sales: ${links(SALES.src)}. ${X ? 'Specs for this bike are maker figures from general knowledge, not re-checked against a brochure.' : `Specs: ${links(B.src)}.`} The opinions are this site's own.</p></div></div></section>
    <section class="band"><div class="wrap split"><div><h2>The 3D files</h2><p class="lede">This bike is drawn from published numbers, not scanned. If you have an exact model, load it here and the pull-apart slider works on it too.</p></div><div><div class="row"><button class="btn" id="glbsave">${icon('download')}<span>Download as .glb</span></button><label class="btn ghost" for="glbfile">${icon('upload')}Load a .glb</label><input type="file" id="glbfile" accept=".glb,.gltf,model/gltf-binary" hidden><button class="btn ghost" id="glbclear" hidden>Back to the built-in bike</button></div><ul class="lines" style="margin-top:24px" ${X ? 'hidden' : ''}>${B.glb.map(([a, u, t]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(a)}</a><br><span class="soft">${t}</span></li>`).join('')}</ul></div></div></section>`;
      $$('[data-embed]').forEach(
        b =>
          (b.onclick = () => {
            const f = document.createElement('iframe');
            f.src = b.dataset.embed;
            f.title = b.dataset.name;
            f.allow = 'autoplay; fullscreen; xr-spatial-tracking';
            f.allowFullscreen = true;
            f.referrerPolicy = 'strict-origin-when-cross-origin';
            b.replaceWith(f);
            f.focus();
          }),
      );
      $('#glbsave').onclick = async e => {
        const b = e.currentTarget,
          l = $('span', b);
        b.disabled = true;
        l.textContent = 'Packing the bike';
        await new Promise(r => setTimeout(r, 40));
        try {
          const buf = await toGLB(cur),
            n = `${cur}.glb`;
          await save(inClaude() ? `${cur}-glb.zip` : n, inClaude() ? zip(n, buf) : new Blob([buf], { type: 'model/gltf-binary' }));
        } catch (x) {
          console.error(x);
          say('The model could not be packed on this device');
        }
        b.disabled = false;
        l.textContent = 'Download as .glb';
      };
      $('#glbfile').onchange = async e => {
        const f = e.target.files[0];
        if (!f) return;
        say('Reading ' + f.name);
        try {
          const g = await readModel(f);
          const r = G.custom(g, BIKES[cur].spec.len / 1000);
          $('#glbclear').hidden = false;
          $('#view').scrollIntoView({ block: 'center' });
          G.look('three');
          say(
            `Loaded ${nf(r.meshes)} pieces, ${nf(r.tri)} triangles${r.meshes < 4 ? '. It is nearly one solid piece, so it cannot come apart much' : ''}`,
          );
        } catch (x) {
          console.error(x);
          say(x.message?.startsWith('That ') ? x.message : 'That file could not be read. Export it again without Draco compression');
        }
      };
      $('#glbclear').onclick = e => {
        G.clearCustom();
        e.target.hidden = true;
      };
    }
    scope.onLeave(stopE, () => {
      G.on = {};
      G.clearCustom();
    });
  },
};
