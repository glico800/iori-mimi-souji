// ================= 耳の中を かく ところ（WebGL） =================
// 写真は 使っていない。肌の でこぼこ、血管、耳垢の つぶつぶは、ぜんぶ 計算で 作った もよう。
const TAU = Math.PI * 2, lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = lim((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix3 = (a, b, t) => add(a, sub(b, a), t);
function dice(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- 耳の 穴の 形（あたり判定も この 形を 使う） ----------
// c: {r:太さ, bend:まがり, len:長さ, p:でたらめの 数4つ, pinch:[せまい 所の z]}
function center(c, z) { if (z <= 0) return [0, 0]; const k = smooth(0, 4, z), p = c.p; return [k * c.bend * (Math.sin(z * .55 + p[0]) - Math.sin(p[0]) + .4 * Math.sin(z * 1.1 + p[1])), k * c.bend * .8 * (Math.sin(z * .47 + p[2]) - Math.sin(p[2]) + .4 * Math.sin(z * .95 + p[3]))]; }
function wall(c, z, a) { let r = c.r * (z < 0 ? 1 - z * .07 : 1); for (const q of c.pinch) r *= 1 - .17 * Math.exp(-((z - q) ** 2) * 1.6); return r * (1 + .06 * Math.sin(2 * a + .6) + .035 * Math.sin(3 * a + z * .9) + .028 * Math.sin(5 * a - z * 1.7 + 1) + .02 * Math.sin(z * 4.3 + 2 * a) + .006 * Math.sin(7 * a + z * 6)); }
const wallAt = (c, z, a) => { const o = center(c, z), r = wall(c, z, a); return [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a), z]; };

// ---------- もようの 画像（256×256、つなぎ目なし） ----------
const NS = 256, noiseData = new Uint8Array(NS * NS * 4);
{
  const R = dice(77), grid = n => { const g = Float32Array.from({ length: n * n }, R); return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[((b % n + n) % n) * n + (a % n + n) % n]; return mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
  const o = [4, 8, 16, 32, 64].map(grid), w1 = grid(5), w2 = grid(5), v1 = grid(6), v2 = grid(12), f = grid(90), M = 26, pts = Array.from({ length: M * M }, () => [R(), R()]);
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) {
    const X = x / NS, Y = y / NS, k = (y * NS + x) * 4;
    const fb = o[0](X, Y) * .42 + o[1](X, Y) * .27 + o[2](X, Y) * .16 + o[3](X, Y) * .1 + o[4](X, Y) * .05;
    let d = 9, d2 = 9; const cx = X * M, cy = Y * M; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = Math.floor(cx) + i, b = Math.floor(cy) + j, p = pts[((b + M) % M) * M + (a + M) % M], e = Math.hypot(a + p[0] - cx, b + p[1] - cy); if (e < d) { d2 = d; d = e; } else if (e < d2) d2 = e; }
    const wx = X + (w1(X, Y) - .5) * .16, wy = Y + (w2(X, Y) - .5) * .16, ve = Math.max(1 - Math.abs(v1(wx, wy) - .5) * 26, (1 - Math.abs(v2(wx, wy) - .5) * 24) * .55);
    noiseData[k] = lim(.5 + (fb - .5) * 1.7) * 255; noiseData[k + 1] = lim((d2 - d) * 1.6) * 255; noiseData[k + 2] = lim(ve) * 255; noiseData[k + 3] = f(X, Y) * 255;
  }
}
const noiseAt = (u, v, ch = 0) => { u = (u % 1 + 1) % 1 * NS; v = (v % 1 + 1) % 1 * NS; const i = u | 0, j = v | 0, a = u - i, b = v - j, q = (x, y) => noiseData[((y % NS) * NS + x % NS) * 4 + ch]; return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b) / 127.5 - 1; };

