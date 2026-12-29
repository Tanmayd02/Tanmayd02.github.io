import{L as re,P as ie,Q,Ut as le,Wt as i,cn as a,d,i as s,j,ln as l,mt as u,n as o,pn as f,pt as ee,rt,u as ne,un as p}from"./three-BwplhfIM.js";import{a as e}from"./preload-helper-2FoNEx_L.js";import{t as m}from"./graphics-BDEB2pgm.js";function h(e){let t=new Set,n=e=>e?.dispose&&!t.has(e)&&(t.add(e),e.dispose());return e.traverse(e=>{n(e.geometry),e.isInstancedMesh&&n(e),e.isLight&&e.shadow?.map&&(e.shadow.map.dispose(),e.shadow.map=null),e.getRenderTarget&&n(e.getRenderTarget());for(let t of[].concat(e.material||[]))for(let e of[...Object.values(t),...Object.values(t.uniforms||{}).map(e=>e?.value)])e?.isTexture&&!e.isRenderTargetTexture&&n(e)}),t.size}var g={none:null,garage:[[.97,1,1.05],[1.02,1,.98],1.05,.16],dawn:[[.94,1,1.08],[1.05,1,.93],1.06,.1],noon:[[.97,1,1.04],[1.02,1.005,.97],1.1,.16],dusk:[[.98,.95,1.12],[1.06,1,.9],1.1,.14],night:[[.86,.98,1.2],[1.05,1,.92],1.02,.12],rain:[[.96,1,1.04],[.99,1,1.02],.86,.12]},_=Object.keys(g),v=(e,t)=>t+16*Math.max(0,_.indexOf(e)),y=e=>Number.isInteger(e)?e+`.0`:String(e),t=e=>`vec3(${e.map(y).join(`, `)})`,n=(e,t,n,r)=>`const ${e} ${t}[${_.length}] = ${e}[${_.length}](${_.map(e=>r((g[e]||[[1,1,1],[1,1,1],1,0])[n])).join(`, `)});`,x=`
vec3 acesCurve( vec3 color ) {
  const mat3 into = mat3( vec3( 0.59719, 0.07600, 0.02840 ), vec3( 0.35458, 0.90834, 0.13383 ), vec3( 0.04823, 0.01566, 0.83777 ) );
  const mat3 back = mat3( vec3( 1.60475, -0.10208, -0.00327 ), vec3( -0.53108, 1.10813, -0.07276 ), vec3( -0.07367, -0.00605, 1.07602 ) );
  color = into * color;
  vec3 a = color * ( color + 0.0245786 ) - 0.000090537;
  vec3 b = color * ( 0.983729 * color + 0.4329510 ) + 0.238081;
  return clamp( back * ( a / b ), 0.0, 1.0 );
}

${n(`vec3`,`LOOK_DARK`,0,t)}
${n(`vec3`,`LOOK_BRIGHT`,1,t)}
${n(`float`,`LOOK_COLOUR`,2,y)}
${n(`float`,`LOOK_CONTRAST`,3,y)}
vec3 gradeAs( vec3 c, int k ) {
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = max( mix( vec3( l ), c, LOOK_COLOUR[ k ] ), 0.0 );
  vec3 p = sqrt( c );
  p = mix( p, p * p * ( 3.0 - 2.0 * p ), LOOK_CONTRAST[ k ] );
  return clamp( p * p * mix( LOOK_DARK[ k ], LOOK_BRIGHT[ k ], smoothstep( 0.05, 0.75, sqrt( l ) ) ), 0.0, 1.0 );
}
vec3 CustomToneMapping( vec3 color ) {
  float k = floor( toneMappingExposure / 16.0 + 0.0001 );
  color = acesCurve( color * ( toneMappingExposure - 16.0 * k ) / 0.6 );
  return k < 0.5 ? color : gradeAs( color, int( k + 0.5 ) );
}`,S=/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)\n)[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/,ae={garage:{from:11,gain:.014},dawn:{from:13,gain:.012},noon:{from:16,gain:.012},dusk:{from:12,gain:.014},night:{from:13,gain:.1},rain:{from:10,gain:.014}},oe=.018,se=.05,C=5,ce=`varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,w=(e,t,n,r)=>new i({name:e,uniforms:Object.fromEntries(Object.entries(t).map(([e,t])=>[e,{value:t}])),vertexShader:ce,fragmentShader:`varying vec2 at;
`+n,depthTest:!1,depthWrite:!1,toneMapped:!1,...r}),T=function(e=o){let t=`vec3 CustomToneMapping( vec3 color ) { return color; }`;return e.tonemapping_pars_fragment.includes(t)?(e.tonemapping_pars_fragment=e.tonemapping_pars_fragment.replace(t,x),e.fog_fragment=`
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
`,e.shadowmap_pars_fragment&&=e.shadowmap_pars_fragment.replace(S,`$1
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

		$2`),!0):!1}(),E=typeof navigator<`u`&&!!navigator.webdriver,D=matchMedia(`(prefers-reduced-motion:reduce)`).matches,r=()=>innerWidth<760,O=null,k,A=!1,c=m.touch;c&&(e.k=.62);var M=null,N=`none`,P=null,F=null,I=null,L,R,z=2,B=2,ue=function({late:e=23,fine:t=18.5}={}){let n=[],r=0,i=0,a=6,d=0,s=()=>(n=[],r=0);return{frame(j){if(j>1500)return s(),1;if(n.push(j),r+=j,n.length<4||r<450&&n.length<60)return 1;let l=n.sort((e,t)=>e-t)[n.length>>1],u=r/1e3;return s(),d+=u,l>e?(d<4&&(a=Math.min(120,a*2),d=4),i=0,Math.max(.6,Math.min(.92,Math.sqrt(16/l)))):(i=l<t?i+u:0)<a?1:(i=d=0,1.12)},clear:s}}(),de=e=>{let t=I?.clientWidth||innerWidth,n=I?.clientHeight||innerHeight;return Math.sqrt(e*1e6/Math.max(1,t*n))},V=()=>Math.min(devicePixelRatio||1,m.get(`ratio`),de(m.get(`dots`))),et=()=>Math.min(z,Math.max(.6,de(c?.4:.55))),H=e=>{B=e,ue.clear(),O.setPixelRatio(B),$()},tt=e=>{let t=ue.frame(e);t<1?B>et()+.01?H(Math.max(et(),B*t)):m.struggle():t>1&&B<z&&H(Math.min(z,B*t))},nt=()=>B,U=new Set,te=e=>(U.add(e),()=>U.delete(e)),it=()=>B>=z*.72,W=5,at=class extends Q{mask=32;test(e){return O.getRenderTarget()!==null||super.test(e)}};function ot(e){let t=[];return e.traverse(e=>{(e.isMesh||e.isLine||e.isPoints)&&e.layers.mask===1&&(t.push([e,e.layers]),e.layers=new at)}),()=>t.splice(0).forEach(([e,t])=>e.layers=t)}function st(e,t){t.layers.enable(W),e.traverse(e=>e.isLight&&e.layers.enable(W))}function ct({scene:e,camera:t}){let n=new Set,r=[];return e.traverseVisible(i=>{if(i.material&&i.layers.test(t.layers))for(let a of[].concat(i.material)){let d=[a.uuid,i.isInstancedMesh,!!i.instanceColor,i.receiveShadow,Object.keys(i.geometry.attributes)].join();n.has(d)||(n.add(d),r.push(()=>{let n=i.children;i.children=[],O.compile(i,t,e),i.children=n}))}}),r}var lt={off:!1,get broken(){return!!M?.broken}},G=null,ut=()=>{let e=P.casts?P.casts():NaN;O.shadowMap.autoUpdate=!1,O.shadowMap.needsUpdate=e!==G,G=e;let{scene:t,camera:n}=P,r=!lt.off&&!M.broken&&it(),i=r&&m.get(`blur`)&&!D&&P.motion?.();if(i){let e=n.layers.mask;n.layers.disable(W),O.render(t,n),M.smear(i,n),n.layers.set(W),O.autoClear=!1,O.render(t,n),O.autoClear=!0,n.layers.mask=e}else O.render(t,n);r&&m.get(`bloom`)&&M.finish(N)},K=function(e,t=globalThis){let n={view:!1},r=0,i=0,a=()=>Object.values(n).every(Boolean),d=n=>{r=t.requestAnimationFrame(d);let a=n-i;i=n,e(Math.min(.05,Math.max(0,a)/1e3||.016),n/1e3,a)};return{allow(e,s){n[e]=!!s,a()&&!r?(i=t.performance.now(),r=t.requestAnimationFrame(d)):!a()&&r&&(t.cancelAnimationFrame(r),r=0)},get running(){return r!==0}}}((e,t,n)=>{m.pinned||tt(n),U.forEach(e=>e(n)),P.update(e,t),K.running&&ut()}),q=e=>new Promise(t=>setTimeout(t,e)),J=()=>new Promise(e=>{let t=setTimeout(e,150);requestAnimationFrame(()=>requestAnimationFrame(()=>(clearTimeout(t),e())))}),Y=0,X=Promise.resolve(),dt=15e3,en=()=>X;function Z({same:e=!1}={}){if(!O||!P||!I)return X;let t=++Y,n=P,r=I,i=()=>t!==Y||P!==n,a=performance.now()+dt;return K.allow(`ready`,!1),r.classList.add(`making`),X=(async()=>{try{if(e||await J(),i()||await n.lay?.(J,i),i())return;let t=performance.now(),r=()=>performance.now()-t>9;for(let e of[...ct(n),...M.jobs(m.get(`blur`)&&!D&&n.motion,m.get(`bloom`))])if(e(),r()){if(await q(0),i())return;t=performance.now()}let d=new Set;n.scene.traverseVisible(e=>{for(let t of[].concat(e.material||[]))for(let e in t)t[e]?.isTexture&&!t[e].isRenderTargetTexture&&d.add(t[e])});for(let e of d)if(await e.image?.decode?.().catch(()=>{}),i()||(t=performance.now(),O.initTexture(e),r()&&await q(0),i()))return;for(;performance.now()<a&&O.info.programs.some(e=>!e.isReady());)if(await q(16),i())return}catch(e){console.error(e)}i()||(G=null,r.classList.remove(`making`),K.allow(`ready`,!0))})()}var tn=()=>K.running,nn=()=>P;function rn(){if(O||A)return O;k=document.createElement(`canvas`),k.className=`gl`;try{O=new s({canvas:k,antialias:!0,alpha:!0,powerPreference:`high-performance`,preserveDrawingBuffer:!1})}catch{return A=!0,null}O.debug.checkShaderErrors=E;{let e=O.getContext(),t=e.getExtension(`WEBGL_debug_renderer_info`);m.meet(String(e.getParameter(t?t.UNMASKED_RENDERER_WEBGL:e.RENDERER)))}return function(){let e=0;k.addEventListener(`webglcontextlost`,()=>{K.allow(`card`,!1),e=setTimeout(()=>I?.classList.add(`lost`),4e3)}),k.addEventListener(`webglcontextrestored`,async()=>{clearTimeout(e),m.struggle();try{for(let e of an)await e();P?.relit?.()}catch(e){console.warn(`Light not made again`,e)}I?.classList.remove(`lost`),Z(),K.allow(`card`,!0)})}(),M=function(e){let t=new u(new ne().setAttribute(`position`,new j([-1,-1,0,3,-1,0,-1,3,0],3))),n=new le,r=new d,i=new l;t.frustumCulled=!1,n.add(t);let s={bright:w(`bloom bright`,{tex:null,texel:new l,from:10},`uniform sampler2D tex; uniform vec2 texel; uniform float from;
vec3 over( vec2 p ) {
  vec3 c = texture2D( tex, p ).rgb; c *= c; /* close enough to light, for something this blurred */
  float m = max( c.r, max( c.g, c.b ) );
  return c / max( m, 0.001 ) * max( 0.0, m / ( 1.03 - m ) - from );
}
void main() { gl_FragColor = vec4( ( over( at + texel ) + over( at - texel ) + over( at + vec2( texel.x, -texel.y ) ) + over( at + vec2( -texel.x, texel.y ) ) ) * 0.25, 1.0 ); }`),smear:w(`road blur`,{shot:null,span:new l,v:new p,up:new p,side:new p,high:1,wide:6,most:.05},`uniform sampler2D shot; uniform vec2 span; uniform vec3 v, up, side; uniform float high, wide, most;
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
}`),down:w(`bloom down`,{tex:null,texel:new l},`uniform sampler2D tex; uniform vec2 texel;
void main() { gl_FragColor = vec4( ( texture2D( tex, at ).rgb * 4.0 + texture2D( tex, at + texel ).rgb + texture2D( tex, at - texel ).rgb
  + texture2D( tex, at + vec2( texel.x, -texel.y ) ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) ).rgb ) / 8.0, 1.0 ); }`),up:w(`bloom up`,{tex:null,texel:new l},`uniform sampler2D tex; uniform vec2 texel;
