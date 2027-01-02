// Draws the stage: camera or painted backdrop, strings, hands and flying guitar picks.
import { LOW, HIGH, noteName } from './music.js';

const COBALT = '#1b33c4', GROOVE = '#1629a3', SHINE = '#2b47e0', LABEL = '#ff5436', INK = '#0b1352', WHITE = '#fff';
const WIRE = [[255, 222, 60], [255, 250, 225], [255, 190, 226]]; // low, middle and high notes
const FACE = '600 15px "Instrument Sans", system-ui, sans-serif';

function wire(midi, alpha = 1) {
  const k = Math.min(1.999, Math.max(0, ((midi - LOW) / (HIGH - LOW)) * 2)), i = Math.floor(k), f = k - i;
  const c = WIRE[i].map((v, j) => Math.round(v + (WIRE[i + 1][j] - v) * f));
  return `rgba(${c},${alpha})`;
}

export class Stage {
  video = null;
  showVideo = true;
  names = 'letters';
  #picks = [];
  #rings = new Map(); // string id -> how it was last plucked
  #shown = new Map(); // string id -> where it is drawn, gliding to where it belongs
  #calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d', { alpha: false }); }

  resize(w, h) {
    this.w = w; this.h = h;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.#paintBackdrop(dpr);
  }

  // How camera pixels land on the stage: filled edge to edge, and mirrored.
  fit() {
    const vw = this.video.videoWidth || 16, vh = this.video.videoHeight || 9, k = Math.max(this.w / vw, this.h / vh);
    return { k, dw: vw * k, dh: vh * k, x: (this.w - vw * k) / 2, y: (this.h - vh * k) / 2 };
  }
  fromCamera(p) { const f = this.fit(); return { x: f.x + (1 - p.x) * f.dw, y: f.y + p.y * f.dh }; }

