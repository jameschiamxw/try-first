// Patch a hole in a wall: the nine steps, hands-on input, score and share card. The set is in set.js, the wall in wall.js, the tools in tools.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, renderer, scene, size, draw, photo, look, sun, uSun, uWin, DAY, TORCH, key } from './set.js';
import { Wall, uni, HOLE } from './wall.js';
import { tools, dollop, foam, plug, screw, fall, LEDGE } from './tools.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEPS = [
  { id: 'plug', title: 'Pull out the old plug', tool: 'driver', need: 1, view: { t: .78, az: .5, zoom: .56 },
    how: 'Turn a screw about three times into the plug, so you have something to grip. Then pull it straight out with pliers, slowly. A yank takes the plaster with it.', first: 'Drag in clockwise circles around the screw, about three turns, then let go.', solo: 'Get the plug out without breaking the wall.' },
  { id: 'scrape', title: 'Scrape off the loose paint', tool: 'knife', need: .96, view: { t: .3, az: .2, zoom: .56 },
    how: 'Paint that has lifted will never hold filler. Push the knife flat along the wall and knock off everything that sticks up round the hole.', first: 'Drag the knife across the raised paint around the hole.', solo: 'Take off anything loose.' },
  { id: 'brush', title: 'Brush out the dust', tool: 'duster', need: .9, view: { t: .3, az: .2, zoom: .56 },
    how: 'Filler sticks to the wall, not to dust. Get the bristles right into the hole, then sweep the edge.', first: 'Rub the brush over the hole and round its edge until the grey dust is gone.', solo: 'Get the hole ready for filler.' },
  { id: 'fill', title: 'Fill most of the hole', tool: 'knife', need: .95, angle: 40, view: { t: .3, az: .12, zoom: .62 },
    how: 'Press filler deep into the hole with firm strokes across it. This hole is 35 mm deep, so fill it in two layers. The first one always sinks a little.', first: 'Drag across the hole a few times. Every new stroke starts with fresh filler.', solo: 'Pack the hole. Set your own knife angle.' },
  { id: 'dry', title: 'Let it dry', tool: 'none', need: .97, hours: true, view: { t: .3, az: .12, zoom: .52 },
    how: 'Slide to let the time pass. Wet filler is dark grey, dry filler is white. Deep filler needs longest in the middle. Your tub gives the real time: some need two hours, some a full day.', first: 'Slide the time forward until the filler is white all over.', solo: 'Carry on when you think it is ready.' },
  { id: 'top', title: 'Top it up, a little too high', tool: 'knife', need: .985, angle: 35, view: { t: .3, az: .12, zoom: .62 },
    how: 'Cover the whole patch and leave it about 1 mm proud of the wall, because it will shrink again. A low knife lays filler on. A steep knife takes it off.', first: 'Lay a thin coat over the whole patch. Raise the knife to 60° if you put on too much.', solo: 'One more layer. Think about what drying does.' },
  { id: 'sand', title: 'Sand it flat', tool: 'block', need: .97, view: { t: .42, az: .3, zoom: .72 },
    how: 'Keep the block flat and move in circles. The window light shows the hump. Stop as soon as it is gone, because more sanding digs a dip and scuffs the paint.', first: 'Rub in circles over the patch until the hump is gone. Then stop.', solo: 'Make it level with the wall.' },
  { id: 'prime', title: 'Prime the patch', tool: 'primer', need: .95, view: { t: .3, az: .15, zoom: .7 },
    how: 'Bare filler drinks paint and dries dull, so the patch shows from across the room. A thin coat of primer stops that. Cover all the white.', first: 'Brush primer over the filler and any bare plaster.', solo: 'Get the patch ready for paint.' },
  { id: 'paint', title: 'Paint it in', tool: 'roller', need: .97, next: 'Get my verdict', view: { t: .3, az: .12, zoom: .88 },
    how: 'Roll the wall colour over the patch and a little past it. Keep moving and use light coats. Too much in one spot runs.', first: 'Roll up and down until no white shows.', solo: 'Make it disappear.' },
];
const at = () => STEPS[S.step].id, S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, mark: {}, turns: 0, spin: 0, ext: 0, phase: 0, yank: false, tight: false, before: null, load: 1, hours: 0, early: 0, runs: [], sanded: 0 };
let wall, act = null;
const camera = new THREE.PerspectiveCamera(20, 1, 5, 200), goal = { pos: V(5, 2.6, LEDGE - .4), q: new THREE.Quaternion(), k: 7 }, cam = { t: .3, az: .1, zoom: 1, tt: .3, tAz: .1, tz: 1, at: V(0, 0, .8), to: V(0, 0, .8) };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02; new ResizeObserver(() => { if (size(camera)) S.redraw = true; }).observe(stage);
function aim() {
  const p = portrait(), f = Math.tan(camera.fov * Math.PI / 360), d = Math.max((p ? 6.4 : 10) / (f * camera.aspect), (p ? 8 : 7.6) / f) * cam.zoom, s = Math.sin(cam.t);
  camera.position.set(cam.at.x + Math.sin(cam.az) * s * d, Math.cos(cam.t) * d, cam.at.z - Math.cos(cam.az) * s * d); camera.up.set(0, 0, -1); camera.lookAt(cam.at); camera.updateMatrixWorld();
}
const view = (t, az, zoom, x = 0, z = .5) => { cam.tt = t; cam.tAz = az; cam.tz = zoom; cam.to.set(x, 0, z); };
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };

