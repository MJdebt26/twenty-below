// Shared uniforms and GLSL. Every surface in the game is lit by the same few functions,
// so headlights, street lamps, fog and snow all agree with each other.
{
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const NL = 8;
const U = {
  uT: { value: 0 }, uPass: { value: 0 },            // uPass 0 main, 1 mirror (fog inline), 2 shadow
  uHP: v3(), uHF: v3(0, 0, -1), uHR: v3(1, 0, 0), uHU: v3(0, 1, 0), uBeam: { value: 0 }, uHI: { value: 0 },
  uHM: { value: new THREE.Matrix4() }, uHS: { value: null },
  uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, uLC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
  uOP: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uOF: { value: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)] },
  uTP: v3(), uTF: v3(0, 0, 1), uTC: v3(), uAmb: v3(.02, .03, .05), uAur: v3(), uFog: { value: .01 }, uFogC: v3(.01, .014, .02),
  uNz: { value: null }, uStorm: { value: .5 }, uWind: { value: new THREE.Vector2(2, 1) }, uEye: v3(),
};
const COMMON = /* glsl */`
precision highp float;
#ifndef LITE
#define LITE 0
#endif
#define NL ${NL}
#if LITE==0
#define LN 8
#define VOL 22
#elif LITE==1
#define LN 6
#define VOL 14
#elif LITE==2
#define LN 4
#define VOL 9
#else
#define LN 4
#define VOL 6
#endif
uniform float uT,uPass,uBeam,uHI,uFog,uStorm; uniform vec3 uHP,uHF,uHR,uHU,uTP,uTF,uTC,uAmb,uAur,uFogC,uEye; uniform mat4 uHM;
uniform sampler2D uHS,uNz; uniform vec4 uLP[NL]; uniform vec3 uLC[NL]; uniform vec4 uOP[2]; uniform vec3 uOF[2]; uniform vec2 uWind;
const vec3 HCOL=vec3(1.,.965,.90);
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h13(vec3 q){q=fract(q*.1031);q+=dot(q,q.zyx+31.32);return fract((q.x+q.y)*q.z);}
float beamI(vec2 a){
  float cut=.002+clamp(a.x*.22,0.,.030), c=smoothstep(cut+.016,cut-.014,a.y);
  float hot=exp(-(a.x-.03)*(a.x-.03)/.05-(a.y+.034)*(a.y+.034)/.0016);
  float wide=exp(-a.x*a.x/.62-(a.y+.062)*(a.y+.062)/.0075);
  float foot=exp(-a.x*a.x/1.1)*smoothstep(-.75,-.08,a.y)*.060;
  float low=(hot*1.15+wide*.34+foot)*c+.020*exp(-a.x*a.x/.45-a.y*a.y/.10);
  float hi=.62*exp(-a.x*a.x/.05-a.y*a.y/.016)+.20*exp(-a.x*a.x/.40-a.y*a.y/.09);
  return low+hi*uBeam;}
float headI(vec3 P){vec3 r=P-uHP;float z=dot(r,uHF);if(z<.25)return 0.;
  return beamI(vec2(dot(r,uHR),dot(r,uHU))/z)*uHI*1.08/(dot(r,r)+430.);}
float shadowAt(vec3 P,float bias){vec4 c=uHM*vec4(P,1.);if(c.w<.3)return 1.;vec3 q=c.xyz/c.w*.5+.5;
  if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.))))return 1.;return step(q.z-bias/(c.w*c.w),texture2D(uHS,q.xy).r);}
float shadowPCF(vec3 P){float a=ign(gl_FragCoord.xy)*6.283;vec4 c=uHM*vec4(P,1.);if(c.w<.3)return 1.;vec3 q=c.xyz/c.w*.5+.5;
  if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.))))return 1.;float s=0.,z=q.z-.02/(c.w*c.w);
#if LITE>1
  return step(z,texture2D(uHS,q.xy+vec2(cos(a),sin(a)*2.)*.0008).r);
#endif
  for(int i=0;i<4;i++){float t=a+float(i)*1.5708;s+=step(z,texture2D(uHS,q.xy+vec2(cos(t),sin(t)*2.)*(.0006+.0005*float(i))).r);}return s*.25;}
// oncoming headlights: a forward lobe with a soft top
vec3 oncoming(vec3 P,vec3 N,float wrap){vec3 o=vec3(0.);for(int i=0;i<2;i++){if(uOP[i].w<=0.)continue;vec3 r=P-uOP[i].xyz;float d2=dot(r,r);r/=sqrt(d2+1e-4);
  float l=pow(max(dot(r,uOF[i]),0.),14.);o+=l*uOP[i].w/(d2+10.)*max(mix(dot(N,-r),1.,wrap),0.)*vec3(1.,.93,.80);}return o;}
// everything except the headlights, for a rough surface
vec3 lampLight(vec3 P,vec3 N,float wrap){vec3 o=vec3(0.);
  for(int i=0;i<LN;i++){vec3 r=uLP[i].xyz-P;float d2=dot(r,r),inv=inversesqrt(d2);vec3 l=r*inv;
    float down=mix(1.,smoothstep(-.15,.55,l.y),step(.5,uLP[i].w));o+=uLC[i]*down*max(mix(dot(N,l),1.,wrap),0.)/(d2+3.);}
  vec3 t=P-uTP;float td=dot(t,t);vec3 tn=t/sqrt(td+1e-4);o+=uTC*smoothstep(-.05,.6,dot(tn,uTF))*max(mix(dot(N,-tn),1.,wrap),0.)/(td+2.5)*(18./(td*.12+18.));
  return o+oncoming(P,N,wrap);}
vec3 skyAmb(vec3 N){return mix(uAmb*.35,uAmb+uAur*.55,.5+.5*N.y);}
// height fog, with halos round lamps solved in closed form
float fogTau(float y0,float dy,float t){float H=16.;float k=dy/H;float e=abs(k*t)<1e-3?t:(1.-exp(-clamp(k*t,-6.,60.)))/k;return uFog*min(e,2600.)*exp(-max(y0,0.)/H*0.);}
vec3 halos(vec3 o,vec3 d,float T){vec3 s=vec3(0.);
  for(int i=0;i<LN;i++){vec3 L=uLP[i].xyz-o;float b=dot(L,d),h=sqrt(max(dot(L,L)-b*b,.015));float I=(atan((T-b)/h)+atan(b/h))/h;
    s+=uLC[i]*I*exp(-uFog*max(b,0.)*.75);}
  for(int i=0;i<2;i++){if(uOP[i].w<=0.)continue;vec3 L=uOP[i].xyz-o;float b=dot(L,d),h=sqrt(max(dot(L,L)-b*b,.02));float I=(atan((T-b)/h)+atan(b/h))/h;
    float f=pow(max(dot(normalize(-L),uOF[i]),0.),5.);s+=vec3(1.,.93,.80)*uOP[i].w*I*(.02+.13*f)*exp(-uFog*max(b,0.)*.6);}
  return s*uFog*.055;}
vec3 inlineFog(vec3 c,vec3 P){if(uPass<.5||length(P-uEye)<2.6)return c;vec3 d=P-uEye;float T=length(d);d/=T;float k=exp(-fogTau(0.,d.y,T));
  c=c*k+uFogC*(1.-k)+halos(uEye,d,T);
  // spray hanging behind the truck, lit by the tail lamps
  return c+uTC*.0042*(1.-exp(-T*.10))*exp(-T*.03)*(.6+.8*texture2D(uNz,d.xy*1.5+uT*vec2(.11,-.23)).r)*smoothstep(.45,-.12,d.y);}
`;
const VCOMMON = COMMON.replace(/gl_FragCoord/g, 'vec4(0.)');
const world = (o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: VCOMMON + o.vertexShader, fragmentShader: COMMON + o.fragmentShader });

// ---------- tileable noise: r height, gb gradient, a second field ----------
function noiseTexture() {
  const N = 256, h = new Float32Array(N * N), h2 = new Float32Array(N * N), rnd = TB.rng(77);
  const add = (dst, P, amp) => {
    const g = Float32Array.from({ length: P * P }, rnd);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * P, v = y / N * P, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), I = (i + 1) % P, J = ((j + 1) % P) * P, j0 = j * P;
      dst[y * N + x] += amp * ((g[j0 + i] * (1 - s) + g[j0 + I] * s) * (1 - t) + (g[J + i] * (1 - s) + g[J + I] * s) * t);
    }
  };
  let a = .5; for (const p of [4, 8, 16, 32, 64, 128]) { add(h, p, a); a *= .56; }
  a = .5; for (const p of [5, 11, 23, 47, 97]) { add(h2, p, a); a *= .5; }
  const norm = (d) => { let lo = 1e9, hi = -1e9; for (const v of d) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < d.length; i++) d[i] = (d[i] - lo) / (hi - lo); };
  norm(h); norm(h2);
  const px = new Uint8Array(N * N * 4), q = (v) => Math.max(0, Math.min(255, v * 255));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, X = (d) => h[y * N + (x + d + N) % N], Y = (d) => h[((y + d + N) % N) * N + x];
    px[i * 4] = q(h[i]); px[i * 4 + 1] = q(.5 + (X(1) - X(-1)) * 2.2); px[i * 4 + 2] = q(.5 + (Y(1) - Y(-1)) * 2.2); px[i * 4 + 3] = q(h2[i]);
  }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------- tileable hide: r height, gb slope, a crease depth ----------
