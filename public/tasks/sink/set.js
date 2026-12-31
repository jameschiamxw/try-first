// This game's own set: a kitchen sink under a window, yellow finger tiles, pale quartz. Nothing here is shared with other tasks.
// Units are cm. The counter top is y = 0, y is up, z comes towards you. Rule: never change light or resolution between moving and still.
// Water needs three looks at the room: what is under it, what it mirrors, and the picture itself. All three are drawn in draw().
import * as THREE from 'three';
export const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const canvas = $('view'), stage = $('stage'), FRAMES = 20;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; renderer.autoClear = true;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfc8ba');
const gl = renderer.getContext(); gl.getExtension('OES_texture_float_linear');
const buf = (samples = 0, depth = samples > 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const live = buf(4); let sumA = buf(), sumB = buf(); sumA.texture.type = sumB.texture.type = gl.getExtension('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
export const under = buf(4, true), mirror = buf(0, true); under.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mix = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ vec3 n=min(texture2D(b,vUv).rgb,vec3(9.)); gl_FragColor=vec4(k>=1.?n:mix(texture2D(a,vUv).rgb,n,k),1.); }' });
const show = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, ar: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D a; uniform float ar;
void main(){ vec3 c=texture2D(a,vUv).rgb; vec2 p=(vUv-.5)*vec2(min(ar,1.4),min(1./ar,1.4)); c*=1.-.22*smoothstep(.35,1.05,length(p)*1.2); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/110.; }` });
const paint = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, flat); };

export const phys = o => new THREE.MeshPhysicalMaterial(o), mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
let seed = 11; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const pic = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
// smooth repeating noise, for stone, grime and steel
export const cell = (nx, ny = nx) => { const v = Array.from({ length: nx * ny }, rnd); return (u, w) => { const X = u * nx, Y = w * ny, i = Math.floor(X), j = Math.floor(Y), a = ss(0, 1, X - i), b = ss(0, 1, Y - j), q = (p, r) => v[(r % ny) * nx + p % nx]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); }; };
export const pixels = (w, h, fn, srgb = true) => pic(w, h, g => { const im = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const c = fn(x / w, y / h, x, y); im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }, srgb);

// ---------- the room: window behind the sink, tiles below it. Steel and water look like whatever this looks like ----------
const WALL = -31, SILL = 20.5;
const yard = pic(512, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#e9f1f6'); q.addColorStop(.55, '#dfe9ea'); q.addColorStop(.78, '#c3ccb8'); q.addColorStop(1, '#929c86'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.filter = 'blur(13px)'; for (let i = 0; i < 90; i++) { g.fillStyle = `hsla(${85 + rnd() * 45},${10 + rnd() * 14}%,${46 + rnd() * 30}%,.6)`; g.beginPath(); g.arc(rnd() * w, h * (.62 + rnd() * .4), 14 + rnd() * 38, 0, 7); g.fill(); } g.fillStyle = 'rgba(226,218,205,.85)'; g.fillRect(w * .62, h * .2, w * .2, h * .5); });
const pane = new THREE.MeshBasicMaterial({ map: yard, color: new THREE.Color(3.6, 3.7, 3.8) }), frameM = phys({ color: '#eceae4', roughness: .42 });
const room = new THREE.Group(); scene.add(room);
{ const w = new THREE.Mesh(new THREE.PlaneGeometry(116, 92), pane); w.position.set(4, SILL + 50, WALL - 7); room.add(w);
  const bar = (x, y, a, b, d = 6) => { const o = mesh(new THREE.BoxGeometry(a, b, d), frameM, room); o.position.set(x, y, WALL - 4); return o; };
  bar(-56, SILL + 50, 6, 96); bar(64, SILL + 50, 6, 96); bar(4, SILL + 4, 124, 5); bar(4, SILL + 97, 124, 6); bar(4, SILL + 50, 5.5, 92); bar(4, SILL + 58, 114, 2.6, 4);
  const sill = mesh(new THREE.BoxGeometry(150, 2.2, 7), frameM, room); sill.position.set(4, SILL + .6, WALL - 2.2); }
// yellow finger tiles: each one is a real, slightly crooked slab, so the shine breaks up like fired glaze
{ const s = new THREE.Shape(), a = 1.02, b = 4.65, r = .25; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: .4, bevelThickness: .22, bevelSize: .16, bevelSegments: 3, curveSegments: 3 }), n = 88, t = new THREE.InstancedMesh(g, phys({ color: '#fff', roughness: .16, clearcoat: 1, clearcoatRoughness: .05 }), n * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (let i = 0; i < n * 2; i++) { const row = i < n ? 0 : 1; q.setFromEuler(new THREE.Euler((rnd() - .5) * .03, (rnd() - .5) * .05, (rnd() - .5) * .006)); t.setMatrixAt(i, M.compose(V((i % n - n / 2) * 2.5 + 1, 5 + row * 9.9, WALL + (rnd() - .5) * .1), q, V(1, 1, 1))); t.setColorAt(i, c.setHSL(.118 + (rnd() - .5) * .012, .74 + rnd() * .1, .5 + (rnd() - .5) * .1)); }
  t.receiveShadow = true; t.frustumCulled = false; scene.add(t); const gr = mesh(new THREE.PlaneGeometry(240, 20.6), phys({ color: '#d9d2c2', roughness: .95 })); gr.position.set(0, 10.2, WALL + .05); gr.castShadow = false; }

const probe = new THREE.Scene(); // a bigger stand-in for the rest of the kitchen, used only for reflections
{ const B = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }), P = (w, h, m, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); probe.add(o); };
  P(500, 500, B('#fbf4e8', .78), 0, 190, 90, Math.PI / 2); P(500, 260, B('#e4dccd', .8), 0, 100, 300); P(400, 260, B('#e2dacb', .85), -210, 100, 100, 0, Math.PI / 2); P(400, 260, B('#d8cdbc', .6), 210, 100, 100, 0, Math.PI / 2); P(500, 500, B('#a08a70', .5), 0, -30, 100, Math.PI / 2);
  P(500, 50, B('#d8a92e', .5), 0, -4, WALL - 1); P(500, 76, B('#dcdad4', .66), 0, -7, 7, Math.PI / 2); P(47, 35, B('#a39d92', .34), 0, -6.6, 1, Math.PI / 2); P(500, 80, B('#b98d5e', .42), 0, -48, 46); for (const x of [-90, -45, 0, 45, 90]) P(3, 76, B('#2b2119', .2), x, -48, 45); P(200, 120, B('#d9d0c0', .5), -156, 88, WALL - 1); P(200, 120, B('#d9d0c0', .5), 164, 88, WALL - 1); P(500, 80, B('#d9d0c0', .5), 0, 164, WALL - 1); P(116, 92, pane, 4, SILL + 50, WALL); P(5.5, 92, B('#eceae4', .8), 4, SILL + 50, WALL + 1); P(114, 2.6, B('#eceae4', .8), 4, SILL + 58, WALL + 1); P(70, 90, B('#fff3df', 3.2), 90, 80, 298); P(60, 40, B('#3a2f26', .3), -50, 50, 296); }
const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
{ const c = new THREE.CubeCamera(.5, 900, cubeRT); c.position.set(0, 5, -8); c.update(renderer, probe); const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(probe, 0, .5, 900).texture; p.dispose(); }
export const cube = cubeRT.texture; scene.environmentIntensity = .95;

export const key = new THREE.DirectionalLight('#fff4e2', 2.5); key.position.set(-34, 82, -52); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .05; Object.assign(key.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 5, far: 190 }); scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#ffe9cf', .55); fill.position.set(40, 60, 90); scene.add(fill); scene.add(new THREE.HemisphereLight('#f4f3ee', '#8c7a63', .35));
room.traverse(o => { o.castShadow = false; });

// pale quartz: a fine, quiet grain
{ const a = cell(5), b = cell(23), c = cell(160), stone = pixels(512, 512, (u, v) => { const k = 1 + (a(u, v) - .5) * .05 + (b(u, v) - .5) * .05 + (c(u, v) - .5) * .13 + (rnd() - .5) * .05 - (rnd() > .994 ? .16 : 0); return [214 * k, 213 * k, 208 * k]; }); stone.repeat.set(.028, .028);
  const s = new THREE.Shape(); s.moveTo(-130, -75); s.lineTo(130, -75); s.lineTo(130, 31.2); s.lineTo(-130, 31.2); const h = new THREE.Path(), A = 25, B = 19, R = 6; h.moveTo(-A + R, -B); h.lineTo(A - R, -B); h.absarc(A - R, -B + R, R, -Math.PI / 2, 0); h.lineTo(A, B - R); h.absarc(A - R, B - R, R, 0, Math.PI / 2); h.lineTo(-A + R, B); h.absarc(-A + R, B - R, R, Math.PI / 2, Math.PI); h.lineTo(-A, -B + R); h.absarc(-A + R, -B + R, R, Math.PI, Math.PI * 1.5); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, -3, 0); const o = mesh(g, phys({ map: stone, roughness: .3, clearcoat: .25, clearcoatRoughness: .18 })); o.castShadow = false; }
const smudge = pic(256, 256, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(40,34,26,1)'); q.addColorStop(.5, 'rgba(40,34,26,.72)'); q.addColorStop(.74, 'rgba(40,34,26,.2)'); q.addColorStop(1, 'rgba(40,34,26,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
export function contact(r, x, z, k = .5) { const o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: smudge, transparent: true, opacity: k, depthWrite: false })); o.position.set(x, .03, z); o.renderOrder = 1; scene.add(o); return o; }

// ---------- drawing ----------
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
let W = 0, H = 0, still = 0, pace = 16, worn = 0, cap = 2;
// Water bends light, so whatever is under it looks lifted. The lift is done while drawing (depths shrink towards the surface), so nothing can show twice
const proj = new THREE.Matrix4(), squeeze = new THREE.Matrix4(), dirV = new THREE.Vector3();
function lift(camera, L) { camera.updateMatrixWorld(); camera.getWorldDirection(dirV); const c = Math.min(1, Math.max(.35, -dirV.y)), k = c / (1.333 * Math.sqrt(1 - (1 - c * c) / 1.777)); squeeze.set(1, 0, 0, 0, 0, k, 0, L * (1 - k), 0, 0, 1, 0, 0, 0, 0, 1); proj.copy(camera.projectionMatrix); pool.pv.multiplyMatrices(proj, camera.matrixWorldInverse).multiply(squeeze); camera.projectionMatrix.multiplyMatrices(pool.pv, camera.matrixWorld); }
export const look = { get still() { return still; } }, cut = new THREE.Plane(V(0, 1, 0), 1e5), pool = { on: true, level: -6, mesh: null, hide: [], skin: [], mirrorMat: new THREE.Matrix4(), inv: new THREE.Matrix4(), pv: new THREE.Matrix4() };
renderer.clippingPlanes = [cut]; // always one plane, so no shader is rebuilt between looks
const sizes = (w, h) => { for (const t of [live, sumA, sumB]) t.setSize(w, h); under.setSize(Math.ceil(w * .75), Math.ceil(h * .75)); mirror.setSize(Math.ceil(w * .6), Math.ceil(h * .6)); };
export function size(camera) { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return false; const pr = Math.min(devicePixelRatio || 1, cap); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); W = Math.floor(w * pr); H = Math.floor(h * pr); sizes(W, H); show.uniforms.ar.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix(); still = 0; return true; }
const vcam = new THREE.PerspectiveCamera(), dir = V(0, 0, 0), BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), clear = new THREE.Color();
function shoot(camera) {
  renderer.shadowMap.needsUpdate = true; scene.updateMatrixWorld(); const m = pool.mesh, L = pool.level;
  if (pool.on) {
    const vis = pool.hide.map(o => o.visible); pool.hide.forEach(o => { o.visible = false; }); m.visible = false;
    const top = pool.skin.filter(o => o.visible && o.position.y > L - .6); top.forEach(o => { o.visible = false; }); /* what floats is drawn once, on top, never again below */ cut.normal.set(0, -1, 0); cut.constant = L + .02; renderer.setRenderTarget(under); lift(camera, L); renderer.render(scene, camera); camera.projectionMatrix.copy(proj); top.forEach(o => { o.visible = true; });
    vcam.projectionMatrix.copy(camera.projectionMatrix); vcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); vcam.near = camera.near; vcam.far = camera.far; camera.getWorldDirection(dir); vcam.position.set(camera.position.x, 2 * L - camera.position.y, camera.position.z); vcam.up.set(0, -1, 0); vcam.lookAt(vcam.position.x + dir.x, vcam.position.y - dir.y, vcam.position.z + dir.z); vcam.updateMatrixWorld();
    cut.normal.set(0, 1, 0); cut.constant = -L - .02; const bg = scene.background; scene.background = null; renderer.getClearColor(clear); renderer.setClearColor(0, 0); renderer.setRenderTarget(mirror); renderer.render(scene, vcam); renderer.setClearColor(clear, 1); scene.background = bg;
    pool.mirrorMat.copy(BIAS).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);  pool.inv.copy(pool.pv).invert(); pool.hide.forEach((o, i) => { o.visible = vis[i]; }); m.visible = true;
  } else if (m) m.visible = false;
  cut.normal.set(0, 1, 0); cut.constant = 1e5; renderer.setRenderTarget(live); renderer.render(scene, camera);
}
export function draw(camera, moving, dt) {
  if (!W) return; if (moving) { still = 0; if (cap > 1) { pace = lerp(pace, Math.min(50, dt * 1000), .06); worn = pace > 28 ? worn + 1 : 0; if (worn > 45) { worn = 0; pace = 16; cap = cap > 1.5 ? 1.5 : 1; size(camera); } } } if (still > FRAMES) return;
  if (still) camera.setViewOffset(W, H, halton(still, 2) - .5, halton(still, 3) - .5, W, H); else camera.clearViewOffset();
  shoot(camera); camera.clearViewOffset(); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = still ? 1 / (still + 2) : 1; paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; show.uniforms.a.value = sumA.texture; paint(show, null); still++;
}
export function photo(camera, w, h) {
  const old = camera.aspect; renderer.setPixelRatio(1); renderer.setSize(w, h, false); sizes(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  for (let i = 0; i < 10; i++) { camera.setViewOffset(w, h, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, w, h); shoot(camera); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = 1 / (i + 1); paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; } camera.clearViewOffset();
  show.uniforms.a.value = sumA.texture; show.uniforms.ar.value = w / h; paint(show, null); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); camera.aspect = old; size(camera); return c;
}
