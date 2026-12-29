/* The material of everything on the road that is neither paint nor chrome: walls, ground, concrete, leaves. The sun, its shadow,
   the lamps and one soft light from the sky. No reflections, so it takes a graphics card a fraction of the work. */
import * as T from 'three';
import { around } from './air.js';

/* key: a name for this kind of shader. patch: more changes to it */
export function matte(params, key, patch) {
  const m = new T.MeshLambertMaterial(params);
  m.defines = { HAZE: '' };
  m.onBeforeCompile = s => {
    s.uniforms.skyAbove = around.above;
    s.uniforms.skyBelow = around.below;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 skyAbove, skyBelow;')
      .replace(
        '#include <lights_fragment_maps>',
        '#include <lights_fragment_maps>\nirradiance += mix( skyBelow, skyAbove, dot( normal, viewMatrix[ 1 ].xyz ) * 0.5 + 0.5 );',
      );
    patch?.(s);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
