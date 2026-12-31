// Hang a photo frame with adhesive strips: the nine steps, hands-on input, score and share card. Light and drawing are in set.js, everything you see in things.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, renderer, scene, size, draw, photo, look, TABLE, DAY, uSun, sun } from './set.js';
import { FW, FH, RAIL, DEEP, GAP, SL, RX, FLOOR, soil, upload, wipeAt, cleaned, dirt, damp, frame, uCrack, hook, screws, pairs, cloth, level, uBub, marks, bits, hug, furniture } from './things.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Every view: w and h are the cm that must fit, x and z the middle of the picture, yaw and pit how far you stand to the side
const WIDE = { w: 40, h: 104, x: 0, z: 14, yaw: -.2, pit: -.05 }, NEAR = { w: 42, h: 58, x: 0, z: 0, yaw: -.14, pit: -.04 }, BACK = { w: 41, h: 52, x: TABLE, z: 0, yaw: 0, pit: .16 };
const STEPS = [
  { id: 'spot', title: 'Pick the spot', view: WIDE,
    how: 'Get the middle of the picture to eye level, about 145 cm off the floor, and centre it on the furniture below. Mark the top corners with bits of tape.', first: 'Drag the frame over the middle of the sideboard, at eye level.', solo: 'Where would you hang it?', next: 'Mark it here' },
  { id: 'wipe', title: 'Wipe the wall', view: NEAR,
    how: 'Use rubbing alcohol on a clean cloth. Strips grip paint, not dust and finger marks. Household cleaners leave a film, so skip them.', first: 'Rub the cloth over the whole area until the marks are gone.', solo: 'Get the wall ready.' },
  { id: 'hook', title: 'Take off the old hook', view: BACK,
    how: 'The strips are only a few millimetres thick, so the back has to sit flat. Anything that sticks out will hold the frame off the wall.', first: 'Tap each screw to undo it.', solo: 'Get the back flat.' },
  { id: 'stick', title: 'Click the strips, stick them on', view: BACK,
    how: 'Press two strips together until they click, then stick the pair on the wood, tab pointing down. One pair near each top corner, one lower on each side.', first: 'Drag a pair onto the wood at the side, or just tap it.', solo: 'Four pairs. Think about where the weight hangs.' },
  { id: 'peel', title: 'Peel off the liners', view: BACK,
    how: 'The blue liner covers the glue that grips the wall. Peel all four, and keep your fingers off the sticky side.', first: 'Drag a blue liner up, or just tap it.', solo: 'Get the glue ready.' },
  { id: 'level', title: 'Level it', turn: true, view: { ...NEAR, h: 60, z: -2, yaw: 0, pit: 0 },
    how: 'Rest a spirit level on top. When the bubble sits between the two lines, the frame is level. Do this now, because once it touches the wall it is stuck.', first: 'Drag the frame up to the tape, then use the slider to centre the bubble.', solo: 'Line it up with your tape, then get the bubble in the middle.', next: 'Put it on the wall' },
  { id: 'press', title: 'Press for 30 seconds', view: NEAR,
    how: 'The glue needs firm pressure to grip. Press over each strip for a full 30 seconds. Time runs faster here.', first: 'Press and hold over each strip until the ring is full.', solo: 'Make it grip.' },
  { id: 'off', title: 'Take it off again', view: NEAR,
    how: 'It feels wrong, but the pack says so. Pull the bottom away first and the pairs unclick, leaving half of each on the wall. Then press each of those for 30 seconds.', first: 'Drag the bottom of the frame up, or just tap it, to unclick it.', solo: 'One more thing before you leave it.' },
  { id: 'wait', title: 'Wait an hour, then click it back', view: NEAR, next: 'Get my verdict',
    how: 'The glue gets stronger as it sits, so give it an hour with no weight on it. Then line the frame up with the strips and press until every pair clicks.', first: 'Press and hold anywhere to let an hour go by.', solo: 'Finish the job.' },
];
const S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, g: { x: 0, z: 0, r: 0, lift: 0, pit: 0 }, m: { x: 0, z: 0 }, mark: {} }, at = () => STEPS[S.step].id; let act = null;
const camera = new THREE.PerspectiveCamera(20, 1, 20, 1600), cam = { v: { ...WIDE }, to: { ...WIDE }, zoom: 1, tz: 1 };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02;
new ResizeObserver(() => { if (size(camera)) S.redraw = true; }).observe(stage);
function aim() {
  const f = Math.tan(camera.fov * Math.PI / 360), v = cam.v, d = Math.max(v.h / 2 / f, v.w / 2 / (f * camera.aspect)) * cam.zoom, c = Math.cos(v.pit);
  camera.up.set(0, 0, -1); camera.position.set(v.x + Math.sin(v.yaw) * c * d, Math.cos(v.yaw) * c * d, v.z + Math.sin(v.pit) * d); camera.lookAt(v.x, 0, v.z); camera.updateMatrixWorld();
}
const view = (v, now) => { cam.to = { ...v }; cam.tz = 1; if (now) { cam.v = { ...v }; cam.zoom = 1; } };
function frameUp(now) { const v = { ...STEPS[S.step].view }; if (portrait() && STEPS[S.step].id === 'level') { v.w = 45; v.z = -6; } if (v.x < 100 && S.step) { v.x += S.m.x; v.z += S.m.z; } view(v, now); }
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
// The picture always leaves and comes back over the top, and stays this far from the middle, so it never meets the lamp or the books
const SIDE = 15.5, LOW = 25.4, low = () => at() === 'spot' ? 21 : LOW; // LOW keeps a tilted corner off the sideboard
// Going between the wall and the table is a blink, not a flight across the room
function blink(then) { if (S.dim) return then(); S.busy = true; const b = $('blink'); tween(.2, t => { b.style.opacity = t; }, () => { S.dim = true; then(); S.dim = false; aim(); tween(.28, t => { b.style.opacity = 1 - t; }, () => { S.busy = false; measure(); }); }); }

// ---------- where the frame is ----------
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), pv = V(0, 0, 0);
function place() { // hinged at its top edge, so the bottom can come off the wall first
  const g = S.g; if (S.table) { frame.position.set(TABLE, DEEP + .08, 0); frame.rotation.set(0, 0, Math.PI); hug.position.set(TABLE, .07, .15); hug.rotation.y = 0; hug.material.uniforms.s.value.w = .75; hug.visible = frame.visible; return; }
  qa.setFromAxisAngle(Y, -g.r); qb.setFromAxisAngle(X, -g.pit); frame.quaternion.copy(qa).multiply(qb); pv.set(0, 0, -FH / 2); const top = pv.clone().applyQuaternion(qa), sw = pv.applyQuaternion(frame.quaternion); frame.position.set(g.x, GAP + g.lift, g.z).add(top).sub(sw);
  hug.position.set(g.x - g.lift * .3, .03, g.z + g.lift * .3); hug.rotation.y = -g.r; hug.visible = frame.visible; hug.material.uniforms.s.value.w = .62 * clamp(1 - g.lift / 5, 0, 1) * (1 - clamp(g.pit * 3, 0, .8));
  if (level.visible) { level.quaternion.copy(qa); level.position.set(0, .45, -FH / 2 - 1.37).applyQuaternion(qa).add(V(g.x, GAP + g.lift, g.z)); }
}
const deg = r => r * 180 / Math.PI, bubble = () => clamp(-deg(S.g.r) * .62, -1.75, 1.75);
const onWall = p => frame.localToWorld(V(p.x, 0, p.z)); // where a strip is, on the wall