// ---------- WebGL の 準備 ----------
const cv = document.getElementById('cv'), gl = cv.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const VS = `attribute vec3 aP,aN;attribute vec2 aU;attribute float aE;uniform vec3 uCam,uR,uUp,uF;uniform vec2 uT;varying vec3 vP,vN;varying vec2 vU;varying float vE;
void main(){vec3 d=aP-uCam;float w=dot(d,uF);vP=aP;vN=aN;vU=aU;vE=aE;gl_Position=vec4(dot(d,uR)/uT.x,dot(d,uUp)/uT.y,w*1.0017-.08,w);}`;
const HEAD = `precision highp float;uniform sampler2D uN;uniform vec3 uCam,uR,uUp,uF,uL,uTip,uHand,uC1,uC2;uniform float uTime,uDanger,uGuide,uWet,uEnd;varying vec3 vP,vN;varying vec2 vU;varying float vE;
vec4 T(vec2 p){return texture2D(uN,p);}
vec3 tone(vec3 c){c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
void put(vec3 c){vec2 q=gl_FragCoord.xy;c=tone(c);c+=(fract(sin(dot(q,vec2(12.9898,78.233))+uTime)*43758.5)-.5)*.022;gl_FragColor=vec4(c,1.);}
// ライトから 来る 光が、ピンセットで どれだけ さえぎられるか（影）
float shade(vec3 P){if(uHand.x>90.)return 1.;vec3 a=uL-P,b=uTip-uHand,r=P-uHand;float A=dot(a,a),E=dot(b,b),f=dot(b,r),c=dot(a,r),B=dot(a,b),D=A*E-B*B;float s=clamp((B*f-c*E)/max(D,1e-5),0.,1.),t=clamp((B*s+f)/E,0.,1.);s=clamp((B*t-c)/A,0.,1.);float d=length(r+a*s-b*t),w=mix(.10,.028,t);float sdw=mix(.32,1.,smoothstep(w*.45,w+.06+s*.16,d));float t2=clamp(f/E,0.,1.);return sdw*mix(.55,1.,smoothstep(.0,.3,length(r-b*t2)));}
`;
const FS = {
// 耳の 壁の 肌
skin: `float H(vec2 u){return T(u).r*.62+T(u*vec2(3.,2.)).g*.028+T(u*3.).r*.20+T(u*vec2(8.,7.)).r*.035;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);vec2 u=vec2(vU.x*.4774648,vU.y*.478);float e=.004,h=H(u);
vec3 A=normalize(cross(N,vec3(0.,0.,1.))),B=cross(N,A);vec3 n=normalize(N-(A*(H(u+vec2(e,0.))-h)+B*(H(u+vec2(0.,e))-h))*7.*smoothstep(7.,1.2,length(uCam-vP)));if(dot(n,V)<0.)n=normalize(n+V*.2);
vec3 Lv=uL-vP;float d=length(Lv);vec3 L=Lv/d;float at=6.4/(1.5+d*d*.95),sh=shade(vP);
vec4 t=T(u*vec2(1.,.6)+.4),t2=T(u);float deep=smoothstep(0.,uEnd,vP.z);
vec3 c=mix(vec3(.82,.47,.35),vec3(.73,.30,.22),t.r);c=mix(c,vec3(.86,.55,.45),smoothstep(.45,.9,h)*.55);c=mix(c,vec3(.74,.30,.25),deep*.4);
c=mix(c,vec3(.52,.075,.085),t2.b*(.20+.3*deep));c=mix(c,vec3(.48,.10,.12),T(u*2.+.3).b*.13);c*=.93+.13*T(u*6.).g;
float st=vE*smoothstep(.25,.75,T(u*3.).r+vE*.35);c=mix(c,vec3(.80,.60,.40),st*.6);c=mix(c,vec3(.86,.76,.62),smoothstep(.52,.7,T(u*5.).r*.7+T(u*9.).a*.3)*smoothstep(.05,.5,vE)*.6);c*=1.-.38*smoothstep(.45,1.,vE);
c=mix(c,vec3(dot(c,vec3(.35,.45,.2)))*vec3(1.08,.98,.98),.30);float fk=T(u*9.+.1).r*.6+T(u*vec2(17.,15.)).r*.4;fk=smoothstep(.61,.67,fk)*smoothstep(.36,.60,T(u*1.+.7).r);c=mix(c,vec3(.88,.84,.78),fk*.8);float nl=dot(n,L),dif=max(nl,0.),wr=max((nl+.45)/1.45,0.);vec3 lit=vec3(dif)*vec3(1.,.95,.88)+vec3(.55,.13,.08)*(wr-dif)*1.15;
vec3 hv=normalize(L+V);float nh=max(dot(n,hv),0.),fr=.035+.965*pow(1.-max(dot(V,hv),0.),5.),rim=pow(1.-max(dot(n,V),0.),4.);
float wet=.5+.7*T(u*1.+.4).r;float sp=(pow(nh,190.)*5.5+pow(nh,34.)*.50)*wet*(1.-st*.7);
vec3 o=c*lit*at*sh+vec3(1.,.93,.86)*sp*at*sh*.55+c*vec3(.09,.028,.02)+vec3(.35,.12,.08)*rim*at*.10*sh;
float bnd=smoothstep(.03,0.,abs(vP.z-uTip.z)),nr=smoothstep(.75,.05,length(vP-uTip));o+=bnd*uGuide*(.035+nr*.55*(.35+uDanger))*mix(vec3(.75,1.,.9),vec3(1.6,.12,.05),smoothstep(.0,.6,uDanger));
put(o);}`,
// 耳垢
wax: `float H(vec2 u){return T(u*vec2(.7,1.)).r*.62+T(u*vec2(2.,1.)).g*.10+T(u*vec2(3.,2.)).r*.22+T(u*vec2(7.,5.)).r*.06;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<-.15)N=-N;vec2 u=vU;float e=.005,h=H(u);
vec3 A=normalize(cross(N,vec3(.13,.31,.94))),B=cross(N,A);vec3 n=normalize(N-(A*(H(u+vec2(e,0.))-h)+B*(H(u+vec2(0.,e))-h))*mix(8.5,4.5,uWet));
vec3 Lv=uL-vP;float d=length(Lv);vec3 L=Lv/d;float at=5.4/(1.4+d*d*.62);
float fl=smoothstep(.52,.72,T(u*vec2(1.7,2.)+.2).r+T(u*5.).g*.16);vec3 c=mix(uC1,uC2,smoothstep(.25,.8,h));c=mix(c,vec3(.74,.52,.27),fl*(1.-uWet)*.5);c*=.62+.6*h;c=mix(c,c*1.5+vec3(.10,.05,.0),vE);
float nl=dot(n,L),dif=max(nl,0.),wr=max((nl+.6)/1.6,0.),rm=pow(1.-max(dot(N,V),0.),2.);
vec3 hv=normalize(L+V);float nh=max(dot(n,hv),0.);float sp=pow(nh,mix(18.,90.,uWet))*mix(.16,1.5,uWet)+pow(nh,12.)*.10;
at=min(at,2.3);vec3 o=c*(dif*.72+(wr-dif)*vec3(1.1,.55,.18))*at+uC2*rm*.32*at*vec3(1.1,.7,.35)+vec3(1.,.95,.85)*sp*at*.5+c*.05;put(o);}`,
// かわいた 耳垢の うすい 皮（vE = ふちまでの 近さ + 2×色の番号）
flake: `float H(vec2 u){return T(u*.8).r*.40+T(u*vec2(1.3,6.)).r*.26+T(u*3.7).r*.26+T(u*8.).r*.10+T(u*5.).a*.05;}
void main(){float tn=floor(vE*.5)/8.,rho=vE-2.*floor(vE*.5);vec2 u=vU;float rag=T(u*1.7).r*.42+T(u*vec2(2.,11.)).r*.34+T(u*7.).r*.24;if(rho>.30+rag*.98||T(u*2.6+.7).r*.6+T(u*9.).r*.4<.30+rho*.05)discard;
vec3 V=normalize(uCam-vP),N=normalize(vN);float back=0.;if(dot(N,V)<0.){N=-N;back=1.;}float e=.005,h=H(u);
vec3 A=normalize(cross(N,vec3(.21,.37,.90))),B=cross(N,A);vec3 n=normalize(N-(A*(H(u+vec2(e,0.))-h)+B*(H(u+vec2(0.,e))-h))*8.5);if(dot(n,V)<0.)n=normalize(n+V*.3);
vec3 Lv=uL-vP;float d=length(Lv);vec3 L=Lv/d;float at=min(6.0/(1.5+d*d*.72),1.55);
vec3 c=vec3(1.05,.95,.88)*mix(uC1,uC2,clamp(tn*.75+(h-.35)*1.1,0.,1.));c*=.58+.54*smoothstep(.25,.62,T(u*3.7).r*.6+T(u*vec2(1.3,6.)).r*.4);
float pw=smoothstep(.50,.80,T(u*2.3+.6).r*.75+T(u*8.).a*.35);c=mix(c,vec3(.90,.84,.74),pw*.5);float ed=smoothstep(.55,1.,rho);c=mix(c,c*1.25+vec3(.07,.055,.035),ed);c*=1.-back*.22;
float nl=dot(n,L),dif=max(nl,0.),thin=max(-nl,0.)*.5+max((nl+.5)/1.5,0.)-dif;vec3 hv=normalize(L+V);float nh=max(dot(n,hv),0.);
vec3 o=c*(dif*.78+thin*vec3(.66,.52,.36)*(.5+ed*.6))*at+vec3(1.,.95,.86)*(pow(nh,22.)*.10+pow(nh,90.)*.35*uWet)*at+c*.045;put(o);}`,
// ピンセット（金属）
metal: `void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);N=normalize(N-V*min(dot(N,V)-.04,0.));float br=T(vec2(vU.x*.8,vU.y*14.)).a-.5+(T(vec2(vU.x*.3,vU.y*31.)).a-.5)*.7;
vec3 W=normalize(cross(N,uTip-uHand));N=normalize(N+W*br*.16);vec3 Lv=uL-vP;float d=length(Lv);vec3 L=Lv/d,R=reflect(-V,N);float at=5.4/(1.4+d*d*.62);
float y=dot(R,uUp),x=dot(R,uR),f=dot(R,uF);vec3 env=mix(vec3(.02,.012,.012),vec3(.42,.27,.23),smoothstep(-.5,.9,y+.35*sin(x*6.+f*3.)));env=mix(env,vec3(.10,.03,.025),smoothstep(.35,.95,f));env+=smoothstep(.05,.3,dot(N,V))*vec3(1.,.96,.9)*(smoothstep(.80,.93,y)*.9+smoothstep(.13,.0,abs(x-.35))*.5+smoothstep(.06,.0,abs(x+.5))*.3);
vec3 hv=normalize(L+V);float s=pow(max(dot(N,hv),0.),70.)*2.6*smoothstep(.0,.25,dot(N,V))+pow(max(dot(N,hv),0.),14.)*.35;float g=vU.x>.93?.75+.25*step(.5,fract(vU.x*110.)):1.;
put((env*vec3(.80,.84,.88)*.62+vec3(.05,.053,.057)*max(dot(N,L),0.)+vec3(1.,.97,.92)*s*.42)*min(at,2.2)*g);}`,
// 鼓膜（いちばん 奥の 膜）
drum: `void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);vec2 q=vU;float r=length(q),a=atan(q.y,q.x);vec3 L=uL-vP;float d=length(L);L/=d;float at=5.4/(1.4+d*d*.62),sh=shade(vP);
float fib=T(vec2(a*.6366,r*.25)).r,mo=T(q*.35+.5).r;vec3 c=mix(vec3(1.0,.68,.46),vec3(.86,.48,.33),mo)*(.9+.2*fib);c=mix(c,vec3(.66,.22,.17),smoothstep(.72,1.,r)*.85);
vec2 p=q-vec2(-.04,-.05),b=vec2(-.18,.72);float s=clamp(dot(p,b)/dot(b,b),0.,1.),m=length(p-b*s);c=mix(c*.86,c,smoothstep(.02,.16,m));c=mix(vec3(.90,.80,.66),c,smoothstep(.03,.075,m));
c=mix(c,vec3(.5,.1,.1),T(q*.5).b*.28);float co=smoothstep(.30,.0,abs(a+1.0))*smoothstep(.06,.16,r)*smoothstep(.72,.5,r);
at=at*1.7+.12;vec3 o=c*(.35+.65*max(abs(dot(N,L)),0.))*at*sh+vec3(1.,.97,.9)*co*.55*at*sh+pow(1.-abs(dot(N,V)),3.)*.05;put(o);}`,
// ティッシュ（クリアの 画面）
paper: `float H(vec2 u){return T(u*.45).r*.8+T(u*3.).a*.05+T(u*vec2(1.6,1.1)).r*.2;}
void main(){vec2 u=vU;float e=.004,h=H(u);vec3 n=normalize(vec3((H(u+vec2(e,0.))-h)*9.,(H(u+vec2(0.,e))-h)*9.,-1.));vec3 L=normalize(uL-vP);float w=T(u*5.).g;put((vec3(.80,.80,.79)*(.30+.72*max(dot(n,L),0.))+.02*w)*1.0);}`,
// うぶ毛、糸、粉
line: `void main(){if(vU.y!=0.&&dot(vU,vU)>1.)discard;float s=vU.y==0.?1.-abs(vU.x)*.45:1.-dot(vU,vU)*uWet;vec3 d=uL-vP;float at=5.4/(1.4+dot(d,d)*.62);gl_FragColor=vec4(tone(vN*at*s),vE*(vU.y==0.?1.:mix(1.,s,uWet)));}`
};
const prog = {}, SZ = 9;
function make() {
  for (const k in FS) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, HEAD + FS[k]]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(k, gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    ['aP', 'aN', 'aU', 'aE'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } prog[k] = { p, u };
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NS, NS, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const ex = gl.getExtension('EXT_texture_filter_anisotropic'); if (ex) gl.texParameterf(gl.TEXTURE_2D, ex.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); gl.enable(gl.DEPTH_TEST);
}
// 形の 入れもの
class Mesh {
  constructor(data, idx) { this.d = data; this.v = gl.createBuffer(); this.i = gl.createBuffer(); this.n = idx.length; this.up(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); }
  up() { gl.bindBuffer(gl.ARRAY_BUFFER, this.v); gl.bufferData(gl.ARRAY_BUFFER, this.d, gl.DYNAMIC_DRAW); }
  draw(n = this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.i); [[3, 0], [3, 12], [2, 24], [1, 32]].forEach(([s, o], i) => gl.vertexAttribPointer(i, s, gl.FLOAT, false, SZ * 4, o)); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); }
  free() { gl.deleteBuffer(this.v); gl.deleteBuffer(this.i); }
}
const gridIdx = (a, b, base = 0, out = []) => { for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = base + i * (b + 1) + j, q = p + b + 1; out.push(p, q, p + 1, p + 1, q, q + 1); } return out; };
const put = (d, k, p, n, u, v, e) => { k *= SZ; d[k] = p[0]; d[k + 1] = p[1]; d[k + 2] = p[2]; d[k + 3] = n[0]; d[k + 4] = n[1]; d[k + 5] = n[2]; d[k + 6] = u; d[k + 7] = v; d[k + 8] = e; };

