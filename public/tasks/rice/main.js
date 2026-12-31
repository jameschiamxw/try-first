// Cook perfect jasmine rice: eight steps, score, share card. The set is in set.js, everything on the counter in things.js.
// Every step works two ways: drag on the picture, or use the one button. Hit areas are wide on purpose.
// The amount of water really decides how the rice looks at the end (bed.q and fillBowl).
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, scene, renderer, look, contact, size, draw, photo } from './set.js';
import { R, DEEP, CUP, CH, LIPX, SEAT, LIDY, markAt, pot, bed, water, pool, tub, tubStep, stream, streamCloud, loose, cup, cupRice, saucer, stick, jug, paddle, basin, basinWater, fillBasin, cooker, setLever, lid, steam, towel, drops, layDrops, bowl, fillBowl, riceU } from './things.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEPS = [
  { id: 'measure', title: 'Level the cup', act: 'Hold to level', how: 'One level cup is in the pot already. Scrape this one flat with a chopstick. A heaped cup throws the water out before you start.', first: 'Drag the chopstick across the cup.', solo: 'Measure the second cup.' },
  { id: 'swirl', title: 'Swirl the rice', act: 'Hold to swirl', how: 'Go round gently until the water turns milky. That is loose starch, and it is what makes rice gluey. Be gentle, because jasmine grains snap.', first: 'Drag round and round in the pot.', solo: 'Wash the rice.' },
  { id: 'drain', title: 'Pour the water away', act: 'Hold to tip', how: 'Tip it out slowly. Let go once the water is gone, before the rice reaches the edge.', first: 'Hold the pot to tip it. Let go to stop.', solo: 'Get rid of the milky water, and keep the rice.' },
  { id: 'water', title: 'Fill to the line', act: 'Hold to pour', how: 'Two cups of rice, so fill to the 2 line. That is about 1.1 cups of water for each cup of jasmine. Too much? Take some out.', first: 'Hold the jug to pour. Let go at the 2 line.', solo: 'Add the right amount of water.' },
  { id: 'dry', title: 'Dry the pot', act: 'Hold to wipe', how: 'Wipe the outside. Drops on the hot plate hiss, and they stop the pot heating evenly.', first: 'Rub the towel over the drops.', solo: 'Get the pot ready for the cooker.' },
  { id: 'cook', title: 'Press cook', act: 'Press the switch', how: 'Lid on, switch down, and leave it shut. The switch clicks up by itself once the water is gone.', first: 'Press the switch down.', solo: 'Start the cooker.' },
  { id: 'rest', title: 'Let it rest', act: 'Open the lid', how: 'The switch is up, but the rice is not ready. Wait 10 minutes with the lid on, so the steam evens out. One second here is one minute.', first: 'Wait for 10 minutes on the clock, then open the lid.', solo: 'Open the lid when you think it is ready.' },
  { id: 'fluff', title: 'Fluff it', act: 'Hold to fluff', how: 'Slice in and lift with the paddle, all the way across. Do not stir hard or press down, or it turns to paste.', first: 'Drag the paddle gently through all of the rice.', solo: 'Finish the rice.', next: 'See my score' },
];
const S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, before: null }, at = () => STEPS[S.step].id, play = i => S.screen === 'play' && at() === i;
const camera = new THREE.PerspectiveCamera(20, 1, 5, 700), portrait = () => stage.clientWidth < stage.clientHeight * 1.05;

// ---------- camera ----------
const cam = { az: 0, el: .5, zoom: 1, tAz: 0, tEl: .5, tz: 1, at: V(0, 6, 0), to: V(0, 6, 0), hw: 20, hh: 20, thw: 20, thh: 20 };
function view(x, y, z, hw, hh, el, az = 0) { cam.to.set(x, y, z); cam.thw = hw; cam.thh = hh; cam.tEl = el; cam.tAz = az; cam.tz = 1; }
function aimCam() { const f = Math.tan(camera.fov * Math.PI / 360), d = Math.max(cam.hw / (f * camera.aspect), cam.hh / f) * cam.zoom + 4; camera.position.set(cam.at.x + Math.sin(cam.az) * Math.cos(cam.el) * d, Math.max(2, cam.at.y + Math.sin(cam.el) * d), cam.at.z + Math.cos(cam.az) * Math.cos(cam.el) * d); camera.lookAt(cam.at); camera.updateMatrixWorld(); }
const snapCam = () => { cam.az = cam.tAz; cam.el = cam.tEl; cam.zoom = cam.tz; cam.hw = cam.thw; cam.hh = cam.thh; cam.at.copy(cam.to); };
const CP = V(-16.6, .5, 5.5), KP = () => portrait() ? V(9, 0, -20) : V(24, 0, -10); // where the cup and the cooker stand
function frameStep() {
  const p = portrait(), i = S.screen === 'play' ? at() : S.screen, k = cooker.position;
  if (i === 'measure') p ? view(CP.x + .6, 6, CP.z, 8.6, 9, .62) : view(CP.x + 3.5, 5.6, CP.z - 1, 13, 7.6, .55); else if (i === 'swirl') view(0, 3.4, 0, p ? 10 : 12, 8.8, .98);
  else if (i === 'drain') p ? view(-10, 10, 0, 16, 17, .62) : view(-9.5, 10, 0, 25, 14.6, .55); else if (i === 'water') p ? view(-1.6, 7, 0, 11.5, 12.4, .74) : view(-2.4, 7, 0, 18, 11, .72);
  else if (i === 'dry') view(0, 5, 0, p ? 11 : 14, 8.2, .22); else if (i === 'cook' || i === 'rest') view(k.x, 9.4, k.z, p ? 14 : 19, 12, .5); else if (i === 'fluff') view(k.x, 9.6, k.z, p ? 10.5 : 14, 9.6, .9);
  else if (i === 'verdict') p ? view(0, 5.2, 2, 11, 8.4, .5) : view(1.5, 6.4, 0, 17, 12.4, .4); else p ? view(1.5, 8, -4, 14.5, 17, .5) : view(6, 7.4, 0, 27, 14.6, .42);
}
let wasP = null; function layout() { if (!size(camera)) return; const p = portrait(); if (p !== wasP) { const first = wasP === null; wasP = p; if (S.ready) { place(); frameStep(); if (first) snapCam(); } } }
new ResizeObserver(layout).observe(stage);
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
const move = (o, to, sec, hop = 0, done) => { const a = o.position.clone(); tween(sec, t => { o.position.lerpVectors(a, to, ease(t)); o.position.y += Math.sin(t * Math.PI) * hop; }, done); };

