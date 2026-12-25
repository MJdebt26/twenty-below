// The Silverado's cab: the photographed dash and wheel wrapped onto solid shapes, a modelled cab around them, live gauges, screens and mirrors.
{
const F = 'Overpass, "Helvetica Neue", Arial, sans-serif', WHITE = '#f3f8ff', D2R = Math.PI / 180, { P: PITCH, F: FOC, CX0, CY0, EYE } = TB.shape;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.premultiplyAlpha = false; return t; };
const image = (src, srgb, one) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (one) t.format = THREE.RedFormat; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; ok(t); }; i.onerror = () => no(new Error('the interior image did not load')); i.src = src; });

// everything below is placed in the dash photo's own pixels
const CL = [590, 508, 615, 252], CK = 3.2, DIC = [811, 618, 173, 125], SCR = [1444.5, 498, 291, 155], LB = [1400, 690, 390, 160], LK = 4;
const DIAL = { tach: [696, 672.5, 125], speed: [1096.7, 672, 125] }, SMALL = { oil: 764, temp: 854, fuel: 944, volt: 1034 };

// ---------- light inside the cab: shared by every part ----------
const LIB = `#if LITE==0
#define RELIEF 8
#define LAMPS 3
#elif LITE==1
#define RELIEF 6
#define LAMPS 3
#elif LITE==2
#define RELIEF 3
#define LAMPS 2
#else
#define RELIEF 2
#define LAMPS 1
#endif
uniform sampler2D uDash,uDashA,uSil,uWheel,uWheelA,uClus,uDic,uScr,uLab,uMir,uEnv,uRel,uLe;uniform vec4 uRelR;uniform vec2 uRes,uTan,uSize,uPad;uniform mat3 uT2V;uniform vec3 uEyeT,uWC,uWN,uWU;uniform float uMask,uNd[6],uGlow;uniform vec3 uFill,uBounce,uKP[3],uKC[3],uPaint,uWarm;uniform vec4 uOT[2];
varying vec3 vP,vN;
const vec3 HOME=vec3(${EYE[0]},${EYE[1]},${EYE[2]});const float CP=${Math.cos(PITCH).toFixed(6)},SP=${Math.sin(PITCH).toFixed(6)};
vec3 toCam(vec3 v){return vec3(v.x,v.y*CP+v.z*SP,-v.y*SP+v.z*CP);}
vec2 toPx(vec3 P){vec3 c=toCam(P-HOME);return vec2(${CX0}.,${CY0}.)+${FOC}.*vec2(c.x,-c.y)/max(-c.z,.02);}
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return min(max(d.x,d.y),0.)+length(max(d,0.))-r;}
float seg(vec2 p,vec2 a,vec2 b,out float t){vec2 d=b-a;t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t);}
// undo the film curve so the photo's own tones come out the other end
vec3 open(vec3 c){c=min(c,vec3(.93));vec3 a=2.43*c-2.51,b=.59*c-.03,k=.14*c;return (-b-sqrt(max(b*b-4.*a*k,0.)))/(2.*a)/1.35;}
float gate(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return smoothstep(s,-s,max(d.x,d.y));}
// light only gets in through the windshield, the side windows or the back glass
float window(vec3 P,vec3 L){float o=.02,dn=L.z-1.5*L.y;float t=(-1.275+1.5*(P.y-1.33)-P.z)/(L.z-1.5*L.y+(abs(dn)<1e-4?1e-3:0.));if(t>0.&&L.z<.4){vec3 q=P+L*t;o+=gate(q.xy-vec2(0.,1.505),vec2(.80-(q.y-1.3)*.35,.19),.030);}
  if(abs(L.x)>.02){vec3 q=P+L*((sign(L.x)*.90-P.x)/L.x);o+=gate(q.zy-vec2(-.45+max(q.y-1.35,0.)*.7,1.56),vec2(.44-max(q.y-1.35,0.)*.6,.20),.03)+gate(q.zy-vec2(.46,1.56),vec2(.40,.20),.03);}if(L.z>.05){vec3 q=P+L*((1.12-P.z)/L.z);o+=gate(q.xy-vec2(0.,1.58),vec2(.62,.18),.05);}return min(o,1.);}
// what a shiny surface sees: the road ahead through the glass, or the road behind through the back window
vec3 env(vec3 R,float lod){vec3 amb=uAmb*.35+uFill*.004;vec3 c=uT2V*R;if(R.z<0.){if(c.z>-.05)return amb;vec2 u=.5+.5*c.xy/-c.z/uTan;float up=R.y/max(-R.z,.05);float w=gate(vec2(R.x/max(-R.z,.05),up-.12),vec2(1.3,.26),.12)*gate(u-.5,vec2(.52,.52),.10);return mix(amb,min(textureLod(uEnv,clamp(u,.01,.99),lod).rgb,vec3(9.)),w);}
  vec2 u=.5+.5*vec2(-R.x,R.y+.035*R.z)/max(R.z,.05)/vec2(.60,.231);float w=gate(u-.5,vec2(.47,.42),.16);return mix(amb,min(textureLod(uMir,clamp(u,.01,.99),lod).rgb,vec3(9.)),w);}
// soft shadow of the steering wheel
float wheelSh(vec3 p,vec3 l,float size){float k=dot(uWN,l);if(abs(k)<.03)return 1.;float t=dot(uWC-p,uWN)/k;if(t<.012||t>1.2)return 1.;vec3 h=p+l*t-uWC;vec2 q=vec2(h.x,dot(h,uWU));float b=.005+t*size,r=length(q);float rim=smoothstep(.018+b,.018-b,abs(r-.1746))*min(1.,.018/b);float hub=smoothstep(b,-b,box(q+vec2(0.,.012),vec2(.066,.062),.03));float sp=smoothstep(.022+b,.022-b,abs(q.y-.014))*step(r,.17)*min(1.,.022/b);return 1.-max(max(rim,hub),sp)*smoothstep(.012,.04,t);}
#ifdef ON_DASH
// walk from the surface toward the light through the dash's own depth map
float relief(vec3 p,vec3 l,float reach,float soft){vec3 a=toCam(p-HOME),d=toCam(l);float o=0.,j=.35+.65*ign(gl_FragCoord.xy);for(int i=0;i<RELIEF;i++){float t=(float(i)+j)/float(RELIEF);t=reach*t*t+.004;vec3 q=a+d*t;if(q.z>-.1)break;vec2 x=(vec2(${CX0}.,${CY0}.)+${FOC}.*vec2(q.x,-q.y)/-q.z-uRelR.xy)/uRelR.zw;if(x.x<0.||x.y<0.||x.x>1.||x.y>1.)break;float k=textureLod(uRel,x,0.).b,e=-q.z-k;o=max(o,smoothstep(.0015,.006+t*soft,e)*smoothstep(.20,.10,e));}return 1.-o;}
#else
float relief(vec3 p,vec3 l,float reach,float soft){return 1.;}
#endif
vec3 lights(vec3 P,vec3 N,vec3 V,float gloss,float shine,float ao,float wsh){
  // a little light from overhead gives every part its form; the road's own glow comes in over the hood
  vec3 F=normalize(vec3(-.06,1.80,-.18)-P);float fs=relief(P,F,.16,.22)*mix(1.,wheelSh(P,F,.22),wsh);vec3 c=uFill*(.42+1.35*max(dot(N,F),0.)*(.25+.75*fs))*ao;
  c+=uBounce*(1.25*max(dot(N,vec3(0.,.62,-.78))+.16,0.)*relief(P,normalize(vec3(0.,.34,-.94)),.12,.3)+.075)*ao;
  if(shine>0.)c+=uFill*shine*.55*pow(max(dot(N,normalize(F+V)),0.),gloss)*fs*ao;
  for(int i=0;i<LAMPS;i++){if(uKC[i].r+uKC[i].b<=0.)continue;vec3 L=uKP[i]-P;float d2=dot(L,L);L*=inversesqrt(d2);float w=window(P,L);vec3 e=uKC[i]*w/(d2+3.)*LAMP;float nl=dot(N,L);if(w>.05&&e.r>.0004&&nl>-.18)e*=mix(1.,relief(P,L,.30,.08)*mix(1.,wheelSh(P,L,.05),wsh),smoothstep(-.18,.05,nl)*.95+.05);
    c+=e*(max(nl+.14,0.)*.95+.03)*mix(ao,1.,.35);if(shine>0.)c+=e*shine*pow(max(dot(N,normalize(L+V)),0.),gloss);}
  for(int i=0;i<2;i++){if(uOT[i].w<=.5)continue;vec3 L=uOT[i].xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float w=window(P,L);if(w>.05)w*=relief(P,L,.30,.08)*mix(1.,wheelSh(P,L,.05),wsh);c+=HCOL*uOT[i].w*w*(max(dot(N,L)+.24,0.)*.8+.04+(shine>0.?shine*pow(max(dot(N,normalize(L+V)),0.),gloss):0.))/(d2+8.)*ONC*mix(ao,1.,.35);}
  return c;}
// spill from the gauges and the centre screen
vec3 spill(vec3 P,vec3 N){vec3 a=vec3(-.43,1.235,-.775)-P,b=vec3(-.02,1.285,-.70)-P;float A=dot(a,a),B=dot(b,b);return uWarm*uGlow*(max(dot(N,a*inversesqrt(A))+.12,0.)*smoothstep(.0,.8,-a.z*inversesqrt(A)+.3)/(A+.035)*.055+max(dot(N,b*inversesqrt(B))+.12,0.)*smoothstep(.0,.8,-b.z*inversesqrt(B)+.3)/(B+.03)*.050);}
#define IN(u) (u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)
float edge(float a){return clamp((a-.5)/max(fwidth(a),1e-4)+.5,0.,1.);}
`;
const VS = `varying vec3 vP,vN;varying vec2 vU;varying float vB,vO;attribute float aBack,aAO;uniform mat4 uLocal;void main(){vP=(uLocal*vec4(position,1.)).xyz;vN=mat3(uLocal)*normal;vU=uv;vB=aBack;vO=aAO;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(vP,1.);}`;
// hide grain and wear, fixed to the part
const GRAIN = `vec3 hide(vec3 p,vec3 m,float f,out float cr){vec3 w=pow(abs(m),vec3(5.));w/=w.x+w.y+w.z;vec4 a=texture2D(uLe,p.zy*f),b=texture2D(uLe,p.xz*f),c=texture2D(uLe,p.xy*f);cr=a.a*w.x+b.a*w.y+c.a*w.z;vec3 g=vec3(0.,a.b-.502,a.g-.502)*w.x+vec3(b.g-.502,0.,b.b-.502)*w.y+vec3(c.g-.502,c.b-.502,0.)*w.z;return g-m*dot(g,m);}
`;
const DASHF = `varying float vB;
void needle(inout vec3 c,vec2 p,vec2 piv,float a,float tail,float len,float w,float hub){vec2 d=vec2(sin(a),-cos(a));float t;float l=seg(p,piv-d*tail,piv+d*len,t);float px=min(fwidth(p.x),2.)*.8;
  c*=1.-.55*smoothstep(w*2.6,w*.6,length(p-piv-vec2(1.,1.6)-d*clamp(dot(p-piv,d),0.,len)));c+=vec3(1.,.05,.03)*uGlow*.10*exp(-l*.55);
  c=mix(c,vec3(1.45,.085,.055)*uGlow,smoothstep(px,-px,l-w*mix(1.25,.55,t)));float r=length(p-piv);if(hub>0.){float k=smoothstep(px,-px,r-hub);c=mix(c,vec3(.0040)+uFill*.010*smoothstep(hub*.7,hub,r)*(1.-(p.y-piv.y)/hub),k);}}
void main(){vec2 px=toPx(vP);vec2 uv=(px+uPad)/uSize;uv.y=1.-uv.y;float back=step(.001,vB);float ty=texture2D(uSil,vec2((px.x+.5)/2048.,.5)).r;float da=mix(px.x>446.&&px.y<ty+40.?smoothstep(ty-1.2,ty+1.2,px.y)*step(ty-3.,px.y):texture2D(uDashA,uv).r,1.,back);
  // the dash ends at the rounded side of the centre stack; the modelled dash carries on behind it
  float sd=box(px-vec2(1590.,760.),vec2(352.,336.),66.);float cut=px.x>1560.&&px.y>400.?smoothstep(11.,8.,sd+max(px.y-1040.,0.)*0.):1.;cut*=smoothstep(300.,303.,px.x+max(0.,px.y-880.)*.25)*smoothstep(424.,427.,px.y+max(0.,px.x-446.)*.6);da*=mix(cut,1.,back);
  if(uMask>.5){if(da<.99)discard;gl_FragColor=vec4(0.);return;}float A=edge(da);if(A<.01)discard;
  vec2 pdx=dFdx(px)*.62,pdy=dFdy(px)*.62;vec3 raw=texture2D(uDash,uv,-.7).rgb;{vec3 sf=texture2D(uDash,uv,1.5).rgb;raw=clamp(raw+(raw-sf)*.55,raw*.55,raw*1.7+.004);}const vec3 lw=vec3(.33);vec4 T=texture2D(uRel,(px-uRelR.xy)/uRelR.zw);vec3 V=normalize(uEyeT-vP);
  float syn=max(back,smoothstep(872.,935.,px.y));raw=mix(raw,textureLod(uDash,vec2(uv.x,1.-(min(px.y,868.)+uPad.y)/uSize.y),4.5).rgb*.8,syn*(1.-back));raw=mix(raw,vec3(.0145,.0148,.0155),back);
  vec3 N=back>.5?normalize(vN):normalize(vec3(T.rg,sqrt(max(1.-dot(T.rg,T.rg),0.))));if(back>.5&&dot(N,V)<0.)N=-N;vec3 G=N;float ao=mix(T.a,.8,back);
  vec2 e=vec2(1.5/uSize.x,0.),f=vec2(0.,1.5/uSize.y);float lum=dot(raw,lw);vec2 g=vec2(dot(texture2D(uDash,uv+e).rgb,lw)-dot(texture2D(uDash,uv-e).rgb,lw),dot(texture2D(uDash,uv+f).rgb,lw)-dot(texture2D(uDash,uv-f).rgb,lw))/(lum+.012)*(1.-syn);N=normalize(N+vec3(clamp(g,-1.,1.)*.34,0.));
  if(syn>.01){float cr;N=normalize(N-hide(vP,G,26.,cr)*.9*syn);ao*=1.-cr*.25*syn;}
  float met=smoothstep(.16,.42,lum)*smoothstep(.62,.30,max(raw.r,max(raw.g,raw.b))-min(raw.r,min(raw.g,raw.b)));vec3 alb=open(mix(raw,vec3(lum)*vec3(1.01,1.,.98),.35+.40*met));
  float dark=smoothstep(.10,.02,lum);alb*=1.+dark*.34*(texture2D(uNz,px*.0279).a-.5);
  vec3 Li=lights(vP,N,V,24.,smoothstep(.03,.25,lum)*.8,ao,1.)+spill(vP,N);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 col=alb*Li+alb*env(R,3.2)*met*3.4*ao+env(R,4.6)*(.012+.14*fr*(1.-.75*back))*(1.-met)*smoothstep(.006,.05,lum)*ao;
  col+=alb*met*.55*(env(normalize(R+vec3(.35,0.,0.)),4.5)+env(normalize(R-vec3(.35,0.,0.)),4.5))*ao;
  if(back<.5){float sh=mix(.35,1.,wheelSh(vP,V,.0));sh=1.;
  vec2 c1=(px-vec2(${CL[0]}.,${CL[1]}.))/vec2(${CL[2]}.,${CL[3]}.);if(IN(c1)){vec4 t=textureGrad(uClus,vec2(c1.x,1.-c1.y),pdx/vec2(${CL[2]}.,${CL[3]}.),pdy/vec2(${CL[2]}.,${CL[3]}.));col=mix(col,vec3(.0016)+uFill*.0022,t.a);col+=t.rgb*t.a*uGlow*1.05;
    if(t.a>.3||px.y<610.){${Object.keys(SMALL).map((k, i) => `if(abs(px.x-${SMALL[k]}.)<43.&&px.y<598.)needle(col,px,vec2(${SMALL[k]}.,567.),uNd[${i + 2}],3.,33.,1.5,0.);`).join('')}}
    // the big needles stand a few millimetres off their faces
    vec2 off=(uEyeT-HOME).xy*vec2(22.,-22.);needle(col,px-off,vec2(${DIAL.tach[0]}.,${DIAL.tach[1]}),uNd[0],-4.,84.,1.9,15.);needle(col,px-off,vec2(${DIAL.speed[0]},${DIAL.speed[1]}.),uNd[1],-4.,84.,1.9,15.);
    col+=env(reflect(-V,normalize(vec3(.02,.16,.98))),2.4)*.030*t.a;}
  vec2 c2=(px-vec2(${DIC[0]}.,${DIC[1]}.))/vec2(${DIC[2]}.,${DIC[3]}.);if(IN(c2))col=textureGrad(uDic,vec2(c2.x,1.-c2.y),pdx/vec2(${DIC[2]}.,${DIC[3]}.),pdy/vec2(${DIC[2]}.,${DIC[3]}.)).rgb*uGlow*.95+vec3(.0010,.0013,.0018)+env(reflect(-V,normalize(vec3(.02,.16,.98))),2.4)*.022;
  vec2 c3=(px-vec2(${SCR[0]},${SCR[1]}.))/vec2(${SCR[2]}.,${SCR[3]}.);if(IN(c3))col=textureGrad(uScr,vec2(c3.x,1.-c3.y),pdx/vec2(${SCR[2]}.,${SCR[3]}.),pdy/vec2(${SCR[2]}.,${SCR[3]}.)).rgb*uGlow*.78+vec3(.0008,.0011,.0017)+env(reflect(-V,normalize(vec3(-.10+c3.x*.03,.14,.98))),1.6)*.060;
  vec2 c4=(px-vec2(${LB[0]}.,${LB[1]}.))/vec2(${LB[2]}.,${LB[3]}.);if(IN(c4)){vec4 t=textureGrad(uLab,vec2(c4.x,1.-c4.y),pdx/vec2(${LB[2]}.,${LB[3]}.),pdy/vec2(${LB[2]}.,${LB[3]}.));col+=t.rgb*t.a*uGlow*.70;}}
  gl_FragColor=vec4(col,A);}`;
