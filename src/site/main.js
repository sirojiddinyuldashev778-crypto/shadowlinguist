import './site.css';
import qrcode from 'qrcode-generator';
import { LESSONS, wordsOf } from '../data/course.js';
import { day, languageSwitch, onLanguage, say, t } from '../i18n/index.js';
import { createExercises } from './mashq.js';
import { createMusic } from './musiqa.js';
import { createResults } from './natijalar.js';
import { issueCertificate, loadAttempts, registerParticipant, saveAttempt, scoreSpeech, sendCode, signIn } from './studyApi.js';
import { createSky } from './osmon.js';
import { adviceFor, exerciseFor } from './tovushlar.js';
import { speechFrom } from './wav.js';

const $ = (i) => document.getElementById(i),
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COLS = 256,
  BANDS = 64,
  cv = $('c'),
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });

/* ---------- the picture: one point cloud, drawn as building, reflection and tile ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec2 aB; layout(location=2) in vec2 aT; layout(location=3) in vec2 aG;
uniform vec2 uRes,uYaw; uniform float uK,uHor,uX,uDpr,uTime,uForm,uTile,uP,uQ,uLv,uMir,uGhost,uCalm,uFa,uStars,uDim,uNat; uniform vec3 uPt,uGh,uBrick,uGlaze,uLamp,uFrom; uniform vec4 uW[4]; uniform sampler2D uS;
out vec3 vC; out float vA;
vec3 h3(float n){return fract(sin(vec3(n*.1031,n*.1130,n*.0973)+vec3(1.1,2.3,4.7))*vec3(43758.54,22578.15,19642.35));}
void main(){
  vec3 r=h3(float(gl_VertexID)+uMir*77.),r2=h3(float(gl_VertexID)*1.37+9.);
  vec3 p=vec3(aP.x*2.-1.,aP.y,(aP.z-.5)*.6); float t=uTime;
  if(uMir>1.5){ // quiet sky
    float R=sqrt(r.x)*1.35,A=r.y*6.2832+t*.012; vec2 q=vec2(cos(A)*R,sin(A)*R*uRes.x/uRes.y); q.y=q.y*.9+.1; gl_Position=vec4(q,0.,1.); if(q.y<uHor+.01)gl_Position=vec4(3.);
    float tw=.6+.4*sin(t*(.4+r.z)+r2.x*40.); vA=(.12+.75*pow(r2.y,9.))*tw*uStars; vC=mix(vec3(.75,.85,1.),vec3(1.,.86,.66),step(.8,r2.z)); gl_PointSize=uDpr*(1.+1.5*pow(r2.y,9.)); return; }
  float s=clamp(p.x/1.62+.5,0.,1.),f=clamp(p.y/.86,0.,1.),mir=uMir;
  float head=mix(uP,uQ,mir);
  vec2 e2=texture(uS,vec2(s,pow(f,.8)*.96+.02)).rg; float e=mix(e2.r,e2.g,mir);
  float jag=(e-.4)*.05+(r.x-.5)*.03;
  float lit=1.-smoothstep(head-.03,head+.006,s+jag*step(.001,head)); lit*=step(.0001,head)*uFa;
  float d=s-head; float front=exp(-d*d*2600.)*step(.0001,head)*step(head,1.02)*uLv;
  float ahead=exp(-max(d,0.)*9.)*step(0.,d)*step(.0001,head)*uLv;
  // building assembles out of the sky; the reflection assembles out of dust as the learner speaks
  float form=clamp(uForm*2.-(.55*r.y+.45*f),0.,1.); form=form*form*(3.-2.*form); form=1.-pow(1.-form,1.6);
  float sr=.25+sqrt(r.x)*2.4,sa=r2.y*6.2832+t*.05+(form)*2.2*(1.-r.z*.5); vec3 sky=vec3(cos(sa)*sr,.55+sin(sa)*sr*.8,(r.z-.5)*1.6);
  float loose=mir*(1.-lit)*(1.-uTile);
  p.z+=front*(.10+e*.35)*(r.z-.2)+lit*e*.05*(r.z-.5);
  p.x+=front*(r.x-.5)*.05; p.y+=front*(r2.x-.35)*.07*e;
  p.x+=loose*(r.x-.5)*.16; p.y+=loose*(r2.x-.5)*.20*(1.-ahead*.5);
  p=mix(sky,p,form); vec2 pd=p.xy-uPt.xy; if(mir<.5){float pw=exp(-dot(pd,pd)*70.)*uPt.z; p.z+=pw*.16*(r.z-.1); p.xy+=pd*pw*.35*r.x; front+=pw*.30;}
  if(mir>.5){ // water
    float w=sin(p.y*38.-t*1.6+p.x*5.)*.006+sin(p.y*91.+t*2.3)*.0025; p.x+=w*(1.+p.y*2.)*(1.+uLv*1.5)*uCalm; p.y=-p.y; }
  // tile
  float k=clamp(uTile*1.7-r2.z*.7,0.,1.); k=k*k*(3.-2.*k); vec2 g=(mir>.5?aG:aT)*2.-1.;
  float sw=(1.-k)*k*4.; float an=sw*1.1; mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an));
  vec3 q=vec3(g*.78,(r.z-.5)*.03+sw*(r.x-.5)*.5); p=mix(p,q,k); p.xy=R*p.xy;
  float a=uYaw.x,b=uYaw.y; p=vec3(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a)); p.yz=vec2(p.y*cos(b)-p.z*sin(b),p.z*cos(b)+p.y*sin(b));
  float per=3.4/(3.4-p.z);
  vec2 px=p.xy*per*uK*2./uRes; gl_Position=vec4(px.x+uX,px.y+uHor,0.,1.);
  vec3 U=mix(vec3(.50,.97,.95),vec3(.06,.52,1.),aB.y*.9),S=mix(vec3(1.,.80,.50),vec3(1.,.50,.20),aB.y*.8),G=uGh;
  // the hour of the day: brick and glazed tile take the colour of its light
  U=mix(U,mix(uBrick,uGlaze,smoothstep(.2,.7,aB.y)),uNat*.85); S=mix(S,uLamp,uNat*.35);
  vec2 ar=vec2(aP.x*2.-1.,aP.y-.2); vec3 hour=uLamp*uNat*(uFrom.x*(.75*exp(-aP.y*5.)+.9*exp(-dot(ar*ar,vec2(11.,16.))))+uFrom.y*smoothstep(.75,0.,aP.x)+uFrom.z*smoothstep(.25,.9,aP.y));
  float base=.12+aB.x; float amb=mix(uGhost,uGhost*.16,mir);
  float fade=mir>.5?mix(1.,.35,f):1.;
  float gain=clamp(uK/330.,1.,1.9); float on=lit*(.44+1.1*e+.5*exp(-abs(d)*14.)*uLv)+front*(.25+1.1*e)+ahead*.12;
  float aw=0.; for(int i=0;i<4;i++){float in_=smoothstep(uW[i].x-.008,uW[i].x+.004,s)*(1.-smoothstep(uW[i].y-.004,uW[i].y+.008,s))*step(.5,uW[i].z); vec3 ec=uW[i].z>1.5?vec3(.62,.46,1.):vec3(1.,.26,.16); S=mix(S,ec,in_*mir); on*=1.+in_*(uW[i].w*1.6+.25*mir); aw=max(aw,in_*uW[i].w);} vec3 col=G*amb*(1.-.8*lit)+(mir>.5?S:U)*on*mix(gain,1.,mir*.5); col=mix(col,(mir>.5?S:U)*.62,k);
  vA=uDim*base*fade*mix(.85*uStars,1.,form); vC=col+front*e*.22+hour*(mir>.5?.55:1.)*(1.-k);
  gl_PointSize=uDpr*per*clamp(uK/300.,.72,1.8)*(1.15+aB.x*.55+front*(.3+1.5*e)+sw*.6);
}`,
  FS = `#version 300 es
precision mediump float; in vec3 vC; in float vA; out vec4 o;
void main(){vec2 c=gl_PointCoord-.5; o=vec4(vC*vA*smoothstep(.5,.18,length(c)),1.);}`,
  BV = `#version 300 es
out vec2 v; void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`,
  BF = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec2 uRes; uniform float uHor,uK,uX,uP,uQ,uLv,uTile,uWho,uTime; uniform vec3 uTop,uGlow,uLine,uSun; uniform vec4 uMoon; uniform float uNat,uCloud;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){ float y=v.y*2.-1.-uHor, py=y*uRes.y*.5, px=(v.x-.5-uX*.5)*uRes.x;
  float hz=y>0.?exp(-y*2.1):exp(y*3.4)*.62; vec3 c=mix(uTop,uGlow,hz*(1.-uTile*.55)*(.55+.45*exp(-px*px/(uRes.x*uRes.x*.22))));
  // the hour of the day: light on the horizon, clouds, moon
  float ww=px/uRes.x; c+=uSun*uNat*(1.-uTile)*(y>0.?exp(-y*4.2):exp(y*5.)*.55)*(.3+.7*exp(-ww*ww*7.));
  if(uCloud*uNat>.01&&y>0.){ vec2 q=vec2(ww*3.+uTime*.006,y*9.); float n=vn(q)*.65+vn(q*vec2(2.3,2.1)+7.)*.35; c+=uSun*uCloud*uNat*.55*smoothstep(.5,.85,n)*exp(-(y-.3)*(y-.3)*14.); }
  if(uMoon.w>.01){ vec2 m=vec2(v.x*uRes.x,(1.-v.y)*uRes.y)-uMoon.xy; float d=length(m)/uMoon.z,px1=1.3/uMoon.z;
    float disc=smoothstep(1.+px1,1.-px1,d),cut=smoothstep(.92-px1,.92+px1,length(m/uMoon.z-vec2(.42,-.2)));
    c+=uMoon.w*(vec3(.93,.95,1.)*disc*(cut*(.8+.2*vn(m/uMoon.z*4.))+.05)+vec3(.30,.46,.9)*(.42*exp(-d*.55)+.10*exp(-d*.12)));
    if(y<0.){ float w=uRes.x*(.012+.05*-y); c+=uMoon.w*vec3(.5,.66,1.)*exp(-m.x*m.x/(w*w))*exp(y*2.2)*.75*smoothstep(.35,.8,vn(vec2(m.x/uRes.x*30.,y*70.+uTime*.7))); } }
  float h=mix(uP,uQ,uWho),fx=(h-.5)*1.62*uK; vec3 L=mix(vec3(.10,.55,.60),vec3(.75,.42,.12),uWho);
  float side=mix(step(0.,py),step(py,0.),uWho); vec2 d=vec2(px-fx,py)/uK;
  c+=L*uLv*(.30*exp(-dot(d,d)*5.)+.0)*(.35+.65*side)*step(.0001,h);
  float line=exp(-abs(py)/(uRes.y/900.))*(1.-uTile); float w=exp(-abs(px)/(uRes.x*.33));
  c+=uLine*line*w*.8+L*line*exp(-abs(px-fx)/(uK*.30))*uLv*2.2*step(.0001,h);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); o=vec4(c+(n-.5)/200.,1.); }`;
const mk = (v, f) => {
  const p = gl.createProgram();
  [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ].forEach(([t, s]) => {
    const h = gl.createShader(t);
    gl.shaderSource(h, s);
    gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  });
  gl.linkProgram(p);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(p, i).name;
    u[n] = gl.getUniformLocation(p, n);
  }
  return { p, u };
};
let P,
  B,
  sky,
  N = 0,
  VA,
  EV,
  tex;
const spec = new Uint8Array(COLS * BANDS * 2);

// Tile drawn from points: a = the teacher's star, b = the learner's surround
function tiles(n) {
  const T = Math.PI / 4,
    q = Math.cos(T) / Math.cos(T / 2),
    a = new Uint16Array(n * 2),
    b = new Uint16Array(n * 2);
  const star = (R, k = q) =>
    Array.from({ length: 17 }, (_, i) => {
      const r = i % 2 ? R * k : R,
        t = (i * T) / 2;
      return [r * Math.cos(t), r * Math.sin(t)];
    });
  const A = [
      [star(0.62), 3],
      [star(0.585), 2],
      [star(0.47), 2],
      [star(0.45), 1.4],
      [star(0.135), 1.2],
    ],
    C = [[star(0.66), 2.4]];
  for (let i = 0; i < 8; i++) {
    const t = i * T,
      p = (r, d) => [r * Math.cos(t + d), r * Math.sin(t + d)];
    A.push(
      [[p(0.4, 0), p(0.28, 0.3), p(0.15, 0), p(0.28, -0.3), p(0.4, 0)], 0.8],
      [[p(0.355, 0), p(0.28, 0.2), p(0.195, 0), p(0.28, -0.2), p(0.355, 0)], 0.5],
    );
    C.push(
      [[p(0.7, 0), p(0.98, 0)], 0.35],
      [[p(0.92, 0), p(0.8, 0.24), p(0.66 * q, T / 2)], 0.9],
      [[p(0.92, 0), p(0.8, -0.24), p(0.66 * q, -T / 2)], 0.9],
      [[p(0.97, 0.0), p(0.86, 0.31), p(0.9, T / 2)], 0.9],
      [[p(0.97, 0), p(0.86, -0.31), p(0.9, -T / 2)], 0.9],
    );
  }
  const seg = (L) => {
    const o = [];
    let s = 0;
    for (const [P, w] of L)
      for (let i = 1; i < P.length; i++) {
        const [x, y] = P[i - 1],
          [X, Y] = P[i];
        s += Math.hypot(X - x, Y - y) * w;
        o.push([s, x, y, X, Y]);
      }
    return [o, s];
  };
  const put = (L, out) => {
    const [o, s] = seg(L);
    for (let i = 0; i < n; i++) {
      let x, y;
      if (i % 5 === 0) {
        const r = Math.sqrt(Math.random()) * (L === A ? 0.57 : 0.97),
          t = Math.random() * 6.283;
        x = r * Math.cos(t);
        y = r * Math.sin(t);
        if (L === C && r < 0.67) {
          x *= 1.35;
          y *= 1.35;
        }
      } else {
        const v = Math.random() * s;
        let lo = 0,
          hi = o.length - 1;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          o[m][0] < v ? (lo = m + 1) : (hi = m);
        }
        const [, x0, y0, x1, y1] = o[lo],
          f = Math.random(),
          g = () => (Math.random() + Math.random() - 1) * 0.011;
        x = x0 + (x1 - x0) * f + g();
        y = y0 + (y1 - y0) * f + g();
      }
      out[i * 2] = ((x + 1) / 2) * 65535;
      out[i * 2 + 1] = ((y + 1) / 2) * 65535;
    }
  };
  put(A, a);
  put(C, b);
  return [a, b];
}

// Three hours of the day over the Registan. `brick` and `glaze` colour the two kinds of points of the building,
// `lamp` is the light of the hour and `from` where it falls from: lamps below, the low sun at the left, the moon above
const THEMES = {
  iliq: {
    top: [0.07, 0.036, 0.03],
    glow: [0.25, 0.115, 0.05],
    line: [0.8, 0.45, 0.2],
    gh: [0.86, 0.56, 0.36],
    brick: [1, 0.66, 0.3],
    glaze: [0.12, 0.74, 0.76],
    lamp: [1, 0.56, 0.18],
    from: [0.55, 0, 0],
    sun: [0.3, 0.13, 0.03],
    sky: [0.8, 0, 0], // stars, clouds, moon
    bg: '#170d09',
  },
  shafaq: {
    top: [0.13, 0.06, 0.2],
    glow: [0.46, 0.13, 0.2],
    line: [1, 0.6, 0.35],
    gh: [0.95, 0.5, 0.55],
    brick: [1, 0.52, 0.42],
    glaze: [0.56, 0.42, 1],
    lamp: [1, 0.42, 0.2],
    from: [0, 0.45, 0],
    sun: [0.72, 0.29, 0.06],
    sky: [0.3, 1, 0],
    bg: '#26102a',
  },
  kok: {
    top: [0.012, 0.045, 0.15],
    glow: [0.03, 0.13, 0.34],
    line: [0.35, 0.55, 0.95],
    gh: [0.36, 0.54, 0.95],
    brick: [0.66, 0.8, 1],
    glaze: [0.1, 0.4, 1],
    lamp: [0.5, 0.68, 1],
    from: [0, 0, 0.4],
    sun: [0.02, 0.07, 0.17],
    sky: [2, 0, 1],
    bg: '#06122e',
  },
};
const HOUR = ['top', 'glow', 'line', 'gh', 'brick', 'glaze', 'lamp', 'from', 'sun', 'sky'];
let theme = 'iliq';
const mixT = Object.fromEntries(HOUR.map((n) => [n, [...THEMES.iliq[n]]]));
const marks = new Float32Array(16);
let L = 0,
  results = [];
const st = {
  x: 0,
  fa: 1,
  pt: 0,
  px: 0,
  py: 0,
  mode: 'site',
  scene: 0,
  step: 'sayt',
  p: 0,
  q: 0,
  lv: 0,
  who: 0,
  form: 0,
  tile: 0,
  ghost: 0.55,
  k: 1,
  hor: 0,
  nat: 1,
  yx: 0,
  yy: 0,
  mx: 0,
  my: 0,
};
let first = true,
  W = 0,
  H = 0,
  dpr = 1;
const lerp = (a, b, f) => a + (b - a) * f,
  smooth = (f) => f * f * (3 - 2 * f);
// Where the picture sits in each section of the site: size, horizon (from top), horizontal place, tile
function scenes() {
  const w = W >= 900,
    m = Math.min(W / 1.7, (H * 0.27) / 0.86);
  return w
    ? [
        { k: Math.min(W * 0.37, H * 0.66), y: 0.8, x: 0.665, t: 0 },
        { k: Math.min(W * 0.72, H * 1.2), y: 0.99, x: 0.84, t: 0 },
        { k: Math.min(W * 0.3, H * (H < 820 ? 0.26 : 0.33)), y: H < 820 ? 0.35 : 0.39, x: 0.5, t: 0 },
        { k: Math.min(W * 0.27, H * 0.44), y: 0.5, x: 0.73, t: 1 },
        { k: Math.min(W * 0.42, H * (H < 820 ? 0.29 : 0.4)), y: H < 820 ? 0.71 : 0.68, x: 0.5, t: 0 },
      ]
    : [
        { k: W / 1.62, y: 0.67, x: 0.5, t: 0 },
        { k: W * 0.8, y: 0.38, x: 0.5, t: 0 },
        { k: m * 0.9, y: 0.3, x: 0.5, t: 0 },
        { k: W * 0.4, y: 0.27, x: 0.5, t: 1 },
        { k: W / 1.7, y: 0.58, x: 0.5, t: 0 },
      ];
}
// Steps that are a page of text over a dimmed picture
const PAGES = ['mashq', 'natijalar'];
// The steps before the first lesson
const ENTRY = ['royxat', 'kirish', 'kod'];
function view() {
  const wide = W >= 900,
    s = st.step; // returns size, horizon, x, tile
  if (s === 'sayt') {
    const S = scenes(),
      i = Math.min(S.length - 1, st.scene | 0),
      j = Math.min(S.length - 1, i + 1),
      f = smooth(Math.max(0, Math.min(1, (st.scene - i - 0.12) / 0.76))),
      g = (n) => lerp(S[i][n], S[j][n], f);
    return [g('k'), 1 - 2 * g('y'), g('x') * 2 - 1, g('t')];
  }
  if (ENTRY.includes(s))
    return wide
      ? [Math.min(W * 0.33, H * 0.6), 1 - 2 * (s === 'kod' ? 0.62 : 0.76), 0.4, 0]
      : s === 'kod'
        ? [W * 0.26, 1 - 2 * 0.19, 0, 0]
        : [W * 0.4, 1 - 2 * 0.24, 0, 0];
  let k = wide ? Math.min((W * 0.5) / 1.7, (H * 0.36) / 0.86) : Math.min(W / 1.7, (H * 0.27) / 0.86),
    y = wide ? 0.47 : 0.49;
  if (!wide && s === 'natija') {
    k = Math.min(W / 2.6, (H * 0.132) / 0.86);
    y = 0.39;
  }
  if (s === 'koshin') {
    k = wide ? H * 0.4 : Math.min(W * 0.5, H * 0.27);
    y = wide ? 0.46 : 0.56;
  }
  if (s === 'sertifikat' || PAGES.includes(s)) {
    k = Math.max(W, H) * 0.9;
    y = 0.5;
  }
  return [k, 1 - 2 * y, 0, s === 'koshin' || s === 'sertifikat' ? 1 : 0];
}
function size() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr;
  cv.height = H * dpr;
}
const ease = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const t = now / 1000,
    dt = Math.min(0.05, t - last || 0.016);
  last = t;
  tick(dt);
  draw(t, dt);
}
function draw(t, dt) {
  if (innerWidth !== W || innerHeight !== H) size();
  const [k, h, x, tt] = view(),
    r = calm ? 60 : st.step === 'sayt' ? 7 : 3.2;
  if (first) {
    st.k = k * (calm ? 1 : 1.9);
    st.hor = h;
    st.x = x;
    first = false;
  }
  if (st.form < 1 && st.step === 'sayt' && !calm) st.k = k * (1 + 1.1 * Math.pow(1 - st.form, 2));
  st.k = ease(st.k, k, r, dt);
  st.hor = ease(st.hor, h, r, dt);
  st.x = ease(st.x, x, r, dt);
  for (const n of HOUR)
    for (let i = 0; i < 3; i++) mixT[n][i] = ease(mixT[n][i], THEMES[theme][n][i], calm ? 60 : 2.6, dt);
  // The hour is fullest on the opening screen; under texts and in a lesson it steps back
  st.nat = ease(st.nat, st.step === 'sayt' ? 1 - 0.5 * Math.min(1, st.scene) : ENTRY.includes(st.step) ? 0.45 : 0.25, 3, dt);
  if (N) st.form = calm ? 1 : Math.min(1, st.form + dt / (st.step === 'sayt' ? 5.5 : 2));
  st.tile = calm
    ? tt
    : st.step === 'sayt'
      ? ease(st.tile, tt, 5, dt)
      : st.tile + Math.sign(tt - st.tile) * Math.min(Math.abs(tt - st.tile), dt / 2.4);
  st.ghost = ease(
    st.ghost,
    { sayt: 0.6, royxat: 0.45, kirish: 0.45, kod: 0.3, tinglash: 0.34, yozish: 0.26, natija: 0.2, koshin: 0.3, sertifikat: 0.12 }[
      st.step
    ] ?? 0.2,
    2,
    dt,
  );
  st.yx = ease(st.yx, (calm ? 0 : Math.sin(t * 0.22) * 0.13) + st.mx * 0.16, 2.5, dt);
  st.yy = ease(st.yy, st.my * 0.05, 2.5, dt);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.disable(gl.BLEND);
  const set = (o) => {
    gl.useProgram(o.p);
    const u = o.u,
      f = (n, v) => u[n] && gl.uniform1f(u[n], v);
    gl.uniform2f(u.uRes, W, H);
    f('uK', st.k);
    f('uHor', st.hor);
    f('uP', st.p);
    f('uQ', st.q);
    f('uLv', st.lv);
    f('uTile', st.tile);
    f('uWho', st.who);
    f('uTime', t % 1000);
    f('uForm', st.form);
    f('uDpr', dpr);
    f('uGhost', st.ghost);
    f('uCalm', calm ? 0 : 1);
    f('uX', st.x);
    f('uDim', (st.dim = ease(st.dim ?? 1, st.step === 'sertifikat' || PAGES.includes(st.step) ? 0.28 : 1, 3, dt)));
    f('uFa', st.fa);
    f('uStars', (st.step === 'sayt' ? 1 : 0.6) * mixT.sky[0]);
    f('uNat', st.nat);
    f('uCloud', mixT.sky[1]);
    // The moon stands clear of the texts: beside the title on a phone, between the title and the building on a wide screen
    if (u.uMoon) {
      const wide = W >= 900;
      gl.uniform4f(
        u.uMoon,
        W * (wide ? 0.4 : 0.84),
        H * 0.17 + (wide ? 0 : 50),
        wide ? H * 0.045 : W * 0.062,
        mixT.sky[2] * Math.max(0, st.nat * 2 - 1),
      );
    }
    const v = (n, a) => u[n] && gl.uniform3f(u[n], ...a);
    v('uTop', mixT.top);
    v('uGlow', mixT.glow);
    v('uLine', mixT.line);
    v('uGh', mixT.gh);
    v('uBrick', mixT.brick);
    v('uGlaze', mixT.glaze);
    v('uLamp', mixT.lamp);
    v('uFrom', mixT.from);
    v('uSun', mixT.sun);
    v('uPt', [st.px, st.py, st.pt]);
    if (u['uW[0]']) gl.uniform4fv(u['uW[0]'], marks);
    if (u.uYaw) gl.uniform2f(u.uYaw, st.yx, st.yy);
  };
  set(B);
  gl.bindVertexArray(EV);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (!N) return;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, BANDS, gl.RG, gl.UNSIGNED_BYTE, spec);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  set(P);
  gl.bindVertexArray(VA);
  const n = W < 700 ? Math.min(N, 52000) : W * dpr < 1700 ? Math.min(N, 95000) : N;
  gl.uniform1f(P.u.uMir, 2);
  gl.drawArrays(gl.POINTS, 0, (W < 700 ? 500 : 1500) * (theme === 'kok' ? 2 : 1));
  sky.draw({ W, H, dpr, t, dt, calm, shown: st.form * Math.max(0, st.nat * 2 - 1), lit: results.filter(Boolean).length });
  gl.useProgram(P.p);
  gl.bindVertexArray(VA);
  gl.uniform1f(P.u.uMir, 0);
  gl.drawArrays(gl.POINTS, 0, n);
  gl.uniform1f(P.u.uMir, 1);
  gl.drawArrays(gl.POINTS, 0, n);
}

/* ---------- voice: the same analysis for the teacher and the learner ---------- */
let ctx,
  buf,
  an,
  src,
  mic,
  raw,
  t0 = 0,
  run = '',
  heard = 0,
  quiet = 0,
  demo = false,
  loud = 0.02;
