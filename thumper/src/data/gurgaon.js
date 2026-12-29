/* The places a ride in Gurgaon can start from and lead to. [longitude, latitude], from OpenStreetMap. The roads and buildings
   between them are in src/assets/town, made by tools/ride/town.py. */
export const CREDIT = [
  ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
  ['Overture Maps Foundation', 'https://docs.overturemaps.org/attribution/'],
];
export const FROM = {
  s32: { name: 'Sector 32', place: 'AIHP Skyline', at: [77.04146, 28.449455] },
  s39: { name: 'Sector 39', place: 'Jharsa', at: [77.050907, 28.447464] },
  s31: { name: 'Sector 31', place: 'the market', at: [77.0505, 28.4527] },
  cyber: { name: 'Cyber City', place: 'the long way', at: [77.089667, 28.49505] },
};
export const TO = {
  s31: { name: 'Sector 31 market', place: 'Chai Churi', at: [77.051151, 28.453541] },
  dhaba: { name: 'Shri Ram Dhaba', place: 'Sohna Road', at: [77.042105, 28.4117] },
  free: { name: 'Free roam', place: 'go anywhere' },
};
