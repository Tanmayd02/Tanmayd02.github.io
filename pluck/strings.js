// The strings and what happens to them. No drawing and no sound in here.
// Ends are stored as fractions of the stage (0 to 1), so strings survive a resize.
import { LOW, HIGH, HOME, scaleNotes } from './music.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const nearest = (list, v) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function distToLine(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
}

// Where the move p→q cuts the string a→b, as a fraction along the string, or null.
export function cut(p, q, a, b) {
  const side = r => (b.x - a.x) * (r.y - a.y) - (b.y - a.y) * (r.x - a.x);
  const from = side(p), to = side(q);
  if (from === to || (from > 0) === (to > 0)) return null;
  const k = from / (from - to), x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k;
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
  const along = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / len2;
  return along >= 0 && along <= 1 ? along : null;
}

export class Strings {
  list = [];
  scale = 'penta';
  led = false;      // true while the drums decide which chord is next
  song = null;      // the tune or jam loop being played, and how far along it is
  stretching = null; // { a, b } in pixels while a new string is being pulled
  max = 14;
  #id = 1;
  #resting = new Map(); // finger + string that must move away before it can play again
  #struck = new Map();  // hand + string -> time, so four fingers in one sweep make one note

  constructor() { this.resize(1280, 720); }
  resize(w, h) {
    this.w = w; this.h = h;
    this.unit = Math.min(w, h);           // speeds and distances are measured against this
    this.span = Math.min(w, h * 1.6);     // and string lengths against this
  }
  px(p) { return { x: p.u * this.w, y: p.v * this.h }; }
  frac(p) { return { u: p.x / this.w, v: p.y / this.h }; }

  // Short strings are high, long ones low. 0 is the lowest note, 1 the highest.
  height(length) { return 1 - clamp((length / this.span - 0.12) / 0.7, 0, 1); }
  noteAt(height) { return nearest(scaleNotes(this.scale), LOW + clamp(height, 0, 1) * (HIGH - LOW)); }