const env = [new Float32Array(COLS), new Float32Array(COLS)];
let count = 0,
  col = 0;
const keep = (k, v) => {
  try {
    v === undefined ? null : localStorage.setItem(k, v);
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
// iPhone mutes Web Audio with the silent switch unless the page says it plays media (iOS 17+).
// The microphone needs the other type: with 'playback' the capture is refused.
const session = (type) => {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type;
  } catch { /* not supported */ }
};
async function audio(type = 'playback') {
  music.stop();
  session(type);
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    an = ctx.createAnalyser();
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.35;
    raw = [new Uint8Array(512), new Float32Array(1024)];
  }
  // Called at once, inside the tap; iOS can also leave the context 'interrupted' after a call or a recording
  const awake = ctx.state === 'running' ? null : ctx.resume().catch(() => {});
  const l = L;
  if (!bufs[l]) bufs[l] = await ctx.decodeAudioData(await (await fetch(`/audio/lesson-m-${l + 1}.mp3`)).arrayBuffer());
  buf = bufs[l];
  if (awake) await Promise.race([awake, new Promise((r) => setTimeout(r, 1200))]);
  return ctx.state === 'running';
}
const bufs = [];
// iPhones record more quietly, so speech is found against the room's own noise level
let micNode = null,
  floor = 0.006;
