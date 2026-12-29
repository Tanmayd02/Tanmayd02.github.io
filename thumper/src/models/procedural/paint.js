/* Paint: finishes, the parts of a bike that can be coloured, and metal flake. */

/* '' is the factory finish. */
export const FINISH = {
  gloss: { roughness: 0.18, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, flake: 0 },
  metallic: { roughness: 0.3, metalness: 0.62, clearcoat: 1, clearcoatRoughness: 0.05, flake: 0.3 },
  satin: { roughness: 0.42, metalness: 0.2, clearcoat: 0.55, clearcoatRoughness: 0.38, flake: 0 },
  matt: { roughness: 0.6, metalness: 0.06, clearcoat: 0.08, clearcoatRoughness: 0.6, flake: 0 },
};
/* what a maker may use as well, but is not offered as a paint */
export const FACTORY = { ...FINISH, chrome: { roughness: 0.08, metalness: 1, clearcoat: 0, clearcoatRoughness: 0, flake: 0 } };
/* material names a bike may have. Which of them it really has is worked out when it is built. */
export const ZONES = ['paint', 'panel', 'guard', 'accent', 'rim', 'caliper', 'seat'];

/* Tiny tilted flakes under the clear coat. They are placed from the shape itself, so nothing needs a texture, and they
   fade out before they get smaller than a pixel, so the paint never shimmers from far away. */
export function flake(m) {
  const u = (m.userData.flake = { value: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uFlake = u;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlake;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlake = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vFlake; uniform float uFlake;
vec3 flakeAt(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) - .5; }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (uFlake > 0.) {
  float cell = 900., size = length(fwidth(vFlake)) * cell;
  normal = normalize(normal + flakeAt(floor(vFlake * cell)) * uFlake * (1. - smoothstep(.5, 1.6, size)));
}`,
      );
  };
  m.customProgramCacheKey = () => 'flake';
  return m;
}