// ---------- strips ----------
const spread = i => (i - 1.5) * 7 - 1.15;
function lay(p, i) { scene.add(p.g); p.g.add(p.b); p.stuck = p.clicked = p.off = false; p.press = p.press2 = 0; p.snap = false; p.g.position.set(TABLE + spread(i), DEEP + .08 - .42, 2.5); p.g.rotation.set(0, 0, 0); p.g.visible = true; p.b.position.set(2.3, GAP, 0); p.b.rotation.set(0, 0, Math.PI); p.liner.m.visible = false; p.liner.m.position.set(0, GAP + .012, -.05); p.liner.m.rotation.set(0, 0, 0); p.liner.bend(0); p.peeled = false; }
function clickPair(p) { if (p.clicked) return; p.clicked = true; tween(.2, t => { const k = ease(t); p.b.position.set(2.3 * (1 - k), GAP * (1 - k) + Math.sin(k * Math.PI) * 1.1, 0); p.b.rotation.z = Math.PI * (1 - k); }, () => { p.b.rotation.z = 0; p.b.position.set(0, 0, 0); p.liner.m.visible = true; sfx.thunk(); navigator.vibrate?.(10); }); }
const TARGETS = [[-1, -FH / 2 + SL / 2 + 1.1], [1, -FH / 2 + SL / 2 + 1.1], [-1, 9], [1, 9]], ZM = FH / 2 - SL / 2 - .3;
const open_ = () => TARGETS.filter(([s, z]) => !pairs.some(p => p.stuck && Math.sign(p.wx) === s && Math.abs(p.wz - z) < 7));
function rail(x, z) { // the nearest place on the wood at the sides, or nothing
  const s = Math.sign(x) || 1; if (Math.abs(Math.abs(x) - RX) > 4.6 || Math.abs(z) > FH / 2 + 4) return null; z = clamp(z, -ZM, ZM); if (S.guided) for (const [ts, tz] of open_()) if (ts === s && Math.abs(tz - z) < 5) z = tz; return { x: s * RX, z };
}
function drop(p, r = rail(p.g.position.x - TABLE, p.g.position.z)) {
  const from = p.g.position.clone(); S.busy = true;
  if (r) { for (const o of pairs) if (o !== p && o.stuck && Math.sign(o.wx) === Math.sign(r.x) && Math.abs(o.wz - r.z) < SL + .3) { r.z = o.wz + (r.z >= o.wz ? 1 : -1) * (SL + .3); if (Math.abs(r.z) > ZM) r.z = o.wz - Math.sign(r.z) * (SL + .3); } }
  const to = r ? V(TABLE + r.x, DEEP + .085, r.z) : V(TABLE + spread(pairs.indexOf(p)) + 1.15, DEEP + .08 - .42, 2.5);
  tween(.2, t => p.g.position.lerpVectors(from, to, ease(t)), () => { S.busy = false; if (r) { p.stuck = true; p.wx = r.x; p.wz = r.z; frame.attach(p.g); sfx.thunk(); const n = open_().length, k = pairs.filter(q => q.stuck).length; if (S.guided) say(k < 4 ? ['', 'Good. Same again on the other side.', 'Top corners done. Now one lower on each side.', 'One more.'][k] || '' : n ? 'All on, but spread them out more.' : 'Four pairs, 7 kg between them. Plenty for this one.'); if (k === 4) sfx.ding(); } else if (S.guided) say('Stick it on the wood at the side, not on the board.'); measure(); });
}
function peelOff(p) { p.peeled = true; act = null; S.busy = true; sfx.whoosh(); const l = p.liner, s0 = l.s, m = l.m, b = m.position.clone(); tween(.6, t => { l.bend(lerp(s0, SL * 1.05, Math.min(1, t * 1.7))); const k = ease(clamp((t - .2) / .8, 0, 1)); m.position.set(b.x, b.y + 12 * k, b.z - 34 * k); m.rotation.x = k * .7; }, () => { m.visible = false; S.busy = false; const n = pairs.filter(q => q.stuck && !q.peeled).length; measure(); if (!n) { sfx.ding(); if (S.guided) say('All four are sticky. Do not touch them.'); } }); }

// ---------- rings that show where to put your finger (guided only) ----------
const P3 = V(0, 0, 0); const live = () => pairs.filter(p => p.stuck && p.peeled);
function hints() {
  const want = []; if (S.screen === 'play' && !S.busy && !act && S.guided) { const id = at(), g = S.g;
    if (id === 'spot' && spotOff() > 1) want.push([g.x, g.lift, g.z]); if (id === 'hook') hook.visible && screws.forEach(s => { if (s.turn < 1) want.push(s.getWorldPosition(P3).toArray()); }); if (id === 'stick') pairs.forEach(p => { if (!p.stuck) want.push([p.g.position.x + (p.clicked ? 0 : 1.15), DEEP, p.g.position.z]); }); if (id === 'peel') pairs.forEach(p => { if (p.stuck && !p.peeled) want.push(p.g.localToWorld(V(0, GAP, SL / 2 - 1.2)).toArray()); });
    if (id === 'level' && Math.hypot(g.x - S.m.x, g.z - S.m.z) > .5) want.push([g.x, g.lift, g.z + 5]); if (id === 'press') live().forEach(p => { if (p.press < 30) { const w = onWall({ x: p.fx, z: p.fz }); want.push([w.x, DEEP, w.z]); } });
    if (id === 'off') S.away ? live().forEach(p => { if (p.press2 < 30) want.push([p.at.x, .2, p.at.z]); }) : want.push(frame.localToWorld(V(0, DEEP, FH / 2 - 2)).toArray()); if (id === 'wait' && S.min >= 60) S.back ? live().forEach(p => { if (!p.snap) want.push([p.at.x, DEEP, p.at.z]); }) : want.push([g.x, g.lift, g.z]); }
  if (act?.type === 'strip') open_().forEach(([s, z]) => S.guided && want.push([TABLE + s * RX, DEEP, z]));
  const box = $('rings'); while (box.children.length < want.length) box.append(document.createElement('i')); while (box.children.length > want.length) box.lastChild.remove();
  want.forEach((p, i) => { const [x, y] = px(P3.set(...p)); box.children[i].style.left = x + 'px'; box.children[i].style.top = y + 'px'; });
}
const px = p => { p.project(camera); return [(p.x + 1) / 2 * stage.clientWidth, (1 - p.y) / 2 * stage.clientHeight]; };

