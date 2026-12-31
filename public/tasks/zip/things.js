// The jacket, zip, slider, caught lining, pencil and tweezers. All made in code. Units are cm.
// The zip runs along z. +z is the hem, where the zip is closed. The slider sits at zs, and the teeth part above it.
import * as THREE from 'three';
import { V, clamp, lerp, ss, scene, phys, mesh, pic } from './set.js';
let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const PITCH = .27, MOUTH = .75, HEM = 7;
const [twC, twN, tpC, tpN, saN, taC, taN] = await Promise.all([pic('twill_c.jpg', 1), pic('twill_n.jpg'), pic('tape_c.jpg', 1), pic('tape_n.jpg'), pic('satin_n.jpg'), pic('tatami_c.jpg', 1), pic('tatami_n.jpg')]);
const N2 = k => new THREE.Vector2(k, k);

// ---------- how far each side has moved from the middle, d cm above the slider ----------
export const uni = { uZs: { value: 0 }, uTear: { value: 0 } };
export const gap = d => { const e = Math.max(0, d - .5), q = e * e / (e + .35); return .27 * ss(-.35, .8, d) + 2.2 * (1 - Math.exp(-q * .36 / 2.2)); };
const curl = d => .16 * ss(.7, 3.5, d);
const MOVE = `uniform float uZs; float gapAt(float d){ float e=max(0.,d-.5),q=e*e/(e+.35); return .27*smoothstep(-.35,.8,d)+2.2*(1.-exp(-q*.36/2.2)); }
vec3 part(vec3 p){ float d=uZs-p.z,w=smoothstep(.45,1.9,p.x),e=max(0.,d+.9),q=e*e/(e+2.4),far=.27*smoothstep(-1.6,2.4,d)+2.2*(1.-exp(-q*.36/2.2)); return vec3(mix(gapAt(d),max(far,gapAt(d)-.12),w)*mix(1.,.45,smoothstep(1.5,14.,p.x)),.16*smoothstep(.7,3.5,d)*exp(-p.x*p.x*.35),0.); }`;
const moves = m => { m.onBeforeCompile = s => { s.uniforms.uZs = uni.uZs; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + MOVE).replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 transformed+=part((instanceMatrix*vec4(transformed,1.)).xyz);
#else
 transformed+=part(transformed);
#endif`); }; m.customProgramCacheKey = () => 'part'; return m; };
const depth = moves(new THREE.MeshDepthMaterial()); const parts = o => { o.customDepthMaterial = depth; o.frustumCulled = false; return o; };

// ---------- soft noise ----------
const G = Array.from({ length: 4096 }, rnd), at2 = (i, j) => G[((j & 63) << 6) + (i & 63)], sm = t => t * t * (3 - 2 * t);
export const nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j); return lerp(lerp(at2(i, j), at2(i + 1, j), a), lerp(at2(i, j + 1), at2(i + 1, j + 1), a), b) * 2 - 1; };

