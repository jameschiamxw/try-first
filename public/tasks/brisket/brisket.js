// The brisket itself: two height fields (underside and fat cap) inside one outline.
// Everything the player does is a change to these numbers, so scoring reads the same data.
import * as THREE from 'three';
import { phys, lit, KEY, NOISE, STATIC } from '../../shared/stage.js';

export const GX = 241, GZ = 151, STEP = 0.2, X0 = -24, Z0 = -15; // grid in cm
const CELLS = GX * GZ, N = 360, RINGS = 34, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const MEAT = 1.05, FAT = 0.92, CC = STEP * STEP; // g per cm3, cm2 per cell

// Where the hard fat kernel sits on the underside.
export const LUMP = { x: -7, z: 5.6, rx: 6.2, rz: 4.1 };
const lumpAt = (x, z) => 1 - Math.hypot((x - LUMP.x) / LUMP.rx, (z - LUMP.z) / LUMP.rz);

// Straight cuts: everything with n·p > c should go.
const line = (nx, nz, c) => { const l = Math.hypot(nx, nz); return { nx: nx / l, nz: nz / l, c }; };
export const TARGETS = {
  sides: [line(0, 1, 10.4), line(0, -1, 10.4)],
  corners: [line(1, 0.95, 19.2), line(1, -0.95, 19.2)],
};

const wave = (x, z, a, b, c) => Math.sin(x * a + c) * Math.cos(z * b - c * 1.7);
const bumpy = (x, z) => wave(x, z, .31, .42, 1) * .5 + wave(x, z, .62, .55, 2.3) * .3 + wave(x, z, 1.1, 1.3, .4) * .2;

const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = ss(0, 1, x - i), g = ss(0, 1, z - j); return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g - .5; };
const rough = (x, z) => vn(x * .35 + 9, z * .5) + vn(x * .8, z * 1.2 + 4) * .6 + vn(x * 1.7 + 5, z * 2.3) * .35; // uneven, like fat pulled off by hand

const h0 = (s, k) => s.meat0[k] + s.fat0[k]; // height when the stroke began
export class Brisket {
  constructor(tex) { // tex: beef, fat and relief pictures
    this.tex = tex;
    this.r0 = new Float32Array(N); this.r = new Float32Array(N);
    this.meat = [new Float32Array(CELLS), new Float32Array(CELLS)];
    this.fat = [new Float32Array(CELLS), new Float32Array(CELLS)];
    this.cr = new Float32Array(CELLS); this.ct = new Float32Array(CELLS); this.lump = new Uint8Array(CELLS);
    this.group = new THREE.Group();
    this.uniforms = { uGuide: { value: 0 }, uStep: { value: 0 }, uSun: { value: new THREE.Vector3() } };
    this.data = [0, 1].map(() => new Uint16Array(CELLS * 4));
    this.hTex = this.data.map(d => {
      const t = new THREE.DataTexture(d, GX, GZ, THREE.RGBAFormat, THREE.HalfFloatType);
      t.minFilter = t.magFilter = THREE.LinearFilter; return t;
    });
    this.mats = [0, 1, 2].map(k => this.material(k));
    this.history = []; this.q = new THREE.Quaternion();
    this.shape();
    this.fat0 = this.fat.map(f => f.slice()); this.meat0 = this.meat.map(f => f.slice());
    this.top = [0, 1].map(s => { const m = new THREE.Mesh(this.surfaceGeo(s, 0, N, null, this.r, RINGS), this.mats[s]); m.receiveShadow = true; this.group.add(m); return m; });
    this.wall = new THREE.Mesh(this.wallGeo(this.r, 0, N, 1), this.mats[2]); this.wall.receiveShadow = true;
    this.group.add(this.wall);
    this.sync(0); this.sync(1);
    this.start = this.weight();
  }