// ---------- the cloth ----------
const goal = { pos: V(0, 0, 0), on: 0 };
function restCloth() { goal.on = 0; canvas.classList.remove('holding'); goal.pos.set(S.m.x + (portrait() ? 13 : 27), .1, Math.min(42, S.m.z + 20)); }

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0), fingers = new Map(); let pinch = 0, trail = [], over = null;
function spot(e, y = 0) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); aim(); ray.setFromCamera(ptr, camera); plane.constant = -y; return ray.ray.intersectPlane(plane, V(0, 0, 0)); }
const closest = (list, p, max) => { let b = null, d = max; for (const [o, x, z] of list) { const k = Math.hypot(p.x - x, (p.z - z) * .8); if (k < d) { d = k; b = o; } } return b; };
const onFrame = (p, m = 3, o = at() === 'wipe' ? S.m : S.g) => Math.abs(p.x - o.x) < FW / 2 + m && Math.abs(p.z - o.z) < FH / 2 + m;
canvas.addEventListener('pointerdown', e => {
  sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act || S.after) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return; const id = at(), p = spot(e, S.table ? DEEP : id === 'wipe' || S.away ? 0 : S.g.lift + DEEP); if (!p) return;
  if (id === 'spot' || id === 'level' || id === 'wait' && S.min >= 60 && !S.back && frame.visible) { if (onFrame(p)) act = { type: 'move', dx: S.g.x - p.x, dz: S.g.z - p.z, y: S.g.lift + DEEP }; return; }
  if (id === 'wipe') { if (onFrame(p, 9)) { act = { type: 'wipe', last: null }; work(e); } return; }
  if (id === 'hook') { const s = closest(screws.filter(s => hook.visible && s.turn < 1).map(s => { const w = s.getWorldPosition(V(0, 0, 0)); return [s, w.x, w.z]; }), p, 9); if (s) unscrew(s); return; }
  if (id === 'stick') { const s = closest(pairs.map(q => { const w = q.g.getWorldPosition(V(0, 0, 0)); return [q, w.x + (q.clicked ? 0 : 1.15), w.z]; }), p, 9); if (s) { clickPair(s); if (s.stuck) { s.stuck = false; scene.attach(s.g); measure(); } act = { type: 'strip', p: s, dx: s.g.position.x - p.x, dz: s.g.position.z - p.z, want: s.g.position.clone().setY(DEEP + 2.6) }; } return; }
  if (id === 'peel') { const s = closest(pairs.filter(q => q.stuck && !q.peeled).map(q => { const w = q.g.getWorldPosition(V(0, 0, 0)); return [q, w.x, w.z]; }), p, 40); if (s) { act = { type: 'peel', p: s, x: p.x, z: p.z, s0: s.liner.s, want: s.liner.s }; } return; }
  if (id === 'off' && !S.away) { if (onFrame(p)) { if (p.z < S.g.z - 4) say('Always from the bottom. Pulling at the top can drag the strips off the wall.'); act = { type: 'tilt', z: p.z, p0: S.g.pit, want: S.g.pit }; } return; }
  if (id === 'press' || id === 'off') { const k = id === 'press' ? 'press' : 'press2', s = closest(live().map(q => { const w = id === 'press' ? onWall({ x: q.fx, z: q.fz }) : q.at; return [q, w.x, w.z, q]; }).filter(o => o[0][k] < 30), p, 60); if (s) { act = { type: 'hold', p: s, k, e: { clientX: e.clientX, clientY: e.clientY } }; sfx.thunk(); } else if (!live().length) say('Nothing grips, because the blue liners are still on. Go back and peel them.', true); return; }
  if (id === 'wait') { if (S.min < 60) act = { type: 'time', e: { clientX: e.clientX, clientY: e.clientY } }; else if (S.back) { const s = closest(live().filter(q => !q.snap).map(q => [q, q.at.x, q.at.z]), p, 60); if (s) snapIn(s); } }
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (f && act && !act.far) { f.x0 ??= f.x; f.y0 ??= f.y; if (Math.hypot(e.clientX - f.x0, e.clientY - f.y0) > 9) act.far = true; }
  if (f && act?.type === 'look') { const n = fingers.size; cam.to.yaw = clamp(cam.to.yaw - (e.clientX - f.x) * .005 / n, -1.05, 1.05); cam.to.pit = clamp(cam.to.pit - (e.clientY - f.y) * .004 / n, S.table ? -.2 : -.5, S.table ? 1 : .35); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .4, 1.3); pinch = d; } return; }
  if (act && f) for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) trail.push({ clientX: ev.clientX, clientY: ev.clientY });
  else if (!act && S.screen === 'play' && e.pointerType === 'mouse') over = { clientX: e.clientX, clientY: e.clientY };
});
function follow() { // moves are handled once per drawn frame
  if (trail.length && act) { const n = Math.min(10, trail.length), t = trail; trail = []; for (let i = 1; i <= n && act; i++) work(t[Math.round(i * t.length / n) - 1]); }
  if (over && !act && S.screen === 'play' && !S.busy && at() === 'wipe') { const p = spot(over); onFrame(p, 8) ? hover(p, 1.2) : goal.on && restCloth(); } over = null;
}
const hover = (p, y) => { goal.pos.set(p.x, y, Math.min(44.5, p.z)); if (!goal.on) { goal.on = performance.now(); canvas.classList.add('holding'); } };
function work(e) {
  const a = act;
  if (a.type === 'move') { const p = spot(e, a.y), hx = at() === 'spot' ? SIDE : 30; let x = p.x + a.dx, z = p.z + a.dz; const [tx, tz, pull] = at() === 'spot' ? [0, 0, S.guided ? 1.6 : .35] : [S.m.x, S.m.z, S.guided ? 1.3 : .3]; if (Math.abs(x - tx) < pull) x = tx; if (Math.abs(z - tz) < pull) z = tz; a.want = { x: clamp(x, tx - hx, tx + hx), z: clamp(z, -34, low()) }; return; }
  if (a.type === 'wipe') { const p = spot(e); if (!a.last) a.last = p.clone(); const d = Math.hypot(p.x - a.last.x, p.z - a.last.z), n = Math.max(1, Math.ceil(d / 1.5)); for (let i = 1; i <= n; i++) wipeAt(lerp(a.last.x, p.x, i / n), lerp(a.last.z, p.z, i / n), 5.4, Math.min(2.2, d / n)); a.last.copy(p); hover(p, .06); S.up = true; sfx.slice(clamp(d * .08, .05, .4), true); return; }
  if (a.type === 'strip') { const p = spot(e, DEEP), r = rail(p.x + a.dx - TABLE, p.z + a.dz); a.want.set(r ? TABLE + r.x : p.x + a.dx, DEEP + (r ? 1 : 2.6), r ? r.z : p.z + a.dz); return; }
  if (a.type === 'peel') { const p = spot(e, DEEP); a.want = clamp(a.s0 + Math.max(a.z - p.z, Math.hypot(p.x - a.x, p.z - a.z) * .75) * .8, a.p.liner.s, SL); return; }
  if (a.type === 'tilt') { const p = spot(e, DEEP); a.want = clamp(a.p0 + (a.z - p.z) / 34, 0, .8); return; }
  if (a.e) a.e = { clientX: e.clientX, clientY: e.clientY };
}
function unscrew(s) { S.busy = true; const t0 = s.turn, k = Math.min(1, t0 + .5), y = s.position.y; sfx.slice(.5, true); tween(.45, t => { s.turn = lerp(t0, k, ease(t)); s.rotation.y = s.turn * 9; s.position.y = -.17 - s.turn * .8; if (Math.random() < .3) sfx.slice(.4, true); }, () => { S.busy = false; if (s.turn >= 1) { sfx.plop(); s.visible = false; if (screws.every(q => q.turn >= 1)) hookAway(); else if (S.guided) say('One out. Now the other.'); } else if (S.guided && t0 === 0) say('Loose. Once more.'); measure(); }); }
function hookAway() { S.busy = true; sfx.whoosh(); const p = hook.position.clone(); tween(.7, t => { const k = ease(t); hook.position.set(p.x + k * 5, p.y - k * 9, p.z - k * 24); hook.rotation.y = k * 1.6; }, () => { hook.visible = false; S.busy = false; sfx.ding(); measure(); if (S.guided) say('Flat. Keep the hook in case you want to nail it up one day.'); }); }
function snapIn(p) { p.snap = true; sfx.thunk(); navigator.vibrate?.(20); const l = live(), n = l.filter(q => q.snap).length, a = S.g.lift; S.busy = true; tween(.16, t => { S.g.lift = lerp(a, .5 * (1 - n / l.length), t); place(); }, () => { S.busy = false; measure(); if (n === l.length) { sfx.ding(); if (S.guided) say('Click. That is on the wall for good, until you want it off.'); } }); }

