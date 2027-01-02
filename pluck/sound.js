// Every sound is made here from scratch; there are no recordings to download.
import { BEATS, freq } from './music.js';

export const VOICES = [
  { id: 'piano', name: 'Piano' },
  { id: 'guitar', name: 'Electric guitar' },
  { id: 'synth', name: 'Synth' },
  { id: 'harp', name: 'Harp' },
  { id: 'sitar', name: 'Sitar' },
];

const LENGTH = { piano: 3.4, guitar: 3.6, synth: 2.6, harp: 3.6, sitar: 3.6, bass: 1.2 };
function noiseFrom(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1; }

// Adds one fading sine wave to `out`.
function wave(out, rate, hz, loud, fade, rise = 0) {
  if (hz > rate * 0.45) return;
  const w = (2 * Math.PI * hz) / rate, c = 2 * Math.cos(w), drop = Math.exp(-1 / (rate * fade)), up = rate * rise;
  let a = 0, b = -Math.sin(w), level = loud;
  for (let i = 0; i < out.length && level > 1e-5; i++) {
    out[i] += a * level * (i < up ? i / up : 1);
    const next = c * a - b; b = a; a = next; level *= drop;
  }
}

// One note as samples. Strings are a short burst of noise going round a loop that is one
// wave long and loses a little brightness on every lap (Karplus-Strong).
export function render(voice, midi, rate) {
  const f = freq(midi), n = Math.floor(rate * LENGTH[voice]), out = new Float32Array(n), noise = noiseFrom(midi * 7919 + 17);

  if (voice === 'piano') {
    // Overtones stretch slightly, as in stiff wire, and each dies in two stages: a quick knock, then a long ring.
    for (let k = 1; k <= 14; k++) {
      const hz = f * k * Math.sqrt(1 + 0.00035 * k * k), loud = (Math.abs(Math.sin((k * Math.PI) / 7.3)) + 0.12) * k ** -0.85 * Math.exp(-hz / 4200);
      const ring = (2.1 * (261 / f) ** 0.45) / k ** 0.6;
      wave(out, rate, hz, loud * 0.65, ring * 0.22, 0.002);
      wave(out, rate, hz * 1.0002, loud * 0.45, ring, 0.002);
    }
    let soft = 0;
    for (let i = 0; i < rate * 0.03; i++) out[i] += (soft += (noise() - soft) * 0.12) * 0.5 * (1 - i / (rate * 0.03));
  } else if (voice === 'synth') {
    // Two saw waves a hair apart, bright at first and then closing.
    for (let k = 1; k <= 18; k++) for (const off of [0.998, 1.002]) wave(out, rate, f * k * off, 0.5 / k, 0.95 / k ** 0.55, 0.006);
  } else if (voice === 'bass') {
    wave(out, rate, f, 1, 0.42, 0.004); wave(out, rate, f * 2, 0.45, 0.26, 0.004); wave(out, rate, f * 3, 0.22, 0.14, 0.004); wave(out, rate, f * 4, 0.1, 0.08, 0.004);
  } else {
    const sitar = voice === 'sitar', guitar = voice === 'guitar', damp = sitar ? 0.22 : guitar ? 0.3 : 0.5, lap = rate / f;
    let size = Math.floor(lap - damp), part = lap - damp - size;
    if (part < 0.1) { size--; part++; }
    const bend = (1 - part) / (1 + part), ring = guitar ? 7 : sitar ? 5 : 4;
    const keep = 10 ** (-3 / (f * ring * (220 / f) ** 0.45));
    // The pluck: noise, softened, with a gap that depends on where the string is plucked.
    const loop = new Float32Array(size), raw = new Float32Array(size), soft = sitar ? 0.25 : guitar ? 0.5 : 0.72;
    let last = 0, mean = 0, big = 1e-6;
    for (let i = 0; i < size; i++) raw[i] = last = noise() * (1 - soft) + last * soft;
    const pick = Math.max(1, Math.round(size * (sitar ? 0.11 : guitar ? 0.18 : 0.36)));
    for (let i = 0; i < size; i++) mean += loop[i] = raw[i] - 0.85 * raw[(i - pick + size) % size];
    for (let i = 0; i < size; i++) { loop[i] -= mean / size; big = Math.max(big, Math.abs(loop[i])); }

    let at = 0, before = 0, ax = 0, ay = 0, level = 0, low = 0, band = 0, c1 = 0, c2 = 0, hum = 0;
    const cab = 1 - Math.exp((-2 * Math.PI * 3200) / rate), rumble = 1 - Math.exp((-2 * Math.PI * 80) / rate);
    for (let i = 0; i < n; i++) {
      const y = loop[at], dull = keep * ((1 - damp) * y + damp * before);
      before = y;
      ay = bend * (dull - ay) + ax; ax = dull; // a fraction of a sample, to be exactly in tune
      loop[at] = ay;
      at = at + 1 === size ? 0 : at + 1;
      if (guitar) {
        // An overdriven amp, then the speaker that rounds it off.
        const hot = Math.tanh((9 * y) / big) + 0.35 * Math.tanh((2 * y) / big);
        c1 += cab * (hot - c1); c2 += cab * (c1 - c2); hum += rumble * (c2 - hum);
        out[i] = c2 - hum;
      } else if (sitar) {
        // The buzz: the string grazes its bridge, and the bright part slides down as it settles.
        level = Math.max(Math.abs(y), level * (1 - 1 / (rate * 0.05)));
        const graze = level > 1e-5 ? Math.tanh((3.5 * y) / level) * level : 0;
        const centre = Math.min(rate / 7, f * (3 + 7 * Math.exp(-i / (rate * 0.55)))), g = 2 * Math.sin((Math.PI * centre) / rate);
        low += g * band;
        band += g * (graze - low - 0.35 * band);
        out[i] = 0.62 * y + 0.42 * band;
      } else out[i] = y;
    }
  }
  return level(out, rate * 0.25);
}

