// Real glass and wine. For every pixel, one ray is followed through the glass, the air and the wine inside it: it bends at each surface,
// loses colour with every centimetre, and picks up what stands behind. The same shapes are traced from the sun's side for shadows and the red glow on the table.
import * as THREE from 'three';
import { renderer, scene, key, V, clamp } from './set.js';
const HF = THREE.DataUtils.toHalfFloat, W = 160, SIG = { green: [2.0, 1.3, 4.2], clear: [.012, .006, .01] }, WINE = [.46, 3.3, 2.4];
export const vessels = [], glassScene = new THREE.Scene();
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i].y > y !== P[j].y > y && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; };
const far = (P, x, y) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), X = x - a.x - dx * t, Y = y - a.y - dy * t; m = Math.min(m, X * X + Y * Y); } return Math.sqrt(m); };
const VERT = 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const FRAG = `precision highp float; varying vec3 vW;
uniform sampler2D uSdf,uBg,uDep; uniform vec4 uBox; uniform mat4 uInv,uFwd,uVP; uniform vec3 uCam,uUp,uSig,uFwdZ; uniform float uLv,uNear,uFar,uObj,uTag; uniform vec2 uRes;
const vec3 GLOW=vec3(.022,.0012,.003); const vec3 WINE=vec3(${WINE.join(',')});
vec2 sd(vec3 p){ vec2 q=vec2(length(p.xz),p.y), c=clamp(q,uBox.xy,uBox.zw); return textureLod(uSdf,(c-uBox.xy)/(uBox.zw-uBox.xy),0.).rg+length(q-c); }
int med(vec3 p,vec2 s){ if(s.x>0.) return 0; if(s.y>0.) return 1; return dot(p,uUp)<uLv?2:0; }
float ior(int m){ return m==0?1.:m==1?1.5:1.345; }
vec3 grad(vec3 p,bool outer){ vec2 e=vec2(.075,0.); float r=max(length(p.xz),1e-4); vec3 a=vec3(p.xz/r,p.y); 
 vec2 A=sd(vec3(a.x*(r+e.x),p.y,a.y*(r+e.x))), B=sd(vec3(a.x*abs(r-e.x),p.y,a.y*abs(r-e.x))), C=sd(p+vec3(0.,e.x,0.)), D=sd(p-vec3(0.,e.x,0.)); vec2 g=outer?vec2(A.x-B.x,C.x-D.x):vec2(A.y-B.y,C.y-D.y); return normalize(vec3(a.x*g.x,g.y,a.y*g.x)+1e-6); }
float box(vec2 p,vec2 b,float s){ vec2 d=abs(p)-b; return (1.-smoothstep(-s,s,d.x))*(1.-smoothstep(-s,s,d.y)); }
// The room behind the camera: a tall window on the left, a soft lamp on the right, a dim ceiling.
vec3 room(vec3 d){ vec3 c=mix(vec3(.10,.075,.055),vec3(.34,.29,.24),smoothstep(-.2,.9,d.y)); vec3 k=normalize(vec3(-.80,.42,.42)), u=normalize(cross(vec3(0.,1.,0.),k)), v=cross(k,u); float f=dot(d,k);
 if(f>0.){ vec2 q=vec2(dot(d,u),dot(d,v))/f; float w=box(q,vec2(.42,.78),.018)*(1.-.92*box(q,vec2(.022,.9),.012))*(1.-.92*box(q-vec2(0.,.2),vec2(.6,.022),.012)); c+=vec3(1.,.95,.88)*w*(6.+3.*q.y); }
 vec3 k2=normalize(vec3(.92,.22,.30)), u2=normalize(cross(vec3(0.,1.,0.),k2)), v2=cross(k2,u2); f=dot(d,k2); if(f>0.){ vec2 q=vec2(dot(d,u2),dot(d,v2))/f; c+=vec3(1.,.78,.54)*box(q,vec2(.10,.85),.03)*2.6; } return c; }
vec3 seen(vec3 P,vec3 alt){ vec4 q=uVP*vec4(P,1.); vec2 u=q.xy/q.w*.5+.5; vec2 e=smoothstep(vec2(0.),vec2(.06),u)*smoothstep(vec2(0.),vec2(.06),1.-u); if(q.w<=0.) return alt; return mix(alt,min(textureLod(uBg,clamp(u,.002,.998),0.).rgb,vec3(9.)),e.x*e.y); }
vec3 world(vec3 o,vec3 d){ float t=1e9; vec3 alt=vec3(0.); if(d.y<-1e-3){ float a=max(0.,(.0-o.y)/d.y); { vec3 P=o+d*a; if(P.z>-94.&&P.z<69.&&abs(P.x)<170.) { alt=vec3(.56,.52,.47); return seen(P,alt); } } }
 if(d.z<-1e-3){ float a=(-94.-o.z)/d.z; vec3 P=o+d*a; if(P.y>0.&&P.y<205.&&abs(P.x)<205.) return seen(P,mix(vec3(.17,.09,.035),vec3(.30,.17,.07),smoothstep(0.,60.,P.y))); } return room(d); }
void main(){
 vec2 px=gl_FragCoord.xy/uRes; float dz=textureLod(uDep,px,0.).r, zS=uNear*uFar/(uFar-dz*(uFar-uNear)), zP=dot(vW-uCam,uFwdZ); if(zS<zP+.03) discard;
 vec3 rw=normalize(vW-uCam), d=mat3(uInv)*rw, p=(uInv*vec4(vW,1.)).xyz-d*.12, T=vec3(1.), L=vec3(0.); int m=0; int nr=0; bool done=false; float hitS=1.; vec2 s=sd(p); m=med(p,s);
 for(int i=0;i<${'STEPS'};i++){
  float h=max(min(abs(s.x),abs(s.y))*.96,.03); if(s.y<0.&&s.x<0.){ float k=dot(d,uUp); if(abs(k)>1e-4){ float a=(uLv-dot(p,uUp))/k; if(a>0.) h=min(h,a+.003); } if(uObj>.5) h=min(h,.22); }
  vec3 q=p+d*h; vec2 sq=sd(q); int n=med(q,sq);
  if(n!=m){ float a=0.,b=h; for(int j=0;j<6;j++){ float c=(a+b)*.5; vec2 sc=sd(p+d*c); if(med(p+d*c,sc)==m) a=c; else b=c; } 
   if(m==1) T*=exp(-uSig*b); else if(m==2){ L+=T*(1.-exp(-WINE*b))*GLOW; T*=exp(-WINE*b); } vec3 at=p+d*b; vec2 sa=sd(at); bool outer=m!=2&&n!=2&&(m==0||n==0)&&abs(sa.x)<abs(sa.y); vec3 N=(m!=1&&n!=1)?uUp:grad(at,outer); if(dot(N,d)>0.) N=-N;
   float n1=ior(m),n2=ior(n),e=n1/n2,ci=-dot(N,d),k=1.-e*e*(1.-ci*ci); 
   if(k<0.){ d=reflect(d,N); p+=(at-p)*.98; p+=N*.012; s=sd(p); int mm=med(p,s); if(mm!=m){ m=mm; } }
   else { float ct=sqrt(k), rs=(n1*ci-n2*ct)/(n1*ci+n2*ct), rp=(n1*ct-n2*ci)/(n1*ct+n2*ci), F=.5*(rs*rs+rp*rp); if(m==0&&nr<4){ vec3 rd=mat3(uFwd)*reflect(d,N); L+=T*F*world((uFwd*vec4(at,1.)).xyz,rd); nr++; }
    T*=1.-F; d=normalize(e*d+(e*ci-ct)*N); p=at+d*.004; s=sd(p); int mm=med(p,s); m=mm==m?n:mm;
    if(uTag>.5&&n==0&&outer&&p.y>6.8&&p.y<14.4&&p.z>0.&&abs(atan(p.x,p.z))<1.175){ L+=T*vec3(.20,.17,.12); T=vec3(0.); break; } }
  } else { if(m==1) T*=exp(-uSig*h); else if(m==2){ L+=T*(1.-exp(-WINE*h))*GLOW; T*=exp(-WINE*h); } p=q; s=sq;
   if(s.y<0.&&m!=1&&uObj>.5){ vec3 Pw=(uFwd*vec4(p,1.)).xyz; vec4 c=uVP*vec4(Pw,1.); vec2 u=c.xy/c.w*.5+.5; float z=textureLod(uDep,u,0.).r; float zo=uNear*uFar/(uFar-z*(uFar-uNear)), df=c.w-zo; if(df>-.02&&df<.62){ L+=T*textureLod(uBg,u,0.).rgb; T=vec3(0.); break; } } }
  if(max(T.r,max(T.g,T.b))<.004) break; if(s.x>.0&&(s.x>2.5||p.y>uBox.w+.3||p.y<-.1)) { vec2 q2=vec2(dot(p.xz,d.xz),p.y); if(q2.x>0.||p.y>uBox.w&&d.y>0.||p.y<0.) break; }
 }
 L+=T*world((uFwd*vec4(p,1.)).xyz,normalize(mat3(uFwd)*d)); gl_FragColor=vec4(min(L,vec3(9.)),1.); }`;

