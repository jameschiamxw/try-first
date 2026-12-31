// This game's own set: morning light, bamboo counter, patterned kitchen tiles. Nothing here is shared with other tasks.
// Units are cm. The table top is y = 0, y is up, z comes towards you. Rule: never change light or resolution between moving and still.
import * as THREE from 'three';
import { EXRLoader } from '../../shared/vendor/EXRLoader.js';
export const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const canvas = $('view'), stage = $('stage'), FRAMES = 24;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#c9b48f');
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


// ---------- light: a morning window on the left ----------
export const key = new THREE.DirectionalLight('#fff0dc', 3.1); key.position.set(-48, 66, 14); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3; key.shadow.bias = -.0006; key.shadow.normalBias = .015; Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 190 }); scene.add(key, key.target);
scene.add(new THREE.HemisphereLight('#e6e4ee', '#a9835c', .75));
const packed = (await import('../../shared/assets/env-studio.js')).default.split(',')[1], exr = new EXRLoader().parse(Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer);
{ const t = new THREE.DataTexture(exr.data, exr.width, exr.height, exr.format, exr.type); t.colorSpace = exr.colorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); }
scene.environmentIntensity = .55; scene.environmentRotation.y = 1.4;
export const phys = o => new THREE.MeshPhysicalMaterial(o), mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

// ---------- pictures drawn in code ----------
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const pic = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
const load = async (f, srgb = true) => { const t = await new THREE.TextureLoader().loadAsync(new URL('assets/' + f, import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
const [woodC, woodN, wallC] = await Promise.all([load('bamboo_c.jpg'), load('bamboo_n.jpg', false), load('wall_c.jpg')]);
export const blobs = pic(256, 256, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(38,24,14,1)'); q.addColorStop(.45, 'rgba(38,24,14,.75)'); q.addColorStop(.7, 'rgba(38,24,14,.24)'); q.addColorStop(1, 'rgba(38,24,14,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
// Dark where a thing touches the table. It fades as the thing is lifted.
export function contact(r, k = .6) { const m = new THREE.MeshBasicMaterial({ map: blobs, transparent: true, opacity: k, depthWrite: false }), o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), m); o.position.y = .02; o.renderOrder = 1; scene.add(o); o.k = k; o.under = (p, on = true) => { o.position.set(p.x, .02, p.z); o.visible = on && p.y < 12; m.opacity = k * clamp(1 - p.y / 6, 0, 1); }; return o; }
{ for (const t of [woodC, woodN]) { t.repeat.set(4, 3); t.offset.set(.13, .4); } const t = mesh(new THREE.BoxGeometry(220, 4, 150), phys({ map: woodC, normalMap: woodN, normalScale: new THREE.Vector2(.5, .5), roughness: .42, clearcoat: .25, clearcoatRoughness: .3, color: '#b9a288' })); t.position.set(0, -2, 15); t.castShadow = false;
  wallC.repeat.set(4.4, 2.2); wallC.offset.set(.1, 0); const w = mesh(new THREE.PlaneGeometry(264, 132), phys({ map: wallC, roughness: .32, color: '#d9d4cc', emissive: '#ffffff', emissiveMap: wallC, emissiveIntensity: .28, envMapIntensity: .7 })); w.position.set(0, 66, -60); w.castShadow = false;
  const j = new THREE.Mesh(new THREE.PlaneGeometry(264, 22), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: pic(4, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(40,24,12,0)'); q.addColorStop(1, 'rgba(40,24,12,.55)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) })); j.material.map.wrapS = j.material.map.wrapT = THREE.ClampToEdgeWrapping; j.position.set(0, 11, -59.7); scene.add(j); }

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
