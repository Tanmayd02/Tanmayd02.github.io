/* The map of the city, drawn from the same roads the ride is built from, so the dot is always where the bike is.
   chart(): one to look at, drag, zoom and tap. mini(): the corner of the screen while you ride. */
const INK = '#ededeb',
  SOFT = '#a5a5a3',
  AMBER = '#eba236',
  GROUND = '#151617';
/* how far out each kind of road is still drawn, in dots per metre, and how bright */
const LOOK = r => {
  const k = r.rank;
  if (k <= 1) return [0, '#8a7a55', 1.25];
  if (k === 2 || k === 3) return [0, '#77787a', 1.1];
  if (k === 4 || (k >= 9 && k <= 13)) return [0.035, '#5f6164', 1];
  if (k === 5 || k === 6) return [0.16, '#434548', 0.9];
  return [0.32, '#36383b', 0.8];
};
const boxes = new WeakMap();
const boxOf = net => {
  let b = boxes.get(net);
  if (b) return b;
  b = net.roads.map(r => {
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < r.p.length; i += 2) {
      x0 = Math.min(x0, r.p[i]);
      x1 = Math.max(x1, r.p[i]);
      z0 = Math.min(z0, r.p[i + 1]);
      z1 = Math.max(z1, r.p[i + 1]);
    }
    return { r, x0, x1, z0, z1, look: LOOK(r) };
  });
  b.sort((a, c) => c.r.rank - a.r.rank);
  boxes.set(net, b);
  return b;
};
/* roads and names on a canvas. x, z: the place in the middle; s: dots per metre; w, h: size of the canvas in CSS dots */
function paint(c, net, { x, z, s, w, h, names = true, pins = [] }) {
  const X = v => (v - x) * s + w / 2,
    Z = v => (v - z) * s + h / 2,
    x0 = x - w / 2 / s,
    x1 = x + w / 2 / s,
    z0 = z - h / 2 / s,
    z1 = z + h / 2 / s;
  c.fillStyle = GROUND;
  c.fillRect(0, 0, w, h);
  c.lineCap = c.lineJoin = 'round';
  let style = '',
    open = false;
  const end = () => (open && c.stroke(), (open = false));
  for (const b of boxOf(net)) {
    if (b.look[0] > s || b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue;
    const wide = Math.max(b.look[2], Math.round(b.r.w * s * 0.85 * 2) / 2),
      k = b.look[1] + wide;
    if (k !== style) {
      end();
      style = k;
      c.strokeStyle = b.look[1];
      c.lineWidth = wide;
      c.beginPath();
      open = true;
    }
    const { p } = b.r;
    c.moveTo(X(p[0]), Z(p[1]));
    for (let i = 2; i < p.length; i += 2) c.lineTo(X(p[i]), Z(p[i + 1]));
  }
  end();
  if (!names) return { X, Z };
  /* names of places, the larger areas first, never one over another */
  const taken = [];
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 3;
  c.strokeStyle = '#111112';
  /* the start and the goal are written over them, so they leave that place free */
  c.font = '500 14px Archivo,sans-serif';
  for (const p of pins) {
    const a = c.measureText(p.name).width / 2 + 16,
      px = X(p.x);
    taken.push([px + (px + 2 * a < w ? a : -a), Z(p.z), a]);
  }
  const say = (t, px, pz, font, colour) => {
    if (pins.some(p => p.name === t)) return;
    c.font = font;
    const a = c.measureText(t).width / 2 + 6;
    if (px - a < 4 || px + a > w - 4 || pz < 12 || pz > h - 12) return;
    if (taken.some(q => Math.abs(q[0] - px) < q[2] + a && Math.abs(q[1] - pz) < 20)) return;
    taken.push([px, pz, a]);
    c.strokeText(t, px, pz);
    c.fillStyle = colour;
    c.fillText(t, px, pz);
  };
  const order = { suburb: 0, quarter: 1, neighbourhood: 1, locality: 2, commercial: 3, park: 3, building: 4 };
  for (const [t, lx, lz, kind] of net.map.labels.slice().sort((a, b) => order[a[3]] - order[b[3]])) {
    const k = order[kind];
    if (s < [0.035, 0.12, 0.16, 0.24, 0.4][k]) continue;
    say(t, X(lx), Z(lz), k < 2 ? '500 13px Archivo,sans-serif' : '400 12px Archivo,sans-serif', k < 2 ? '#c9c9c6' : SOFT);
  }
  if (s > 0.06) {
    const said = new Set();
    for (const { r, x0: a0, x1: a1, z0: b0, z1: b1 } of boxOf(net).slice().reverse()) {
      if (!r.name || said.has(r.name) || r.rank > (s > 0.5 ? 8 : 4) || a1 < x0 || a0 > x1 || b1 < z0 || b0 > z1) continue;
      const i = Math.floor(r.p.length / 4) * 2,
        px = X(r.p[i]),
        pz = Z(r.p[i + 1]);
      if (px < 0 || pz < 0 || px > w || pz > h) continue;
      said.add(r.name);
      say(r.name, px, pz, '400 11px Archivo,sans-serif', '#8d8f91');
    }
  }
  return { X, Z };
}
const line = (c, pts, X, Z, from = 0) => {
  c.beginPath();
  for (let i = from; i < pts.length; i += 2) c[i === from ? 'moveTo' : 'lineTo'](X(pts[i].x), Z(pts[i].z));
  c.lineTo(X(pts.at(-1).x), Z(pts.at(-1).z));
  c.stroke();
};
const pin = (c, x, z, colour, text, w) => {
  c.beginPath();
  c.arc(x, z, 7, 0, 6.3);
  c.fillStyle = colour;
  c.strokeStyle = '#111112';
  c.lineWidth = 2;
  c.fill();
  c.stroke();
  if (!text) return;
  c.font = '500 14px Archivo,sans-serif';
  c.textBaseline = 'middle';
  const right = x + 14 + c.measureText(text).width < w;
  c.textAlign = right ? 'left' : 'right';
  c.lineWidth = 4;
  c.strokeText(text, x + (right ? 13 : -13), z);
  c.fillStyle = INK;
  c.fillText(text, x + (right ? 13 : -13), z);
};
const arrow = (c, x, z, h, k = 1) => {
  c.save();
  c.translate(x, z);
  c.rotate(h);
  c.beginPath();
  c.moveTo(10 * k, 0);
  c.lineTo(-7 * k, 7 * k);
  c.lineTo(-3.5 * k, 0);
  c.lineTo(-7 * k, -7 * k);
  c.closePath();
  c.fillStyle = '#fff';
  c.strokeStyle = '#111112';
  c.lineWidth = 1.5;
  c.fill();
  c.stroke();
  c.restore();
};
/* a canvas as sharp as the screen, as large as its box */
const fit = cv => {
  const w = cv.clientWidth,
    h = cv.clientHeight,
    d = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  return [c, w, h];
};

/* onPick(place on a road): a tap. Without it the map can only be looked at */
export function createChart(cv, net, { onPick } = {}) {
  const v = { x: -1600, z: 700, s: 0.3 },
    o = { route: null, from: null, to: null, me: null, pin: null };
  let queued = 0;
  const draw = () => {
    queued = 0;
    const [c, w, h] = fit(cv);
    if (!w || !h) return;
    const { X, Z } = paint(c, net, { ...v, w, h, pins: [o.from, o.to, o.pin].filter(p => p?.name) });
    if (o.route) {
      c.strokeStyle = AMBER;
      c.lineWidth = 4;
      line(c, o.route, X, Z);
    }
    if (o.from) pin(c, X(o.from.x), Z(o.from.z), INK, o.from.name, w);
    if (o.to) pin(c, X(o.to.x), Z(o.to.z), AMBER, o.to.name, w);
    if (o.pin) pin(c, X(o.pin.x), Z(o.pin.z), AMBER, o.pin.name, w);
    if (o.me) arrow(c, X(o.me.x), Z(o.me.z), o.me.h, 1.2);
  };
  const ask = () => (queued ||= requestAnimationFrame(draw));
  const keep = () => {
    v.s = Math.max(0.03, Math.min(2.5, v.s));
    v.x = Math.max(-net.map.half, Math.min(net.map.half, v.x));
    v.z = Math.max(-net.map.half, Math.min(net.map.half, v.z));
    ask();
  };
  /* zoom so that the spot under the finger stays there */
  const zoom = (k, px = cv.clientWidth / 2, pz = cv.clientHeight / 2) => {
    const wx = v.x + (px - cv.clientWidth / 2) / v.s,
      wz = v.z + (pz - cv.clientHeight / 2) / v.s;
    v.s = Math.max(0.03, Math.min(2.5, v.s * k));
    v.x = wx - (px - cv.clientWidth / 2) / v.s;
    v.z = wz - (pz - cv.clientHeight / 2) / v.s;
    keep();
  };
  const down = new Map();
  let moved = 0,
    span = 0;
  const at = e => {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  cv.onpointerdown = e => {
    e.preventDefault();
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
    if (!down.size) moved = 0;
    down.set(e.pointerId, at(e));
    span = 0;
  };
  cv.onpointermove = e => {
    const was = down.get(e.pointerId);
    if (!was) return;
    const p = at(e);
    down.set(e.pointerId, p);
    if (down.size === 1) {
      moved += Math.hypot(p[0] - was[0], p[1] - was[1]);
      v.x -= (p[0] - was[0]) / v.s;
      v.z -= (p[1] - was[1]) / v.s;
      keep();
      return;
    }
    moved = 99;
    const [a, b] = [...down.values()],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (span) zoom(d / span, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    span = d;
  };
  cv.onpointerup = e => {
    if (!down.delete(e.pointerId) || down.size || moved > 8 || !onPick) return;
    const [px, pz] = at(e),
      x = v.x + (px - cv.clientWidth / 2) / v.s,
      z = v.z + (pz - cv.clientHeight / 2) / v.s,
      n = net.nearest(x, z, { reach: Math.min(400, 100 / v.s), fit: r => r.rank < 9 });
    if (n) onPick(n);
  };
  cv.onpointercancel = e => down.delete(e.pointerId);
  cv.onwheel = e => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0016), ...at(e));
  };
  cv.onkeydown = e => {
    const k = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
    if (k) ((v.x += k[0] / v.s), (v.z += k[1] / v.s), keep());
    else if (e.key === '+' || e.key === '=') zoom(1.4);
    else if (e.key === '-') zoom(1 / 1.4);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const seen = new ResizeObserver(ask);
  seen.observe(cv);
  return {
    view: v,
    zoom,
    set(q) {
      Object.assign(o, q);
      ask();
    },
    /* look at one place, or so that all of these fit in */
    look(places, s) {
      const xs = places.map(p => p.x),
        zs = places.map(p => p.z),
        x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        z0 = Math.min(...zs),
        z1 = Math.max(...zs),
        w = cv.clientWidth || 400,
        h = cv.clientHeight || 300;
      v.x = (x0 + x1) / 2;
      v.z = (z0 + z1) / 2;
      v.s = s || Math.min(1.2, (w * 0.78) / Math.max(120, x1 - x0), (h * 0.72) / Math.max(120, z1 - z0));
      keep();
    },
    rest: () => seen.disconnect(),
  };
}

/* The corner map: you in the middle, the way you ride up. The roads are drawn once on a larger sheet, which is then only
   turned and moved, so it costs next to nothing while riding */
export function createMini(cv, net) {
  const sheet = document.createElement('canvas'),
    S = 0.62,
    BIG = 560;
  let ox = 1e9,
    oz = 1e9;
  return (me, road, s, to) => {
    const [c, w, h] = fit(cv);
    if (!w) return;
    if (Math.hypot(me.x - ox, me.z - oz) * S > BIG / 2 - Math.hypot(w, h) / 2 - 4) {
      ox = me.x;
      oz = me.z;
      const d = Math.min(2, devicePixelRatio || 1);
      sheet.width = sheet.height = BIG * d;
      const q = sheet.getContext('2d');
      q.setTransform(d, 0, 0, d, 0, 0);
      paint(q, net, { x: ox, z: oz, s: S, w: BIG, h: BIG, names: false });
    }
    c.fillStyle = GROUND;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.62);
    c.rotate(-me.h - Math.PI / 2);
    c.drawImage(sheet, (ox - me.x) * S - BIG / 2, (oz - me.z) * S - BIG / 2, BIG, BIG);
    const X = v => (v - me.x) * S,
      Z = v => (v - me.z) * S;
    if (road && to) {
      c.strokeStyle = AMBER;
      c.lineWidth = 4;
      c.lineCap = c.lineJoin = 'round';
      const from = Math.max(0, Math.min(road.pts.length - 2, Math.round(s / road.step)));
      line(c, road.pts.slice(0, from + 160), X, Z, from);
    }
    if (to) {
      let x = X(to.x),
        z = Z(to.z);
      const d = Math.hypot(x, z),
        most = Math.min(w, h) / 2 - 10;
      if (d > most) ((x *= most / d), (z *= most / d));
      c.beginPath();
      c.arc(x, z, 5, 0, 6.3);
      c.fillStyle = AMBER;
      c.strokeStyle = '#111112';
      c.lineWidth = 1.5;
      c.fill();
      c.stroke();
    }
    c.restore();
    arrow(c, w / 2, h * 0.62, -Math.PI / 2);
  };
}
