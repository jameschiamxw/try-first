// The wall as a height map: every tool really adds or removes material, in mm, and the light shows it.
import * as THREE from 'three';
import { V, clamp, lerp, ss, scene, uSun, uWin, GOBO, patch, renderTo } from './set.js';
export const N = 640, FS = 14, CELL = FS / N, HOLE = .33, DEEP = 35; // cells, size in cm, hole radius in cm, hole depth in mm
const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(4127);
const lat = Float32Array.from({ length: 65536 }, rnd), vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => lat[(a & 255) + (b & 255) * 256]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
const F = () => new Float32Array(N * N), at = i => (i + .5) * CELL - FS / 2, ix = x => (x + FS / 2) / CELL - .5;
const EDGE = Float32Array.from({ length: N }, (_, i) => ss(0, 1.1, FS / 2 - Math.abs(at(i)))); // tools fade out near the border of the map
const halfT = THREE.DataUtils.toHalfFloat;

// ---------- the material ----------
const detail = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
renderTo(detail, `varying vec2 vUv; float h(vec2 p,float s){ return fract(sin(dot(mod(p,s),vec2(127.1,311.7))+s)*43758.5453); }
float n(vec2 p,float s){ p*=s; vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i,s),h(i+vec2(1,0),s),f.x),mix(h(i+vec2(0,1),s),h(i+vec2(1,1),s),f.x),f.y); }
float cell(vec2 p,float s){ p*=s; vec2 i=floor(p),f=fract(p); float d=9.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 o=vec2(a,b); vec2 q=o+vec2(h(i+o,s),h(i+o+vec2(0.,0.),s+7.))-f; d=min(d,dot(q,q)); } return sqrt(d); }
void main(){ vec2 u=vUv; float st=n(u,70.)*.5+n(u,130.)*.32+n(u,230.)*.18; st=smoothstep(.25,.8,st);
 float tr=n(u*vec2(1.,1.)+.06*n(u,5.),4.)*.5+n(u,9.)*.3+n(u,21.)*.2; float gr=n(u,90.)*.3+n(u,190.)*.35+n(u,330.)*.35; gr-=.9*smoothstep(.2,.08,cell(u,46.));
 float ag=n(u,16.)*.35+n(u,45.)*.3+(1.-smoothstep(.1,.5,cell(u,34.)))*.45; gl_FragColor=vec4(st,tr,gr,ag); }`);
const uni = { tH: { value: null }, tA: { value: null }, tC: { value: null }, tD: { value: detail.texture }, uTool: { value: V(0, 60, 0) }, uWetPaint: { value: 0 }, uSun, uWin }; export { uni };
export const PINK = new THREE.Color('#d98d79');
const HEAD = `uniform sampler2D tH; const float NN=${N}.,FS=${FS}.; vec2 fuv(vec2 p){ return clamp(p/FS+.5,.5/NN,1.-.5/NN); }
float H(vec2 p){ vec2 t=fuv(p)*NN-.5,i=floor(t),f=t-i,f2=f*f,f3=f2*f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3,a=(i-.5+w1/s0)/NN,b=(i+1.5+w3/s1)/NN;
 return .1*mix(mix(textureLod(tH,b,0.).r,textureLod(tH,vec2(a.x,b.y),0.).r,s0.x),mix(textureLod(tH,vec2(b.x,a.y),0.).r,textureLod(tH,a,0.).r,s0.x),s0.y); }`;