// ---------- 耳の 穴、鼓膜、うぶ毛 ----------
const RS = 72, STEP = .085, Z0 = -3.4;
function tunnelMesh(c) {
  const n = Math.ceil((c.len + 1.9 - Z0) / STEP), d = new Float32Array((n + 1) * (RS + 1) * SZ);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= RS; j++) { const z = Z0 + i * STEP, a = j / RS * TAU, p = wallAt(c, z, a), dz = sub(wallAt(c, z + .02, a), wallAt(c, z - .02, a)), da = sub(wallAt(c, z, a + .02), wallAt(c, z, a - .02)); let N = unit(cross(dz, da)); const o = center(c, z); if ((p[0] - o[0]) * N[0] + (p[1] - o[1]) * N[1] > 0) N = [-N[0], -N[1], -N[2]]; put(d, i * (RS + 1) + j, p, N, a, z, 0); }
  return new Mesh(d, gridIdx(n, RS));
}
// 耳垢の あった 所の 黄色い よごれ
function stain(mesh, waxes) { const d = mesh.d; for (let k = 0; k < d.length; k += SZ) { let e = 0; for (const w of waxes) if (!w.gone && Math.abs(d[k + 2] - w.A[2]) < 1.6) { const q = Math.hypot(d[k] - w.A[0], d[k + 1] - w.A[1], d[k + 2] - w.A[2]) / w.size; if (q < 1.05) e = Math.max(e, 1 - q / 1.05); } d[k + 8] = e; } mesh.up(); }
function drumMesh(c) {
  const z = c.len + 1.55, o = center(c, z), A = 14, B = 48, d = new Float32Array((A + 1) * (B + 1) * SZ);
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const r = i / A, a = j / B * TAU, w = wall(c, z, a) * 1.03 * r, q = Math.cos(a), s = Math.sin(a); put(d, i * (B + 1) + j, [o[0] + q * w, o[1] + s * w, z + .22 * (1 - r) + s * r * .12], unit([q * .25, s * .25, -1]), q * r, s * r, 0); }
  return new Mesh(d, gridIdx(A, B));
}
// リボン: 点を つないだ 細い 線
function ribbons(list) {
  let nv = 0; const idx = []; for (const l of list) { gridIdx(l.p.length - 1, 1, nv, idx); nv += l.p.length * 2; } const d = new Float32Array(Math.max(1, nv) * SZ); let k = 0;
  for (const l of list) l.p.forEach((p, i) => { const w = l.w * (1 - i / (l.p.length - 1) * (l.taper ?? .8)); put(d, k++, add(p, l.s, w), l.c, 1, 0, l.a); put(d, k++, add(p, l.s, -w), l.c, -1, 0, l.a); });
  return new Mesh(d, idx);
}
function hairMesh(c, R) {
  const L = []; for (let i = 0; i < 620; i++) {
    const z = -1.6 + Math.pow(R(), 1.35) * 10, a = R() * TAU, A = wallAt(c, z, a), o = center(c, z), N = unit([o[0] - A[0], o[1] - A[1], 0]), S = [-N[1], N[0], 0], h = i % 3 ? .05 + R() * .08 : .1 + R() * .18, x = (R() - .5) * 1.1, y = -.4 + R() * 1.1, p = [];
    for (let k = 0; k < 6; k++) { const t = k / 5; p.push(add(add(add(A, N, h * t * (1 - .35 * t)), S, h * x * t * t), [0, 0, 1], h * y * t * t)); }
    L.push({ p, s: unit(add(S, [0, 0, 1], .3)), w: .0032, c: R() < .8 ? [.05, .022, .016] : [.30, .17, .09], a: .75 });
  } return ribbons(L);
}

