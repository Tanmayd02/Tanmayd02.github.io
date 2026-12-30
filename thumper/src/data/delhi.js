/* The places a ride in Delhi can start from and lead to. [longitude, latitude], from OpenStreetMap and Overture Maps. The roads
   and buildings are in src/assets/delhi, made by tools/ride/delhi.py and town.py. */
export const FROM = {
  parya: { name: 'Paryavaran Complex', place: 'IGNOU Road', at: [77.20425, 28.5148] },
  ashu: { name: 'Ashutosh Apartments', place: 'Block E', at: [77.2027, 28.5139] },
  saket: { name: 'Saket', place: 'by the metro', at: [77.2024, 28.5207] },
  hauz: { name: 'Hauz Khas', place: 'Aurobindo Marg', at: [77.2044, 28.5478] },
  gate: { name: 'India Gate', place: 'Kartavya Path', at: [77.2246, 28.61316] },
  cp: { name: 'Connaught Place', place: 'Inner Circle', at: [77.2195, 28.634] },
  fort: { name: 'Red Fort', place: 'Chandni Chowk', at: [77.2367, 28.656] },
};
export const TO = {
  free: { name: 'Free roam', place: 'go anywhere' },
  gate: { name: 'India Gate', place: 'chai at the hexagon', at: [77.2276, 28.6143] },
  saket: { name: 'Saket', place: 'chai by the cinema', at: [77.207, 28.5232] },
};