function hideTexture() {
  const N = 512, P = 34, rnd = TB.rng(1913), jx = Float32Array.from({ length: P * P }, rnd), jy = Float32Array.from({ length: P * P }, rnd), sz = Float32Array.from({ length: P * P }, rnd), h = new Float32Array(N * N), cr = new Float32Array(N * N);
  const wob = (u, v, k) => Math.sin((u * 3 + v * 2 + k) * 6.2832) * .5 + Math.sin((u * 7 - v * 5 + k * 2.3) * 6.2832) * .3 + Math.sin((u * 11 + v * 13 + k * 1.7) * 6.2832) * .2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u0 = x / N, v0 = y / N, u = u0 * P + wob(u0, v0, .1) * .55, v = v0 * P + wob(v0, u0, .6) * .55, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
    for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const I = ((i + p) % P + P) % P, J = ((j + q) % P + P) % P, k = J * P + I, d = Math.hypot(i + p + .15 + jx[k] * .7 - u, j + q + .15 + jy[k] * .7 - v) - sz[k] * .22; if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; }
    const e = Math.min(1, (b - a) / .42), dome = e * (2 - e); h[y * N + x] = dome * (.8 + .2 * sz[id]); cr[y * N + x] = 1 - Math.min(1, (b - a) / .24);
  }
  const px = new Uint8Array(N * N * 4), q = (v) => Math.max(0, Math.min(255, v * 255)), H = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; px[i] = q(h[y * N + x]); px[i + 1] = q(.5 + (H(x + 1, y) - H(x - 1, y)) * .9); px[i + 2] = q(.5 + (H(x, y + 1) - H(x, y - 1)) * .9); px[i + 3] = q(cr[y * N + x]); }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return t;
}

// ---------- snow ground and road ----------
// The surface is a real height field, a few centimetres deep: wheel tracks with pushed-up edges, crumbled snow between them, clods along
// the ploughed banks. Headlights sit barely a metre up, so those few centimetres throw long shadows, and that is what makes it read as snow.
const terrainMat = () => world({
  vertexShader: `attribute vec3 aR; varying vec3 vP,vN,vR; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normal;vR=aR;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vP,vN,vR;
// how far from the middle of the nearest wheel track. Each pass took a slightly different line
float lane(vec2 q){float y=q.y*.1309,g=q.x>0.?0.:2.4;float w=.17*sin(y+g)+.085*sin(y*2.+1.7+g*2.)+.035*sin(y*5.+g*3.)+vR.z*.5;float x=abs(q.x-w);return min(abs(x-.98),abs(x-2.72));}
float lane2(vec2 q){float y=q.y*.1309,g=q.x>0.?1.1:4.;float w=.30*sin(y+3.1+g)+.16*sin(y*3.+g)+.12-vR.z*.6;float x=abs(q.x-w);return min(abs(x-1.12),abs(x-2.86));}
float onRoad(vec2 q){return smoothstep(4.30,3.75,abs(q.x));}
float height(vec2 q,float lod){float r=onRoad(q);vec4 b=texture2D(uNz,q/3.),c=texture2D(uNz,q/1.);float t=lane(q)+(b.a-.5)*.10+(c.a-.5)*.09,tr=smoothstep(.250,.140,t)*r,t2=(1.-smoothstep(.11,.20,lane2(q)+(c.a-.5)*.10))*r*(1.-tr);
  float berm=exp(-(t-.285)*(t-.285)/.0032)*r;float crumb=(c.r-.45)*.050+(b.r-.45)*.045;
#if LITE<2
  if(lod>.02){vec4 d=texture2D(uNz,q/.375+.37);crumb+=(d.r-.45)*.026*lod;}
#endif
  float bank=smoothstep(4.1,5.0,abs(q.x))*smoothstep(8.5,6.0,abs(q.x));float clod=smoothstep(.44,.70,c.a*.45+b.r*.55)*(.045+.09*texture2D(uNz,q/6.+.3).a)*bank;
  return (berm*.022*(.4+1.2*b.r)-tr*.034-t2*.015)+crumb*(1.-tr*.86)*(1.-t2*.45)*mix(.75,.80,r)+clod;}
void main(){
  if(uPass>1.5){gl_FragColor=vec4(1.);return;}
  vec2 q=vec2(vR.y,vR.x); float a=abs(vR.y); vec3 N=normalize(vN); float dist=length(vP-uEye);
  // the road's own across and along directions, from how the surface is laid out on screen
  vec3 px=dFdx(vP),py=dFdy(vP);vec2 rx=dFdx(q),ry=dFdy(q);float dt=rx.x*ry.y-rx.y*ry.x;vec3 T=(px*ry.y-py*rx.y)*sign(dt),B=(py*rx.x-px*ry.x)*sign(dt);T=normalize(T-N*dot(T,N)+1e-6);B=normalize(B-N*dot(B,N)+1e-6);
  vec4 n0=texture2D(uNz,q/12.),n1=texture2D(uNz,q/3.),n2=texture2D(uNz,q/.75+.37),nl=texture2D(uNz,q/48.);
  float onroad=onRoad(q),ca=texture2D(uNz,q).a-.5,t=lane(q)+(n1.a-.5)*.10+ca*.09,track=smoothstep(.250,.140,t)*onroad,t2=(1.-smoothstep(.11,.20,lane2(q)+ca*.10))*onroad*(1.-track);
  float bare=smoothstep(.60,.72,nl.a+vR.z*.55-(1.-track)*.34+(n0.r-.5)*.35)*onroad;
  float lod=exp(-dist*.055),e=mix(.10,.035,lod),h0=height(q,lod);
#if LITE>2
  // the lightest setting reads the slope off its neighbours on screen instead of measuring the snow twice more
  vec2 g=clamp(vec2(dFdx(h0)*ry.y-dFdy(h0)*rx.y,dFdy(h0)*rx.x-dFdx(h0)*ry.x)/(abs(dt)<1e-9?1e-9:dt),-.40,.40)*smoothstep(30.,7.,dist);
#else
  vec2 g=vec2(0.);if(dist<90.)g=vec2(height(q+vec2(e,0.),lod)-h0,height(q+vec2(0.,e),lod)-h0)/e;
#endif
  g+=(n2.gb-.5)*.36*(1.-.65*track)*lod+(n0.gb-.5)*.55*(1.-onroad);
  // tread blocks pressed into the packed snow
  float tw=(t-.0)*30.,rib=sin(vR.x*50.265+sin(tw)*1.3)*track*exp(-dist*.16);g.y+=rib*.16*(1.-bare);g*=mix(1.,.35,bare);
  vec3 N0=N;N=normalize(N-(T*g.x+B*g.y));
  vec3 V=normalize(uEye-vP),L=normalize(uHP-vP);
  // crumbs and track edges shade whatever lies behind them, seen from the lamps
  float hs=1.;
#if LITE<3
  float hR=headI(vP);
  if(hR>.002&&dist<75.){vec2 l2=vec2(dot(L,T),dot(L,B));float ll=max(length(l2),1e-3),sl=max(dot(L,N0),.004)/ll;l2/=ll;float oc=0.;
#if LITE==0
    for(int i=0;i<4;i++){float s=i==0?.06:i==1?.15:i==2?.34:.75;
#elif LITE==1
    for(int i=0;i<3;i++){float s=i==0?.08:i==1?.24:.62;
#else
    for(int i=0;i<1;i++){float s=.22;
#endif
      oc=max(oc,(height(q+l2*s,lod)-h0-s*sl)/(.006+s*.035));}
    hs=1.-.88*clamp(oc,0.,1.)*mix(1.,.55,smoothstep(20.,70.,dist));}
#endif
  float crush=clamp(.5+(h0+.012)*13.,0.,1.);
  vec3 snow=mix(vec3(.62,.67,.75),vec3(.84,.87,.92),n0.r*.6+n1.r*.4);
  vec3 mid=mix(vec3(.40,.43,.48),vec3(.72,.75,.80),crush*.75+n2.a*.25);
  vec3 pack=mix(vec3(.20,.225,.26),vec3(.36,.39,.44),n1.r*.7+n2.r*.3);
  vec3 alb=mix(snow,mid,onroad*.9);alb=mix(alb,pack,max(track*.94,t2*.55));alb=mix(alb,vec3(.040,.045,.052)+n2.r*.05,bare*.90);
  alb*=mix(1.,.80,smoothstep(.62,.80,n0.a)*(1.-onroad));alb*=.82+.18*smoothstep(.0,.5,crush);
  float sh=shadowPCF(vP+N0*.05)*hs;float hI=headI(vP)*sh;
  // light arrives almost level, so the lie of each crumb matters more than the lie of the land
  float ndl=max(dot(N,L),0.),flat_=max(dot(N0,L),.0);float wrap=mix(.040,.030,bare);
  vec3 ll=lampLight(vP,N,.10);vec3 dif=hI*HCOL*(min(ndl,flat_*2.2+.10)*(1.-wrap)+wrap)*1.32+ll+skyAmb(N)*(.75+.25*crush);
  vec3 c=alb*dif;
  // ice shine: lamps smear toward the eye
  float gl=mix(track*.34,1.,bare); float pw=mix(30.,140.,bare);
  if(gl>.02)for(int i=0;i<LN;i++){vec3 r=uLP[i].xyz-vP;float d2=dot(r,r);vec3 H=normalize(normalize(r)+V);c+=uLC[i]*pow(max(dot(N,H),0.),pw)*gl*.55/(d2+3.)*(1.+pw*.05);}
  for(int i=0;i<2;i++){if(uOP[i].w<=0.)continue;vec3 r=uOP[i].xyz-vP;float d2=dot(r,r);r=normalize(r);vec3 H=normalize(r+V);c+=vec3(1.,.93,.8)*uOP[i].w*pow(max(dot(-r,uOF[i]),0.),5.)*pow(max(dot(N,H),0.),pw)*(gl*.5+.05)*.30/(d2+10.);}
  float fr=pow(1.-max(dot(N,V),0.),5.); c+=(uFogC+uAur*.4)*fr*gl*.55;
  // crystals that glint in the beam
  vec2 cell=floor(q*90.);float sp=h12(cell+floor(uEye.xz*3.)*.13);c+=step(.9965,sp)*hI*HCOL*(1.-bare)*(1.-track*.6)*1.5*exp(-dist*.09);
  // wind dragging loose snow over the surface
  vec2 dr=vec2(q.x/7.+uT*.55*sign(uWind.x),q.y/16.+uT*.10);float s1=texture2D(uNz,dr).r*texture2D(uNz,dr*2.3+.4).a;
  float veil=smoothstep(.22,.48,s1)*(.12+.70*uStorm)*smoothstep(7.,3.,a);if(veil>.01)c=mix(c,vec3(.86,.9,.95)*(hI*HCOL*.10+ll*1.05+uAmb*1.2),veil*.50);
  gl_FragColor=vec4(inlineFog(c,vP),1.);
}` });