// pillar (SIDE 1), door (SIDE 2): the photo where it saw them, matching hide where it did not
const SIDEF = `void main(){vec2 px=toPx(vP);bool ahead=toCam(vP-HOME).z<-.10;vec2 uv=(px+uPad)/uSize;uv.y=1.-uv.y;float da=texture2D(uDashA,uv).r,w=1.,A=1.;vec3 V=normalize(uEyeT-vP),N=normalize(gl_FrontFacing?vN:-vN);
  float Lp=px.y<0.?60.+.5*px.y:px.y<350.?60.+px.y*.443:215.+(px.y-350.)*.015;
#if SIDE==1
  w=smoothstep(-250.,-170.,px.y)*smoothstep(566.,548.,px.y)*smoothstep(462.,446.,px.y+max(px.x-330.,0.)*.12);A=px.y>-240.&&px.y<446.&&px.x>Lp+90.?da:smoothstep(-1.5,1.5,px.x-Lp);
#elif SIDE==2
  w=ahead?smoothstep(-70.,30.,px.x)*smoothstep(316.,296.,px.x)*smoothstep(872.,850.,px.y)*smoothstep(-4.,4.,px.y-(608.-.2465*px.x)):0.;
#endif
#if SIDE==2
  // further back the modelled door takes over
  if(!ahead||px.x<-70.)discard;
#endif
  if(uMask>.5){if(A<.99)discard;gl_FragColor=vec4(0.);return;}A=edge(A);if(A<.01)discard;
  vec3 near=textureLod(uDash,(vec2(clamp(px.x,40.,280.),uSize.y-clamp(px.y,SIDE==1?40.:640.,SIDE==1?400.:840.)-uPad.y)+vec2(uPad.x,0.))/uSize,5.5).rgb;
  vec3 raw=mix(SIDE==1?vec3(.0155,.0150,.0148):vec3(.0125,.0127,.0135),texture2D(uDash,uv).rgb,w);const vec3 lw=vec3(.33);float lum=dot(raw,lw);vec2 e=vec2(1.5/uSize.x,0.),f=vec2(0.,1.5/uSize.y);
  vec2 g=vec2(dot(texture2D(uDash,uv+e).rgb,lw)-dot(texture2D(uDash,uv-e).rgb,lw),dot(texture2D(uDash,uv+f).rgb,lw)-dot(texture2D(uDash,uv-f).rgb,lw))/(lum+.012)*w;vec3 G=N;N=normalize(N+(vec3(g.x*.7,-g.y*.0,g.x*.7)+vec3(0.,g.y,0.))*.34);
  float cr;vec3 h=hide(vP,G,24.,cr);N=normalize(N-h*.8*(1.-w));float ao=1.-cr*.25*(1.-w);
#if SIDE==2
  // door top catches light, the pocket under the armrest does not
  ao*=mix(1.,.35,smoothstep(1.17,1.02,vP.y))*mix(.55,1.,smoothstep(-.035,-.16,vP.z));
  float ln=0.*(1.-w)*smoothstep(-.86,-.80,vP.z-px.x*0.);raw=mix(raw,vec3(.060),ln);lum=dot(raw,lw);
#endif
  float met=smoothstep(.16,.42,lum)*smoothstep(.62,.30,max(raw.r,max(raw.g,raw.b))-min(raw.r,min(raw.g,raw.b)));vec3 alb=open(mix(raw,vec3(lum)*vec3(1.01,1.,.98),.35+.40*met));
  vec3 Li=lights(vP,N,V,20.,smoothstep(.03,.25,lum)*.7,ao,0.)+spill(vP,N);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 col=alb*Li+alb*env(R,3.4)*met*3.*ao+env(R,4.8)*(.010+.10*fr)*(1.-met)*smoothstep(.006,.05,lum)*ao;
  gl_FragColor=vec4(col,A);}`;
const WHEELF = `varying vec2 vU;uniform mat4 uLocal;void main(){vec2 wu=vU;float a=texture2D(uWheelA,wu).r;if(uMask>.5){if(a<.99)discard;gl_FragColor=vec4(0.);return;}float A=edge(a);if(A<.01)discard;
  vec3 w=texture2D(uWheel,wu,-.7).rgb;{vec3 sf=texture2D(uWheel,wu,1.5).rgb;w=clamp(w+(w-sf)*.6,w*.6,w*1.6+.004);}const vec3 lw=vec3(.33);vec2 wl=wu-.5;float r=length(wl),lum=dot(w,lw);float rim=smoothstep(.394,.408,r);vec3 V=normalize(uEyeT-vP);
  float s=clamp((r-.450)/.048,-1.,1.);vec2 o=wl/max(r,1e-3);vec3 nl=mix(normalize(vec3(wl.x*1.1,wl.y*.8,.92)),vec3(o*s,sqrt(1.-s*s*.96)),rim);
  float px=1.4/1254.;vec2 g=vec2(dot(texture2D(uWheel,wu+vec2(px,0.)).rgb,lw)-dot(texture2D(uWheel,wu-vec2(px,0.)).rgb,lw),dot(texture2D(uWheel,wu+vec2(0.,px)).rgb,lw)-dot(texture2D(uWheel,wu-vec2(0.,px)).rgb,lw))/(lum+.03);nl.xy+=clamp(g,-1.,1.)*.22;
  vec3 N=normalize(mat3(uLocal)*nl);float ao=mix(mix(.55,1.,smoothstep(.37,.20,r)),mix(.6,1.,smoothstep(-.95,-.2,-abs(s)+.0)+.4),rim);ao=min(ao,1.);
  float metal=smoothstep(.22,.42,lum)*(1.-rim*.6)*step(abs(w.r-w.b),.25);vec3 a0=open(w);vec3 Li=lights(vP,N,V,mix(14.,30.,metal),mix(.30,.9,metal),ao,0.);
  vec3 R=reflect(-V,N);float fr=.04+.55*pow(1.-max(dot(N,V),0.),4.);
  vec3 c=a0*Li+a0*metal*(env(R,3.)*2.2+env(normalize(R+vec3(0.,.3,-.2)),4.5)*1.1);c+=env(R,mix(3.6,4.6,1.-rim))*fr*(1.-metal)*(.35+lum*4.)*mix(.6,2.1*smoothstep(1.,.80,abs(s)),rim);
  float up=pow(max(dot(N,normalize(vec3(0.,.80,-.60))),0.),2.5);c+=rim*smoothstep(1.,.80,abs(s))*up*(uAmb*.10+uBounce*.10+uFill*.006)*(.6+.8*lum*4.);
  // lit from behind by the gauges: a thin edge along the inside of the rim
  c+=uWarm*uGlow*rim*pow(clamp(1.-dot(N,V),0.,1.),3.)*smoothstep(.0,.35,vP.y-1.239)*.9;
  vec2 pd=abs(wl);float pod=step(.225,pd.x)*step(pd.x,.405)*step(-.036,wl.y)*step(wl.y,.082);c+=pod*smoothstep(.55,.80,min(w.r,w.b))*uGlow*vec3(.34,.37,.42);
  gl_FragColor=vec4(c,A);}`;
