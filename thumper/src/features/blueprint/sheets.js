/* The smaller drawings: the clutch up close, the rear wheel cut through, and speed in each gear. */
import { circle, dim, g, hatch, line, moving, n1, path, rect, set, t, text } from './draw.js';

/* ---------- clutch, upper half only ---------- */
export function drawClutch() {
  const N = 9,
    x0 = 236,
    y0 = 372, // shaft centre
    pl = i => x0 + i * 27;
  const svg = t(
    'svg',
    { viewBox: '0 0 760 452', class: 'draw clutch', role: 'img', 'aria-label': 'Upper half of a wet multi-plate clutch, cut through' },
    [
      t('defs', {}, hatch('hc1', 8) + hatch('hc2', 8, -45)),
      line(20, y0, 740, y0, 'cl'),
      /* gear and basket */
      rect(150, 26, 34, 292, 'bk', { fill: 'url(#hc1)' }),
      text(140, 60, 'Big gear,', 'tx', { 'text-anchor': 'end' }),
      text(140, 78, 'turned by the crank', 'tx', { 'text-anchor': 'end' }),
      path('M184 84H524V104H204V318H184Z', 'bk', { fill: 'url(#hc1)' }),
      text(354, 74, 'Basket', 'tx', { 'text-anchor': 'middle' }),
      /* hub and shaft */
      path(`M214 258H520V284H240V344H214Z`, 'hb', { fill: 'url(#hc2)' }),
      text(368, 306, 'Hub', 'tx', { 'text-anchor': 'middle' }),
      rect(40, 344, 560, 28, 'sh'),
      text(40, 396, 'Input shaft, to the gearbox', 'tx'),
      ...Array.from({ length: N }, (_, i) =>
        i % 2 === 0
          ? g({ 'data-m': 'p' + i }, rect(-8, 92, 16, 142, 'fp'), rect(-4, 88, 8, 150, 'sp'))
          : g({ 'data-m': 'p' + i }, rect(-4.5, 118, 9, 150, 'sp')),
      ),
      g(
        { 'data-m': 'lid' },
        path('M0 112H18V214H44V232H0Z', 'hb', { fill: 'url(#hc2)' }),
        path(Array.from({ length: 9 }, (_, i) => `${i ? 'L' : 'M'}${20 + i * 7} ${i % 2 ? 250 : 236}`).join(''), 'ln'),
        rect(78, 228, 8, 30, 'st'),
      ),
      rect(600, 352, 120, 12, 'rgd', { 'data-m': 'rod' }),
      text(640, 392, 'Push rod, from the lever', 'tx', { 'text-anchor': 'middle' }),
      path('', 'pw', { 'data-m': 'pw' }),
      g(
        { class: 'key' },
        rect(40, 424, 14, 14, 'fp'),
        text(62, 436, 'Lined plate, held by the basket', 'tx'),
        rect(330, 424, 14, 14, 'sp'),
        text(352, 436, 'Steel plate, held by the hub', 'tx'),
      ),
    ].join(''),
  );
  return {
    svg,
    bind(root) {
      const m = moving(root);
      return cl => {
        const gap = cl * 5.2;
        for (let i = 0; i < N; i++) set(m['p' + i], { transform: `translate(${n1(pl(i) + i * (gap - 14.4))} 0)` });
        const end = pl(N) + N * (gap - 14.4) - 14;
        set(m.lid, { transform: `translate(${n1(end + cl * 8)} 0)` });
        set(m.rod, { x: 598 + cl * 14 });
        const a = pl(3) + 3 * (gap - 14.4),
          full = `M167 300V94H${n1(a - 13)}V180H${n1(a)}V270H227V358H60`;
        set(m.pw, { d: cl > 0.35 ? `M167 300V94H${n1(a - 13)}V160` : full });
      };
    },
  };
}