const mat = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 1 });
mat.onBeforeCompile = s => {
  Object.assign(s.uniforms, uni);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;\n' + HEAD).replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y=H(position.xz); vP=transformed;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vP; uniform sampler2D tA,tC,tD; uniform vec3 uTool; uniform float uWetPaint; ${HEAD} ${GOBO}
vec3 gN; float gRough,gAo,gSun;`).replace('#include <map_fragment>', `
vec2 p=vP.xz,uv=fuv(p); vec4 A=texture2D(tA,uv),C=texture2D(tC,uv); vec2 du=p/8.+.37; vec4 D=texture2D(tD,du);
float e=${(CELL * 1.1).toFixed(5)},h0=H(p); vec2 g=vec2(H(p+vec2(e,0.))-H(p-vec2(e,0.)),H(p+vec2(0.,e))-H(p-vec2(0.,e)))/(2.*e);
float dep=-h0*10.,fil=A.r,pnt=A.g,dst=A.b,wet=A.a,prm=smoothstep(.12,.55,C.r+(D.r-.5)*.25),nw=smoothstep(.1,.95,C.g+(D.r-.5)*.22*(1.-C.g)),bare=C.b;
vec3 pink=vec3(${PINK.toArray().map(v => v.toFixed(4))})*(.93+.14*D.g);
float cem=smoothstep(2.3,3.3,dep+(D.a-.5)*1.4); vec3 skim=vec3(.72,.67,.60)*(.88+.2*D.b),con=vec3(.30,.285,.265)*(.62+.8*D.a); con=mix(con,vec3(.40,.31,.24),smoothstep(.68,.85,D.g)*.4);
vec3 col=mix(mix(skim,con,cem),pink,pnt);
vec3 fd=vec3(.83,.82,.79)*(.965+.06*D.b),fw=vec3(.33,.315,.285); col=mix(col,mix(fd,fw,wet),fil);
col=mix(col,vec3(.40,.35,.30),clamp(dst*(.35+.8*D.a),0.,.8)*(1.-.75*fil)*(1.-.8*pnt));
col=mix(col,vec3(.86,.865,.87),prm*.95); float dull=nw*bare*(1.-prm); col=mix(col,pink*mix(1.,.86,dull),nw); col*=1.-.10*uWetPaint*nw;
gRough=mix(mix(.92,.66,pnt),mix(.93,.34,wet),fil); gRough=mix(gRough,.95,dst*.7); gRough=mix(gRough,.7,prm); gRough=mix(gRough,mix(.66+.25*dull,.30,uWetPaint),nw);
float px=8./1024.*1.3; vec4 dx=(texture2D(tD,du+vec2(px/8.,0.))-texture2D(tD,du-vec2(px/8.,0.)))/(2.*px),dz=(texture2D(tD,du+vec2(0.,px/8.))-texture2D(tD,du-vec2(0.,px/8.)))/(2.*px);
float smo=max(pnt*(1.-fil),nw); vec4 amp=vec4(.0042*smo+.0016*prm,.012*(.35+.65*smo),.0045*(1.-smo)*(1.-.6*wet*fil)*(1.-.5*prm),.05*cem*(1.-fil)*(1.-pnt)); amp*=1.-.5*dst*(1.-smo);
g*=1.-.88*smoothstep(3.8,6.5,dep); g+=vec2(dot(dx,amp),dot(dz,amp)); gN=normalize(vec3(-g.x,1.,-g.y));
float oc=0.; for(int i=0;i<10;i++){ float a=float(i)*2.4+.5,r=(i<5?.16:.5)*(1.+.12*float(i%5)); oc+=max(0.,(texture2D(tH,fuv(p+vec2(cos(a),sin(a))*r)).r*.1-h0)/r); } gAo=1./(1.+.42*oc); 
{ vec2 q=(p-uTool.xz)/2.4; gAo*=1.-.34*exp(-dot(q,q))*exp(-uTool.y*.5); gAo*=mix(.55,1.,smoothstep(7.2,5.2,p.y)*.7+.3); }
float sh=1.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); if(abs(p.x)<FS*.5&&abs(p.y)<FS*.5) for(int i=0;i<18;i++){ float t=(float(i)+.35+.65*j)/18.; t=.03+t*t*1.6; vec3 q=vec3(p.x,h0,p.y)+uSun*t; float hh=texture2D(tH,fuv(q.xz)).r*.1; sh=min(sh,smoothstep(-.35,1.,(q.y-hh+.004)/(t*.12))); }
gSun=sh*gobo(vP); diffuseColor.rgb*=col;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gSun;').replaceAll('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )*gAo;'))
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\niblIrradiance*=gAo*.6;\n#endif\n#if defined( RE_IndirectSpecular )\nradiance*=gAo*.6;\n#endif');
};
{ // one sheet: very fine round the hole, coarse far away
  const ax = [0]; for (let x = 0; x < 2.4;) ax.push(x += .036); for (let x = ax.at(-1); x < 7;) ax.push(x += .16); ax.push(9, 14, 26, 60); const a = [...ax.slice(1).reverse().map(v => -v), ...ax], n = a.length, pos = new Float32Array(n * n * 3), idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; pos[k] = a[i]; pos[k + 2] = a[j]; if (i && j) { const q = j * n + i; idx.push(q - n - 1, q - 1, q, q - n - 1, q, q - n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(pos, (_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 100);
  const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.frustumCulled = false; scene.add(o);
}

export class Wall {
  constructor() {
    for (const k of ['B', 'T', 'P', 'L', 'D', 'R', 'K', 'W', 'E', 'T0', 'Tw', 'S', 'M', 'U']) this[k] = F(); // base, filler top, old paint, loose lift, dust, primer, new paint, wet, runs, filler before this layer, wet height, surface
    this.P.fill(1); this.T.fill(-99); this.T0.fill(-99); this.h = new Uint16Array(N * N); this.a = new Uint8Array(N * N * 4); this.c = new Uint8Array(N * N * 4);
    const tx = (d, f, t) => { const x = new THREE.DataTexture(d, N, N, f, t); x.minFilter = x.magFilter = THREE.LinearFilter; x.generateMipmaps = false; x.needsUpdate = true; if (f === THREE.RedFormat) x.unpackAlignment = 1; return x; };
    this.tex = [tx(this.h, THREE.RedFormat, THREE.HalfFloatType), tx(this.a, THREE.RGBAFormat, THREE.UnsignedByteType), tx(this.c, THREE.RGBAFormat, THREE.UnsignedByteType)]; [uni.tH.value, uni.tA.value, uni.tC.value] = this.tex;
    this.crater(.86, .5); this.loose0 = this.looseLeft(); this.box = null; this.touch(0, 0, N, N); this.sync(true);
  }
  dispose() { this.tex.forEach(t => t.dispose()); }
  crater(r, lip, seed = 3) { // breaks the plaster round the hole and leaves loose paint at the rim
    const m = Math.ceil((r + lip + 1) * 1.5 / CELL), c = N >> 1;
    for (let j = c - m; j < c + m; j++) for (let i = c - m; i < c + m; i++) {
      const x = at(i), z = at(j), k = j * N + i, d = Math.hypot(x, z), q = Math.atan2(z, x), cx = Math.cos(q), cz = Math.sin(q), Rc = r * (.72 + .62 * vn(cx * 1.6 + seed * 7, cz * 1.6 + 9) + .16 * (vn(cx * 7 + seed, cz * 7 + 4) - .5)), Rl = Rc + lip * Math.max(0, 1.75 * vn(cx * 2.1 + 30 + seed, cz * 2.1 + 11) - .3) + .05 * (vn(x * 9 + 4, z * 9) - .5);
      const wob = HOLE + .03 * (vn(cx * 5 + 2, cz * 5) - .5);
      if (d < wob) { this.B[k] = -DEEP; this.P[k] = 0; this.L[k] = 0; this.D[k] = 1; }
      else if (d < Rc) { const t = (Rc - d) / Math.max(.05, Rc - wob), dep = .5 * ss(0, .1, t) + (r > 1 ? 5.2 : 3.6) * Math.pow(t, .8) + (.8 * (vn(x * 5 + z * 2, z * 5 - x * 2) - .5) + .5 * (vn(x * 12 - z * 5, z * 12 + x * 5) - .5)) * ss(.05, .4, t); this.B[k] = Math.min(this.B[k], -Math.max(.1, dep)); this.P[k] = 0; this.L[k] = 0; this.D[k] = .55 + .4 * vn(x * 6, z * 6); }
      else if (d < Rl && this.P[k] > .5) { const t = 1 - (d - Rc) / Math.max(.02, Rl - Rc); this.L[k] = .22 + 1.15 * t * t * (.6 + .7 * vn(cx * 4 + 1, cz * 4)); }
    } this.touch(c - m, c - m, c + m, c + m);
  }
  touch(a, b, c, d) { a = clamp(a | 0, 0, N); b = clamp(b | 0, 0, N); c = clamp(Math.ceil(c), 0, N); d = clamp(Math.ceil(d), 0, N); if (c <= a || d <= b) return; const q = this.box; this.box = q ? [Math.min(a, q[0]), Math.min(b, q[1]), Math.max(c, q[2]), Math.max(d, q[3])] : [a, b, c, d]; }
  sync(all) {
    if (!this.box) return; const [a, b, c, d] = this.box; this.box = null; const { B, T, P, L, D, R, K, W, E, S, h } = this;
    for (let j = b; j < d; j++) for (let i = a; i < c; i++) { const k = j * N + i, q = k * 4, th = T[k] - B[k], f = th > 0 ? th > .09 ? 1 : th / .09 : 0, s = Math.max(B[k] + L[k], th > 0 ? T[k] : -99) + E[k]; S[k] = s; h[k] = halfT(s);
      this.a[q] = f * 255; this.a[q + 1] = P[k] * 255; this.a[q + 2] = clamp(D[k], 0, 1) * 255; this.a[q + 3] = W[k] * 255; this.c[q] = clamp(R[k], 0, 1) * 255; this.c[q + 1] = clamp(K[k], 0, 1) * 255; this.c[q + 2] = Math.max(f, 1 - P[k]) * 255; }
    if (all) this.tex.forEach(t => { t.needsUpdate = true; }); else this.tex.forEach(t => patch(t, N, a, b, c, d));
  }
  each(x, z, r, fn) { const a = clamp(Math.floor(ix(x - r)), 0, N - 1), c = clamp(Math.ceil(ix(x + r)), 0, N - 1), b = clamp(Math.floor(ix(z - r)), 0, N - 1), d = clamp(Math.ceil(ix(z + r)), 0, N - 1); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) fn(j * N + i, at(i), at(j), EDGE[i] * EDGE[j]); this.touch(a, b, c + 1, d + 1); }
  height(x, z) { const i = clamp(Math.round(ix(x)), 0, N - 1), j = clamp(Math.round(ix(z)), 0, N - 1); return this.S[j * N + i]; }
  // Every cell the blade edge crosses between two positions, exactly once. a, b: {x, z, q}, q is the way the handle points.
  sweep(a, b, half, fn) {
    const nx = Math.cos(b.q), nz = Math.sin(b.q), mx = Math.cos(a.q), mz = Math.sin(a.q), s = (b.x - a.x) * nx + (b.z - a.z) * nz >= 0 ? 1 : -1;
    this.each((a.x + b.x) / 2, (a.z + b.z) / 2, half + Math.hypot(b.x - a.x, b.z - a.z) / 2 + .05, (k, x, z, e) => { if (((x - a.x) * mx + (z - a.z) * mz) * s < 0 || ((x - b.x) * nx + (z - b.z) * nz) * s >= 0) return; const u = -(x - b.x) * nz + (z - b.z) * nx; if (Math.abs(u) < half) fn(k, x, z, u, e); });
  }
  scrape(a, b) { let n = 0; this.sweep(a, b, 2.1, (k, x, z) => { if (this.L[k] > 0) { this.L[k] = 0; this.P[k] = 0; this.B[k] = -.1 - .08 * vn(x * 14, z * 14); this.D[k] = Math.max(this.D[k], .4); n++; } }); return n; }
  brush(x, z) { let n = 0; const hole = Math.hypot(x, z) < .75; this.each(x, z, 1.5, (k, X, Z) => { const w = 1 - ss(.7, 1.5, Math.hypot(X - x, Z - z)); if (w > 0 && this.D[k] > 0) { const deep = this.B[k] < -10, r = Math.min(this.D[k], w * (deep ? hole ? .045 : 0 : .11)); this.D[k] -= r; n += r; } }); return n; }
  // One pass of the filling knife. angle: degrees off the wall. Low lays filler on, steep takes it off. load: cm3 on the knife.
  near() { // how close each cell is to the damage: 1 on it, fading to 0 about 8 mm away, so filler feathers out
    const { B, M } = this, t = F(), R = Math.round(.42 / CELL); for (let k = 0; k < N * N; k++) M[k] = B[k] < -.05 ? 1 : 0;
    for (let p = 0; p < 2; p++) { for (let j = 0; j < N; j++) { let s = 0; for (let i = -R; i < N; i++) { if (i + R < N) s += M[j * N + i + R]; if (i - R - 1 >= 0) s -= M[j * N + i - R - 1]; if (i >= 0) t[j * N + i] = s / (2 * R + 1); } } for (let i = 0; i < N; i++) { let s = 0; for (let j = -R; j < N; j++) { if (j + R < N) s += t[(j + R) * N + i]; if (j - R - 1 >= 0) s -= t[(j - R - 1) * N + i]; if (j >= 0) M[j * N + i] = s / (2 * R + 1); } } }
  }
  fill(a, b, angle, load, first) {
    const lay = 1.75 * Math.pow(clamp((75 - angle) / 60, 0, 1), 1.15), push = 13 * (.55 + .45 * Math.sin(clamp((angle - 5) / 75, 0, 1) * Math.PI)), CA = CELL * CELL * .1; let tore = 0;
    this.sweep(a, b, 2.1, (k, x, z, u, e) => {
      const { B, T, L, W, D, M, U } = this, base = B[k] + L[k], top = Math.max(T[k], base), old = this.T0[k] - B[k] > .02 && T[k] <= this.T0[k] + .01 && T[k] > this.T0[k] - 1.2 && U[k] > .25;
      if (old) { const d = U[k] * (.5 + 1.4 * vn(x * 6 + 3, z * 6)); T[k] -= d; load += d * CA; tore += d; return; } // still soft underneath: the knife drags it out
      const wipe = 1 - ss(1.5, 2.1, Math.abs(u)), ridge = (vn(u * 7 + 50, a.q * 3) - .5) * .22 * lay, near = ss(.0, .75, M[k]), want = first ? (B[k] < -1.4 ? -1.3 : .03 * wipe * e) : Math.max(0, lay * wipe * (.02 + .98 * near) + ridge * wipe * near) * e;
      if (top > want && T[k] > base) { const n = Math.max(want, base), d = T[k] - n; T[k] = n; load += d * CA * .8; W[k] = Math.max(W[k], T[k] > base ? 1 : 0); }
      else if (top < want && load > 0) { const d = Math.min(want - top, push * ss(0, .35, load) + .02); T[k] = top + d; W[k] = 1; load -= d * CA; D[k] *= .4; }
      if (L[k] > 0 && T[k] > base) this.buried = 1;
    }); this.tore = (this.tore || 0) + tore; return Math.max(0, load);
  }
  // Drying. t in hours since the layer went on. Thick filler takes longer, and it shrinks as it dries.
  dry(t) {
    const { B, T, T0, Tw, W } = this; if (!this.drying) { Tw.set(T); this.drying = true; }
    let wet = 0, n = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (Tw[k] <= B[k] + .004) continue; const low = Math.max(B[k], T0[k] > B[k] + .004 ? T0[k] : B[k]), th = Math.max(0, Tw[k] - low); if (th < .003 && T0[k] > B[k]) continue; const need = .75 + 1.15 * Math.min(1, th / 30) + .25 * vn(at(i) * 3, at(j) * 3), w = clamp((need - t) / .45, 0, 1), g = ss(0, need, t); W[k] = w; T[k] = Tw[k] - Math.min(1.9, .045 * th) * g; if (th > 2) { wet += w; n++; } }
    this.touch(0, 0, N, N); return n ? wet / n : 0;
  }
  settle(dirty) { // the layer has set. Dust under it lets the edge come away; a soft first layer sinks.
    const { B, T, W, T0 } = this; let soft = 0, n = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, th = T[k] - B[k]; if (th <= .004) continue; const x = at(i), z = at(j);
      if (dirty > .3 && B[k] < -.3 && B[k] > -2.2) { const c = 1 - ss(.0, .34, Math.abs(B[k] + .9 + .5 * (vn(x * 5, z * 5) - .5))); T[k] = Math.max(B[k], T[k] - c * 1.1 * ss(.3, .7, dirty) * (.5 + vn(x * 3, z * 3))); } if (B[k] < -20) { soft += W[k]; n++; } }
    this.U.set(W);
    this.soft = n ? soft / n : 0; T0.set(T); this.drying = false; this.touch(0, 0, N, N);
  }
  sink(soft) { const { T, B } = this; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (T[k] - B[k] < .01) continue; const x = at(i), z = at(j), d = Math.hypot(x, z), c = Math.pow(1 - Math.abs(vn(x * 2.6 + 8, z * 2.6) * 2 - 1), 14); T[k] -= soft * (1.5 * (1 - ss(.15, .8, d)) + 1.1 * c * (1 - ss(.7, 1.1, d))); } this.W.fill(0); this.U.fill(0); this.T0.set(T); this.touch(0, 0, N, N); }
  // The sanding block rides on the highest thing under it, so humps go first and hollows stay.
  sand(x, z, q, d) {
    const { B, T, P, L, R, S } = this, c = Math.cos(q), s = Math.sin(q), hx = 2.9, hz = 1.95, inside = (X, Z) => { const u = (X - x) * c + (Z - z) * s, v = -(X - x) * s + (Z - z) * c; return Math.min(1, (hx - Math.abs(u)) / .3, (hz - Math.abs(v)) / .3); }; let top = -.15, off = 0; const r = Math.hypot(hx, hz);
    for (let u = -hx + .2; u < hx - .15; u += .09) for (let v = -hz + .2; v < hz - .15; v += .09) top = Math.max(top, this.height(x + u * c - v * s, z + u * s + v * c)); top = Math.max(top, .02);
    this.each(x, z, r, (k, X, Z, e) => { const w = inside(X, Z) * e; if (w <= 0) return; const over = S[k] - (top - .22); if (over <= 0 && top > .06) return; const g = top > .06 ? d * .05 * w * (.3 + clamp(over / .22, 0, 1)) : d * .004 * w;
      if (T[k] > B[k] + .002) { T[k] = Math.max(B[k], top > .06 ? Math.min(T[k], .015) : -9, T[k] - g); off += g; this.D[k] = Math.min(.5, this.D[k] + g * .5); } else if (L[k] > 0) L[k] = Math.max(.12, L[k] - g * .35); else if (P[k] > 0 && S[k] > top - .05) { P[k] = Math.max(0, P[k] - d * .006 * w * (.4 + 1.2 * vn(X * 8, Z * 8))); if (P[k] < .5) B[k] = Math.min(B[k], -.04); } }); return off;
  }
  clean() { // wipe down with a cloth: dust and the last thin film go, and hairline steps are rubbed smooth
    const { B, T, P, L, S, E, D } = this; D.fill(0); for (let k = 0; k < N * N; k++) if (P[k] > .5 && T[k] - B[k] < .09) T[k] = -99; this.touch(0, 0, N, N); this.sync();
    const c = N >> 1, m = Math.round(5.2 / CELL), a = Float32Array.from(S), t = F(); for (let p = 0; p < 3; p++) { for (const [o, q, from, to] of [[1, N, a, t], [N, 1, t, a]]) for (let j = c - m; j < c + m; j++) for (let i = c - m; i < c + m; i++) { const k = j * N + i; to[k] = (from[k - 2 * o] + from[k - o] + from[k] + from[k + o] + from[k + 2 * o]) / 5; } }
    for (let j = c - m + 9; j < c + m - 9; j++) for (let i = c - m + 9; i < c + m - 9; i++) { const k = j * N + i; if (Math.abs(S[k]) < .2 && Math.abs(a[k] - S[k]) < .12 && !(L[k] > 0)) E[k] = a[k] - S[k]; } this.touch(0, 0, N, N);
  }
  prime(x, z, q, d) { const c = Math.cos(q), s = Math.sin(q); this.each(x, z, 1.4, (k, X, Z, e) => { const u = (X - x) * c + (Z - z) * s, v = -(X - x) * s + (Z - z) * c, w = Math.min(1, (.6 - Math.abs(u)) / .25, (1.15 - Math.abs(v)) / .3) * (.45 + .9 * vn(v * 13 + 5, u * .6)); if (w > 0) this.R[k] = Math.min(1, this.R[k] + w * d * .75 * e); }); }
  roll(x, z, q, d) { // the roller. Returns how thick the paint is under it, so it can run
    const c = Math.cos(q), s = Math.sin(q); let thick = 0, n = 0; this.each(x, z, 3, (k, X, Z, e) => { const u = (X - x) * c + (Z - z) * s, v = -(X - x) * s + (Z - z) * c, w = Math.min(1, (.45 - Math.abs(u)) / .2, (2.6 - Math.abs(v)) / .8); if (w <= 0) return; const bare = Math.max(1 - this.P[k], this.T[k] > this.B[k] + .03 ? 1 : 0), soak = bare * (1 - clamp(this.R[k] * 1.6, 0, 1)); this.K[k] = Math.min(3, this.K[k] + w * d * .62 / (1 + .6 * this.K[k]) * (1 - .5 * soak) * e); thick += this.K[k]; n++; }); return n ? thick / n : 0; }
  drop(x, z0, z1, w) { this.each(x, (z0 + z1) / 2, Math.abs(z1 - z0) / 2 + .3, (k, X, Z) => { if (Math.abs(X - x) > w || Z < z0 - w || Z > z1 + w) return; const e = Z > z1 ? Math.hypot(X - x, Z - z1) : Math.abs(X - x), h = Math.sqrt(Math.max(0, 1 - (e / w) ** 2)); this.E[k] = Math.max(this.E[k], h * (Z > z1 - w ? .42 : .18)); this.K[k] = Math.max(this.K[k], h > .1 ? 1 : 0); }); }

  // ---------- measuring ----------
  looseLeft() { let n = 0; for (const v of this.L) if (v > 0) n++; return n; }
  region(fn, r = 4.5) { const m = Math.ceil(r / CELL), c = N >> 1; for (let j = c - m; j < c + m; j += 3) for (let i = c - m; i < c + m; i += 3) fn(j * N + i, at(i), at(j)); }
  dust() { let a = 0, n = 0; this.region((k, x, z) => { if (this.B[k] < -.3) { a += this.D[k]; n++; } }, 2.5); return n ? a / n : 0; }
  filled() { let a = 0, n = 0; this.region(k => { if (this.B[k] < -10) { a += clamp((Math.max(this.T[k], this.B[k]) + DEEP) / (DEEP - 3), 0, 1); n++; } }, 1); return n ? a / n : 0; }
  covered(over = .12) { let a = 0, n = 0; this.region(k => { if (this.B[k] < -.3) { n++; if (this.T[k] > over) a++; } }, 3); return n ? a / n : 0; }
  bump() { const v = []; this.region((k, x, z) => { if (this.B[k] < -.05 || this.T[k] > this.B[k] + .03 || this.L[k] > 0) v.push(this.S[k]); }, 5.5); if (!v.length) return { high: 0, low: 0 }; v.sort((a, b) => a - b); return { high: v[Math.floor(v.length * .985)], low: v[Math.floor(v.length * .03)] }; }
  hollow() { let n = 0, a = 0; this.region((k, x, z) => { if (this.B[k] < -.3) { n++; if (this.S[k] < -.3) a++; } }, 3); return n ? a / n : 0; }
  bareCover(m, over) { let a = 0, n = 0; this.region(k => { if (this.P[k] < .5 || this.T[k] > this.B[k] + .05 || m === this.K && this.R[k] > .4) { n++; if (m[k] > over) a++; } }, 6); return n ? a / n : 1; }
}
