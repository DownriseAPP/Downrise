// Het toneel van de intro: tekent één beeld uit een toestand. Weet niets van tijd; dat regelt intro.js.
// WebGL rekent per pixel het licht op een lichaam van afgeronde vormen uit. Zonder WebGL tekent introflat.js dezelfde toestand.
// Er is één WebGL-toneel voor de hele app (sharedStage). De intro en de figuur op het dashboard gebruiken om de beurt hetzelfde,
// zodat het zware programma maar één keer wordt vertaald en er nooit twee tegelijk geheugen vasthouden.
// Eenheden: 1 = 1 cm in de wereld van de figuur, y omlaag. Dezelfde maten als de figuur op het dashboard, zodat ze naadloos in elkaar overgaan.
import { bodyPose } from '../vision/body.js';
import { CAP, LETTERS } from './wordmark.js';
export const FLOOR = 72.6, ROW = 84, DOWN_W = LETTERS[3][2], BIG = 1.27;
const RISE_X = LETTERS[4][1];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], add = (a, x, y) => [a[0] + x, a[1] + y];
export function joints(p, bend = 0) { const b = bodyPose(p, bend), o = {}; for (const k in b) o[k] = [b[k][0] * 100, 72 - b[k][1] * 100]; const l = Math.hypot(o.shoulder[0] - o.hip[0], o.shoulder[1] - o.hip[1]); o.d = [(o.shoulder[0] - o.hip[0]) / l, (o.shoulder[1] - o.hip[1]) / l]; o.up = [o.d[1], -o.d[0]]; return o; }
// Waar het woord op de rug ligt: het rust op billen en schouderbladen, zoals een echte balk zou doen.
export function backOf(p, bend) { const j = joints(p, bend), k = 11.2 + (CAP * BIG) / 2; return { x: j.shoulder[0] - j.d[0] * 51 + j.up[0] * k, y: j.shoulder[1] - j.d[1] * 51 + j.up[1] * k, a: Math.atan2(j.d[1], j.d[0]) }; }

// Het lichaam als afgeronde kegels: [van, naar, straal van, straal naar]. Eerst de verre ledematen, dan het lijf, dan de arm vooraan.
export const FAR = 6, BODY = 15;
const ARM = 7;
export function bones(p, bend) {
  const j = joints(p, bend), { ankle: a, knee: k, hip: h, shoulder: s, elbow: e, wrist: w, head: c, d, up } = j, on = (q, x, y) => [q[0] + d[0] * x + up[0] * y, q[1] + d[1] * x + up[1] * y];
  const side = (u, v, t, o) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]), m = mix(u, v, t); return [m[0] + ((v[1] - u[1]) / l) * o, m[1] - ((v[0] - u[0]) / l) * o]; };
  const fa = (q) => add(q, 4.6, -1.3), fl = (q) => add(q, 2.4, -0.3), heel = add(a, -4.2, -2.2), ball = add(a, 1.2, 6.4), flex = 1 - p;
  return [
    [fa(s), fa(e), 5.2, 3.9], [fa(e), fa(w), 3.9, 2.6], [fa(w), add(fa(w), 8, 1.2), 1.9, 1.3], [fl(h), fl(k), 7.2, 4.8], [fl(k), fl(a), 4.8, 2.9], [fl(heel), fl(ball), 3.2, 2.4],
    [heel, ball, 3.3, 2.7], [ball, add(ball, 5, 0.5), 2.5, 1.7], [k, a, 4.7, 2.9], [side(k, a, 0.12, -1.5), side(k, a, 0.5, -1.7), 4.5, 3.4], [h, k, 7.9, 4.9], [side(h, k, 0.15, 1.3), side(h, k, 0.68, 0.9), 7.3, 5.1], [on(h, -2.5, 3), on(h, 2, 3), 8.2, 7.6], [h, on(h, 9, 0), 8.1, 7.7], [on(h, 9, -0.4), on(h, 24, -0.6), 7.6, 8.5], [on(h, 26, -0.9), on(s, -6, -1.2), 9.1, 10.3], [on(s, -15, 2.7), on(s, 0, 1.6), 7.9, 6.4], [on(s, 2, 1.4), add(c, -2.5, 1.5), 5.4, 4.9], [c, c, 7.9, 7.9], [add(c, 3.6, 3.4), add(c, 3, 6.6), 4.9, 3.5], [add(c, 6.6, 1.6), add(c, 8.1, 3.6), 1.9, 1.1],
    [add(s, 0.3, 0.8), add(s, -0.4, 3.4), 6.2, 5.6], [s, e, 5, 3.7], [side(s, e, 0.25, -0.9 - flex * 0.5), side(s, e, 0.7, -0.6 - flex * 0.4), 4.3 + flex * 0.5, 3.6], [e, w, 3.7, 2.4], [side(e, w, 0.02, 0.2), side(e, w, 0.5, 0.4), 3.8, 3], [w, add(w, 5.4, 0.6), 2.2, 1.9], [add(w, 5.4, 0.6), add(w, 10, 1.3), 1.7, 1.2],
  ];
}

