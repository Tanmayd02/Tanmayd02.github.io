/* What the signs say. Invented, except the two places for chai. One picture holds them all: four across, sixteen down.
   Each: text, line under it, ground, letters */
const S = [
  ['CITY CHEMIST', 'Open 24 hours', '#f6f4ec', '#0b6b3a'],
  ['MEDICOS', 'Medicines and more', '#0b6b3a', '#ffffff'],
  ['FRESH KIRANA', 'Atta, dal, dairy', '#c7241d', '#fff3c4'],
  ['DAILY NEEDS', 'Milk, bread, eggs', '#1c6b34', '#fff6c9'],
  ['FRUIT MART', 'Cut and whole', '#e9b10d', '#20180a'],
  ['MOBILE POINT', 'Repair and covers', '#10314f', '#ffffff'],
  ['PHONE CLINIC', 'Screens in an hour', '#15161a', '#4fd0ff'],
  ['OPTICALS', 'Free eye test', '#f4f4f4', '#1b3a8a'],
  ['RANG SAREES', 'Suits and dupattas', '#6b1140', '#ffe2ef'],
  ['TAILORS', 'Alterations today', '#2a2230', '#f3e6c8'],
  ['DRY CLEANERS', 'Same day', '#0f4c81', '#ffffff'],
  ['MITHAI GHAR', 'Sweets and namkeen', '#8c1c13', '#ffd666'],
  ['MOMO CORNER', 'Steam, fry, tandoori', '#1d1d1f', '#ffce3a'],
  ['DESI ROLLS', 'Kathi and paratha', '#d1410c', '#fff6dc'],
  ['CHOLE BHATURE', 'Hot till they are gone', '#a3161a', '#fff3cf'],
  ['NEW HARDWARE', 'Paint, pipes, tools', '#e9b10d', '#20180a'],
  ['ELECTRICALS', 'Fans, lights, wire', '#1f3f7a', '#ffe45c'],
  ['TO LET', 'Ground floor', '#d8d4c8', '#33302a'],
  ['SHOP FOR RENT', 'Call the owner', '#f3f0e6', '#a3161a'],
  ['STATIONERS', 'Books and prints', '#f6d33c', '#1c1c1c'],
  /* 20 on: the floors above */
  ['DENTAL CLINIC', 'First floor', '#ffffff', '#0a7a8c'],
  ['PROPERTY DEALER', 'Sale, rent, lease', '#1c1c1c', '#f0c93a'],
  ['COACHING CENTRE', 'Classes 9 to 12', '#1b3a8a', '#ffffff'],
  ['GYM', 'Morning and evening', '#111418', '#ff5a36'],
  ['STYLE SALON', 'Unisex', '#3b1c52', '#f6e7ff'],
  ['TRAVELS', 'Tickets and visas', '#0f6fb0', '#ffffff'],
  ['PATH LAB', 'Home collection', '#f4f7f8', '#c22a2a'],
  ['ADVOCATE', 'Notary', '#e8e4d8', '#20180a'],
  ['DANCE STUDIO', 'All ages', '#7a1552', '#ffe2ef'],
  ['CAFE', 'Rooftop', '#2b1d14', '#f3d9b1'],
  ['BANK', 'ATM on the ground floor', '#12396b', '#ffffff'],
  ['TUITIONS', 'Maths and science', '#fff6dc', '#1b3a8a'],
  ['PHYSIOTHERAPY', 'By appointment', '#ffffff', '#1c6b34'],
  ['FURNISHINGS', 'Curtains and blinds', '#6a4a2c', '#fff3dd'],
  ['PRINT SHOP', 'Cards and banners', '#e4007c', '#ffffff'],
  ['ACCOUNTANTS', 'Tax and audit', '#223', '#dfe6f0'],
  ['TATTOO', 'Walk in', '#101010', '#ededed'],
  ['MUSIC SCHOOL', 'Guitar, keys, voice', '#8a3b12', '#fff1dc'],
  ['PET CLINIC', 'And grooming', '#e9f3ec', '#1c6b34'],
  ['COURIER', 'India and abroad', '#d1410c', '#ffffff'],
  /* 40 on: particular places */
  ['CHAI CHURI', 'Sector 31 market', '#a3161a', '#fff3cf'],
  ['SHRI RAM DHABA', 'You have arrived', '#a3161a', '#fff3cf'],
  ['SECTOR 31 MARKET', 'Parking inside', '#0c5c35', '#ffffff'],
];
export const CHAI = 40,
  DHABA = 41,
  MARKET = 42;
/* what the window shows, the first name that fits it, and how many do */
export const SHOPS = [
  ['chemist', 0, 2],
  ['kirana', 2, 3],
  ['mobile', 5, 3],
  ['cloth', 8, 3],
  ['food', 11, 4],
  ['half', 15, 2],
  ['shut', 17, 2],
  ['kirana', 3, 2],
  ['food', 11, 4],
  ['mobile', 19, 1],
];
const COLS = 4,
  ROWS = 16;
export const BOARDS = {
  list: S,
  cols: COLS,
  rows: ROWS,
  /* where a sign is on the picture: left, bottom, width, height, a hair inside its edge */
  at(id) {
    const i = Math.min(S.length - 1, id),
      c = i % COLS,
      r = Math.floor(i / COLS);
    return [(c + 0.006) / COLS, 1 - (r + 1 - 0.02) / ROWS, 0.988 / COLS, 0.96 / ROWS];
  },
};
