import{Ht as ie,L as oe,P as se,Q,Ut as i,cn as a,d,i as s,j as ee,ln as c,mt as l,n as u,pn as o,pt as te,rt,u as re,un as f}from"./three-DY9YsXvD.js";import{a as e}from"./preload-helper-CgsVkGw-.js";import{t as p}from"./graphics-Bejzl49H.js";function m(e){let t=new Set,n=e=>e?.dispose&&!t.has(e)&&(t.add(e),e.dispose());return e.traverse(e=>{n(e.geometry),e.isInstancedMesh&&n(e),e.isLight&&e.shadow?.map&&(e.shadow.map.dispose(),e.shadow.map=null),e.getRenderTarget&&n(e.getRenderTarget());for(let t of[].concat(e.material||[]))for(let e of[...Object.values(t),...Object.values(t.uniforms||{}).map(e=>e?.value)])e?.isTexture&&!e.isRenderTargetTexture&&n(e)}),t.size}var h={none:null,garage:[[.97,1,1.05],[1.02,1,.98],1.05,.16],dawn:[[.94,1,1.08],[1.05,1,.93],1.06,.1],noon:[[.97,1,1.04],[1.02,1.005,.97],1.1,.16],dusk:[[.98,.95,1.12],[1.06,1,.9],1.1,.14],night:[[.86,.98,1.2],[1.05,1,.92],1.02,.12],rain:[[.96,1,1.04],[.99,1,1.02],.86,.12]},g=Object.keys(h),ae=(e,t)=>t+16*Math.max(0,g.indexOf(e)),_=e=>Number.isInteger(e)?e+`.0`:String(e),t=e=>`vec3(${e.map(_).join(`, `)})`,n=(e,t,n,r)=>`const ${e} ${t}[${g.length}] = ${e}[${g.length}](${g.map(e=>r((h[e]||[[1,1,1],[1,1,1],1,0])[n])).join(`, `)});`,v=`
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
${n(`float`,`LOOK_COLOUR`,2,_)}
${n(`float`,`LOOK_CONTRAST`,3,_)}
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
}`,ce={garage:{from:11,gain:.014},dawn:{from:13,gain:.012},noon:{from:16,gain:.012},dusk:{from:12,gain:.014},night:{from:13,gain:.1},rain:{from:10,gain:.014}},le=.018,ue=.05,y=5,b=`varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,x=(e,t,n,r)=>new i({name:e,uniforms:Object.fromEntries(Object.entries(t).map(([e,t])=>[e,{value:t}])),vertexShader:b,fragmentShader:`varying vec2 at;
`+n,depthTest:!1,depthWrite:!1,toneMapped:!1,...r}),S=function(e=u){let t=`vec3 CustomToneMapping( vec3 color ) { return color; }`;return e.tonemapping_pars_fragment.includes(t)?(e.tonemapping_pars_fragment=e.tonemapping_pars_fragment.replace(t,v),e.fog_fragment=`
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
`,!0):!1}(),C=matchMedia(`(prefers-reduced-motion:reduce)`).matches,r=()=>innerWidth<760,T=null,E,D=!1,de=p.touch;de&&(e.k=.62);var O=null,k=`none`,A=null,j=null,M=null,N,P,F=2,I=2,L=0,R=0,z=()=>Math.min(devicePixelRatio||1,p.get(`ratio`)),B=()=>Math.min(F,Math.max(.75,F*.6)),V=e=>{I=e,L=R=0,T.setPixelRatio(I),$()},et=e=>{e>27?(L++,R=0):e<19&&(R++,L=Math.max(0,L-1)),L>24?I>B()+.01?V(Math.max(B(),I*.84)):p.struggle()||(L=0):R>420&&I<F&&V(Math.min(F,I*1.12))},tt=()=>I,H=new Set,nt=e=>(H.add(e),()=>H.delete(e)),U=()=>I>=F*.72,W=5,ne=class extends Q{mask=32;test(e){return T.getRenderTarget()!==null||super.test(e)}};function it(e){let t=[];return e.traverse(e=>{(e.isMesh||e.isLine||e.isPoints)&&e.layers.mask===1&&(t.push([e,e.layers]),e.layers=new ne)}),()=>t.splice(0).forEach(([e,t])=>e.layers=t)}function at(e,t){t.layers.enable(W),e.traverse(e=>e.isLight&&e.layers.enable(W))}function ot({scene:e,camera:t}){let n=new Set,r=[];return e.traverseVisible(i=>{if(i.material&&i.layers.test(t.layers))for(let a of[].concat(i.material)){let d=[a.uuid,i.isInstancedMesh,!!i.instanceColor,i.receiveShadow,Object.keys(i.geometry.attributes)].join();n.has(d)||(n.add(d),r.push(()=>{let n=i.children;i.children=[],T.compile(i,t,e),i.children=n}))}}),r}var G={off:!1,get broken(){return!!O?.broken}},st=()=>{let{scene:e,camera:t}=A,n=!G.off&&!O.broken&&U(),r=n&&p.get(`blur`)&&!C&&A.motion?.();if(r){let n=t.layers.mask;t.layers.disable(W),T.render(e,t),O.smear(r,t),t.layers.set(W),T.autoClear=T.shadowMap.autoUpdate=!1,T.render(e,t),T.autoClear=T.shadowMap.autoUpdate=!0,t.layers.mask=n}else T.render(e,t);n&&p.get(`bloom`)&&O.finish(k)},K=function(e,t=globalThis){let n={view:!1},r=0,i=0,a=()=>Object.values(n).every(Boolean),d=n=>{r=t.requestAnimationFrame(d);let a=n-i;i=n,e(Math.min(.05,Math.max(0,a)/1e3||.016),n/1e3,a)};return{allow(e,s){n[e]=!!s,a()&&!r?(i=t.performance.now(),r=t.requestAnimationFrame(d)):!a()&&r&&(t.cancelAnimationFrame(r),r=0)},get running(){return r!==0}}}((e,t,n)=>{n<120&&!p.pinned&&et(n),H.forEach(e=>e(n)),A.update(e,t),K.running&&st()}),q=e=>new Promise(t=>setTimeout(t,e)),J=()=>new Promise(e=>{let t=setTimeout(e,150);requestAnimationFrame(()=>requestAnimationFrame(()=>(clearTimeout(t),e())))}),Y=0,X=Promise.resolve(),ct=15e3,lt=()=>X;function Z({same:e=!1}={}){if(!T||!A||!M)return X;let t=++Y,n=A,r=M,i=()=>t!==Y||A!==n,a=performance.now()+ct;return K.allow(`ready`,!1),r.classList.add(`making`),X=(async()=>{try{if(e||await J(),i()||await n.lay?.(J,i),i())return;let t=performance.now(),r=()=>performance.now()-t>9;for(let e of ot(n))if(e(),r()){if(await q(0),i())return;t=performance.now()}let d=new Set;n.scene.traverseVisible(e=>{for(let t of[].concat(e.material||[]))for(let e in t)t[e]?.isTexture&&!t[e].isRenderTargetTexture&&d.add(t[e])});for(let e of d)if(await e.image?.decode?.().catch(()=>{}),i()||(t=performance.now(),T.initTexture(e),r()&&await q(0),i()))return;for(;performance.now()<a&&T.info.programs.some(e=>!e.isReady());)if(await q(16),i())return}catch(e){console.error(e)}i()||(r.classList.remove(`making`),K.allow(`ready`,!0))})()}var ut=()=>K.running,dt=()=>A;function en(){if(T||D)return T;E=document.createElement(`canvas`),E.className=`gl`;try{T=new s({canvas:E,antialias:!0,alpha:!0,powerPreference:`high-performance`,preserveDrawingBuffer:!1})}catch{return D=!0,null}return function(){let e=0;E.addEventListener(`webglcontextlost`,()=>{K.allow(`card`,!1),e=setTimeout(()=>M?.classList.add(`lost`),4e3)}),E.addEventListener(`webglcontextrestored`,async()=>{clearTimeout(e),p.struggle();try{for(let e of tn)await e();A?.relit?.()}catch(e){console.warn(`Light not made again`,e)}M?.classList.remove(`lost`),Z(),K.allow(`card`,!0)})}(),O=function(e){let t=new l(new re().setAttribute(`position`,new ee([-1,-1,0,3,-1,0,-1,3,0],3))),n=new ie,r=new d,i=new c;t.frustumCulled=!1,n.add(t);let s={bright:x(`bloom bright`,{tex:null,texel:new c,from:10},`uniform sampler2D tex; uniform vec2 texel; uniform float from;
vec3 over( vec2 p ) {
  vec3 c = texture2D( tex, p ).rgb; c *= c; /* close enough to light, for something this blurred */
  float m = max( c.r, max( c.g, c.b ) );
  return c / max( m, 0.001 ) * max( 0.0, m / ( 1.03 - m ) - from );
}
void main() { gl_FragColor = vec4( ( over( at + texel ) + over( at - texel ) + over( at + vec2( texel.x, -texel.y ) ) + over( at + vec2( -texel.x, texel.y ) ) ) * 0.25, 1.0 ); }`),smear:x(`road blur`,{shot:null,span:new c,v:new f,up:new f,side:new f,high:1,wide:6,most:.05},`uniform sampler2D shot; uniform vec2 span; uniform vec3 v, up, side; uniform float high, wide, most;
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
}`),down:x(`bloom down`,{tex:null,texel:new c},`uniform sampler2D tex; uniform vec2 texel;
void main() { gl_FragColor = vec4( ( texture2D( tex, at ).rgb * 4.0 + texture2D( tex, at + texel ).rgb + texture2D( tex, at - texel ).rgb
  + texture2D( tex, at + vec2( texel.x, -texel.y ) ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) ).rgb ) / 8.0, 1.0 ); }`),up:x(`bloom up`,{tex:null,texel:new c},`uniform sampler2D tex; uniform vec2 texel;