// ---------- where things stand ----------
const shade = { pot: contact(9.5, .7), cooker: contact(13.5, .7), cup: contact(8.6, .5), basin: contact(13, .55), bowl: contact(6, .6), jug: contact(7, .55), towel: contact(5.6, .4) }, POT0 = V(0, .32, 0), JUGREST = () => portrait() ? V(-4.5, 14.62, -20.5) : V(-7, 14.62, -20);
const only = (...on) => { for (const [k, o] of Object.entries({ cup, saucer, stick, jug, paddle, basin, cooker, towel, bowl })) o.visible = on.includes(k); };
const restPaddle = () => { paddle.position.copy(portrait() ? V(-2.6, .95, 14.5) : V(12, .95, 13)); paddle.rotation.set(-Math.PI / 2 - .02, 0, portrait() ? -1.2 : -.9); };
function place() { // everything that is not in someone's hand
  const i = S.screen === 'play' ? at() : S.screen, late = ['cook', 'rest', 'fluff', 'verdict'].includes(i); cooker.position.copy(i === 'verdict' ? (portrait() ? V(4, 0, -22) : V(17, 0, -13)) : KP()); lid.position.set(0, LIDY, 0); lid.rotation.set(0, 0, 0);
  if (late && !S.busy) potInCooker(); if (!['water', 'drain', 'swirl'].includes(i) && !S.busy) { jug.position.copy(JUGREST()); jug.rotation.set(0, 0, 0); } saucer.position.set(CP.x, 0, CP.z);
  if (i === 'start') { cup.position.copy(CP); stick.visible = !portrait(); stick.position.set(CP.x + 5, .4, CP.z + 9.6); stick.rotation.set(0, 1.35, 0); restPaddle(); if (portrait()) { saucer.position.set(-8.6, 0, 14.4); cup.position.set(-8.6, .5, 14.4); paddle.visible = false; } } if (i === 'verdict') openLid(1);
}
function potInCooker() { pot.rotation.set(0, 0, 0); pot.position.copy(cooker.position).y += SEAT; water.settle(); }
const openLid = k => { const p = portrait(); lid.position.set(lerp(0, p ? -2 : -21, ss(.2, .75, k)), LIDY + 9 * ss(0, .35, k) - (p ? 9 : 21.5) * ss(.6, 1, k), lerp(0, p ? -21 : -4, ss(.2, .75, k))); lid.rotation.z = 0; if (p && k === 1) lid.visible = false; }; // up, across, then down, so it never cuts through the cooker

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(), fingers = new Map(); let pinch = 0, act = null, over = null, btn = 0;
const aimRay = e => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(ptr, camera); }, flatAt = y => { plane.normal.set(0, 1, 0); plane.constant = -y; return ray.ray.intersectPlane(plane, V(0, 0, 0)); }, frontAt = z => { plane.normal.set(0, 0, 1); plane.constant = -z; return ray.ray.intersectPlane(plane, V(0, 0, 0)); };
function near(e, a, b, px) { const r = canvas.getBoundingClientRect(), s = p => { const q = p.clone().project(camera); return [(q.x + 1) / 2 * r.width, (1 - q.y) / 2 * r.height]; }, [x1, y1] = s(a), [x2, y2] = s(b), x = e.clientX - r.left, y = e.clientY - r.top, dx = x2 - x1, dy = y2 - y1, t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - x1 - dx * t, y - y1 - dy * t) < px; }
function touch(e) { // generous: the whole pot, the jug, the cup or the cooker counts
  const i = at(), px = Math.max(80, Math.min(canvas.clientWidth, canvas.clientHeight) * .26), p = pot.position, k = cooker.position;
  if (i === 'measure') return near(e, V(CP.x - 4, 6, CP.z), V(CP.x + 4, 6, CP.z), px * 1.3); if (i === 'cook' || i === 'rest') return near(e, V(k.x, 4, k.z + 10), V(k.x, i === 'rest' ? 17 : 8, k.z + 5), px * 1.1);
  if (i === 'water') return near(e, V(p.x - 5, 5, 0), V(p.x + 5, 5, 0), px * 1.5) || near(e, jug.localToWorld(V(-7, -2, 0)), jug.localToWorld(V(-5, -13, 0)), px * 1.3); return near(e, V(p.x - 5, p.y + 5, p.z), V(p.x + 5, p.y + 5, p.z), px * 1.7);
}
const DRAG = { measure: 1, swirl: 1, dry: 1, fluff: 1 };
canvas.addEventListener('pointerdown', e => {
  sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; } if (act) return; act = { type: 'look' }; if (S.screen !== 'play' || S.busy || e.button || !touch(e)) return;
  if (at() === 'cook') { act = { type: 'tap' }; press(); } else if (at() === 'rest') { act = { type: 'tap' }; lift(); } else { act = { type: DRAG[at()] ? 'drag' : 'hold' }; over = { clientX: e.clientX, clientY: e.clientY }; }
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (f && act?.type === 'look') { const n = fingers.size; cam.tAz -= (e.clientX - f.x) * .006 / n; cam.tEl = clamp(cam.tEl + (e.clientY - f.y) * .005 / n, .08, 1.35); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .5, 1.6); pinch = d; } return; }
  if (f) over = { clientX: e.clientX, clientY: e.clientY }; else if (S.screen === 'play' && !S.busy) canvas.classList.toggle('near', touch(e));
});
function follow() { if (!over || act?.type !== 'drag') return false; aimRay(over); over = null; const i = at(), p = pot.position; act.p = i === 'measure' ? flatAt(CP.y + CH + .3) : i === 'swirl' ? flatAt(water.level) : i === 'fluff' ? flatAt(p.y + bed.base) : frontAt(p.z + R * .8); return true; }
const drop = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; return; } act = null; letGo(); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .5, 1.6); }, { passive: false });
function letGo() { sfx.quiet(); if (S.screen !== 'play') return; S.last = null; measure(); if (S.guided && at() === 'water' && S.poured > 25) { const k = ratio(); say(k > HI ? 'That is over the line. Take a little out, or it will be mushy.' : k < LO ? 'A little more, up to the 2 line.' : 'On the line. That is the hard part done.', k > HI); if (k >= LO && k <= HI && !S.told) { S.told = true; sfx.ding(); } } }
for (const [id, v] of [['act', 1], ['back', -1]]) { // hold buttons, by finger, mouse or keyboard
  const b = $(id), on = () => { if (S.busy || S.screen !== 'play') return; sfx.wake(); if (at() === 'cook') return press(); if (at() === 'rest') return lift(); btn = v; b.classList.add('down'); }, off = () => { if (btn !== v) return; btn = 0; b.classList.remove('down'); letGo(); }; b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch {} on(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, off);
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) on(); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') off(); }); b.addEventListener('contextmenu', e => e.preventDefault());
}

