// The water: a small wave simulation, and a shader that bends what is under it, clouds it, and mirrors the window above it.
import * as THREE from 'three';
import { V, clamp, scene, pool, under, mirror, cube, pic, rnd } from './set.js';
export const A = 24, B = 18, FLOOR = -18, DRAIN = { x: 0, z: -2, r: 5.6 };
const NX = 128, NZ = 96, SX = 51, SZ = 39, N = NX * NZ, h = new Float32Array(N), v = new Float32Array(N), ok = new Uint8Array(N), out = new Uint16Array(N * 4), half = THREE.DataUtils.toHalfFloat, soft = new Float32Array(N);
const inside = (x, z, d = 0) => { const R = 6, qx = Math.abs(x) - (A - d - R), qz = Math.abs(z) - (B - d - R); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - R; };
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) ok[j * NX + i] = inside((i / (NX - 1) - .5) * SX, (j / (NZ - 1) - .5) * SZ) < 0 ? 1 : 0;
export const waves = new THREE.DataTexture(out, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); waves.minFilter = waves.magFilter = THREE.LinearFilter;
let alive = true;
export function poke(x, z, r, a) { const ci = (x / SX + .5) * (NX - 1), cj = (z / SZ + .5) * (NZ - 1), ri = r / SX * NX; for (let j = Math.max(1, Math.floor(cj - ri * 2.2)); j < Math.min(NZ - 1, cj + ri * 2.2); j++) for (let i = Math.max(1, Math.floor(ci - ri * 2.2)); i < Math.min(NX - 1, ci + ri * 2.2); i++) { const d = ((i - ci) ** 2 + (j - cj) ** 2) / (ri * ri); v[j * NX + i] += a * (1 - d) * Math.exp(-d); } alive = true; }
export const heightAt = (x, z) => { const i = clamp(Math.round((x / SX + .5) * (NX - 1)), 0, NX - 1), j = clamp(Math.round((z / SZ + .5) * (NZ - 1)), 0, NZ - 1); return h[j * NX + i]; };
export function calm() { h.fill(0); v.fill(0); alive = true; ripple(0); }
let left = 0;
export function ripple(dt) { // returns true while the surface is still moving
  if (!alive) return false; left = Math.min(left + dt, 1 / 24); let top = left >= 1 / 120 ? 0 : 1;
  while (left >= 1 / 120) { left -= 1 / 120; const k = .2, damp = .9905;
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const c = j * NX + i; if (!ok[c]) continue; const y = h[c], l = ok[c - 1] ? h[c - 1] : y, r = ok[c + 1] ? h[c + 1] : y, u = ok[c - NX] ? h[c - NX] : y, d = ok[c + NX] ? h[c + NX] : y; const L = l + r + u + d - 4 * y; v[c] = (v[c] + L * k) * damp; soft[c] = L; }
    for (let c = 0; c < N; c++) if (ok[c]) h[c] += soft[c] * .035;
    let sum = 0, n = 0; for (let c = 0; c < N; c++) if (ok[c]) { h[c] = clamp((h[c] + v[c]) * .9995, -2.2, 2.2); sum += h[c]; n++; } sum /= n; for (let c = 0; c < N; c++) if (ok[c]) { h[c] -= sum * .2; const e = Math.abs(h[c]); if (e > top) top = e; } }
  if (top < .003) { h.fill(0); v.fill(0); alive = false; }
  const gx = NX / SX / 2, gz = NZ / SZ / 2; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const c = j * NX + i, y = h[c], l = i && ok[c - 1] ? h[c - 1] : y, r = i < NX - 1 && ok[c + 1] ? h[c + 1] : y, u = j && ok[c - NX] ? h[c - NX] : y, d = j < NZ - 1 && ok[c + NX] ? h[c + NX] : y, o = c * 4; out[o] = half(y); out[o + 1] = half((r - l) * gx); out[o + 2] = half((d - u) * gz); out[o + 3] = half(l + r + u + d - 4 * y); }
  waves.needsUpdate = true; return true;
}
// soap bubbles seen from above: packed rings, big ones among small ones. r = how solid, g = bright rims
const foamPic = pic(1024, 1024, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9000; i++) { const x = rnd() * w, y = rnd() * w, r = 2.2 + rnd() ** 7 * 24; for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { const X = x + dx, Y = y + dy; if (X < -30 || Y < -30 || X > w + 30 || Y > w + 30) continue; const q = g.createRadialGradient(X - r * .2, Y - r * .2, r * .1, X, Y, r); q.addColorStop(0, `rgb(${150 + rnd() * 40 | 0},70,0)`); q.addColorStop(.7, 'rgb(170,95,0)'); q.addColorStop(.9, 'rgb(245,235,0)'); q.addColorStop(1, 'rgb(190,90,0)'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.fillStyle = 'rgb(255,255,0)'; g.beginPath(); g.arc(X - r * .35, Y - r * .4, Math.max(.5, r * .13), 0, 7); g.fill(); } } }, false);
const cloudPic = pic(512, 512, (g, w) => { const im = g.createImageData(w, w), oct = [4, 8, 16, 32, 64].map(n => { const a = Array.from({ length: n * n }, rnd); return (u, s) => { const X = u * n, Y = s * n, i = Math.floor(X), j = Math.floor(Y), f = (X - i) ** 2 * (3 - 2 * (X - i)), e = (Y - j) ** 2 * (3 - 2 * (Y - j)), q = (p, r) => a[(r % n) * n + p % n]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - e) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * e; }; }); for (let y = 0, k = 0; y < w; y++) for (let x = 0; x < w; x++, k += 4) { let s = 0, t = 0; oct.forEach((f, o) => { s += f(x / w, y / w) / 2 ** (o + 1); t += f(y / w, (x + 200) % w / w) / 2 ** (o + 1); }); im.data[k] = s * 262; im.data[k + 1] = t * 262; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); }, false);
export const clouds = cloudPic;
export const U = { waves: { value: waves }, under: { value: under.texture }, depth: { value: under.depthTexture }, mirror: { value: mirror.texture }, cube: { value: cube }, foamT: { value: foamPic }, cloudT: { value: cloudPic }, mm: { value: pool.mirrorMat }, inv: { value: pool.inv }, pv: { value: pool.pv }, murk: { value: 1 }, foam: { value: 1 }, vortex: { value: new THREE.Vector4(DRAIN.x, DRAIN.z, 0, 1.6) }, time: { value: 0 }, body: { value: new THREE.Vector4(0, 0, 0, 0) }, level: { value: -6 }, drift: { value: new THREE.Vector2() } };
const COMMON = `uniform sampler2D waves; uniform vec4 vortex; uniform float time;
vec3 surf(vec2 p){ vec3 s=texture2D(waves,p/vec2(${SX}.,${SZ}.)+.5).xyz; if(vortex.z>.001){ vec2 d=p-vortex.xy; float r=length(d)+1e-4,q=r/vortex.w,b=1.+q*q; s.x-=vortex.z/b; s.yz+=(d/r)*vortex.z*2.*q/(vortex.w*b*b);
 float a=atan(d.y,d.x)*3.+r*1.1+time*9.,w=min(vortex.z,1.4)*.1*exp(-r*.13)*smoothstep(.6,2.,r); s.yz+=(d/r)*cos(a)*w*1.6+vec2(-d.y,d.x)/r*cos(a)*w*.7; } return s; }`;
