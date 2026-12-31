// Trim a beef brisket: the four steps, cutting, score and share card. The set is in shared/stage.js, the meat in brisket.js.
import * as THREE from 'three';
import { $, clamp, lerp, canvas, stage, renderer, scene, mesh, phys, lit, bake, texture, rounded, FLOOR, NOISE, bowl, spare, STATIC, size, draw, photo } from '../../shared/stage.js';
import { Brisket, TARGETS, LUMP } from './brisket.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const STEPS = [
  { id: 'under', title: 'Trim the white fat', tool: 'shave', depth: 5, need: .75,
    how: 'Slice off the white fat until you see red meat. The big lump is hard fat that never melts, so take it down in layers until it is level.',
    first: 'Drag the knife across the white. Each pass takes off one layer. Stop at red.', solo: 'Trim the white fat until you see red.' },
  { id: 2, title: 'Square the sides', tool: 'cut', need: .7,
    how: 'The long edges are thin and dried out, and they would burn. Draw a straight line down each side.',
    first: 'Drag along a dashed line, then let go. The knife follows your line right across.', solo: 'Cut a straight line down each long side.' },
  { id: 3, title: 'Round the thin corners', tool: 'cut', need: .6,
    how: 'The two corners at the thin end cook fastest and turn to charcoal. Take each one off at an angle.',
    first: 'Drag along the dashed line at each corner.', solo: 'Take off the two corners at the thin end.' },
  { id: 4, title: 'Trim the fat cap to 6 mm', tool: 'shave', depth: 5, need: .72, side: 1,
    how: 'This side keeps a thin blanket of fat to protect the meat. Shave it until the white blushes pink. That is about 6 mm.',
    first: 'On this side, do not go down to red. Stop when the white turns light pink.', solo: 'Leave an even layer, about 6 mm.' },
];

const at = () => STEPS[S.step].id;