// work gloves and jacket sleeves: grain, seams and folds belong to the part, so they ride along with it
const VSQ = VS.replace('varying vec2 vU;', 'varying vec2 vU;varying vec3 vQ,vM;').replace('vU=uv;', 'vU=uv;vQ=position;vM=normal;');
// letting go of the rim: fingers unroll from behind it and the thumb lifts off the front
const VSH = VSQ.replace('varying vec3 vQ,vM;', `varying vec3 vQ,vM;uniform float uOpen,uSg;
vec3 loose(vec3 p){p.x*=uSg;float f=atan(p.z,p.x),l=length(p.xz);if(f<0.){float g=f*(1.-.52*uOpen);l+=uOpen*.0075*smoothstep(0.,-1.6,f);p.xz=vec2(cos(g),sin(g))*l;}else p.z+=uOpen*.021*smoothstep(.026,-.002,p.x)*smoothstep(-.012,.030,p.y);p.x*=uSg;return p;}
vec3 looseN(vec3 p,vec3 n){if(uOpen<.01)return n;vec3 a=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):vec3(1.,0.,0.)),b=cross(n,a);vec3 o=loose(p);return normalize(cross(loose(p+a*.002)-o,loose(p+b*.002)-o));}`).replace('uLocal*vec4(position,1.)', 'uLocal*vec4(loose(position),1.)').replace('mat3(uLocal)*normal', 'mat3(uLocal)*looseN(position,normal)');
const GLOVEF = `varying float vO;varying vec3 vQ,vM;uniform mat4 uLocal;uniform float uSg;
void main(){if(uMask>.5){gl_FragColor=vec4(0.);return;}vec3 V=normalize(uEyeT-vP),N=normalize(vN),M=normalize(vM);if(!gl_FrontFacing){N=-N;M=-M;}vec3 q=vec3(vQ.x*uSg,vQ.yz),alb;float ao=vO,cr=0.,gloss=20.,shine=.75;
#ifdef SLEEVE
  // waxed canvas
  float a=atan(vQ.z,vQ.x);vec2 w=vec2(a*42.,vQ.y*265.)*2.2;vec2 f=fwidth(w);float k=smoothstep(1.6,.5,max(f.x,f.y));vec2 t=sin(w*3.14159);float weave=t.x*t.y;float wear=texture2D(uNz,vec2(a*.35,vQ.y*1.3)).r-.5;
  alb=vec3(.0190,.0200,.0222)*(1.+wear*.7+weave*.22*k);vec4 cn=texture2D(uNz,vec2(a*.45,vQ.y*1.1));N=normalize(N+vec3(cn.g-.5,cn.b-.5,cn.r-.5)*.45+vec3(t.x,t.y,0.)*.10*k);float hem=smoothstep(.0035,.0010,abs(vQ.y-.040));alb*=1.-.55*hem;ao*=.75+.25*smoothstep(-.02,.05,vQ.y);gloss=9.;shine=.10;
  float st=smoothstep(.0016,.0006,abs(vQ.y-.048))*step(.35,fract(a*20.));alb+=vec3(.035,.036,.036)*st*k;
#else
  vec3 h=hide(vQ,M,17.,cr);float wear=texture2D(uNz,vQ.zy*5.+vQ.x*3.).r-.5,scuff=smoothstep(.58,.80,texture2D(uNz,vQ.yz*9.+vQ.x*7.).a);
  alb=mix(vec3(.0460,.0345,.0265),vec3(.0800,.0640,.0500),scuff*.55)*(1.+wear*.7);vec4 c1=texture2D(uNz,vQ.zy*4.3+vQ.x*2.),c2=texture2D(uNz,vQ.yz*11.+vQ.x*6.);N=normalize(N+mat3(uLocal)*(vec3(c1.g-.5,c1.b-.5,c1.r-.5)*.55+vec3(c2.g-.5,c2.b-.5,c2.a-.5)*.40)*(1.+wear));
  // three raised lines on the back of the hand, a welt round the thumb, and the cuff
  float back=smoothstep(.030,.036,q.x)*smoothstep(-.006,.006,q.z)*smoothstep(.074,.062,q.z);float ln=1e3;for(int i=-1;i<=1;i++){float y0=float(i)*.0205+.004-(q.z-.01)*(.16+float(i)*-.10);ln=min(ln,abs(q.y-y0));}
  float dash=step(.32,fract(q.z*190.));float seam=smoothstep(.0011,.0004,ln)*back,ridge=smoothstep(.0045,.0008,ln)*back;float md=dot(q-vec3(.056,-.034,.083),vec3(.246,-.443,.862));float cf=smoothstep(.0012,.0004,abs(md-.006))*step(.32,fract(atan(q.y+.04,q.x-.056)*9.));
  float bind=smoothstep(.010,.012,md);alb=mix(alb,vec3(.0220,.0205,.0195),bind);alb=mix(alb,vec3(.115,.110,.100),max(seam*dash,cf)*.8);ao*=1.-.35*(ridge-seam)-.35*smoothstep(.003,.0,abs(md-.011));N=normalize(N-mat3(uLocal)*h*(.75+wear)*(1.-bind*.6));ao*=1.-cr*.30;
#endif
  vec3 Li=lights(vP,N,V,gloss,shine,ao,0.)+spill(vP,N);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),4.);vec3 c=alb*(Li*1.9+(uFill*.150+uWarm*uGlow*.36)*(.45+.55*max(N.y*.5+N.z*.5,0.))*ao)+env(R,4.4)*(.016+.13*fr)*ao;
  // the lit gauges and the radio screen catch the edges of the hands and sleeves
  {vec3 a=vec3(-.435,1.265,-.700)-vP,b=vec3(-.050,1.300,-.690)-vP;float da=dot(a,a),db=dot(b,b),rim=.35+1.9*pow(1.-max(dot(N,V),0.),2.);
#ifdef SLEEVE
  const float kg=.85;
#else
  const float kg=6.;
#endif
  c+=kg*uGlow*(alb+.006)*rim*ao*(vec3(.95,.72,.62)*(max(dot(N,a)*inversesqrt(da),0.)+.10)*.0105/(da+.012)+vec3(.45,.66,1.)*(max(dot(N,b)*inversesqrt(db),0.)+.08)*.0100/(db+.02));}
  gl_FragColor=vec4(c,1.);}`;
// everything the photo never saw
const SHELLF = `varying float vO;uniform vec3 uC;uniform float uR,uM,uG,uFab;
#ifdef SEAT
// sewn leather: a seam is a valley with a row of thread either side. x how deep, y which way it slopes, z thread
vec3 sew(float d,float along){float a=abs(d),th=smoothstep(.0011,.0005,abs(a-.0062))*step(.30,fract(along*125.));return vec3(exp(-a*a/.00003),-sign(d)*smoothstep(.0,.004,a)*exp(-a*a/.00012),th);}
#endif
#ifdef FITTED
// thread: x how deep the seam, y its slope, z the stitches either side
vec3 sew(float d,float along){float a=abs(d),th=smoothstep(.0011,.0005,abs(a-.0058))*step(.30,fract(along*118.));return vec3(exp(-a*a/.000022),-sign(d)*smoothstep(.0,.003,a)*exp(-a*a/.00010),th);}
#endif
void main(){
#ifdef CLIPPED
  if(toCam(vP-HOME).z<-.10&&toPx(vP).x>-70.)discard;
#endif
  if(uMask>.5){gl_FragColor=vec4(0.);return;}vec3 V=normalize(uEyeT-vP),N=normalize(vN);float ao=vO*mix(vO,1.,.35),cr=0.;vec3 G=N,alb=uC;float wear=texture2D(uNz,(abs(G.x)>.6?vP.zy:abs(G.y)>.6?vP.xz:vP.xy)*3.1).r-.5;
  if(uG>0.){vec3 h=hide(vP,G,26.,cr);N=normalize(N-h*uG*(1.5+wear));ao*=1.-cr*.30*uG;alb*=1.+wear*.25;}
  if(uFab>0.){float w=h12(floor((abs(G.y)>.5?vP.xz:abs(G.x)>.5?vP.zy:vP.xy)*900.));alb*=.88+.24*w+.2*wear;}
#ifdef SEAT
  float mid=vP.z<.36?.5:abs(vP.x)<.23?0.:.46,sx=abs(vP.x)-mid,bw=vP.z<.36?.142:.128,near=smoothstep(.0014,.0004,max(fwidth(vP.x),max(fwidth(vP.y),fwidth(vP.z))));bool sit=vP.y<.955&&G.y>.35,rest=vP.y>.90&&vP.y<1.505&&abs(G.z)>.45;
  if(sit||rest){float u=sit?vP.z:vP.y,zz=sit?.118:.122;vec3 s1=sew(abs(sx)-bw,u);float in_=smoothstep(bw,bw-.004,abs(sx)),row=(fract(u/zz+.18)-.5)*zz;vec3 s2=sew(row,vP.x)*in_*(rest&&G.z>.0?0.:1.);if(rest&&G.z>0.){s1*=0.;in_=0.;}
    float pad=in_*sin((row/zz+.5)*3.14159);vec3 ax=vec3(1.,0.,0.)*sign(sx),ay=sit?vec3(0.,0.,1.):vec3(0.,1.,0.);N=normalize(N+ax*s1.y*.55+ay*(s2.y*.55-(row/zz)*.34*in_)+ax*(sx*sign(sx)/bw-.5)*0.);ao*=(1.-.72*s1.x)*(1.-.62*s2.x)*(.86+.14*pad);
    vec2 pf=vec2(vP.x,u)*vec2(150.);pf.x+=.5*step(.5,fract(pf.y*.5));float hole=smoothstep(.24,.14,length(fract(pf)-.5))*in_*step(.010,abs(row))*step(abs(sx),bw-.012)*near;alb*=1.-.75*hole;ao*=1.-.4*hole;alb=mix(alb,vec3(.105,.103,.098),max(s1.z,s2.z)*.75*near);}
#endif
  float rgh=uR,met=uM;
#ifdef FITTED
  { // sewn seams, a brushed metal inlay with a bright edge, and leather above and below it
    float nr=smoothstep(.0022,.0006,max(fwidth(vP.x),max(fwidth(vP.y),fwidth(vP.z))));bool dash=vP.x>.20&&vP.z<-.70&&G.z>.25,door=abs(vP.x)>.80&&abs(G.x)>.45&&vP.z>-1.02&&vP.z<-.055,top=G.y>.55&&vP.x>.14&&vP.z<-.80&&vP.z>-1.1;
    if(dash||door){float al=dash?vP.x:vP.z,y=vP.y;vec2 c=dash?vec2(.527,1.166):vec2(-.555,1.283),h=dash?vec2(.208,.0125):vec2(.400,.0105);float d=box(vec2(al,y)-c,h,h.y*.8);
      vec3 st=sew(y-(dash?1.2215:1.226),al)*step(dash?.32:-.95,al)*step(al,dash?.735:-.165);if(!dash)st+=sew(y-1.012,al)*step(-.52,al)*step(al,-.09)*step(abs(vP.x),.80);
      N=normalize(N+vec3(0.,st.y*.6,0.));ao*=1.-.7*st.x;alb=mix(alb,vec3(.115,.112,.106),st.z*.8*nr);
      float in_=smoothstep(.0007,-.0007,d),lip=in_*smoothstep(-.0034,-.0016,d),gap=smoothstep(.0030,.0004,abs(d-.0010))*(1.-in_);ao*=1.-.75*gap;
      if(in_>0.){float br=texture2D(uNz,vec2(al*1.7,y*47.)).r-.5,b2=texture2D(uNz,vec2(al*.6+.3,y*160.)).a-.5;alb=mix(alb,mix(vec3(.120,.121,.124)*(1.+br*.5+b2*.35),vec3(.42,.43,.44),lip),in_);met=mix(met,1.,in_);rgh=mix(rgh,mix(.36+br*.12,.16,lip),in_);vec3 up=vec3(0.,1.,0.);N=normalize(mix(N,G,in_*.9)+up*((y-c.y)/h.y*.34+br*.07)*in_+up*lip*sign(y-c.y)*.6);ao=mix(ao,1.,in_*.5);}}
    if(top){vec3 st=sew(vP.z+.905+.03*smoothstep(.5,.9,vP.x),vP.x);N=normalize(N+vec3(0.,0.,st.y*.6));ao*=1.-.7*st.x;alb=mix(alb,vec3(.115,.112,.106),st.z*.8*nr);}
  }
#endif
  float sh=1.-rgh;vec3 Li=lights(vP,N,V,mix(6.,60.,sh*sh),sh*.5,ao,0.)+spill(vP,N);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),5.);vec3 F0=mix(vec3(.04),alb,met);
  vec3 c=alb*(1.-met*.6)*Li*1.1+env(R,mix(5.2,2.6,sh))*(F0*mix(1.,2.2,met)+(1.-F0)*fr*.35*sh)*sh*ao;gl_FragColor=vec4(c,1.);}`;
