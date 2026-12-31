// Repot a houseplant: eight hands-on steps, score, three weeks later, share card. The set is in set.js, the models in plant.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, renderer, scene, mesh, phys, lit, SHADE, SHADE_K, size, draw, photo } from './set.js';
import { Plant, Pot, OldPot, BALL_H, ballR, crumb, crumbColor, sack, SACK_TOP, saucer, tools } from './plant.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEPS = [
  { id: 'pot', title: 'Pick the new pot', tool: 'hand', need: 1, next: 'Use this pot',
    how: 'It sits in a 15 cm pot now. Go up one size only, about 2 to 5 cm wider. It must have a hole in the bottom, so water can leave.', first: 'Tap each pot to tip it over and look underneath.', solo: 'Choose its new home.' },
  { id: 'out', title: 'Slide it out', tool: 'hand', need: 1,
    how: 'Squeeze the soft pot all round to free the roots, then tip it over and slide the pot off. Never pull the leaves.', first: 'Press the sides of the black pot in a few places.', solo: 'Get it out of the old pot in one piece.' },
  { id: 'tease', title: 'Loosen the roots', tool: 'hand', need: .8,
    how: 'The roots have gone round and round the pot. Run your fingers down to free them, or they keep circling in the new one.', first: 'Stroke down the root ball, top to bottom. Go gently.', solo: 'Free the roots.' },
  { id: 'trim', title: 'Cut off the rotten roots', tool: 'snips', need: 1,
    how: 'Healthy roots are pale and firm. Rotten ones are dark and mushy. Cut only those, close to the root ball.', first: 'Tap each ringed root to cut it.', solo: 'Cut what is rotten. Leave what is healthy.' },
  { id: 'set', title: 'Set the height', tool: 'trowel', need: 1,
    how: 'Put mix in the bottom, then stand the plant on it. The top of the roots should sit 2 to 3 cm below the rim, so water has room.', first: 'Tap the bag to add a trowel of mix. Four should do it.', solo: 'Mix in the bottom, then the plant. Get the height right.' },
  { id: 'fill', title: 'Fill round the sides', tool: 'trowel', need: .9,
    how: 'Fill the gap all the way round, up to the top of the old root ball. Do not bury the stem any deeper than it was.', first: 'Tap the gap beside the roots to drop mix there.', solo: 'Fill the gap, and know when to stop.' },
  { id: 'firm', title: 'Press it down gently', tool: 'hand', need: .75,
    how: 'Press lightly with your fingertips to close air pockets. Too hard, and the roots cannot breathe.', first: 'Hold and slide round the edge of the soil.', solo: 'Close the air pockets, but keep it airy.' },
  { id: 'water', title: 'Water until it drains', tool: 'can', need: 1, next: 'See how it does',
    how: 'Water slowly all over until it runs out of the hole into the saucer. Then stop.', first: 'Drag the can over the pot, or just hold on the pot. It pours by itself.', solo: 'Give it one proper drink.' },
];
const CHOICES = [{ name: '19 cm, no hole', r: 9.5, h: 18.5, hole: false, glaze: '#27457c', step: .8 }, { name: '19 cm, with a hole', r: 9.5, h: 18.5, hole: true, step: .8 }, { name: '30 cm, with a hole', r: 15, h: 26, hole: true, step: 2.2 }];
const camera = new THREE.PerspectiveCamera(20, 1, 10, 1400), at = () => STEPS[S.step].id, portrait = () => stage.clientWidth < stage.clientHeight * 1.05;

// ---------- state ----------
const S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, before: null, mark: {} };
let plant, old, pots = [], pot = null, dish = null, act = null, pick = null, junk = [];
const cam = { az: 0, el: .4, zoom: 1, tAz: 0, tEl: .4, tz: 1, at: V(0, 16, 0), to: V(0, 16, 0), hw: 24, hh: 26, thw: 24, thh: 26 };
function view(x, y, z, hw, hh, el, az = 0) { cam.to.set(x, y, z); cam.thw = hw; cam.thh = hh; cam.tEl = el; cam.tAz = az; cam.tz = 1; }
function aim() { const f = Math.tan(camera.fov * Math.PI / 360), d = Math.max(cam.hw / (f * camera.aspect), cam.hh / f) * cam.zoom + 8; camera.position.set(cam.at.x + Math.sin(cam.az) * Math.cos(cam.el) * d, cam.at.y + Math.sin(cam.el) * d, cam.at.z + Math.cos(cam.az) * Math.cos(cam.el) * d); if (camera.position.y < 4) camera.position.y = 4; camera.lookAt(cam.at); }
let wasP = null; function layout() { if (!size(camera)) return; const p = portrait(); if (p !== wasP) { const first = wasP === null; wasP = p; if (plant) { arrange(first ? 0 : .5); frameStep(); if (first) snapCam(); } } }
const snapCam = () => { cam.az = cam.tAz; cam.el = cam.tEl; cam.zoom = cam.tz; cam.hw = cam.thw; cam.hh = cam.thh; cam.at.copy(cam.to); };
new ResizeObserver(layout).observe(stage);
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
const move = (o, to, sec, hop = 0, done) => { const a = o.position.clone(), b = to.clone ? to.clone() : to; if (!sec) { o.position.copy(b); done?.(); return; } if (a.distanceTo(b) < .01) return done?.(); tween(sec, t => { o.position.lerpVectors(a, b, ease(t)); o.position.y += Math.sin(t * Math.PI) * hop; }, done); };

// Where everything stands, from the step and the screen shape alone.
const spot = {
  plant: () => { const p = portrait(), i = S.screen === 'play' ? at() : S.screen === 'verdict' ? 'end' : 'start'; if (i === 'pot') return p ? V(-17, 0, -29) : V(-43, 0, -5); if (S.inPot) return potAt().add(V(S.off.x, dish.h + pot.floor + S.sit, S.off.z)); if (S.out && i === 'set') return p ? V(-14, 13, -20) : V(-28, 13, -6); if (S.out) return V(0, 13, 0); return V(0, 0, 0); },
  sack: () => portrait() ? V(13, 0, -14) : V(27, 0, -2) };
