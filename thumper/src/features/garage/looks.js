/* How a part can look besides its own paint: picked, dimmed, glass, or only an outline of where it is.
   Copies are made once per material and thrown away when the bike or its paint changes. */
import * as T from 'three';

/* Glass that is clear when you look straight at it and brighter at the edges, so a shape can still be read
   when a dozen covers overlap. */
function glass(face, edge) {
  const m = new T.MeshStandardMaterial({ transparent: true, side: T.DoubleSide, forceSinglePass: true });
  m.userData = { face: { value: face }, edge: { value: edge }, tint: { value: new T.Color(0xdfe6ee) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uFace: m.userData.face, uEdge: m.userData.edge, uTint: m.userData.tint });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFace, uEdge; uniform vec3 uTint;')
      .replace(
        '#include <opaque_fragment>',
        `float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.6);
gl_FragColor = vec4(uTint, mix(uFace, uEdge, rim));`,
      );
  };
  return m;
}

export function createLooks() {
  const clear = glass(0.035, 0.42),
    trace = glass(0.004, 0.07),
    made = { hi: new Map(), dim: new Map() };
  /* the last step of the shader, so it works the same on paint, chrome and rubber */
  const copy = (kind, m, last) => {
    const all = made[kind];
    if (!all.has(m)) {
      const c = m.clone();
      c.onBeforeCompile = (s, r) => {
        m.onBeforeCompile(s, r);
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', last + '\n#include <opaque_fragment>');
      };
      c.customProgramCacheKey = () => kind + m.customProgramCacheKey();
      all.set(m, c);
    }
    return all.get(m);
  };
  return {
    clear,
    trace,
    isGlass: m => m === clear || m === trace,
    hi: m => copy('hi', m, 'outgoingLight = mix(outgoingLight, vec3(.8, .37, .05) * (.35 + dot(outgoingLight, vec3(.33))), .6);'),
    dim: m => copy('dim', m, 'outgoingLight = vec3(dot(outgoingLight, vec3(.33))) * .1 + outgoingLight * .16;'),
    /* 0 = almost solid outlines, 1 = nearly invisible */
    clearness(v) {
      clear.userData.face.value = 0.09 * (1 - v) + 0.008;
      clear.userData.edge.value = 0.7 * (1 - v) + 0.12;
    },
    /* copies follow the painted-in shadow of the material they were made from */
    sync() {
      for (const all of Object.values(made)) all.forEach((c, m) => m.aoMap && (c.aoMapIntensity = m.aoMapIntensity));
    },
    reset() {
      for (const all of Object.values(made)) {
        all.forEach(m => m.dispose());
        all.clear();
      }
    },
  };
}
