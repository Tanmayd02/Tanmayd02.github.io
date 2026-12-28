/* Every engine the site can sound: the three main bikes plus the encyclopedia. */
import { BIKES } from './bikes.js';
import { OTHERS } from './others.js';
import { MAIN } from './garage.js';
import { MAIN_SOUND } from '../audio/engine.js';

export const ALL = [
  ...MAIN.map(i => ({
    id: i,
    name: BIKES[i].name,
    maker: BIKES[i].maker,
    eng: MAIN_SOUND[i],
    traits: BIKES[i].traits,
    seat: BIKES[i].spec.seat,
    color: BIKES[i].field,
    cls: BIKES[i].cls,
    cc: Math.round(BIKES[i].spec.cc),
    main: 1,
  })),
  ...OTHERS,
];
export const layout = e =>
  e.two
    ? 'Two-stroke single'
    : { 1: 'Single', 3: 'Triple' }[e.fire.length] ||
      (e.fire.length === 4
        ? e.fire[1] === 90
          ? 'V4, twin pulse'
          : 'Inline four'
        : { 270: '270° parallel twin', 315: '45° V-twin', 360: 'Boxer twin' }[e.fire[1]]);
