/* Gurgaon, as far as the chai run needs it. Road shapes come from OpenStreetMap through the OSRM route service, fetched
   28 December 2026: https://www.openstreetmap.org/copyright. Points are [longitude, latitude, what the road is like from
   here on, name to announce]. U-turns round a divider are left out, so a ride ends across the road from the dhaba. */
export const CREDIT = ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'];
export const FROM = {
  s32: { name: 'Sector 32', place: 'AIHP Skyline', at: [77.04146, 28.449455] },
  s39: { name: 'Sector 39', place: 'Jharsa', at: [77.050907, 28.447464] },
  cyber: { name: 'Cyber City', place: 'the long way', at: [77.089667, 28.49505] },
};
export const TO = {
  s31: { name: 'Sector 31 market', place: 'Chai Churi', board: 'CHAI CHURI', at: [77.051151, 28.453541] },
  dhaba: { name: 'Shri Ram Dhaba', place: 'Sohna Road', board: 'SHRI RAM DHABA', at: [77.042105, 28.4117] },
};
const RAJIV = [
    [77.036042, 28.445831, 'arterial', 'Rajiv Chowk'],
    [77.033975, 28.445169, 'arterial', 'Sohna Road'],
    [77.034512, 28.439151, 'sohna'],
    [77.035689, 28.434, 'elevated', 'Subhash Chowk'],
    [77.036186, 28.431824, 'elevated'],
    [77.042105, 28.4117],
  ],
  CYBER = [
    [77.089667, 28.49505, 'office', 'DLF Tower 10th Road'],
    [77.08844, 28.492913, 'office'],
    [77.086674, 28.494634, 'office'],
    [77.088938, 28.497343, 'office'],
    [77.088656, 28.497729, 'office', 'Delhi-Gurugram Expressway'],
    [77.084469, 28.493359, 'highway'],
    [77.070533, 28.479051, 'highway', 'IFFCO Chowk'],
    [77.057311, 28.468526, 'highway'],
  ];
export const PATHS = {
  's32-s31': [
    [77.04146, 28.449455, 'sector'],
    [77.042825, 28.450873, 'sector'],
    [77.043476, 28.450251, 'sector'],
    [77.044748, 28.449064, 'sector'],
    [77.045671, 28.44927, 'sector'],
    [77.048145, 28.44957, 'sector'],
    [77.048728, 28.450452, 'sector', 'Sector 31'],
    [77.0507, 28.45264, 'market'],
    [77.051151, 28.453541],
  ],
  's39-s31': [
    [77.050907, 28.447464, 'sector'],
    [77.050084, 28.448286, 'sector'],
    [77.052433, 28.450855, 'sector', 'Sector 31'],
    [77.050491, 28.452305, 'market'],
    [77.051151, 28.453541],
  ],
  'cyber-s31': [
    ...CYBER,
    [77.055205, 28.465673, 'arterial', 'Sector 31'],
    [77.050271, 28.460269, 'sector'],
    [77.05023, 28.459215, 'sector'],
    [77.052691, 28.457425, 'sector'],
    [77.050526, 28.455171, 'market'],
    [77.052069, 28.454013, 'market'],
    [77.051151, 28.453541],
  ],
  's32-dhaba': [
    [77.04146, 28.449455, 'sector', 'Shaheed Major Vikas Yadav Marg'],
    [77.042825, 28.450873, 'sector'],
    [77.042132, 28.451531, 'arterial'],
    [77.037166, 28.44657, 'arterial'],
    ...RAJIV,
  ],
  's39-dhaba': [
    [77.050907, 28.447464, 'sector'],
    [77.050084, 28.448286, 'sector'],
    [77.047611, 28.446337, 'sector'],
    [77.04198, 28.451541, 'arterial'],
    [77.037166, 28.44657, 'arterial'],
    ...RAJIV,
  ],
  'cyber-dhaba': [...CYBER, [77.038019, 28.447568, 'arterial'], ...RAJIV],
};
/* more roads, only for the map */
export const ROADS = [
  {
    name: 'Golf Course Road',
    at: [77.0975, 28.4565],
    pts: [
      [77.093974, 28.481588],
      [77.093988, 28.478879],
      [77.094076, 28.470029],
      [77.095281, 28.463506],
      [77.105523, 28.431024],
    ],
  },
  {
    name: 'MG Road',
    at: [77.0835, 28.4822],
    pts: [
      [77.071983, 28.478072],
      [77.077779, 28.479312],
      [77.093974, 28.481588],
    ],
  },
  {
    pts: [
      [77.033346, 28.445379],
      [77.023129, 28.448234],
      [77.019608, 28.446982],
      [77.004865, 28.429346],
    ],
  },
  {
    pts: [
      [77.050084, 28.448286],
      [77.056623, 28.455348],
      [77.063531, 28.450238],
      [77.066392, 28.452541],
      [77.070617, 28.449647],
      [77.074517, 28.45375],
      [77.074038, 28.458653],
    ],
  },
];
export const MARKS = [
  ['IFFCO Chowk', 77.0689, 28.4777],
  ['Rajiv Chowk', 77.0338, 28.4452],
  ['Subhash Chowk', 77.0357, 28.434],
];
