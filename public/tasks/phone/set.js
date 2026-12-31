// This game's own set: renderer, averaged picture, desk light, table and mat. Nothing here is shared with other tasks.
// The phone's glass is the flat plane y = 0. y is up, x is right, z is towards you. Units are cm. The mat is at MAT, the table at TABLE.
import * as THREE from 'three';
import { EXRLoader } from '../../shared/vendor/EXRLoader.js';
export const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const canvas = $('view'), stage = $('stage'), FRAMES = 24;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .86;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#d9d4ca');
const gl = renderer.getContext(); gl.getExtension('OES_texture_float_linear');
const buf = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const live = buf(4); let sumA = buf(), sumB = buf(); sumA.texture.type = sumB.texture.type = gl.getExtension('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mix = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ vec3 n=min(texture2D(b,vUv).rgb,vec3(9.)); gl_FragColor=vec4(k>=1.?n:mix(texture2D(a,vUv).rgb,n,k),1.); }' });
const show = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, ar: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D a; uniform float ar;
void main(){ vec3 c=texture2D(a,vUv).rgb; vec2 p=(vUv-.5)*vec2(min(ar,1.4),min(1./ar,1.4)); c*=1.-.3*smoothstep(.3,1.05,length(p)*1.2); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/110.; }` });
const paint = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, flat); };


// ---------- light: a big soft window behind you on the left, and a low desk lamp that makes dust shine ----------
export const MAT = -.86, TABLE = -1.02, key = new THREE.DirectionalLight('#fff1dc', 2.7);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -.0005; key.shadow.normalBias = .02; Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 5, far: 90 }); key.position.set(-20, 38, -17); scene.add(key, key.target);
scene.add(new THREE.HemisphereLight('#e6eefa', '#b7a896', .3));
const packed = (await import('../../shared/assets/env-studio.js')).default.split(',')[1], exr = new EXRLoader().parse(Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer);
{ const t = new THREE.DataTexture(exr.data, exr.width, exr.height, exr.format, exr.type); t.colorSpace = exr.colorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); }
scene.environmentIntensity = .5; scene.environmentRotation.y = 1.1;
export const phys = o => new THREE.MeshPhysicalMaterial(o), mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
export function rounded(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }

const loader = new THREE.TextureLoader(), load = async (f, rep, srgb) => { const t = await loader.loadAsync('assets/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const [terrazzo, leather, grain] = await Promise.all([load('terrazzo.jpg', [5, 5], 1), load('leather_c.jpg', [.16, .16], 1), load('leather_n.jpg', [.16, .16])]);
{ const t = mesh(new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2), phys({ map: terrazzo, roughness: .32, clearcoat: .3, clearcoatRoughness: .25 })); t.position.set(6, TABLE, -8); t.castShadow = false; }
// A soft dark patch where something sits on something else.
export function contact(w, d, soft, k, to = scene) { const g = new THREE.PlaneGeometry(w + soft * 4, d + soft * 4).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: new THREE.Vector4(w / 2, d / 2, soft, k) } }, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform vec4 s; void main(){ vec2 q=abs(p)-s.xy; float d=length(max(q,0.))+min(max(q.x,q.y),0.); gl_FragColor=vec4(.05,.05,.07,s.w*pow(1.-smoothstep(-s.z,s.z*1.9,d),1.7)); }' }), o = new THREE.Mesh(g, m); o.renderOrder = -1; to.add(o); return o; }
{ // the desk mat, with a stitched edge
  const W = 34, D = 25, g = new THREE.ExtrudeGeometry(rounded(W, D, 1.3), { depth: .06, bevelSize: .06, bevelThickness: .05, bevelSegments: 4, curveSegments: 14 }); g.rotateX(-Math.PI / 2); g.translate(0, MAT - .11, 0);
  const m = mesh(g, phys({ map: leather, normalMap: grain, normalScale: new THREE.Vector2(.55, .55), roughness: .58, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#cfe0ec') })); m.castShadow = false; m.position.set(0, 0, .3); const c = contact(W, D, .7, .5); c.position.set(.12, TABLE + .004, .42);
  const n = [], put = (x, z, a) => n.push([x, z, a]), X = W / 2 - .55, Z = D / 2 - .55, R = 1, s = .52; for (let x = -X + R; x < X - R + .1; x += s) { put(x, Z, 0); put(x, -Z, 0); } for (let z = -Z + R; z < Z - R + .1; z += s) { put(X, z, Math.PI / 2); put(-X, z, Math.PI / 2); } for (const [a, b, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 1; i < 3; i++) { const t = q * Math.PI / 2 + i / 3 * Math.PI / 2; put(a * (X - R) + Math.cos(t) * R, b * (Z - R) + Math.sin(t) * R, -t + Math.PI / 2); }
  const st = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.045, .27, 4, 8).rotateZ(Math.PI / 2), phys({ color: '#f3ede0', roughness: .75 }), n.length), o = new THREE.Object3D(); n.forEach(([x, z, a], i) => { o.position.set(x, MAT + .012, z + .3); o.rotation.set(0, a, 0); o.updateMatrix(); st.setMatrixAt(i, o.matrix); }); st.receiveShadow = true; scene.add(st);
}

// ---------- drawing: moving pictures are drawn once, a still one is averaged over a few frames for clean edges ----------
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
let W = 0, H = 0, still = 0, pace = 16, worn = 0, cap = 2;
export const look = { get still() { return still; } };
export function size(camera) { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return false; const pr = Math.min(devicePixelRatio || 1, cap); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); W = Math.floor(w * pr); H = Math.floor(h * pr); for (const t of [live, sumA, sumB]) t.setSize(W, H); show.uniforms.ar.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix(); still = 0; return true; }
export function draw(camera, moving, dt) {
  if (!W) return; if (moving) { still = 0; if (cap > 1.25) { pace = lerp(pace, Math.min(50, dt * 1000), .06); worn = pace > 28 ? worn + 1 : 0; if (worn > 45) { cap = 1.25; size(camera); } } } if (still > FRAMES) return;
  if (still) camera.setViewOffset(W, H, halton(still, 2) - .5, halton(still, 3) - .5, W, H); else camera.clearViewOffset();
  renderer.setRenderTarget(live); renderer.render(scene, camera); camera.clearViewOffset(); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = still ? 1 / (still + 2) : 1; paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; show.uniforms.a.value = sumA.texture; paint(show, null); still++;
}
export function photo(camera, w, h) {
  const old = camera.aspect; renderer.setPixelRatio(1); renderer.setSize(w, h, false); [live, sumA, sumB].forEach(t => t.setSize(w, h)); camera.aspect = w / h; camera.updateProjectionMatrix();
  for (let i = 0; i < 12; i++) { camera.setViewOffset(w, h, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, w, h); renderer.setRenderTarget(live); renderer.render(scene, camera); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = 1 / (i + 1); paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; } camera.clearViewOffset();
  show.uniforms.a.value = sumA.texture; show.uniforms.ar.value = w / h; paint(show, null); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); camera.aspect = old; size(camera); return c;
}