// ---------- things that run every frame while you hold ----------
function ring(e, k, text) { const h = $('hold'); h.hidden = !e; if (!e) return; const b = stage.getBoundingClientRect(); h.style.left = clamp(e.clientX - b.left, 56, b.width - 56) + 'px'; h.style.top = clamp(e.clientY - b.top - 74, 124, b.height) + 'px'; h.querySelector('.go').style.strokeDasharray = k * 100 + ' 100'; h.querySelector('b').textContent = text; }
function running(dt) {
  const a = act; if (!a) return false; const g = S.g, k = 1 - Math.exp(-dt * 20);
  if (a.type === 'move' && a.want) { g.x = lerp(g.x, a.want.x, k); g.z = lerp(g.z, a.want.z, k); if (Math.abs(g.x - a.want.x) + Math.abs(g.z - a.want.z) < .02) { g.x = a.want.x; g.z = a.want.z; } place(); return true; }
  if (a.type === 'strip') { a.p.g.position.lerp(a.want, k); return true; }
  if (a.type === 'peel') { const l = a.p.liner, s = l.s; l.bend(lerp(s, a.want, k)); if (l.s - s > .02) sfx.slice(.3, true); if (l.s > SL * .45) peelOff(a.p); return true; }
  if (a.type === 'tilt') { const o = g.pit; g.pit = lerp(o, a.want, k); for (const [lim, z] of [[.1, 1], [.26, 0]]) if (o < lim && g.pit >= lim && !S['rip' + z]) { S['rip' + z] = true; sfx.thunk(); navigator.vibrate?.(15); } place(); if (g.pit > .34) takeAway(); return true; }
  if (a.type === 'hold') { const p = a.p; p[a.k] = Math.min(30, p[a.k] + dt * 14); ring(a.e, p[a.k] / 30, p[a.k] >= 30 ? 'Done' : Math.ceil(30 - p[a.k]) + ' s'); if (at() === 'press') { S.g.lift = .12 * (1 - Math.min(...[1, ...live().map(q => q.press / 30)])); place(); } if (p[a.k] >= 30) { sfx.plop(); navigator.vibrate?.(20); act = null; ring(null); measure(); const left = live().filter(q => q[a.k] < 30).length; if (!left) { sfx.ding(); if (S.guided) say(a.k === 'press' ? 'Gripped. Most people stop here, and that is why frames fall.' : 'Now leave them alone for an hour.'); } } return true; }
  if (a.type === 'time') { S.min = Math.min(60, S.min + dt * 20); ring(a.e, S.min / 60, Math.floor(S.min) + ' min'); daylight(S.min / 60); if (S.min >= 60) { act = null; ring(null); hourUp(); } return true; }
}
function lever() { const g = S.g, s = g.pit; S.busy = true; let n = 0; tween(.7, t => { g.pit = lerp(s, .36, ease(t)); if (t > .3 + n * .4 && n < 2) { n++; sfx.thunk(); } place(); }, takeAway); }
const LATE = V(.60, .52, -.60).normalize(); function daylight(t) { uSun.value.copy(DAY).lerp(LATE, t).normalize(); sun(); S.redraw = true; }
function takeAway() { act = null; trail = []; S.busy = true; sfx.whoosh(); const g = S.g, a = { ...g }; S.rest = { x: a.x, z: a.z, r: a.r }; tween(.7, t => { const k = ease(t); g.lift = a.lift + 22 * k * k * k; g.z = a.z - 110 * k; g.pit = a.pit * (1 - k); place(); }, () => { S.busy = false; S.away = true; frame.visible = hug.visible = false; measure(); if (S.guided) say('Half of each pair stayed put. Press each one for 30 seconds.'); }); }
function hourUp() { sfx.ding(); measure(); if (!S.away) return; comeBack(() => { if (S.guided) say('An hour has gone by. Drag the frame back over the strips.'); }); }
function comeBack(done) { const g = S.g, r = S.rest; frame.visible = true; S.away = false; S.busy = true; g.r = r.r; g.pit = 0; const p = portrait(), tx = r.x + (p ? 3.5 : 11), tz = Math.min(LOW, r.z + 5); tween(.7, t => { const k = 1 - ease(t); g.x = tx; g.z = tz - 90 * k; g.lift = 2.5; place(); }, () => { S.busy = false; measure(); done?.(); }); }
function endAct() {
  follow(); const a = act; act = null; trail = []; ring(null); if (!a) return; sfx.quiet(); const id = at(), g = S.g;
  if (a.type === 'move') { if (a.want && a.far) { g.x = a.want.x; g.z = a.want.z; place(); } if (id === 'wait') { const near = !a.far || Math.hypot(g.x - S.rest.x, g.z - S.rest.z) < (S.guided ? 4.5 : 2); if (near) { const o = { ...g }; S.busy = true; tween(.25, t => { g.x = lerp(o.x, S.rest.x, t); g.z = lerp(o.z, S.rest.z, t); g.lift = lerp(o.lift, .5, t); place(); }, () => { S.busy = false; S.back = true; sfx.slice(.1, true); measure(); if (S.guided) say('Lined up. Press each side until it clicks.'); }); } else if (S.guided) say('Closer. Get it right over the strips.'); } }
  if (a.type === 'strip') { const o = !a.far && open_()[0]; o ? drop(a.p, { x: o[0] * RX, z: o[1] }) : drop(a.p); } if (a.type === 'peel') { const l = a.p.liner, s = l.s; if (!a.far) peelOff(a.p); else if (!a.p.peeled) tween(.25, t => l.bend(s * (1 - t))); } if (a.type === 'tilt' && !a.far) lever(); else if (a.type === 'tilt') { const s = g.pit; S.rip1 = S.rip0 = false; tween(.25, t => { g.pit = s * (1 - t); place(); }); }
  if (a.type === 'hold' && S.guided && a.p[a.k] < 28) say('Keep holding. 30 seconds each.'); if (a.type === 'time' && S.min < 60 && S.guided) say('Not yet. The hour matters most.');
  measure(); if (!S.guided || S.told) return; if (id === 'wipe') { const p = progress(); if (p >= 1) { S.told = true; sfx.ding(); say('Clean. The damp patch dries in a minute.'); } else if (p > .7) say('Nearly. Look at the corners.'); } if (id === 'spot') say(spotTip()); if (id === 'level') say(levelTip());
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else { endAct(); if (at() === 'wipe' && e.pointerType !== 'mouse') restCloth(); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerleave', () => { over = null; if (!act && S.screen === 'play' && at() === 'wipe') restCloth(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .4, 1.3); }, { passive: false });
addEventListener('keydown', e => { if (S.screen !== 'play' || S.busy || !['spot', 'level'].includes(at())) return; const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || e.target === slide) return; e.preventDefault(); const n = e.shiftKey ? 2 : .25; { const w = at() === 'spot' ? SIDE : 44; S.g.x = clamp(S.g.x + k[0] * n, -w, w); }; S.g.z = clamp(S.g.z + k[1] * n, -34, low()); place(); measure(); S.redraw = true; });

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5600); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, plural = (n, w) => `${n || 'No'} ${w}${n === 1 ? '' : 's'}`, count = f => pairs.filter(f).length;
const spotOff = (g = S.g) => Math.max(0, Math.abs(g.x) - 1) + Math.max(0, Math.abs(g.z) - 5), high = g => Math.round(145 - g.z);
const spotTip = () => { const g = S.g; return Math.abs(g.x) > 1 ? (g.x > 0 ? 'Further left, to line up with the sideboard.' : 'Further right, to line up with the sideboard.') : g.z > 5 ? 'A bit higher. You should look straight at the middle.' : g.z < -5 ? 'A bit lower. You should not have to look up.' : 'Centred and at eye level. Mark it.'; };
const markOff = () => Math.hypot(S.g.x - S.m.x, S.g.z - S.m.z), levelTip = () => markOff() > .6 ? 'Bring the top corners up to the tape.' : Math.abs(deg(S.g.r)) > .25 ? `The ${S.g.r > 0 ? 'right' : 'left'} side is low. Use the slider.` : 'Level, and on the marks. Put it on the wall.';
const spreadOf = () => { const p = pairs.filter(q => q.stuck); let v = 0; for (const s of [-1, 1]) { const m = p.filter(q => Math.sign(q.wx) === s); if (m.some(q => q.wz < -10)) v += .3; if (m.some(q => q.wz > 0)) v += .2; } return v; };
const sum = k => { const l = pairs.filter(p => p.stuck); return l.length ? l.reduce((a, p) => a + (p.peeled ? p[k] : 0), 0) / l.length / 30 : 0; };
function progress(id = at()) {
  const g = S.g; return id === 'spot' ? (spotOff() < .01 ? 1 : clamp(1 - spotOff() / 24, 0, .95)) : id === 'wipe' ? clamp(cleaned(S.m.x, S.m.z) / .9, 0, 1) : id === 'hook' ? (hook.visible ? (screws[0].turn + screws[1].turn) * .45 : 1) : id === 'stick' ? count(p => p.stuck) / 4 : id === 'peel' ? count(p => p.stuck && p.peeled) / Math.max(1, count(p => p.stuck)) : id === 'level' ? (markOff() <= .6 && Math.abs(deg(g.r)) <= .25 ? 1 : clamp(1 - markOff() / 20 - Math.abs(deg(g.r)) / 8, 0, .95)) : id === 'press' ? sum('press') : id === 'off' ? (S.away ? .3 + .7 * sum('press2') : clamp(g.pit, 0, .3)) : S.min / 60 * .6 + (S.gone ? S.back ? .1 + .3 * live().filter(p => p.snap).length / Math.max(1, live().length) : 0 : S.min >= 60 ? .4 : 0);
}
function measure() {
  if (S.screen !== 'play') return; const st = STEPS[S.step], id = st.id, p = clamp(progress(), 0, 1), ok = p >= .999, d = Math.abs(deg(S.g.r));
  $('what').textContent = { spot: 'Middle', wipe: 'Wall', hook: 'Back', stick: 'Stuck on', peel: 'Peeled', level: 'Tilt', press: 'Pressed', off: S.away ? 'Pressed' : 'Frame', wait: S.min < 60 ? 'Waited' : 'Clicked' }[id];
  $('kg').textContent = { spot: high(S.g) + ' cm up', wipe: Math.round(clamp(cleaned(S.m.x, S.m.z) / .96, 0, 1) * 100) + '% clean', hook: hook.visible ? 'Hook on' : 'Flat', stick: count(q => q.stuck) + ' of 4', peel: count(q => q.stuck && q.peeled) + ' of ' + count(q => q.stuck), level: S.guided ? (d < .05 ? 'Level' : d.toFixed(1) + '°') : 'By eye', press: live().filter(q => q.press >= 30).length + ' of ' + count(q => q.stuck), off: S.away ? live().filter(q => q.press2 >= 30).length + ' of ' + live().length : 'On the wall', wait: S.min < 60 ? Math.floor(S.min) + ' min' : S.gone ? live().filter(q => q.snap).length + ' of ' + live().length : 'All' }[id];
  $('bar').hidden = !S.guided || !!st.turn; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', ok ? 100 : Math.floor(p * 100));
  $('next').textContent = S.guided && !blocked() && !ok && id !== 'spot' && id !== 'level' ? 'Do it for me' : blocked() ? 'Go back and peel them' : st.next || 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok && !blocked()); $('vial').firstElementChild.style.translate = clamp(-deg(S.g.r) * 13, -58, 58) + 'px 0'; uBub.value = bubble();
}
const slide = $('depth'); slide.oninput = () => { const v = Math.abs(+slide.value) < (S.guided ? .3 : .06) ? 0 : +slide.value; S.g.r = v * Math.PI / 180; $('depthOut').textContent = S.guided ? v ? Math.abs(v).toFixed(1) + '°' : 'Level' : ''; place(); S.redraw = true; measure(); }; slide.onchange = () => { if (S.guided) say(levelTip()); };
function show(s) { S.screen = s; body.dataset.screen = s; if (size(camera)) S.redraw = true; }
const station = t => { S.table = t; sun(t ? TABLE : 0); };
function label(i) {
  S.step = i; S.told = false; idle = performance.now(); const st = STEPS[i]; $('prev').hidden = !i;
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = blocked() ? 'The blue liners are still on, so the glue cannot reach the wall. Go back, peel them off, and carry on from there.' : S.guided ? st.how : st.solo; $('depthBox').hidden = !st.turn; document.querySelector('.ctl').classList.toggle('cutting', !st.turn);
}
function setStep(i) {
  label(i); const st = STEPS[i], id = st.id, g = S.g;
  const go = () => { frameUp(true); if (S.guided) say(st.first); };
  if (id === 'spot') { const p = portrait(); g.x = p ? -11 : -SIDE; g.z = p ? 15 : 13; g.r = 0; g.lift = 2.4; frame.visible = true; place(); frameUp(); if (S.guided) say(st.first); }
  if (id === 'wipe') { S.busy = true; const a = { ...g }; bits.forEach((b, k) => { b.visible = true; b.scale.setScalar(.01); }); marks.position.set(S.m.x, 0, S.m.z); tween(.3, t => bits.forEach(b => b.scale.setScalar(.01 + .99 * ease(t))), () => { sfx.plop(); tween(.6, t => { const k = ease(t); g.z = a.z - 120 * k * k; place(); }, () => { frame.visible = false; place(); cloth.visible = true; restCloth(); cloth.position.copy(goal.pos).add(V(30, 2.5, 0)); S.busy = false; measure(); }); }); frameUp(); if (S.guided) say(st.first); }
  if (id === 'hook') blink(() => { station(true); cloth.visible = false; frame.visible = true; place(); go(); });
  if (id === 'stick') { pairs.forEach((p, k) => { p.g.visible = true; }); const y = pairs[0].g.position.y; pairs.forEach((p, k) => tween(.3 + k * .09, t => { p.g.position.y = y + 9 * (1 - ease(t)); })); frameUp(); if (S.guided) say(st.first); }
  if (id === 'peel') { frameUp(); if (S.guided) say(st.first); }
  if (id === 'level') blink(() => { station(false); damp.fill(0); upload(); pairs.forEach(p => { if (p.stuck) { p.fx = p.g.position.x; p.fz = p.g.position.z; } }); level.visible = true; const q = portrait(); Object.assign(g, { x: S.m.x + (q ? -2.5 : -9), z: Math.min(LOW, S.m.z + 6), r: .066, lift: 2.6, pit: 0 }); slide.value = 3.8; $('depthOut').textContent = S.guided ? '3.8°' : ''; place(); go(); });
  if (id === 'press') { frameUp(); if (S.guided) say(st.first); }
  if (id === 'off') { frame.updateMatrixWorld(true); live().forEach(p => { p.at = p.g.getWorldPosition(V(0, 0, 0)).setY(0); scene.attach(p.b); }); S.rest = { x: g.x, z: g.z, r: g.r }; frameUp(); if (S.guided) say(st.first); }
  if (id === 'wait') { S.gone = S.away; S.back = false; frameUp(); if (S.guided) say(st.first); }
  measure();
}
function tally(id) { const m = S.mark; m[id] = progress(id); if (id === 'wipe') m.clean = clamp(cleaned(S.m.x, S.m.z) / .9, 0, 1); if (id === 'stick') { m.spread = spreadOf(); m.count = count(p => p.stuck); } if (id === 'peel') m.peeled = progress(id); if (id === 'press') m.press = sum('press'); if (id === 'off') m.press2 = sum('press2'); if (id === 'wait') { m.wait = S.min / 60; m.click = S.gone ? live().filter(p => p.snap).length / live().length : 1; } }
function leave(go) { // write down the result. What you skipped stays skipped, and the wall shows it
  const id = at(), m = S.mark, g = S.g; tally(id);
  if (id === 'spot') { S.m = { x: g.x, z: g.z }; m.astray = spotOff(); m.high = high(g); return go(); }
  
  if (id === 'stick') { pairs.forEach(p => { if (!p.stuck) p.g.visible = false; }); return go(); }
  if (id === 'level') { const a = { ...g }, far = markOff() > 3; if (far) say('You left it off the marks, so it lands crooked.', true); level.visible && tween(.5, t => { level.position.z -= t * 4; level.position.y += t * 3; }, () => { level.visible = false; }); return tween(far ? .8 : .45, t => { const k = ease(t); if (far) { g.x = lerp(a.x, S.m.x + 2, k); g.z = lerp(a.z, S.m.z + 1.5, k); } g.lift = lerp(a.lift, .12, k); place(); }, () => { sfx.thunk(); m.tilt = Math.abs(deg(g.r)); m.miss = markOff(); m.skewR = g.r; go(); }); }
  if (id === 'press') { S.g.lift = 0; place(); return go(); }
  if (id === 'wait') { const seat = () => { const a = { ...g }, r = S.rest; tween(.3, t => { g.x = lerp(a.x, r.x, t); g.z = lerp(a.z, r.z, t); g.lift = lerp(a.lift, 0, t); place(); }, () => { sfx.thunk(); go(); }); }; return S.away ? comeBack(seat) : S.gone ? seat() : go(); }
  go();
}
// It lets go, drops, and ends up leaning on the sideboard with cracked glass
function crash(go) { S.fell = true; const g = S.g; if (S.table) { station(false); Object.assign(g, { x: S.m.x, z: S.m.z, r: 0, lift: .2, pit: 0 }); frame.visible = true; level.visible = false; place(); } live().forEach(p => { if (p.b.parent !== p.g) { p.g.add(p.b); p.b.position.set(0, 0, 0); p.b.rotation.set(0, 0, 0); } }); const a = { ...g }, end = 28.6, sx = clamp(a.x, -14, 14); view(WIDE); S.busy = true; tween(.55, t => { const k = t * t; g.z = lerp(a.z, end, k); g.x = lerp(a.x, sx, k); g.r = lerp(a.r, .0, k); g.pit = .16 * k; g.lift = .2; place(); }, () => { sfx.thunk(); sfx.ouch(); navigator.vibrate?.(60); uCrack.value = 1; S.busy = false; tween(.35, t => { g.pit = .16 + .03 * Math.sin(t * 9) * (1 - t); place(); }, go); }); }
// "Do it for me" (guided only): finishes the step properly, so the next one always works. It earns no points
function doIt(id) {
  const g = S.g, m = S.m; (S.mark.auto ??= {})[id] = true; $('coach').hidden = true;
  if (id === 'wipe') { S.busy = true; canvas.classList.remove('holding'); tween(1.5, t => { const k = t * 5, i = Math.min(4, Math.floor(k)), f = k - i, x = m.x - 15 + i * 7.6, z = m.z + (i % 2 ? 1 - 2 * f : 2 * f - 1) * 22; cloth.position.set(x, .06, z); goal.pos.copy(cloth.position); wipeAt(x, z, 6, 1.6); S.up = true; }, () => { S.busy = false; restCloth(); }); }
  if (id === 'hook') { screws.forEach(s => { s.turn = 1; s.visible = false; }); hookAway(); }
  if (id === 'stick') { const o = open_(); let k = 0; pairs.forEach(p => { if (p.stuck) return; let t = o.shift(); if (!t) return; const n = k++; clickPair(p); p.stuck = true; p.wx = t[0] * RX; p.wz = t[1]; const a = p.g.position.clone(), b = V(TABLE + p.wx, DEEP + .085, p.wz); tween(.35 + n * .18, q => { const e = ease(clamp((q * (.35 + n * .18) - n * .18) / .35, 0, 1)); p.g.position.lerpVectors(a, b, e); p.g.position.y += 3 * Math.sin(e * Math.PI); }, () => { frame.attach(p.g); sfx.thunk(); measure(); }); }); }
  if (id === 'peel') { S.busy = true; const l = pairs.filter(p => p.stuck && !p.peeled); l.forEach((p, i) => tween(.1 + i * .18, () => {}, () => { peelOff(p); S.busy = true; if (i === l.length - 1) tween(.7, () => {}, () => { S.busy = false; }); })); }
  if (id === 'press') { const a = g.lift; tween(.8, t => { live().forEach(p => { p.press = Math.max(p.press, 30 * t); }); g.lift = a * (1 - t); place(); }); }
  if (id === 'off') { const hold = () => tween(.8, t => live().forEach(p => { p.press2 = Math.max(p.press2, 30 * t); })); if (S.away) hold(); else { lever(); tween(1.55, () => {}, hold); } }
  if (id === 'wait') { const click = () => { S.busy = false; S.back = true; const a = { ...g }; tween(.5, t => { const k = ease(t); g.x = lerp(a.x, S.rest.x, k); g.z = lerp(a.z, S.rest.z, k); g.lift = lerp(a.lift, 0, k); place(); }, () => { live().forEach(p => { p.snap = true; }); sfx.thunk(); }); }, s = S.min; tween(1.6 * (1 - s / 60) + .05, t => { S.min = lerp(s, 60, t); daylight(S.min / 60); }, () => { S.away ? comeBack(click) : S.gone && click(); }); }
}
// Back: every step is remembered as you left it, so you can go back, fix it and carry on
let past = [];
function remember() { const v = o => o.position.clone(); past[S.step] = { s: { table: S.table, m: { ...S.m }, mark: { ...S.mark, auto: { ...S.mark.auto } }, min: S.min, away: S.away, gone: S.gone, back: S.back, rest: S.rest && { ...S.rest }, rip0: false, rip1: false }, g: { ...S.g, pit: 0 }, dirt: dirt.slice(), damp: damp.slice(), see: [frame, cloth, level, hook, ...bits].map(o => o.visible), screws: screws.map(s => [s.turn, s.visible, s.position.y, s.rotation.y]),
  pairs: pairs.map(p => ({ k: { stuck: p.stuck, clicked: p.clicked, peeled: p.peeled, press: p.press, press2: p.press2, snap: p.snap, wx: p.wx, wz: p.wz, fx: p.fx, fz: p.fz, at: p.at }, see: p.g.visible, on: p.stuck, pos: v(p.g), q: p.g.quaternion.clone(), wall: p.b.parent !== p.g && [v(p.b), p.b.quaternion.clone()] })) }; }
