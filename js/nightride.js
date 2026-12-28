/* The ride so far: a 3D night ride from the Dehradun hills to Delhi.
   Scroll position is the throttle, the pointer steers, and the stars are the real sky over India tonight. */
import * as T from './vendor/three.module.min.js';
import {STARS,LINES} from './skydata.js';

const END=1500, ROAD=11, LANE=-2.5;                       // metres; India rides on the left
const STOPS=[190,440,700,960,1210];                       // where each year's gantry stands
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const lerp=(a,b,k)=>a+(b-a)*k;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const px=s=>(38*Math.sin(s*.0058)+13*Math.sin(s*.0137))*(1-smooth(1290,1420,s))+ENDX*smooth(1290,1420,s);
const ENDX=38*Math.sin(1290*.0058)+13*Math.sin(1290*.0137);
const py=s=>30*(1-smooth(60,720,s))+2.4*Math.sin(s*.017)*(1-smooth(600,800,s));
const at=(s,o=0,h=0)=>{const d=.5,dx=(px(s+d)-px(s-d)),l=Math.hypot(dx,1);return new T.Vector3(px(s)+o/l,py(s)+h,-s+o*dx/l)};
const yaw=s=>-Math.atan2(px(s+.5)-px(s-.5),1);

function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const glowTex=()=>canvas(64,64,(x)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.7)');g.addColorStop(.45,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});

/* the sky as it is over Delhi: right ascension and declination turned into a direction */
function skyDir(ra,dec,lst){const R=Math.PI/180,LAT=28.6*R,ha=(lst-ra)*R,de=dec*R;
  const alt=Math.asin(Math.sin(de)*Math.sin(LAT)+Math.cos(de)*Math.cos(LAT)*Math.cos(ha));
  const az=Math.atan2(-Math.sin(ha)*Math.cos(de),Math.sin(de)*Math.cos(LAT)-Math.cos(de)*Math.sin(LAT)*Math.cos(ha))-200*R; // the road runs south-southwest
  return [Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt)]}
function siderealNow(){const now=new Date(),ist=new Date(now.getTime()+(330+now.getTimezoneOffset())*6e4),h=ist.getHours()+ist.getMinutes()/60;
  const d=new Date(now.getTime()+((h>=6&&h<19)?(22-h)*36e5:0)),jd=d.getTime()/864e5+2440587.5;return((280.46061837+360.98564736629*(jd-2451545)+77.2)%360+360)%360}

