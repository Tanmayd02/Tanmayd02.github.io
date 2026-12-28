/* Bits of markup and pictures used by more than one section. */
import { PARTS, SYSTEMS } from '../data/parts.js';
import { GARAGE } from '../data/garage.js';
import { REAL } from '../data/owners.js';
import { BIKES } from '../data/bikes.js';
import { bike, paints } from '../models/bikes.js';
import { press } from '../features/wallpapers/press.js';
import * as S from '../core/stage.js';
import { icon } from './icons.js';
import { $$ } from './dom.js';

export const chips = (sel, ids = GARAGE, attr = 'bike') =>
  `<div class="chips">${ids.map(i => `<button class="chip" data-${attr}="${i}" aria-pressed="${i === sel}" style="--m:${BIKES[i].mark}">${BIKES[i].name}</button>`).join('')}</div>`;
/* the number each part carries in the garage list and on its callout */
export const numbers = id => {
  const has = bike(id).parts,
    m = {};
  let n = 0;
  SYSTEMS.forEach(s =>
    Object.entries(PARTS).forEach(([k, p]) => {
      if (p[1] === s && has[k]) m[k] = ++n;
    }),
  );
  return m;
};
/* a ruler of when an engine fires over two turns */
export const fire = e =>
  `<svg class="fire" viewBox="0 0 128 24" role="img" aria-label="Fires at ${e.fire.join(', ')} degrees"><path d="M2 18.5H126M2 15v7M64 16v5M126 15v7" fill="none"/>${e.fire.map(d => `<line x1="${2 + (d / 720) * 124}" x2="${2 + (d / 720) * 124}" y1="4" y2="18"/>`).join('')}</svg>`;
export const shot = (id, parts, w, h, dir) => {
  const c = press(id, 'bits', w * 2, h * 2, { name: false, parts, dir });
  return c ? c.toDataURL('image/webp', 0.9) : '';
};
const sides = {};
/* a cut-out side view, kept because it takes a moment to draw */
export const side = (id, w, h) => {
  const k = id + w + JSON.stringify(paints[id] || 0);
  if (sides[k]) return sides[k];
  const c = press(id, 'cut', w * 2, h * 2, { name: false });
  return (sides[k] = c ? c.toDataURL('image/webp', 0.9) : '');
};
/* pictures one at a time, so the page never freezes while eight bikes are drawn */
export const fillSides = async (root, w, h) => {
  if (!S.init()) return;
  for (const id of [...new Set($$('[data-side]', root).map(m => m.dataset.side))]) {
    await new Promise(q => setTimeout(q, 16));
    if (!root.isConnected) return;
    const u = side(id, w, h);
    $$(`[data-side="${id}"]`, root).forEach(m => (m.src = u));
  }
};
/* Other people's real work: opened only on a tap, so nothing outside loads until asked. Claude's viewer blocks frames, so there it is a link. */
export const realBand = id => {
  const q = REAL[id],
    out = !!window.claude?.use,
    tile = (name, page, embed, act) =>
      out
        ? `<a class="btn ghost" href="${page}" target="_blank" rel="noopener">${act}</a>`
        : `<button class="frame" data-embed="${embed}" data-name="${name}">${icon('play')}<span>${act}</span></button>`;
  return `<section class="band"><div class="wrap split"><div><h2>What owners report</h2><p class="lede">From owner posts, reviews and recall notices. It shows what to look for, not how common a fault is.</p></div><ul class="lines">${q.issues.map(([h, t, n, u]) => `<li><h3>${h}</h3><p>${t}</p><p class="src"><a href="${u}" target="_blank" rel="noopener">${n}</a></p></li>`).join('')}</ul></div></section>
    <section class="band"><div class="wrap"><h2>The real bike</h2><div class="reals">${q.model ? `<div>${tile(q.model[0], `https://sketchfab.com/models/${q.model[1]}/embed`, `https://sketchfab.com/models/${q.model[1]}/embed?autostart=1&ui_theme=dark`, 'Open the detailed 3D model')}<p class="src"><a href="https://sketchfab.com/models/${q.model[1]}/embed" target="_blank" rel="noopener">${q.model[0]}</a>. ${q.model[2]}</p></div>` : ''}<div>${tile(q.video[1], `https://www.youtube.com/watch?v=${q.video[0]}`, `https://www.youtube-nocookie.com/embed/${q.video[0]}?autoplay=1`, 'Hear the real exhaust')}<p class="src"><a href="https://www.youtube.com/watch?v=${q.video[0]}" target="_blank" rel="noopener">${q.video[1]}</a>, on YouTube</p></div></div></div></section>`;
};