  #tune(s) {
    if (s.fixed) return;
    const notes = scaleNotes(this.scale);
    s.midi = s.step != null ? notes[Math.min(notes.length - 1, notes.indexOf(HOME) + s.step)] : this.noteAt(s.height);
  }

  add(a, b, more = {}) {
    const s = { id: this.#id++, a, b, ...more };
    s.height ??= this.height(dist(this.px(a), this.px(b)));
    if (s.fixed) s.midi = more.midi; else this.#tune(s);
    this.list.push(s);
    if (this.list.length > this.max) this.list.shift();
    return s;
  }
  // A new string from two pixel positions; null if it is too short to hold a note.
  stretch(a, b) {
    this.stretching = null;
    if (dist(a, b) < this.span * 0.1) return null;
    return this.add(this.frac(a), this.frac(b));
  }
  setScale(id) { this.scale = id; this.list.forEach(s => this.#tune(s)); }
  undo() { return this.list.pop(); }
  clear() { this.list = []; this.song = null; this.stretching = null; }

  // Eight strings, long to short, strung across `box` (fractions: left, top, right, bottom).
  harp([l, t, r, b]) {
    const old = this.song ? [] : this.list;
    this.song = null;
    const spots = Array.from({ length: 8 }, (_, i) => {
      const k = i / 7, u = l + (r - l) * k;
      return { a: { u: u - 0.012, v: t + (b - t) * 0.5 * k ** 1.5 }, b: { u: u + 0.012, v: b - (b - t) * 0.1 * k } };
    });
    this.list = spots.map((p, i) => ({ ...(old[i]?.step === i ? old[i] : { id: this.#id++ }), ...p, step: i }));
    this.list.forEach(s => { s.height = this.height(dist(this.px(s.a), this.px(s.b))); this.#tune(s); });
  }

  // A tune gets one string per note. A jam loop gets chords on the left and solo notes on the right.
  load(song) {
    this.clear();
    const row = (items, side) => items.forEach((item, i) => {
      const n = items.length, left = side === 'left';
      const v = n === 1 ? 0.45 : 0.71 - (0.53 * i) / (n - 1), long = 0.34 - 0.05 * (i / n);
      const [u0, u1] = left ? [0.05, 0.05 + long] : [0.95 - long, 0.95];
      this.add({ u: u0, v: v + (left ? 0 : 0.015) }, { u: u1, v: v + (left ? 0.015 : 0) }, { ...item, fixed: true });
    });
    if (song.chords) {
      const seen = new Set(), chords = song.chords.filter(c => !seen.has(c.name) && seen.add(c.name));
      row(chords.map(c => ({ midi: c.notes[0], chord: c.notes, label: c.name })).reverse(), 'left'); // first chord on top
      row(song.solo.map(midi => ({ midi })), 'right');
      this.song = { id: song.id, name: song.name, loop: true, chords: song.chords, at: 0 };
      return;
    }
    const notes = [...new Set(song.notes)].sort((x, y) => x - y).map(midi => ({ midi })), half = Math.ceil(notes.length / 2);
    row(notes.slice(0, half), 'left');
    row(notes.slice(half), 'right');
    this.song = { id: song.id, name: song.name, notes: song.notes, at: 0 };
  }
  get next() {
    const { song } = this;
    if (!song) return null;
    return this.list.find(s => (song.loop ? s.label === song.chords[song.at].name : s.midi === song.notes[song.at])) ?? null;
  }

  endNear(p, reach = 0.065) {
    if (this.song) return null;
    let best = null, d = reach * this.unit;
    for (const s of this.list) for (const end of ['a', 'b']) {
      const here = dist(p, this.px(s[end]));
      if (here < d) { d = here; best = { s, end }; }
    }
    return best;
  }
  grab({ s, end }) {
    // Keep the note it has now, and change it from there.
    const { height } = this.#measure(s);
    const now = (s.midi - LOW) / (HIGH - LOW);
    return { s, end, offset: now - height };
  }
  #measure(s) { return { height: this.height(dist(this.px(s.a), this.px(s.b))) }; }
  // Moves a held end. True when that changed the note.
  move(held, p) {
    const { s, end } = held, was = s.midi;
    s[end] = this.frac({ x: clamp(p.x, 0, this.w), y: clamp(p.y, 0, this.h) });
    s.step = null;
    s.height = this.#measure(s).height + held.offset;
    this.#tune(s);
    return s.midi !== was;
  }

  strike(s, along, strength) {
    const { song } = this;
    if (song?.loop) {
      // Everything sounds in a jam. Without drums to lead, playing a chord calls up the next one.
      if (s === this.next && !this.led) song.at = (song.at + 1) % song.chords.length;
    } else if (song) {
      if (s !== this.next) return null; // in a tune, only the next string answers
      song.at++;
      if (song.at === song.notes.length) { song.at = 0; return { s, along, strength, finished: true }; }
    }
    return { s, along, strength };
  }

  // One finger (or pointer) moved p→q in dt ms. Returns the strings it played.
  sweep({ finger, hand = finger, p, q, dt, t, slowest = 0.05, gap = 40 }) {
    const hits = [], speed = (dist(p, q) / Math.max(dt, 1)) * 1000 / this.unit;
    for (const s of [...this.list]) {
      const a = this.px(s.a), b = this.px(s.b), key = `${finger}|${s.id}`, group = `${hand}|${s.id}`;
      const along = cut(p, q, a, b);
      if (this.#resting.has(key)) {
        if (distToLine(q, a, b) > this.unit * 0.02) this.#resting.delete(key);
        if (distToLine(p, a, b) <= this.unit * 0.02) continue;
      }
      if (along === null || speed < slowest) continue;
      if (distToLine(q, a, b) <= this.unit * 0.02) this.#resting.set(key, true);
      if (t - (this.#struck.get(group) ?? -1e9) < gap) continue;
      const hit = this.strike(s, along, clamp(Math.sqrt(speed / 5), 0.25, 1));
      if (!hit) continue;
      this.#struck.set(group, t);
      // How far along the move the string was, so a fast sweep plays in order.
      hits.push({ ...hit, when: distToLine(p, a, b) });
    }
    if (this.#struck.size > 400) this.#struck.clear();
    if (this.#resting.size > 400) this.#resting.clear();
    return hits.sort((x, y) => x.when - y.when);
  }
}
