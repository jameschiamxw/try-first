// Sharpen a kitchen knife: eight steps, hands-on input, score and share card. The set is in shared/stage.js, the objects in things.js.
// The heart of it: the angle has its own slider, so a stroke never tips the knife by accident. Hands tire, so the spine sinks a little as you work and has to be put back.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, FLOOR, canvas, stage, scene, lit, bake, uTool, bowl, tools as fishTools, spare, size, draw, photo } from '../../shared/stage.js';
import { Knife, Stone, Tomato, LEN, BINS, SL, TR, TC, RT, STROP, blade, dish, water, bubble, strop, cutHide, newHide, round, spots, juice, spill, still, edgeAt, tangent } from './things.js';
import { grind } from './grind.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

for (const o of [bowl, spare, ...Object.values(fishTools)]) o.removeFromParent();
const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, RIGHT = 15;

const STEPS = [
  { id: 'blunt', title: 'Feel how blunt it is', need: 1, how: 'Try it on a tomato first. A blunt edge slides on the skin and squashes it, so you push harder. That is how people get cut.', first: 'Drag the knife left and right on the tomato.', solo: 'Try the knife on the tomato.' },
  { id: 'soak', title: 'Soak the stone', need: 1, how: 'The stone is full of tiny holes. Water fills them and carries the metal dust away as you work. This takes about 10 minutes at home.', first: 'Drag the stone into the dish of water.', solo: 'Get the stone ready, then put it back on the cloth.' },
  { id: 'angle', title: 'Find the angle', need: 1, how: 'Lift the spine until it sits about one little finger above the stone. That is 15 degrees, and it is the whole skill.', first: 'Move the Knife angle slider into the green, or drag the knife up and down.', solo: 'Lift the spine to the angle you want.' },
  { id: 'side1', title: 'Sharpen the first side', need: .9, slide: true, how: 'Push away, pull back, and keep the angle still. Do the heel, the middle, then the tip, until a thin bright line of metal, the burr, stands along the edge.', first: 'Drag up and down the stone. Only the slider changes the angle.', solo: 'Raise a burr from heel to tip.' },
  { id: 'side2', title: 'Now the other side', need: .9, slide: true, how: 'Swap hands and find the angle again. Same number of strokes, so the edge stays in the middle.', first: 'The knife is lying flat again. Set the angle first, then stroke.', solo: 'Match it on the other side.' },
  { id: 'fine', title: 'Polish on the fine side', need: .88, how: 'Blue is 6000 grit, orange was 1000. Go lightly. Each stroke now sweeps from heel to tip, and the knife turns over when a side is done.', first: 'Long, light strokes, from one end of the stone to the other.', solo: 'Polish both sides.' },
  { id: 'strop', title: 'Strop off the burr', need: .88, how: 'The burr still hangs on the edge. Leather pulls it off. Drag the knife towards you, spine first. Pushed the other way, it cuts the leather.', first: 'Start at the far end and pull towards you. Let go, then start at the far end again.', solo: 'Take the burr off, both sides. Mind the leather.' },
  { id: 'test', title: 'Try the tomato again', need: 1, next: 'Get my verdict', how: 'Wipe the blade dry, spine to edge. Then no pushing. Let the weight of the knife do the work.', first: 'Drag left and right, and see how it goes in.', solo: 'Slice it.' },
];
const ANGLED = ['angle', 'side1', 'side2', 'fine', 'strop'], at = () => STEPS[S.step].id, camera = new THREE.PerspectiveCamera(20, 1, 8, 500);
const knife = new Knife(), stone = new Stone(), tomato = new Tomato(), K = knife.group;

// ---------- state ----------
const S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, before: null, mark: {}, ang: 4, u: 0, z: 3, side: 0, soak: 0, inWater: false, held: 0, dist: 0, good: 0, steep: 0, flat: 0, cuts: 0, saw: 0, depth: 0, press: 0, passes: 0, x: 8 };
let act = null; const goal = { pos: V(0, 0, 0), q: new THREE.Quaternion(), k: 9 }; let flight = null;
const cam = { az: 0, el: .9, d: 100, tAz: 0, tEl: .9, zoom: 1, tz: 1, at: V(0, 0, 0), to: V(0, 0, 0), hw: 16, hv: 12, thw: 16, thv: 12 };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02; let wasPortrait = null;
// What each step frames: centre, half width and half height in cm, and how high the eye is.
const VIEWS = {
  start: [[.5, 1, 2.6], 19.5, 13, .86, [1.5, 1, 2.6], 14, 14], blunt: [[1.5, 3.2, 0], 15, 8.6, .52, [1, 3.2, 0], 9, 9], soak: [[-9.5, 0, 0], 22, 15, .98, [0, 0, -9.5], 13.5, 22],
  angle: [[1.5, 3.2, 1], 12, 7.4, .36, [1, 3.4, 1], 7.6, 8], side1: [[2, 2, 1.6], 17, 12.4, .80, [1.2, 2, 1.8], 8.8, 13.6], side2: [[-2, 2, 1.6], 17, 12.4, .80, [-1.2, 2, 1.8], 8.8, 13.6],
  fine: [[1, 2, 1.4], 17, 12.4, .80, [0, 2, 1.6], 8.8, 13.4], strop: [[1, 2, 1.4], 17, 13, .84, [0, 2, 1.6], 9, 14], test: [[1.5, 3.2, 0], 15, 8.6, .52, [1, 3.2, 0], 9, 9], end: [[1, 1, 3], 18.5, 12.6, .98, [1.5, 1, 3], 14, 14],
};
let viewId = 'start';
function view(id) { viewId = id; const v = VIEWS[id], p = portrait(); cam.to.set(...(p ? v[4] : v[0])); cam.thw = p ? v[5] : v[1]; cam.thv = p ? v[6] : v[2]; cam.tEl = v[3]; cam.tAz = 0; cam.tz = 1; }
function layout() { if (!size(camera)) return; const p = portrait(); if (p !== wasPortrait) { const first = wasPortrait === null; wasPortrait = p; dish.position.set(p ? 0 : -27, FLOOR, p ? -21 : 0); dish.rotation.y = p ? Math.PI / 2 : 0; if (S.inWater) stone.group.position.copy(wetSpot()), stone.group.rotation.y = dish.rotation.y; view(viewId); if (!first) light(); } }
new ResizeObserver(layout).observe(stage);
function aim() { const f = Math.tan(camera.fov * Math.PI / 360), d = Math.max(cam.hw / (f * camera.aspect), cam.hv / f) * cam.zoom, c = cam.at; camera.position.set(c.x + Math.sin(cam.az) * Math.cos(cam.el) * d, c.y + Math.sin(cam.el) * d, c.z + Math.cos(cam.az) * Math.cos(cam.el) * d); camera.lookAt(c); }
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
const light = now => bake(null, now);
const wetSpot = () => dish.position.clone().add(V(0, .75 + 1.45, 0)), drySpot = () => V(0, 1.45, 0), away = V(26, FLOOR + 1.45, -9);