// The learner's recording, kept only when the lesson step is finished
let recorder = null,
  recStart = 0,
  heardAt = 0;
function startRecorder() {
  if (!window.MediaRecorder) return;
  const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) return;
  recorder = new MediaRecorder(mic, { mimeType: type, audioBitsPerSecond: 64000 });
  recStart = performance.now();
  recorder.start();
}
function takeRecording() {
  const r = recorder;
  recorder = null;
  if (!r || r.state === 'inactive') return Promise.resolve(null);
  const seconds = Math.round((performance.now() - recStart) / 100) / 10,
    speechAt = Math.max(0, (heardAt - recStart) / 1000 - 0.5);
  return new Promise((done) => {
    r.ondataavailable = (e) => done({ blob: e.data, seconds, speechAt });
    r.stop();
  });
}
const dur = () => (buf ? buf.duration : 11.5);
function wipe(c) {
  for (let i = c; i < spec.length; i += 2) spec[i] = 0;
  env[c].fill(0);
  col = 0;
}
function hear(c, s) {
  // write what is sounding now into the columns passed since the last frame
  an.getByteFrequencyData(raw[0]);
  an.getFloatTimeDomainData(raw[1]);
  let e = 0;
  for (const v of raw[1]) e += v * v;
  e = Math.sqrt(e / 1024);
  loud = Math.max(loud * 0.9995, e, 0.006);
  const lv = Math.min(1, (e / loud) * 1.25),
    to = Math.min(COLS - 1, Math.floor(s * COLS)),
    hz = ctx.sampleRate / 1024;
  for (let x = Math.min(col, to); x <= to && s <= 1; x++) {
    env[c][x] = e;
    for (let b = 0; b < BANDS; b++) {
      const f = 90 * Math.pow(62, b / BANDS),
        i = f / hz,
        j = i | 0,
        v = (raw[0][j] * (1 - i + j) + raw[0][j + 1] * (i - j)) / 255;
      spec[(b * COLS + x) * 2 + c] = 255 * Math.min(1, Math.pow(Math.max(0, v - 0.22) / 0.62, 1.5));
    }
  }
  col = to;
  return lv;
}
function off() {
  run = '';
  if (src) {
    src.onended = null;
    try {
      src.stop();
    } catch { /* already stopped */ }
    src = null;
  }
  if (recorder) {
    if (recorder.state !== 'inactive') recorder.stop();
    recorder = null;
  }
  if (mic) {
    mic.getTracks().forEach((t) => t.stop());
    mic = null;
  }
  icon();
}
const icon = () => {
  $('pi').setAttribute('d', run === 'l' ? 'M7 5h3.4v14H7zM13.6 5H17v14h-3.4z' : 'M8 4.5v15l11.5-7.5z');
  say($('pt'), run === 'l' ? 'stop' : count ? 'l.again' : 'l.play');
  // The first time, listening is the only thing to do; after it, speaking comes first
  $('play').className = count ? 'quiet' : 'main';
};
async function listen() {
  if (run === 'l') {
    off();
    return;
  }
  const ok = await audio().catch(() => false);
  off();
  wipe(0);
  say($('ltip'), ok ? 'l.tip' : 'l.off');
  if (!ok || st.step !== 'tinglash') return;
  an.disconnect();
  src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(an);
  an.connect(ctx.destination);
  src.start();
  t0 = ctx.currentTime;
  run = 'l';
  st.who = 0;
  st.p = 0.001;
  icon();
  src.onended = () => {
    count++;
    off();
    st.p = 1.1;
    show();
  };
}
async function record() {
  go('yozish');
  say($('rst'), 'r.connect');
  say($('rtip'), 'r.tip');
  $('rtip').className = '';
  $('clk').textContent = '0:00';
  $('rst').className = '';
  await audio('play-and-record');
  off();
  wipe(1);
  st.q = 0;
  st.who = 1;
  an.disconnect();
  heard = 0;
  quiet = 0;
  demo = false;
  loud = 0.006;
  floor = 0.006;
  try {
    mic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    });
    micNode = ctx.createMediaStreamSource(mic); // kept, or the browser may drop it
    micNode.connect(an);
    if (ctx.state !== 'running') await ctx.resume();
    startRecorder();
    say($('rst'), 'r.wait');
  } catch {
    if (mic) mic.getTracks().forEach((t) => t.stop());
    mic = null;
    demo = true;
    src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.94;
    src.connect(an);
    src.start();
    say($('rst'), 'r.sample');
    say($('rtip'), 'r.closed');
    $('rtip').className = 'err';
  }
  if (st.step !== 'yozish') {
    off();
    return;
  }
  run = 'r';
  t0 = ctx.currentTime;
}
// The opening shows the lesson itself: the recorded teacher's voice, then an answer from below
let show0 = null,
  clock = 0;
