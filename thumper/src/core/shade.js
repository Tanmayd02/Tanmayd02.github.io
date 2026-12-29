/* Three changes to how three.js finishes a pixel, made once for every material before any is compiled.

   1. Colour. The ACES curve stays exactly as it was. After it comes a grade: tints for the dark and the bright end, colour
      strength and contrast, one set per look. three.js hands its curve a single number, the exposure, so the number of the
      look travels in the same value: exposure + 16 * look. That way every material follows, also ones made later.
   2. Haze. Thicker near the ground, thinner up high, and coloured by the sun when you look towards it.
   3. Shadows. The soft filter of three.js looks 25 times into the shadow map for every pixel, and on a street that was a
      quarter of the whole picture. This one looks 9 times, with weights that give an even edge two dots wide. */
import * as T from 'three';

/* dark tint, bright tint, colour strength, contrast */
export const LOOKS = {
  none: null,
  garage: [[0.97, 1, 1.05], [1.02, 1, 0.98], 1.05, 0.16],
  dawn: [[0.94, 1, 1.08], [1.05, 1, 0.93], 1.06, 0.1],
  noon: [[0.97, 1, 1.04], [1.02, 1.005, 0.97], 1.1, 0.16],
  dusk: [[0.98, 0.95, 1.12], [1.06, 1, 0.9], 1.1, 0.14],
  night: [[0.86, 0.98, 1.2], [1.05, 1, 0.92], 1.02, 0.12],
  rain: [[0.96, 1, 1.04], [0.99, 1, 1.02], 0.86, 0.12],
};
const NAMES = Object.keys(LOOKS);
export const pack = (look, exposure) => exposure + 16 * Math.max(0, NAMES.indexOf(look));

const f = n => (Number.isInteger(n) ? n + '.0' : String(n)),
  v3 = a => `vec3(${a.map(f).join(', ')})`,
  list = (type, name, k, put) =>
    `const ${type} ${name}[${NAMES.length}] = ${type}[${NAMES.length}](${NAMES.map(n => put((LOOKS[n] || [[1, 1, 1], [1, 1, 1], 1, 0])[k])).join(', ')});`;

/* also used by the effects pass, which does this step itself */
export const ACES = `
vec3 acesCurve( vec3 color ) {
  const mat3 into = mat3( vec3( 0.59719, 0.07600, 0.02840 ), vec3( 0.35458, 0.90834, 0.13383 ), vec3( 0.04823, 0.01566, 0.83777 ) );
  const mat3 back = mat3( vec3( 1.60475, -0.10208, -0.00327 ), vec3( -0.53108, 1.10813, -0.07276 ), vec3( -0.07367, -0.00605, 1.07602 ) );
  color = into * color;
  vec3 a = color * ( color + 0.0245786 ) - 0.000090537;
  vec3 b = color * ( 0.983729 * color + 0.4329510 ) + 0.238081;
  return clamp( back * ( a / b ), 0.0, 1.0 );
}`;
export const GRADE = `
${list('vec3', 'LOOK_DARK', 0, v3)}
${list('vec3', 'LOOK_BRIGHT', 1, v3)}
${list('float', 'LOOK_COLOUR', 2, f)}
${list('float', 'LOOK_CONTRAST', 3, f)}
vec3 gradeAs( vec3 c, int k ) {
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = max( mix( vec3( l ), c, LOOK_COLOUR[ k ] ), 0.0 );
  vec3 p = sqrt( c );
  p = mix( p, p * p * ( 3.0 - 2.0 * p ), LOOK_CONTRAST[ k ] );
  return clamp( p * p * mix( LOOK_DARK[ k ], LOOK_BRIGHT[ k ], smoothstep( 0.05, 0.75, sqrt( l ) ) ), 0.0, 1.0 );
}`;
const curve = `${ACES}
${GRADE}
vec3 CustomToneMapping( vec3 color ) {
  float k = floor( toneMappingExposure / 16.0 + 0.0001 );
  color = acesCurve( color * ( toneMappingExposure - 16.0 * k ) / 0.6 );
  return k < 0.5 ? color : gradeAs( color, int( k + 0.5 ) );
}`;

const haze = `
#ifdef USE_FOG
  float hazeDepth = vFogDepth;
  vec3 hazeColour = fogColor;
  #if ( defined( STANDARD ) || defined( HAZE ) ) && defined( FOG_EXP2 )
    vec3 hazeRay = - vViewPosition;
    float hazeRise = dot( viewMatrix[ 1 ].xyz, hazeRay ) / 34.0;
    hazeDepth *= abs( hazeRise ) < 0.02 ? 1.0 : clamp( ( 1.0 - exp( - hazeRise ) ) / hazeRise, 0.25, 1.3 );
    #if NUM_DIR_LIGHTS > 0
      vec3 hazeSun = directionalLights[ 0 ].color;
      float hazePeak = max( hazeSun.r, max( hazeSun.g, hazeSun.b ) );
      float hazeTowards = max( 0.0, dot( normalize( hazeRay ), directionalLights[ 0 ].direction ) );
      hazeColour = mix( hazeColour, hazeSun / max( hazePeak, 0.001 ), 0.62 * min( 1.0, hazePeak / 4.0 ) * hazeTowards * hazeTowards * hazeTowards * hazeTowards * hazeTowards );
    #endif
  #endif
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * hazeDepth * hazeDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, hazeDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeColour, fogFactor );
#endif
`;

const FILTER = `
			vec2 dot0 = shadowCoord.xy * shadowMapSize;
			ivec2 mid = ivec2( floor( dot0 ) );
			vec2 f = fract( dot0 );
			vec3 wx = vec3( 0.5 * ( 1.0 - f.x ) * ( 1.0 - f.x ), 0.5 + f.x * ( 1.0 - f.x ), 0.5 * f.x * f.x );
			vec3 wy = vec3( 0.5 * ( 1.0 - f.y ) * ( 1.0 - f.y ), 0.5 + f.y * ( 1.0 - f.y ), 0.5 * f.y * f.y );
			ivec2 last = ivec2( shadowMapSize ) - 1;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				#define LIT( x, y ) step( unpackRGBAToDepth( texelFetch( shadowMap, clamp( mid + ivec2( x, y ), ivec2( 0 ), last ), 0 ) ), shadowCoord.z )
			#else
				#define LIT( x, y ) step( shadowCoord.z, unpackRGBAToDepth( texelFetch( shadowMap, clamp( mid + ivec2( x, y ), ivec2( 0 ), last ), 0 ) ) )
			#endif
			shadow = wy.x * dot( wx, vec3( LIT( -1, -1 ), LIT( 0, -1 ), LIT( 1, -1 ) ) )
				+ wy.y * dot( wx, vec3( LIT( -1, 0 ), LIT( 0, 0 ), LIT( 1, 0 ) ) )
				+ wy.z * dot( wx, vec3( LIT( -1, 1 ), LIT( 0, 1 ), LIT( 1, 1 ) ) );
			#undef LIT

		`;
const SOFT = /(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)\n)[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/;

export function install(chunks = T.ShaderChunk) {
  const was = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!chunks.tonemapping_pars_fragment.includes(was)) return false; // done before, or another three.js: keep its own
  chunks.tonemapping_pars_fragment = chunks.tonemapping_pars_fragment.replace(was, curve);
  chunks.fog_fragment = haze;
  if (chunks.shadowmap_pars_fragment) chunks.shadowmap_pars_fragment = chunks.shadowmap_pars_fragment.replace(SOFT, `$1${FILTER}$2`);
  return true;
}
