/* The engine cut open along the bike, looking from its right side. One unit is one millimetre, and every engine uses the
   same scale, so they can be compared by eye. Bore, stroke and compression are the maker's. Rod length and the outside
   of the castings are drawn to look right: no maker prints them. */
import { circle, dim, g, hatch, line, moving, n1, path, poly, rect, set, t, text } from './draw.js';

const PI = Math.PI,
  TW = PI * 2,
  W = 262,
  H = 452,
  X = 124, // middle of the bore
  Y = 366; // crank centre
export const PHASES = ['Power', 'Exhaust', 'Intake', 'Compression'];
/* where the piston is, in mm above the crank centre */
export const pinHeight = (th, st, rod) => st * Math.cos(th) + Math.sqrt(rod * rod - (st * Math.sin(th)) ** 2);
/* the gap left at the top so the volumes give the printed compression */
export const squish = s => s.stroke / (s.cr - 1);

export function drawEngine(id, s, { liquid, twinCam, label, was }) {
  const st = s.stroke / 2,
    rod = s.stroke * 1.72 + (twinCam ? 20 : 0),
    B = s.bore / 2,
    crown = s.bore * (twinCam ? 0.3 : 0.38), // pin to crown
    skirt = s.bore * (twinCam ? 0.22 : 0.3),
    tdc = Y - (st + rod + crown),
    bdc = tdc + s.stroke,
    deck = tdc - 1,
    wall = 7,
    foot = Y - 74,
    hid = 'h-' + id,
    web = st + 25,
    headH = twinCam ? 62 : 52,
    valves = [-1, 1].map(k => ({
      k,
      x: X + k * B * 0.46,
      a: k * (twinCam ? 17 : 19),
      r: B * (twinCam ? 0.36 : 0.42) * (k < 0 ? 1.08 : 0.94),
    }));
  const fins = [],
    reach = liquid ? 40 : 50; // how far out the stroke is measured
  if (!liquid)
    for (let y = deck + 7; y < foot - 8; y += 9) {
      const out = 27 - Math.max(0, (y - deck - 60) * 0.12);
      for (const k of [-1, 1]) fins.push(rect(k < 0 ? X - B - wall - out : X + B + wall, y, out, 2.6, 'mt', { fill: `url(#${hid})` }));
    }
  const jacket = liquid
    ? [-1, 1].map(
        k =>
          rect(k < 0 ? X - B - wall - 13 : X + B + wall, deck + 4, 13, Math.min(62, foot - deck - 14), 'wt', { rx: 4 }) +
          path(
            poly(
              [
                [X + k * (B + wall), deck],
                [X + k * (B + wall + 13), deck],
                [X + k * (B + wall + 13), foot],
                [X + k * (B + wall + 20), foot],
                [X + k * (B + wall + 20), deck],
                [X + k * (B + wall), deck],
              ],
              false,
            ),
            'ln',
          ),
      )
    : [];
  const headTop = deck - headH,
    hw = B + wall + (liquid ? 20 : 12),
    port = k => {
      const v = valves[k < 0 ? 0 : 1];
      return path(
        `M${n1(v.x - k * v.r * 0.8)} ${n1(deck - 9)}C${n1(v.x - k * 2)} ${n1(deck - 26)} ${n1(X + k * (B * 0.8))} ${n1(deck - 30)} ${n1(X + k * hw)} ${n1(deck - 33)}L${n1(X + k * hw)} ${n1(deck - 17)}C${n1(X + k * B * 0.95)} ${n1(deck - 16)} ${n1(v.x + k * v.r * 0.9)} ${n1(deck - 14)} ${n1(v.x + k * v.r * 0.8)} ${n1(deck - 6)}Z`,
        k < 0 ? 'in' : 'ex',
      );
    };
  const cams = twinCam
      ? valves.map(v => {
          /* resting on the end of the valve */
          const a = (v.a * PI) / 180,
            up = headH - 3 + 7.5;
          return [v.x + Math.sin(a) * up, deck - 5 - Math.cos(a) * up, v.k];
        })
      : [[X, headTop - 6, 0]],
    lobe = 'M-7.5 0A7.5 7.5 0 0 0 7.5 0C7 -5 4.2 -13.4 0 -13.4S-7 -5 -7.5 0Z';
  const spring = Array.from({ length: 6 }, (_, i) => line(-6, -headH + 14 - i * 3.6, 6, -headH + 12.4 - i * 3.6, 'th')).join('');
  const roof = `M${X - B} ${deck}L${n1(X - B * 0.86)} ${n1(deck - 3)}Q${X} ${n1(deck - B * (twinCam ? 0.34 : 0.44))} ${n1(X + B * 0.86)} ${n1(deck - 3)}L${X + B} ${deck}`;
  const svg = t(
    'svg',
    {
      viewBox: `0 0 ${W} ${H}`,
      class: 'draw engine',
      role: 'img',
      'aria-label': `${label}: ${s.bore} millimetre bore, ${s.stroke} millimetre stroke, drawn to scale`,
    },
    [
      t('defs', {}, hatch(hid) + t('clipPath', { id: 'c-' + id }, rect(X - B, deck - 40, B * 2, 400))),
      /* centre lines */
      line(X, 8, X, H - 4, 'cl'),
      line(X - 92, Y, X + 92, Y, 'cl'),
      /* gas above the piston, coloured by what it is doing */
      path('', 'gas', { 'data-m': 'gas' }),
      ...jacket,
      ...fins,
      ...[-1, 1].map(k => rect(k < 0 ? X - B - wall : X + B, deck, wall, foot - deck + 22, 'mt', { fill: `url(#${hid})` })),
      /* case */
      path(
        `M${X - B - wall} ${foot}L${X - B - wall - 24} ${foot}Q${X - web - 17} ${foot + 8} ${X - web - 17} ${Y - 14}A${n1(web + 17)} ${n1(web + 17)} 0 1 0 ${X + web + 17} ${Y - 14}Q${X + web + 17} ${foot + 8} ${X + B + wall + 24} ${foot}L${X + B + wall} ${foot}`,
        'ln',
      ),
      /* head */
      path(
        `${roof}L${n1(X + hw)} ${deck}L${n1(X + hw)} ${n1(headTop + 8)}Q${n1(X + hw)} ${n1(headTop)} ${n1(X + hw - 8)} ${n1(headTop)}L${n1(X - hw + 8)} ${n1(headTop)}Q${n1(X - hw)} ${n1(headTop)} ${n1(X - hw)} ${n1(headTop + 8)}L${n1(X - hw)} ${deck}Z`,
        'mt',
        { fill: `url(#${hid})` },
      ),
      port(-1),
      port(1),
      path(roof, 'ln'),
      ...valves.map(v =>
        g(
          { transform: `translate(${n1(v.x)} ${n1(deck - 5)}) rotate(${v.a})` },
          g(
            { 'data-m': v.k < 0 ? 'vi' : 've' },
            path(
              `M${n1(-v.r)} 1.5L${n1(v.r)} 1.5L${n1(v.r)} 0Q3 -3 1.7 -13L1.7 ${-headH + 4}L-1.7 ${-headH + 4}L-1.7 -13Q-3 -3 ${n1(-v.r)} 0Z`,
              'st',
            ),
            spring,
            rect(-7, -headH + 3, 14, 2.4, 'st', { rx: 1 }),
          ),
        ),
      ),
      /* cams, and the rockers a single cam needs */
      ...(twinCam
        ? cams.map(([x, y, k]) =>
            g(
              { transform: `translate(${n1(x)} ${n1(y)})` },
              circle(0, 0, 13.4, 'th dash'),
              g({ 'data-m': k < 0 ? 'ci' : 'ce' }, path(lobe, 'st'), circle(0, 0, 2.2, 'dot')),
            ),
          )
        : [
            circle(X, headTop - 6, 13.4, 'th dash'),
            g(
              { transform: `translate(${X} ${n1(headTop - 6)})` },
              g({ 'data-m': 'ci' }, path(lobe, 'st')),
              g({ 'data-m': 'ce' }, path(lobe, 'st dim')),
              circle(0, 0, 2.2, 'dot'),
            ),
            ...valves.map(v => {
              const a = (v.a * PI) / 180,
                tip = [v.x + Math.sin(a) * (headH - 4), deck - 5 - Math.cos(a) * (headH - 4)],
                pv = [X + v.k * 27, headTop - 20];
              return g(
                { 'data-m': v.k < 0 ? 'ri' : 're', 'data-x': n1(pv[0]), 'data-y': n1(pv[1]) },
                path(
                  `M${n1(X + v.k * 9)} ${n1(headTop - 19)}L${n1(pv[0])} ${n1(pv[1] - 4)}L${n1(tip[0] + v.k * 3)} ${n1(tip[1] - 3)}L${n1(tip[0] - v.k * 2)} ${n1(tip[1] + 1)}L${n1(pv[0])} ${n1(pv[1] + 4)}L${n1(X + v.k * 9)} ${n1(headTop - 13.6)}Z`,
                  'st',
                ),
                circle(pv[0], pv[1], 2.4, 'dot'),
              );
            }),
          ]),
      /* spark plug */
      path(`M${X - 3} ${n1(headTop + 2)}L${X - 3} ${n1(deck - B * 0.2)}M${X + 3} ${n1(headTop + 2)}L${X + 3} ${n1(deck - B * 0.2)}`, 'th'),
      circle(X, n1(deck - B * 0.16), 3.4, 'spark', { 'data-m': 'spark' }),
      /* crank */
      circle(X, Y, st, 'th dash'),
      g(
        { 'data-m': 'crank' },
        path(
          `M${n1(-web * Math.cos(0.3))} ${n1(web * Math.sin(0.3))}A${web} ${web} 0 0 0 ${n1(web * Math.cos(0.3))} ${n1(web * Math.sin(0.3))}L27 -4L18 ${n1(-st - 6)}A19 19 0 0 0 -18 ${n1(-st - 6)}L-27 -4Z`,
          'st',
        ),
        circle(0, 0, 14, 'ln'),
        circle(0, -st, 13, 'ln'),
      ),
      g(
        { 'data-m': 'rod' },
        path(`M-12.5 -15L-8 ${n1(-rod + 12)}A14 14 0 1 1 8 ${n1(-rod + 12)}L12.5 -15A19.5 19.5 0 1 1 -12.5 -15Z`, 'st rodf'),
        circle(0, 0, 13, 'ln'),
      ),
      g(
        { 'data-m': 'piston' },
        path(
          `M${-B + 0.8} ${n1(-crown)}L${B - 0.8} ${n1(-crown)}L${B - 0.8} ${n1(skirt)}L${n1(B - 6)} ${n1(skirt)}L${n1(B - 8)} ${n1(-crown + 14)}L${n1(-B + 8)} ${n1(-crown + 14)}L${n1(-B + 6)} ${n1(skirt)}L${-B + 0.8} ${n1(skirt)}Z`,
          'pt',
        ),
        ...[4, 8.6, 13].map((y, i) => rect(-B, -crown + y, B * 2, i === 2 ? 2.6 : 1.6, 'rg')),
        circle(0, 0, 9, 'pn'),
        circle(0, 0, 4.6, 'ln'),
      ),
      /* sizes */
      dim(X - B, headTop - (twinCam ? 38 : 40), X + B, headTop - (twinCam ? 38 : 40), `Bore ${s.bore}`, {
        side: -5,
        from: [
          [X - B, headTop - 44, X - B, deck],
          [X + B, headTop - 44, X + B, deck],
        ],
      }),
      dim(X + B + reach, tdc, X + B + reach, bdc, `${s.stroke}`, {
        side: 5,
        from: [
          [X, tdc, X + B + reach + 5, tdc],
          [X, bdc, X + B + reach + 5, bdc],
        ],
      }),
      text(X + B + reach + 5, (tdc + bdc) / 2 - 12, 'Stroke', 'tx'),
      was
        ? line(X, tdc + was.stroke, X + B + reach + 2, tdc + was.stroke, 'old') +
          text(X + B + reach + 5, tdc + was.stroke + 7, `was ${was.stroke}`, 'tx old')
        : '',
    ].join(''),
  );
  return {
    svg,
    bind(root) {
      const m = moving(root);
      /* th: crank angle since the last spark, two turns to a cycle */
      return th => {
        const h = pinHeight(th, st, rod),
          px = X + st * Math.sin(th),
          py = Y - st * Math.cos(th),
          a = Math.asin((st * Math.sin(th)) / rod),
          deg = r => n1((r * 180) / PI),
          cyc = (((th / TW) % 2) + 2) % 2,
          phase = Math.floor(cyc * 2) % 4,
          lift = (o, w) => (cyc > o && cyc < o + w ? Math.sin(((cyc - o) / w) * PI) : 0),
          li = cyc < 0.05 ? 0 : lift(0.97, 0.6),
          le = lift(0.43, 0.6);
        set(m.crank, { transform: `translate(${X} ${Y}) rotate(${deg(th)})` });
        set(m.rod, { transform: `translate(${n1(px)} ${n1(py)}) rotate(${-deg(a)})` });
        set(m.piston, { transform: `translate(${X} ${n1(Y - h)})` });
        set(m.vi, { transform: `translate(0 ${n1(li * 8)})` });
        set(m.ve, { transform: `translate(0 ${n1(le * 8)})` });
        /* a cam turns once for two turns of the crank. Its nose points at the valve when the valve is fully open */
        const face = twinCam ? [163, 197] : [-38, 38];
        set(m.ci, { transform: `rotate(${n1((cyc - 1.27) * 180 + face[0])})` });
        set(m.ce, { transform: `rotate(${n1((cyc - 0.73) * 180 + face[1])})` });
        for (const [e, l, k] of [
          [m.ri, li, -1],
          [m.re, le, 1],
        ])
          if (e) set(e, { transform: `rotate(${n1(k * l * 11)} ${e.dataset.x} ${e.dataset.y})` });
        const top = Y - h - crown;
        set(m.gas, { d: `${roof}L${X + B} ${n1(top)}L${X - B} ${n1(top)}Z`, class: 'gas g' + phase });
        m.spark.style.opacity = cyc < 0.12 ? 1 : 0;
        return phase;
      };
    },
  };
}
