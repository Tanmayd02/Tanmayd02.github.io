import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { G, GRIP, LEAN, WET, clearLine, createHandling, follow, locate, pace } from '../../src/features/ride/handling.js';
import { HURT, block, circle, strike, touch } from '../../src/features/ride/solids.js';
import { limp, stiff } from '../../src/features/ride/tumble.js';

const ride = (o, secs, each) => {
  const h = createHandling();
  for (let t = 0; t < secs; t += 1 / 60) {
    h.step(1 / 60, { mu: GRIP.road, ...o });
    each?.(h, t);
    if (h.down) break;
  }
  return h;
};

describe('riding without help', () => {
  it('goes straight when nobody steers, whatever the road does', () => {
    const h = ride({ v: 15 }, 4);
    expect(h.z).toBeCloseTo(0, 9);
    expect(h.x).toBeCloseTo(60, 0);
  });
  it('turns the way it leans, by the lean the speed calls for', () => {
    const h = ride({ v: 12, steer: 0.4 }, 2.5);
    expect(h.lean).toBeGreaterThan(0.1);
    expect(h.psi).toBeGreaterThan(0);
    expect(Math.tan(h.lean)).toBeCloseTo((12 * 12 * h.k) / G, 2);
    expect(ride({ v: 12, steer: -0.4 }, 2.5).psi).toBeCloseTo(-h.psi, 6);
  });
  it('stands up again when the bars are let go', () => {
    const h = ride({ v: 12, steer: 0.5 }, 1);
    for (let i = 0; i < 180; i++) h.step(1 / 60, { v: 12, mu: 1 });
    expect(Math.abs(h.lean)).toBeLessThan(0.01);
  });
  it('can turn round in a street at walking pace', () => {
    const h = ride({ v: 2, steer: 1 }, 8);
    expect(h.down).toBe('');
    expect(Math.abs(h.psi)).toBeGreaterThan(Math.PI);
  });
  it('goes down when leaned too far, and sooner in the wet', () => {
    const dry = [],
      wet = [];
    expect(ride({ v: 18, steer: 1 }, 4, (_, t) => dry.push(t)).down).toMatch(/lean|slide/);
    expect(ride({ v: 18, steer: 0.75, mu: GRIP.road * WET }, 4, (_, t) => wet.push(t)).down).toBe('slide');
    expect(ride({ v: 18, steer: 0.45 }, 4).down).toBe('');
  });
  it('loses the front when braked hard while leaned over', () => {
    expect(ride({ v: 16, steer: 0.55, acc: 0 }, 4).down).toBe('');
    expect(ride({ v: 16, steer: 0.55, acc: -8.5 }, 4).down).toBe('slide');
  });
  it('touches its pegs before it falls', () => {
    let seen = false;
    ride({ v: 14, steer: 0.86 }, 4, h => (seen ||= h.scrape && !h.down));
    expect(seen).toBe(true);
    expect(LEAN.peg).toBeLessThan(LEAN.down);
  });
});

describe('the easy setting', () => {
  it('follows a bend by itself and cannot fall over', () => {
    const k = 1 / 60,
      at = s => ({ x: Math.sin(s * k) / k, z: (1 - Math.cos(s * k)) / k, h: s * k, k }),
      h = createHandling();
    h.place(0, -1.5, 0);
    let s = 0,
      d = -1.5;
    for (let i = 0; i < 900; i++) {
      h.step(1 / 60, { v: 14, guide: follow(at(s + 3), -1.5, d, h.psi, 14) });
      ({ s, d } = locate(at, h.x, h.z, s));
    }
    expect(s).toBeGreaterThan(190);
    expect(Math.abs(d + 1.5)).toBeLessThan(0.7);
    expect(h.down).toBe('');
  });
});

