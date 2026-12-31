// This game's own set: evening light, marble table, ochre limewashed wall. Nothing here is shared with other tasks.
// Units are cm. The table top is y = 0, y is up, z comes towards you. Rule: never change light or resolution between moving and still.
import * as THREE from 'three';
import { EXRLoader } from '../../shared/vendor/EXRLoader.js';
export const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const canvas = $('view'), stage = $('stage'), FRAMES = 24;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#5d3a1c');
const gl = renderer.getContext(); gl.getExtension('OES_texture_float_linear');
const buf = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const live = buf(4), swap = [buf(4), buf(4)]; live.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); let sumA = buf(), sumB = buf(); sumA.texture.type = sumB.texture.type = gl.getExtension('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mix = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ vec3 n=min(texture2D(b,vUv).rgb,vec3(9.)); gl_FragColor=vec4(k>=1.?n:mix(texture2D(a,vUv).rgb,n,k),1.); }' });
const show = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, ar: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D a; uniform float ar;
void main(){ vec3 c=texture2D(a,vUv).rgb; vec2 p=(vUv-.5)*vec2(min(ar,1.4),min(1./ar,1.4)); c*=1.-.3*smoothstep(.3,1.05,length(p)*1.2); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/110.; }` });
const paint = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, flat); };


// ---------- light: a low evening sun from the left, a warm room ----------
export const key = new THREE.DirectionalLight('#ffe2bd', 3.3); key.position.set(-46, 62, 40); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -.0008; key.shadow.normalBias = .03; Object.assign(key.shadow.camera, { left: -46, right: 46, top: 46, bottom: -40, near: 5, far: 190 }); scene.add(key, key.target);
scene.add(new THREE.HemisphereLight('#e6e4ee', '#a9835c', .75));
const packed = (await import('../../shared/assets/env-studio.js')).default.split(',')[1], exr = new EXRLoader().parse(Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer);
{ const t = new THREE.DataTexture(exr.data, exr.width, exr.height, exr.format, exr.type); t.colorSpace = exr.colorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); }
scene.environmentIntensity = .55; scene.environmentRotation.y = 1.4;
export const phys = o => new THREE.MeshPhysicalMaterial(o), mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

// ---------- pictures drawn in code ----------
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const pic = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
const marble = await new THREE.TextureLoader().loadAsync(new URL('assets/marble.jpg', import.meta.url).href); marble.colorSpace = THREE.SRGBColorSpace; marble.wrapS = marble.wrapT = THREE.MirroredRepeatWrapping; marble.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const lime = pic(512, 512, (g, w) => { // written pixel by pixel: stacked gradients leave a dot pattern
  const im = g.createImageData(w, w), cell = n => { const v = Array.from({ length: n * n }, rnd); return (x, y) => { const X = x * n / w, Y = y * n / w, i = Math.floor(X), j = Math.floor(Y), u = ss(0, 1, X - i), t = ss(0, 1, Y - j), q = (a, b) => v[(b % n) * n + a % n]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), t); }; }, A = [cell(3), cell(7), cell(16), cell(48), cell(150)], K = [.36, .28, .18, .1, .08];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let n = 0; A.forEach((f, k) => { n += K[k] * f((x + y * .35) % w, y * 1.0); }); let pane = 0; for (const s of [120, 235]) { const X = x - s - (y - 160) * .15; pane += ss(0, 26, X) * (1 - ss(74, 100, X)) * ss(130, 160, y) * (1 - ss(400, 440, y)); } const k = .74 + n * .5 + pane * .13, i = (y * w + x) * 4; im.data[i] = 178 * k + rnd() - .5; im.data[i + 1] = 139 * k + rnd() - .5; im.data[i + 2] = 92 * k + rnd() - .5; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
export const blobs = pic(256, 256, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(38,24,14,1)'); q.addColorStop(.45, 'rgba(38,24,14,.75)'); q.addColorStop(.7, 'rgba(38,24,14,.24)'); q.addColorStop(1, 'rgba(38,24,14,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
// Dark where a thing touches the table. It fades as the thing is lifted.
export function contact(r, k = .6) { const m = new THREE.MeshBasicMaterial({ map: blobs, transparent: true, opacity: k, depthWrite: false }), o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), m); o.position.y = .02; o.renderOrder = 1; scene.add(o); o.k = k; o.under = (p, on = true) => { o.position.set(p.x, .02, p.z); o.visible = on && p.y < 12; m.opacity = k * clamp(1 - p.y / 6, 0, 1); }; return o; }
export const table = phys({ map: marble, roughness: .22, clearcoat: .4, clearcoatRoughness: .12, color: '#d8d0c6' });
{ marble.repeat.set(4.02, 1.94); marble.offset.set(.2, .13); const t = mesh(new THREE.BoxGeometry(340, 4, 164), table); t.position.set(0, -2, -13); t.castShadow = false;
  const w = mesh(new THREE.PlaneGeometry(420, 300), phys({ map: lime, roughness: .95, envMapIntensity: .5 })); w.position.set(0, 60, -95); w.castShadow = w.receiveShadow = false;
  const j = new THREE.Mesh(new THREE.PlaneGeometry(420, 34), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: pic(4, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(40,24,12,0)'); q.addColorStop(1, 'rgba(40,24,12,.62)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) })); j.material.map.wrapS = j.material.map.wrapT = THREE.ClampToEdgeWrapping; j.position.set(0, 17, -94.5); scene.add(j); }

// ---------- drawing: moving pictures are drawn once, a still one is averaged over a few frames for clean edges ----------
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
let W = 0, H = 0, still = 0, pace = 16, worn = 0, cap = 2;
export const look = { get still() { return still; } };
export function size(camera) { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return false; const pr = Math.min(devicePixelRatio || 1, cap); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); W = Math.floor(w * pr); H = Math.floor(h * pr); for (const t of [live, ...swap, sumA, sumB]) t.setSize(W, H); show.uniforms.ar.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix(); still = 0; return true; }
// The solid things first, then the glass on top of them (see glass.js).
const same = new THREE.ShaderMaterial({ uniforms: { a: { value: null } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 vUv; uniform sampler2D a; void main(){ gl_FragColor=texture2D(a,vUv); }' }), copy = (from, to) => { same.uniforms.a.value = from.texture; paint(same, to); };
let glazier = null; export const useGlass = f => { glazier = f; };
function pictured(camera) { renderer.setRenderTarget(live); renderer.render(scene, camera); return glazier ? glazier(camera, live, live.depthTexture, swap, copy) : live; }
export function draw(camera, moving, dt) {
  if (!W) return; if (moving) { still = 0; if (cap > 1) { pace = lerp(pace, Math.min(50, dt * 1000), .06); worn = pace > 28 ? worn + 1 : 0; if (worn > 45) { cap = cap > 1.25 ? 1.25 : 1; worn = 0; size(camera); } } } if (still > FRAMES) return;
  if (still) camera.setViewOffset(W, H, halton(still, 2) - .5, halton(still, 3) - .5, W, H); else camera.clearViewOffset();
  const now = pictured(camera); camera.clearViewOffset(); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = now.texture; mix.uniforms.k.value = still ? 1 / (still + 2) : 1; paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; show.uniforms.a.value = sumA.texture; paint(show, null); still++;
}
export function photo(camera, w, h) {
  const old = camera.aspect; renderer.setPixelRatio(1); renderer.setSize(w, h, false); [live, ...swap, sumA, sumB].forEach(t => t.setSize(w, h)); camera.aspect = w / h; camera.updateProjectionMatrix();
  for (let i = 0; i < 12; i++) { camera.setViewOffset(w, h, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, w, h); const now = pictured(camera); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = now.texture; mix.uniforms.k.value = 1 / (i + 1); paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; } camera.clearViewOffset();
  show.uniforms.a.value = sumA.texture; show.uniforms.ar.value = w / h; paint(show, null); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); camera.aspect = old; size(camera); return c;
}