// ---------- scene ----------
const camera = new THREE.PerspectiveCamera(18, 1, 8, 500), here = f => new URL('assets/' + f, import.meta.url).href;
const [beef, fat, relief] = await Promise.all([texture(here('beef.jpg'), 1), texture(here('fat.jpg'), 1), texture(here('relief.jpg'))]);
bowl.visible = spare.visible = false;
const tray = new THREE.Group(); scene.add(tray);
{ // a speckled navy enamel roasting tray for the trimmings
  const enamel = phys({ color: '#ffffff', roughness: .16, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide });
  enamel.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; ${NOISE}
float specks(vec2 p, float n){ vec2 i=floor(p),f=fract(p)-.5; float r=h21(i+n); vec2 o=vec2(h21(i+n+3.1),h21(i+n+7.7))-.5; float px=fwidth(p.x)+fwidth(p.y); return step(.74,r)*(1.-smoothstep(-px,px,length(f-o*.55)-.24*(r-.35))); }`)
      .replace('#include <map_fragment>', 'vec2 q=vP.xz+vP.y*vec2(.7,.7); float w=max(specks(q*2.6,1.)*.9,specks(q*4.7+9.,2.)*.6); diffuseColor.rgb=mix(vec3(.006,.014,.05),vec3(.55,.60,.66),w*.85); if(vP.y>1.98) diffuseColor.rgb=vec3(.010,.012,.018);');
  };
  const N = 160, sect = [[0, 0], [.55, 0], [.86, .02], [.93, .22], [.955, .7], [.985, 1.75], [1.0, 1.98], [1.03, 2.08], [1.06, 2.02], [1.055, 1.92]], pos = [], idx = [], prof = new THREE.SplineCurve(sect.slice(1).map(p => new THREE.Vector2(...p))).getPoints(40).map(p => [p.x, p.y]); prof.unshift([0, 0]); const R = prof.length;
  for (const [k, y] of prof) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -.2), inset = (1 - k) * 7.4; pos.push(c * e * Math.max(0, 15 - inset * Math.min(1, k * 2)) * Math.min(1, k * 2), y, s * e * Math.max(0, 7.6 - inset * Math.min(1, k * 2)) * Math.min(1, k * 2)); }
  for (let r = 0; r < R - 1; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const pan = mesh(g, enamel, tray); pan.position.y = FLOOR + .06; pan.castShadow = false; pan.layers.enable(STATIC);
  for (const s of [1, -1]) { const c = new THREE.CatmullRomCurve3([[15.4, 2, -2.6], [16.9, 2.25, -2.3], [17.4, 2.35, 0], [16.9, 2.25, 2.3], [15.4, 2, 2.6]].map(p => new THREE.Vector3(p[0] * s, p[1], p[2]))), h = mesh(new THREE.TubeGeometry(c, 40, .27, 12), phys({ color: '#0c0f16', roughness: .16, clearcoat: 1, clearcoatRoughness: .05 }), tray); h.position.y = FLOOR + .06; h.castShadow = false; h.layers.enable(STATIC); }
}
// Butcher's trimming knife: curved blade along X with a swept-up tip, edge towards +Z, black moulded handle towards -X.
const knife = new THREE.Group(); scene.add(knife);
{
  const n = 72, ring = 5, v = [], idx = [];
  for (let i = 0; i <= n; i++) { const u = i / n, x = -7 + 16 * u, sweep = Math.pow(u, 2.6) * 1.5, tip = Math.pow(Math.max(0, (u - .62) / .38), 2.2), b0 = -.82 - sweep * .75, e = Math.max(b0 + .02, 1.0 + .22 * Math.sin(u * 3) - sweep * .55 - tip * 1.55), th = .1 * (1 - .7 * u), g = Math.min(.42, (e - b0) * .35); v.push(x, th, b0, x, -th, b0, x, -.045 * (1 - u * .6), e - g, x, 0, e, x, .045 * (1 - u * .6), e - g); }
  for (let i = 0; i < n; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring; idx.push(a, b, a + ring, b, b + ring, a + ring); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  mesh(g, phys({ color: '#d5d8da', metalness: 1, roughness: .13, side: THREE.DoubleSide }), knife).receiveShadow = false;
  const grip = phys({ color: '#101214', roughness: .55, clearcoat: .12, clearcoatRoughness: .5 }), h = new THREE.Shape(); h.moveTo(.3, -.8); h.bezierCurveTo(-1.5, -1.15, -4, -1.2, -6.5, -1); h.bezierCurveTo(-9, -.85, -10.8, -1.1, -11.6, -.7); h.bezierCurveTo(-12.2, 0, -12.1, 1.5, -11.3, 2); h.bezierCurveTo(-10.4, 2.1, -10, 1.35, -8.6, 1.1); h.bezierCurveTo(-6, .8, -4.2, 1.35, -2.2, 1.2); h.bezierCurveTo(-1.4, 1.2, -1.1, 1.9, -.4, 1.95); h.bezierCurveTo(.4, 1.95, .5, 1.3, .3, .9); h.closePath();
  const o = mesh(new THREE.ExtrudeGeometry(h, { depth: .7, bevelSize: .36, bevelThickness: .42, bevelSegments: 10, curveSegments: 22 }), grip, knife); o.rotation.x = Math.PI / 2; o.position.set(-7.3, .35, 0);
  const rib = phys({ color: '#24282b', roughness: .7 }); for (let i = 0; i < 9; i++) { const r = mesh(new THREE.CapsuleGeometry(.09, 1.05, 4, 10), rib, knife); r.rotation.x = Math.PI / 2; r.position.set(-10.6 - i * .55, .77, .02); r.castShadow = false; }
}
const brisket = new Brisket({ beef, fat, relief }); scene.add(brisket.group);

// ---------- state ----------
const S = { lo: [0, 0], lit: 0, rate: 1, redraw: false, screen: 'start', guided: true, step: 0, side: 0, t0: 0, time: 0, busy: false, peek: false, warned: false, before: null, flip: 0, flipTo: 0 };
const cam = { az: 0, el: .7, dist: 90, y: 0, x: 0, tAz: 0, tEl: .7, zoom: 1, tz: 1 };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02;
let wasPortrait = null;
function layout() {
  if (!size(camera)) return; const p = portrait();
  if (p !== wasPortrait) { const first = wasPortrait === null, base = p ? -Math.PI / 2 : 0; cam.tAz += base - (wasPortrait ? -Math.PI / 2 : 0); if (first) cam.az = cam.tAz; wasPortrait = p; tray.updateMatrixWorld(); const move = tray.matrixWorld.clone().invert(); tray.position.set(p ? 40 : 14, 0, p ? 0 : -28); tray.rotation.y = p ? Math.PI / 2 : 0; tray.updateMatrixWorld(); move.premultiply(tray.matrixWorld); for (const o of scraps) if (o.userData.in) o.applyMatrix4(move); if (!first) { light(S.flip > .5 ? 1 : 0); restKnife(); } }
}
new ResizeObserver(layout).observe(stage);
// Work out the soft shadows on the board and counter for the way the brisket lies, or is about to lie.
async function light(side, now) { const g = brisket.ghost(side * Math.PI, S.lo[side ? 0 : 1]); scene.add(g); S.lit = side; await bake(null, now); }
function aim() { // frame the brisket for this shape of screen
  const s = Math.abs(Math.sin(cam.az)), c = Math.abs(Math.cos(cam.az)), hw = 24.5 * c + 14.5 * s, hv = (24.5 * s + 14.5 * c) * Math.sin(cam.el) + 4.5 * Math.cos(cam.el);
  const f = Math.tan(camera.fov * Math.PI / 360), want = Math.max(hw / (f * camera.aspect), hv / f) * 1.12 + 9; cam.dist = want * cam.zoom;
  camera.position.set(Math.sin(cam.az) * Math.cos(cam.el) * cam.dist, Math.sin(cam.el) * cam.dist + 2, Math.cos(cam.az) * Math.cos(cam.el) * cam.dist);
  camera.lookAt(0, 2, 0);
}
const view = (el, az = 0, zoom = 1) => { cam.tEl = el; cam.tAz = (portrait() ? -Math.PI / 2 : 0) + az; cam.tz = zoom; };

// ---------- moving things ----------
const tweens = [];
const tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
const ease = t => t * t * (3 - 2 * t);
let scraps = [];
function toTray(o, delay = 0, scale = .8) {
  scraps.push(o); if (scraps.length > 26) { const d = scraps.shift(); d.removeFromParent(); }
  const run = () => {
    const a = o.position.clone(), q = o.quaternion.clone(), s0 = o.scale.x, along = (Math.random() - .5) * 20, ac = (Math.random() - .5) * 6.5;
    const b = new THREE.Vector3(along, FLOOR + .7 + Math.random() * 1.2, ac).applyEuler(tray.rotation).add(tray.position), r = new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - .5) * .7, Math.random() * 6, (Math.random() - .5) * .7));
    tween(.62, t => { const e = ease(t); o.position.lerpVectors(a, b, e); o.position.y += Math.sin(t * Math.PI) * 9; o.quaternion.slerpQuaternions(q, r, e); o.scale.setScalar(lerp(s0, scale, e)); }, () => { o.userData.in = true; sfx.plop(); });
  };
  delay ? tween(delay, () => {}, run) : run();
}
const restKnife = () => { hold(false); const p = portrait(); knifeGoal.pos.set(p ? -26.8 : 25.5, .95, p ? -2 : 4); knifeGoal.q.setFromEuler(new THREE.Euler(0, Math.PI / 2 + (p ? 0 : .12), 0)); knifeGoal.k = 7; };
let held = false; // in the hand the knife sits exactly under the pointer
const knifeGoal = { pos: new THREE.Vector3(25.5, .1, 9), q: new THREE.Quaternion(), k: 7 };
const hold = on => { held = on; canvas.classList.toggle('holding', on); };
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

// ---------- the curl of fat riding up the blade ----------
let curl = null; const RED = new THREE.Color('#a8242a');
function startCurl() { const n = 44, g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 5 * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((n + 1) * 5 * 2), 2)); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; idx.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(idx); const m = lit(phys({ map: fat, side: THREE.DoubleSide, roughness: .5, clearcoat: .4, clearcoatRoughness: .3 })), o = new THREE.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; o.visible = false; scene.add(o); curl = { o, n, len: 0, vol: 0, meat: 0, w: 2.5 }; }
function shapeCurl() {
  const L = Math.min(curl.len * .8, 26), p = curl.o.geometry.attributes.position, uv = curl.o.geometry.attributes.uv; let a = .5, y = .05, z = 0;
  const thick = clamp(curl.vol / Math.max(1, curl.len) / 5, .03, .6), R1 = .8 + thick + L * .055; curl.w = clamp(curl.vol / Math.max(1, curl.len) / Math.max(thick, .12) * .52, .7, 2.6);
  for (let i = 0; i <= curl.n; i++) {
    const d = L * i / curl.n, w = curl.w * (.93 + .07 * Math.sin(d * 1.3)) * (i > curl.n - 5 ? .7 + (curl.n - i) * .06 : 1);
    for (let k = 0; k < 5; k++) { const u = k / 4 - .5, j = i * 5 + k; p.setXYZ(j, u * 2 * w, y + .12 * Math.sin(d * 3 + k * 2) * thick * 3, z); uv.setXY(j, u * .4, d / 13); }
    const ds = L / curl.n; a += ds / Math.max(.45, R1 - d * .045); y += Math.sin(a) * ds; z += Math.cos(a) * ds;
  }
  p.needsUpdate = uv.needsUpdate = true; curl.o.geometry.computeVertexNormals(); curl.o.visible = L > .8 && curl.vol > .4;
  const red = clamp(curl.meat / (curl.vol + .01) * 1.6, 0, 1); curl.o.material.color.setStyle('#ccc4b7').lerp(RED, red * .85);
}

// ---------- cutting ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), lo = new THREE.Vector3(), ld = new THREE.Vector3(), inv = new THREE.Matrix4();
function localRay(e) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); camera.updateMatrixWorld(); ray.setFromCamera(ptr, camera); brisket.group.updateMatrixWorld(); inv.copy(brisket.group.matrixWorld).invert(); lo.copy(ray.ray.origin).applyMatrix4(inv); ld.copy(ray.ray.direction).transformDirection(inv); }
function hit(e, y = null) { // where the pointer meets the meat, in brisket space
  localRay(e); const s = S.side ? -1 : 1;
  if (y !== null) { const t = (y - lo.y) / ld.y; return { x: lo.x + ld.x * t, z: lo.z + ld.z * t, y }; }
  let t = (s * 9 - lo.y) / ld.y; const f = t => { const x = lo.x + ld.x * t, z = lo.z + ld.z * t; return brisket.within(x, z) ? (lo.y + ld.y * t) * s - brisket.height(S.side, x, z) : 1; };
  for (let i = 0; i < 120; i++, t += .25) { const y = (lo.y + ld.y * t) * s; if (y < -1) break; if (f(t) < 0) { let a = t - .25, b = t; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; f(m) < 0 ? b = m : a = m; } return { x: lo.x + ld.x * b, z: lo.z + ld.z * b, y: lo.y + ld.y * b }; } }
  return null;
}
const HALF = 2.7; let act = null, fingers = new Map(), pinch = 0;
const world = v => brisket.group.localToWorld(v);
const blade = { yaw: null, tilt: 0, face: { x: 1, z: 0 }, axis: { x: 0, z: -1 } }; // yaw null means it follows your drag
function poseKnife(x, z, d, sharp = 90) {
  const s = S.side ? -1 : 1, h = brisket.height(S.side, clamp(x, -23, 23), clamp(z, -14, 14)), p = world(new THREE.Vector3(x, s * (h + .55), z)), f = new THREE.Vector3(d.x, 0, d.z).transformDirection(brisket.group.matrixWorld);
  const g = 1.6, hx = (brisket.height(S.side, clamp(x + d.x * g, -23, 23), clamp(z + d.z * g, -14, 14)) - brisket.height(S.side, clamp(x - d.x * g, -23, 23), clamp(z - d.z * g, -14, 14))) / (2 * g);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), near = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2), Y = new THREE.Vector3(0, 1, 0);
  let X;
  if (blade.yaw === null) { X = new THREE.Vector3().crossVectors(Y, f).normalize(); if (X.dot(right) + X.dot(near) * .5 > 0) X.negate(); } // handle stays on the player's side
  else { X = new THREE.Vector3(Math.cos(blade.yaw), 0, Math.sin(blade.yaw)); const n = new THREE.Vector3(-X.z, 0, X.x); if (n.dot(f) < 0) n.negate(); f.copy(n); } // the player set it: only the edge flips to face the cut
  const lf = f.clone().transformDirection(inv.copy(brisket.group.matrixWorld).invert()), lx = X.clone().transformDirection(inv); blade.face = { x: lf.x, z: lf.z }; blade.axis = { x: lx.x, z: lx.z };
  f.y = clamp(hx, -.5, .5) - .2; f.normalize(); const U = new THREE.Vector3().crossVectors(X, f).normalize(); if (U.y < 0) U.negate();
  X.multiplyScalar(Math.cos(blade.tilt)).addScaledVector(U, -Math.sin(blade.tilt)).normalize();
  knifeGoal.q.copy(basis(X, new THREE.Vector3().crossVectors(f, X), f)); knifeGoal.pos.copy(p); knifeGoal.k = sharp;
  if (curl) { curl.o.position.copy(p); const back = f.clone(); back.y = Math.max(back.y, -.05); curl.o.quaternion.copy(basis(new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize(), new THREE.Vector3(0, 1, 0), back.normalize())); }
}
canvas.addEventListener('pointerdown', e => {
  if (!brisket) return; sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { cancelAct(); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; const st = STEPS[S.step], h = S.screen === 'play' && e.button === 0 ? hit(e) : null;
  if (S.screen === 'play' && e.button === 0 && st.tool === 'cut') { const s = h || hit(e, 2.5); if (h || Math.abs(s.x) < 30 && Math.abs(s.z) < 18.5) { act = { type: 'cut', y: h ? h.y : 2.5, a: s, b: s }; return; } }
  if (h && st.tool === 'shave') { act = { type: 'shave', last: h, dir: null, y: h.y, depth: +$('depth').value / 10 }; brisket.beginStroke(S.side); startCurl(); spot.x = h.x; spot.z = h.z; poseKnife(h.x, h.z, lastDir); hold(true); return; }
  act = { type: 'look' };
});
canvas.addEventListener('pointermove', e => {
  if (!brisket) return; const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') {
    const n = fingers.size; cam.tAz -= (e.clientX - f.x) * .006 / n; cam.tEl = clamp(cam.tEl + (e.clientY - f.y) * .005 / n, .3, 1.45); f.x = e.clientX; f.y = e.clientY;
    if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .5, 1.3); pinch = d; } return;
  }
  if (act?.type === 'shave') for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) shaveTo(ev);
  else if (act?.type === 'cut') { act.b = hit(e, act.y); drawCut(); }
  else if (S.screen === 'play' && !S.busy && e.pointerType === 'mouse') { const h = STEPS[S.step].tool === 'shave' && hit(e); if (h) { spot.x = h.x; spot.z = h.z; poseKnife(h.x, h.z, lastDir); knifeGoal.pos.y += 1; hold(true); } else if (held) restKnife(); probe(h); }
});
const lastDir = { x: 1, z: 0 };
function shaveTo(e) {
  const h = hit(e) || hit(e, act.y); const dx = h.x - act.last.x, dz = h.z - act.last.z, d = Math.hypot(dx, dz); if (d < .22) return; if (d > 30) return;
  const nx = dx / d, nz = dz / d; if (!act.dir) act.dir = { x: nx, z: nz };
  const n = Math.ceil(d / .28); let got = 0;
  for (let i = 1; i <= n; i++) {
    const k = clamp(d / n * .4, 0, .4); act.dir.x = lerp(act.dir.x, nx, k); act.dir.z = lerp(act.dir.z, nz, k); const l = Math.hypot(act.dir.x, act.dir.z) || 1; if (l < .2) { act.dir.x = nx; act.dir.z = nz; } else { act.dir.x /= l; act.dir.z /= l; }
    poseKnife(act.last.x, act.last.z, act.dir);
    const x = act.last.x + dx * i / n, z = act.last.z + dz * i / n, r = brisket.bite(x, z, blade.face.x, blade.face.z, act.depth, HALF, d / n, blade.axis.x, blade.axis.z, Math.tan(blade.tilt));
    got += r.fat + r.meat; if (r.fat + r.meat > .001) { curl.len += d / n; curl.vol += r.fat + r.meat; curl.meat += r.meat; }
  }
  act.last = h; act.y = h.y; spot.x = h.x; spot.z = h.z; Object.assign(lastDir, act.dir); act.dirty = true; sfx.slice(clamp(d * 1.2, .15, 1), got > .02);
  if (brisket.stroke.meat > 5 && !act.hurt) { act.hurt = true; navigator.vibrate?.(35); sfx.ouch(); if (S.guided) say('That is red meat. Slide the blade depth down, or use undo.', true); }
}
// guide lines on the board
const guides = new THREE.Group(); scene.add(guides);
const inkGuide = new THREE.MeshBasicMaterial({ color: '#fff4dc' }), inkWhite = new THREE.MeshBasicMaterial({ color: '#ffb514' }); const dashG = new THREE.BoxGeometry(1, .06, .28);
function dashes(L, mat, step = 1.7, len = 1.05) { const g = new THREE.Group(), ang = -Math.atan2(L.nx, -L.nz); for (let s = -27; s <= 27; s += step) { const x = L.nx * L.c - L.nz * s, z = L.nz * L.c + L.nx * s; if (Math.abs(x) > 27.5 || Math.abs(z) > 16.5) continue; const at = q => { const X = x - L.nz * q, Z = z + L.nx * q; return brisket.within(X, Z) ? brisket.group.position.y + brisket.height(0, X, Z) : 0; }; const a = at(-len / 2), b = at(len / 2), m = new THREE.Mesh(dashG, mat); m.position.set(x, (a + b) / 2 + .18, z); m.rotation.set(0, ang, 0); m.rotateZ(Math.abs(b - a) < 2.2 ? Math.atan2(b - a, len) * (Math.cos(ang) * -L.nz - Math.sin(ang) * L.nx > 0 ? 1 : -1) : 0); m.scale.x = len; g.add(m); } return g; }
function drawGuides() { guides.clear(); if (S.screen !== 'play' || !S.guided) return; const list = at() === 2 ? TARGETS.sides : at() === 3 ? TARGETS.corners : []; for (const L of list) { const c = brisket.limit(brisket.r, L); if (brisket.overlap(brisket.r, c) > 4) guides.add(dashes(L, inkGuide)); } }
let cutLine = null;
function drawCut() { cutLine?.removeFromParent(); cutLine = null; const { a, b } = act; if (Math.hypot(a.x - b.x, a.z - b.z) < 2) return; cutLine = dashes(brisket.lineFrom(a, b), inkWhite, 1, 1.02); scene.add(cutLine); }
function finishCut() {
  const { a, b } = act; cutLine?.removeFromParent(); cutLine = null;
  if (Math.hypot(a.x - b.x, a.z - b.z) < 5) return say('Draw a longer line, right along the side you want to cut.');
  const L = brisket.lineFrom(a, b), ch = brisket.chord(L), off = brisket.overlap(brisket.r, brisket.limit(brisket.r, L));
  if (!ch || off < 2) return say('That line misses the meat. Draw it a little further in.');
  if (off > brisket.area(brisket.r) * .16) return say('That would take off a big piece of good meat. Start closer to the edge.', true);
  S.busy = true; const flip = (ch.b.x - ch.a.x) + (portrait() ? 0 : (ch.b.z - ch.a.z) * .2) < 0, from = flip ? ch.b : ch.a, to = flip ? ch.a : ch.b;
  const f = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize(), down = new THREE.Vector3(0, -1, 0); knifeGoal.q.copy(basis(f, new THREE.Vector3().crossVectors(down, f), down)); knifeGoal.k = 20;
  const e = { x: from.x - f.x * 4, z: from.z - f.z * 4 };
  tween(.95, t => { const s = clamp((t - .22) / .78, 0, 1), u = ease(s), saw = Math.sin(t * 34) * 1.3 * (s > 0 && s < 1 ? 1 : 0); knifeGoal.pos.set(lerp(e.x, to.x, u) + f.x * saw, lerp(9, 1.4, clamp(t / .3, 0, 1)), lerp(e.z, to.z, u) + f.z * saw); if (s > 0) sfx.slice(.7, true); }, () => {
    const before = brisket.lost().over, piece = brisket.slice(L); light(0); restKnife(); sfx.thunk(); navigator.vibrate?.(20);
    if (piece) {
      piece.traverse(o => { if (o.isMesh) o.castShadow = true; });
      piece.position.y = brisket.group.position.y; const base = piece.position.y; scene.add(piece); const p0 = piece.position.clone(), ax = new THREE.Vector3(L.nz, 0, -L.nx);
      tween(.55, t => { const e = t * t; piece.position.set(p0.x + L.nx * 3.4 * ease(t), lerp(base, .9, e), p0.z + L.nz * 3.4 * ease(t)); piece.quaternion.setFromAxisAngle(ax, e * .95); }, () => { S.busy = false; toTray(piece, .5, .62); });
    } else S.busy = false;
    drawGuides(); measure(); const over = brisket.lost().over - before;
    if (S.guided) over > 45 ? say(`Too deep. About ${Math.round(over / 5) * 5} g of good meat went with it. Undo and try nearer the edge.`, true) : say(brisket.progress(at()) > STEPS[S.step].need ? 'Clean. That edge will cook evenly now.' : at() === 2 ? 'Good cut. Now the other long side.' : 'Nice. Now the other corner.');
  });
}
function cancelAct() { if (act?.type === 'shave') endShave(); cutLine?.removeFromParent(); cutLine = null; act = null; }
function endShave() {
  const s = brisket.stroke; brisket.stroke = null; if (curl) { shapeCurl(); if (curl.o.visible) toTray(curl.o, 0, .85); else curl.o.removeFromParent(); curl = null; }
  if (s.fat + s.meat < .05) brisket.history.pop(); else { brisket.sync(S.side); brisket.rebuildWall(); }
  sfx.quiet(); measure(); $('probe').hidden = true;
  if (!S.guided || s.fat + s.meat < .3) return; const p = brisket.progress(at()), need = STEPS[S.step].need;
  if (s.meat > 5) return; if (p >= need && !S.told) { S.told = true; sfx.ding(); say('That will do nicely. Move on, or keep tidying.'); }
  else if (at() === 4 && p < need) { const c = brisket.cap(); say(c.bare > .12 ? 'Bare patches will dry out. Stay off those and work the thick white areas.' : c.mm > 11 ? `Average is ${Math.round(c.mm)} mm. Keep shaving the whitest areas.` : `Average is ${Math.round(c.mm)} mm. Close now, so go shallow.`); }
  else if (at() === 'under' && p < need && brisket.progress(0) > .75) say('Just the big lump left. Keep slicing it down in layers, or tilt the blade to follow its slope.');
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'shave') { endShave(); restKnife(); } else if (act?.type === 'cut') { if (e.type === 'pointerup') finishCut(); else { cutLine?.removeFromParent(); cutLine = null; } } if (!fingers.size || act?.type !== 'look') act = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', () => { if (!act) { $('probe').hidden = true; if (S.screen === 'play' && !S.busy) restKnife(); } });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .5, 1.3); }, { passive: false });

const pv = new THREE.Vector3();
function probe(h) { // fat depth under the knife, guided mode only
  const el = $('probe'); if (!h || !S.guided || S.screen !== 'play' || !brisket.within(h.x, h.z)) { el.hidden = true; return; }
  const mm = Math.round(brisket.sample(brisket.fat[S.side], h.x, h.z) * 10); el.textContent = mm < 1 ? 'Red meat' : `${mm} mm fat`; el.hidden = false;
  world(pv.set(h.x, h.y, h.z)).project(camera); const w = stage.clientWidth, x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * stage.clientHeight; el.style.transform = `translate(${clamp(x - 40, 6, w - 96)}px,${Math.max(62, y - 74)}px)`;
}

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function measure() {
  const w = brisket.weight(); $('kg').textContent = (w / 1000).toFixed(2) + ' kg'; $('off').textContent = Math.max(0, Math.round(brisket.start - w)) + ' g'; $('undo').disabled = !brisket.history.length;
  if (S.screen !== 'play') return; const st = STEPS[S.step], raw = brisket.progress(at()), base = at() === 4 ? S.capStart : 0, p = clamp((raw - base) / (st.need - base), 0, 1), ok = raw >= st.need;
  $('bar').hidden = !S.guided; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.floor(p * 100));
  $('next').textContent = at() === 4 ? 'Get my verdict' : at() === 3 ? 'Flip it over' : S.guided && !ok ? 'Skip ahead' : 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok);
}
function show(s) { S.screen = s; body.dataset.screen = s; S.peek = false; $('peek').setAttribute('aria-pressed', false); layout(); }
function setStep(i) {
  S.step = i; S.told = false; const st = STEPS[i]; S.side = st.side || 0; if (st.id === 4) S.capStart = Math.min(.5, brisket.progress(4)); brisket.uniforms.uStep.value = st.id === 4 ? 4 : 0;
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join('');
  $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; $('depthBox').hidden = $('tiltBox').hidden = $('blade').hidden = st.tool === 'cut'; blade.yaw = null; blade.tilt = 0; $('tilt').value = 0; $('tiltOut').textContent = 'Flat'; $('follow').hidden = true; Object.assign(spot, st.id === 4 ? { x: 0, z: 0 } : { x: LUMP.x, z: LUMP.z }); document.querySelector('.ctl').classList.toggle('cutting', st.tool === 'cut');
  if (st.depth) { $('depth').value = st.depth; $('depthOut').textContent = st.depth + ' mm'; }
  if (st.tool === 'cut') view(portrait() ? 1.3 : 1.22, 0, 1.06); else view(portrait() ? 1.08 : .95, 0, portrait() ? 1.1 : 1);
  restKnife(); drawGuides(); measure(); if (S.guided) say(st.first);
}
async function begin(guided) {
  sfx.wake(); reset(); S.guided = guided; if (S.lit) await light(0, true); S.before = snap(); show('play'); S.time = 0; S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.');
}
function reset() {
  scraps.forEach(o => o.removeFromParent()); scraps = []; tweens.length = 0; guides.clear(); act = null; curl?.o.removeFromParent(); curl = null; S.busy = false; S.flip = 0; S.side = 0;
  brisket.restore(); rest(); restKnife();
}
function rest() { // sit the meat on the board whichever way up it is
  let m = [0, 0]; for (let x = -18; x <= 18; x += 2) for (let z = -8; z <= 8; z += 2) for (const s of [0, 1]) m[s] = Math.max(m[s], brisket.height(s, x, z)); S.lo = m; }
function flip(done) {
  S.busy = true; guides.clear(); $('probe').hidden = true; rest(); light(1); sfx.whoosh(); restKnife(); view(portrait() ? 1.0 : .8, 0, 1.3);
  tween(1.15, t => { S.flip = ease(t); }, () => { S.flip = 1; S.busy = false; sfx.thunk(); done(); });
}
$('next').onclick = () => { if (S.busy) return; if (at() === 3) return flip(() => setStep(3)); if (at() === 4) return verdict(); setStep(S.step + 1); };
$('depth').oninput = e => { $('depthOut').textContent = e.target.value + ' mm'; };
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
function turnBlade(d) { // rotate it over the meat so you can see where it points
  if (S.busy || act || S.screen !== 'play' || STEPS[S.step].tool !== 'shave') return;
  if (blade.yaw === null) { hover(); const X = new THREE.Vector3(1, 0, 0).applyQuaternion(knifeGoal.q); blade.yaw = Math.atan2(X.z, X.x); }
  blade.yaw += d; $('follow').hidden = false; hover();
}
const spot = { x: LUMP.x, z: LUMP.z };
function hover() { poseKnife(spot.x, spot.z, lastDir, 12); knifeGoal.pos.y += 1.6; }
for (const [id, d] of [['bl', -1], ['br', 1]]) { let t; const stop = () => clearInterval(t), b = $(id); b.addEventListener('pointerdown', () => { stop(); turnBlade(d * .26); t = setInterval(() => turnBlade(d * .13), 90); }); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, stop); b.addEventListener('click', e => { if (!e.detail) turnBlade(d * .26); }); }
$('follow').onclick = () => { blade.yaw = null; $('follow').hidden = true; hover(); };
$('tilt').oninput = e => { const v = +e.target.value; blade.tilt = v * Math.PI / 180; $('tiltOut').textContent = v ? `${Math.abs(v)}° ${v > 0 ? 'tip' : 'heel'} down` : 'Flat'; if (!act && !S.busy) hover(); };
$('turn').onclick = () => { cam.tAz += Math.PI / 4; };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };
$('undo').onclick = () => { if (S.busy || act) return; if (brisket.undo()) { S.redraw = true; light(S.side); S.told = false; drawGuides(); measure(); say('Put back. You only get that here, not with a real one.'); } };
addEventListener('keydown', e => { if (S.screen === 'play' && !e.metaKey && !e.ctrlKey && /^[qe]$/i.test(e.key)) turnBlade(/q/i.test(e.key) ? -.13 : .13); if (S.screen === 'play' && (e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); $('undo').click(); } });

// ---------- verdict ----------
const ranks = [[90, "Pitmaster's cut", 'I would put this in my own smoker.'], [75, "Butcher's apprentice", 'Tidy work. A few more and you could charge for it.'], [55, 'Backyard ready', 'It will cook well. It just will not win prizes.'], [35, 'Still learning the knife', 'Good thing this one was free.'], [0, 'Brisket casualty', 'We say nothing of this to the cow.']];
let result;
function verdict() {
  S.time = (performance.now() - S.t0) / 1000; const r = result = brisket.score(), rank = ranks.find(k => r.total >= k[0]); r.rank = rank[1]; r.off = Math.max(0, Math.round(brisket.start - brisket.weight()));
  show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; $('probe').hidden = true; restKnife(); view(portrait() ? .9 : .72, portrait() ? .3 : .25, .98);
  $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const g = Math.round(r.lost.total / 5) * 5, c = r.cap, pct = v => Math.round(clamp(v, 0, 1) * 100);
  const rows = [
    ['cap', 'Even fat cap', 35, `${Math.round(c.mm)} mm on average. The aim is 6 mm. ` + (c.bare > .3 ? `${pct(c.bare)}% was cut down to bare meat.` : c.thick > .3 ? `${pct(c.thick)}% is still too thick.` : `${pct(c.good)}% is in the right range.`)],
    ['hard', 'Hard fat and underside', 25, `${pct(r.p[1])}% of the hard lump and ${pct(r.p[0])}% of the thin fat gone.`],
    ['shape', 'Shape', 20, r.p[2] > .8 && r.p[3] > .6 ? 'Straight sides, rounded corners. It will cook evenly.' : r.p[2] <= .8 ? 'The long sides still have thin, dry edges.' : 'The thin corners would burn first.'],
    ['meat', 'Good meat saved', 20, r.off < 100 ? 'Nothing much was trimmed, so there is nothing to score yet.' : `About ${g} g of good meat was cut off.` + (g < 100 ? '' : r.lost.over > r.lost.gouge ? ' Most of it came from cutting the sides too far in.' : ' Most of it came from slicing past the fat into the red.')]];
  $('parts').innerHTML = rows.map(([k, n, m, t]) => `<div class="part"><b>${n}</b><b>${r.parts[k]}/${m}</b><i style="--w:${r.parts[k] / m * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , m]) => [k, r.parts[k] / m]).sort((a, b) => a[1] - b[1])[0];
  const tips = { cap: c.bare > .15 ? 'Next time, set the blade to 3 mm for the last passes. You went through to bare meat.' : 'Next time, keep going on the fat cap. Fat thicker than 6 mm will not melt through.', hard: 'Next time, spend longer on the underside. Hard fat never melts, so it has to go.', shape: 'Next time, cut closer to where the dry edge meets the red meat.', meat: 'Next time, go shallower near the red. You can always take more off, never put it back.' };
  $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and buy a real one.' : tips[worst[0]];
  if (calm) $('score').textContent = r.total; else tween(1.1, t => { $('score').textContent = Math.round(r.total * ease(t)); }); sfx.ding();
  end.score(result.total); makeCard();
}
$('peek').onclick = () => { S.peek = !S.peek; $('peek').setAttribute('aria-pressed', S.peek); $('peek').textContent = S.peek ? 'Hide the marks' : 'Show me what I missed'; if (S.peek) say('Orange: still too thick. Purple: cut too thin.'); };