/* ---------- rear wheel, cut through at the bottom ---------- */
export function drawWheel(b, geo) {
  const w = b.tyre.w,
    side = Math.round((b.tyre.w * b.tyre.ratio) / 100),
    rim = (b.tyre.rim * 25.4) / 2,
    R = rim + side,
    k = 0.86,
    X = 330,
    yA = 44, // axle
    yR = yA + rim * k,
    yT = yA + R * k,
    q = v => v * k,
    s = q(w) / 2,
    rw = s * 0.72;
  const load = Math.round((b.kg + 75) * 9.81 * 0.55),
    area = Math.round((load / b.kpa) * 10);
  return (
    t(
      'svg',
      {
        viewBox: `0 0 700 ${Math.round(yT + 74)}`,
        class: 'draw wheel',
        role: 'img',
        'aria-label': `Rear wheel cut through: ${w} millimetre tyre on a ${b.tyre.rim} inch rim`,
      },
      [
        t('defs', {}, hatch('hw', 6) + hatch('hx', 5, -45)),
        line(X, 10, X, yT + 30, 'cl'),
        line(40, yA, 660, yA, 'cl'),
        /* axle, hub, bearings */
        rect(X - 178, yA - 7, 330, 14, 'sh'),
        path(
          `M${X - 62} ${yA + 10}H${X + 62}V${yA + 34}H${X + 20}Q${X + 12} ${yA + 40} ${X + 11} ${yA + 60}L${X + 9} ${n1(yR - 26)}L${n1(X + rw * 0.6)} ${n1(yR - 12)}L${n1(X + rw)} ${n1(yR - 22)}V${n1(yR + 2)}H${n1(X - rw)}V${n1(yR - 22)}L${n1(X - rw * 0.6)} ${n1(yR - 12)}L${X - 9} ${n1(yR - 26)}L${X - 11} ${yA + 60}Q${X - 12} ${yA + 40} ${X - 20} ${yA + 34}H${X - 62}Z`,
          'mt',
          { fill: 'url(#hw)' },
        ),
        ...[-1, 1].map(j => rect(X + j * 48 - 11, yA + 10, 22, 15, 'br', { rx: 3 }) + circle(X + j * 48, yA + 17.5, 5, 'ln')),
        /* cush drive and sprocket */
        rect(X - 86, yA + 14, 22, 24, 'rb', { rx: 4 }),
        path(`M${X - 112} ${yA + 10}H${X - 88}V${yA + 40}H${X - 98}V${yA + 92}H${X - 106}V${yA + 40}H${X - 112}Z`, 'hb', {
          fill: 'url(#hx)',
        }),
        rect(X - 105, yA + 92, 6, 12, 'st'),
        path(`M${X - 112} ${yA + 102}h20v12h-20z`, 'ch'),
        /* disc */
        rect(X + 78, yA + 12, 7, 96, 'st'),
        /* tyre */
        path(
          `M${n1(X - rw)} ${n1(yR - 16)}C${n1(X - s * 1.04)} ${n1(yR - 4)} ${n1(X - s * 1.06)} ${n1(yR + q(side) * 0.5)} ${n1(X - s * 0.86)} ${n1(yT - q(side) * 0.24)}Q${n1(X - s * 0.5)} ${n1(yT)} ${X} ${n1(yT)}T${n1(X + s * 0.86)} ${n1(yT - q(side) * 0.24)}C${n1(X + s * 1.06)} ${n1(yR + q(side) * 0.5)} ${n1(X + s * 1.04)} ${n1(yR - 4)} ${n1(X + rw)} ${n1(yR - 16)}L${n1(X + rw - 9)} ${n1(yR - 6)}C${n1(X + s * 0.94)} ${n1(yR + 8)} ${n1(X + s * 0.92)} ${n1(yR + q(side) * 0.45)} ${n1(X + s * 0.74)} ${n1(yT - q(side) * 0.3)}Q${n1(X + s * 0.42)} ${n1(yT - 13)} ${X} ${n1(yT - 13)}T${n1(X - s * 0.74)} ${n1(yT - q(side) * 0.3)}C${n1(X - s * 0.92)} ${n1(yR + q(side) * 0.45)} ${n1(X - s * 0.94)} ${n1(yR + 8)} ${n1(X - rw + 9)} ${n1(yR - 6)}Z`,
          'ty',
        ),
        line(60, yT + 1, 640, yT + 1, 'ln'),
        path(`M60 ${yT + 1}l-8 10M${Array.from({ length: 28 }, (_, i) => `${80 + i * 20} ${n1(yT + 1)}l-8 10`).join('M')}`, 'th'),
        dim(X - s, yT + 34, X + s, yT + 34, `${w} wide`, {
          side: 20,
          from: [
            [X - s, yT - q(side) * 0.4, X - s, yT + 40],
            [X + s, yT - q(side) * 0.4, X + s, yT + 40],
          ],
        }),
        dim(X + s + 60, yR - 14, X + s + 60, yT, `${side} side wall`, { side: 8, from: [[X + rw, yR - 14, X + s + 66, yR - 14]] }),
        dim(X - s - 110, yA, X - s - 110, yT, `${Math.round(geo.Rr * 1000)} radius`, { side: -8 }),
        text(X - 128, yA + 104, 'Chain', 'tx', { 'text-anchor': 'end' }),
        text(X - 128, yA + 62, 'Sprocket', 'tx', { 'text-anchor': 'end' }),
        line(X - 124, yA + 58, X - 104, yA + 66, 'th'),
        text(X - 128, yA + 34, 'Rubber blocks', 'tx', { 'text-anchor': 'end' }),
        line(X - 124, yA + 30, X - 80, yA + 27, 'th'),
        text(X + 94, yA + 74, 'Brake disc', 'tx'),
        text(X + 94, yA + 32, 'Bearings', 'tx'),
        line(X + 90, yA + 28, X + 54, yA + 18, 'th'),
        path(`M${X - 102} ${yA + 100}V${yA + 26}H${X - 74}H${X - 30}V${yA + 32}H${X}V${n1(yT)}`, 'pw'),
      ].join(''),
    ) +
    `<p class="soft">With one 75 kg rider, roughly ${load.toLocaleString('en-IN')} N rests on the rear tyre. At ${Math.round(b.kpa / 6.895)} psi that needs about ${area} cm² of rubber on the road, smaller than your palm. All the power goes through that patch. This is an estimate: 55% of the weight on the rear, and a tyre that carries its load on air alone.</p>`
  );
}