// ---------- jacket ----------
export const jacket = new THREE.Group(); scene.add(jacket); export const sides = [1, -1].map(s => { const g = new THREE.Group(); g.scale.x = s; jacket.add(g); return g; });
const OLIVE = '#4d4829', twill = moves(phys({ map: twC, normalMap: twN, normalScale: N2(.75), color: OLIVE, roughness: .78, sheen: .12, sheenRoughness: .45, sheenColor: new THREE.Color('#c3c98f'), envMapIntensity: .55 }));
const S1 = .84, S2 = 1.62, BAND = 5.2, gauss = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
function top(x, z, k) { // height of the outer cloth. Seams sink, and the cloth between them puckers the way sewn cloth does
  const pk = (nz(z * 1.9 + k * 31, x * .7 + 5) * .6 + nz(z * 4.1 + k * 17, x * .9) * .4), out = ss(2, 6.5, x), f = nz(x * .16 + z * .1 + k * 9, z * .15 - x * .05 + 3) * .5 + nz(x * .3 - z * .16 + 40, z * .24 + k * 13) * .28;
  let y = .115 - .05 * gauss(x, S1, .05) - .06 * gauss(x, S2, .055) + .026 * gauss(x, 1.22, .3) + pk * .034 * gauss(x, 1.25, .7) + out * (.42 + f * .75) + .03 * nz(x * 1.1, z * .9) * ss(1.7, 2.6, x);
  const b = ss(BAND - .5, BAND + .4, z); y = lerp(y, .17 + .02 * nz(x * 2.4, z * 1.2) + .05 * out * Math.sin(x * .5), b) - .1 * gauss(z, BAND, .07) * ss(.6, .75, x); return y;
}
sides.forEach((g, k) => {
  const xs = [[1.15, 0], [.8, 0]]; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 - i / 6 * Math.PI; xs.push([.66 + Math.cos(a) * .058, .057 + Math.sin(a) * .058]); } for (let x = .7; x < 22; x += x < 2 ? .035 : x < 7 ? .16 : .6) xs.push([x, null]);
  const zs = []; for (let z = -34; z < HEM - .3; z += z < -12 ? .5 : z > BAND - .3 && z < BAND + .3 ? .04 : .11) zs.push([z, 0]); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; zs.push([HEM - .3 + Math.sin(a) * .3, 1 - Math.cos(a)]); }
  const P = [], U = [], I = [], n = xs.length; let run = 0; const us = xs.map((x, i) => { const a = Array.isArray(x) ? x[0] : x, b = i ? (Array.isArray(xs[i - 1]) ? xs[i - 1][0] : xs[i - 1]) : a; return run += Math.max(.012, Math.abs(a - b)); });
  for (const [z, r] of zs) xs.forEach((q, i) => { let x, y; if (Array.isArray(q)) { x = q[0]; y = q[1] == null ? top(x, z, k) : q[1] + (top(.7, z, k) - .115) * (i / 9); } else { x = q; y = 0; } x += .02 * nz(z * 1.3 + k * 20, 2) * gauss(x, .6, .3); P.push(x, y - r * (y + 1.15), z); U.push(us[i] / 1.5, z / 1.5); });
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); parts(mesh(geo, twill, g));
  // tape
  const T = new THREE.PlaneGeometry(1.35, 46, 14, 300).rotateX(-Math.PI / 2).translate(.70, 0, -16.22), p = T.attributes.position, uv = T.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, .012 * nz(z * 2, x * 3) + .05 * gauss(x, .09, .07)); uv.setXY(i, x / .9, z / .9); } T.computeVertexNormals(); parts(mesh(T, tapeM(), g));
  // the corded edge the teeth bite on
  const cord = new THREE.CylinderGeometry(.062, .062, 40, 8, 260, true).rotateX(Math.PI / 2).translate(.08, 0, -13.8), cu = cord.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) * .3, cu.getY(i) * 40 / .5); parts(mesh(cord, tapeM(), g));
  // stitching: two rows beside the zip, one along the waistband
  const st = [], M = new THREE.Matrix4(); for (const x of [S1, S2]) for (let z = -20; z < HEM - .45; z += .27) st.push([x, z, 0]); for (let x = .95; x < 21; x += .27) for (const z of [BAND + .12]) st.push([x, z, 1]);
  for (const turn of [0, 1]) { const L = st.filter(s => s[2] === turn), geoS = new THREE.CapsuleGeometry(.021, .15, 4, 7); turn ? geoS.rotateZ(Math.PI / 2) : geoS.rotateX(Math.PI / 2); const o = new THREE.InstancedMesh(geoS, threadM(), L.length); L.forEach(([x, z], i) => o.setMatrixAt(i, M.makeTranslation(x, top(x, z, k) + .016, z))); o.castShadow = o.receiveShadow = true; g.add(parts(o)); }
});
function tapeM() { return tapeM.m ||= moves(phys({ map: tpC, normalMap: tpN, normalScale: N2(1), color: '#3f3c25', roughness: .9, sheen: .08, sheenRoughness: .5, sheenColor: new THREE.Color('#aab27a'), envMapIntensity: .5, side: THREE.DoubleSide })); }
function threadM() { return threadM.m ||= moves(phys({ color: '#625d38', roughness: .7, sheen: .15, sheenColor: new THREE.Color('#dfe3b8'), envMapIntensity: .6 })); }

