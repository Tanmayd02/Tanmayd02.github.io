/* What the numbers of a speed test mean. No page and no graphics in here, so it can be checked on its own. */
import { LEVELS, NAMES } from '../../core/quality.js';

/* a list of milliseconds -> frames a second on average, and during the slowest twentieth */
export function rate(ms) {
  const l = ms.filter(x => x > 0 && x < 1000);
  if (l.length < 5) return null;
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length,
    worst = [...l].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(l.length / 20)));
  return { fps: Math.round(1000 / mean(l)), low: Math.round(1000 / mean(worst)), worst: Math.round(worst[0]) };
}
export const SCENES = { garage: 'Garage, turning', apart: 'Garage, taking apart', day: 'Ride, sector', night: 'Ride, market at night' };
/* smooth enough to like: most of the time near what the screen can show, and never a slide show */
export const good = (r, touch) => !!r && r.fps >= (touch ? 45 : 50) && r.low >= (touch ? 25 : 30);
/* the heaviest level where every scene was good; if none was, the lightest. A lighter level that stumbled once does not
   count against a heavier one that ran well: what it draws is less, so the stumble was something else */
export const advise = (levels, touch) =>
  LEVELS.findLast(l => levels[l] && !levels[l].stopped && Object.keys(SCENES).every(s => good(levels[l][s], touch))) || LEVELS[0];
/* a result kept from before the rule above: score it again, and put Auto right if it still follows the old verdict */
export function rescore(store, quality) {
  const r = store.get('speed', null);
  if (!r?.levels) return;
  const advice = advise(r.levels, quality.touch);
  if (advice === r.advice) return;
  const auto = store.get('graphics-auto', null);
  store.set('speed', { ...r, advice });
  if (auto && auto.level === r.advice && Math.abs(auto.at - r.at) < 60_000) quality.settle(advice);
}
/* frames of the last second -> no single one stands out any more */
export const steady = ms => {
  const l = [...ms].sort((a, b) => a - b);
  return l.length > 4 && l.at(-1) < Math.max(30, 2.5 * l[l.length >> 1]);
};
const STEPS = { code: 'code', light: 'light', model: 'model', bike: 'first picture of the bike', stands: 'bike standing' };
const both = r => (r ? `${r.fps} (${r.low})` : 'not measured');
export function text(r) {
  const l = [
    `Thumper speed test, ${new Date(r.at).toISOString().slice(0, 16).replace('T', ' ')} UTC, version ${r.version}`,
    `Device: ${r.device}`,
    `Graphics: ${r.card}`,
    `Screen: ${r.screen}`,
    `First bike on screen after ${(r.first / 1000).toFixed(1)} s, ${r.kb > 100 ? `${(r.kb / 1000).toFixed(1)} MB downloaded` : 'from the cache'}`,
    ...(r.steps
      ? [
          `Opening, step by step: ${Object.keys(STEPS)
            .filter(k => r.steps[k])
            .map(k => `${STEPS[k]} ${(r.steps[k] / 1000).toFixed(1)} s`)
            .join(', ')}`,
        ]
      : []),
    ...(r.warm ? [`Running evenly ${(r.warm.after / 1000).toFixed(1)} s after that, longest stop ${r.warm.worst} ms`] : []),
    '',
    'Frames a second on average, slowest moments in brackets',
  ];
  for (const k of LEVELS) {
    const q = r.levels[k];
    if (!q) continue;
    l.push(
      `${NAMES[k]}: ` +
        (q.stopped
          ? 'the page stopped here'
          : Object.entries(SCENES)
              .map(([s, n]) => `${n} ${both(q[s])}`)
              .join(', ') + (q.memory ? `. Graphics memory in the ride ${Math.round(q.memory)} MB` : '')),
    );
  }
  if (r.extras) l.push('', 'Quality was tested with the computer effects on');
  l.push('', `Best level for this device: ${NAMES[r.advice]}`);
  return l.join('\n');
}