// rear-view mirror: matte housing, slim gloss bezel with its three buttons, and glass that reflects the back window
const MIRF = `varying vec2 vU;varying float vB;uniform vec3 uMN,uMC;
void main(){if(uMask>.5){gl_FragColor=vec4(0.);return;}vec3 V=normalize(uEyeT-vP),N=normalize(gl_FrontFacing?vN:-vN);
  if(vB>1.5){vec3 o=vP-uMC;vec3 n=normalize(uMN+.22*(o-uMN*dot(o,uMN)));vec3 r=reflect(-V,n);vec2 u=.5+.5*vec2(-r.x,r.y+.035*r.z)/max(r.z,.05)/vec2(.60,.231);vec3 c=min(texture2D(uMir,clamp(u,.004,.996)).rgb,vec3(9.));
    // the back glass, with the dark roof and pillars round it
    vec2 q=vP.xy+r.xy*((1.12-vP.z)/max(r.z,.05))-vec2(0.,1.575);float d=box(q,vec2(.640,.185),.06);vec3 cabin=vec3(.0012)+uFill*.010*smoothstep(.25,.0,d);c=mix(c*1.8+uAmb*.12,cabin,smoothstep(-.005,.005,d));c+=(uFill*.03+uAmb*.2)*smoothstep(.012,.0,abs(d-.012))*.35;
    gl_FragColor=vec4(c*vec3(.88,.95,.98),1.);return;}
  float cr,gl=step(.5,vB);vec3 h=hide(vP,N,30.,cr);N=normalize(N-h*.5*(1.-gl));vec3 c=mix(vec3(.0105),vec3(.0045),gl)*lights(vP,N,V,mix(14.,60.,gl),mix(.4,1.2,gl),1.,0.);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),4.);c+=env(R,mix(4.6,3.,gl))*mix(.010+.05*fr,.035+.25*fr,gl);
  if(gl>.5){float aa=max(fwidth(vU.x),1e-5);for(int i=-1;i<=1;i++){vec2 b=vU-vec2(float(i)*.0235,-.0338);float d=box(b,vec2(.0080,.0030),.0028);c=mix(c,vec3(.0035)+uFill*.010,smoothstep(aa,-aa,d));vec3 k=i==0?vec3(.06,.16,.50):i==1?vec3(.55,.05,.03):vec3(.30,.34,.38);c+=k*uGlow*.35*smoothstep(aa,-aa,abs(length(b)-.0013)-.0004);}}
  gl_FragColor=vec4(c,1.);}`;
// light on things outside the glass: sky, the lit road ahead, street lamps, oncoming headlights
const OUTSIDE = `vec3 outside(vec3 P,vec3 N,vec3 V,float gloss,float shine){vec3 c=uAmb*(1.5+.9*N.y)+uAur*.5*max(N.y,0.)+uBounce*(.85*max(dot(N,vec3(0.,.28,-.96))+.10,0.)+.10*max(-N.y,0.)+.05)+uFill*.16*(.35+.65*max(dot(N,V),0.));
  for(int i=0;i<LAMPS;i++){if(uKC[i].r+uKC[i].b<=0.)continue;vec3 L=uKP[i]-P;float d2=dot(L,L);L*=inversesqrt(d2);vec3 e=uKC[i]/(d2+3.)*LAMP*.34;c+=e*(max(dot(N,L)+.08,0.)+shine*pow(max(dot(N,normalize(L+V)),0.),gloss));}
  for(int i=0;i<2;i++){if(uOT[i].w<=.5)continue;vec3 L=uOT[i].xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);c+=HCOL*uOT[i].w/(d2+8.)*ONC*(max(dot(N,L)+.10,0.)*.8+shine*pow(max(dot(N,normalize(L+V)),0.),gloss));}return c;}
`;
// door mirrors: grained black housing, dark recess, and glass that really reflects what is behind
const SIDEMIRF = OUTSIDE + `varying vec2 vU;varying float vB;uniform vec3 uMN,uMC,uMX;uniform float uSg,uCv;uniform sampler2D uMk;
vec3 road(vec3 r,float lod){vec2 u=.5+.5*vec2(-r.x,r.y+.035*r.z)/max(r.z,.05)/vec2(.60,.231);return min(textureLod(uMir,clamp(u,.004,.996),lod).rgb,vec3(9.));}
void main(){if(uMask>.5){gl_FragColor=vec4(0.);return;}vec3 V=normalize(uEyeT-vP),N=normalize(gl_FrontFacing?vN:-vN);
  if(vB>1.5){vec3 o=vP-uMC;vec3 n=normalize(uMN+uCv*(o-uMN*dot(o,uMN)));vec3 r=reflect(-V,n);vec3 c=road(r,0.);
    // the truck's own flank fills the inner edge
    float t=(uSg*.992-vP.x)/(abs(r.x)<1e-4?1e-4:r.x);vec3 q=vP+r*t;if(t>0.&&q.z>-.95&&q.z<3.02){float cab=step(q.z,1.16),top=mix(1.345,1.80-.10*smoothstep(.6,1.16,q.z),cab);if(q.y<top&&q.y>.46){vec3 back=road(vec3(-r.x,r.y,r.z),2.);
        float glass=cab*step(1.375,q.y)*step(q.y,1.73)*step(.03,abs(q.z+.02));vec3 bn=normalize(vec3(uSg,(q.y>1.18?.30:q.y>.95?-.10:-.28),.10));vec3 b=uPaint*outside(q,bn,-r,60.,.3)*(.30+.45*smoothstep(.55,1.3,q.y))+back*(.05+.20*smoothstep(.3,.0,abs(r.x)));
        b*=1.-.65*(smoothstep(.007,.002,abs(q.z+.02))+smoothstep(.007,.002,abs(q.z-1.16)))*step(q.y,1.37);b=mix(b,back*.42+uAmb*.2,glass);b=mix(b,vec3(.004)+back*.06,smoothstep(.60,.57,q.y));float h=box(vec2(q.z-.72,q.y-1.17),vec2(.10,.020),.016);b=mix(b,vec3(.10)*outside(q,vec3(uSg,.5,0.),-r,40.,1.)+back*.35,smoothstep(.004,-.004,h));c=b;}}
    c*=vec3(.80,.88,.93);vec2 k=(vU-vec2(540.,190.))/vec2(520.,330.);vec4 m=texture2D(uMk,vec2(k.x,1.-k.y));c=mix(c,vec3(.018)+c*.25,m.a*.8);
    float fn=texture2D(uNz,vU*.004).r;float ed=smoothstep(0.,1.,length((vU-vec2(805.,356.))/vec2(262.,172.))-.78+(fn-.5)*.35);c=mix(c,vec3(dot(c,vec3(.33)))*.7+uAmb*1.3,ed*.38);gl_FragColor=vec4(c*1.25+uAmb*.08,1.);return;}
  float cr;vec3 h=hide(vP,N,34.,cr);float blk=step(.5,vB);N=normalize(N-h*.55*(1.-blk));
  // the joint between the fixed arm and the folding part
  float a=1e3,t;a=min(a,seg(vU,vec2(394.,280.),vec2(428.,312.),t));a=min(a,seg(vU,vec2(428.,312.),vec2(457.,414.),t));a=min(a,seg(vU,vec2(457.,414.),vec2(528.,418.),t));a=min(a,seg(vU,vec2(528.,418.),vec2(585.,436.),t));float seam=smoothstep(2.6,.8,a)*(1.-blk);
  vec3 alb=mix(vec3(.0195,.0197,.0205)*(1.-cr*.25),vec3(.0042),blk);float n=texture2D(uNz,vP.xz*7.).r*.6+texture2D(uNz,vP.xz*29.).a*.4;float sn=(1.-blk)*smoothstep(.50,.62,n+N.y*.55-.38)*smoothstep(.35,.75,N.y)*step(vU.y,400.);alb=mix(alb,vec3(.62,.68,.76),sn);
  float fr=pow(1.-max(dot(N,V),0.),4.);vec3 c=alb*outside(vP,N,V,mix(16.,50.,blk),1.4*(1.-sn))*(1.-.75*seam)+(uAmb*.5+uBounce*.10)*fr*.16*(1.-sn);gl_FragColor=vec4(c,1.);}`;
// wipers: placed on the curved glass by the vertex shader, one angle for the whole arm
const WIPV = `varying vec3 vP,vN;varying vec2 vU;varying float vB,vS;attribute float aBack;uniform float uPh,uLip,uFlex,uSpan,uN;uniform vec2 uPiv;
vec3 surf(vec2 g){float k=g.y/1.8,xw=.932-k*.385;float q=g.x/xw;return vec3(g.x,1.33+k,-(1.305-k*1.5-.135*(1.-.7*max(k,0.))*q*q));}
void main(){vec3 q=position;float far=q.x/.7,ph=uPh-uFlex*far*far-uSpan*(float(gl_InstanceID)/uN);float c=cos(ph),s=sin(ph);if(aBack>1.5)q.y+=uLip*.0032*(1.-min(q.z/.0062,1.));vec2 g=uPiv+vec2(q.x*c-q.y*s,q.x*s+q.y*c);vec3 S=surf(g),ex=normalize(surf(g+vec2(.004,0.))-S),n=normalize(cross(ex,surf(g+vec2(0.,.004))-S)),ey=cross(n,ex);
  vP=S+n*q.z;vN=ex*(normal.x*c-normal.y*s)+ey*(normal.x*s+normal.y*c)+n*normal.z;vU=uv;vB=aBack;vS=q.y;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(vP,1.);}`;
