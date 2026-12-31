// The fish: one real barramundi mesh that can lie on either side, lose its scales, open along the belly and be emptied.
// Lengths are in cm. In its own straight shape, x runs from the nose (-18.7) to the tail (19), +z is the belly, +y is side one.
import * as THREE from 'three';
import { V, clamp, lerp, ss, scene, mesh, phys, lit, NOISE, STATIC, texture, bytes } from '../../shared/stage.js';
const here = f => new URL('assets/' + f, import.meta.url).href;
const [fc, fn, fo, model] = await Promise.all([texture(here('fish_c.jpg'), 1, 0), texture(here('fish_n.jpg'), 0, 0), texture(here('fish_orm.jpg'), 0, 0), import('./assets/fish-model.js').then(m => bytes(m.default))]);
for (const t of [fc, fn, fo]) { t.flipY = false; t.needsUpdate = true; }
const [NV, NI] = new Uint32Array(model, 0, 2), RAW = new Float32Array(model, 8, NV * 9), INDEX = new Uint32Array(model, 8 + NV * 36, NI), HW = 133, HH = 61, HM = new Float32Array(model, 8 + NV * 36 + NI * 4, HW * HH * 2), LINE = new Float32Array(model, 8 + NV * 36 + NI * 4 + HW * HH * 8, 256);
const line = (k, x) => { const f = clamp((x + 19) / 38, 0, 1) * 63, i = Math.min(62, f | 0); return lerp(LINE[k * 64 + i], LINE[k * 64 + i + 1], f - i); };
export const belly = x => line(1, x); // where the belly edge runs
const top = (x, z, side = 0) => { const a = clamp((x + 19) / 33, 0, 1) * (HW - 1), b = clamp((z + 7.6) / 15, 0, 1) * (HH - 1), i = Math.min(HW - 2, a | 0), j = Math.min(HH - 2, b | 0), o = side * HW * HH, g = (p, q) => HM[o + q * HW + p]; return lerp(lerp(g(i, j), g(i + 1, j), a - i), lerp(g(i, j + 1), g(i + 1, j + 1), a - i), b - j); };
export const X0 = -9.8, X1 = 3.6, BINS = 64, M = 512; const ROOF = -.7;
const bin = x => (x - X0) / (X1 - X0), envelope = u => u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(Math.PI * u), .5);
// where a spot on the fish falls in its picture, for each side
const FIT = [0, 1].map(sd => { const fit = (g, h) => { let n = 0, a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < NV; i++) { const r = i * 9, f = RAW[r + 8]; if (f !== (sd ? 0 : 1)) continue; const x = RAW[r + g], y = RAW[r + h]; n++; a += x; b += y; c += x * x; d += x * y; } const k = (n * d - a * b) / (n * c - a * a); return [k, (b - k * a) / n]; }; return [...fit(0, 5), ...fit(2, 6)]; });
const uvAt = (x, z, sd) => [FIT[sd][0] * x + FIT[sd][1], FIT[sd][2] * z + FIT[sd][3]], xzAt = (u, v, sd) => [(u - FIT[sd][1]) / FIT[sd][0], (v - FIT[sd][3]) / FIT[sd][2]];
const gillEdge = t => 1.99 * Math.pow(t, .35) * Math.pow(1 - t, .75), GILL = { u: .180, w: .105, v: .2148, h: .1402 }; // the gill cover's outline in the picture
const grid = (a, b) => { const idx = []; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = i * (b + 1) + j, q = p + b + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); } return idx; };
const E = new THREE.Euler(), Q = new THREE.Quaternion();
// which pixels carry scales that count
const CAN = new Uint8Array(M * M); { const c = document.createElement('canvas'); c.width = c.height = M; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(fo.image, 0, 0, M, M); const d = x.getImageData(0, 0, M, M).data; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const u = i / M, v = j < M / 2 ? j / M : 1.0045 - j / M, t = (v - GILL.v) / GILL.h, edge = t > 0 && t < 1 ? Math.max(.2, GILL.u + GILL.w * gillEdge(t) + .006) : v < .2 ? .215 : .2; if (u > edge && u < .79 && d[(j * M + i) * 4 + 2] > 60) CAN[j * M + i] = j < M / 2 ? 1 : 2; } }

