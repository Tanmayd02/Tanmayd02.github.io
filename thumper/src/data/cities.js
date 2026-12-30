/* The cities you can ride in, by the name of their road in the ride. way: what is chosen the first time; key: where the choice
   is kept; real: what of it is true, said on the page */
import { CREDIT, FROM, TO } from './gurgaon.js';
import * as delhi from './delhi.js';

export const CITIES = {
  city: {
    name: 'Gurgaon',
    from: FROM,
    to: TO,
    way: 's32-s31',
    key: 'way',
    credit: CREDIT,
    real: 'Every road, flyover and building outline comes from open map data, at full size and in its real place: 21,000 roads and 135,000 buildings. Heights are mostly estimates.',
  },
  delhi: {
    name: 'Delhi',
    from: delhi.FROM,
    to: delhi.TO,
    way: 'parya-free',
    key: 'way-delhi',
    credit: CREDIT,
    real: 'Its main parts, from Paryavaran Complex and Saket up to the Red Fort: 1,200 km of real roads, with every street round the places in the list and the main roads between them. In the centre and in Hauz Khas the building outlines are real. In Saket and Paryavaran Complex none are mapped, so the houses there are set along the real streets by a script. The monuments are my own simple models, at their real place and about their real height. Kartavya Path is closed to traffic in real life; here you can ride it.',
  },
};
/* a start and a goal that make sense together; nobody rides to where they already are */
export const known = (city, way) => {
  const [f, t] = String(way).split('-');
  return !!(city.from[f] && city.to[t] && f !== t);
};
