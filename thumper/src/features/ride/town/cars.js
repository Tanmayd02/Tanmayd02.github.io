/* Traffic that lives on the real roads. Every vehicle drives from junction to junction, keeps left, picks a way on, slows for
   corners and stops for whoever is in front, you included. The ones you have left behind come back somewhere ahead. */
import { pace } from './net.js';

const FAR = 280,
  SHY = { truck: 0.75, bus: 0.75, auto: 0.8, scooter: 1.02, hatch: 1, suv: 1.08 };

export function createTraffic(net, seed = 5) {
  let q = seed;
  const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) r();
  const big = k => k === 'bus' || k === 'truck';
  /* the next road from here; heavy vehicles stay out of the lanes */
  const next = (c, e) => {
    const h = net.headIn(e),
      ways = e.to.out.filter(o => {
        const t = net.headOut(o) - h;
        return Math.cos(t) > -0.85 && (!big(c.kind) || o.road.rank <= 5 || (o.road.rank >= 9 && o.road.rank <= 13)) && o.len > 3;
      });
    if (!ways.length) return null;
    const w = ways.map(o => (Math.cos(net.headOut(o) - h) > 0.7 ? 2.5 : 1) * (o.road.rank === 8 ? 0.15 : o.road.rank <= 5 ? 2 : 1));
    let x = r() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ways.length; i++) if ((x -= w[i]) <= 0) return ways[i];
    return ways.at(-1);
  };
  const add = (c, e) => {
    const p = net.pointsOf(e);
    p.forEach((v, i) => {
      if (i || !c.line.length) {
        const l = c.line.at(-1);
        c.line.push({
          x: v[0],
          z: v[1],
          y: v[2],
          s: l ? l.s + Math.hypot(v[0] - l.x, v[1] - l.z) : 0,
          road: e.road,
          node: i === p.length - 1,
        });
      }
    });
    c.edge = e;
  };
  const spot = (c, s) => {
    const l = c.line;
    let i = 0;
    while (i < l.length - 2 && l[i + 1].s < s) i++;
    const a = l[i],
      b = l[i + 1],
      f = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    return {
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      y: a.y + (b.y - a.y) * f,
      h: Math.atan2(b.z - a.z, b.x - a.x),
      road: b.road,
      next: b,
    };
  };
  const offset = (c, road) => (road.one ? (road.w >= 7 ? road.w * 0.22 * c.lane : -road.w * 0.1) : -road.w * 0.25);
  const place = c => {
    /* the corner is cut a little, as everybody does */
    const a = spot(c, c.at - 2.2),
      b = spot(c, c.at + 2.6),
      m = spot(c, c.at),
      h = Math.atan2(b.z - a.z, b.x - a.x) || m.h;
    c.off += (offset(c, m.road) - c.off) * 0.08;
    const x = (a.x + b.x + m.x * 2) / 4,
      z = (a.z + b.z + m.z * 2) / 4;
    c.g.position.set(x - Math.sin(h) * c.off, m.y, z + Math.cos(h) * c.off);
    c.h = h;
    c.g.rotation.set(0, -h, 0);
    c.road = m.road;
  };
  /* somewhere on a road, not too near and not too far. ahead: rather in front of you */
  const spawn = (c, me, low, high) => {
    for (let n = 0; n < 24; n++) {
      const a = me.h + (r() - 0.5) * (n < 14 ? 2.2 : 6.28),
        d = low + r() * (high - low),
        e = net.nearest(me.x + Math.cos(a) * d, me.z + Math.sin(a) * d, {
          reach: 60,
          y: 0,
          fit: o => o.rank !== 8 && o.p.length > 3 && (!big(c.kind) || o.rank <= 5 || (o.rank >= 9 && o.rank <= 13)),
        });
      if (!e || Math.hypot(e.x - me.x, e.z - me.z) < low * 0.8) continue;
      const ways = net.joins(e, null);
      if (!ways.length) continue;
      const j = ways[Math.floor(r() * ways.length)];
      c.line = j.pts.map((v, i, l) => ({ x: v[0], z: v[1], y: v[2], s: 0, road: j.road, node: i === l.length - 1 }));
      for (let i = 1; i < c.line.length; i++)
        c.line[i].s = c.line[i - 1].s + Math.hypot(c.line[i].x - c.line[i - 1].x, c.line[i].z - c.line[i - 1].z);
      if (c.line.at(-1).s < 3) continue;
      /* an edge that ends at the same place, to go on from */
      c.edge = { to: j.node, a: 0, b: 1, road: { p: [c.line.at(-2).x, c.line.at(-2).z, c.line.at(-1).x, c.line.at(-1).z] } };
      c.at = 0.5;
      c.v = 3 + r() * 4;
      c.off = offset(c, j.road);
      c.wait = 0;
      c.still = 0;
      c.live = true;
      c.g.visible = true;
      place(c);
      return true;
    }
    c.live = false;
    c.g.visible = false;
    return false;
  };
  /* You are coming through the next junction, and they come from the side, turn across you or turn off as you pass them: they wait short of it. Returns
     the metres they have left before their line, or null when they need not wait, or are already in it */
  const giveWay = (c, me) => {
    if (me.v < 2) return null;
    const i = c.line.findIndex(p => p.node && p.s > c.at),
      n = c.line[i],
      on = c.line[i + 1];
    if (!on || n.s - c.at > 40) return null;
    const dx = n.x - me.x,
      dz = n.z - me.z,
      fx = Math.cos(me.h),
      fz = Math.sin(me.h),
      far = dx * fx + dz * fz;
    if (far < -3 || far > 14 + me.v * 4.5 || Math.abs(dz * fx - dx * fz) > 13) return null;
    const a = c.line[i - 1] || n,
      same = Math.cos(c.h - me.h),
      h = Math.atan2(n.z - a.z, n.x - a.x),
      turn = i ? Math.sin(Math.atan2(on.z - n.z, on.x - n.x) - h) : 0;
    if (same > 0.8) {
      /* it goes your way. Before it turns off, it lets you by when you are about to pass it on that side */
      const ox = me.x - c.g.position.x,
        oz = me.z - c.g.position.z,
        behind = -(ox * Math.cos(c.h) + oz * Math.sin(c.h)),
        side = (oz * Math.cos(c.h) - ox * Math.sin(c.h)) * Math.sign(turn);
      if (Math.abs(turn) < 0.5 || side < c.g.userData.wide + 0.3 || side > 6 || behind < -c.g.userData.half - 1) return null;
      if (behind > 4 + Math.max(0, me.v - c.v) * 4) return null;
    } else if (same < -0.8 && turn < 0.5) return null;
    const gap = n.s - c.at - c.g.userData.half - (me.w || 8) / 2 - 1.5;
    return gap < -1 ? null : gap;
  };
  return {
    spawn,
    /* cars: { g, kind, lane }. me: { x, z, h, v, y } */
    step(dt, cars, me) {
      for (const c of cars) {
        const d = c.live ? Math.hypot(c.g.position.x - me.x, c.g.position.z - me.z) : 1e9;
        if (d > FAR && c.wait < 1e6) {
          spawn(c, me, me.first ? 35 : 130, 230);
          if (!c.live) continue;
        }
        if (!c.live) continue;
        /* road ahead */
        while (c.line.at(-1).s - c.at < 45) {
          const e = next(c, c.edge);
          if (!e) break;
          add(c, e);
        }
        while (c.line.length > 3 && c.line[1].s < c.at - 8) c.line.shift();
        const end = c.line.at(-1).s - c.at;
        let want = (pace(c.road || c.line[0].road) / 3.6) * 0.92 * (SHY[c.kind] || 1);
        if (end < 12) want = Math.min(want, Math.max(0, end - 3));
        /* corners */
        const h1 = spot(c, c.at + 5 + c.v * 0.9).h,
          bend = Math.abs(Math.atan2(Math.sin(h1 - c.h), Math.cos(h1 - c.h)));
        if (bend > 0.25) want = Math.min(want, Math.max(3.2, 9.5 - bend * 5));
        /* whoever is in front, in a lane as wide as you are */
        const fx = Math.cos(c.h),
          fz = Math.sin(c.h),
          { half, wide } = c.g.userData;
        let stop = null;
        const look = (x, z, v, h, len, wd) => {
          const dx = x - c.g.position.x,
            dz = z - c.g.position.z,
            along = dx * fx + dz * fz,
            across = Math.abs(-dx * fz + dz * fx),
            gap = along - half - len;
          /* they leave each other room, but after standing for a while they squeeze past */
          const room = c.slim > 0 ? -0.15 : 0.35 + (Math.cos(h - c.h) < 0.4 ? 0.5 : 0);
          if (along <= 0 || gap > 8 + c.v * 1.5 || across > wide + wd + room) return false;
          const s = Math.max(0, v * Math.max(0, Math.cos(h - c.h)));
          want = Math.min(want, Math.max(0, s * 0.95 + (gap - 2.2) * 0.55));
          return (stop = true);
        };
        for (const o of cars)
          if (o !== c && o.live && Math.abs(o.g.position.x - c.g.position.x) < 40 && Math.abs(o.g.position.z - c.g.position.z) < 40)
            look(o.g.position.x, o.g.position.z, o.v, o.h, o.g.userData.half, o.g.userData.wide);
        const yours = Math.abs(me.y - c.g.position.y) < 2.5 && d < 40;
        const you = yours && look(me.x, me.z, me.v, me.h, 1, 0.4);
        const gap = Math.abs(me.y - c.g.position.y) < 2.5 ? giveWay(c, me) : null;
        if (gap !== null) want = Math.min(want, gap > 0.5 ? Math.sqrt(5 * gap) : 0);
        if (c.wait > 1e6) want = 0;
        /* two that wait for each other would wait for ever. After three seconds they squeeze past; where there is no room even
           for that, the first one goes, unless it is you who stands there */
        c.still = c.v < 0.4 && stop && c.wait < 1e6 ? c.still + dt : 0;
        c.slim = c.still > 3 ? 7 : Math.max(0, (c.slim || 0) - dt);
        c.push = c.still > 6 + (c.lane + 1) * 1.5 ? 4 : Math.max(0, (c.push || 0) - dt);
        if (c.push && !you && end > 6) want = Math.max(want, 2.5);
        c.v = Math.max(0, c.v + Math.max(-8.5 * dt, Math.min(2.1 * dt, want - c.v)));
        c.now = c.v;
        c.at += c.v * dt;
        place(c);
      }
    },
  };
}