describe('riding into things', () => {
  it('knows inside from outside for circles and turned boxes', () => {
    expect(touch(circle(0, 0, 1), 2.5, 0, 1)).toBe(null);
    expect(touch(circle(0, 0, 1), 1.5, 0, 1)).toMatchObject({ nx: 1, nz: 0, depth: 0.5 });
    const b = block(10, 0, Math.PI / 2, 4, 1); // four metres either way along z
    expect(touch(b, 12, 0, 0.5)).toBe(null);
    const q = touch(b, 11.2, 3, 0.5);
    expect(q.nx).toBeCloseTo(1, 6);
    expect(q.depth).toBeCloseTo(0.3, 6);
  });
  it('tells a brush along a wall from riding straight into it', () => {
    const wall = [block(0, 2, 0, 50, 0.5)];
    const brush = strike(wall, { x: 0, z: 1.2, psi: 0.05 }, 10),
      head = strike(wall, { x: 0, z: 0.5, psi: Math.PI / 2 }, 10);
    expect(brush.closing).toBeLessThan(HURT.knock);
    expect(head.closing).toBeGreaterThan(HURT.down);
  });
  it('counts the speed of the other vehicle', () => {
    const car = Object.assign(block(2, 0, 0, 1.8, 0.8), { vx: 9, vz: 0 });
    expect(strike([car], { x: -0.4, z: 0, psi: 0 }, 10).closing).toBeCloseTo(1, 6);
  });
});

const bike = () =>
  stiff({
    mass: 180,
    inertia: new Vector3(14, 34, 32),
    com: new Vector3(0, 0.52, 0),
    points: [
      [0.7, 0, 0],
      [-0.7, 0, 0],
      [0.4, 1.05, 0.38],
      [0.4, 1.05, -0.38],
      [-0.1, 0.32, 0.34],
      [-0.1, 0.32, -0.34],
      [-0.8, 0.8, 0],
    ].map(p => ({ at: new Vector3(...p).sub(new Vector3(0, 0.52, 0)), mu: 0.5 })),
  });
describe('falling', () => {
  const flat = () => 0;
  it('a bike on its side slides to a stop and stays on the ground', () => {
    const b = bike();
    b.start(new Vector3(), new Quaternion(), new Vector3(14, 0, 0), new Vector3(2.5, 0, 0));
    let t = 0;
    for (; t < 8 && !(t > 1 && b.still()); t += 1 / 240) b.step(1 / 240, flat, []);
    expect(t).toBeLessThan(8);
    expect(b.p.x).toBeGreaterThan(8);
    expect(b.p.x).toBeLessThan(45);
    expect(b.p.y).toBeGreaterThan(0.1);
    expect(b.p.y).toBeLessThan(0.6);
    const up = new Vector3(0, 1, 0).applyQuaternion(b.q);
    expect(up.y, 'it is not standing').toBeLessThan(0.8);
  });
  it('a bike does not pass through a wall', () => {
    const b = bike();
    b.start(new Vector3(), new Quaternion(), new Vector3(15, 0, 0), new Vector3(0, 0, -3));
    for (let i = 0; i < 1200; i++) b.step(1 / 240, flat, [block(5, 0, 0, 1, 20, 'wall', 10)]);
    expect(b.p.x).toBeLessThan(4.6);
    expect(Number.isFinite(b.p.y + b.w.x)).toBe(true);
  });
  it('a rider keeps every bone its length, lands and lies still', () => {
    const J = {},
      set = (k, x, y, z) => (J[k] = new Vector3(x, y, z));
    set('hip', -0.2, 0.9, 0);
    set('sh', -0.05, 1.45, 0);
    set('nk', -0.03, 1.53, 0);
    set('hd', 0, 1.66, 0);
    for (const [s, z] of [
      ['L', -1],
      ['R', 1],
    ]) {
      set('h' + s, -0.18, 0.9, z * 0.1);
      set('kn' + s, 0.2, 0.75, z * 0.2);
      set('an' + s, -0.1, 0.4, z * 0.2);
      set('to' + s, 0.08, 0.35, z * 0.2);
      set('s1' + s, -0.05, 1.43, z * 0.18);
      set('el' + s, 0.15, 1.2, z * 0.3);
      set('wr' + s, 0.38, 1.05, z * 0.33);
      set('ha' + s, 0.44, 1.05, z * 0.33);
    }
    const L = J.knL.distanceTo(J.anL),
      r = limp();
    r.start(J, new Vector3(12, 2.5, 0), new Vector3(0, 0, -2), J.hip.clone());
    for (let i = 0; i < 240 * 6; i++) r.step(1 / 240, flat, []);
    expect(r.now.knL.distanceTo(r.now.anL)).toBeCloseTo(L, 1);
    expect(r.speed(1 / 240)).toBeLessThan(0.4);
    for (const k in r.now) expect(r.now[k].y, k).toBeGreaterThan(0);
    for (const k in r.now) expect(r.now[k].y, k).toBeLessThan(0.75);
    expect(r.now.hip.x).toBeGreaterThan(6);
    expect(r.now.hip.x).toBeLessThan(40);
  });
});

