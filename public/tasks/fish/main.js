// Gut a whole fish: the seven steps, hands-on input, score and share card. The set is in shared/stage.js, the fish in fish.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, TOP, canvas, stage, renderer, scene, mesh, phys, lit, bake, uMix, uTool, bowl, tools, spare, size, draw, photo } from '../../shared/stage.js';
import { Fish, X0, X1, belly, flesh } from './fish.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const STEPS = [
  { id: 'scale1', title: 'Scrape off the scales', tool: 'scaler', roll: 0, el: 1.2, need: .8, next: 'Turn it over',
    how: 'Work from the tail towards the head, against the way the scales lie. That lifts them. Going the other way just slides over.',
    first: 'Drag from the tail to the head. Use short strokes and cover the whole side.', solo: 'Take the scales off this side.' },
  { id: 'scale2', title: 'Now the other side', tool: 'scaler', roll: Math.PI, el: 1.2, need: .8,
    how: 'Same again, tail to head. Take care near the fins and the belly, where scales like to hide.', first: 'Tail to head again, until this side is smooth too.', solo: 'Take the scales off the other side too.' },
  { id: 'slit', title: 'Slit the belly', tool: 'knife', roll: -.95, tall: -1.25, el: 1.0, need: .95, depth: 5,
    how: 'Start at the vent, the small opening just in front of the fin near the tail, and cut forward to the gills. Keep it shallow. The wall is about 4 mm thick, and the guts sit right behind it.',
    first: 'Start at the small pink vent and drag along the belly to the head.', solo: 'Open the belly from the vent to the gills. Set your own depth.' },
  { id: 'guts', title: 'Pull out the guts', tool: 'hand', roll: -.62, tall: -1.3, el: .98, need: 1,
    how: 'Take hold and pull slowly, all in one go. Pull too fast and they tear, and bits stay behind.', first: 'Hold the guts and drag them slowly out to the steel bowl.', solo: 'Get everything out and into the bowl.' },
  { id: 'gills', title: 'Take out the gills', tool: 'scissors', roll: -.05, el: 1.2, need: 1,
    how: 'Gills go bitter and spoil first. Snip them free at both ends, then pull them out.', first: 'Tap each white ring to snip. Then drag the gills to the bowl.', solo: 'Cut the gills free and take them out.' },
  { id: 'blood', title: 'Scrape the bloodline', tool: 'spoon', roll: -.62, tall: -1.3, el: .98, need: .85,
    how: 'The dark red strip along the backbone is what makes fish taste fishy. Scrape it out with a spoon.', first: 'Rub back and forth along the dark red strip until it is gone.', solo: 'Clean out what makes it taste fishy.' },
  { id: 'wipe', title: 'Wipe it clean', tool: 'cloth', roll: 0, el: 1.15, need: .95, next: 'Get my verdict',
    how: 'Wipe the loose scales and blood off the fish and the board with a damp paper towel. A dry, clean fish keeps longer and fries better.', first: 'Drag the towel over every loose scale and red spot.', solo: 'Leave the fish and the board clean.' },
];
const rollOf = st => portrait() ? st.tall ?? st.roll : st.roll; // on a tall screen the board is seen from its end, so the belly has to face up more
const at = () => STEPS[S.step].id;

const camera = new THREE.PerspectiveCamera(20, 1, 8, 500), goal = { pos: V(16, .6, 12), q: new THREE.Quaternion(), k: 7 };

