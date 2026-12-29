/* Pictures and materials for the ride. Everything here is shared by all roads and made once.
   The pictures are our own, made by tools/ride. Until they arrive, plain colours stand in. */
import * as T from 'three';
import { clamp } from '../../models/procedural/kit.js';
import { coarse } from '../../core/renderer.js';
import { quality } from '../../app/graphics.js';
import { now, night, pond, wet } from './air.js';
import RECTS from '../../assets/ride/walls.json';

const URLS = import.meta.glob('../../assets/ride/*.webp', { eager: true, query: '?url', import: 'default' }),
  url = n => URLS[`../../assets/ride/${n}.webp`];
export { RECTS };
export { now, night, wet };

let waiting = 0,
  told = [];
const done = () => {
  if (!--waiting) told.splice(0).forEach(f => f());
};
export const settled = () => (waiting ? new Promise(r => told.push(r)) : Promise.resolve());

/* A picture that starts as one flat colour. The large ones come at half size, a quarter of the memory, unless the
   quality level asks for all of it. Changing the level loads them again. */
const large = [];
function pic(name, { data = false, repeat = true, half = true, flat = [150, 146, 138, 255], aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const t = new T.Texture(c);
  c.getContext('2d').fillStyle = `rgba(${flat.join()})`;
  c.getContext('2d').fillRect(0, 0, 1, 1);
  t.colorSpace = data ? T.NoColorSpace : T.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  t.anisotropy = coarse ? Math.min(4, aniso) : aniso;
  t.needsUpdate = true;
  let turn = 0;
  const load = () => {
    const mine = ++turn,
      small = half && quality.get('small'),
      im = new Image();
    waiting++;
    im.onload = async () => {
      await im.decode?.().catch(() => {}); // unpacked beside the page, not in the middle of a frame
      if (mine !== turn) return done(); // the level changed again on the way
      let src = im;
      if (small && im.width > 600) {
        src = document.createElement('canvas');
        src.width = im.width / 2;
        src.height = im.height / 2;
        src.getContext('2d').drawImage(im, 0, 0, src.width, src.height);
      }
      t.dispose(); // the size changes, so the graphics card needs a new one
      t.image = src;
      t.needsUpdate = true;
      done();
    };
    im.onerror = done;
    im.src = url(name);
  };
  load();
  if (half) large.push(load);
  return t;
}
{
  let was = quality.get('small');
  quality.onChange(() => {
    if (was === quality.get('small')) return;
    was = !was;
    large.forEach(f => f());
  });
}
const patch = (m, key, f) => {
  m.onBeforeCompile = f;
  m.customProgramCacheKey = () => key;
  return m;
};

let L = null;
export function looks() {
  if (L) return L;
  const tarmac = pic('road', { flat: [92, 92, 90, 255], aniso: 16 }),
    tarmacN = pic('road-n', { data: true, flat: [128, 128, 255, 255], aniso: 8 }),
    wear = pic('road-wear', { data: true, flat: [128, 128, 128, 255], half: false }),
    paint = pic('paint', { data: true, half: false, flat: [255, 255, 255, 255] }),
    paver = pic('paver', { flat: [140, 134, 124, 255], half: false }),
    paverN = pic('paver-n', { data: true, flat: [128, 128, 255, 255], half: false }),
    earth = pic('earth', { flat: [140, 122, 94, 255] }),
    concrete = pic('concrete', { half: false }),
    walls = pic('walls', { repeat: false, flat: [176, 168, 154, 255] }),
    lit = pic('walls-lit', { repeat: false, flat: [0, 0, 0, 255], aniso: 2 }),
    leaves = pic('leaves', { repeat: false, flat: [60, 80, 40, 0] });
  /* Safari, and every phone, loses the colour of see-through dots, which left a black line round each leaf. So the picture
     goes to the graphics card multiplied by its alpha, everywhere, and the shader divides it out again */
  leaves.premultiplyAlpha = true;

  /* tarmac: two sizes of the same stone so it never lines up, then what traffic did to it */
  const laid = (map, track) =>
    patch(
      Object.assign(new T.MeshStandardMaterial({ map, normalMap: tarmacN, roughness: 0.93, normalScale: new T.Vector2(0.55, 0.55) }), {
        defines: { STANDARD: '', ...(track ? { TRACK: '' } : {}) },
      }),
      track ? 'ride-track' : 'ride-road',
      s => {
        s.uniforms.wear = { value: wear };
        s.uniforms.wetness = wet;
        Object.assign(s.uniforms, { pondMap: pond.map, pondMatrix: pond.matrix, pondPoint: pond.point, pondOn: pond.on });
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec2 lane;\nvarying vec2 vLane;\nvarying vec3 vGround;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvLane = lane;\nvGround = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec2 vLane; varying vec3 vGround;
uniform sampler2D wear; uniform float wetness;
float worn, pool;
#ifdef POND
uniform sampler2D pondMap; uniform mat4 pondMatrix; uniform vec3 pondPoint; uniform float pondOn;
#endif`,
          )
          /* the shine of the road looks up the street instead of the sky. Water in a hollow is a mirror; wet stone breaks
             the picture up and draws every lamp out towards you */
          .replace(
            '#include <lights_fragment_maps>',
            `#include <lights_fragment_maps>
#if defined( POND ) && defined( RE_IndirectSpecular )
{
  vec4 at_ = pondMatrix * vec4( vGround, 1.0 );
  float near_ = pondOn * wetness * ( 1.0 - smoothstep( 45.0, 110.0, distance( vGround, pondPoint ) ) );
  if ( near_ > 0.0 && at_.w > 0.0 ) {
    float rough_ = 1.0 - pool;
    vec2 spot_ = at_.xy / at_.w + ( normal - nonPerturbedNormal ).xy * vec2( 0.05, 0.09 ) * rough_;
    vec3 sum_ = vec3( 0.0 );
    for ( int i = 0; i < 7; i ++ ) sum_ += textureLod( pondMap, spot_ + vec2( 0.0, ( float( i ) - 3.0 ) * 0.017 * rough_ ), 2.6 * rough_ ).rgb;
    radiance = mix( radiance, sum_ / 7.0 * 1.5, near_ );
  }
}
#endif`,
          )
          .replace(
            '#include <map_fragment>',
            `vec3 a_ = texture2D(map, vMapUv).rgb, b_ = texture2D(map, vec2(vMapUv.y, -vMapUv.x) * 0.31).rgb;
          worn = texture2D(wear, vec2(vLane.x, vLane.y)).r * 0.65 + texture2D(wear, vec2(1.0 - vLane.x, vLane.y * 0.37 + 0.31)).r * 0.35;
          float far_ = texture2D(wear, vec2(vLane.x * 0.23 + 0.4, vLane.y * 0.11)).r;
          vec3 mix_ = mix(a_, b_, 0.35);
          #ifdef TRACK
          mix_ *= vec3(1.12, 1.0, 0.86);
          #else
          mix_ = mix(vec3(dot(mix_, vec3(0.333))), vec3(0.17, 0.165, 0.155), 0.45) * 0.86;
          #endif
          diffuseColor.rgb *= mix_ * (0.2 + worn * 1.9) * (0.7 + far_ * 0.6) * vec3(1.04, 1.0, 0.94);
          pool = wetness * smoothstep(0.5, 0.38, worn * 0.5 + far_ * 0.5);
          diffuseColor.rgb *= 1.0 - 0.42 * wetness;`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor = mix(roughness - (0.5 - worn) * 0.5, 0.34, wetness);\nroughnessFactor = clamp(mix(roughnessFactor, 0.04, pool), 0.04, 1.0);',
          )
          .replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, max(pool, wetness * 0.35)));',
          );
      },
    );
  /* houses, shops and towers. aux: how lit this piece is at night, how much it mirrors, height above the ground, light from
     street lamps. The last two are baked: what the ground hides from the sky, and what a lamp reaches */
  const wall = patch(
    new T.MeshStandardMaterial({
      map: walls,
      emissive: 0xffffff,
      emissiveMap: lit,
      vertexColors: true,
      alphaTest: 0.5,
      roughness: 0.88,
      side: T.FrontSide,
    }),
    'ride-wall',
    s => {
      s.uniforms.night = night;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aux;\nvarying vec4 vAux;\nvarying vec3 vSpot;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvAux = aux * 2.0;\nvSpot = position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec4 vAux; varying vec3 vSpot; uniform float night;
float wHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + 1.), f.x), f.y); }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
/* less sky near the ground, and what rain splashes up */
diffuseColor.rgb *= mix(vec3(.52, .48, .43), vec3(1.), smoothstep(-.15, 1.25, vAux.z));
#ifdef WEATHER
{
  float along_ = vSpot.x + vSpot.z;
  float patch_ = wNoise(vec2(along_ * .35, vSpot.y * .3));
  float run_ = wNoise(vec2(along_ * 2.6, vSpot.y * .22));
  diffuseColor.rgb *= mix(1., (.86 + .22 * patch_) * (.9 + .16 * run_), 1. - vAux.y);
}
#endif`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.07, vAux.y);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.62 * vAux.y;')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance = totalEmissiveRadiance * vAux.x * night + diffuseColor.rgb * vec3(1., .67, .37) * vAux.w * night;',
        );
    },
  );
  const sway = `
    vec4 far_ = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float up_ = max(0.0, transformed.y - 1.8);
    transformed.x += sin(now * 1.1 + far_.x * 0.3 + transformed.y * 0.5) * 0.012 * up_ + sin(now * 3.7 + transformed.x * 2.1 + far_.z) * 0.012 * min(1.0, up_);
    transformed.z += cos(now * 0.9 + far_.z * 0.3 + transformed.x * 0.5) * 0.01 * up_;`;
  const wind = s => {
    s.uniforms.now = now;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float now;\nvarying float vShine;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + sway + '\n#endif')
      /* the colour of an instance is not a colour here: it is how much light the street lamps throw on this tree */
      .replace(
        '#include <color_vertex>',
        'vColor = color;\nvShine = 0.0;\n#ifdef USE_INSTANCING_COLOR\nvShine = instanceColor.r * (0.5 + 0.12 * position.y);\n#endif',
      );
    s.uniforms.night = night;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShine;\nuniform float night;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.67, 0.37) * vShine * night;',
      );
  };
  const leaf = patch(
    new T.MeshStandardMaterial({ map: leaves, color: 0xc3cba6, alphaTest: 0.42, side: T.DoubleSide, vertexColors: true, roughness: 0.75 }),
    'ride-leaf',
    s => {
      wind(s);
      /* the same soft light on both faces of a card, and a little sun shining through */
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          'vec4 cut_ = texture2D(map, vMapUv);\ndiffuseColor *= vec4(min(cut_.rgb / max(cut_.a, 0.04), vec3(1.0)), cut_.a);',
        )
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
        .replace(
          '#include <alphatest_fragment>',
          'diffuseColor.a *= 1.0 + max(0.0, fwidth(vMapUv.x) * 180.0) * 0.4;\n#include <alphatest_fragment>',
        );
    },
  );
  L = {
    road: laid(tarmac),
    track: laid(earth, true),
    wall,
    leaf,
    earth,
    concrete,
    tarmac,
    line: new T.MeshStandardMaterial({
      color: 0xd9d6cb,
      alphaMap: paint,
      alphaTest: 0.35,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    path: new T.MeshStandardMaterial({ map: paver, normalMap: paverN, roughness: 0.95, vertexColors: true }),
    conc: new T.MeshStandardMaterial({ map: concrete, vertexColors: true, roughness: 0.92 }),
    earthy: new T.MeshStandardMaterial({ map: earth, roughness: 1, color: 0xd8dcb8 }),
    bark: patch(new T.MeshStandardMaterial({ map: concrete, vertexColors: true, roughness: 1 }), 'ride-bark', wind),
  };
  const weather = () => {
    const on = quality.level !== 'performance';
    if (on === 'WEATHER' in (wall.defines || {})) return;
    wall.defines = on
      ? { ...wall.defines, WEATHER: '' }
      : Object.fromEntries(Object.entries(wall.defines).filter(([k]) => k !== 'WEATHER'));
    wall.needsUpdate = true;
  };
  weather();
  quality.onChange(weather);
  return L;
}

/* A growing pile of flat pieces that becomes one mesh. Every piece is cut from the sheet of walls and windows */
export class Pile {
  P = [];
  N = [];
  U = [];
  C = [];
  A = [];
  I = [];
  floor = 0; // the ground where the next pieces stand
  lamp = null; // (x, y, z, normal) -> how much light the street lamps throw there
  /* p: bottom left corner seen from the front, u: unit vector to the right, v: up or away. w, h in metres */
  quad(p, u, v, w, h, tile, col = [1, 1, 1], { lit = 0, gloss = 0, crop = null, flip = false } = {}) {
    const R = RECTS[tile] || RECTS.concrete,
      k = this.P.length / 3,
      nx = u[1] * v[2] - u[2] * v[1],
      ny = u[2] * v[0] - u[0] * v[2],
      nz = u[0] * v[1] - u[1] * v[0];
    let [a, b, c, d] = crop || [0, 0, 1, 1];
    if (flip) [a, c] = [c, a];
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      this.P.push(p[0] + u[0] * w * i + v[0] * h * j, p[1] + u[1] * w * i + v[1] * h * j, p[2] + u[2] * w * i + v[2] * h * j);
      this.N.push(nx, ny, nz);
      this.U.push(R[0] + R[2] * (i ? c : a), R[1] + R[3] * (j ? d : b));
      this.C.push(...col);
      const n = this.P.length;
      this.A.push(
        lit,
        gloss,
        this.P[n - 2] - this.floor,
        this.lamp ? this.lamp(this.P[n - 3], this.P[n - 2], this.P[n - 1], nx, ny, nz) : 0,
      );
    }
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /* a stretch of plain wall: pieces no bigger than the picture, each cut from another place in it */
  wall(p, u, v, w, h, tile, col, r = Math.random) {
    const R = RECTS[tile],
      nw = Math.max(1, Math.ceil(w / R[4] - 0.05)),
      nh = Math.max(1, Math.ceil(h / R[5] - 0.05)),
      a = w / nw,
      b = h / nh,
      fw = Math.min(1, a / R[4]),
      fh = Math.min(1, b / R[5]);
    for (let i = 0; i < nw; i++)
      for (let j = 0; j < nh; j++) {
        const x = r() * (1 - fw),
          y = r() * (1 - fh),
          q = [0, 1, 2].map(k => p[k] + u[k] * a * i + v[k] * b * j);
        this.quad(q, u, v, a, b, tile, col, { crop: [x, y, x + fw, y + fh], flip: r() > 0.5 });
      }
  }
  /* a box by its front bottom left corner: w to the right, h up, d away from you */
  box(p, u, w, h, d, tile, col, { front = tile, lit = 0, top = true, under = false } = {}) {
    const n = [-u[2], 0, u[0]], // towards you
      b = [u[2], 0, -u[0]],
      up = [0, 1, 0],
      at = (i, j, k) => [p[0] + u[0] * i + b[0] * k, p[1] + j, p[2] + u[2] * i + b[2] * k],
      m = [-u[0], 0, -u[2]],
      crop = (x, y, t) => [0, 0, Math.min(1, x / RECTS[t][4]), Math.min(1, y / RECTS[t][5])],
      whole = front !== tile;
    this.quad(at(0, 0, 0), u, up, w, h, front, col, { lit, crop: whole ? null : crop(w, h, front) });
    this.quad(at(w, 0, 0), b, up, d, h, tile, col, { crop: crop(d, h, tile) });
    this.quad(at(0, 0, d), n, up, d, h, tile, col, { crop: crop(d, h, tile) });
    this.quad(at(w, 0, d), m, up, w, h, tile, col, { crop: crop(w, h, tile) });
    if (top) this.quad(at(0, h, 0), u, b, w, d, tile, col, { crop: crop(w, d, tile) });
    if (under)
      this.quad(
        at(0, 0, d),
        u,
        n,
        w,
        d,
        tile,
        col.map(c => c * 0.7),
        { crop: crop(w, d, tile) },
      );
  }
  mesh(m) {
    if (!this.I.length) return null;
    const g = new T.BufferGeometry(),
      f = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    f('position', this.P, 3);
    f('normal', this.N, 3);
    f('uv', this.U, 2);
    f('color', this.C, 3);
    /* four small numbers per corner, in bytes: 0 to 2 in 256 steps */
    g.setAttribute('aux', new T.Uint8BufferAttribute(new Uint8Array(this.A.map(v => clamp(v, 0, 2) * 127.5)), 4, true));
    g.setIndex(this.I);
    const q = new T.Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    return q;
  }
}

/* ---------- trees ---------- */
/* spray: which quarter of the leaf picture. The crown is a cloud of cards turned every way, lit as if it were one round shape */
const KINDS = {
  neem: { h: 7.2, stem: 2.3, r: [2.5, 2.1], n: 74, card: 1.9, spray: 0, limbs: 5 },
  fig: { h: 8.4, stem: 2.4, r: [3.3, 2.5], n: 84, card: 2.2, spray: 1, limbs: 6 },
  ashoka: { h: 8.8, stem: 1.1, r: [0.85, 3.9], n: 60, card: 1.35, spray: 2, limbs: 0, hang: true },
  shrub: { h: 1.5, stem: 0.1, r: [0.75, 0.6], n: 12, card: 1.1, spray: 3, limbs: 0 },
  pine: { h: 12, stem: 1.6, r: [2.3, 5.2], n: 88, card: 1.9, spray: 0, limbs: 0, cone: true },
};
const TREES = {};
export function tree(kind, seed = 0) {
  const id = kind + seed;
  if (TREES[id]) return TREES[id];
  const K = KINDS[kind];
  let q = seed * 977 + kind.length * 131 + 7;
  const r = () => {
    q = (q * 16807) % 2147483647;
    return (q % 100000) / 100000;
  };
  const P = [],
    N = [],
    U = [],
    C = [],
    I = [],
    wood = [[], [], [], [], []];
  const [rx, ry] = K.r,
    cy = K.h - ry,
    lean = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5];
  /* trunk and limbs: five-sided tubes */
  const tube = (a, b, ra, rb) => {
    const [Pw, Nw, Uw, Cw, Iw] = wood,
      k = Pw.length / 3,
      d = new T.Vector3().subVectors(b, a),
      x = new T.Vector3(d.y, -d.x, 0.01).normalize(),
      z = new T.Vector3().crossVectors(d, x).normalize(),
      S = 6;
    for (let e = 0; e < 2; e++)
      for (let i = 0; i <= S; i++) {
        const t = (i / S) * 6.2832,
          n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t)),
          p = (e ? b : a).clone().addScaledVector(n, e ? rb : ra);
        Pw.push(p.x, p.y, p.z);
        Nw.push(n.x, n.y, n.z);
        Uw.push(i / S / 2, p.y * 0.35);
        Cw.push(0.42, 0.33, 0.25);
      }
    for (let i = 0; i < S; i++) Iw.push(k + i, k + i + S + 1, k + i + 1, k + i + 1, k + i + S + 1, k + i + S + 2);
  };
  if (kind !== 'shrub') {
    const w = K.h * 0.022 + 0.03,
      a = new T.Vector3(0, -0.2, 0),
      m = new T.Vector3(lean[0] * 0.4, K.stem, lean[1] * 0.4),
      t = new T.Vector3(lean[0], cy + (K.limbs ? 0 : ry * 0.7), lean[1]);
    tube(a, m, w * 1.25, w);
    tube(m, t, w, w * 0.35);
    for (let i = 0; i < K.limbs; i++) {
      const g = (i / K.limbs) * 6.28 + r(),
        e = new T.Vector3(lean[0] + Math.cos(g) * rx * 0.72, cy + (r() - 0.35) * ry * 0.8, lean[1] + Math.sin(g) * rx * 0.72);
      const s = m.clone().lerp(t, 0.1 + r() * 0.4),
        mid = s
          .clone()
          .lerp(e, 0.5)
          .add(new T.Vector3(0, -0.25, 0));
      tube(s, mid, w * 0.5, w * 0.34);
      tube(mid, e, w * 0.34, w * 0.12);
    }
  }
  const u0 = (K.spray % 2) * 0.5,
    v0 = K.spray < 2 ? 0.5 : 0,
    X = new T.Vector3(),
    Y = new T.Vector3(),
    D = new T.Vector3(),
    at = new T.Vector3(),
    n = new T.Vector3();
  for (let i = 0; i < K.n; i++) {
    /* spread evenly over a ball, most of them near its skin */
    const y = 1 - (2 * (i + 0.5)) / K.n,
      a = i * 2.39996 + r() * 0.5,
      f = Math.sqrt(1 - y * y),
      d = 0.62 + 0.4 * Math.sqrt(r()),
      thin = K.cone ? 0.18 + 0.82 * ((1 - y) / 2) ** 0.8 : 1;
    D.set(Math.cos(a) * f, y, Math.sin(a) * f);
    if (K.cone) D.set(Math.cos(a) * thin, y, Math.sin(a) * thin);
    at.set(lean[0] + D.x * rx * d, cy + D.y * ry * (K.cone ? 1 : d), lean[1] + D.z * rx * d);
    /* the spray grows outwards from its foot, drooping on trees that hang */
    Y.copy(D)
      .add(X.set((r() - 0.5) * 0.9, K.hang ? -1.3 : K.cone ? -0.25 : 0.35 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.9))
      .normalize();
    X.set(r() - 0.5, r() - 0.5, r() - 0.5)
      .cross(Y)
      .normalize();
    const s = K.card * (0.75 + r() * 0.5) * (K.cone ? 0.55 + thin * 0.6 : 1),
      k = P.length / 3,
      deep = 0.5 + 0.5 * d * (0.55 + 0.45 * (D.y * 0.5 + 0.5)),
      warm = 0.94 + r() * 0.14;
    n.copy(D)
      .add(new T.Vector3(0, 0.45, 0))
      .normalize();
    for (const [i2, j2] of [
      [-0.5, -0.35],
      [0.5, -0.35],
      [0.5, 0.65],
      [-0.5, 0.65],
    ]) {
      const p = at
        .clone()
        .addScaledVector(X, i2 * s)
        .addScaledVector(Y, j2 * s);
      P.push(p.x, p.y, p.z);
      N.push(n.x, n.y, n.z);
      U.push(u0 + (i2 + 0.5) * 0.5, v0 + (j2 + 0.35) * 0.5);
      C.push(deep * warm * 1.25, deep * 1.25, deep * (2 - warm) * 1.15);
    }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geo = (p, nn, uv, c, ix) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setIndex(ix);
    return g;
  };
  return (TREES[id] = { leaf: geo(P, N, U, C, I), wood: wood[0].length ? geo(...wood) : null, trunk: K.h * 0.022 + 0.06 });
}
/* plants a list of [x, y, z, turn, size] as few instanced meshes. shine: (x, y, z) -> light from street lamps, at night */
export function plant(G, kind, list, shine) {
  const { leaf, bark } = looks(),
    mt = new T.Matrix4(),
    qt = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  /* one of two shapes for a whole stretch: turned and scaled, nobody sees it twice */
  if (!list.length) return;
  const t = tree(kind, Math.abs(Math.round(list[0][0])) % 2);
  for (const [g, m] of [
    [t.leaf, leaf],
    [t.wood, bark],
  ]) {
    if (!g) continue;
    const im = new T.InstancedMesh(g, m, list.length);
    list.forEach(([x, y, z, a, k], i) =>
      im.setMatrixAt(i, mt.compose(new T.Vector3(x, y, z), qt.setFromAxisAngle(up, a), new T.Vector3(k, k, k))),
    );
    if (shine)
      list.forEach(([x, y, z, , k], i) => im.setColorAt(i, tone.setRGB(shine(x, y + (kind === 'shrub' ? 0.8 : 4.5) * k, z), 0, 0)));
    im.castShadow = im.receiveShadow = true;
    G.add(im);
    (G.userData.herd ??= []).push({ im, close: true });
  }
}
const tone = new T.Color();
/* Past the reach of shadows, everything of one shape along the whole road is drawn at once.
   Each stretch lists its own in userData.herd: { im, close } where close says whether it also shows itself nearby. */
