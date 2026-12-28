import * as S from '../../core/stage.js';
import { BIKES, MAIN, PARTS, FAULTS } from '../../data/index.js';
import { $, $$, main, esc, nf, press1, links } from '../../ui/dom.js';
import { chips } from '../../ui/pieces.js';
import { caps } from '../../core/host.js';
import { cur, setBike, store } from '../../app/state.js';

const score = (q, t) => {
  const w = q.toLowerCase().match(/[a-z0-9]{3,}/g) || [],
    stop = new Set(['the', 'and', 'for', 'what', 'how', 'does', 'why', 'with', 'should', 'when', 'can', 'bike', 'about', 'much', 'which']);
  const x = t.toLowerCase();
  return w.filter(k => !stop.has(k)).reduce((s, k) => s + (x.includes(k) ? 2 : x.includes(k.slice(0, 5)) && k.length > 5 ? 1 : 0), 0);
};
const local = (q, id) => {
  const B = BIKES[id],
    h = [];
  B.fluids.forEach(f =>
    h.push([score(q, f.join(' ') + ' pressure tyre tire oil capacity grade') * (score(q, f[0]) ? 2 : 0.2), f[0], `${f[1]}. ${f[2]}`]),
  );
  B.service.items.forEach(s =>
    h.push([
      score(q, s[0] + ' service interval replace change when') * (score(q, s[0]) ? 1.6 : 0.1),
      s[0] + ', schedule',
      `Every ${nf(s[1])} km${s[3] ? `, first at ${nf(s[3])} km` : ''}. ${s[4] || ''}`,
    ]),
  );
  FAULTS.forEach(f => h.push([score(q, f.q + ' ' + f.k), f.q, f.d]));
  Object.values(PARTS).forEach(p => h.push([score(q, p[0]) * 1.1, p[0], `${p[2]} ${p[3]}`]));
  return h
    .filter(x => x[0] >= 2)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3);
};
export default {
  id: 'manual',
  nav: 'Manual',
  mount(scope) {
    if (BIKES[cur].extra) setBike('cb350rs');
    const V = { R: 'Replace', I: 'Inspect', C: 'Clean', L: 'Lubricate', A: 'Adjust' };
    let ctrl = null,
      hist = [];
    main.innerHTML = `<section class="band"><div class="wrap"><h1>Ask the manual</h1><p class="lede">Service, noises, fluids, warning lamps, or another bike altogether</p><div class="ask"><div id="mchips">${chips(cur, MAIN)}</div><div class="log" id="log" aria-live="polite"></div><form id="af"><input class="field" id="aq" type="text" placeholder="Why is my chain noisy after rain?" aria-label="Your question" autocomplete="off"><button class="btn" id="ab">Ask</button></form><div class="sug" id="sug"></div></div></div></section><div id="mb"></div>`;
    const sug = () => {
      $('#sug').innerHTML = [
        'What tyre pressure with a pillion?',
        'Which engine oil and how much?',
        'It clicks but will not start',
        'What is due at 12,000 km?',
        'Can I ride it to Ladakh?',
      ]
        .map(s => `<button>${s}</button>`)
        .join('');
      $$('#sug button').forEach(b => (b.onclick = () => ask(b.textContent)));
    };
    const md = (el, t) => {
      el.replaceChildren();
      let ul = null;
      t.split('\n').forEach(l => {
        l = l.replace(/^#+\s*/, '').trim();
        if (!l) {
          ul = null;
          return;
        }
        const li = /^[-*•]\s+|^\d+\.\s+/.test(l),
          n = document.createElement(li ? 'li' : 'p');
        l.replace(/^[-*•]\s+|^\d+\.\s+/, '')
          .split(/\*\*/)
          .forEach((s, i) => {
            if (!s) return;
            if (i % 2) {
              const b = document.createElement('strong');
              b.textContent = s;
              n.append(b);
            } else n.append(s);
          });
        if (li) {
          if (!ul) {
            ul = document.createElement('ul');
            el.append(ul);
          }
          ul.append(n);
        } else {
          ul = null;
          el.append(n);
        }
      });
    };
    const add = (c, t) => {
      const e = document.createElement('div');
      e.className = 'msg ' + c;
      if (t) e.textContent = t;
      $('#log').append(e);
      return e;
    };
    async function ask(q) {
      q = q.trim();
      if (!q) return;
      $('#aq').value = '';
      if (ctrl) ctrl.abort();
      add('q', q);
      const box = add('a'),
        body = document.createElement('div');
      box.append(body);
      const hits = local(q, cur),
        B = BIKES[cur];
      const showLocal = pre => {
        md(
          body,
          hits.length
            ? (pre || '') + hits.map(h => `**${h[1]}.** ${h[2]}`).join('\n\n')
            : (pre || '') +
                'Nothing in the stored manual matches that. Try a part name or a symptom, or open the official manual linked below.',
        );
      };
      body.textContent = 'Looking it up';
      box.scrollIntoView({ block: 'nearest', behavior: S.reduce ? 'auto' : 'smooth' });
      const ai = caps.ai && (await Promise.race([caps.ai, new Promise(r => setTimeout(() => r(null), 6000))]));
      if (!ai) return showLocal();
      const facts = {
        bike: B.full,
        colour: B.paintName,
        spec: B.spec,
        fluids: B.fluids,
        service: B.service,
        knownIssues: B.issues,
        others: MAIN.filter(i => i !== cur).map(i => ({
          name: BIKES[i].full,
          spec: BIKES[i].spec,
          fluids: BIKES[i].fluids,
          service: BIKES[i].service,
        })),
        faults: FAULTS.filter(f => score(q, f.q + ' ' + f.k) > 0).map(f => ({ q: f.q, stopRiding: !!f.stop, causes: f.c, do: f.d })),
      };
      const sys = `You are the workshop voice of a motorcycle site for riders in India. The rider has the ${B.full} selected. Use the JSON facts first and quote its numbers exactly. If a number is not in the facts, say it is general knowledge and tell them where to confirm it. Never invent a torque, clearance or capacity. If something is unsafe to ride with, say stop riding in the first sentence. If the question is about another bike, answer from general knowledge and say so. Plain, friendly sentences. Under 130 words unless steps are needed. Simple dashes for lists, **bold** sparingly, no headings, no emoji.\nFACTS: ${JSON.stringify(facts)}`;
      ctrl = new AbortController();
      const me = ctrl;
      hist.push({ role: 'user', content: q });
      hist = hist.slice(-7);
      while (hist[0].role !== 'user') hist.shift();
      const input = hist.map((m, i) => (i === 0 ? { role: 'user', content: sys + '\n\nQUESTION: ' + m.content } : m));
      try {
        const lim = ai.limits ? await ai.limits().catch(() => null) : null,
          web = lim?.webSearch && /price|cost|recall|launch|latest|news|\b202[5-9]\b|sales|on.?road|resale/i.test(q);
        const r = await ai(input, {
          cache: false,
          signal: ctrl.signal,
          ...(web ? { webSearch: true } : {}),
          onText: ({ text }) => md(body, text),
        });
        md(body, r.text);
        hist.push({ role: 'assistant', content: r.text });
        if (r.sources?.length) {
          const p = document.createElement('p');
          p.className = 'src';
          p.append('From the web: ');
          r.sources.slice(0, 4).forEach((s, i) => {
            if (!/^https?:/.test(s.url)) return;
            const a = document.createElement('a');
            a.href = s.url;
            a.textContent = s.title || s.url;
            a.target = '_blank';
            a.rel = 'noopener';
            if (i) p.append(', ');
            p.append(a);
          });
          box.append(p);
        }
      } catch (e) {
        hist.pop();
        if (me.signal.aborted) {
          body.textContent = 'Stopped.';
          return;
        }
        showLocal(
          e.code === 'rate_limited'
            ? 'Too many questions at once, so here is what the stored manual says.\n\n'
            : 'The assistant is not available just now, so here is what the stored manual says.\n\n',
        );
      }
    }
    $('#af').onsubmit = e => {
      e.preventDefault();
      ask($('#aq').value);
    };
    /* everything due at the same reading is one visit, so it is one entry */
    const plan = () => {
      const s = BIKES[cur].service,
        p = store.get('plan-' + cur, { odo: 7400, last: 6000, mo: 700 }),
        o = +p.odo || 0,
        l = Math.min(+p.last || 0, o),
        m = Math.max(1, +p.mo || 1),
        by = new Map();
      s.items.forEach(([n, iv, a, first, note]) => {
        let nx = first && l < first ? first : (Math.floor(l / iv) + 1) * iv;
        if (iv <= 1000 && !first) nx = l + iv;
        const k = nx <= o ? 'now' : nx;
        by.has(k) || by.set(k, []);
        by.get(k).push({ n, a, note, over: o - nx });
      });
      const ks = [...by.keys()].sort((a, b) => (a === 'now' ? -1 : b === 'now' ? 1 : a - b)),
        away = d => {
          const q = d / m;
          return q < 1.5 ? `about ${Math.max(1, Math.round(q * 4.3))} weeks away` : `about ${Math.round(q)} months away`;
        };
      $('#due').innerHTML =
        ks
          .map(
            k =>
              `<div class="when ${k === 'now' ? 'now' : ''}"><div><h3>${k === 'now' ? 'Due now' : nf(k) + ' km'}</h3>${k === 'now' ? '' : `<p class="soft">${away(k - o)}</p>`}</div><ul>${by
                .get(k)
                .map(
                  x =>
                    `<li>${V[x.a]} ${x.n.toLowerCase()}${k === 'now' ? `<span class="soft">, ${nf(x.over)} km late</span>` : ''}${x.note ? `<small>${x.note}</small>` : ''}</li>`,
                )
                .join('')}</ul></div>`,
          )
          .join('') +
        (s.time.length
          ? `<div class="when"><div><h3>By age</h3><p class="soft">whatever the distance</p></div><ul>${s.time.map(([n, mo, a]) => `<li>${V[a]} ${n.toLowerCase()} every ${mo / 12} years</li>`).join('')}</ul></div>`
          : '');
    };
    const fault = f =>
      `<details><summary>${f.q}</summary><div class="in"><p>${f.d}</p><ul>${f.c.map(c => `<li>${c}</li>`).join('')}</ul></div></details>`;
    const rest = () => {
      const B = BIKES[cur],
        p = store.get('plan-' + cur, { odo: 7400, last: 6000, mo: 700 });
      $('#mb').innerHTML =
        `<section class="band"><div class="wrap"><h2>Service planner</h2><p class="lede">Every ${nf(B.service.every)} km or ${B.service.months} months, whichever comes first. These are sample readings, so type your own.</p><div class="plan"><label for="p-odo">Odometer, km<input class="field num" id="p-odo" type="number" inputmode="numeric" min="0" value="${esc(p.odo)}"></label><label for="p-last">Last service at, km<input class="field num" id="p-last" type="number" inputmode="numeric" min="0" value="${esc(p.last)}"></label><label for="p-mo">Riding per month, km<input class="field num" id="p-mo" type="number" inputmode="numeric" min="1" value="${esc(p.mo)}"></label></div><div id="due" style="margin-top:32px"></div><p class="src">Your readings stay on this device. Assumes earlier services were done on time.</p></div></section>
    <section class="band"><div class="wrap split"><h2>Fluids and pressures</h2><div><table class="stack num"><tbody>${B.fluids.map(f => `<tr><th style="width:28%">${f[0]}</th><td style="width:34%">${f[1]}</td><td class="soft">${f[2]}</td></tr>`).join('')}</tbody></table><p class="src">From ${links(B.src)}.</p></div></div></section>
    <section class="band"><div class="wrap"><h2>Something is wrong</h2><div class="two"><div><h3 style="color:var(--bad)">Stop riding first</h3>${FAULTS.filter(
      f => f.stop,
    )
      .map(fault)
      .join('')}</div><div><h3>Can usually wait until home</h3>${FAULTS.filter(f => !f.stop)
      .map(fault)
      .join('')}</div></div></div></section>
    <section class="band"><div class="wrap split"><h2>Often reported on the ${B.name}</h2><div><ul class="lines">${B.issues.map(x => `<li>${x}</li>`).join('')}</ul><p class="src">Commonly reported by owners. Yours may have none of them.</p></div></div></section>`;
      ['odo', 'last', 'mo'].forEach(
        k =>
          ($('#p-' + k).oninput = () => {
            store.set('plan-' + cur, { odo: $('#p-odo').value, last: $('#p-last').value, mo: $('#p-mo').value });
            plan();
          }),
      );
      plan();
      sug();
    };
    $('#mchips').onclick = e => {
      const b = e.target.closest('[data-bike]');
      if (!b) return;
      setBike(b.dataset.bike);
      press1($('#mchips'), 'bike', cur);
      hist = [];
      rest();
    };
    rest();
    scope.onLeave(() => ctrl && ctrl.abort());
  },
};