// ---------- the mat, and the lining at the back of the jacket ----------
{ const g = new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 90 / 12, uv.getY(i) * 90 / 12); const o = mesh(g, phys({ map: taC, normalMap: taN, normalScale: N2(.9), color: '#bdb79c', roughness: .7, envMapIntensity: .45 })); o.position.y = -1.2; o.castShadow = false; }
const ORANGE = '#a63107', satin = o => phys({ color: ORANGE, normalMap: saN, normalScale: N2(.2), roughness: .55, specularIntensity: .4, sheen: .12, sheenRoughness: .4, sheenColor: new THREE.Color('#ff7a35'), specularColor: new THREE.Color('#ffb080'), envMapIntensity: .6, side: THREE.DoubleSide, ...o });
export const LOW = -.92; const bed = (x, z) => LOW + .16 * nz(x * .5 + z * .22, z * .13 + 7) + .07 * nz(x * 1.5 - z * .5, z * .5) + .035 * (1 - Math.abs(nz(x * 1.7 + z * .6, z * .7 + 20))); { const g = new THREE.PlaneGeometry(16, 40, 110, 260).rotateX(-Math.PI / 2).translate(0, LOW, -14), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, bed(x, z)); uv.setXY(i, x / 1.6, z / 1.6); } g.computeVertexNormals(); mesh(g, satin()); }

// ---------- metal: brass that has been handled. Patches differ in shade and shine ----------
const aged = (m, key, k = 1) => { m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', `#include <begin_vertex>
 vOb=transformed;
#ifdef USE_INSTANCING
 vOb+=instanceMatrix[3].xyz*7.;
#endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOb; float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 float wa=n3(vOb*3.1)*.65+n3(vOb*9.)*.35, sc=n3(vOb*vec3(70.,70.,70.)); roughnessFactor=clamp(roughnessFactor+(wa-.45)*.22*${k.toFixed(2)}+(sc-.5)*.07,.08,1.); diffuseColor.rgb*=mix(.86,1.04,smoothstep(.2,.7,wa))*(.97+.06*sc);`);
}; m.customProgramCacheKey = () => 'aged' + key + k; return m; };
const brass = aged(phys({ color: '#c9b080', metalness: .86, roughness: .27, envMapIntensity: 1.5 }), 'b'), toothM = aged(phys({ color: '#ccb07a', metalness: .88, roughness: .3, envMapIntensity: 1.4 }), 't', .8), dull = aged(phys({ color: '#a48b5c', metalness: .8, roughness: .55, envMapIntensity: 1.2 }), 'd');

// ---------- teeth ----------
const Z0 = 5.95, COUNT = 104;
const toothG = (() => { // seen from above: a flat bar, square where it bites the tape, a rounded raised head inside
  const s = new THREE.Shape(), a = .043; s.moveTo(.36, -a); s.lineTo(.36, a); s.lineTo(-.06, a); s.quadraticCurveTo(-.115, a, -.115, 0); s.quadraticCurveTo(-.115, -a, -.06, -a); s.closePath();
  const bar = new THREE.ExtrudeGeometry(s, { depth: .165, bevelThickness: .016, bevelSize: .014, bevelSegments: 3, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, -.085, 0);
  const nib = new THREE.SphereGeometry(.07, 18, 14).scale(1, 1.02, .86).translate(-.085, .022, 0).toNonIndexed(); const all = new THREE.BufferGeometry(); const b = bar.index ? bar.toNonIndexed() : bar;
  for (const n of ['position', 'normal']) { const A = b.attributes[n].array, B = nib.attributes[n].array, C = new Float32Array(A.length + B.length); C.set(A); C.set(B, A.length); all.setAttribute(n, new THREE.BufferAttribute(C, 3)); } return all;
})();
export const rows = [0, 1].map(() => { const o = new THREE.InstancedMesh(toothG, toothM, COUNT); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; jacket.add(o); const c = new THREE.Color('#fff'); for (let i = 0; i < COUNT; i++) o.setColorAt(i, c); return o; });
export const toothZ = (k, i) => Z0 - i * PITCH - (k ? PITCH / 2 : 0), toothX = (k, z) => (k ? -1 : 1) * (gap(uni.uZs.value - z) + .1);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = V(1, 1, 1), jig = Array.from({ length: COUNT * 2 }, () => (rnd() - .5) * .05);
export function setTeeth() { const zs = uni.uZs.value; rows.forEach((o, k) => { const s = k ? -1 : 1; for (let i = 0; i < COUNT; i++) { const z = toothZ(k, i), d = zs - z, g = gap(d), a = Math.atan((gap(d + .05) - gap(d - .05)) / .1); E.set(0, k ? Math.PI - a : a, 0); E.y += jig[k * COUNT + i]; Q.setFromEuler(E); M.compose(V(s * g, curl(d) + .035, z), Q, one); o.setMatrixAt(i, M); } o.instanceMatrix.needsUpdate = true; }); }
const cw = new THREE.Color('#ffffff'), cg = new THREE.Color('#4a4f59'), ct = new THREE.Color(); export const shade = (k, i, v) => { rows[k].setColorAt(i, ct.lerpColors(cw, cg, clamp(v, 0, 1) * .75)); rows[k].instanceColor.needsUpdate = true; };
{ // bottom stop: the box at the hem end
  const s = new THREE.Shape(); s.roundRect?.(-.34, -.42, .68, .84, .07); const pts = [[-.34, -.42], [.34, -.42], [.34, .42], [-.34, .42]]; if (!s.curves.length) { s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p)); s.closePath(); } mesh(new THREE.ExtrudeGeometry(s, { depth: .2, bevelThickness: .035, bevelSize: .03, bevelSegments: 3 }).rotateX(-Math.PI / 2), brass, jacket).position.set(0, -.06, Z0 + .52); }