function buildSky(scene,dpr){
  const g=new T.Group(),lst=siderealNow(),p=[],c=[],z=[];
  for(const [ra,dec,m,bv] of STARS){const d=skyDir(ra,dec,lst);if(d[1]<-.02)continue;p.push(d[0]*900,d[1]*900,d[2]*900);
    const k=Math.max(0,Math.min(1,(bv+.2)/1.8));c.push(lerp(.72,1,k),lerp(.82,.76,k),lerp(1,.6,k));z.push(Math.max(2.8,10.6-m*1.6)*dpr)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setAttribute('size',new T.Float32BufferAttribute(z,1));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},dim:{value:1}},
    vertexShader:'attribute float size;attribute vec3 color;varying vec3 c;varying float k;uniform float t;void main(){c=color;k=.8+.2*sin(t*2.+position.x*.7+position.z);k*=smoothstep(0.,90.,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size;}',
    fragmentShader:'varying vec3 c;varying float k;uniform float dim;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(c,(a*a*a*1.2+a*.55)*k*dim);}'});
  g.add(new T.Points(geo,mat));
  const l=[];for(const s of LINES){let q=null;for(const [ra,dec] of s){const d=skyDir(ra,dec,lst),v=d[1]>.05?[d[0]*905,d[1]*905,d[2]*905]:null;if(q&&v)l.push(...q,...v);q=v}}
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(l,3));
  const lm=new T.LineBasicMaterial({color:0xff8fa3,transparent:true,opacity:.17,depthWrite:false,fog:false});g.add(new T.LineSegments(lg,lm));
  const dome=new T.Mesh(new T.SphereGeometry(950,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{city:{value:0}},
    vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 p;uniform float city;void main(){float h=max(p.y,0.);vec3 top=vec3(.012,.01,.03);vec3 mid=mix(vec3(.03,.018,.07),vec3(.085,.026,.075),city);vec3 low=mix(vec3(.11,.036,.13),vec3(.5,.135,.14),city);vec3 c=mix(mix(low,mid,smoothstep(0.,.13,h)),top,smoothstep(.08,.55,h));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'}));
  dome.renderOrder=-2;g.add(dome);g.traverse(o=>o.frustumCulled=false);scene.add(g);return{g,mat,lm,dome}}

const noise=(x,z)=>Math.sin(x*.05+z*.031)*.5+Math.sin(x*.021-z*.047+2)*.7+Math.sin(z*.013+x*.09)*.3;
function ground(s,o){const a=Math.abs(o),hill=1-smooth(380,800,s);
  const up=o<0?1:.42;                                      // mountain side on the left, valley on the right
  return py(s)-.12+hill*(smooth(8,120,a)*62*up*(1+.35*noise(o,s))+smooth(7,16,a)*1.6*noise(o*3,s*2)-(o>0?smooth(9,60,a)*14:0))-smooth(6,9,a)*.15}
function ribbon(cols,step,h,uvS){const n=Math.ceil((END+420)/step),p=[],uv=[],ix=[],w=cols.length;
  for(let i=0;i<=n;i++){const s=i*step-90;cols.forEach((o,j)=>{const v=at(s,o);p.push(v.x,h(s,o),v.z);uv.push(j/(w-1),s/uvS);if(i<n&&j<w-1){const a=i*w+j;ix.push(a,a+1,a+w,a+1,a+w+1,a+w)}})}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g}

function buildWorld(scene,glow){
  const road=canvas(512,1024,(x,w,h)=>{x.fillStyle='#26232c';x.fillRect(0,0,w,h);
    for(let i=0;i<16000;i++){x.fillStyle=`rgba(${rnd()<.5?'0,0,0':'190,180,200'},${rnd()*.16})`;x.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}
    x.fillStyle='rgba(8,7,12,.28)';for(const c of [.17,.36,.64,.83])x.fillRect(w*c-22,0,44,h);
    x.fillStyle='#e9e2e6';x.fillRect(w*.035,0,9,h);x.fillRect(w*.955,0,9,h);x.fillStyle='#ffd9a0';for(let i=0;i<2;i++)x.fillRect(w*.5-5,i*512+60,10,250)});
  road.wrapT=T.RepeatWrapping;
  const r=new T.Mesh(ribbon([-ROAD/2,-ROAD/4,0,ROAD/4,ROAD/2],4,s=>py(s)+.02,24),new T.MeshStandardMaterial({map:road,roughness:.62,metalness:.1}));scene.add(r);
  const cols=[-170,-130,-95,-70,-50,-34,-22,-14,-9,-6,-5.3,5.3,6,9,14,22,34,50,70,95,130,170];
  scene.add(new T.Mesh(ribbon(cols,7,ground,40),new T.MeshStandardMaterial({color:0x1b1727,roughness:1,flatShading:true})));

  const m4=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),V=(a,b,c)=>new T.Vector3(a,b,c);
  /* deodars in the hills */
  const N=900,cone=(r,h,y)=>{const g=new T.ConeGeometry(r,h,7);g.translate(0,y,0);return g};
  const parts=[cone(2.1,3.6,2.6),cone(1.6,3.2,4.6),cone(1.05,2.9,6.5)],leaf=new T.MeshStandardMaterial({color:0x1c3a33,roughness:1,flatShading:true});
  const spots=[];while(spots.length<N){const s=rnd()*860-60,a=8.5+Math.pow(rnd(),1.7)*110,o=rnd()<.56?-a:a;if(rnd()<smooth(430,860,s))continue;const v=at(s,o);spots.push([v.x,ground(s,o)-.3,v.z,(a<16?.6:.8)+rnd()*(a<16?.5:1.1),rnd()*6])}
  for(const g of parts){const im=new T.InstancedMesh(g,leaf,N);spots.forEach(([x,y,z,k,a],i)=>{m4.compose(V(x,y,z),q.setFromAxisAngle(Y,a),V(k,k*1.15,k));im.setMatrixAt(i,m4)});im.frustumCulled=false;scene.add(im)}

  /* city blocks with lit windows */
  const win=(cw,ch)=>canvas(cw*16,ch*16,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);for(let i=0;i<cw;i++)for(let j=0;j<ch;j++){const v=rnd();if(v<.42){x.fillStyle=v<.05?'#ff8fa3':v<.1?'#bcd2ff':v<.28?'#ffcf8a':'#7a5638';x.globalAlpha=.45+rnd()*.55;x.fillRect(i*16+4,j*16+4,8,9)}}x.globalAlpha=1});
  for(const [w,h,d,n,cw,ch] of [[16,20,14,70,6,8],[18,40,16,60,7,15],[15,72,15,26,6,26]]){
    const g=new T.BoxGeometry(w,h,d);g.translate(0,h/2,0);const e=win(cw,ch),side=new T.MeshStandardMaterial({color:0x17121f,roughness:.9,emissive:0xffffff,emissiveMap:e,emissiveIntensity:1.15}),top=new T.MeshStandardMaterial({color:0x120e19});
    const im=new T.InstancedMesh(g,[side,side,top,top,side,side],n);
    for(let i=0;i<n;i++){const s=790+rnd()*(h>60?760:830),o=(rnd()<.5?-1:1)*((h>60?62:27)+rnd()*(h>60?100:120)),v=at(s,o);const far=s>1330&&Math.abs(o)<70?1.7:1;const p=at(s,o*far),k=.75+rnd()*.5;m4.compose(V(p.x,py(s)-1,p.z),q.setFromAxisAngle(Y,yaw(s)),V(k,.75+rnd()*.5,k));im.setMatrixAt(i,m4)}
    im.frustumCulled=false;scene.add(im)}

  /* street lamps, their glow and the pool of light each one throws on the road */
  const L=[];for(let s=470;s<END-10;s+=34)L.push([s,(L.length%2?1:-1)]);
  const pole=new T.CylinderGeometry(.07,.11,8,6);pole.translate(0,4,0);const arm=new T.BoxGeometry(2.6,.09,.12);arm.translate(1.2,8,0);
  const pm=new T.MeshStandardMaterial({color:0x4a4152,metalness:.6,roughness:.5}),ip=new T.InstancedMesh(pole,pm,L.length),ia=new T.InstancedMesh(arm,pm,L.length);
  const pool=new T.PlaneGeometry(15,19);pool.rotateX(-Math.PI/2);const po=new T.InstancedMesh(pool,new T.MeshBasicMaterial({map:glow,color:0xff9a55,transparent:true,opacity:.34,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),L.length);
  const lp=[];L.forEach(([s,d],i)=>{const v=at(s,d*6.6),y=yaw(s);m4.compose(v,q.setFromAxisAngle(Y,y+(d>0?Math.PI:0)),V(1,1,1));ip.setMatrixAt(i,m4);ia.setMatrixAt(i,m4);const h=at(s,d*4.2,7.9);lp.push(h.x,h.y,h.z);const f=at(s,d*3.2,.07);m4.compose(f,q.setFromAxisAngle(Y,y),V(1,1,1));po.setMatrixAt(i,m4)});
  for(const o of [ip,ia,po]){o.frustumCulled=false;scene.add(o)}
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lp,3));
  const pts=new T.Points(lg,new T.PointsMaterial({map:glow,color:0xffb877,size:5.2,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));pts.frustumCulled=false;scene.add(pts);

  /* reflective kilometre posts through the hills */
  const post=new T.InstancedMesh(new T.BoxGeometry(.16,.9,.1),new T.MeshStandardMaterial({color:0xffffff,emissive:0xff5a6e,emissiveIntensity:.55}),120);
  for(let i=0;i<120;i++){const s=(i>>1)*8.5-20,o=(i%2?1:-1)*6.1,v=at(s,o,.4);m4.compose(v,q.setFromAxisAngle(Y,yaw(s)),V(1,1,1));post.setMatrixAt(i,m4)}post.frustumCulled=false;scene.add(post);
  return L.map(l=>l[0])}