const mat = new THREE.ShaderMaterial({ uniforms: U, clipping: false, vertexShader: `${COMMON} varying vec3 vW; void main(){ vec3 s=surf(position.xz); vec4 w=modelMatrix*vec4(position.x,position.y+s.x,position.z,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `${COMMON} varying vec3 vW; uniform sampler2D under,depth,mirror,foamT,cloudT; uniform samplerCube cube; uniform mat4 mm,inv,pv; uniform float murk,foam,level; uniform vec4 body; uniform vec2 drift;
float box(vec2 p){ vec2 q=abs(p)-vec2(${A - 6}.,${B - 6}.); return length(max(q,0.))+min(max(q.x,q.y),0.)-6.; }
vec3 seen(vec2 uv){ float d=texture2D(depth,uv).r; vec4 p=inv*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }
vec2 scr(vec3 p){ vec4 c=pv*vec4(p,1.); return c.xy/c.w*.5+.5; }
void main(){ vec2 p=vW.xz; float e=box(p); if(e>.6) discard; vec3 s=surf(p); vec2 g=s.yz;
 // water climbs a little where it touches steel, rubber or wood
 float men=exp(e*4.); vec2 dn=vec2(box(p+vec2(.05,0.))-e,box(p+vec2(0.,.05))-e)/.05; g+=dn*men*.75; if(body.z>0.){ vec2 d=p-body.xy; float r=length(d); g-=d/max(r,.01)*exp(-(r-body.z)*3.5)*smoothstep(body.z-.5,body.z,r)*.4; }
 vec3 n=normalize(vec3(-g.x,1.,-g.y)),v=normalize(cameraPosition-vW),t=refract(-v,n,.75);
 // the room below is already drawn lifted by the water (see lift() in set.js), so only the ripples still move it about
 vec2 q=clamp(scr(vW),.002,.998); vec3 P=seen(q),push=t-refract(-v,vec3(0.,1.,0.),.75); float len=clamp(length(P-vW),0.,34.); push*=len; push*=min(1.,2.2/max(length(push),.01)); q=clamp(scr(P+push),.002,.998); len=clamp(length(seen(q)-vW),0.,34.);
 vec3 deep=texture2D(under,q).rgb; vec2 c1=texture2D(cloudT,p*.013+drift).rg, c2=texture2D(cloudT,p*.031-drift*1.7+c1*.12).rg; float cl=murk*(.62+.85*c1.r*c2.g*1.9);
 vec3 T=exp(-len*(vec3(.006,.003,.004)+cl*vec3(.092,.101,.130)));
 float lit=.62+.3*smoothstep(-${B}.,${B}.,p.y)-.22*exp(e*.35); vec3 soup=vec3(.30,.285,.215)*lit*(.8+.4*c2.r);
 vec3 col=deep*T+soup*(1.-T)*min(murk*1.6,1.);
 // what the surface mirrors
 vec4 m=mm*vec4(vW+vec3(n.x,0.,n.z)*7.,1.); vec2 mu=m.xy/m.w; vec4 mir=texture2D(mirror,clamp(mu,.002,.998)); vec3 R=reflect(-v,n); R.y=abs(R.y); vec3 far=textureLod(cube,vec3(R.x,R.y,R.z),1.).rgb; vec3 ref=mix(far,mir.rgb,mir.a); ref*=1.+3.*smoothstep(1.4,3.4,ref.g); ref=min(ref,vec3(14.));
 float F=.02+.98*pow(1.-max(dot(n,v),0.),5.);
 // a thin skin of grease dulls the mirror in patches, with small round oil spots
 vec2 op=p*.42+drift*14.; vec2 id=floor(op),f=fract(op)-.5; float rr=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5),r2=fract(rr*91.7); vec2 oc=(vec2(rr,r2)-.5)*.55; float od=length(f-oc),os=.05+.15*r2*r2; float oil=murk*step(.45,rr)*smoothstep(.15,.6,c1.g)*smoothstep(os,os-.03,od),rim=murk*step(.45,rr)*smoothstep(.15,.6,c1.g)*smoothstep(.035,0.,abs(od-os));
 col=mix(col,col*vec3(1.12,1.06,.82)+vec3(.025,.02,.004),oil*.55); F+=rim*.05+oil*.012;
 col=col*(1.-F)+ref*F;
 // soap scum: hugs the walls, breaks into clumps
 float sh=smoothstep(.44,.62,texture2D(cloudT,p*.0085+vec2(.37,.61)).g); float fm=foam*(smoothstep(-6.,.2,e+(c1.r-.5)*7.+(sh-1.)*6.)*(.42+.42*sh)+smoothstep(.60,.76,c1.g*.6+c2.r*.5)*.55); vec2 ft=texture2D(foamT,p*.105+drift*1.4).rg; float fine=texture2D(foamT,p*.19+.3).r; float fa=smoothstep(.46,.60,fm*.72+ft.r*.36+(fine-.6)*.12)*step(.02,foam); vec3 fc=mix(vec3(.62,.60,.53),vec3(1.12,1.10,1.05),ft.g*.8+.2*smoothstep(.5,.8,fm))*(lit*1.08); col=mix(col,fc,fa*(.38+.42*ft.g+.3*smoothstep(.5,.8,fm)));
 gl_FragColor=vec4(col,1.); }` });
const g = new THREE.PlaneGeometry(SX, SZ, 150, 116).rotateX(-Math.PI / 2); pool.mesh = new THREE.Mesh(g, mat); pool.mesh.frustumCulled = false; scene.add(pool.mesh);
export function setLevel(y) { pool.level = U.level.value = pool.mesh.position.y = y; pool.on = y > FLOOR - .75; }
calm();