// ---------- loose bits: scales that fly off, and drops ----------
const drops = [], loose = [], MAX = 200, disc = new THREE.CircleGeometry(1, 18); { const p = disc.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .22 * (1 - p.getX(i) ** 2 - p.getY(i) ** 2)); disc.rotateX(-Math.PI / 2); disc.computeVertexNormals(); }
const bits = new THREE.InstancedMesh(disc, phys({ color: '#6c7573', metalness: .5, roughness: .34, iridescence: .9, iridescenceIOR: 1.5, transparent: true, opacity: .5, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: .1 }), MAX); bits.castShadow = bits.receiveShadow = true; bits.frustumCulled = false; scene.add(bits); lit(bits.material);
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0); let nextBit = 0;
const setBit = b => { const s = b.s ||= .26 + Math.random() * .13; M4.compose(b.p, Q4.setFromEuler(b.r), V(s, s, s * .88)); bits.setMatrixAt(b.i, M4); bits.instanceMatrix.needsUpdate = true; };
function fling(p, n) {
  for (let i = 0; i < n; i++) {
    const b = { i: nextBit, p: p.clone(), v: V((Math.random() - .5) * 26 - 4, 12 + Math.random() * 14, (Math.random() - .5) * 30), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), live: true, rest: false };
    nextBit = (nextBit + 1) % MAX; const k = loose.findIndex(o => o.i === b.i); if (k >= 0) loose.splice(k, 1); loose.push(b);
  }
}
function fly(dt) {
  let moving = false;
  for (const b of loose) if (b.live && !b.rest) { moving = true; b.v.y -= 60 * dt; b.p.addScaledVector(b.v, dt); b.r.x += dt * 9; b.r.z += dt * 7; const on = Math.abs(b.p.x) < 25 && Math.abs(b.p.z) < 14.2, y = on ? .05 : TOP - 2.84; if (b.p.y < y && b.v.y < 0) { b.p.y = y; b.rest = true; b.r.set((Math.random() - .5) * .3, b.r.y, (Math.random() - .5) * .3); if (!on || Math.random() < .5) { b.live = false; bits.setMatrixAt(b.i, ZERO); bits.instanceMatrix.needsUpdate = true; continue; } } setBit(b); }
  return moving;
}
const dropMat = lit(phys({ color: '#3a0405', roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }), null), blob = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2); { const p = blob.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .07 * Math.sin(a * 2 + 1) + .04 * Math.sin(a * 3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } blob.computeVertexNormals(); }
function drip(x, z, s) { const o = mesh(blob, dropMat); o.castShadow = false; o.scale.set(s, .05 + s * .05, s * .82); o.rotation.y = x * 3; o.position.set(x, .01, z); drops.push({ p: o.position, o, live: true }); for (let i = 0; i < 3; i++) { const q = mesh(blob, dropMat, o), a = x + i * 2.1, d = 1.35 + .3 * i; q.castShadow = false; q.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); q.scale.set(.16, .5, .16); } }

// ---------- state ----------
const S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, roll: 0, hop: 0, t0: 0, time: 0, nick: false, torn: false, before: null, mark: {}, snips: [false, false] };
let fish, act = null;
const cam = { az: 0, el: 1.1, zoom: 1, tAz: 0, tEl: 1.1, tz: 1, at: V(0, 0, 0), to: V(0, 0, 0) };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02; let wasPortrait = null;
function layout() {
  if (!size(camera)) return; const p = portrait(); if (p !== wasPortrait) { const base = p ? -Math.PI / 2 : 0; cam.tAz += base - (wasPortrait ? -Math.PI / 2 : 0); if (wasPortrait === null) cam.az = cam.tAz; const first = wasPortrait === null; wasPortrait = p; bowl.position.set(p ? 35 : 13, TOP - 2.88, p ? 2 : -24.5); if (fish) { restTool(); if (!first) S.screen === 'play' && !S.busy && STEPS[S.step].tall ? pose(rollOf(STEPS[S.step]), .5) : light(S.roll, fish.gap); } }
}
new ResizeObserver(layout).observe(stage);
function aim() {
  const s = Math.abs(Math.sin(cam.az)), c = Math.abs(Math.cos(cam.az)), hw = 25 * c + 14.5 * s, hv = (25 * s + 14.5 * c) * Math.sin(cam.el) + 5 * Math.cos(cam.el), f = Math.tan(camera.fov * Math.PI / 360), d = (Math.max(hw / (f * camera.aspect), hv / f) * 1.07 + 9) * cam.zoom;
  const ox = cam.at.x - Math.sin(cam.az) * 2.2, oz = cam.at.z - Math.cos(cam.az) * 2.2; // look a little past the board, so the bowl shows
  camera.position.set(ox + Math.sin(cam.az) * Math.cos(cam.el) * d, Math.sin(cam.el) * d + 2, oz + Math.cos(cam.az) * Math.cos(cam.el) * d); camera.lookAt(ox, 2, oz);
}
const view = (el, az = 0, zoom = 1) => { cam.tEl = el; cam.tAz = (portrait() ? -Math.PI / 2 : 0) + az; cam.tz = zoom; };
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
function place() { if (fish.roll !== S.roll || S.shaped) { fish.roll = S.roll; fish.shape(); S.shaped = false; } fish.group.position.y = fish.lift + S.hop; fish.group.updateMatrixWorld(true); }
const light = (roll, gap, now) => bake(fish.foresee(roll, gap), now); // soft shadows for the coming pose, faded in as the fish gets there
function pose(roll, sec = .9, gap = fish.gap) { const r = S.roll, big = Math.abs(roll - r) > 1.5; S.busy = true; if (big) sfx.whoosh(); const g0 = fish.gap; light(roll, gap); tween(sec, t => { S.roll = lerp(r, roll, ease(t)); if (gap !== g0) { fish.gap = lerp(g0, gap, ease(t)); S.shaped = true; } S.hop = big ? Math.sin(t * Math.PI) * 5 : 0; }, () => { S.hop = 0; S.busy = false; if (big) sfx.thunk(); }); }