// ---------- foliage: needle cards with snow painted in ----------
const foliageMat = (map, o = {}) => world({
  side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { map: { value: map }, uCut: { value: o.cut || .42 } },
  vertexShader: `attribute vec4 aI; attribute float aO; varying vec2 vU; varying vec3 vP,vN; varying float vO,vSn; varying vec3 vTint;
void main(){vU=uv;vO=aO;vec4 p=instanceMatrix*vec4(position,1.);vec3 n=normalize(mat3(instanceMatrix)*normal);
  vec4 w=modelMatrix*p;float k=position.y*position.y;w.xz+=uWind*k*(.010+.010*sin(uT*1.3+w.x*.21+w.z*.17))*aI.w;w.xz+=vec2(sin(uT*3.1+position.x*9.+w.z),cos(uT*2.7+position.z*9.+w.x))*.02*(1.-aO*.4);
  vP=w.xyz;vN=n;vSn=aI.y;vTint=vec3(.85+.3*aI.x,.92+.16*aI.x,.85+.2*aI.z);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D map;uniform float uCut;varying vec2 vU;varying vec3 vP,vN;varying float vO,vSn;varying vec3 vTint;
void main(){vec4 t=texture2D(map,vU);float al=t.a;if(uPass>1.5){if(al<uCut)discard;gl_FragColor=vec4(1.);return;}
  float w=max(fwidth(al),.02);al=clamp((al-uCut)/w+.5,0.,1.);
#if LITE>3
  if(al<.5)discard;
#else
  if(al<.06)discard;
#endif

  vec3 N=normalize(vN),V=normalize(uEye-vP);
  float snow=clamp(t.b*1.35-t.g*.35-.12,0.,1.);snow=mix(snow*.45,snow,vSn);
  vec3 alb=mix(t.rgb*vTint*vec3(.62,.72,.60),vec3(.80,.85,.92),snow);
  if(vU.x<.0113&&abs(vU.y-.539)<.0012){vec2 bq=vec2(vU.x*900.+vTint.x*7.,vP.y*1.1);float b1=texture2D(uNz,bq*vec2(.10,.35)).r,b2=texture2D(uNz,bq*vec2(.31,1.9)).a;alb=vec3(.105,.074,.054)*(.35+1.5*b1*b2);alb=mix(alb,vec3(.74,.80,.88),smoothstep(.62,.74,b1*.6+b2*.25+.20*N.x));}
  vec3 L=normalize(uHP-vP);float hI=headI(vP);float sh=hI>.0005?shadowAt(vP+L*.35,.6):1.;
  float ndl=.38+.62*abs(dot(N,L));
  vec3 dif=hI*HCOL*sh*ndl*1.25+lampLight(vP,N,.45)*.85+skyAmb(N)*(1.05+.75*snow);
  vec3 c=alb*dif*mix(.22,1.,vO);
  gl_FragColor=vec4(inlineFog(c,vP),al);}` });

// ---------- props: vertex colour, plus retroreflection and glow ----------
const propMat = (o = {}) => world({
  side: o.side || THREE.FrontSide, uniforms: { uBlink: { value: 1 }, map: { value: o.map || null } }, defines: { ...(o.map ? { MAPPED: 1 } : {}), USE_COL: 1 },
  vertexShader: `attribute vec3 aC;attribute vec2 aE;varying vec3 vP,vN,vC;varying vec2 vE,vU;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
  p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
  vec4 w=modelMatrix*p;vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);vC=aC;vE=aE;vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D map;uniform float uBlink;varying vec3 vP,vN,vC;varying vec2 vE,vU;
void main(){if(uPass>1.5){gl_FragColor=vec4(1.);return;}
  vec3 N=normalize(vN),V=normalize(uEye-vP);vec3 alb=vC;float retro=vE.x;if(vE.x+vE.y<.01)alb*=.55+.9*texture2D(uNz,vec2((vP.x+vP.z)*1.7,vP.y*.13)).a;
#ifdef MAPPED
  vec4 m=texture2D(map,vU);if(m.a<.5)discard;alb*=m.rgb;
#endif
  float n=texture2D(uNz,vP.xz*.21+vP.y*.13).r;float cap=smoothstep(.55,.85,N.y+(n-.5)*.5)*step(vE.x+vE.y,.01);alb=mix(alb,vec3(.8,.85,.92),cap);
  vec3 L=normalize(uHP-vP);float hI=headI(vP);float sh=hI>.0005?shadowPCF(vP+N*.06+L*.12):1.;
  vec3 c=alb*(hI*HCOL*sh*max(dot(N,L),0.)*1.1+lampLight(vP,N,.12)+skyAmb(N));
  vec3 H=normalize(L+V);c+=hI*sh*pow(max(dot(N,H),0.),40.)*.12;
  c+=alb*retro*hI*sh*smoothstep(.1,.6,dot(N,V))*5.;
  c+=vC*max(vE.y,0.)*(vE.y>90.?uBlink:1.);
  gl_FragColor=vec4(inlineFog(c,vP),1.);}` });