// ---------- what each step does, every frame ----------
const LO = 1.0, HI = 1.22, IDEAL = 1.11, ratio = () => water.vol / (S.rice || 360);
const praise = t => { S.told = true; if (!S.guided) return; sfx.ding(); say(t); }, nag = (t, k = 4) => { if (S.now - (S.warned ?? -9) > k) { S.warned = S.now; say(t, true); return true; } };
const U3 = V(0, 0, 0), V3 = V(0, 0, 0), N3 = V(0, 0, 0), M3 = new THREE.Matrix4(), hand = { u: V(1, 0, 0), was: V(0, 0, 0), has: false };
// Holds the paddle at o (pot space) with its flat side facing the way it moves, and tells the grains and the water about it
function wield(o, vx, vz, dt, lean, deep) {
  const v = Math.hypot(vx, vz); if (v > 3) { N3.set(-vz / v, 0, vx / v); if (N3.dot(hand.u) < 0) N3.negate(); hand.u.lerp(N3, 1 - Math.exp(-dt * 9)).normalize(); } const reach = Math.max(Math.hypot(o.x + hand.u.x * 3.05, o.z + hand.u.z * 3.05), Math.hypot(o.x - hand.u.x * 3.05, o.z - hand.u.z * 3.05)); if (reach > 6.72) { const q = Math.hypot(o.x, o.z) || 1, f = Math.max(0, q - (reach - 6.72) * 1.15) / q; o.x *= f; o.z *= f; }
  V3.copy(lean).normalize(); U3.copy(hand.u).addScaledVector(V3, -hand.u.dot(V3)).normalize(); N3.crossVectors(U3, V3); paddle.quaternion.setFromRotationMatrix(M3.makeBasis(U3, V3, N3)); paddle.position.set(pot.position.x + o.x, pot.position.y + o.y, pot.position.z + o.z);
  bed.paddle = deep ? { o: [o.x - N3.x * .2, o.y, o.z - N3.z * .2], u: U3.toArray(), v: V3.toArray(), n: N3.toArray(), a: 2.75, b: .36, c: 9, vel: [vx, 0, vz] } : null;
}
function working(dt) {
  if (S.screen !== 'play' || S.busy) return false; const i = at(), hold = btn > 0 || act?.type === 'hold', p = act?.type === 'drag' ? act.p : null, E = 1 - Math.exp(-dt * 20);
  if (i === 'measure') {
    let x = p ? clamp(p.x - CP.x, -5.4, 5.4) : null; if (hold) { S.auto += dt; x = lerp(S.autoFrom ??= stick.position.x - CP.x, 5, ease(Math.min(1, S.auto / 1.5))); } else { S.auto = 0; S.autoFrom = undefined; } if (x === null) return false;
    const a = stick.position.x - CP.x, b = lerp(a, x, E); stick.position.x = CP.x + b; stick.position.y = CP.y + CH + .4; stick.rotation.y = Math.sin(b * .5) * .1; if (Math.abs(b - a) > .01) sfx.slice(.3, true); cupRice.sweep(a, b, dt); measure(); if (cupRice.left < .06 && !S.told) praise('Flat to the rim. That is one true cup.'); return true;
  }
  if (i === 'swirl') {
    let q = p ? V(p.x, 0, p.z) : null; if (hold) { S.auto += dt * 4.4; q = V(Math.cos(S.auto) * 4, 0, Math.sin(S.auto) * 4); } const o = S.stir; let vx = 0, vz = 0; if (q) { const r = Math.hypot(q.x, q.z); if (r > 4.3) q.multiplyScalar(4.3 / r); const px = o.x, pz = o.z; o.x = lerp(px, q.x, E); o.z = lerp(pz, q.z, E); const dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz), v = d / dt; vx = dx / dt; vz = dz / dt; S.speed = lerp(S.speed, v, .12); if (d > .002) { sfx.slice(.25 + Math.min(.4, v / 150), true); if (S.speed < 75) S.swirl = Math.min(1, S.swirl + d / 95); else S.swirl = Math.min(1, S.swirl + dt * .35); }
      if (S.speed > 85) { S.rough += dt; if (S.rough > .5 && nag('Gently. You are snapping the grains.')) sfx.ouch(); } measure(); if (S.swirl >= 1 && !S.told) praise('Milky all the way through. Now get that water out.'); }
    o.y = bed.base - .22; stirWith(o, vx, vz, dt); if (bed.relax(Math.exp(-dt * Math.min(1.5, pool.fast * .08))) > .02 && pool.fast > 1) bed.lay(); return !!q;
  }
  if (i === 'drain') return tipping(dt, hold);
  if (i === 'water') return pouring(dt, hold);
  if (i === 'dry') {
    let q = p; if (hold) { S.auto += dt * 1.15; q = V(Math.sin(S.auto * 2.6) * 7, 1.6 + pot.position.y + ((S.auto * 1.9) % 6.4), 0); } if (!q) return false; const y = clamp(q.y, pot.position.y + 2.4, pot.position.y + 5.1), x = clamp(q.x, -7.6, 7.6), a = Math.asin(clamp(x / (R + .9), -1, 1)), to = V(Math.sin(a) * (R + 1.35), y, Math.cos(a) * (R + 1.35)); if (towel.position.distanceTo(to) > .15) sfx.slice(.18, true); towel.position.lerp(to, E); { const t = towel.position, k = (R + 1.35) / Math.hypot(t.x, t.z); t.x *= k; t.z *= k; } towel.rotation.set(0, Math.atan2(towel.position.x, towel.position.z), Math.sin(x) * .04); let n = 0; const T = towel.position; for (const d of drops) if (d.on && Math.hypot(d.x - T.x, d.y + pot.position.y - T.y, (d.z - T.z) * .5) < 3.6) { d.on = false; n++; } if (n) { layDrops(); measure(); if (wetLeft() === 0 && !S.told) praise('Bone dry. It can go in the cooker.'); } return true;
  }
  if (i === 'rest') { if (S.opened) return false; S.rest += dt; const m = Math.floor(S.rest); if (m !== S.min) { S.min = m; measure(); if (m === 10 && S.guided) praise('10 minutes. Open the lid.'); if (m >= 30) lift(); } steam(dt, .8, V(cooker.position.x, LIDY + lid.top + .8, cooker.position.z), .5); lid.fog.value = Math.min(1, .8 + S.rest * .01); return true; }
  if (i === 'fluff') {
    let q = p ? V(p.x - pot.position.x, 0, p.z - pot.position.z) : null; if (hold) { S.auto += dt; const k = S.auto * .42 % 1; const X = lerp(-5.6, 5.6, k), W = Math.sqrt(Math.max(0, 36 - X * X)); q = V(X, 0, Math.sin(S.auto * 5.4) * W); } if (!q) return false; const r = Math.hypot(q.x, q.z); if (r > 6) q.multiplyScalar(6 / r); const o = S.pad, px = o.x, pz = o.z; o.x = lerp(px, q.x, E); o.z = lerp(pz, q.z, E); const dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz), v = d / dt; S.speed = lerp(S.speed, v, .12);
    if (d > .004) { sfx.slice(.12 + Math.min(.3, v / 200), true); let fresh = 0; const u = hand.u; for (const c of S.cells) if (!c.on) { const a = clamp((c.x - o.x) * u.x + (c.z - o.z) * u.z, -2.4, 2.4); if (Math.hypot(c.x - o.x - u.x * a, c.z - o.z - u.z * a) < 1.25) { c.on = true; fresh++; } } bed.dent(o.x, o.z, 1.0, S.speed > 95 ? -d * .10 : d * .05, -.6, .5); if (S.speed > 95) { S.mash += dt; if (S.mash > .7 && nag('Too hard. Slice and lift, or it turns to paste.')) sfx.ouch(); } S.fl = S.cells.filter(c => c.on).length / S.cells.length; bed.fluff = S.fl; bed.lay(); if (fresh) { measure(); if (S.fl >= .97 && !S.told) praise(S.kind === 'good' ? 'Soft, separate and steaming. Well done.' : 'That is all of it turned over.'); } }
    o.y = lerp(o.y, bed.base - .75 + .4 * Math.abs(Math.sin(S.auto * 5 + o.x)) * Math.min(1, v / 20), E); const s = 1 / (v || 1); wield(o, dx / dt, dz / dt, dt, V(-dx / dt * s * .25 + .12 - o.x * .03, 1, -dz / dt * s * .2 + .3 - o.z * .03), true); steam(dt, 2.2 * (1 - S.fl * .5), pot.position.clone().add(V(0, 6, 0)), 8); return true;
  }
  return false;
}
// The paddle drags water along, lifts it in front, and shakes starch out of the rice
function stirWith(o, vx, vz, dt) { const v = Math.hypot(vx, vz), f = Math.min(1, 45 / (v || 1)); wield(o, vx, vz, dt, V(.16 - o.x * .02, 1, .20 - o.z * .02), true); if (v > 1) { for (const k of [-1.7, 0, 1.7]) pool.stir(o.x + hand.u.x * k, o.z + hand.u.z * k, 1.1, vx * f, vz * f, Math.min(1, dt * 26)); const a = Math.min(v, 40) * dt * 2.2; pool.poke(o.x + vx / v * .8, o.z + vz / v * .8, .8, a); pool.poke(o.x - vx / v * .8, o.z - vz / v * .8, .8, -a); } const want = S.swirl * .62 - pool.mean; if (want > 0) pool.ink(o.x + hand.u.x * (Math.random() * 4 - 2), o.z + hand.u.z * (Math.random() * 4 - 2), .75, Math.min(want, dt * .5)); }
// Tipping the pot over the basin. The water finds its own level, and runs once that level is above the lip.
const LIP = () => V(portrait() ? -10.5 : -11, 16.3, 0), qa = V(0, 0, 0);
function tilt() { pot.rotation.set(0, 0, S.tilt); const P = LIP(); pot.position.copy(P).sub(qa.set(LIPX, DEEP, 0).applyAxisAngle(V(0, 0, 1), S.tilt)); const s = Math.max(0, S.tilt - .55), k = Math.min(.46, Math.tan(Math.min(1.2, s)) * .55); if (Math.abs(k - bed.slope) > .004) { bed.slope = lerp(bed.slope, k, .2); bed.lay(); } return water.settle() - P.y; }
function tipping(dt, on) {
  const P = LIP(), left = () => water.vol; S.head = S.head ?? -9; if (on) S.tilt = Math.min(1.5, S.tilt + dt * (left() < 46 ? .30 : clamp((.42 - S.head) * 1.5, -.4, S.head < -2 ? .85 : .5))); else S.tilt = Math.max(.15, S.tilt - dt * 1.3); S.head = tilt();
  let q = S.head > .02 && water.vol > 30 ? Math.min(water.vol - 28, Math.min(1, S.head / .35) * 190 * dt) : 0; water.vol -= q; S.basin += q; if (q > 0) fillBasin(S.basin); S.run = lerp(S.run || 0, q / dt, 1 - Math.exp(-dt * 14));
  if (q > 0 && S.run > 6) { stream.pour(V(P.x - .15, P.y + .06, 0), V(-14 - 16 * Math.min(1, S.run / 170), -12, 0), S.run, 3.2); sfx.slice(.6, true); } else { stream.stop(); if (S.head < 0) sfx.quiet(); }
  const n = loose.take(bed.lost); if (n && !S.twice && left() < 60) { S.lost += n; S.gone = (S.gone || 0) + n; bed.vol = Math.max(250, bed.vol - n * .15); if (S.gone > 6) { sfx.slice(.9, true); nag('The rice is going too. Let go.', 2); } }
  if (left() < 50 && S.tilt > S.edge && !S.twice) bed.sim.wake(-R - 1.2, 0, 2 + (S.tilt - S.edge) * 9); // it starts to slide at the lip, and further back the more you tip
  if (left() < 52 && S.edge > 5) { S.edge = S.tilt + .16; if (!S.twice) { praise('That is the water gone. Let go now.'); S.told = true; } } if (!S.twice) measure(); return on || S.tilt > .16 || q > 0;
}
const tubIn = (sec, on, done) => { const x = LIP().x - 4.4, far = x - (portrait() ? 34 : 46); basin.visible = true; tween(sec, t => { basin.position.set(lerp(on ? far : x, on ? x : far, ease(t)), 0, 0); }, () => { basin.visible = on; done?.(); }); };
// up, then across to where it tips (or back again), so it passes over the basin's edge
const potPath = (a, b, t, up) => { const k = up ? ss(0, .6, t) : ss(.4, 1, t), h = up ? ss(.35, 1, t) : ss(0, .65, t); pot.position.set(lerp(a.x, b.x, h), lerp(a.y, b.y, k), lerp(a.z, b.z, h)); };
const SPOUT = (k = S.jt) => V(lerp(-8, -4, ss(.45, 1.1, k)), lerp(19.4, 16, ss(.45, 1.1, k)), 0); // the jug leans in only as it tips, so its belly stays clear of the pot
const runJug = q => { const P = jug.position; stream.pour(V(P.x - .35, P.y + .22, 0), V(22 + q * .12, -8, 0), q, 1.5); };
function pouring(dt, on) {
  S.jt = on ? Math.min(1.32, S.jt + dt * 2.6) : Math.max(.45, S.jt - dt * 3.4); jug.rotation.set(0, 0, -S.jt); jug.position.copy(SPOUT()); S.flow = on && S.jt > 1.05 ? Math.min(95, S.flow + dt * 46) : on ? 26 : 0; let q = S.jt > 1.05 ? S.flow * dt : 0; if (water.vol + q > 900) q = 0; water.vol += q; S.poured += q;
  if (q > 0) { runJug(S.flow); sfx.slice(.35 + S.flow / 300, true); } else stream.stop();
  if (btn < 0 && water.vol > 0) { const a = Math.min(water.vol, 45 * dt); if (S.dip > .9) { water.vol -= a; S.out += a; pool.poke(3 + Math.random(), Math.random() * 2 - 1, .7, -6 * dt * 60 * Math.random()); } sfx.slice(.3, true); S.dip = Math.min(1, S.dip + dt * 3); } else S.dip = Math.max(0, S.dip - dt * 3); cup.visible = S.dip > 0; if (cup.visible) { cup.rotation.set(0, -.25, .95 * ease(S.dip)); const low = -3.66 * Math.sin(cup.rotation.z) + 0; cup.position.set(2.4, lerp(pot.position.y + DEEP + 4, Math.max(water.level - 1.0, pot.position.y + bed.base + .35) - low, ease(S.dip)) + .12 * Math.sin(S.now * 5), .3); }
  water.settle(); const k = ratio(); if (S.guided && on && k > LO + .06 && !S.near) { S.near = true; say('There is the line. Let go.'); } if (S.guided && on && k > HI + .08) nag('Stop. That is too much.', 5); measure(); return on || btn < 0 || S.jt > .46 || S.dip > 0;
}
const wetLeft = () => drops.filter(d => d.on).length;
// Cooking: 20 minutes in about 8 seconds. The water is what decides how it ends.
function press() {
  if (S.busy || S.cooked) return; S.busy = true; act = null; btn = 0; tween(.16, t => setLever(t), () => { sfx.thunk(); cooker.cook.emissiveIntensity = 2.4; if (wetLeft() > 6) { sfx.slice(.95, true); say('Hear that hiss? The pot was still wet outside.', true); } else if (S.guided) say('Lid shut, hands off. Let it do its thing.');
    const w0 = water.vol, v0 = bed.vol; cookEnd(); const v1 = S.endVol; sfx.whoosh(); tween(8, t => { S.mins = t * 20; const boil = ss(.12, .3, t) * (1 - ss(.55, .74, t)), c = ss(.28, .85, t); lid.fog.value = .75 * ss(.1, .35, t); water.u.uBoil.value = boil; pool.level(.05 + .5 * ss(.1, .4, t)); if (boil > .1) for (let k = 0; k < 3; k++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * 6; pool.poke(Math.cos(a) * r, Math.sin(a) * r, .6, 22 * boil); pool.burst(Math.cos(a) * r, Math.sin(a) * r, 1.4, 5 * boil); } water.vol = w0 * (1 - ss(.25, .76, t)); if (water.vol < 6) water.vol = 0; bed.vol = lerp(v0, v1, c); bed.cooked = c; riceU.cooked.value = c * (1 - .5 * Math.max(0, -S.q)); bed.q = S.q * c; riceU.mush.value = Math.max(0, S.q) * c; bed.size(c, S.q); bed.lay(); bed.easy = true; if (Math.floor(t * 60) !== S.tick) { S.tick = Math.floor(t * 60); bed.sim.wakeAll(); if (boil > .3 && S.tick % 2) sfx.slice(.15 + .1 * Math.random(), true); } water.settle(); S.steam = boil * 3 + .8 * ss(.1, .2, t); measure(); }, cooked); });
}
function cookEnd() { const k = S.ratio; S.q = clamp(k < LO ? -(LO - k) / .35 : k > HI ? (k - HI) / .45 : 0, -1, 1); S.kind = S.q < -.7 ? 'raw' : S.q < -.05 ? 'dry' : S.q > .75 ? 'porridge' : S.q > .05 ? 'wet' : 'good'; S.endVol = bed.vol * lerp(2.75, 2.1, Math.max(0, -S.q)) * lerp(1, 1.12, Math.max(0, S.q)); S.endVol = Math.min(1340, S.endVol); }
function finishCook() { S.cooked = true; water.vol = 0; water.settle(); water.u.uBoil.value = 0; bed.vol = S.endVol; bed.cooked = 1; riceU.cooked.value = 1 - .5 * Math.max(0, -S.q); bed.q = S.q; riceU.mush.value = Math.max(0, S.q); lid.fog.value = .8; bed.easy = false; bed.size(1, S.q); bed.lay(); setLever(0); cooker.cook.emissiveIntensity = 0; cooker.warm.emissiveIntensity = 2.2; S.steam = 0; }
function cooked() { finishCook(); S.busy = false; S.mins = 20; sfx.thunk(); sfx.ding(); measure(); if (S.guided) say('Click. The switch is up. Do not open it yet.'); }
function lift() { if (S.busy || S.opened) return; if (S.guided && S.rest < 10 && !S.eager) { S.eager = true; return say(`Only ${Math.floor(S.rest)} minutes so far. The top is still wet. Wait for 10.`, true); } S.opened = true; S.busy = true; act = null; sfx.whoosh(); lid.visible = true; tween(1, t => { openLid(ease(t)); S.steam = 14 * (1 - t * .5); }, () => { S.steam = 0; S.busy = false; if (S.rest < 9) say(`${Math.floor(S.rest)} minutes. The top is still wet, and the middle is firm.`, true); else if (S.guided) say(S.kind === 'good' ? 'Look at those steam holes. That is good rice.' : S.q > 0 ? 'It looks wet. That was too much water.' : 'It looks dry. That was too little water.', S.kind !== 'good'); measure(); }); }

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function progress(id = at()) { return id === 'measure' ? 1 - cupRice.left : id === 'swirl' ? S.swirl : id === 'drain' ? clamp((S.d0 - water.vol) / (S.d0 - 52), 0, 1) : id === 'water' ? (ratio() > HI ? .99 : ratio() / LO) : id === 'dry' ? 1 - wetLeft() / drops.length : id === 'cook' ? (S.cooked ? 1 : S.mins / 20) : id === 'rest' ? clamp(Math.floor(S.rest) / 10, 0, 1) * (S.opened ? 1 : .99) : S.fl / .97; }
function measure() {
  if (S.screen !== 'play') return; const id = at(), st = STEPS[S.step], p = clamp(progress(), 0, 1), ok = p >= 1, g = S.guided, stat = { measure: ['Cup', cupRice.left < .06 ? 'Level' : 'Heaped'], swirl: ['Water', S.swirl > .85 ? 'Milky' : S.swirl > .35 ? 'Cloudy' : 'Clear'], drain: ['Water left', Math.round(water.vol / 10) * 10 + ' ml'], water: g ? ['Water', Math.round(water.vol / 5) * 5 + ' ml'] : ['Rice', '2 cups'], dry: ['Drops left', String(wetLeft())], cook: ['Cooker', S.cooked ? 'Warm' : S.mins ? Math.floor(S.mins) + ' min' : 'Off'], rest: ['Resting', Math.floor(S.rest) + ' min'], fluff: ['Turned over', Math.floor(clamp(S.fl / .97, 0, 1) * 100) + '%'] }[id];
  if ($('stat').textContent !== stat[1] || $('statName').textContent !== stat[0]) { $('statName').textContent = stat[0]; $('stat').textContent = stat[1]; } const much = id === 'water' && ratio() > HI;
  $('bar').hidden = !g; $('bar').classList.toggle('hot', much); $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = much ? 'Too much' : ok ? id === 'water' ? 'On the line' : 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.floor(p * 100)); const quiet = g && !ok; $('next').textContent = quiet ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', quiet);
}
function show(s) { S.screen = s; body.dataset.screen = s; layout(); }
function setStep(i) {
  S.step = i; queued = S.told = S.near = S.eager = false; S.warned = undefined; S.speed = 0; S.auto = 0; act = null; btn = 0; const st = STEPS[i], id = st.id; for (const b of ['act', 'back']) $(b).classList.remove('down');
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; $('act').textContent = st.act; $('back').hidden = id !== 'water'; stream.stop(); bed.paddle = null; sfx.quiet();
  if (id === 'measure') { only('cup', 'saucer', 'stick', 'cooker', 'jug'); place(); pot.position.copy(POT0); saucer.position.set(CP.x, 0, CP.z); cup.position.copy(CP); cup.rotation.set(0, 0, 0); stick.visible = true; stick.position.set(CP.x - 5, CP.y + CH + .4, CP.z); stick.rotation.set(0, 0, 0); cupRice.show(); S.autoFrom = undefined; }
  if (id === 'swirl') tipCup();
  if (id === 'drain') { S.busy = true; streamCloud.value = .35 + .5 * S.swirl; paddle.visible = false; S.d0 = water.vol; S.lost = S.gone = 0; only('basin', 'cooker'); toBasin(.9, () => { S.busy = false; }); }
  if (id === 'water') secondRinse();
  if (id === 'dry') { S.busy = true; jug.visible = false; cup.visible = false; stream.clear(); only('towel', 'cooker'); layDrops(); const a = pot.position.clone(); towel.position.set(14, 6, 9); towel.rotation.set(0, .5, 0); tween(.6, t => { pot.position.lerpVectors(a, V(0, 1.6, 0), ease(t)); water.settle(); towel.position.lerpVectors(V(18, 6, 10), V(9, 5.4, 6.6), ease(t)); }, () => { S.busy = false; }); }
  if (id === 'cook') { S.busy = true; towel.visible = false; only('cooker'); lid.visible = true; S.mins = 0; const a = pot.position.clone(), b = cooker.position.clone().add(V(0, SEAT, 0)); openLid(1); lid.visible = true; tween(1.3, t => { const h = ss(.22, .74, t); pot.position.set(lerp(a.x, b.x, h), t < .5 ? lerp(a.y, 15, ss(0, .4, t)) : lerp(15, b.y, ss(.66, 1, t)), lerp(a.z, b.z, h)); water.settle(); }, () => { sfx.thunk(); tween(.7, t => openLid(1 - ease(t)), () => { lid.position.set(0, LIDY, 0); sfx.plop(); S.busy = false; }); }); }
  if (id === 'rest') { S.rest = 0; S.min = 0; S.opened = false; }
  if (id === 'fluff') { S.busy = true; S.fl = 0; S.pad = V(5.5, 0, 0); S.cells = []; for (let x = -6; x <= 6; x += 1.5) for (let z = -6; z <= 6; z += 1.5) if (x * x + z * z < 38) S.cells.push({ x, z, on: false }); openLid(1); lid.visible = false; paddle.visible = true; S.pad.set(3.8, 0, 0); hand.u.set(0, 0, 1); tween(.6, t => { S.pad.y = bed.base - .4 + 12 * (1 - ease(t)); wield(S.pad, 0, 0, .016, V(.05, 1, .3), t > .5); }, () => { S.busy = false; }); }
  frameStep(); measure(); if (S.guided) say(st.first);
}
function tipCup() { // the second cup goes in, grain by grain, then water follows
  S.busy = true; stick.visible = false; const a = cup.position.clone(), b = V(-5.2, 15.6, 0), v0 = bed.vol, all = cupRice.sim.n - cupRice.sim.free.length - cupRice.leave(); let last = 0, X = 0; S.rice = v0 + CUP + S.heaped * 45; cupRice.world.plate = false;
  const into = (p, v, d) => { p.sub(pot.position); X = lerp(X, p.x + 1.2, .05); bed.drop(p, v, d); };
  tween(.7, t => { cup.position.lerpVectors(a, b, ease(t)); cup.position.y += Math.sin(t * Math.PI) * 4; saucer.position.x = CP.x - 20 * ease(t); }, () => { saucer.visible = false; S.into = into; tween(2.1, t => { cup.rotation.z = -2.15 * ease(Math.min(1, t * 1.7)); const k = ss(.24, .85, t); if (t > .2) cupRice.tip(k); const f = Math.min(1, cupRice.out / all); if (f > last) { bed.vol = lerp(v0, S.rice, f); bed.heap(X, 0, 2.9, (f - last) * 1.0); last = f; bed.lay(); sfx.slice(.8, true); } }, () => { S.into = null; cupRice.empty(); bed.vol = S.rice; bed.lay(); const p = cup.position.clone(); tween(.35, t => { cup.position.x = p.x - 26 * ease(t); cup.position.y = p.y + 6 * t; }, () => { cup.visible = false; });
    fillFromJug(620, 1.5, () => { paddle.visible = true; S.stir.set(3.6, 0, 0); hand.u.set(1, 0, 0); tween(.4, t => { S.stir.y = lerp(13, bed.base - .22, ease(t)); wield(S.stir, 0, 0, .016, V(.1, 1, .2), t > .6); }, () => { S.busy = false; }); }); }); });
}
function fillFromJug(to, sec, done) { streamCloud.value = .02; jug.visible = true; const a = JUGREST(), v0 = water.vol, q = (to - v0) / sec; tween(.45, t => { const k = 1.1 * ease(t); jug.position.lerpVectors(a, SPOUT(k), ease(t)); jug.rotation.z = -k; }, () => { let gone = false; tween(sec + .12, t => { const s = t * (sec + .12); jug.rotation.z = -1.25; jug.position.copy(SPOUT(1.25)); if (s < sec) runJug(Math.min(230, q)); else stream.stop(); water.vol = lerp(v0, to, clamp((s - .12) / sec, 0, 1)); water.settle(); if (!gone) sfx.slice(.6, true); }, () => { gone = true; water.vol = to; stream.stop(); sfx.quiet(); tween(.4, t => { jug.position.lerpVectors(SPOUT(1.25 * (1 - ease(t)) + .45 * ease(t)), a, ease(t)); jug.rotation.z = -1.25 * (1 - ease(t)); }); done(); }); }); }
function toBasin(sec, done) { S.head = -9; S.tilt = .15; S.basin = S.run = 0; S.edge = 9; tub.still(); tub.fresh = true; fillBasin(0); const a = pot.position.clone(); tubIn(sec, true); tween(sec, t => { S.tilt = .15 * ss(.5, 1, t); tilt(); const b = pot.position.clone(); potPath(a, b, t, true); water.settle(); }, done); }
function fromBasin(sec, done) { const a = pot.position.clone(), t0 = S.tilt; stream.stop(); tubIn(sec * .8, false); tween(sec, t => { S.tilt = t0 * (1 - ss(0, .5, t)); pot.rotation.z = S.tilt; bed.slope *= .86; bed.lay(); potPath(a, POT0, t, false); water.settle(); }, () => { pot.rotation.z = 0; bed.slope = 0; bed.lay(); stream.clear(); done(); }); }
function secondRinse() { // shown, not played: the same wash again, sped up, and the water comes out clearer
  S.busy = true; S.twice = true; fromBasin(.8, () => { pool.level(.02); if (S.guided) say('Same again, sped up. See how much clearer it is.'); streamCloud.value = .02;
    fillFromJug(560, .9, () => { paddle.visible = true; S.stir.set(3.6, 12, 0); hand.u.set(1, 0, 0); const keep = S.swirl; S.swirl = .2; tween(1.7, t => { const k = t * 1.7 * 5.2, o = S.stir, x = o.x, z = o.z; o.x = Math.cos(k) * 3.8; o.z = Math.sin(k) * 3.8; const dive = ss(0, .2, t) * (1 - ss(.85, 1, t)); o.y = lerp(13, bed.base - .22, dive); if (dive > .8) stirWith(o, -Math.sin(k) * 19.8, Math.cos(k) * 19.8, 1 / 60); else wield(o, o.x - x, o.z - z, .016, V(.1, 1, .2), false); }, () => { S.swirl = keep; bed.paddle = null; paddle.visible = false; streamCloud.value = .22; toBasin(.7, () => { S.drain2 = () => fromBasin(.7, () => { S.twice = false; water.vol = S.left; pool.level(.035); S.busy = false; S.jt = .45; S.flow = 26; S.dip = S.poured = S.out = 0; streamCloud.value = .02; jug.visible = true; tween(.4, t => { jug.position.lerpVectors(JUGREST(), SPOUT(.45), ease(t)); jug.rotation.z = -.45 * ease(t); }); measure(); if (S.guided) say(STEPS[3].first); }); }); }); }); });
}
function leave() { // write down the result, then finish anything skipped so the next step can happen
  const id = at(); sfx.quiet(); if (id === 'measure') S.heaped = cupRice.left; if (id === 'swirl') { S.washed = S.swirl; bed.paddle = null; }
  if (id === 'drain') { S.noDrain = water.vol > 250; S.left = 30; S.drained = progress(); }
  if (id === 'water') { S.ratio = ratio(); water.settle(); } if (id === 'dry') S.dried = progress(); if (id === 'cook' && !S.cooked) { cookEnd(); finishCook(); bed.sim.wakeAll(); for (let k = 0; k < 40; k++) bed.step(1 / 60); } if (id === 'rest') S.rested = Math.floor(S.rest); if (id === 'fluff') { S.fluffed = clamp(S.fl / .97, 0, 1); }
}
let queued = false; // a press during a short animation counts once it ends
$('next').onclick = () => { if (S.busy) { queued = true; return; } queued = false; if (at() === 'water' && S.guided && ratio() < .3) return say('It needs water first. Hold the jug.', true); if (at() === 'rest' && !S.opened) { S.eager = true; lift(); queued = true; return; } leave(); S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1); };
let used = false;
function reset() {
  tweens.length = 0; act = null; btn = 0; loose.clear(); stream.clear(); pool.still(); pool.fresh = true; tub.still(); bed.paddle = bed.jet = null; bed.easy = false; drops.forEach(d => { d.on = true; }); layDrops.hide(); setLever(0); cooker.cook.emissiveIntensity = cooker.warm.emissiveIntensity = 0; lid.fog.value = 0; lid.visible = true;
  Object.assign(S, { step: 0, busy: false, auto: 0, swirl: 0, stir: V(3.6, 0, 0), into: null, drain2: null, twice: false, speed: 0, rough: 0, tilt: 0, basin: 0, lost: 0, poured: 0, out: 0, jt: .45, flow: 0, dip: 0, mins: 0, rest: 0, opened: false, cooked: false, fl: 0, mash: 0, heaped: 0, washed: 0, drained: 0, ratio: 0, dried: 0, rested: 0, fluffed: 0, left: 30, rice: 360, q: 0, kind: 'good', steam: 0, endVol: 990, noDrain: false });
  Object.assign(bed, { vol: CUP, slope: 0, cooked: 0, fluff: 0, q: 0 }); bed.start(); riceU.cooked.value = riceU.mush.value = 0; water.vol = 0; water.u.uBoil.value = water.u.uStir.value = 0; pot.rotation.set(0, 0, 0); pot.position.copy(POT0); water.settle(); cup.rotation.set(0, 0, 0); cupRice.show(); fillBowl(0, false); streamCloud.value = 0; only('cup', 'saucer', 'stick', 'jug', 'paddle', 'cooker'); place();
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; S.guided = guided; S.before = snap(true); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided); $('turn').onclick = () => { cam.tAz += Math.PI / 4; };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Rice royalty', 'Every grain on its own. Your aunties would ask for the recipe.'], [75, 'House cook', 'Good rice. Nobody will complain, and everyone will want more.'], [55, 'Getting there', 'It is rice, and it fills a bowl.'], [35, 'Needs curry', 'Enough gravy will hide most of it.'], [0, 'Call for takeaway', 'The rice cooker is not to blame.']], WORD = { good: 'Fluffy and separate', dry: 'A bit dry', raw: 'Hard in the middle', wet: 'Soft and sticky', porridge: 'Basically porridge' }; let result;
function verdict() {
  S.time = (performance.now() - S.t0) / 1000; act = null; btn = 0; const k = S.ratio, soft = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const parts = { measure: Math.round(10 * (1 - S.heaped)), swirl: Math.max(0, Math.round(10 * soft(S.washed, 0, .95)) - Math.min(4, Math.round(S.rough * 2))), drain: Math.max(0, Math.round(10 * S.drained) - Math.min(6, Math.floor(S.lost / 60))), water: Math.round(35 * (k < LO ? soft(k, .55, LO) : 1 - soft(k, HI, 1.8))), dry: Math.round(5 * S.dried), rest: Math.round(15 * soft(S.rested, 1, 9)), fluff: Math.max(0, Math.round(15 * S.fluffed) - Math.min(8, Math.round(S.mash * 3))) };
  let total = Object.values(parts).reduce((a, b) => a + b); if (S.kind === 'raw' || S.kind === 'porridge') total = Math.min(total, 54); const rank = ranks.find(r => total >= r[0]); result = { total, parts, rank: rank[1] }; tweens.length = 0; sfx.quiet(); show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true;
  only('bowl', 'cooker'); lid.visible = true; S.busy = false; bowl.position.set(portrait() ? 0 : -3, 0, 4); place(); lid.visible = false; const look2 = clamp(S.q + (S.rested < 6 && S.q >= 0 ? .2 : 0) + (S.mash > 1 ? .3 : 0), -1, 1); riceU.mush.value = Math.max(0, look2); fillBowl(look2); bed.paddle = null; stream.clear(); bed.vol *= .74; bed.lay(); bed.sim.wakeAll(); for (let k = 0; k < 30; k++) bed.step(1 / 60); frameStep(); snapCam(); $('rank').textContent = rank[1]; $('line').textContent = rank[2]; const cupsW = (k * 1).toFixed(1);
  const rows = [
    ['measure', 'Measuring', 10, S.heaped < .06 ? 'Level cup, so the lines in the pot work.' : 'The cup was still heaped, so there was more rice than you thought.'], ['swirl', 'Washing', 10, S.rough > .8 ? 'You were rough, and some grains snapped.' : S.washed > .9 ? 'Milky water, gentle hands.' : 'It needed more swirling. Loose starch makes it gluey.'], ['drain', 'Draining', 10, S.drained < .9 ? 'A lot of water stayed in the pot.' : S.lost > 20 ? `About ${S.lost} grains went out with the water.` : 'Water out, rice in.'],
    ['water', 'The water', 35, `${cupsW} cups for each cup of rice. ` + { good: 'Just right for jasmine.', dry: 'A little short, so it came out dry.', raw: 'Far too little. It is hard in the middle.', wet: 'Too much, so the grains stick.', porridge: 'Far too much. You made porridge.' }[S.kind]], ['dry', 'Drying the pot', 5, S.dried > .95 ? 'Dry outside, so it heats evenly.' : 'Still wet outside. That is the hiss you heard.'], ['rest', 'Resting', 15, S.rested >= 9 ? `${S.rested} minutes with the lid on. Patience pays.` : `Opened after ${S.rested} minute${S.rested === 1 ? '' : 's'}. The top was still wet.`], ['fluff', 'Fluffing', 15, S.mash > .9 ? 'Too hard. You mashed some of it.' : S.fluffed > .95 ? 'Turned over gently, all the way across.' : 'Some of it was never loosened, so it sets in a lump.']];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, (x - parts[k]) * (parts[k] / x > .88 ? 0 : 1)]).sort((a, b) => b[1] - a[1])[0], tips = { measure: 'Next time, scrape the cup flat before you tip it in.', swirl: 'Next time, swirl slowly until the water is milky, then change it.', drain: 'Next time, tip slowly and stop when the water is gone.', water: S.q < 0 || k < LO ? 'Next time, fill right up to the line that matches your cups of rice.' : 'Next time, stop at the line that matches your cups of rice. Jasmine needs less water than you think.', dry: 'Next time, wipe the pot before it goes in.', rest: 'Next time, leave the lid shut for 10 minutes after the switch clicks up.', fluff: 'Next time, slice and lift the rice gently, all the way across.' }; $('fix').textContent = worst[1] === 0 ? 'Nothing to fix. Go and cook dinner.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); $('card').removeAttribute('src'); S.serve = 5; tween(.9, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 cooking rice in 3D. ${WORD[S.kind]}. Can you beat me?`;
