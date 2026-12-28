import { cur } from './state.js';

/* The sections, in menu order. Each loads its own code the first time it is opened. */
export const HOME = 'garage';
/* riding and sitting start with the bike already chosen, so wait for its model along with the code */
const withBike = load => async () => {
  const { ready } = await import('../models/bikes.js');
  const [m] = await Promise.all([load(), Promise.race([ready(cur), new Promise(r => setTimeout(r, 8000))])]);
  return m;
};
export const SECTIONS = {
  garage: { nav: 'Garage', load: () => import('../features/garage/index.js') },
  blueprint: { nav: 'Blueprint', load: () => import('../features/blueprint/index.js') },
  sit: { nav: 'Sit', load: withBike(() => import('../features/sit/index.js')) },
  ride: { nav: 'Ride', load: withBike(() => import('../features/ride/index.js')) },
  sound: { nav: 'Sound', load: () => import('../features/sound/index.js') },
  match: { nav: 'Match', load: () => import('../features/match/index.js') },
  bikes: { nav: 'All bikes', load: () => import('../features/bikes/index.js') },
  manual: { nav: 'Manual', load: () => import('../features/manual/index.js') },
  history: { nav: 'History', load: () => import('../features/history/index.js') },
  wallpapers: { nav: 'Wallpapers', load: () => import('../features/wallpapers/index.js') },
  graphics: { nav: 'Graphics', load: () => import('../features/graphics/index.js') },
};
