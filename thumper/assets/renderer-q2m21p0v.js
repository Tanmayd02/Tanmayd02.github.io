import{Ht as re,L as ie,P as ae,Q,Ut as i,cn as a,d,i as s,j,ln as l,mt as u,n as o,pn as f,pt as ee,rt,u as ne,un as p}from"./three-DY9YsXvD.js";import{a as e}from"./preload-helper-CgsVkGw-.js";import{t as m}from"./graphics-Bejzl49H.js";function h(e){let t=new Set,n=e=>e?.dispose&&!t.has(e)&&(t.add(e),e.dispose());return e.traverse(e=>{n(e.geometry),e.isInstancedMesh&&n(e),e.isLight&&e.shadow?.map&&(e.shadow.map.dispose(),e.shadow.map=null),e.getRenderTarget&&n(e.getRenderTarget());for(let t of[].concat(e.material||[]))for(let e of[...Object.values(t),...Object.values(t.uniforms||{}).map(e=>e?.value)])e?.isTexture&&!e.isRenderTargetTexture&&n(e)}),t.size}var g={none:null,garage:[[.97,1,1.05],[1.02,1,.98],1.05,.16],dawn:[[.94,1,1.08],[1.05,1,.93],1.06,.1],noon:[[.97,1,1.04],[1.02,1.005,.97],1.1,.16],dusk:[[.98,.95,1.12],[1.06,1,.9],1.1,.14],night:[[.86,.98,1.2],[1.05,1,.92],1.02,.12],rain:[[.96,1,1.04],[.99,1,1.02],.86,.12]},_=Object.keys(g),v=(e,t)=>t+16*Math.max(0,_.indexOf(e)),y=e=>Number.isInteger(e)?e+`.0`:String(e),t=e=>`vec3(${e.map(y).join(`, `)})`,n=(e,t,n,r)=>`const ${e} ${t}[${_.length}] = ${e}[${_.length}](${_.map(e=>r((g[e]||[[1,1,1],[1,1,1],1,0])[n])).join(`, `)});`,b=`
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
}`,oe={garage:{from:11,gain:.014},dawn:{from:13,gain:.012},noon:{from:16,gain:.012},dusk:{from:12,gain:.014},night:{from:13,gain:.1},rain:{from:10,gain:.014}},se=.018,ce=.05,x=5,S=`varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,C=(e,t,n,r)=>new i({name:e,uniforms:Object.fromEntries(Object.entries(t).map(([e,t])=>[e,{value:t}])),vertexShader:S,fragmentShader:`varying vec2 at;
`+n,depthTest:!1,depthWrite:!1,toneMapped:!1,...r}),w=function(e=o){let t=`vec3 CustomToneMapping( vec3 color ) { return color; }`;return e.tonemapping_pars_fragment.includes(t)?(e.tonemapping_pars_fragment=e.tonemapping_pars_fragment.replace(t,b),e.fog_fragment=`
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
`,!0):!1}(),T=matchMedia(`(prefers-reduced-motion:reduce)`).matches,r=()=>innerWidth<760,D=null,O,k=!1,A=m.touch;A&&(e.k=.62);var c=null,M=`none`,N=null,P=null,F=null,I,L,R=2,z=2,B=0,V=0,H=()=>Math.min(devicePixelRatio||1,m.get(`ratio`)),U=()=>Math.min(R,Math.max(.75,R*.6)),W=e=>{z=e,B=V=0,D.setPixelRatio(z),E()},le=e=>{e>27?(B++,V=0):e<19&&(V++,B=Math.max(0,B-1)),B>24?z>U()+.01?W(Math.max(U(),z*.84)):m.struggle()||(B=0):V>420&&z<R&&W(Math.min(R,z*1.12))},ue=()=>z,G=new Set,de=e=>(G.add(e),()=>G.delete(e)),K=()=>z>=R*.72,q=5,et=class extends Q{mask=32;test(e){return D.getRenderTarget()!==null||super.test(e)}};function tt(e){let t=[];return e.traverse(e=>{(e.isMesh||e.isLine||e.isPoints)&&e.layers.mask===1&&(t.push([e,e.layers]),e.layers=new et)}),()=>t.splice(0).forEach(([e,t])=>e.layers=t)}function nt(e,t){t.layers.enable(q),e.traverse(e=>e.isLight&&e.layers.enable(q))}function J(e=N?.scene){if(!D||!N||!e)return 0;let{scene:t,camera:n}=N,r=new Set;return e.traverseVisible(e=>{if(e.material&&e.layers.test(n.layers))for(let i of[].concat(e.material)){let a=[i.uuid,e.isInstancedMesh,!!e.instanceColor,e.receiveShadow,Object.keys(e.geometry.attributes)].join();if(r.has(a))continue;r.add(a);let d=e.children;e.children=[],D.compile(e,n,t),e.children=d}}),r.size}var Y={off:!1,get broken(){return!!c?.broken}},te=()=>{let{scene:e,camera:t}=N,n=!Y.off&&!c.broken&&K(),r=n&&m.get(`blur`)&&!T&&N.motion?.();if(r){let n=t.layers.mask;t.layers.disable(q),D.render(e,t),c.smear(r,t),t.layers.set(q),D.autoClear=D.shadowMap.autoUpdate=!1,D.render(e,t),D.autoClear=D.shadowMap.autoUpdate=!0,t.layers.mask=n}else D.render(e,t);n&&m.get(`bloom`)&&c.finish(M)},X=function(e,t=globalThis){let n={view:!1},r=0,i=0,a=()=>Object.values(n).every(Boolean),d=n=>{r=t.requestAnimationFrame(d);let a=n-i;i=n,e(Math.min(.05,Math.max(0,a)/1e3||.016),n/1e3,a)};return{allow(e,s){n[e]=!!s,a()&&!r?(i=t.performance.now(),r=t.requestAnimationFrame(d)):!a()&&r&&(t.cancelAnimationFrame(r),r=0)},get running(){return r!==0}}}((e,t,n)=>{n<120&&!m.pinned&&le(n),G.forEach(e=>e(n)),N.update(e,t),te()}),it=()=>X.running,at=()=>N;function ot(){if(D||k)return D;O=document.createElement(`canvas`),O.className=`gl`;try{D=new s({canvas:O,antialias:!0,alpha:!0,powerPreference:`high-performance`,preserveDrawingBuffer:!1})}catch{return k=!0,null}return function(){let e=0;O.addEventListener(`webglcontextlost`,()=>{X.allow(`card`,!1),e=setTimeout(()=>F?.classList.add(`lost`),4e3)}),O.addEventListener(`webglcontextrestored`,async()=>{clearTimeout(e),m.struggle();try{for(let e of st)await e();N?.relit?.()}catch(e){console.warn(`Light not made again`,e)}F?.classList.remove(`lost`),X.allow(`card`,!0)})}(),c=function(e){let t=new u(new ne().setAttribute(`position`,new j([-1,-1,0,3,-1,0,-1,3,0],3))),n=new re,r=new d,i=new l;t.frustumCulled=!1,n.add(t);let s={bright:C(`bloom bright`,{tex:null,texel:new l,from:10},`uniform sampler2D tex; uniform vec2 texel; uniform float from;
vec3 over( vec2 p ) {
  vec3 c = texture2D( tex, p ).rgb; c *= c; /* close enough to light, for something this blurred */
  float m = max( c.r, max( c.g, c.b ) );
  return c / max( m, 0.001 ) * max( 0.0, m / ( 1.03 - m ) - from );
}
void main() { gl_FragColor = vec4( ( over( at + texel ) + over( at - texel ) + over( at + vec2( texel.x, -texel.y ) ) + over( at + vec2( -texel.x, texel.y ) ) ) * 0.25, 1.0 ); }`),smear:C(`road blur`,{shot:null,span:new l,v:new p,up:new p,side:new p,high:1,wide:6,most:.05},`uniform sampler2D shot; uniform vec2 span; uniform vec3 v, up, side; uniform float high, wide, most;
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
}`),down:C(`bloom down`,{tex:null,texel:new l},`uniform sampler2D tex; uniform vec2 texel;
void main() { gl_FragColor = vec4( ( texture2D( tex, at ).rgb * 4.0 + texture2D( tex, at + texel ).rgb + texture2D( tex, at - texel ).rgb
  + texture2D( tex, at + vec2( texel.x, -texel.y ) ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) ).rgb ) / 8.0, 1.0 ); }`),up:C(`bloom up`,{tex:null,texel:new l},`uniform sampler2D tex; uniform vec2 texel;