const end = finish({ id: 'rice', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED} and may change.`, caption }), hosted = end.hosted;
function shades() { shade.pot.under(pot.position, pot.visible && Math.abs(pot.rotation.z) < .02 && pot.position.distanceTo(cooker.position) > 6); shade.cooker.under(cooker.position); shade.cup.under(saucer.position, saucer.visible); shade.basin.under(basin.position, basin.visible); shade.bowl.under(bowl.position, bowl.visible); const j = jug.position; shade.jug.under(V(j.x - 6, j.y - 14.62, j.z), jug.visible && Math.abs(jug.rotation.z) < .05); shade.towel.under(towel.position, false); }
function snap(before) { shades(); if (before) { camera.position.set(-2, 44, 42); camera.lookAt(-1, 2.6, 0); } else { camera.position.set(bowl.position.x, 30, 54); camera.lookAt(bowl.position.x + .6, 6.6, 0); } camera.updateMatrixWorld(); const c = photo(camera, 960, 640); aimCam(); return c; }
async function makeCard() { const after = snap(false), c = await drawCard({ title: ['I cooked', 'the rice'], after, before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Cook rice in 3D', lines: [WORD[S.kind], `Done in ${clock(S.time)}`, 'Can you beat me?'] }); end.card(c, result.total); }

// ---------- loop ----------
let last = performance.now(), wake = 30; const was = V(0, 0, 0), vel = V(0, 0, 0), acc = V(0, 0, 0); let slow = 0;
const hidden = () => play('swirl') && pool.mean > .42; // rice you can hardly see through the starch may move at half the rate on a slow phone
function moveThings(dt) { // grains, water, stream and drops, all from the same clock
  let on = false; const t0 = performance.now(); acc.copy(vel); vel.copy(pot.position).sub(was).divideScalar(dt); was.copy(pot.position); if (vel.length() > 400) vel.set(0, 0, 0); acc.sub(vel).divideScalar(dt); if (water.vol > 40 && acc.length() > 4) pool.slosh(clamp(acc.x, -500, 500) * .034 * dt, clamp(acc.z, -500, 500) * .034 * dt); // the pot moves, the water stays behind
  if (cup.visible && cupRice.step(dt, S.into)) on = true; const intoTub = basin.visible, y = intoTub ? basinWater.position.y : Math.max(water.level, pot.position.y + bed.base * .9); if (stream.step(dt, intoTub ? tub : pool, intoTub ? basin.position : pot.position, y)) on = true; if (intoTub && tub.mean < streamCloud.value * .8) tub.level(streamCloud.value * .9); if (intoTub && stream.hitAt) tub.ink(stream.hitAt.x, stream.hitAt.z, 1.2, dt * .12); bed.jet = !intoTub && stream.hitAt ? stream.hitAt : null;
  const weak = S.force || slow > 20; bed.sim.most = bed.easy || weak ? 1 : 3; bed.sim.fuss = weak ? .4 : .15; bed.light = weak; cupRice.sim.most = weak ? 1 : 3; S.beat = !S.beat; if (bed.easy ? S.beat : !weak || S.beat || !hidden()) { if (bed.step(dt)) on = true; } if (bed.slump(dt, .5)) { bed.lay(); bed.sim.wakeAll(); on = true; } if (water.step(dt)) on = true; if (tubStep(dt)) on = true; if (loose.step(dt)) on = true; const ms = performance.now() - t0; S.ms = lerp(S.ms || 0, ms, .05); slow = ms > 10 ? Math.min(120, slow + 2) : Math.max(0, slow - .25); return on;
}
function tick(dt) {
  S.now = (S.now || 0) + dt; riceU.time.value = water.u.uTime.value = S.now; let moving = !!act || tweens.length > 0 || S.busy || wake-- > 0;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (queued && !S.busy && S.screen === 'play') $('next').onclick();
  if (S.drain2) { tipping(dt * 1.5, true); if (water.vol < 54) { const f = S.drain2; S.drain2 = null; f(); } }
  if (follow()) moving = true; if (working(dt)) moving = true; if (moveThings(dt)) moving = true; if (S.serve > 0) S.serve -= dt;
  const kp = cooker.position, up = S.screen === 'verdict' && S.serve > 0 ? steam(dt, 1.4, bowl.position.clone().add(V(0, 9, 0)), 4) : play('rest') && !S.opened ? true : steam(dt, S.steam, V(kp.x, S.opened ? SEAT + 9 : LIDY + lid.top + .9, kp.z), S.opened ? 8 : .5); if (up) moving = true;
  const k = 1 - Math.exp(-dt * 5.5); for (const [a, b] of [['az', 'tAz'], ['el', 'tEl'], ['zoom', 'tz'], ['hw', 'thw'], ['hh', 'thh']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .005) { cam.at.lerp(cam.to, k); moving = true; } aimCam(); shades(); return moving;
}
// The game always moves in equal steps of 1/60 second, whatever the screen does: the same rice and water on a 30, 60 or 120 Hz screen and through a stutter.
// A frame may take up to 3 steps to catch up; after a longer pause the game simply goes on from where it was.
const STEP = 1 / 60; let owed = 0;
function run(dt) { if (Math.abs(dt - STEP) < .0035 && owed < STEP * .5) { owed = 0; return tick(STEP); } owed = Math.min(owed + dt, STEP * 3.2); let moving = null; while (owed >= STEP * .98) { owed = Math.max(0, owed - STEP); moving = tick(STEP) || moving || false; } return moving; } // null: no step was due yet
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.max(0, Math.min(.2, (now - last) / 1000)) * S.rate; last = now; if (S.hold) return; const moving = run(dt); if (moving === null && !S.blind) return;
  if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); if (S.blind) scene.updateMatrixWorld(); else draw(camera, moving, STEP);
}
S.ready = true; reset(); layout(); place(); frameStep(); snapCam(); aimCam(); $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { pool, tub, run, tick, draw: (m = true) => draw(camera, m, 1 / 60), stream, tub, loose, towel, basin, stick, saucer, cupRice, S, cam, camera, scene, THREE, tweens, look, begin, setStep, leave, verdict, view, snapCam, progress, measure, ratio, water, bed, pot, cup, jug, paddle, cooker, lid, bowl, place, frameStep, fillBowl, riceU, only, get result() { return result; } };