function buildGantries(scene,labels){
  const steel=new T.MeshStandardMaterial({color:0x6b6076,metalness:.7,roughness:.45});
  STOPS.forEach((s,i)=>{const g=new T.Group(),[yr,a,b]=labels[i];
    const tex=canvas(1024,512,(x,w,h)=>{x.fillStyle='#8e1620';x.beginPath();x.roundRect(0,0,w,h,44);x.fill();x.strokeStyle='#fff';x.lineWidth=12;x.beginPath();x.roundRect(20,20,w-40,h-40,30);x.stroke();
      x.fillStyle='#fff';x.textAlign='center';x.font='900 270px Archivo,"Arial Black",Arial,sans-serif';x.fillText(yr,w/2,262);
      x.font='800 76px Archivo,Arial,sans-serif';x.fillText(a,w/2,362,w-110);x.fillStyle='#ffc2cc';x.font='600 50px Inter,Arial,sans-serif';x.fillText(b,w/2,440,w-110)});
    const board=new T.Mesh(new T.PlaneGeometry(11,5.5),new T.MeshStandardMaterial({map:tex,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.62,roughness:.5,transparent:true}));board.position.set(0,8.6,.2);g.add(board);
    const back=new T.Mesh(new T.BoxGeometry(10.8,5.3,.14),steel);back.position.set(0,8.6,.08);g.add(back);
    for(const x of [-7.4,7.4]){const p=new T.Mesh(new T.CylinderGeometry(.2,.26,12,10),steel);p.position.set(x,5.6,-.2);g.add(p)}
    for(const y of [6.7,10.4]){const b2=new T.Mesh(new T.BoxGeometry(15,.22,.22),steel);b2.position.set(0,y,-.2);g.add(b2)}
    g.position.copy(at(s));g.rotation.y=yaw(s);scene.add(g)})}

