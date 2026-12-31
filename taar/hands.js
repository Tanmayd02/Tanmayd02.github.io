// Turns hand positions into pinches, sweeps and stretched strings.
// Input: for each hand, 21 points in stage pixels, already mirrored.
import { dist } from './strings.js';

const TIPS = [4, 8, 12, 16, 20];
const CLOSE = 0.26, OPEN = 0.42;   // thumb-to-finger gap, compared to the palm
const HOLD = 180;                  // ms a pinch must last before it does anything
const FORGET = 220, FORGET_HELD = 480; // ms a hand may vanish from view
const HUSH = 380;                  // ms of silence after letting a string go

// One Euro filter: steady when the hand is still, no lag when it is fast.
class Steady {
  constructor(p) { this.x = p.x; this.y = p.y; this.v = 0; }
  next(p, dt, unit) {
    const s = Math.max(dt, 1) / 1000, blend = hz => 1 / (1 + 1 / (2 * Math.PI * hz * s));
    const raw = Math.hypot(p.x - this.x, p.y - this.y) / unit / s;
    this.v += (raw - this.v) * blend(2);
    const k = blend(4 + 16 * Math.max(this.v, raw * 0.5));
    this.x += (p.x - this.x) * k;
    this.y += (p.y - this.y) * k;
    return { x: this.x, y: this.y };
  }
}

const palm = pts => Math.max(dist(pts[0], pts[9]), dist(pts[5], pts[17]) * 1.3, 1);
const middle = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

export class Hands {
  list = [];
  #id = 1;
  #pull = null; // [hand, hand] stretching a new string
  constructor(strings) { this.strings = strings; }

  update(found, t) {
    const S = this.strings, events = [];
    this.#follow(found, t);

    // Hands holding the end of a string.
    for (const h of this.list) {
      if (!h.held) continue;
      if (!h.pinching || !S.list.includes(h.held.s)) { h.held = null; h.hushUntil = t + HUSH; }
      else if (h.seen === t && S.move(h.held, h.grip)) events.push({ type: 'retune', s: h.held.s });
    }

    // Two hands stretching a new string.
    if (this.#pull) {
      const [a, b] = this.#pull;
      if (S.song) { this.#pull = S.stretching = null; }
      else if (a.pinching && b.pinching) S.stretching = { a: a.grip, b: b.grip };
      else {
        const s = S.stretch(a.grip, b.grip);
        events.push(s ? { type: 'new', s } : { type: 'short' });
        a.hushUntil = b.hushUntil = t + HUSH;
        this.#pull = null;
      }
    } else if (!S.song) {
      const ready = this.list.filter(h => h.pinching && !h.held && t - h.since >= HOLD);
      if (ready.length >= 2) {
        this.#pull = ready.slice(0, 2);
        ready.forEach(h => (h.tried = true));
        S.stretching = { a: ready[0].grip, b: ready[1].grip };
        events.push({ type: 'pull' });
      } else if (ready.length === 1 && !ready[0].tried && !this.list.some(h => h !== ready[0] && h.pinching)) {
        // One hand pinching on its own may take hold of the end of a string.
        const h = ready[0], near = S.endNear(h.grip, 0.08);
        h.tried = true;
        if (near) { h.held = S.grab(near); events.push({ type: 'grab', s: near.s }); }
      }
    }

    if (!this.#pull) for (const h of this.list) {
      if (h.seen !== t || !h.before || h.pinching || t < h.hushUntil) continue;
      for (const tip of TIPS) for (const hit of S.sweep({
        finger: `${h.id}.${tip}`, hand: `h${h.id}`, p: h.before[tip], q: h.pts[tip], dt: h.dt, t, slowest: 0.3, gap: 150,
      })) events.push({ type: 'play', ...hit });
    }
    return events;
  }

  // Keep each hand's identity from frame to frame by where its wrist is.
  #follow(found, t) {
    const unit = this.strings.unit, fresh = [];
    for (const pts of found) // the tracker sometimes reports one hand twice
      if (!fresh.some(o => dist(o[0], pts[0]) + dist(o[9], pts[9]) < palm(pts) * 0.5)) fresh.push(pts);
    const pairs = this.list.flatMap(h => fresh.map(pts => ({ h, pts, d: dist(h.pts[0], pts[0]) }))).sort((a, b) => a.d - b.d);
    const doneHands = new Set(), donePts = new Set();
    for (const { h, pts, d } of pairs) {
      if (doneHands.has(h) || donePts.has(pts) || d > unit * 0.65) continue;
      doneHands.add(h); donePts.add(pts);
      this.#step(h, pts, t);
    }
    this.list = this.list.filter(h => {
      if (doneHands.has(h) || t - h.seen < (h.pinching ? FORGET_HELD : FORGET)) return true;
      h.pinching = false;
      return false;
    });
    for (const pts of fresh) if (!donePts.has(pts) && this.list.length < 2)
      this.list.push({ id: this.#id++, pts, before: null, seen: t, dt: 0, steady: pts.map(p => new Steady(p)), pinching: false, openFor: 0, hushUntil: 0, grip: middle(pts[4], pts[8]) });
  }

  #step(h, raw, t) {
    h.dt = t - h.seen;
    const pts = raw.map((p, i) => h.steady[i].next(p, h.dt, this.strings.unit));
    h.before = h.dt < 140 ? h.pts : null; // join short gaps, start over after long ones
    h.pts = pts;
    h.seen = t;
    const gap = dist(raw[4], raw[8]) / palm(raw);
    if (!h.pinching) {
      if (gap < CLOSE) Object.assign(h, { pinching: true, since: t, tried: false, openFor: 0, grip: middle(pts[4], pts[8]) });
      return;
    }
    // Follow the pinch only while it is shut, so opening the fingers doesn't drag the string.
    if (gap < OPEN) { h.openFor = 0; if (gap < (CLOSE + OPEN) / 2) h.grip = middle(pts[4], pts[8]); }
    else if ((h.openFor += h.dt) > 60) h.pinching = false;
  }
}