void main() {
  vec2 h = texel * 0.5;
  gl_FragColor = vec4( ( texture2D( tex, at + vec2( -h.x * 2.0, 0.0 ) ).rgb + texture2D( tex, at + vec2( h.x * 2.0, 0.0 ) ).rgb
    + texture2D( tex, at + vec2( 0.0, h.y * 2.0 ) ).rgb + texture2D( tex, at + vec2( 0.0, -h.y * 2.0 ) ).rgb
    + 2.0 * ( texture2D( tex, at + h ).rgb + texture2D( tex, at - h ).rgb + texture2D( tex, at + vec2( h.x, -h.y ) ).rgb + texture2D( tex, at + vec2( -h.x, h.y ) ).rgb ) ) / 12.0, 1.0 );
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:201}),lay:w(`bloom lay`,{tex:null,shot:null,texel:new l,gain:.01},`uniform sampler2D tex, shot; uniform vec2 texel; uniform float gain;
void main() {
  vec3 c = ( texture2D( tex, at + texel * 0.5 ).rgb + texture2D( tex, at - texel * 0.5 ).rgb
    + texture2D( tex, at + vec2( texel.x, -texel.y ) * 0.5 ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) * 0.5 ).rgb ) * 0.25 * gain;
  /* a dim glow over a dark sky has fewer steps than the screen can show: break them up */
  float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
  vec3 was = texelFetch( shot, ivec2( gl_FragCoord.xy ), 0 ).rgb;
  /* light is added as light; where there is none, the pixel is exactly what it was */
  gl_FragColor = vec4( mix( was, sqrt( was * was + c ) + grain / 255.0, step( 0.00002, c.r + c.g + c.b ) ), 1.0 );
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:200,blendSrcAlpha:200,blendDstAlpha:201})},o=null,m=[],h=!1,g=new Set,_=new Set,v=()=>{o?.dispose(),m.forEach(e=>e.dispose()),o=null,m=[]},y=()=>{if(e.getDrawingBufferSize(i),o&&o.image.width===i.x&&o.image.height===i.y)return;v(),o=new ie(i.x,i.y),o.minFilter=o.magFilter=rt,o.generateMipmaps=!1;let t=e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`);for(let e=0,n=i.x/4,r=i.y/4;e<C;e++,n/=2,r/=2)m.push(new f(Math.max(2,Math.round(n)),Math.max(2,Math.round(r)),{type:t?re:a,depthBuffer:!1,generateMipmaps:!1}))},Q=(i,a,d)=>{let s=a.image;i.uniforms.tex.value=a,i.uniforms.texel.value.set(1/s.width,1/s.height),t.material=i,e.setRenderTarget(d),e.render(n,r)},x=new ee,S=s.smear.uniforms,ce=({v:i,up:a,side:d,high:j,wide:l},u)=>{e.copyFramebufferToTexture(o),x.copy(u.matrixWorld).invert();let f=Math.tan(u.fov*Math.PI/360);S.shot.value=o,S.span.value.set(f*u.aspect,f),S.v.value.copy(i).multiplyScalar(-.018).transformDirection(x).multiplyScalar(i.length()*oe),S.up.value.copy(a).transformDirection(x),S.side.value.copy(d).transformDirection(x),S.high.value=j,S.wide.value=l,S.most.value=se,t.material=s.smear,e.render(n,r)},T=({from:t,gain:n})=>{e.copyFramebufferToTexture(o),s.bright.uniforms.from.value=t,s.lay.uniforms.gain.value=n/C,s.lay.uniforms.shot.value=o,Q(s.bright,o,m[0]);for(let e=1;e<C;e++)Q(s.down,m[e-1].texture,m[e]);for(let e=4;e>0;e--)Q(s.up,m[e].texture,m[e-1]);Q(s.lay,m[0].texture,null)},E=(t,n)=>{if(h)return;let r=e.getContext(),i=e.autoClear,a=!g.has(t);if(a)for(;r.getError()&&!r.isContextLost(););try{if(e.autoClear=!1,y(),n(),a){let e=r.isContextLost()?0:r.getError();if(e)throw Error(`WebGL `+e);g.add(t)}}catch(e){h=!0,v(),console.warn(`Effects are off:`,e.message)}finally{e.setRenderTarget(null),e.autoClear=i}};return{get broken(){return h},rest:v,jobs(i,a){return h?[]:[i&&s.smear,...a?[s.bright,s.down,s.up,s.lay]:[]].filter(e=>e&&!_.has(e)).map(i=>()=>{_.add(i),t.material=i,e.compile(n,r)})},finish(e){let t=ae[e];t&&E(`bloom`,()=>T(t))},smear:(e,t)=>E(`blur`,()=>ce(e,t))}}(O),O.toneMapping=T?5:4,b(),O.shadowMap.enabled=!0,O.shadowMap.type=2,z=B=V(),m.onChange(()=>{G=null,M.rest(),z=V(),H(z)}),O.setPixelRatio(B),O.setClearColor(0,0),L=new ResizeObserver($),R=new IntersectionObserver(e=>K.allow(`inWindow`,e[e.length-1].isIntersecting)),document.addEventListener(`visibilitychange`,async()=>{document.hidden||await J(),K.allow(`tab`,!document.hidden)}),K.allow(`tab`,!document.hidden),O}var an=[],on=e=>an.push(e);function b(e=`none`,t=1.05){N=e,O&&(O.toneMappingExposure=T?v(N,t):t)}function $(){if(!P||!I)return;let e=I.clientWidth,t=I.clientHeight;if(!e||!t)return;let n=V();Math.abs(n-z)>.01&&(B=Math.min(n,B>=z-.01?n:B),z=n,O.setPixelRatio(B)),O.setSize(e,t,!1),P.camera.aspect=e/t,P.resize&&P.resize(e,t),P.camera.updateProjectionMatrix()}var sn=()=>{I&&=(L.unobserve(I),R.unobserve(I),null)};function cn(e,t){return rn()?(P&&P!==e&&P.leave&&P.leave(),sn(),F&&F!==e&&(h(F.scene),M.rest()),P=F=e,G=null,I=t,t.prepend(k),L.observe(t),$(),b(),e.enter&&e.enter(),Z(),K.allow(`inWindow`,!0),R.observe(t),K.allow(`view`,!0),!0):(t.classList.add(`nogl`),!1)}function ln(){Y++,K.allow(`view`,!1),P&&P.leave&&P.leave(),P=null,b(),sn(),k&&k.remove()}var un=(e=.016,t=0,n)=>{P&&(P.update(e,t),n||ut())},dn=e=>K.allow(`test`,!e),er=e=>K.allow(`hold`,!e);export{D as C,h as D,st as E,en as S,un as T,J as _,nn as a,Z as b,$ as c,er as d,rn as f,on as g,te as h,it as i,b as l,ot as m,k as n,lt as o,tn as p,c as r,A as s,O as t,ln as u,dn as v,cn as w,nt as x,r as y};