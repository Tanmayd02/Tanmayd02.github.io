import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { LOOKS, install, pack } from '../../src/core/shade.js';
import { LIGHTS, createGlows } from '../../src/features/ride/glow.js';

describe('the colour of a view', () => {
  it('travels in one number, next to the exposure', () => {
    for (const [i, k] of Object.keys(LOOKS).entries()) {
      const n = pack(k, 1.3);
      expect(Math.floor(n / 16)).toBe(i);
      expect(n - 16 * i).toBeCloseTo(1.3, 6);
    }
    expect(pack('nonsense', 1)).toBe(1);
  });
  it('is put into three.js once, and left alone if three.js looks different', () => {
    const c = { tonemapping_pars_fragment: T.ShaderChunk.tonemapping_pars_fragment, fog_fragment: 'old' };
    if (!c.tonemapping_pars_fragment.includes('return color; }'))
      c.tonemapping_pars_fragment = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
    expect(install(c)).toBe(true);
    expect(c.tonemapping_pars_fragment).toContain('acesCurve');
    expect(c.fog_fragment).toContain('hazeSun');
    expect(install(c)).toBe(false);
    const other = { tonemapping_pars_fragment: 'something new', fog_fragment: 'theirs' };
    expect(install(other)).toBe(false);
    expect(other.fog_fragment).toBe('theirs');
  });
  it('three.js still has the parts that are replaced or used', () => {
    const c = T.ShaderChunk;
    expect(c.tonemapping_pars_fragment).toMatch(/CustomToneMapping/);
    for (const n of ['vFogDepth', 'fogDensity', 'fogColor']) expect(c.fog_pars_fragment).toContain(n);
    expect(c.lights_pars_begin).toContain('directionalLights');
  });
});

describe('lamp glows', () => {
  const scene = new T.Scene(),
    g = createGlows(scene),
    chunk = (id, lamps) => ({ id, userData: { lamps } }),
    car = (kind, x) => {
      const o = new T.Group();
      o.position.set(x, 0, 0);
      o.userData.kind = kind;
      return { g: o };
    };
  it('are not drawn by day', () => {
    g.set(0, 0.003);
    g.gather(new Map([[0, chunk(1, [[0, 8, 0, 1, 1]])]]), [], null);
    expect([g.mesh.visible, g.count]).toEqual([false, 0]);
  });
  it('are one list: lamps, four per vehicle, two for a scooter, and your own tail light', () => {
    g.set(1, 0.003);
    const roads = new Map([
        [
          0,
          chunk(1, [
            [0, 8, 0, 1, 1],
            [30, 8, 0, 1, 1],
          ]),
        ],
        [1, chunk(2, undefined)],
      ]),
      bike = new T.Group();
    g.gather(roads, [car('suv', 10), car('scooter', 20)], bike);
    expect(g.count).toBe(2 + 4 + 2 + 1);
    const hidden = car('bus', 0);
    hidden.g.visible = false;
    g.gather(roads, [hidden, car('unknown', 5)], null);
    expect(g.count).toBe(2);
  });
  it('shine the way the vehicle faces', () => {
    const c = car('hatch', 0);
    c.g.rotation.y = Math.PI / 2; // towards -z
    g.gather(new Map(), [c], null);
    const a = g.mesh.geometry.attributes.aim,
      s = g.mesh.geometry.attributes.spot;
    expect(a.getZ(0)).toBeCloseTo(-1);
    expect(s.getZ(0)).toBeCloseTo(-LIGHTS.hatch[0]);
    expect(a.getZ(1)).toBeCloseTo(1); // the tail
  });
  it('never run past the end of the list', () => {
    const lots = Array.from({ length: 500 }, (_, i) => [i, 8, 0, 1, 1]);
    g.gather(new Map([[0, chunk(9, lots)]]), [car('bus', 0)], null);
    expect(g.count).toBeLessThanOrEqual(360);
  });
});