void main() {
  vec2 h = texel * 0.5;
  gl_FragColor = vec4( ( texture2D( tex, at + vec2( -h.x * 2.0, 0.0 ) ).rgb + texture2D( tex, at + vec2( h.x * 2.0, 0.0 ) ).rgb
    + texture2D( tex, at + vec2( 0.0, h.y * 2.0 ) ).rgb + texture2D( tex, at + vec2( 0.0, -h.y * 2.0 ) ).rgb
    + 2.0 * ( texture2D( tex, at + h ).rgb + texture2D( tex, at - h ).rgb + texture2D( tex, at + vec2( h.x, -h.y ) ).rgb + texture2D( tex, at + vec2( -h.x, h.y ) ).rgb ) ) / 12.0, 1.0 );
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:201}),lay:x(`bloom lay`,{tex:null,shot:null,texel:new c,gain:.01},`uniform sampler2D tex, shot; uniform vec2 texel; uniform float gain;
void main() {
  vec3 c = ( texture2D( tex, at + texel * 0.5 ).rgb + texture2D( tex, at - texel * 0.5 ).rgb
    + texture2D( tex, at + vec2( texel.x, -texel.y ) * 0.5 ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) * 0.5 ).rgb ) * 0.25 * gain;
  /* a dim glow over a dark sky has fewer steps than the screen can show: break them up */
  float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
  vec3 was = texelFetch( shot, ivec2( gl_FragCoord.xy ), 0 ).rgb;
  /* light is added as light; where there is none, the pixel is exactly what it was */
  gl_FragColor = vec4( mix( was, sqrt( was * was + c ) + grain / 255.0, step( 0.00002, c.r + c.g + c.b ) ), 1.0 );
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:200,blendSrcAlpha:200,blendDstAlpha:201})},u=null,p=[],m=!1,h=new Set,g=()=>{u?.dispose(),p.forEach(e=>e.dispose()),u=null,p=[]},ae=()=>{if(e.getDrawingBufferSize(i),u&&u.image.width===i.x&&u.image.height===i.y)return;g(),u=new se(i.x,i.y),u.minFilter=u.magFilter=rt,u.generateMipmaps=!1;let t=e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`);for(let e=0,n=i.x/4,r=i.y/4;e<y;e++,n/=2,r/=2)p.push(new o(Math.max(2,Math.round(n)),Math.max(2,Math.round(r)),{type:t?oe:a,depthBuffer:!1,generateMipmaps:!1}))},_=(i,a,d)=>{let s=a.image;i.uniforms.tex.value=a,i.uniforms.texel.value.set(1/s.width,1/s.height),t.material=i,e.setRenderTarget(d),e.render(n,r)},v=new te,b=s.smear.uniforms,S=({v:i,up:a,side:d,high:ee,wide:c},l)=>{e.copyFramebufferToTexture(u),v.copy(l.matrixWorld).invert();let o=Math.tan(l.fov*Math.PI/360);b.shot.value=u,b.span.value.set(o*l.aspect,o),b.v.value.copy(i).multiplyScalar(-.018).transformDirection(v).multiplyScalar(i.length()*le),b.up.value.copy(a).transformDirection(v),b.side.value.copy(d).transformDirection(v),b.high.value=ee,b.wide.value=c,b.most.value=ue,t.material=s.smear,e.render(n,r)},C=({from:t,gain:n})=>{e.copyFramebufferToTexture(u),s.bright.uniforms.from.value=t,s.lay.uniforms.gain.value=n/y,s.lay.uniforms.shot.value=u,_(s.bright,u,p[0]);for(let e=1;e<y;e++)_(s.down,p[e-1].texture,p[e]);for(let e=4;e>0;e--)_(s.up,p[e].texture,p[e-1]);_(s.lay,p[0].texture,null)},Q=(t,n)=>{if(m)return;let r=e.getContext(),i=e.autoClear,a=!h.has(t);if(a)for(;r.getError()&&!r.isContextLost(););try{if(e.autoClear=!1,ae(),n(),a){let e=r.isContextLost()?0:r.getError();if(e)throw Error(`WebGL `+e);h.add(t)}}catch(e){m=!0,g(),console.warn(`Effects are off:`,e.message)}finally{e.setRenderTarget(null),e.autoClear=i}};return{get broken(){return m},rest:g,finish(e){let t=ce[e];t&&Q(`bloom`,()=>C(t))},smear:(e,t)=>Q(`blur`,()=>S(e,t))}}(T),T.toneMapping=S?5:4,w(),T.shadowMap.enabled=!0,T.shadowMap.type=2,F=I=z(),p.onChange(()=>{O.rest(),F=z(),V(F)}),T.setPixelRatio(I),T.setClearColor(0,0),N=new ResizeObserver($),P=new IntersectionObserver(e=>K.allow(`inWindow`,e[e.length-1].isIntersecting)),document.addEventListener(`visibilitychange`,async()=>{document.hidden||await J(),K.allow(`tab`,!document.hidden)}),K.allow(`tab`,!document.hidden),T}var tn=[],nn=e=>tn.push(e);function w(e=`none`,t=1.05){k=e,T&&(T.toneMappingExposure=S?ae(k,t):t)}function $(){if(!A||!M)return;let e=M.clientWidth,t=M.clientHeight;e&&t&&(T.setSize(e,t,!1),A.camera.aspect=e/t,A.resize&&A.resize(e,t),A.camera.updateProjectionMatrix())}var rn=()=>{M&&=(N.unobserve(M),P.unobserve(M),null)};function an(e,t){return en()?(A&&A!==e&&A.leave&&A.leave(),rn(),j&&j!==e&&(m(j.scene),O.rest()),A=j=e,M=t,t.prepend(E),N.observe(t),$(),w(),e.enter&&e.enter(),Z(),K.allow(`inWindow`,!0),P.observe(t),K.allow(`view`,!0),!0):(t.classList.add(`nogl`),!1)}function on(){Y++,K.allow(`view`,!1),A&&A.leave&&A.leave(),A=null,w(),rn(),E&&E.remove()}var sn=(e=.016,t=0,n)=>{A&&(A.update(e,t),n||st())},cn=e=>K.allow(`test`,!e);export{an as C,m as E,C as S,at as T,cn as _,dt as a,tt as b,$ as c,en as d,ut as f,J as g,nn as h,U as i,w as l,nt as m,E as n,G as o,it as p,de as r,D as s,T as t,on as u,r as v,sn as w,lt as x,Z as y};