// ---------- slider: two shields joined by a post, a bridge on top, and a pull that swings on it ----------
export const slider = new THREE.Group(); scene.add(slider);
{
  const sh = (w = 1) => { const s = new THREE.Shape(); s.moveTo(0, .74); s.lineTo(.3 * w, .73); s.quadraticCurveTo(.52 * w, .71, .66 * w, .5); s.quadraticCurveTo(.7 * w, .42, .68 * w, .3); s.lineTo(.62 * w, .02); s.quadraticCurveTo(.5 * w, -.22, .48 * w, -.5); s.quadraticCurveTo(.47 * w, -.72, .3 * w, -.74); s.lineTo(-.3 * w, -.74); s.quadraticCurveTo(-.47 * w, -.72, -.48 * w, -.5); s.quadraticCurveTo(-.5 * w, -.22, -.62 * w, .02); s.lineTo(-.68 * w, .3); s.quadraticCurveTo(-.7 * w, .42, -.66 * w, .5); s.quadraticCurveTo(-.52 * w, .71, -.3 * w, .73); s.closePath(); return s; };
  const plate = y => { const g = new THREE.ExtrudeGeometry(sh(), { depth: .05, bevelThickness: .04, bevelSize: .045, bevelSegments: 5, curveSegments: 14 }).rotateX(-Math.PI / 2); mesh(g, brass, slider).position.y = y; return g; }; plate(.22); plate(-.3);
  for (const s of [1, -1]) { const c = new THREE.CatmullRomCurve3([V(.67, 0, -.36), V(.63, 0, -.05), V(.52, 0, .2), V(.49, 0, .66)].map(p => V(p.x * s, 0, p.z))), f = new THREE.Shape(); f.moveTo(-.05, -.12); f.lineTo(.05, -.12); f.lineTo(.05, .1); f.lineTo(-.05, .1); f.closePath(); // side walls that fold down over the teeth
    for (const y of [.15, -.14]) { const P = c.getPoints(24), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 28, .075, 10); const o = mesh(g, brass, slider); o.position.y = y; } }
  mesh(new THREE.CylinderGeometry(.09, .15, .5, 16), brass, slider).position.set(0, 0, -.6);
  // bridge
  const b = new THREE.Shape(); b.moveTo(.70, .24); b.lineTo(.70, .46); b.bezierCurveTo(.70, .60, .62, .655, .48, .655); b.lineTo(-.42, .60); b.bezierCurveTo(-.62, .58, -.70, .50, -.72, .34); b.lineTo(-.72, .24); b.lineTo(-.58, .24); b.bezierCurveTo(-.56, .42, -.48, .47, -.36, .475); b.lineTo(.42, .52); b.bezierCurveTo(.52, .52, .56, .48, .56, .42); b.lineTo(.56, .24); b.closePath();
  mesh(new THREE.ExtrudeGeometry(b, { depth: .27, bevelThickness: .05, bevelSize: .035, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -.135).rotateY(Math.PI / 2), brass, slider);
}
export const pull = new THREE.Group(); slider.add(pull); pull.position.set(0, .43, .08);
{ // drawn flat along +y, then laid along +z
  const s = new THREE.Shape(); s.moveTo(-.5, 0); s.quadraticCurveTo(-.56, 0, -.56, .08); s.lineTo(-.55, 1.0); s.bezierCurveTo(-.53, 1.35, -.70, 1.45, -.72, 1.85); s.bezierCurveTo(-.72, 2.25, -.38, 2.4, 0, 2.4); s.bezierCurveTo(.38, 2.4, .72, 2.25, .72, 1.85); s.bezierCurveTo(.70, 1.45, .53, 1.35, .55, 1.0); s.lineTo(.56, .08); s.quadraticCurveTo(.56, 0, .5, 0); s.closePath();
  const h = new THREE.Path(); h.moveTo(-.3, .13); h.lineTo(-.3, 1.02); h.lineTo(.3, 1.02); h.lineTo(.3, .13); h.closePath(); s.holes.push(h); const o = new THREE.Path(); o.absellipse(0, 1.88, .5, .3, 0, Math.PI * 2, true); s.holes.push(o);
  mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelThickness: .035, bevelSize: .035, bevelSegments: 5, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, .025, 0), brass, pull);
  const r = new THREE.Shape(); r.moveTo(-.4, 1.13); r.lineTo(.4, 1.13); r.quadraticCurveTo(.42, 1.3, .5, 1.5); r.quadraticCurveTo(0, 1.35, -.5, 1.5); r.quadraticCurveTo(-.42, 1.3, -.4, 1.13); const o2 = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(r.getPoints(10).map(p => new THREE.Vector2(p.x, -p.y)))).rotateX(-Math.PI / 2), dull); o2.position.y = .064; o2.receiveShadow = true; pull.add(o2);
}
export const REST = .14; export const swing = a => { pull.rotation.x = a; }; swing(REST);

