/* The side panel: the parts tree, one part, paint, figures, and see inside. Each function returns markup; the wiring
   for the ones with controls sits next to it. */
import { FINISHES, ZONE, hex, parseHex } from './swatches.js';
import { PARTS } from '../../data/parts.js';
import { BIKES } from '../../data/bikes.js';
import { ASSEMBLIES, ONLY, GLASS, assemblyOf } from '../../data/assemblies.js';
import { factFor, sheetFor } from '../../data/facts.js';
import { paints, repaint } from '../../models/bikes.js';
import { icon } from '../../ui/icons.js';
import { $, $$, links, nf, say } from '../../ui/dom.js';
import { chainOf } from '../../data/drivetrain.js';

/* parts are numbered in tree order; the same number is on the callout */
export const numbered = parts => {
  const n = {};
  let i = 0;
  for (const a of ASSEMBLIES) for (const [, l] of a.groups) for (const p of l) if (parts[p]) n[p] = ++i;
  return n;
};

/* ---------- parts tree ---------- */
export function tree(G, N, { query = '', open = new Set() } = {}) {
  const q = query.trim().toLowerCase(),
    hit = p => !q || `${N[p]} ${PARTS[p].join(' ')}`.toLowerCase().includes(q),
    off = p => G.hidden.has(p) || (G.only && !G.only.has(p));
  const eye = (ids, name) => {
    const gone = ids.every(p => G.hidden.has(p));
    return `<button class="eye" data-eye="${ids.join(' ')}" aria-pressed="${gone}" aria-label="${gone ? 'Show' : 'Hide'} ${name}" title="${gone ? 'Show' : 'Hide'}">${icon(gone ? 'eye-off' : 'eye')}</button>`;
  };
  const html = ASSEMBLIES.map(a => {
    const all = a.groups.map(([g, l]) => [g, l.filter(p => N[p])]).filter(g => g[1].length),
      ids = all.flatMap(g => g[1]);
    if (!ids.length) return '';
    const found = all.map(([g, l]) => [g, l.filter(hit)]).filter(g => g[1].length);
    if (!found.length) return '';
    const isOpen = !!q || open.has(a.id);
    return `<li><div class="asm"><button class="fold" data-fold="${a.id}" aria-expanded="${isOpen}">${icon('chevron-right')}<span>${a.name}</span><i>${ids.length}</i></button><button class="eye" data-solo="${a.id}" aria-label="Show only ${a.name}" title="Show only this">${icon('focus')}</button>${eye(ids, a.name)}</div><div ${isOpen ? '' : 'hidden'}>${found
      .map(
        ([g, l]) =>
          `${all.length > 1 ? `<h4>${g}</h4>` : ''}<ul>${l
            .map(
              p =>
                `<li class="${off(p) ? 'off' : ''}"><button data-part="${p}"><span>${N[p]}</span>${PARTS[p][0]}</button>${eye([p], PARTS[p][0])}</li>`,
            )
            .join('')}</ul>`,
      )
      .join('')}</div></li>`;
  }).join('');
  return html || '<li class="none">No part by that name on this bike</li>';
}
export const presets = G =>
  ONLY.filter(([, ids]) => ids.some(p => G.bike.parts[p]))
    .map(([n]) => `<button data-only="${n}" aria-pressed="${G.onlyName === n}">${n}</button>`)
    .join('');

/* ---------- one part ---------- */
export function card(G, id, bike, N) {
  const [name, , what, care, wrong] = PARTS[id],
    fact = factFor(bike, id, G.bike.geo),
    a = assemblyOf[id];
  return `<button class="back" id="pback">${icon('chevron-right')}All parts</button>
<p class="crumb"><span class="num">${N[id]}</span>${a ? a.name : ''}</p><h3>${name}</h3><p>${what}</p>
<div class="row tools"><button class="btn ghost sm" data-act="solo">${icon('focus')}Only this</button><button class="btn ghost sm" data-act="hide">${icon('eye-off')}Hide</button></div>
<dl>${fact ? `<dt>On the ${BIKES[bike].name}</dt><dd>${fact}</dd>` : ''}<dt>Looking after it</dt><dd>${care}</dd><dt>What goes wrong</dt><dd>${wrong}</dd></dl>`;
}

/* ---------- figures ---------- */
export const figures = id => {
  const B = BIKES[id];
  return `<h3>Figures</h3>${sheetFor(id)
    .map(
      ([g, rows]) =>
        `<h4>${g}</h4><table class="fig"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`,
    )
    .join(
      '',
    )}<p class="src">${B.extra ? 'Maker figures from general knowledge, not re-checked against a brochure.' : `From ${links(B.src)}.`}</p>`;
};