// Evens out the loudness and fades the end so nothing clicks.
function level(out, tail) {
  let peak = 1e-6;
  const n = out.length;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < n; i++) out[i] *= (0.9 / peak) * Math.min(1, i / 24, (n - i) / tail);
  return out;
}

export function renderDrum(kind, rate) {
  const out = new Float32Array(Math.floor(rate * { kick: 0.42, snare: 0.26, clap: 0.28, hat: 0.07 }[kind])), noise = noiseFrom(4242);
  let turn = 0, was = 0, high = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, hiss = noise();
    high = 0.72 * (high + hiss - was); was = hiss; // keeps only the bright part
    if (kind === 'kick') { turn += (2 * Math.PI * (46 + 130 * Math.exp(-t * 34))) / rate; out[i] = Math.tanh(1.7 * Math.sin(turn)) * Math.exp(-t * 9) + hiss * 0.15 * Math.exp(-t * 300); }
    if (kind === 'snare') { turn += (2 * Math.PI * (178 + 60 * Math.exp(-t * 50))) / rate; out[i] = 0.55 * Math.sin(turn) * Math.exp(-t * 22) + 0.75 * high * Math.exp(-t * 17); }
    if (kind === 'clap') out[i] = high * (t < 0.03 ? Math.exp(-(t % 0.01) * 260) : 0.8 * Math.exp(-(t - 0.03) * 21));
    if (kind === 'hat') out[i] = high * Math.exp(-t * 62);
  }
  return level(out, rate * 0.02);
}

export class Sound {
  voice = 'piano';
  groove = 'pop';
  bpm = 112;
  roots = null;  // bass notes, one per bar, during a jam loop
  onbar = null;  // called as each bar starts
  #made = new Map();
  #ringing = new Map();
  #drums = {};
  #beat = null;

  // Must be called from a tap or click: browsers keep pages silent until then.
  async start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }));
      try { navigator.audioSession.type = 'playback'; } catch {} // iPhone: play even on silent
      this.out = ctx.createGain();
      this.out.gain.value = 0.55;
      const press = ctx.createDynamicsCompressor();
      press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.003;
      const cap = ctx.createDynamicsCompressor(); // catches the loudest hits
      cap.threshold.value = -5; cap.knee.value = 0; cap.ratio.value = 20; cap.attack.value = 0.001; cap.release.value = 0.08;
      this.out.connect(press).connect(cap).connect(ctx.destination);
      this.press = cap;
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
  pluck(id, midi, strength = 0.7, pan = 0, { voice = this.voice, loud = 0.62, delay = 0, when } = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = Math.max(ctx.currentTime, when ?? 0) + delay, src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), vol = ctx.createGain(), side = ctx.createStereoPanner?.() ?? ctx.createGain();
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
  // A chord is a quick strum from the lowest note up.
  strum(id, notes, strength, pan) { notes.forEach((m, i) => this.pluck(`${id}.${i}`, m, strength, pan, { loud: 0.4, delay: i * 0.014 })); }

  get playing() { return !!this.#beat; }
  beat(on) {
    clearInterval(this.#beat);
    this.#beat = null;
    if (!on) return;
    const ctx = this.ctx, g = BEATS.find(b => b.id === this.groove), step = 60 / this.bpm / 4, run = {};
    for (const k of ['kick', 'snare', 'clap', 'hat']) if (!this.#drums[k]) {
      const d = renderDrum(k, ctx.sampleRate);
      (this.#drums[k] = ctx.createBuffer(1, d.length, ctx.sampleRate)).copyToChannel(d, 0);
    }
    this.roots?.forEach(m => this.#buffer(m, 'bass'));
    let at = ctx.currentTime + 0.1, n = 0;
    // Look a little ahead and book each hit with the audio clock, so the beat never wobbles.
    const book = () => {
      if (ctx.state !== 'running') return;
      if (at < ctx.currentTime) at = ctx.currentTime + 0.05;
      while (at < ctx.currentTime + 0.16) {
        const s = n % 16, bar = Math.floor(n / 16), t = at + (s % 2 ? step * (g.swing ?? 0) * 2 : 0);
        for (const [k, loud] of [['kick', 0.75], ['snare', 0.5], ['clap', 0.42], ['hat', s % 4 ? 0.13 : 0.19]]) if (g[k]?.[s] === 'x') this.#hit(this.#drums[k], t, loud);
        if (this.roots && g.bass[s] === 'x') this.pluck('bass', this.roots[bar % this.roots.length], 0.8, 0, { voice: 'bass', loud: 0.5, when: t });
        if (s === 0) setTimeout(() => run === this.run && this.playing && this.onbar?.(bar), Math.max(0, (t - ctx.currentTime) * 1000));
        at += step; n++;
      }
    };
    this.run = run;
    this.#beat = setInterval(book, 30);
    book();
  }
  #hit(buffer, t, loud) {
    const src = this.ctx.createBufferSource(), vol = this.ctx.createGain();
    src.buffer = buffer; vol.gain.value = loud;
    src.connect(vol).connect(this.out);
    src.start(t);
    src.onended = () => vol.disconnect();
  }
  // For recording a clip with sound.
  tap() { const d = this.ctx.createMediaStreamDestination(); this.press.connect(d); return { stream: d.stream, end: () => this.press.disconnect(d) }; }
}