// ---------- the caught lining: one piece of cloth, pinched to a point where the slider bites ----------
const NU = 84, NV = 58, silk = satin(); silk.onBeforeCompile = s => { s.uniforms.uTear = uni.uTear; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; uniform float uTear;').replace('#include <map_fragment>', `{ vec2 q=(vC*1.6-vec2(.0,.75)); q=vec2(q.x+.25*q.y,q.y-.2*q.x); float r=length(q/vec2(.13,.42)/max(uTear,.001))+.22*sin(q.y*70.)*sin(q.x*37.+2.); if(uTear>.01){ diffuseColor.rgb*=mix(vec3(.05,.03,.03),vec3(1.),smoothstep(.75,1.25,r)); diffuseColor.rgb+=vec3(.5,.22,.1)*smoothstep(.25,.0,abs(r-1.05))*step(.35,sin(q.y*170.)); } }`); };
const tg = new THREE.BufferGeometry(), TP = new Float32Array((NU + 1) * (NV + 1) * 3), TU = new Float32Array((NU + 1) * (NV + 1) * 2); { const I = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const a = i * (NV + 1) + j; TU[a * 2] = (j / NV - .5) * 3 / 1.6; TU[a * 2 + 1] = i / NU * 4.2 / 1.6; if (i < NU && j < NV) I.push(a, a + 1, a + NV + 1, a + 1, a + NV + 2, a + NV + 1); } tg.setIndex(I); tg.setAttribute('position', new THREE.BufferAttribute(TP, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(TU, 2)); }
export const lining = mesh(tg, silk); lining.frustumCulled = false;
// f: how free it is, t: how far it is tucked away, T: how tight you hold it, m: where the slider mouth was, hx hz: where you pull it
export function drape({ f, t, T, m, hx = 0, hz = 0 }) {
  const zs = uni.uZs.value, ax = lerp(-.05, -.42, f), ay = lerp(.02, .10, f), az = lerp(m + .4, m - .75, f), t1 = ss(0, .6, t), t2 = ss(.25, 1, t), pl = (1 - .55 * T) * (1 - .8 * t);
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, bell = Math.sin(Math.PI * Math.min(1, u * 1.02)), spread = Math.pow(u, lerp(.95, .62, f));
    for (let j = 0; j <= NV; j++) {
      const v = j / NV * 2 - 1, a = i * (NV + 1) + j, wob = nz(u * 4 + 11, v * 2.2 + 4), z = lerp(az, m - 4.3 + .5 * v * v, u) + f * (1 - u) ** 3 * (.35 * v * v - .1 + .16 * wob), g = gap(zs - z) - .05;
      const pg = v * 8.4 + 1.6 * nz(v * 2.2 + 3, u * 1.6) + .8 * nz(u * 2.6, v + 8), ridge = 1 - Math.abs(Math.sin(pg)) ** .8, crush = nz(u * 9 + v * 3, v * 7 + 9) * .6 + nz(u * 17, v * 13 + u * 5) * .4;
      let x = lerp(ax, -.35, u) + v * lerp(.12 + .42 * f, 2.3, spread) + .05 * bell * Math.sin(pg * 2 + 1) * pl;
      const lap = g + lerp(lerp(.5, .55, f), -.14, ss(.02, .66, u)) * (1 - t1) - .14 * t1, low = ss(.55, .85, u); x = lerp(Math.min(x, g - .07), x, low); x = lerp(Math.max(x, -lap + (.03 * wob)), x, low);
      const flat = bed(x, z) + .015, k = ss(0, .82, u), fade = 1 - ss(.45, .98, u); let y = lerp(ay, flat, k ** .8) + fade * bell * (.2 * ridge * pl + .05) + .055 * crush * fade * (1 - .5 * T) * (1 - .85 * t) * Math.min(1, u * 6 + f) - .03 * ss(.55, 1, u); const over = ss(g - .34, g - .02, -x) * (1 - low) * (1 - t1); y = lerp(y, .2 + .055 * ridge + .05 * wob + curl(zs - z) + .05 * f, over);
      const hold = T * bell * (1 - v * v) * (1 - low * .5); y += .5 * hold; x += hx * hold; const zz = z + hz * hold; y = lerp(y, flat - .2 * Math.max(ss(.85, 1, u), ss(.75, 1, Math.abs(v)), 1 - ss(0, .15, u)) + .04 * ridge * fade, t2) - .3 * ss(.7, 1, t);
      TP[a * 3] = x; TP[a * 3 + 1] = y; TP[a * 3 + 2] = zz;
    }
  }
  tg.attributes.position.needsUpdate = true; tg.computeVertexNormals();
}