// ---------- share ----------
const end = finish({ id: 'brisket', shops: SHOPS, note: `Example listings with our own illustrations, not shop photos. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption: () => caption() }), hosted = end.hosted;
const caption = () => `I scored ${result.total}/100 trimming a ${(brisket.start / 1000).toFixed(1)} kg brisket in 3D. ${result.rank}. Can you beat me?`;
function snap() { // one clean overhead photo of the meat as it is right now
  const guide = brisket.uniforms.uGuide.value, hide = [knife, tray, guides, ...scraps].map(o => [o, o.visible]); brisket.uniforms.uGuide.value = 0; place(); for (const [o] of hide) o.visible = false;
  camera.position.set(0, 122, 52); camera.lookAt(0, 0, 0); const c = photo(camera, 960, 640); for (const [o, v] of hide) o.visible = v; brisket.uniforms.uGuide.value = guide; aim(); return c;
}

async function makeCard() {
  const c = await drawCard({ title: ['I trimmed a', 'brisket'], after: snap(), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Trim a brisket in 3D',
    lines: [`${result.off} g trimmed off in ${clock(S.time)}`, `${Math.round(result.cap.mm)} mm fat cap on average`, 'Can you beat me?'] });
  end.card(c, result.total);
}

// ---------- loop ----------
function place() { const a = S.flip * Math.PI, y = lerp(S.lo[1], S.lo[0], S.flip) + Math.sin(a) * 9; brisket.group.position.y = lerp(y, y * .74, Math.abs(Math.cos(a))); brisket.group.rotation.x = a; brisket.group.updateMatrixWorld(); brisket.aimSun(); }
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; let moving = !!act || tweens.length > 0 || S.busy;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (act?.dirty) { act.dirty = false; brisket.sync(S.side); shapeCurl(); poseKnife(act.last.x, act.last.z, act.dir); probe(act.last); if (now - (S.m || 0) > 160) { S.m = now; measure(); } } else if (act?.type === 'shave') sfx.quiet();
  place(); const k = 1 - Math.exp(-dt * 6); if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000);
  for (const [a, b] of [['az', 'tAz'], ['el', 'tEl'], ['zoom', 'tz']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } aim();
  const far = knife.position.distanceTo(knifeGoal.pos), turn = knife.quaternion.angleTo(knifeGoal.q);
  if (far > .004 || turn > .004) { moving = true; const g = 1 - Math.exp(-dt * knifeGoal.k); if (held) { S.reach = Math.min(1, (S.reach || 0) + dt / .11); knife.position.lerp(knifeGoal.pos, S.reach); knife.quaternion.slerp(knifeGoal.q, 1 - Math.exp(-dt * 24)); } else { knife.position.lerp(knifeGoal.pos, g); knife.quaternion.slerp(knifeGoal.q, g); } }
  if (!held) S.reach = 0;
  const want = S.peek ? 1 : 0, u = brisket.uniforms.uGuide; if (Math.abs(u.value - want) > .004) { u.value = lerp(u.value, want, k); moving = true; } else u.value = want;
  draw(camera, moving || S.redraw, dt); S.redraw = false;
}
reset(); scene.traverse(o => { if (o.isMesh && !o.material.userData.lit && o.material.isMeshPhysicalMaterial) lit(o.material); });
layout(); view(.98, .22, 1); cam.az = cam.tAz; cam.el = cam.tEl; knife.position.copy(knifeGoal.pos); knife.quaternion.copy(knifeGoal.q); place(); await light(0, true); $('load').hidden = true; measure(); requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, cam, tweens, knife, tray, scraps, b: brisket, setStep, verdict, flip, begin, view, camera, scene, renderer, THREE, world, layout, light };