// ---------- where the knife goes ----------
const top = () => at() === 'strop' ? STROP : 2.9, B = new THREE.Matrix4(), va = V(), vb = V(), vc = V(), Q = new THREE.Quaternion();
// On the stone: the part of the edge at u touches at x = 0, z. The spine is tipped up by the angle. Side 0 has the handle on the right.
function onStone(u, z, ang, side, lift = 0) {
  // Near the heel the knife squares up and slides over, so the thick handle hangs beside the stone and never in it.
  const s = side ? -1 : 1, a = ang * Math.PI / 180, YAW = .5 * ss(0, .4, u), cx = s * Math.max(0, 3.9 + Math.sin(YAW) * 4.12 - Math.cos(YAW) * (u * LEN + 1.15)), rest = Math.max(0, .085 * Math.cos(a) - .34 * Math.sin(a), .115 * Math.cos(a) - 4.6 * Math.sin(a)), turn = tangent(u), c = Math.cos(turn), n = Math.sin(turn);
  const T = V(-Math.cos(YAW) * s, 0, -Math.sin(YAW)), W = V(-Math.sin(YAW) * s, 0, Math.cos(YAW)), N = W.clone().multiplyScalar(Math.cos(a)).add(V(0, Math.sin(a), 0));
  va.copy(T).multiplyScalar(c).addScaledVector(N, -n); vb.copy(T).multiplyScalar(n).addScaledVector(N, c); vc.crossVectors(va, vb); B.makeBasis(va, vb, vc); goal.q.setFromRotationMatrix(B);
  goal.pos.set(cx, top() + lift + rest, z).addScaledVector(va, -u * LEN).addScaledVector(vb, -edgeAt(u));
  blade.uC.value.set(cx, top(), z); blade.uT.value.set(T.x, T.z); blade.uS.value.set(W.x, W.z); blade.uRise.value = Math.tan(a) + lift * .5; blade.uSpan.value.set(-u * LEN, (1 - u) * LEN);
}
function upright(x, y, tilt = 0, z = 0) { va.set(-1, 0, 0); vb.set(0, 1, 0); vc.crossVectors(va, vb); B.makeBasis(va, vb, vc); goal.q.setFromRotationMatrix(B).premultiply(Q.setFromEuler(new THREE.Euler(tilt, .10, 0))); const t = clamp(x / LEN, .02, .98); goal.pos.set(x, Math.max(RT + .03, y - edgeAt(t)), z).applyAxisAngle(V(0, 1, 0), .10); }
function lying(x, z, y, yaw) { va.set(-Math.cos(yaw), 0, Math.sin(yaw)); vc.set(0, 1, 0); vb.crossVectors(vc, va); B.makeBasis(va, vb, vc); goal.q.setFromRotationMatrix(B); goal.pos.set(x, y, z); }
// From one place to the next the knife goes up, across, and down again, turning only while it is up. It never passes through what lies between.
const heading = q => { va.set(1, 0, 0).applyQuaternion(q); vb.set(0, 1, 0).applyQuaternion(q); vc.set(0, 1, 0).addScaledVector(va, -va.y).normalize(); const up = vb.dot(vc); return [Math.atan2(va.z, va.x), Math.asin(clamp(va.y, -1, 1)), Math.atan2(vb.dot(vc.crossVectors(va, vc)), up)]; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function fly(sec, rise, mid, done) { const f = flight = { p: K.position.clone(), a: heading(K.quaternion), rise, t: 0 }; S.busy = true; tween(sec, t => { f.t = t; if (mid && t >= .45) { mid(); mid = null; } }, () => { flight = null; S.busy = false; done?.(); }); }
function soar() { const f = flight, t = f.t, m = ss(.22, .78, t), b = heading(goal.q), [h, p, r] = f.a.map((v, i) => v + wrap(b[i] - v) * m), peak = Math.max(f.p.y, goal.pos.y) + f.rise, y = lerp(lerp(f.p.y, peak, ss(0, .3, t)), goal.pos.y, ss(.7, 1, t));
  va.set(Math.cos(h) * Math.cos(p), Math.sin(p), Math.sin(h) * Math.cos(p)); const u = V(0, 1, 0).addScaledVector(va, -va.y).normalize(), w = V(0, 0, 0).crossVectors(va, u); vb.copy(u).multiplyScalar(Math.cos(r)).addScaledVector(w, Math.sin(r)); vc.crossVectors(va, vb); B.makeBasis(va, vb, vc);
  K.quaternion.setFromRotationMatrix(B); K.position.set(lerp(f.p.x, goal.pos.x, m), y, lerp(f.p.z, goal.pos.z, m)); blade.uC.value.z = -99; }
const lineZ = z => z - blade.uC.value.x * blade.uT.value.y / blade.uT.value.x; // where the line of the blade crosses the middle of the stone
const topOf = () => RT + TC + TR * .70; // top of the tomato
function place() { // the pose for this step, every frame
  if (S.screen === 'start') return lying(5.5, 13, FLOOR + 1.12, -.07); if (S.screen === 'verdict') return lying(5.5, 13, FLOOR + 1.12, -.07);
  const id = at(); if (id === 'soak') { lying(portrait() ? 9 : 19, portrait() ? 13 : 13.5, .3, -.05); blade.uC.value.z = -99; return; }
  if (id === 'blunt' || id === 'test') { blade.uC.value.z = -99; if (S.parted) return upright(12, 9.5, 0, -3.5); return upright(S.x, act ? topOf() - tomato.dent.value - S.depth : topOf() + (S.depth ? -S.depth : .7)); }
  onStone(S.u, S.z, S.ang, S.side, act ? 0 : id === 'strop' ? 1.2 : 0);
}

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0);
function aimRay(e) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); camera.updateMatrixWorld(); ray.setFromCamera(ptr, camera); }
const onPlane = y => { plane.constant = -y; return ray.ray.intersectPlane(plane, V()); }, hit = o => ray.intersectObject(o, true).length > 0;
const fingers = new Map(); let pinch = 0, trail = [];
canvas.addEventListener('pointerdown', e => {
  sfx.wake(); grind.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(true); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (act) return; act = { type: 'look' }; if (S.screen !== 'play' || S.busy || e.button) return; aimRay(e); const id = at(), p = onPlane(top()); if (!p) return;
  if (id === 'soak') { if (hit(stone.group)) { const g = onPlane(3); still(stone.group, false); act = { type: 'carry', off: stone.group.position.clone().sub(g).setY(0), now: g }; if (S.inWater) { S.inWater = false; sfx.plop(); } light(); } return; }
  if (id === 'blunt' || id === 'test') { const g = ray.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), 0), V()); if (g && g.y > -1 && g.y < 15 && Math.abs(g.x) < 19 && !S.parted) act = { type: 'saw', x0: S.x, p0: g.x, x: g.x }; }
  else if (hit(K) || Math.abs(p.x) < 14 && Math.abs(p.z) < SL / 2 + 4) { act = { type: id === 'angle' ? 'tilt' : 'rub', y: e.clientY, z: null, run: 0, wrong: 0, bad: 0 }; trail.push({ clientX: e.clientX, clientY: e.clientY }); if (act.type === 'rub') S.ang += (Math.random() - .5) * (S.guided ? 0 : 1.2); } // every fresh grip sits a touch differently, as in life
  canvas.classList.toggle('holding', act.type !== 'look');
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f || !act) return;
  if (act.type === 'look') { const n = fingers.size; cam.tAz = clamp(cam.tAz - (e.clientX - f.x) * .006 / n, -1.3, 1.3); cam.tEl = clamp(cam.tEl + (e.clientY - f.y) * .005 / n, .25, 1.45); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .45, 1.4); pinch = d; } return; }
  for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) trail.push({ clientX: v.clientX, clientY: v.clientY });
});
function follow(dt) { // moves are collected and handled once per drawn frame
  const t = trail; trail = []; if (!act) return; if (!t.length) return;
  if (act.type === 'idle') return; if (act.type === 'carry') { aimRay(t.at(-1)); const g = onPlane(3); if (g) act.now = g; return; }
  const n = Math.min(12, t.length); for (let i = 1; i <= n && act && act.type !== 'idle'; i++) { const e = t[Math.round(i * t.length / n) - 1]; aimRay(e); act.type === 'saw' ? saw() : rub(dt / n, e); }
}
// ---------- the angle ----------
const setAng = (v, by) => { S.ang = clamp(v, 1, 30); if (by && S.guided && Math.abs(S.ang - RIGHT) < 1.2) S.ang = RIGHT; }; // in the lesson it clicks into place at 15
function rub(dt, e) {
  if (act.type === 'tilt') { act.raw = (act.raw ?? S.ang) - (e.clientY - act.y) * .09; act.raw = clamp(act.raw, 1, 30); act.y = e.clientY; setAng(act.raw, true); return; } // up lifts the spine
  const p = onPlane(top()); if (!p) return;
  const id = at(), end = id === 'strop' ? 9.2 : 8.6, z = clamp(p.z, -end, end); if (act.z === null) { act.z = z; act.fresh = true; S.z = z; sweep(z, end); return; }
  const dz = z - act.z, d = Math.abs(dz); if (d < .02) return; act.z = z; S.z = z; sweep(z, end); stroke(dz, d, dt);
}
function sweep(z, end) { const k = (z / end + 1) / 2; if (at() === 'fine') S.u = clamp(1 - k, 0, 1); if (at() === 'strop') S.u = clamp(k, 0, 1); }
function stroke(dz, d, dt) {
  const id = at(), err = S.ang - RIGHT, q = 1 - ss(2.4, 5.5, Math.abs(err)), hi = ss(3.6, 8, err), lo = ss(4, 9, -err), push = dz < 0, coarse = id === 'side1' || id === 'side2', s = S.side, down = s ? 1 : 0, up = 1 - down; // down: the face on the stone
  const speed = clamp(d / Math.max(dt, .004) / 60, .1, 1); grind.rub(speed, err, id === 'fine' ? 1 : id === 'strop' ? .8 : 0, push); act.run += d; act.dirty = true;
  if (id === 'strop' && push) { act.wrong += d; if (act.wrong > 1.3) { cutHide(lineZ(S.z), blade.uT.value); S.cuts++; sfx.ouch(); navigator.vibrate?.(40); for (let i = 0; i < BINS; i++) knife.round[i] += .05; knife.sync(); say('That cut the leather. Spine first, always towards you.', true); quietAct(); } return; } if (id === 'strop') act.wrong = Math.max(0, act.wrong - d);
  setAng(S.ang - d * (S.guided ? .006 : .016)); S.dist += d; S.good += d * (1 - ss(2.4, 4.5, Math.abs(err))); S.steep += d * hi; S.flat += d * lo;
  const wet = .55 + .45 * S.soak, k = coarse ? d * (push ? 1 : .4) * wet / 50 : id === 'fine' ? d / 23 : d / 21;
  for (let i = 0; i < BINS; i++) {
    const g = Math.exp(-((((i + .5) / BINS - S.u) * LEN / 2.7) ** 2)); if (g < .01) continue;
    if (coarse) { knife.work[down][i] += g * k * q; if (q > .2) knife.burr[up][i] = Math.min(1, Math.max(knife.burr[up][i], ss(.45, 1, knife.work[down][i]))); knife.burr[down][i] *= 1 - g * k * q; }
    else if (id === 'fine') { knife.fine[down][i] += g * k * q; knife.burr[0][i] *= 1 - g * k * .12; knife.burr[1][i] *= 1 - g * k * .12; }
    else { knife.strop[down][i] += g * k * q; const left = 1 - clamp((knife.strop[0][i] + knife.strop[1][i]) / 1.8, 0, 1); knife.burr[0][i] = Math.min(knife.burr[0][i], left); knife.burr[1][i] = Math.min(knife.burr[1][i], left); }
    knife.round[i] += g * hi * d / (coarse ? 170 : 90); knife.flat[down][i] = Math.min(1, knife.flat[down][i] + g * lo * d / 60); if (hi > .1) knife.work[down][i] = Math.max(0, knife.work[down][i] - g * hi * d / 260);
  }
  if (id !== 'strop') { stone.smear(id === 'fine', lineZ(S.z - dz), lineZ(S.z), blade.uT.value, (.008 + .016 * q) * wet * (id === 'fine' ? .7 : 1)); act.bad += hi * d; if (act.bad > 2.2) { act.bad = 0; stone.gouge(id === 'fine', lineZ(S.z), blade.uT.value); navigator.vibrate?.(18); } }
  if (S.guided && act.run > 5) { act.off = err; if (!act.told && Math.abs(act.off) > 2.6) { act.told = true; say(err > 0 ? 'Too steep. You are rounding the edge off. Slide the angle down.' : 'The spine has sunk, so only the side is rubbing. Slide the angle back up.', true); } else if (Math.abs(act.off) < 2) act.told = false; }
  if ((id === 'fine' || id === 'strop') && !s && knife.cover(knife[id][0]) >= .88) turnOver();
}
function quietAct() { grind.quiet(); act = { type: 'idle' }; canvas.classList.remove('holding'); }
function turnOver() { quietAct(); sfx.ding(); S.side = 1; S.ang = S.guided ? RIGHT - 1 : 8 + Math.random() * 3; if (S.guided) say(at() === 'fine' ? 'That side shines. Now the other one.' : 'Good. Same on the other side.'); fly(.95, 4); measure(); }