// ---------- 耳垢 ----------
// 根もと A から 先 T まで のびる ねんどの ような 形。s: のび(0〜1)、peel: はがれ(0〜1)、free: もう 取れた
const WU = 34, WV = 26, WIDX = gridIdx(WU, WV);
function waxShape(d, w, T, s, peel, free, A = w.A, N = w.N) {
  const S = Math.abs(N[2]) > .9 ? [1, 0, 0] : unit(cross(N, [0, 0, 1])), B = add(A, N, w.h * mix(.5, 1.25, s) * (1 - free)), P = [], C = [], k = smooth(0, .3, s), row = WV + 1;
  if (free) { const m = mix3(A, T, .5); B[0] = m[0]; B[1] = m[1] - len(sub(T, A)) * .16; B[2] = m[2]; }
  for (let i = 0; i <= WU; i++) {
    const u = i / WU, q = 1 - u; let c = add(add([A[0] * q * q, A[1] * q * q, A[2] * q * q], B, 2 * q * u), T, u * u); const tn = unit(add(add([0, 0, 0], sub(B, A), 2 * q), sub(T, B), 2 * u));
    let e1 = add(S, tn, -dot(S, tn)); e1 = unit(e1); const e2 = cross(tn, e1), wg = k * w.b * 1.1 * Math.sin(Math.PI * u); c = add(add(c, e1, wg * noiseAt(u * .45 + w.seed * 4, .15) * 1.3), e2, wg * noiseAt(u * .45 + w.seed * 6, .55) * 1.3); const dome = Math.sqrt(Math.max(0, 1 - u ** 1.7)) * (1.12 - .3 * u + .2 * Math.sin(u * 6 + w.seed * 9));
    const neck = (.75 * (1 - peel * .72) * Math.exp(-u * 8) + .36 + .30 * noiseAt(u * .55 + w.seed * 2, .3) + .13 * noiseAt(u * 1.6 + w.seed, .7) + .20 * Math.exp(-(((u - .86) / .16) ** 2))) * mix(1, w.thin, s) * Math.sqrt(Math.max(0, 1 - u ** 14));
    let r = mix(dome, neck, k); if (free) r *= Math.sqrt(Math.max(0, 1 - q ** 9)); else r = Math.max(r, 0);
    for (let j = 0; j <= WV; j++) { const v = j / WV, a = v * TAU, n = noiseAt(u * .22 + w.seed, v * 1) * .75 + noiseAt(u * .6 + w.seed * 3, v * 2) * .42 + noiseAt(u * 1.7 + w.seed, v * 4) * .2 + (w.dry ? Math.round(noiseAt(u * 1.3 + w.seed, v * 3, 1) * 2) * .07 : 0), m = r * Math.max(.25, 1 + n * w.rough * (1 + k * .75)); const lean = (1 - k) * noiseAt(w.seed * 5 + v * .5, u * .4 + .1) * .22 * w.h * u; P.push(add(add(add(c, e1, Math.cos(a) * m * w.b), e2, Math.sin(a) * m * w.a), N, lean)); C.push(c); }
  }
  for (let i = 0; i <= WU; i++) for (let j = 0; j <= WV; j++) { const k0 = i * row + j, a = P[Math.min(WU, i + 1) * row + j], b = P[Math.max(0, i - 1) * row + j], c = P[i * row + (j + 1) % WV], e = P[i * row + (j + WV - 1) % WV]; let n = unit(cross(sub(a, b), sub(c, e))); if (dot(n, sub(P[k0], C[k0])) < 0) n = [-n[0], -n[1], -n[2]]; if (i === WU) n = unit(sub(T, B)); put(d, k0, P[k0], n, i / WU * (.5 + s * .7) + w.seed, j / WV, k * .55 * smooth(0, .2, i / WU)); }
}
const waxMesh = () => new Mesh(new Float32Array((WU + 1) * (WV + 1) * SZ), WIDX);

