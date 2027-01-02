// Run in this folder with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEATS, LOOPS, SONGS, SCALES, freq, readNotes, scaleNotes } from '../music.js';
import { Strings } from '../strings.js';
import { Hands } from '../hands.js';
import { render, renderDrum } from '../sound.js';

// A flat, open hand with its index fingertip at (x, y). `gap` is thumb to index, in palm sizes.
function hand(x, y, gap = 1.2) {
  const palm = 100, p = Array.from({ length: 21 }, (_, i) => ({ x: x + (i % 4) * 6, y: y + 90 }));
  p[0] = { x, y: y + 200 }; p[9] = { x, y: y + 100 }; p[5] = { x: x - 20, y: y + 105 }; p[17] = { x: x + 40, y: y + 110 };
  p[8] = { x, y }; p[4] = { x: x - gap * palm, y }; p[12] = { x: x + 12, y: y - 6 }; p[16] = { x: x + 24, y }; p[20] = { x: x + 36, y: y + 12 };
  return p;
}
function rig() { const s = new Strings(); s.resize(1280, 720); const h = new Hands(s); let t = 1000; return { s, h, go: (...found) => h.update(found, (t += 33)) }; }

test('every voice is in tune', () => {
  const rate = 48000;
  for (const voice of ['piano', 'guitar', 'synth', 'harp', 'sitar']) for (const midi of [48, 60, 67, 76, 84]) {
    const d = render(voice, midi, rate), f = freq(midi), from = rate * 0.3, n = rate;
    const power = hz => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), x = (2 * Math.PI * hz * i) / rate; a += w * d[from + i] * Math.cos(x); b += w * d[from + i] * Math.sin(x); } return a * a + b * b; };
    let best = 0, cents = 0;
    for (let c = -40; c <= 40; c += 1) { const e = power(f * 2 ** (c / 1200)); if (e > best) { best = e; cents = c; } }
    assert.ok(Math.abs(cents) <= 5, `${voice} ${midi} is ${cents} cents off`);
    assert.ok(d.every(v => Math.abs(v) <= 0.91), 'no clipping');
  }
});

test('songs use notes that exist, and each can be played to the end', () => {
  for (const song of SONGS) {
    const { s } = rig(); s.load(song);
    song.notes.forEach((m, i) => {
      assert.equal(s.next?.midi, m);
      for (const other of s.list) if (other !== s.next) assert.equal(s.strike(other, 0.5, 1), null);
      const hit = s.strike(s.next, 0.5, 1);
      assert.equal(!!hit.finished, i === song.notes.length - 1);
    });
  }
});

test('a sweep across the harp plays each string once, in order', () => {
  const { s } = rig(); s.harp([0.2, 0.17, 0.8, 0.76]);
  const ids = s.sweep({ finger: 'm', p: { x: 100, y: 450 }, q: { x: 1200, y: 450 }, dt: 100, t: 1 }).map(h => h.s.step);
  assert.deepEqual(ids, [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('shorter strings are higher, and every scale keeps its notes', () => {
  const { s } = rig();
  const long = s.stretch({ x: 100, y: 300 }, { x: 1000, y: 300 }), short = s.stretch({ x: 100, y: 400 }, { x: 350, y: 400 });
  assert.ok(short.midi > long.midi);
  for (const { id } of SCALES) { s.setScale(id); for (const k of s.list) assert.ok(scaleNotes(id).includes(k.midi)); }
});

test('pinch with both hands, pull apart, open: one string, and no stray notes', () => {
  const { s, go } = rig(), all = [];
  for (let i = 0; i < 4; i++) all.push(...go(hand(560, 360), hand(720, 360)));
  for (let i = 0; i < 9; i++) all.push(...go(hand(560, 360, 0.1), hand(720, 360, 0.1)));
  for (let i = 0; i <= 12; i++) all.push(...go(hand(560 - i * 25, 360, 0.1), hand(720 + i * 25, 360, 0.1)));
  for (let i = 0; i < 6; i++) all.push(...go(hand(260, 360, 0.1), hand(1020, 360, 0.1)));
  for (let i = 0; i < 6; i++) all.push(...go(hand(260, 360), hand(1020, 360)));
  assert.deepEqual(all.map(e => e.type), ['pull', 'new']);
  const len = s.px(s.list[0].b).x - s.px(s.list[0].a).x;
  assert.ok(Math.abs(Math.abs(len) - 760) < 60, `length ${len}`);
  // Later, one hand strikes down through it: one note, though four fingers cross it.
  for (let i = 0; i < 20; i++) go(hand(640, 60));
  const hits = [];
  for (let i = 0; i < 10; i++) hits.push(...go(hand(640, 60 + i * 60)));
  assert.equal(hits.filter(e => e.type === 'play').length, 1);
});

test('a quick pinch does nothing, and a still hand on a string is silent', () => {
  const { s, go } = rig(); s.stretch({ x: 300, y: 360 }, { x: 900, y: 360 });
  const out = [];
  for (let i = 0; i < 4; i++) out.push(...go(hand(300, 100, 0.1), hand(800, 100, 0.1)));
  for (let i = 0; i < 40; i++) out.push(...go(hand(600 + (i % 2) * 2, 359 + (i % 3))));
  assert.deepEqual(out, []);
});

test('one hand can take a string end and change its note', () => {
  const { s, go } = rig(); const k = s.stretch({ x: 300, y: 360 }, { x: 900, y: 360 }), was = k.midi, out = [];
  // the pinch point is halfway between thumb and index tip
  for (let i = 0; i < 9; i++) out.push(...go(hand(905, 360, 0.1)));
  assert.equal(out[0]?.type, 'grab');
  for (let i = 0; i < 16; i++) out.push(...go(hand(905 - i * 22, 360, 0.1)));
  assert.ok(k.midi > was);
  assert.ok(out.some(e => e.type === 'retune'));
});

test('strings keep their place when the screen turns', () => {
  const { s } = rig(); s.harp([0.1, 0.1, 0.9, 0.8]); const notes = s.list.map(k => k.midi);
  s.resize(390, 844);
  assert.deepEqual(s.list.map(k => k.midi), notes);
  assert.ok(s.list.every(k => s.px(k.b).x <= 390));
});

test('jam loops: every string sounds, chords lead on, and drums can take the lead', () => {
  for (const loop of LOOPS) {
    const { s } = rig(); s.load(loop);
    assert.equal(s.list.length, new Set(loop.chords.map(c => c.name)).size + loop.solo.length);
    for (const c of loop.chords) { assert.ok(c.root); assert.equal(s.next.label, c.name); assert.ok(s.strike(s.next, 0.5, 1)); }
    assert.equal(s.song.at, 0);
    assert.ok(s.strike(s.list.at(-1), 0.5, 1), 'solo notes sound');
    s.led = true; s.strike(s.next, 0.5, 1); assert.equal(s.song.at, 0);
    assert.ok(BEATS.some(b => b.id === loop.beat));
  }
});

test('typed notes are read, and mistakes are named', () => {
  assert.deepEqual(readNotes('C4 f#4, Bb3 | b e').notes, [60, 66, 58, 71, 64]);
  assert.equal(readNotes('C4 H4').bad, 'H4');
});

test('drum patterns are one bar long, and drums do not clip', () => {
  for (const b of BEATS) for (const k of ['kick', 'snare', 'clap', 'hat', 'bass']) if (b[k]) assert.match(b[k], /^[x.]{16}$/);
  for (const k of ['kick', 'snare', 'clap', 'hat']) assert.ok(renderDrum(k, 48000).every(v => Math.abs(v) <= 0.91));
});
