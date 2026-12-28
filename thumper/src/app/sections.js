/* The nine sections, in menu order. Each loads its own code the first time it is opened. */
export const HOME = 'garage';
export const SECTIONS = {
  garage: { nav: 'Garage', load: () => import('../features/garage/index.js') },
  sit: { nav: 'Sit', load: () => import('../features/sit/index.js') },
  ride: { nav: 'Ride', load: () => import('../features/ride/index.js') },
  sound: { nav: 'Sound', load: () => import('../features/sound/index.js') },
  match: { nav: 'Match', load: () => import('../features/match/index.js') },
  bikes: { nav: 'All bikes', load: () => import('../features/bikes/index.js') },
  manual: { nav: 'Manual', load: () => import('../features/manual/index.js') },
  history: { nav: 'History', load: () => import('../features/history/index.js') },
  wallpapers: { nav: 'Wallpapers', load: () => import('../features/wallpapers/index.js') },
};
