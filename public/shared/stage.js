// The set: renderer, light, stored shadows, board, bowl and tools. Physically based materials and image based light.
// Everything that stays put (fish, board, knife, bowl) has its soft shadows worked out once, while loading, from many light
// positions. Only the tool and loose scales cast a live shadow. So the light is the same whether something moves or not.
import * as THREE from 'three';
import { EXRLoader } from './vendor/EXRLoader.js';
export const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const canvas = $('view'), stage = $('stage'), phone = matchMedia('(pointer: coarse)').matches;
// Every task gets its own board and counter, so no two games look alike. Pick one with <body data-set="butcher">.
// board: width, depth, thickness, corner radius in cm. tile: how many cm of counter one picture covers. wet: water on the board.
const SETS = {
  fishmonger: { board: [52, 29, 2.3, 2.2], dir: 'assets/', wood: 'board', stone: 'stone', tile: 84, woodTint: '#d6d2cc', stoneTint: '#c8d2ce', bump: .55, wet: true },
  butcher: { board: [58, 35, 4.2, 1.1], dir: '../tasks/brisket/assets/', wood: 'block', stone: 'tile', tile: 66, woodTint: '#dcd6d0', stoneTint: '#e6e6e6', bump: .9, stoneBump: .5, wet: false },
  whetstone: { board: [34, 24, .36, 1], dir: '../tasks/knife/assets/', wood: 'cloth', stone: 'slate', tile: 84, woodTint: '#d8d4cc', stoneTint: '#ffffff', bump: 1, stoneBump: .8, wet: false },
};
const SET = SETS[document.body.dataset.set || 'fishmonger'];
export const [BW, BD, BH] = SET.board, FLOOR = -BH - .58; // FLOOR is the height of the counter
export const TOP = 0; const FRAMES = 24; // TOP is the height of the board