// ---------- loose threads ----------
export class Strand { // a thread along a list of points, rebuilt in place
  constructor(max, r, mat, to = scene, sides = 6) { this.max = max; this.r = r; this.k = sides + 1; this.sides = sides; const I = []; this.g = new THREE.BufferGeometry(); for (const a of ['position', 'normal']) this.g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(max * this.k * 3), 3)); for (let i = 0; i < max - 1; i++) for (let j = 0; j < sides; j++) { const a = i * this.k + j; I.push(a, a + this.k, a + 1, a + 1, a + this.k, a + this.k + 1); } this.g.setIndex(I); this.mesh = mesh(this.g, mat, to); this.mesh.frustumCulled = false; }
  set(pts) { const n = Math.min(pts.length, this.max), P = this.g.attributes.position.array, N = this.g.attributes.normal.array, t = V(), u = V(), w = V(); for (let i = 0; i < n; i++) { t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); u.set(.13, 1, .07).addScaledVector(t, -t.y - .13 * t.x - .07 * t.z).normalize(); w.crossVectors(t, u); const r = this.r * (i === 0 || i === n - 1 ? .4 : 1); for (let j = 0; j <= this.sides; j++) { const a = j / this.sides * 6.2832, c = Math.cos(a), s = Math.sin(a), k = (i * this.k + j) * 3; for (const [q, o] of [['x', 0], ['y', 1], ['z', 2]]) { N[k + o] = u[q] * c + w[q] * s; P[k + o] = pts[i][q] + N[k + o] * r; } } } this.g.setDrawRange(0, (n - 1) * this.sides * 6); this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; return this; }
}
const fibre = phys({ color: '#e2571a', roughness: .5, sheen: .6, sheenColor: new THREE.Color('#ffb48a'), envMapIntensity: .8 }); export const loose = [0, 1, 2].map(() => [0, 1].map(() => new Strand(34, .019, fibre)));