const WIPF = OUTSIDE + `varying vec2 vU;varying float vB,vS;uniform float uSolid;void main(){vec3 V=normalize(uEyeT-vP),N=normalize(vN);float rub=step(1.5,vB),arm=step(vB,.5);
  vec3 alb=mix(mix(vec3(.0115,.0117,.0124),vec3(.0190,.0193,.0205),arm),vec3(.0050),rub);
  // rime where the blade never bends, thin and broken up
  float n=texture2D(uNz,vec2(vU.x*5.,vS*22.)).r*.62+texture2D(uNz,vec2(vU.x*23.,vS*60.)).a*.38;float ice=(1.-rub)*smoothstep(.56,.80,n)*smoothstep(.75,.15,dot(N,V))*.30;alb=mix(alb,vec3(.20,.225,.26),ice);
  float fr=pow(1.-abs(dot(N,V)),3.);vec3 c=alb*outside(vP,N,V,mix(26.,60.,arm),mix(1.1,2.6,arm)*(1.-rub)*(1.-ice))+(uBounce*.16+uAmb*.45)*fr*mix(.13,.24,arm)*(1.-rub*.6);
  // meltwater on the plastic: broken highlights from the lit road ahead and the lamps
  float wet=smoothstep(.42,.66,texture2D(uNz,vec2(vU.x*9.,vS*40.)).a);vec3 R=reflect(-V,N);c+=uBounce*(.035+.10*wet)*smoothstep(.15,.95,dot(R,vec3(0.,-.10,-.99)))*(1.-rub*.5)*(1.-ice);
  // snow packed around the joint and the foot of the arm
  float pk=smoothstep(.055,.0,abs(vU.x-.425))*.8+smoothstep(.09,.0,vU.x)*.9+smoothstep(.03,.0,.70-vU.x)*.5;float sn=(1.-rub)*smoothstep(.56,.84,n+pk*.24)*smoothstep(-.2,.6,N.y)*mix(.35,1.,step(.99,uSolid));c=mix(c,vec3(.50,.55,.62)*outside(vP,N,V,8.,0.)*.42,sn*.8);
  gl_FragColor=vec4(c,uSolid);}`;
// dotted border baked into the glass, and the dash faintly mirrored in it
const PANEF = `varying vec3 vQ;void main(){if(uMask>.5)discard;float top=(1.7060-vP.y)*1.8,xw=(vP.x<0.?.918:.868)-(vP.y-1.33)*.385;float d=min(top,xw-abs(vP.x));if(d<-.03)discard;vec2 g=vec2(vP.x,(vP.y-1.33)*1.8)*170.;float dots=smoothstep(.04,-.04,length(fract(g)-.5)-.60*smoothstep(.036,.008,d));float a=max(dots*step(d,.036),smoothstep(.010,.006,d));
  vec3 add=vec3(0.);vec2 px=toPx(vP);if(px.y<430.&&px.x>280.){vec2 r=vec2((px.x-895.)*.86+895.,640.+(330.-px.y)*1.05);vec2 q=(r-vec2(${CL[0]}.,${CL[1]}.))/vec2(${CL[2]}.,${CL[3]}.);if(IN(q)){vec4 t=textureLod(uClus,vec2(q.x,1.-q.y),4.);add+=t.rgb*t.a*.010;}
    vec2 k=(r-vec2(${DIC[0]}.,${DIC[1]}.))/vec2(${DIC[2]}.,${DIC[3]}.);if(IN(k))add+=textureLod(uDic,vec2(k.x,1.-k.y),4.6).rgb*.011;vec2 s=(vec2((px.x-1590.)*.86+1590.,575.+(330.-px.y)*1.05)-vec2(${SCR[0]},${SCR[1]}.))/vec2(${SCR[2]}.,${SCR[3]}.);if(IN(s))add+=textureLod(uScr,vec2(s.x,1.-s.y),5.).rgb*.012;}
  gl_FragColor=vec4(vec3(.0011)*a+add*uGlow*(1.-a),a);}`;