// ---------- かわいた 耳垢（うすい 皮の かさなり） ----------
// 1まいの 皮 f: x,y=壁の 上の 場所、h=壁からの 高さ、rx,ry=大きさ、rot=向き、curl=まるまりぐあい、cx,cy=かたむき、dome=かたまりの 厚み、tint=色の こさ
const FA = 6, FB = 20, FV = (FA + 1) * (FB + 1);
// 皮の 上の 場所（よこ x、たて y、高さ h）を 耳の 中の 場所に する。w.face: 壁では なく、穴を ふさぐ 向き
function spot(c, w, x, y, h) { if (w.face) { const o = center(c, w.z0); return [o[0] + x, o[1] + y, w.z0 - h]; } const a = w.ang + x / w.rad, p = wallAt(c, w.z0 + y, a); return [p[0] - Math.cos(a) * h, p[1] - Math.sin(a) * h, p[2]]; }
const curl = (x, y, k, r) => { const e = smooth(.42, 1.02, Math.hypot(x, y) / r) * k; return [-x * .34 * e, -y * .34 * e, .26 * r * e]; };
class Flakes {
  constructor(c, w, list) {
    this.w = w; this.list = list; const n = list.length * FV; this.Q = new Float32Array(n * 3); this.P0 = new Float32Array(n * 3); this.P = new Float32Array(n * 3); const idx = []; list.forEach((_, i) => gridIdx(FA, FB, i * FV, idx));
    this.m = new Mesh(new Float32Array(n * SZ), idx); let k = 0;
    list.forEach(f => {
      const cr = Math.cos(f.rot), sr = Math.sin(f.rot), kp = f.curl / f.rx, sd = f.seed;
      for (let i = 0; i <= FA; i++) for (let j = 0; j <= FB; j++) {
        const rho = i / FA, a = j / FB * TAU, ca = Math.cos(a), sa = Math.sin(a), out = 1 + .34 * noiseAt(sd + ca * .11, sd * 2 + sa * .11) + .15 * noiseAt(sd * 3 + ca * .3, sa * .3);
        let lx = ca * rho * out * f.rx, ly = sa * rho * out * f.ry; const ux = lx / f.rx, wr = noiseAt(sd + lx * .5, ly * .5 + sd) * .5 + noiseAt(sd * 5 + lx * 1.4, ly * 1.4) * .22; let h = f.h + (f.dome ? f.dome * Math.sqrt(Math.max(0, 1 - rho * rho)) * (1 + wr * .7) : 0) + wr * f.wr * (.35 + rho);
        if (kp > .01) { const ph = lx * kp, sp = 1 - Math.min(.45, Math.abs(ph) * .05); h += (1 - Math.cos(ph)) / kp * sp; lx = Math.sin(ph) / kp * sp; }
        const x = f.x + lx * cr - ly * sr, y = f.y + lx * sr + ly * cr; h = Math.max(.004, h + ux * f.cx + ly / f.ry * f.cy);
        const o = k * 3, p = spot(c, w, x, y, h); this.Q[o] = x; this.Q[o + 1] = y; this.Q[o + 2] = h; this.P0[o] = p[0]; this.P0[o + 1] = p[1]; this.P0[o + 2] = p[2];
        const q = k * SZ, D = this.m.d; D[q + 6] = (ca * rho * f.rx) * .85 + sd; D[q + 7] = (sa * rho * f.ry) * .85 + sd * 3 + (f.dome ? h * .5 : 0); D[q + 8] = Math.min(rho, .999) * (f.dome ? .6 : 1) + 2 * Math.floor(f.tint * 7.99); k++;
      }
      const hh = f.h + (f.dome || 0) * .7 + .02; f.c = spot(c, w, f.x, f.y, hh); f.q = [f.x, f.y, hh];
    });
    this.P.set(this.P0); this.normals();
  }
  // どこを つまんだか。そこから 遠い 皮ほど あとで はがれる
  hold(top, all) { let mx = .001; for (const f of this.list) { f.far = len(sub(f.c, top)); mx = Math.max(mx, f.far); } this.reach = all || mx + .1; this.top = top; const n = this.P0.length / 3; this.far = new Float32Array(n); for (let i = 0; i < n; i++) { const f = this.list[i / FV | 0], o = i * 3, v = Math.hypot(this.P0[o] - top[0], this.P0[o + 1] - top[1], this.P0[o + 2] - top[2]), big = f.big ? .8 : .22; this.far[i] = mix(f.far, v, big) / this.reach; } }
  // 引っぱられて、つまんだ 所から じゅんばんに 壁から はがれる。はがれた まい数を 返す
  pull(T, L) { const dx = T[0] - this.top[0], dy = T[1] - this.top[1], dz = T[2] - this.top[2], n = this.far.length, A = this.P0, P = this.P; for (let i = 0; i < n; i++) { const q = this.far[i] * .86, m = smooth(q, q + .30, L * 1.16), o = i * 3; P[o] = A[o] + dx * m; P[o + 1] = A[o + 1] + dy * m; P[o + 2] = A[o + 2] + dz * m; } this.normals(); let c = 0; for (const f of this.list) if (L * 1.16 > f.far / this.reach * .86 + .16) c++; return c; }
  // 超大物の ふちが 壁から 浮く。k: 0=くっついて いる、1=浮いた。切りはなさないので、真ん中とは つながった まま
  lift(k, r) { this.Q0 ||= this.Q.slice(); this.PB ||= this.P0.slice(); const A = this.Q0, Q = this.Q, P = this.P, B = this.PB; for (let o = 0; o < Q.length; o += 3) { const q = curl(A[o], A[o + 1], k, r); for (let j = 0; j < 3; j++) Q[o + j] = A[o + j] + q[j]; P[o] = B[o] + q[0]; P[o + 1] = B[o + 1] + q[1]; P[o + 2] = B[o + 2] - q[2]; } this.P0.set(P); this.normals(); }
  // ピンセットに くっついて いる とき、ティッシュの 上: X,Y,Z = 皮の よこ、たて、厚みの 向き。b=0 なら まだ 壁の 向き
  carry(T, qt, X, Y, Z, k = 1, b = 1) { const Q = this.Q, A = this.P0, P = this.P; for (let o = 0; o < Q.length; o += 3) { const x = (Q[o] - qt[0]) * k, y = (Q[o + 1] - qt[1]) * k, h = (Q[o + 2] - qt[2]) * k; for (let j = 0; j < 3; j++) { const v = T[j] + X[j] * x + Y[j] * y + Z[j] * h; P[o + j] = b < 1 ? mix(T[j] + A[o + j] - this.top[j], v, b) : v; } } this.normals(); }
  normals() {
    const P = this.P, D = this.m.d, R = FB + 1; for (let s = 0, k = 0; s < this.list.length; s++) for (let i = 0; i <= FA; i++) for (let j = 0; j <= FB; j++, k++) {
      const b = s * FV, a0 = (b + Math.min(FA, i + 1) * R + j) * 3, a1 = (b + (i ? (i - 1) * R + j : R + (j + FB / 2) % FB)) * 3, r = Math.max(1, i) * R + b, c0 = (r + (j + 1) % FB) * 3, c1 = (r + (j + FB - 1) % FB) * 3;
      const ux = P[a0] - P[a1], uy = P[a0 + 1] - P[a1 + 1], uz = P[a0 + 2] - P[a1 + 2], vx = P[c0] - P[c1], vy = P[c0 + 1] - P[c1 + 1], vz = P[c0 + 2] - P[c1 + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1, q = k * SZ, o = k * 3;
      D[q] = P[o]; D[q + 1] = P[o + 1]; D[q + 2] = P[o + 2]; D[q + 3] = x / l; D[q + 4] = y / l; D[q + 5] = z / l;
    } this.m.up();
  }
}
// 皮の ならべかた。R=でたらめの 数。だいたい 半径 .5 の 中に つくる
const PILE = {
  // 大きな 薄皮が ペロンと はりついて いる
  sheet: R => [...many(R, 3, .30, i => ({ rx: .46 - i * .08, ry: .40 - i * .05, big: 1, curl: .5 + R() * .7, h: .02 + i * .035, wr: .10 })), ...many(R, 9, .55, () => chip(R, .07, .16))],
  // かさぶたみたいに 何まいも かさなる
  scab: R => [...many(R, 7, .10, i => ({ rx: .40 - i * .035, ry: .34 - i * .03, h: .02 + i * .042, curl: .25 + R() * .4, wr: .09, big: i < 1 })), ...many(R, 14, .5, () => chip(R, .06, .15))],
  // うろこの ように ずれて かさなる
  scale: R => [...Array.from({ length: 18 }, (_, i) => ({ ...chip(R, .15, .21), x: (i % 3 - 1) * .24 + (R() - .5) * .1, y: ((i / 3 | 0) - 2.5) * .19 + (R() - .5) * .08, h: .05, cy: -.09, curl: .5 + R() * .5, rot: (R() - .5) * .6 })), ...many(R, 7, .6, () => chip(R, .05, .1))],
  // くるくる まるまった 皮
  roll: R => [...many(R, 4, .30, i => ({ rx: .40 - i * .05, ry: .24 + R() * .08, big: 1, curl: 2.6 + R() * 1.6, h: .02, wr: .04 })), ...many(R, 10, .55, () => chip(R, .06, .14))],
  // ふわふわ ボソボソの 山（ささくれた 皮が 立って いる）
  fluff: R => [...many(R, 4, .2, i => ({ rx: .36, ry: .30, big: i < 2, h: .03 + i * .05, curl: .9 + R(), wr: .16 })), ...many(R, 30, .42, () => { const c = chip(R, .10, .22), q = R(); return { ...c, h: .04 + .24 * q, curl: 1 + R() * 1.6, pull: 1 - q * .6 }; })],
  // 粉と 小さい かけらの 山
  dust: R => many(R, 34, .42, i => { const c = chip(R, .06, .15), q = R(); return { ...c, h: .02 + .22 * q * q, pull: 1 - q * .7 }; }),
  // カチカチの かたまり。まわりが ひびわれて めくれて いる
  rock: R => [{ ...one(R), x: 0, y: 0, rx: .33, ry: .38, dome: .30, h: 0, curl: 0, wr: .16 }, { ...one(R), x: .14, y: .22, rx: .2, ry: .2, dome: .2, h: 0, curl: 0, wr: .12 }, ...many(R, 14, .36, () => ({ ...chip(R, .11, .20), h: .10 + R() * .16 })), ...many(R, 9, .6, () => chip(R, .05, .12))],
  // 壁に そって ひろがる、はば広の 皮
  wide: R => [...Array.from({ length: 6 }, (_, i) => ({ ...one(R), x: (i - 2.5) * .27, y: (R() - .5) * .3, rx: .26 + R() * .08, ry: .30 + R() * .1, big: 1, h: .02 + (i % 2) * .03, curl: .5 + R() * .6, wr: .10 })), ...many(R, 14, .7, () => chip(R, .06, .15))]
};
// 穴を ふさぐ 超大物。ふち（a=向き、n=いくつに 分けるか）と、真ん中の かたまり。r=穴の 半径
function rimPile(R, a, n, r) {
  const L = [], w = TAU / n, at = (d, t, o) => L.push({ ...one(R), x: Math.cos(a + t) * d * r, y: Math.sin(a + t) * d * r, ...o });
  for (let i = 0; i < 5; i++) at(.80 - (i > 2 ? .16 : 0), (i % 3 - 1) * w * .30, { rx: r * w * .27, ry: r * .30, rot: a + Math.PI / 2, big: 1, dome: r * (.12 + R() * .10), h: .01 + i * .012, curl: 0, wr: r * .10 });
  for (let i = 0; i < 24; i++) { const c = chip(R, .09 * r, .21 * r); at(.52 + R() * .46, (R() - .5) * w * 1.05, { ...c, h: r * (.06 + R() * .20) }); }
  return L;
}
function corePile(R, r) {
  const L = [{ ...one(R), x: 0, y: 0, rx: r * .72, ry: r * .70, big: 1, dome: r * .24, h: 0, curl: 0, wr: r * .16 }];
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + R(), d = r * (.18 + R() * .22); L.push({ ...one(R), x: Math.cos(a) * d, y: Math.sin(a) * d, rx: r * (.24 + R() * .1), ry: r * (.22 + R() * .1), dome: r * (.12 + R() * .1), h: r * .16, curl: 0, wr: r * .14 }); }
  return [...L, ...many(R, 40, .66 * r, () => ({ ...chip(R, .09 * r, .22 * r), h: r * (.14 + R() * .24) }))];
}
const one = R => ({ rot: R() * TAU, seed: R() * 7, tint: R(), cx: 0, cy: 0, wr: .05, curl: .5, h: .02, dome: 0 });
const chip = (R, a, b) => { const r = a + (b - a) * R(); return { rx: r, ry: r * (.6 + R() * .6), curl: .3 + R() * 1.4, h: .015 + R() * .05, cx: (R() - .5) * r * 1.7, cy: (R() - .5) * r * 1.7, wr: .07 }; };
function many(R, n, spread, f) { return Array.from({ length: n }, (_, i) => { const a = R() * TAU, d = Math.sqrt(R()) * spread, p = f(i), k = p.pull || 1; return { ...one(R), x: Math.cos(a) * d * k, y: Math.sin(a) * d * k, ...p }; }); }

