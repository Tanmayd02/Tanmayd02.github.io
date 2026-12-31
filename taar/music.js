// Notes, scales and songs. Notes are MIDI numbers: 60 is middle C.

export const LOW = 48, HIGH = 84; // C3 to C6
export const HOME = 60;           // the harp starts here

export const SCALES = [
  { id: 'bhoopali', name: 'Bhoopali', hint: 'five notes, always sweet', steps: [0, 2, 4, 7, 9] },
  { id: 'yaman', name: 'Yaman', hint: 'evening, bright fourth', steps: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'bhairavi', name: 'Bhairavi', hint: 'dark and tender', steps: [0, 1, 3, 5, 7, 8, 10] },
  { id: 'major', name: 'Major', hint: 'most pop songs', steps: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'blues', name: 'Blues', hint: 'bent and moody', steps: [0, 3, 5, 6, 7, 10] },
];

const WEST = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'ma', 'Ma', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];

export const freq = midi => 440 * 2 ** ((midi - 69) / 12);
export const noteName = (midi, sargam) => (sargam ? SARGAM : WEST)[midi % 12];

export function scaleNotes(id) {
  const { steps } = SCALES.find(s => s.id === id) ?? SCALES[0];
  const out = [];
  for (let m = LOW; m <= HIGH; m++) if (steps.includes(m % 12)) out.push(m);
  return out;
}

const NUM = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const parse = text => text.trim().split(/\s+/).map(n => 12 * (+n[1] + 1) + NUM[n[0]]);

// All of these tunes are old enough to be free for anyone to use.
export const SONGS = [
  { id: 'auld', name: 'Auld Lang Syne', notes: parse('G3 C4 C4 C4 E4 D4 C4 D4 E4 C4 C4 E4 G4 A4 A4 G4 E4 E4 C4 D4 C4 D4 E4 C4 A3 A3 G3 C4') },
  { id: 'ode', name: 'Ode to Joy', notes: parse('E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4') },
  { id: 'birthday', name: 'Happy Birthday', notes: parse('G4 G4 A4 G4 C5 B4 G4 G4 A4 G4 D5 C5 G4 G4 G5 E5 C5 B4 A4 F5 F5 E5 C5 D5 C5') },
  { id: 'twinkle', name: 'Twinkle Twinkle', notes: parse('C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4 C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4') },
  { id: 'jingle', name: 'Jingle Bells', notes: parse('E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4 F4 F4 F4 F4 F4 E4 E4 E4 E4 D4 D4 E4 D4 G4 E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4 F4 F4 F4 F4 F4 E4 E4 E4 G4 G4 F4 D4 C4') },
];