void main() {
  vec2 h = texel * 0.5;
  gl_FragColor = vec4( ( texture2D( tex, at + vec2( -h.x * 2.0, 0.0 ) ).rgb + texture2D( tex, at + vec2( h.x * 2.0, 0.0 ) ).rgb
    + texture2D( tex, at + vec2( 0.0, h.y * 2.0 ) ).rgb + texture2D( tex, at + vec2( 0.0, -h.y * 2.0 ) ).rgb
    + 2.0 * ( texture2D( tex, at + h ).rgb + texture2D( tex, at - h ).rgb + texture2D( tex, at + vec2( h.x, -h.y ) ).rgb + texture2D( tex, at + vec2( -h.x, h.y ) ).rgb ) ) / 12.0, 1.0 );
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:201}),lay:C(`bloom lay`,{tex:null,shot:null,texel:new l,gain:.01},`uniform sampler2D tex, shot; uniform vec2 texel; uniform float gain;
void main() {
  vec3 c = ( texture2D( tex, at + texel * 0.5 ).rgb + texture2D( tex, at - texel * 0.5 ).rgb
    + texture2D( tex, at + vec2( texel.x, -texel.y ) * 0.5 ).rgb + texture2D( tex, at + vec2( -texel.x, texel.y ) * 0.5 ).rgb ) * 0.25 * gain;
  /* a dim glow over a dark sky has fewer steps than the screen can show: break them up */
  float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
  vec3 was = texelFetch( shot, ivec2( gl_FragCoord.xy ), 0 ).rgb;
  /* light is added as light; where there is none, the pixel is exactly what it was */
  gl_FragColor = vec4( mix( was, sqrt( was * was + c ) + grain / 255.0, step( 0.00002, c.r + c.g + c.b ) ), 1.0 );
}`,{transparent:!0,blending:5,blendSrc:201,blendDst:200,blendSrcAlpha:200,blendDstAlpha:201})},o=null,m=[],h=!1,g=new Set,_=()=>{o?.dispose(),m.forEach(e=>e.dispose()),o=null,m=[]},v=()=>{if(e.getDrawingBufferSize(i),o&&o.image.width===i.x&&o.image.height===i.y)return;_(),o=new ae(i.x,i.y),o.minFilter=o.magFilter=rt,o.generateMipmaps=!1;let t=e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`);for(let e=0,n=i.x/4,r=i.y/4;e<x;e++,n/=2,r/=2)m.push(new f(Math.max(2,Math.round(n)),Math.max(2,Math.round(r)),{type:t?ie:a,depthBuffer:!1,generateMipmaps:!1}))},y=(i,a,d)=>{let s=a.image;i.uniforms.tex.value=a,i.uniforms.texel.value.set(1/s.width,1/s.height),t.material=i,e.setRenderTarget(d),e.render(n,r)},b=new ee,S=s.smear.uniforms,w=({v:i,up:a,side:d,high:j,wide:l},u)=>{e.copyFramebufferToTexture(o),b.copy(u.matrixWorld).invert();let f=Math.tan(u.fov*Math.PI/360);S.shot.value=o,S.span.value.set(f*u.aspect,f),S.v.value.copy(i).multiplyScalar(-.018).transformDirection(b).multiplyScalar(i.length()*se),S.up.value.copy(a).transformDirection(b),S.side.value.copy(d).transformDirection(b),S.high.value=j,S.wide.value=l,S.most.value=ce,t.material=s.smear,e.render(n,r)},T=({from:t,gain:n})=>{e.copyFramebufferToTexture(o),s.bright.uniforms.from.value=t,s.lay.uniforms.gain.value=n/x,s.lay.uniforms.shot.value=o,y(s.bright,o,m[0]);for(let e=1;e<x;e++)y(s.down,m[e-1].texture,m[e]);for(let e=4;e>0;e--)y(s.up,m[e].texture,m[e-1]);y(s.lay,m[0].texture,null)},Q=(t,n)=>{if(h)return;let r=e.getContext(),i=e.autoClear,a=!g.has(t);if(a)for(;r.getError()&&!r.isContextLost(););try{if(e.autoClear=!1,v(),n(),a){let e=r.isContextLost()?0:r.getError();if(e)throw Error(`WebGL `+e);g.add(t)}}catch(e){h=!0,_(),console.warn(`Effects are off:`,e.message)}finally{e.setRenderTarget(null),e.autoClear=i}};return{get broken(){return h},rest:_,finish(e){let t=oe[e];t&&Q(`bloom`,()=>T(t))},smear:(e,t)=>Q(`blur`,()=>w(e,t))}}(D),D.toneMapping=w?5:4,Z(),D.shadowMap.enabled=!0,D.shadowMap.type=2,R=z=H(),m.onChange(()=>{c.rest(),R=H(),W(R)}),D.setPixelRatio(z),D.setClearColor(0,0),I=new ResizeObserver(E),L=new IntersectionObserver(e=>X.allow(`inWindow`,e[e.length-1].isIntersecting)),document.addEventListener(`visibilitychange`,()=>X.allow(`tab`,!document.hidden)),X.allow(`tab`,!document.hidden),D}var st=[],ct=e=>st.push(e);function Z(e=`none`,t=1.05){M=e,D&&(D.toneMappingExposure=w?v(M,t):t)}function E(){if(!N||!F)return;let e=F.clientWidth,t=F.clientHeight;e&&t&&(D.setSize(e,t,!1),N.camera.aspect=e/t,N.resize&&N.resize(e,t),N.camera.updateProjectionMatrix())}var $=()=>{F&&=(I.unobserve(F),L.unobserve(F),null)};function lt(e,t){return ot()?(N&&N!==e&&N.leave&&N.leave(),$(),P&&P!==e&&(h(P.scene),c.rest()),N=P=e,F=t,t.prepend(O),I.observe(t),E(),Z(),e.enter&&e.enter(),J(),X.allow(`inWindow`,!0),L.observe(t),X.allow(`view`,!0),!0):(t.classList.add(`nogl`),!1)}function ut(){X.allow(`view`,!1),N&&N.leave&&N.leave(),N=null,Z(),$(),O&&O.remove()}var dt=(e=.016,t=0,n)=>{N&&(N.update(e,t),n||te())},en=e=>X.allow(`test`,!e);export{J as C,nt as S,r as _,at as a,lt as b,E as c,ot as d,it as f,en as g,ct as h,K as i,Z as l,de as m,O as n,Y as o,tt as p,A as r,k as s,D as t,ut as u,ue as v,h as w,dt as x,T as y};