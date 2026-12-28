import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { gang, join, rough } from '../../src/models/join.js';
import { rest } from '../../src/core/rest.js';

/* a small stand-in for a bike: a frame of plain pieces, a wheel that rolls, bars that turn */
function toy() {
  const root = new T.Group(),
    M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.2 }),
    piece = (to, m, x = 0, y = 1, s = 0.2) => {
      const o = new T.Mesh(new T.BoxGeometry(s, s, s), m);
      o.position.set(x, y, 0);
      o.castShadow = o.receiveShadow = true;
      to.add(o);
      return o;
    },
    part = name => {
      const g = new T.Group();
      g.name = name;
      root.add(g);
      return g;
    };
  const frame = part('frame'),
    front = part('front-wheel'),
    steer = new T.Group(),
    glass = new T.MeshStandardMaterial({ transparent: true, opacity: 0.3 });
  root.add(steer);
  const list = [
    piece(frame, M(0xff0000), 0.4),
    piece(frame, M(0x00ff00), 0.5),
    piece(frame, M(0x0000ff), -0.6),
    piece(frame, glass, 0.4),
    piece(frame, glass, 0.5),
    piece(front, M(0x222222), 0.7, 0.3),
    piece(front, M(0x444444), 0.7, 0.35),
    piece(steer, M(0x888888), 0.5, 1.1),
    piece(steer, M(0x999999), 0.5, 1.2),
    piece(frame, M(0x101010), 0.4, 1, 0.01), // a bolt
  ];
  return {
    root,
    list,
    parts: { frame, 'front-wheel': front },
    steer,
    setSteer: a => (steer.rotation.y = a),
    setSpin: a => (front.rotation.z = a),
  };
}
const drawn = b => {
  const l = [];
  b.root.traverse(o => o.isMesh && o.layers.mask & 1 && l.push(o));
  return l;
};
const triangles = l => l.reduce((n, o) => n + (o.geometry.index.count / 3) * (o.isInstancedMesh ? o.count : 1), 0);

it('the rough copy for a shadow keeps the outline and loses the detail', () => {
  const ball = new T.SphereGeometry(0.3, 64, 48),
    r = rough(ball, 0.05);
  expect(r.index.count).toBeLessThan(ball.index.count / 4);
  r.computeBoundingBox();
  ball.computeBoundingBox();
  expect(r.boundingBox.max.distanceTo(ball.boundingBox.max)).toBeLessThan(0.05);
  expect(Math.max(...r.index.array)).toBeLessThan(r.attributes.position.count);
});

describe('joining the pieces of a bike', () => {
  let b, j;
  beforeAll(() => {
    b = toy();
    j = join(b, ['front-wheel']);
  });
  it('draws every triangle once, in fewer pieces', () => {
    expect(j.pieces).toBe(9); // the one alone at the tail has nobody to join
    expect(drawn(b).filter(o => !o.isInstancedMesh)).toHaveLength(5);
    expect(triangles(drawn(b))).toBe(10 * 12);
  });
  it('hangs what rolls and what turns under its own hinge', () => {
    const on = g => g.children.filter(o => o.userData.joined && !o.isInstancedMesh).length;
    expect([on(b.steer), on(b.parts['front-wheel']), on(b.root)]).toEqual([1, 1, 2]);
    expect(b.steer.rotation.y).toBe(0);
    expect(b.parts['front-wheel'].rotation.z).toBe(0);
  });
  it('keeps each colour, roughness and shine in the shape', () => {
    const m = b.root.children.find(o => o.userData.joined && o.geometry.attributes.finish),
      c = new T.Color().fromBufferAttribute(m.geometry.attributes.color, 0);
    expect(c.getHex()).toBe(0xff0000);
    expect(m.geometry.attributes.finish.getX(0)).toBeCloseTo(0.4);
    expect(m.geometry.attributes.finish.getY(0)).toBeCloseTo(0.2);
    expect(m.material.roughness).toBe(1);
  });
  it('leaves glass with its own material', () => {
    const g = b.root.children.find(o => o.userData.joined && o.material.transparent);
    expect(g.material).toBe(b.list[3].material);
  });
  it('throws one shadow per hinge, without the bolt, and only while the shadow is made', () => {
    const s = [];
    b.root.traverse(o => o.castShadow && s.push(o));
    expect(s).toHaveLength(3);
    expect(s.every(o => o.isInstancedMesh && o.count === 0)).toBe(true);
    const body = s.find(o => o.parent === b.root);
    expect(body.geometry.index.count / 3).toBe(5 * 12);
    body.onBeforeShadow();
    expect(body.count).toBe(1);
    body.onAfterShadow();
    expect(body.count).toBe(0);
  });
  it('comes apart again without a trace', () => {
    j.undo();
    expect(drawn(b).length).toBe(b.list.length);
    expect(drawn(b).every(o => b.list.includes(o))).toBe(true);
    expect(b.list.every(o => o.castShadow)).toBe(true);
    let left = 0;
    b.root.traverse(o => (left += !!o.userData.joined));
    expect(left).toBe(0);
  });
});

it('a rider drawn as one list follows every limb, and leaves out the hidden ones', () => {
  const g = new T.Group(),
    geo = new T.BoxGeometry(1, 1, 1),
    l = [1, 2, 3].map(i => {
      const o = new T.Mesh(geo, new T.MeshStandardMaterial({ color: i, roughness: i / 10 }));
      o.position.x = i;
      g.add(o);
      return o;
    }),
    copy = gang(l),
    im = g.children.at(-1),
    m = new T.Matrix4();
  l[1].visible = false;
  l[2].position.x = 9;
  copy();
  expect(im.count).toBe(2);
  im.getMatrixAt(1, m);
  expect(new T.Vector3().setFromMatrixPosition(m).x).toBe(9);
  expect(im.geometry.attributes.finish.getX(1)).toBeCloseTo(0.3);
});

it('a resting view gives back shapes, pictures and shadows, but not light made on the card', () => {
  const s = new T.Scene(),
    own = new T.Texture(),
    made = new T.WebGLRenderTarget(4, 4).texture,
    o = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ map: own, envMap: made })),
    sun = new T.DirectionalLight(),
    gone = [];
  for (const [k, x] of Object.entries({ shape: o.geometry, own, made, look: o.material }))
    x.addEventListener('dispose', () => gone.push(k));
  sun.shadow.map = { dispose: vi.fn() };
  const map = sun.shadow.map;
  s.add(o, sun);
  rest(s);
  expect(gone.sort()).toEqual(['own', 'shape']);
  expect(map.dispose).toHaveBeenCalled();
  expect(sun.shadow.map).toBeNull();
});