function goBack() {
  if (S.busy || S.after || tweens.length || !S.step) return; endAct(); if (S.busy || tweens.length) return; const i = S.step - 1, h = past[i]; if (!h) return;
  blink(() => {
    Object.assign(S, h.s, { m: { ...h.s.m }, mark: { ...h.s.mark } }); Object.assign(S.g, h.g); dirt.set(h.dirt); damp.set(h.damp); upload(); [frame, cloth, level, hook, ...bits].forEach((o, k) => { o.visible = h.see[k]; }); hook.position.set(0, 0, -FH / 2 + RAIL / 2); hook.rotation.y = 0; screws.forEach((s, k) => { [s.turn, s.visible, s.position.y, s.rotation.y] = h.screws[k]; }); daylight((S.min || 0) / 60); station(S.table);
    pairs.forEach((p, k) => { const o = h.pairs[k]; lay(p, k); Object.assign(p, o.k); (o.on ? frame : scene).add(p.g); p.g.position.copy(o.pos); p.g.quaternion.copy(o.q); p.g.visible = o.see; if (p.clicked) { p.b.rotation.set(0, 0, 0); p.b.position.set(0, 0, 0); p.liner.m.visible = !p.peeled; } if (o.wall) { scene.add(p.b); p.b.position.copy(o.wall[0]); p.b.quaternion.copy(o.wall[1]); } });
    if (STEPS[i].turn) { slide.value = deg(S.g.r); $('depthOut').textContent = S.guided ? S.g.r ? Math.abs(deg(S.g.r)).toFixed(1) + '°' : 'Level' : ''; } place(); label(i); if (STEPS[i].id === 'wipe') { restCloth(); cloth.position.copy(goal.pos); } frameUp(true); say(nudge()); measure();
  });
}
$('prev').onclick = goBack;
// What to do right now, in words. Shown again whenever nothing has happened for a while
const left = k => live().filter(p => p[k] < 30).length;
function nudge() {
  const id = at(); if (progress() >= .999 && id !== 'spot') return id === 'wait' ? 'All done. Get your verdict.' : id === 'level' ? levelTip() : 'Done. Go to the next step.';
  if (id === 'spot') return spotTip(); if (id === 'level') return levelTip(); if (id === 'wipe') return cleaned(S.m.x, S.m.z) > .6 ? 'Nearly. Rub the patches that are left, right into the corners.' : STEPS[1].first;
  if (id === 'press') return live().length ? `Press and hold on the frame, over a strip, until the ring fills. ${left('press')} to go.` : 'Go back and peel off the blue liners first.';
  if (id === 'off' && S.away) return `Press and hold each white strip until the ring fills. ${left('press2')} to go.`; if (id === 'wait' && S.min >= 60) return S.back ? 'Tap the frame over each strip until it clicks.' : 'Drag the frame back over the strips, or just tap it.'; return STEPS[S.step].first;
}
let idle = 0; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { idle = performance.now(); }, true);
function goBackTo(id) { const i = STEPS.findIndex(s => s.id === id); S.step = i + 1; goBack(); }
const blocked = () => at() === 'press' && !live().length;