// ---------- renderer and averaged picture ----------
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 8, 500); scene.background = new THREE.Color('#0b0e0e');
const buf = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
renderer.getContext().getExtension('OES_texture_float_linear'); const live = buf(4); let sumA = buf(), sumB = buf(); sumA.texture.type = sumB.texture.type = THREE.FloatType;
renderer.getContext().getExtension('EXT_color_buffer_float') || (sumA.texture.type = sumB.texture.type = THREE.HalfFloatType);
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mix = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ vec3 n=min(texture2D(b,vUv).rgb,vec3(9.)); gl_FragColor=vec4(k>=1.?n:mix(texture2D(a,vUv).rgb,n,k),1.); }' });
const show = new THREE.ShaderMaterial({ uniforms: { a: { value: null }, ar: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D a; uniform float ar;
void main(){ vec3 c=texture2D(a,vUv).rgb; vec2 p=(vUv-.5)*vec2(min(ar,1.4),min(1./ar,1.4)); c*=1.-.55*smoothstep(.25,1.05,length(p)*1.25); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/110.; }` });
const paint = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, flat); };

// ---------- light: a big window behind on the left, plus the whole room from above ----------
export const KEY = V(-46, 62, -44), key = new THREE.DirectionalLight('#ffeeda', 3.3), DOME = new THREE.Color('#c9d8ea').multiplyScalar(1.5);
key.position.copy(KEY); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.bias = -.0008; key.shadow.normalBias = .04; Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 40, far: 150 }); scene.add(key, key.target);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const STATIC = 1; const sheet = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }), AREA = { board: [BW + 8, BD + 8.5], stone: [150, 150] };
export const uTool = { value: V(0, 50, 0) }, uMix = { value: 0 };
const sets = [0, 1].map(() => ({ fish: sheet(1024, 1024), board: sheet(1024, 640), stone: sheet(1024, 1024) })); let front = 0, turn = 0; // red: window seen, green: light from the room, alpha: count
// Works out the stored light for a pose that the fish is about to take. ghost is a hidden copy of the fish already in that pose.
// With no fish mesh in ghost (pass null), only the board and counter are worked out, from whatever is on the STATIC layer.
export async function bake(ghost, now) {
  const mine = ++turn, baked = sets[1 - front]; if (Math.abs(uMix.value - front) > .001) uMix.value = front;
  const N = phone ? 56 : 80, S = 58, cam = new THREE.OrthographicCamera(-S, S, S, -S, 10, 230), rt = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType) }), blank = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); cam.layers.set(STATIC);
  const mat = plane => new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { d: { value: rt.depthTexture }, L: { value: V() }, M: { value: new THREE.Matrix4() }, W: { value: new THREE.Matrix4() }, sky: { value: 0 }, area: { value: new THREE.Vector3() } },
    vertexShader: `uniform mat4 W; uniform vec3 area; varying vec3 p,n; void main(){ ${plane ? 'p=vec3((uv.x-.5)*area.x,area.z,(uv.y-.5)*area.y); n=vec3(0.,1.,0.);' : 'p=(W*vec4(position,1.)).xyz; n=normalize(mat3(W)*normal);'} gl_Position=vec4(uv*2.-1.,0.,1.); }`,
    fragmentShader: `uniform sampler2D d; uniform vec3 L; uniform mat4 M; uniform float sky; varying vec3 p,n; void main(){ vec3 m=normalize(n); float c=max(dot(m,L),0.); vec4 q=M*vec4(p+m*.09+L*.05,1.); vec3 s=q.xyz*.5+.5; float v=any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.)))?1.:step(s.z-.0006,texture2D(d,s.xy).r); gl_FragColor=sky>.5?vec4(0.,v*c,0.,0.):vec4(v,0.,0.,1.); }` });
  const jobs = [...(ghost ? [['fish', ghost.geometry, mat(false)]] : []), ['board', new THREE.PlaneGeometry(2, 2), mat(true), TOP], ['stone', new THREE.PlaneGeometry(2, 2), mat(true), FLOOR]].map(([k, g, m, y]) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (AREA[k]) m.uniforms.area.value.set(...AREA[k], y); else m.uniforms.W.value.copy(ghost.matrixWorld); const sc = new THREE.Scene(); sc.add(o); return { rt: baked[k], sc, u: m.uniforms }; });
  ghost?.updateWorldMatrix(true, false); scene.updateMatrixWorld(true); const auto = renderer.autoClear, bg = scene.background; for (const j of jobs) { renderer.setRenderTarget(j.rt); renderer.setClearColor(0, 0); renderer.clear(); } const free = () => { rt.dispose(); rt.depthTexture.dispose(); blank.dispose(); jobs.forEach(j => j.sc.children[0].material.dispose()); };
  for (let i = 1; i <= N * 2; i++) {
    const sky = i > N ? 1 : 0, n = sky ? i - N : i, a = halton(n, 2), b = halton(n, 3) * Math.PI * 2, L = V(); if (sky) { const r = Math.sqrt(a * .985); L.set(Math.cos(b) * r, Math.sqrt(1 - r * r), Math.sin(b) * r); } else { const r = Math.sqrt(a); L.copy(KEY).add(V(Math.cos(b) * 20 * r, Math.sin(b) * 13 * r, -Math.cos(b) * 18 * r)).normalize(); }
    cam.position.copy(L).multiplyScalar(120); cam.up.set(0, Math.abs(L.y) > .98 ? 0 : 1, Math.abs(L.y) > .98 ? 1 : 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); scene.overrideMaterial = blank; scene.background = null; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.shadowMap.autoUpdate = true; scene.overrideMaterial = null; renderer.autoClear = false;
    for (const j of jobs) { j.u.L.value.copy(L); j.u.sky.value = sky; j.u.M.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); renderer.setRenderTarget(j.rt); renderer.render(j.sc, flat); }
    if (i % (now ? 32 : 10) === 0) { renderer.autoClear = auto; scene.background = bg; renderer.setRenderTarget(null); await new Promise(requestAnimationFrame); if (mine !== turn) return free(); }
  }
  renderer.autoClear = auto; scene.background = bg; renderer.setRenderTarget(null); free(); front = 1 - front; if (now) uMix.value = front;
}
// Adds that stored light to any material. kind: 'fish', 'board', 'stone', or nothing for loose objects under an open sky.
// ao: extra shader text for how much light reaches inside places. Two sided skin uses the plain light on its inner side.
export function lit(m, kind, ao) {
  if (m.userData.lit) return m; m.userData.lit = true;
  const before = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r); Object.assign(sh.uniforms, { uDome: { value: DOME }, uTool, uMix, uBakeA: { value: kind ? sets[0][kind].texture : null }, uBakeB: { value: kind ? sets[1][kind].texture : null } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 atW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\natW=instanceMatrix*atW;\n#endif\nvAt=(modelMatrix*atW).xyz;');
    const at = kind === 'fish' ? 'vMapUv' : kind ? `vAt.xz/vec2(${AREA[kind].map(v => v.toFixed(2))})+.5` : '';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform vec3 uDome,uTool; ${kind ? 'uniform sampler2D uBakeA,uBakeB; uniform float uMix;' : ''}`).replace('#include <lights_fragment_begin>', `
float kSeen=1., nUp=inverseTransformDirection(normal,viewMatrix).y, sSeen=nUp>0.?mix(.21,.667,nUp):.21*(1.+nUp);
${kind ? `{ vec4 k=texture2D(uBakeA,${at}), k2=texture2D(uBakeB,${at}); if(k.a>1.&&k2.a>1.${kind === 'board' ? '&&nUp>.5&&vAt.y>-.2' : kind === 'fish' ? '&&gl_FrontFacing' : ''}){ vec2 g=mix(k.rg/k.a,k2.rg/k2.a,uMix); kSeen=g.r; sSeen=g.g; } }
{ vec2 h=(vAt.xz-uTool.xz)/vec2(3.4); sSeen*=1.-.38*exp(-dot(h,h))*exp(-max(uTool.y-vAt.y,0.)*.35); }` : ''}${ao ? `{ float ao=${ao}; kSeen*=ao; sSeen*=ao; }` : ''}
` + THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=kSeen;').replace('getAmbientLightIrradiance( ambientLightColor );', 'getAmbientLightIrradiance( ambientLightColor )+uDome*sSeen;'));
    if (!kind) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular+=material.specularColor*uDome*sSeen*.24*metalnessFactor;'); // metal also mirrors the bright room
  }; m.customProgramCacheKey = () => 'lit-' + (kind || 'open') + m.uuid; return m;
}