fetch('/scene/ovoz.bin')
  .then((r) => r.arrayBuffer())
  .then((b) => {
    show0 = new Uint8Array(b);
    paint();
  });
function paint() {
  if (!show0 || !['sayt', ...ENTRY].includes(st.step)) return;
  const n = COLS * BANDS;
  for (let i = 0; i < n; i++) {
    spec[i * 2] = show0[i];
    spec[i * 2 + 1] = Math.min(255, show0[i] * (0.8 + 0.4 * Math.random()));
  }
  clock = 0;
}
function opening(dt) {
  st.pt = ease(st.pt, st.hover && st.scene < 0.4 && st.form >= 1 ? 1 : 0, 4, dt);
  if (calm) {
    st.p = st.q = 1.1;
    st.fa = 1;
    return;
  }
  if (st.form < 0.93 || !show0) return 0;
  clock += dt;
  const D = 7,
    c = clock % (2 * D + 5.5),
    e = (s) => (s > 0 && s < 1 ? show0[COLS * BANDS + Math.floor(s * COLS)] / 255 : 0),
    a = c / D,
    b = (c - D - 0.5) / D;
  st.p = Math.max(0.0001, Math.min(1.1, a));
  st.q = Math.max(0, Math.min(1.1, b));
  st.fa = c > 2 * D + 3.7 ? Math.max(0, 1 - (c - 2 * D - 3.7) / 1.6) : Math.min(1, c * 4);
  st.who = c > D + 0.3 ? 1 : 0;
  return a < 1 ? e(a) : e(b);
}
function tick(dt) {
  let lv = 0;
  const now = ctx ? ctx.currentTime : 0;
  if (st.step === 'sayt') lv = opening(dt) || 0;
  else if (ENTRY.includes(st.step)) {
    st.fa = 1;
    const c = st.step === 'kod',
      a = c ? 1.1 : (reg.done / 6) * 1.02,
      b = c ? (reg.digits / 4) * 1.05 : 0,
      d = Math.abs(a - st.p) + Math.abs(b - st.q);
    st.p = ease(st.p, a, calm ? 60 : 2.4, dt);
    st.q = ease(st.q, b, calm ? 60 : 2.4, dt);
    if (st.p < 0.004) st.p = 0;
    if (st.q < 0.004) st.q = 0;
    st.who = c ? 1 : 0;
    lv = Math.min(0.8, d * 5);
  } else {
    st.fa = 1;
    st.pt = 0;
  }
  if (run === 'l') {
    const s = (now - t0) / dur();
    lv = hear(0, s);
    st.p = Math.max(0.001, s);
  } else if (run === 'r') {
    if (!heard) {
      an.getFloatTimeDomainData(raw[1]);
      let e = 0;
      for (const v of raw[1]) e += v * v;
      e = Math.sqrt(e / 1024);
      const speech = e > 0.018 || e > Math.max(0.006, floor * 4);
      floor = Math.max(0.002, e < floor ? e : floor + (e - floor) * 0.02);
      if (demo ? now - t0 > 0.3 : speech) {
        heard = 1;
        heardAt = performance.now();
        t0 = now;
        col = 0;
        if (!demo) say($('rst'), 'r.rec');
      } else {
        if (!demo && now - t0 > 7) say($('rst'), 'r.closer');
        lv = 0.25 + 0.2 * Math.sin(now * 3);
        st.q = 0.002;
      }
    }
    if (heard) {
      const x = now - t0,
        s = x / dur();
      lv = hear(1, s);
      st.q = Math.max(0.002, Math.min(1, s));
      $('clk').textContent = '0:' + String(Math.floor(x)).padStart(2, '0');
      quiet = lv < 0.12 ? quiet + dt : 0;
      if (s >= 1.04 || (s > 0.55 && quiet > 1.6)) finish();
    }
  }
  st.lv = ease(st.lv, lv, lv > st.lv ? 30 : 7, dt);
}
function rhythm() {
  // correlation of the two loudness curves, best over small time shifts
  const sm = (a) =>
      a.map((_, i) => {
        let s = 0;
        for (let j = -3; j <= 3; j++) s += a[Math.max(0, Math.min(COLS - 1, i + j))];
        return Math.sqrt(s / 7);
      }),
    A = sm(env[0]),
    B = sm(env[1]);
  let best = 0;
  for (let l = -18; l <= 28; l++) {
    let n = 0,
      a = 0,
      b = 0,
      aa = 0,
      bb = 0,
      ab = 0;
    for (let i = 0; i < COLS; i++) {
      const y = B[i + l];
      if (y === undefined) continue;
      const x = A[i];
      n++;
      a += x;
      b += y;
      aa += x * x;
      bb += y * y;
      ab += x * y;
    }
    const c = (ab - (a * b) / n) / Math.sqrt((aa - (a * a) / n) * (bb - (b * b) / n) || 1);
    if (c > best) best = c;
  }
  return Math.round(best * 100);
}
function finish() {
  const had = heard,
    recording = had && !demo ? takeRecording() : null;
  off();
  if (!had) {
    go('tinglash');
    return;
  }
  st.q = 1.1;
  st.p = 1.1;
  const r = rhythm();
  said = null;
  assessing = '';
  say($('score'), 'n.rhythm', { n: r });
  say($('stip'), demo ? 'n.sample' : r >= 70 ? 'n.high' : r >= 45 ? 'n.mid' : 'n.low');
  results[L] = { r, count, demo, a: env[0].slice(), b: env[1].slice() };
  saveResults();
  natija();
  store(recording, r);
  go('natija');
}
const saveResults = () =>
  keep('sl-r', JSON.stringify(results.map((x) => (x?.a ? { ...x, a: round(x.a), b: round(x.b) } : x))));