  // A record, larger than the screen, behind everything.
  #paintBackdrop(dpr) {
    const c = (this.backdrop = document.createElement('canvas')), { w, h } = this, wide = w > h;
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d'), R = wide ? Math.max(w * 0.5, h * 0.9) : h * 0.56;
    const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    g.scale(dpr, dpr);
    g.fillStyle = COBALT; g.fillRect(0, 0, w, h);
    g.translate(wide ? w * 0.72 : w * 0.56, wide ? h * 0.5 : h * 0.33);
    disc(R, GROOVE);
    // Light falling across the grooves
    g.fillStyle = COBALT;
    for (const a of [-0.95, 2.19]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.985, a, a + 0.5); g.fill(); }
    g.lineWidth = 1.5;
    [0.36, 0.4, 0.44, 0.48, 0.52, 0.58, 0.62, 0.66, 0.7, 0.74, 0.8, 0.84, 0.88, 0.92, 0.96].forEach(k => { g.strokeStyle = SHINE; g.beginPath(); g.arc(0, 0, R * k, 0, 7); g.stroke(); });
    disc(R * 0.3, LABEL); disc(R * 0.035, COBALT);
  }

  pluck({ s, along, strength }, t) {
    this.#rings.set(s.id, { t, along: Math.min(0.9, Math.max(0.1, along)), strength });
    if (this.#calm.matches) return;
    const a = s.a, b = s.b, x = (a.u + (b.u - a.u) * along) * this.w, y = (a.v + (b.v - a.v) * along) * this.h;
    for (let i = 0; i < 3 + strength * 6; i++) {
      const dir = Math.random() * Math.PI * 2, v = 40 + Math.random() * 190 * strength;
      this.#picks.push({ x, y, vx: Math.cos(dir) * v, vy: Math.sin(dir) * v - 60, turn: Math.random() * 7, spin: Math.random() * 8 - 4, size: 5 + Math.random() * 5, born: t, life: 900 + Math.random() * 900, color: wire(s.midi - 6 + Math.random() * 12) });
    }
    if (this.#picks.length > 140) this.#picks.splice(0, this.#picks.length - 140);
  }

  draw({ strings, hands, t }) {
    const { g, w, h } = this, dt = Math.min(50, t - (this.last ?? t)) / 1000;
    this.last = t;
    if (this.video && this.showVideo) this.#drawVideo();
    else g.drawImage(this.backdrop, 0, 0, w, h);

    const next = strings.next;
    for (const s of strings.list) this.#drawString(s, t, dt, strings, next);
    for (const id of this.#shown.keys()) if (!strings.list.some(s => s.id === id)) { this.#shown.delete(id); this.#rings.delete(id); }

    if (strings.stretching) {
      const { a, b } = strings.stretching, len = Math.hypot(a.x - b.x, a.y - b.y), ok = len >= strings.span * 0.1;
      const midi = strings.noteAt(strings.height(len));
      g.lineCap = 'round';
      g.strokeStyle = ok ? wire(midi) : 'rgba(255,255,255,.5)';
      g.lineWidth = 3;
      g.setLineDash(ok ? [] : [4, 8]);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.setLineDash([]);
      this.#peg(a); this.#peg(b);
      if (ok) this.#label(noteName(midi, this.names), (a.x + b.x) / 2, (a.y + b.y) / 2 - 16, 26);
    }
    this.#drawPicks(t, dt);
    for (const hand of hands) this.#drawHand(hand, t);
  }

  // The camera picture, dyed the colour of the instrument.
  #drawVideo() {
    const { g, w, h } = this, f = this.fit();
    g.save();
    g.translate(w, 0); g.scale(-1, 1);
    g.drawImage(this.video, w - f.x - f.dw, f.y, f.dw, f.dh);
    g.restore();
    g.globalCompositeOperation = 'color'; g.fillStyle = '#2c48e8'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#8d9dea'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(18,34,140,.3)'; g.fillRect(0, 0, w, h);
  }

  #drawString(s, t, dt, strings, next) {
    const { g, w, h } = this, want = [s.a.u, s.a.v, s.b.u, s.b.v];
    let at = this.#shown.get(s.id);
    if (!at) this.#shown.set(s.id, (at = [...want]));
    const k = this.#calm.matches ? 1 : 1 - Math.exp(-dt * 16);
    want.forEach((v, i) => (at[i] += (v - at[i]) * k));
    const ax = at[0] * w, ay = at[1] * h, bx = at[2] * w, by = at[3] * h, len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len, ny = (bx - ax) / len, waiting = next && s !== next && !strings.song.loop;
    const thick = 1.6 + 2.6 * (1 - (s.midi - LOW) / (HIGH - LOW)), ring = this.#rings.get(s.id), age = ring ? (t - ring.t) / 1000 : 9;
    g.lineCap = g.lineJoin = 'round';

    if (s === next) {
      const breathe = this.#calm.matches ? 0.5 : 0.5 + 0.5 * Math.sin(t / 190);
      g.strokeStyle = `rgba(255,255,255,${0.2 + 0.18 * breathe})`;
      g.lineWidth = 26 + 8 * breathe;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }

    // A plucked string is a blur: a soft lens where it swings, and a line where it is now.
    const swing = [], now = [], N = 36;
    if (age < 3) {
      const size = Math.min(26, len * 0.06) * ring.strength;
      for (let i = 0; i <= N; i++) {
        const x = i / N;
        let wide = 0, live = 0;
        for (let m = 1; m <= 5; m++) {
          const part = (Math.sin(m * Math.PI * ring.along) * Math.sin(m * Math.PI * x) * Math.exp(-age * (1.1 + m * 0.9))) / m ** 1.3;
          wide += part; live += part * Math.cos(age * 46 * m);
        }
        swing.push(Math.abs(wide) * size); now.push(live * size);
      }
      const spot = (i, off) => [ax + ((bx - ax) * i) / N + nx * off, ay + ((by - ay) * i) / N + ny * off];
      g.fillStyle = wire(s.midi, 0.3);
      g.beginPath();
      for (let i = 0; i <= N; i++) g.lineTo(...spot(i, swing[i]));
      for (let i = N; i >= 0; i--) g.lineTo(...spot(i, -swing[i]));
      g.fill();
    }
    g.globalAlpha = waiting ? 0.42 : 1;
    const line = () => {
      g.beginPath();
      if (age < 3 && !this.#calm.matches) for (let i = 0; i <= N; i++) g.lineTo(ax + ((bx - ax) * i) / N + nx * now[i], ay + ((by - ay) * i) / N + ny * now[i]);
      else { g.moveTo(ax, ay); g.lineTo(bx, by); }
      g.stroke();
    };
    g.strokeStyle = 'rgba(8,14,66,.6)'; g.lineWidth = thick + 4; line();
    g.strokeStyle = wire(s.midi); g.lineWidth = thick; line();
    this.#peg({ x: ax, y: ay }); this.#peg({ x: bx, y: by });
    const low = Math.abs(by - ay) > Math.abs(bx - ax) ? (by > ay ? [bx, by + 26] : [ax, ay + 26]) : [Math.min(ax, bx) + 16, (ax < bx ? ay : by) - 16];
    this.#label(s.label ?? noteName(s.midi, this.names), low[0], low[1], s === next ? 22 : 15);
    g.globalAlpha = 1;
  }

  #peg({ x, y }) {
    const { g } = this;
    g.fillStyle = 'rgba(8,14,66,.6)'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
  }
  #label(text, x, y, size) {
    const { g } = this;
    g.font = FACE.replace('15', size);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeStyle = 'rgba(8,14,66,.8)'; g.strokeText(text, x, y);
    g.fillStyle = WHITE; g.fillText(text, x, y);
  }

  #drawPicks(t, dt) {
    const { g } = this;
    this.#picks = this.#picks.filter(p => t - p.born < p.life);
    for (const p of this.#picks) {
      p.vx *= 1 - 1.8 * dt; p.vy += (170 - p.vy * 1.4) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt;
      g.globalAlpha = Math.min(1, (1 - (t - p.born) / p.life) * 2);
      g.fillStyle = p.color;
      const r = p.size, flip = 0.35 + 0.65 * Math.abs(Math.cos(p.turn * 1.3)); // a pick, tumbling
      g.save(); g.translate(p.x, p.y); g.rotate(p.turn); g.scale(flip, 1);
      g.beginPath(); g.moveTo(0, r); g.bezierCurveTo(-r * 0.5, r * 0.7, -r * 1.3, -r * 0.7, -r * 0.7, -r * 0.9); g.quadraticCurveTo(0, -r * 1.1, r * 0.7, -r * 0.9); g.bezierCurveTo(r * 1.3, -r * 0.7, r * 0.5, r * 0.7, 0, r); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }

  #drawHand(hand, t) {
    const { g } = this, p = hand.pts;
    g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = 2;
    g.beginPath();
    for (const chain of [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]])
      chain.forEach((i, n) => (n ? g.lineTo(p[i].x, p[i].y) : g.moveTo(p[i].x, p[i].y)));
    g.stroke();
    g.fillStyle = WHITE;
    for (const i of [4, 8, 12, 16, 20]) { g.beginPath(); g.arc(p[i].x, p[i].y, 5, 0, 7); g.fill(); }
    if (!hand.pinching) return;
    // The ring closes while a pinch is being held; once shut, the hand has hold.
    const held = Math.min(1, (t - hand.since) / 180);
    g.strokeStyle = '#ffe24a'; g.lineWidth = 4;
    g.beginPath(); g.arc(hand.grip.x, hand.grip.y, 17, -Math.PI / 2, -Math.PI / 2 + held * Math.PI * 2); g.stroke();
  }
}