const potAt = () => S.screen === 'verdict' || S.step > 6 ? V(0, 0, 0) : portrait() ? V(-3, 0, 9) : V(0, 0, 2);
const homes = () => portrait() ? [V(-12, 0, 17), V(11, 0, 17), V(17, 0, -13)] : [V(-9, 0, 3), V(13, 0, 3), V(40, 0, -2)];
// Up, across, then down: how the plant gets in and out of the pot without touching its wall.
function overRim(o, to, sec, done) {
  const a = o.position.clone(), b = to.clone(), flat = Math.hypot(a.x - b.x, a.z - b.z), top = Math.max(a.y, b.y, pot.g.position.y + pot.h + 2.5), near = flat < 1.2, u = near ? 0 : a.y < top - .5 ? .3 : 0, d = near ? 0 : .62;
  tween(sec, t => { const up = u ? ease(Math.min(1, t / u)) : 1, x = near ? ease(t) : ease(clamp((t - u) / (d - u), 0, 1)), dn = ease(clamp((t - d) / (1 - d), 0, 1)); o.position.set(lerp(a.x, b.x, x), near ? lerp(a.y, b.y, dn) : lerp(lerp(a.y, top, up), b.y, dn), lerp(a.z, b.z, x)); }, done);
}
const outer = q => q.r * 1.12; // the widest part of a pot, its rim
function arrange(sec = .8, plantToo = true) {
  if (at() === 'pot' && S.screen === 'play') pots.forEach((q, i) => { if (q !== pick) move(q.g, homes()[i], sec); });
  const pp = spot.plant(); if (plantToo && (!S.tipped || S.out)) move(plant.g, pp, sec, S.out && sec && !S.inPot ? 4 : 0); if (S.out && plantToo) move(old.g, V(pp.x * (S.inPot ? 0 : 1) + (S.inPot ? (portrait() ? -14 : -28) : 0), 13, S.inPot ? (portrait() ? -20 : -6) : pp.z), sec);
  if (pot && S.step >= 4) { move(pot.g, potAt().add(V(0, dish.h, 0)), sec); move(dish, potAt(), sec); } sack.visible = S.screen === 'play' && (at() === 'set' || at() === 'fill'); move(sack, spot.sack(), sec); sack.rotation.y = portrait() ? -.5 : -.35;
}
function frameStep() { // the camera for each step
  const p = portrait(), i = S.screen === 'play' ? at() : S.screen, h = pot?.h || 18, big = h > 20 ? 1.3 : 1;
  if (i === 'pot') p ? view(0, 11, -5, 30, 44, .82) : view(2, 12, 0, 58, 28, .62);
  else if (i === 'out') S.tipped ? view(p ? 0 : 3, 18, 0, 30, 25, .26) : view(0, 16, 0, p ? 23 : 26, 25, .34);
  else if (i === 'tease') view(0, 17.5, 0, 14, 11.5, .2); else if (i === 'trim') view(0, 16.5, 0, 15, 13, .16);
  else if (i === 'set') p ? view(0, 15, -4, 26, 42, .82) : view(0, 15, 0, 45 * big, 28 * big, .66);
  else if (i === 'fill') p ? view(3, h - 2, -1, 23 * big, 27, .86) : view(8, h - 2, 0, 34 * big, 18 * big, .78);
  else if (i === 'firm') view(p ? -3 : 0, h - 3, p ? 9 : 2, 14 * big, 13 * big, .84);
  else if (i === 'water') view(p ? 5 : 6, h - 5, 0, p ? 19 * big : 30 * big, 17 * big, .7);
  else if (i === 'verdict') view(0, h + 1, 0, 25, 26 * big, .3, .15); else view(0, 17, 0, 23, 24, .3, .1);
}
const light = () => { // soft shade follows the things
  const s = SHADE.value, w = V(); const set = (i, o, y, r, k = 1, on = true) => { if (!o || !on) { s[i].set(0, -500, 0, 1); return; } o.updateWorldMatrix(true, false); w.set(0, y, 0).applyMatrix4(o.matrixWorld); s[i].set(w.x, w.y, w.z, r * o.getWorldScale(tmp).x); SHADE_K.value[i] = k; };
  set(0, old.g, 6, 7.2); set(1, plant.g, 6, 6.6); set(2, plant.g, 27, 17, .32); set(3, sack, 6.5, 8.5, 1, sack.visible); if (S.step >= 1) { pot && S.step >= 4 ? set(4, pot.g, pot.h * .45, pot.r * .97) : set(4, null); set(5, null); set(6, null); } else pots.forEach((q, i) => set(4 + i, q.g, q.h * .45, q.r * .97, 1, S.screen === 'play'));
  plant.uIn.value.set(0, 900, 0, 30); if (pot && S.inPot) plant.uIn.value.copy(pot.uIn.value); for (const q of pots) q.sync();
};

// ---------- flying crumbs ----------
const MAX = 420, bits = new THREE.InstancedMesh(crumb, lit(phys({ roughness: .95 }), { key: 'crumb0' }), MAX), fly = []; bits.castShadow = bits.receiveShadow = true; bits.frustumCulled = false; scene.add(bits); for (let i = 0; i < MAX; i++) bits.setColorAt(i, crumbColor(Math.random)); const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), tmp = V(); let nextBit = 0;
function toss(p, n, spread = 1, up = 4, vel = 5) { for (let i = 0; i < n; i++) { const b = { i: nextBit, p: p.clone().add(V((Math.random() - .5) * spread, (Math.random() - .5) * spread * .5, (Math.random() - .5) * spread)), v: V((Math.random() - .5) * vel, Math.random() * up, (Math.random() - .5) * vel), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), s: .09 + Math.random() * .16 + Math.random() ** 6 * .22, rest: false }; nextBit = (nextBit + 1) % MAX; const k = fly.findIndex(o => o.i === b.i); if (k >= 0) fly.splice(k, 1); fly.push(b); bits.setColorAt(b.i, crumbColor(Math.random)); } bits.instanceColor.needsUpdate = true; }
function fall(dt) { let mv = false; for (let i = fly.length - 1; i >= 0; i--) { const b = fly[i]; if (b.rest) continue; mv = true; b.v.y -= 380 * dt; b.p.addScaledVector(b.v, dt); b.r.x += dt * 8; let y = .06, gone = false; if (pot && S.step >= 4) { const x = b.p.x - pot.g.position.x, z = b.p.z - pot.g.position.z; if (Math.hypot(x, z) < pot.R) { y = pot.g.position.y + pot.floor + pot.height(x, z); gone = true; } } if (b.p.y < y && b.v.y < 0) { b.p.y = y; b.rest = true; if (gone) { fly.splice(i, 1); bits.setMatrixAt(b.i, ZERO); continue; } } M4.compose(b.p, Q4.setFromEuler(b.r), tmp.set(b.s, b.s * .85, b.s)); bits.setMatrixAt(b.i, M4); } if (mv) bits.instanceMatrix.needsUpdate = true; return mv; }

