// Notes, scales, songs and jam loops. Notes are MIDI numbers: 60 is middle C.

export const LOW = 48, HIGH = 84; // C3 to C6
export const HOME = 60;           // the harp starts here

export const SCALES = [
  { id: 'penta', name: 'Pentatonic', steps: [0, 2, 4, 7, 9] },
  { id: 'major', name: 'Major', steps: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor', name: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'blues', name: 'Blues', steps: [0, 3, 5, 6, 7, 10] },
  { id: 'lydian', name: 'Dreamy', steps: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'flamenco', name: 'Flamenco', steps: [0, 1, 4, 5, 7, 8, 10] },
  { id: 'hirajoshi', name: 'Hirajoshi', steps: [0, 2, 3, 7, 8] },
  { id: 'bhairavi', name: 'Bhairavi', steps: [0, 1, 3, 5, 7, 8, 10] },
];

const NAMES = {
  letters: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'],
  solfege: ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Ti♭', 'Ti'],
  sargam: ['Sa', 're', 'Re', 'ga', 'Ga', 'ma', 'Ma', 'Pa', 'dha', 'Dha', 'ni', 'Ni'],
};
export const freq = midi => 440 * 2 ** ((midi - 69) / 12);
export const noteName = (midi, style = 'letters') => NAMES[style][midi % 12];

export function scaleNotes(id) {
  const { steps } = SCALES.find(s => s.id === id) ?? SCALES[0];
  const out = [];
  for (let m = LOW; m <= HIGH; m++) if (steps.includes(m % 12)) out.push(m);
  return out;
}

// Reads notes typed as "E4 F#4 Bb3". Without a number, a note is in the middle octave.
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function readNotes(text) {
  const notes = [];
  for (const word of text.trim().split(/[\s,|-]+/).filter(Boolean)) {
    const m = /^([a-g])([#♯b♭]?)([2-6]?)$/i.exec(word);
    if (!m) return { notes, bad: word };
    notes.push(12 * (+(m[3] || 4) + 1) + STEP[m[1].toLowerCase()] + (m[2] ? (/[#♯]/.test(m[2]) ? 1 : -1) : 0));
  }
  return { notes };
}
const tune = text => readNotes(text).notes;

// Tunes old enough to be free for anyone to use.
export const SONGS = [
  { id: 'elise', name: 'Für Elise', notes: tune('E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4') },
  { id: 'canon', name: 'Canon in D', notes: tune('F#5 E5 D5 C#5 B4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 G4 E4') },
  { id: 'king', name: 'Mountain King', notes: tune('B3 C#4 D4 E4 F#4 D4 F#4 F4 C#4 F4 E4 C4 E4 B3 C#4 D4 E4 F#4 D4 F#4 B4 A4 F#4 D4 F#4 A4') },
  { id: 'swan', name: 'Swan Lake', notes: tune('E5 A4 B4 C5 D5 E5 C5 E5 C5 E5 A4 C5 A4 F4 C5 A4') },
  { id: 'ode', name: 'Ode to Joy', notes: tune('E E F G G F E D C C D E E D D E E F G G F E D C C D E D C C') },
  { id: 'sleeves', name: 'Greensleeves', notes: tune('A4 C5 D5 E5 F5 E5 D5 B4 G4 A4 B4 C5 A4 A4 G#4 A4 B4 G#4 E4 A4 C5 D5 E5 F5 E5 D5 B4 G4 A4 B4 C5 B4 A4 G#4 F#4 G#4 A4') },
  { id: 'saints', name: 'When the Saints', notes: tune('C E F G C E F G C E F G E C E D E E D C C E G G G F E F G E C D C') },
  { id: 'birthday', name: 'Happy Birthday', notes: tune('G4 G4 A4 G4 C5 B4 G4 G4 A4 G4 D5 C5 G4 G4 G5 E5 C5 B4 A4 F5 F5 E5 C5 D5 C5') },
  { id: 'auld', name: 'Auld Lang Syne', notes: tune('G3 C C C E D C D E C C E G A A G E E C D C D E C A3 A3 G3 C') },
];

// Jam loops: our own grooves over common chord changes. Chords on the left, solo notes on the right.
const C = (name, text) => ({ name, notes: tune(text) });
export const LOOPS = [
  { id: 'arena', name: 'Arena rock', hint: 'loud guitar, big drums', voice: 'guitar', beat: 'rock', bpm: 116,
    chords: [C('E', 'E3 B3 E4'), C('G', 'G3 D4 G4'), C('D', 'D3 A3 D4'), C('A', 'A3 E4 A4')], solo: tune('E4 G4 A4 B4 D5 E5') },
  { id: 'pop', name: 'Pop anthem', hint: 'bright piano, sing-along', voice: 'piano', beat: 'pop', bpm: 112,
    chords: [C('C', 'C4 E4 G4'), C('G', 'B3 D4 G4'), C('Am', 'C4 E4 A4'), C('F', 'C4 F4 A4')], solo: tune('G4 A4 C5 D5 E5 G5') },
  { id: 'soul', name: 'Soul hip-hop', hint: 'warm chords, lazy drums', voice: 'piano', beat: 'hiphop', bpm: 86,
    chords: [C('Dm9', 'F3 A3 C4 E4'), C('G13', 'F3 B3 E4'), C('Cmaj7', 'E3 G3 B3 D4'), C('Am7', 'E3 G3 C4')], solo: tune('E4 G4 A4 C5 D5 E5') },
  { id: 'night', name: 'Night drive', hint: 'glossy synths, club beat', voice: 'synth', beat: 'house', bpm: 108,
    chords: [C('Fm', 'F3 Ab3 C4'), C('Db', 'F3 Ab3 Db4'), C('Ab', 'Eb3 Ab3 C4'), C('Eb', 'Eb3 G3 Bb3')], solo: tune('F4 Ab4 Bb4 C5 Eb5 F5') },
  { id: 'country', name: 'Heartbreak ballad', hint: 'soft strings, slow beat', voice: 'harp', beat: 'pop', bpm: 76,
    chords: [C('D', 'F#3 A3 D4'), C('Em', 'G3 B3 E4'), C('Bm', 'F#3 B3 D4'), C('G', 'G3 B3 D4')], solo: tune('F#4 A4 B4 D5 E5 F#5') },
];
const ROOTS = { E: 40, G: 43, D: 38, A: 45, C: 36, Am: 45, F: 41, Dm9: 38, G13: 43, Cmaj7: 36, Am7: 45, Fm: 41, Db: 37, Ab: 44, Eb: 39, Em: 40, Bm: 47 };
for (const l of LOOPS) for (const c of l.chords) c.root = ROOTS[c.name];

// Sixteen steps to a bar. x is a hit, . is a rest.
export const BEATS = [
  { id: 'pop', name: 'Pop', bpm: 112, kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.....x.x.....x.' },
  { id: 'hiphop', name: 'Hip-hop', bpm: 86, swing: 0.14, kick: 'x......x..x.....', clap: '....x.......x...', hat: 'x.x.x.xxx.x.x.x.', bass: 'x......x..x.....' },
  { id: 'rock', name: 'Rock', bpm: 116, kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.x.x.x.x.x.x.x.' },
  { id: 'house', name: 'House', bpm: 120, kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', bass: '..x...x...x...x.' },
];