/* ---------- paint ---------- */
export function paintShop(root, G, id, scope, zone = 'paint') {
  const base = G.bike.base,
    zones = G.bike.zones.filter(z => ZONE[z]),
    [key, label, swatches, follows] = ZONE[zone],
    now = () => paints[id] || {},
    shown = z => {
      const [k, , , f] = ZONE[z];
      const own = base[z]; // a factory colour of its own; without one, some areas follow the tank
      return now()[k] || (f && own === undefined ? now().color : null) || hex(z === 'paint' || own === undefined ? base.color : own);
    },
    value = shown(zone),
    tank = now().color || hex(base.color),
    follow = follows && (now()[key] ? now()[key] === tank : base[zone] === undefined);
  root.innerHTML = `<h3>Paint</h3><p class="soft">Kept on this device, and used in the ride, wallpapers and the .glb file</p>
<h4>Where</h4><div class="zones">${zones.map(z => `<button data-zone="${z}" aria-pressed="${z === zone}"><i style="background:${shown(z)}"></i>${ZONE[z][1]}</button>`).join('')}</div>
<h4>${label} colour</h4><div class="sw">${swatches.map(([h, n]) => `<button data-k="${key}" data-v="${h}" style="background:${h}" aria-label="${n}" title="${n}" aria-pressed="${!follow && value.toLowerCase() === h}"></button>`).join('')}</div>
<div class="own"><input type="color" id="pc" value="${value}" aria-label="Pick any colour"><input class="field num" id="phex" value="${value}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Colour code">${follows ? `<button data-same aria-pressed="${follow}">Same as tank</button>` : ''}</div>
${['paint', 'panel', 'guard'].includes(zone) ? `<h4>Finish</h4><div class="seg">${FINISHES.map(([v, n]) => `<button data-k="finish" data-v="${v}" aria-pressed="${(now().finish || '') === v}">${n}</button>`).join('')}</div>` : ''}
<div class="row tools"><button class="btn ghost sm" id="pcmp">${icon('eye')}Hold for factory</button><button class="btn ghost sm" id="preset">${icon('rotate-ccw')}${BIKES[id].paintName}</button></div>`;

  const apply = change => {
    const o = { color: hex(base.color), ...now(), ...change };
    for (const k in o) if (o[k] === undefined || o[k] === null || (k === 'finish' && !o[k])) delete o[k];
    repaint(id, o);
    G.repainted(o.color);
  };
  const again = z => paintShop(root, G, id, scope, z);
  root.onclick = e => {
    const z = e.target.closest('[data-zone]'),
      k = e.target.closest('[data-k]');
    if (z) again(z.dataset.zone);
    else if (k) {
      apply({ [k.dataset.k]: k.dataset.v });
      again(zone);
      $(`[data-k="${k.dataset.k}"][data-v="${k.dataset.v}"]`, root)?.focus();
    } else if (e.target.closest('[data-same]')) {
      apply({ [key]: base[zone] === undefined ? undefined : tank });
      again(zone);
    } else if (e.target.closest('#preset')) {
      repaint(id, null);
      G.repainted(BIKES[id].mark);
      again(zone);
      say('Back to factory paint');
    }
  };
  $('#pc').oninput = e => {
    apply({ [key]: e.target.value });
    $('#phex').value = e.target.value;
    $(`[data-zone="${zone}"] i`, root).style.background = e.target.value;
    $$('.sw button', root).forEach(q => q.setAttribute('aria-pressed', q.dataset.v === e.target.value));
  };
  $('#phex').onchange = e => {
    const h = parseHex(e.target.value);
    if (!h) {
      say('Use a colour code like #9d0a14');
      e.target.value = shown(zone);
      return;
    }
    apply({ [key]: h });
    again(zone);
  };
  /* hold to compare; letting go anywhere brings your paint back */
  const b = $('#pcmp');
  let held = false;
  const show = v => {
    if (held === v) return;
    held = v;
    G.bike.setPaint(v ? null : paints[id]);
    G.repainted(v ? BIKES[id].mark : now().color || BIKES[id].mark);
    b.setAttribute('aria-pressed', v);
  };
  b.onpointerdown = e => {
    try {
      b.setPointerCapture(e.pointerId);
    } catch {}
    show(true);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = b.onblur = () => show(false);
  b.onkeydown = e => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), show(true));
  b.onkeyup = () => show(false);
  b.oncontextmenu = e => e.preventDefault();
  root.release = () => show(false); // the form redraws itself, so callers always reach the latest one
  return () => root.release();
}