// 壁 いちめんに ちらばる 小さい 白い 皮
function speckMesh(c, R) {
  const n = 420, S = 7, d = new Float32Array(n * (S + 1) * SZ), ix = []; let k = 0;
  for (let i = 0; i < n; i++) { const z = -1.8 + R() * (c.len + 2.6), a = R() * TAU, r = .014 + R() ** 3 * .06, b = k, sd = R() * 9, tx = (R() - .5) * r * 1.6, ty = (R() - .5) * r * 1.6, w = wall(c, z, a), N = [-Math.cos(a), -Math.sin(a), 0], nn = unit(add(N, [N[1] * tx / r, -N[0] * tx / r, -ty / r], .5)), tint = 2 * (5 + (R() * 3 | 0));
    for (let j = 0; j <= S; j++) { const q = j / S * TAU, e = j === S ? 0 : r * (.7 + .5 * R()), x = Math.cos(q) * e, y = Math.sin(q) * e * .8, h = .006 + Math.abs(tx) * .3 + (x * tx + y * ty) / r * .5, p = wallAt(c, z + y, a + x / w); put(d, k++, add(p, N, h), nn, sd + x * 1.6, sd * 2 + y * 1.6, tint + (j === S ? 0 : .55)); if (j < S) ix.push(b + S, b + j, b + (j + 1) % S); } }
  return new Mesh(d, ix);
}