// ---------- the tomato ----------
function saw() {
  const g = ray.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), 0), V()); if (!g) return; const x = clamp(act.x0 + g.x - act.p0, 1.5, 14.5), d = Math.abs(x - S.x); if (d < .01) return; const dir = Math.sign(x - S.x); if (dir !== S.dir) { S.dir = dir; S.passes += .5; } S.x = x; act.dirty = true; const test = at() === 'test', k = test ? knife.sharp() : 0; S.saw += d;
  if (!test) { S.press = Math.min(1, S.saw / 26); sfx.slice(.25, true); if (S.saw > 34 && !S.told) { S.told = true; sfx.ouch(); spillJuice(2); measure(); say(S.guided ? 'See that? It squashes the tomato and never gets in. Let us fix it.' : 'It just squashes.'); } }
  else { S.used += d; S.press = lerp(S.press, 1 - ss(.15, .85, k), .15); S.depth += d * (.046 + .30 * Math.pow(k, 1.6)); sfx.slice(.2 + .5 * k, true); if (S.depth > topOf() - RT - .05 - tomato.dent.value) part(k); }
}
const spillJuice = n => { for (let i = 0; i < n; i++) spill((Math.random() - .5) * 7, RT + .02, 3.6 + Math.random() * 3, .18 + Math.random() * .3); };
function part(k, quick) {
  if (S.parted) return; S.parted = true; quietAct(); S.busy = true; tomato.open(true); sfx.thunk(); if (k < .5) spillJuice(5); const [f, b] = tomato.halves, from = tomato.dent.value;
  tween(quick ? .01 : .9, t => { const e = ease(t); tomato.dent.value = from * (1 - e) + (k < .5 ? .9 * e : 0); f.rotation.x = e * 1.45; f.position.set(-1.6 * e, Math.sin(t * Math.PI) * .6 + .86 * e, 3.9 * e); spots.value[0].set(-1.6 * e, 3.9 * e, 2.5, .8); spots.value[1].set(1.7 * e, -3.5 * e, 2.5, .8 * e); b.rotation.x = -e * 1.22; b.position.set(1.7 * e, Math.sin(t * Math.PI) * .6 + .76 * e, -3.5 * e); }, () => { S.busy = false; S.press = 0; sfx.ding(); measure(); if (S.guided) say(k > .75 ? 'Straight through, with no push at all. That is a sharp knife.' : k > .45 ? 'It went in. A sharper edge would need fewer strokes.' : 'It got there, but it tore. The edge needs more work.'); });
}
function wholeTomato() { S.parted = false; S.depth = S.press = S.saw = 0; S.x = 9; tomato.dent.value = 0; tomato.open(false); spots.value[0].set(0, 0, 2.5, .8); spots.value[1].w = 0; for (const o of tomato.halves) { o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); } juice.splice(0).forEach(o => o.removeFromParent()); }

