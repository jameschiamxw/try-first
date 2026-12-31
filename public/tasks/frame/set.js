// This game's own set: renderer, averaged picture, window light and small helpers. Nothing here is shared with other tasks.
// Two places, side by side in one world, and both are the flat plane y = 0 seen from +y. x is right, z is down the picture. Units are cm.
// The wall is at x = 0 (y points into the room). The table is at x = TABLE (y points up), so the same code drags things in both.
import * as THREE from 'three';
import { EXRLoader } from '../../shared/vendor/EXRLoader.js';
export const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TABLE = 400;
export const canvas = $('view'), stage = $('stage'), FRAMES = 24;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .66;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#22343c');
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
export function renderTo(rt, fragmentShader) { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }); paint(m, rt); renderer.setRenderTarget(null); m.dispose(); }

// ---------- light: afternoon sun through a window up on the right ----------
export const DAY = V(.50, .66, -.56).normalize();
export const uSun = { value: DAY.clone() }, uWin = { value: 1 }, key = new THREE.DirectionalLight('#ffeacf', 3.5);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4.5; key.shadow.bias = -.0005; key.shadow.normalBias = .05; Object.assign(key.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 20, far: 300 }); scene.add(key, key.target);
export const sun = (x = key.target.position.x) => { key.target.position.set(x, 0, 6); key.position.copy(uSun.value).multiplyScalar(150).add(key.target.position); }; sun(0);
const fill = new THREE.HemisphereLight('#dfe8f2', '#8a7a68', .42); scene.add(fill);
const packed = (await import('../../shared/assets/env-studio.js')).default.split(',')[1], exr = new EXRLoader().parse(Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer);
{ const t = new THREE.DataTexture(exr.data, exr.width, exr.height, exr.format, exr.type); t.colorSpace = exr.colorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); }
scene.environmentIntensity = .42; scene.environmentRotation.y = 2.2;
// Panes of window light. The middle pane covers the whole work area, so the light there never changes.
export const GOBO = `uniform float uWin; uniform vec3 uSun; float gobo(vec3 w){ w.x-=step(200.,w.x)*400.; vec2 q=w.xz-uSun.xz/uSun.y*w.y; q-=(vec2(.50,-.56)/.66-uSun.xz/uSun.y)*90.; q.x+=q.y*.20;
 float a=smoothstep(-37.,-33.5,q.x)*(1.-smoothstep(33.,36.5,q.x)), b=smoothstep(41.,44.5,q.x)*(1.-smoothstep(108.,112.,q.x)), c=smoothstep(-108.,-104.,q.x)*(1.-smoothstep(-45.,-41.5,q.x));
 float r=smoothstep(-42.,-38.5,q.y)*(1.-smoothstep(44.,48.,q.y)); return mix(1.,.05+.95*max(a,max(b,c))*r,uWin); }`;
export function lit(m) { // the same window light on loose objects
  if (m.userData.lit) return m; m.userData.lit = true; const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, { uWin, uSun }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 atW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\natW=instanceMatrix*atW;\n#endif\nvAt=(modelMatrix*atW).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; ' + GOBO).replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gobo(vAt);')); };
  m.customProgramCacheKey = () => 'frame-lit' + (before.name || '') + m.uuid; return m;
}
export const phys = o => new THREE.MeshPhysicalMaterial(o), mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); if (m.isMeshPhysicalMaterial) lit(m); return o; };
export function rounded(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
// A soft dark patch where something sits close to something else.
export function contact(w, d, soft, k, to = scene) { const g = new THREE.PlaneGeometry(w + soft * 4, d + soft * 4).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: new THREE.Vector4(w / 2, d / 2, soft, k) } }, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform vec4 s; void main(){ vec2 q=abs(p)-s.xy; float d=length(max(q,0.))+min(max(q.x,q.y),0.); gl_FragColor=vec4(.02,.03,.04,s.w*pow(1.-smoothstep(-s.z,s.z*1.9,d),1.7)); }' }), o = new THREE.Mesh(g, m); o.renderOrder = -1; to.add(o); return o; }
const loader = new THREE.TextureLoader();
export const load = async (f, rx, ry, srgb) => { const t = await loader.loadAsync('assets/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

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