export class Glass { // outer and inner: [x, y] outlines from the axis at the bottom to the lip
  constructor(outer, inner, group, { tint = 'clear', tag = false } = {}) {
    const top = Math.max(outer.at(-1).y, inner.at(-1).y), R = Math.max(...outer.map(p => p.x)) + .35, y0 = -.3, y1 = top + .5, H = Math.min(680, Math.round(W * (y1 - y0) / R)); this.R = R; this.y0 = y0; this.y1 = y1; this.H = H; this.group = group;
    const Po = [...outer, new THREE.Vector2(0, top)], Pi = [...inner, new THREE.Vector2(inner.at(-1).x, y1 + 3), new THREE.Vector2(0, y1 + 3)], So = new Float32Array(W * H), Si = new Float32Array(W * H), tex = new Uint16Array(W * H * 2);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * R, y = y0 + (j + .5) / H * (y1 - y0), k = j * W + i, a = far(Po, x, y), b = far(Pi.slice(0, -1), x, y); So[k] = inside(Po, x, y) ? -a : a; Si[k] = inside(Pi, x, y) ? -b : b; tex[k * 2] = HF(So[k]); tex[k * 2 + 1] = HF(Si[k]); }
    this.So = So; this.Si = Si; const t = new THREE.DataTexture(tex, W, H, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.sig = SIG[tint]; this.level = -99; this.full = false;
    const u = this.u = { uSdf: { value: t }, uBox: { value: new THREE.Vector4(0, y0, R, y1) }, uBg: { value: null }, uDep: { value: null }, uInv: { value: new THREE.Matrix4() }, uFwd: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uCam: { value: V(0, 0, 0) }, uFwdZ: { value: V(0, 0, 0) }, uUp: { value: V(0, 1, 0) }, uSig: { value: new THREE.Vector3(...this.sig) }, uLv: { value: -99 }, uNear: { value: 5 }, uFar: { value: 700 }, uObj: { value: 0 }, uTag: { value: tag ? 1 : 0 }, uRes: { value: new THREE.Vector2() } };
    const hull = outer.filter((p, i) => i % 5 === 0 || i > outer.length - 8).map(p => new THREE.Vector2(p.x ? p.x + .03 : 0, p.y)); this.mesh = new THREE.Mesh(new THREE.LatheGeometry([...hull, new THREE.Vector2(0, top + .02)], 128), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG.replace('STEPS', '110'), toneMapped: false })); this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.mesh.frustumCulled = false; glassScene.add(this.mesh); vessels.push(this); this.stamp = ''; this.delta = null;
  }
  sync() { this.group.updateMatrixWorld(true); const m = this.group.matrixWorld, u = this.u; u.uFwd.value.copy(m); u.uInv.value.copy(m).invert(); this.mesh.matrix.copy(m); this.mesh.matrixWorld.copy(m); const e = m.elements; u.uUp.value.set(e[1], e[5], e[9]); u.uLv.value = this.level - e[13]; }
  // the same walk in plain code, for the sun
  at(x, y) { const X = clamp(x / this.R * W - .5, 0, W - 1.001), Y = clamp((y - this.y0) / (this.y1 - this.y0) * this.H - .5, 0, this.H - 1.001), i = X | 0, j = Y | 0, u = X - i, v = Y - j, k = j * W + i, S = this.So, I = this.Si, f = A => (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + W] * (1 - u) + A[k + W + 1] * u) * v, ex = Math.max(0, x - this.R) + Math.max(0, y - this.y1, this.y0 - y); this.o = f(S) + ex; this.n = f(I) + ex; }
}
// ---------- sunlight through the vessels, as a picture of the table ----------
export const CX = -30, CZ = -40, CW = 88, CH = 72, NX = 352, NZ = 288; const sum = new Float32Array(NX * NZ * 3), light = new Uint16Array(NX * NZ * 4), soft = new Float32Array(NX * NZ * 3); for (let i = 0; i < light.length; i++) light[i] = HF(1);
export const sunTex = new THREE.DataTexture(light, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); sunTex.minFilter = sunTex.magFilter = THREE.LinearFilter; sunTex.needsUpdate = true;
function trace(g) { // where the light that hits this vessel lands, minus where it would have landed
  const D = g.delta ||= new Float32Array(NX * NZ * 3); D.fill(0); g.sync(); const inv = g.u.uInv.value, fw = g.u.uFwd.value, up = g.u.uUp.value, lv = g.u.uLv.value, sd = key.position.clone().normalize().negate(), dl = sd.clone().transformDirection(inv), c = V(0, (g.y0 + g.y1) / 2, 0), hh = (g.y1 - g.y0) / 2; const u = V(0, 1, 0).cross(dl).normalize(), v = dl.clone().cross(u), eu = g.R, ev = hh * Math.abs(v.y) + g.R * Math.hypot(v.x, v.z), nu = 84, nv = Math.min(190, Math.round(nu * ev / eu)), area = 4 * eu * ev / (nu * nv), w = area / Math.abs(sd.y) / (CW / NX * CH / NZ), p = V(0, 0, 0), d = V(0, 0, 0), q = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), IOR = [1, 1.5, 1.345];
  const med = P => { g.at(Math.hypot(P.x, P.z), P.y); return g.o > 0 ? 0 : g.n > 0 ? 1 : P.x * up.x + P.y * up.y + P.z * up.z < lv ? 2 : 0; };
  const put = (P, r, gg, bb) => { const X = (P.x - CX) / CW * NX - .5, Z = (P.z - CZ) / CH * NZ - .5, i = Math.floor(X), j = Math.floor(Z); if (i < 1 || j < 1 || i > NX - 3 || j > NZ - 3) return; const fx = X - i, fz = Z - j; for (const [k, t] of [[j * NX + i, (1 - fx) * (1 - fz)], [j * NX + i + 1, fx * (1 - fz)], [(j + 1) * NX + i, (1 - fx) * fz], [(j + 1) * NX + i + 1, fx * fz]]) { D[k * 3] += r * t; D[k * 3 + 1] += gg * t; D[k * 3 + 2] += bb * t; } };
  for (let iu = 0; iu < nu; iu++) for (let iv = 0; iv < nv; iv++) {
    p.copy(c).addScaledVector(u, ((iu + .5) / nu * 2 - 1) * eu).addScaledVector(v, ((iv + .5) / nv * 2 - 1) * ev).addScaledVector(dl, -(hh + g.R) * 1.4); a.copy(p).applyMatrix4(fw); d.copy(dl); let m = 0, T = [1, 1, 1], touched = false, len = 0;
    for (let i = 0; i < 90; i++) { let n0 = med(p), h = Math.max(.05, Math.min(Math.abs(g.o), Math.abs(g.n)) * .96); if (g.o < 0 && g.n < 0) { const k = d.dot(up); if (Math.abs(k) > 1e-4) { const t = (lv - p.dot(up)) / k; if (t > 0) h = Math.min(h, t + .004); } } q.copy(p).addScaledVector(d, h); const n = med(q); len += h;
      const s = m === 1 ? g.sig : m === 2 ? WINE : null; if (s) for (let k = 0; k < 3; k++) T[k] *= Math.exp(-s[k] * h);
      if (n !== m) { touched = true; const N = b; if (m !== 1 && n !== 1) N.copy(up); else { const r = Math.max(1e-4, Math.hypot(q.x, q.z)), e = .06; g.at(r, q.y); const O = m !== 2 && n !== 2 && Math.abs(g.o) < Math.abs(g.n), f = () => O ? g.o : g.n; g.at(r + e, q.y); let x = f(); g.at(Math.abs(r - e), q.y); x -= f(); g.at(r, q.y + e); let y = f(); g.at(r, q.y - e); y -= f(); N.set(q.x / r * x, y, q.z / r * x).normalize(); } if (N.dot(d) > 0) N.negate();
        const e = IOR[m] / IOR[n], ci = -N.dot(d), k = 1 - e * e * (1 - ci * ci); if (k < 0) { d.addScaledVector(N, 2 * ci).normalize(); p.addScaledVector(d, .02); continue; } d.multiplyScalar(e).addScaledVector(N, e * ci - Math.sqrt(k)).normalize(); const fr = .04 + .96 * Math.pow(1 - ci, 5); T = T.map(x => x * (1 - fr * (m === 0 ? 1 : .5))); m = n; }
      p.copy(q); if (len > (hh + g.R) * 4 || T[0] < .01) break; if (m === 0 && g.o > 3 && touched) break; }
    if (!touched) continue; const t0 = -a.y / sd.y; q.copy(a).addScaledVector(sd, t0); put(q, -w, -w, -w); if (T[0] < .01) continue; p.applyMatrix4(fw); d.transformDirection(fw); if (d.y > -.05) continue; q.copy(p).addScaledVector(d, Math.max(0, -p.y / d.y)); put(q, T[0] * w, T[1] * w, T[2] * w);
  }
}
let turn = 0, tick = 0;
export function sunlight(force) { // redo only what has moved. One vessel at a time while things are moving
  let dirty = false; tick++; if (!force && tick % 3) return false; for (let k = 0; k < vessels.length; k++) { const g = vessels[(turn + k) % vessels.length]; g.group.updateMatrixWorld(true); const s = [...g.group.matrixWorld.elements, Math.max(g.level, -1)].map(x => x.toFixed(1)).join(); if (s === g.stamp) continue; g.stamp = s; trace(g); dirty = true; if (!force) { turn = (turn + k + 1) % vessels.length; break; } } if (!dirty) return false;
  sum.fill(1); for (const g of vessels) if (g.delta) for (let i = 0; i < sum.length; i++) sum[i] += g.delta[i];
  for (let pass = 0; pass < 2; pass++) { const K = [.09, .24, .34, .24, .09]; for (const [A, B, st] of [[sum, soft, 3], [soft, sum, NX * 3]]) for (let i = 0; i < A.length; i++) { let x = 0; for (let k = -2; k <= 2; k++) { const j = i + k * st; x += K[k + 2] * (j >= 0 && j < A.length ? A[j] : 1); } B[i] = x; } }
  for (let i = 0; i < NX * NZ; i++) for (let k = 0; k < 3; k++) light[i * 4 + k] = HF(clamp(sum[i * 3 + k], 0, 5)); sunTex.needsUpdate = true; return true;
}
export function sunlit(m) { // a surface that receives that light
  m.onBeforeCompile = s => { s.uniforms.uSun = { value: sunTex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uSun;').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); { vec2 q=(vAt.xz-vec2(${CX}.,${CZ}.))/vec2(${CW}.,${CH}.); vec2 e=smoothstep(vec2(0.),vec2(.03),q)*smoothstep(vec2(0.),vec2(.03),1.-q); directLight.color*=mix(vec3(1.),textureLod(uSun,q,0.).rgb,e.x*e.y); }`)); }; m.customProgramCacheKey = () => 'cork-sunlit'; return m;
}
// ---------- the vessels are drawn after everything else, back to front, each one seeing what is behind it ----------
const VP = new THREE.Matrix4(), tmp = V(0, 0, 0);
export function drawGlass(camera, first, depth, swap, copy) {
  camera.updateMatrixWorld(); VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const list = vessels.filter(g => g.group.visible).map(g => { g.sync(); return [g, tmp.set(0, (g.y0 + g.y1) / 2, 0).applyMatrix4(g.group.matrixWorld).distanceTo(camera.position)]; }).sort((a, b) => b[1] - a[1]); let src = first, k = 0; const ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  for (const [g] of list) { const to = swap[k++ % 2], u = g.u; copy(src, to); u.uBg.value = src.texture; u.uDep.value = depth; u.uVP.value.copy(VP); u.uCam.value.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(u.uFwdZ.value); u.uNear.value = camera.near; u.uFar.value = camera.far; u.uRes.value.set(to.width, to.height); g.mesh.visible = true; renderer.autoClear = false; renderer.setRenderTarget(to); renderer.clearDepth(); renderer.render(glassScene, camera); g.mesh.visible = false; renderer.autoClear = ac; src = to; }
  renderer.shadowMap.autoUpdate = sh; return src;
}