describe('the easy setting', () => {
  /* a straight, then a bend of 20 m from 100 to 130 */
  const at = s => ({ k: s > 100 && s < 130 ? 1 / 20 : 0 });
  it('leaves you alone on a straight', () => {
    expect(pace(() => ({ k: 0 }), 0, 20)).toBeGreaterThan(100);
    expect(pace(at, 0, 15)).toBeGreaterThan(20);
  });
  it('is slow enough for a bend before the bend begins, and slower in the rain', () => {
    const round = mu => {
      let s = 0,
        v = 25,
        worst = 0;
      for (; s < 130; s += v / 60) {
        const most = pace(at, s, v, { mu });
        v = v > most ? Math.max(most, v - 6 / 60) : v; // the brakes it uses are gentle
        if (s > 102) worst = Math.max(worst, (v * v) / 20 / G);
      }
      return worst;
    };
    expect(round(1)).toBeLessThan(0.4);
    expect(round(WET)).toBeLessThan(0.26);
  });
  it('stops behind something that has stopped', () => {
    const flat = () => ({ k: 0 });
    let gap = 80,
      v = 22;
    for (let i = 0; i < 60 * 30; i++) {
      v = Math.max(0, Math.min(v, Math.max(pace(flat, 0, v, { lead: [{ gap, v: 0 }] }), v - 6 / 60)));
      gap -= v / 60;
    }
    expect(gap).toBeGreaterThan(2);
    expect(v).toBeLessThan(0.2);
  });
  it('goes round what stands in the line, on your side, and never off the road', () => {
    expect(clearLine(-1.5, -1.5, 3, [])).toBe(-1.5);
    expect(clearLine(-1.5, -1.5, 3, [{ d: 2.5, r: 1.5 }])).toBe(-1.5);
    expect(clearLine(-1.5, -1.5, 3, [{ d: -3, r: 2 }])).toBeCloseTo(-1);
    expect(clearLine(-1.5, -1.9, 3, [{ d: -1.6, r: 1.8 }])).toBeCloseTo(0.2); // no road left on that side
    expect(clearLine(-1.5, 1, 3, [{ d: 0, r: 2, side: -1 }])).toBe(-2); // whoever comes the other way
    for (let i = 0; i < 200; i++) {
      const near = [0, 1, 2].map(j => ({ d: Math.sin(i * 7 + j * 3) * 4, r: 1 + (((i + j) * 13) % 20) / 10 }));
      expect(Math.abs(clearLine(-1.5, Math.sin(i) * 3, 2.6, near))).toBeLessThanOrEqual(2.6);
    }
  });
});

describe('handling reset', () => {
  it('clears latent steering and grip state when placed at a new position', () => {
    const h = createHandling();
    h.step(1 / 60, { steer: 0.8, v: 18, acc: 2, mu: 0.6 });
    h.knock(0.4, 0.2);

    h.place(12, 24, Math.PI / 2);

    expect(h).toMatchObject({
      x: 12,
      z: 24,
      psi: Math.PI / 2,
      lean: 0,
      leanV: 0,
      k: 0,
      kLow: 0,
      lat: 0,
      slide: 0,
      use: 0,
      scrape: false,
      down: '',
    });
    expect(h.left()).toBe(1);
  });
});
