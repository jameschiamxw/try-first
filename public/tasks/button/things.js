// The coat, buttons, needle, thread, matchstick and scissors. All made in code. Units are cm.
import * as THREE from 'three';
import { V, clamp, lerp, ss, scene, phys, mesh, pic } from './set.js';
export const R = 1.25, HOLE = .27, THICK = .3, DISH = .2, EDGE = 2.9, BACK = -.32, YARN = .032;
const Y = V(0, 1, 0), rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);

// ---------- cloth that can be lifted, pressed and puckered ----------
export const uni = { uLift: { value: 0 }, uPucker: { value: 0 }, uAt: { value: new THREE.Vector2() } };
const MOVE = `uniform float uLift,uPucker; uniform vec2 uAt;
float give(vec2 p){ vec2 q=p-uAt; float d=dot(q,q),a=atan(q.y,q.x); return uLift*exp(-d/2.6)+uPucker*(sin(a*7.+1.)*.075*d*exp(-d/2.4)-.10*exp(-d/1.1)); }`;
const moves = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + MOVE).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
 { float e=.03; vec2 p=position.xz; float g=give(p); vec2 dg=vec2(give(p+vec2(e,0.))-g,give(p+vec2(0.,e))-g)/e; objectNormal=normalize(objectNormal-vec3(dg.x,0.,dg.y)*objectNormal.y); }`).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y+=give(position.xz);'); }; m.customProgramCacheKey = () => 'cloth'; return m; };
export const give = (x, z) => { const d = (x - uni.uAt.value.x) ** 2 + (z - uni.uAt.value.y) ** 2; return uni.uLift.value * Math.exp(-d / 2.6); };
// Soft folds away from the work. The middle stays flat so the button sits true.
const fold = (x, z) => { const r = Math.hypot(x * .9, z * .8), k = ss(3.6, 8.5, r); return k * (.34 * Math.sin(x * .55 + z * .34 + 1.2) + .2 * Math.sin(z * .72 - x * .2) + .56) * (1 - .55 * ss(EDGE - 2.5, EDGE, x)) + .02 * Math.sin(x * 1.3 + z * .8) * (1 - k) * ss(1.2, 3, r); };
const SEAM = EDGE - .62, seam = x => -.055 * Math.exp(-(((x - SEAM) / .07) ** 2));
const [woolC, woolN, horn, paperC, paperN] = await Promise.all([pic('wool_c.jpg', 1), pic('wool_n.jpg'), pic('horn_c.jpg', 1), pic('paper_c.jpg', 1), pic('paper_n.jpg')]);
const wool = moves(phys({ map: woolC, normalMap: woolN, normalScale: new THREE.Vector2(1.1, 1.1), color: '#a88f9a', roughness: 1, sheen: .1, sheenRoughness: .55, sheenColor: new THREE.Color('#c98a9f'), envMapIntensity: .4 }));
export const coat = new THREE.Group(); scene.add(coat);
{
  const xs = []; for (let x = -17; x < EDGE - .17; x += Math.abs(x) < 2.2 ? .1 : x > SEAM - .3 ? .035 : .28) xs.push(x);
  const prof = []; let s = 0; const add = (x, y) => { if (prof.length) { const l = prof.at(-1); s += Math.hypot(x - l.x, y - l.y); } prof.push({ x, y, s }); };
  for (const x of xs) add(x, 0); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 - i / 10 * Math.PI; add(EDGE - .16 + Math.cos(a) * .16, BACK / 2 + Math.sin(a) * .16); } for (const x of [...xs].reverse()) add(x, BACK);
  const zs = []; for (let z = -30; z <= 24; z += Math.abs(z) < 2.2 ? .1 : Math.abs(z) < 14 ? .28 : .8) zs.push(z);
  const P = [], U = [], I = [], n = prof.length; for (const z of zs) for (const p of prof) { P.push(p.x, p.y + fold(p.x, z) + (p.y > -.05 ? seam(p.x) : p.y < -.3 ? -seam(p.x) : 0), z); U.push(p.s / 4, -z / 4); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); mesh(g, wool, coat);
}
const fuzzM = moves(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .5 })), was = fuzzM.onBeforeCompile; fuzzM.onBeforeCompile = q => { was(q); q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); }; fuzzM.customProgramCacheKey = () => 'fuzz';
{ // loose wool fibres on both faces and over the edge
  const P = [], N = [], C = [], I = [], col = new THREE.Color(), hair = (x, z, side, big = 1) => {
    const a = rnd() * 6.283, L = (.08 + rnd() * .22) * big, b = (rnd() - .5) * 1.7, w = .0018 + rnd() * .0017, up = (.02 + rnd() * .05) * side * big, base = P.length / 3, y0 = side > 0 ? .012 : BACK - .012; col.set(['#35101f', '#421a2a', '#2a0d18', '#57283a'][rnd() * 4 | 0]); let px = x, pz = z;
    for (let i = 0; i < 5; i++) { const t = i / 4, q = a + b * t, nx = -Math.sin(q), nz = Math.cos(q); P.push(px + nx * w, y0 + up * Math.sin(t * 2.4) + fold(px, pz), pz + nz * w, px - nx * w, y0 + up * Math.sin(t * 2.4) + fold(px, pz), pz - nz * w); for (let k = 0; k < 2; k++) { N.push(0, side, 0); C.push(col.r, col.g, col.b); } if (i < 4) I.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2); px += Math.cos(q) * L / 4; pz += Math.sin(q) * L / 4; } };
  for (let i = 0; i < 7000; i++) { const g = Math.sqrt(-2 * Math.log(rnd() + 1e-6)), a = rnd() * 6.283, x = g * Math.cos(a) * 4 - .5, z = g * Math.sin(a) * 4.5; if (x < EDGE - .1) hair(x, z, 1); } for (let i = 0; i < 4200; i++) hair(EDGE - .1 - rnd() * 6.5, (rnd() - .5) * 11, -1); for (let i = 0; i < 500; i++) hair(EDGE - .12 + rnd() * .07, (rnd() - .5) * 15, 1, 1.2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const o = mesh(g, fuzzM, coat); o.castShadow = false;
}
{ // topstitching along the front edge, both faces
  const g = new THREE.CapsuleGeometry(.03, .22, 4, 8).rotateX(Math.PI / 2), m = phys({ color: '#4a1a2c', roughness: .7, sheen: .5, sheenColor: new THREE.Color('#d9a0b2') }), o = new THREE.InstancedMesh(g, m, 172), M = new THREE.Matrix4(); let k = 0;
  for (const y of [-.03, BACK + .03]) for (let i = 0; i < 86; i++) { const z = -14.8 + i * .345; M.makeRotationX(-(fold(SEAM, z + .1) - fold(SEAM, z - .1)) / .2).setPosition(SEAM, y + fold(SEAM, z), z); o.setMatrixAt(k++, M); } o.castShadow = o.receiveShadow = true; coat.add(o);
}
export const paper = mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), phys({ map: paperC, normalMap: paperN, color: '#d2c6b4', roughness: .92, envMapIntensity: .4 })); paper.position.set(1.5, BACK - .03, 0); paper.castShadow = false;
{ const uv = paper.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60 / 16 + .5, uv.getY(i) * 60 / 16 + .1); }

// ---------- thread ----------
const twist = (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), d = g.createImageData(96, 96); for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const f = (((x + y) / 96 * 3) % 1 + 1) % 1, h = Math.pow(Math.sin(f * Math.PI), .6), fine = .5 + .5 * Math.sin((x * 2 - y * 5) / 96 * 6.283 * 2), v = 95 + 140 * h + 20 * fine * h, i = (y * 96 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.min(255, v); d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
export const yarn = phys({ color: '#ee3f1c', map: twist, bumpMap: twist, bumpScale: 1.4, roughness: .6, sheen: .2, sheenRoughness: .4, sheenColor: new THREE.Color('#ffb59c'), envMapIntensity: .5 });
const dim = yarn.clone(); dim.color.set('#6d2a3f');
export class Strand { // one yarn along a list of points, rebuilt in place
  constructor(max, r = YARN, to = scene, mat = yarn, sides = 8) {
    this.max = max; this.r = r; this.k = sides + 1; const n = max * this.k, I = []; this.g = new THREE.BufferGeometry(); for (const [a, s] of [['position', 3], ['normal', 3], ['uv', 2]]) this.g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < max - 1; i++) for (let j = 0; j < sides; j++) { const a = i * this.k + j; I.push(a, a + this.k, a + 1, a + 1, a + this.k, a + this.k + 1); } this.g.setIndex(I); this.mesh = mesh(this.g, mat, to); this.mesh.frustumCulled = false; this.sides = sides;
  }
  set(pts, taper = 0) {
    const n = Math.min(pts.length, this.max), P = this.g.attributes.position.array, N = this.g.attributes.normal.array, U = this.g.attributes.uv.array, t = V(), t0 = V(), u = V(), w = V(), q = new THREE.Quaternion(); let s = 0;
    for (let i = 0; i < n; i++) {
      t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]); if (t.lengthSq() < 1e-10) t.copy(t0).lengthSq() || t.set(0, 1, 0); t.normalize(); if (!i) { u.set(0, 1, 0); if (Math.abs(t.y) > .9) u.set(1, 0, 0); u.addScaledVector(t, -u.dot(t)).normalize(); } else { q.setFromUnitVectors(t0, t); u.applyQuaternion(q).addScaledVector(t, -u.dot(t)).normalize(); s += pts[i].distanceTo(pts[i - 1]); } t0.copy(t); w.crossVectors(t, u);
      const r = this.r * (taper && i > n - 1 - taper ? .35 + .65 * (n - 1 - i) / taper : 1);
      for (let j = 0; j <= this.sides; j++) { const a = j / this.sides * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), k = i * this.k + j, x = u.x * c + w.x * d, y = u.y * c + w.y * d, z = u.z * c + w.z * d; N[k * 3] = x; N[k * 3 + 1] = y; N[k * 3 + 2] = z; P[k * 3] = pts[i].x + x * r; P[k * 3 + 1] = pts[i].y + y * r; P[k * 3 + 2] = pts[i].z + z * r; U[k * 2] = j / this.sides; U[k * 2 + 1] = s / (this.r * 7); }
    }
    this.g.setDrawRange(0, Math.max(0, n - 1) * this.sides * 6); for (const a in this.g.attributes) this.g.attributes[a].needsUpdate = true; return this;
  }
  get visible() { return this.mesh.visible; } set visible(v) { this.mesh.visible = v; }
  drop() { this.mesh.removeFromParent(); this.g.dispose(); }
}
export class Pair { // the thread is doubled, so two yarns run side by side
  constructor(max, to = scene, r = YARN) { this.r = r; this.a = new Strand(max, r, to); this.b = new Strand(max, r, to); }
  set(pts, turn = .5) { const A = [], B = [], t = V(), s = V(), u = V(); let l = 0; for (let i = 0; i < pts.length; i++) { t.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); s.crossVectors(t, Y); if (s.lengthSq() < .02) s.set(1, 0, 0).addScaledVector(t, -t.x); s.normalize(); u.crossVectors(s, t); if (i) l += pts[i].distanceTo(pts[i - 1]); const f = l * turn; s.multiplyScalar(Math.cos(f) * this.r * 1.02).addScaledVector(u, Math.sin(f) * this.r * 1.02); A.push(pts[i].clone().add(s)); B.push(pts[i].clone().sub(s)); } this.a.set(A); this.b.set(B); return this; }
  get visible() { return this.a.visible; } set visible(v) { this.a.visible = this.b.visible = v; }
  drop() { this.a.drop(); this.b.drop(); }
}
export class Rope { // loose thread that falls, drags and settles
  constructor(n = 40) { this.n = n; this.p = Array.from({ length: n }, () => V()); this.o = this.p.map(p => p.clone()); this.len = 6; this.pair = new Pair(n); this.left = this.rest = this.key = 0; this.free = false; this.visible = false; }
  get visible() { return this.pair.visible; } set visible(v) { this.pair.visible = v; }
  lay(a, b) { this.rest = 0; for (let i = 0; i < this.n; i++) { this.p[i].lerpVectors(a, b, i / (this.n - 1)); this.o[i].copy(this.p[i]); } return this; }
  step(dt, a, b, floor) {
    const key = a.x + a.y * 3 + a.z * 7 + (this.free ? 0 : b.x * 11 + b.y * 13 + b.z * 17) + this.len * 19; if (Math.abs(key - this.key) > .002) this.rest = 0; this.key = key; this.rest += dt; if (this.rest > 2.2) return false; const damp = this.rest > .9 ? .8 : .95; this.left = Math.min(this.left + dt, .034); let far = 0; const d = V(), n = this.n; const seg = this.len / (n - 1);
    while (this.left >= 1 / 120) {
      this.left -= 1 / 120; far = 0;
      for (let i = 0; i < n; i++) { const p = this.p[i], o = this.o[i], vx = (p.x - o.x) * damp, vy = (p.y - o.y) * damp, vz = (p.z - o.z) * damp; o.copy(p); p.x += vx; p.y += vy - .006; p.z += vz; }
      for (let k = 0; k < 16; k++) { this.p[0].copy(a); if (!this.free) this.p[n - 1].copy(b); for (let i = 0; i < n - 1; i++) { const p = this.p[i], q = this.p[i + 1]; d.subVectors(q, p); const l = d.length() || 1e-6, f = (l - seg) / l * .5; if (this.slackOnly && l < seg) continue; p.addScaledVector(d, f); q.addScaledVector(d, -f); }
        if (k % 4 === 3) for (let i = 0; i < n - 2; i++) { const p = this.p[i], q = this.p[i + 2]; d.subVectors(q, p); const l = d.length() || 1e-6, m = seg * 1.75; if (l < m) { const f = (l - m) / l * .22; p.addScaledVector(d, f); q.addScaledVector(d, -f); } } }
      for (let i = 0; i < n; i++) { const p = this.p[i], y = floor(p.x, p.z) + YARN; if (p.y < y) { p.y = y; this.o[i].x = lerp(this.o[i].x, p.x, .6); this.o[i].z = lerp(this.o[i].z, p.z, .6); this.o[i].y = y; } far = Math.max(far, this.p[i].distanceToSquared(this.o[i])); }
      this.p[0].copy(a); if (!this.free) this.p[n - 1].copy(b); this.far = far;
    }
    this.pair.set(this.p); return this.far > 4e-6;
  }
}

// ---------- button ----------
const hornM = phys({ map: horn, color: '#d9cbb6', roughness: .32, clearcoat: .7, clearcoatRoughness: .14, envMapIntensity: .7 });
const SPOTS = [[-HOLE, -HOLE], [-HOLE, HOLE], [HOLE, -HOLE], [HOLE, HOLE]]; export const holes = SPOTS;
function buttonGeo() {
  const s = new THREE.Shape().absarc(0, 0, .86, 0, Math.PI * 2); for (const [x, y] of SPOTS) s.holes.push(new THREE.Path().absarc(x, y, .135, 0, Math.PI * 2, true));
  const mid = new THREE.ExtrudeGeometry(s, { depth: DISH - .1, bevelThickness: .05, bevelSize: .05, bevelSegments: 5, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, .05, 0), pr = [[.80, .0], [1.02, .0], [1.16, .035], [1.235, .1], [1.25, .16], [1.225, .225], [1.16, .275], [1.07, .3], [.99, .29], [.92, .25], [.86, .213], [.80, .2]];
  const rim = new THREE.LatheGeometry(new THREE.SplineCurve(pr.map(p => new THREE.Vector2(...p))).getPoints(48), 120);
  for (const g of [mid, rim]) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3 + .5 + p.getY(i) * .08, p.getZ(i) / 3 + .5 + p.getY(i) * .1); } return [mid, rim];
}
const BG = buttonGeo(); export function makeButton(to, turn = 0) { const o = new THREE.Group(), b = new THREE.Group(); b.rotation.y = turn; for (const g of BG) mesh(g, hornM, b); o.add(b); o.shell = b; to.add(o); return o; }
// A finished stitch: out of one hole, over the top, into the other. slack lifts it.
export function arc(i, j, slot, over, slack = 0) { const [ax, az] = SPOTS[i], [bx, bz] = SPOTS[j], pts = [], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * slot, nz = dx / l * slot, top = over + slack; for (let k = 0; k <= 26; k++) { const t = k / 26, e = .5 - .5 * Math.cos(t * Math.PI), h = Math.pow(Math.sin(t * Math.PI), slack > .1 ? .8 : .42); const m = Math.sin(t * Math.PI); pts.push(V(ax + dx * lerp(e, t, .3) + nx * (.55 + .45 * m) + (slack > .1 ? Math.sin(t * 6) * slack * .15 : 0), .05 + (top - .05) * h, az + dz * lerp(e, t, .3) + nz * (.55 + .45 * m))); } return pts; }
export const slotOf = n => [0, .062, -.062, .031, -.031, .09, -.09][n % 7];
for (const [z, x] of [[-7.4, .06], [7.6, -.05]]) { const b = makeButton(coat, z), y = fold(x, z) + .16; b.position.set(x, y, z); [[0, 1], [2, 3]].forEach(([i, j]) => { for (let k = 0; k < 3; k++) { const s = new Pair(27, b); s.a.mesh.material = s.b.mesh.material = dim; s.set(arc(i, j, slotOf(k), DISH + .05)); } }); mesh(new THREE.CylinderGeometry(.3, .34, .3, 16), dim, b).position.y = -.12; }

// ---------- chalk cross and the ends of the old thread ----------
export const mark = new THREE.Group(); coat.add(mark);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = Math.abs(x - 128 + Math.sin(y / 40) * 2), v = Math.abs(y - 128 + Math.sin(x / 36) * 2), a = Math.max((1 - ss(6, 13, u)) * (1 - ss(96, 122, v)), (1 - ss(6, 13, v)) * (1 - ss(96, 122, u))), w = (Math.sin(x * .42) * Math.sin(y * .42) + 1) / 2, i = (y * 256 + x) * 4; d.data[i] = 244; d.data[i + 1] = 240; d.data[i + 2] = 230; d.data[i + 3] = 255 * clamp(a * (.35 + w * .5 + rnd() * .5) - .12, 0, .9); } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const o = mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), mark); o.position.y = .012; o.castShadow = false;
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + .4, l = .22 + rnd() * .3, x = Math.cos(i * 1.6) * .16, z = Math.sin(i * 1.6) * .16, pts = []; for (let k = 0; k <= 9; k++) { const t = k / 9; pts.push(V(x + Math.cos(a + t) * l * t, .0 + Math.sin(t * 2.6) * .13, z + Math.sin(a + t) * l * t)); } new Strand(10, .018, mark, dim, 6).set(pts, 3); } }
export const knot = new THREE.Group(); { for (let k = 0; k < 3; k++) { const pts = [], r = .055; for (let i = 0; i <= 40; i++) { const t = i / 40 * 6.283; pts.push(V((2 + Math.cos(3 * t)) * Math.cos(2 * t) * r * .8, (2 + Math.cos(3 * t)) * Math.sin(2 * t) * r * .8, Math.sin(3 * t) * r).applyEuler(new THREE.Euler(k * 1.1, k * .8, k))); } new Strand(41, YARN, knot).set(pts); } }

// ---------- needle: the tip is at the origin, the eye is up the y axis ----------
export const LEN = 5.2, EYE = LEN - .42;
const steel = phys({ color: '#e6eaee', metalness: .85, roughness: .27, envMapIntensity: 1.9 }), gold = phys({ color: '#f2c665', metalness: .72, emissive: '#6b4708', emissiveIntensity: .5, roughness: .34, envMapIntensity: 2.2 });
export const needle = new THREE.Group(); scene.add(needle);
{ const pr = [[0, 0], [.012, .06], [.026, .3], [.04, .8], [.05, 1.6], [.055, 2.6], [.055, LEN - 1.05], [.05, LEN - .82]].map(p => new THREE.Vector2(...p)); mesh(new THREE.LatheGeometry(pr, 20), steel, needle);
  const w = .098, y0 = LEN - .86, y1 = LEN, s = new THREE.Shape(); s.moveTo(-.04, y0); s.bezierCurveTo(-.05, y0 + .1, -w, y0 + .14, -w, y0 + .3); s.lineTo(-w, y1 - .12); s.bezierCurveTo(-w, y1 - .03, -.05, y1, 0, y1); s.bezierCurveTo(.05, y1, w, y1 - .03, w, y1 - .12); s.lineTo(w, y0 + .3); s.bezierCurveTo(w, y0 + .14, .05, y0 + .1, .04, y0);
  const h = new THREE.Path(), c = LEN - .42, a = .052, b = .21; h.moveTo(-a, c - b); h.absarc(0, c - b, a, Math.PI, 0, false); h.lineTo(a, c + b); h.absarc(0, c + b, a, 0, Math.PI, false); h.lineTo(-a, c - b); s.holes.push(h);
  mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelThickness: .018, bevelSize: .014, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, -.025), gold, needle); }

// ---------- matchstick ----------
export const match = new THREE.Group(); scene.add(match);
{ const g = new THREE.BoxGeometry(4.3, .2, .2, 24, 2, 2), p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) { p.setY(i, p.getY(i) + (rnd() - .5) * .008); p.setZ(i, p.getZ(i) + (rnd() - .5) * .008); } g.computeVertexNormals(); const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#e6c999'; x.fillRect(0, 0, 256, 32); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '150,104,58' : '250,232,196'},${.1 + rnd() * .2})`; x.fillRect(rnd() * 256 - 60, rnd() * 32, 60 + rnd() * 160, .6 + rnd() * 1.2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mesh(g, phys({ map: t, roughness: .8 }), match);
  const hg = new THREE.SphereGeometry(.17, 24, 18), q = hg.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + (Math.sin(q.getX(i) * 60) * Math.sin(q.getY(i) * 70) * Math.sin(q.getZ(i) * 65)) * .03; q.setXYZ(i, q.getX(i) * 1.9 * k, q.getY(i) * k, q.getZ(i) * k); } hg.computeVertexNormals(); mesh(hg, phys({ color: '#26404f', roughness: .85 }), match).position.x = 2.1; }

