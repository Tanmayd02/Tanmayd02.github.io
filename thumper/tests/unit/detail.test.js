import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { GARAGE } from '../../src/data/garage.js';
import { PARTS } from '../../src/data/parts.js';
import { assemblyOf } from '../../src/data/assemblies.js';
import { checkContents, checkManifest } from '../../src/models/manifest.js';

const root = new URL('../../src/assets/models/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('cb350rs/manifest.json', root), 'utf8'));
const copy = change => Object.assign(structuredClone(manifest), change);
/* the readable part of a .glb, without decoding any geometry */
const contents = file => {
  const b = readFileSync(file);
  expect(b.readUInt32LE(0)).toBe(0x46546c67);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
};

describe('the manifest', () => {
  it('of the CB350RS passes its own checks', () => expect(checkManifest(manifest)).toEqual([]));
  it.each([
    ['nothing at all', null, /no manifest/],
    ['a missing list', copy({ parts: undefined }), /"parts" is missing/],
    ['a part listed twice', copy({ parts: [...manifest.parts, 'seat'] }), /"seat" is listed twice/],
    ['a part that is both modelled and schematic', copy({ schematic: [...manifest.schematic, 'seat'] }), /"seat" is listed twice/],
    ['a part nobody knows', copy({ parts: [...manifest.parts, 'flux-capacitor'] }), /"flux-capacitor" is not in/],
    ['a left-handed frame', copy({ coordinateSystem: { up: '+Y', forward: '+Z', right: '+X' } }), /coordinate system/],
    ['inches', copy({ units: 'inches' }), /units/],
    ['an unknown paint area', copy({ paint: { ...manifest.paint, wings: ['mat.x'] } }), /"wings" does not exist/],
    ['one material for two areas', copy({ paint: { paint: ['mat.a'], panel: ['mat.a'] } }), /could not be painted apart/],
    ['no finest file', copy({ files: { lod1: 'x.glb' } }), /lod0 is missing/],
  ])('is refused with %s', (_, m, why) => expect(checkManifest(m).join('\n')).toMatch(why));
  it('notices when the file and the manifest disagree', () => {
    const nodes = manifest.parts.map(p => 'part.' + p),
      mats = Object.values(manifest.paint).flat();
    expect(checkContents(manifest, nodes, mats)).toEqual([]);
    expect(checkContents(manifest, nodes.slice(1), mats)).toHaveLength(1);
    expect(checkContents(manifest, [...nodes, nodes[0]], mats)[0]).toMatch(/twice/);
    expect(checkContents(manifest, [...nodes, 'part.Cube.041'], mats)[0]).toMatch(/not in the manifest/);
    expect(checkContents(manifest, nodes, mats.slice(1))[0]).toMatch(/needs the material/);
  });
});

describe('every shipped model', () => {
  const bikes = readdirSync(root, { withFileTypes: true })
    .filter(f => f.isDirectory())
    .map(f => f.name);
  it.each(bikes)('%s: files match the manifest, stay inside their budgets and say where they came from', id => {
    const m = JSON.parse(readFileSync(new URL(`${id}/manifest.json`, root), 'utf8')),
      most = { lod0: 200_000, lod1: 90_000, lod2: 35_000 };
    expect(GARAGE).toContain(m.id);
    for (const [lod, f] of Object.entries(m.files)) {
      const g = contents(new URL(`${id}/${f}`, root));
      expect(
        checkContents(
          m,
          g.nodes.map(n => n.name),
          g.materials.map(x => x.name),
        ),
        f,
      ).toEqual([]);
      const tri = g.meshes.flatMap(x => x.primitives).reduce((n, p) => n + g.accessors[p.indices].count / 3, 0);
      expect(tri, f).toBe(m.stats[lod].triangles);
      expect(tri, f).toBeLessThan(most[lod]);
      expect(JSON.stringify(g)).not.toMatch(/Cube\.|"cameras"|KHR_lights/);
      for (const n of g.nodes.filter(x => x.name.startsWith('part.'))) {
        const pid = n.name.slice(5),
          up = g.nodes.find(x => x.children?.includes(g.nodes.indexOf(n)));
        expect(up.name, pid).toBe('assembly.' + assemblyOf[pid].id);
      }
    }
    const src = JSON.parse(readFileSync(new URL(`${id}/${m.provenance}`, root), 'utf8'));
    for (const s of [...src.sources, ...src.assets]) expect(s.licence, s.id || s.name).toBeTruthy();
  });
});

describe('putting a model on a bike', () => {
  let dress, parse, buildBike, small, M;
  const gltf = () => parse(small.buffer.slice(small.byteOffset, small.byteOffset + small.byteLength));
  const box = P => {
    P.updateWorldMatrix(true, true);
    return new T.Box3().setFromObject(P);
  };
  beforeAll(async () => {
    /* just enough of a page for the dial, which is drawn on a canvas */
    const pen = new Proxy(
      {},
      { get: (_, k) => (/Gradient$/.test(k) ? () => ({ addColorStop() {} }) : () => ({ width: 1 })), set: () => true },
    );
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
    ({ dress, parse } = await import('../../src/models/detail.js'));
    ({ buildBike } = await import('../../src/models/procedural/models.js'));
    small = readFileSync(new URL('../fixtures/three-parts.glb', import.meta.url));
    M = copy({ parts: ['fuel-tank', 'front-wheel', 'frame'], schematic: [], mixed: [], dial: null, tint: {}, explode: {}, lights: {} });
    M.paint = { paint: ['mat.paint.tank'], rim: ['mat.paint.rim'] };
  });

  it('three modelled parts replace the drawn ones, and everything else stays', async () => {
    const plain = buildBike('cb350rs'),
      b = dress('cb350rs', await gltf(), M);
    expect(Object.keys(b.parts).sort()).toEqual(Object.keys(plain.parts).sort());
    for (const k of ['root', 'setPaint', 'setSpin', 'setSteer', 'getPart', 'dispose', 'zones', 'base', 'geo', 'M', 'live'])
      expect(b[k], k).toBeDefined();
    expect(b.getPart('fuel-tank')).toBe(b.parts['fuel-tank']);
    expect(b.getPart('nothing')).toBe(null);
    b.parts['fuel-tank'].traverse(o => o.isMesh && expect(o.userData.pid).toBe('fuel-tank'));
    expect(b.zones).toEqual(['paint', 'rim']);
  });
  it('they arrive the right way round, the right size and in the right place', async () => {
    const b = dress('cb350rs', await gltf(), M),
      tank = box(b.parts['fuel-tank']),
      wheel = box(b.parts['front-wheel']),
      frame = box(b.parts.frame);
    expect(tank.min.x).toBeCloseTo(-0.214, 1); // the pointed end is at the seat
    expect(tank.max.x).toBeCloseTo(0.361, 1); // and the round end at the fork
    expect(tank.max.z - tank.min.z).toBeCloseTo(0.374, 1);
    const c = wheel.getCenter(new T.Vector3());
    expect(c.x).toBeCloseTo(0.7205, 1);
    expect(c.y).toBeCloseTo(0.331, 1);
    expect(frame.min.y).toBeGreaterThan(0.15);
  });
  it('the wheel turns about its axle and steers with the fork', async () => {
    const b = dress('cb350rs', await gltf(), M),
      c = () => box(b.parts['front-disc']).getCenter(new T.Vector3());
    const before = box(b.parts['front-wheel']).getCenter(new T.Vector3());
    b.setSpin(1.3, 0);
    expect(box(b.parts['front-wheel']).getCenter(new T.Vector3()).distanceTo(before)).toBeLessThan(0.02);
    const z = c().z;
    b.setSteer(0.3);
    expect(c().z).not.toBeCloseTo(z, 2);
  });
  it('taking parts away and putting them back leaves no trace', async () => {
    const b = dress('cb350rs', await gltf(), M),
      was = box(b.parts['fuel-tank']);
    b.parts['fuel-tank'].position.set(0.3, 0.4, 0.1);
    expect(box(b.parts['fuel-tank']).equals(was)).toBe(false);
    b.parts['fuel-tank'].position.set(0, 0, 0);
    expect(box(b.parts['fuel-tank']).equals(was)).toBe(true);
  });
  it('paint reaches the modelled tank and goes back to factory', async () => {
    const b = dress('cb350rs', await gltf(), M),
      tank = [];
    b.parts['fuel-tank'].traverse(o => o.isMesh && tank.push(o.material));
    expect(tank).toContain(b.M.paint);
    const factory = b.M.paint.color.getHex();
    b.setPaint({ color: '#1c4f9c', rim: '#c9a24a' });
    expect(b.M.paint.color.getHexString()).toBe('1c4f9c');
    expect(b.M.rim.color.getHexString()).toBe('c9a24a');
    b.setPaint(null);
    expect(b.M.paint.color.getHex()).toBe(factory);
  });
  it('dispose frees every shape and material of either kind of bike', async () => {
    for (const b of [buildBike('cb350rs'), dress('cb350rs', await gltf(), M)]) {
      const left = new Set();
      b.root.traverse(o => o.isMesh && [o.geometry, ...[].concat(o.material)].forEach(x => left.add(x)));
      for (const x of left) x.addEventListener('dispose', () => left.delete(x));
      expect(left.size).toBeGreaterThan(50);
      b.dispose();
      expect(left.size).toBe(0);
    }
  });
  it('a file that lacks a part is refused, and says which', async () => {
    const g = await gltf();
    expect(() => dress('cb350rs', g, { ...M, parts: [...M.parts, 'seat'] })).toThrow(/"part\.seat" is not in the file/);
  });
  it('an area with a factory colour of its own does not follow the tank', () => {
    const b = buildBike('meteor350');
    b.setPaint({ color: '#1c4f9c' });
    expect(b.M.guard.color.getHexString()).toBe('1c4f9c');
    b.base.guard = 0x17181a;
    b.setPaint({ color: '#1c4f9c' });
    expect(b.M.guard.color.getHexString()).toBe('17181a');
    b.setPaint({ color: '#1c4f9c', guard: '#c9a24a' });
    expect(b.M.guard.color.getHexString()).toBe('c9a24a');
  });
  it('all part names stay known to the parts list', () => {
    for (const p of [...manifest.parts, ...manifest.schematic]) expect(PARTS[p], p).toBeTruthy();
  });
});