function buildGate(scene,glow){
  const g=new T.Group(),st=new T.MeshStandardMaterial({color:0xd9a679,roughness:.9,emissive:0x7a3518,emissiveIntensity:.5}),dk=new T.MeshStandardMaterial({color:0xb98358,roughness:.9,emissive:0x5a2410,emissiveIntensity:.45});
  const box=(w,h,d,x,y,z,m=st)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,d),m);b.position.set(x,y,z);g.add(b);return b};
  const sh=new T.Shape();sh.moveTo(-14,0);sh.lineTo(-14,31);sh.lineTo(14,31);sh.lineTo(14,0);sh.lineTo(5.2,0);sh.lineTo(5.2,18);sh.absarc(0,18,5.2,0,Math.PI,false);sh.lineTo(-5.2,0);
  const m=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:9,bevelEnabled:false,curveSegments:24}),st);m.position.z=-4.5;g.add(m);
  box(30,1.1,10.8,0,31.4,0,dk);box(28.6,2.6,9.6,0,33.2,0);box(30,.9,10.8,0,35,0,dk);box(21,2.4,8,0,36.6,0);box(13,2,6.4,0,38.7,0,dk);
  const bowl=new T.Mesh(new T.CylinderGeometry(3.4,2.2,1.6,24),st);bowl.position.y=40.4;g.add(bowl);
  for(const s of [-1,1]){box(9.6,1,10.2,s*9.6,.5,0,dk);box(9.3,.7,10,s*9.6,18,0,dk);box(5,7,.5,s*9.6,24,4.6,dk);box(5.4,11,.4,s*9.6,8.4,4.6,dk)}
  for(const [r,w] of [[5.75,.9]]){const a=new T.Mesh(new T.TorusGeometry(r,w/2,8,28,Math.PI),dk);a.position.set(0,18,4.6);g.add(a)}
  const wash=(x,y,z,k,c)=>{const s=new T.Sprite(new T.SpriteMaterial({map:glow,color:c,transparent:true,opacity:.42,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,y,z);s.scale.set(k,k,1);g.add(s)};
  wash(-9,4,8,20,0xff9a55);wash(9,4,8,20,0xff9a55);wash(0,14,-7,42,0xff6a4a);
  const l=new T.PointLight(0xffa866,900,70,1.7);l.position.set(0,5,17);g.add(l);
  const v=at(END+62);g.position.set(v.x,v.y-.2,v.z);g.rotation.y=yaw(END+50);scene.add(g)}

/* limbs and tubes */
const limb=(a,b,r1,r2,m)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),l=d.length(),g=new T.CylinderGeometry(r2,r1,l,14,1);const o=new T.Mesh(g,m);o.position.copy(A).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o};
const ball=(p,r,m,sx=1,sy=1,sz=1)=>{const o=new T.Mesh(new T.SphereGeometry(r,24,18),m);o.position.set(...p);o.scale.set(sx,sy,sz);return o};
const tube=(pts,r,m)=>new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),28,r,10),m);
function buildBike(glow){
  const bike=new T.Group(),M=(c,r,m,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
  const rub=M(0x0c0b0f,.9,0),chrome=M(0xe6e0ea,.18,1),steel=M(0xa9a3b0,.32,.9),black=M(0x131118,.38,.45),satin=M(0x1d1a22,.6,.3),red=new T.MeshPhysicalMaterial({color:0x9c0c18,roughness:.24,metalness:.62,clearcoat:1,clearcoatRoughness:.06}),leather=M(0x8a5220,.45,.06),dark=M(0x14131b,.85,0),seat=M(0x17141a,.62,.04),shoe=M(0xe9e4ea,.6,0);
  const add=(...o)=>o.forEach(x=>bike.add(x)),X=[-1,1];
  /* a skin stretched over cross-sections: [z, centre y, half width, height above, height below] */
  const loft=(sec,m,{a0=0,a1=6.283,n=28,grow=1,pow=.82,rib=0}={})=>{const p=[],ix=[],K=40,g=v=>{const f=v*(sec.length-1),i=Math.min(sec.length-2,Math.floor(f)),u=f-i,c=k=>sec[Math.max(0,Math.min(sec.length-1,k))];
      return sec[0].map((_,q)=>{const a=c(i-1)[q],b=c(i)[q],d=c(i+1)[q],e=c(i+2)[q];return b+.5*u*(d-a+u*(2*a-5*b+4*d-e+u*(3*(b-d)+e-a)))})};
    for(let i=0;i<=K;i++){const [z,y,w,h,l]=g(i/K);for(let j=0;j<=n;j++){const a=lerp(a0,a1,j/n),s=Math.sin(a),c=Math.cos(a),e=v=>Math.sign(v)*Math.pow(Math.abs(v),pow),r=c>0?1+rib*Math.cos(i/K*6.283*9):1;p.push(e(s)*w*grow,y+e(c)*(c>0?h:l)*grow*r,z);if(i<K&&j<n){const q=i*(n+1)+j;ix.push(q,q+1,q+n+1,q+1,q+n+2,q+n+1)}}}
    const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setIndex(ix);o.computeVertexNormals();const mm=m.clone();mm.side=T.DoubleSide;return new T.Mesh(o,mm)};
  const wheels=[],ring=(r,w,m,k=1)=>{const o=new T.Mesh(new T.TorusGeometry(r,w,12,44),m);o.scale.z=k;return o};
  // 17 inch rear and 19 inch front alloys with split Y spokes, brake discs on the right
  for(const [z,R,w] of [[.72,.325,.074],[-.74,.338,.052]]){const g=new T.Group(),rim=R-w*1.55;g.add(ring(R-w,w,rub),ring(rim,.017,satin,w*42),ring(rim-.012,.006,steel,2.5));
    for(let i=0;i<5;i++){const a=i/5*6.283,P=(r,d)=>[Math.cos(a+d)*r,Math.sin(a+d)*r,0];for(const s of X){g.add(limb(P(.04,s*.4),P(rim*.55,s*.1),.016,.013,black),limb(P(rim*.55,s*.1),P(rim,s*.27),.013,.013,black))}}
    const cyl=(r,h,m,x)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,28),m);o.rotation.x=Math.PI/2;o.position.z=x;g.add(o)};cyl(.055,.15,satin,0);{const r=z>0?.12:.15,o=new T.Mesh(new T.RingGeometry(r*.66,r,36),steel.clone());o.material.side=T.DoubleSide;o.position.z=.076;g.add(o);for(let i=0;i<5;i++){const a=i/5*6.283;g.add(limb([Math.cos(a)*.045,Math.sin(a)*.045,.072],[Math.cos(a)*r*.7,Math.sin(a)*r*.7,.076],.007,.007,black))}}
    const wrap=new T.Group();wrap.rotation.y=Math.PI/2;wrap.add(g);wrap.position.set(0,R,z);bike.add(wrap);wheels.push(g)}
  const fen=(y,z,r,w,a0,a1,m)=>{const p=[],ix=[],n=22;for(let i=0;i<=n;i++){const a=lerp(a0,a1,i/n);for(let j=0;j<=6;j++){const u=(j/6-.5)*2,rr=r-.045*u*u;p.push(u*w,y+Math.sin(a)*rr,z+Math.cos(a)*rr);if(i<n&&j<6){const q=i*7+j;ix.push(q,q+7,q+1,q+1,q+7,q+8)}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const mm=m.clone();mm.side=T.DoubleSide;return new T.Mesh(g,mm)};
  add(fen(.325,.72,.375,.09,.62,2.2,satin),fen(.338,-.74,.368,.066,1.0,2.15,steel));
  // cradle frame, swingarm, sump guard
  for(const x of X)add(limb([x*.1,.8,-.42],[x*.12,.3,-.3],.02,.02,black),limb([x*.12,.3,-.3],[x*.13,.28,.2],.02,.02,black),limb([x*.13,.28,.2],[x*.12,.78,.3],.02,.02,black),limb([x*.12,.78,.3],[x*.11,.84,.8],.016,.016,black),limb([x*.13,.36,.2],[x*.12,.325,.72],.027,.022,black));
  const guard=new T.Mesh(new T.BoxGeometry(.24,.015,.3),steel);guard.position.set(0,.25,-.16);add(guard);const g2=guard.clone();g2.scale.z=.6;g2.position.set(0,.31,-.36);g2.rotation.x=.95;add(g2);
  // 350 single: black cases, round polished covers, tall finned barrel
  const cas=new T.Mesh(new T.BoxGeometry(.3,.25,.47),black);cas.position.set(0,.4,-.01);add(cas);const cs=(r,h,m,x,y,z)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,30),m);o.rotation.z=Math.PI/2;o.position.set(x,y,z);add(o)};
  for(const x of X){cs(.14,.05,black,x*.165,.4,-.08);cs(.085,.024,steel,x*.195,.4,-.08);cs(.03,.03,black,x*.2,.4,-.08);cs(.105,.05,black,x*.16,.42,.13)}
  for(let k=0;k<10;k++){const o=new T.Mesh(new T.BoxGeometry(.265,.01,.3),steel);o.position.set(0,.54+k*.0215,-.14);add(o)}const core=new T.Mesh(new T.BoxGeometry(.21,.25,.24),black);core.position.set(0,.64,-.14);add(core);
  // upswept exhaust on the right
  add(tube([[.07,.62,-.27],[.12,.5,-.42],[.15,.3,-.33],[.18,.27,-.05],[.2,.31,.22]],.023,steel),limb([.2,.31,.22],[.225,.36,.42],.026,.045,steel),limb([.225,.36,.42],[.245,.5,.93],.05,.054,satin),limb([.243,.487,.88],[.2465,.51,.965],.056,.05,steel));
  const tip=new T.Mesh(new T.CylinderGeometry(.03,.03,.01,18),rub);tip.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.04,.27,.96).normalize());tip.position.set(.247,.5125,.972);add(tip);
  // Rebel Red tank with a broad black centre stripe
  const TK=[[-.5,.87,.05,.05,.05],[-.47,.88,.115,.1,.08],[-.36,.89,.165,.145,.105],[-.2,.885,.178,.155,.11],[-.04,.875,.16,.13,.1],[.08,.865,.12,.085,.08],[.15,.86,.09,.045,.05]];
  add(loft(TK,red),loft(TK,black,{a0:-.3,a1:.3,n:10,grow:1.006}));const cap=new T.Mesh(new T.CylinderGeometry(.042,.046,.02,22),steel);cap.position.set(0,1.045,-.26);cap.rotation.x=-.08;add(cap);
  // one-piece tuck-and-roll seat and the stubby tail
  add(loft([[.08,.865,.09,.045,.05],[.16,.872,.135,.05,.06],[.34,.875,.15,.055,.06],[.52,.888,.14,.065,.055],[.7,.905,.12,.06,.05],[.83,.915,.09,.045,.04],[.87,.915,.03,.02,.02]],seat,{rib:.07}));
  add(loft([[.55,.83,.1,.04,.05],[.75,.84,.095,.035,.045],[.9,.845,.075,.025,.03]],satin));
  for(const x of X){add(tube([[x*.13,.85,.42],[x*.165,.875,.56],[x*.16,.89,.76],[x*.1,.885,.9]],.011,steel));const sp=loft([[.0,.68,.03,.05,.05],[.12,.68,.04,.12,.1],[.3,.71,.03,.09,.08],[.36,.72,.01,.03,.03]],black);sp.position.x=x*.115;add(sp);
    add(limb([x*.145,.36,.68],[x*.13,.8,.5],.017,.017,steel));for(let k=0;k<9;k++){const c=ring(.027,.0075,black);const u=.28+k*.066;c.position.set(x*lerp(.145,.13,u),lerp(.36,.8,u),lerp(.68,.5,u));c.rotation.x=Math.PI/2-.38;add(c)}}
  // saddle stay on the left, as fitted on the real one
  add(tube([[-.2,.74,.42],[-.23,.76,.7],[-.24,.7,.98],[-.24,.5,1.0],[-.23,.42,.74],[-.2,.5,.44],[-.2,.74,.42]],.011,black),limb([-.24,.66,.45],[-.255,.63,.98],.009,.009,black),limb([-.24,.57,.45],[-.255,.55,.99],.009,.009,black));
  // slim LED tail lamp tucked under the seat, round indicators, hanging number plate
  const tailM=new T.MeshStandardMaterial({color:0xff2038,emissive:0xff1030,emissiveIntensity:3}),pill=(w,r,m,x,y,z)=>{const o=new T.Mesh(new T.CapsuleGeometry(r,w,6,14),m);o.rotation.z=Math.PI/2;o.scale.z=.7;o.position.set(x,y,z);add(o)};
  pill(.115,.034,black,0,.815,.925);pill(.115,.022,tailM,0,.815,.943);
  const am=new T.MeshStandardMaterial({color:0xff9a2a,emissive:0xff7a10,emissiveIntensity:.8});for(const x of X)add(ball([x*.165,.755,.95],.027,am,1,1,.6),ball([x*.165,.755,.94],.031,black,1,1,.6),limb([0,.76,.9],[x*.15,.755,.94],.009,.009,black));
  add(limb([0,.8,.88],[0,.5,1.03],.022,.03,satin));
  const plate=new T.Mesh(new T.BoxGeometry(.2,.1,.01),[black,black,black,black,new T.MeshStandardMaterial({map:canvas(256,128,(x)=>{x.fillStyle='#f3eef2';x.fillRect(0,0,256,128);x.strokeStyle='#222';x.lineWidth=6;x.strokeRect(6,6,244,116);x.fillStyle='#17131c';x.font='900 84px Archivo,Arial';x.textAlign='center';x.fillText('TD 98',128,94,226)}),roughness:.6}),black]);plate.position.set(0,.585,1.035);plate.rotation.x=-.2;add(plate);
  const tg=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff2a44,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false}));tg.position.set(0,.815,1);tg.scale.set(.75,.4,1);add(tg);
  // front end: gaitered forks, wide black bar, round LED lamp with its halo
  const front=new T.Group();for(const x of X){front.add(limb([x*.1,.34,-.74],[x*.1,.62,-.64],.027,.026,steel),limb([x*.1,.8,-.575],[x*.1,1.04,-.49],.02,.02,steel),limb([x*.33,1.14,-.3],[x*.4,1.32,-.28],.007,.007,black),ball([x*.42,1.36,-.28],.06,black,1.1,1,.3),ball([x*.42,1.36,-.272],.052,chrome,1.1,1,.25),limb([x*.42,1.12,-.2],[x*.34,1.135,-.3],.025,.025,rub));
    for(let k=0;k<8;k++){const c=ring(.026,.011,rub);const u=k/8;c.position.set(x*.1,lerp(.63,.81,u),lerp(-.636,-.575,u));c.rotation.x=Math.PI/2+.34;front.add(c)}}
  front.add(tube([[-.42,1.12,-.2],[-.3,1.14,-.34],[-.1,1.06,-.47],[.1,1.06,-.47],[.3,1.14,-.34],[.42,1.12,-.2]],.014,black),ball([0,.95,-.6],.105,black,1,1,.8));
  const halo=ring(.088,.009,new T.MeshBasicMaterial({color:0xffffff}));halo.position.set(0,.95,-.69);front.add(halo);const lens=new T.Mesh(new T.CircleGeometry(.08,24),new T.MeshBasicMaterial({color:0xfff1d6}));lens.position.set(0,.95,-.692);lens.rotation.y=Math.PI;front.add(lens);
  const clock=new T.Mesh(new T.CylinderGeometry(.05,.05,.035,24),black);clock.position.set(0,1.1,-.52);clock.rotation.x=.6;front.add(clock);const dial=new T.Mesh(new T.CircleGeometry(.042,24),new T.MeshBasicMaterial({color:0x3a5f8a}));dial.position.set(0,1.116,-.509);dial.rotation.x=-.97;front.add(dial);
  bike.add(front);

  /* rider: tan leather jacket, black jeans, black helmet with a red and white grin */
  const rider=new T.Group();
  const prof=[[.02,-.02],[.17,0],[.182,.08],[.176,.2],[.2,.36],[.215,.46],[.19,.54],[.1,.6],[.02,.62]].map(p=>new T.Vector2(...p));
  const torso=new T.Mesh(new T.LatheGeometry(prof,28),leather);torso.scale.z=.68;torso.position.set(0,.9,.26);torso.rotation.x=-.17;rider.add(torso);
  const hem=new T.Mesh(new T.TorusGeometry(.176,.018,8,28),M(0x55300f,.6,.05));hem.scale.y=.7;hem.rotation.x=Math.PI/2-.17;hem.position.set(0,.93,.25);rider.add(hem);
  const seam=M(0x3f220c,.7,0);rider.add(tube([[-.19,1.35,.3],[0,1.33,.325],[.19,1.35,.3]],.0045,seam),tube([[0,.95,.375],[0,1.15,.35],[0,1.33,.325]],.004,seam));
  for(const x of [-1,1]){rider.add(ball([x*.215,1.38,.17],.088,leather),limb([x*.225,1.38,.17],[x*.36,1.16,-.0],.08,.062,leather),ball([x*.36,1.16,0],.063,leather),limb([x*.36,1.16,0],[x*.39,1.16,-.22],.06,.044,leather),ball([x*.392,1.15,-.24],.05,dark),
      ball([x*.1,.93,.3],.125,dark),limb([x*.11,.92,.27],[x*.255,.78,-.16],.112,.078,dark),ball([x*.255,.78,-.16],.08,dark),limb([x*.255,.78,-.16],[x*.235,.42,.06],.074,.05,dark),ball([x*.24,.36,.02],.062,shoe,.8,.62,1.7))}
  rider.add(limb([0,1.44,.16],[0,1.56,.14],.06,.06,dark));
  const ht=canvas(1024,512,(x,w,h)=>{x.fillStyle='#0d0c10';x.fillRect(0,0,w,h);const band=(y,dir,hh)=>{x.fillStyle='#c5141f';x.fillRect(0,y-(dir>0?16:hh),w,hh+16);x.fillStyle='#f6f1ee';for(let i=0;i<32;i++){const cx=i*32+16,l=hh*(.62+.3*Math.sin(i*2.1));x.beginPath();x.moveTo(cx-13,y);x.quadraticCurveTo(cx-10,y+dir*l*.8,cx,y+dir*l);x.quadraticCurveTo(cx+10,y+dir*l*.8,cx+13,y);x.fill()}};band(150,1,54);band(388,-1,84)});
  const hel=ball([0,1.68,.12],.158,new T.MeshStandardMaterial({map:ht,roughness:.18,metalness:.15}),.94,1.04,1.1);const head=new T.Group();head.position.set(0,0,0);head.add(hel);
  const vis=new T.Mesh(new T.SphereGeometry(.161,24,12,Math.PI*1.17,Math.PI*.66,1.25,.72),new T.MeshStandardMaterial({color:0x050508,roughness:.06,metalness:.9}));vis.position.copy(hel.position);vis.scale.copy(hel.scale);head.add(vis);
  rider.add(head);bike.add(rider);
  return{bike,front,wheels,tailM,tg,rider,head}}