// ---------- pencil: the point is the origin, the body goes up y ----------
export const pencil = new THREE.Group(); scene.add(pencil);
{ const L = 15, r = .36, lead = phys({ color: '#33363b', metalness: .55, roughness: .38 }), wood = document.createElement('canvas'); wood.width = 128; wood.height = 64; const w = wood.getContext('2d'); w.fillStyle = '#dcb07c'; w.fillRect(0, 0, 128, 64); for (let i = 0; i < 90; i++) { w.fillStyle = `rgba(${rnd() < .5 ? '140,88,44' : '244,214,168'},${.08 + rnd() * .2})`; w.fillRect(rnd() * 128, 0, .6 + rnd() * 1.6, 64); } const wt = new THREE.CanvasTexture(wood); wt.colorSpace = THREE.SRGBColorSpace;
  mesh(new THREE.LatheGeometry([[0, 0], [.018, .008], [.03, .04], [.095, .46]].map(p => new THREE.Vector2(...p)), 24), lead, pencil); mesh(new THREE.CylinderGeometry(r * 1.0, .092, 1.25, 36, 1, true).translate(0, .45 + .625, 0), phys({ map: wt, roughness: .75 }), pencil);
  const lac = phys({ color: '#7a0d12', roughness: .3, clearcoat: 1, clearcoatRoughness: .1 }), hex = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + .5236, q = a + .5236; hex[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03); } hex.closePath();
  const body = new THREE.ExtrudeGeometry(hex, { depth: L, bevelThickness: .02, bevelSize: .03, bevelSegments: 3, steps: 1 }).rotateX(-Math.PI / 2); const p = body.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 1) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) + 1.62 - .12); } mesh(body, lac, pencil);
  mesh(new THREE.CylinderGeometry(r * .99, r * .99, .22, 6).rotateY(Math.PI / 6 + Math.PI / 2).scale(1.08, 1, 1.08).translate(0, L - .6, 0), brass, pencil); }

// ---------- tweezers: the tips are the origin ----------
export const tweezers = new THREE.Group(); scene.add(tweezers); const steel = aged(phys({ color: '#d9dde2', metalness: 1, roughness: .24, envMapIntensity: 1.3 }), 's', .5);
const arms = [1, -1].map(d => { const s = new THREE.Shape(); s.moveTo(-.035, 0); s.lineTo(.035, 0); s.bezierCurveTo(.09, 1.2, .3, 2, .34, 3.4); s.bezierCurveTo(.36, 5, .28, 7, .2, 9); s.lineTo(-.2, 9); s.bezierCurveTo(-.28, 7, -.36, 5, -.34, 3.4); s.bezierCurveTo(-.3, 2, -.09, 1.2, -.035, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelThickness: .015, bevelSize: .012, bevelSegments: 2, curveSegments: 20, steps: 1 }), p = g.attributes.position; const h = new THREE.Group(); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + .42 * Math.sin(clamp(y / 9, 0, 1) * Math.PI) ** .8); } g.computeVertexNormals(); mesh(g, steel, h); h.scale.z = d; tweezers.add(h); return h; });
export const grip = a => arms.forEach((h, i) => { h.position.z = (i ? -1 : 1) * a * .13; }); grip(1);
pencil.visible = tweezers.visible = false;

// ---------- a white ring that says where ----------
export const hint = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .95, depthTest: false, side: THREE.DoubleSide, toneMapped: false })); hint.renderOrder = 9; { const o = new THREE.Mesh(new THREE.RingGeometry(1, 1.17, 64), new THREE.MeshBasicMaterial({ color: '#0f3b31', depthTest: false, transparent: true, side: THREE.DoubleSide, toneMapped: false })); o.renderOrder = 9; hint.add(o); } hint.visible = false; scene.add(hint);