/* ---------- road speed in each gear ---------- */
export function drawGears(a, b) {
  const W = 760,
    H = 420,
    L = 56,
    Rr = 676,
    T = 44,
    B = 364,
    top = 180,
    redMax = 10000,
    x = v => L + (v / top) * (Rr - L),
    y = r => B - (r / redMax) * (B - T);
  const fan = (q, cls) =>
    q.k.map((k, i) => {
      const v = Math.min(top, q.red * k),
        r = v / k;
      return (
        line(x(0), y(0), x(v), y(r), 'gl ' + cls) +
        (cls === 'one' ? circle(x(v), y(r), 3, 'dot one') + text(x(v) + 5, y(r) - 6, String(i + 1), 'tx num one') : '')
      );
    });
  return t(
    'svg',
    {
      viewBox: `0 0 ${W} ${H}`,
      class: 'draw chart',
      role: 'img',
      'aria-label': `Road speed against engine speed in every gear for the ${a.name}${b ? ' and the ' + b.name : ''}`,
    },
    [
      ...[0, 2, 4, 6, 8, 10].map(
        k => line(L, y(k * 1000), Rr, y(k * 1000), 'gd') + text(L - 8, y(k * 1000) + 5, String(k), 'tx num', { 'text-anchor': 'end' }),
      ),
      ...[0, 40, 80, 120, 160].map(
        v => line(x(v), T, x(v), B, 'gd') + text(x(v), B + 22, String(v), 'tx num', { 'text-anchor': 'middle' }),
      ),
      text((L + Rr) / 2, H - 8, 'Road speed, km/h', 'tx', { 'text-anchor': 'middle' }),
      text(L - 40, T - 22, 'Engine speed, thousand rpm', 'tx'),
      ...(b ? fan(b, 'two') : []),
      line(L, y(a.tRpm), Rr, y(a.tRpm), 'mk'),
      text(Rr + 6, y(a.tRpm) + 5, 'Peak pull', 'tx one'),
      ...fan(a, 'one'),
    ].join(''),
  );
}