function buildTraffic(scene,glow){
  const cars=[];const body=new T.MeshStandardMaterial({color:0x2a2434,roughness:.35,metalness:.6}),cab=new T.MeshStandardMaterial({color:0x08070c,roughness:.15,metalness:.8});
  for(let i=0;i<9;i++){const g=new T.Group(),b=new T.Mesh(new T.BoxGeometry(1.75,.62,4),body);b.position.y=.66;const c=new T.Mesh(new T.BoxGeometry(1.5,.55,2),cab);c.position.set(0,1.2,-.1);g.add(b,c);
    for(const x of [-.62,.62]){const s=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xfff0d2,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,.72,2.1);s.scale.set(1.9,1.9,1);g.add(s);const r=s.clone();r.material=s.material.clone();r.material.color.set(0xff2a3a);r.position.z=-2.1;r.scale.set(.9,.9,1);g.add(r)}
    scene.add(g);cars.push({g,s:i*170+rnd()*70,v:13+rnd()*7})}
  return cars}

export function start({canvas:cv,labels,onProgress}){
  const phone=Math.min(innerWidth,innerHeight)<600;
  const gl=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  let pr=Math.min(devicePixelRatio||1,phone?1.6:1.75);gl.setPixelRatio(pr);gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.15;
  const scene=new T.Scene();scene.fog=new T.FogExp2(0x1a0a1e,.0052);
  const cam=new T.PerspectiveCamera(58,1,.1,1200),glow=glowTex();
  // a tiny studio for reflections on the tank and helmet
  {const e=new T.Scene();e.background=new T.Color(0x0a0710);const p=(x,y,z,w,h,c,k)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};p(0,6,3,7,1.4,0xffd0a0,7);p(-6,2,2,1.2,6,0xff8fa3,4);p(6,2,1,1.2,6,0x8a7bff,3);p(0,1,8,6,1,0xffffff,1.4);const g=new T.PMREMGenerator(gl);scene.environment=g.fromScene(e,.03).texture;scene.environmentIntensity=.75;g.dispose()}
  const sky=buildSky(scene,pr),lamps=buildWorld(scene,glow);buildGantries(scene,labels);buildGate(scene,glow);const cars=buildTraffic(scene,glow);
  const B=buildBike(glow),rig=new T.Group();rig.add(B.bike);scene.add(rig);
  scene.add(new T.HemisphereLight(0x8d7cc8,0x24121f,.85));const moon=new T.DirectionalLight(0xaab4ff,.85);moon.position.set(-40,60,40);scene.add(moon);
  const spot=new T.SpotLight(0xffe3b8,900,95,.5,.75,1.5);const aim=new T.Object3D();scene.add(spot,aim);spot.target=aim;
  const lamp=new T.PointLight(0xffa866,0,16,1.6);scene.add(lamp);
  const beam=new T.Mesh(new T.PlaneGeometry(8.5,30),new T.MeshBasicMaterial({map:glow,color:0xffd9a0,transparent:true,opacity:.4,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));beam.rotation.x=-Math.PI/2;const beamG=new T.Group();beamG.add(beam);scene.add(beamG);

  let target=0,s=0,v=0,steer=0,want=0,lean=0,W=0,H=0,t=0,last=0,raf=0,on=false,slow=0,frames=0;
  const eye=new T.Vector3(),look=new T.Vector3();
  function size(){W=cv.clientWidth;H=cv.clientHeight;if(!W||!H)return;gl.setPixelRatio(pr);gl.setSize(W,H,false);cam.aspect=W/H;cam.fov=W<H?66:54;cam.updateProjectionMatrix()}
  const ro=new ResizeObserver(size);ro.observe(cv);size();
  function place(dt){
    const S0=8+target*(END-8),old=s;s+=(S0-s)*(1-Math.exp(-dt*5.5));if(Math.abs(S0-s)<.002)s=S0;v=lerp(v,(s-old)/Math.max(dt,.001),.2);
    steer+=(want-steer)*(1-Math.exp(-dt*3));const o=LANE+steer*2.1,p=at(s,o),y=yaw(s),curve=(yaw(s+7)-yaw(s-3));
    const k=Math.min(1,Math.abs(v)/28);lean=lerp(lean,-(curve*3.2)*(.35+.65*k)*-1-(want-steer)*.32,1-Math.exp(-dt*6));
    rig.position.copy(p);rig.position.y+=.02+Math.sin(t*31)*.0035*k;rig.rotation.set(Math.atan2(py(s+1)-py(s-1),2),y,Math.max(-.5,Math.min(.5,lean)),'YXZ');
    B.wheels.forEach(w=>w.rotation.z+=v*dt/.36);B.front.rotation.y=(want-steer)*-.06;B.head.rotation.z=-lean*.35;B.rider.rotation.z=lean*.08;
    const brake=target>.985||v<-1;B.tailM.emissiveIntensity=lerp(B.tailM.emissiveIntensity,brake?7:2.6,.15);B.tg.scale.set(brake?1.3:.8,brake?.8:.42,1);
    const f=at(s+1,o,.96);spot.position.copy(f);aim.position.copy(at(s+26,o*.8,-.3));beamG.position.copy(at(s+15.5,o,.09));beamG.rotation.set(Math.atan2(py(s+20)-py(s+10),10),yaw(s+12),0,'YXZ');
    let n=0,bd=1e9;for(const l of lamps){const d=Math.abs(l-s);if(d<bd){bd=d;n=l}}lamp.position.copy(at(n,-2,6.4));lamp.intensity=bd<30?150:0;
    const fin=smooth(.955,1,target);if(fin>0){lamp.position.lerp(at(s-1.2,o+3.2,2.6),fin);lamp.intensity=lerp(lamp.intensity,26,fin)}
    // camera: starts on the stars, drops in behind the bike, swings wide at the gate
    const intro=1-smooth(0,.055,target),end=smooth(.955,1,target),tall=W<H?1:0;
    const back=lerp(4.9+k*.9+tall*.9,5.2+tall*2.6,end),hgt=lerp(2.05+tall*.35,1.25,end),side=lerp(-steer*.5+.55,3.3-tall*1.2,end);
    eye.copy(at(s-back,o+side,hgt+intro*2.4));const gy=py(s-back)+.6;if(eye.y<gy)eye.y=gy;
    look.copy(at(s+12,lerp(o*.55+side*.2,o-side*.38,end),1.75+tall*.65));look.y+=intro*(tall?9:6.2)+end*(tall?4.8:3.7);look.x+=Math.sin(t*.7)*.03;
    cam.position.copy(eye);cam.up.set(Math.sin(lean*.14),1,0);cam.lookAt(look);
    sky.g.position.copy(cam.position);sky.mat.uniforms.t.value=t;const city=smooth(.42,.8,target);sky.dome.material.uniforms.city.value=city;sky.mat.uniforms.dim.value=lerp(1,.72,city);sky.lm.opacity=lerp(.26,.1,city);
    scene.fog.color.setRGB(lerp(.045,.16,city),lerp(.018,.05,city),lerp(.06,.07,city));
    for(const c of cars){c.s-=c.v*dt;if(c.s<s-60||c.s>s+430)c.s=s+170+Math.random()*250;c.g.visible=c.s<END-30&&c.s>-60;const q=at(c.s,2.7);c.g.position.copy(q);c.g.rotation.set(0,yaw(c.s),0)}
    onProgress&&onProgress(s,v)}
  function loop(now){raf=0;if(!on)return;const dt=Math.min(.05,(now-last)/1000||.016);last=now;t+=dt;place(dt);gl.render(scene,cam);
    // drop resolution on slower phones instead of dropping frames
    if(++frames>40){slow=dt>.03?slow+1:Math.max(0,slow-1);if(slow>25&&pr>.8){pr=Math.max(.8,pr*.8);slow=0;frames=0;size()}}
    raf=requestAnimationFrame(loop)}
  return{set(p){target=Math.max(0,Math.min(1,p))},steer(x){want=Math.max(-1,Math.min(1,x))},run(b){on=b;if(b&&!raf){last=performance.now();raf=requestAnimationFrame(loop)}},
    jump(p,dt=.016){target=p;s=8+p*(END-8);for(let i=0;i<30;i++){t+=dt;place(dt)}gl.render(scene,cam)}}}
export const stopAt=STOPS.map(s=>(s-8)/(END-8));
