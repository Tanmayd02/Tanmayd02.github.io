// Every sound is made here from scratch; there are no recordings to download.
import { freq } from './music.js';

export const VOICES = [
  { id: 'sitar', name: 'Sitar' },
  { id: 'harp', name: 'Soft harp' },
  { id: 'santoor', name: 'Santoor' },
];

// One plucked note as samples. Strings are a short burst of noise going round a loop
// that is one wave long and loses a little brightness on every lap (Karplus-Strong).
export function render(voice, midi, rate) {
  const f = freq(midi), n = Math.floor(rate * (voice === 'santoor' ? 2.8 : 3.6)), out = new Float32Array(n);
  let seed = midi * 7919 + 17;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;

  if (voice === 'santoor') {
    // Struck wire: slightly stretched overtones, and two wires per note that beat gently.
    for (const [k, loud] of [[1, 1], [2, 0.62], [3, 0.36], [4, 0.26], [5, 0.15], [7, 0.1], [9, 0.05]]) {
      const partial = f * k * Math.sqrt(1 + 0.0004 * k * k);
      if (partial > rate * 0.45) continue;
      const fade = (1.5 * (261 / f) ** 0.35) / k ** 0.75;
      for (const detune of [0.9993, 1.0007]) {
        const w = (2 * Math.PI * partial * detune) / rate;
        for (let i = 0; i < n; i++) out[i] += loud * Math.sin(w * i) * Math.exp(-i / (rate * fade));
      }
    }
    for (let i = 0; i < rate * 0.008; i++) out[i] += noise() * 0.7 * (1 - i / (rate * 0.008));
  } else {
    const sitar = voice === 'sitar', damp = sitar ? 0.22 : 0.5, lap = rate / f;
    let size = Math.floor(lap - damp), part = lap - damp - size;
    if (part < 0.1) { size--; part++; }
    const bend = (1 - part) / (1 + part), ring = sitar ? 5 : 4;
    const keep = 10 ** (-3 / (f * ring * (220 / f) ** 0.45));
    // The pluck: noise, softened, with a gap that depends on where the string is plucked.
    const loop = new Float32Array(size), raw = new Float32Array(size), soft = sitar ? 0.25 : 0.72;
    let last = 0, mean = 0;
    for (let i = 0; i < size; i++) raw[i] = last = noise() * (1 - soft) + last * soft;
    const pick = Math.max(1, Math.round(size * (sitar ? 0.11 : 0.36)));
    for (let i = 0; i < size; i++) mean += loop[i] = raw[i] - 0.85 * raw[(i - pick + size) % size];
    for (let i = 0; i < size; i++) loop[i] -= mean / size;

    let at = 0, before = 0, ax = 0, ay = 0, level = 0, low = 0, band = 0;
    for (let i = 0; i < n; i++) {
      const y = loop[at], dull = keep * ((1 - damp) * y + damp * before);
      before = y;
      ay = bend * (dull - ay) + ax; ax = dull; // a fraction of a sample, to be exactly in tune
      loop[at] = ay;
      at = at + 1 === size ? 0 : at + 1;
      if (!sitar) { out[i] = y; continue; }
      // The sitar's buzz: the string grazes its bridge, and the bright part slides down as it settles.
      level = Math.max(Math.abs(y), level * (1 - 1 / (rate * 0.05)));
      const graze = level > 1e-5 ? Math.tanh((3.5 * y) / level) * level : 0;
      const centre = Math.min(rate / 7, f * (3 + 7 * Math.exp(-i / (rate * 0.55))));
      const g = 2 * Math.sin((Math.PI * centre) / rate);
      low += g * band;
      band += g * (graze - low - 0.35 * band);
      out[i] = 0.62 * y + 0.42 * band;
    }
  }
  let peak = 1e-6;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const tail = rate * 0.25;
  for (let i = 0; i < n; i++) out[i] *= (0.9 / peak) * Math.min(1, i / 24, (n - i) / tail);
  return out;
}

export class Sound {
  voice = 'sitar';
  #made = new Map();
  #ringing = new Map();
  #drone = null;

  // Must be called from a tap or click: browsers keep pages silent until then.
  async start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }));
      try { navigator.audioSession.type = 'playback'; } catch {} // iPhone: play even on silent
      this.out = ctx.createGain();
      this.out.gain.value = 0.8;
      const press = ctx.createDynamicsCompressor();
      press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.003;
      this.out.connect(press).connect(ctx.destination);
      this.press = press;
      const len = ctx.sampleRate * 1.9, room = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = room.getChannelData(c);
        let v = 0;
        for (let i = 0; i < len; i++) d[i] = (v += ((Math.random() * 2 - 1) - v) * (0.15 + 0.55 * (1 - i / len))) * (1 - i / len) ** 3;
      }
      const reverb = ctx.createConvolver();
      reverb.buffer = room;
      this.room = ctx.createGain();
      this.room.gain.value = 0.32;
      this.room.connect(reverb).connect(this.out);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }
  #buffer(midi, voice = this.voice) {
    const key = voice + midi;
    if (!this.#made.has(key)) {
      const data = render(voice, midi, this.ctx.sampleRate), b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
      b.copyToChannel(data, 0);
      this.#made.set(key, b);
    }
    return this.#made.get(key);
  }
  // Make notes ahead of time, one at a time, so the first pluck isn't late.
  warm(notes) {
    if (!this.ctx) return;
    const voice = this.voice, todo = [...new Set(notes)].filter(m => !this.#made.has(voice + m));
    const step = () => { const m = todo.pop(); if (m !== undefined) { this.#buffer(m, voice); setTimeout(step, 12); } };
    setTimeout(step, 12);
  }
  pluck(id, midi, strength = 0.7, pan = 0, { voice = this.voice, loud = 0.62, delay = 0 } = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), vol = ctx.createGain(), side = ctx.createStereoPanner?.() ?? ctx.createGain();
    src.buffer = this.#buffer(midi, voice);
    tone.type = 'lowpass';
    tone.frequency.value = 900 + 9000 * strength ** 1.6;
    vol.gain.setValueAtTime(loud * (0.25 + 0.75 * strength), t);
    if (side.pan) side.pan.value = Math.max(-0.7, Math.min(0.7, pan));
    src.connect(tone).connect(vol).connect(side);
    side.connect(this.out); side.connect(this.room);
    const old = this.#ringing.get(id); // the same string can't ring twice
    if (old) { old.gain.setTargetAtTime(0, t, 0.015); }
    this.#ringing.set(id, vol);
    src.start(t);
    src.onended = () => { side.disconnect(); if (this.#ringing.get(id) === vol) this.#ringing.delete(id); };
  }
  // The tanpura: four slow strings going round underneath.
  get droning() { return !!this.#drone; }
  drone(on) {
    clearInterval(this.#drone);
    this.#drone = null;
    if (!on) { for (const [id, v] of this.#ringing) if (String(id).startsWith('drone')) v.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); return; }
    let i = 0;
    const next = () => { const k = i++ % 4; this.pluck(`drone${k}`, [55, 60, 60, 48][k], 0.4, [-0.3, -0.1, 0.1, 0.3][k], { voice: 'sitar', loud: 0.3 }); };
    this.#drone = setInterval(next, 950);
    next();
  }
  // For recording a clip with sound.
  tap() { const d = this.ctx.createMediaStreamDestination(); this.press.connect(d); return { stream: d.stream, end: () => this.press.disconnect(d) }; }
}
