// The balcony set for this game only: daylight, teak table, canvas mat, blurred view. The other games use shared/stage.js.
// Light rule of the site: never change light or resolution between moving and still, or the picture flickers.
import * as THREE from 'three';
import { EXRLoader } from '../../shared/vendor/EXRLoader.js';
export const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const canvas = $('view'), stage = $('stage'), phone = matchMedia('(pointer: coarse)').matches;
export const TABLE = -.45; const FRAMES = 24; // height of the planks. The mat's top is 0

// ---------- renderer and averaged picture ----------
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#26331f');
const buf = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
renderer.getContext().getExtension('OES_texture_float_linear'); const live = buf(4); let sumA = buf(), sumB = buf(); sumA.texture.type = sumB.texture.type = renderer.getContext().getExtension('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mix = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ vec3 n=min(texture2D(b,vUv).rgb,vec3(9.)); gl_FragColor=vec4(k>=1.?n:mix(texture2D(a,vUv).rgb,n,k),1.); }' });
const show = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, ar: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D a; uniform float ar;
void main(){ vec3 c=texture2D(a,vUv).rgb; vec2 p=(vUv-.5)*vec2(min(ar,1.4),min(1./ar,1.4)); c*=1.-.32*smoothstep(.3,1.1,length(p)*1.25); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/110.; }` });
const paint = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, flat); };

// ---------- light: morning sun from the left, bright open sky ----------
export const KEY = V(-52, 66, 14), key = new THREE.DirectionalLight('#ffe9cf', 3.7); key.position.copy(KEY); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0012; key.shadow.normalBias = .05; Object.assign(key.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 5, far: 190 }); scene.add(key, key.target);
scene.add(new THREE.HemisphereLight('#d3e3f3', '#a48768', 1.15));
// Soft shade near round things: each entry is a ball (x, y, z, radius) that hides part of the sky. K is how solid it is.
export const N_SHADE = 7, SHADE = { value: Array.from({ length: N_SHADE }, () => new THREE.Vector4(0, -500, 0, 1)) }, SHADE_K = { value: new Array(N_SHADE).fill(1) };
// skip: which entry is the object itself. inside: a vec4 uniform (x, rim height, z, radius) for things down in a pot. leaf: lets sun shine through.
export function lit(m, { skip = -1, inside = null, leaf = null, extra = null, key: name = '' } = {}) {
  if (m.userData.lit) return m; m.userData.lit = true; m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uShade: SHADE, uShadeK: SHADE_K, uSkip: { value: skip } }, inside ? { uIn: inside } : {}, leaf || {}, extra?.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${extra?.vHead || ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvec4 atW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\natW=instanceMatrix*atW;\n#endif\nvAt=(modelMatrix*atW).xyz; ${extra?.vBody || ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform vec4 uShade[${N_SHADE}]; uniform float uShadeK[${N_SHADE}]; uniform int uSkip; ${inside ? 'uniform vec4 uIn;' : ''} ${leaf ? 'uniform float uOld,uYoung;' : ''} ${extra?.fHead || ''}`)
      .replace('#include <aomap_fragment>', `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float o=1.; for(int i=0;i<${N_SHADE};i++){ if(i==uSkip) continue; vec3 d=uShade[i].xyz-vAt; float l=length(d), r=uShade[i].w; o*=1.-uShadeK[i]*clamp(dot(wn,d/l)*.75+.25,0.,1.)*clamp(r*r/(l*l),0.,1.); }
${inside ? 'float dp=max(uIn.y-vAt.y,0.)/uIn.w, rr=length(vAt.xz-uIn.xz)/uIn.w; o*=mix(1.,.24,smoothstep(0.,1.5,dp))*(1.-.4*smoothstep(.6,1.,rr)*smoothstep(0.,.3,dp));' : ''}
reflectedLight.indirectDiffuse*=o; reflectedLight.indirectSpecular*=o*o; ${extra?.after || ''} }`);
    if (leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ float g=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.45,.07)*(.35+g*3.4),uOld); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.52,.11)*(.45+g*3.),uYoung); if(!gl_FrontFacing) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g)*vec3(.95,1.15,.7),.3)*1.3; }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float bk=max(dot(-normal,directLight.direction),0.); reflectedLight.directDiffuse+=directLight.color*bk*diffuseColor.rgb*vec3(1.25,1.5,.45)*.42; }`);
    if (extra?.color) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + extra.color);
    if (extra?.normal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', extra.normal);
    if (extra?.rough) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + extra.rough);
  }; m.customProgramCacheKey = () => `bal-${!!inside}-${!!leaf}-${name}`; return m;
}

// ---------- loading ----------
const texs = new THREE.TextureLoader(), AN = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const tex = async (f, srgb) => { const t = await texs.loadAsync(new URL('assets/' + f + '.jpg', import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = AN; return t; };
const names = ['leaf_c', 'leaf_a', 'leaf_n', 'soil_c', 'soil_n', 'mat_c', 'mat_n', 'loose_c', 'loose_n', 'teak_c', 'teak_n', 'teak_r', 'terra_c', 'terra_n', 'canvas_c', 'canvas_n', 'balcony'];
export const T = {}; const [, room] = await Promise.all([Promise.all(names.map(async n => { T[n] = await tex(n, /_c$|balcony/.test(n)); })), import('../../shared/assets/env-studio.js').then(m => { const d = new EXRLoader().parse(Uint8Array.from(atob(m.default.split(',')[1]), c => c.charCodeAt(0)).buffer), t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = d.colorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; return t; })]);
room.mapping = THREE.EquirectangularReflectionMapping; { const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(room).texture; p.dispose(); room.dispose(); } scene.environmentIntensity = .5; scene.environmentRotation.y = 2.6;
export const mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, phys = o => new THREE.MeshPhysicalMaterial(o);
export const lathe = (pts, m, to, seg = 96, smooth = false) => mesh(new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(70) : round(pts), seg), m, to);
function round(pts) { // softens the corners of a turned shape
  const P = pts.map(p => new THREE.Vector2(...p)), o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], r = Math.min(.22, a.distanceTo(b) * .4, b.distanceTo(c) * .4), p = b.clone().lerp(a, r / a.distanceTo(b)), q = b.clone().lerp(c, r / b.distanceTo(c)); for (let j = 0; j <= 4; j++) { const t = j / 4; o.push(new THREE.Vector2((1 - t) ** 2 * p.x + 2 * t * (1 - t) * b.x + t * t * q.x, (1 - t) ** 2 * p.y + 2 * t * (1 - t) * b.y + t * t * q.y)); } } o.push(P.at(-1)); return o;
}

// ---------- table, mat, view ----------
const TW = 230, TD = 128, TZ = 6; { const g = new THREE.BoxGeometry(TW, 4, TD), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 96 + .3, (p.getZ(i) + (Math.abs(g.attributes.normal.getZ(i)) > .5 ? p.getY(i) + 2 : 0)) / 96); const t = mesh(g, lit(phys({ map: T.teak_c, normalMap: T.teak_n, roughnessMap: T.teak_r, roughness: 1.05, color: '#e8dccf', normalScale: new THREE.Vector2(.9, .9) }))); t.position.set(0, TABLE - 2, TZ); t.castShadow = false; }
export const MW = 118, MD = 78; { // canvas potting mat with a raised edge, pinched at the corners. Big enough that everything stands inside the edge
  const g = new THREE.PlaneGeometry(MW, MD, 236, 156); g.rotateX(-Math.PI / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const ex = Math.max(0, Math.abs(x) - (MW / 2 - 3.2)), ez = Math.max(0, Math.abs(z) - (MD / 2 - 3.2)), e = Math.min(3.2, Math.hypot(ex, ez)); u.setXY(i, x / 9, z / 9); const lift = 2.5 * Math.pow(e / 3.2, 1.7) * (1 + .1 * Math.sin(x * .32) + .09 * Math.sin(z * .4 + 1)); p.setY(i, lift + (e ? 0 : .035 * Math.sin(x * .3 + z * .12) * Math.sin(z * .23))); p.setX(i, x - Math.sign(x) * ex * .45); p.setZ(i, z - Math.sign(z) * ez * .45); } g.computeVertexNormals();
  const m = lit(phys({ map: T.canvas_c, normalMap: T.canvas_n, roughness: .92, color: '#f4ede0', side: THREE.DoubleSide, normalScale: new THREE.Vector2(.8, .8), sheen: .2 })), o = mesh(g, m); o.name = 'mat';
  const pts = []; const hx = MW / 2 - 1.44, hz = MD / 2 - 1.44, r = 1.6; for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let j = 0; j <= 5; j++) { const t = (a + j / 5) * Math.PI / 2; pts.push(V(sx * (hx - r) + Math.cos(t) * r, 2.5 + .1 * Math.sin(pts.length), sz * (hz - r) + Math.sin(t) * r)); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', .1), 400, .34, 10, true), lit(phys({ color: '#1d4437', roughness: .8 })));
}
{ const t = T.balcony; t.repeat.set(2, 1); t.wrapT = THREE.ClampToEdgeWrapping; const o = new THREE.Mesh(new THREE.CylinderGeometry(430, 430, 420, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, color: '#e6e6e6' })); o.position.y = -52; o.rotation.y = .62; scene.add(o); const f = new THREE.Mesh(new THREE.CircleGeometry(432, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#364a26' })); f.position.y = -261; scene.add(f); }

// ---------- drawing ----------
let W = 0, H = 0, still = 0, pace = 16, worn = 0, cap = 2; // a slow machine gets fewer pixels, decided once, so the picture never switches back and forth
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export function size(camera) { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return false; const pr = Math.min(devicePixelRatio || 1, cap); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); W = Math.floor(w * pr); H = Math.floor(h * pr); for (const t of [live, sumA, sumB]) t.setSize(W, H); show.uniforms.ar.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix(); still = 0; return true; }
export function draw(camera, moving, dt) { // moving pictures are drawn once; a still one is averaged over a few frames for clean edges
  if (!W) return; if (moving) { still = 0; if (cap > 1.25) { pace = lerp(pace, Math.min(50, dt * 1000), .06); worn = pace > 28 ? worn + 1 : 0; if (worn > 45) { cap = 1.25; size(camera); } } } if (still > FRAMES) return;
  if (still) camera.setViewOffset(W, H, halton(still, 2) - .5, halton(still, 3) - .5, W, H); else camera.clearViewOffset();
  renderer.setRenderTarget(live); renderer.render(scene, camera); camera.clearViewOffset(); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = still ? 1 / (still + 2) : 1; paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; show.uniforms.a.value = sumA.texture; paint(show, null); still++;
}
export function photo(camera, w, h) { // one finished picture on a canvas, for the share card
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); [live, sumA, sumB].forEach(t => t.setSize(w, h)); camera.aspect = w / h; camera.updateProjectionMatrix();
  for (let i = 0; i < 12; i++) { camera.setViewOffset(w, h, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, w, h); renderer.setRenderTarget(live); renderer.render(scene, camera); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = 1 / (i + 1); paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; } camera.clearViewOffset();
  show.uniforms.a.value = sumA.texture; show.uniforms.ar.value = w / h; paint(show, null); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); size(camera); return c;
}