$('next').onclick = () => { if (S.busy || S.after || tweens.length) return; endAct(); if (S.busy || tweens.length) return; if (blocked()) return goBackTo('peel'); const lock = S.step, id = at();
  if (id === 'stick' && !S.guided && !count(p => p.stuck)) return say('Put some strips on first. There is nothing to hold it up yet.', true);
  remember(); if (S.guided && !['spot', 'level'].includes(id) && progress() < .999) { S.lock = true; tally(id); doIt(id); measure(); S.after = () => { S.lock = false; if (S.step === lock) lock === STEPS.length - 1 ? verdict() : setStep(lock + 1); }; return; }
  leave(() => { if (S.step === lock && S.screen === 'play') S.fell || lock === STEPS.length - 1 ? verdict() : setStep(lock + 1); }); };
let used = false;
function reset() {
  tweens.length = 0; act = null; past = []; Object.assign(S, { after: null, lock: false, dim: false, step: 0, busy: false, mark: {}, m: { x: 0, z: 0 }, min: 0, away: false, gone: false, back: false, fell: false, rip0: false, rip1: false }); Object.assign(S.g, { x: 0, z: 0, r: 0, lift: 0, pit: 0 }); station(false); uCrack.value = 0; uSun.value.copy(DAY); sun(0); soil();
  hook.visible = true; hook.position.set(0, 0, -FH / 2 + RAIL / 2); hook.rotation.y = 0; screws.forEach(s => { s.turn = 0; s.visible = true; s.rotation.y = 0; s.position.y = -.17; }); pairs.forEach((p, i) => { lay(p, i); p.g.visible = false; }); bits.forEach(b => { b.visible = false; b.position.z = -FH / 2; b.position.y = 0; }); cloth.visible = level.visible = frame.visible = false; $('blink').style.opacity = 0; ring(null); place();
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; frame.visible = false; place(); S.guided = guided; S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { if (Math.abs(cam.to.yaw) > .6) frameUp(); else { cam.to.yaw = -.9; cam.tz = 1; } };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict: a night goes by ----------
const ranks = [[92, 'Gallery standard', 'Level, solid, and not one hole in the wall.'], [76, 'Straight enough for guests', 'Only you will know what you skipped.'], [56, 'Up, and mostly level', 'You will nudge it every time you walk past.'], [35, 'Living on borrowed time', 'It is up. Do not slam the door.'], [0, 'Heard it at 3 am', 'That crash was your photo.']];
let result;
function verdict() {
  const m = S.mark, n = live().length, press = ((m.press || 0) + (m.press2 || 0)) / 2, flat = m.hook >= 1, auto = m.auto || {}, own = m.peeled ?? 0, grip = n / 4 * (.35 + .65 * press); m.hold = n < 2 ? 0 : grip * .4 + (m.clean || 0) * .2 + (m.wait || 0) * .3 * (m.click < 1 ? .7 : 1) + (flat ? .1 : 0); S.time = (performance.now() - S.t0) / 1000; $('hold').hidden = true;
  if (!S.guided && !S.fell && m.hold < .5) { show('verdict'); S.busy = true; return crash(verdict); } const sag = !S.guided && !S.fell && m.hold < .82 && (m.wait || 0) < .95; if (sag && !m.sag) { m.sag = true; const a = { ...S.g }; tween(1.2, t => { S.g.r = a.r + .035 * ease(t); S.g.z = a.z + .5 * ease(t); place(); }); }
  const up = !S.fell, tilt = m.sag ? Math.abs(deg(m.skewR) + 2) : m.tilt || 0, parts = { level: up ? Math.round(25 * clamp(1 - (tilt - .25) / 2.6, 0, 1)) : 0, spot: up ? Math.round(10 * clamp(1 - m.astray / 14, 0, 1) * clamp(1.1 - m.miss / 8, 0, 1)) : 0, clean: Math.round(15 * (m.clean || 0)), strips: Math.round((flat ? 5 : 0) + 15 * (m.spread || 0) * own), press: Math.round(15 * press), wait: Math.round(15 * (m.wait || 0) * (m.click < 1 ? .7 : 1)) };
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]), drop = !up ? ranks[4] : S.guided && Object.keys(auto).length > 4 ? [0, 'Good view, no blisters', 'I did most of that one. Have a go yourself.'] : total < 35 ? ranks[3] : rank; result = { total, parts, rank: drop[1], tilt, up };
  show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; S.busy = false; view({ ...WIDE, h: up ? 88 : 104, w: 52, z: up ? 10 : 16, yaw: -.27, pit: -.05 }); bits.forEach((b, i) => { if (b.visible) tween(.6 + i * .15, t => { b.position.y = 14 * ease(t); b.position.z = -FH / 2 - 60 * ease(t); }, () => { b.visible = false; }); });
  $('rank').textContent = drop[1]; $('line').textContent = drop[2]; const gone = 'It fell off the wall, so there is nothing to measure.', sec = Math.round(press * 30);
  const rows = [
    ['level', 'Level', 25, !up ? gone : m.sag ? `One corner slipped overnight. It now leans ${tilt.toFixed(1)}°.` : tilt < .06 ? 'Dead level.' : `${tilt.toFixed(1)}° off.` + (tilt <= .25 ? ' Nobody can see that.' : tilt < 1 ? ' You can feel it more than see it.' : ' Everyone will see it.')],
    ['spot', 'In the right place', 10, !up ? gone : `The middle is ${m.high} cm off the floor` + (m.astray < .01 ? ', centred on the sideboard.' : m.high > 150 ? ', which is a bit high.' : m.high < 140 ? ', which is a bit low.' : ', but it is not centred on the sideboard.')],
    ['clean', 'Clean wall', 15, m.clean > .99 ? 'No dust between the glue and the paint.' : `${Math.round((m.clean || 0) * 100)}% wiped. The strips are partly stuck to dust.`],
    ['strips', 'Strips', 20, !m.count ? 'You never put any on.' : [flat ? 'Hook off, back flat.' : 'The old hook is still on, holding the frame off the wall.', n < m.count ? `${plural(m.count - n, 'liner')} left on, so ${m.count - n === 1 ? 'that one does' : 'those do'} nothing.` : m.spread > .99 ? 'Four pairs, well spread.' : m.count < 4 ? `Only ${plural(m.count, 'pair')}.` : 'They are bunched together, so the frame can swing.'].join(' ')],
    ['press', 'Pressed', 15, press > .99 ? '30 seconds each, on the frame and again on the wall.' : `About ${sec} seconds a strip, out of 30.` + ((m.press2 || 0) < .5 && m.press > .9 ? ' The strips on the wall were not pressed again.' : '')],
    ['wait', 'Waited', 15, m.wait >= 1 ? m.click < 1 ? 'You waited the hour, but not every pair clicked.' : 'A full hour, then every pair clicked.' : `${Math.round((m.wait || 0) * 60)} minutes out of 60. The glue had not set.`]];
  for (const [k, ids] of [['clean', ['wipe']], ['strips', ['hook', 'stick', 'peel']], ['press', ['press', 'off']], ['wait', ['wait']]]) if (ids.some(i => auto[i])) rows.find(q => q[0] === k)[3] = k === 'strips' || k === 'press' ? 'Part of this was done for you, so you only get points for your share.' : 'This was finished for you, so you only get points for your share.';
  $('parts').innerHTML = rows.map(([k, t, x, d]) => `<div class="part"><b>${t}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${d}</span></div>`).join('');
  const worst = rows.filter(([k]) => up || k !== 'level' && k !== 'spot').map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { level: m.sag ? 'Next time, give the glue its full hour before you hang the weight on it.' : 'Next time, use the level before the glue touches the wall. After that, it is too late.', spot: 'Next time, hang it for the person looking at it: middle at about 145 cm, centred on what is below.', clean: 'Next time, wipe the whole patch with rubbing alcohol, right into the corners.', strips: !flat ? 'Next time, take the old hook off so the back sits flat.' : n < (m.count || 4) ? 'Next time, check that every liner is off before you lift the frame.' : 'Next time, put one pair by each top corner and one lower on each side.', press: 'Next time, press every strip for a full 30 seconds, then again once the frame is off.', wait: 'Next time, wait the hour. It is what stops the 3 am crash.' };
  $('fix').textContent = worst[1] > .9 ? 'Nothing to fix. Go and hang your real one.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); up && sfx.ding(); end.score(total); tween(1.5, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 hanging a photo frame in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'frame', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap() { const v = cam.v, z = cam.zoom, h = [cloth, level, ...bits].map(o => [o, o.visible]); h.forEach(([o]) => { o.visible = false; }); cam.v = { ...WIDE, h: 88, w: 60, z: 14, yaw: -.27 }; cam.zoom = 1; camera.aspect = 1.5; aim(); const c = photo(camera, 960, 640); cam.v = v; cam.zoom = z; h.forEach(([o, s]) => { o.visible = s; }); size(camera); aim(); S.redraw = true; return c; }
