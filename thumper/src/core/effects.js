/* What happens to a finished picture, on computers: light that spills over the edge of a bright thing, and a road that blurs
   as you ride faster.

   The picture is drawn straight to the canvas, exactly as without effects: same materials, same edges, same colours. Then it
   is copied, the bright parts are blurred at a quarter of the size and less, and laid over it. So the canvas always holds a
   complete picture, and when anything here fails, the effects are simply left out. An HDR buffer of our own would have cost
   four to ten times the memory, and a second way for every material to finish a pixel. */
import * as T from 'three';

/* The finished picture stops at white, but a lamp is far brighter than a white wall. The curve that made the picture can be
   followed backwards: what came out as 0.90 went in at about 7, 0.97 at 16, and pure white at 33 or more.
   from: brighter than this spills over. gain: how much of it */
export const BLOOM = {
  garage: { from: 11, gain: 0.014 },
  dawn: { from: 13, gain: 0.012 },
  noon: { from: 16, gain: 0.012 },
  dusk: { from: 12, gain: 0.014 },
  night: { from: 13, gain: 0.1 },
  rain: { from: 10, gain: 0.014 },
};
/* light before the curve, from a finished pixel; the shader below does the same */
export const before = m => m / (1.03 - m);
const SHUTTER = 0.018, // seconds: how long the blur looks back
  LONGEST = 0.05; // of the height of the picture
const LEVELS = 5; // a quarter of the size, an eighth, ... a sixty-fourth

const vertexShader = 'varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const make = (name, uniforms, fragmentShader, more) =>
  new T.ShaderMaterial({
    name,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    vertexShader,
    fragmentShader: 'varying vec2 at;\n' + fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    ...more,
  });