TB.makeCab = async function () {
  const Q = window.PHOTO, [dash, dashA, wheel, wheelA] = await Promise.all([image(Q.dash, true), image(Q.dashA, false, 1), image(Q.wheel, true), image(Q.wheelA, false, 1)]); Q.dash = Q.dashA = Q.wheel = Q.wheelA = '';
  const root = new THREE.Group(), out = { root, eye: new THREE.Vector3(...EYE), pitch: PITCH, paint: new THREE.Vector3() };

  // ---------- gauge faces ----------
  const cc = canvas(Math.round(CL[2] * CK), Math.round(CL[3] * CK)), g = cc.getContext('2d'); g.scale(CK, CK); g.translate(-CL[0], -CL[1]);
  const num = (t, x, y, s, col = WHITE, w = 700) => { g.save(); g.translate(x, y + s * .06); g.scale(1.10, 1); g.fillStyle = col; g.font = `${w} ${s}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };
  const tick = (x, y, a, r0, r1, w, col = WHITE) => { const s = Math.sin(a), c = -Math.cos(a); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x + s * r0, y + c * r0); g.lineTo(x + s * r1, y + c * r1); g.stroke(); };
  const big = ([x, y, sw], hi, major, minor, red, each) => {
    g.save(); g.beginPath(); g.arc(x, y, 91.5, (90 + 36) * D2R, (90 - 36) * D2R); g.closePath(); g.clip(); g.fillStyle = '#000'; g.fillRect(x - 100, y - 100, 200, 200);
    const at = (v) => (-sw + 2 * sw * v / hi) * D2R; if (red) { g.strokeStyle = '#d3160c'; g.lineWidth = 4.2; g.beginPath(); g.arc(x, y, 87.2, at(red[0]) - Math.PI / 2, at(red[1]) - Math.PI / 2); g.stroke(); }
    const n = Math.round(hi / minor), k = Math.round(major / minor); for (let i = 0; i <= n; i++) { const M = i % k === 0, h = i % (k / 2) === 0, v = i * minor; tick(x, y, at(v), M ? 79 : h ? 82 : 84.5, 89.5, M ? 2.7 : h ? 1.5 : 1.0, red && v > red[0] + 1e-6 && !M ? '#ff5238' : WHITE); if (M) { const a = at(v); each(v, x + Math.sin(a) * 65, y - Math.cos(a) * 65); } }
    g.restore(); return at; };
  const at = {}; at.tach = big(DIAL.tach, 6, 1, .125, [5.2, 6], (v, x, y) => num(v, x, y, 17)); num('RPM', 697, 623, 9.5); num('x1000', 697, 632, 7.4);
  at.speed = big(DIAL.speed, 140, 20, 2.5, null, (v, x, y) => num(v, x, y, 15)); num('MPH', 1097, 632, 9.5);
  const icon = { oil: (x, y) => { g.beginPath(); g.moveTo(x - 7, y - 1); g.lineTo(x + 3, y - 1); g.lineTo(x + 8, y - 4); g.moveTo(x + 4, y - 1); g.lineTo(x + 2.5, y + 4); g.lineTo(x - 5, y + 4); g.lineTo(x - 7, y - 1); g.moveTo(x - 2, y - 1); g.lineTo(x - 2, y - 3.5); g.moveTo(x - 4, y - 3.5); g.lineTo(x, y - 3.5); g.stroke(); g.beginPath(); g.arc(x + 9, y + 1, 1, 0, 7); g.fill(); },
    temp: (x, y) => { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 1); g.moveTo(x, y - 5); g.lineTo(x + 3, y - 5); g.moveTo(x, y - 2.4); g.lineTo(x + 3, y - 2.4); g.moveTo(x - 7, y + 4.5); g.quadraticCurveTo(x - 3.5, y + 2.5, x, y + 4.5); g.quadraticCurveTo(x + 3.5, y + 6.5, x + 7, y + 4.5); g.stroke(); g.beginPath(); g.arc(x, y + 1.6, 1.6, 0, 7); g.fill(); },
    fuel: (x, y) => { g.strokeRect(x - 5, y - 5, 6.5, 10); g.fillRect(x - 3.6, y - 3.6, 3.7, 3); g.beginPath(); g.moveTo(x + 1.5, y); g.lineTo(x + 3.5, y); g.lineTo(x + 3.5, y + 3.5); g.lineTo(x + 5.6, y + 3.5); g.lineTo(x + 5.6, y - 2); g.lineTo(x + 3.4, y - 4.4); g.stroke(); },
    volt: (x, y) => { g.strokeRect(x - 6, y - 3, 12, 7.5); g.beginPath(); g.moveTo(x - 3.7, y - 3); g.lineTo(x - 3.7, y - 5); g.moveTo(x + 3.7, y - 3); g.lineTo(x + 3.7, y - 5); g.moveTo(x - 4.2, y + .8); g.lineTo(x - 1.4, y + .8); g.moveTo(x + 1.4, y + .8); g.lineTo(x + 4.2, y + .8); g.moveTo(x + 2.8, y - .6); g.lineTo(x + 2.8, y + 2.2); g.stroke(); } };
  const SW = 47, RNG = { oil: [0, 80, ['0', '40', '80']], temp: [160, 260, ['160', '210', '260'], 2], fuel: [0, 1, ['E', '1/2', 'F'], 0], volt: [9, 19, ['9', '14', '19']] };
  for (const k in SMALL) { const x = SMALL[k], cx = x - 2.6, r = RNG[k]; g.save(); g.beginPath(); g.rect(x - 60, 500, 120, 120); for (const D of [DIAL.tach, DIAL.speed]) { g.moveTo(D[0] + 100, D[1]); g.arc(D[0], D[1], 100, 0, 7); } g.clip('evenodd');
    g.beginPath(); g.roundRect(cx - 41, 520.5, 82, 75, [29, 29, 27, 27]); g.fillStyle = '#000'; g.fill(); g.clip();
    for (let i = 0; i <= 8; i++) { const a = (-SW + 2 * SW * i / 8) * D2R, M = i % 4 === 0; tick(x, 567, a, M ? 34.5 : 37.5, 43, M ? 2 : 1.2, r[3] === 2 && i === 8 || r[3] === 0 && i === 0 ? '#ff3626' : WHITE); }
    r[2].forEach((t, i) => num(t, x + (i - 1) * 25.5, i === 1 ? 540.5 : 552, 9.6)); g.strokeStyle = g.fillStyle = WHITE; g.lineWidth = 1.1; g.lineJoin = g.lineCap = 'round'; icon[k](x + (k === 'fuel' ? 17 : -18), 573); g.restore(); }

  // ---------- control labels ----------
  const lc = canvas(LB[2] * LK, LB[3] * LK), l = lc.getContext('2d'); l.scale(LK, LK); l.translate(-LB[0], -LB[1]); l.lineJoin = l.lineCap = 'round'; l.textAlign = 'center'; l.textBaseline = 'middle'; const ICE = '#dfe8f2';
  const word = (t, x, y, s, w = 600, col = ICE) => { l.fillStyle = col; l.font = `${w} ${s}px ${F}`; l.fillText(t, x, y + s * .06); }, at2 = (x, y, k, fn) => { l.save(); l.translate(x, y); l.scale(k, k); l.strokeStyle = l.fillStyle = ICE; l.lineWidth = 1.5; fn(l); l.restore(); }, path = (c, ...ps) => { c.beginPath(); for (const p of ps) p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); };
  at2(1480, 712, 1, (c) => { c.beginPath(); c.arc(0, .6, 5, -.95, 4.09); c.stroke(); path(c, [[0, -6.5], [0, 0]]); }); word('RADIO', 1541.5, 711.5, 10.2);
  const skip = (s) => (c) => { c.scale(s, 1); c.fillRect(-7.5, -5, 1.7, 10); for (const x of [-5.4, 1]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 6, -5); c.lineTo(x + 6, 5); c.fill(); } }; at2(1588, 711, 1, skip(1)); at2(1633, 711, 1, skip(-1));
  at2(1678, 711, 1, (c) => { path(c, [[-8, 0], [0, -7.5], [8, 0]], [[-5.5, -1], [-5.5, 7], [5.5, 7], [5.5, -1]], [[-1.6, 7], [-1.6, 2], [1.6, 2], [1.6, 7]]); }); word('MENU', 1749, 711.5, 9.4);
  for (const [x, t] of [[1466.5, 'AUTO'], [1751.5, 'SYNC']]) { l.lineCap = 'butt'; for (const [a, b, col] of [[188, 266, '#2458ff'], [274, 352, '#ff2020']]) { l.strokeStyle = col; l.lineWidth = 2.6; l.beginPath(); l.arc(x, 817, 27, a * D2R, b * D2R); l.stroke(); } l.lineCap = 'round'; word('72', x, 809, 14.5, 500); word(t, x, 833.5, 9.4); }
  word('A/C', 1527, 799, 10); const person = (up) => (c) => { c.beginPath(); c.arc(-2, -6, 2.1, 0, 7); c.stroke(); path(c, [[-2, -3], [-2.5, 3], [3.5, 3], [4.8, 7]]); up ? path(c, [[9, -3], [3, -3]], [[5, -5], [2.6, -3], [5, -1]]) : path(c, [[-7, 0], [-7, 6]], [[-9, 4], [-7, 6.4], [-5, 4]]); }; at2(1560, 799, .95, person(1)); at2(1560, 833, .95, person(0));
  at2(1526.5, 833, 1, (c) => { path(c, [[-10, 4], [-10, 1], [-6, 0], [-3, -4], [4, -4], [7, 0], [10, 1], [10, 4], [-10, 4]]); path(c, [[3, 1.6], [-2, 1.6]], [[-.4, .2], [-2.2, 1.6], [-.4, 3]]); });
  at2(1612.5, 806, 1, (c) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.ellipse(2.1, -5, 2.7, 4.4, .5, 0, 7); c.fill(); c.restore(); } }); for (let i = 0; i < 6; i++) { l.fillStyle = i < 3 ? '#ffb13b' : '#56606a'; l.fillRect(1601.4 + i * 4, 826 - Math.abs(i - 2.5) * .25, 2.6, 1.5); }
  const heat = (c, xs, y) => { for (const x of xs) { c.beginPath(); c.moveTo(x, y + 5); c.bezierCurveTo(x - 2.4, y + 2, x + 2.4, y - 1, x, y - 4); c.stroke(); } }; at2(1674, 799, 1, (c) => { c.beginPath(); c.moveTo(-9, -4); c.quadraticCurveTo(0, -8.5, 9, -4); c.lineTo(7, 4); c.quadraticCurveTo(0, 1.5, -7, 4); c.closePath(); c.stroke(); heat(c, [-3.6, 0, 3.6], 3); }); at2(1674, 827, .9, (c) => { c.strokeRect(-8, -6, 16, 10); heat(c, [-3.6, 0, 3.6], 1); }); word('REAR', 1674, 841.5, 7.2);

  const dc = canvas(1038, 750), dg = dc.getContext('2d'), dt = tex(dc), sc = canvas(1164, 620), sg = sc.getContext('2d'), st = tex(sc);
  const V2 = (x, y) => ({ value: new THREE.Vector2(x, y) }), S3 = () => ({ value: new THREE.Vector3() }), H = TB.shape;
  // where the photographed dash ends and the glass begins, column by column
  const aim = dashA.image, ac = canvas(aim.width, aim.height), ag = ac.getContext('2d', { willReadFrequently: true }); ag.drawImage(aim, 0, 0); const aStrip = ag.getImageData(0, Q.pad[1] + 380, aim.width, 90).data, edgeY = (x) => { const i = Math.round(x + Q.pad[0]); for (let y = 0; y < 90; y++) if (aStrip[(y * aim.width + i) * 4] > 127) return y + 380; return 440; }, sm = {}; const sil = (x) => { x = Math.min(x, 1765); return sm[x] ??= [-12, -8, -4, 0, 4, 8, 12].map((d) => edgeY(x + d)).sort((a, b) => a - b)[3]; };
  // the cut-out has little steps in it; the real edge is one clean line just inside them
  const lo = Array.from({ length: 2048 }, (_, x) => sil(Math.max(x, 446))), top = lo.map((_, x) => { let m = 0; for (let d = -44; d <= 44; d += 4) m = Math.max(m, lo[TB.clamp(x + d, 0, 2047)]); return m; }), line = top.map((_, x) => { let a = 0, w = 0; for (let d = -64; d <= 64; d += 4) { const k = 1 + Math.cos(d / 68 * Math.PI); a += top[TB.clamp(x + d, 0, 2047)] * k; w += k; } return a / w + 1.5; });
  const silT = new THREE.DataTexture(Uint16Array.from(line, (v) => THREE.DataUtils.toHalfFloat(v)), 2048, 1, THREE.RedFormat, THREE.HalfFloatType); silT.minFilter = silT.magFilter = THREE.LinearFilter; silT.needsUpdate = true; const rim = (x) => line[TB.clamp(Math.round(x), 0, 2047)];
  const D = H.dash(rim), WC = new THREE.Vector3(-.435, 1.239, -.550), TILT = .52, WS = .388;
  const U2 = out.uniforms = { ...TB.U, ...TB.cabU, uDash: { value: dash }, uDashA: { value: dashA }, uSil: { value: silT }, uWheel: { value: wheel }, uWheelA: { value: wheelA }, uClus: { value: tex(cc) }, uDic: { value: dt }, uScr: { value: st }, uLab: { value: tex(lc) }, uMir: { value: null }, uEnv: { value: null }, uRel: { value: D.tex }, uRelR: { value: new THREE.Vector4(...H.REL) }, uLe: TB.hideU || (TB.hideU = { value: TB.hideTexture() }), uTan: V2(1, 1), uSize: V2(...Q.size), uPad: V2(...Q.pad), uT2V: { value: new THREE.Matrix3() }, uEyeT: S3(), uWC: { value: WC }, uWN: { value: new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT)) }, uWU: { value: new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT)) }, uMask: { value: 0 }, uNd: { value: [0, 0, 0, 0, 0, 0] }, uGlow: { value: 1 }, uPaint: { value: out.paint }, uKP: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uKC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uWarm: { value: new THREE.Vector3(.020, .030, .042) } };
  // on computers short of memory the photos are kept at half size
  if (TB.LEVELS[TB.R.level].tex < 1) for (const t of [dash, wheel]) { const i = t.image, c = canvas(i.width >> 1, i.height >> 1), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); t.image = c; }
  const inside = out.inside = new THREE.Scene(), cabin = out.cabin = new THREE.Group(); cabin.matrixAutoUpdate = false; inside.add(cabin); const ID = { value: new THREE.Matrix4() }, steerM = { value: new THREE.Matrix4() }, shiftM = { value: new THREE.Matrix4().setPosition(-.335, 1.268, -.655) };
  const make = (frag, o = {}) => { const { local, def, u, vs, ...rest } = o; return new THREE.ShaderMaterial({ uniforms: { ...U2, uLocal: local || ID, ...u }, vertexShader: vs || VS, fragmentShader: TB.COMMON + '#define LAMP 5.\n#define ONC 9.\n' + (def || '') + LIB + GRAIN + frag, side: THREE.DoubleSide, alphaToCoverage: true, ...rest }); };
  const put = (geo, mat, matrix) => { const n = geo.attributes.position.count; for (const [k, s] of [['aAO', 1], ['aBack', 1], ['uv', 2]]) if (!geo.attributes[k]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s).fill(k === 'aAO' ? 1 : 0), s)); if (matrix) geo.applyMatrix4(matrix); const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; cabin.add(m); return m; };
  put(D.geo, make(DASHF, { def: '#define ON_DASH\n' })).name = 'dash';
  [H.pillar, H.door].forEach((g, i) => { put(g(), make(SIDEF, { def: `#define SIDE ${i + 1}\n` })).name = ['pillar', 'door'][i]; });
  put(H.wheel(WS), make(WHEELF, { local: steerM })).name = 'wheel';

  // ---------- the modelled cab around it ----------
  const shell = (c, o = {}) => make(SHELLF, { local: o.local, def: o.def, side: o.side ?? THREE.FrontSide, alphaToCoverage: false, u: { uC: { value: new THREE.Vector3(...c) }, uR: { value: o.r ?? .6 }, uM: { value: o.m || 0 }, uG: { value: o.g || 0 }, uFab: { value: o.fab || 0 } } });
  const LOOK = { BlackPlastic: [[.0075, .0075, .008], { r: .72, g: .25 }], BlackGloss: [[.005, .005, .006], { r: .2 }], Under: [[.003, .003, .003], { r: 1 }], Chrome: [[.20, .205, .215], { m: 1, r: .26 }], Trim: [[.085, .085, .09], { m: .9, r: .40 }], Dash: [[.0095, .0095, .010], { r: .55, g: .6 }], DashSoft: [[.0105, .0104, .0108], { r: .57, g: .7 }], Leather: [[.011, .0108, .0108], { r: .48, g: .55 }], Seat: [[.0150, .0150, .0155], { r: .5, g: .7 }], Headliner: [[.025, .0243, .024], { r: 1, fab: 1 }], Carpet: [[.007, .007, .0075], { r: 1, fab: 1 }], Button: [[.009, .009, .010], { r: .45 }], Lit: [[.05, .06, .07], { r: .5 }] };
  const EXT = { Paint: { c: [.2, .008, .012], r: .3, coat: 1, ext: 1 }, BlackPlastic: { c: [.010, .010, .011], r: .6, ext: 0 }, Under: { c: [.004, .004, .004], r: 1, ext: 0 } };
  const T = window.SHELL, buf = Uint8Array.from(atob(T.data), (c) => c.charCodeAt(0)).buffer, pad = (n) => (n + 3) & ~3; T.data = '';
  // front fenders: they pick up the hood's edge across a shut line, square off at the shoulder and run back to the pillars
  { const edge = [[-2.62, 1.196], [-2.54, 1.212], [-2.42, 1.230], [-2.30, 1.254], [-2.18, 1.271], [-2.06, 1.285], [-1.94, 1.298], [-1.82, 1.308], [-1.70, 1.317], [-1.58, 1.325], [-1.46, 1.332], [-1.34, 1.338], [-1.22, 1.344], [-1.0, 1.350], [-.90, 1.350]], top = (z) => { let i = 1; while (i < edge.length - 1 && edge[i][0] < z) i++; const [a, b] = edge[i - 1], [c, d] = edge[i]; return b + (d - b) * TB.clamp((z - a) / (c - a), 0, 1); };
    const cut = [[.852, -.045], [.864, -.040], [.8665, -.006], [.871, -.0015], [.890, .000], [.925, -.004], [.955, -.013], [.976, -.028], [.989, -.050], [.996, -.085], [1.000, -.15], [1.001, -.26]];
    for (const sg of [-1, 1]) { const g = H.sheet(cut.length - 1, 44, (u, v) => { const [x, y] = cut[Math.round(u * (cut.length - 1))], z = -2.62 + 1.70 * v, nose = TB.ss(-2.30, -2.62, z); return [sg * (x - .10 * nose * TB.ss(.86, 1, x)), top(z) + y - .05 * nose, z]; }, sg < 0); g.setAttribute('aAO', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, i) => i % cut.length < 2 ? .08 : 1), 1));
      const m = new THREE.Mesh(g, TB.cabMat(EXT.Paint)); m.frustumCulled = false; m.layers.set(1); m.name = 'out:fender'; m.material.uniforms.uC.value = out.paint; root.add(m); } }
  const MOVE = { col: new THREE.Matrix4().makeTranslation(-.015, .040, .010) };
  for (const p of T.parts) { let o = p.o; const pos = new Int16Array(buf, o, p.nv * 3); o = pad(o + p.nv * 6); const nor = new Int8Array(buf, o, p.nv * 4); o += p.nv * 4; const ao = new Uint8Array(buf, o, p.nv); o = pad(o + p.nv); const ix = p.w === 4 ? new Uint32Array(buf, o, p.ni) : new Uint16Array(buf, o, p.ni);
    const g = new THREE.BufferGeometry(), f = new Float32Array(p.nv * 3), n = new Float32Array(p.nv * 3), a = new Float32Array(p.nv); for (let i = 0; i < p.nv; i++) { for (let k = 0; k < 3; k++) { f[i * 3 + k] = pos[i * 3 + k] * T.scale; n[i * 3 + k] = nor[i * 4 + k] / 127; } a[i] = ao[i] / 255; } g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aAO', new THREE.BufferAttribute(a, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    if (p.g === 'out') { const m = new THREE.Mesh(g, TB.cabMat(EXT[p.m])); m.frustumCulled = false; m.layers.set(1); m.name = 'out:' + p.m; root.add(m); if (p.m === 'Paint') m.material.uniforms.uC.value = out.paint; continue; }
    if (p.g === 'mir') continue; const [c, k] = LOOK[p.m] || LOOK.Dash, tri = (keep) => { const o = []; for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every((q) => { const v = ix[i + q] * 3; return keep(f[v], f[v + 1], f[v + 2]); })) o.push(ix[i], ix[i + 1], ix[i + 2]); return o; };
    if (p.g === 'in' && p.m !== 'Headliner' && p.m !== 'Seat') { // the driver's door is the passenger's, seen in a mirror; its handle comes from the photo
      const o = tri((x, y, z) => x > .70 && z > -1.09 && z < -.018 && y < 1.36 && !(p.m === 'Chrome' && y > 1.3) && !(z < -.73 && x < .865 && y > 1.01 && y < 1.26 && p.m !== 'Dash' && p.m !== 'DashSoft') && !(z < -.40 && y > 1.16 && y < 1.22 && (p.m === 'Chrome' || p.m === 'Under')));
      if (o.length) { const m = g.clone(), a = m.attributes.position.array, b = m.attributes.normal.array; const sill = (z) => { const p = 1.331 + .19 * (z + .629), q = 1.351; return -.02 * Math.log(Math.exp(-p / .02) + Math.exp(-q / .02)); }, up = m.attributes.aAO.array; for (let i = 0; i < a.length; i += 3) { const y = a[i + 1], t = TB.ss(1.16, 1.33, y); a[i] = -a[i] - .034 * TB.ss(1.06, 1.22, y); a[i + 1] += (sill(a[i + 2]) + .004 - 1.352) * t; b[i] = -b[i]; const hole = a[i + 2] < -.36 && y > 1.12 && y < 1.26 ? 1 : 0; up[i / 3] = TB.mix(up[i / 3], 1, Math.max(t * .85, hole * .9)); } for (let i = 0; i < o.length; i += 3) { const t = o[i]; o[i] = o[i + 1]; o[i + 1] = t; } m.setIndex(o); put(m, shell(c.map((v) => v * 1.35), { ...k, def: '#define CLIPPED\n' + (/^Dash/.test(p.m) ? '#define FITTED\n' : '') })).name = 'doorL:' + p.m; } }
    if (p.m === 'Under' && p.g === 'in') { const bad = (x, y) => y > .919 && y < .948 && Math.abs(x) > .57 && Math.abs(x) < .68, o = []; for (let i = 0; i < ix.length; i += 3) { const v = ix[i] * 3; if (!bad(f[v], f[v + 1])) o.push(ix[i], ix[i + 1], ix[i + 2]); } g.setIndex(o); }
    put(g, shell(c, p.m === 'Seat' ? { ...k, def: '#define SEAT\n' } : /^Dash/.test(p.m) && p.g === 'in' ? { ...k, def: '#define FITTED\n' } : k), MOVE[p.g]).name = p.g + ':' + p.m; }
  { const g = new THREE.BoxGeometry(1.84, .75, 2.30); g.translate(0, .955, .02); put(g, shell([.008, .008, .0085], { r: 1, fab: 1, side: THREE.BackSide })).name = 'tub'; }
  put(H.header(), shell([.025, .0243, .024], { r: 1, fab: 1, side: THREE.DoubleSide })).name = 'header';
  { const g = new THREE.TorusGeometry(.450 * WS, .0170, 18, 110); g.scale(1, 1, .86); g.translate(0, 0, -.003); put(g, shell([.0095, .0095, .0098], { r: .5, g: .5, local: steerM })).name = 'rimBack'; const h = new THREE.CylinderGeometry(.075, .045, .07, 40, 1); h.rotateX(Math.PI / 2); h.translate(0, -.006, -.066); put(h, shell([.007, .007, .007], { r: .8, local: steerM })).name = 'hubBack'; }
  { // the column shifter: a stalk from behind the wheel, a soft-touch grip with a bright collar, and the +/- rocker
    const L = shiftM, A = new THREE.Vector3(0, 0, 0), B = new THREE.Vector3(.050, .040, .006), C = new THREE.Vector3(.088, .070, .012), ax = C.clone().sub(B).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax), at2 = (t) => C.clone().addScaledVector(ax, t);
    put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, B, C), 20, .0058, 14), shell([.0085, .0085, .009], { r: .42, local: L })).name = 'lever';
    const lathe = (pts, sx, sz, t) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * .86, y * .80)), 36); g.scale(sx, 1, sz); g.applyQuaternion(q); const p = at2(t); g.translate(p.x, p.y, p.z); return g; };
    put(lathe([[.0068, -.0045], [.0088, -.0035], [.0092, -.0010], [.0092, .0012], [.0086, .0030]], 1.08, .96, 0), shell([.060, .062, .066], { r: .30, m: 1, local: L })).name = 'collar';
    put(lathe([[.0084, 0], [.0096, .006], [.0112, .018], [.0126, .034], [.0132, .050], [.0127, .062], [.0106, .071], [.0066, .076], [0, .0775]], 1.12, .90, .002), shell([.0125, .0125, .0130], { r: .52, g: .5, local: L, side: THREE.DoubleSide })).name = 'grip';
    const rk = new THREE.SphereGeometry(1, 24, 14); rk.scale(.0036, .0085, .0018); rk.applyQuaternion(q); { const p = at2(.034); rk.translate(p.x - .001, p.y + .002, p.z + .0098); } put(rk, shell([.017, .0175, .0185], { r: .40, local: L })).name = 'rocker'; }
  // the driver's hands: each holds its place on the rim until the wheel has turned too far for the arm, then lets it slide through
  const HR = .4495 * WS, { g: hg, wrist: WR } = H.hand(TB.R.level > 1 ? .0032 : .0025), lg = hg.clone(); { const f = (k) => { const a = lg.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; }; f('position'); f('normal'); const a = lg.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
  const hands = [-1, 1].map((sg) => { const M = { value: new THREE.Matrix4() }, A = { value: new THREE.Matrix4() }, op = { value: 0 }, u = { uSg: { value: sg }, uOpen: op }, m = put(sg < 0 ? lg : hg, make(GLOVEF, { vs: VSH, local: M, alphaToCoverage: false, u })), s = put(H.sleeve(sg * 4 + 5), make(GLOVEF, { vs: VSQ, def: '#define SLEEVE\n', local: A, alphaToCoverage: false, u })); m.name = 'hand' + sg; s.name = 'sleeve' + sg; return { sg, M, A, op, m, s, w: new THREE.Vector3(WR[0] * sg, WR[1], WR[2]), el: new THREE.Vector3(-.435 + sg * .285, 1.015, -.075), at: sg < 0 ? -.20 : .24, u: 0, t: -1, len: 0 }; });
  const hv = new THREE.Vector3(), hx = new THREE.Vector3(), hy = new THREE.Vector3(), hz = new THREE.Vector3(), hm = new THREE.Matrix4(), he = new THREE.Vector3(), hr = new THREE.Euler(); out.showHands = (on) => { for (const h of hands) h.m.visible = h.s.visible = !!on; };
  // u: how far a hand has travelled up (+) or down (-) the rim from its resting place, in radians
  const LOW = -1.22, TOP = .98; let was = 0, om = 0, calm = 0, far = false; const [hl, hr2] = hands; hl.o = hr2; hr2.o = hl;
  const go = (h, to, w) => { Object.assign(h, { t: 0, from: h.u, to, dur: TB.clamp(.36 - .024 * w + .05 * Math.abs(to - h.u), .15, .42) }); };
  const place = (h, lift) => { const u = h.u, up = Math.max(0, u), sg = h.sg; h.op.value = lift;
    h.M.value.copy(tilt).multiply(hm.makeRotationZ(h.at + u * sg)).multiply(hm.makeTranslation(sg * (HR + .013 * lift), 0, .030 * lift)).multiply(hm.makeRotationFromEuler(hr.set(.10 * lift, -sg * (.42 * up + .10 * lift), -sg * .27 * u, 'YZX')));
    // the forearm keeps its length: the elbow swings with the hand instead of the sleeve stretching
    hv.copy(h.w).applyMatrix4(h.M.value); if (!h.len) h.len = h.el.distanceTo(hv); if (!h.w0) h.w0 = hv.clone(); he.copy(hv).sub(h.w0); he.set(he.x * .30, he.y * .45, he.z * .3).add(h.el); hy.copy(he).sub(hv).normalize(); const L = h.len; hz.set(0, 0, 1).addScaledVector(hy, -hy.z).normalize(); hx.crossVectors(hy, hz); hv.addScaledVector(hy, -.022); h.A.value.makeBasis(hx, hy.multiplyScalar(L + .05), hz).setPosition(hv); };
  // Small corrections: both hands stay put. Bigger turns are fed through the hands: one pulls while the other lets go, slides back along
  // the rim and takes a new hold. When the wheel spins back by itself it runs through loose fingers.
  const grip = (a, dt) => { const da = a - was; was = a; if (!dt) { for (const h of hands) place(h, 0); return; } om += (da / dt - om) * Math.min(1, dt * 18); const w = Math.abs(om), slip = TB.ss(9.5, 14, w); calm = w < .7 ? calm + dt : 0; const wide = far = Math.abs(a) > (far ? 1.35 : 1.70);
    for (const h of hands) { if (h.t < 0) { h.u += -da * h.sg * (1 - slip); h.u += (0 - h.u) * slip * Math.min(1, dt * 7); h.u = TB.clamp(h.u, wide ? LOW - .22 : -1.62, wide ? TOP + .16 : 1.62); } }
    if (slip < .4) { const c = hands.filter((h) => h.t < 0).map((h) => { const d = -om * h.sg, rem = d < 0 ? h.u - LOW : TOP - h.u; return { h, d, rem }; }).sort((p, q) => p.rem - q.rem)[0], other = c && (c.h.o.t < 0 || c.h.o.t > .82 * c.h.o.dur); if (c && other) { if (wide && w > .9 && c.rem < .10 + w * .055) go(c.h, c.d < 0 ? TOP - .14 : LOW + .16, w); else if (calm > .28) { const f = Math.abs(hl.u) > Math.abs(hr2.u) ? hl : hr2; if (Math.abs(f.u - (wide ? 0 : TB.clamp(-a * f.sg, -1.6, 1.6))) > .50 && f.t < 0 && f.o.t < 0) { go(f, wide ? 0 : TB.clamp(-a * f.sg, -1.6, 1.6), 0); calm = 0; } } } }
    for (const h of hands) { let lift = .30 * slip; if (h.t >= 0) { h.t += dt; const p = Math.min(1, h.t / h.dur), q = p * p * (3 - 2 * p); h.u = h.from + (h.to - h.from) * q; lift = Math.pow(Math.sin(p * Math.PI), .75); if (p >= 1) { h.t = -1; lift = 0; } } h.lift = (h.lift || 0) + (lift - (h.lift || 0)) * Math.min(1, dt * 45); place(h, h.lift); } };
  { // rear-view mirror: aimed so the driver looks out through the middle of the back glass
    const C = new THREE.Vector3(-.112, 1.645, -.722), to = new THREE.Vector3(0, 1.575, 1.12).sub(C).normalize(), n = to.add(out.eye.clone().sub(C).normalize()).normalize(), M = new THREE.Matrix4().lookAt(n, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).setPosition(C);
    put(H.mirror(), make(MIRF, { alphaToCoverage: false, u: { uMN: { value: n }, uMC: { value: C } } }), M).name = 'mirrorFace'; }
  { // door mirrors: glass aimed so the driver sees straight back down each side
    const mk = canvas(1024, 650), c = mk.getContext('2d'); c.scale(1024 / 520, 1024 / 520); c.translate(-540, -190); c.strokeStyle = c.fillStyle = '#000'; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.roundRect(603, 220, 19, 15, 4); c.stroke(); for (const x of [608, 612.5, 617]) { c.beginPath(); c.moveTo(x, 238); c.bezierCurveTo(x - 2.5, 234, x + 2.5, 230, x, 226); c.stroke(); }
    const mL = tex(mk), mk2 = canvas(1024, 650), d = mk2.getContext('2d'); d.drawImage(mk, 0, 0); d.scale(1024 / 520, 1024 / 520); d.translate(-540, -190); d.fillStyle = '#000'; d.textAlign = 'center'; d.font = `600 9.5px ${F}`; d.fillText('OBJECTS IN MIRROR ARE', 834, 494); d.fillText('CLOSER THAN THEY APPEAR', 834, 503.5);
    for (const [sg, x, y, z, yaw, cv, tx, m] of [[-1, -.948, 1.316, -.985, .20, .36, -.165, mL], [1, .948, 1.316, -.965, -.28, .80, .235, tex(mk2)]]) { const M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), C = new THREE.Vector3(sg * .163, .099, -.0105).applyMatrix4(M), to = new THREE.Vector3(tx, -.030, 1).normalize(), n = to.sub(C.clone().sub(out.eye).normalize()).normalize();
      put(H.sideMirror(sg), make(SIDEMIRF, { alphaToCoverage: false, u: { uMN: { value: n }, uMC: { value: C }, uMX: { value: new THREE.Vector3() }, uSg: { value: sg }, uCv: { value: cv }, uMk: { value: m } } }), M).name = sg < 0 ? 'mirrorL' : 'mirrorR'; } }

  // ---------- windshield surface and wipers, which live in the 3D scene ----------
  const surf = (x, Y) => { const h = 1.33 + Y / 1.80, k = h - 1.33, xw = .932 - k * .385; return new THREE.Vector3(x, h, -(1.305 - k * 1.5 - .135 * (1 - .35 * Math.max(0, k) / .5) * (x / xw) ** 2)); };
  { const nx = 28, ny = 24, pos = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const Y = -.50 + 1.4 * j / ny, xw = 1.28 - (Y / 1.8) * .3, v = surf(-xw + 2 * xw * i / nx, Y); pos.push(v.x, v.y, v.z); if (i < nx && j < ny) { const a = j * (nx + 1) + i; ix.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => [0, .832, -.555][i % 3]), 3)); q.setIndex(ix); out.glass = q; }
  { const p = put(out.glass.clone(), make(PANEF.replace('varying vec3 vQ;', ''), { alphaToCoverage: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); p.renderOrder = 5; p.name = 'pane'; }
  // 22-inch blades on sprung arms: pivots at the foot of the glass, blades parked along it
  const PIV = [[-.56, -.050], [.12, -.055]], ph = [{ value: .03 }, { value: .03 }], lip = { value: 0 }, flex = { value: 0 }, span = { value: 0 }, nb = { value: 1 }, solid = { value: 1 }, wg = new THREE.InstancedBufferGeometry().copy(H.wiper(.140, .700, .42)), wipers = PIV.map((p, i) => { const m = put(i ? wg.clone() : wg, make(WIPF, { vs: WIPV, alphaToCoverage: false, transparent: true, u: { uPh: ph[i], uLip: lip, uFlex: flex, uSpan: span, uN: nb, uSolid: solid, uPiv: { value: new THREE.Vector2(...p) } } })); m.name = 'wiper' + i; m.renderOrder = 1; m.geometry.instanceCount = 1; return m; });
  // the rubber trails behind the way the blade is going and flips over at each end
  // At speed the arm bends back a little and smears across the frame, as it would on film: several faint copies along its path.
  out.wipe = (a, dt = 1 / 60) => { const lo = .03, at = (k) => lo + (TB.WIPE[k] - lo) * a, d = at(0) - ph[0].value, om = dt > 0 ? Math.max(-6, Math.min(6, d / dt)) : 0; flex.value += (om * .0055 - flex.value) * Math.min(1, dt * 30); span.value = om * .0105; const N = Math.abs(span.value) > .003 ? (TB.R.level > 1 ? 5 : 8) : 1; nb.value = N; solid.value = N > 1 ? 1 - Math.pow(.03, 1 / (N * 1.7)) : 1; for (const w of wipers) { w.geometry.instanceCount = N; w.material.depthWrite = N === 1; } if (Math.abs(d) > 1e-5) lip.value += (-Math.sign(d) - lip.value) * .35; ph[0].value = at(0); ph[1].value = at(1); };

  // ---------- state that changes while driving ----------
  const e = new THREE.Euler(), m4 = new THREE.Matrix4(), tilt = new THREE.Matrix4().makeRotationX(-TILT).setPosition(WC);
  // rot: the head's turn inside the truck; pos: the eye, in the truck's own axes
  out.look = (cam, rot, pos) => { m4.makeRotationFromEuler(rot).invert(); U2.uT2V.value.setFromMatrix4(m4); const T = Math.tan(cam.fov * D2R / 2); U2.uTan.value.set(T * cam.aspect, T); U2.uEyeT.value.copy(pos); };
  out.mask = (on) => { U2.uMask.value = on ? 1 : 0; for (const w of wipers) w.visible = !on; for (const c of cabin.children) c.material.colorWrite = !on; };
  // only the few lamps near enough to light the cab are worth shading
  out.lamps = (pos, col) => { const o = pos.map((p, i) => [p.lengthSq(), i]).sort((a, b) => a[0] - b[0]); for (let k = 0; k < 3; k++) { const [d, i] = o[k]; U2.uKP.value[k].copy(pos[i]); U2.uKC.value[k].copy(col[i]).multiplyScalar(1 - TB.ss(500, 1100, d)); } };
  const rz = new THREE.Matrix4(); out.steer = (a, dt = 0) => { steerM.value.copy(tilt).multiply(rz.makeRotationZ(-a)); grip(a, dt); }; out.hands = hands; out.steer(0);
  // the lever swings down from P to D and rests a notch lower in M
  let lev = 0; out.gear = (g, dt) => { const to = { P: .30, R: .20, N: .10, D: 0, M: -.09 }[g] ?? 0; lev += (to - lev) * Math.min(1, dt * 11); shiftM.value.makeRotationZ(lev).setPosition(-.335, 1.268, -.655 + .02 * Math.min(1, Math.abs(to - lev) * 8)); };
  const SHOW = { tach: 6.15, speed: 143 }; out.setGauges = (s) => { const n = U2.uNd.value, f = (k) => { const r = RNG[k]; return (-SW + 2 * SW * TB.clamp((s[k] - r[0]) / (r[1] - r[0]), -.03, 1.03)) * D2R; }; n[0] = at.tach(Math.min(SHOW.tach, s.rpm / 1000)); n[1] = at.speed(Math.min(SHOW.speed, s.mph)); Object.keys(SMALL).forEach((k, i) => { n[i + 2] = f(k); }); };
  let dicKey = '', scrKey = ''; const type = (c, t, x, y, s, col = WHITE, w = 600, al = 'center') => { c.fillStyle = col; c.font = `${w} ${s}px ${F}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y + s * .06); };
  out.drawDIC = (s) => {
    const key = JSON.stringify(s); if (key === dicKey) return; dicKey = key; const c = dg; const bg = c.createLinearGradient(0, 0, 0, 750); bg.addColorStop(0, '#04070c'); bg.addColorStop(1, '#070d18'); c.fillStyle = bg; c.fillRect(0, 0, 1038, 750);
    const rule = (y) => { const q = c.createLinearGradient(0, 0, 1038, 0); q.addColorStop(0, '#26405f'); q.addColorStop(.5, '#6f9ac6'); q.addColorStop(1, '#26405f'); c.fillStyle = q; c.fillRect(24, y, 990, 4); };
    type(c, 'Speed', 519, 40, 54, '#dfe8f4', 600); rule(76); type(c, s.speed, 519, 172, 176, WHITE, 700); type(c, s.unit, 519, 286, 52, '#dfe8f4', 600); rule(326);
    s.warn ? type(c, s.warn, 519, 370, 56, '#ffb12a', 700) : type(c, s.odo + ' mi', 519, 370, 56, '#dfe8f4', 600); rule(412);
    type(c, s.heading, 40, 478, 72, '#dfe8f4', 700, 'left'); c.fillStyle = '#4d7299'; c.fillRect(190, 428, 4, 100); type(c, s.temp, 230, 478, 62, '#dfe8f4', 600, 'left'); c.fillStyle = '#4d7299'; c.fillRect(500, 428, 4, 100);
    ['P', 'R', 'N', 'D', 'M'].forEach((q, i) => { const on = q === s.gear, x = 570 + i * 88; type(c, q, x, 478, on ? 92 : 68, on ? '#ff2a20' : '#cdd8e6', on ? 700 : 500); }); if (s.gear === 'M' && s.num) type(c, s.num, 994, 478, 84, WHITE, 700); dt.needsUpdate = true;
  };
  const ICON = [(c) => { c.beginPath(); c.moveTo(-10, 16); c.lineTo(-10, -18); c.lineTo(16, -24); c.lineTo(16, 10); c.stroke(); c.beginPath(); c.ellipse(-17, 17, 9, 7, -.3, 0, 7); c.ellipse(9, 11, 9, 7, -.3, 0, 7); c.fill(); }, (c) => { c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 26); c.moveTo(0, 4); c.lineTo(-13, 26); c.moveTo(0, 4); c.lineTo(13, 26); c.stroke(); for (const r of [12, 21]) { c.beginPath(); c.arc(0, -4, r, -.8, .8); c.moveTo(0, 0); c.stroke(); c.beginPath(); c.arc(0, -4, r, Math.PI - .8, Math.PI + .8); c.stroke(); } c.beginPath(); c.arc(0, -4, 5, 0, 7); c.fill(); }, (c) => { c.strokeRect(-14, -24, 28, 30); c.beginPath(); c.moveTo(-6, -12); c.lineTo(6, -12); c.moveTo(0, 6); c.lineTo(0, 26); c.stroke(); }, (c) => { c.beginPath(); c.arc(0, 2, 19, -1, 4.14); c.moveTo(0, -24); c.lineTo(0, 0); c.stroke(); }];
  out.drawScreen = (s) => {
    const key = JSON.stringify(s); if (key === scrKey) return; scrKey = key; const c = sg, W = 1164, H = 620, bg = c.createRadialGradient(W / 2, 250, 40, W / 2, 300, 760); bg.addColorStop(0, '#0b1626'); bg.addColorStop(1, '#02040a'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    type(c, s.temp, 60, 56, 44, WHITE, 500, 'left'); type(c, s.band, W / 2, 56, 38, '#9fb8d4', 500); type(c, s.clock, W - 60, 56, 44, WHITE, 500, 'right');
    type(c, s.freq, 60, 178, 132, WHITE, 500, 'left'); type(c, s.station, 64, 282, 48, WHITE, 600, 'left'); type(c, s.track.length > 26 ? s.track.slice(0, 25) + '…' : s.track, 64, 340, 38, '#9fb8d4', 500, 'left');
    for (let i = 0; i < 24; i++) { const h = 8 + 150 * (s.bars[i] || 0); c.fillStyle = `rgba(${90 + i * 5},${160 + i * 2},255,${.4 + .5 * i / 24})`; c.beginPath(); c.roundRect(640 + i * 19.5, 262 - h, 12, h, 3); c.fill(); } type(c, s.vol, W - 60, 340, 36, '#9fb8d4', 500, 'right');
    s.presets.forEach((p, i) => { const x = 40 + i * 275, on = i === s.on; c.fillStyle = on ? '#17345c' : '#070d19'; c.strokeStyle = on ? '#8fbdf2' : '#2c4668'; c.lineWidth = 4; c.beginPath(); c.roundRect(x, 398, 258, 186, 20); c.fill(); c.stroke(); c.save(); c.translate(x + 129, 466); c.scale(1.35, 1.35); c.strokeStyle = c.fillStyle = WHITE; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; ICON[[1, 1, 0, 3][i]](c); c.restore(); type(c, p, x + 129, 548, 40, WHITE, 500); }); st.needsUpdate = true;
  };
  // what a fingertip lands on: a point on the dash, as a pixel of the photo
  const rc = new THREE.Raycaster(), dashM = cabin.children.find((m) => m.name === 'dash'); out.poke = (ndc, cam) => {
    rc.setFromCamera(ndc, cam); const back = cabin.matrix.clone().invert(); rc.ray.applyMatrix4(back); const was = dashM.matrixWorld.clone(); dashM.matrixWorld.identity(); const h = rc.intersectObject(dashM, false)[0]; dashM.matrixWorld.copy(was); if (!h) return null;
    const p = h.point, x = p.x - H.EYE[0], y = p.y - H.EYE[1], z = p.z - H.EYE[2], c = Math.cos(H.P), n = Math.sin(H.P), vy = y * c + z * n, vz = -y * n + z * c, px = H.CX0 + H.F * x / -vz, py = H.CY0 - H.F * vy / -vz, u = (px - SCR[0]) / SCR[2] * 1164, v = (py - SCR[1]) / SCR[3] * 620;
    if (u < -20 || u > 1184 || v < -20 || v > 640) return { px, py }; return { px, py, screen: true, preset: v > 375 ? TB.clamp(Math.floor((u - 31) / 275), 0, 3) : -1 }; };
  return out;
};
}