// ---------- tools ----------
const toolName = () => at() === 'plug' ? (S.phase ? 'pliers' : 'driver') : STEPS[S.step].tool, tool = () => tools[toolName()];
let yaw = .85; const E3 = new THREE.Euler(0, 0, 0, 'YXZ'), knifeTilt = () => STEPS[S.step].angle ? +$('depth').value * Math.PI / 180 : .42;
const TILT = { knife: knifeTilt, duster: () => .85, primer: () => .7, block: () => 0, roller: () => .34, driver: () => Math.PI / 2, pliers: () => 1.12, none: () => 0 };
// Tools are solid. shape(n) is a cloud of points on the tool, and sunk() is how far it would have to come out of the wall to clear the ledge and the tub.
const shapes = {}, sp = V(), sq2 = V();
function shape(n) {
  if (shapes[n]) return shapes[n]; const T = tools[n], seen = new Set(), out = [], a = V(), b = V(), c = V(), M = new THREE.Matrix4(); T.updateWorldMatrix(true, true); const inv = T.matrixWorld.clone().invert();
  T.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o === dollop) return; const g = o.geometry, P = g.attributes.position, I = g.index, count = I ? I.count : P.count, at = i => I ? I.getX(i) : i; M.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < count; i++) { a.fromBufferAttribute(P, at(i)).applyMatrix4(M); b.fromBufferAttribute(P, at(i % 3 === 2 ? i - 2 : i + 1)).applyMatrix4(M); const k = Math.ceil(a.distanceTo(b) / .4) || 1; for (let j = 0; j < k; j++) { c.lerpVectors(a, b, j / k); const key = `${Math.round(c.x * 4)},${Math.round(c.y * 4)},${Math.round(c.z * 4)}`; if (!seen.has(key)) { seen.add(key); out.push(c.clone()); } } } });
  return shapes[n] = out;
}
function sunk(n, pos, q, gap = .2) { let up = 0; for (const v of shape(n)) { sp.copy(v).applyQuaternion(q).add(pos); if (sp.z > LEDGE - gap && sp.y < 4.25) up = Math.max(up, 4.25 - sp.y); else if (sp.z > LEDGE - 3.1 && sp.x < -7.6 && sp.x > -11.8 && sp.y < 4.45) up = Math.max(up, 4.45 - sp.y); } return up; }
const fence = p => { const n = toolName(), z = n === 'block' ? 5.1 : 5.3, x = n === 'block' ? -3.9 : -4.7, z2 = n === 'block' ? 2.2 : 2.6; p.z = Math.min(p.z, z); if (p.x < x && p.z > z2) { if (x - p.x < p.z - z2) p.x = x; else p.z = z2; } return p; };
function hold(p, lift = 0) {
  const n = toolName(), turn = n === 'block' ? .25 : n === 'roller' ? Math.PI / 2 : yaw; let t = TILT[n](); const t0 = t;
  for (;; t += .05) { goal.pos.set(p.x, lift, p.z); if (n === 'roller') { const r = .95 * (Math.sin(t) - Math.sin(t0)); goal.pos.x += Math.cos(turn) * r; goal.pos.z += Math.sin(turn) * r; goal.pos.y += .95 * (Math.cos(t0) - Math.cos(t)); } goal.q.setFromEuler(E3.set(0, -turn, t)); if (n === 'block' || t > 1.4 || !sunk(n, goal.pos, goal.q)) break; } // low on the wall, the handle comes up to clear the ledge
  if (!goal.follow) { goal.follow = performance.now(); canvas.classList.add('holding'); }
}
function restTool() { // tools wait on the ledge
  goal.follow = 0; canvas.classList.remove('holding'); goal.k = 7; const n = toolName(), p = portrait();
  if (n === 'driver') { goal.pos.set(0, .36, 0); goal.q.setFromEuler(E3.set(0, 0, Math.PI / 2)); return; } if (n === 'pliers') { goal.pos.set(0, S.ext + .24, 0); goal.q.setFromEuler(E3.set(0, -.9, 1.12)); return; }
  goal.pos.set(p ? -1.2 : 3, 2.1, LEDGE - (n === 'knife' ? .95 : n === 'block' ? 2.1 : n === 'roller' ? 1 : .75)); goal.q.setFromEuler(n === 'block' ? E3.set(0, 0, 0) : E3.set(n === 'roller' ? -Math.PI / 2 : -Math.PI / 2, 0, n === 'knife' ? .06 : 0, 'YXZ')); if (n === 'roller') { goal.pos.set(p ? -1.2 : 3, 2.2, LEDGE - 2.7); goal.q.setFromEuler(E3.set(0, 0, 0)); } if (n === 'block') goal.pos.set(p ? 1.2 : 5.6, 2.1, LEDGE - .02), goal.q.setFromEuler(E3.set(-Math.PI / 2, 0, 0));
  let low = -99, near = 99; for (const v of shape(n)) { sp.copy(v).applyQuaternion(goal.q); low = Math.max(low, sp.z); near = Math.min(near, sp.y); } goal.pos.z = LEDGE - low - .2; goal.pos.y = Math.max(goal.pos.y, .1 - near); // stand on the ledge, not in it
}
const setLoad = v => { S.load = v; dollop.visible = !!STEPS[S.step].angle && v > .04; const k = Math.cbrt(clamp(v, .02, 1.4)); dollop.scale.set(.75 * k, .52 * k, 1.35 * k); dollop.position.set(.35 + .6 * k, .05, 0); };

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0), fingers = new Map(); let pinch = 0, trail = [], over = null;
function spot(e) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); aim(); ray.setFromCamera(ptr, camera); const p = ray.ray.intersectPlane(plane, V()); if (p && e.pointerType !== 'mouse' && e.touch) p.z -= 0; return p; }
const reach = p => p && Math.abs(p.x) < 6.2 && p.z > -6 && p.z < 6.2;
const pxPerCm = () => { const a = V(0, 0, 0).project(camera), b = V(0, 1, 0).project(camera); return new THREE.Vector2((b.x - a.x) * stage.clientWidth / 2, -(b.y - a.y) * stage.clientHeight / 2); };
const lookFrom = e => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
canvas.addEventListener('pointerdown', e => {
  if (!wall) return; sfx.wake(); lookFrom(e); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return; const p = spot(e), id = at(); if (!reach(p)) return;
  if (id === 'dry') { if (Math.hypot(p.x, p.z) < 1.8) { act = { type: 'idle' }; const w = S.wet; say(w > .5 ? 'It dents under your finger. Still wet.' : w > .06 ? 'Dry skin, but cool and soft in the middle. A bit longer.' : 'Hard and dry.', w > .5); } return; }
  if (id === 'plug' && S.phase) { act = { type: 'pull', x: e.clientX, y: e.clientY, e0: S.ext, want: S.ext, speed: 0 }; return; }
  act = { type: id, last: null }; if (STEPS[S.step].angle) setLoad(1.25); work(e);
});
canvas.addEventListener('pointermove', e => {
  if (!wall) return; const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') { const n = fingers.size; cam.tAz = clamp(cam.tAz - (e.clientX - f.x) * .006 / n, -1.35, 1.35); cam.tt = clamp(cam.tt - (e.clientY - f.y) * .004 / n, .06, 1.2); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .35, 1.25); pinch = d; } return; }
  if (act?.type === 'pull') { const u = pxPerCm(); act.want = clamp(act.e0 + ((e.clientX - act.x) * u.x + (e.clientY - act.y) * u.y) / u.lengthSq(), 0, 5); return; }
  if (act && act.type !== 'idle') for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) trail.push({ clientX: ev.clientX, clientY: ev.clientY });
  else if (!act && S.screen === 'play' && e.pointerType === 'mouse') over = { clientX: e.clientX, clientY: e.clientY };
});
function follow() { // moves are handled once per drawn frame
  if (trail.length && act) { const n = Math.min(10, trail.length), t = trail; trail = []; for (let i = 1; i <= n && act; i++) work(t[Math.round(i * t.length / n) - 1]); }
  if (over && !act && S.screen === 'play' && !S.busy && !['dry', 'plug'].includes(at())) { const p = spot(over); reach(p) ? hold(fence(p), .5) : goal.follow && restTool(); } over = null;
}
function turnTo(dx, dz) { // the blade edge turns square to the stroke, with the handle on your side
  let q = Math.atan2(dz, dx); if (Math.cos(q - .85) < 0) q += Math.PI; const d = Math.atan2(Math.sin(q - yaw), Math.cos(q - yaw)); yaw += d * (1 - Math.exp(-Math.hypot(dx, dz) * 1.6));
}
function work(e) {
  const p = spot(e), id = at(); if (!p) return; p.x = clamp(p.x, -6.6, 6.6); p.z = clamp(p.z, -6.4, 6.4); fence(p);
  if (id === 'plug') { const a = Math.atan2(p.z, p.x); if (Math.hypot(p.x, p.z) < .25) { act.a = null; return; } if (act.a != null) { let d = Math.atan2(Math.sin(a - act.a), Math.cos(a - act.a)); if (Math.abs(d) < 1.6) { S.turns = Math.max(0, S.turns + d / (2 * Math.PI)); act.travel = (act.travel || 0) + Math.abs(d); if (act.travel > .5) { act.travel = 0; sfx.slice(.25, true); } if (S.turns > 5 && !S.tight) { S.tight = true; sfx.ouch(); say('Too many turns. The plug has swelled up and jammed in the wall.', true); } S.turns = Math.min(S.turns, 7); } } act.a = a; act.dirty = true; return; }
  if (!act.last) { act.last = p.clone(); act.q = yaw; hold(p, touchY(p)); act.dirty = true; return; }
  const dx = p.x - act.last.x, dz = p.z - act.last.z, d = Math.hypot(dx, dz); if (d < .04) return; const n = Math.max(1, Math.ceil(d / (id === 'sand' ? .5 : .3))), l = act.last.clone();
  for (let i = 1; i <= n; i++) {
    const x = l.x + dx * i / n, z = l.z + dz * i / n, s = d / n;
    if (id === 'scrape' || id === 'fill' || id === 'top') { const a = { x: act.last.x, z: act.last.z, q: yaw }; turnTo(dx / n, dz / n); const b = { x, z, q: yaw }; if (id === 'scrape') { const c = wall.scrape(a, b); act.off = (act.off || 0) + c; if (act.off > 60) { fall.add(x, .1, z, Math.min(5, 1 + act.off / 200 | 0), .16, .8, 8); act.off = 0; sfx.thunk(); } } else { const was = S.load; setLoad(wall.fill(a, b, +$('depth').value, S.load, id === 'fill')); if (was > .04 && S.load <= .04 && S.guided) say('The knife is empty. Lift it and start a new stroke.'); if (wall.tore > 1.2 && !act.told) { act.told = true; S.tore = true; sfx.ouch(); say('It was still wet underneath, so the knife is dragging it out.', true); } } }
    else if (id === 'brush') { const c = wall.brush(x, z); if (c > 25 && Math.random() < .5) fall.add(x, .2, z, 1, .06, 0, 5); }
    else if (id === 'sand') { const c = wall.sand(x, z, .25, s); S.sanded += s; if (c > 12 && Math.random() < .35) fall.add(x, .1, z + 1.6, 1, .05, 0, 3); }
    else if (id === 'prime') wall.prime(x, z, yaw, s);
    else if (id === 'paint') { foam.rotation.z -= s / .95 * Math.sign(dz || 1); const th = wall.roll(x, z, Math.PI / 2, s); if (th > 2.55 && S.runs.length < 3 && !S.runs.some(r => Math.abs(r.x - x) < 1.2)) { S.runs.push({ x: x + (Math.random() - .5) * 2.4, z: z + .3, z0: z + .3, end: z + 1.6 + Math.random() * 1.8, w: .13 + Math.random() * .04 }); sfx.ouch(); say('Too much paint in one spot. It is running.', true); } }
    act.last.set(x, 0, z);
  }
  if (id === 'prime') turnTo(dx, dz); hold(p, touchY(p)); act.dirty = true; act.len = (act.len || 0) + d; if (id !== 'plug') sfx.slice(clamp(d * .5, .1, .8), true);
  if (id === 'fill' && S.guided && !act.told && act.len > 9 && Math.hypot(p.x, p.z) > 3.4 && progress() < .2) { act.told = true; say('Go right across the hole, so the filler gets pushed in.'); }
  if (id === 'sand' && !S.warn && S.b && S.b.low < -.32 && S.b.high < .1) { S.warn = true; say('Stop there. You are digging a dip.', true); }
}
const touchY = p => { const n = toolName(); if (n === 'block') { let m = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) m = Math.max(m, wall.height(p.x + i * 1.2, p.z + j * 1.4)); return m * .1 + .01; } return Math.max(0, wall.height(p.x, p.z)) * .1 + (n === 'roller' ? .0 : .03); };
function plugOut() { // free of the wall: the pliers carry it off
  S.busy = true; S.out = true; sfx.plop(); if (S.yank) { wall.crater(1.35, .75, 5); wall.loose0 = wall.looseLeft(); fall.add(0, .3, .3, 46, .22, .5, 16); sfx.thunk(); navigator.vibrate?.(40); } fall.add(0, .3, .3, 10, .08, 0, 5);
  const T = tools.pliers, a = T.position.clone(), b = plug.position.clone(); goal.follow = 0; tween(.8, t => { const k = ease(t); for (const [o, q] of [[T, a], [plug, b]]) { o.position.copy(q); o.position.x += k * 16; o.position.y += k * 9; } goal.pos.copy(T.position); }, () => { plug.visible = false; S.busy = false; measure(); });
  act = null; say(S.yank ? 'Too fast. A lump of plaster came out with it, so now you have a bigger hole.' : 'Out in one piece, and the hole stayed small.', S.yank); if (!S.yank) sfx.ding();
}
function pull(dt) {
  if (act?.type !== 'pull') return false; const e0 = S.ext, stick = S.tight ? 5 : 11; S.ext = Math.max(0, e0 + clamp(act.want - e0, -20 * dt, 1) * (1 - Math.exp(-dt * stick))); act.speed = lerp(act.speed, (S.ext - e0) / Math.max(dt, .004), .25);
  if (act.speed > (S.tight ? 3.6 : 6.5) && S.ext > .35) S.yank = true; if (S.ext > 3 || S.yank && S.ext > 1.2) plugOut(); else { goal.pos.set(0, S.ext + .24, 0); goal.follow = goal.follow || performance.now(); } return true;
}
function endAct() {
  follow(); const a = act; act = null; trail = []; if (!a) return; sfx.quiet(); if (a.type === 'look' || a.type === 'idle') return; const id = at();
  if (id === 'plug') { if (!S.phase && S.turns >= 2.4) { S.phase = 1; tools.driver.visible = false; tools.pliers.visible = true; restTool(); tools.pliers.position.copy(goal.pos).add(V(4, 5, 3)); tools.pliers.quaternion.copy(goal.q); sfx.thunk(); if (S.guided && !S.tight) say('Good grip. Now drag down the screen, slowly, to pull it straight out.'); $('how').textContent = S.guided ? 'Now grip the screw with the pliers. Pull straight out towards you, slow and steady.' : STEPS[0].solo; } else if (!S.phase && S.guided && a.dirty) say(`${Math.max(1, Math.ceil(3 - S.turns))} more turn${3 - S.turns > 1 ? 's' : ''}. Keep going clockwise.`); measure(); return; }
  if (a.dirty) wall.sync(); if (STEPS[S.step].angle) setLoad(1.25); measure(); if (!S.guided || !a.dirty) return; const p = progress(), need = STEPS[S.step].need, b = wall.bump();
  if (id === 'fill' && +$('depth').value > 65) return say('That angle scrapes filler off. Lower the knife to about 40°.'); if (id === 'top' && p < need && +$('depth').value > 55) return say('That angle takes filler off. Lower the knife to about 35°.');
  if (p >= need && !S.told) { S.told = true; sfx.ding(); say({ scrape: 'Clean, firm edge. Nothing left to peel.', brush: 'Dust free. The filler will hold.', fill: 'Packed nearly to the top. That is enough for the first layer.', top: b.high > 1.9 ? 'Covered, but thick. Raise the knife to 60° and take one pass.' : 'Covered, and just proud of the wall.', sand: b.low < -.4 ? 'The hump is gone, but a hollow is left. The filler sank or missed a spot.' : 'Flat. Stop here.', prime: 'Sealed. The paint will dry the same all over.', paint: 'Gone. Nobody will know.' }[id] || ''); }
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else { endAct(); if (e.pointerType !== 'mouse' && !S.busy) restTool(); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerleave', () => { over = null; if (!act && wall && S.screen === 'play' && !S.busy) restTool(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .4, 1.25); }, { passive: false });

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function progress(id = at()) {
  if (id === 'plug') return S.out ? 1 : Math.min(.45, S.turns / 3 * .45) + Math.min(.5, S.ext / 3 * .5); if (id === 'scrape') return 1 - wall.looseLeft() / Math.max(1, wall.loose0); if (id === 'brush') return clamp(1 - wall.dust() / (S.dust0 || .7), 0, 1);
  if (id === 'fill') return wall.filled(); if (id === 'dry') return 1 - S.wet; if (id === 'top') return wall.covered(.1); if (id === 'sand') return clamp(1 - Math.max(0, (S.b || wall.bump()).high - .1) / Math.max(.3, S.hump || 1), 0, 1); return wall.bareCover(id === 'prime' ? wall.R : wall.K, id === 'prime' ? .4 : .8);
}
function measure() {
  if (S.screen !== 'play') return; const st = STEPS[S.step], id = at(), b = ['plug', 'scrape', 'brush', 'fill', 'dry'].includes(id) ? null : wall.bump(); S.b = b; $('kg').textContent = !b ? (id === 'fill' || id === 'dry' ? Math.round(wall.filled() * 95) + '% full' : '35 mm deep') : b.high > .16 ? b.high.toFixed(1) + ' mm high' : b.low < -.3 ? (-b.low).toFixed(1) + ' mm low' : 'Flat';
  const p = clamp(progress() / st.need, 0, 1), ok = p >= .999; $('bar').hidden = !S.guided; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', ok ? 100 : Math.floor(p * 100));
  $('next').textContent = S.guided && !ok && !st.next ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok);
}
const slide = $('depth'), hrs = h => h < 1 ? `${Math.round(h * 60)} min` : `${Math.floor(h)} h${h % 1 ? ` ${Math.round(h % 1 * 60)} min` : ''}`;
function sliderFor(st) { $('depthBox').hidden = !(st.angle || st.hours); const l = $('depthBox').querySelector('span').firstChild; if (st.angle) { l.textContent = 'Knife angle '; Object.assign(slide, { min: 15, max: 80, step: 5 }); slide.value = S.guided ? st.angle : 60; $('depthOut').textContent = slide.value + '°'; } if (st.hours) { l.textContent = 'Time passed '; Object.assign(slide, { min: 0, max: 4, step: .125 }); slide.value = 0; $('depthOut').textContent = '0 min'; } document.querySelector('.ctl').classList.toggle('cutting', !(st.angle || st.hours)); }
slide.oninput = () => { const st = STEPS[S.step]; if (st.hours) { S.hours = Math.max(S.hours, +slide.value); slide.value = S.hours; $('depthOut').textContent = hrs(S.hours); S.dryNow = true; } else { $('depthOut').textContent = slide.value + '°'; if (goal.follow) hold(goal.pos, goal.pos.y); } };
function show(s) { S.screen = s; body.dataset.screen = s; if (size(camera)) S.redraw = true; }
function setStep(i) {
  S.step = i; S.told = S.warn = false; const st = STEPS[i], v = st.view, p = portrait(); yaw = .85; for (const k in tools) tools[k].visible = k === toolName();
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; sliderFor(st);
  view(v.t, v.az, p ? Math.min(1, v.zoom * 1.12) : v.zoom, 0, st.id === 'plug' ? .2 : v.zoom > .85 ? .7 : .3); setLoad(st.angle ? 1.25 : 0); restTool(); const T = tools[toolName()]; T.position.copy(goal.pos); T.quaternion.copy(goal.q); if (st.id !== 'plug') T.position.y += 4;
  if (st.id === 'brush') S.dust0 = Math.max(.2, wall.dust()); if (st.id === 'fill' || st.id === 'top') wall.near(); if (st.id === 'dry') { S.hours = 0; S.wet = wall.dry(0); } if (st.id === 'sand') S.hump = wall.bump().high; uni.uWetPaint.value = st.id === 'paint' ? 1 : 0; wall.sync(); measure(); if (S.guided) say(st.first);
}
const later = (text, fn, next) => { S.busy = true; say(text); tween(1.5, t => { fn(t); uSun.value.copy(DAY).lerp(V(.1, .75, -.6), Math.sin(t * Math.PI) * .8).normalize(); sun(); wall.sync(); }, () => { S.busy = false; uSun.value.copy(DAY); sun(); next(); }); };
function leave(go) { // write down the result. What you skipped stays skipped: the wall keeps every mistake
  const id = at(), m = S.mark; m[id] = progress(); const on = () => { wall.sync(); go(); };
  if (id === 'plug' && !S.out) { plug.visible = false; S.out = true; }
  if (id === 'scrape') m.loose = wall.looseLeft(); if (id === 'brush') { m.dust = wall.dust(); }
  if (id === 'dry') { S.early = S.wet; wall.settle(m.dust ?? 0); return on(); }
  if (id === 'top') { m.proud = wall.bump(); return later('The second layer dries. Two hours later.', t => wall.dry(t * 4), () => { wall.settle(0); wall.sink(clamp(S.early * 1.3, 0, 1)); m.sank = S.early > .12; on(); if (m.sank) say('The patch sank and cracked. The first layer was not dry.', true); }); }
  S.b = null; if (id === 'sand') { m.flat = wall.bump(); m.hollow = wall.hollow(); wall.clean(); } on();
}
$('next').onclick = () => { if (S.busy) return; endAct(); leave(() => S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1)); };
let used = false;
function reset() {
  wall?.dispose(); tweens.length = 0; act = null; fall.clear(); Object.assign(S, { step: 0, busy: false, mark: {}, turns: 0, spin: 0, ext: 0, phase: 0, yank: false, tight: false, out: false, tore: false, hours: 0, early: 0, wet: 1, runs: [], sanded: 0 }); wall = new Wall(); plug.visible = true; plug.position.set(0, 0, 0); uSun.value.copy(DAY); uWin.value = 1; key.intensity = 3.6; sun(); uni.uWetPaint.value = 0; for (const k in tools) tools[k].visible = false;
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; S.guided = guided; S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { const v = STEPS[S.step].view; cam.tt > .9 ? view(v.t, v.az, v.zoom, 0, cam.to.z) : view(1.18, 1.05, Math.min(cam.tz, .75), 0, cam.to.z); };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict: a torch held against the wall shows every bump ----------
const ranks = [[90, 'Invisible mender', 'Hang the picture anywhere. Nobody will ever know.'], [75, 'Deposit saver', 'The landlord would have to look very hard.'], [55, 'Weekend fixer', 'Fine from the sofa. Up close, there is a story.'], [35, 'Hang a picture over it', 'It is filled. It is also visible.'], [0, 'The hole won', 'There may be more hole than before.']];
let result;
const torch = (on, sec = 1.4) => { const a = uSun.value.clone(), b = on ? TORCH : DAY, i = key.intensity, w = uWin.value; tween(sec, t => { const e = ease(t); uSun.value.copy(a).lerp(b, e).normalize(); key.intensity = lerp(i, on ? 7 : 3.6, e); uWin.value = lerp(w, on ? 0 : 1, e); sun(); }); };
function verdict() {
  const m = S.mark, soft = (v, a = .2, b = .95) => clamp(((v || 0) - a) / (b - a), 0, 1), pct = v => Math.round((v || 0) * 100); S.time = (performance.now() - S.t0) / 1000; for (const r of S.runs) { r.z = r.end; wall.drop(r.x, r.z0, r.z, r.w); } wall.sync();
  const f = m.flat || { high: 9, low: -9 }, done = m.hollow < .1, off = Math.max(f.high - .1, -f.low - .12, 0), flat = Math.round(25 * clamp(1 - (off - .08) / .9, 0, 1) * (1 - soft(m.hollow, .02, .5)));
  const parts = { plug: Math.round(m.plug < 1 ? 0 : (S.yank ? 3 : 10) + (S.tight ? 0 : 5)), prep: Math.round(8 * soft(m.scrape) + 7 * soft(m.brush, .2, .88)), fill: Math.round(12 * soft(m.fill, .15, .92) + (m.fill > .5 ? 8 * (1 - soft(S.early, .06, .6)) : 0) + 5 * soft(m.top, .3, .97)), flat, paint: Math.round(8 * soft(m.prime, .2, .93) + 12 * soft(m.paint, .2, .95) * (1 - .25 * S.runs.length)) };
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1], done };
  show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; for (const k in tools) tools[k].visible = false; view(.34, .1, portrait() ? .62 : .8, 0, .4); tween(1.2, t => { uni.uWetPaint.value = 1 - t; });
  $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const rows = [
    ['plug', 'Plug out', 15, m.plug < 1 ? 'The plug was skipped.' : S.yank ? 'It came out too fast and broke the plaster.' : S.tight ? 'Out clean, but the screw went in too far and jammed it.' : 'Slow and straight. The hole stayed small.'],
    ['prep', 'Edges and dust', 15, `${pct(m.scrape)}% of the loose paint scraped off, ${pct(m.brush)}% of the dust brushed out.`],
    ['fill', 'Two dry layers', 25, m.fill < .5 ? 'The hole was never properly packed.' : S.early > .12 ? 'The first layer was still wet, so the patch sank.' : m.top < .9 ? 'Packed and dry, but the top layer missed a bit.' : 'Packed deep, dried through, then topped up.'],
    ['flat', 'Flat to the wall', 25, m.hollow > .1 ? 'There is still a hollow where the hole was.' : off < .09 ? 'Level. The torch finds nothing.' : f.high - .1 > -f.low - .12 ? `Still ${f.high.toFixed(1)} mm proud of the wall.` : `Sanded into a ${(-f.low).toFixed(1)} mm dip.`],
    ['paint', 'Primer and paint', 20, `${pct(m.prime)}% primed and ${pct(m.paint)}% painted${S.runs.length ? ', with a run in the paint' : ''}.`]];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { plug: S.yank ? 'Next time, pull the plug out slowly. Let it slide, not pop.' : 'Next time, stop at about three turns. Any more and the plug swells.', prep: 'Next time, scrape and brush until nothing moves. Filler only holds on to solid wall.', fill: S.early > .12 ? 'Next time, wait until the filler is white all over before the second layer.' : 'Next time, pack the hole nearly full first, then cover the whole patch with the second layer.', flat: f.high - .1 > -f.low - .12 && m.hollow < .1 ? 'Next time, keep sanding until the shadow is gone.' : 'Next time, leave the top layer a little high, and stop sanding the moment it is level.', paint: S.runs.length ? 'Next time, keep the roller moving. Two thin coats beat one thick one.' : 'Next time, prime every bit of white first, then roll past the edge of the patch.' };
  $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and find a real hole.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); tween(1.25, () => {}, () => { makeCard(); torch(true); });
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 patching a hole in a wall in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'wall', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap() { const hide = Object.values(tools).map(o => [o, o.visible]); hide.forEach(([o]) => { o.visible = false; }); const old = camera.up.clone(); camera.position.set(1.2, 33, -9); camera.up.set(0, 0, -1); camera.lookAt(0, 0, .9); const c = photo(camera, 960, 640); hide.forEach(([o, v]) => { o.visible = v; }); camera.up.copy(old); S.redraw = true; return c; }
async function makeCard() {
  const m = S.mark, c = await drawCard({ title: ['I patched a', 'hole in a wall'], after: snap(), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Patch a wall in 3D', lines: [`Fixed in ${clock(S.time)}`, result.parts.flat > 21 ? 'Flat under a torch' : m.hollow > .1 ? 'Still a bit of a hollow' : 'A bump, if you look', 'Can you beat me?'] }); end.card(c, result.total);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; let moving = !!act || tweens.length > 0 || S.busy || S.redraw; S.redraw = false;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (trail.length || over) moving = true; follow(); if (pull(dt)) moving = true; if (S.dryNow) { S.dryNow = false; S.wet = wall.dry(S.hours); moving = true; measure(); if (S.guided && !S.told && S.wet < .03) { S.told = true; sfx.ding(); say('White all over. It is ready, and look: it sank a little.'); } }
  for (const r of S.runs) if (r.z < r.end) { r.z = Math.min(r.end, r.z + dt * .9 * (.25 + (r.end - r.z) / 2)); if (r.end - r.z < .02) r.z = r.end; wall.drop(r.x, r.z0, r.z, r.w); moving = true; }
  if (wall.box) { wall.sync(); moving = true; } if (act?.dirty && now - (S.m || 0) > 90) { S.m = now; measure(); } if (fall.step(dt)) moving = true;
  if (S.screen !== 'verdict' && plug.visible && !S.busy) { screw.rotation.y = -S.turns * Math.PI * 2; screw.position.y = .95 - Math.min(S.turns, 6) * .13; plug.position.y = S.ext; }
  const k = 1 - Math.exp(-dt * 6); for (const [a, b] of [['az', 'tAz'], ['t', 'tt'], ['zoom', 'tz']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .004) { cam.at.lerp(cam.to, k); moving = true; } aim();
  const T = tool(); if (at() === 'plug' && S.screen === 'play' && !S.busy && !S.out) { const y = screw.position.y + S.ext + .29; if (!S.phase) { goal.pos.set(0, y, 0); goal.q.setFromEuler(E3.set(0, S.turns * -Math.PI * 2, Math.PI / 2)); T.position.copy(goal.pos); T.quaternion.setFromAxisAngle(V(0, 1, 0), -S.turns * Math.PI * 2).multiply(Q0); } else { goal.pos.y = y - .12; if (act?.type === 'pull') T.position.copy(goal.pos); } }
  if (goal.follow && !S.busy) { if (!T.position.equals(goal.pos)) moving = true; const f = Math.min(1, (now - goal.follow) / 110); T.position.lerp(f < 1 ? sq2.copy(goal.pos).setY(goal.pos.y + 4 * (1 - f)) : goal.pos, f); if (T.quaternion.angleTo(goal.q) > .004) { T.quaternion.slerp(goal.q, 1 - Math.exp(-dt * 24)); moving = true; if (at() !== 'plug') T.position.y += sunk(toolName(), T.position, T.quaternion, 0); } }
  else if (!S.busy && !(at() === 'plug' && !S.phase) && (T.position.distanceTo(goal.pos) > .01 || T.quaternion.angleTo(goal.q) > .004)) { // on the way back it first lifts off the wall, then comes down on the ledge
    const g = 1 - Math.exp(-dt * goal.k), far = Math.hypot(T.position.x - goal.pos.x, T.position.z - goal.pos.z), out = goal.pos.y + (at() === 'plug' ? 0 : Math.min(5, far * 1.2 + T.quaternion.angleTo(goal.q) * 3)), go = at() === 'plug' ? g : g * ss(.2, 2, T.position.y);
    T.position.set(lerp(T.position.x, goal.pos.x, go), lerp(T.position.y, out, g), lerp(T.position.z, goal.pos.z, go)); T.quaternion.slerp(goal.q, go); T.position.y += sunk(toolName(), T.position, T.quaternion, 0); moving = true;
  }
  if (goal.follow && T.visible) uni.uTool.value.copy(T.position); else uni.uTool.value.set(0, 60, 0); if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); if (!S.dark) draw(camera, moving, dt);
}
const Q0 = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
reset(); screw.position.y = .95; view(.36, .22, 1, 0, .8); Object.assign(cam, { t: cam.tt, az: cam.tAz, zoom: 1 }); cam.at.copy(cam.to); size(camera); aim(); await renderer.compileAsync(scene, camera); $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, tools, renderer, cam, get wall() { return wall; }, get act() { return act; }, setStep, leave, verdict, view, camera, THREE, goal, scene, progress, measure, begin, tweens, look, torch, uni, uSun, sun, key, uWin, spot, stage };