// ---------- tools ----------
const goal = { pos: V(), q: new THREE.Quaternion(), k: 7, follow: 0 }, tool = () => tools[STEPS[S.step].tool];
const load = tools.trowel.getObjectByName('load'), stream = mesh(new THREE.CylinderGeometry(.16, .24, 1, 14, 12, true).translate(0, -.5, 0), lit(phys({ color: '#dfeef2', roughness: .05, transparent: true, opacity: .55, clearcoat: 1, side: THREE.DoubleSide }), { key: 'stream' })); stream.visible = false; stream.castShadow = false;
function hold(p, turn = .5, tilt = .2) { goal.pos.copy(p); goal.q.setFromEuler(new THREE.Euler(0, cam.az + turn, tilt, 'YXZ')); if (!goal.follow) { goal.follow = performance.now(); canvas.classList.toggle('holding', STEPS[S.step].tool !== 'hand'); } }
function restTool() { goal.follow = 0; canvas.classList.remove('holding'); const p = portrait(), t = STEPS[S.step].tool; if (t === 'trowel') { goal.pos.copy(p ? V(-11, .15, 27) : V(14, .15, 13)); goal.q.setFromEuler(new THREE.Euler(0, .1, 0)); } else if (t === 'snips') { goal.pos.set(p ? -4 : 9, .5, p ? 13 : 9); goal.q.setFromEuler(new THREE.Euler(0, p ? .1 : .4, 0)); } else if (t === 'can') { goal.pos.set((p ? 12.5 : 14.5) + (pot.r - 9.5) * 1.1, 9.2, p ? -16 : -2); goal.q.setFromEuler(new THREE.Euler(0, p ? -1.25 : .15, 0)); } goal.k = 7; }

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0), fingers = new Map(); let pinch = 0, over = null;
function aimRay(e) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); camera.updateMatrixWorld(); ray.setFromCamera(ptr, camera); }
const onPlane = y => { plane.normal.set(0, 1, 0); plane.constant = -y; return ray.ray.intersectPlane(plane, V()); }, hit = list => ray.intersectObjects(list, true)[0];
const solidLeaf = () => { for (const h of ray.intersectObjects(plant.leaves.filter(l => l.on).flatMap(l => [l.mesh, l.stalk]), false)) return h; return null; };
const soilTop = () => pot.g.position.y + pot.floor + (S.inPot && pot.ball ? pot.ball.top : S.inPot ? S.sit + BALL_H : 1), inPotXZ = p => { const x = p.x - pot.g.position.x, z = p.z - pot.g.position.z; return { x, z, r: Math.hypot(x, z) }; };
canvas.addEventListener('pointerdown', e => {
  if (!plant) return; sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(true); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return; aimRay(e); const id = at(), px = { x: e.clientX, y: e.clientY };
  if (id === 'pot') { const h = hit(pots.flatMap(q => q.shell)); if (h) { act = { type: 'idle' }; choose(pots.find(q => q.shell.includes(h.object))); } return; }
  if (id === 'out') {
    const h = hit([old.g]), l = solidLeaf(); if (h && (!l || h.distance < l.distance + 2)) { if (S.tipped) { act = { type: 'pull', from: along(), px }; } else { act = { type: 'idle' }; squeeze(h.point); } return; }
    if (l) act = { type: 'leaf', leaf: l.object, px }; return;
  }
  if (id === 'tease') { const h = hit([plant.ball, plant.rootMesh]); if (h) act = { type: 'comb', last: h.point.clone(), t: performance.now(), v: 0 }; return; }
  if (id === 'trim') { if (snip()) act = { type: 'idle' }; return; }
  if (id === 'set' || id === 'fill') {
    const s = hit([sack]), l = id === 'set' && (solidLeaf() || hit([plant.spin])); if (s) { if (S.inPot && id === 'set') { act = { type: 'idle' }; return say('Lift the plant out first, then add more mix.', true); } act = { type: 'scoop', px, t: performance.now() }; load.visible = true; sfx.slice(.3, true); hold(onPlane(pot.g.position.y + pot.h + 4) || goal.pos, .5, .1); return; }
    const p = onPlane(pot.g.position.y + pot.h - 2), q = p && inPotXZ(p); if (l && !(id === 'set' && !S.inPot && q.r < pot.R)) { act = { type: 'carry', px, was: plant.g.position.clone(), grab: null }; S.inPotWas = S.inPot; return; }
    if (q && q.r < pot.r + 1 && !(id === 'set' && S.inPot)) { act = { type: 'idle' }; autoScoop(q.x, q.z); } return;
  }
  if (id === 'firm') { const p = onPlane(soilTop()), q = p && inPotXZ(p); if (q && q.r < pot.R + .5) { act = { type: 'firm', p: q }; } return; }
  if (id === 'water') { const w = reach(); if (w) { stopPour(); act = { type: 'pour', on: 0, ...w }; over = { clientX: e.clientX, clientY: e.clientY }; } }
});
canvas.addEventListener('pointermove', e => {
  if (!plant) return; const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') { const n = fingers.size; cam.tAz -= (e.clientX - f.x) * .006 / n; cam.tEl = clamp(cam.tEl + (e.clientY - f.y) * .005 / n, .08, 1.35); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .5, 1.4); pinch = d; } return; }
  if (f || e.pointerType === 'mouse') over = { clientX: e.clientX, clientY: e.clientY };
});
// The can is easy to pick up: anywhere on or near it counts. So does anywhere on the pot, plant, soil or saucer.
const intoPot = p => { const q = inPotXZ(p), k = Math.min(1, (pot.R - 1.2) / (q.r || 1)); return { x: q.x * k, z: q.z * k, r: q.r * k, far: q.r }; };
const nearPot = r => r.distanceToPoint(pot.g.position.clone().setY(soilTop() + 4)) < pot.R + 5; // judged on screen, so it works from any angle
const soilUnder = () => { const c = pot.g.position.clone().setY(soilTop()), p = onPlane(c.y); return intoPot(p && p.distanceTo(c) < 40 ? p : ray.ray.closestPointToPoint(c, V())); };
function reach() {
  const c = tools.can, near = c.localToWorld(V(25, -4, 0)), on = hit([c]), h = hit([pot.g, plant.g, dish]), g = onPlane(1), d = ray.ray.distanceToPoint(near);
  if (on ? !h || on.distance < h.distance : !h && d < 14) return { grab: c.worldToLocal(on ? on.point.clone() : ray.ray.closestPointToPoint(near, V())), p: null };
  return h || nearPot(ray.ray) || g && inPotXZ(g).r < pot.r + 5 ? { p: soilUnder() } : null;
}
function carryCan(a) { // the can stays under the finger, and pours once the spout is over the pot
  const y = soilTop() + 9, g = a.grab.clone().applyQuaternion(tmpQ.setFromEuler(new THREE.Euler(0, cam.az + .45, 0))), c = pot.g.position.clone().setY(y); let p = onPlane(y + g.y); if (!p || p.distanceTo(c) > 60) p = ray.ray.closestPointToPoint(c.clone().add(g), V());
  p.sub(g); const o = camera.position; a.at = p; a.p = nearPot(ray.ray) ? soilUnder() : nearPot(new THREE.Ray(o.clone(), p.clone().sub(o).normalize())) ? intoPot(p) : null; // finger or spout over the pot
}
const tmpQ = new THREE.Quaternion(); let auto = null;
function stopPour() { if (!auto) return; auto = null; sfx.quiet(); stream.visible = false; $('act').textContent = 'Pour'; $('act').setAttribute('aria-pressed', false); if (!act) restTool(); }
function autoPour() { if (auto) return stopPour(); if (S.busy || act) return; sfx.wake(); auto = { type: 'pour', on: 0, t: 0, p: { x: 0, z: 0, r: 0 } }; $('act').textContent = 'Stop pouring'; $('act').setAttribute('aria-pressed', true); }
function follow() { // handled once per drawn frame
  if (!over) return false; const e = over; over = null; if (S.screen !== 'play' || S.busy) return false; aimRay(e); const id = at();
  if (act?.type === 'pull') pull(along() - act.from);
  else if (act?.type === 'leaf') { const d = Math.hypot(e.clientX - act.px.x, e.clientY - act.px.y); plant.shake = clamp(d / 40, 0, 1.4); plant.pose(); if (d > 60) { const l = plant.leaves.find(q => q.mesh === act.leaf || q.stalk === act.leaf); act = { type: 'idle' }; if (l) snapLeaf(l); } }
  else if (act?.type === 'comb') comb();
  else if (act?.type === 'scoop') { const p = onPlane(pot.g.position.y + pot.h + 4); if (p) hold(p.add(V(-Math.cos(.5 + cam.az) * 6, 0, Math.sin(.5 + cam.az) * 6)), .5, .1); if (Math.hypot(e.clientX - act.px.x, e.clientY - act.px.y) > 14) act.far = true; }
  else if (act?.type === 'carry') { if (Math.hypot(e.clientX - act.px.x, e.clientY - act.px.y) > 8) act.far = true; if (act.far) { if (S.inPot) { S.inPot = false; measure(); } const y = pot.g.position.y + pot.h + 2.5, p = onPlane(y + 4); if (p) { p.y = y; act.to = p; } } }
  else if (act?.type === 'firm') { const p = onPlane(soilTop()); if (p) act.p = inPotXZ(p); }
  else if (act?.type === 'pour') { if (act.grab) carryCan(act); else act.p = soilUnder(); }
  else if (!act && id === 'trim') { const p = V(); plane.normal.copy(camera.position).sub(V(0, 18, 0)).normalize(); plane.constant = -plane.normal.dot(V(0, 18, 0).addScaledVector(plane.normal, 8)); if (ray.ray.intersectPlane(plane, p) && Math.abs(p.x) < 26) hold(p, .5, -.35); }
  else if (!act && (id === 'set' || id === 'fill')) { const p = onPlane(pot.g.position.y + pot.h + 4); if (p && Math.abs(p.x) < 38 && Math.abs(p.z) < 26) hold(p, .5, .1); }
  else if (!act && id === 'water') canvas.classList.toggle('grab', !!reach()); // the can waits where it is until it is picked up
  return true;
}
function endAct(cancel) {
  follow(); const a = act; act = null; if (!a) return; sfx.quiet(); stream.visible = false;
  if (a.type === 'pull') { if (S.pull > 7.5 && !cancel) freed(); else { const p = S.pull; tween(.3, t => { S.pull = p * (1 - ease(t)); old.g.position.y = -S.pull; }); } }
  if (a.type === 'scoop') { load.visible = false; if (cancel) return restTool(); if (!a.far) return autoScoop(); const q = inPotXZ(goal.pos.clone().add(V(Math.cos(.5 + cam.az) * 6, 0, -Math.sin(.5 + cam.az) * 6))); if (q.r < pot.R + 2.5) dump(q.x, q.z); else { toss(goal.pos.clone().add(V(Math.cos(.5) * 6, 0, -3)), 40, 5, 2, 12); S.spill++; sfx.plop(); say('That went on the mat. Let go over the pot.', true); } }
  if (a.type === 'carry') { if (a.to && inPotXZ(a.to).r < pot.R + 4 && !cancel) lower(a.to); else { S.inPot = false; plant.lim.f = null; plant.lim.y = -7; plant.shapeRoots(); arrange(.8, false); overRim(plant.g, spot.plant(), .8); } measure(); }
  if (a.type === 'firm' && S.guided) { const h = hard(); if (h > .12 && !S.told2) { S.told2 = true; say('That is getting too hard. Leave that part alone now.', true); } }
  measure(); const p = progress(); if (S.guided && p >= STEPS[S.step].need && !S.told) praise();
}
const praise = () => { const t = { tease: 'Loose all round. Those roots will grow outwards now.', trim: 'All the rot is gone.', fill: 'Level with the old soil. Stop there.', firm: 'Firm, but still airy.', water: 'There it is, in the saucer. Stop pouring.' }[at()]; if (!t) return; S.told = true; sfx.ding(); say(t); };
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else { endAct(e.type !== 'pointerup'); if ((e.pointerType !== 'mouse' || at() === 'water') && !S.busy) restTool(); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerleave', () => { over = null; if (!act && !auto && plant && S.screen === 'play' && !S.busy) restTool(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .5, 1.4); }, { passive: false });

// 1. the pot
function choose(q) {
  if (pick === q) return; const back = pick, i = pots.indexOf(q); if (back) { const o = back.g, r0 = o.rotation.x, a = o.position.clone(), b = homes()[pots.indexOf(back)]; tween(.5, t => { o.rotation.x = r0 * (1 - ease(t)); o.position.lerpVectors(a, b, ease(t)); }); }
  pick = q; S.looked.add(i); sfx.whoosh(); const o = q.g, a = o.position.clone(), tilt = Math.PI / 2 + .35 + (portrait() ? .1 : 0), high = outer(q) * Math.sin(tilt) - q.h * Math.cos(tilt) + 1.5, b = homes()[i].add(V(i === 2 ? 3 : 0, high + (i === 2 ? 2 : 0), i === 2 ? portrait() ? 17 : 12 : 17)); tween(.7, t => { const e = ease(t); o.position.set(lerp(a.x, b.x, e), lerp(a.y, b.y, 1 - (1 - e) ** 2), lerp(a.z, b.z, 1 - (1 - e) ** 2)); o.rotation.x = -tilt * e * e; }); // forward and up first, then it tips
  say(q.name + (S.guided ? { 0: '. Water would sit at the bottom and rot the roots.', 1: '. One size up, and it drains. That is the one.', 2: '. Too much soil stays wet, and the roots rot.' }[i] : '.'), S.guided && i !== 1); measure();
}
// 2. out of the old pot
function squeeze(p) {
  const l = plant.g.worldToLocal(p.clone()), a = Math.atan2(l.z, l.x), d = { a, y: clamp(l.y, 3, 9.5), k: 0 }, near = S.pressed.filter(q => Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))) < .4).length; S.pressed.push(a); old.dents.push(d); tween(.42, t => { d.k = Math.sin(t * Math.PI) * 1.15; S.dent = true; }, () => { old.dents.splice(old.dents.indexOf(d), 1); S.dent = true; }); S.loose = Math.min(1, S.loose + (near ? .08 : .25)); plant.kick(1.6); sfx.plop(); navigator.vibrate?.(12); toss(p.clone().setY(1), 4, 2, 2, 8);
  measure(); if (S.guided) { if (S.loose >= .95 && !S.told) { S.told = true; sfx.ding(); say('It is loose. Now tip it over.'); $('act').classList.remove('quiet'); } else if (near && S.loose < .95) say('Try another side.'); }
}
function tip() { if (S.busy || S.tipped || at() !== 'out') return; S.busy = S.tipped = true; $('act').hidden = true; sfx.whoosh(); const a = plant.g.position.clone(), b = V(portrait() ? 4 : -4, 17.5, 0); frameStep(); tween(.9, t => { const e = ease(t); plant.g.position.lerpVectors(a, b, e); plant.g.rotation.z = 1.02 * e; }, () => { S.busy = false; plant.kick(4); if (S.guided) say(S.loose < .7 ? 'It is still stuck fast. Pulling now will tear roots.' : 'Now drag the black pot down and away.', S.loose < .7); }); }
$('act').onclick = () => at() === 'water' ? autoPour() : tip();
function along() { // how far along the plant's own axis the pointer is
  const o = plant.g.localToWorld(V(0, 6, 0)), d = V(0, -1, 0).applyQuaternion(plant.g.quaternion), n = camera.position.clone().sub(o); n.addScaledVector(d, -n.dot(d)).normalize(); plane.normal.copy(n); plane.constant = -n.dot(o); const p = ray.ray.intersectPlane(plane, V()); return p ? p.sub(o).dot(d) : 0;
}
function pull(d) {
  d = Math.max(0, d); if (S.loose < .7 && !S.torn) { S.pull = 2.4 * (1 - Math.exp(-d / 5)); if (d > 9) { S.torn = true; sfx.ouch(); navigator.vibrate?.(40); let n = 0; for (const q of plant.roots) if (!q.bad && Math.random() < .3) { q.cut = .25 + Math.random() * .2; n++; } plant.shapeRoots(); toss(plant.g.localToWorld(V(0, 1, 0)), 46, 9, 4, 24); plant.kick(12); say('You tore the roots. Loosen the pot all round before you pull.', true); } } else S.pull = Math.min(d, 15);
  old.g.position.y = -S.pull; plant.shake = Math.min(.5, S.pull * .04); plant.pose(); if (Math.random() < .3) toss(plant.g.localToWorld(V(0, .5, 0)), 1, 8, 1, 6);
}
function snapLeaf(l) {
  l.on = false; S.leafLost++; sfx.ouch(); navigator.vibrate?.(40); say('The leaf came off in your hand. Hold the pot, not the plant.', true); scene.attach(l.arm); junk.push(l.arm); const a = l.arm.position.clone(), q = l.arm.quaternion.clone(), n = S.leafLost - 1, sx = n % 2 ? -1 : 1, b = V(43 * sx, 0, n % 4 < 2 ? 26 : -26) /* off to the side, clear of the work */, q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(.1, 1 + S.leafLost, -1.35)); l.arm.position.copy(b); l.arm.quaternion.copy(q2); l.arm.updateMatrixWorld(true); { const bx = new THREE.Box3().setFromObject(l.arm, true), m = bx.getCenter(V()); b.x += b.x - m.x; b.z += b.z - m.z; b.y = .2 - bx.min.y; } l.arm.position.copy(a); l.arm.quaternion.copy(q); plant.kick(8); tween(.9, t => { l.arm.position.lerpVectors(a, b, ease(t)); l.arm.position.y += Math.sin(t * Math.PI) * 6; l.arm.quaternion.slerpQuaternions(q, q2, ease(t)); });
}
function freed(quick) { // the pot comes off, turns over and becomes a stand
  S.busy = S.dropping = S.out = true; S.pull = 0; act = null; sfx.thunk(); toss(plant.g.localToWorld(V(0, 0, 0)), quick ? 0 : 60, 10, 5, 22); scene.attach(old.g); const a = old.g.position.clone(), q = old.g.quaternion.clone(), up2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), pa = plant.g.position.clone(), z = plant.g.rotation.z;
  // slide it fully off, swing it clear while it turns over, then bring it in underneath
  const down = V(0, -1, 0).applyQuaternion(plant.g.quaternion), L = Math.max(0, 14.5 - pa.distanceTo(a)), flat = z < .5, mid = V(0, 6.5, 0), c0 = V(), c1 = V(24, 9, 3), c2 = V(0, 6.5, 0), c = V(); if (!flat) a.addScaledVector(down, L); c0.copy(mid).applyQuaternion(q).add(a); const from = old.g.position.clone();
  tween(1.25, t => {
    const s1 = ease(clamp(t / .26, 0, 1)), s2 = ease(clamp((t - .2) / .42, 0, 1)), s3 = ease(clamp((t - .62) / .38, 0, 1)), up = ease(clamp(flat ? t / .3 : (t - .22) / .34, 0, 1));
    old.g.quaternion.slerpQuaternions(q, up2, s2); c.lerpVectors(flat ? c0 : c.copy(mid).applyQuaternion(q).add(from).lerp(c0, s1), c1, flat ? ease(clamp((t - .28) / .34, 0, 1)) : s2).lerp(c2, s3); if (flat) old.g.quaternion.slerpQuaternions(q, up2, ease(clamp((t - .4) / .26, 0, 1)));
    old.g.position.copy(c).sub(tmp.copy(mid).applyQuaternion(old.g.quaternion)); plant.g.position.lerpVectors(pa, V(0, 24, 0), up); plant.g.rotation.z = z * (1 - up);
  }, () => tween(.45, t => { plant.g.position.y = 24 - 11 * ease(t); }, () => { S.busy = S.dropping = false; plant.kick(3); sfx.plop(); measure(); if (S.guided && at() === 'out' && !quick) say('Out in one go. See how the roots circle the pot.'); }));
}
// 3. loosen
function comb() {
  const h = hit([plant.ball, plant.rootMesh]); const n = performance.now(); if (!h) { act.last = null; return; } if (!act.last) { act.last = h.point.clone(); act.t = n; return; } const d = h.point.clone().sub(act.last), L = d.length(), dt = Math.max(8, n - act.t) / 1000; if (L < .25) return; act.last.copy(h.point); act.t = n; act.v = lerp(act.v, L / dt / S.rate, .4);
  const l = plant.spin.worldToLocal(h.point.clone()), a = Math.atan2(l.z, l.x), down = Math.max(0, -d.y) / L; const got = plant.comb(a, clamp(l.y, 1, 11), .085 * Math.min(L, 4) * (.12 + .88 * down)); S.shaped = true; sfx.slice(.25, true); act.flat = (act.flat || 0) + (down < .4 ? L : -L); if (got > .05 && Math.random() < .7) toss(h.point, 2, 2, 1, 9);
  if (act.v > 190 && got > .1) { const q = plant.roots.filter(q => !q.bad && q.cut === 1 && Math.cos(q.a - a) > .8); if (q.length && n - (S.tearT || 0) > 500) { S.tearT = n; q[0].cut = .4; S.tears++; sfx.ouch(); say('Too fast. You are snapping good roots.', true); } }
  if (act.flat > 26 && S.guided && !act.told) { act.told = true; say('Stroke downwards, from the top to the bottom.', true); } measure(); turnOn();
}
const facing = () => { const l = plant.spin.worldToLocal(camera.position.clone().setY(18)); return Math.atan2(l.z, l.x); };
function rotate(by = 2.0944) { S.busy = true; const a = plant.spin.rotation.y; sfx.whoosh(); tween(.8, t => { plant.spin.rotation.y = a + by * ease(t); }, () => { S.busy = false; part(1.7); }); }
function turnOn() { if (progress() < STEPS[2].need && plant.loosened(facing()) > .84) { act = { type: 'idle' }; rotate(); } }
// 4. trim
const rootAt = (q, s) => plant.spin.localToWorld(plant.path(q, s, V()));
function snip() {
  let best = null, bd = 9; for (const q of plant.roots) if (q.cut > .5) for (let s = .06; s <= 1; s += .08) { const p = rootAt(q, s), d = ray.ray.distanceToPoint(p); if (p.clone().sub(camera.position).length() > camera.position.distanceTo(plant.g.localToWorld(V(0, 6, 0))) + 1) continue; const w = d - (q.bad ? .7 : 0); if (d < (q.bad ? 1.7 : .8) && w < bd) { bd = w; best = q; } } if (!best) return false;
  const q = best, w = rootAt(q, .1), pts = []; for (let s = 1; s <= 12; s++) pts.push(rootAt(q, .1 + .9 * s / 12)); S.busy = true; hold(w, .5, -.35); const [a, b] = [1, -1].map(s => tools.snips.getObjectByName('arm' + s));
  tween(.5, t => { const o = t < .45 ? .3 : .3 * (1 - ss(.5, .72, t)); a.rotation.y = o; b.rotation.y = -o; }, () => {
    q.cut = .1; plant.shapeRoots(); S.busy = false; sfx.thunk(); if (q.bad) S.bad++; else { S.good++; say('That one was healthy. Pale and firm means leave it.', true); }
    const c = pts[4].clone(), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.clone().sub(c))), 24, q.r * .8, 7), o = mesh(g, rotMat[q.bad ? 0 : 1]); junk.push(o); o.position.copy(c); const x = c.x + (c.x < 0 ? -3 : 3), z = Math.max(c.z, 6) + (portrait() ? 15 : 9); tween(.5, t => { o.position.set(lerp(c.x, x, t), lerp(c.y, .4, t * t), lerp(c.z, z, t)); o.rotation.x = -1.35 * t; });
    marks(); measure(); restTool(); if (progress() >= 1) { if (S.guided) praise(); } else if (S.guided && !plant.roots.some(r => r.bad && r.cut > .5 && Math.cos(r.a - facing()) > .1)) { rotate(); say('More on the other side.'); }
  }); return true;
}
const rotMat = [lit(phys({ color: '#2a170d', roughness: .6 }), { key: 'plain' }), lit(phys({ color: '#d5c29c', roughness: .7 }), { key: 'plain' })], chalk = new THREE.MeshBasicMaterial({ color: '#fffaf0' }), rings = Array.from({ length: 5 }, () => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.15, .075, 12, 56), chalk); r.visible = false; scene.add(r); return r; });
function marks() { const on = S.screen === 'play' && at() === 'trim' && S.guided; plant.roots.filter(q => q.bad).forEach((q, i) => { rings[i].visible = on && q.cut > .5 && Math.cos(q.a - facing()) > -.05; if (rings[i].visible) { rings[i].position.copy(rootAt(q, .3)).addScaledVector(tmp.copy(camera.position).sub(rings[i].position).normalize(), 1.5); rings[i].quaternion.copy(camera.quaternion); } }); }
// 5 and 6. soil
function dump(x, z) { // tips the trowel over the pot
  S.busy = true; load.visible = true; if (pot.ball) { const dx = x - pot.ball.x, dz = z - pot.ball.z, r = Math.hypot(dx, dz) || 1; if (r < 7.4) { const m = (7.2 + pot.R) / 2; x = pot.ball.x + dx / r * m; z = pot.ball.z + dz / r * m; } } const p = pot.g.position.clone().add(V(x, pot.h + 4, z)), q0 = goal.q.clone(); goal.pos.copy(p).add(V(-Math.cos(.5 + cam.az) * 6, 0, Math.sin(.5 + cam.az) * 6)); goal.follow ||= performance.now();
  tween(.42, t => { goal.q.copy(q0).multiply(Q4.setFromEuler(new THREE.Euler(2.5 * ease(t), 0, 0))); if (t > .35 && load.visible) { load.visible = false; toss(p.clone().add(V(0, -1, 0)), 46, 3.6, 0, 3); sfx.slice(.6, true); } }, () => { pot.pour(x, z, pot.ball ? 1.8 : 1); sfx.quiet(); sfx.plop(); S.scoops++; tween(.3, t => { goal.q.copy(q0); }, () => { S.busy = false; if (!over) restTool(); measure(); if (S.guided && at() === 'set') { const g = pot.h - pot.floor - pot.mean(k => pot.d[k]) - .4 - BALL_H; if (g < 3.05 && !S.told) { S.told = true; say('That is a good base. Now drag the plant into the pot.'); } else if (g < 1.8) say('That is plenty. The plant will sit too high.', true); } if (S.guided && at() === 'fill' && progress() >= .9 && !S.told) praise(); }); });
}
function autoScoop(x, z) { // a tap does the trip from bag to pot
  if (S.busy) return; if (x === undefined) { x = z = 0; if (pot.ball) { let low = 99; for (let i = 0; i < 12; i++) { const a = i * .5236 + .4, m = (7.2 + pot.R) / 2, X = Math.cos(a) * m, Z = Math.sin(a) * m, h = pot.height(X, Z); if (h < low) { low = h; x = X; z = Z; } } } } S.busy = true; const o = V(-Math.cos(.5 + cam.az) * 6, 0, Math.sin(.5 + cam.az) * 6), a = sack.position.clone().add(V(0, SACK_TOP + .6, 0)).add(o), b = pot.g.position.clone().add(V(x, pot.h + 4, z)).add(o); goal.q.setFromEuler(new THREE.Euler(0, cam.az + .5, .1, 'YXZ')); goal.follow = performance.now(); const s = tools.trowel.position.clone(); tween(.28, t => { goal.pos.lerpVectors(s, a, ease(t)); goal.pos.y += Math.sin(t * 3.14) * 4; }, () => { load.visible = true; sfx.slice(.4, true); tween(.4, t => { goal.pos.lerpVectors(a, b, ease(t)); goal.pos.y += Math.sin(t * 3.14) * 6; }, () => dump(x, z)); });
}
const gap = () => pot.h - pot.floor - S.sit - BALL_H;
function carry(dt) { // follows the finger, but clears the rim before it moves sideways over the pot
  const o = plant.g.position, k = 1 - Math.exp(-dt * 16), x = lerp(o.x, act.to.x, k), z = lerp(o.z, act.to.z, k); o.y = lerp(o.y, act.to.y, k); const n = Math.hypot(x - pot.g.position.x, z - pot.g.position.z);
  if (o.y > pot.g.position.y + pot.h + .4 || n > outer(pot) + 8) { o.x = x; o.z = z; }
}
function lower(p) {
  S.sit = Math.max(0, pot.base() - .1); const q = inPotXZ(p), m = Math.max(0, Math.min(pot.R - 7.35, pot.inner(pot.floor + S.sit) - 6.1)), r = q.r || 1, k = Math.min(1, m / r); S.off = { x: q.x * k, z: q.z * k }; S.inPot = true; { const o = Math.hypot(S.off.x, S.off.z), q = pot, y0 = S.sit + q.floor; plant.lim.f = y => Math.max(ballR(y) + .1, q.inner(y + y0) - .3 - o); } plant.lim.y = 0; plant.shapeRoots(); const a = plant.g.position, b = spot.plant(); S.busy = true;
  S.dropping = true; overRim(plant.g, b, Math.hypot(a.x - b.x, a.z - b.z) < 9 ? .8 : 1.3, () => { S.busy = S.dropping = false; plant.kick(3); sfx.plop(); measure(); const g = gap(); if (S.guided) { if (g >= 1.9 && g <= 3.1) { sfx.ding(); say(`${g.toFixed(1)} cm below the rim. Just right.`); } else say(g < 1.9 ? 'Too high. Water will run off the top. Lift it out and start with less mix.' : 'Too low. Drag it out and add another trowel.', true); } });
}
// 7 and 8, worked every frame while the finger is down
const hard = () => pot.mean(k => pot.firm[k] > 1.3 ? 1 : 0, (x, z) => pot.side(x, z));
function working(dt) {
  if (act?.type === 'firm') { const q = act.p; if (q.r < pot.R + .5) { pot.press(q.x, q.z, dt * 2.3); if (Math.random() < dt * 8) sfx.slice(.12, true); measure(); } }
  const a = act?.type === 'pour' ? act : auto;
  if (a) {
    if (a === auto) { a.t += dt; const w = a.t * 1.5, m = (pot.R - 1.2) * (.55 + .4 * Math.sin(a.t * .7)); a.p = { x: Math.cos(w) * m, z: Math.sin(w) * m }; }
    const q = a.p, top = soilTop(); if (!q && !a.at) return true; a.on = clamp(a.on + (q ? dt * 4 : -dt * 6), 0, 1); hold(a.at ? a.at.clone() : pot.g.position.clone().add(V(q.x, 0, q.z)).setY(top + 9), .45, .3 * a.on); stream.visible = !!q && a.on > .8;
    if (!stream.visible) sfx.quiet(); else {
      if (a.at) { goal.pos.x = pot.g.position.x + q.x; goal.pos.z = pot.g.position.z + q.z; }
      const tipP = tools.can.position; stream.position.copy(tipP); stream.scale.set(1 + .1 * Math.sin(S.now * 30), tipP.y - top + .2, 1 + .1 * Math.cos(S.now * 27)); sfx.slice(.75, true);
      pot.water(q.x, q.z, dt * .85 / Math.sqrt(pot.R / 8.5)); S.poured += dt; if (pot.mean(k => Math.min(1, pot.wet[k])) > .82) { S.soaked = true; if (pot.hole) { S.dish = Math.min(1.02, S.dish + dt * .14); dish.fill(Math.min(1, S.dish)); if (S.dish > 1 && !S.flood) { S.flood = true; puddle.visible = true; const k0 = pot.r / 9.5; tween(1.2, t => puddle.scale.set(15 * k0 * ease(t) + .01, 1, 12.5 * k0 * ease(t) + .01)); sfx.ouch(); say('The saucer is overflowing. Stop.', true); } if (S.dish > .12 && S.guided && !S.told) praise(); } else { pot.level = Math.min(pot.h - pot.floor - (pot.ball?.top || 0) + .9, pot.level + dt * .8); if (!S.told2) { S.told2 = true; say('The water has nowhere to go. This pot has no hole.', true); } } }
      measure(); } return true; }
  return act?.type === 'firm';
}
const puddle = mesh(new THREE.CircleGeometry(1, 60).rotateX(-Math.PI / 2), lit(phys({ color: '#5b4a38', roughness: .04, transparent: true, opacity: .42, clearcoat: 1 }), { key: 'pool0' })); { const p = puddle.geometry.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .08 * Math.sin(a * 3) + .05 * Math.sin(a * 5 + 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } puddle.position.y = .13; puddle.castShadow = false; puddle.visible = false;

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5600); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const filled = () => { const top = pot.ball ? pot.ball.top : 0, b = S.base0; return pot.mean(k => clamp((pot.d[k] - b) / Math.max(1, top - b - .5), 0, 1), (x, z) => pot.side(x, z)); }, buried = () => pot.mean(k => pot.d[k], (x, z) => Math.hypot(x - pot.ball.x, z - pot.ball.z) < 6);
function progress(id = at()) { return id === 'pot' ? (pick ? 1 : 0) : id === 'out' ? (S.out ? 1 : S.loose * .5 + (S.tipped ? .1 : 0)) : id === 'tease' ? plant.loosened() : id === 'trim' ? S.bad / 5 : id === 'set' ? (S.inPot ? (Math.abs(gap() - 2.5) < 1 ? 1 : .85) : .8 * clamp(pot.base() / (pot.h - pot.floor - BALL_H - 2.6), 0, 1)) : id === 'fill' ? filled() : id === 'firm' ? pot.mean(k => Math.min(1, pot.firm[k] / .5), (x, z) => pot.side(x, z)) : pot.hole ? .85 * Math.min(1, pot.mean(k => Math.min(1, pot.wet[k])) / .82) + .15 * clamp(S.dish / .12, 0, 1) : Math.min(1, pot.mean(k => Math.min(1, pot.wet[k])) / .82); }
function measure() {
  if (S.screen !== 'play') return; const st = STEPS[S.step], p = clamp(progress() / st.need, 0, 1), ok = p >= 1, id = st.id, stat = id === 'pot' ? ['New pot', pick ? (pick.r * 2) + ' cm' : 'None yet'] : id === 'out' ? ['Loose', Math.round(S.loose * 100) + '%'] : id === 'tease' ? ['Roots free', Math.round(progress() * 100) + '%'] : id === 'trim' ? ['Roots cut', String(S.bad + S.good)] : id === 'water' ? ['Saucer', !pot.hole ? 'Dry' : S.dish > .99 ? 'Overflowing' : S.dish > .02 ? 'Filling' : 'Dry'] : ['Below the rim', S.inPot ? gap().toFixed(1) + ' cm' : id === 'set' ? 'No plant yet' : '-']; $('statName').textContent = stat[0]; $('stat').textContent = stat[1];
  $('bar').hidden = !S.guided || id === 'pot'; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.floor(p * 100));
  const wait = id === 'pot' && !pick; $('next').disabled = wait; $('next').textContent = wait ? 'Tap a pot' : S.guided && !ok && !st.next ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', wait || S.guided && !ok);
}
function show(s) { S.screen = s; body.dataset.screen = s; layout(); }
// Holds the leaves up and aside while there is work to do underneath them.
function part(k) { const a = plant.leaves.concat(plant.baby).map(l => [l, l.g.rotation.y, l.gather || 0]), c = Math.PI / 2 - cam.tAz; for (const q of a) { const l = q[0]; l.home ??= l.g.rotation.y; const w = -(l.home + plant.spin.rotation.y), d = Math.atan2(Math.sin(w - c), Math.cos(w - c)); q[3] = l.home - (k && Math.abs(d) < 1.75 ? (Math.sign(d) || 1) * (1.75 - Math.abs(d)) * .85 : 0); } tween(.8, t => { for (const [l, r0, g0, r1] of a) { l.g.rotation.y = lerp(r0, r1, ease(t)); l.gather = lerp(g0, k, ease(t)); } plant.hold = lerp(a[0][2], k, ease(t)); S.pose = true; }); }
function setStep(i) {
  S.step = i; S.spilt = S.told = S.told2 = false; const st = STEPS[i], id = st.id; for (const k in tools) tools[k].visible = k === st.tool && k !== 'hand';
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; stopPour(); canvas.classList.remove('grab'); $('act').hidden = id !== 'out' && id !== 'water'; $('act').textContent = id === 'water' ? 'Pour' : 'Tip it over'; $('act').classList.add('quiet'); load.visible = false;
  if (id === 'pot') { const h = homes(); pots.forEach((q, k) => { q.g.visible = true; q.g.position.copy(h[k]).add(V(portrait() ? 0 : 90, 32, portrait() ? 70 : 0)); }); }
  if (id === 'set') { dish.visible = pot.g.visible = true; const h = potAt(); dish.position.copy(h).add(V(0, 16, 70)); pot.g.position.copy(dish.position).add(V(0, dish.h, 0)); sack.position.copy(spot.sack()).add(V(60, 16, 0)); }
  arrange(id === 'pot' || id === 'set' ? .9 : .7, !S.dropping); frameStep(); part({ tease: 1.7, trim: 1.7, set: .6, fill: 1.5, firm: 1.5, water: 1.3 }[id] || 0); if (id === 'pot') { S.busy = true; tween(.95, () => {}, () => { S.busy = false; }); }
  if (id === 'fill') { pot.seat(S.off, S.sit + BALL_H); S.base0 = pot.mean(k => pot.d[k], (x, z) => pot.side(x, z)); } if (id === 'trim') tween(.8, () => {}, marks); else rings.forEach(r => { r.visible = false; });
  restTool(); const T = tool(); T.position.copy(goal.pos); T.quaternion.copy(goal.q); if (st.tool === 'can') T.position.y += 0; measure(); if (S.guided) say(st.first);
}
function leave() { // write down the result, then finish anything skipped so the next step can happen
  const id = at(); S.mark[id] = progress();
  if (id === 'pot') { pot = pick; pots.forEach(q => { const o = q.g, a = o.position.clone(), r = o.rotation.x, b = a.clone().add(q === pot || q !== pots[2] ? V(q === pots[0] ? -14 : 0, 0, 95) : V(100, 0, -14)); tween(.7, t => { o.position.lerpVectors(a, b, ease(t)); o.position.y = lerp(Math.max(a.y, 5 * Math.min(1, t * 5)), 5, ease(t)); o.rotation.x = r * (1 - ease(t)); }, () => { o.visible = false; o.rotation.x = 0; }); }); if (dish) dish.remove(); dish = saucer(pot.r * .69 + 2.4); dish.h = pot.hole ? .5 : .5; dish.visible = false; }
  if (id === 'out' && !S.out) { S.skipOut = true; freed(true); }
  if (id === 'tease') { S.tease = plant.loosened(); }
  if (id === 'set' && !S.inPot) { S.noSet = true; if (pot.base() < .3) for (let i = 0; i < 4; i++) pot.pour(0, 0); while (pot.settle()); lower(pot.g.position); }
  if (id === 'fill') { S.buried = buried(); if (filled() < .5) S.thin = true; } if (id === 'firm') S.hard = hard();
}
$('next').onclick = () => { if (S.busy || $('next').disabled) return; endAct(true); stopPour(); if (at() === 'pot' && S.guided && !(pick === pots[1])) return say(pick === pots[0] ? 'Not this one. With no hole, the water stays and the roots rot.' : 'Not this one. It is too big, so the soil stays wet for days. Go up one size.', true); leave(); S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1); };
let used = false;
function reset() {
  tweens.length = 0; act = null; stopPour(); pick = pot = null; fly.length = 0; for (let i = 0; i < MAX; i++) bits.setMatrixAt(i, ZERO); bits.instanceMatrix.needsUpdate = true; junk.forEach(o => o.removeFromParent()); junk = []; plant?.remove(); old?.remove(); pots.forEach(q => q.remove()); dish?.remove(); dish = null;
  Object.assign(S, { step: 0, busy: false, dropping: false, tipped: false, out: false, inPot: false, off: { x: 0, z: 0 }, sit: 0, loose: 0, pull: 0, pressed: [], torn: false, leafLost: 0, tears: 0, bad: 0, good: 0, scoops: 0, spill: 0, base0: 0, poured: 0, dish: 0, flood: false, soaked: false, looked: new Set(), mark: {}, tease: 0, buried: 0, hard: 0, noSet: false, thin: false, skipOut: false }); puddle.visible = stream.visible = false; $('weeks').hidden = true;
  plant = new Plant(); old = new OldPot(); plant.g.add(old.g); pots = CHOICES.map(c => new Pot(c)); pots.forEach(q => { q.g.visible = false; }); for (const k in tools) tools[k].visible = false; sack.visible = false; rings.forEach(r => { r.visible = false; });
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; S.guided = guided; plant.g.position.set(0, 0, 0); S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { if (S.busy) return; if (S.screen === 'play' && (at() === 'tease' || at() === 'trim')) rotate(Math.PI / 2); else cam.tAz += Math.PI / 4; };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Balcony jungle keeper', 'Your neighbours will start leaving their plants with you.'], [75, 'Safe pair of hands', 'It will hardly notice it moved.'], [55, 'Willing plant parent', 'It will sulk for a week, then forgive you.'], [35, 'Well, it is in a pot', 'Hopeful, but keep an eye on it.'], [0, 'The plant wants a word', 'Say sorry to it, then try again.']]; let result;
function verdict() {
  const m = S.mark, soft = (v, a, b) => clamp(((v || 0) - a) / (b - a), 0, 1); S.time = (performance.now() - S.t0) / 1000; const g = gap(), off = Math.hypot(S.off.x, S.off.z), i = pots.indexOf(pot), wet = pot.mean(k => Math.min(1, pot.wet[k])) / .82, drains = pot.hole && S.dish > .02;
  const far = g < 2 ? 2 - g : g > 3 ? g - 3 : 0, parts = { pot: i === 1 ? 20 : 6, out: S.skipOut ? 0 : Math.max(0, 15 - (S.torn ? 8 : 0) - 5 * S.leafLost), roots: Math.max(0, Math.round(10 * soft(S.tease, .15, .8) + 2 * S.bad - 2 * S.good - S.tears)), depth: S.noSet ? 0 : Math.round(15 * clamp(1 - far / 2.2, 0, 1) * (1 - .25 * soft(off, .6, 1.4))), fill: Math.round((8 * soft(m.fill, .3, .9) + 4 * soft(m.firm, .1, .75)) * (1 - .6 * soft(S.buried, .4, 1.4)) + 3 * clamp(1 - S.hard * 4, 0, 1) * soft(m.fill, .3, .9)), water: Math.round(9 * soft(wet, .2, 1) + (drains ? S.flood ? 2 : 6 : 0)) };
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1] }; const rot = i === 0 || i === 2 || S.bad < 3 || S.flood, dry = wet < .55, hurt = S.torn || S.leafLost > 1 || parts.roots < 7;
  stream.visible = false; for (const k in tools) tools[k].visible = false; show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; arrange(.8); old.g.visible = false; junk.forEach(o => { o.visible = false; }); fly.length = 0; for (let k = 0; k < MAX; k++) bits.setMatrixAt(k, ZERO); bits.instanceMatrix.needsUpdate = true; frameStep(); part(0);
  $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const rows = [
    ['pot', 'The new pot', 20, ['It has no hole, so water sits at the roots.', 'One size up, with a hole. Right choice.', 'Far too big. All that extra soil stays wet.'][i]],
    ['out', 'Out of the old pot', 15, S.skipOut ? 'You skipped this one.' : S.torn ? 'You pulled before it was loose, and tore roots.' : S.leafLost ? `Out, but you pulled off ${S.leafLost === 1 ? 'a leaf' : S.leafLost + ' leaves'}.` : 'Loosened first, then slid out whole.'],
    ['roots', 'Roots', 20, `${Math.round(S.tease * 100)}% freed, ${S.bad} of 5 rotten roots cut${S.good ? `, and ${S.good} healthy ${S.good === 1 ? 'one' : 'ones'} too` : ''}.${S.tears ? ' Some snapped from rushing.' : ''}`],
    ['depth', 'Height in the pot', 15, S.noSet ? 'You skipped this one.' : `${g.toFixed(1)} cm below the rim. ${far ? g < 2 ? 'Too high, so water runs off.' : 'Too low in the pot.' : off > .9 ? 'Good height, a little off centre.' : 'Right in the 2 to 3 cm range.'}`],
    ['fill', 'Filled and firmed', 15, S.buried > .7 ? 'The stem is buried too deep. It can rot there.' : (m.fill || 0) < .7 ? 'There are gaps down the side.' : S.hard > .15 ? 'Full, but pressed too hard for roots to breathe.' : (m.firm || 0) < .4 ? 'Full, but loose. It sank when you watered it.' : 'Level, firm and still airy.'],
    ['water', 'First watering', 15, dry ? 'Not enough. The middle is still dry.' : !pot.hole ? 'Soaked, and it cannot drain.' : S.flood ? 'It drained, then flooded the mat.' : drains ? 'Watered until it drained. Then you stopped.' : 'Damp, but it never drained through.']];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { pot: 'Next time, turn the pot over before you choose. Go one size up, and always with a hole.', out: 'Next time, squeeze the pot all round first, and hold the pot, not the plant.', roots: 'Next time, stroke every side of the root ball loose and cut only the dark, mushy roots.', depth: 'Next time, check the height before you fill. Aim for 2 to 3 cm below the rim.', fill: 'Next time, fill right round to the old soil line, then press lightly.', water: 'Next time, pour all over until water shows in the saucer, then stop.' }; $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and rescue a real one.' : tips[worst[0]];
  const text = rot ? 'Three weeks later: yellow leaves. The roots are too wet.' : dry ? 'Three weeks later: drooping. It never got a proper drink.' : hurt || total < 60 ? 'Three weeks later: a little droopy, but it is holding on.' : 'Three weeks later: a brand new leaf.';
  tween(1.1, () => {}, () => { $('weeks').textContent = text; $('weeks').hidden = false; const good = !rot && !dry && !hurt && total >= 60; plant.baby.g.visible = good; const d = good ? -.06 : rot ? .62 : dry ? .8 : .3; tween(2.6, t => { const e = ease(t); plant.droop = d * e; if (rot) [7, 8, 4, 3].forEach((n, k) => { plant.leaves[n].u.uOld.value = [1, .9, .8, .4][k] * e; }); if (good) { const b = plant.baby; b.arm.scale.setScalar(.35 + .65 * e); b.blade.scale.set(.5 + .5 * e, 1, .06 + .94 * ss(.3, 1, t)); } S.pose = true; }, makeCard); });
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); $('card').removeAttribute('src');
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 repotting a monstera in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'plant', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap(h = 0) { light(); plant.pose(); const k = h ? (h + 24) / 2 : 18; camera.position.set(22, 60 + h * .5, 170 + h * 2.2); camera.lookAt(0, k, 0); const c = photo(camera, 960, 640); aim(); return c; }
async function makeCard() { const c = await drawCard({ title: ['I repotted a', 'monstera'], after: snap(pot.h), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Repot a plant in 3D', lines: [`Done in ${clock(S.time)}`, plant.baby.g.visible ? 'New leaf in three weeks' : S.leafLost ? 'Lost a leaf on the way' : 'It is still speaking to me', 'Can you beat me?'] }); end.card(c, result.total); }

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; S.now = now / 1000; let moving = !!act || tweens.length > 0 || S.busy;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (follow()) moving = true; if (working(dt)) moving = true; if (act?.type === 'carry' && act.to) { carry(dt); if (Math.random() < .1) plant.kick(.6); }
  if (S.shaped) { S.shaped = false; plant.refresh(); moving = true; } if (S.dent) { S.dent = false; old.shape(); moving = true; } if (S.pose) { S.pose = false; plant.pose(); moving = true; } if (plant.sway(dt)) moving = true; if (fall(dt)) moving = true;
  if (pot) { if (pot.settle()) moving = true; if (pot.over > 6) { pot.over = 0; const a = Math.random() * 6.283, R = pot.r + .8; toss(pot.g.position.clone().add(V(Math.cos(a) * R, pot.h - .5, Math.sin(a) * R)), 7, 2.5, 1, 9); if (!S.spilt) { S.spilt = true; say('It is full to the rim and spilling over.', true); } } if (pot.dirty) { pot.redraw(); moving = true; } }
  const k = 1 - Math.exp(-dt * 5.5); for (const [a, b] of [['az', 'tAz'], ['el', 'tEl'], ['zoom', 'tz'], ['hw', 'thw'], ['hh', 'thh']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .01) { cam.at.lerp(cam.to, k); moving = true; } aim(); if (rings.some(r => r.visible) || S.guided && S.screen === 'play' && at() === 'trim' && moving) marks();
  const T = tool(); if (goal.follow) { if (!T.position.equals(goal.pos)) moving = true; T.position.lerp(goal.pos, Math.min(1, (now - goal.follow) / 110)); if (T.quaternion.angleTo(goal.q) > .004) { T.quaternion.slerp(goal.q, 1 - Math.exp(-dt * 24)); moving = true; } } else if (T.position.distanceTo(goal.pos) > .01 || T.quaternion.angleTo(goal.q) > .004) { const g = 1 - Math.exp(-dt * goal.k); T.position.lerp(goal.pos, g); T.quaternion.slerp(goal.q, g); moving = true; }
  if (T === tools.trowel && S.step >= 4) { // lift the trowel over the rim, never through the side
    const c = tmp.copy(pot.g.position).sub(T.position), d = V(1, 0, 0).applyQuaternion(T.quaternion), u = clamp(c.x * d.x + c.z * d.z, 0, 24), n = Math.hypot(c.x - d.x * u, c.z - d.z * u); T.position.y = Math.max(T.position.y, (pot.g.position.y + pot.h + 1.5) * ss(outer(pot) + 9, outer(pot) + 2.5, n));
  }
  if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); if (moving) light(); if (S.blind) scene.updateMatrixWorld(); else draw(camera, moving, dt);
}
reset(); layout(); frameStep(); snapCam(); aim(); light(); $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, part, cam, tools, camera, scene, THREE, tweens, goal, begin, setStep, leave, verdict, view, snapCam, choose, squeeze, tip, pull, freed, dump, autoScoop, lower, progress, measure, renderer, get plant() { return plant; }, get pot() { return pot; }, get pots() { return pots; }, get old() { return old; }, get act() { return act; }, get result() { return result; } };
