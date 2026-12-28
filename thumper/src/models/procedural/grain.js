/* What a hand would feel: the pebbled skin of cast metal, the grain of a seat, and the uneven polish that keeps a big shiny
   surface from looking like plastic. Worked out from the shape itself, so there is no picture to load or to stretch.
   Fine grain fades out before it gets smaller than a pixel. Phones get the uneven polish only. */
import * as T from 'three';

const touch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

/* height of the bumps in metres, bumps per metre, how much the polish varies, patches per metre */
const KINDS = {
  none: [0, 1, 0, 1],
  cast: [0.00005, 900, 0.075, 62],
  polished: [0, 1, 0.055, 40],
  chrome: [0, 1, 0.025, 30],
  plastic: [0.000028, 1300, 0.08, 30],
  rubber: [0.00004, 800, 0.1, 22],
  leather: [0.00016, 330, 0.14, 24],
};
/* material name -> kind; the detailed model's names begin with mat. */
const OF = {
  engine: 'cast',
  fin: 'cast',
  sump: 'cast',
  cover: 'cast',
  header: 'polished',
  exhaust: 'polished',
  alu: 'polished',
  steel: 'polished',
  dark: 'polished',
  disc: 'polished',
  polish: 'polished',
  chrome: 'chrome',
  plastic: 'plastic',
  satin: 'plastic',
  rubber: 'rubber',
  seat: 'leather',
};
export const kindOf = name => OF[(name || '').replace(/^mat\./, '').split('.')[0]] || null;

/* Materials without grain get the same code with nothing in it. Otherwise the graphics card has to prepare every kind of
   material twice, and that is most of the wait for the first bike */
export function grain(m, kind = kindOf(m.name) || 'none') {
  if (!m.isMeshStandardMaterial || m.onBeforeCompile !== T.Material.prototype.onBeforeCompile) return m; // paint has its own
  const u = { value: KINDS[kind] },
    fine = !touch;
  m.userData.grain = kind;
  m.onBeforeCompile = s => {
    s.uniforms.uGrain = u;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGrain; uniform vec4 uGrain;
float grainHash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float grainAt(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(grainHash(i), grainHash(i + vec3(1,0,0)), f.x), mix(grainHash(i + vec3(0,1,0)), grainHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(grainHash(i + vec3(0,0,1)), grainHash(i + vec3(1,0,1)), f.x), mix(grainHash(i + vec3(0,1,1)), grainHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nif (uGrain.z > 0.) roughnessFactor = clamp(roughnessFactor + (grainAt(vGrain * uGrain.w + 7.) - .45) * uGrain.z, .02, 1.);',
      );
    if (fine)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  float size_ = length(fwidth(vGrain)) * uGrain.y, seen_ = uGrain.x > 0. ? 1. - smoothstep(.3, .9, size_) : 0.;
  if (seen_ > 0.) {
    float h_ = grainAt(vGrain * uGrain.y) * uGrain.x * seen_;
    vec3 sx_ = dFdx(vViewPosition), sy_ = dFdy(vViewPosition), a_ = cross(sy_, normal), b_ = cross(normal, sx_);
    float det_ = dot(sx_, a_);
    normal = normalize(abs(det_) * normal + sign(det_) * (dFdx(h_) * a_ + dFdy(h_) * b_));
  }
}`,
      );
  };
  m.customProgramCacheKey = () => 'grain' + fine;
  return m;
}
