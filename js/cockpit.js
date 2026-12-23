// The Silverado's cab: the photographed dash and wheel wrapped onto solid shapes, a modelled cab around them, live gauges, screens and mirrors.
{
const F = 'Overpass, "Helvetica Neue", Arial, sans-serif', WHITE = '#f3f8ff', D2R = Math.PI / 180, { P: PITCH, F: FOC, CX0, CY0, EYE } = TB.shape;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.premultiplyAlpha = false; return t; };
const image = (src, srgb) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; ok(t); }; i.onerror = () => no(new Error('the interior image did not load')); i.src = src; });

// everything below is placed in the dash photo's own pixels
const CL = [590, 508, 615, 252], CK = 3.2, DIC = [811, 618, 173, 125], SCR = [1444.5, 498, 291, 155], LB = [1400, 690, 390, 160], LK = 4;
const DIAL = { tach: [696, 672.5, 125], speed: [1096.7, 672, 125] }, SMALL = { oil: 764, temp: 854, fuel: 944, volt: 1034 };

// ---------- light inside the cab: shared by every part ----------
const LIB = `uniform sampler2D uDash,uDashA,uWheel,uWheelA,uClus,uDic,uScr,uLab,uMir,uEnv,uRel,uLe;uniform vec4 uRelR;uniform vec2 uRes,uTan,uSize,uPad;uniform mat3 uT2V;uniform vec3 uEyeT,uWC,uWN,uWU;uniform float uMask,uNd[6],uGlow;uniform vec3 uFill,uBounce,uKP[3],uKC[3],uPaint,uWarm;uniform vec4 uOT[2];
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
float relief(vec3 p,vec3 l,float reach,float soft){vec3 a=toCam(p-HOME),d=toCam(l);float o=0.,j=.35+.65*ign(gl_FragCoord.xy);for(int i=0;i<8;i++){float t=(float(i)+j)/8.;t=reach*t*t+.004;vec3 q=a+d*t;if(q.z>-.1)break;vec2 x=(vec2(${CX0}.,${CY0}.)+${FOC}.*vec2(q.x,-q.y)/-q.z-uRelR.xy)/uRelR.zw;if(x.x<0.||x.y<0.||x.x>1.||x.y>1.)break;float k=textureLod(uRel,x,0.).b,e=-q.z-k;o=max(o,smoothstep(.0015,.006+t*soft,e)*smoothstep(.20,.10,e));}return 1.-o;}
#else
float relief(vec3 p,vec3 l,float reach,float soft){return 1.;}
#endif
vec3 lights(vec3 P,vec3 N,vec3 V,float gloss,float shine,float ao,float wsh){
  // a little light from overhead gives every part its form; the road's own glow comes in over the hood
  vec3 F=normalize(vec3(-.06,1.80,-.18)-P);float fs=relief(P,F,.16,.22)*mix(1.,wheelSh(P,F,.22),wsh);vec3 c=uFill*(.42+1.35*max(dot(N,F),0.)*(.25+.75*fs))*ao;
  c+=uBounce*(1.25*max(dot(N,vec3(0.,.62,-.78))+.16,0.)*relief(P,normalize(vec3(0.,.34,-.94)),.12,.3)+.075)*ao;
  if(shine>0.)c+=uFill*shine*.55*pow(max(dot(N,normalize(F+V)),0.),gloss)*fs*ao;
  for(int i=0;i<3;i++){if(uKC[i].r+uKC[i].b<=0.)continue;vec3 L=uKP[i]-P;float d2=dot(L,L);L*=inversesqrt(d2);float w=window(P,L);vec3 e=uKC[i]*w/(d2+3.)*LAMP;float nl=dot(N,L);if(w>.05&&e.r>.0004&&nl>-.18)e*=mix(1.,relief(P,L,.30,.08)*mix(1.,wheelSh(P,L,.05),wsh),smoothstep(-.18,.05,nl)*.95+.05);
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
void main(){vec2 px=toPx(vP);vec2 uv=(px+uPad)/uSize;uv.y=1.-uv.y;float back=step(.001,vB);float da=mix(texture2D(uDashA,uv).r,1.,back);
  // the dash ends at the rounded side of the centre stack; the modelled dash carries on behind it
  float sd=box(px-vec2(1590.,760.),vec2(352.,336.),66.);float cut=px.x>1560.&&px.y>400.?smoothstep(11.,8.,sd+max(px.y-1040.,0.)*0.):1.;cut*=smoothstep(300.,303.,px.x+max(0.,px.y-880.)*.25)*smoothstep(424.,427.,px.y+max(0.,px.x-446.)*.6);da*=mix(cut,1.,back);
  if(uMask>.5){if(da<.99)discard;gl_FragColor=vec4(0.);return;}float A=edge(da);if(A<.01)discard;
  vec2 pdx=dFdx(px),pdy=dFdy(px);vec3 raw=texture2D(uDash,uv).rgb;const vec3 lw=vec3(.33);vec4 T=texture2D(uRel,(px-uRelR.xy)/uRelR.zw);vec3 V=normalize(uEyeT-vP);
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
// pillar (SIDE 1), door (SIDE 2), door mirror (SIDE 3): the photo where it saw them, matching hide where it did not
const SIDEF = `void main(){vec2 px=toPx(vP);bool ahead=toCam(vP-HOME).z<-.10;vec2 uv=(px+uPad)/uSize;uv.y=1.-uv.y;float da=texture2D(uDashA,uv).r,w=1.,A=1.;vec3 V=normalize(uEyeT-vP),N=normalize(gl_FrontFacing?vN:-vN);
  float Lp=px.y<0.?60.+.5*px.y:px.y<350.?60.+px.y*.443:215.+(px.y-350.)*.015;
#if SIDE==1
  w=smoothstep(-250.,-170.,px.y)*smoothstep(566.,548.,px.y)*smoothstep(462.,446.,px.y+max(px.x-330.,0.)*.12);A=px.y>-240.&&px.y<446.&&px.x>Lp+90.?da:smoothstep(-1.5,1.5,px.x-Lp);
#elif SIDE==2
  w=ahead?smoothstep(-110.,20.,px.x)*smoothstep(316.,296.,px.x)*smoothstep(872.,850.,px.y)*smoothstep(-4.,4.,px.y-(608.-.2465*px.x)):0.;
#else
  A=da*smoothstep(1.,-1.,px.x-Lp-4.)*step(px.y,585.);float gl=0.;if(da<.998&&px.x<130.&&px.x>-237.&&px.y>342.&&px.y<566.){gl=1.;A=1.;}
#endif
  if(uMask>.5){if(A<.99)discard;gl_FragColor=vec4(0.);return;}A=edge(A);if(A<.01)discard;
  vec3 near=textureLod(uDash,(vec2(clamp(px.x,40.,280.),uSize.y-clamp(px.y,SIDE==1?40.:640.,SIDE==1?400.:840.)-uPad.y)+vec2(uPad.x,0.))/uSize,5.5).rgb;
  vec3 raw=mix(SIDE==1?vec3(.0155,.0150,.0148):vec3(.0125,.0127,.0135),texture2D(uDash,uv).rgb,w);const vec3 lw=vec3(.33);float lum=dot(raw,lw);vec2 e=vec2(1.5/uSize.x,0.),f=vec2(0.,1.5/uSize.y);
  vec2 g=vec2(dot(texture2D(uDash,uv+e).rgb,lw)-dot(texture2D(uDash,uv-e).rgb,lw),dot(texture2D(uDash,uv+f).rgb,lw)-dot(texture2D(uDash,uv-f).rgb,lw))/(lum+.012)*w;vec3 G=N;N=normalize(N+(vec3(g.x*.7,-g.y*.0,g.x*.7)+vec3(0.,g.y,0.))*.34);
  float cr;vec3 h=hide(vP,G,24.,cr);N=normalize(N-h*.8*(1.-w));float ao=1.-cr*.25*(1.-w);
#if SIDE==2
  // door top catches light, the pocket under the armrest does not
  ao*=mix(1.,.35,smoothstep(1.17,1.02,vP.y))*mix(.55,1.,smoothstep(-.035,-.16,vP.z));
  float ln=smoothstep(.0035,.0015,abs(vP.y-1.243))*(1.-w)*smoothstep(-.86,-.80,vP.z-px.x*0.);raw=mix(raw,vec3(.060),ln);lum=dot(raw,lw);
#endif
  float met=smoothstep(.16,.42,lum)*smoothstep(.62,.30,max(raw.r,max(raw.g,raw.b))-min(raw.r,min(raw.g,raw.b)));vec3 alb=open(mix(raw,vec3(lum)*vec3(1.01,1.,.98),.35+.40*met));
  vec3 Li=lights(vP,N,V,20.,smoothstep(.03,.25,lum)*.7,ao,0.)+spill(vP,N);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 col=alb*Li+alb*env(R,3.4)*met*3.*ao+env(R,4.8)*(.010+.10*fr)*(1.-met)*smoothstep(.006,.05,lum)*ao;
#if SIDE==3
  if(gl>.5){vec2 m=vec2((px.x+238.)/362.,1.-(px.y-330.)/240.);vec2 s=(uEyeT-HOME).xy*vec2(-.45,.3);vec3 r=texture2D(uMir,vec2(.42,.12)+clamp(vec2(1.-m.x,m.y)+s,0.,1.)*vec2(.56,.80)).rgb;float fn=texture2D(uNz,m*vec2(1.5,1.)).r;float ed=min(min(m.x,1.-m.x),min(m.y,1.-m.y));
    r=r*vec3(.78,.87,.94)+uAmb*.35;r=mix(r,vec3(dot(r,vec3(.33)))*.6+uAmb,smoothstep(.07,.0,ed-fn*.05)*.55);col=mix(r,col,da);}
  col+=alb*(uAmb*1.2+uBounce*.12);
#endif
  gl_FragColor=vec4(col,A);}`;
const WHEELF = `varying vec2 vU;uniform mat4 uLocal;void main(){vec2 wu=vU;float a=texture2D(uWheelA,wu).r;if(uMask>.5){if(a<.99)discard;gl_FragColor=vec4(0.);return;}float A=edge(a);if(A<.01)discard;
  vec3 w=texture2D(uWheel,wu).rgb;const vec3 lw=vec3(.33);vec2 wl=wu-.5;float r=length(wl),lum=dot(w,lw);float rim=smoothstep(.394,.408,r);vec3 V=normalize(uEyeT-vP);
  float s=clamp((r-.450)/.048,-1.,1.);vec2 o=wl/max(r,1e-3);vec3 nl=mix(normalize(vec3(wl.x*1.1,wl.y*.8,.92)),vec3(o*s,sqrt(1.-s*s*.96)),rim);
  float px=1.4/1254.;vec2 g=vec2(dot(texture2D(uWheel,wu+vec2(px,0.)).rgb,lw)-dot(texture2D(uWheel,wu-vec2(px,0.)).rgb,lw),dot(texture2D(uWheel,wu+vec2(0.,px)).rgb,lw)-dot(texture2D(uWheel,wu-vec2(0.,px)).rgb,lw))/(lum+.03);nl.xy+=clamp(g,-1.,1.)*.22;
  vec3 N=normalize(mat3(uLocal)*nl);float ao=mix(mix(.55,1.,smoothstep(.37,.20,r)),mix(.6,1.,smoothstep(-.95,-.2,-abs(s)+.0)+.4),rim);ao=min(ao,1.);
  float metal=smoothstep(.22,.42,lum)*(1.-rim*.6)*step(abs(w.r-w.b),.25);vec3 a0=open(w);vec3 Li=lights(vP,N,V,mix(14.,30.,metal),mix(.30,.9,metal),ao,0.);
  vec3 R=reflect(-V,N);float fr=.04+.55*pow(1.-max(dot(N,V),0.),4.);
  vec3 c=a0*Li+a0*metal*(env(R,3.)*2.2+env(normalize(R+vec3(0.,.3,-.2)),4.5)*1.1);c+=env(R,mix(3.6,4.6,1.-rim))*fr*(1.-metal)*(.35+lum*4.)*mix(.6,2.1,rim);
  float up=pow(max(dot(N,normalize(vec3(0.,.80,-.60))),0.),2.5);c+=rim*up*(uAmb*.10+uBounce*.10+uFill*.006)*(.6+.8*lum*4.);
  // lit from behind by the gauges: a thin edge along the inside of the rim
  c+=uWarm*uGlow*rim*pow(clamp(1.-dot(N,V),0.,1.),3.)*smoothstep(.0,.35,vP.y-1.239)*.9;
  vec2 pd=abs(wl);float pod=step(.225,pd.x)*step(pd.x,.405)*step(-.036,wl.y)*step(wl.y,.082);c+=pod*smoothstep(.55,.80,min(w.r,w.b))*uGlow*vec3(.34,.37,.42);
  gl_FragColor=vec4(c,A);}`;
// everything the photo never saw
const SHELLF = `varying float vO;uniform vec3 uC;uniform float uR,uM,uG,uFab;void main(){if(uMask>.5){gl_FragColor=vec4(0.);return;}vec3 V=normalize(uEyeT-vP),N=normalize(vN);float ao=vO*mix(vO,1.,.35),cr=0.;vec3 G=N,alb=uC;float wear=texture2D(uNz,(abs(G.x)>.6?vP.zy:abs(G.y)>.6?vP.xz:vP.xy)*3.1).r-.5;
  if(uG>0.){vec3 h=hide(vP,G,26.,cr);N=normalize(N-h*uG*(1.5+wear));ao*=1.-cr*.30*uG;alb*=1.+wear*.25;}
  if(uFab>0.){float w=h12(floor((abs(G.y)>.5?vP.xz:abs(G.x)>.5?vP.zy:vP.xy)*900.));alb*=.88+.24*w+.2*wear;}
  float sh=1.-uR;vec3 Li=lights(vP,N,V,mix(6.,60.,sh*sh),sh*.5,ao,0.)+spill(vP,N);vec3 R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),5.);vec3 F0=mix(vec3(.04),alb,uM);
  vec3 c=alb*(1.-uM*.6)*Li*1.1+env(R,mix(5.2,2.6,sh))*(F0*mix(1.,2.2,uM)+(1.-F0)*fr*.35*sh)*sh*ao;gl_FragColor=vec4(c,1.);}`;
// the mirror's face: housing, glass and buttons, S metres to one unit
const FACEF = `varying vec2 vU;void main(){vec2 m=vU*vec2(1.,-1.);float mw=.176;m.y+=.012*m.x*m.x/(mw*mw);float bx=box(m,vec2(mw,.0545),.024);if(uMask>.5){if(bx>-.002)discard;gl_FragColor=vec4(0.);return;}float aa=max(fwidth(m.x),1e-4);float a=clamp(.5-bx/aa,0.,1.);if(a<.01)discard;vec3 V=normalize(uEyeT-vP),n0=normalize(vN);
  float ed=smoothstep(-.0075,-.001,bx);vec3 N=normalize(n0+vec3(m.x/mw*ed,-m.y/.05*ed,0.));vec3 h=vec3(.012)*(lights(vP,N,V,18.,.5,1.,0.))*(.6+.6*ed)+env(reflect(-V,N),4.)*.030*ed;
  float gb=box(m+vec2(0.,.0045),vec2(mw-.0075,.0425),.018);float ga=smoothstep(aa,-aa,gb);vec2 u=vec2(m.x/(mw*2.)+.5,.5-(m.y+.0045)/.085);vec2 s=(uEyeT-HOME).xy*vec2(-.35,.25);vec3 r=texture2D(uMir,vec2(.20,.22)+(vec2(1.-u.x,u.y)+s)*vec2(.60,.56)).rgb*vec3(.74,.84,.90);
  vec2 c=u-.5+s*vec2(-.5,.5);float win=smoothstep(.03,-.03,box(c-vec2(0.,.03),vec2(.445,.40),.10));float hr=min(box(c-vec2(-.235,-.42),vec2(.085,.24),.07),box(c-vec2(.235,-.42),vec2(.085,.24),.07));float post=abs(abs(c.x)-.16)-.004;win*=smoothstep(-.012,.014,min(hr,post));
  r=mix(vec3(.0014)+uFill*.004*(.6+c.y),r,win)+vec3(.0006,.0008,.001);h=mix(h,r,ga);
  for(int i=-1;i<=1;i++){vec2 bt=m-vec2(float(i)*.030,.0462);float bd=box(bt,vec2(.0105,.0036),.0032);h=mix(h,vec3(.003)+uFill*.006,smoothstep(aa,-aa,bd));h+=(i==0?vec3(.05,.12,.35):i==1?vec3(.5,.05,.03):vec3(.32,.36,.40))*uGlow*.5*smoothstep(aa,-aa,length(bt)-.0016);}
  gl_FragColor=vec4(h,a);}`;
const SIDEGLASSF = `varying vec2 vU;void main(){if(uMask>.5){gl_FragColor=vec4(0.);return;}float ed=box(vU-.5,vec2(.5),.12);if(ed>0.)discard;vec3 r=texture2D(uMir,vec2(.02,.12)+vec2(1.-vU.x,vU.y)*vec2(.56,.80)).rgb*vec3(.78,.87,.94)+uAmb*.35;gl_FragColor=vec4(mix(r,uAmb,smoothstep(-.03,0.,ed)*.8),1.);}`;
// dotted border baked into the glass, and the dash faintly mirrored in it
const PANEF = `varying vec3 vQ;void main(){if(uMask>.5)discard;float top=(1.7060-vP.y)*1.8,xw=(vP.x<0.?.918:.868)-(vP.y-1.33)*.385;float d=min(top,xw-abs(vP.x));if(d<-.03)discard;vec2 g=vec2(vP.x,(vP.y-1.33)*1.8)*170.;float dots=smoothstep(.04,-.04,length(fract(g)-.5)-.60*smoothstep(.036,.008,d));float a=max(dots*step(d,.036),smoothstep(.010,.006,d));
  vec3 add=vec3(0.);vec2 px=toPx(vP);if(px.y<430.&&px.x>280.){vec2 r=vec2((px.x-895.)*.86+895.,640.+(330.-px.y)*1.05);vec2 q=(r-vec2(${CL[0]}.,${CL[1]}.))/vec2(${CL[2]}.,${CL[3]}.);if(IN(q)){vec4 t=textureLod(uClus,vec2(q.x,1.-q.y),2.2);add+=t.rgb*t.a*.012;}
    vec2 k=(r-vec2(${DIC[0]}.,${DIC[1]}.))/vec2(${DIC[2]}.,${DIC[3]}.);if(IN(k))add+=textureLod(uDic,vec2(k.x,1.-k.y),2.5).rgb*.014;vec2 s=(vec2((px.x-1590.)*.86+1590.,575.+(330.-px.y)*1.05)-vec2(${SCR[0]},${SCR[1]}.))/vec2(${SCR[2]}.,${SCR[3]}.);if(IN(s))add+=textureLod(uScr,vec2(s.x,1.-s.y),2.5).rgb*.020;}
  gl_FragColor=vec4(vec3(.0011)*a+add*uGlow*(1.-a),a);}`;
TB.makeCab = async function () {
  const Q = window.PHOTO, [dash, dashA, wheel, wheelA] = await Promise.all([image(Q.dash, true), image(Q.dashA), image(Q.wheel, true), image(Q.wheelA)]); Q.dash = Q.dashA = Q.wheel = Q.wheelA = '';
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
  const D = H.dash(sil), WC = new THREE.Vector3(-.435, 1.239, -.550), TILT = .52, WS = .388;
  const U2 = out.uniforms = { ...TB.U, ...TB.cabU, uDash: { value: dash }, uDashA: { value: dashA }, uWheel: { value: wheel }, uWheelA: { value: wheelA }, uClus: { value: tex(cc) }, uDic: { value: dt }, uScr: { value: st }, uLab: { value: tex(lc) }, uMir: { value: null }, uEnv: { value: null }, uRel: { value: D.tex }, uRelR: { value: new THREE.Vector4(...H.REL) }, uLe: TB.hideU || (TB.hideU = { value: TB.hideTexture() }), uTan: V2(1, 1), uSize: V2(...Q.size), uPad: V2(...Q.pad), uT2V: { value: new THREE.Matrix3() }, uEyeT: S3(), uWC: { value: WC }, uWN: { value: new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT)) }, uWU: { value: new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT)) }, uMask: { value: 0 }, uNd: { value: [0, 0, 0, 0, 0, 0] }, uGlow: { value: 1 }, uPaint: { value: out.paint }, uKP: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uKC: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uWarm: { value: new THREE.Vector3(.020, .030, .042) } };
  const inside = out.inside = new THREE.Scene(), cabin = out.cabin = new THREE.Group(); cabin.matrixAutoUpdate = false; inside.add(cabin); const ID = { value: new THREE.Matrix4() }, steerM = { value: new THREE.Matrix4() };
  const make = (frag, o = {}) => { const { local, def, u, ...rest } = o; return new THREE.ShaderMaterial({ uniforms: { ...U2, uLocal: local || ID, ...u }, vertexShader: VS, fragmentShader: TB.COMMON + '#define LAMP 5.\n#define ONC 9.\n' + (def || '') + LIB + GRAIN + frag, side: THREE.DoubleSide, alphaToCoverage: true, ...rest }); };
  const put = (geo, mat, matrix) => { const n = geo.attributes.position.count; for (const [k, s] of [['aAO', 1], ['aBack', 1], ['uv', 2]]) if (!geo.attributes[k]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s).fill(k === 'aAO' ? 1 : 0), s)); if (matrix) geo.applyMatrix4(matrix); const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; cabin.add(m); return m; };
  put(D.geo, make(DASHF, { def: '#define ON_DASH\n' })).name = 'dash';
  [H.pillar, H.door, H.mirror].forEach((g, i) => { put(g(), make(SIDEF, { def: `#define SIDE ${i + 1}\n` })).name = ['pillar', 'door', 'mirrorL'][i]; });
  put(H.wheel(WS), make(WHEELF, { local: steerM })).name = 'wheel';

  // ---------- the modelled cab around it ----------
  const shell = (c, o = {}) => make(SHELLF, { local: o.local, side: o.side ?? THREE.FrontSide, alphaToCoverage: false, u: { uC: { value: new THREE.Vector3(...c) }, uR: { value: o.r ?? .6 }, uM: { value: o.m || 0 }, uG: { value: o.g || 0 }, uFab: { value: o.fab || 0 } } });
  const LOOK = { BlackPlastic: [[.0075, .0075, .008], { r: .72, g: .25 }], BlackGloss: [[.005, .005, .006], { r: .2 }], Under: [[.003, .003, .003], { r: 1 }], Chrome: [[.20, .205, .215], { m: 1, r: .26 }], Trim: [[.085, .085, .09], { m: .9, r: .40 }], Dash: [[.0095, .0095, .010], { r: .55, g: .6 }], DashSoft: [[.0105, .0104, .0108], { r: .57, g: .7 }], Leather: [[.011, .0108, .0108], { r: .48, g: .55 }], Seat: [[.0150, .0150, .0155], { r: .5, g: .7 }], Headliner: [[.025, .0243, .024], { r: 1, fab: 1 }], Carpet: [[.007, .007, .0075], { r: 1, fab: 1 }], Button: [[.009, .009, .010], { r: .45 }], Lit: [[.05, .06, .07], { r: .5 }] };
  const EXT = { Paint: { c: [.2, .008, .012], r: .3, coat: 1, ext: 1 }, BlackPlastic: { c: [.010, .010, .011], r: .6, ext: 0 }, Under: { c: [.004, .004, .004], r: 1, ext: 0 } };
  const T = window.SHELL, buf = Uint8Array.from(atob(T.data), (c) => c.charCodeAt(0)).buffer, pad = (n) => (n + 3) & ~3; T.data = '';
  const MOVE = { col: new THREE.Matrix4().makeTranslation(-.015, .040, .010), mir: new THREE.Matrix4().makeTranslation(-.108, 1.648, -.739).multiply(new THREE.Matrix4().makeScale(.80, .80, .8)).multiply(new THREE.Matrix4().makeTranslation(-.02, -1.685, .655)) };
  for (const p of T.parts) { let o = p.o; const pos = new Int16Array(buf, o, p.nv * 3); o = pad(o + p.nv * 6); const nor = new Int8Array(buf, o, p.nv * 4); o += p.nv * 4; const ao = new Uint8Array(buf, o, p.nv); o = pad(o + p.nv); const ix = p.w === 4 ? new Uint32Array(buf, o, p.ni) : new Uint16Array(buf, o, p.ni);
    const g = new THREE.BufferGeometry(), f = new Float32Array(p.nv * 3), n = new Float32Array(p.nv * 3), a = new Float32Array(p.nv); for (let i = 0; i < p.nv; i++) { for (let k = 0; k < 3; k++) { f[i * 3 + k] = pos[i * 3 + k] * T.scale; n[i * 3 + k] = nor[i * 4 + k] / 127; } a[i] = ao[i] / 255; } g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aAO', new THREE.BufferAttribute(a, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    if (p.g === 'out') { const m = new THREE.Mesh(g, TB.cabMat(EXT[p.m])); m.frustumCulled = false; m.layers.set(1); m.name = 'out:' + p.m; root.add(m); if (p.m === 'Paint') m.material.uniforms.uC.value = out.paint; continue; }
    put(g, shell(...(LOOK[p.m] || LOOK.Dash)), MOVE[p.g]).name = p.g + ':' + p.m; }
  { const g = new THREE.BoxGeometry(1.84, .75, 2.30); g.translate(0, .955, .02); put(g, shell([.008, .008, .0085], { r: 1, fab: 1, side: THREE.BackSide })).name = 'tub'; }
  put(H.header(), shell([.025, .0243, .024], { r: 1, fab: 1, side: THREE.DoubleSide })).name = 'header';
  { const g = new THREE.TorusGeometry(.450 * WS, .0170, 18, 110); g.scale(1, 1, .86); g.translate(0, 0, -.003); put(g, shell([.0095, .0095, .0098], { r: .5, g: .5, local: steerM })).name = 'rimBack'; const h = new THREE.CylinderGeometry(.075, .045, .07, 40, 1); h.rotateX(Math.PI / 2); h.translate(0, -.006, -.066); put(h, shell([.007, .007, .007], { r: .8, local: steerM })).name = 'hubBack'; }
  { const g = new THREE.PlaneGeometry(.40, .13), u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < 4; i++) u.setXY(i, q.getX(i), q.getY(i)); const s = .60; g.scale(s, s, 1); put(g, make(FACEF), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.12, -.30, .03, 'YXZ')).setPosition(-.112, 1.648, -.7225)).name = 'mirrorFace'; }
  put(new THREE.PlaneGeometry(.196, .118), make(SIDEGLASSF, { alphaToCoverage: false }), new THREE.Matrix4().makeRotationY(-.218).setPosition(1.115, 1.478, -.9365)).name = 'mirrorR';

  // ---------- windshield surface and wipers, which live in the 3D scene ----------
  const surf = (x, Y) => { const h = 1.33 + Y / 1.80, k = h - 1.33, xw = .932 - k * .385; return new THREE.Vector3(x, h, -(1.305 - k * 1.5 - .135 * (1 - .35 * Math.max(0, k) / .5) * (x / xw) ** 2)); };
  { const nx = 28, ny = 24, pos = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const Y = -.50 + 1.4 * j / ny, xw = 1.28 - (Y / 1.8) * .3, v = surf(-xw + 2 * xw * i / nx, Y); pos.push(v.x, v.y, v.z); if (i < nx && j < ny) { const a = j * (nx + 1) + i; ix.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => [0, .832, -.555][i % 3]), 3)); q.setIndex(ix); out.glass = q; }
  { const p = put(out.glass.clone(), make(PANEF.replace('varying vec3 vQ;', ''), { alphaToCoverage: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); p.renderOrder = 5; p.name = 'pane'; }
  // 22-inch blades on sprung arms: pivots at the foot of the glass, blades parked along it
  const gn = new THREE.Vector3(0, .832, -.555), BLK = TB.cabMat({ c: [.011, .011, .012], r: .42, ext: 1 }), RUB = TB.cabMat({ c: [.004, .004, .0045], r: .75, ext: 0 }); BLK.uniforms.uExt.value = 0;
  const loft = (secs) => { const p = [], ix = [], N = 8; secs.forEach(([r, w, z0, z1, off = 0], j) => { for (let i = 0; i < N; i++) { const a = (i + .5) / N * Math.PI * 2, c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .6, s = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .6; p.push(r, off + c * w, (z0 + z1) / 2 + s * (z1 - z0) / 2); if (j) { const b = (i + 1) % N, q = (j - 1) * N; ix.push(q + i, q + N + i, q + b, q + b, q + N + i, q + N + b); } } }); const g = H.geo(p, ix); g.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(p.length / 3).fill(1), 1)); return g; };
  const R0 = .140, R1 = .700, RM = .42, PIV = [[-.56, -.050], [.12, -.055]]; out.wiper = { PIV, R0, R1 };
  const wipers = PIV.map((p, n) => { const g = new THREE.Group(); root.add(g); const beam = []; for (let i = 0; i <= 14; i++) { const t = i / 14, e = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** .5; beam.push([R0 + (R1 - R0) * t, .0035 + .0060 * e, .010, .0125 + .0095 * e]); }
    const rub = []; for (let i = 0; i <= 14; i++) rub.push([R0 + .004 + (R1 - R0 - .008) * i / 14, .0022, .0005, .0105]);
    const parts = [[loft(beam), BLK], [loft(rub), RUB], [loft([[-.022, .010, .006, .020], [-.012, .019, .004, .030], [.014, .019, .004, .031], [.040, .014, .012, .031], [.075, .0115, .020, .032]]), BLK], [loft([[.070, .0105, .021, .031], [.16, .0092, .026, .034], [.30, .0072, .030, .037], [.385, .0058, .029, .035], [RM + .004, .0052, .024, .030]]), BLK], [loft([[RM - .032, .0100, .016, .026], [RM - .02, .0118, .014, .031], [RM + .02, .0118, .014, .031], [RM + .032, .0095, .016, .025]]), BLK]].map(([geo, mat]) => { const m = new THREE.Mesh(geo, mat); m.layers.set(1); m.frustumCulled = false; m.userData.rest = geo.attributes.position.array.slice(); g.add(m); return m; });
    // snow packed along the arm
    const sn = TB.rng(41 + n), sg = []; for (let i = 0; i <= 26; i++) { const t = i / 26; sg.push([.05 + .33 * t, .0035 + .0050 * sn() * Math.sin(Math.PI * t), .029 + .004 * t, .034 + .004 * t + .0065 * sn() * Math.sin(Math.PI * t), .002]); } const s = new THREE.Mesh(loft(sg), TB.cabMat({ c: [.55, .60, .68], r: .95, ext: 0 })); s.layers.set(1); s.frustumCulled = false; s.userData.rest = s.geometry.attributes.position.array.slice(); g.add(s); parts.push(s); return { p, parts, n }; });
  // every point rides on the curved glass: r along the arm, s across it, z off the surface
  const tn = new THREE.Vector3(); out.wipe = (ph) => { const q = ph * (1 - 0); for (const w of wipers) for (const m of w.parts) { const a = m.geometry.attributes.position, r = m.userData.rest, c = Math.cos(q), s = Math.sin(q); for (let i = 0; i < r.length; i += 3) { const x = w.p[0] + r[i] * c - r[i + 1] * s, y = w.p[1] + r[i] * s + r[i + 1] * c; tn.copy(surf(x, y)).addScaledVector(gn, r[i + 2]); a.array[i] = tn.x; a.array[i + 1] = tn.y; a.array[i + 2] = tn.z; } a.needsUpdate = true; if (!m.userData.n || Math.abs(m.userData.n - ph) > .12) { m.geometry.computeVertexNormals(); m.userData.n = ph || .001; } } }; out.wipe(.03);

  // ---------- state that changes while driving ----------
  const e = new THREE.Euler(), m4 = new THREE.Matrix4(), tilt = new THREE.Matrix4().makeRotationX(-TILT).setPosition(WC);
  // rot: the head's turn inside the truck; pos: the eye, in the truck's own axes
  out.look = (cam, rot, pos) => { m4.makeRotationFromEuler(rot).invert(); U2.uT2V.value.setFromMatrix4(m4); const T = Math.tan(cam.fov * D2R / 2); U2.uTan.value.set(T * cam.aspect, T); U2.uEyeT.value.copy(pos); };
  out.mask = (on) => { U2.uMask.value = on ? 1 : 0; for (const c of cabin.children) c.material.colorWrite = !on; };
  // only the few lamps near enough to light the cab are worth shading
  out.lamps = (pos, col) => { const o = pos.map((p, i) => [p.lengthSq(), i]).sort((a, b) => a[0] - b[0]); for (let k = 0; k < 3; k++) { const [d, i] = o[k]; U2.uKP.value[k].copy(pos[i]); U2.uKC.value[k].copy(col[i]).multiplyScalar(1 - TB.ss(500, 1100, d)); } };
  const rz = new THREE.Matrix4(); out.steer = (a) => { steerM.value.copy(tilt).multiply(rz.makeRotationZ(-a)); }; out.steer(0);
  const SHOW = { tach: 6.15, speed: 143 }; out.setGauges = (s) => { const n = U2.uNd.value, f = (k) => { const r = RNG[k]; return (-SW + 2 * SW * TB.clamp((s[k] - r[0]) / (r[1] - r[0]), -.03, 1.03)) * D2R; }; n[0] = at.tach(Math.min(SHOW.tach, s.rpm / 1000)); n[1] = at.speed(Math.min(SHOW.speed, s.mph)); Object.keys(SMALL).forEach((k, i) => { n[i + 2] = f(k); }); };
  let dicKey = '', scrKey = ''; const type = (c, t, x, y, s, col = WHITE, w = 600, al = 'center') => { c.fillStyle = col; c.font = `${w} ${s}px ${F}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y + s * .06); };
  out.drawDIC = (s) => {
    const key = JSON.stringify(s); if (key === dicKey) return; dicKey = key; const c = dg; const bg = c.createLinearGradient(0, 0, 0, 750); bg.addColorStop(0, '#04070c'); bg.addColorStop(1, '#070d18'); c.fillStyle = bg; c.fillRect(0, 0, 1038, 750);
    const rule = (y) => { const q = c.createLinearGradient(0, 0, 1038, 0); q.addColorStop(0, '#26405f'); q.addColorStop(.5, '#6f9ac6'); q.addColorStop(1, '#26405f'); c.fillStyle = q; c.fillRect(24, y, 990, 4); };
    type(c, 'Speed', 519, 52, 60, '#dfe8f4', 500); rule(98); type(c, s.speed, 519, 210, 180, WHITE, 600); type(c, s.unit, 519, 338, 54, '#dfe8f4', 500); rule(388);
    s.warn ? type(c, s.warn, 519, 440, 54, '#ffb12a', 700) : type(c, s.odo + ' mi', 519, 440, 56, '#dfe8f4', 500); rule(490);
    type(c, s.heading, 40, 566, 72, '#dfe8f4', 600, 'left'); c.fillStyle = '#4d7299'; c.fillRect(190, 512, 4, 106); type(c, s.temp, 230, 566, 62, '#dfe8f4', 500, 'left'); c.fillRect(500, 512, 4, 106);
    ['P', 'R', 'N', 'D', 'M'].forEach((q, i) => { const on = q === s.gear, x = 570 + i * 88; type(c, q, x, 566, on ? 92 : 68, on ? '#ff2a20' : '#cdd8e6', on ? 700 : 500); }); if (s.gear === 'M' && s.num) type(c, s.num, 994, 566, 84, WHITE, 700); dt.needsUpdate = true;
  };
  const ICON = [(c) => { c.beginPath(); c.moveTo(-10, 16); c.lineTo(-10, -18); c.lineTo(16, -24); c.lineTo(16, 10); c.stroke(); c.beginPath(); c.ellipse(-17, 17, 9, 7, -.3, 0, 7); c.ellipse(9, 11, 9, 7, -.3, 0, 7); c.fill(); }, (c) => { c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 26); c.moveTo(0, 4); c.lineTo(-13, 26); c.moveTo(0, 4); c.lineTo(13, 26); c.stroke(); for (const r of [12, 21]) { c.beginPath(); c.arc(0, -4, r, -.8, .8); c.moveTo(0, 0); c.stroke(); c.beginPath(); c.arc(0, -4, r, Math.PI - .8, Math.PI + .8); c.stroke(); } c.beginPath(); c.arc(0, -4, 5, 0, 7); c.fill(); }, (c) => { c.strokeRect(-14, -24, 28, 30); c.beginPath(); c.moveTo(-6, -12); c.lineTo(6, -12); c.moveTo(0, 6); c.lineTo(0, 26); c.stroke(); }, (c) => { c.beginPath(); c.arc(0, 2, 19, -1, 4.14); c.moveTo(0, -24); c.lineTo(0, 0); c.stroke(); }];
  out.drawScreen = (s) => {
    const key = JSON.stringify(s); if (key === scrKey) return; scrKey = key; const c = sg, W = 1164, H = 620, bg = c.createRadialGradient(W / 2, 250, 40, W / 2, 300, 760); bg.addColorStop(0, '#0b1626'); bg.addColorStop(1, '#02040a'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    type(c, s.temp, 60, 56, 44, WHITE, 500, 'left'); type(c, s.band, W / 2, 56, 38, '#9fb8d4', 500); type(c, s.clock, W - 60, 56, 44, WHITE, 500, 'right');
    type(c, s.freq, 60, 178, 132, WHITE, 500, 'left'); type(c, s.station, 64, 282, 48, WHITE, 600, 'left'); type(c, s.track.length > 26 ? s.track.slice(0, 25) + '…' : s.track, 64, 340, 38, '#9fb8d4', 500, 'left');
    for (let i = 0; i < 24; i++) { const h = 8 + 150 * (s.bars[i] || 0); c.fillStyle = `rgba(${90 + i * 5},${160 + i * 2},255,${.4 + .5 * i / 24})`; c.beginPath(); c.roundRect(640 + i * 19.5, 262 - h, 12, h, 3); c.fill(); } type(c, s.vol, W - 60, 340, 36, '#9fb8d4', 500, 'right');
    s.presets.forEach((p, i) => { const x = 40 + i * 275, on = i === s.on; c.fillStyle = on ? '#17345c' : '#070d19'; c.strokeStyle = on ? '#8fbdf2' : '#2c4668'; c.lineWidth = 4; c.beginPath(); c.roundRect(x, 398, 258, 186, 20); c.fill(); c.stroke(); c.save(); c.translate(x + 129, 466); c.scale(1.35, 1.35); c.strokeStyle = c.fillStyle = WHITE; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; ICON[[1, 1, 0, 3][i]](c); c.restore(); type(c, p, x + 129, 548, 40, WHITE, 500); }); st.needsUpdate = true;
  };
  return out;
};
}