// ---------- tools ----------
const tool = () => tools[STEPS[S.step].tool];
const LEAN = { scaler: [.5, .2], knife: [.95, .62], scissors: [.75, .22], spoon: [.6, .42], cloth: [0, 0], hand: [0, 0] };
const REACH = { scaler: [3.2, 14.7], spoon: [3.2, 14.4], scissors: [5, 17], knife: [5, 34], cloth: [0, 3] }, // where each handle starts and ends
  away = V(), side = V(), from = V(), clear = new THREE.Raycaster(); spare.position.set(-12, TOP - 2.88 + .52, -18.6); // the spare knife waits on the counter, out of the way of every handle
const aimed = (q, tilt, swing = 0) => q.setFromEuler(new THREE.Euler(0, cam.az - LEAN[STEPS[S.step].tool][0] - swing, tilt, 'YXZ'));
const WAYS = []; for (const swing of [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2]) for (let up = 0; up < 1.1; up += .16) WAYS.push({ swing, up }); let swung = 0;
function lean(p, idle) { // swing the handle round, or tip it up, just enough to stay clear of the fish
  const t = STEPS[S.step].tool, tilt = LEAN[t][1], [b, a1] = REACH[t] || [], wide = t === 'scissors' ? 2.8 : 1.3, off = t === 'knife' && idle, a0 = off ? .8 : b; if (!a0) return aimed(goal.q, tilt); // the blade may enter the fish only where it cuts
  const cost = w => Math.abs(w.swing) + w.up * 2 + Math.abs(w.swing - swung) * .35; WAYS.sort((a, b) => cost(a) - cost(b));
  for (const w of WAYS) { if (tilt + w.up > 1.5) continue; aimed(goal.q, tilt + w.up, w.swing); away.set(1, 0, 0).applyQuaternion(goal.q); let free = true; for (const [y, z] of [[0, -wide], [0, 0], [0, wide], [1.5, -wide], [1.5, wide]]) { side.set(a0, y - (off ? 2.6 : .35), z).applyQuaternion(goal.q); clear.set(from.copy(p).add(side), away); if (clear.intersectObjects([fish.body, fish.lining], false)[0]?.distance < a1 - a0) { free = false; break; } } if (free) { swung = w.swing; return; } }
  aimed(goal.q, 1.5);
}
const overBowl = p => { aimed(goal.q, 0); away.set(1, 0, 0).applyQuaternion(goal.q); const x = bowl.position.x - p.x, z = bowl.position.z - p.z, [, end] = REACH[STEPS[S.step].tool] || [0, 3], k = clamp(x * away.x + z * away.z, 0, end); return Math.hypot(x - away.x * k, z - away.z * k) < (at() === 'wipe' ? 13.6 : 11); };
function hold(p, lift = 0, idle = false) { // the handle always points to the player's right hand
  goal.pos.copy(p); goal.pos.y += lift; lean(goal.pos, idle); goal.k = 24; if (!goal.follow) { goal.follow = performance.now(); canvas.classList.toggle('holding', STEPS[S.step].tool !== 'hand'); }
}
function restTool() { goal.follow = 0; canvas.classList.remove('holding'); const p = portrait(), t = STEPS[S.step].tool; goal.pos.set(p ? -6 : 7, t === 'knife' ? 2.4 : .04, 11.6); goal.q.setFromEuler(new THREE.Euler(0, -.05, 0)); if (t === 'knife') { goal.pos.set(p ? -10 : -8, .55, 11.2); goal.q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); } goal.k = 7; }

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0), tmp = V();
function aimRay(e) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); camera.updateMatrixWorld(); ray.setFromCamera(ptr, camera); }
const onPlane = y => { plane.constant = -y; return ray.ray.intersectPlane(plane, V()); };
const hits = list => ray.intersectObjects(list, true)[0];
const onFish = () => ray.intersectObjects([fish.body, fish.lining], false)[0];
const nearBoard = p => p && Math.abs(p.x) < 26 && Math.abs(p.z) < 14.5;
const fingers = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => {
  if (!fish) return; sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return; aimRay(e); const id = at(), t = STEPS[S.step].tool;
  if (id === 'guts') { const h = hits([fish.gutsAll, fish.lining]), left = fish.parts.filter(p => p.state === 'in'); if (h && left.length) { const g = onPlane(4); act = { type: 'pull', from: g, now: g.clone(), last: g.clone(), t: performance.now(), speed: 0, parts: left }; left.forEach(p => { p.state = 'held'; }); sfx.squish?.(); } return; }
  if (id === 'gills') return gillDown();
  const h = onFish(), b = onPlane(0);
  if (h || nearBoard(b)) { act = { type: t, last: null }; work(e); } else if (nearBoard(b)) act = { type: t, last: null }; // a stroke may start beside the fish
});
canvas.addEventListener('pointermove', e => {
  if (!fish) return; const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') {
    const n = fingers.size; cam.tAz -= (e.clientX - f.x) * .006 / n; cam.tEl = clamp(cam.tEl + (e.clientY - f.y) * .005 / n, .35, 1.45); f.x = e.clientX; f.y = e.clientY;
    if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .35, 1.3); pinch = d; } return;
  }
  if (act?.type === 'pull' || act?.type === 'gill') { aimRay(e); const g = onPlane(4), n = performance.now(), dt = Math.max(4, n - act.t); if (g) { act.speed = lerp(act.speed, g.distanceTo(act.last) / dt * 1000, .35); act.now.copy(g); act.last.copy(g); act.t = n; if (act.type === 'pull') tug(); else if (act.now.distanceTo(act.from) > 3 && !S.snips.every(Boolean)) { say('Still attached. Snip both ends first.', true); act = { type: 'idle' }; } } return; }
  if (act && act.type !== 'idle') for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) trail.push({ clientX: ev.clientX, clientY: ev.clientY });
  else if (!act && S.screen === 'play' && e.pointerType === 'mouse' && at() !== 'guts') over = { clientX: e.clientX, clientY: e.clientY };
});
// Moves are collected and handled once per drawn frame. A fast mouse sends hundreds a second, far more than can be shown.
let trail = [], over = null;
function follow() {
  if (trail.length && act) { const n = Math.min(10, trail.length), t = trail; trail = []; for (let i = 1; i <= n && act; i++) work(t[Math.round(i * t.length / n) - 1]); }
  if (over && !act && S.screen === 'play' && !S.busy) { aimRay(over); const h = onFish(); let p = h ? h.point : onPlane(.2); if (p && !h && at() === 'slit') p = onPlane(1.4); if (p && !h && overBowl(p)) p = onPlane(5.6); if (p) hold(p.addScaledVector(ray.ray.direction, at() === 'slit' ? -.5 : -1.1), 0, !h); } over = null;
}
function work(e) {
  aimRay(e); const id = at(), h = onFish(), b = onPlane(0), w = h ? h.point : id === 'wipe' && nearBoard(b) ? b : null; if (!w) { act.last = null; if (b) hold(b, 0, true); return; }
  const c = h && fish.true(h); if (!act.last || id !== 'wipe' && !act.lc) { act.last = w; act.lc = c; hold(w); if (id !== 'slit' || !c) return; } if (id !== 'wipe' && !c) return;
  const d = act.last.distanceTo(w); if (d < .3 && id !== 'slit') return; if (d > 60) { act.last = w; act.lc = c; return; } const n = Math.max(1, Math.ceil(d / .55)), la = act.lc || w, lb = c || w, dir = lb.x - la.x; hold(w);
  for (let i = 1; i <= n; i++) {
    const p = tmp.lerpVectors(la, lb, i / n);
    if (id === 'scale1' || id === 'scale2') { const good = dir < -.2 * d; const off = fish.scrape(p, good); act.good = (act.good || 0) + (good ? d / n : 0); act.bad = (act.bad || 0) + (good ? 0 : d / n); if (off) { act.off = (act.off || 0) + off; if (act.off > 60) { fling(w.clone().add(V(0, .6, 0)), Math.min(3, Math.ceil(act.off / 90))); act.off = 0; } } }
    else if (id === 'slit') { const depth = +$('depth').value, r = fish.slit(p, depth); if (r?.hit) { act.cut = true; if (depth >= 9 && !S.nick && r.x > -7.5 && r.x < -1) { S.nick = true; tween(.6, t => { fish.uni.uBile.value = t; }); sfx.ouch(); navigator.vibrate?.(35); say('Too deep. You nicked the gallbladder, and its bile makes the meat bitter.', true); } } }
    else if (id === 'blood') { const q = lb.z < 2.6 && h.object === fish.lining ? fish.rub(p, .30 * d / n) : 0; act.got = (act.got || 0) + q; }
    else if (id === 'wipe') wipe(tmp.lerpVectors(act.last, w, i / n));
  }
  act.last = w; act.lc = c; act.dirty = true; sfx.slice(clamp(d * .9, .15, 1), true);
  if (act.bad > 9 && !(act.good > act.bad) && S.guided && !act.told) { act.told = true; say('You are sliding over them. Go the other way, from tail to head.', true); }
}
function wipe(p) { for (const b of loose) if (b.live && b.p.distanceTo(p) < 3.6) { b.live = false; bits.setMatrixAt(b.i, ZERO); bits.instanceMatrix.needsUpdate = true; } for (const o of drops) if (o.live && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 3.4) { o.live = false; const s = o.o.scale.clone(); tween(.25, t => o.o.scale.copy(s).multiplyScalar(1 - t * .999), () => { o.o.visible = false; }); } }
const outOf = (from, now) => now.clone().sub(from);
function tug() {
  const off = outOf(act.from, act.now).length();
  if (act.speed > 62 && off > 2.5 && act.parts.length > 1 && !act.torn) { act.torn = S.torn = true; for (const p of act.parts.filter(p => p.rate < 10)) p.state = 'back'; act.parts = act.parts.filter(p => p.rate >= 10); sfx.ouch(); navigator.vibrate?.(30); say(S.guided ? 'That tore. Go slower for the rest.' : 'That tore.', true); }
}
function toBowl(o, parent, done) { // from wherever it is, over the rim and down
  scene.attach(o); const a = o.position.clone(), q = o.quaternion.clone(), box = new THREE.Box3().setFromObject(o), c = box.getCenter(V()), k = .82, off = c.clone().sub(a), b = bowl.position.clone().add(V((Math.random() - .5) * 2.6, 1.5 + toBowl.n++ * .4, (Math.random() - .5) * 2.6)); fish.uni.uIn.value = 0;
  tween(.6, t => { const e = ease(t), s = lerp(1, k, e); o.scale.setScalar(s); o.position.lerpVectors(c, b, e); o.position.y += Math.sin(t * Math.PI) * 7; o.position.addScaledVector(off, -s); o.quaternion.copy(q); }, () => { bowl.attach(o); sfx.plop(); done?.(); }); // stays with the bowl if the screen turns
}
toBowl.n = 0;
function gillDown() {
  const i = fish.gillEnds.findIndex((p, k) => !S.snips[k] && ray.ray.distanceToPoint(fish.gillAll.localToWorld(p.clone())) < 1.5);
  if (i >= 0) { S.busy = true; const w = fish.gillAll.localToWorld(fish.gillEnds[i].clone()); hold(w); const [a, b] = [1, -1].map(s => tools.scissors.getObjectByName('arm' + s)); act = null; tween(.55, t => { const o = t < .5 ? .32 : .32 * (1 - ss(.55, .8, t)); a.rotation.y = o; b.rotation.y = -o; }, () => { S.snips[i] = true; S.busy = false; rings[i].visible = false; sfx.thunk(); measure(); restTool(); if (S.guided) say(S.snips.every(Boolean) ? 'Free. Now drag the gills to the bowl.' : 'One end free. Snip the other.'); }); return; }
  if (!fish.gillOut && hits([fish.gill])) { const g = onPlane(4); act = { type: 'gill', from: g, now: g.clone(), last: g.clone(), t: performance.now(), speed: 0 }; }
}
function endAct(cancel) {
  follow();
  const a = act; act = null; if (!a) return; sfx.quiet();
  if (a.type === 'pull') { const far = outOf(a.from, a.now).length() > 7 && !cancel; for (const p of a.parts) p.state = far ? 'out' : 'back'; if (far) { a.parts.forEach(p => { p.g.position.copy(p.off); toBowl(p.g); }); S.busy = true; tween(.7, () => {}, () => { S.busy = false; measure(); const left = fish.parts.some(p => p.state !== 'out'); if (S.guided) say(left ? 'Some stayed behind. Take hold again and pull slowly.' : 'That is everything out.'); }); } }
  if (a.type === 'gill') { if (outOf(a.from, a.now).length() > 6 && !cancel) { fish.gillOut = true; toBowl(fish.gill); if (S.guided) say('Gone. That fish will keep much longer now.'); } else tween(.25, t => fish.gill.position.multiplyScalar(1 - t)); }
  if (a.dirty) { fish.sync(); if (a.cut) S.shaped = true; }
  measure(); if (!S.guided || !a.dirty) return; const p = progress(), need = STEPS[S.step].need;
  if (at() === 'slit' && p < need) { if (+$('depth').value < 4) say('That only scratched the skin. Set the depth to about 5 mm.'); else if (p > .2) say('Good. Carry the cut on until it reaches the gills.'); return; }
  if (p >= need && !S.told) { S.told = true; sfx.ding(); say({ scale1: 'This side is smooth. Turn it over when you are ready.', scale2: 'Both sides done. That was the messy part.', slit: S.nick ? 'Open. Shallower next time.' : 'Clean cut, and nothing burst.', blood: 'Clean down to the bone.', wipe: 'Spotless. Ready for the pan.' }[at()] || ''); }
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else { endAct(e.type !== 'pointerup'); if (e.pointerType !== 'mouse') restTool(); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerleave', () => { over = null; if (!act && fish && S.screen === 'play' && !S.busy) restTool(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .45, 1.3); }, { passive: false });

// ---------- marks on the fish ----------
let guides = null, rings = []; const chalk = new THREE.MeshBasicMaterial({ color: '#f4efe6' });
function marks() {
  guides?.removeFromParent(); guides = new THREE.Group(); fish.group.add(guides); rings = [];
  if (S.screen !== 'play') return;
  if (at() === 'gills') { fish.gillAll.add(guides); fish.gillEnds.forEach((p, i) => { const r = mesh(new THREE.TorusGeometry(.85, .07, 12, 48), chalk, guides); r.castShadow = r.receiveShadow = false; r.position.copy(p); r.position.y += .9; r.rotation.x = Math.PI / 2; r.visible = S.guided && !S.snips[i]; rings.push(r); }); }
}

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const cleanPart = () => { const all = [...loose.filter(b => b.dirt), ...drops]; return all.length ? all.filter(b => !b.live).length / all.length : 0; };
function progress(id = at()) { return id === 'scale1' ? fish.scaled(1) : id === 'scale2' ? fish.scaled(-1) : id === 'slit' ? fish.slitDone() : id === 'guts' ? fish.parts.filter(p => p.state === 'out').length / fish.parts.length : id === 'gills' ? (S.snips.filter(Boolean).length + (fish.gillOut ? 1 : 0)) / 3 : id === 'blood' ? fish.rubbed() : cleanPart(); }
const weight = () => 1200 - 28 * (fish.scaled(1) + fish.scaled(-1)) / 2 - 130 * progress('guts') - (fish.gillOut ? 32 : 0) - 8 * fish.rubbed();
function measure() {
  $('kg').textContent = (weight() / 1000).toFixed(2) + ' kg'; if (S.screen !== 'play') return; const st = STEPS[S.step], raw = progress(), p = clamp(raw / st.need, 0, 1), ok = p >= 1;
  $('bar').hidden = !S.guided; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.floor(p * 100));
  $('next').textContent = S.guided && !ok && !st.next ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok);
}
function show(s) { S.screen = s; body.dataset.screen = s; layout(); }
function setStep(i) {
  S.step = i; S.told = false; const st = STEPS[i]; for (const k in tools) tools[k].visible = k === st.tool;
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join('');
  $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; $('depthBox').hidden = !st.depth; if (st.depth) { $('depth').value = S.guided ? st.depth : 9; $('depthOut').textContent = $('depth').value + ' mm'; }
  document.querySelector('.ctl').classList.toggle('cutting', !st.depth);
  spare.visible = st.id !== 'slit'; if (st.id !== 'scale1' || S.roll) pose(rollOf(st), .9, { guts: 1, gills: .3, blood: 1, wipe: .18 }[st.id] ?? .16); view(portrait() ? Math.max(st.el, 1.1) : st.el, 0, { slit: .84, guts: portrait() ? 1.08 : .9, blood: .74, gills: .8 }[st.id] || 1); cam.to.set(st.id === 'gills' ? -5 : st.id === 'blood' ? -2.5 : 0, 0, st.id === 'guts' && !portrait() ? -2 : 0); if (portrait()) cam.to.x *= .8; restTool(); tools[st.tool].position.copy(goal.pos); tools[st.tool].quaternion.copy(goal.q);
  if (st.id === 'slit') fish.gutsAll.visible = true;
  if (st.id === 'guts') { fish.gutsAll.visible = true; for (const [x, z, s] of [[-6, 9.6, .8], [-1.5, 11.2, .5], [4.5, 9.9, .62], [1.8, 12, .36]]) drip(x, z, s); }
  if (st.id === 'gills') { fish.showGills(true); tween(.8, t => fish.lift_(ease(t))); }
  if (st.id === 'blood') tween(.7, t => fish.lift_(1 - ease(t)), () => fish.showGills(false));
  if (st.id === 'wipe') { while (loose.filter(b => b.live).length < 9) { const x = -20 + Math.random() * 40, z = (Math.random() < .5 ? -1 : 1) * (9 + Math.random() * 3.5), b = { i: nextBit, p: V(x, .05, z), v: V(0, 0, 0), r: new THREE.Euler(0, Math.random() * 6, 0), live: true, rest: true }; nextBit = (nextBit + 1) % MAX; const k = loose.findIndex(o => o.i === b.i); if (k >= 0) loose.splice(k, 1); loose.push(b); setBit(b); } for (const b of loose) b.dirt = b.live; for (const [x, z, s] of [[-11, 9.4, .6], [9, 10.4, .45]]) drip(x, z, s); }
  marks(); measure(); if (S.guided) say(st.first);
}
function leave() { // write down the result, then tidy up anything skipped so the next step can happen
  const id = at(); S.mark[id] = progress();
  if (id === 'slit') { fish.slitAll(); fish.gap = .16; S.shaped = true; fish.gutsAll.visible = true; }
  if (id === 'guts') fish.parts.forEach(p => { if (p.state !== 'out') { p.state = 'out'; toBowl(p.g); } });
  if (id === 'gills' && !fish.gillOut) { fish.gillOut = true; toBowl(fish.gill); }
}
$('next').onclick = () => { if (S.busy) return; endAct(true); leave(); S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1); };
let used = false;
function reset() {
  const old = fish; if (old) { [...old.parts.map(p => p.g), old.gill].forEach(o => o.removeFromParent()); scene.remove(old.group); old.dispose(); }
  tweens.length = 0; act = null; loose.length = 0; for (let i = 0; i < MAX; i++) bits.setMatrixAt(i, ZERO); bits.instanceMatrix.needsUpdate = true; drops.forEach(d => { d.o.removeFromParent(); }); drops.length = 0; toBowl.n = 0;
  Object.assign(S, { busy: false, roll: 0, hop: 0, nick: false, torn: false, mark: {}, snips: [false, false], step: 0 }); fish = new Fish(); fish.gap = .16; spare.visible = true; scene.add(fish.group); S.shaped = true; place(); light(0, .16, old ? 0 : 1); for (const k in tools) tools[k].visible = k === 'scaler'; restTool();
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; cam.to.set(0, 0, 0); S.guided = guided; S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('depth').oninput = e => { $('depthOut').textContent = e.target.value + ' mm'; };
$('turn').onclick = () => { cam.tAz += Math.PI / 4; };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Wet market pro', 'The aunties would let you behind the counter.'], [75, "Fishmonger's helper", 'Clean work. Dinner is safe with you.'], [55, 'Home cook ready', 'It will steam nicely. Mind the odd scale.'], [35, 'Still slippery', 'You got there. The kitchen needs a mop.'], [0, 'Fish wins this one', 'It is somehow in a worse state than before.']];
let result;
function verdict() {
  const m = S.mark, soft = v => clamp(((v || 0) - .15) / .7, 0, 1), pct = v => Math.round((v || 0) * 100), stray = fish.strokes ? fish.stray / fish.strokes : 9; S.time = (performance.now() - S.t0) / 1000;
  const cut = Math.round(12 * soft(m.slit) + (m.slit > .5 ? (S.nick ? 0 : 5) + 3 * clamp(1 - (stray - .8) / 1.6, 0, 1) : 0)), parts = { scales: Math.round(30 * (soft(m.scale1) + soft(m.scale2)) / 2), cut, guts: Math.round(12 * m.guts + (m.guts === 1 ? (S.torn ? 0 : 8) : 0)), clean: Math.round((m.gills === 1 ? 10 : 0) + 10 * soft(m.blood)), wipe: Math.round(10 * soft(m.wipe)) };
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1], off: Math.round(1200 - weight()) };
  show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; for (const k in tools) tools[k].visible = false; guides?.removeFromParent(); spare.visible = true; pose(portrait() ? -1.1 : -.5, .7, .8); cam.to.set(0, 0, 0); view(portrait() ? 1.05 : 1.0, .12, 1);
  $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const rows = [
    ['scales', 'Scales off', 30, `${pct(m.scale1)}% off one side and ${pct(m.scale2)}% off the other.`],
    ['cut', 'Belly cut', 20, m.slit < .5 ? 'The belly was not opened all the way.' : S.nick ? 'Open, but too deep. You nicked the gallbladder.' : stray > 1.4 ? 'Shallow enough, but it wandered off the middle.' : 'Shallow and straight. Nothing burst.'],
    ['guts', 'Guts out whole', 20, m.guts < 1 ? `${pct(m.guts)}% of the guts came out.` : S.torn ? 'All out, but they tore. Pull slower.' : 'All out in one piece.'],
    ['clean', 'Gills and bloodline', 20, `${m.gills === 1 ? 'Gills out' : 'Gills left in'}, and ${pct(m.blood)}% of the bloodline scraped away.`],
    ['wipe', 'Clean finish', 10, m.wipe > .9 ? 'Fish and board are spotless.' : `${pct(m.wipe)}% of the mess wiped up.`]];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { scales: 'Next time, spend longer on the scales. Check near the fins and the belly, where they hide.', cut: S.nick ? 'Next time, set the blade to 5 mm. Just enough to get through the wall.' : 'Next time, cut in one line from the vent right up to the gills.', guts: 'Next time, hold everything and pull slowly, so it leaves in one piece.', clean: 'Next time, take the gills out and scrape the red strip. That is where the fishy taste lives.', wipe: 'Next time, wipe down the fish and the board before you stop.' };
  $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and buy a real one.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); tween(.65, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 gutting a whole fish in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'fish', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap() {
  place(); const hide = [...Object.values(tools), bowl, ...(guides ? [guides] : []), ...fish.parts.filter(p => p.state === 'out').map(p => p.g), ...(fish.gillOut ? [fish.gill] : [])].map(o => [o, o.visible]); for (const [o] of hide) o.visible = false;
  camera.position.set(0, 112, 48); camera.lookAt(0, 0, 0); const c = photo(camera, 960, 640); for (const [o, v] of hide) o.visible = v; aim(); return c;
}
async function makeCard() {
  const c = await drawCard({ title: ['I gutted a', 'whole fish'], after: snap(), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Gut a fish in 3D',
    lines: [`Cleaned in ${clock(S.time)}`, S.mark.guts < 1 ? 'Some guts left behind' : S.torn ? 'Guts out, with a tear' : 'Guts out in one piece', 'Can you beat me?'] });
  end.card(c, result.total);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; let moving = !!act || tweens.length > 0 || S.busy;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (trail.length || over) moving = true; follow(); if (act?.dirty && now - (S.m || 0) > 45) { S.m = now; fish.sync(); if (act.cut) S.shaped = true; measure(); }
  if (S.shaped) moving = true; place(); bits.visible = loose.length > 0; if (fly(dt)) moving = true;
  for (const p of fish.parts) if (p.state === 'held' || p.state === 'back') { // each piece trails behind the one before it
    moving = true; const to = V(0, 0, 0); if (p.state === 'held' && act?.type === 'pull') to.copy(act.now).sub(act.from).applyQuaternion(Q4.copy(fish.group.quaternion).invert()).add(V(0, Math.min(2.4, act.now.distanceTo(act.from) * .5), 0)); p.off.lerp(to, 1 - Math.exp(-dt * p.rate)); p.g.position.copy(p.off); if (p.state === 'back' && p.off.length() < .02) { p.state = 'in'; p.off.set(0, 0, 0); } }
  if (act?.type === 'gill' && S.snips.every(Boolean)) fish.gill.position.lerp(tmp.copy(act.now).sub(act.from).applyQuaternion(Q4.copy(fish.group.quaternion).invert()).add(V(0, 1.5, 0)), 1 - Math.exp(-dt * 16));
  const k = 1 - Math.exp(-dt * 6); for (const [a, b] of [['az', 'tAz'], ['el', 'tEl'], ['zoom', 'tz']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .01) { cam.at.lerp(cam.to, k); moving = true; } aim();
  const T = tool(); if (goal.follow) { if (!T.position.equals(goal.pos)) moving = true; const f = Math.min(1, (now - goal.follow) / 110); T.position.lerp(goal.pos, f); if (T.quaternion.angleTo(goal.q) > .004) { T.quaternion.slerp(goal.q, 1 - Math.exp(-dt * 24)); moving = true; } } // in the hand it sits exactly under the pointer
  else if (T.position.distanceTo(goal.pos) > .01 || T.quaternion.angleTo(goal.q) > .004) { const g = 1 - Math.exp(-dt * goal.k); T.position.lerp(goal.pos, g); T.quaternion.slerp(goal.q, g); moving = true; }
  uTool.value.copy(T.visible && STEPS[S.step].tool !== 'hand' ? T.position : V(0, 60, 0)); if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000);
  draw(camera, moving, dt);
}
reset(); scene.traverse(o => { if (o.isMesh && !o.material.userData.lit && o.material.isMeshPhysicalMaterial) lit(o.material); });
layout(); view(1.12, .12, 1); cam.az = cam.tAz; cam.el = cam.tEl; tool().position.copy(goal.pos); tool().quaternion.copy(goal.q); await light(0, .16, true); $('load').hidden = true; measure(); requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, tools, renderer, cam, get fish() { return fish; }, get act() { return act; }, setStep, leave, verdict, view, camera, THREE, goal, scene, loose, drops, progress, measure, begin, tweens };
