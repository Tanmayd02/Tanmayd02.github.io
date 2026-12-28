/* How much this device draws, and a test that finds out what it can take. */
import { LEVELS, NAMES } from '../../core/quality.js';
import { quality } from '../../app/graphics.js';
import { store } from '../../app/state.js';
import { $, esc, main, press1, say } from '../../ui/dom.js';
import { SCENES, good, text } from './report.js';
import { note } from './state.js';

const SAYS = {
  auto: () => `Picked for this device: ${NAMES[quality.auto]}`,
  performance: () => 'Softer picture, small shadows. For older phones and long rides',
  balanced: () =>
    quality.touch ? 'Sharp picture, medium shadows' : 'Sharp picture, medium shadows, bike mirrored in the floor, glow round bright lamps',
  quality: () =>
    quality.touch
      ? 'Sharpest picture, large shadows, finest model of the CB350RS'
      : 'Sharpest picture, large shadows, finest model of the CB350RS, a road that blurs with speed and mirrors the street in the rain',
};
const cell = r =>
  r ? `<td${good(r, quality.touch) ? '' : ' class="slow"'}>${r.fps} <span class="soft">(${r.low})</span></td>` : '<td>–</td>';

const results = r => `<h2>Last test</h2>
<p class="soft" style="margin-top:8px">${esc(new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}. First bike on screen after ${(r.first / 1000).toFixed(1)} s${r.kb > 100 ? `, ${(r.kb / 1000).toFixed(1)} MB downloaded` : ', from the cache'}. ${esc(r.card)}.</p>
<div class="scroll"><table class="speed"><thead><tr><th>Frames a second</th>${Object.values(SCENES)
  .map(n => `<th>${n}</th>`)
  .join('')}<th>Graphics memory</th></tr></thead><tbody>${LEVELS.filter(l => r.levels[l])
  .map(l => {
    const q = r.levels[l];
    return `<tr><th>${NAMES[l]}</th>${
      q.stopped
        ? `<td class="slow" colspan="${Object.keys(SCENES).length + 1}">The page stopped here: too much for this device</td>`
        : Object.keys(SCENES)
            .map(s => cell(q[s]))
            .join('') + `<td>${q.memory ? `${Math.round(q.memory)} MB` : '–'}</td>`
    }</tr>`;
  })
  .join('')}</tbody></table></div>
<p class="soft" style="margin-top:16px">In brackets: the slowest moments. 60 is as smooth as most screens show. Best level here: ${NAMES[r.advice]}, and Auto now uses it.</p>
<div class="row" style="margin-top:24px"><button class="btn" id="q-copy">Copy the report</button></div>`;

export default {
  id: 'graphics',
  nav: 'Graphics',
  mount(scope) {
    const r = store.get('speed', null);
    main.innerHTML = `<section class="band"><div class="wrap"><h1>Graphics</h1><p class="lede">How much this device draws in the garage and on the road</p>
<div class="levels" id="q-levels">${['auto', ...LEVELS]
      .map(l => `<button data-level="${l}" aria-pressed="${quality.choice === l}"><b>${NAMES[l]}</b><small>${SAYS[l]()}</small></button>`)
      .join(
        '',
      )}</div>${quality.touch ? `<label class="check" for="q-try" style="margin-top:24px"><input type="checkbox" id="q-try"${quality.extras ? ' checked' : ''}>Try the computer effects at Quality</label><p class="soft">Glow round lamps and a road that blurs with speed. Run the speed test with and without</p>` : ''}</div></section>
<section class="band"><div class="wrap"><h2>Speed test</h2><p class="soft" style="margin-top:8px">Runs the garage and the ride by itself at each level, for about a minute and a half. Keep the page open and leave the screen alone. Nothing is sent anywhere.</p>
<div class="row" style="margin-top:24px"><button class="btn lg" id="q-go">Start the test</button></div></div></section>
${r ? `<section class="band"><div class="wrap" id="q-last">${results(r)}</div></section>` : ''}`;
    $('#q-levels').onclick = e => {
      const b = e.target.closest('[data-level]');
      if (!b) return;
      quality.choose(b.dataset.level);
      press1($('#q-levels'), 'level', quality.choice);
    };
    if (quality.touch) $('#q-try').onchange = e => quality.try(e.target.checked);
    scope.onLeave(quality.onChange(() => ($('[data-level=auto] small').textContent = SAYS.auto())));
    $('#q-go').onclick = () => {
      if (!note({ levels: {} })) return say('This browser does not let the page keep notes, so the test cannot run');
      history.replaceState(null, '', '#garage');
      location.reload();
    };
    if (r)
      $('#q-copy').onclick = async () => {
        const t = text(r);
        try {
          await navigator.clipboard.writeText(t);
          say('Report copied');
        } catch {
          /* no permission: show it, ready to be copied by hand */
          const a = document.createElement('textarea');
          a.className = 'field';
          a.style.cssText = 'margin-top:16px;height:260px;font-size:14px';
          a.readOnly = true;
          a.value = t;
          $('#q-copy').parentNode.after(a);
          a.select();
        }
      };
  },
};
