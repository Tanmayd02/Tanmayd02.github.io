/* Small helpers for technical drawings. Everything returns SVG markup; moving pieces are found again by data-m. */
export const n1 = v => Math.round(v * 10) / 10;
const attrs = o =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? Math.round(v * 100) / 100 : v}"`)
    .join('');
export const t = (name, o = {}, inner = '') => `<${name}${attrs(o)}>${inner}</${name}>`;
export const line = (x1, y1, x2, y2, c = 'ln', o = {}) => t('line', { x1, y1, x2, y2, class: c, ...o });
export const rect = (x, y, width, height, c = 'ln', o = {}) => t('rect', { x, y, width, height, class: c, ...o });
export const circle = (cx, cy, r, c = 'ln', o = {}) => t('circle', { cx, cy, r, class: c, ...o });
export const path = (d, c = 'ln', o = {}) => t('path', { d, class: c, ...o });
export const text = (x, y, s, c = 'tx', o = {}) => t('text', { x, y, class: c, ...o }, s);
export const g = (o, ...kids) => t('g', o, kids.join(''));
export const poly = (pts, close = true) => 'M' + pts.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L') + (close ? 'Z' : '');
/* a measured length: two arrow heads, thin lines out to it, and the number on the line */
export function dim(x1, y1, x2, y2, label, { side = 0, size = 4, from, cls = '' } = {}) {
  const L = Math.hypot(x2 - x1, y2 - y1),
    ux = (x2 - x1) / L,
    uy = (y2 - y1) / L,
    head = (x, y, s) =>
      poly([
        [x, y],
        [x + s * (ux * size - uy * size * 0.32), y + s * (uy * size + ux * size * 0.32)],
        [x + s * (ux * size + uy * size * 0.32), y + s * (uy * size - ux * size * 0.32)],
      ]),
    vertical = Math.abs(ux) < 0.5,
    mx = (x1 + x2) / 2,
    my = (y1 + y2) / 2;
  return g(
    { class: 'dm ' + cls },
    ...(from || []).map(([a, b, c, d]) => line(a, b, c, d, 'th')),
    line(x1, y1, x2, y2, 'th'),
    path(head(x1, y1, 1), 'ar'),
    path(head(x2, y2, -1), 'ar'),
    text(vertical ? mx + side : mx, vertical ? my : my + side, label, 'tx num', {
      'text-anchor': vertical ? (side < 0 ? 'end' : 'start') : 'middle',
      'dominant-baseline': vertical ? 'middle' : undefined,
    }),
  );
}
/* the slanted lines that mean "cut through solid metal" */
export const hatch = (id, gap = 3.2, angle = 45) =>
  t(
    'pattern',
    { id, width: gap, height: gap, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${angle})` },
    line(0, 0, 0, gap, 'ht'),
  );
export const moving = root => Object.fromEntries([...root.querySelectorAll('[data-m]')].map(e => [e.dataset.m, e]));
export const set = (e, o) => {
  for (const k in o) e.setAttribute(k, typeof o[k] === 'number' ? Math.round(o[k] * 100) / 100 : o[k]);
};