// ---------- letting go ----------
function endAct(cancel) {
  const a = act; act = null; if (!a) return; grind.quiet(); sfx.quiet(); canvas.classList.remove('holding'); trail = [];
  if (a.type === 'carry') { const over = Math.hypot((stone.group.position.x - dish.position.x) / (portrait() ? 16 : 10), (stone.group.position.z - dish.position.z) / (portrait() ? 10 : 16)) < 1; settle(over); }
  if (a.dirty) knife.sync(); measure(); if (!S.guided || !a.dirty || a.type !== 'rub') return; const st = STEPS[S.step], p = progress();
  if (p >= st.need && !S.told) { S.told = true; sfx.ding(); say({ side1: 'See the bright line along the edge? That is the burr. This side is done.', side2: 'Both sides meet now. It is sharp, just a little rough.', fine: 'Smooth as a mirror. Now to get the burr off.', strop: 'Burr gone. That edge is ready.' }[st.id]); }
  else if (st.slide && p < st.need) { const w = knife.work[S.side], zone = [0, 1, 2].map(k => { let n = 0; for (let i = 0; i < 16; i++) n += Math.min(1, w[k * 16 + i]); return n / 16; }), here = Math.min(2, Math.floor(S.u * 3)); if (zone[here] > .86 && !a.told) { const to = zone.findIndex(v => v < .86); if (to >= 0) say(`Good. Now move the slider to the ${['heel', 'middle', 'tip'][to]}.`); } }
}
function settle(wet, quick) { const g = stone.group, a = g.position.clone(), b = wet ? wetSpot() : drySpot(), r = g.rotation.y, r2 = wet ? dish.rotation.y : 0; S.busy = true; if (!wet && S.soak > 0 && !quick) S.out = true;
  tween(.45, t => { const e = ease(t); g.position.lerpVectors(a, b, e); g.rotation.y = lerp(r, r2, e); }, () => { S.busy = false; still(g, true); light(); if (wet) { S.inWater = true; sfx.plop(); water.stir.value = 1; if (S.guided) say('Bubbles are air leaving the stone. Wait until they stop.'); } else { sfx.thunk(); if (S.soak > .02 && S.guided && at() === 'soak') say(S.soak > .95 ? 'Soaked through. Ready to work.' : 'Still dry inside. Put it back for a bit longer.', S.soak <= .95); } measure(); }); }
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else endAct(); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .5, 1.4); }, { passive: false });

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, both = k => (knife.cover(knife[k][0]) + knife.cover(knife[k][1])) / 2;
function progress(id = at()) { return id === 'blunt' ? clamp(S.saw / 34, 0, 1) : id === 'soak' ? S.soak * (S.inWater ? .9 : 1) : id === 'angle' ? S.held : id === 'side1' ? knife.cover(knife.work[0]) : id === 'side2' ? knife.cover(knife.work[1]) : id === 'fine' || id === 'strop' ? both(id) : S.parted ? 1 : clamp(S.depth / 5, 0, .99); }
function measure() {
  $('kg').textContent = Math.round(5 + 95 * knife.sharp()) + '%'; if (S.screen !== 'play') return; const st = STEPS[S.step], p = clamp(progress() / st.need, 0, 1), ok = p >= .995, soft = !S.guided && st.id !== 'soak';
  $('bar').hidden = !S.guided; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', ok ? 100 : Math.floor(p * 100));
  $('next').textContent = S.guided && !ok ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok);
  if (st.slide) { const w = knife.work[S.side], c = []; if (S.guided) for (let i = 0; i < BINS; i += 4) { const v = clamp((w[i] + w[i + 3]) / 2 / .9, 0, 1); c.push(`color-mix(in oklab, #0f3b31 ${Math.round(v * 100)}%, #cfe0d6) ${Math.round((i + 2) / BINS * 100)}%`); } $('depth').style.backgroundImage = c.length ? `linear-gradient(90deg,${c.join(',')})` : ''; }
}
function part3(u) { return u < .3 ? 'Heel' : u < .7 ? 'Middle' : 'Tip'; }
$('tilt').oninput = e => { setAng(+e.target.value, true); };
addEventListener('keydown', e => { if (S.screen !== 'play' || e.metaKey || e.ctrlKey || e.target.type === 'range' || !ANGLED.includes(at())) return; const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); setAng(S.ang + d); } });
function tiltUi() { const t = $('tilt'); if ($('tiltBox').hidden) return; if (document.activeElement !== t || Math.abs(+t.value - S.ang) >= .5) t.value = S.ang; const o = S.guided ? Math.round(S.ang) + '°' : ''; if ($('tiltOut').textContent !== o) $('tiltOut').textContent = o; t.setAttribute('aria-valuetext', Math.round(S.ang) + ' degrees'); }
$('depth').oninput = e => { S.u = e.target.value / 100; $('depthOut').textContent = part3(S.u); S.nudge = true; };
const probe = $('probe'), pv = V();
function label() { // in the guided lesson the angle rides along beside the spine
  const id = S.screen === 'play' ? at() : '', on = S.guided && ANGLED.includes(id) && !S.busy, soak = id === 'soak' && S.guided && S.inWater; probe.hidden = !(on || soak); if (probe.hidden) return;
  if (soak) { pv.copy(dish.position).add(V(0, 7, portrait() ? -3 : -4)); probe.textContent = S.soak >= 1 ? '10 min' : Math.floor(S.soak * 10) + ' min'; probe.className = S.soak >= 1 ? 'good' : ''; }
  else { const e = S.ang - RIGHT; pv.set(LEN * .3, 4.6, 0).applyMatrix4(K.matrixWorld); pv.y += 1.2; probe.textContent = Math.round(S.ang) + '°' + (Math.abs(e) <= 2.4 ? '' : e > 0 ? ' too steep' : ' too flat'); probe.className = Math.abs(e) <= 2.4 ? 'good' : act && Math.abs(e) > 4 ? 'off' : ''; }
  pv.project(camera); const w = stage.clientWidth, h = stage.clientHeight, x = clamp((pv.x + 1) / 2 * w, 60, w - 60), y = clamp((1 - pv.y) / 2 * h, 76, h - 90); probe.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
}
function show(s) { S.screen = s; body.dataset.screen = s; layout(); }
function props(id) { // what is on the slate for this step
  const eat = id === 'blunt' || id === 'test' || id === 'end'; round.visible = eat; tomato.group.visible = eat; juice.forEach(o => { o.visible = eat; }); strop.visible = id === 'strop'; const g = stone.group; g.rotation.set(0, 0, stone.fineUp ? Math.PI : 0); K.visible = true;
  if (id === 'end') { g.position.set(portrait() ? -22 : -22.9, portrait() ? -40 : FLOOR + 1.45, -3); g.rotation.y = .16; } else if (id === 'blunt') { g.position.copy(portrait() ? V(1, FLOOR + 1.45, -21) : V(23.4, FLOOR + 1.45, -13)); g.rotation.y = portrait() ? Math.PI / 2 : .2; } else if (eat || id === 'strop') g.position.copy(away); else if (!S.inWater) g.position.copy(drySpot());
  dish.visible = id === 'soak' || id === 'side1' || id === 'side2' || id === 'angle' || !portrait() && id !== 'end'; if (id === 'blunt' && portrait()) dish.visible = false; round.position.set(0, 0, 0); tomato.group.position.set(0, RT + TC, 0);
  for (const o of [g, dish, round, strop]) still(o, true); light();
}
function setStep(i) {
  S.step = i; S.told = false; const st = STEPS[i], id = st.id; $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join('');
  $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; $('depthBox').hidden = !st.slide; $('tiltBox').hidden = !ANGLED.includes(id); $('tilt').classList.toggle('marked', S.guided);
  if (id === 'angle') { S.ang = 3; S.u = .42; S.z = 2.5; S.side = 0; } if (id === 'side1') { S.u = .08; S.z = 5; S.side = 0; if (!S.guided) S.ang = 7 + Math.random() * 4; } if (id === 'side2') { S.u = .08; S.z = 5; S.side = 1; S.ang = S.guided ? 5 : 6 + Math.random() * 4; }
  if (id === 'fine' || id === 'strop') { S.u = id === 'fine' ? 0 : .02; S.z = id === 'fine' ? 7 : -8.6; S.side = 0; S.ang = S.guided ? 12 : 7 + Math.random() * 4; } if (id === 'test') { const j = S.mark; wholeTomato(); S.used = S.passes = 0; S.dir = 0; }
  if (st.slide) { $('depth').value = S.u * 100; $('depthOut').textContent = part3(S.u); }
  if (id === 'fine') { // the knife waits up high while the stone turns over beneath it
    sfx.whoosh(); const g = stone.group; still(g, false); light(); fly(1.5, 7.5, null, () => { stone.fineUp = true; props(id); }); let down = false;
    tween(1.5, v => { const t = clamp((v - .24) / .5, 0, 1); g.rotation.z = Math.PI * ease(t); g.position.y = 1.45 + Math.sin(t * Math.PI) * 3.2; if (t >= 1 && !down) { down = true; sfx.thunk(); } });
  } else if (id === 'test') fly(1, 6.5, () => props(id)); // the board comes in once the knife is clear of it
  else { props(id); fly(id === 'side2' ? 1 : .9, 4); }
  view(id); measure(); if (S.guided) say(st.first);
}
function leave() { const id = at(); S.mark[id] = progress(); if (id === 'soak') { S.mark.soak = S.soak; S.inWater = false; stone.group.position.copy(drySpot()); stone.group.rotation.y = 0; } if (id === 'test' && !S.parted) S.mark.uncut = true; }
$('next').onclick = () => { if (S.busy) return; if (S.guided || at() !== 'soak' || true) { endAct(true); if (S.busy) { tweens.length = 0; S.busy = false; flight = null; } leave(); S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1); } };
let used = false;
function reset() { tweens.length = 0; act = null; knife.reset(); knife.sync(); stone.clear(); stone.fineUp = false; stone.wet.value = 0; newHide(); Object.assign(S, { busy: false, mark: {}, ang: 4, u: 0, z: 3, side: 0, soak: 0, inWater: false, held: 0, dist: 0, good: 0, steep: 0, flat: 0, cuts: 0, passes: 0, used: 0, step: 0, out: false }); flight = null; wholeTomato(); props('blunt'); }
function begin(guided) { sfx.wake(); grind.wake(); if (used) reset(); used = true; S.guided = guided; S.screen = 'start'; place(); K.position.copy(goal.pos); K.quaternion.copy(goal.q); S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Listen to the stone.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { cam.tAz = cam.tAz > .9 ? -.8 : cam.tAz + .8; if (Math.abs(cam.tAz) < .1) cam.tAz = 0; };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); grind.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Edge master', 'You could shave with it. Please do not.'], [75, 'Steady hand', 'Tomatoes fear you. Onions will too.'], [55, 'Home cook sharp', 'Better than most kitchen drawers.'], [35, 'Butter knife plus', 'It cuts, if you ask it nicely.'], [0, 'Still a spoon', 'The tomato is not worried.']];
let result;
function verdict() {
  const m = S.mark, soft = v => clamp(((v || 0) - .12) / .76, 0, 1), steady = S.dist > 40 ? S.good / S.dist : 0, sharp = knife.sharp(), enough = clamp((soft(m.side1) + soft(m.side2)) / 2, 0, 1); S.time = (performance.now() - S.t0) / 1000;
  const cutq = S.parted ? 1 - ss(20, 75, S.used) : 0, parts = { soak: Math.round(10 * clamp(m.soak || 0, 0, 1)), angle: Math.round(30 * ss(.25, .92, steady) * Math.min(1, enough * 1.6)), burr: Math.round(25 * enough), polish: Math.max(0, Math.round(8 * soft(m.fine) + 7 * soft(m.strop)) - S.cuts * 2), cut: Math.round(20 * cutq) };
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]), pct = v => Math.round(clamp(v || 0, 0, 1) * 100), strokes = Math.max(1, Math.ceil(S.used / 13)); result = { total, parts, rank: rank[1], steady: pct(steady), strokes, sharp };
  show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; probe.hidden = true; grind.quiet(); props('end'); view('end'); fly(.8, 5); $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const lean = S.steep > S.flat * 1.3 ? 'You tend to go too steep.' : S.flat > S.steep * 1.3 ? 'You tend to go too flat.' : 'It wanders both ways.';
  const rows = [
    ['soak', 'Stone soaked', 10, m.soak >= .95 ? 'Soaked until the bubbles stopped.' : m.soak > .05 ? 'Taken out before the bubbles stopped, so it cut slower.' : 'Used dry. It cuts slower and clogs.'],
    ['angle', 'Steady angle', 30, S.dist < 40 ? 'Not enough strokes to judge.' : `At 15 degrees for ${pct(steady)}% of your strokes.${steady < .85 ? ' ' + lean : ''}`],
    ['burr', 'Heel to tip', 25, `${pct(m.side1)}% of the first side and ${pct(m.side2)}% of the other.`],
    ['polish', 'Polish and strop', 15, `${pct(m.fine)}% polished, ${pct(m.strop)}% stropped${S.cuts ? `, and ${S.cuts} ${S.cuts > 1 ? 'cuts' : 'cut'} in the leather` : ''}.`],
    ['cut', 'The tomato', 20, S.parted ? `Through in ${strokes} ${strokes > 1 ? 'strokes' : 'stroke'}.` : 'You did not get through it.']];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { soak: 'Next time, leave the stone in until the bubbles stop.', angle: 'Next time, check the gap under the spine every few strokes. It sinks as your hand tires.', burr: 'Next time, stay on each part until the bright line shows, right out to the tip.', polish: S.cuts ? 'Next time, on leather, only pull the knife spine first.' : 'Next time, do not rush the polish and the strop. They take the burr off.', cut: 'Next time, give both sides more strokes before you test it.' };
  $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and do the real ones in your drawer.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); tween(.9, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 sharpening a kitchen knife in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'knife', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap() { K.updateMatrixWorld(true); camera.position.set(1, 66, 60); camera.lookAt(1, .6, 3.4); const c = photo(camera, 960, 640); aim(); return c; }
async function makeCard() { place(); K.position.copy(goal.pos); K.quaternion.copy(goal.q); const c = await drawCard({ title: ['I sharpened a', 'kitchen knife'], after: snap(), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Sharpen a knife in 3D', lines: [`${result.steady}% of strokes at 15°`, S.parted ? `Tomato cut in ${result.strokes} ${result.strokes > 1 ? 'strokes' : 'stroke'}` : 'The tomato survived', 'Can you beat me?'] }); end.card(c, result.total); }

// ---------- loop ----------
let last = performance.now(), was = '';
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; let moving = !!act && act.type !== 'idle' || tweens.length > 0 || S.busy;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) { tweens.splice(i, 1); w.done?.(); } } }
  if (trail.length) moving = true; follow(dt); if (act?.dirty && now - (S.m || 0) > 60) { S.m = now; knife.sync(); measure(); }
  const id = S.screen === 'play' ? at() : '';
  if (id === 'soak') { if (S.inWater && S.soak < 1) { S.soak = Math.min(1, S.soak + dt / 6.5); if (now - (S.m || 0) > 120) { S.m = now; measure(); } if (S.soak >= 1) { sfx.ding(); if (S.guided) say('No more bubbles. Lift it out and put it on the cloth.'); measure(); } } if (act?.type === 'carry') { const g = stone.group, to = act.now.clone().add(act.off), over = Math.hypot(to.x - dish.position.x, to.z - dish.position.z) < 18; g.position.lerp(V(clamp(to.x, -36, 18), over ? 9 : 5, clamp(to.z, -32, 10)), 1 - Math.exp(-dt * 16)); } stone.wet.value = Math.max(stone.wet.value, S.inWater ? 1 : 0); }
  if (id && id !== 'soak' && stone.wet.value > 0 && S.soak < 1) stone.wet.value = lerp(stone.wet.value, S.soak, Math.min(1, dt)); if (dish.visible && bubble(S.inWater ? 1 - ss(.55, 1, S.soak) : 0, dt)) moving = true;
  if (id === 'angle') { const ok = !S.busy && Math.abs(S.ang - RIGHT) < 1.6; if (ok && S.held < 1) moving = true; if (ok && S.held < 1) { S.held = Math.min(1, S.held + dt / 1.6); measure(); if (S.held >= 1) { sfx.ding(); navigator.vibrate?.(15); if (S.guided) say('That is 15 degrees. Look at the gap, and remember it.'); } } }
  if (id === 'blunt' || id === 'test') { const d = act?.type === 'saw' || S.depth && !S.parted ? S.press * (id === 'blunt' ? 1.0 : .8) : S.parted ? tomato.dent.value : 0; if (Math.abs(d - tomato.dent.value) > .002) { tomato.dent.value = lerp(tomato.dent.value, d, 1 - Math.exp(-dt * 9)); moving = true; } const q = S.parted ? 0 : tomato.dent.value; tomato.stalk.position.y = 2.08 - tomato.dent.value * .8; tomato.group.scale.set(1 + q * .055, 1 - q * .075, 1 + q * .055); tomato.group.position.y = RT + TC * (1 - q * .075); }
  const k = 1 - Math.exp(-dt * 5); for (const [a, b] of [['az', 'tAz'], ['el', 'tEl'], ['zoom', 'tz'], ['hw', 'thw'], ['hv', 'thv']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0006) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .01) { cam.at.lerp(cam.to, k); moving = true; } aim();
  place(); const rubbing = act?.type === 'rub' || act?.type === 'tilt' || act?.type === 'saw';
  if (act?.type === 'rub' && act.run && S.ang > RIGHT + 4) { const j = Math.min(1, (S.ang - RIGHT - 4) / 6) * .05; goal.pos.y += Math.random() * j; goal.pos.x += (Math.random() - .5) * j; } // too steep: it chatters
  if (flight) { soar(); moving = true; } else if (K.position.distanceTo(goal.pos) > .004 || K.quaternion.angleTo(goal.q) > .002) { const g = 1 - Math.exp(-dt * (rubbing ? 40 : goal.k)); K.position.lerp(goal.pos, g); K.quaternion.slerp(goal.q, g); moving = true; }
  uTool.value.set(0, 60, 0); label(); if (S.screen === 'play') tiltUi(); if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); if (!S.blind) draw(camera, moving, dt);
}
reset(); scene.traverse(o => { if (o.isMesh && !o.material.userData.lit && o.material.isMeshPhysicalMaterial) lit(o.material); });
layout(); view('start'); Object.assign(cam, { az: cam.tAz, el: cam.tEl, hw: cam.thw, hv: cam.thv }); cam.at.copy(cam.to); place(); K.position.copy(goal.pos); K.quaternion.copy(goal.q); await light(true); $('load').hidden = true; measure(); requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, K, STEPS, strop, round, goal, cam, tweens, knife, stone, tomato, dish, setStep, leave, verdict, view, camera, scene, progress, measure, begin, part, light, THREE, get act() { return act; } };