  shape() {
    for (let i = 0; i < N; i++) {
      const t = i / N * TAU, c = Math.cos(t), s = Math.sin(t), p = c > 0 ? 4.2 : 2.7;
      const hw = 12.2, hl = c > 0 ? 21.5 : 21.8;
      const r = Math.pow(Math.pow(Math.abs(c) / hl, p) + Math.pow(Math.abs(s) / hw, p), -1 / p);
      this.r0[i] = this.r[i] = r + .5 * Math.sin(t * 3 + 1) + .32 * Math.sin(t * 5 + 2);
    }
    for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, r = Math.hypot(x, z), t = (Math.atan2(z, x) + TAU) % TAU;
      this.cr[k] = r; this.ct[k] = t / TAU * N;
      const slant = clamp(Math.hypot(x / 21.7, z / 12), .3, 1);
      const d = clamp((this.rAt(this.r0, this.ct[k]) - r) * (.45 + .55 * Math.abs(x) / (r + .01) * slant + .35 * Math.abs(z) / (r + .01)), 0, 9);
      const e = clamp(d / 2.6, 0, 1), edge = .5 + .5 * e * (2 - e);
      const T = 3.3 + 3.9 * ss(9, -13, x + z * .18);
      const b = bumpy(x, z);
      const L = lumpAt(x, z), Lk = ss(0, .62, L); this.lump[k] = L > 0 ? 1 : 0;
      this.meat[0][k] = (T * .47 + b * .06 - Lk * .3) * edge;
      this.meat[1][k] = (T * .47 + bumpy(z + 4, x) * .07) * edge;
      const puff = clamp((wave(x, z, .26, .34, 1.4) * .7 + wave(x, z, .47, .3, 4) * .45 + .3 + rough(x, z) * .75) / .62, 0, 1), patch = puff * (2 - puff); // soft pillows of fat
      this.fat[0][k] = (patch * (.7 + rough(x + 20, z) * .22) * ss(0, .5, e) + Lk * (2.3 + rough(x * 1.2, z + 30) * .75)) * (.4 + .6 * edge);
      this.fat[1][k] = Math.max(.25, 1.3 + rough(x + 50, z) * .3 + wave(x + 3, z, .3, .34, 5) * .6 + .45 * ss(12, 0, Math.abs(z)) - .3 * ss(12, 21, x)) * edge;
    }
  }

  rAt(r, t) { const i = Math.floor(t) % N, f = t - Math.floor(t); return r[i] * (1 - f) + r[(i + 1) % N] * f; }
  inside(k, pad = 0) { return this.cr[k] < this.rAt(this.r, this.ct[k]) - pad; }
  within(x, z) { const t = ((Math.atan2(z, x) + TAU) % TAU) / TAU * N; return Math.hypot(x, z) < this.rAt(this.r, t); }

  sample(a, x, z) {
    const u = clamp((x - X0) / STEP, 0, GX - 1.001), v = clamp((z - Z0) / STEP, 0, GZ - 1.001);
    const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * GX + i;
    return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + GX] * (1 - f) + a[k + GX + 1] * f) * g;
  }
  height(s, x, z) { return this.sample(this.meat[s], x, z) + this.sample(this.fat[s], x, z); }

  // ---------- geometry ----------
  surfaceGeo(side, a, count, rIn, rOut, rings) {
    const closed = count === N, cols = closed ? N : count + 1, pos = new Float32Array(cols * (rings + 1) * 3), edge = new Float32Array(cols * (rings + 1)), idx = [];
    for (let k = 0; k <= rings; k++) for (let c = 0; c < cols; c++) {
      const i = (a + c) % N, t = i / N * TAU, u = rIn ? k / rings : 1 - Math.pow(1 - k / rings, 1.25);
      const r = (rIn ? rIn[i] : 0) * (1 - u) + rOut[i] * u, v = (k * cols + c) * 3;
      pos[v] = Math.cos(t) * r; pos[v + 2] = Math.sin(t) * r;
      edge[k * cols + c] = clamp((this.r0[i] - r) / 1.5, 0, 1);
      if (k < rings && (closed || c < cols - 1)) {
        const p = k * cols + c, q = k * cols + (c + 1) % cols, P = p + cols, Q = q + cols;
        side ? idx.push(p, P, q, q, P, Q) : idx.push(p, q, P, q, Q, P);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
    this.lift(g, side); return g;
  }
  lift(g, side) {
    const p = g.attributes.position, a = p.array, s = side ? -1 : 1;
    for (let i = 0; i < a.length; i += 3) a[i + 1] = s * this.height(side, a[i], a[i + 2]);
    p.needsUpdate = true;
  }
  wallGeo(r, a, count, out) {
    const H = 6, closed = count === N, cols = closed ? N + 1 : count + 1, n = cols * (H + 1);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), w = new Float32Array(n * 4), e = new Float32Array(n * 2), idx = [];
    let arc = 0, px, pz;
    for (let c = 0; c < cols; c++) {
      const i = (a + c) % N, t = i / N * TAU, x = Math.cos(t) * r[i], z = Math.sin(t) * r[i];
      const i0 = (i + N - 1) % N, i1 = (i + 1) % N, t0 = i0 / N * TAU, t1 = i1 / N * TAU;
      const dx = Math.cos(t1) * r[i1] - Math.cos(t0) * r[i0], dz = Math.sin(t1) * r[i1] - Math.sin(t0) * r[i0], l = Math.hypot(dx, dz) || 1;
      if (c) arc += Math.hypot(x - px, z - pz); px = x; pz = z;
      const hA = this.height(0, x, z), hB = this.height(1, x, z), fA = this.sample(this.fat[0], x, z), fB = this.sample(this.fat[1], x, z);
      const cut = clamp((this.r0[i] - r[i]) / .25, 0, 1);
      for (let h = 0; h <= H; h++) {
        const v = c * (H + 1) + h, u = h / H, y = hA * (1 - u) - hB * u;
        const bulge = (1 - cut) * out * .95 * Math.sin(u * Math.PI);
        pos.set([x + dz / l * bulge, y, z - dx / l * bulge], v * 3);
        const ny = (1 - cut) * Math.cos(u * Math.PI) * 1.05; nor.set([dz / l * out, ny, -dx / l * out], v * 3);
        w.set([hA - y, y + hB, fA, fB], v * 4); e.set([arc, cut], v * 2);
        if (c < cols - 1 && h < H) { const p = v, q = v + H + 1; out > 0 ? idx.push(p, q, p + 1, q, q + 1, p + 1) : idx.push(p, p + 1, q, q, p + 1, q + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aW', new THREE.BufferAttribute(w, 4)); g.setAttribute('aE', new THREE.BufferAttribute(e, 2));
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
    return g;
  }
  rebuildWall() { this.wall.geometry.dispose(); this.wall.geometry = this.wallGeo(this.r, 0, N, 1); }
  rebuild() {
    for (const s of [0, 1]) { this.top[s].geometry.dispose(); this.top[s].geometry = this.surfaceGeo(s, 0, N, null, this.r, RINGS); }
    this.rebuildWall();
  }
  // Push the numbers to the GPU after a change.
  sync(s) {
    const m = this.meat[s], f = this.fat[s], d = this.data[s], h = THREE.DataUtils.toHalfFloat, H = this.tmp ||= new Float32Array(CELLS);
    for (let k = 0; k < CELLS; k++) H[k] = m[k] + f[k];
    for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) {
      const l = i ? k - 1 : k, r = i < GX - 1 ? k + 1 : k, u = j ? k - GX : k, b = j < GZ - 1 ? k + GX : k, q = k * 4;
      d[q] = h(H[k]); d[q + 1] = h(f[k]); d[q + 2] = h((H[r] - H[l]) / (2 * STEP)); d[q + 3] = h((H[b] - H[u]) / (2 * STEP));
    }
    this.hTex[s].needsUpdate = true;
    if (this.top) this.lift(this.top[s].geometry, s);
  }

  // Raw beef and fat. The depth of fat left at each spot decides which one shows. The surface also shades itself from the height
  // field (window light and room light), so the light is right after every cut and never jumps.
  material(kind) {
    const m = phys({ roughness: .5, clearcoat: .45, clearcoatRoughness: .3 }), wall = kind === 2, up = kind === 1 ? '-1.' : '1.';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.uniforms, { uH: { value: this.hTex[wall ? 0 : kind] }, uBeef: { value: this.tex.beef }, uFat: { value: this.tex.fat }, uRel: { value: this.tex.relief } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vL; ${wall ? 'attribute vec4 aW; attribute vec2 aE; varying vec4 vW; varying vec2 vE; varying vec3 vN;' : 'attribute float aEdge; varying float vEdge;'}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvL=position; ${wall ? 'vW=aW; vE=aE; vN=normal;' : 'vEdge=aEdge;'}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vL; uniform sampler2D uH,uBeef,uFat,uRel; uniform float uGuide,uStep; uniform vec3 uSun; uniform mat3 normalMatrix; vec3 gN; float gRough,gWet,gSun=1.,gOpen=1.;
${wall ? 'varying vec4 vW; varying vec2 vE; varying vec3 vN;' : 'varying float vEdge;'}
${NOISE}
const vec3 DRIED=vec3(.085,.024,.014), DARK=vec3(.60,.50,.50), CREAM=vec3(.60,.555,.49);
vec2 along(vec2 p){ return p+vec2(0.,.55*sin(p.x*.23+p.y*.31)+.28*sin(p.x*.51-p.y*.4+2.)); } // the grain bends a little
float pick(vec2 p){ return smoothstep(.38,.62,vn(p*.21+3.)); } // two cuts of the same picture, so it never visibly repeats
vec3 two(sampler2D t, vec2 p){ return mix(texture2D(t,p/16.).rgb,texture2D(t,p/19.+vec2(.37,.61)).rgb,pick(p)); }
vec2 slope(vec2 p, float f){ float e=.035; vec3 a=two(uRel,p), x=two(uRel,p+vec2(e,0.)), y=two(uRel,p+vec2(0.,e)); vec2 b=vec2(x.r-a.r,y.r-a.r), c=vec2(x.g-a.g,y.g-a.g); return mix(b*.045,c*.055,f)/e; }`)
        .replace('#include <map_fragment>', wall ? `
vec2 p=vec2(vE.x,vL.y*1.25); vec3 rel=two(uRel,p); float n=(rel.b-.5)*.3, a=vW.z-vW.x+n*min(1.,vW.z*3.), b=vW.w-vW.y+n*min(1.,vW.w*3.), f=max(smoothstep(-.03,.06,a)*smoothstep(.15,.4,vW.z),smoothstep(-.03,.06,b)*smoothstep(.15,.4,vW.w));
vec3 meat=two(uBeef,along(p)+7.)*DARK, fat=two(uFat,p)*CREAM; // the outside is dried and dark until it is cut fresh
meat=mix(mix(meat*vec3(.55,.42,.34),DRIED,.5),meat*.92,vE.y); fat=mix(fat*vec3(.84,.70,.50),fat,vE.y);
diffuseColor.rgb=mix(meat,fat,f); gWet=mix(.1,1.,vE.y); gRough=mix(.46,.5,f)+(1.-vE.y)*.24; vec2 k=slope(p,f); gN=normalize(vN+vec3(0.,-k.y,0.));
gOpen=vAt.y<0.?mix(.42,.8,smoothstep(0.,-1.5,vAt.y)):mix(.42,1.,smoothstep(0.,3.2,vAt.y));` : `
vec2 p=vL.xz, hs=vec2(${(GX * STEP).toFixed(3)},${(GZ * STEP).toFixed(3)}), hu=(p-vec2(${X0}.,${Z0}.)+${STEP / 2})/hs; vec4 H=texture2D(uH,hu);
vec3 rel=two(uRel,p); float t=H.g+(rel.b-.5)*(.16+.5*(1.-smoothstep(.15,.6,H.g)))*smoothstep(0.,.1,H.g), f=smoothstep(.02,.16,t);
vec3 meat=two(uBeef,along(p))*DARK, fat=two(uFat,p)*CREAM; fat*=.9+.2*vn(p*.55);
vec3 film=mix(meat*1.15,vec3(.36,.16,.14),.5); // the last shaving of fat is see-through
vec3 col=mix(meat,mix(film,fat,smoothstep(.05,.34,t)),smoothstep(.012,.11,t));
${kind === 1 ? 'col=mix(col,vec3(.44,.185,.155),(1.-smoothstep(.5,1.02,t))*smoothstep(.06,.2,t)*.8);' : ''} // the cap blushes pink as it nears the right depth
float dry=(1.-vEdge)*.8; col=mix(col,mix(mix(meat*vec3(.55,.42,.34),DRIED,.5),fat*vec3(.84,.70,.50),smoothstep(.1,.4,t)),dry);
if(uGuide>.001){
  float lump=1.-length((p-vec2(${LUMP.x}.,${LUMP.z}))/vec2(${LUMP.rx},${LUMP.rz})); float on=0.;
  ${kind === 0 ? 'if(uStep<.5) on=smoothstep(.05,.09,H.g)*(1.-step(0.,lump)); else if(uStep<1.5) on=smoothstep(.28,.36,H.g)*step(0.,lump);' : 'on=smoothstep(.88,1.0,H.g);'}
  col=mix(col,vec3(.85,.24,.01),on*uGuide*.75);
  ${kind === 1 ? 'float bare=1.-smoothstep(.22,.32,H.g); col=mix(col,vec3(.16,.05,.42),bare*uGuide*.75*step(.4,vEdge));' : ''}
}
diffuseColor.rgb=col; gWet=1.-dry*.95; gRough=mix(.42,.5,f)+dry*.25+(rel.r-.5)*.15; vec2 k=slope(mix(along(p),p,f),f); gN=normalize(vec3(-H.b-k.x,${up},-H.a-k.y));
{ float near=0.; for(int i=0;i<8;i++){ float a=float(i)*2.4, r=.3+float(i)*.3; vec2 d=vec2(cos(a),sin(a))*r; near+=clamp((texture2D(uH,hu+d/hs).r-H.r-dot(H.ba,d)*.5)/r,0.,1.); } gOpen=1.-clamp(near/8.*1.7,0.,.7);
  float rise=uSun.y*${up}, flat_=length(uSun.xz); if(rise>.01) for(int i=1;i<=9;i++){ float s=float(i)*float(i)*.075; vec2 q=hu+uSun.xz/flat_*s/hs; gSun=min(gSun,clamp(.72+(H.r+rise/flat_*s-texture2D(uH,q).r)/(s*.34),0.,1.)); } }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.2,1.);')
        .replace('#include <normal_fragment_begin>', 'float faceDirection=gl_FrontFacing?1.:-1.; vec3 normal=normalize(normalMatrix*gN); vec3 nonPerturbedNormal=normal;')
        .replace('#include <normal_fragment_maps>', '')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=gWet; material.specularF90*=mix(.25,1.,gWet); material.specularColor*=mix(.5,1.,gWet);');
    };
    return lit(m, null, '1.; kSeen*=gSun; sSeen*=gOpen');
  }
  aimSun() { this.uniforms.uSun.value.copy(KEY).normalize().applyQuaternion(this.q.copy(this.group.quaternion).invert()); }
  // A hidden copy, already lying the way the brisket is about to lie, for working out the shadow on the board.
  ghost(rotation, y) {
    const g = this.shade ||= new THREE.Group(); g.clear(); g.rotation.x = rotation; g.position.y = y;
    for (const o of [...this.top, this.wall]) { const c = new THREE.Mesh(o.geometry, o.material); c.layers.set(STATIC); c.frustumCulled = false; g.add(c); } return g;
  }
  restore() { this.meat = this.meat0.map(a => a.slice()); this.fat = this.fat0.map(a => a.slice()); this.r = this.r0.slice(); this.history.length = 0; this.stroke = null; this.uniforms.uGuide.value = 0; this.sync(0); this.sync(1); this.rebuild(); }

  // ---------- shaving ----------
  beginStroke(side) {
    this.save();
    const src = new Float32Array(CELLS), tmp = new Float32Array(CELLS), R = 6;
    for (let k = 0; k < CELLS; k++) src[k] = this.meat[side][k] + this.fat[side][k];
    const pass = (a, b, w, h, sx, sy) => { for (let j = 0; j < h; j++) { let sum = 0; const at = i => a[j * sy + clamp(i, 0, w - 1) * sx]; for (let i = -R; i <= R; i++) sum += at(i); for (let i = 0; i < w; i++) { b[j * sy + i * sx] = sum / (2 * R + 1); sum += at(i + R + 1) - at(i - R); } } };
    pass(src, tmp, GX, GZ, 1, GX); pass(tmp, src, GZ, GX, GX, 1);
    this.stroke = { side, base: src, meat0: this.meat[side].slice(), fat0: this.fat[side].slice(), len: 0, fat: 0, meat: 0 };
  }
  // One bite of the blade. (dx,dz) is the direction of travel, w half the blade width.
  // (ax,az) points from handle to tip; tilt > 0 drops the tip so that end cuts deeper.
  bite(x, z, dx, dz, depth, w, ds, ax = 0, az = 0, tilt = 0) {
    const s = this.stroke, m = this.meat[s.side], f = this.fat[s.side]; s.len += ds;
    const ramp = ss(0, 1.6, s.len), R = w + .5; let fa = 0, me = 0;
    const i0 = clamp(Math.floor((x - R - X0) / STEP), 0, GX - 1), i1 = clamp(Math.ceil((x + R - X0) / STEP), 0, GX - 1), j0 = clamp(Math.floor((z - R - Z0) / STEP), 0, GZ - 1), j1 = clamp(Math.ceil((z + R - Z0) / STEP), 0, GZ - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = X0 + i * STEP - x, pz = Z0 + j * STEP - z, al = Math.abs(px * dz - pz * dx), fw = px * dx + pz * dz;
      if (al > w || fw > .32 || fw < -.4) continue;
      const k = j * GX + i; if (!this.inside(k, -.6)) continue; // a little past the rim, so no fringe is left
      if (al > w * .985) continue;
      const h = m[k] + f[k], to = s.base[k] - ramp * (depth * (1 - ss(w * .72, w, al)) + (px * ax + pz * az) * tilt); if (h <= to) continue;
      // the blade tends to ride along the muscle, so it bites meat less than fat
      const m0 = s.meat0[k], floor = Math.max(.4, m0 - Math.max(0, m0 - to) * .12), cm = Math.max(0, m[k] - floor); let cf = Math.min(h - to, f[k]);
      // the last 6 mm of the fat cap is firm: the blade skims it, so overlapping passes do not strip it bare
      if (s.side === 1) { const f0 = s.fat0[k], left = f0 - (h0(s, k) - to), firm = Math.min(f0, .62); if (left < firm) cf = Math.min(cf, Math.max(0, f[k] - Math.max(0, firm - (firm - left) * .22))); }
      if (cf + cm <= 0) continue;
      f[k] -= cf; m[k] -= cm; if (this.inside(k)) { fa += cf; me += cm; }
    }
    s.fat += fa * CC; s.meat += me * CC;
    return { fat: fa * CC, meat: me * CC };
  }

  // ---------- straight cuts ----------
  lineFrom(p, q) {
    let nx = -(q.z - p.z), nz = q.x - p.x; const l = Math.hypot(nx, nz); nx /= l; nz /= l; let c = nx * p.x + nz * p.z;
    if (c < 0) { nx = -nx; nz = -nz; c = -c; } return { nx, nz, c };
  }
  limit(r, L) {
    const o = r.slice();
    for (let i = 0; i < N; i++) { const t = i / N * TAU, d = L.nx * Math.cos(t) + L.nz * Math.sin(t); if (d > 1e-4) o[i] = Math.min(o[i], Math.max(L.c / d, .5)); }
    return o;
  }
  area(r) { let a = 0; for (let i = 0; i < N; i++) a += r[i] * r[i]; return a * Math.PI / N; }
  overlap(r, over) { let a = 0; for (let i = 0; i < N; i++) if (r[i] > over[i]) a += r[i] * r[i] - over[i] * over[i]; return a * Math.PI / N; }
  chord(L) { // the two ends of a cut line inside the outline
    const tx = -L.nz, tz = L.nx; let a = null, b = null;
    for (let s = -40; s <= 40; s += .2) if (this.within(L.nx * L.c + tx * s, L.nz * L.c + tz * s)) { a ??= s; b = s; }
    return a === null ? null : { a: { x: L.nx * L.c + tx * a, z: L.nz * L.c + tz * a }, b: { x: L.nx * L.c + tx * b, z: L.nz * L.c + tz * b }, len: b - a };
  }
  slice(L) {
    this.save();
    const old = this.r.slice(), now = this.limit(this.r, L); let first = -1, count = 0;
    for (let i = 0; i < N; i++) if (old[i] - now[i] > .03) { count++; if (first < 0 && old[(i + N - 1) % N] - now[(i + N - 1) % N] <= .03) first = i; }
    if (first < 0) return null;
    const a = (first + N - 1) % N, n = count + 1, piece = new THREE.Group(), body = new THREE.Group();
    const add = (g, m) => { const o = new THREE.Mesh(g, this.mats[m]); o.castShadow = o.receiveShadow = true; body.add(o); };
    add(this.surfaceGeo(0, a, n, now, old, 4), 0); add(this.surfaceGeo(1, a, n, now, old, 4), 1); add(this.wallGeo(old, a, n, 1), 2); add(this.wallGeo(now, a, n, -1), 2);
    let cx = 0, cz = 0; for (let i = 0; i <= n; i++) { const j = (a + i) % N, t = j / N * TAU, r = (old[j] + now[j]) / 2; cx += Math.cos(t) * r; cz += Math.sin(t) * r; }
    cx /= n + 1; cz /= n + 1; body.position.set(-cx, 0, -cz); piece.add(body); piece.position.set(cx, 0, cz);
    piece.userData.normal = L; this.r = now; this.rebuild(); return piece;
  }

  // ---------- undo ----------
  save() { this.history.push({ meat: this.meat.map(a => a.slice()), fat: this.fat.map(a => a.slice()), r: this.r.slice() }); if (this.history.length > 12) this.history.shift(); }
  undo() { const h = this.history.pop(); if (!h) return false; this.meat = h.meat; this.fat = h.fat; this.r = h.r; this.sync(0); this.sync(1); this.rebuild(); return true; }

  // ---------- measuring ----------
  weight() { let m = 0, f = 0; for (let k = 0; k < CELLS; k++) if (this.inside(k)) { m += this.meat[0][k] + this.meat[1][k]; f += this.fat[0][k] + this.fat[1][k]; } return (m * MEAT + f * FAT) * CC; }
  ideal(list) { return list.reduce((r, L) => this.limit(r, L), this.r0); }
  progress(step) {
    if (step === 'under') return (this.progress(0) + this.progress(1)) / 2;
    if (step === 0 || step === 1) { // underside skin, then the hard kernel
      let a = 0, b = 0; const keep = step ? .3 : .05;
      for (let k = 0; k < CELLS; k++) if (!!this.lump[k] === !!step && this.inside(k)) { a += Math.max(0, this.fat0[0][k] - keep); b += Math.max(0, this.fat[0][k] - keep); }
      return 1 - b / a;
    }
    if (step === 2 || step === 3) { const L = this.ideal(step === 2 ? TARGETS.sides : TARGETS.corners); return 1 - this.overlap(this.r, L) / this.overlap(this.r0, L); }
    return this.cap().even;
  }
  cap() { // fat cap: how much of it is close to 6 mm
    let n = 0, sum = 0, good = 0, thick = 0, bare = 0, mm = 0;
    for (let k = 0; k < CELLS; k++) if (this.inside(k, 1.3)) {
      const t = this.fat[1][k] * 10; n++; mm += t; const s = t < 3.5 ? clamp(t / 3.5, 0, 1) : t > 9 ? clamp(1 - (t - 9) / 6, 0, 1) : 1;
      sum += s; if (s === 1) good++; else if (t > 9) thick++; else if (t < 2) bare++;
    }
    return { even: sum / n, good: good / n, thick: thick / n, bare: bare / n, mm: mm / n };
  }
  lost() { // good meat gone, in grams: gouges plus cutting inside the lines
    const id = this.ideal([...TARGETS.sides, ...TARGETS.corners]); let g = 0, o = 0;
    for (let k = 0; k < CELLS; k++) {
      if (this.inside(k)) g += this.meat0[0][k] - this.meat[0][k] + this.meat0[1][k] - this.meat[1][k];
      else if (this.cr[k] < this.rAt(id, this.ct[k]) - .5) o += this.meat0[0][k] + this.meat0[1][k];
    }
    return { gouge: g * CC * MEAT, over: o * CC * MEAT, total: (g + o) * CC * MEAT };
  }
  score() {
    const soft = v => clamp((v - .25) / .65, 0, 1), cap = this.cap(), lost = this.lost(), p = [0, 1, 2, 3].map(i => this.progress(i));
    const parts = {
      cap: Math.round(35 * clamp((cap.even - .2) / .65, 0, 1)),
      hard: Math.round(25 * (soft(p[0]) * .4 + soft(p[1]) * .6)),
      shape: Math.round(20 * (soft(p[2]) * .65 + soft(p[3]) * .35)),
      meat: Math.round(20 * clamp(1 - (lost.total - 100) / 900, 0, 1)),
    };
    const did = clamp((this.start - this.weight()) / 500, 0, 1); parts.meat = Math.round(parts.meat * did); // no reward for not cutting
    return { total: parts.cap + parts.hard + parts.shape + parts.meat, parts, cap, lost, p };
  }
}