const round = (a) => Array.from(a, (v) => Math.round(v * 1e4) / 1e4);
// Saves the attempt; the same id is reused, so a retry never stores it twice
let participant = null,
  unsaved = 0;
// A line under the result; a failed step gets a button that repeats it
const status = (line, key, again, name = 'retry') => {
  const words = document.createElement('span');
  say(words, key);
  line.replaceChildren(words);
  if (!again) return;
  const b = document.createElement('button');
  b.type = 'button';
  say(b, name);
  b.onclick = again;
  line.append(b);
};
async function store(recording, rhythm) {
  const line = document.createElement('span'),
    lessonId = L + 1,
    listenCount = count;
  $('lc').append(line);
  if (!recording) {
    status(line, 'save.sample');
    return;
  }
  status(line, 'save.now');
  const got = await recording;
  if (!got?.blob.size) {
    status(line, 'save.none');
    return;
  }
  const attemptId = newId(),
    attempt = async () => {
      for (let i = 0; ; i++) {
        try {
          return await saveAttempt({
            participant,
            attemptId,
            lessonId,
            listenCount,
            rhythm,
            durationSeconds: got.seconds,
            audioBlob: got.blob,
          });
        } catch (e) {
          if (i === 2 || e.status < 500) throw e;
          await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
        }
      }
    };
  const run = async () => {
    status(line, 'save.now');
    unsaved++;
    try {
      await attempt();
      status(line, 'save.ok');
      assess(attemptId, got);
    } catch (e) {
      if (e.code === 'gone') status(line, 'save.gone', forget, 'save.register');
      else status(line, 'save.failed', run);
    } finally {
      unsaved--;
    }
  };
  run();
}
// Pronunciation: the saved attempt is scored on our server. `said` is the result on screen.
let said = null,
  assessing = '';
const NOT_SCORED = ['off', 'limit', 'no-speech'];
// The certificate is made as soon as the fifth lesson is scored, so the teacher sees it even if the student does not open it
const certifyEarly = () => allDone() && issueCertificate(participant).catch(() => {});
async function assess(attemptId, { blob, speechAt }) {
  const l = L,
    line = document.createElement('span'),
    here = () => assessing === attemptId && L === l;
  assessing = attemptId;
  $('lc').append(line);
  const run = async () => {
    status(line, 'score.now');
    try {
      const { wav, buffer } = await speechFrom(ctx, blob, speechAt),
        score = await scoreSpeech(participant, attemptId, wav);
      certifyEarly();
      if (!here()) return;
      line.remove();
      said = { ...score, buffer };
      scored();
    } catch (e) {
      if (!NOT_SCORED.includes(e.code)) return status(line, 'score.failed', run);
      status(line, `score.${e.code}`);
      certifyEarly();
    }
  };
  run();
}
function scored() {
  const { accuracy, fluency, completeness, prosody } = said;
  const parts = Object.entries({ fluency, complete: completeness, prosody, rhythm: results[L].r }).filter(([, v]) => v !== null);
  say($('score'), 'n.pron', { n: accuracy });
  say($('stip'), () => parts.map(([name, v]) => `${t(`m.${name}`)} ${v}%`).join(', '));
  words();
}
const newId = () => crypto.randomUUID();
addEventListener('beforeunload', (e) => {
  if (unsaved) e.preventDefault();
});

