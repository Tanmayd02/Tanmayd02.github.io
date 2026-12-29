import{Ht as re,L as ie,P as ae,Q as ue,Ut as i,cn as a,d,i as s,j,ln as l,mt as u,n as o,pn as f,pt as ee,rt,u as ne,un as p}from"./three-DY9YsXvD.js";import{a as e}from"./preload-helper-CgsVkGw-.js";import{t as m}from"./graphics-BDEB2pgm.js";function h(e){let t=new Set,n=e=>e?.dispose&&!t.has(e)&&(t.add(e),e.dispose());return e.traverse(e=>{n(e.geometry),e.isInstancedMesh&&n(e),e.isLight&&e.shadow?.map&&(e.shadow.map.dispose(),e.shadow.map=null),e.getRenderTarget&&n(e.getRenderTarget());for(let t of[].concat(e.material||[]))for(let e of[...Object.values(t),...Object.values(t.uniforms||{}).map(e=>e?.value)])e?.isTexture&&!e.isRenderTargetTexture&&n(e)}),t.size}var g={none:null,garage:[[.97,1,1.05],[1.02,1,.98],1.05,.16],dawn:[[.94,1,1.08],[1.05,1,.93],1.06,.1],noon:[[.97,1,1.04],[1.02,1.005,.97],1.1,.16],dusk:[[.98,.95,1.12],[1.06,1,.9],1.1,.14],night:[[.86,.98,1.2],[1.05,1,.92],1.02,.12],rain:[[.96,1,1.04],[.99,1,1.02],.86,.12]},_=Object.keys(g),v=(e,t)=>t+16*Math.max(0,_.indexOf(e)),y=e=>Number.isInteger(e)?e+`.0`:String(e),t=e=>`vec3(${e.map(y).join(`, `)})`,n=(e,t,n,r)=>`const ${e} ${t}[${_.length}] = ${e}[${_.length}](${_.map(e=>r((g[e]||[[1,1,1],[1,1,1],1,0])[n])).join(`, `)});`,b=`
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
}`,x=/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)\n)[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/,oe={garage:{from:11,gain:.014},dawn:{from:13,gain:.012},noon:{from:16,gain:.012},dusk:{from:12,gain:.014},night:{from:13,gain:.1},rain:{from:10,gain:.014}},se=.018,ce=.05,S=5,C=`varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,w=(e,t,n,r)=>new i({name:e,uniforms:Object.fromEntries(Object.entries(t).map(([e,t])=>[e,{value:t}])),vertexShader:C,fragmentShader:`varying vec2 at;
`+n,depthTest:!1,depthWrite:!1,toneMapped:!1,...r}),T=function(e=o){let t=`vec3 CustomToneMapping( vec3 color ) { return color; }`;return e.tonemapping_pars_fragment.includes(t)?(e.tonemapping_pars_fragment=e.tonemapping_pars_fragment.replace(t,b),e.fog_fragment=`
#ifdef USE_FOG
  float hazeDepth = vFogDepth;
  vec3 hazeColour = fogColor;
  #if defined( STANDARD ) && defined( FOG_EXP2 )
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
`,e.shadowmap_pars_fragment&&=e.shadowmap_pars_fragment.replace(x,`$1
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

		$2`),!0):!1}(),le=typeof navigator<`u`&&!!navigator.webdriver,E=matchMedia(`(prefers-reduced-motion:reduce)`).matches,r=()=>innerWidth<760,D=null,O,k=!1,A=m.touch;A&&(e.k=.62);var c=null,M=`none`,N=null,P=null,F=null,I,L,R=2,z=2,de=function({late:e=23,fine:t=18.5}={}){let n=[],r=0,i=0,a=6,d=0,s=()=>(n=[],r=0);return{frame(j){if(j>1500)return s(),1;if(n.push(j),r+=j,n.length<4||r<450&&n.length<60)return 1;let l=n.sort((e,t)=>e-t)[n.length>>1],u=r/1e3;return s(),d+=u,l>e?(d<4&&(a=Math.min(120,a*2),d=4),i=0,Math.max(.6,Math.min(.92,Math.sqrt(16/l)))):(i=l<t?i+u:0)<a?1:(i=d=0,1.12)},clear:s}}(),et=e=>{let t=F?.clientWidth||innerWidth,n=F?.clientHeight||innerHeight;return Math.sqrt(e*1e6/Math.max(1,t*n))},B=()=>Math.min(devicePixelRatio||1,m.get(`ratio`),et(m.get(`dots`))),tt=()=>Math.min(R,Math.max(.6,et(A?.4:.55))),V=e=>{z=e,de.clear(),D.setPixelRatio(z),Q()},nt=e=>{let t=de.frame(e);t<1?z>tt()+.01?V(Math.max(tt(),z*t)):m.struggle():t>1&&z<R&&V(Math.min(R,z*t))},te=()=>z,H=new Set,it=e=>(H.add(e),()=>H.delete(e)),at=()=>z>=R*.72,U=5,ot=class extends ue{mask=32;test(e){return D.getRenderTarget()!==null||super.test(e)}};function st(e){let t=[];return e.traverse(e=>{(e.isMesh||e.isLine||e.isPoints)&&e.layers.mask===1&&(t.push([e,e.layers]),e.layers=new ot)}),()=>t.splice(0).forEach(([e,t])=>e.layers=t)}function ct(e,t){t.layers.enable(U),e.traverse(e=>e.isLight&&e.layers.enable(U))}function lt({scene:e,camera:t}){let n=new Set,r=[];return e.traverseVisible(i=>{if(i.material&&i.layers.test(t.layers))for(let a of[].concat(i.material)){let d=[a.uuid,i.isInstancedMesh,!!i.instanceColor,i.receiveShadow,Object.keys(i.geometry.attributes)].join();n.has(d)||(n.add(d),r.push(()=>{let n=i.children;i.children=[],D.compile(i,t,e),i.children=n}))}}),r}var ut={off:!1,get broken(){return!!c?.broken}},W=null,dt=()=>{let e=N.casts?N.casts():NaN;D.shadowMap.autoUpdate=!1,D.shadowMap.needsUpdate=e!==W,W=e;let{scene:t,camera:n}=N,r=!ut.off&&!c.broken&&at(),i=r&&m.get(`blur`)&&!E&&N.motion?.();if(i){let e=n.layers.mask;n.layers.disable(U),D.render(t,n),c.smear(i,n),n.layers.set(U),D.autoClear=!1,D.render(t,n),D.autoClear=!0,n.layers.mask=e}else D.render(t,n);r&&m.get(`bloom`)&&c.finish(M)},G=function(e,t=globalThis){let n={view:!1},r=0,i=0,a=()=>Object.values(n).every(Boolean),d=n=>{r=t.requestAnimationFrame(d);let a=n-i;i=n,e(Math.min(.05,Math.max(0,a)/1e3||.016),n/1e3,a)};return{allow(e,s){n[e]=!!s,a()&&!r?(i=t.performance.now(),r=t.requestAnimationFrame(d)):!a()&&r&&(t.cancelAnimationFrame(r),r=0)},get running(){return r!==0}}}((e,t,n)=>{m.pinned||nt(n),H.forEach(e=>e(n)),N.update(e,t),G.running&&dt()}),K=e=>new Promise(t=>setTimeout(t,e)),q=()=>new Promise(e=>{let t=setTimeout(e,150);requestAnimationFrame(()=>requestAnimationFrame(()=>(clearTimeout(t),e())))}),J=0,Y=Promise.resolve(),en=15e3,tn=()=>Y;function X({same:e=!1}={}){if(!D||!N||!F)return Y;let t=++J,n=N,r=F,i=()=>t!==J||N!==n,a=performance.now()+en;return G.allow(`ready`,!1),r.classList.add(`making`),Y=(async()=>{try{if(e||await q(),i()||await n.lay?.(q,i),i())return;let t=performance.now(),r=()=>performance.now()-t>9;for(let e of[...lt(n),...c.jobs(m.get(`blur`)&&!E&&n.motion,m.get(`bloom`))])if(e(),r()){if(await K(0),i())return;t=performance.now()}let d=new Set;n.scene.traverseVisible(e=>{for(let t of[].concat(e.material||[]))for(let e in t)t[e]?.isTexture&&!t[e].isRenderTargetTexture&&d.add(t[e])});for(let e of d)if(await e.image?.decode?.().catch(()=>{}),i()||(t=performance.now(),D.initTexture(e),r()&&await K(0),i()))return;for(;performance.now()<a&&D.info.programs.some(e=>!e.isReady());)if(await K(16),i())return}catch(e){console.error(e)}i()||(W=null,r.classList.remove(`making`),G.allow(`ready`,!0))})()}var nn=()=>G.running,rn=()=>N;function an(){if(D||k)return D;O=document.createElement(`canvas`),O.className=`gl`;try{D=new s({canvas:O,antialias:!0,alpha:!0,powerPreference:`high-performance`,preserveDrawingBuffer:!1})}catch{return k=!0,null}D.debug.checkShaderErrors=le;{let e=D.getContext(),t=e.getExtension(`WEBGL_debug_renderer_info`);m.meet(String(e.getParameter(t?t.UNMASKED_RENDERER_WEBGL:e.RENDERER)))}return function(){let e=0;O.addEventListener(`webglcontextlost`,()=>{G.allow(`card`,!1),e=setTimeout(()=>F?.classList.add(`lost`),4e3)}),O.addEventListener(`webglcontextrestored`,async()=>{clearTimeout(e),m.struggle();try{for(let e of on)await e();N?.relit?.()}catch(e){console.warn(`Light not made again`,e)}F?.classList.remove(`lost`),X(),G.allow(`card`,!0)})}(),c=function(e){let t=new u(new ne().setAttribute(`position`,new j([-1,-1,0,3,-1,0,-1,3,0],3))),n=new re,r=new d,i=new l;t.frustumCulled=!1,n.add(t);let s={bright:w(`bloom bright`,{tex:null,texel:new l,from:10},`uniform sampler2D tex; uniform vec2 texel; uniform float from;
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
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:200,blendSrcAlpha:200,blendDstAlpha:201})},o=null,m=[],h=!1,g=new Set,_=new Set,v=()=>{o?.dispose(),m.forEach(e=>e.dispose()),o=null,m=[]},y=()=>{if(e.getDrawingBufferSize(i),o&&o.image.width===i.x&&o.image.height===i.y)return;v(),o=new ae(i.x,i.y),o.minFilter=o.magFilter=rt,o.generateMipmaps=!1;let t=e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`);for(let e=0,n=i.x/4,r=i.y/4;e<S;e++,n/=2,r/=2)m.push(new f(Math.max(2,Math.round(n)),Math.max(2,Math.round(r)),{type:t?ie:a,depthBuffer:!1,generateMipmaps:!1}))},b=(i,a,d)=>{let s=a.image;i.uniforms.tex.value=a,i.uniforms.texel.value.set(1/s.width,1/s.height),t.material=i,e.setRenderTarget(d),e.render(n,r)},x=new ee,C=s.smear.uniforms,T=({v:i,up:a,side:d,high:j,wide:l},u)=>{e.copyFramebufferToTexture(o),x.copy(u.matrixWorld).invert();let f=Math.tan(u.fov*Math.PI/360);C.shot.value=o,C.span.value.set(f*u.aspect,f),C.v.value.copy(i).multiplyScalar(-.018).transformDirection(x).multiplyScalar(i.length()*se),C.up.value.copy(a).transformDirection(x),C.side.value.copy(d).transformDirection(x),C.high.value=j,C.wide.value=l,C.most.value=ce,t.material=s.smear,e.render(n,r)},le=({from:t,gain:n})=>{e.copyFramebufferToTexture(o),s.bright.uniforms.from.value=t,s.lay.uniforms.gain.value=n/S,s.lay.uniforms.shot.value=o,b(s.bright,o,m[0]);for(let e=1;e<S;e++)b(s.down,m[e-1].texture,m[e]);for(let e=4;e>0;e--)b(s.up,m[e].texture,m[e-1]);b(s.lay,m[0].texture,null)},E=(t,n)=>{if(h)return;let r=e.getContext(),i=e.autoClear,a=!g.has(t);if(a)for(;r.getError()&&!r.isContextLost(););try{if(e.autoClear=!1,y(),n(),a){let e=r.isContextLost()?0:r.getError();if(e)throw Error(`WebGL `+e);g.add(t)}}catch(e){h=!0,v(),console.warn(`Effects are off:`,e.message)}finally{e.setRenderTarget(null),e.autoClear=i}};return{get broken(){return h},rest:v,jobs(i,a){return h?[]:[i&&s.smear,...a?[s.bright,s.down,s.up,s.lay]:[]].filter(e=>e&&!_.has(e)).map(i=>()=>{_.add(i),t.material=i,e.compile(n,r)})},finish(e){let t=oe[e];t&&E(`bloom`,()=>le(t))},smear:(e,t)=>E(`blur`,()=>T(e,t))}}(D),D.toneMapping=T?5:4,Z(),D.shadowMap.enabled=!0,D.shadowMap.type=2,R=z=B(),m.onChange(()=>{W=null,c.rest(),R=B(),V(R)}),D.setPixelRatio(z),D.setClearColor(0,0),I=new ResizeObserver(Q),L=new IntersectionObserver(e=>G.allow(`inWindow`,e[e.length-1].isIntersecting)),document.addEventListener(`visibilitychange`,async()=>{document.hidden||await q(),G.allow(`tab`,!document.hidden)}),G.allow(`tab`,!document.hidden),D}var on=[],sn=e=>on.push(e);function Z(e=`none`,t=1.05){M=e,D&&(D.toneMappingExposure=T?v(M,t):t)}function Q(){if(!N||!F)return;let e=F.clientWidth,t=F.clientHeight;if(!e||!t)return;let n=B();Math.abs(n-R)>.01&&(z=Math.min(n,z>=R-.01?n:z),R=n,D.setPixelRatio(z)),D.setSize(e,t,!1),N.camera.aspect=e/t,N.resize&&N.resize(e,t),N.camera.updateProjectionMatrix()}var $=()=>{F&&=(I.unobserve(F),L.unobserve(F),null)};function cn(e,t){return an()?(N&&N!==e&&N.leave&&N.leave(),$(),P&&P!==e&&(h(P.scene),c.rest()),N=P=e,W=null,F=t,t.prepend(O),I.observe(t),Q(),Z(),e.enter&&e.enter(),X(),G.allow(`inWindow`,!0),L.observe(t),G.allow(`view`,!0),!0):(t.classList.add(`nogl`),!1)}function ln(){J++,G.allow(`view`,!1),N&&N.leave&&N.leave(),N=null,Z(),$(),O&&O.remove()}var un=(e=.016,t=0,n)=>{N&&(N.update(e,t),n||dt())},dn=e=>G.allow(`test`,!e);export{cn as C,h as E,E as S,ct as T,dn as _,rn as a,te as b,Q as c,an as d,nn as f,q as g,sn as h,at as i,Z as l,it as m,O as n,ut as o,st as p,A as r,k as s,D as t,ln as u,r as v,un as w,tn as x,X as y};