async function makeCard() { const c = await drawCard({ title: result.up ? ['I hung this', 'with no drill'] : ['My photo fell', 'off the wall'], after: snap(), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Hang one in 3D', lines: [`Done in ${clock(S.time)}`, !result.up ? 'It fell overnight' : result.tilt < .06 ? 'Dead level' : `${result.tilt.toFixed(1)}° off level`, 'Can you beat me?'] }); end.card(c, result.total); }

// ---------- loop ----------
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; let moving = !!act || tweens.length > 0 || S.busy || S.redraw; S.redraw = false;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (trail.length || over) moving = true; follow(); if (running(dt)) moving = true; if (S.up) { upload(); S.up = false; } if (act && now - (S.q || 0) > 90) { S.q = now; measure(); }
  const k = 1 - Math.exp(-dt * 6); for (const i in cam.to) { const d = cam.to[i] - cam.v[i]; if (Math.abs(d) > (i === 'yaw' || i === 'pit' ? .0004 : .02)) { cam.v[i] += d * k; moving = true; } else cam.v[i] = cam.to[i]; } if (Math.abs(cam.tz - cam.zoom) > .0006) { cam.zoom += (cam.tz - cam.zoom) * k; moving = true; } else cam.zoom = cam.tz; aim();
  if (cloth.visible && !S.busy) { const d = cloth.position.distanceTo(goal.pos); if (d > .01) { cloth.position.lerp(goal.pos, goal.on ? Math.min(1, (now - goal.on) / 110) : 1 - Math.exp(-dt * 7)); moving = true; } }
  if (S.after && !S.busy && !tweens.length) { const f = S.after; S.after = null; f(); }
  if (S.screen === 'play' && !act && !S.busy && !S.after && $('coach').hidden && now - idle > (S.guided || blocked() ? 6000 : 20000)) { idle = now; say(nudge()); }
  if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); hints(); if (!S.dark) draw(camera, moving, dt);
}
reset(); frame.visible = true; bits.forEach(b => { b.visible = false; }); place(); view({ ...WIDE, h: 88, w: 46, z: 12, yaw: -.27 }, true); size(camera); aim(); pairs.forEach(p => { p.g.visible = true; }); cloth.visible = level.visible = true; await renderer.compileAsync(scene, camera); pairs.forEach(p => { p.g.visible = false; }); cloth.visible = level.visible = false; $('load').hidden = true; requestAnimationFrame(loop);
if (/[?&]debug/.test(location.search)) window.game = { S, cam, camera, scene, THREE, view, frame, pairs, place, look, tweens, progress, measure, setStep, begin, stage, hook, screws, cloth, level, live, TABLE, DEEP, onWall, bits, WIDE, NEAR, BACK, px: p => px(p.clone()), get act() { return act; } };