/* ---------- steps ---------- */
function show() {
  $('cnt').textContent = count;
  $('ready').hidden = !count;
}
function go(s) {
  st.step = s;
  document.querySelectorAll('.step').forEach((e) => {
    const on = e.dataset.step === s;
    e.classList.toggle('on', on);
    e.inert = !on;
  });
  show();
  if (s === 'tinglash') {
    st.q = 0;
  }
  $('site').classList.toggle('on', s === 'sayt');
  $('site').inert = s !== 'sayt';
  document.body.classList.toggle('dars', s !== 'sayt');
  exercises.stop();
  myResults.stop();
  $('dars').hidden = [...ENTRY, 'sertifikat', ...PAGES].includes(s);
  $('menda').hidden = !participant || [...ENTRY, 'yozish', 'natijalar'].includes(s);
  say($('dars'), 'n-lesson', { n: L + 1 });
  picked = s === 'natija' ? picked : -1;
  setMarks();
  music.sync();
  if (s === 'sayt') {
    st.tile = 0;
    paint();
  }
}
// `redoing`: the student records a finished lesson again, for the teacher
let redoing = false;
const allDone = () => LESSONS.every((_, i) => results[i]),
  nextLesson = () => Math.max(0, allDone() ? LESSONS.length - 1 : LESSONS.findIndex((_, i) => !results[i]));
const lesson = (again = false) => {
  redoing = again;
  count = 0;
  buf = bufs[L];
  say($('ltip'), 'l.first');
  icon();
  st.p = st.q = 0;
  wipe(0);
  wipe(1);
  go('tinglash');
};
// Registration, or signing in on another device: both need the 4-digit code sent by email
const reg = { done: 0, digits: 0, ok: false, from: 'royxat', email: '' },
  EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  mail = () => EMAIL.test($('email').value.trim());
const start = () => {
  if (reg.ok) {
    if (allDone()) return openResults();
    L = nextLesson();
    return lesson();
  }
  go('royxat');
  paint();
  st.p = st.q = 0;
  $('ism').focus({ preventScroll: true });
};
document.querySelectorAll('.go').forEach((b) => (b.onclick = start));
const check = () => {
  const f = $('reg');
  reg.done = [
    $('ism').value.trim().length > 2,
    $('guruh').value.trim(),
    mail(),
    f.daraja.value,
    f.jins.value,
    $('roz').checked,
  ].filter(Boolean).length;
  $('kodol').disabled = reg.done < 6;
  if (mail()) say($('exato'));
};
$('reg').oninput = $('reg').onchange = check;
$('email').onblur = () => {
  say($('exato'), $('email').value && !mail() ? 'email.bad' : null);
};
$('reg').onsubmit = (e) => {
  e.preventDefault();
  if (reg.done < 6) return;
  askCode('royxat', $('email').value.trim(), $('kodol'), $('exato'));
};
$('borman').onclick = () => {
  if (mail()) $('kemail').value = $('email').value.trim();
  $('kemail').oninput();
  go('kirish');
  $('kemail').focus({ preventScroll: true });
};
$('yangi').onclick = () => go('royxat');
$('kemail').oninput = () => {
  $('kirol').disabled = !EMAIL.test($('kemail').value.trim());
  say($('kexato'));
};
$('kirf').onsubmit = (e) => {
  e.preventDefault();
  if (!$('kirol').disabled) askCode('kirish', $('kemail').value.trim(), $('kirol'), $('kexato'));
};
const CODE_ERRORS = ['expired', 'limit', 'busy', 'off', 'not-sent'];
const codeError = (node, e) =>
  say(node, e.code === 'wrong' ? 'code.wrong' : CODE_ERRORS.includes(e.code) ? `code.${e.code}` : 'code.failed', { n: e.left });
let codeAt = 0; // when another code can be asked for
const countdown = () => {
  const left = Math.ceil((codeAt - Date.now()) / 1000);
  $('qayta').disabled = left > 0;
  say($('qayta'), left > 0 ? 'code.wait' : 'code.again', { n: left });
  if (left > 0) setTimeout(countdown, 500);
};
const clearDigits = () => {
  D.forEach((d) => (d.value = ''));
  count4();
};
async function askCode(from, email, button, error) {
  const step = st.step;
  button.disabled = true;
  say(button, 'code.sending');
  say(error);
  try {
    codeAt = Date.now() + (await sendCode(email)).seconds * 1000;
  } catch (e) {
    // The code sent a moment ago still works
    if (e.code !== 'wait') {
      if (st.step === step) codeError(error, e);
      return;
    }
    codeAt = Date.now() + e.seconds * 1000;
  } finally {
    button.disabled = false;
    say(button, step === 'kod' ? 'code.again' : 'code.get');
  }
  if (st.step !== step) return;
  reg.from = from;
  reg.email = email;
  say($('kodp'), 'code.p', { email });
  say($('kxato'));
  clearDigits();
  countdown();
  go('kod');
  D[0].focus({ preventScroll: true });
}
$('qayta').onclick = () => askCode(reg.from, reg.email, $('qayta'), $('kxato')).then(countdown);
$('digits').innerHTML = [1, 2, 3, 4]
  .map(
    (i) =>
      `<input id="d${i}" inputmode="numeric" maxlength="4" autocomplete="${i === 1 ? 'one-time-code' : 'off'}" data-label="code.digit:${i}" aria-label="${t('code.digit', { n: i })}">`,
  )
  .join('');
const D = [1, 2, 3, 4].map((i) => $('d' + i)),
  count4 = () => {
    reg.digits = D.filter((d) => d.value).length;
    $('tasdiq').disabled = reg.digits < 4;
  };
D.forEach((d, i) => {
  d.oninput = () => {
    const v = d.value.replace(/\D/g, '');
    d.value = '';
    [...v].slice(0, 4 - i).forEach((c, j) => (D[i + j].value = c));
    if (v) D[Math.min(3, i + v.length)].focus();
    count4();
  };
  d.onkeydown = (e) => {
    if (e.key === 'Backspace' && !d.value && i) {
      D[i - 1].value = '';
      D[i - 1].focus();
      count4();
      e.preventDefault();
    }
  };
});
$('kodf').onsubmit = async (e) => {
  e.preventDefault();
  if (reg.digits < 4 || $('tasdiq').disabled) return;
  const f = $('reg'),
    fullName = $('ism').value.trim();
  $('tasdiq').disabled = true;
  say($('tasdiq'), 'code.checking');
  say($('kxato'));
  const code = D.map((d) => d.value).join('');
  try {
    const saved =
      reg.from === 'kirish'
        ? await signIn(reg.email, code)
        : await registerParticipant({
            fullName,
            academicGroup: $('guruh').value.trim(),
            email: reg.email,
            gender: f.jins.value === 'a' ? 'female' : 'male',
            languageLevel: f.daraja.value === 'i' ? 'Intermediate' : 'Upper Intermediate',
            consent: $('roz').checked,
            code,
          });
    participant = { participantId: saved.participantId, token: saved.token, fullName: saved.fullName };
    keep('sl-p', JSON.stringify(participant));
    $('ism').value = saved.fullName;
    reg.ok = true;
    if (saved.returning) await restore();
    start();
  } catch (e) {
    if (e.code === 'unknown') {
      $('email').value = reg.email;
      check();
      go('royxat');
      say($('exato'), 'code.unknown');
      return;
    }
    codeError($('kxato'), e);
    clearDigits();
    D[0].focus({ preventScroll: true });
  } finally {
    $('tasdiq').disabled = reg.digits < 4;
    say($('tasdiq'), 'code.ok');
  }
};
// Brings the finished lessons to a new device. The loudness curves stay on the device that recorded them.
async function restore() {
  results = [];
  try {
    for (const a of (await loadAttempts(participant)).attempts) results[a.lessonId - 1] = { r: a.rhythm, count: a.listenCount ?? 0 };
  } catch { /* the lessons then start from the first one; nothing saved is lost */ }
  saveResults();
  L = nextLesson();
}
$('ortga').onclick = () => {
  clearDigits();
  go(reg.from);
  $(reg.from === 'kirish' ? 'kemail' : 'email').focus();
};
$('home').onclick = () => {
  off();
  welcome();
  go('sayt');
  $('site').scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
};
$('play').onclick = listen;
$('ready').onclick = () => {
  off();
  st.p = 1.1;
  record();
};
$('stop').onclick = finish;
$('redo').onclick = () => record();
$('next').onclick = () => {
  off();
  koshin();
  go('koshin');
};
$('again').onclick = () => {
  if (redoing) return openResults();
  if (allDone()) return sertifikat();
  L = nextLesson();
  lesson();
};
$('cert').onclick = () => sertifikat();
let certFrom = 'koshin';
$('cback').onclick = () => go(certFrom);
// Signs this person out, so that the next one starts with a registration of their own
const forget = () => {
  off();
  count = 0;
  L = 0;
  results = [];
  said = null;
  participant = null;
  keep('sl-p', '');
  keep('sl-r', '');
  reg.ok = false;
  reg.done = 0;
  reg.digits = 0;
  $('reg').reset();
  $('kodf').reset();
  $('kirf').reset();
  $('kirol').disabled = true;
  $('kodol').disabled = $('tasdiq').disabled = true;
  wipe(0);
  wipe(1);
  welcome();
  go('sayt');
  $('site').scrollTo(0, 0);
};
$('restart').onclick = $('boshqa').onclick = forget;
function welcome() {
  say(document.querySelector('.hero .go'), participant ? 'continue' : 'start');
  $('boshqa').hidden = !participant;
  document.querySelector('.hero .jump').hidden = !!participant;
  if (participant) say($('boshqa'), 'not-me', { name: participant.fullName.split(' ')[0] });
}

