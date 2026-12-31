// Everything on the slate, made in code: the santoku, the two-sided whetstone, the water dish, the leather strop, the round board and the tomato.
import * as THREE from 'three';
import { V, clamp, lerp, ss, scene, mesh, phys, lit, rounded, texture, NOISE, STATIC, FLOOR } from '../../shared/stage.js';
const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.g = g; return t; };
const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(4711);
const slab = (w, d, h, r, b = .12) => { const g = new THREE.ExtrudeGeometry(rounded(w - b * 2, d - b * 2, r), { depth: h - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 12 }); g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return g; }; // stands on y = 0
const patch = (m, vert, frag) => { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(m, s, r); vert && vert(s); frag(s); }; return m; };
const at = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); };
const swap = (s, a, b) => { s.fragmentShader = s.fragmentShader.replace(a, b); };

// ---------- the knife ----------
// Its own space: x runs from the heel (0) to the tip (LEN), y from the edge to the spine, z is the thickness. The handle is at x below 0.
export const LEN = 17, BINS = 48, HIGH = 4.6, BEVEL = .34;
export const edgeAt = t => t < .36 ? 0 : 1.55 * Math.pow((t - .36) / .64, 2.3), spineAt = t => HIGH - (HIGH - 1.62) * Math.pow(clamp((t - .58) / .42, 0, 1), 2.5);
export const tangent = t => { const a = clamp(t - .01, 0, .98), b = a + .02; return Math.atan2(edgeAt(b) - edgeAt(a), (b - a) * LEN); };
export class Knife {
  constructor() {
    const g = this.group = new THREE.Group(), N = 110, pos = [], nor = [], uv = [], idx = []; this.reset();
    const strip = (side, rows, fn) => { const s = pos.length / 3, m = rows.length; for (let i = 0; i <= N; i++) { const t = i / N; for (const r of rows) { const [y, z, n] = fn(t, r); pos.push(t * LEN, y, z * side); nor.push(n[0], n[1], n[2] * side); uv.push(t, y - edgeAt(t) + (side > 0 ? 10 : 0)); } } for (let i = 0; i < N; i++) for (let j = 0; j < m - 1; j++) { const a = s + i * m + j, b = a + m; side > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b); } };
    const wide = t => Math.min(BEVEL, (spineAt(t) - edgeAt(t)) * .5 + .004), thick = t => .085 * (1 - .45 * t);
    for (const side of [1, -1]) {
      strip(side, [0, .5, 1], (t, r) => [edgeAt(t) + wide(t) * r, thick(t) * r, V(0, -.29, .957).toArray()]);
      strip(side, [0, .15, .35, .6, .85, 1], (t, r) => { const lo = edgeAt(t) + wide(t); return [lerp(lo, spineAt(t), r), lerp(thick(t), .115 * (1 - .6 * t), r), V(0, -.02 + r * .03, 1).normalize().toArray()]; });
    }
    strip(1, [1, -1], (t, r) => [spineAt(t), .115 * (1 - .6 * t) * r, [0, 1, 0]]); { const s = pos.length / 3; for (const [y, z] of [[0, 0], [BEVEL, .085], [BEVEL, -.085], [HIGH, .115], [HIGH, -.115]]) { pos.push(0, y, z); nor.push(-1, 0, 0); uv.push(0, y); } idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2, s + 2, s + 3, s + 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx);
    this.data = new Uint8Array(BINS * 2 * 4); this.tex = new THREE.DataTexture(this.data, BINS, 2); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    const steel = phys({ color: '#c3c8cb', metalness: 1, roughness: .3, side: THREE.DoubleSide }); steel.envMapIntensity = 1.7;
    patch(steel, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv; vO=position;'); }, s => {
      s.uniforms.uWork = { value: this.tex };
      // r: ground on the 1000 side, g: polished, b: rubbed too flat, a: burr standing on this side
      swap(s, '#include <common>', `#include <common>\nvarying vec2 vB; varying vec3 vO; uniform sampler2D uWork; float gR=0.,gN=0.;\n${NOISE}`);
      swap(s, '#include <map_fragment>', `#include <map_fragment>
float far=vB.y>5.?1.:0., d=vB.y-far*10.; vec4 k=texture2D(uWork,vec2(vB.x,far*.5+.25)); float px=fwidth(vO.x)+fwidth(vO.y), fineK=1.-smoothstep(.03,.12,px);
float cut=vn(vec2(vO.x*46.+vO.y*22.,vO.y*3.)), hair=vn(vec2(vO.x*2.2,vO.y*58.)), cloudy=vn(vO.xy*vec2(.9,1.6));
float wave=1.28+.16*sin(vO.x*1.7)+.12*vn(vec2(vO.x*1.9,3.)), core=1.-smoothstep(wave-.05,wave+.08,d);
diffuseColor.rgb*=mix(.80+.07*cloudy,1.02,core)*(1.+(hair-.5)*.10*fineK); gR=mix(.20,.30,core)+(hair-.5)*.07*fineK;
float bev=1.-smoothstep(${(BEVEL - .02).toFixed(2)},${(BEVEL + .012).toFixed(3)},d);
float chip=vn(vec2(vO.x*7.,far*9.)), blunt=1.-smoothstep(.03+.09*chip,.06+.12*chip,d);
vec3 worn=vec3(.22,.225,.23)*(.8+.35*vn(vO.xy*vec2(9.,30.))), ground=vec3(.93,.95,.97)*(.86+.26*cut*fineK+.05), mirror=vec3(1.05,1.07,1.1);
vec3 bc=mix(mix(worn,vec3(.62),blunt*(1.-k.r)),ground,smoothstep(.05,.9,k.r)); bc=mix(bc,mirror,k.g*k.r); diffuseColor.rgb=mix(diffuseColor.rgb,bc,bev);
gR=mix(gR,mix(mix(.62,.42,k.r),.13,k.g*k.r),bev);
float scr=smoothstep(.62,.72,vn(vec2(vO.x*19.+vO.y*9.,vO.y*1.1)))*k.b*(1.-bev)*(1.-smoothstep(1.1,2.1,d)); diffuseColor.rgb*=1.+.5*scr; gR+=scr*.35;
float wire=(1.-smoothstep(.07,.115,d))*k.a*(.55+.6*vn(vec2(vO.x*13.,1.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.5,1.42,1.3),wire); gR=mix(gR,.55,wire); gN=wire;`);
      swap(s, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(gR,.08,1.);');
      swap(s, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.75,.68,.58)*gN; float wallN=1.-abs(inverseTransformDirection(normal,viewMatrix).y); totalEmissiveRadiance+=vec3(.21,.18,.15)*diffuseColor.rgb*smoothstep(.55,1.,wallN);');
    });
    const blade = mesh(q, lit(steel), g); blade.receiveShadow = false;
    const wood = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#c39c66'; c.fillRect(0, 0, w, h); for (let i = 0; i < 210; i++) { const y = rnd() * h, a = rnd(); c.strokeStyle = `rgba(${a < .5 ? '150,104,56' : '222,188,134'},${.08 + rnd() * .2})`; c.lineWidth = .6 + rnd() * 2.4; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + rnd() * 9 - 4, w * .7, y + rnd() * 9 - 4, w, y + rnd() * 8 - 4); c.stroke(); } for (let i = 0; i < 500; i++) { c.fillStyle = 'rgba(120,80,40,.22)'; c.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 16, .8); } }); wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    const oct = (len, r0, r1, m) => { const o = mesh(new THREE.CylinderGeometry(r0, r1, len, 8, 1).toNonIndexed(), m, g); o.geometry.computeVertexNormals(); o.rotation.set(0, 0, Math.PI / 2); o.geometry.rotateY(Math.PI / 8); return o; }, HY = 2.95;
    const neck = mesh(new THREE.CylinderGeometry(.34, .4, 1.5, 24), phys({ color: '#bfc4c7', metalness: 1, roughness: .3 }), g); neck.rotation.z = Math.PI / 2; neck.scale.z = .55; neck.position.set(-.55, HY, 0);
    const horn = phys({ color: '#141211', roughness: .28, clearcoat: .6, clearcoatRoughness: .15 }), pale = phys({ map: wood, roughness: .62 }), f = oct(1.9, 1.17, 1.2, horn), h = oct(11, 1.17, 1.32, pale), e = oct(.12, 1.18, 1.24, horn); h.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 1.2; }); wood.rotation = Math.PI / 2;
    for (const [o, x] of [[f, -2.1], [h, -8.55], [e, -14.05]]) { o.position.set(x, HY, 0); o.scale.z = .84; } this.sync(); scene.add(g);
  }
  reset() { this.work = [0, 1].map(() => new Float32Array(BINS)); this.fine = [0, 1].map(() => new Float32Array(BINS)); this.strop = [0, 1].map(() => new Float32Array(BINS)); this.flat = [0, 1].map(() => new Float32Array(BINS)); this.burr = [0, 1].map(() => new Float32Array(BINS)); this.round = new Float32Array(BINS); }
  sync() { for (let s = 0; s < 2; s++) for (let i = 0; i < BINS; i++) { const o = (s * BINS + i) * 4; this.data[o] = clamp(this.work[s][i], 0, 1) * 255; this.data[o + 1] = clamp(this.fine[s][i], 0, 1) * 255; this.data[o + 2] = clamp(this.flat[s][i], 0, 1) * 255; this.data[o + 3] = clamp(this.burr[s][i], 0, 1) * 255; } this.tex.needsUpdate = true; }
  cover(list) { let n = 0; for (const v of list) n += clamp(v, 0, 1); return n / BINS; }
  sharp() { let n = 0; for (let i = 0; i < BINS; i++) { const c = k => clamp(Math.min(this[k][0][i], this[k][1][i]), 0, 1); n += Math.pow(c('work'), 1.3) * (.58 + .2 * c('fine') + .22 * c('strop')) * (1 - .7 * clamp(this.round[i], 0, 1)); } return n / BINS; }
}