// ---------- ピンセット ----------
const TU = 30, TV = 14, toolIdx = gridIdx(TU, TV, (TU + 1) * (TV + 1), gridIdx(TU, TV)); let tool;
function toolShape(hand, tip, gap, up) {
  tool ||= new Mesh(new Float32Array(2 * (TU + 1) * (TV + 1) * SZ), toolIdx);
  const ax = unit(sub(tip, hand)), h = unit(cross(ax, up)), v = cross(h, ax), e = unit(add([h[0] * .8, h[1] * .8, h[2] * .8], v, .6)), w = cross(ax, e); let k = 0;
  const L = len(sub(tip, hand)) + .05;
  for (const sd of [-1, 1]) for (let i = 0; i <= TU; i++) {
    const t = i / TU, o = sd * (mix(.10, gap, t ** 1.15) + .035 * Math.sin(Math.PI * t)), c = add(add(hand, ax, L * t), e, o), W = mix(.066, .013, t ** .8) * (i === TU ? .5 : 1), H = mix(.022, .010, t);
    for (let j = 0; j <= TV; j++) { const a = j / TV * TAU, x = Math.cos(a), y = Math.sin(a), sx = Math.sign(x) * Math.abs(x) ** .55, sy = Math.sign(y) * Math.abs(y) ** .75; put(tool.d, k++, add(add(c, w, sx * W), e, sy * H), unit(add([w[0] * x * .55, w[1] * x * .55, w[2] * x * .55], e, y)), t, j / TV, 0); }
  } tool.up();
}