/* ---------- exercises and the student's own results ---------- */
const lent = { audio, context: () => ctx, off, participant: () => participant };
const exercises = createExercises($('mashqlar'), { ...lent, lesson: () => ({ index: L, buffer: () => buf }) }),
  myResults = createResults($('osish'), {
    ...lent,
    record: (l) => {
      L = l;
      lesson(true);
    },
  });
// Only where nothing is listened to or recorded
const music = createMusic($('musiqa'), {
  file: '/audio/dutor.mp3',
  allowed: () => ['sayt', ...ENTRY].includes(st.step),
});
let back = 'sayt';
const openPage = (s) => {
  if (!PAGES.includes(st.step)) back = ENTRY.includes(st.step) ? 'sayt' : st.step;
  off();
  go(s);
};
$('mashq').onclick = () => {
  openPage('mashq');
  exercises.show((said && exerciseFor(said.words)) || 'th');
};
async function openResults() {
  openPage('natijalar');
  $('sertol').hidden = true;
  $('sertol').hidden = !(await myResults.show());
}
$('menda').onclick = openResults;
$('sertol').onclick = () => sertifikat();
document.querySelectorAll('.orqa').forEach((b) => (b.onclick = () => go(back)));

// Results: words are buttons, colored by the pronunciation score when there is one
let picked = -1;
const heardWord = (j) => said?.words.find((w) => w.index === j),
  fault = (w) => (w?.error === 'Omission' ? 'u' : w?.error === 'Mispronunciation' ? 't' : '');
function setMarks() {
  marks.fill(0);
  if (st.step !== 'natija' || !said) return;
  const T = dur(),
    { times } = LESSONS[L];
  // The picture has room for four marks: the weakest words
  said.words
    .filter((w) => w.index !== null && fault(w))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 4)
    .forEach((w, i) =>
      marks.set(
        [times[w.index][0] / T, times[w.index][1] / T, fault(w) === 'u' ? 2 : 1, picked === w.index ? 1 : 0],
        i * 4,
      ),
    );
}
function natija() {
  const line = document.createElement('span');
  say(line, 'n.listens', { n: count });
  $('lc').replaceChildren(line);
  words();
}
function words() {
  picked = -1;
  $('gap').replaceChildren(
    ...wordsOf(LESSONS[L]).flatMap((w, j) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.lang = 'en';
      b.textContent = w;
      b.className = ('w ' + fault(heardWord(j))).trim();
      b.onclick = () => pick(j);
      return [b, ' '];
    }),
  );
  detail();
  setMarks();
}
function detail() {
  const D = $('det'),
    w = heardWord(picked),
    stress = LESSONS[L].stress[picked];
  D.replaceChildren();
  const add = (words, c) => {
    const n = document.createElement('span');
    n.className = c || '';
    n.textContent = words;
    D.append(n);
  };
  if (picked < 0) {
    if (said) {
      add(t('unclear'), 'k t');
      add(t('missing'), 'k u');
    }
    add(t(said ? 'w.both' : 'w.one'), 'n');
    return;
  }
  add(stress ? stress.split('-').join(' · ') : wordsOf(LESSONS[L])[picked].replace(/[.,]/g, ''), 'syl ' + fault(w));
  if (w?.error === 'Omission') add(t('w.missing'), 'n');
  else if (w) {
    add(t('w.exact', { n: w.accuracy }));
    if (fault(w)) (adviceFor(w.word).length ? adviceFor(w.word) : ['w.slow']).forEach((tip) => add(t(tip), 'n'));
  }
  if (stress) add(t('w.stress'), 'n');
}
async function pick(j) {
  off();
  await audio();
  const [a, b] = LESSONS[L].times[j],
    w = heardWord(j),
    mine = said?.buffer;
  picked = j;
  [...$('gap').children].forEach((n, i) => n.classList.toggle('on', i === j));
  detail();
  setMarks();
  an.disconnect();
  an.connect(ctx.destination);
  const clip = (buffer, from, length, then) => {
    const q = (src = ctx.createBufferSource());
    q.buffer = buffer;
    q.connect(an);
    q.start(ctx.currentTime + (then ? 0 : 0.25), Math.max(0, from), length);
    q.onended = () => {
      if (src !== q) return;
      src = null;
      then?.();
    };
  };
  clip(buf, a - 0.04, b - a + 0.1, () => {
    if (mine && mine === said?.buffer && w?.duration) clip(mine, w.start - 0.05, w.duration + 0.12);
  });
}
const oct = (R, r, c) =>
  Array.from({ length: 16 }, (_, i) => {
    const q = i % 2 ? r : R,
      t = (i * Math.PI) / 8 - Math.PI / 2;
    return (c + q * Math.cos(t)).toFixed(1) + ',' + (c + q * Math.sin(t)).toFixed(1);
  }).join(' ');