/* ---------- see inside ---------- */
const STROKES = [
  ['Power', 'The spark lights the mixture. Burning gas shoves the piston down: the only stroke that pushes the bike.'],
  ['Exhaust', 'The piston comes back up and sweeps the burnt gas out past the open exhaust valve.'],
  ['Intake', 'The piston drops and draws in fresh air and petrol through the intake valve.'],
  ['Compression', 'Both valves shut. The piston squeezes the mixture to about a tenth of its volume.'],
];
/* what each stage does to speed and turning force, with the engine at its strongest */
export function powerPath(G, id) {
  const { spec: s, ratios: r } = BIKES[id],
    d = G.bike.drive,
    n = d.gear,
    open = d.clutch > 0.5,
    c = chainOf(r, open ? 0 : n, s.tRpm, s.nm, G.bike.geo.Rr),
    row = (name, note, a, off) =>
      `<li${off ? ' class="off"' : ''}><div><b>${name}</b><p>${note}</p></div><span>${off ? 'Still' : `${nf(Math.round(a.rpm))} rpm<br>${nf(Math.round(a.nm))} Nm`}</span></li>`;
  return (
    [
      row('Crankshaft', 'The piston pushes it round', c.crank),
      row(
        'Clutch',
        open ? 'Plates apart: nothing passes' : `Plates pressed together, geared down ${r.primary.toFixed(2)} to 1`,
        c.input,
        open,
      ),
      row('Gearbox', n ? `Gear ${n}: ${r.g[n - 1].toFixed(2)} to 1` : 'Neutral: no gear is locked to its shaft', c.output, open || !n),
      row('Rear tyre', `The chain gears it down ${r.final.toFixed(2)} to 1`, c.wheel, open || !n),
    ].join('') +
    (c.push
      ? `<li class="sum"><div><b>Push on the road</b></div><span>${nf(Math.round(c.push))} N at ${Math.round(c.kmh)} km/h</span></li>`
      : '')
  );
}
/* places to look from: name, middle (from a point the drivetrain knows, plus a nudge), direction, distance */
export const SIGHTS = [
  ['path', 'Piston to tyre', 'output', [-0.2, 0.06, 0], [-0.32, 0.5, -1], 2.7],
  ['clutch', 'Clutch', 'clutch', [0.04, 0, 0], [0.75, 0.3, 1], 0.95],
  ['gearbox', 'Gearbox', 'output', [0, 0.01, 0], [-0.55, 0.75, -0.75], 0.75],
  ['wheel', 'Rear wheel', 'axle', [0.05, 0.02, 0], [0.45, 0.3, -1], 1.55],
  ['engine', 'Whole engine', 'crank', [-0.02, 0.14, 0], [0.5, 0.22, 1], 1.9],
];
export const inside = (
  G,
  pace,
  clear,
  id,
  see,
) => `<button class="back" id="pback">${icon('chevron-right')}All parts</button><h3>See inside</h3>
<h4>Follow the power</h4><p class="soft">Pick a gear. The lit pair is the one carrying the drive.</p>
<div class="gearbar" role="group" aria-label="Gear">${['N', ...BIKES[id].ratios.g.map((_, i) => i + 1)].map((g, i) => `<button data-gear="${i}" aria-pressed="${G.bike.drive.gear === i}">${g}</button>`).join('')}</div>
<button class="btn ghost" id="lever" aria-pressed="false">Pull the clutch</button>
<h4>Look at</h4><div class="pills" role="group" aria-label="Look at">${SIGHTS.map(([k, n]) => `<button data-see="${k}" aria-pressed="${see === k}">${n}</button>`).join('')}</div>
<ol class="flow" id="flow" aria-live="polite">${powerPath(G, id)}</ol>
<p class="soft">With the engine at ${nf(BIKES[id].spec.tRpm)} rpm, its strongest. Friction is left out.</p>
<p><a href="#blueprint">Open the full blueprint</a></p>
<h4>Turn to glass</h4><div class="pills">${GLASS.map(g => `<button data-glass="${g.id}" aria-pressed="${G.glass?.includes(g.id) || false}">${g.name}</button>`).join('')}</div>
<div class="slide"><label for="clr">Clearness</label><input type="range" id="clr" min="0" max="100" value="${Math.round(clear * 100)}"></div>
<h4>Four strokes</h4><p class="soft">Two turns of the crank for every push</p><ol class="four">${STROKES.map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join('')}</ol>
<div class="slide"><label for="pace">Speed</label><input type="range" id="pace" min="0" max="100" value="${Math.round((pace / 9) * 100)}"></div>`;