// ---------- sky: stars and aurora ----------
const skyMat = () => world({
  side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(uEye+position*600.,1.);gl_Position=p;}`,
  fragmentShader: `varying vec3 vD;
void main(){if(uPass>1.5){gl_FragColor=vec4(1.);return;}vec3 d=normalize(vD);float y=max(d.y,0.);float clear=clamp(length(uAur)*14.,0.,1.);
  vec3 c=mix(vec3(.0035,.0055,.010),vec3(.0012,.0018,.0042),smoothstep(0.,.6,y));
  vec3 q=d*170.;vec3 ip=floor(q);float s=h13(ip);vec3 f=fract(q)-.5;float st=step(.991,s)*smoothstep(.42,.05,length(f))*(.3+pow(fract(s*917.),5.)*3.);c+=st*vec3(.75,.86,1.)*.10*smoothstep(.02,.25,y);
  vec3 au=vec3(0.);if(clear>.01&&d.y>.02){float j=ign(gl_FragCoord.xy);
    
#if LITE>1
#define AUR 7
#else
#define AUR 16
#endif
    for(int i=0;i<AUR;i++){float k=(float(i)+j)/float(AUR);float h=1.+k*.85;vec2 p=d.xz/(d.y+.10)*h*.16;
      vec2 wv=texture2D(uNz,p*.35+uT*.0025).ra-.5;p+=wv*.42;float r=texture2D(uNz,p*vec2(.42,.13)+vec2(uT*.0016,.3)).a;
      float ridge=pow(1.-min(abs(r-.52)*6.5,1.),3.);float ray=.55+.9*texture2D(uNz,p*vec2(2.6,.5)+uT*.006).r;
      vec3 col=mix(vec3(.10,1.,.42),vec3(.16,.55,.95),smoothstep(.15,.6,k));col=mix(col,vec3(.75,.15,.62),smoothstep(.55,1.,k));
      au+=col*ridge*ray*exp(-k*2.6)*(k<.08?k*12.:1.);}
    c+=au*(.832/float(AUR))*clear*smoothstep(.02,.20,d.y)*(1.-.3*y);}
  if(uPass>.5)c=inlineFog(mix(uFogC*.8,c,clear),uEye+d*600.);gl_FragColor=vec4(c,1.);}` });

// ---------- falling snow, streaked by the truck's own speed ----------
const flakeMat = () => world({
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uVel: v3(), uCenter: v3(), uTruck: { value: new THREE.Matrix4() }, uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uAmount: { value: 1 }, uCam: { value: new THREE.Vector2(.04, 900) }, uDrift: v3() },
  vertexShader: `attribute vec4 aS;uniform vec3 uVel,uCenter,uDrift;uniform mat4 uTruck;uniform float uAmount;uniform vec2 uRes;varying vec2 vQ;varying vec3 vL;varying float vZ,vA;
void main(){vec3 B=vec3(36.,15.,36.);vec3 p=aS.xyz*B+uDrift*(.75+.5*aS.w);p+=vec3(sin(uT*1.1+aS.w*50.),0.,cos(uT*.9+aS.w*90.))*.35;
  p=mod(p-uCenter+B*.5,B)-B*.5+uCenter;vec3 r=p-uCenter;float far=length(r.xz)/18.;
  vec3 tp=(uTruck*vec4(p,1.)).xyz;bool in_=abs(tp.x)<1.02&&tp.y<2.02&&tp.y>.2&&tp.z>-1.45&&tp.z<3.;
  vec4 c0=projectionMatrix*viewMatrix*vec4(p,1.),c1=projectionMatrix*viewMatrix*vec4(p-uVel*.020,1.);
  vA=smoothstep(1.,.7,far)*step(aS.w,uAmount);vQ=position.xy;vZ=c0.w;
  if(in_||c0.w<.7||c1.w<.5||vA<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 s0=c0.xy/c0.w,s1=c1.xy/c1.w;vec2 dir=(s1-s0)*uRes;float len=length(dir);dir=len>.001?dir/len:vec2(1.,0.);vec2 nr=vec2(-dir.y,dir.x);
  float sz=(.0052+.0075*fract(aS.w*71.))*projectionMatrix[1][1]*uRes.y/c0.w;float w=max(sz,1.1);vA*=min(1.,sz*sz/(w*w)*1.6)*mix(1.,w*2./(len+w*2.),.62);
  vec2 off=dir*(position.x*.5+.5)*len+dir*position.x*w+nr*position.y*w;gl_Position=vec4((s0+off/uRes*1.)*c0.w,c0.z,c0.w);
  vL=(headI(p)*HCOL*.75+lampLight(p,vec3(0.,1.,0.),1.)*.8+uAmb*.6);}`,
  fragmentShader: `uniform sampler2D uDepth;uniform vec2 uRes,uCam;varying vec2 vQ;varying vec3 vL;varying float vZ,vA;
void main(){float z=texture2D(uDepth,gl_FragCoord.xy/uRes).r;float d=uCam.x*uCam.y/(uCam.y-z*(uCam.y-uCam.x));if(d<vZ)discard;
  float a=smoothstep(1.,.15,length(vQ))*vA;gl_FragColor=vec4(vL*a,a*.55);}` });

// ---------- cab: lit in the truck's own space ----------
const cabMat = (p) => world({
  side: p.side || THREE.FrontSide,
  uniforms: { ...TB.cabU, uLocal: { value: p.local || new THREE.Matrix4() }, uC: { value: new THREE.Vector3(...p.c) }, uM: { value: p.m || 0 }, uR: { value: p.r ?? .6 }, uE: { value: new THREE.Vector3(...(p.e || [0, 0, 0])) }, uGrain: { value: p.grain || 0 }, uExt: { value: p.ext || 0 }, uCoat: { value: p.coat || 0 }, uBrush: { value: p.brush || 0 }, uHide: { value: p.hide || 26 }, uLe: TB.hideU || (TB.hideU = { value: hideTexture() }) },
  vertexShader: `attribute float aAO;varying vec3 vP,vN,vW,vQ,vM;varying float vO;uniform mat4 uLocal;void main(){vQ=position;vM=normal;vP=(uLocal*vec4(position,1.)).xyz;vN=mat3(uLocal)*normal;vO=aAO;
  vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform vec3 uC,uE;uniform float uM,uR,uGrain,uExt,uCoat,uBrush,uHide;uniform sampler2D uLe;uniform mat4 uLocal;varying vec3 vQ,vM;
uniform vec3 uLT[NL];uniform vec3 uCamT;uniform vec3 uGauge,uScreen,uBounce,uFill;uniform vec4 uOT[2];uniform mat3 uT2W;varying vec3 vP,vN,vW;varying float vO;
float soft(float v,float a,float b,float s){return smoothstep(a-s,a+s,v)*smoothstep(b+s,b-s,v);}
// does a ray from p toward l leave through a window?
float openTo(vec3 p,vec3 l,float s){float o=0.;
  vec3 wn=vec3(0.,.832,-.555);float k=dot(wn,l);if(k>.02){float t=dot(vec3(0.,1.33,-1.265)-p,wn)/k;if(t>-.02){vec3 h=p+l*t;o=soft(h.y,1.36,1.775,s)*soft(h.x,-.765+(h.y-1.33)*.26,.765-(h.y-1.33)*.26,s);}}
  if(abs(l.x)>.05){float sg=sign(l.x);float t=(sg*.86-p.x)/l.x;if(t>0.){vec3 h=p+l*t;float f=-h.z;float w=soft(h.y,1.365,1.765,s)*(soft(f,.05,1.03-(h.y-1.352)*1.54,s)+soft(f,-.88+(h.y-1.352)*.25,-.05,s));o=max(o,w);}}
  if(l.z>.05){float t=(1.10-p.z)/l.z;vec3 h=p+l*t;o=max(o,soft(h.y,1.40,1.755,s)*soft(h.x,-.66,.66,s)*.6);}
  return o;}
vec3 envIn(vec3 r,float rough){  // what a shiny cab part sees
  float s=mix(.04,.35,rough);float o=openTo(vP,r,s);vec3 rw=uT2W*r;
  vec3 outc=mix(uBounce*.55,uFogC*1.3+uAur*.5,smoothstep(-.10,.10,rw.y));
  vec3 inn=vec3(.0030,.0036,.0046)+uAmb*.30+uBounce*.10+uGauge*.06*smoothstep(.4,1.,-r.z)*smoothstep(.6,-.4,abs(r.x))+uScreen*.05*smoothstep(.2,1.,-r.z)+uFill*(.004+.052*smoothstep(-.15,.85,r.y+r.z*.25));
  return mix(inn,outc,o);}
// soft shadow of the steering wheel: rim and hub, seen from a light
float wheelSh(vec3 p,vec3 l,float dist,float size){const vec3 C=vec3(-.42,1.155,-.60),n=vec3(0.,.3746,.9272),up=vec3(0.,.9272,-.3746);float k=dot(n,l);if(abs(k)<.02)return 1.;float t=dot(C-p,n)/k;if(t<.028||t>dist)return 1.;
  vec3 h=p+l*t-C;vec2 q=vec2(h.x,dot(h,up));float b=.004+t*size,r=length(q);float rim=smoothstep(.017+b,.017-b,abs(r-.1925))*min(1.,.017/b);vec2 e=abs(q+vec2(0.,.036))-vec2(.066,.060);float hub=length(max(e,0.))+min(max(e.x,e.y),0.)-.030;float sp=smoothstep(.020+b,.020-b,abs(q.y-.012))*step(r,.19)*min(1.,.02/b);
  return 1.-max(max(rim,smoothstep(b,-b,hub)),sp)*smoothstep(.028,.05,t);}
float D(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
void main(){if(uPass>1.5){gl_FragColor=vec4(1.);return;}
  vec3 N=normalize(vN);vec3 V=normalize(uCamT-vP);
  float ao=vO;float rough=uR;vec3 alb=uC;float metal=uM;
  // hide and brushing are fixed to the part itself, so they turn with the wheel
  if(uGrain>0.){vec3 m=normalize(vM),w=pow(abs(m),vec3(5.));w/=w.x+w.y+w.z;vec3 q=vQ*uHide;
    vec4 gx=texture2D(uLe,q.zy),gy=texture2D(uLe,q.xz),gz=texture2D(uLe,q.xy);vec2 sx=gx.gb-.502,sy=gy.gb-.502,sz=gz.gb-.502;
    vec3 gr=vec3(0.,sx.y,sx.x)*w.x+vec3(sy.x,0.,sy.y)*w.y+vec3(sz.x,sz.y,0.)*w.z;float cr=gx.a*w.x+gy.a*w.y+gz.a*w.z;
    vec4 mc=texture2D(uNz,w.x>.5?vQ.zy*3.1:(w.y>.5?vQ.xz*3.1:vQ.xy*3.1));float wear=mc.r-.5;
    gr*=uGrain*(1.5+wear);gr+=vec3(mc.g-.5,mc.b-.5,mc.r-.5)*.05*uGrain;N=normalize(N-mat3(uLocal)*(gr-m*dot(gr,m)));
    ao*=1.-cr*.34*min(uGrain*1.4,1.);rough=clamp(rough+cr*.22+wear*.16,.12,1.);alb*=1.+wear*.22;}
  if(uBrush>0.){float b=texture2D(uNz,vec2((vQ.x+vQ.z*.2)*1.3,(vQ.y+vQ.z)*30.)).r-.5;N=normalize(N+mat3(uLocal)*vec3(0.,b*.07,b*.04)*uBrush);rough=clamp(rough+b*.18,.12,1.);}
  float sn=0.;
  if(uExt>.5){float n=texture2D(uNz,vP.xz*.9).r*.6+texture2D(uNz,vP.xz*5.).r*.4;float keep=smoothstep(-1.75,-1.15,vP.z);sn=smoothstep(.62-keep*.16,.74-keep*.12,n+N.y*.12-.12+(1.-ao)*.35)*smoothstep(.5,.9,N.y);alb=mix(alb,vec3(.8,.85,.92),sn);rough=mix(rough,.9,sn);metal*=1.-sn;}
  if(uExt<.5)ao*=mix(ao,1.,.45);
  vec3 F0=mix(vec3(.04),alb,metal),dif=alb*(1.-metal);vec3 c=vec3(0.);float a=max(rough*rough,.02);
  vec3 R=reflect(-V,N);float nv=max(dot(N,V),.02);
  for(int i=0;i<LN;i++){vec3 L=uLT[i]-vP;float d2=dot(L,L);L*=inversesqrt(d2);float nl=dot(N,L);if(nl<=0.)continue;
    float o=uExt>.5?1.:openTo(vP+N*.01,L,.022);if(o<=0.)continue;vec3 H=normalize(L+V);
    vec3 e=uLC[i]*o*nl/(d2+3.)*1.6;c+=e*(dif+F0*min(D(max(dot(N,H),0.),max(a,.05)),40.)*.25*(1.+4.*pow(1.-nv,4.)))*mix(1.,ao,.6);}
  for(int i=0;i<2;i++){if(uOT[i].w<=0.)continue;vec3 L=uOT[i].xyz-vP;float d2=dot(L,L);L*=inversesqrt(d2);float nl=dot(N,L);if(nl<=0.)continue;float o=uExt>.5?1.:openTo(vP+N*.01,L,.03);
    vec3 H=normalize(L+V);c+=vec3(1.,.93,.8)*uOT[i].w*o*nl/(d2+10.)*(dif+F0*min(D(max(dot(N,H),0.),max(a,.06)),30.)*.25)*mix(1.,ao,.6);}
  if(uExt<.5){
    // instrument glow
    vec3 L=vec3(-.42,1.17,-.83)-vP;float d2=dot(L,L);vec3 l=L*inversesqrt(d2);float e=max(dot(N,l),0.)*smoothstep(.12,.7,-l.z)/(d2+.03);vec3 H=normalize(l+V);
    c+=uGauge*e*(dif+F0*min(D(max(dot(N,H),0.),max(a,.12)),12.)*.25)*ao;
    L=vec3(.045,1.145,-.815)-vP;d2=dot(L,L);l=L*inversesqrt(d2);e=max(dot(N,l),0.)*smoothstep(.10,.7,-l.z)/(d2+.03);H=normalize(l+V);
    c+=uScreen*e*(dif+F0*min(D(max(dot(N,H),0.),max(a,.12)),12.)*.25)*ao;
    // glow of the lit road coming back in through the glass
    vec3 b1=normalize(vec3(0.,-.05,-1.));float of=openTo(vP+N*.02,normalize(vec3(0.,.12,-1.)),.18);c+=dif*uBounce*(max(dot(N,b1)*.7+.3,0.))*(.10+.9*of)*ao*.85;
    float up=openTo(vP+N*.02,normalize(vec3(-.1,.62,-.8)),.25);c+=dif*((uAmb+uAur*.9)*(.35*up*max(N.y*.6+.4,0.)+.16)*1.6+uBounce*.10*(.6+.4*N.z))*ao;
    float os=openTo(vP+N*.02,normalize(vec3(-1.,.22,-.12)),.2);c+=dif*(uAmb+uAur*.6)*os*max(-N.x*.6+.4,0.)*ao;
    // soft light from the roof console
    vec3 fl=vec3(0.,1.80,-.30)-vP;float fd=dot(fl,fl);fl*=inversesqrt(fd);vec3 fh=normalize(fl+V);float ws=wheelSh(vP,fl,sqrt(fd),.16);c+=uFill*((max(dot(N,fl),0.)*.98*ws+.11*(.45+.55*ws))*dif+ws*F0*min(D(max(dot(N,fh),0.),max(a,.09)),14.)*.42*max(dot(N,fl),0.))/(fd+.35)*ao;
    float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr;c+=envIn(R,rough)*F*mix(ao,1.,metal*.3)*(1.-rough*.55);
  }else{
    vec3 Nw=uT2W*N,Rw=uT2W*R;c+=dif*(skyAmb(Nw)*2.2+uBounce*.06*max(-Nw.y*.5+.5,0.))*ao;
    float fr=pow(1.-nv,5.);float F=(.04+.96*fr)*(1.-sn);vec3 env=mix(uFogC*1.4,uFogC+uAur*1.6,smoothstep(.0,.5,Rw.y));env+=uBounce*.30*smoothstep(.10,-.06,abs(Rw.y-.01));
    c+=env*(F*max(uCoat,1.-rough)+F0*metal*(1.-rough)*(1.-sn));
    for(int i=0;i<LN;i++){vec3 L=uLT[i]-vP;float d2=dot(L,L);L*=inversesqrt(d2);vec3 H=normalize(L+V);c+=uLC[i]*uCoat*(1.-sn)*min(D(max(dot(N,H),0.),.05),60.)*.012/(d2+3.)*max(dot(N,L),0.);}
  }
  c+=uE;gl_FragColor=vec4(inlineFog(c,vW),1.);}` });
TB.cabU = { uLT: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, uOT: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uCamT: v3(), uGauge: v3(.010, .020, .028), uScreen: v3(.006, .012, .02), uBounce: v3(.02, .02, .02), uFill: v3(), uT2W: { value: new THREE.Matrix3() } };

// ---------- windshield: melt drops, wiper sweep, frost ----------
const glassMat = () => world({
  depthTest: false, depthWrite: false,
  uniforms: { ...TB.cabU, uSrc: { value: null }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector2(.04, 900) }, uWipe: { value: new THREE.Vector3(9, 9, 1.3) }, uWet: { value: .6 }, uCrack: { value: 0 }, uHit: { value: new THREE.Vector2(0, .4) }, uSpeed: { value: 0 } },
  vertexShader: `varying vec3 vP,vN;varying float vZ;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vZ=gl_Position.w;}`,
  fragmentShader: `uniform sampler2D uSrc,uDepth;uniform vec2 uRes,uCam,uHit;uniform vec3 uWipe,uCamT;uniform float uWet,uCrack,uSpeed;uniform vec3 uBounce;varying vec3 vP,vN;varying float vZ;
// where each blade turns round: chosen so the two stand parallel as the driver sees them
const vec2 PA=vec2(-.56,-.050),PB=vec2(.12,-.055);const float MA=${TB.WIPE[0]},MB=${TB.WIPE[1]};
float since(vec2 g,vec2 piv,float PMAX){vec2 r=g-piv;float l=length(r);float ph=atan(r.y,r.x);if(l<.142||l>.698||ph<.03||ph>PMAX)return 1e3;
  float up=acos(clamp(1.-2.*(ph-.03)/(PMAX-.03),-1.,1.))/3.14159*uWipe.z*.5,dn=uWipe.z-up;float t=uWipe.x;  // time in this cycle, cycle length, sweep length
  if(t>dn)return t-dn;if(t>up)return t-up;return t+uWipe.y-dn;}
// what the moving blade does to the glass around it: x slush carried in front, y fresh water behind, z the ridge left at the edge of the fan
vec3 blade(vec2 g,vec2 piv,float PMAX){vec2 r=g-piv;float l=length(r),a=atan(r.y,r.x),n=texture2D(uNz,vec2(l*6.,piv.x+.3)).r,n2=texture2D(uNz,g*14.).a;vec3 o=vec3(0.);
  float in1=smoothstep(.135,.155,l)*smoothstep(.705,.690,l);
  if(uWipe.x<uWipe.z){float w=uWipe.x/uWipe.z*6.28318,p=.03+(PMAX-.03)*.5*(1.-cos(w)),s=sin(w),d=(a-p)*sign(s)*l;float k=min(1.,abs(s)*1.6)*in1*step(-.3,a);
    float wd=(.007+.017*n*n)*(.4+.6*smoothstep(0.,.6,w>3.14159?w-3.14159:w));o.x=smoothstep(wd,wd*.35,d)*step(.0,d)*k*(.55+.45*n2);o.y=smoothstep(-.16,0.,d)*step(d,0.)*k;}
  // crumbs of ice, thick in places and missing in others
  float cr=smoothstep(.44,.62,texture2D(uNz,g*vec2(19.,23.)).a*.62+texture2D(uNz,g*4.+.2).r*.38);float rim=smoothstep(.013,.002,abs(l-.708)+(n2-.5)*.012)*step(.0,a)*step(a,PMAX+.02);float end=smoothstep(.011,.002,abs((a-PMAX-.012)*l)+(n2-.5)*.012)*in1;o.z=max(rim,end)*cr;return o;}
vec3 drops(vec2 g,float sc,float seed,float clean,float life){vec2 q=g*sc,i=floor(q);vec3 o=vec3(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 c=i+vec2(x,y);float r1=h12(c+seed),r2=h12(c+seed+17.3),r3=h12(c+seed+41.7);if(r3>uWet)continue;
    float T=life*(.6+r1);float age=mod(uT+r2*T*7.,T);if(age>clean)continue;
    vec2 p=c+.5+(vec2(r1,r2)-.5)*.75;float grow=smoothstep(0.,.10,age)*smoothstep(T,T*.8,age);float R=(.08+.26*r1*r1*r1)*(.5+.5*grow)*grow;
    vec2 d=q-p;d.y*=.82;d+=(.5-vec2(h12(c+3.1),h12(c+9.4)))*.10*sin(atan(d.y,d.x)*3.+r1*6.);float l=length(d);if(l<R){float k=l/R;o=vec3(d/R*k,1.-k*k*k);}}return o;}
// laminated glass after a blow: long cracks running out from it, short ones strung between them like a web, crushed white in the middle.
// The cracks are thin and mostly catch light from behind, so some shine and some are only a dark hair
vec3 broken(vec3 c,vec2 g,vec2 uv){const float N=23.;vec2 h=g-uHit;h+=(vec2(texture2D(uNz,h*.33+.1).r,texture2D(uNz,h*.33+.6).a)-.5)*.11*smoothstep(.02,.7,length(h));float r=length(h),x=(atan(h.y,h.x)/6.28318+.5)*N,i=floor(x),lo=-9.,hi=99.,jl=0.,jh=0.;
  for(int k=-2;k<=2;k++){float q=i+float(k),m=mod(q,N),E=q+.85*(h12(vec2(m,3.))-.5);if(E<=x){if(E>lo){lo=E;jl=m;}}else if(E<hi){hi=E;jh=m;}}
  float px=max(fwidth(g.x),fwidth(g.y)),w=max(.00055,px*.55),K=6.28318/N*r,dl=(x-lo)*K,dh=(hi-x)*K,near=min(dl,dh),j=dl<dh?jl:jh,h1=h12(vec2(j,11.)),len=uCrack*(.10+1.15*h1*h1);
  float line=smoothstep(w*1.8,w*.5,near)*smoothstep(len,len*.75,r)*(.35+.65*h12(vec2(j,floor(r*17.)))),shade=smoothstep(w*4.,w,abs(near-w*2.4))*smoothstep(len,len*.7,r),t=(x-lo)/max(hi-lo,.01),n=0.;
  for(int k=0;k<6;k++){float f=float(k),R=.022*pow(1.62,f),u=mix(R*(1.+.5*(h12(vec2(jl,f+20.))-.5)),R*(1.+.5*(h12(vec2(jh,f+20.))-.5)),t)-.0009*sin(t*3.14159)*f;n+=step(u,r);float on=step(.10+.13*f,h12(vec2(jl,f*3.+40.)))*step(R,uCrack*.36);line=max(line,smoothstep(w*1.6,w*.4,abs(r-u))*on*(.25+.6*h12(vec2(jl,f+60.))));}
  // every shard sits at its own slight tilt
  vec2 tilt=(vec2(h12(vec2(jl,n)),h12(vec2(n,jl+7.)))-.5)*smoothstep(uCrack*.42,.02,r);vec3 thru=texture2D(uSrc,uv+tilt*.030).rgb;c=mix(c,thru*(.86+.3*tilt.x),smoothstep(uCrack*.45,uCrack*.2,r));
  vec3 glow=(texture2D(uSrc,uv+vec2(.03,.05)).rgb+texture2D(uSrc,uv-vec2(.04,.03)).rgb)*.30+uAmb*2.2+uBounce*.30;float dust=smoothstep(.040,.006,r+(texture2D(uNz,h*23.).a-.5)*.030),gr=texture2D(uNz,h*61.).r;
  c*=1.-.45*shade*(1.-line);c+=glow*line*.85;return mix(c,glow*(.35+1.1*gr*gr),dust*.85);}
void main(){vec2 uv=gl_FragCoord.xy/uRes;float z=texture2D(uDepth,uv).r;float dz=uCam.x*uCam.y/(uCam.y-z*(uCam.y-uCam.x));
  if(dz<vZ-.012)discard;
  vec3 base=texture2D(uSrc,uv).rgb;bool ws=vN.z<-.35&&vP.z<-.45;vec3 c=base;
  if(ws&&abs(vP.x)>.955-(vP.y-1.33)*.385)discard;
  if(ws){vec2 g=vec2(vP.x,(vP.y-1.33)*1.80);float cl=min(since(g,PA,MA),since(g,PB,MB));
    float edgeY=min(g.y+.40,.80-g.y),edgeX=(g.x<0.?1.02:1.10)-(vP.y-1.33)*.26-abs(g.x);float edge=min(edgeY,edgeX);
    float n=texture2D(uNz,g*2.2).r,n2=texture2D(uNz,g*9.).a;
    vec3 d1=drops(g,44.,1.,cl,9.),d2=drops(g+.31,74.,7.,cl,6.);
#if LITE<2
    vec3 d3=drops(g+.77,135.,13.,cl,4.);
#else
    vec3 d3=vec3(0.);
#endif

    vec2 off=-(d1.xy*.062+d2.xy*.040+d3.xy*.022);float m=max(max(d1.z,d2.z),d3.z);
    // thin smear just behind the blade
    float film=exp(-cl*2.6)*step(cl,50.);float streak=texture2D(uNz,vec2(length(g-vec2(g.x<.05?-.56:.12,-.05))*9.,.3)).r;off+=vec2(n2-.5,n-.5)*film*.012*streak;
    c=mix(base,texture2D(uSrc,uv+off*vec2(uRes.y/uRes.x,1.)).rgb,max(smoothstep(.0,.45,m),min(film*2.,1.)));
    if(m>.02){c=mix(base,c,.86)*(.72+.36*smoothstep(0.,.5,m));float hl=max(dot(normalize(vec3(d1.xy+d2.xy+d3.xy,.6)),normalize(vec3(-.3,.7,.6))),0.);c+=(uAmb*1.5+uBounce*.12)*pow(hl,12.)*.5;}
    vec3 b1=blade(g,PA,MA),b2=blade(g,PB,MB);float slush=max(b1.x,b2.x),fresh=max(b1.y,b2.y);float ridge=max(b1.z,b2.z)*step(100.,cl);
    if(fresh>.01){vec2 sm=vec2(n2-.5,texture2D(uNz,g*vec2(23.,31.)).r-.5)*fresh;c=mix(c,texture2D(uSrc,uv+sm*.022).rgb,.75);c+=(uBounce*.020+uAmb*.35)*fresh*fresh*smoothstep(.45,.7,streak);}
    float ice=max(slush*.85,ridge*.75);if(ice>.01){float gr=texture2D(uNz,g*37.).a;vec3 thru=texture2D(uSrc,uv+(vec2(gr,n2)-.5)*.035).rgb;c=mix(c,thru*(.45+.35*gr)+(uBounce*.075+uAmb*1.5+uAur*.2)*(.35+gr),ice);}
    // haze and frost the blades never reach
    vec3 blur=vec3(0.);float un=step(900.,cl);float frost=smoothstep(.12,.0,edge-n*.10)+un*smoothstep(.52,.80,n*.6+n2*.4+.10)*.45;frost=clamp(frost,0.,1.);
    if(frost>.01){for(int i=0;i<8;i++){float a=float(i)*.785+ign(gl_FragCoord.xy)*6.28;blur+=texture2D(uSrc,uv+vec2(cos(a),sin(a))*(.008+.012*fract(float(i)*.37))).rgb;}blur/=8.;
      float fern=pow(texture2D(uNz,g*vec2(7.,7.)+n*.4).a,2.);c=mix(c,blur*(.55+.5*fern)+(uAmb*.9+uAur*.3+uBounce*.10)*(.25+fern),frost*.88);}
    c*=mix(1.,.90,film*.4);
    if(uCrack>0.)c=broken(c,g,uv);
  }else{float n=texture2D(uNz,vP.zy*3.).r;float e=min(vP.y-1.352,1.77-vP.y);float f=smoothstep(.07,0.,e-n*.05);c=mix(base*.93,base*.45+uAmb*.6+uBounce*.02,f*.8);
    float dn=h12(floor(vP.zy*55.));}
  gl_FragColor=vec4(c,1.);}` });

// ---------- full-screen passes ----------
const FSV = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const pass = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: FSV, fragmentShader: COMMON + 'varying vec2 vUv;' + fragmentShader, depthTest: false, depthWrite: false, ...o });
const RAY = `uniform sampler2D uDepth;uniform mat4 uIP,uCW;uniform vec2 uCam;
vec3 rayDir(vec2 u){vec4 p=uIP*vec4(u*2.-1.,1.,1.);return mat3(uCW)*(p.xyz/p.w);}
float lin(float z){return uCam.x*uCam.y/(uCam.y-z*(uCam.y-uCam.x));}`;
const volumePass = (u) => pass(RAY + `
void main(){vec3 r=rayDir(vUv);float zl=lin(texture2D(uDepth,vUv).r);float vz=length(r);vec3 d=r/vz;vec4 fw=uCW*vec4(0.,0.,-1.,0.);float T=zl/max(dot(d,fw.xyz),.05);
  if(zl<2.2){gl_FragColor=vec4(0.,0.,0.,T);return;}
  float M=min(T,75.);float j=ign(gl_FragCoord.xy);float acc=0.;const int S=VOL;float prev=1.6;
  for(int i=0;i<S;i++){float k=(float(i)+j)/float(S);float t=1.6+k*k*(M-1.6);float dt=t-prev;prev=t;vec3 P=uEye+d*t;float I=headI(P);if(I<1e-4)continue;
    float s=shadowAt(P,.3);float h=P.y-(uHP.y-1.1)-dot(P.xz-uHP.xz,uHF.xz)*uHF.y;
    float n=texture2D(uNz,P.xz*.045+vec2(P.y*.05,0.)+uWind*uT*-.02).r;float n2=texture2D(uNz,P.xz*.17+vec2(0.,P.y*.22)-uWind*uT*.09).a;
    float den=uFog*(.35+1.5*n*n2*1.6)+.030*uStorm*exp(-max(h,0.)*2.2)*smoothstep(.42,.72,n2);acc+=I*s*den*dt*exp(-uFog*t);}
  gl_FragColor=vec4(acc*HCOL*.150,T);}`, u);
const fogPass = (u) => pass(RAY + `uniform sampler2D uSrc,uVol;uniform vec2 uVR;
void main(){vec3 c=texture2D(uSrc,vUv).rgb;float z=texture2D(uDepth,vUv).r;float zl=lin(z);if(zl<2.2){gl_FragColor=vec4(c,1.);return;}
  vec3 r=rayDir(vUv);vec3 d=normalize(r);vec4 fw=uCW*vec4(0.,0.,-1.,0.);float T=zl/max(dot(d,fw.xyz),.05);bool sky=z>.99999;if(sky)T=3000.;
  float k=exp(-fogTau(0.,d.y,T));
  // depth-aware upsample of the half-size light shafts
  vec3 v=vec3(0.);float w=0.;float Tc=min(T,75.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec4 s=texture2D(uVol,vUv+vec2(x,y)*uVR);float q=exp(-abs(min(s.a,75.)-Tc)*.6)+1e-4;v+=s.rgb*q;w+=q;}v/=w;
  float g=.75+.5*texture2D(uNz,d.xz/(abs(d.y)+.35)*.12+uWind*uT*-.004).r;
  gl_FragColor=vec4(c*k+uFogC*g*(1.-k)+halos(uEye,d,min(T,900.))+v,1.);}`, u);
// what a shutter would see: things smear along the way the truck is moving past them
const motionPass = (u) => pass(RAY + `uniform sampler2D uSrc;uniform mat4 uVP;uniform vec3 uMV;uniform float uShut;uniform vec2 uPx;
void main(){vec3 c=texture2D(uSrc,vUv).rgb;vec3 r=rayDir(vUv);
  // everything ahead stays sharp: only what slides past the side windows streaks
  float sd=1.-abs(dot(normalize(r.xz),normalize(uMV.xz)));sd=smoothstep(.34,.80,sd);float zl=lin(texture2D(uDepth,vUv).r);if(zl<2.2||sd<=0.){gl_FragColor=vec4(c,1.);return;}
  vec4 fw=uCW*vec4(0.,0.,-1.,0.);vec3 d=normalize(r);vec3 P=d*min(zl/max(dot(d,fw.xyz),.05),400.);vec3 m=-uMV*uShut*sd;
  vec4 q=uVP*vec4(uEye+P+m,1.);vec2 v=q.w>.3?(q.xy/q.w*.5+.5-vUv):vec2(0.);float l=length(v*vec2(1.,uPx.x/uPx.y));if(l<uPx.x*.6){gl_FragColor=vec4(c,1.);return;}v*=min(1.,.055/l);
#if LITE==0
  const int N=11;
#elif LITE==1
  const int N=8;
#else
  const int N=5;
#endif
  float j=ign(gl_FragCoord.xy);vec3 s=c;float w=1.;for(int i=0;i<N;i++){vec2 u=vUv+v*((float(i)+j)/float(N)-.5);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)continue;float z=lin(texture2D(uDepth,u).r);float k=step(2.2,z)*mix(1.,.25,smoothstep(1.3,2.5,z/zl));s+=min(texture2D(uSrc,u).rgb,vec3(30.))*k;w+=k;}
  gl_FragColor=vec4(s/w,1.);}`, { uSrc: { value: null }, uVP: { value: new THREE.Matrix4() }, uMV: v3(), uShut: { value: 0 }, uPx: { value: new THREE.Vector2() }, ...u });
// stars round street lamps and headlights, as a cold windshield and a lens draw them
const glareMat = () => world({
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uDepth: { value: null }, uCam: { value: new THREE.Vector2(.04, 900) }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `attribute float aI;uniform sampler2D uDepth;uniform vec2 uCam,uRes;varying vec2 vQ;varying vec3 vL;varying float vK;
void main(){int i=int(aI+.5);vec3 P,c;float k=1.;if(i<NL){P=uLP[i].xyz;c=uLC[i]*.038;if(uLP[i].w>.5)P.y+=.02;}else{int o=i-NL;P=uOP[o].xyz;float f=pow(max(dot(normalize(uEye-P),uOF[o]),0.),9.);c=vec3(1.,.95,.86)*uOP[o].w*(.0012+.0070*f);k=1.35;}
  vec4 q=projectionMatrix*viewMatrix*vec4(P,1.);float d=q.w;vQ=position.xy;vK=float(i);gl_Position=vec4(2.,2.,2.,1.);vL=vec3(0.);if(d<4.||d>420.||c.r+c.g+c.b<=0.)return;
  vec2 s=q.xy/q.w;float a=uRes.x/uRes.y,vis=0.;for(int n=0;n<9;n++){float t=float(n)*2.4,rr=n==0?0.:.0025+.0016*float(n);vec2 u=s*.5+.5+vec2(cos(t)/a,sin(t))*rr;float z=textureLod(uDepth,u,0.).r;z=uCam.x*uCam.y/(uCam.y-z*(uCam.y-uCam.x));vis+=step(d-1.6,z);}
  vis/=9.;if(vis<=0.||abs(s.x)>1.25||abs(s.y)>1.25)return;c*=vis*exp(-uFog*d*.55)*(1.+18./(d+6.));float I=max(c.r,max(c.g,c.b));float sz=(.085+.16*min(sqrt(I),1.6))*k;vL=c;gl_Position=vec4(s+position.xy*sz*vec2(1./a,1.),0.,1.);}`,
  fragmentShader: `varying vec2 vQ;varying vec3 vL;varying float vK;
void main(){float r=length(vQ);if(r>1.)discard;float fade=(1.-r)*(1.-r);float core=.0035/(r*r+.0022),halo=.10*fade*fade;float st=0.;
  for(int i=0;i<4;i++){float a=float(i)*.7854+.10+vK*.05;vec2 d=vec2(cos(a),sin(a));float x=abs(dot(vQ,d)),y=abs(dot(vQ,vec2(-d.y,d.x)));float L=i==0?1.:i==2?.72:.46;st+=exp(-y*y/(.00010+.0007*x*(1.-x)))*exp(-x*4.2/L)*L;}
  float an=exp(-vQ.y*vQ.y*5200.)*exp(-abs(vQ.x)*3.2)*.55;gl_FragColor=vec4(vL*(core*fade+halo+(st*.62+an)*fade),1.);}` });
const copyPass = (u) => pass(`uniform sampler2D uSrc;void main(){gl_FragColor=texture2D(uSrc,vUv);}`, u);
// enlarge with a smooth curve, then put a little edge back
const sharpPass = (u) => pass(`uniform sampler2D uSrc;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=texture2D(uSrc,vUv).rgb;if(uK<.01){gl_FragColor=vec4(c,1.);return;}
  vec2 s=vUv/uPx-.5,f=fract(s);s-=f;f=f*f*f*(f*(f*6.-15.)+10.);c=mix(c,texture2D(uSrc,(s+f+.5)*uPx).rgb,uK*.6);
  vec3 l=texture2D(uSrc,vUv-vec2(uPx.x,0.)).rgb,r=texture2D(uSrc,vUv+vec2(uPx.x,0.)).rgb,d=texture2D(uSrc,vUv-vec2(0.,uPx.y)).rgb,t=texture2D(uSrc,vUv+vec2(0.,uPx.y)).rgb;
  vec3 lo=min(c,min(min(l,r),min(d,t))),hi=max(c,max(max(l,r),max(d,t)));gl_FragColor=vec4(clamp(c+(c-(l+r+d+t)*.25)*.55,lo,hi),1.);}`, u);
const downPass = (u) => pass(`uniform sampler2D uSrc;uniform vec2 uPx;uniform float uFirst;
vec3 s(vec2 o){vec3 c=min(texture2D(uSrc,vUv+o*uPx).rgb,vec3(60.));return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(max(c,vec3(0.)),1.);}`, u);
const upPass = (u) => pass(`uniform sampler2D uSrc,uAdd;uniform vec2 uPx;uniform float uW;
void main(){vec3 c=texture2D(uSrc,vUv).rgb*4.;c+=(texture2D(uSrc,vUv+vec2(1.,0.)*uPx).rgb+texture2D(uSrc,vUv-vec2(1.,0.)*uPx).rgb+texture2D(uSrc,vUv+vec2(0.,1.)*uPx).rgb+texture2D(uSrc,vUv-vec2(0.,1.)*uPx).rgb)*2.;
 c+=texture2D(uSrc,vUv+uPx).rgb+texture2D(uSrc,vUv-uPx).rgb+texture2D(uSrc,vUv+vec2(1.,-1.)*uPx).rgb+texture2D(uSrc,vUv+vec2(-1.,1.)*uPx).rgb;gl_FragColor=vec4(c/16.*uW+texture2D(uAdd,vUv).rgb,1.);}`, u);
const finalPass = (u) => pass(`uniform sampler2D uSrc,uBl;uniform vec2 uRes;uniform float uExp,uCrash,uFade,uBlur,uSh;
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=vUv-.5;float r2=dot(q,q);vec3 c;vec2 ca=q*r2*.0016;
  c=vec3(texture2D(uSrc,vUv+ca).r,texture2D(uSrc,vUv).g,texture2D(uSrc,vUv-ca).b);
  if(uBlur>.01){vec3 b=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.4+ign(gl_FragCoord.xy)*6.28;float r=sqrt(float(i)+.5)*.0052*uBlur;b+=min(texture2D(uSrc,vUv+vec2(cos(a),sin(a)*uRes.x/uRes.y)*r).rgb,vec3(8.));}c=mix(c,b/12.,min(uBlur,1.));}
  // bring fine edges back: print on the gauges, stitching, trim
  vec2 o=1./uRes;vec3 nb=(min(texture2D(uSrc,vUv+vec2(o.x,0.)).rgb,vec3(4.))+min(texture2D(uSrc,vUv-vec2(o.x,0.)).rgb,vec3(4.))+min(texture2D(uSrc,vUv+vec2(0.,o.y)).rgb,vec3(4.))+min(texture2D(uSrc,vUv-vec2(0.,o.y)).rgb,vec3(4.)))*.25;c+=clamp((c-nb)*uSh*(1.-min(uBlur,1.)),-c*.35,c*.35);
  c+=texture2D(uBl,vUv).rgb*.085;c*=uExp;
  c*=1.-smoothstep(.12,.62,r2)*.55;
  float l=dot(c,vec3(.25,.6,.15));c=mix(c,vec3(l)*vec3(1.25,.72,.66),uCrash*.55);
  c=aces(c);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.18);
  float g=h12(gl_FragCoord.xy+fract(uT*7.3)*311.)-.5;c+=g*.018*(1.-l*.4);
  gl_FragColor=vec4(c*uFade,1.);}`, u);
// a prop whose legs run: pairs swing about the hip and fold at the knee
const deerMat = () => { const m = propMat(); m.uniforms.uGait = { value: 0 }; m.uniforms.uRun = { value: 0 }; m.vertexShader = m.vertexShader.replace('varying vec2 vE,vU;', 'varying vec2 vE,vU;uniform float uGait,uRun;').replace('vec3 n=normal;', `vec3 n=normal;if(p.y<.70&&abs(p.x)>.045-.03*step(p.y,.60)&&p.z<.60){float f=p.z<.05?0.:1.,ph=uGait+f*2.5+(p.x>0.?.55:0.),hz=mix(-.335,.45,f);float k=smoothstep(.70,.56,p.y),a=sin(ph)*uRun*k*.85,kn=max(cos(ph),0.)*uRun*smoothstep(.45,.38,p.y)*1.15*(f>.5?-1.:1.);
    vec2 q=vec2(p.z-hz,p.y-.43);q=mat2(cos(kn),sin(kn),-sin(kn),cos(kn))*q;p.z=hz+q.x;p.y=.43+q.y;q=vec2(p.z-hz,p.y-.68);q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;p.z=hz+q.x;p.y=.68+q.y;}`).replace('varying vec2 vE,vU;', 'varying vec2 vE,vU;varying vec3 vO;').replace('vec4 p=vec4(position,1.);', 'vec4 p=vec4(position,1.);vO=position;if(aE.x>2.)p.xyz+=normal*.021*clamp(length((modelMatrix*vec4(position,1.)).xyz-uEye)/30.-.15,0.,1.6);');
  // winter coat: short hairs lying back along the body, no shine, a dusting of snow on the spine
  m.fragmentShader = m.fragmentShader.replace('varying vec2 vE,vU;', 'varying vec2 vE,vU;varying vec3 vO;').replace('float cap=smoothstep(.55,.85,N.y+(n-.5)*.5)*step(vE.x+vE.y,.01);', `float skin=step(vE.x,.01);vec3 fw=abs(N);vec2 fq=vO.zy+vec2(vO.x*.6,vO.x*.35);float h1=texture2D(uNz,fq*vec2(2.6,9.)).a,h2=texture2D(uNz,fq*vec2(9.,37.)).a,h3=texture2D(uNz,fq*1.7).r;alb*=mix(1.,(.70+.32*h1+.40*(h2-.5)+.50*(h3-.35)),skin);N=normalize(N+vec3(h2-.5,h1-.5,h2-h1)*.55*skin);float cap=smoothstep(.62,.98,N.y+(n-.5)*.7+(h1-.5)*.6)*skin*.34*smoothstep(.80,.92,vO.y);`)
    .replace('float hI=headI(vP);', 'float dl=length(vP-uHP);float hI=headI(vP)*1.25+uHI*.00034*smoothstep(.80,.97,dot(normalize(vP-uHP),uHF))*exp(-dl*.014);').replace('c+=alb*retro*hI*sh*smoothstep(.1,.6,dot(N,V))*5.;', 'c+=vec3(.62,1.,.50)*step(2.,retro)*hI*(.35+.65*sh)*smoothstep(.0,.5,dot(N,V))*9.;').replace(',40.)*.12;', ',40.)*.12*step(.01,vE.x);c+=alb*hI*HCOL*sh*pow(1.-max(dot(N,V),0.),3.)*.35*skin;'); return m; };
const screenMat = (map, k = 1) => world({ uniforms: { map: { value: map }, uK: { value: k } }, vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform sampler2D map;uniform float uK;varying vec2 vU;void main(){vec4 t=texture2D(map,vU);gl_FragColor=vec4(t.rgb*uK,t.a);}` });
const mirrorMat = (map, r) => world({ uniforms: { map: { value: map }, uRect: { value: new THREE.Vector4(...r) }, uRound: { value: .12 } }, vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform sampler2D map;uniform vec4 uRect;varying vec2 vU;void main(){vec2 q=abs(vU-.5)*2.;vec2 e=max(q-vec2(.90,.72),0.)/vec2(.10,.28);if(length(e)>1.)discard;vec2 u=vec2(1.-vU.x,vU.y);vec3 c=texture2D(map,uRect.xy+u*uRect.zw).rgb;float rim=smoothstep(.80,1.,length(e));gl_FragColor=vec4(c*vec3(.80,.86,.90)*(1.-rim*.8),1.);}` });
Object.assign(TB, { COMMON, sharpPass, U, NL, noiseTexture, hideTexture, terrainMat, foliageMat, propMat, deerMat, skyMat, flakeMat, cabMat, glassMat, volumePass, fogPass, motionPass, glareMat, copyPass, downPass, upPass, finalPass, screenMat, mirrorMat });
}