export function createEffects(R) {
  const quad = new T.Mesh(
      new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    ),
    stage = new T.Scene(),
    eye = new T.Camera(),
    size = new T.Vector2();
  quad.frustumCulled = false;
  stage.add(quad);

  const M = {
    bright: make(
      'bloom bright',
      { tex: null, texel: new T.Vector2(), from: 10 },
      `uniform sampler2D tex; uniform vec2 texel; uniform float from;
vec3 over( vec2 p ) {
  vec3 c = texture2D( tex, p ).rgb; c *= c; /* close enough to light, for something this blurred */
  float m = max( c.r, max( c.g, c.b ) );
  return c / max( m, 0.001 ) * max( 0.0, m / ( 1.03 - m ) - from );
}
void main() { gl_FragColor = vec4( ( over( at + texel ) + over( at - texel ) + over( at + vec2( texel.x, -texel.y ) ) + over( at + vec2( -texel.x, texel.y ) ) ) * 0.25, 1.0 ); }`,
    ),
    /* Where a dot was a moment ago depends on how far away it is. That is not in the picture, so it is worked out: whatever
       you look at is the road below, or the houses along it. For a street that is close enough, and it needs no second
       drawing of the scene. v, up, side: in the camera's own frame */
    smear: make(
      'road blur',
      { shot: null, span: new T.Vector2(), v: new T.Vector3(), up: new T.Vector3(), side: new T.Vector3(), high: 1, wide: 6, most: 0.05 },
      `uniform sampler2D shot; uniform vec2 span; uniform vec3 v, up, side; uniform float high, wide, most;
void main() {
  vec4 now = texelFetch( shot, ivec2( gl_FragCoord.xy ), 0 );
  gl_FragColor = now;
  vec3 ray = vec3( ( at * 2.0 - 1.0 ) * span, -1.0 );
  float down = - dot( ray, up ), off = abs( dot( ray, side ) );
  float far = min( 300.0, min( down > 0.0001 ? high / down : 1e4, wide / max( off, 0.0001 ) ) );
  vec3 was = ray * far + v; /* the bike went forward by v, so this was further off */
  vec2 move = ( was.xy / max( 0.2, - was.z ) / span - ( at * 2.0 - 1.0 ) ) * 0.5;
  vec2 dots = vec2( textureSize( shot, 0 ) );
  float n = length( move * dots );
  if ( n < 0.8 ) return;
  move *= min( 1.0, most * dots.y / n );
  float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
  vec3 sum = vec3( 0.0 );
  for ( int i = 0; i < 10; i ++ ) {
    vec3 c = texture2D( shot, at + move * ( ( float( i ) + 0.5 + grain ) / 10.0 - 0.5 ) ).rgb;
    sum += c * c;
  }
  gl_FragColor.rgb = sqrt( sum / 10.0 );
}`,
    ),
    down: make(
      'bloom down',
      { tex: null, texel: new T.Vector2() },
      `uniform sampler2D tex; uniform vec2 texel;
void main() { gl_FragColor = vec4( ( texture2D( tex, at ).rgb * 4.0 + texture2D( tex, at + texel ).rgb + texture2D( tex, at - texel ).rgb
  + texture2D( tex, at + vec2( texel.x, -texel.y ) ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) ).rgb ) / 8.0, 1.0 ); }`,
    ),
    up: make(
      'bloom up',
      { tex: null, texel: new T.Vector2() },
      `uniform sampler2D tex; uniform vec2 texel;
void main() {
  vec2 h = texel * 0.5;
  gl_FragColor = vec4( ( texture2D( tex, at + vec2( -h.x * 2.0, 0.0 ) ).rgb + texture2D( tex, at + vec2( h.x * 2.0, 0.0 ) ).rgb
    + texture2D( tex, at + vec2( 0.0, h.y * 2.0 ) ).rgb + texture2D( tex, at + vec2( 0.0, -h.y * 2.0 ) ).rgb
    + 2.0 * ( texture2D( tex, at + h ).rgb + texture2D( tex, at - h ).rgb + texture2D( tex, at + vec2( h.x, -h.y ) ).rgb + texture2D( tex, at + vec2( -h.x, h.y ) ).rgb ) ) / 12.0, 1.0 );
}`,
      { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor },
    ),
    lay: make(
      'bloom lay',
      { tex: null, shot: null, texel: new T.Vector2(), gain: 0.01 },
      `uniform sampler2D tex, shot; uniform vec2 texel; uniform float gain;
void main() {
  vec3 c = ( texture2D( tex, at + texel * 0.5 ).rgb + texture2D( tex, at - texel * 0.5 ).rgb
    + texture2D( tex, at + vec2( texel.x, -texel.y ) * 0.5 ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) * 0.5 ).rgb ) * 0.25 * gain;
  /* a dim glow over a dark sky has fewer steps than the screen can show: break them up */
  float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
  vec3 was = texelFetch( shot, ivec2( gl_FragCoord.xy ), 0 ).rgb;
  /* light is added as light; where there is none, the pixel is exactly what it was */
  gl_FragColor = vec4( mix( was, sqrt( was * was + c ) + grain / 255.0, step( 0.00002, c.r + c.g + c.b ) ), 1.0 );
}`,
      /* the canvas keeps its own transparency */
      {
        transparent: true,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.ZeroFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      },
    ),
  };

  let shot = null, // the copy of the picture
    steps = [],
    broken = false;
  const checked = new Set(),
    ahead = new Set();
  const rest = () => {
    shot?.dispose();
    steps.forEach(t => t.dispose());
    shot = null;
    steps = [];
  };
  const fit = () => {
    R.getDrawingBufferSize(size);
    if (shot && shot.image.width === size.x && shot.image.height === size.y) return;
    rest();
    shot = new T.FramebufferTexture(size.x, size.y);
    shot.minFilter = shot.magFilter = T.LinearFilter;
    shot.generateMipmaps = false;
    const float = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float');
    for (let i = 0, w = size.x / 4, h = size.y / 4; i < LEVELS; i++, w /= 2, h /= 2)
      steps.push(
        new T.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), {
          type: float ? T.HalfFloatType : T.UnsignedByteType,
          depthBuffer: false,
          generateMipmaps: false,
        }),
      );
  };
  const pass = (m, tex, to) => {
    const i = tex.image;
    m.uniforms.tex.value = tex;
    m.uniforms.texel.value.set(1 / i.width, 1 / i.height);
    quad.material = m;
    R.setRenderTarget(to);
    R.render(stage, eye);
  };
  const inside = new T.Matrix4(),
    u = M.smear.uniforms;
  const smear = ({ v, up, side, high, wide }, camera) => {
    R.copyFramebufferToTexture(shot);
    inside.copy(camera.matrixWorld).invert();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    u.shot.value = shot;
    u.span.value.set(t * camera.aspect, t);
    /* only what pushes you along the road counts; turning and shaking stay sharp */
    u.v.value
      .copy(v)
      .multiplyScalar(-SHUTTER)
      .transformDirection(inside)
      .multiplyScalar(v.length() * SHUTTER);
    u.up.value.copy(up).transformDirection(inside);
    u.side.value.copy(side).transformDirection(inside);
    u.high.value = high;
    u.wide.value = wide;
    u.most.value = LONGEST;
    quad.material = M.smear;
    R.render(stage, eye);
  };
  const bloom = ({ from, gain }) => {
    R.copyFramebufferToTexture(shot);
    M.bright.uniforms.from.value = from;
    M.lay.uniforms.gain.value = gain / LEVELS;
    M.lay.uniforms.shot.value = shot;
    pass(M.bright, shot, steps[0]);
    for (let i = 1; i < LEVELS; i++) pass(M.down, steps[i - 1].texture, steps[i]);
    for (let i = LEVELS - 1; i > 0; i--) pass(M.up, steps[i].texture, steps[i - 1]);
    pass(M.lay, steps[0].texture, null);
  };

  /* the first time, ask WebGL whether it all worked. If not, leave the effects out from then on */
  const safely = (name, f) => {
    if (broken) return;
    const gl = R.getContext(),
      clear = R.autoClear,
      first = !checked.has(name);
    if (first) while (gl.getError() && !gl.isContextLost()); // not ours
    try {
      R.autoClear = false;
      fit();
      f();
      if (first) {
        const e = gl.isContextLost() ? 0 : gl.getError();
        if (e) throw new Error('WebGL ' + e);
        checked.add(name);
      }
    } catch (e) {
      broken = true;
      rest();
      console.warn('Effects are off:', e.message);
    } finally {
      R.setRenderTarget(null);
      R.autoClear = clear;
    }
  };

  return {
    get broken() {
      return broken;
    },
    rest,
    /* prepare the shaders before they are needed, or the first use would hold up the ride */
    jobs(blur, bloomed) {
      if (broken) return [];
      const list = [blur && M.smear, ...(bloomed ? [M.bright, M.down, M.up, M.lay] : [])].filter(m => m && !ahead.has(m));
      return list.map(m => () => {
        ahead.add(m);
        quad.material = m;
        R.compile(stage, eye);
      });
    },
    /* the picture is on the canvas; look: name from shade.js */
    finish(look) {
      const b = BLOOM[look];
      if (b) safely('bloom', () => bloom(b));
    },
    /* everything but the bike is on the canvas. motion: { v: metres a second, up, side, high: metres above the road,
       wide: metres to the houses } */
    smear: (motion, camera) => safely('blur', () => smear(motion, camera)),
  };
}