export function createHerd(world) {
  const pools = new Map();
  let was = '';
  return function gather(chunks, near) {
    const is = [...chunks].map(([k, G]) => k + ':' + G.id + (near(k) ? 'n' : 'f')).join();
    if (is === was) return;
    was = is;
    const lists = new Map();
    chunks.forEach((G, k) => {
      const n = near(k);
      for (const { im, close } of G.userData.herd || []) {
        im.visible = n && close;
        if (n) continue;
        const key = im.geometry.uuid + im.material.uuid;
        lists.has(key) ? lists.get(key).push(im) : lists.set(key, [im]);
      }
    });
    for (const [key, p] of pools) if (!lists.has(key)) p.visible = false;
    for (const [key, list] of lists) {
      const n = list.reduce((s, im) => s + im.count, 0);
      let p = pools.get(key);
      if (!p || p.instanceMatrix.count < n || !p.instanceColor !== !list[0].instanceColor) {
        if (p) (world.remove(p), p.dispose());
        p = new T.InstancedMesh(list[0].geometry, list[0].material, Math.ceil(n * 1.3));
        if (list[0].instanceColor) p.setColorAt(0, new T.Color());
        p.receiveShadow = true;
        p.userData.shared = true;
        pools.set(key, p);
        world.add(p);
      }
      let at = 0;
      for (const im of list) {
        p.instanceMatrix.array.set(im.instanceMatrix.array.subarray(0, im.count * 16), at * 16);
        if (p.instanceColor) p.instanceColor.array.set(im.instanceColor.array.subarray(0, im.count * 3), at * 3);
        at += im.count;
      }
      p.count = n;
      p.visible = true;
      p.instanceMatrix.needsUpdate = true;
      if (p.instanceColor) p.instanceColor.needsUpdate = true;
      p.boundingSphere = p.boundingBox = null;
    }
  };
}

/* ---------- sky ---------- */
const SKIES = {};
/* the picture for a time of day, or null at night, when stars are drawn instead */
export function sky(name) {
  if (!url('sky-' + name)) return null;
  return (SKIES[name] ??= (() => {
    const t = pic('sky-' + name, { repeat: false, half: false, flat: [170, 180, 190, 255], aniso: 1 });
    t.wrapS = T.RepeatWrapping;
    return t;
  })());
}