// wet flesh: two colours, veins, a soft bumpy surface
export function flesh(a, b, vein, { rough = .3, ao = '1.', scale = 1, amount = .5, bump = .5, code = '', head = '', uni = {}, coat = .8 } = {}) {
  const m = phys({ color: '#fff', roughness: rough, clearcoat: coat, clearcoatRoughness: .14, side: THREE.DoubleSide }), col = c => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=aP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; ${head}\n${NOISE}\nfloat n3(vec3 p){ return (vn(p.xy)+vn(p.yz+17.)+vn(p.zx+31.))/3.; }`)
      .replace('#include <map_fragment>', `vec3 sp=vP*${scale.toFixed(2)}; float n1=n3(sp*1.3), n2=n3(sp*4.1+5.), n4=n3(sp*13.); diffuseColor.rgb=mix(${col(a)},${col(b)},smoothstep(.32,.68,n1*.6+n2*.4))*(.86+.28*n4);
float ve=1.-smoothstep(.0,.055,abs(n3(sp*1.7+9.)-.5)); ve*=smoothstep(.4,.6,n3(sp*.9+3.)); diffuseColor.rgb=mix(diffuseColor.rgb,${col(vein)},ve*${amount.toFixed(2)}); ${code}`)
      .replace('#include <normal_fragment_maps>', `{ float hb=(n3(vP*2.6)*.5+n3(vP*8.)*.18)*${bump.toFixed(2)}; vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition), r1=cross(dpy,normal), r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 g=sign(dt)*(dFdx(hb)*r1+dFdy(hb)*r2); normal=normalize(abs(dt)*normal-g*.55); }`);
  }; return lit(m, null, ao);
}
// Finding the spot under the pointer, fast. Folding and turning never move a point along x, so triangles are sorted by x once
// and only the few in reach of the ray are tested.
function quick(o) {
  const g = o.geometry, idx = g.index.array, P = g.attributes.position, n = 80, lo = -20, step = .5, bins = Array.from({ length: n }, () => []), X = o.userData.x || (i => P.getX(i)); for (let t = 0; t < idx.length; t += 3) { const a = X(idx[t]), b = X(idx[t + 1]), c = X(idx[t + 2]), i0 = clamp((Math.min(a, b, c) - lo) / step | 0, 0, n - 1), i1 = clamp((Math.max(a, b, c) - lo) / step | 0, 0, n - 1); for (let i = i0; i <= i1; i++) bins[i].push(t); }
  const inv = new THREE.Matrix4(), ray = new THREE.Ray(), box = new THREE.Box3(V(-20, -9, -10), V(20, 9, 10)), A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0), h = V(0, 0, 0), p0 = V(0, 0, 0), dir = V(0, 0, 0), q = V(0, 0, 0);
  o.raycast = (rc, out) => {
    if (!o.visible) return; ray.copy(rc.ray).applyMatrix4(inv.copy(o.matrixWorld).invert()); if (!ray.intersectBox(box, p0)) return; dir.copy(ray.direction); q.copy(p0).addScaledVector(dir, -100); const back = new THREE.Ray(p0.clone().addScaledVector(dir, 60), dir.clone().negate()); if (!back.intersectBox(box, q)) q.copy(p0); if (box.containsPoint(ray.origin)) p0.copy(ray.origin);
    const i0 = clamp((Math.min(p0.x, q.x) - lo) / step - .1 | 0, 0, n - 1), i1 = clamp((Math.max(p0.x, q.x) - lo) / step + .1 | 0, 0, n - 1); let best = 1e9, f = null;
    for (let i = i0; i <= i1; i++) for (const t of bins[i]) { A.fromBufferAttribute(P, idx[t]); B.fromBufferAttribute(P, idx[t + 1]); C.fromBufferAttribute(P, idx[t + 2]); if (!ray.intersectTriangle(A, B, C, false, h)) continue; const d = h.distanceToSquared(ray.origin); if (d < best) { best = d; f ||= { p: V(0, 0, 0) }; f.t = t; f.p.copy(h); } }
    if (!f) return; const a = idx[f.t], b = idx[f.t + 1], c = idx[f.t + 2]; A.fromBufferAttribute(P, a); B.fromBufferAttribute(P, b); C.fromBufferAttribute(P, c); const w = THREE.Triangle.getBarycoord(f.p, A, B, C, V(0, 0, 0)) || V(1, 0, 0), N = g.attributes.normal, m = V(0, 0, 0); [a, b, c].forEach((v, i) => m.addScaledVector(q.fromBufferAttribute(N, v), w.getComponent(i))); const point = f.p.applyMatrix4(o.matrixWorld);
    out.push({ distance: rc.ray.origin.distanceTo(point), point, object: o, face: { a, b, c }, barycoord: w, normal: m.normalize() });
  };
}
const tagged = g => { g.setAttribute('aP', g.attributes.position.clone()); return g; };

export class Fish {
  constructor() {
    this.group = new THREE.Group(); this.gap = 0; this.roll = 0; this.stray = this.strokes = 0;
    this.cut = new Float32Array(BINS); this.blood = new Float32Array(BINS).fill(1); this.mask = new Uint8Array(M * M).fill(255); this.count = [0, 0, 0]; this.gone = [0, 0, 0]; for (const c of CAN) this.count[c]++;
    const data = (a, w, h) => { const t = new THREE.DataTexture(a, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    this.uni = { uMask: { value: data(this.mask, M, M) }, uBlood: { value: data(new Uint8Array(BINS).fill(255), BINS, 1) }, uBile: { value: 0 }, uGill: { value: 0 }, uOpen: { value: 0 }, uIn: { value: 1 } };
    this.geo = this.makeGeo(); this.mat = this.skin(); this.body = mesh(this.geo, this.mat, this.group); this.body.castShadow = false;
    this.ghost = new THREE.Mesh(this.makeGeo(), new THREE.MeshBasicMaterial()); this.ghost.layers.set(STATIC); scene.add(this.ghost);
    this.inside(); this.eyes(); this.vent = mesh(tagged(new THREE.SphereGeometry(1, 28, 18).scale(.42, .26, .2)), flesh('#a04a45', '#84302f', '#4a0c10', { bump: .8 }), this.group); this.vent.castShadow = false; this.gills(); this.guts(); this.shape(); this.lining.userData.x = i => this.cave.C[i * 3]; quick(this.body); quick(this.lining);
  }
  makeGeo() { const g = new THREE.BufferGeometry(), uv = new Float32Array(NV * 2); for (let i = 0; i < NV; i++) { uv[i * 2] = RAW[i * 9 + 5]; uv[i * 2 + 1] = RAW[i * 9 + 6]; } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NV * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NV * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(INDEX, 1)); g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 26); return g; }

  // ---------- pose ----------
  open(x) { const u = bin(x); if (u <= 0 || u >= 1) return 0; const f = clamp(u * BINS - .5, 0, BINS - 1), i = Math.min(BINS - 2, f | 0), c = lerp(this.cut[i], this.cut[i + 1], f - i); return envelope(u) * ss(.3, .95, c) * this.gap; }
  sag(x, a, b) { return line(2, x) * a + line(3, x) * b; }
  // folds the belly walls back: p is a spot in the straight shape, side 0 is the upper wall
  fold(p, side, o) { if (o <= 0) return p; const zb = belly(p.x), hz = lerp(zb, ROOF, .66), t = (p.z - hz) / (zb - hz); if (t <= 0) return p; const hy = (side ? -1 : 1) * top(p.x, hz, side) * .8, an = (side ? -.42 : 1.22) * o * Math.pow(Math.min(t, 1), .75), c = Math.cos(an), s = Math.sin(an), y = p.y - hy, z = p.z - hz; p.y = hy + y * c + z * s; p.z = hz + z * c - y * s; return p; }
  weights(r) { const c = Math.cos(r); return [ss(.5, .97, c), ss(.5, .97, -c)]; }
  shapeGeo(g, roll, gapped) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, [a, b] = this.weights(roll), c = Math.cos(roll), s = Math.sin(roll), p = V(0, 0, 0); let low = 99; const keep = this.gap; if (gapped !== undefined) this.gap = gapped;
    for (let i = 0; i < NV; i++) { const r = i * 9, f = RAW[r + 8], side = f & 1 ? 0 : 1; p.set(RAW[r], RAW[r + 1], RAW[r + 2]); if (this.gap > 0 && p.x > X0 && p.x < X1) this.fold(p, side, this.open(p.x)); const y = p.y + (RAW[r + 3] - RAW[r + 1]) * a + (RAW[r + 4] - RAW[r + 1]) * b; P[i * 3] = p.x; P[i * 3 + 1] = y; P[i * 3 + 2] = p.z; if (!(f & 6)) low = Math.min(low, y * c - p.z * s); }
    const lift = -low - .14, F = .5; // the board pushes back: nothing passes through it
    for (let i = 0; i < NV; i++) { const k = i * 3, h = P[k + 1] * c - P[k + 2] * s + lift; if (h < F) { const d = F * Math.exp((h - F) / F) - h; P[k + 1] += d * c; P[k + 2] -= d * s; } }
    // smooth normals, joined across the picture's seams except along an open cut
    const A = this.acc ||= new Float32Array(NV * 3), W = this.weld ||= Uint32Array.from({ length: NV }, (_, i) => RAW[i * 9 + 7]); A.fill(0); N.fill(0);
    for (let i = 0; i < NI; i += 3) { const x = INDEX[i] * 3, y = INDEX[i + 1] * 3, z = INDEX[i + 2] * 3, ax = P[y] - P[x], ay = P[y + 1] - P[x + 1], az = P[y + 2] - P[x + 2], bx = P[z] - P[x], by = P[z + 1] - P[x + 1], bz = P[z + 2] - P[x + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; for (const v of [x, y, z]) { A[v] += nx; A[v + 1] += ny; A[v + 2] += nz; } }
    const T = this.tot ||= new Float32Array(NV * 3); T.fill(0); for (let i = 0; i < NV; i++) { const w = W[i] * 3; T[w] += A[i * 3]; T[w + 1] += A[i * 3 + 1]; T[w + 2] += A[i * 3 + 2]; }
    for (let i = 0; i < NV; i++) { const x = RAW[i * 9], sp = this.gap > 0 && RAW[i * 9 + 2] > 3 && this.open(x) > .02, w = (sp ? i : W[i]) * 3, S = sp ? A : T, l = Math.hypot(S[w], S[w + 1], S[w + 2]) || 1; N[i * 3] = S[w] / l; N[i * 3 + 1] = S[w + 1] / l; N[i * 3 + 2] = S[w + 2] / l; }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; this.gap = keep; return lift;
  }
  shape() {
    const r = this.roll; this.group.rotation.x = r; this.group.position.y = this.lift = this.shapeGeo(this.geo, r); const [a, b] = this.weights(r); let any = 0;
    { // lining and cut edge follow the same folds
      const { C, A, B } = this.cave, L = this.lining.geometry.attributes.position.array, R = this.rim.geometry.attributes.position.array, p = V(0, 0, 0); let k = 0, m = 0;
      for (let i = 0; i <= A; i++) { const x = lerp(X0, X1, i / A), o = this.open(x), dy = this.sag(x, a, b), zb = belly(x); any = Math.max(any, o);
        for (let j = 0; j <= B; j++, k += 3) { p.fromArray(C, k); this.fold(p, j <= B / 2 ? 0 : 1, o); L[k] = p.x; L[k + 1] = p.y + dy; L[k + 2] = p.z; }
        for (const sd of [0, 1]) for (let j = 0; j <= 4; j++, m += 3) { const t = j / 4, sg = sd ? -1 : 1, q = i * (B + 1) * 3 + (sd ? B * 3 : 0); p.set(x, lerp(sg * .02, C[q + 1], t) + 0, lerp(zb + .03, C[q + 2], t) + .10 * Math.sin(Math.PI * t)); this.fold(p, sd, o); R[m] = p.x; R[m + 1] = p.y + dy; R[m + 2] = p.z; } }
      for (const g of [this.lining.geometry, this.rim.geometry]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } this.lining.visible = this.rim.visible = any > .01;
    }
    this.uni.uOpen.value = any; const P = this.geo.attributes.position, N = this.geo.attributes.normal, n = V(0, 0, 0), up = V(0, 1, 0);
    for (const e of this.eye) { n.fromBufferAttribute(N, e.k); e.o.position.fromBufferAttribute(P, e.k).addScaledVector(n, -.1); e.o.quaternion.setFromUnitVectors(up, n); }
    this.vent.position.copy(this.at(X1 + .15, 0, belly(X1 + .15) - .06)); this.gutsAll.position.y = this.sag(-4, a, b); this.gillAll.position.y = this.sag(-11, a, b);
  }
  // the pose to come, for the stored shadows
  foresee(roll, gap) { this.ghost.rotation.x = roll; this.ghost.position.y = this.shapeGeo(this.ghost.geometry, roll, gap); return this.ghost; }
  at(x, y, z) { const [a, b] = this.weights(this.roll); return V(x, y + this.sag(x, a, b), z); } // a spot of the straight shape as it lies now
  true(h) { // the spot under the pointer, in the straight shape
    const g = h.object.geometry, S = h.object === this.body ? i => [RAW[i * 9], RAW[i * 9 + 1], RAW[i * 9 + 2]] : i => { const s = h.object.userData.src; return [s[i * 3], s[i * 3 + 1], s[i * 3 + 2]]; }, o = V(0, 0, 0); if (h.object !== this.body && !h.object.userData.src) return null;
    [h.face.a, h.face.b, h.face.c].forEach((v, i) => { const w = h.barycoord.getComponent(i), p = S(v); o.x += p[0] * w; o.y += p[1] * w; o.z += p[2] * w; }); return o;
  }

  // ---------- skin ----------
  skin(cover) {
    const m = phys({ map: fc, normalMap: fn, normalScale: new THREE.Vector2(1.25, 1.25), roughnessMap: fo, metalnessMap: fo, aoMap: fo, roughness: 1, metalness: .62, clearcoat: .7, clearcoatRoughness: .16, iridescence: .22, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420], side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uMask = this.uni.uMask; s.uniforms.uGill = this.uni.uGill;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uMask; uniform float uGill; float gBare=0., gRim=0., gCell=.5;\n${NOISE}
float bareAt(vec2 u){ vec2 g=u/vec2(.0165,.0215); g.y+=.5*mod(floor(g.x),2.); vec2 c=floor(g); gCell=h21(c); vec2 o=c+.5; o.y-=.5*mod(c.x,2.); return 1.-smoothstep(.3,.62,texture2D(uMask,o*vec2(.0165,.0215)).r+(gCell-.5)*.25); }`)
        .replace('#include <map_fragment>', `${cover ? '' : `if(uGill>.5&&vMapUv.x<.3){ float t=(vMapUv.y-${GILL.v})/${GILL.h}; if(t>.0&&t<1.&&vMapUv.x>${GILL.u}00+.004){ float w=1.99*pow(t,.35)*pow(1.-t,.75)*${GILL.w}; if(vMapUv.x-${GILL.u}00<w-.002) discard; } }`}
gBare=bareAt(vMapUv+.0035*(vec2(vn(vMapUv*170.),vn(vMapUv*170.+9.))-.5)); float cell=gCell; gRim=gBare*(1.-bareAt(vMapUv+vec2(.0045,0.))); gCell=cell;
vec3 scaly=texture2D(map,vMapUv).rgb, soft=texture2D(map,vMapUv,4.2).rgb; scaly*=mix(.86,1.16,cell); float fine=vn(vMapUv*vec2(900.,420.));
vec3 bare=mix(soft,vec3(dot(soft,vec3(.33))),.22)*vec3(1.10,1.0,.97)*(.93+.14*fine)+vec3(.018,.008,.008); diffuseColor.rgb*=mix(scaly,bare,gBare)*(1.-.35*gRim);
bool inner=!gl_FrontFacing&&texture2D(metalnessMap,vMapUv).b>.06; if(inner) diffuseColor.rgb=${cover ? 'vec3(.30,.09,.075)' : 'vec3(.40,.19,.15)'}*(.8+.4*fine);`)
        .replace('#include <normal_fragment_maps>', `vec3 smoothN=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,smoothN,inner?1.:gBare*.74));`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat fin=smoothstep(.12,.0,texture2D(metalnessMap,vMetalnessMapUv).b); roughnessFactor=mix(roughnessFactor*mix(.85,1.15,gCell),.36,gBare); roughnessFactor=mix(roughnessFactor,.55,fin);`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=mix(1.,.3,fin);')
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor*=mix(1.,.55,gBare); if(inner) metalnessFactor=0.;`);
    }; return lit(m, cover ? null : 'fish');
  }
  eyes() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [s, col] of [[0, '#020304'], [.44, '#04060a'], [.49, '#6b4f1c'], [.56, '#b99a4c'], [.72, '#8d7f58'], [.86, '#3b3a30'], [1, '#15181a']]) g.addColorStop(s, col); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.globalAlpha = .16; for (let i = 0; i < 150; i++) { const a = Math.random() * 7; x.strokeStyle = i % 2 ? '#fff0c0' : '#1a1206'; x.beginPath(); x.moveTo(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62); x.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const q = new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0, Math.PI / 2), u = q.attributes.uv, w = q.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, w.getX(i) / 2 + .5, w.getZ(i) / 2 + .5); const m = lit(phys({ map: t, roughness: .35, clearcoat: 1, clearcoatRoughness: .02 }));
    this.eye = [[.0963, .2475], [.0985, .757]].map(([a, b]) => { let best = 9, k = 0; for (let i = 0; i < NV; i++) { const d = Math.hypot(RAW[i * 9 + 5] - a, RAW[i * 9 + 6] - b); if (d < best) { best = d; k = i; } } const o = mesh(q, m, this.group); o.castShadow = false; o.scale.set(.66, .3, .66); return { k, o }; });
  }

  // ---------- inside ----------
  inside() {
    const A = 72, B = 40, C = new Float32Array((A + 1) * (B + 1) * 3), S = new Float32Array((A + 1) * (B + 1) * 3); let k = 0;
    for (let i = 0; i <= A; i++) { const x = lerp(X0, X1, i / A), u = i / A, e = Math.max(.03, envelope(clamp(u, .001, .999))), zb = belly(x), zi = zb - .42, zr = lerp(zi - .3, ROOF, Math.min(1, e * 1.1));
      for (let j = 0; j <= B; j++, k += 3) { const w = j / B, h = Math.abs(w - .5) * 2, sd = w <= .5 ? 0 : 1, q = Math.pow(h, 1.15), z = lerp(zr, zi, q), t = Math.max(.07, (top(x, z, sd) - .42 - .75 * (1 - q)) * Math.sqrt(Math.min(1, q / .34)) * Math.min(1, e * 1.15)); C[k] = x; C[k + 1] = (sd ? -1 : 1) * t * (h < .02 ? 0 : 1); C[k + 2] = z; S[k] = x; S[k + 1] = w; } }
    this.cave = { C, A, B }; const geo = (n, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 26); return g; };
    const L = geo((A + 1) * (B + 1), grid(A, B)); L.setAttribute('aP', new THREE.BufferAttribute(C, 3)); L.setAttribute('aS', new THREE.BufferAttribute(S, 3));
    const lin = flesh('#a8675d', '#c48c7e', '#701c1e', { rough: .3, amount: .38, bump: .35, scale: 1.1, uni: { uBlood: this.uni.uBlood, uBile: this.uni.uBile, uOpen: this.uni.uOpen }, ao: 'mix(.3,1.,uOpen)*mix(.42,1.,smoothstep(.0,.8,abs(vS.y-.5)*2.))', head: 'uniform sampler2D uBlood; uniform float uBile,uOpen; varying vec3 vS;',
      code: `float h=abs(vS.y-.5)*2., rib=abs(fract(vS.x*.62+h*.9)-.5)*2.; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.48,.41),(1.-smoothstep(.10,.34,rib))*smoothstep(.12,.3,h)*(1.-smoothstep(.62,.86,h))*.55);
float film=smoothstep(.45,.75,n3(vP*vec3(.5,1.3,1.3)+2.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.52,.55),film*.35*smoothstep(.2,.6,h));
float bone=1.-smoothstep(.02,.10,h); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.45,.36)*(.8+.2*smoothstep(.2,.5,abs(fract(vS.x*1.1)-.5))),bone);
float bl=texture2D(uBlood,vec2((vS.x+${(-X0).toFixed(2)})/${(X1 - X0).toFixed(2)},.5)).r, w=.17*smoothstep(.03,.75,bl)*(.75+.5*n3(vP*2.3)); float band=(1.-smoothstep(w*.72,w+.012,h))*step(.004,w); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.035,.003,.003),vec3(.085,.008,.007),n2),band); diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.42,.38),(1.-smoothstep(.1,.34,h))*bl*.8);
float gb=length((vec2(vS.x,h*4.)-vec2(-6.2,2.2))/vec2(2.7,1.5))+.35*(n3(vP*1.6)-.5); diffuseColor.rgb*=.66; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.09,.01),uBile*.75*(1.-smoothstep(.7,1.,gb)));` });
    const was = lin.onBeforeCompile; lin.onBeforeCompile = (s, r) => { was(s, r); s.vertexShader = s.vertexShader.replace('attribute vec3 aP;', 'attribute vec3 aP; attribute vec3 aS; varying vec3 vS;').replace('vP=aP;', 'vP=aP; vS=aS;'); };
    this.lining = mesh(L, lin, this.group); this.lining.castShadow = false; this.lining.userData.src = C;
    const idx = [], w = 10; for (let i = 0; i < A; i++) for (const o of [0, 5]) for (let j = 0; j < 4; j++) { const p = i * w + o + j, q = p + w; idx.push(p, p + 1, q, q, p + 1, q + 1); } const R = geo((A + 1) * w, idx), rp = new Float32Array((A + 1) * w * 3); for (let i = 0; i <= A; i++) for (let j = 0; j < w; j++) { rp[(i * w + j) * 3] = lerp(X0, X1, i / A) * 1.4; rp[(i * w + j) * 3 + 1] = j * .4; } R.setAttribute('aP', new THREE.BufferAttribute(rp, 3));
    this.rim = mesh(R, flesh('#cf9a8b', '#b87265', '#a03434', { amount: .4, rough: .32, bump: .3 }), this.group); this.rim.castShadow = false;
  }
  guts() {
    const G = this.gutsAll = new THREE.Group(); this.group.add(G); this.parts = []; const uIn = this.uni.uIn, ball = new THREE.SphereGeometry(1, 48, 34);
    const lump = (g, k = .16, f = 1.1, sd = 0) => { const p = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0), m = V(0, 0, 0), nz = (x, y, z) => Math.sin(x * f + sd) * Math.cos(y * f * 1.3 + sd * 2) + Math.sin(z * f * 1.7 + x * f * .6 + sd) * .6; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); v.addScaledVector(m, k * nz(v.x, v.y, v.z)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return tagged(g); };
    const blob = (x, y, z, a, b, c, k, sd, f = 1.1) => lump(ball.clone().scale(a, b, c).translate(x, y, z), k, f, sd), pipe = (pts, r, n = 220) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 16);
    const part = (name, m, rate, geos) => { const g = new THREE.Group(); for (const q of geos) { const o = mesh(q, m, g); o.castShadow = false; } G.add(g); this.parts.push({ name, g, rate, state: 'in', off: V(0, 0, 0) }); return g; };
    const opt = o => ({ ao: 'mix(1.,.72,uIn)', head: 'uniform float uIn;', uni: { uIn }, ...o });
    const gut = flesh('#a96b55', '#8f4f41', '#5c1416', opt({ amount: .65, rough: .26, scale: 1.2 })), fat = flesh('#cdb084', '#bd9466', '#b5574b', opt({ amount: .25, rough: .4 })), sac = flesh('#b57a6b', '#a05a50', '#641619', opt({ amount: .7, rough: .24, scale: 1.1 })), liver = flesh('#3d0f0b', '#551811', '#220605', opt({ amount: .4, rough: .2, scale: .9, coat: 1 })), bile = flesh('#0c1506', '#182509', '#070d03', opt({ amount: .2, rough: .1, coat: 1 }));
    const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80; pts.push(V(-4.6 + 6.6 * t + .5 * Math.sin(t * 9), .75 + .55 * Math.sin(t * 21) - .8 * t, 2.7 + (1.35 - .55 * t) * Math.sin(t * 18))); }
    part('coil', gut, 6, [lump(pipe(pts, .43, 260), .05, 3), tagged(ball.clone().scale(.43, .43, .43).translate(pts[80].x, pts[80].y, pts[80].z)), tagged(ball.clone().scale(.43, .43, .43).translate(pts[0].x, pts[0].y, pts[0].z))]).children; this.parts[0].g.add(mesh(blob(-1.2, .1, 2.2, 1.9, .5, 1.1, .16, 2, 2.4), fat, this.parts[0].g));
    part('stomach', sac, 9, [blob(-4.6, -.75, 2.3, 2.7, 1.05, 1.35, .13, 1), blob(-2.1, -.9, 3.0, 1.2, .7, .75, .08, 4)]);
    part('liver', liver, 15, [blob(-7.0, .35, 3.1, 1.75, .95, 1.55, .12, 3), blob(-5.4, 1.0, 1.7, 1.9, .62, 1.0, .1, 6), blob(-7.2, -.7, 2.4, 1.2, .8, 1.2, .1, 8)]);
    part('gall', bile, 11, [blob(-4.5, 1.45, 3.1, .82, .5, .5, .03, 1)]); G.visible = false;
  }
  gills() {
    const G = this.gillAll = new THREE.Group(); this.group.add(G); const A = 26, B = 30, spot = (s, t) => { const f = gillEdge(clamp(t, .0004, .9996)); return xzAt(GILL.u + GILL.w * f * s, GILL.v + GILL.h * t, 0); };
    const sheet = (off, uvs) => { const pos = [], uv = []; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const s = i / A, t = lerp(.012, .988, j / B), [x, z] = spot(s, t); pos.push(x, top(x, z) + off(s, t), z); uv.push(...uvAt(x, z, 0)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(grid(A, B)); g.computeVertexNormals(); return tagged(g); };
    const [hx, hz] = spot(0, .5), pivot = this.cover = new THREE.Group(); this.home = V(hx, top(hx, hz) - .1, hz); pivot.position.copy(this.home); G.add(pivot);
    const c = mesh(sheet(() => .03, true), this.skin(true), pivot), under = mesh(sheet((s, t) => .03 - .3 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(s, Math.abs(t * 2 - 1)), 6)), .5) - .02), flesh('#b9564c', '#94332f', '#5d1014', { amount: .4, rough: .3 }), pivot); for (const o of [c, under]) { o.position.copy(this.home).negate(); o.castShadow = false; } pivot.visible = false;
    const bowl = (s, t) => { const e = Math.min(1, (1 - s) * 5, s * 9 + .15, t * 7, (1 - t) * 7); return -.06 - 1.9 * Math.pow(Math.max(0, e), .6); }; const bed = this.gillBed = mesh(sheet(bowl), flesh('#7a1c1c', '#561012', '#2c0506', { amount: .4, rough: .3, ao: '.5' }), G); bed.castShadow = false; bed.visible = false;
    // four arches, each a pale bar carrying two rows of fine red filaments
    const g = this.gill = new THREE.Group(); G.add(g); g.visible = false; this.gillOut = false; const uIn2 = this.uni.uIn2 = { value: 1 }, red = flesh('#3f0809', '#58100e', '#220304', { amount: .15, rough: .34, bump: .15, coat: 1, uni: { uIn2 }, ao: 'mix(1.,.8,uIn2)*mix(.45,1.,vP.y)', head: 'uniform float uIn2;', code: 'float st=abs(fract(vP.x*46.)-.5)*2.; diffuseColor.rgb*=mix(.42,1.25,smoothstep(.1,.75,st))*mix(.8,1.2,vP.y);' }), bar = flesh('#a5766a', '#8c5148', '#5a1717', { amount: .3, uni: { uIn2 }, ao: 'mix(1.,.7,uIn2)', head: 'uniform float uIn2;' });
    const ends = []; for (let n = 0; n < 4; n++) { const pts = []; for (let j = 0; j <= 24; j++) { const t = lerp(.13, .87, j / 24), s = .16 + n * .16 + .12 * Math.sin(Math.PI * j / 24), [x, z] = spot(s, t); pts.push(V(x, top(x, z) - .95 + .42 * Math.sin(Math.PI * j / 24) - n * .08, z)); } const cv = new THREE.CatmullRomCurve3(pts); mesh(tagged(new THREE.TubeGeometry(cv, 50, .15, 10)), bar, g).castShadow = false; if (n === 1) ends.push(pts[0].clone(), pts[24].clone());
      for (const [lx, ly] of [[.95, .42], [.80, .05]]) { const pos = [], ap = [], N = 120, K = 5; for (let i = 0; i <= N; i++) { const p = cv.getPoint(i / N), w = Math.pow(Math.sin(Math.PI * clamp(i / N, .02, .98)), .45) * (1 + .06 * Math.sin(i * 2.3)); for (let k = 0; k <= K; k++) { const f = k / K; pos.push(p.x + lx * w * f, p.y + ly * w * f + .16 * Math.sin(f * 2.6) , p.z); ap.push(i / N, f, n); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 3)); q.setIndex(grid(N, K)); q.computeVertexNormals(); mesh(q, red, g).castShadow = false; } }
    this.gillEnds = ends;
  }
  lift_(t) { this.cover.rotation.z = 1.15 * t; this.cover.position.copy(this.home).add(V(-.15 * t, .12 * t, 0)); } // opens the gill cover
  showGills(on) { this.uni.uGill.value = on ? 1 : 0; this.cover.visible = this.gillBed.visible = on; if (!this.gillOut) this.gill.visible = on; }

  // ---------- work ----------
  scrape(p, good) { // p in the straight shape; only strokes from tail to head lift the scales
    if (!good) return 0; const sd = p.y >= 0 ? 0 : 1, [u, v] = uvAt(p.x, p.z, sd), cx = u * M, cy = v * M, rx = 16, ry = 30; let off = 0;
    for (let j = Math.max(0, cy - ry | 0); j < Math.min(M, cy + ry); j++) for (let i = Math.max(0, cx - rx | 0); i < Math.min(M, cx + rx); i++) { const k = j * M + i; if (CAN[k] !== sd + 1 || !this.mask[k]) continue; const f = 1 - Math.max(Math.abs(i - cx) / rx, Math.abs(j - cy) / ry); if (f <= 0) continue; const was = this.mask[k], now = Math.max(0, was - 150 * Math.min(1, f * 2.2)); this.mask[k] = now; if (was > 100 && now <= 100) off++; }
    this.gone[sd + 1] += off; return off;
  }
  scaled(side) { const k = side > 0 ? 1 : 2; return Math.min(1, this.gone[k] / this.count[k] / .97); }
  slit(p, depth) { const off = Math.hypot(Math.max(0, belly(p.x) - p.z), p.y * .7), u = bin(p.x); if (off > 2.8) return null; const i0 = Math.floor(u * BINS); let hit = false; for (let i = i0 - 1; i <= i0 + 1; i++) if (i >= 0 && i < BINS) { hit = true; this.cut[i] = Math.min(1, this.cut[i] + (depth >= 4 ? 1 : .12)); } if (hit) { this.stray += off; this.strokes++; } return { x: p.x, hit }; }
  slitDone() { let d = 0; for (const c of this.cut) if (c > .8) d++; return d / BINS; }
  slitAll() { this.cut.fill(1); }
  rub(p, amount) { let got = 0; for (let i = 0; i < BINS; i++) { const d = Math.abs(lerp(X0, X1, (i + .5) / BINS) - p.x); if (d < 1.3) { const v = Math.max(0, this.blood[i] - amount * (1 - d / 2)); got += this.blood[i] - v; this.blood[i] = v; } } return got; }
  rubbed() { let n = 0, d = 0; for (let i = 5; i < BINS - 5; i++) { n++; d += 1 - clamp((this.blood[i] - .05) / .95, 0, 1); } return d / n; }
  sync() { this.uni.uMask.value.needsUpdate = true; const b = this.uni.uBlood.value; for (let i = 0; i < BINS; i++) b.image.data[i] = this.blood[i] * 255; b.needsUpdate = true; }
  dispose() { this.ghost.removeFromParent(); this.ghost.geometry.dispose(); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.uni.uMask.value.dispose(); this.uni.uBlood.value.dispose(); }
}