// Buiten deze strook rond de figuur (in cm) is het beeld zwart. Dat vullen we in één keer, in plaats van per pixel te rekenen.
const BAND = 158, REACH = (Math.hypot(DOWN_W, CAP) * BIG / 2 + 1).toFixed(1);
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;
#define N ${FAR + BODY + ARM}
uniform vec2 uRes,uOrg,uGrow;uniform float uS;uniform vec4 uC[N];uniform vec2 uR[N];uniform vec4 uBox;uniform vec4 uHip;
uniform vec4 uFig;uniform vec4 uLine;uniform vec4 uFill;uniform vec4 uGlowK;uniform vec4 uD;uniform vec4 uD2;uniform vec4 uRise;uniform vec4 uCut;uniform vec4 uWord;uniform vec4 uBg;uniform sampler2D uTex;uniform vec4 uRowA,uRowB,uRowC;
uniform vec4 uKit,uKitB,uPant,uTor,uSho,uWri,uHead,uHd,uHdB,uAur,uAurB,uDim;
const vec3 G=vec3(.2235,1.,.4157);
// Bewust geen pow(x,2.) en geen smoothstep met omgekeerde grenzen: bij een negatieve x of omgekeerde grens mag een grafische chip er alles van maken.
float sq(float x){return x*x;}
void cone(vec2 p,vec4 c,vec2 r,inout float sw,inout vec2 g){vec2 pa=p-c.xy,ba=c.zw-c.xy;float t=clamp(dot(pa,ba)/max(dot(ba,ba),1e-4),0.,1.);vec2 v=pa-ba*t;float R=mix(r.x,r.y,t),e=R-length(v);float w=exp(clamp(e*.50,-30.,20.));sw+=w;g+=w*v/R;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float samp(vec4 row,vec2 q){if(q.x<-2.||q.x>178.||q.y<-1.5||q.y>${(CAP + 1.5).toFixed(2)})return 0.;return texture2D(uTex,row.xy+q*row.zw).a;}
vec3 light(vec2 g,float mat,float arm,float y,float ao){
  float m=length(g);g*=m>1.?1./m:1.;float nz=sqrt(max(0.,1.-dot(g,g)));vec3 n=vec3(g,nz);
  float top=max(0.,dot(n,vec3(-.225,-.86,.46))),rim=pow(max(0.,dot(g,vec2(-.2,-.98))),7.),back=pow(max(0.,dot(g,vec2(.96,-.28))),9.);
  float low=max(0.,dot(n,vec3(.1,.93,.35)))*exp((y-72.)/34.),spec=pow(max(0.,dot(n,normalize(vec3(-.18,-.62,.8)))),26.);
  vec3 alb=mix(vec3(.62,.66,.645),vec3(.115,.135,.125),mat);alb=mix(alb,G*.92,arm*uFig.w);
  vec3 c=alb*(.045+.10*nz+top*uGlowK.w)*ao;c+=vec3(.93,.97,.95)*(rim*.62+back*.16+spec*.10*(1.-mat))*uGlowK.w*mix(1.,.45,mat)*mix(1.,.55,arm*uFig.w);
  c+=G*low*uGlowK.x*(.62*mix(1.,.5,mat)+.25)*ao;return c;}
// ---- Kleding, hoofd en gloed. Alles staat uit zolang de vierde waarde 0 is, zoals in de intro. ----
// Stof: zachter licht dan huid. me 1 is metaal, met strepen weerkaatsing.
vec3 dress(vec2 g,vec3 alb,float y,float ao,float me){
  float m=length(g);g*=m>1.?1./m:1.;vec3 n=vec3(g,sqrt(max(0.,1.-dot(g,g))));float top=max(0.,dot(n,vec3(-.225,-.86,.46))),rim=pow(max(0.,dot(g,vec2(-.2,-.98))),7.),back=pow(max(0.,dot(g,vec2(.96,-.28))),9.);
  vec3 c=alb*(.10+.20*n.z+top*uGlowK.w*1.08)*ao+vec3(.93,.97,.95)*(rim*.30+back*.10)*uGlowK.w;
  if(me>0.){float h=dot(n,vec3(-.16,-.74,.65)),b=abs(fract(h*1.35+.12)*2.-1.);c=mix(c,(alb*(.16+1.25*b*b)+vec3(1.,.98,.92)*pow(max(h,0.),22.)*.8)*ao,me);}
  return c+G*max(0.,dot(n,vec3(.1,.93,.35)))*exp((y-72.)/34.)*uGlowK.x*.5*ao;}
// Patroon van het shirt op plek t langs de rug en v dwars erop. Geeft kleur, en in em hoeveel de naad zelf licht geeft.
vec3 weave(float t,float v,float px,out float me,out float em){
  vec3 c=uKit.rgb,d=uKitB.rgb;float P=uKitB.w,L=uDim.x;me=0.;em=0.;
  if(P<.5)c=mix(c,d,smoothstep(-px,px,t+v*.22-L+.6));
  else if(P<1.5)c=mix(c,d,smoothstep(-px,px,1.25-abs(v+.6)));
  else if(P<2.5)c=mix(c,d,smoothstep(-px,px,(.25-abs(fract((t+v*v*.018)/9.)-.5))*9.));
  else if(P<3.5)c=mix(c,d,smoothstep(2.,L-3.,t+v*.7));
  else if(P<4.5)me=1.;
  else if(P<5.5){float s=min(abs(v+.6),abs(t-L*.66+abs(v+.6)*.75));em=smoothstep(px,-px,s-.5)+.30*exp(-s*.9);}
  else if(P<6.5)c=mix(c,d,smoothstep(-px,px,3.1-abs(t-L*.60+v*.85)));
  else if(P<7.5){me=.45;c*=.72+.55*mod(floor((t+v)*.8)+floor((t-v)*.8),2.);}
  else if(P<8.5){float n=noise(vec2(t*.15+2.,v*.19))*.62+noise(vec2(t*.33+9.,v*.40+4.))*.38;vec3 k=mix(c,d,smoothstep(.50,.53,n));c=mix(c*1.55+.05,k,smoothstep(.34,.37,n));} // camouflage in drie tinten
  else if(P<9.5){float h=L*.20+15.*noise(vec2(v*.34+3.,1.7))+8.*noise(vec2(v*.75+8.,t*.06)),m=smoothstep(px,-px,t-h);c=mix(c,d,m);c=mix(c,min(d*1.15+vec3(.10,.22,.06),1.),smoothstep(px,-px,t-h+7.));} // vlammen vanaf de heup
  else{vec2 q=vec2(t,v)/4.4,i=floor(q),j=fract(q)-.5;float h=hash(i);j-=vec2(hash(i+7.)-.5,hash(i+13.)-.5)*.5;c=mix(c,d*.62,smoothstep(-4.,L+6.,t+v)*.75);em=smoothstep(.24,.03,abs(j.x)+abs(j.y)+6.*abs(j.x*j.y))*step(.38,h)*(.55+.45*sin(uDim.y*2.+h*40.))*1.5;} // sterren
  return c;}
// Hoeveel mouw er op dit punt van de arm zit.
float sleeve(vec2 p,float px){if(uKit.w<1.5)return 0.;if(uKit.w<2.5)return smoothstep(-px,px,11.5-dot(p-uSho.xy,uSho.zw));return smoothstep(-px,px,-4.2-dot(p-uWri.xy,uWri.zw));}
float edge(float e,float px){return smoothstep(-px*.6,px*.6,e);}
float ball(vec2 p,vec2 a,vec2 b,vec2 r,out vec2 g){float s=0.;g=vec2(0.);cone(p,vec4(a,b),r,s,g);g/=max(s,1e-12);return log(max(s,1e-12))/.50;}
// Wat hij op zijn hoofd heeft. k: hoeveel hoofd hier zit, gb: de bolling van het hoofd.
void crown(vec2 p,float px,float k,vec2 gb,inout vec3 c,inout float al){
  vec2 q=p-uHead.xy,f=uHead.zw,o=vec2(f.y,-f.x),g;if(dot(q,q)>420.)return;float u=dot(q,f),w=dot(q,o),K=uHd.w,T=uDim.y,m,e;vec2 C=uHead.xy;vec3 A=uHd.rgb,B=uHdB.rgb;float me=uHdB.w;
  if(K<1.5){ // band met twee losse einden
    vec2 b=C-f*7.9+o*1.3;e=ball(p,b,b-f*(5.2)+o*(-2.4+1.3*sin(T*2.1)),vec2(1.15,.6),g);m=edge(e,px)*(1.-k);c=mix(c,dress(g,B*.8,p.y,1.,me),m);al=max(al,m);
    e=ball(p,b,b-f*(3.4)+o*(-4.6+1.1*sin(T*2.1+1.2)),vec2(1.15,.6),g);m=edge(e,px)*(1.-k);c=mix(c,dress(g,B*.65,p.y,1.,me),m);al=max(al,m);
    float d=w-3.3+.034*u*u;m=smoothstep(-px,px,2.-abs(d))*k*step(length(q),12.);c=mix(c,dress(gb,mix(A,B,smoothstep(-px,px,.42-abs(d+.1))),p.y,1.,me),m);}
  else if(K<2.5||(K>5.5&&K<6.5)){ // pet of muts
    bool hat=K>5.5;float r=hat?8.7:8.3,low=hat?1.4+.012*u*u:1.7+.020*u*u;
    if(hat){e=ball(p,C+o*10.1-f*.8,C+o*10.1-f*.8,vec2(2.5),g);m=edge(e+noise(p*1.6)*.7-.35,px);c=mix(c,dress(g,B,p.y,1.,0.),m);al=max(al,m);}
    e=ball(p,C+o*.3,C+o*.3,vec2(r),g);m=edge(e,px)*smoothstep(-px,px,w-low);vec3 t=A;if(hat){float cu=smoothstep(-px,px,3.3-(w-low));t=mix(A*(.86+.14*step(.5,fract(u*.55))),B*(.8+.2*step(.5,fract(u*.55))),cu);}else t=mix(A,B,smoothstep(-px,px,.32-abs(u+.4)));
    c=mix(c,dress(g,t,p.y,1.,me),m);al=max(al,m);
    if(!hat){e=ball(p,C+f*6.4+o*1.9,C+f*14.4+o*.7,vec2(1.25,.75),g);m=edge(e,px);c=mix(c,dress(g,B,p.y,1.,me),m);al=max(al,m);}}
  else if(K<3.5){ // sportbril
    m=smoothstep(-px,px,.8-abs(w+.1+.012*u*u))*k*smoothstep(px,-px,u-1.4)*step(length(q),12.);c=mix(c,dress(gb,A,p.y,1.,me),m);
    float l=smoothstep(-px,px,2.35-abs(w-.1))*smoothstep(-px,px,u-1.1)*max(k,edge(8.7-length(q),px));vec3 t=mix(vec3(.015,.02,.02),A,.30+.55*smoothstep(-2.4,2.2,w))*(.55+.45*smoothstep(1.,8.,u));t+=vec3(1.)*smoothstep(.55,0.,abs(w-1.05))*smoothstep(2.4,3.6,u)*.55;c=mix(c,t,l);al=max(al,l);}
  else if(K<4.5){ // koptelefoon
    float r=length(q);m=smoothstep(-px,px,.95-abs(r-8.9))*smoothstep(-px,px,w+.6);vec2 nn=q/max(r,.01);c=mix(c,dress(nn*(r-8.9)/.95*.8+vec2(-.05,-.2),A*1.4,p.y,1.,.35),m);al=max(al,m);
    vec2 h=q+f*.7+o*.9;r=length(h);m=edge(4.1-r,px);c=mix(c,dress(h/4.6,A*1.25,p.y,1.,.35),m);c=mix(c,B*(.75+.25*sin(T*3.)),smoothstep(-px,px,.55-abs(r-2.7))*m);al=max(al,m);}
  else if(K>7.5){ // masker: alles dicht behalve een spleet voor de ogen, en een losse knoop achter
    vec2 b=C-f*7.9+o*.6;e=ball(p,b,b-f*4.6+o*(-2.8+1.2*sin(T*2.1)),vec2(1.2,.6),g);m=edge(e,px)*(1.-k);c=mix(c,dress(g,B*.8,p.y,1.,0.),m);al=max(al,m);
    float slit=smoothstep(-px,px,1.35-abs(w-.7+.02*u*u))*smoothstep(-px,px,u-.8);m=k*step(length(q),12.);c=mix(c,dress(gb,mix(A,B,smoothstep(-px,px,.62-abs(w-3.6+.03*u*u))),p.y,1.,0.),m*(1.-slit));c=mix(c,vec3(.02,.025,.03),m*slit*.82);}
  else if(K>6.5){ // kroon
    float s=abs(fract(u/4.4+.5)-.5)*2.,hi=6.4+4.4*pow(1.-s,1.3),lo=3.7+.020*u*u,in_=smoothstep(px,-px,abs(u)-7.6);m=smoothstep(-px,px,w-lo)*smoothstep(-px,px,hi-w)*in_;c=mix(c,dress(vec2(u/8.6,-.35+.25*sin(w)),A,p.y,1.,1.),m);al=max(al,m);
    vec2 z=vec2((fract(u/4.4+.5)-.5)*4.4,w-hi+s*9.);float d=length(vec2((fract(u/4.4+.5)-.5)*4.4,w-10.9));m=smoothstep(px,-px,d-.95)*in_;c=mix(c,mix(A,vec3(1.),.35),m);al=max(al,m);d=length(vec2((fract(u/4.4)-.5)*4.4,w-5.2));m=smoothstep(px,-px,d-.8)*in_*step(z.x,99.);c=mix(c,B,m);}
  else{ // halo
    vec2 h=vec2(u/7.4,(w-13.4-.5*sin(T*1.7))/2.2);float r=length(h),d=abs(r-1.)*mix(2.2,7.4,abs(h.x)/max(r,.01));m=smoothstep(px,-px,d-.62);float gl=.55*exp(-d*.55);vec3 t=mix(A,vec3(1.),.45);float a=max(m,gl*(1.-al)),n=max(al,a);c=mix(c,mix(A,t,m),a/max(n,1e-4));al=n;}
}
// De gloed om hem heen. o is hoe ver je buiten zijn lijf zit, dir welke kant dat op is.
vec4 aura(vec2 p,float o,vec2 dir){
  float K=uAur.w,T=uDim.y,a=0.,s=0.;vec3 A=uAur.rgb,B=uAurB.rgb,c=mix(B,A,clamp(o/4.5,0.,1.));
  if(K<1.5)a=.95*exp(-o/3.6)*(.88+.12*sin(T*1.9));
  else if(K<2.5){float n=noise(vec2(p.x*.17,p.y*.12+T*2.3))*.62+noise(vec2(p.x*.40+7.,p.y*.27+T*4.4))*.38,up=smoothstep(.35,-.75,dir.y),r=1.7+up*13.*n*n*n;a=exp(-o/r)*(.55+.75*n)*(1.-smoothstep(9.,24.,o));c=mix(B,A,clamp(o/(r*1.1),0.,1.));c=mix(c,A*vec3(.75,.35,.3),clamp(o/(r*2.6)-.5,0.,1.));}
  else if(K<3.5){float n=noise(p*.21+vec2(T*1.4,-T*2.))+.5*noise(p*.55-vec2(T*3.,T)),l=abs(o-1.2-7.*max(n-.62,0.)),z=step(.42,hash(vec2(floor(T*7.),floor((p.x+p.y)*.045))));s=z*(smoothstep(.55,.12,l)+.45*exp(-l*1.1))*(.45+.9*noise(p*.16+T*3.));a=.50*exp(-o/3.6);c=mix(A,B,clamp(s*1.1,0.,1.));a=max(a,min(1.,s)*exp(-o/16.));}
  else if(K<4.5){vec2 q=p/4.6+vec2(0.,T*.35),i=floor(q),j=fract(q)-.5;float h=hash(i),w=hash(i+19.);j-=vec2(h-.5,w-.5)*.55;s=smoothstep(.34,.02,abs(j.x)+abs(j.y)+7.*abs(j.x*j.y))*pow(.5+.5*sin(T*2.4+h*44.),2.)*step(.35,w)*exp(-o/13.);a=.85*exp(-o/3.8);c=mix(c,vec3(1.,.97,.82),s);a=max(a,min(1.,s*1.7));}
  else if(K<5.5){vec3 h=.55+.45*cos(6.2832*(p.x*.0062-p.y*.009-T*.10+vec3(0.,.33,.67)));c=mix(h,B,exp(-o*.9)*.6);a=.95*exp(-o/4.2);}
  else if(K<6.5){a=.90*exp(-o/2.6);for(int i=0;i<2;i++){float z=i<1?3.7:5.6;vec2 q=p/z+vec2(.35*sin(T*.5+float(i)*2.),-T*(i<1?.55:.8)),n=floor(q),j=fract(q)-.5;float h=hash(n+float(i)*31.),w=hash(n+19.);j-=vec2(h-.5,w-.5)*.6;s=smoothstep(.10+.10*w,.02,length(j))*step(.48,h)*exp(-o/12.);c=mix(c,vec3(.93,.98,1.),s);a=max(a,s);}}
  else{float n=noise(vec2(p.x*.09+T*.16,p.y*.10+T*.55))*.6+noise(vec2(p.x*.22-T*.2,p.y*.20+T*.9))*.4;a=exp(-o/6.2)*clamp(.10+1.35*n*n,0.,1.);c=mix(A,B,n*n*exp(-o/5.));}
  a=min(1.,a)*uAurB.w*(1.-smoothstep(70.5,73.,p.y));c*=a;return vec4(c,max(c.r,max(c.g,c.b)));}
vec4 figure(vec2 p){
  if(p.x<uBox.x||p.y<uBox.y||p.x>uBox.z||p.y>uBox.w)return vec4(0.);
  float px=1./uS;vec3 c=vec3(0.);float al=0.;float sw=0.;vec2 g=vec2(0.);float out_=-60.;vec2 dir=vec2(0.);
  float sa=0.;vec2 ga=vec2(0.);for(int i=${FAR + BODY};i<N;i++)cone(p,uC[i],uR[i],sa,ga);float ea=log(max(sa,1e-12))/.50,ka=smoothstep(-px*.6,px*.6,ea);
  if(ka<1.){
    for(int i=0;i<${FAR};i++)cone(p,uC[i],uR[i],sw,g);float e=log(max(sw,1e-12))/.50,k=smoothstep(-px*.6,px*.6,e);if(k>0.){c=light(g/sw,0.,0.,p.y,.8)*.3;if(uKit.w>1.5)c=mix(c,dress(g/sw,uKit.rgb,p.y,.8,uKitB.w>3.5&&uKitB.w<4.5?1.:0.)*.34,sleeve(p-vec2(4.6,-1.3),px));al=k;}out_=e;dir=g;
    sw=0.;g=vec2(0.);for(int i=${FAR};i<${FAR + BODY};i++)cone(p,uC[i],uR[i],sw,g);e=log(max(sw,1e-12))/.50;k=smoothstep(-px*.6,px*.6,e);
    if(k>0.){vec2 q=p-uHip.xy;float t=dot(q,uHip.zw),v=dot(q,vec2(uHip.w,-uHip.z));float sh=smoothstep(-px,px,6.6-t+v*.10)*smoothstep(-px,px,t+25.+v*.20);
      float ao=1.-.62*smoothstep(-5.,.3,ea)*step(0.,p.x-60.);vec3 b=light(g/sw,sh,0.,p.y,ao);
      if(uPant.w>0.)b=mix(b,dress(g/sw,uPant.rgb,p.y,ao,0.),sh);
      if(uKit.w>.5){vec2 z=p-uTor.xy;float a=dot(z,uTor.zw),d=dot(z,vec2(uTor.w,-uTor.z)),me,em;vec3 w=weave(a,d,px,me,em);float s=(1.-sh)*smoothstep(-px,px,a)*smoothstep(-px,px,uDim.x+1.6-a-d*.22);b=mix(b,dress(g/sw,w,p.y,ao,me)+uKitB.rgb*em*(.55+.45*ao),s);}
      c=mix(c,b,k);al=max(al,k);}
    if(e>out_){out_=e;dir=g;}
    if(uHd.w>.5)crown(p,px,k,g/max(sw,1e-12),c,al);
  }
  vec3 am=light(ga/max(sa,1e-12),0.,1.,p.y,1.);
  if(uKit.w>1.5&&ka>0.){vec2 z=p-uSho.xy;float s=sleeve(p,px),P=uKitB.w,l=0.;if(P>4.5&&P<5.5&&uKit.w>2.5){vec2 a=vec2(uSho.w,-uSho.z),b=vec2(uWri.w,-uWri.z);l=min(abs(dot(z,a))+max(0.,dot(z,uSho.zw)-uDim.z)*9.,abs(dot(p-uWri.xy,b))+max(0.,-uDim.w-dot(p-uWri.xy,uWri.zw))*9.);l=smoothstep(px,-px,l-.45)+.28*exp(-l*.9);}
    vec3 t=P>2.5&&P<3.5?uKitB.rgb:P>6.5&&P<7.5?uKit.rgb*.95:uKit.rgb;if(P<2.5&&uKit.w<2.5)t=mix(t,uKitB.rgb,smoothstep(-px,px,dot(z,uSho.zw)-9.9));am=mix(am,dress(ga/max(sa,1e-12),t,p.y,1.,P>3.5&&P<4.5?1.:P>6.5&&P<7.5?.45:0.)+uKitB.rgb*l,s);}
  c=mix(c,am,ka);al=max(al,ka);if(ea>out_){out_=ea;dir=ga;}
  float seen=smoothstep(uFig.y-26.,uFig.y-4.,p.x);vec4 f=vec4(c*(1.-seen*(1.-uFig.z)),1.)*al;
  if(uAur.w>.5&&al<1.)f+=aura(p,max(0.,-out_),dir/max(length(dir),1e-20))*(1.-al);
  return f*uFig.x;}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),p=(fc-uOrg)/uS;float px=1./uS;
  float cx=(p.x-78.)/120.;vec3 bg=vec3(.030,.036,.034)*exp(-cx*cx*2.2)*exp(-abs(p.y-20.)/85.)*(1.-smoothstep(${(BAND - 48).toFixed(1)},${BAND.toFixed(1)},abs(p.y-20.)))*uBg.y;
  float under=exp(-abs(p.y-74.)/20.)*exp(-sq((p.x-uGrow.x)/62.));bg+=G*under*uGlowK.x*.17;
  vec3 col=bg;float a=uBg.x;col*=uBg.x;
  // DOWN, met bewegingsonscherpte langs zijn echte snelheid
  if(uD.w>0.&&abs(p.x-uD.x)<${REACH}+abs(uD2.y)&&abs(p.y-uD.y)<${REACH}+abs(uD2.z)){float co=cos(uD2.x),si=sin(uD2.x),s=0.;vec2 V=uD2.yz;float n=clamp(floor(length(V)/px*.5),0.,10.);
    for(int i=0;i<11;i++){if(float(i)>n)break;float f=n>0.?float(i)/n-.5:0.;vec2 q=p-uD.xy-V*f;q=vec2(co*q.x+si*q.y,-si*q.x+co*q.y)/uD.z+vec2(${(DOWN_W / 2).toFixed(2)},${(CAP / 2).toFixed(2)});if(q.x<${(DOWN_W + 0.5).toFixed(2)})s+=samp(uD2.w>.5?uRowA:uRowB,q);}
    s/=n+1.;vec2 q=p-uD.xy;float shade=mix(1.,.80,smoothstep(-9.,10.,-si*q.x+co*q.y));float k=s*uD.w;vec3 w=vec3(.961,.973,.965)*shade;w+=vec3(1.)*uWord.y*exp(-sq((p.x-uWord.x-(p.y-ROW)*-.35)/9.))*.35;col=mix(col,min(w,1.),k);a=max(a,k);}
  // RISE, letter voor letter omhoog achter een onzichtbare rand
  if(uWord.w>0.){float x=p.x+10.,o=x<uCut.x?uRise.x:x<uCut.y?uRise.y:x<uCut.z?uRise.z:uRise.w;vec2 q=vec2(x,p.y-ROW-o);float k=x>${(RISE_X - 1).toFixed(2)}?samp(uRowB,q)*(1.-smoothstep(ROW+${(CAP + 0.35).toFixed(2)},ROW+${(CAP + 0.7).toFixed(2)},p.y))*uWord.w:0.;
    float gl=samp(uRowC,vec2(clamp(x,-1.9,177.9),clamp(p.y-ROW,-1.4,${(CAP + 1.4).toFixed(2)})))*exp(-max(max(ROW-1.4-p.y,p.y-ROW-${(CAP + 1.4).toFixed(2)}),0.)/2.6)*exp(-max(max(${(RISE_X - 1.9).toFixed(2)}-x,x-177.9),0.)/2.6);col+=G*gl*uGlowK.y*uWord.w*uBg.x;
    vec3 w=G+vec3(1.)*uWord.y*exp(-sq((p.x-uWord.x-(p.y-ROW)*-.35)/9.))*.5;col=mix(col,min(w,1.),k);a=max(a,k);}
  // Weerspiegeling in de vloer, dan de vloerlijn, dan de figuur zelf
  if(uGlowK.z>0.&&p.y>${FLOOR}&&p.y<${FLOOR + 26}){vec4 r=figure(vec2(p.x,${(FLOOR * 2).toFixed(1)}-p.y));float f=uGlowK.z*exp(-(p.y-${FLOOR})/7.5);col+=r.rgb*f*uBg.x;}
  vec2 c=vec2((uLine.x+uLine.y)*.5,uLine.z+uLine.w*.5),b=vec2((uLine.y-uLine.x)*.5,uLine.w*.5);vec2 d=abs(p-c)-b+b.y;float ln=length(max(d,0.))+min(max(d.x,d.y),0.)-b.y,lk=(1.-smoothstep(-px*.6,px*.6,ln))*uBg.z;
  float gr=smoothstep(-px,px,p.x-uFill.x)*smoothstep(-px,px,uFill.y-p.x);vec3 lc=mix(vec3(.149,.173,.161)+vec3(.55)*uFill.w,G,gr);lc+=vec3(.75)*uFill.z*exp(-sq((p.x-uGrow.y)/11.));
  col+=G*exp(-max(ln,0.)/5.)*smoothstep(-9.,9.,p.x-uFill.x)*smoothstep(-9.,9.,uFill.y-p.x)*.20*uGlowK.x*uBg.x;col=mix(col,min(lc,1.),lk);a=max(a,lk);
  vec4 f=figure(p);col=col*(1.-f.a)+f.rgb;a=a*(1.-f.a)+f.a;
  col+=(hash(gl_FragCoord.xy)-.5)/255.*a;gl_FragColor=vec4(clamp(col,0.,1.),a);}`.replaceAll('ROW', ROW.toFixed(1));

// Tekent de letters op precies de maat waarop ze straks staan, zodat het eindbeeld haarscherp is.
function atlas(S) {
  const big = Math.min(S * BIG, 12), pad = 3, w = Math.ceil(Math.max(DOWN_W * big, 176 * S) + 6 * S + 8), hA = Math.ceil((CAP + pad * 2) * big), hB = Math.ceil((CAP + pad * 2) * S), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = hA + hB * 2;
  const put = (from, to, s, y) => { x.save(); x.translate(pad * s, y + pad * s); x.scale(s, s); x.fill(new Path2D(LETTERS.slice(from, to).map((l) => l[3]).join(''))); x.restore(); }; x.fillStyle = '#fff'; put(0, 4, big, 0); put(0, 8, S, hA);
  // Gloed: alleen de schaduw van RISE, zelf buiten beeld getekend.
  x.save(); x.beginPath(); x.rect(0, hA + hB, w, hB); x.clip(); x.shadowColor = '#fff'; x.shadowBlur = 4.5 * S; x.shadowOffsetX = w * 2; x.translate(-w * 2, 0); put(4, 8, S, hA + hB); x.restore();
  const row = (s, y) => [(pad * s) / w, (y + pad * s) / c.height, s / w, s / c.height]; return { c, A: row(big, 0), B: row(S, hA), C: row(S, hA + hB) };
}
function glStage(cv) {
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl || gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < 96 || !((gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision || 0) >= 23)) return null;
  // Vertalen gebeurt op de achtergrond. Pas als het klaar is vragen we het resultaat op; eerder vragen zet de hele app stil.
  const side = gl.getExtension('KHR_parallel_shader_compile'), sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  const N = FAR + BODY + ARM, C = new Float32Array(N * 4), Q = new Float32Array(N * 2), U = {}, NAMES = ['uRes', 'uOrg', 'uGrow', 'uS', 'uC', 'uR', 'uBox', 'uHip', 'uFig', 'uLine', 'uFill', 'uGlowK', 'uD', 'uD2', 'uRise', 'uCut', 'uWord', 'uBg', 'uRowA', 'uRowB', 'uRowC', 'uKit', 'uKitB', 'uPant', 'uTor', 'uSho', 'uWri', 'uHead', 'uHd', 'uHdB', 'uAur', 'uAurB', 'uDim'], v4 = (n, a, b, c, d) => gl.uniform4f(U[n], a, b, c, d); let state = 0, made = 0; // state: 0 bezig, 1 klaar, -1 lukt niet
  const setup = () => {
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn('DOWNRISE intro', gl.getAttachedShaders(pr).map((q) => gl.getShaderInfoLog(q)).join(' ')); return -1; }
    for (const n of NAMES) U[n] = gl.getUniformLocation(pr, n); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); v4('uCut', (LETTERS[4][2] + LETTERS[5][1]) / 2, (LETTERS[5][2] + LETTERS[6][1]) / 2, (LETTERS[6][2] + LETTERS[7][1]) / 2, 0); return 1;
  };
  return {
    kind: 'webgl', cv, owner: '', side: !!side,
    // true: klaar, false: nog bezig, null: dit lukt niet. now: niet wachten maar meteen het antwoord, ook als dat even stilstaat.
    ready(now = false) { if (!state) { if (gl.isContextLost()) state = -1; else if (now || !side || gl.getProgramParameter(pr, side.COMPLETION_STATUS_KHR)) state = setup(); } return state ? state > 0 : false; },
    failed: () => state < 0 || gl.isContextLost(), lost: () => gl.isContextLost(),
    // De letters, op de maat waarop ze straks scherp moeten zijn. Los van de resolutie van het beeld, dus minder scherp tekenen kost geen nieuwe letters.
    type(S) { if (!(S > 0) || Math.abs(made - S) < 0.001) return; made = S; const t = atlas(S); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t.c); v4('uRowA', ...t.A); v4('uRowB', ...t.B); v4('uRowC', ...t.C); t.c.width = t.c.height = 0; },
    draw(s) {
      const w = cv.width, h = cv.height, top = Math.max(0, Math.floor(s.org[1] + (20 - BAND) * s.S)), low = Math.min(h, Math.ceil(s.org[1] + (20 + BAND) * s.S));
      gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, s.bg); gl.clear(gl.COLOR_BUFFER_BIT); if (low <= top) return; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, h - low, w, low - top);
      gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uOrg, s.org[0], s.org[1]); gl.uniform1f(U.uS, s.S);
      const b = bones(s.p, s.bend); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < N; i++) { const [m, n, r, q] = b[i], R = Math.max(r, q) + 3; C[i * 4] = m[0]; C[i * 4 + 1] = m[1]; C[i * 4 + 2] = n[0]; C[i * 4 + 3] = n[1]; Q[i * 2] = r; Q[i * 2 + 1] = q; x0 = Math.min(x0, m[0] - R, n[0] - R); y0 = Math.min(y0, m[1] - R, n[1] - R); x1 = Math.max(x1, m[0] + R, n[0] + R); y1 = Math.max(y1, m[1] + R, n[1] + R); }
      // Kleding, hoofd en gloed: alleen als er een avatar bij hoort. De intro heeft die niet en tekent precies zoals voorheen.
      const j = joints(s.p, s.bend), wr = s.wear, kit = wr?.kit, hd = wr?.head, au = wr?.aura, to = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, o3 = [0, 0, 0];
      v4('uKit', ...(kit?.c || o3), kit?.c ? 1 + kit.s : 0); v4('uKitB', ...(kit?.d || o3), kit?.p || 0); v4('uPant', ...(kit?.b || o3), kit?.b ? 1 : 0); v4('uHd', ...(hd?.c || o3), hd?.k || 0); v4('uHdB', ...(hd?.d || o3), hd?.m || 0); v4('uAur', ...(au?.c || o3), au?.k || 0); v4('uAurB', ...(au?.d || o3), au ? wr.power ?? 1 : 0); v4('uDim', Math.hypot(j.shoulder[0] - j.hip[0], j.shoulder[1] - j.hip[1]), s.time || 0, Math.hypot(j.elbow[0] - j.shoulder[0], j.elbow[1] - j.shoulder[1]), Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[1] - j.elbow[1]));
      if (wr) { v4('uTor', ...j.hip, ...j.d); v4('uSho', ...j.shoulder, ...to(j.shoulder, j.elbow)); v4('uWri', ...j.wrist, ...to(j.elbow, j.wrist)); v4('uHead', ...j.head, Math.cos(0.49), Math.sin(0.49)); if (hd) { x1 += 9; y0 -= 14; } if (au) { x0 -= 26; y0 -= 30; x1 += 26; } }
      gl.uniform4fv(U.uC, C); gl.uniform2fv(U.uR, Q); v4('uBox', x0, y0, x1, y1); const l = Math.hypot(j.hip[0] - j.knee[0], j.hip[1] - j.knee[1]); v4('uHip', j.hip[0], j.hip[1], (j.hip[0] - j.knee[0]) / l, (j.hip[1] - j.knee[1]) / l);
      gl.uniform2f(U.uGrow, s.warm, s.glint); v4('uFig', s.fig, s.sweep, s.dark, s.arm); v4('uLine', ...s.line); v4('uFill', s.fill[0], s.fill[1], s.shine, s.white); v4('uGlowK', s.green, s.glow, s.mirror, s.key);
      v4('uD', s.down.x, s.down.y, s.down.s, s.down.o); v4('uD2', s.down.a, s.down.vx, s.down.vy, s.down.s > 1.12 ? 1 : 0); v4('uRise', ...s.rise); v4('uWord', s.sheen, s.sheenK, 0, s.word); v4('uBg', s.bg, s.spot, s.lineO, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // Klopt het beeld? Sommige grafische chips geven geen fout maar tekenen niets, of onzin. Daarom lezen we vijf punten na waarvan we weten wat er hoort te staan:
    // rug en letter D licht, vloerlijn en letter I groen, en de lucht boven de figuur donker. s is het eindbeeld.
    proof(s) {
      this.draw(s); const px = new Uint8Array(4), j = joints(s.p, s.bend), at = (x, y) => { gl.readPixels(Math.round(s.org[0] + x * s.S), Math.round(cv.height - 1 - s.org[1] - y * s.S), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; };
      const back = at((j.hip[0] + j.shoulder[0]) / 2, (j.hip[1] + j.shoulder[1]) / 2 - 3), D = at(LETTERS[0][1] - 10 + 2, ROW + CAP / 2), line = at(78, FLOOR + 1.5), I = at((LETTERS[5][1] + LETTERS[5][2]) / 2 - 10, ROW + CAP / 2), air = at(78, -28), green = (c) => c[1] > 120 && c[1] > c[0] + 60; return Math.min(...back) > 45 && Math.min(...D) > 120 && green(line) && green(I) && Math.max(...air) < 60;
    },
    // Hoeveel milliseconden één beeld de grafische chip kost. proof tekende al een keer; daarbij wordt de rest van het programma afgebouwd.
    cost(s) { const px = new Uint8Array(4), time = (f) => { const t = performance.now(); f(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }; const idle = time(() => gl.clear(gl.COLOR_BUFFER_BIT)); return Math.max(0.1, time(() => this.draw(s)) - idle); },
    rest() { cv.width = cv.height = 1; }, close() { gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.width = cv.height = 0; },
  };
}
let shared = null, never = false; // never: dit toestel kan het niet, of te langzaam
export function sharedStage() {
  if (shared?.failed()) { const was = shared.lost(); closeStage(); if (!was) never = true; } if (never) return null; // een weggevallen verbinding mag het later opnieuw proberen, een fout in het programma niet
  if (!shared) { try { shared = glStage(document.createElement('canvas')); } catch (e) { console.warn('DOWNRISE intro', e?.message); } if (!shared) never = true; } return shared;
}
export function closeStage(forGood = false) { const s = shared; shared = null; if (forGood) never = true; try { s?.close(); } catch { /* al weg */ } }
