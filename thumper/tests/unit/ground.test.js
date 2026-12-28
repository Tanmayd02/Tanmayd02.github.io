import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { Ground, createUnder } from '../../src/features/ride/ground.js';
import { grain, kindOf } from '../../src/models/procedural/grain.js';

const up = g => {
  const n = g.clone();
  n.computeVertexNormals();
  return [...Array(n.attributes.normal.count)].every((_, i) => n.attributes.normal.getY(i) > 0.99);
};

describe('light and shade on the ground', () => {
  it('everything faces up, whichever way it was laid', () => {
    const g = new Ground();
    g.round([3, 0, 4, 0.7], 2, 1, 0.3);
    g.round([3, 0, 4, 2.9], 2, 1, 0, 0.5);
    g.edge([0, 0, 0], [4, 0, 0], [0, 0, 1], 1, 0.5);
    g.edge([4, 0, 0], [0, 0, 0], [0, 0, 1], 1, 0.5);
    for (const h of [0, 1, 2, 4]) g.foot([0, 0, 0], [Math.cos(h), 0, Math.sin(h)], 9, 5, 1, 0.6, 0);
    expect(up(g.mesh().geometry)).toBe(true);
  });
  it('one mesh, however much lies on it, and none if nothing does', () => {
    expect(new Ground().mesh()).toBe(null);
    const g = new Ground();
    for (let i = 0; i < 50; i++) g.round([i, 0, 0, 0], 1, 1, 0, 0.5);
    expect(g.mesh().geometry.index.count).toBe(300);
  });
  it('a building is dark at its foot and light a little further out', () => {
    const g = new Ground();
    g.foot([0, 0, 0], [1, 0, 0], 10, 6, 1.5, 0.6, 0.2);
    const { position, soft } = g.mesh().geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const inside =
        position.getX(i) >= -1e-6 && position.getX(i) <= 10 + 1e-6 && position.getZ(i) <= 1e-6 && position.getZ(i) >= -6 - 1e-6;
      expect(soft.getX(i)).toBe(inside ? 0 : 1);
      expect(position.getY(i)).toBeCloseTo(0.2);
    }
  });
  it('vehicles have their shade under them, a bike under both tyres, and hidden ones none', () => {
    const scene = new T.Scene(),
      under = createUnder(scene),
      car = (x, visible = true) => {
        const g = new T.Group();
        g.position.set(x, 0, 0);
        g.visible = visible;
        g.userData.kind = 'hatch';
        return { g };
      };
    under.gather([car(5), car(9, false), car(12)], [0, 0, 0, 0, 0.7]);
    expect(under.mesh.count).toBe(4);
    const m = new T.Matrix4(),
      xs = [0, 1, 2, 3].map(i => (under.mesh.getMatrixAt(i, m), m.elements[12]));
    expect(xs.map(x => +x.toFixed(2))).toEqual([-0.7, 0.7, 5, 12]);
    under.gather([], null);
    expect(under.mesh.visible).toBe(false);
  });
});

describe('grain', () => {
  it('knows the materials of both kinds of model', () => {
    expect(kindOf('engine')).toBe('cast');
    expect(kindOf('mat.engine.black')).toBe('cast');
    expect(kindOf('paint')).toBe(null);
    expect(kindOf(undefined)).toBe(null);
  });
  it('leaves paint alone, gives glass no grain, and never changes a material twice', () => {
    const own = T.Material.prototype.onBeforeCompile,
      hook = () => {},
      paint = grain(Object.assign(new T.MeshStandardMaterial(), { name: 'paint', onBeforeCompile: hook })),
      glass = grain(Object.assign(new T.MeshStandardMaterial(), { name: 'glass' })),
      seat = grain(Object.assign(new T.MeshStandardMaterial(), { name: 'seat' })),
      f = seat.onBeforeCompile;
    expect(paint.onBeforeCompile).toBe(hook);
    expect(glass.userData.grain).toBe('none');
    expect(glass.customProgramCacheKey()).toBe(seat.customProgramCacheKey());
    expect(f).not.toBe(own);
    expect(grain(seat).onBeforeCompile).toBe(f);
  });
  it('finds every line of three.js it adds to', () => {
    const m = grain(Object.assign(new T.MeshStandardMaterial(), { name: 'seat' })),
      s = { uniforms: {}, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader };
    m.onBeforeCompile(s);
    expect(s.vertexShader).toContain('vGrain = position');
    expect(s.fragmentShader).toContain('grainAt(vGrain * uGrain.w');
    expect(s.fragmentShader).toContain('fwidth(vGrain)');
  });
});
