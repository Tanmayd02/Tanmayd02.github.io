/* How much a device is asked to draw. Three levels, and Auto, which starts from the kind of device and steps down
   once if frames stay slow. What it stepped down to is kept for a week, then it tries again: a phone that was hot or on
   low power last Sunday should not look worse forever.

   ratio   sharpest picture, in dots per CSS pixel
   dots    most dots in the whole picture, in millions. A large or very sharp screen has several times the dots of a
           laptop, and every one of them has to be painted
   sun     shadow map of the ride, and how many metres it covers each way
   lamp    shadow map of the studio
   mirror  the garage floor reflects the bike
   lod     finest model that is fetched
   bloom   light spills over the edge of bright things. Not on phones: they have the painted glow round each lamp
   blur    the road blurs as you ride faster; wheels do that at every level
   puddles the wet road mirrors the street
   small   pictures of the ride at half size
   far     stretches of 100 metres drawn ahead */
const PHONE = {
    performance: {
      ratio: 1.25,
      dots: 0.9,
      sun: [1024, 20],
      lamp: 1024,
      mirror: false,
      bloom: false,
      blur: false,
      puddles: false,
      lod: 1,
      small: true,
      far: 3,
    },
    balanced: {
      ratio: 1.75,
      dots: 1.5,
      sun: [1536, 24],
      lamp: 1024,
      mirror: false,
      bloom: false,
      blur: false,
      puddles: false,
      lod: 1,
      small: true,
      far: 4,
    },
    quality: {
      ratio: 2,
      dots: 2.2,
      sun: [2048, 32],
      lamp: 2048,
      mirror: true,
      bloom: false,
      blur: false,
      puddles: false,
      lod: 0,
      small: false,
      far: 5,
    },
  },
  COMPUTER = {
    performance: {
      ratio: 1,
      dots: 1.1,
      sun: [1024, 24],
      lamp: 1024,
      mirror: false,
      bloom: false,
      blur: false,
      puddles: false,
      lod: 1,
      small: true,
      far: 4,
    },
    balanced: {
      ratio: 1.5,
      dots: 1.9,
      sun: [1536, 30],
      lamp: 1024,
      mirror: true,
      bloom: false,
      blur: false,
      puddles: false,
      lod: 0,
      small: true,
      far: 5,
    },
    quality: {
      ratio: 2,
      dots: 3.4,
      sun: [2048, 36],
      lamp: 2048,
      mirror: true,
      bloom: true,
      blur: true,
      puddles: true,
      lod: 0,
      small: false,
      far: 5,
    },
  };
export const LEVELS = ['performance', 'balanced', 'quality'];
export const NAMES = { auto: 'Auto', performance: 'Performance', balanced: 'Balanced', quality: 'Quality' };
const WEEK = 7 * 864e5;
/* Where Auto starts on a computer, by the name of the graphics card. Most laptops share their graphics with the processor.
   Without a card everything is painted by the processor itself */
export const guess = card =>
  /swiftshader|llvmpipe|softpipe|basic render|software/i.test(card)
    ? 'performance'
    : /geforce|rtx|gtx|quadro|radeon (rx|pro)|apple m\d|arc\W* [ab]\d/i.test(card)
      ? 'quality'
      : 'balanced';

export function createQuality({ touch, store = { get: (_, d) => d, set() {} }, now = Date.now }) {
  const table = touch ? PHONE : COMPUTER,
    start = 'balanced',
    watchers = new Set(),
    known = l => LEVELS.includes(l);
  let choice = store.get('graphics', 'auto'),
    held = null; // the speed test pins a level
  if (!known(choice)) choice = 'auto';
  const found = store.get('graphics-auto', null);
  let auto = found && known(found.level) && now() - found.at < WEEK ? found.level : start;
  /* a phone can be asked to try what is kept for computers, at Quality only */
  const TRY = ['bloom', 'blur'];
  let extras = touch && store.get('graphics-extras', false) === true;
  const level = () => held || (choice === 'auto' ? auto : choice);
  let was = level();
  const tell = () => {
    if (was === level()) return;
    was = level();
    watchers.forEach(f => f(was));
  };
  const keep = l => {
    auto = l;
    store.set('graphics-auto', { level: l, at: now() });
  };
  return {
    touch,
    get choice() {
      return choice;
    },
    get level() {
      return level();
    },
    get auto() {
      return auto;
    },
    get pinned() {
      return !!held;
    },
    get: k => (extras && level() === 'quality' && TRY.includes(k)) || table[level()][k],
    get extras() {
      return extras;
    },
    try(v) {
      extras = touch && !!v;
      store.set('graphics-extras', extras);
      watchers.forEach(f => f(level()));
    },
    choose(c) {
      choice = known(c) ? c : 'auto';
      store.set('graphics', choice);
      tell();
    },
    /* the renderer has met the graphics card. Only a first visit is guided by its name; after that, by what was measured */
    meet(card) {
      if (touch || (found && now() - found.at < WEEK)) return;
      auto = guess(card || '');
      tell();
    },
    /* frames stay slow even at a softer picture. Only Auto acts on it */
    struggle() {
      const i = LEVELS.indexOf(auto);
      if (held || choice !== 'auto' || i < 1) return false;
      keep(LEVELS[i - 1]);
      tell();
      return true;
    },
    /* what the speed test found */
    settle(l) {
      if (known(l)) keep(l);
      tell();
    },
    pin(l) {
      held = known(l) ? l : null;
      tell();
    },
    onChange: f => (watchers.add(f), () => watchers.delete(f)),
  };
}
