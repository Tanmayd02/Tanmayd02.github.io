/* The way of the power, seen from above with the shafts laid flat: crank at the top, rear tyre at the bottom, the bike's
   right side on the right. Every gear is drawn from its tooth count and touches the one it drives. */
import { circle, g, hatch, line, moving, n1, path, poly, rect, set, t, text } from './draw.js';

const TW = Math.PI * 2,
  W = 1120,
  H = 806,
  C = 430, // middle of the bike
  yC = 118, // crank
  P = 158, // crank to input shaft
  G = 128, // input to output shaft
  yI = yC + P,
  yO = yI + G,
  yR = 660, // rear axle
  zP = 668, // the gears between crank and clutch
  SP = 128, // chain line
  nf = n => Math.round(n).toLocaleString('en-IN');

/* a gear seen edge on, with its teeth as lines that roll past */
const wheel = (key, x, y, r, w, cls = '') =>
  g(
    { class: 'gw ' + cls, 'data-m': key },
    rect(x - w / 2, y - r, w, r * 2, 'gb', { rx: 2 }),
    path('', 'gt', { 'data-m': key + 't' }),
    rect(x - w / 2, y - 7, w, 14, 'gh'),
  );
const teeth = (x, y, r, w, n, a) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const q = (((a + i / n) % 1) + 1) % 1;
    if (q > 0.5) continue; // the far side
    const v = y - Math.cos(q * TW) * r;
    d += `M${x - w / 2} ${n1(v)}H${x + w / 2}`;
  }
  return d;
};
export function drawPower(id, { spec: s, ratios: R, name }, D, tyre) {
  const [p1, p2] = D.primary.teeth,
    r1 = (P * p1) / (p1 + p2),
    r2 = P - r1,
    pairs = D.gears.teeth,
    n = pairs.length,
    pitch = 25,
    x0 = C + (n * 3 * pitch) / 4 - 6,
    slot = i => x0 - (Math.floor(i / 2) * 3 + (i % 2) * 2) * pitch,
    ringAt = k => x0 - (k * 3 + 1) * pitch,
    rings = Math.ceil(n / 2),
    gears = pairs.map(([a, b], i) => ({ x: slot(i), a, b, ra: (G * a) / (a + b), rb: (G * b) / (a + b) })),
    f = D.final.teeth || [16, 40],
    rF = 26,
    rR = (rF * f[1]) / f[0],
    rb = Math.min(r2 * 0.72, 74),
    tw = tyre.w * 3.1,
    N = 9;
  const plate = i => zP + 26 + i * 6.2;
  const svg = t(
    'svg',
    {
      viewBox: `0 0 ${W} ${H}`,
      class: 'draw power',
      role: 'img',
      'aria-label': `How the ${name} carries power from the piston to the rear tyre, seen from above`,
    },
    [
      t('defs', {}, hatch('hp', 7) + hatch('hq', 5, -45)),
      line(C, 16, C, H - 14, 'cl'),
      text(C + 8, 30, 'Middle of the bike', 'tx sm'),
      /* piston and crank */
      circle(C, yC, s.bore * 1.1, 'th dash'),
      ...[-1, 1].map(k => rect(C + k * 34 - 15, yC - 62, 30, 124, 'st', { rx: 5 })),
      rect(C - 20, yC - 13, 40, 26, 'st rodf', { 'data-m': 'pin' }),
      rect(C + 49, yC - 9, zP - C - 49 + 26, 18, 'sh'),
      rect(C - 190, yC - 9, 141, 18, 'sh'),
      rect(C - 214, yC - 40, 34, 80, 'th fillq', { rx: 4 }),
      text(C - 197, yC - 50, 'Generator', 'tx sm', { 'text-anchor': 'middle' }),
      /* shafts */
      rect(C - 128, yI - 8, plate(N) + 46 - (C - 128), 16, 'sh', { 'data-m': 'si' }),
      rect(SP - 20, yO - 9, C + 150 - SP + 20, 18, 'sh', { 'data-m': 'so' }),
      ...[
        [C - 142, yI],
        [C + 160, yI],
        [C - 170, yO],
        [C + 142, yO],
        [C - 74, yC],
        [C + 74, yC],
      ].map(([x, y]) => [-1, 1].map(k => rect(x - 9, y + (k < 0 ? -21 : 9), 18, 12, 'br', { rx: 3 })).join('')),
      wheel('p1', zP, yC, r1, 24, 'live'),
      wheel('p2', zP, yI, r2, 24, 'live'),
      /* clutch, cut in half: the basket and the lined plates turn with the big gear, the hub and the steel ones with the shaft */
      ...[-1, 1].map(k => {
        const y = v => yI + k * v,
          box = (x, a, b, w, c, o) => rect(x, Math.min(y(a), y(b)), w, Math.abs(a - b), c, o);
        return (
          box(zP + 12, rb + 6, 24, 6, 'bk') +
          box(zP + 12, rb + 6, rb, 76, 'bk') +
          box(zP + 22, 34, 24, 60, 'hb') +
          box(zP + 22, 24, 8, 8, 'hb') +
          Array.from({ length: N }, (_, i) =>
            i % 2 === 0 ? box(0, rb + 1, 41, 4.4, 'fp', { 'data-m': `c${k}${i}` }) : box(0, rb - 6, 31, 3, 'sp', { 'data-m': `c${k}${i}` }),
          ).join('') +
          g(
            { 'data-m': 'lid' + k },
            box(0, rb - 4, 16, 8, 'hb'),
            path(Array.from({ length: 7 }, (_, i) => `${i ? 'L' : 'M'}${11 + i * 3.4} ${n1(y(i % 2 ? 30 : 20))}`).join(''), 'ln'),
          )
        );
      }),
      rect(plate(N) + 16, yI - 3.5, 58, 7, 'rgd', { 'data-m': 'push' }),
      /* gearbox */
      ...gears.flatMap((q, i) => [wheel('a' + i, q.x, yI, q.ra, 21), wheel('b' + i, q.x, yO, q.rb, 21)]),
      ...Array.from({ length: rings }, (_, k) =>
        g(
          { 'data-m': 'r' + k },
          rect(-8, yO - 24, 16, 48, 'rgn', { rx: 2 }),
          path(`M0 ${yO + 24}V${yO + 74}`, 'fk'),
          circle(0, yO + 78, 4.5, 'fkd'),
        ),
      ),
      /* drum, unrolled: one groove for each fork, one column of heights for each gear */
      rect(C - 134, yO + 92, 276, 26, 'th fillq', { rx: 4 }),
      path('', 'gr', { 'data-m': 'grooves' }),
      text(C + 152, yO + 109, 'Shift drum', 'tx sm'),
      ...gears.map((q, i) => text(q.x, yI - q.ra - 7, String(i + 1), 'tx num gn', { 'text-anchor': 'middle', 'data-m': 'n' + i })),
      /* chain and rear wheel */
      wheel('f', SP, yO, rF, 14),
      line(SP - 5, yO + rF, SP - 5, yR - rR, 'ch', { 'data-m': 'ch1' }),
      line(SP + 5, yO + rF, SP + 5, yR - rR, 'ch', { 'data-m': 'ch2' }),
      wheel('r', SP, yR, rR, 14),
      rect(SP - 70, yR - 6, C + tw / 2 + 74 - SP + 70, 12, 'sh'),
      path(
        `M${n1(C - tw / 2)} ${yR - 74}Q${n1(C - tw / 2)} ${yR - 104} ${n1(C - tw / 2 + 34)} ${yR - 104}H${n1(C + tw / 2 - 34)}Q${n1(C + tw / 2)} ${yR - 104} ${n1(C + tw / 2)} ${yR - 74}V${yR + 74}Q${n1(C + tw / 2)} ${yR + 104} ${n1(C + tw / 2 - 34)} ${yR + 104}H${n1(C - tw / 2 + 34)}Q${n1(C - tw / 2)} ${yR + 104} ${n1(C - tw / 2)} ${yR + 74}Z`,
        'ty',
      ),
      path('', 'tr', { 'data-m': 'tread' }),
      rect(SP + 12, yR - 40, 20, 80, 'hb'),
      ...[-28, -4, 20].map(y => rect(SP + 34, yR + y - 5, 18, 18, 'rb', { rx: 3 })),
      rect(SP + 54, yR - 40, C - tw / 2 - SP - 54, 80, 'hb'),
      /* the power itself */
      path('', 'pw', { 'data-m': 'pw' }),
      path('', 'pw off', { 'data-m': 'po' }),
      /* words */
      ...[
        ['tCrank', yC, 'Crankshaft'],
        ['tIn', yI, 'Input shaft, after the clutch'],
        ['tOut', yO, 'Output shaft'],
        ['tWheel', yR, 'Rear wheel'],
      ].map(([k, y, l]) =>
        g(
          { class: 'val' },
          line(k === 'tWheel' ? C + tw / 2 + 76 : k === 'tOut' ? C + 240 : 806, y, 858, y, 'th'),
          text(868, y - 6, l, 'tx'),
          text(868, y + 17, '', 'tx big num', { 'data-m': k }),
        ),
      ),
      text(zP + 20, yC + r1 + 1, '', 'tx num', { 'data-m': 'tP' }),
      text(SP - 22, (yO + yR) / 2, '', 'tx num', { 'data-m': 'tF', 'text-anchor': 'end' }),
      text(C - tw / 2 - 12, yR + rR + 20, 'Rubber blocks', 'tx sm', { 'text-anchor': 'end' }),
      line(SP + 43, yR + 36, SP + 43, yR + rR + 6, 'th'),
      text(C + tw / 4, yR + 58, `${tyre.w} mm tyre`, 'tx', { 'text-anchor': 'middle' }),
      text(zP + 58, yI + rb + 26, 'Clutch', 'tx sm', { 'text-anchor': 'middle' }),
    ].join(''),
  );
  const lift = (k, gear) => (gear && Math.floor((gear - 1) / 2) === k ? ((gear - 1) % 2 ? -1 : 1) : 0);
  return {
    svg,
    bind(root) {
      const m = moving(root);
      /* st: { crank, input, output (turns), gear, from, k (0..1 of a shift), clutch (0..1) }, v: chainOf() at the chosen speed */
      return (st, v) => {
        const cl = st.clutch,
          open = cl > 0.5,
          gear = st.gear,
          on = gear && st.k >= 0.7 ? gear : 0;
        set(m.pin, { y: yC - 13 - Math.cos(st.crank * TW) * 34 });
        set(m.p1t, { d: teeth(zP, yC, r1, 24, p1, st.crank) });
        set(m.p2t, { d: teeth(zP, yI, r2, 24, p2, (-st.crank * p1) / p2) });
        gears.forEach((q, i) => {
          set(m['a' + i + 't'], { d: teeth(q.x, yI, q.ra, 21, q.a, st.input) });
          set(m['b' + i + 't'], { d: teeth(q.x, yO, q.rb, 21, q.b, (-st.input * q.a) / q.b) });
          for (const e of ['a', 'b']) m[e + i].classList.toggle('live', on === i + 1 && !open);
          m['n' + i].classList.toggle('on', on === i + 1);
        });
        set(m.ft, { d: teeth(SP, yO, rF, 14, f[0], st.output) });
        set(m.rt, { d: teeth(SP, yR, rR, 14, f[1], (st.output * f[0]) / f[1]) });
        for (let i = 0; i < N; i++) for (const k of [-1, 1]) set(m[`c${k}${i}`], { x: plate(i) + i * cl * 1.9 + (i % 2 ? 0.7 : 0) });
        for (const k of [-1, 1]) set(m['lid' + k], { transform: `translate(${n1(plate(N) + cl * 19)} 0)` });
        set(m.push, { x: plate(N) + 16 + cl * 19 });
        const u = Math.min(1, Math.max(0, (st.k - 0.3) / 0.4)),
          turn = st.from + (gear - st.from) * u;
        let d = '';
        for (let k = 0; k < rings; k++) {
          const z = lift(k, st.from) + (lift(k, gear) - lift(k, st.from)) * u;
          set(m['r' + k], { transform: `translate(${n1(ringAt(k) + z * 9)} 0)` });
          /* the groove rolls down past the fork as the drum turns */
          for (let j = 0; j <= 26; j++) {
            const at = turn + (j - 13) / 13,
              a = Math.floor(at),
              q = at - a,
              e = q < 0.3 ? 0 : q > 0.7 ? 1 : (q - 0.3) / 0.4,
              z0 = lift(k, Math.max(0, a)),
              z1 = lift(k, Math.min(n, a + 1));
            d += `${j ? 'L' : 'M'}${n1(ringAt(k) + (z0 + (z1 - z0) * e) * 9)} ${n1(yO + 92 + j)}`;
          }
        }
        set(m.grooves, { d });
        let tr = '';
        for (let i = 0; i < 9; i++) {
          const q = (((st.output * f[0]) / f[1]) * 9 + i) % 9;
          const y = yR - 100 + (q / 9) * 200;
          tr += `M${n1(C - tw / 2 + 26)} ${n1(y - 12)}L${C - 26} ${n1(Math.min(yR + 100, y + 8))}M${n1(C + tw / 2 - 26)} ${n1(y - 12)}L${C + 26} ${n1(Math.min(yR + 100, y + 8))}`;
        }
        set(m.tread, { d: tr });
        /* where the power goes, and where it would go */
        const q = on ? gears[on - 1] : null,
          head = [
            [C, yC],
            [zP, yC],
            [zP, yI - r2 * 0.0 - rb],
            [plate(4), yI - rb],
          ],
          tail = q && [
            [plate(4), yI - 34],
            [plate(4), yI],
            [q.x, yI],
            [q.x, yO],
            [SP, yO],
            [SP, yR],
            [SP + 43, yR],
            [C, yR],
            [C, yR + 104],
          ];
        const all = q && !open;
        set(m.pw, { d: poly(all ? [...head, ...tail] : open ? head : [...head, [plate(4), yI], [C - 100, yI]], false) });
        set(m.po, { d: q && open ? poly(tail, false) : '' });
        const put = (e, s) => e.textContent !== s && (e.textContent = s),
          say = x => `${nf(x.rpm)} rpm, ${nf(x.nm)} Nm`;
        put(m.tCrank, say(v.crank));
        put(m.tIn, open ? 'Not driven' : say(v.input));
        put(m.tOut, all ? say(v.output) : 'Not driven');
        put(m.tWheel, all ? say(v.wheel) : 'Not driven');
        put(m.tP, `${R.primary.toFixed(3)} : 1`);
        put(m.tF, `${R.final.toFixed(3)} : 1`);
      };
    },
  };
}