// ---------- the whetstone: 1000 grit on one side, 6000 on the other ----------
export const SW = 7.4, SL = 21, SH = 2.9;
export const blade = { uC: { value: V(0, 0, -99) }, uT: { value: new THREE.Vector2(1, 0) }, uS: { value: new THREE.Vector2(0, 1) }, uRise: { value: .27 }, uSpan: { value: new THREE.Vector2(-9, 9) } }; // where the blade lies, for the dark gap under it
const gapCode = `uniform vec3 uC; uniform vec2 uT,uS,uSpan; uniform float uRise;`;
const underBlade = (m, rough) => lit(m, null, `gAO`), gapFrag = s => { Object.assign(s.uniforms, blade); swap(s, '#include <common>', `#include <common>\n${gapCode}\nfloat gAO=1.;`); };
const gapMain = `{ vec2 q=vAt.xz-uC.xz; float ds=dot(q,uS), dt=dot(q,uT), on=smoothstep(uSpan.x-.5,uSpan.x+.3,dt)*(1.-smoothstep(uSpan.y-.6,uSpan.y+.2,dt))*smoothstep(-.35,.05,ds)*(1.-smoothstep(4.3,5.2,ds))*(1.-smoothstep(.3,1.6,abs(vAt.y-uC.y))); gAO=1.-on*.86*exp(-max(ds,0.)*uRise*1.15); }`;
export class Stone {
  constructor() {
    this.group = new THREE.Group(); this.wet = { value: 0 }; this.paint = [0, 1].map(() => canvasTex(384, 1088, (c, w, h) => c.clearRect(0, 0, w, h)));
    const make = (h, up, a, b, tex, sp) => {
      const g = slab(SW, SL, h, .12, .09); if (!up) g.rotateZ(Math.PI); const m = phys({ color: '#fff', roughness: .8 });
      underBlade(m); patch(m, at, s => { gapFrag(s); s.uniforms.uWet = this.wet; s.uniforms.uMark = { value: tex }; swap(s, '#include <common>', `#include <common>\nvarying vec3 vO; uniform float uWet; uniform sampler2D uMark; float gR=.8;\n${NOISE}`);
        swap(s, '#include <map_fragment>', `#include <map_fragment>\n${gapMain}
vec2 w=${up ? 'vO.xz' : 'vec2(-vO.x,vO.z)'}; float px=fwidth(w.x)+fwidth(w.y)+fwidth(vO.y), gr=mix(.5,vn(vec2(w.x+vO.y*.7,w.y)*34.),1.-smoothstep(.02,.07,px)), bl=vn(w*.55+3.)*.6+vn(w*1.7)*.3+vn(w*4.6)*.1;
diffuseColor.rgb=mix(vec3(${a}),vec3(${b}),smoothstep(.25,.75,bl))*(.9+.2*gr); float side=1.-smoothstep(.0,.25,${up ? `vO.y-${(h - .3).toFixed(2)}` : `${(-h + .3).toFixed(2)}-vO.y`}); float soak=uWet*(.86+.2*bl); diffuseColor.rgb*=mix(1.,.62,clamp(soak,0.,1.)); gR=mix(.93,mix(.17+.25*bl,.42,side),clamp(soak,0.,1.));
vec4 mk=texture2D(uMark,vec2(w.x/${SW.toFixed(1)}+.5,.5-w.y/${SL.toFixed(1)})); mk.a=min(mk.a,.62)*(1.-side)*(.55+.6*bl); diffuseColor.rgb=mix(diffuseColor.rgb,mk.rgb,mk.a); gR=mix(gR,.34,mk.a*.6*uWet);`);
        swap(s, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=gR;'); });
      const o = mesh(g, m, this.group); o.position.y = sp; return o;
    };
    make(1.55, true, '.40,.135,.042', '.52,.215,.080', this.paint[0], -.1); make(1.35, false, '.030,.080,.145', '.060,.135,.215', this.paint[1], -.1); // the join sits at y = -.1
    this.fineUp = false; scene.add(this.group);
  }
  get lift() { return this.fineUp ? 1.45 : 1.45; } // centre height when it lies flat
  clear() { for (const t of this.paint) { t.userData.g.clearRect(0, 0, 384, 1088); t.needsUpdate = true; } }
  // a: how dark. The mark is the band the edge swept from z0 to z1, along the blade's own line.
  smear(fine, z0, z1, t, a, wide) { const T = this.paint[fine ? 1 : 0], g = T.userData.g, X = x => (x / SW + .5) * 384, Y = z => (z / SL + .5) * 1088, k = t.y / t.x; const x0 = -SW / 2, x1 = SW / 2; g.globalAlpha = 1; g.fillStyle = fine ? `rgba(24,30,36,${a})` : `rgba(52,46,42,${a})`; g.beginPath(); g.moveTo(X(x0), Y(z0 + k * x0)); g.lineTo(X(x1), Y(z0 + k * x1)); g.lineTo(X(x1), Y(z1 + k * x1)); g.lineTo(X(x0), Y(z1 + k * x0)); g.fill(); if (Math.random() < .5) { g.strokeStyle = fine ? `rgba(200,210,215,${a * .5})` : `rgba(235,205,170,${a * .6})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = lerp(x0, x1, Math.random()); g.moveTo(X(x), Y(z0 + k * x)); g.lineTo(X(x), Y(z1 + k * x)); g.stroke(); } T.needsUpdate = true; }
  gouge(fine, z, t) { const T = this.paint[fine ? 1 : 0], g = T.userData.g, X = x => (x / SW + .5) * 384, Y = z => (z / SL + .5) * 1088, k = t.y / t.x, a = -SW / 2 + Math.random() * 2, b = SW / 2 - Math.random() * 2; g.strokeStyle = 'rgba(18,14,12,.6)'; g.lineWidth = 1.5 + Math.random() * 2; g.beginPath(); g.moveTo(X(a), Y(z + k * a)); g.lineTo(X(b), Y(z + k * b)); g.stroke(); T.needsUpdate = true; }
}

// ---------- a white stoneware dish of water ----------
export const dish = new THREE.Group(); scene.add(dish); export const water = { bubbles: null, time: { value: 0 }, stir: { value: 0 } };
{
  const W = 12, D = 27, T = .55, H = 5.4, glaze = phys({ color: '#dcdad3', roughness: .22, clearcoat: .7, clearcoatRoughness: .12 }), wall = rounded(W, D, 1.8), hole = rounded(W - T * 2, D - T * 2, 1.35); wall.holes.push(new THREE.Path(hole.getPoints(14).reverse()));
  const w = mesh(new THREE.ExtrudeGeometry(wall, { depth: H - .3, bevelSize: .15, bevelThickness: .15, bevelSegments: 5, curveSegments: 16 }), glaze, dish); w.rotation.x = -Math.PI / 2; w.position.y = .15; const b = mesh(slab(W, D, .7, 1.8), glaze, dish); b.position.y = 0;
  const rim = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rounded(W - T, D - T, 1.6).getPoints(12).slice(0, -1).map(p => V(p.x, H + .1, p.y)), true, 'centripetal'), 220, .16, 10, true), phys({ color: '#27435c', roughness: .3, clearcoat: .6 }), dish); rim.castShadow = false;
  const surf = new THREE.PlaneGeometry(W - T * 2, D - T * 2, 1, 1), wm = phys({ color: '#1c5560', roughness: .04, transparent: true, opacity: .4, depthWrite: false, clearcoat: 1, clearcoatRoughness: .02 }); patch(wm, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xy;'); }, s => { s.uniforms.uT0 = water.time; s.uniforms.uStir = water.stir; swap(s, '#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT0,uStir;'); swap(s, '#include <normal_fragment_maps>', `vec2 r=vec2(0.); for(int i=0;i<4;i++){ float f=float(i); vec2 c=vec2(sin(f*2.4)*3.,cos(f*3.1)*8.); vec2 d=vP-c; float l=length(d)+.2; r+=d/l*sin(l*3.2-uT0*7.+f)*exp(-l*.18); } normal=normalize(normal+vec3(r*.11*uStir,0.));`); });
  const q = mesh(surf, wm, dish); q.rotation.x = -Math.PI / 2; q.position.y = 4.55; q.castShadow = false; q.renderOrder = 2;
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), phys({ color: '#eef6f6', roughness: .05, transparent: true, opacity: .62, clearcoat: 1, depthWrite: false }), 90); bub.frustumCulled = false; bub.renderOrder = 3; dish.add(bub); water.bubbles = bub; water.list = Array.from({ length: 90 }, () => ({ x: (rnd() - .5) * SW, z: (rnd() - .5) * SL, p: rnd(), r: .09 + rnd() * .16, on: false }));
}
const M = new THREE.Matrix4();
export function bubble(rate, dt) { water.time.value += dt; water.stir.value += (Math.min(1, rate + .06) - water.stir.value) * Math.min(1, dt * 3); let live = false; water.list.forEach((b, i) => { b.p += dt * (.9 + b.r * 3); if (b.p > 1) { b.p = 0; b.on = Math.random() < rate; } const s = b.on ? b.r * Math.min(1, b.p * 5) : 0; if (b.on) live = true; M.makeScale(s, s * .8, s).setPosition(b.x, 4.3 + b.p * .42, b.z); water.bubbles.setMatrixAt(i, M); }); water.bubbles.instanceMatrix.needsUpdate = true; return live || water.stir.value > .08; }

// ---------- a leather strop on a dark wooden paddle ----------
export const strop = new THREE.Group(); scene.add(strop); strop.visible = false; const hide = canvasTex(512, 1450, (g, w, h) => { g.fillStyle = '#74431f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = rnd() * w, y = rnd() * h, r = 1 + rnd() * 5; g.fillStyle = rnd() < .5 ? 'rgba(78,44,20,.09)' : 'rgba(168,112,62,.09)'; g.beginPath(); g.ellipse(x, y, r, r * .7, rnd() * 3, 0, 7); g.fill(); } }); const plainHide = hide.image.getContext('2d').getImageData(0, 0, 512, 1450);
{
  const base = mesh(slab(8.2, 23, 1.7, .5, .15), phys({ color: '#33231c', roughness: .5, clearcoat: .25 }), strop); base.position.y = 0; const g = slab(7.6, 21.5, .42, .3, .1), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 7.6 + .5, .5 - p.getZ(i) / 21.5);
  const m = phys({ map: hide, bumpMap: hide, bumpScale: 1.4, roughness: .62, sheen: .25 }); underBlade(m); patch(m, null, s => { gapFrag(s); swap(s, '#include <map_fragment>', `#include <map_fragment>\n${gapMain}`); }); mesh(g, m, strop).position.y = 1.66;
}
export const STROP = 2.08; export function cutHide(z, t) { const g = hide.userData.g, X = x => (x / 7.6 + .5) * 512, Y = z => (z / 21.5 + .5) * 1450, k = t.y / t.x, x0 = -2.6 + rnd(), x1 = 2.4 + rnd(); g.lineCap = 'round'; g.strokeStyle = '#e0b07c'; g.lineWidth = 13; g.beginPath(); g.moveTo(X(x0), Y(z + k * x0)); g.lineTo(X(x1), Y(z + k * x1)); g.stroke(); g.strokeStyle = '#2a140a'; g.lineWidth = 6; g.stroke(); hide.needsUpdate = true; }
export function newHide() { hide.userData.g.putImageData(plainHide, 0, 0); hide.needsUpdate = true; }

// ---------- a round olive wood board ----------
export const spots = { value: [new THREE.Vector4(0, 0, 2.5, .8), new THREE.Vector4(0, 0, 2.5, 0)] }; // the dark patch where the tomato touches the board: x, z, size, strength
export const round = new THREE.Group(); scene.add(round); export const RT = 1.7;
{
  const t = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#8a5f33'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const y0 = rnd() * h * 1.3 - h * .15, a = rnd(), b = 40 + rnd() * 60; g.strokeStyle = a < .55 ? `rgba(52,28,12,${.08 + rnd() * .3})` : `rgba(178,130,74,${.08 + rnd() * .22})`; g.lineWidth = 1 + rnd() * 7; g.beginPath(); for (let x = 0; x <= w; x += 32) { const y = y0 + Math.sin(x / 190 + y0 / 170) * b + Math.sin(x / 71 + y0 / 90) * 13; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } });
  const wood = phys({ map: t, roughness: .5, clearcoat: .12 }); lit(wood, null, 'spotAO()'); patch(wood, null, s => { s.uniforms.uSpots = spots; s.fragmentShader = s.fragmentShader.replace('varying vec3 vAt;', 'varying vec3 vAt; uniform vec4 uSpots[2]; float spotAO(){ float k=1.; for(int i=0;i<2;i++){ vec2 d=(vAt.xz-uSpots[i].xy)/uSpots[i].z; k*=1.-uSpots[i].w*exp(-dot(d,d)); } return k; }'); });
  const o = mesh(new THREE.LatheGeometry([[0, 0], [10.2, 0], [10.8, .16], [11.1, .55], [11.1, 1.15], [10.85, 1.52], [10.3, RT], [0, RT]].map(p => new THREE.Vector2(...p)), 96), wood, round), p = o.geometry.attributes.position, u = o.geometry.attributes.uv; o.geometry.computeVertexNormals(); for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 23 + .5, p.getZ(i) / 23 + .5 + p.getY(i) * .02);
}

const flesh = await Promise.all([['c', 1], ['n'], ['r']].map(([k, srgb]) => texture(new URL(`assets/tomato_${k}.jpg`, import.meta.url).href, srgb, false)));
// ---------- the tomato, made as two halves that meet along the cut ----------
export const TR = 3.5, TC = 2.6; const body = (x, y, z) => { // a real one is squat and ribbed at the shoulders, a little lopsided, and dips deep at the stem
  const a = Math.atan2(z, x), h = Math.hypot(x, z), up = Math.max(0, y); let r = TR * (1 + h * h * (.012 * Math.cos(a * 2 + .7) + .011 * Math.cos(a * 3 - 1.1)) + h * up * (.050 * Math.cos(a * 5 + .6) + .026 * Math.cos(a * 7 + 2.2) + .014 * Math.cos(a * 11)) + .012 * x);
  r *= 1 - .15 * Math.abs(y) ** 3; if (y > 0) r *= 1 - .21 * Math.exp(-h * h / .075); else r *= 1 - .05 * Math.exp(-h * h / .012); return r; };
export class Tomato {
  constructor() {
    this.group = new THREE.Group(); this.dent = { value: 0 }; this.halves = [1, -1].map(s => { const o = new THREE.Group(); this.group.add(o); return o; });
    const skin = phys({ color: '#fff', roughness: .46, clearcoat: .42, clearcoatRoughness: .2, sheen: .15, sheenColor: '#ff7a4a', sheenRoughness: .5 }); skin.envMapIntensity = .85; const press = s => { s.uniforms.uDent = this.dent; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uDent; varying vec3 vO;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat dz=exp(-position.z*position.z/3.4)*smoothstep(-1.,3.,position.y); objectNormal=normalize(objectNormal+vec3(0.,0.,-uDent*2.*position.z/3.4*dz*.8*max(objectNormal.y,0.)));').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; transformed.y-=uDent*dz;'); };
    patch(skin, press, s => { swap(s, '#include <common>', `#include <common>\nvarying vec3 vO;\n${NOISE}`); swap(s, '#include <map_fragment>', `#include <map_fragment>
float a=atan(vO.z,vO.x), h=length(vO.xz)/${TR.toFixed(1)}, up=step(0.,vO.y), px=fwidth(vO.x)+fwidth(vO.y)+fwidth(vO.z), fineK=1.-smoothstep(.02,.10,px), ribs=vn(vec2(a*7.+20.,h*2.2)), thread=vn(vec2(a*34.+90.,h*3.));
float blotch=vn(vO.xy*.55+vO.z*.4+5.)*.65+vn(vO.zy*1.5+vO.x)*.35, sh=exp(-h*h*5.5)*up;
vec3 red=mix(vec3(.330,.010,.006),vec3(.460,.026,.010),blotch); red=mix(red,vec3(.40,.085,.014),sh*(.25+.75*ribs)); red=mix(red,vec3(.20,.135,.030),exp(-h*h*34.)*up); red*=.93+.14*thread;
vec2 q=vec2(a*(4.+h*9.),vO.y*4.2); vec2 c=floor(q); vec2 f=fract(q)-.5-.5*(vec2(h21(c),h21(c+7.3))-.5); float dot1=(1.-smoothstep(.03,.075,length(f)))*step(.45,h21(c+3.1)); red=mix(red,vec3(.60,.17,.055),dot1*.55*fineK*smoothstep(.15,.4,h));
float under=smoothstep(-.4,-2.9,vO.y); red*=1.-.45*under; red*=1.-.5*exp(-h*h*90.)*up; diffuseColor.rgb=red;`);
      swap(s, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=.40+.16*vn(vO.xy*2.1+vO.z*1.7);');
      swap(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 w=vec3(vn(vO.yz*2.3+3.)-.5,vn(vO.zx*2.3+9.)-.5,vn(vO.xy*2.3)-.5)*.055+(vec3(vn(vO.yz*19.),vn(vO.zx*19.),vn(vO.xy*19.))-.5)*.035; normal=normalize(normal+w); }`); }); lit(skin);
    const face = phys({ map: flesh[0], normalMap: flesh[1], normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: flesh[2], roughness: 1, clearcoat: .55, clearcoatRoughness: .16, color: '#c9c0ba', side: THREE.DoubleSide }); face.envMapIntensity = .8; patch(face, press, () => {}); lit(face);
    this.halves.forEach((o, h) => {
      const s = h ? -1 : 1, A = 40, B = 128, pos = [], nor = [], idx = [], at = (a, b) => { const x = Math.sin(a) * Math.cos(b), y = Math.sin(a) * Math.sin(b), z = Math.cos(a) * s, r = body(x, y, z); return V(x * r, y * r * .87, z * r); };
      for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = Math.max(.0008, i / A * Math.PI / 2), b = j / B * Math.PI * 2, p = at(a, b), e = .004, u = at(a + e, b).sub(at(a - e, b)), v = at(a, b + e).sub(at(a, b - e)), n = u.cross(v).multiplyScalar(s).normalize(); pos.push(...p.toArray()); nor.push(...n.toArray()); }
      for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = a + B + 1; s > 0 ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); mesh(g, skin, o);
      const cp = [0, 0, 0], cn = [0, 0, -s], cu = [.5, .5], ci = []; for (let r = 1; r <= 10; r++) for (let j = 0; j <= B; j++) { const b = j / B * Math.PI * 2, p = at(Math.PI / 2, b).multiplyScalar(r / 10 * .999); cp.push(p.x, p.y, 0); cn.push(0, 0, -s); cu.push(.5 + Math.cos(b) * r / 20, .5 + Math.sin(b) * r / 20); }
      for (let j = 0; j < B; j++) ci.push(0, 1 + j, 2 + j); for (let r = 0; r < 9; r++) for (let j = 0; j < B; j++) { const a = 1 + r * (B + 1) + j, b = a + B + 1; ci.push(a, b, a + 1, b, b + 1, a + 1); } if (s > 0) ci.reverse();
      const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); f.setIndex(ci); const cap = mesh(f, face, o); cap.castShadow = false; cap.visible = false; o.userData.cap = cap;
    });
    const green = phys({ color: '#fff', roughness: .72, sheen: .5, sheenColor: '#b9c98a', side: THREE.DoubleSide, vertexColors: true }), top = new THREE.Group(); top.position.set(0, 2.08, -.42); this.halves[1].add(top);
    for (let i = 0; i < 6; i++) { // thin leaves that lie along the shoulder, then curl up and twist at the tip
      const L = 1.9 + rnd() * .8, g = new THREE.PlaneGeometry(1, 1, 8, 26), p = g.attributes.position, col = [], bend = .05 + rnd() * .5, twist = (rnd() - .5) * 1.3, side = (rnd() - .5) * .7; for (let k = 0; k < p.count; k++) { const v = p.getY(k) + .5, e = p.getX(k) * 2, w = .30 * Math.pow(Math.sin(Math.PI * (v * .80 + .2)), .9) * (1 - v * .45) * (1 + .07 * Math.sin(v * 31 + i)), t = twist * v * v, x = e * w, mid = Math.exp(-e * e * 26); p.setXYZ(k, x * Math.cos(t) + side * v * v, .12 + .34 * Math.sin(v * 2.1) + bend * v ** 3 + x * Math.sin(t) + .16 * w * e * e * 2 - .02 * mid, v * L); const s = .8 + .35 * rnd() * .4 + .35 * v; col.push((.055 + .06 * mid) * s, (.125 + .07 * mid) * s, (.022 + .02 * mid) * s); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const o = mesh(g, green, top); o.rotation.y = i * 1.047 + (rnd() - .5) * .35; }
    const st = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(.03, .28, -.05), V(.0, .62, -.16)]), 20, .17, 12), phys({ color: '#4c5a26', roughness: .8 }), top), cap = mesh(new THREE.SphereGeometry(.18, 14, 10), phys({ color: '#8b8254', roughness: .9 }), top); cap.scale.y = .45; cap.position.set(0, .74, -.16); st.position.y = .12; this.stalk = top; scene.add(this.group);
  }
  open(on) { this.halves.forEach(o => { o.userData.cap.visible = on; }); }
}

// ---------- water beads on the slate, and a few drops of juice ----------
{ const g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), o = new THREE.InstancedMesh(g, phys({ color: '#1d2a33', roughness: .03, transparent: true, opacity: .34, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false }), 130); let n = 0; while (n < 130) { const x = (rnd() - .5) * 92, z = (rnd() - .5) * 62; if (Math.abs(x) < 19 && Math.abs(z) < 14) continue; const r = .1 + Math.pow(rnd(), 4) * .42; o.setMatrixAt(n++, M.makeScale(r * (1 + rnd() * .3), r * .5, r).setPosition(x, FLOOR + .01, z)); } scene.add(o); }
const juiceMat = lit(phys({ color: '#b3361c', roughness: .05, clearcoat: 1, transparent: true, opacity: .75, depthWrite: false })), drop = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); export const juice = [];
export function spill(x, y, z, s) { const o = mesh(drop, juiceMat); o.castShadow = false; o.position.set(x, y, z); o.scale.set(s, s * .16, s * .8); juice.push(o); }
export const still = (o, on) => o.traverse(q => { if (q.isMesh && !q.material.transparent) { q.castShadow = !on; on ? q.layers.enable(STATIC) : q.layers.disable(STATIC); } }); // things that stay put get the stored soft shadow