function koshin() {
  const done = LESSONS.filter((_, i) => results[i]).length,
    left = LESSONS.length - done;
  if (redoing) {
    say($('kt'), 'k.redo', { n: L + 1 });
    say($('kp'), 'k.redo-p');
  } else {
    say($('kt'), `k.${L + 1}`);
    say($('kp'), left ? 'k.more' : 'k.full', { n: left });
  }
  say($('again'), redoing ? 'results' : left ? 'k.next' : 'cert.open');
  $('cert').hidden = redoing || !left;
  $('five').dataset.label = `k.count:${done}`;
  $('five').setAttribute('aria-label', t('k.count', { n: done }));
  $('five').innerHTML = LESSONS.map(
    (_, i) =>
      `<li><svg viewBox="0 0 30 30" aria-hidden="true"><polygon class="${results[i] ? 'got' : ''}" points="${oct(13.6, 10.4, 15)}"/></svg></li>`,
  ).join('');
}
// Certificate: the ornament is drawn from the recorded loudness curves, one ring per lesson
function sertifikat() {
  const n = COLS * BANDS,
    base = Array.from({ length: COLS }, (_, i) => (show0 ? show0[n + i] / 255 : 0.4));
  let sample = false,
    elsewhere = 0;
  const five = LESSONS.map((_, l) => {
      const own = results[l];
      if (own?.a) {
        sample ||= own.demo;
        return own;
      }
      if (own) elsewhere++;
      else sample = true;
      const a = base.map((_, i) => base[(i * (l % 2 ? -1 : 1) + l * 61 + COLS * 2) % COLS]);
      return { r: 0, count: 0, a, b: a.map((v, i) => v * (0.7 + 0.3 * Math.sin(i * 0.31 + l))) };
    }),
    done = results.filter(Boolean);
  const M = 150,
    cx = 200;
  let g = '';
  five.forEach((d, l) => {
    const m1 = Math.max(...d.a, 0.01),
      m2 = Math.max(...d.b, 0.01),
      R = 50 + l * 21.5;
    let p = '',
      q = '';
    for (let i = 0; i < M; i++) {
      const t = (i / M) * 6.28318 - 1.5708,
        j = Math.floor((i / M) * COLS),
        c = Math.cos(t),
        s = Math.sin(t),
        u = 1 + (d.a[j] / m1) * 11,
        v = 1 + (d.b[j] / m2) * 9;
      p += `M${(cx + c * R).toFixed(1)} ${(cx + s * R).toFixed(1)}L${(cx + c * (R + u)).toFixed(1)} ${(cx + s * (R + u)).toFixed(1)}`;
      q += `M${(cx + c * (R - 1.5)).toFixed(1)} ${(cx + s * (R - 1.5)).toFixed(1)}L${(cx + c * (R - 1.5 - v)).toFixed(1)} ${(cx + s * (R - 1.5 - v)).toFixed(1)}`;
    }
    g += `<g class="ring" style="animation-delay:${0.7 + l * 0.22}s"><path d="${p}" stroke="#0d6f78"/><path d="${q}" stroke="#c2761a"/></g>`;
  });
  $('seal').innerHTML =
    `<svg viewBox="0 0 400 400" role="img" data-label="cert.seal" aria-label="${t('cert.seal')}" fill="none" stroke-width="2.3" stroke-linecap="round"><polygon points="${oct(196, 150.5, cx)}" stroke="#16306e" stroke-width="2.5"/><polygon points="${oct(188, 144.5, cx)}" stroke="#0d6f78" stroke-width="1"/>${g}<polygon points="${oct(30, 23, cx)}" fill="#16306e"/><polygon points="${oct(17, 13, cx)}" fill="#c2761a"/></svg>`;
  say($('cn'), () => $('ism').value.trim() || t('reg.name'));
  fillCertificate({
    rhythm: done.length ? Math.round(done.reduce((a, d) => a + d.r, 0) / done.length) : 0,
    listenCount: done.reduce((a, d) => a + d.count, 0),
  });
  say($('cap'), sample ? 'cert.cap-sample' : elsewhere ? 'cert.cap-else' : 'cert.cap', {
    n: sample ? done.filter((d) => d.a && !d.demo).length : elsewhere,
  });
  if (st.step !== 'sertifikat') certFrom = st.step;
  go('sertifikat');
  certify();
}
const fillCertificate = ({ accuracy = null, rhythm, listenCount, issuedAt = Date.now(), approvedAt, approvedBy, teacherScore }) => {
  $('c0').textContent = accuracy + '%';
  $('c0').parentElement.hidden = accuracy === null;
  $('c1').textContent = rhythm + '%';
  $('c2').textContent = listenCount;
  say($('c3'), () => day(issuedAt));
  // Gold once the teacher has approved it
  document.querySelector('.paper').classList.toggle('gold', !!approvedAt);
  say($('cl'), approvedAt ? 'cert.gold' : 'cert.system');
  $('cby').hidden = !approvedAt;
  say($('cby'), () => (approvedAt ? t('cert.by', { name: approvedBy, n: teacherScore, date: day(approvedAt) }) : ''));
};
// The real certificate comes from the saved lessons and carries a code that anyone can check
async function certify() {
  $('qr').replaceChildren();
  say($('kodi'));
  if (!participant) return;
  try {
    const real = await issueCertificate(participant),
      address = `${location.origin}/tekshir?k=${real.code}`,
      qr = qrcode(0, 'M');
    if (st.step !== 'sertifikat') return;
    fillCertificate(real);
    say($('cn'), () => real.fullName);
    qr.addData(address);
    qr.make();
    $('qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });
    $('qr').href = address;
    say($('kodi'), () => real.code.match(/.{4}/g).join(' '));
  } catch (e) {
    say($('kodi'), e.code === 'unfinished' ? 'cert.unfinished' : 'cert.failed');
  }
}
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && !calm) {
    st.hover = 1;
    st.px = (e.clientX - ((st.x + 1) / 2) * innerWidth) / st.k;
    st.py = (((1 - st.hor) / 2) * innerHeight - e.clientY) / st.k;
    st.mx = (e.clientX / innerWidth) * 2 - 1;
    st.my = (e.clientY / innerHeight) * 2 - 1;
  }
});
const site = $('site'),
  secs = [...site.querySelectorAll('section')];
const onscroll_ = () => {
  let i = 0;
  while (i < secs.length - 1 && secs[i + 1].offsetTop <= site.scrollTop + 1) i++;
  const a = secs[i].offsetTop,
    b = secs[i + 1]?.offsetTop ?? a + 1;
  st.scene = Math.min(secs.length - 1, i + (site.scrollTop - a) / (b - a));
  const near = Math.round(st.scene);
  document.querySelectorAll('nav a').forEach((l) => l.setAttribute('aria-current', l.hash === '#' + secs[near].id));
};
site.addEventListener('scroll', onscroll_, { passive: true });
document.querySelectorAll('nav a,.jump').forEach(
  (l) =>
    (l.onclick = (e) => {
      e.preventDefault();
      if (st.step !== 'sayt') {
        off();
        go('sayt');
      }
      document.querySelector(l.getAttribute('href')).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    }),
);
const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('in', e.isIntersecting)), {
  root: site,
  threshold: 0.3,
});
secs.forEach((x) => io.observe(x));
const paintTheme = (t) => {
  theme = THEMES[t] ? t : 'iliq';
  document.documentElement.style.setProperty('--bg', THEMES[theme].bg);
  document.querySelectorAll('[name=fon]').forEach((i) => (i.checked = i.value === theme));
  keep('sl-fon', theme);
};
$('fon').innerHTML =
  `<legend data-t="bg">${t('bg')}</legend>` +
  Object.entries(THEMES)
    .map(
      ([k, c]) =>
        `<label><input type="radio" name="fon" value="${k}"><i style="background:linear-gradient(${[c.top, c.glow, c.lamp].map((g) => `rgb(${g.map((v) => Math.min(255, v * 300) | 0)})`)})"></i><span data-t="bg.${k}">${t(`bg.${k}`)}</span></label>`,
    )
    .join('');
$('fon').onchange = (e) => paintTheme(e.target.value);
paintTheme(keep('sl-fon') || 'iliq');
// A page reload keeps the participant and the finished lessons
try {
  participant = JSON.parse(keep('sl-p') || 'null');
  results = JSON.parse(keep('sl-r') || 'null') || [];
} catch {
  participant = null;
}
welcome();
if (participant) {
  reg.ok = true;
  $('ism').value = participant.fullName;
  L = nextLesson();
  // The teacher may have deleted this student since
  loadAttempts(participant).catch((e) => e.code === 'gone' && st.step === 'sayt' && forget());
}
languageSwitch($('til'));
onLanguage(() => {
  music.sync();
  if (st.step === 'natija') detail();
  if (st.step === 'mashq') exercises.redraw();
  if (st.step === 'natijalar') myResults.redraw();
});
icon();
go('sayt');
onscroll_();
if (!gl) {
  say($('ltip'), 'no-3d');
  setInterval(() => tick(0.05), 50);
} else {
  P = mk(VS, FS);
  B = mk(BV, BF);
  sky = createSky(gl, mk);
  EV = gl.createVertexArray();
  tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, COLS, BANDS, 0, gl.RG, gl.UNSIGNED_BYTE, spec);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  fetch('/scene/registon.bin')
    .then((r) => r.arrayBuffer())
    .then((b) => {
      const n = b.byteLength / 8,
        [a, c] = tiles(n);
      VA = gl.createVertexArray();
      gl.bindVertexArray(VA);
      const bind = (d, f) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        f();
      };
      bind(b, () => {
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 8, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, true, 8, 6);
      });
      [a, c].forEach((d, i) =>
        bind(d, () => {
          gl.enableVertexAttribArray(2 + i);
          gl.vertexAttribPointer(2 + i, 2, gl.UNSIGNED_SHORT, true, 0, 0);
        }),
      );
      N = n;
    });
  requestAnimationFrame(frame);
}