// ---------- loading ----------
const texs = new THREE.TextureLoader();
export const texture = async (url, srgb, wrap = true) => { const t = await texs.loadAsync(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
const tex = (f, srgb) => texture(new URL(SET.dir + f, import.meta.url).href, srgb);
export const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; // files packed as text, so nothing has to be fetched
const roomLight = b => { const d = new EXRLoader().parse(b), t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = d.colorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; return t; };
export const [bc, bn, br, sc, sr, sn, env] = await Promise.all([tex(SET.wood + '_c.jpg', 1), tex(SET.wood + '_n.jpg'), tex(SET.wood + '_r.jpg'), tex(SET.stone + '_c.jpg', 1), tex(SET.stone + '_r.jpg'), SET.stoneBump ? tex(SET.stone + '_n.jpg') : null,
  import('./assets/env-studio.js').then(m => roomLight(bytes(m.default.split(',')[1])))]);
env.mapping = THREE.EquirectangularReflectionMapping; { const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(env).texture; p.dispose(); env.dispose(); }
scene.environmentIntensity = .55; scene.environmentRotation.y = 2.2;
export const mesh = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
export const phys = o => new THREE.MeshPhysicalMaterial(o), NOISE = `float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

// ---------- board and counter ----------
export function rounded(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
for (const t of [bc, bn, br]) { t.repeat.set(1 / (BW + 2), 1 / (BD + 2)); t.offset.set(.5, .5); } for (const t of [sc, sr, sn]) t?.repeat.set(420 / SET.tile, 420 / SET.tile);
const wood = phys({ map: bc, normalMap: bn, roughnessMap: br, normalScale: new THREE.Vector2(SET.bump, SET.bump), roughness: 1, color: SET.woodTint });
if (SET.wet) wood.onBeforeCompile = s => { // water soaks in round the fish: darker wood, sharper shine
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; float gWet=0.;\n${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>
float ed=length((vW.xz-vec2(-1.,.6))/vec2(${(BW * .4135).toFixed(2)},${(BD * .338).toFixed(2)})), nz=vn(vW.xz*.33)*.6+vn(vW.xz*.9)*.28+vn(vW.xz*2.6)*.12; gWet=smoothstep(.0,.3,nz*.5+.72-ed)*step(-.2,vW.y); diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.66,.63),gWet);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.20+.16*vn(vW.xz*1.7),gWet);').replace('#include <normal_fragment_maps>', 'vec3 sN=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,sN,gWet*.55));');
};
const board = mesh(new THREE.ExtrudeGeometry(rounded(BW, BD, SET.board[3]), { depth: BH, bevelSize: .28, bevelThickness: .28, bevelSegments: 6, curveSegments: 20 }), wood); board.rotation.x = -Math.PI / 2; board.position.y = TOP - BH - .28;
export const counter = mesh(new THREE.PlaneGeometry(420, 420), phys({ map: sc, roughnessMap: sr, roughness: 1, color: SET.stoneTint, normalMap: sn, normalScale: new THREE.Vector2(SET.stoneBump || 1, SET.stoneBump || 1) })); counter.rotation.x = -Math.PI / 2; counter.position.y = FLOOR; counter.castShadow = false;

// ---------- steel, brass and wood tools ----------
export const steel = phys({ color: '#c4c8ca', metalness: 1, roughness: .27, anisotropy: .65 }), brass = phys({ color: '#b9935a', metalness: 1, roughness: .34 });
const grain = bc.clone(); grain.repeat.set(.05, .16); export const dark = phys({ map: grain, color: '#6b5548', roughness: .48, clearcoat: .25, clearcoatRoughness: .35 });
const lathe = (pts, m, to) => { const o = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(60), 48), m, to); return o; };
export const bowl = lathe([[0, 0], [4.2, .02], [5.4, .5], [7.1, 2.8], [8.1, 5.4], [8.35, 6.3], [8.75, 6.5], [8.7, 6.72], [8.2, 6.6], [7.9, 5.5], [6.9, 2.9], [5.2, .8], [4, .32], [0, .3]], phys({ color: '#c9cdcf', metalness: 1, roughness: .2, side: THREE.DoubleSide }), scene);
const knife = new THREE.Group();
{ // a gyuto lying flat: a wedge from spine to edge, tapering to the tip
  const n = 60, L = 21, pos = [], idx = [], ring = 5; for (let i = 0; i <= n; i++) { const t = i / n, x = -t * L, belly = 1 - Math.pow(t, 3.2), top = 2.35 - .55 * Math.pow(t, 3), bot = -2.35 + 4.15 * (1 - belly), th = .13 * (1 - .75 * t); for (const [z, y] of [[top, th], [top, -th], [bot + .35 * belly, -.05 * (1 - t * .5)], [bot, 0], [bot + .35 * belly, .05 * (1 - t * .5)]]) pos.push(x, y, -z); }
  for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + (j + 1) % ring; idx.push(a, a + ring, b, b, a + ring, b + ring); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); const blade = mesh(g, phys({ color: '#c9cdd0', metalness: 1, roughness: .2, side: THREE.DoubleSide }), knife); blade.position.y = .2; blade.receiveShadow = false;
  const h = mesh(new THREE.ExtrudeGeometry(rounded(11.4, 2.5, .95), { depth: 1.15, bevelSize: .3, bevelThickness: .3, bevelSegments: 8, curveSegments: 16 }), dark, knife); h.rotation.x = -Math.PI / 2; h.position.set(6.9, -.42, -.9);
  const b = mesh(new THREE.ExtrudeGeometry(rounded(.9, 2.5, .3), { depth: 1.1, bevelSize: .15, bevelThickness: .15, bevelSegments: 5 }), phys({ color: '#8d9294', metalness: 1, roughness: .42 }), knife); b.rotation.x = -Math.PI / 2; b.position.set(.4, -.4, -.9);
  for (const x of [3.4, 6.9, 10.4]) { const r = mesh(new THREE.CylinderGeometry(.3, .3, .1, 28), steel, knife); r.position.set(x, 1.05, -.9); }
}
export const spare = knife.clone(); scene.add(spare); spare.position.set(5, .55, -11.6); spare.rotation.set(0, .05, 0); // lies at the back until it is needed
knife.rotation.x = Math.PI / 2; knife.position.set(19.5, -.94, 0);
const scaler = new THREE.Group();
{ // brass scaler: toothed ridges on a cast head, turned wooden handle along +x
  const face = rounded(3, 4.2, .5); for (const x of [-.75, 0, .75]) { const h = new THREE.Path(); h.absarc(x, 1.25, .17, 0, Math.PI, false); h.absarc(x, -1.25, .17, Math.PI, Math.PI * 2, false); face.holes.push(h); }
  const top = mesh(new THREE.ExtrudeGeometry(face, { depth: .34, bevelSize: .12, bevelThickness: .12, bevelSegments: 5, curveSegments: 12 }), brass, scaler); top.rotation.x = -Math.PI / 2; top.position.set(.7, .75, 0);
  const tooth = new THREE.ConeGeometry(.24, .72, 4); tooth.rotateX(Math.PI); for (const x of [-.35, .35, 1.05, 1.75]) { const r = mesh(new THREE.BoxGeometry(.2, .28, 4), brass, scaler); r.position.set(x, .62, 0); for (let i = 0; i < 9; i++) mesh(tooth, brass, scaler).position.set(x, .36, -1.8 + i * .45); }
  const neck = lathe([[0, 0], [.5, 0], [.42, .6], [.36, 1.4], [.5, 2], [.74, 2.2], [.76, 3.1], [.7, 3.2], [0, 3.2]], brass, scaler); neck.rotation.z = -Math.PI / 2; neck.position.set(1.9, .95, 0);
  const h = lathe([[0, 0], [.68, 0], [.78, .8], [1.02, 3], [1.05, 4.8], [.86, 6.8], [.9, 8.2], [.98, 8.9], [.7, 9.5], [0, 9.6]], dark, scaler); h.rotation.z = -Math.PI / 2; h.position.set(5.05, .95, 0);
}


// Every tool has its working end at the origin and its handle along +x.
export const tools = { scaler, knife: new THREE.Group(), scissors: new THREE.Group(), spoon: new THREE.Group(), cloth: new THREE.Group(), hand: new THREE.Group() }; tools.knife.add(knife);
{ // kitchen scissors
  const black = phys({ color: '#17191b', roughness: .42, clearcoat: .3 }), g = tools.scissors;
  for (const s of [1, -1]) { const a = new THREE.Group(); a.name = 'arm' + s; a.position.set(6.4, .35 + s * .13, 0); g.add(a); const f = new THREE.Shape(); f.moveTo(.9, .55 * s); f.quadraticCurveTo(-3, .75 * s, -6.6, .06 * s); f.lineTo(-6.6, -.05 * s); f.lineTo(.9, -.3 * s); f.closePath(); const b = mesh(new THREE.ExtrudeGeometry(f, { depth: .12, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 20 }), steel, a); b.rotation.x = -Math.PI / 2;
    const arm = new THREE.CatmullRomCurve3([V(.3, .05, 0), V(2, .05, s * .5), V(3.6, .05, s * 1.0)]); mesh(new THREE.TubeGeometry(arm, 24, .42, 14), black, a); const r = mesh(new THREE.TorusGeometry(1.45, .4, 18, 44), black, a); r.rotation.x = Math.PI / 2; r.scale.x = 1.3; r.position.set(5.3, .05, s * 1.45); }
  const pin = mesh(new THREE.CylinderGeometry(.42, .42, .5, 28), steel, g); pin.position.set(6.4, .42, 0);
}
{ // a steel tablespoon
  const g = tools.spoon, A = 26, B = 22, pos = [], idx = []; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const t = i / A, x = t * 4.6, w = 1.42 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .93 + .03)), .62), v = j / B * 2 - 1; pos.push(x - .2, .12 + .95 * (1 - (1 - v * v) * Math.sin(Math.PI * t)) - .1 * t, v * w); }
  for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = a + B + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); mesh(q, phys({ color: '#c9cdcf', metalness: 1, roughness: .18, side: THREE.DoubleSide }), g);
  const f = new THREE.Shape(); f.moveTo(4.1, .3); f.quadraticCurveTo(7, .26, 13.6, .75); f.quadraticCurveTo(14.8, 0, 13.6, -.75); f.quadraticCurveTo(7, -.26, 4.1, -.3); f.closePath(); const h = mesh(new THREE.ExtrudeGeometry(f, { depth: .1, bevelSize: .06, bevelThickness: .07, bevelSegments: 4, curveSegments: 24 }), steel, g); h.rotation.x = -Math.PI / 2; h.position.y = .86;
}
{ // a folded, slightly crumpled paper towel
  const g = new THREE.PlaneGeometry(7.4, 6, 90, 74); g.rotateX(-Math.PI / 2); const p = g.attributes.position, f = (x, z) => .16 * Math.sin(x * 1.3 + z * .8) * Math.cos(z * 1.1 - x * .4) + .07 * Math.sin(x * 3.1 - z * 2.3) + .035 * Math.abs(Math.sin(x * 4.3 + z * 5.1));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x) / 3.7, Math.abs(z) / 3); p.setY(i, .5 + f(x, z) - .62 * Math.pow(e, 9)); } g.computeVertexNormals();
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 64, 64); for (const [a, b] of [[16, 16], [48, 48]]) { const r = x.createRadialGradient(a, b, 1, a, b, 13); r.addColorStop(0, '#303030'); r.addColorStop(1, '#808080'); x.fillStyle = r; x.fillRect(a - 14, b - 14, 28, 28); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 7.3);
  mesh(g, phys({ color: '#b5b1a9', roughness: .95, bumpMap: t, bumpScale: 1.6, sheen: .3, side: THREE.DoubleSide }), tools.cloth); const rim = mesh(new THREE.ExtrudeGeometry(rounded(6.9, 5.5, .5), { depth: .3, bevelSize: .15, bevelThickness: .1, bevelSegments: 3 }), phys({ color: '#aaa69e', roughness: .95 }), tools.cloth); rim.rotation.x = -Math.PI / 2; rim.position.y = .02;
}
for (const k in tools) { tools[k].visible = false; scene.add(tools[k]); }
// Water beads on the board.
if (SET.wet) { const seed = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(77), M4 = new THREE.Matrix4(), g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m = phys({ color: '#20282a', roughness: .03, transparent: true, opacity: .3, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false }), o = new THREE.InstancedMesh(g, m, 80); let n = 0; while (n < 80) { const x = (seed() - .5) * (BW - 4), z = (seed() - .5) * (BD - 3); if (Math.hypot((x + 1) / (BW * .442), z / (BD * .431)) > 1.05 || Math.hypot(x / (BW * .346), z / (BD * .224)) < 1) continue; const r = .1 + Math.pow(seed(), 4) * .34; o.setMatrixAt(n++, M4.makeScale(r * (1 + seed() * .3), r * .5, r).setPosition(x, TOP + .01, z)); } scene.add(o); }

lit(wood, 'board'); lit(counter.material, 'stone'); for (const o of [board, bowl, spare]) o.traverse(q => { if (q.isMesh) { q.castShadow = false; q.layers.enable(STATIC); } });

// ---------- drawing ----------
let W = 0, H = 0, still = 0, pace = 16, worn = 0, cap = 2; // a slow machine gets fewer pixels, decided once, so the picture never switches back and forth
export function size(camera) { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return false; const pr = Math.min(devicePixelRatio || 1, cap); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); W = Math.floor(w * pr); H = Math.floor(h * pr); for (const t of [live, sumA, sumB]) t.setSize(W, H); show.uniforms.ar.value = w / h; camera.aspect = w / h; camera.updateProjectionMatrix(); still = 0; return true; }
export function draw(camera, moving, dt) { // moving pictures are drawn once; a still one is averaged over a few frames for clean edges
  if (!W) return; const d = front - uMix.value; if (Math.abs(d) > .001) { uMix.value += clamp(d, -dt / .4, dt / .4); moving = true; }
  if (moving) { still = 0; if (cap > 1.25) { pace = lerp(pace, Math.min(50, dt * 1000), .06); worn = pace > 28 ? worn + 1 : 0; if (worn > 45) { cap = 1.25; size(camera); } } } if (still > FRAMES) return;
  if (still) camera.setViewOffset(W, H, halton(still, 2) - .5, halton(still, 3) - .5, W, H); else camera.clearViewOffset();
  renderer.setRenderTarget(live); renderer.render(scene, camera); camera.clearViewOffset(); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = still ? 1 / (still + 2) : 1; paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; show.uniforms.a.value = sumA.texture; paint(show, null); still++;
}
export function photo(camera, w, h) { // one finished picture on a canvas, for the share card
  const a = [renderer.getPixelRatio(), camera.aspect, W, H]; renderer.setPixelRatio(1); renderer.setSize(w, h, false); [live, sumA, sumB].forEach(t => t.setSize(w, h)); camera.aspect = w / h; camera.updateProjectionMatrix();
  for (let i = 0; i < 12; i++) { camera.setViewOffset(w, h, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, w, h); renderer.setRenderTarget(live); renderer.render(scene, camera); mix.uniforms.a.value = sumA.texture; mix.uniforms.b.value = live.texture; mix.uniforms.k.value = 1 / (i + 1); paint(mix, sumB); [sumA, sumB] = [sumB, sumA]; } camera.clearViewOffset();
  show.uniforms.a.value = sumA.texture; show.uniforms.ar.value = w / h; paint(show, null); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); size(camera); return c;
}