// ---------- scissors: the point where they cut is the origin, the handles are along +z ----------
export const scissors = new THREE.Group(); scene.add(scissors); const halves = [1, -1].map(d => {
  const h = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-.02, -2.4); s.lineTo(.05, -2.38); s.bezierCurveTo(.2, -1.4, .28, -.7, .24, 0); s.lineTo(.2, .35); s.lineTo(-.12, .35); s.lineTo(-.12, 0); s.closePath();
  mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 }).rotateX(Math.PI / 2), steel, h);
  const pts = [V(.05, 0, .2), V(.02, 0, .9), V(-.16, .0, 1.6), V(-.42, 0, 2.1)]; mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .115, 12), enamel(), h); const ring = mesh(new THREE.TorusGeometry(.62, .12, 14, 44).rotateX(Math.PI / 2), enamel(), h); ring.scale.set(.86, 1, 1.25); ring.position.set(-.72, 0, 2.75);
  h.scale.x = d; h.position.y = d * .035; scissors.add(h); return h; });
function enamel() { return enamel.m ||= phys({ color: '#1d2733', roughness: .35, clearcoat: 1, clearcoatRoughness: .12 }); }
mesh(new THREE.CylinderGeometry(.13, .13, .2, 24), gold, scissors); scissors.children.forEach(o => { o.position.z = 1.5; }); export const open = a => halves.forEach((h, i) => { h.rotation.y = (i ? 1 : -1) * a; }); open(.3);

// ---------- a white ring that says where ----------
export const hint = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .95, depthTest: false, side: THREE.DoubleSide, toneMapped: false })); hint.renderOrder = 9; { const o = new THREE.Mesh(new THREE.RingGeometry(1, 1.17, 64), new THREE.MeshBasicMaterial({ color: '#0f3b31', depthTest: false, transparent: true, side: THREE.DoubleSide, toneMapped: false })); o.renderOrder = 9; hint.add(o); } hint.visible = false; scene.add(hint);
export const helix = (turns, r, pitch, flat = 1) => { const n = Math.max(6, Math.ceil(turns * 22)), out = []; for (let i = 0; i <= n; i++) { const a = i / n * turns * 6.2832; out.push(V(Math.cos(a) * r, (i / n * turns) * pitch, Math.sin(a) * r * flat)); } return out; };
