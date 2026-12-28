/* The map of the chai run: the same coordinates the ride is built from, so the dot is always where the bike is. */
import { CREDIT, FROM, MARKS, PATHS, ROADS, TO } from '../../data/gurgaon.js';
import { layRoad, metres } from './roads.js';

const n = v => Math.round(v),
  dots = l => 'M' + l.map(p => `${n(p[0])} ${n(p[1])}`).join('L');
const laid = {};
export const wayOf = (from, to) => `${from}-${to}`;
export const roadOf = way => (laid[way] ??= layRoad(PATHS[way]));
export const kmOf = way => (roadOf(way).length / 1000).toFixed(1);

/* small: the corner map while riding, zoomed on the bike and without words */
export function mapSVG(way, small = false) {
  const road = roadOf(way),
    line = road.pts.filter((_, i) => i % 3 === 0).concat([road.pts.at(-1)]),
    xs = line.map(p => p[0]),
    ys = line.map(p => p[1]);
  let x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  /* always some town around the route, in the shape of the card */
  const pad = Math.max(360, Math.max(x1 - x0, y1 - y0) * (small ? 0.12 : 0.15)),
    W0 = x1 - x0 + pad * 2,
    H0 = y1 - y0 + pad * 2,
    shape = small ? 1 : 1.25,
    W = Math.max(W0, H0 * shape),
    H = W / shape;
  x0 = (x0 + x1) / 2 - W / 2;
  y0 = (y0 + y1) / 2 - H / 2;
  const u = W / (small ? 150 : innerWidth < 760 ? 350 : 520), // one unit on the card
    others = [...new Set(Object.values(PATHS))].map(p => `<path class="rd" d="${dots(layRoad(p).pts.filter((_, i) => i % 4 === 0))}"/>`),
    [f, t] = way.split('-'),
    inside = ([x, y]) => x > x0 + 20 * u && x < x0 + W - 20 * u && y > y0 + 14 * u && y < y0 + H - 14 * u,
    pin = (p, name, sub, cls) => {
      const [x, y] = metres(p),
        /* the name goes on the side the road does not take */
        near = line[Math.round((line.length - 1) * (cls === 'a' ? 0.12 : 0.88))][0],
        flip = near > x ? x > x0 + W * 0.3 : x > x0 + W * 0.78;
      return `<g class="${cls}"><circle cx="${n(x)}" cy="${n(y)}" r="${6 * u}"/>${small ? '' : `<text x="${n(x + (flip ? -12 : 12) * u)}" y="${n(y + 1 * u)}" font-size="${15 * u}"${flip ? ' text-anchor="end"' : ''}>${name}<tspan class="sub" x="${n(x + (flip ? -12 : 12) * u)}" dy="${15 * u}" font-size="${12 * u}">${sub}</tspan></text>`}</g>`;
    },
    word = (name, p, side) => {
      const q = metres(p);
      return inside(q) && (side === 'end' || q[0] + (12 + name.length * 6.6) * u < x0 + W)
        ? `<text class="mk" x="${n(q[0] + (side === 'end' ? -9 : 9) * u)}" y="${n(q[1] + 4 * u)}" font-size="${12 * u}" text-anchor="${side}">${name}</text>`
        : '';
    };
  /* names of places left of their dot, names of roads right of the road */
  const extra = small
    ? ''
    : ROADS.filter(r => r.name)
        .map(r => word(r.name, r.at, 'start'))
        .join('') +
      MARKS.map(([name, lon, lat]) => {
        const q = metres([lon, lat]);
        return inside(q) ? `<circle class="mkd" cx="${n(q[0])}" cy="${n(q[1])}" r="${2.6 * u}"/>` + word(name, [lon, lat], 'end') : '';
      }).join('') +
      word('NH-48', [77.057, 28.467], 'start') +
      (t === 'dhaba' ? word('Sohna Road', [77.0386, 28.423], 'start') : '');
  return `<svg class="map" viewBox="${n(x0)} ${n(y0)} ${n(W)} ${n(H)}" style="--u:${u}" role="img" aria-label="Map of the ride from ${FROM[f].name} to ${TO[t].name}, ${kmOf(way)} kilometres">
  ${ROADS.map(r => `<path class="rd" d="${dots(r.pts.map(metres))}"/>`).join('')}${others.join('')}
  <path class="go" d="${dots(line)}"/>${extra}${pin(FROM[f].at, FROM[f].name, FROM[f].place, 'a')}${pin(TO[t].at, TO[t].name, TO[t].place, 'b')}
  ${small ? `<g data-me><path d="M${9 * u} 0L${-6 * u} ${6 * u}L${-3 * u} 0L${-6 * u} ${-6 * u}Z"/></g>` : ''}</svg>`;
}
export const credit = `<a href="${CREDIT[1]}" target="_blank" rel="noopener">${CREDIT[0]}</a>`;
