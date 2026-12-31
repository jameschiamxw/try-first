// Fix a stuck zip: the seven steps, hands-on input, score and share card. The set is in set.js, everything on it in things.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, renderer, scene, size, draw, photo, look } from './set.js';
import * as T from './things.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const { uni, slider, pencil, tweezers, hint, loose, MOUTH } = T;
const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DOWN = 3.2, TOP = -8.5; // how far the slider runs in the last steps
const STEPS = [
  { id: 'find', stat: 'Yanks', title: 'Stop pulling and find the snag', view: { t: .42, az: .16, zoom: .62, z: -.5 },
    how: 'Every yank feeds more cloth into the slider. Let go of the pull, and look at the mouth of the slider, where the teeth part.', first: 'Tap the spot where the cloth goes into the slider.', solo: 'The zip will not move. Find out why.' },
  { id: 'rub', stat: 'Teeth', title: 'Rub pencil on the teeth', view: { t: .3, az: .1, zoom: .74, z: -.55 },
    how: 'Pencil lead is graphite, which is slippery. Rub the teeth just above and just below the slider, on both sides.', first: 'Drag the pencil up and down along the teeth.', solo: 'Make the teeth slippery.' },
  { id: 'ease', stat: 'Cloth out', title: 'Ease the lining out', view: { t: .46, az: .2, zoom: .62, z: -.75 },
    how: 'Hold the cloth tight, away from the slider. Then nudge the slider back down, the way it came. A little comes out each time.', first: 'Drag the orange lining up and away from the slider.', solo: 'Free the lining. Tight, not hard.' },
  { id: 'open', stat: 'Open', title: 'Unzip past the snag', view: { t: .44, az: .12, zoom: .78, z: .2 },
    how: 'It is free, but do not zip up yet. Slide it down first, so you can reach the teeth where it was stuck.', first: 'Drag the slider down.', solo: 'Make some room to work.' },
  { id: 'pick', stat: 'Threads', title: 'Pick out the loose threads', view: { t: .4, az: .14, zoom: .6, z: -.6 },
    how: 'The slider chewed the lining and left threads between the teeth. Leave them, and the zip will catch on them again.', first: 'Press a thread, then drag it out with the tweezers.', solo: 'Clean the teeth.' },
  { id: 'tuck', stat: 'Flat', title: 'Smooth the lining away', view: { t: .44, az: .16, zoom: .62, z: -1.1 },
    how: 'The loose fold is still lying over the teeth. Push it back inside the jacket and flatten it, or it goes straight back in.', first: 'Stroke across the orange fold until it lies flat inside.', solo: 'Stop it happening again.' },
  { id: 'run', stat: 'Runs', title: 'Run it up, down and up', next: 'Get my verdict', view: { t: .46, az: .12, zoom: .92, z: 1 },
    how: 'Go slowly and keep the hem flat. If it glides three times, it is fixed. If it sticks in the same spot, look there again.', first: 'Drag the slider all the way up.', solo: 'Prove that it works.' },
];
const S = { screen: 'start', guided: true, step: 0, busy: false, t0: 0, time: 0 }, at = () => STEPS[S.step].id;
let act = null, ready = false;
const camera = new THREE.PerspectiveCamera(20, 1, 2, 200), cam = { t: .5, az: .1, zoom: 1, tt: .5, tAz: .1, tz: 1, at: V(0, 0, 0), to: V(0, 0, 0) };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02; new ResizeObserver(() => { if (size(camera)) S.redraw = true; }).observe(stage);
const reach = () => { const p = portrait(), f = Math.tan(camera.fov * Math.PI / 360); return Math.max((p ? 3.9 : 7) / (f * camera.aspect), 5.9 / f) * cam.zoom; };
function aim() { const d = reach(), s = Math.sin(cam.t); camera.position.set(cam.at.x + Math.sin(cam.az) * s * d, cam.at.y + Math.cos(cam.t) * d, cam.at.z + Math.cos(cam.az) * s * d); camera.up.set(0, .35, -1).normalize(); camera.lookAt(cam.at); camera.updateMatrixWorld(); }
const view = (t, az, zoom, x = 0, y = 0, z = 0) => { cam.tt = t; cam.tAz = az; cam.tz = zoom; cam.to.set(x, y, z); };
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };

// ---------- the zip and the lining follow these numbers ----------
const zip = z => { S.zs = clamp(z, TOP - .3, DOWN + .2); S.dirty = true; };
function dress() {
  uni.uZs.value = S.zs; T.setTeeth(); slider.position.z = S.zs; T.swing(S.swing); uni.uTear.value = S.tears ? Math.min(1.25, .55 + S.tears * .25) : 0;
  T.drape({ f: Math.min(1, S.f), t: S.tuck, T: S.T, m: S.free ? S.home : S.zs - MOUTH, hx: S.hx, hz: S.hz });
}
const mouth = () => V(-.1, .2, S.zs - MOUTH - .15), fold = () => V(-.25, .1, S.home - 1.3);
// graphite, tooth by tooth
const RUBS = []; for (const k of [0, 1]) for (let i = 0; i < 60; i++) { const z = T.toothZ(k, i); if (z > -4 && z < 2.7 && (z < -MOUTH - .15 || z > 1.0)) RUBS.push({ k, i, z }); }
const rubbed = () => RUBS.reduce((a, r) => a + Math.min(1, S.lead[r.k][r.i]), 0) / RUBS.length;
function rub(p, q) { let hit = false; const l = p.distanceTo(q), n = Math.max(1, Math.ceil(l / .1)); for (const r of RUBS) { const x = T.toothX(r.k, r.z); let near = 9; for (let j = 0; j <= n; j++) { const t = j / n; near = Math.min(near, Math.hypot(lerp(p.x, q.x, t) - x, (lerp(p.z, q.z, t) - r.z) * .9)); } if (near < .5) { hit = true; S.lead[r.k][r.i] = Math.min(1.2, S.lead[r.k][r.i] + .22 * Math.min(1, l * 1.6 + .1)); T.shade(r.k, r.i, S.lead[r.k][r.i]); } } return hit; }
// loose threads: each is two strands snagged round a tooth
const KNOTS = [[0, -.95], [1, -1.75], [0, -2.6]].map(([k, z]) => { const i = Math.round((T.toothZ(k, 0) - z) / T.PITCH); return { k, i, z: T.toothZ(k, i) }; });
const root = n => V(T.toothX(KNOTS[n].k, KNOTS[n].z), .1, KNOTS[n].z + T.PITCH / 2);
function thread(n, end, slack = 1) { // from the tooth to its loose end
  const a = root(n), side = KNOTS[n].k ? -1 : 1; loose[n].forEach((s, j) => { const m = j ? 1 : -1, e = end ? end.clone().add(V(.02 * m, 0, .02 * m)) : a.clone().add(V(-side * (.42 + .2 * j), .16 + .12 * j, m * .34 + .1)), pts = [V(a.x + side * .24, .03, a.z + .02 * m), V(a.x + side * .1, .15, a.z + .07 * m), V(a.x - side * .06, .17, a.z - .05 * m), V(a.x - side * .16, .02, a.z + .05)], b = pts.at(-1); for (const t of [.33, .66]) { const q = b.clone().lerp(e, t); q.y += .13 * slack * Math.sin(t * 6 + n); q.x += .12 * slack * Math.sin(t * 8 + j * 2 + n); q.z += .14 * slack * Math.cos(t * 7 + n * 2 + j); pts.push(q); } pts.push(e); s.set(new THREE.CatmullRomCurve3(pts).getPoints(33)); });
}
const showThreads = () => loose.forEach((l, n) => l.forEach(s => { s.mesh.visible = S.frayed && !S.out[n]; }));

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(), fingers = new Map(), UP = V(0, 1, 0); let pinch = 0, over = null;
const spot = (e, y = .15) => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); aim(); ray.setFromCamera(ptr, camera); return ray.ray.intersectPlane(plane.set(UP, -y), V(0, 0, 0)) || V(99, 0, 99); };
const perCm = () => stage.clientHeight / (2 * reach() * Math.tan(camera.fov * Math.PI / 360)), flatDist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), onZip = p => Math.abs(p.x) < 2.6, onSlider = p => p.z > S.zs - .75 && p.z < S.zs + 3.4 && Math.abs(p.x) < 2;
const PEN = V(.5, .74, .52).normalize(), TW = V(.6, .66, .46).normalize();
const hold = (o, p, dir) => { o.visible = true; o.position.copy(p); o.quaternion.setFromUnitVectors(UP, dir); S.dirty = true; };
const H = { // what a press does in each step. Anything else turns the camera
  find(e) { const p = spot(e); if (S.found) return null; if (p.z < S.zs - .45 && flatDist(p, mouth()) < 1.7) { found(); return { type: 'idle' }; } if (onSlider(p)) return { type: 'yank', base: S.zs }; if (onZip(p)) { if (S.guided) say('Closer to the slider. Look where the two rows of teeth part.'); return { type: 'idle' }; } return null; },
  rub(e) { const p = spot(e); if (!onZip(p)) return null; hold(pencil, p, PEN); return { type: 'rub', last: p, start: p }; },
  ease(e) { const p = spot(e); if (S.free || !onZip(p) && Math.abs(p.x) > 3.4) return null; return p.z < S.zs - .55 ? { type: 'cloth', base: S.T } : { type: 'back', base: S.zs }; },
  open(e) { const p = spot(e); return onZip(p) ? { type: 'slide', base: S.zs } : null; },
  pick(e) { const p = spot(e); if (!onZip(p)) return null; let n = -1, b = 1.5; KNOTS.forEach((k, i) => { if (S.out[i]) return; const d = Math.min(flatDist(p, root(i)), flatDist(p, root(i).add(V(k.k ? .5 : -.5, 0, .1)))); if (d < b) { b = d; n = i; } }); hold(tweezers, p, TW); T.grip(n < 0 ? 1 : .12); if (n >= 0) sfx.slice(.3, true); return { type: 'pluck', n, from: p }; },
  tuck(e) { const p = spot(e); if (!onZip(p) || S.tuck >= 1) return null; return { type: 'stroke', lx: e.clientX, ly: e.clientY }; },
  run(e) { const p = spot(e); if (!onZip(p)) return null; if (S.again && S.tuck < 1 && p.z < S.zs - .9) return { type: 'stroke', lx: e.clientX, ly: e.clientY }; return { type: 'slide', base: S.zs }; },
};
canvas.addEventListener('pointerdown', e => {
  if (!ready) return; sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(true); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return;
  act = H[at()](e) || act; act.x = act.px = e.clientX; act.y = act.py = e.clientY; act.far = 0; act.when = performance.now(); if (act.type !== 'look') canvas.classList.toggle('holding', ['rub', 'pluck'].includes(act.type));
});
canvas.addEventListener('pointermove', e => {
  if (!ready) return; const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') { const n = fingers.size; cam.tAz = clamp(cam.tAz - (e.clientX - f.x) * .006 / n, -1.1, 1.1); cam.tt = clamp(cam.tt - (e.clientY - f.y) * .004 / n, .12, 1.12); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .35, 1.5); pinch = d; } return; }
  if (act && f) drag(e); else if (!act && S.screen === 'play' && e.pointerType === 'mouse') over = { clientX: e.clientX, clientY: e.clientY };
});
function drag(e) {
  const a = act, dx = e.clientX - a.x, dy = e.clientY - a.y, d = Math.hypot(dx, dy); a.far = Math.max(a.far, d); S.dirty = true;
  if (a.type === 'yank') { S.swing = lerp(T.REST, -.45, clamp(-dy / 60, 0, 1)); zip(a.base - clamp(-dy / 900, 0, .09)); if (-dy > 60 && !a.done) { a.done = true; S.yanks++; S.deep = Math.min(.3, S.deep + .1); sfx.ouch(); navigator.vibrate?.(20); say('That packed more cloth in. Let go of the pull.', true); measure(); } }
  else if (a.type === 'rub') { const p = spot(e); if (rub(a.last, p)) sfx.slice(clamp(p.distanceTo(a.last) * 1.4, .1, .7), true); a.last = p; hold(pencil, p, PEN); measure(); rubTalk(); }
  else if (a.type === 'cloth') { // tight only counts away from the slider: up, or sideways
    const away = clamp((Math.max(0, -dy) + Math.abs(dx) * .75) / 120, 0, 2), wrong = dy > Math.abs(dx) && dy > 30; S.T = clamp(Math.max(a.base * .8, away), 0, 1.15); S.hx = clamp(dx / 420, -.4, .4); S.hz = clamp(dy / 420, -.45, .1); if (away > .1) sfx.slice(clamp(away * .35, .1, .5), true);
    if (wrong && !a.told) { a.told = true; if (S.guided) say('That pulls it back into the slider. Go up, away from it.', true); }
    if (away >= .7 && !a.tight) { a.tight = true; navigator.vibrate?.(10); if (S.guided) say('Tight. Let go here, then nudge the slider down.'); }
    if (away > 1.75 && !a.rip) { a.rip = true; S.tears++; sfx.ouch(); sfx.slice(1, true); navigator.vibrate?.(40); say('Too hard. The lining is tearing.', true); }
  }
  else if (a.type === 'back') { S.swing = lerp(T.REST, .02, clamp(dy / 50, 0, 1)); const give = S.T > .5 ? .16 : .04; if (!a.done) zip(a.base + clamp(dy / 400, -.08, give)); if (dy > 46 && !a.done) { a.done = true; nudge(a.base); } else if (dy < -60 && !a.done) { a.done = true; S.f = Math.max(-S.deep, S.f - .2); S.yanks++; sfx.ouch(); say('Wrong way. That pulls more cloth in.', true); measure(); } }
  else if (a.type === 'slide') { S.goal = clamp(a.base + dy / perCm() * 1.5, TOP, DOWN); }
  else if (a.type === 'pluck') { const p = spot(e, .3); p.y = .3 + Math.min(1, p.distanceTo(a.from) * .4); hold(tweezers, p, TW); if (a.n >= 0) { const pull = flatDist(p, a.from); thread(a.n, p, clamp(1 - pull, 0, 1)); if (pull > 1.3) { const n = a.n; a.n = -1; out(n, p); } } }
  else if (a.type === 'stroke') { const l = Math.hypot(e.clientX - a.lx, e.clientY - a.ly); a.lx = e.clientX; a.ly = e.clientY; smooth(l / 420); }
}
function endAct(cancel) {
  const a = act; act = null; if (!a) return; sfx.quiet(); canvas.classList.remove('holding'); if (a.type === 'look' || a.type === 'idle') return; const tap = a.far < 10 && !cancel; S.dirty = true;
  if (a.type === 'yank') { if (tap && S.guided) say('That is the slider. Look just above it, where the cloth goes in.'); }
  else if (a.type === 'rub') { if (tap) autoRub(a.last); else if (!S.hover) pencil.visible = S.guided || true; }
  else if (a.type === 'cloth') { if (tap) { const b = S.T; tween(.4, t => { S.T = Math.max(b, lerp(b, .85, ease(t))); S.hx = -.12 * ease(t); S.hz = -.25 * ease(t); S.dirty = true; }, () => { if (S.guided) say('Tight. Now nudge the slider down.'); measure(); }); } else { S.T = Math.min(S.T, 1); if (S.guided && S.T < .5) say('Pull a little further, until the cloth is tight.'); } }
  else if (a.type === 'back') { if (tap) nudge(a.base); else if (!a.done) { const b = S.zs; tween(.15, t => zip(lerp(b, a.base, t))); } }
  else if (a.type === 'slide') { if (tap) { const to = at() === 'open' ? DOWN : S.laps % 2 ? DOWN : TOP; S.auto = to; } else S.goal = null; }
  else if (a.type === 'pluck') { if (a.n >= 0) { const n = a.n; if (tap) { const p = root(n); S.busy = true; tween(.7, t => { const q = p.clone().add(V(ease(t) * 1.2, .2 + ease(t) * 1.1, ease(t) * .6)); hold(tweezers, q, TW); thread(n, q, 1 - t); }, () => { S.busy = false; out(n, tweezers.position.clone()); }); } else thread(n); } T.grip(1); }
  else if (a.type === 'stroke' && tap) { const b = S.tuck; tween(.5, t => { if (S.tuck < 1) smooth(Math.max(0, b + .4 * ease(t) - S.tuck)); }); }
  measure();
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else endAct(e.type !== 'pointerup'); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('pointerleave', () => { over = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .35, 1.5); }, { passive: false });
addEventListener('keydown', e => { if (S.screen !== 'play' || S.busy || act || !/^Arrow(Up|Down)$/.test(e.key) || !['open', 'run'].includes(at()) || e.target.closest?.('input')) return; e.preventDefault(); S.auto = null; S.goal = clamp((S.goal ?? S.zs) + (e.key === 'ArrowUp' ? -.6 : .6), TOP, DOWN); });
function hover() { // with a mouse the tool sits right under the pointer
  if (!over || act || S.busy || S.screen !== 'play') { over = null; return; } const e = over, id = at(); over = null; if (id !== 'rub' && id !== 'pick') return; const p = spot(e), on = onZip(p); S.hover = on; canvas.classList.toggle('holding', on); if (on) hold(id === 'rub' ? pencil : tweezers, p.setY(id === 'rub' ? .3 : .45), id === 'rub' ? PEN : TW);
}

// ---------- what happens ----------
function found() { S.found = true; hint.visible = false; sfx.ding(); say('There it is. The lining is caught on the left, so that is the way it has to come out.'); measure(); }
function rubTalk() { const r = rubbed(); if (S.guided && r > .8 && !S.told) { S.told = true; sfx.ding(); say('Grey and slippery. That is plenty.'); } else if (S.guided && r > .4 && !S.half) { const low = RUBS.filter(q => q.z > 0), hi = RUBS.filter(q => q.z < 0), m = l => l.reduce((a, q) => a + Math.min(1, S.lead[q.k][q.i]), 0) / l.length; if (m(low) < .2 || m(hi) < .2) { S.half = true; say(m(low) < .2 ? 'Good. Now the teeth below the slider.' : 'Good. Now the teeth above it, on both sides.'); } } }
function autoRub(p) { // a tap rubs that stretch of teeth for you
  const up = p.z < S.zs, k = p.x > 0 ? 0 : 1, z0 = up ? S.zs - 1 : 1.05, z1 = up ? -4 : 2.7; S.busy = true; let q = V(up ? T.toothX(k, z0) : 0, .15, z0); hold(pencil, q, PEN); tween(1.1, t => { const w = t * 2, z = lerp(z0, z1, w < 1 ? w : 2 - w), n = V(up ? T.toothX(k, z) : 0, .15, z); rub(q, n); rub(q, n); sfx.slice(.4, true); q = n; hold(pencil, n, PEN); }, () => { S.busy = false; sfx.quiet(); rubTalk(); measure(); });
}
function nudge(from) { // one push of the slider, back the way it came
  if (S.T < .5) { zip(from); sfx.thunk(); S.dry++; if (S.guided) say('Nothing moves yet. Pull the lining tight first.', true); return; }
  const grease = clamp(rubbed() / .75, 0, 1), f0 = S.f, step = lerp(.17, .36, grease) * Math.min(1, S.T), T0 = S.T; S.nudges++; sfx.plop(); navigator.vibrate?.(12); S.busy = true; const z0 = S.zs, hx = S.hx, hz = S.hz, free = f0 + step >= .98;
  tween(free ? .55 : .35, t => { const k = ease(t); S.f = lerp(f0, free ? 1 : f0 + step, k); zip(lerp(z0, from + .13 + (free ? .12 : 0), k)); S.T = lerp(T0, free ? 0 : .22, k); S.hx = hx * (1 - k); S.hz = hz * (1 - k); S.swing = T.REST; if (free && !S.free) { S.home = S.zs - MOUTH; } }, () => { S.busy = false; if (free) { S.free = true; S.home = S.zs - MOUTH; S.frayed = true; showThreads(); loose.forEach((_, n) => thread(n)); sfx.ding(); say(S.tears ? 'It is out, but the lining has a hole.' : 'It is out, and the lining is in one piece.'); } else if (S.guided) say(S.nudges === 1 ? 'A bit came out. Same again: pull tight, then nudge.' : 'Nearly. Tight again, then nudge.'); measure(); });
}
function out(n, p) { if (S.out[n]) return; S.out[n] = true; sfx.plop(); T.grip(.12); const c = p.clone(); const pts = [0, 1].map(j => Array.from({ length: 12 }, (_, i) => V(Math.sin(i * .7 + j) * .16, -i * .075, Math.cos(i * .9 + j * 2) * .14))); S.busy = true; tween(.6, t => { const q = c.clone().add(V(t * 3.2, t * 2.2, t * 2.4)); hold(tweezers, q, TW); loose[n].forEach((s, j) => s.set(pts[j].map(v => v.clone().add(q)))); }, () => { S.busy = false; T.grip(1); tweezers.visible = false; showThreads(); measure(); const k = S.out.filter(Boolean).length; if (S.guided) say(k < 3 ? ['One out. Two more.', 'Two out. One more.'][k - 1] : 'All clean. Nothing left to catch on.'); if (k === 3) sfx.ding(); }); }
function smooth(d) { const b = S.tuck; S.tuck = Math.min(1, S.tuck + d); sfx.slice(.25, true); S.dirty = true; if (b < 1 && S.tuck >= 1) { sfx.quiet(); sfx.ding(); if (S.guided || S.again) say(S.again ? 'Flat now. Try the zip again.' : 'Flat, and well clear of the teeth.'); } measure(); }
function glide(dt) { // the slider follows your hand. Dry teeth drag, and a loose fold gets eaten again
  const id = at(); if (id !== 'open' && id !== 'run') return false; if (S.auto != null) { const d = S.auto - S.zs; S.goal = S.zs + clamp(d, -.9, .9); if (Math.abs(d) < .05) { S.auto = null; S.goal = null; } } if (S.goal == null) { if (Math.abs(S.swing - T.REST) > .004) { S.swing = lerp(S.swing, T.REST, 1 - Math.exp(-dt * 9)); return true; } return false; }
  const grease = clamp(rubbed() / .75, 0, 1), before = S.zs, d = S.goal - S.zs; if (Math.abs(d) < .004) return false; const v = clamp(d * lerp(5, 13, grease), -16, 16) * dt; let z = S.zs + v;
  S.swing = lerp(S.swing, v < 0 ? -.35 : .03, 1 - Math.exp(-dt * 12)); S.fast = Math.max(S.fast * .9, Math.abs(v / dt));
  if (id === 'run' && v < 0) { const block = S.home + MOUTH - .15; if (S.tuck < .8 && z < block && before >= block - .01) { z = block; if (!S.jam) { S.jam = true; S.again++; S.auto = S.goal = null; if (act?.type === 'slide') act = { type: 'idle' }; sfx.ouch(); sfx.thunk(); navigator.vibrate?.(30); say('Caught again, on the same fold. Slide it down, then smooth the lining flat.', true); } } else for (let n = 0; n < 3; n++) if (!S.out[n] && S.frayed && !S.bump[n] && before - MOUTH > KNOTS[n].z && z - MOUTH <= KNOTS[n].z) { S.bump[n] = true; S.auto = S.goal = null; if (act?.type === 'slide') act = { type: 'idle' }; sfx.ouch(); say('It snagged on a loose thread. Go again, gently.', true); z = before; } }
  if (z > S.home + MOUTH + .4) S.jam = false; zip(z); sfx.slice(clamp(Math.abs(v / dt) / 14, .08, .9), true);
  if (id === 'run') { if (S.laps % 2 === 0 ? S.zs < TOP + .35 : S.zs > DOWN - .4) { S.laps++; sfx.ding(); if (S.guided) say(['', 'Smooth. Now all the way down.', 'And up once more.', 'Three clean runs. That zip is fixed.'][S.laps] || ''); } } else if (S.zs > DOWN - .3 && !S.told) { S.told = true; sfx.ding(); if (S.guided) say('Good. Now you can see what it left behind.'); }
  measure(); return true;
}

// ---------- steps ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); if (t) hush = setTimeout(() => { c.hidden = true; }, 6500); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const progress = () => ({ find: () => +S.found, rub: () => rubbed() / .8, ease: () => S.free ? 1 : Math.max(0, S.f), open: () => (S.zs - S.home - MOUTH) / (DOWN - .3 - S.home - MOUTH), pick: () => S.out.filter(Boolean).length / 3, tuck: () => S.tuck, run: () => S.laps / 3 })[at()]();
function measure() {
  if (S.screen !== 'play') return; const id = at(), p = clamp(progress(), 0, 1), st = STEPS[S.step]; $('kl').textContent = st.stat; $('kg').textContent = { find: S.yanks, rub: Math.round(Math.min(1, rubbed() / .8) * 100) + '%', ease: Math.round(p * 100) + '%', open: `${Math.max(0, (S.zs) * 10).toFixed(0)} mm`, pick: `${S.out.filter(Boolean).length} of 3`, tuck: Math.round(p * 100) + '%', run: `${Math.min(3, S.laps)} of 3` }[id];
  $('bar').querySelector('i').style.width = p * 100 + '%'; $('bar').querySelector('span').textContent = p >= .995 ? 'Done' : Math.round(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.round(p * 100)); $('next').textContent = st.next || 'Next step'; $('next').classList.toggle('quiet', p < .995); point();
}
function point() { // the white ring: only in guided mode, only when it is your turn
  if (!S.guided || S.screen !== 'play' || S.busy || act) { if (hint.visible) S.dirty = true; hint.visible = false; return; } const id = at(); let p = null, r = .55;
  if (id === 'find' && !S.found) p = mouth(); else if (id === 'ease' && !S.free) { p = S.T >= .5 ? V(0, .5, S.zs + 1.3) : V(-.25, .3, S.zs - MOUTH - 1.1); r = .7; } else if (id === 'open' && S.zs < DOWN - .4) { p = V(0, .5, S.zs + 1.6); r = .8; } else if (id === 'pick') { const n = S.out.findIndex(o => !o); if (n >= 0) { p = root(n); r = .5; } } else if (id === 'tuck' && S.tuck < 1) { p = fold(); r = .8; } else if (id === 'run' && S.laps < 3 && S.zs > 0) { p = V(0, .5, S.zs + 1.6); r = .8; }
  hint.visible = !!p; if (p) { hint.position.copy(p); hint.userData.r = r; } S.dirty = true;
}
function show(s) { S.screen = s; body.dataset.screen = s; if (size(camera)) S.redraw = true; }
function setStep(i) {
  S.step = i; S.told = S.half = false; S.goal = S.auto = null; const st = STEPS[i], v = st.view, p = portrait(), id = st.id; $('dots').innerHTML = STEPS.map((s, j) => `<li class="${j < i ? 'done' : j === i ? 'now' : ''}"${j === i ? ' aria-current="step"' : ''}>${j + 1}</li>`).join('');
  $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; pencil.visible = tweezers.visible = false; S.hover = false; canvas.classList.remove('holding'); view(v.t, v.az, v.zoom * (p ? 1.04 : 1), 0, 0, v.z);
  if (id === 'rub') hold(pencil, V(p ? .9 : 1.5, .3, -1.6), PEN); if (id === 'pick') { hold(tweezers, V(p ? 1.1 : 1.9, .5, .4), TW); T.grip(1); } measure(); if (S.guided) say(st.first);
}
function leave(go) { // write down what was done. Skipped things stay skipped
  hint.visible = false; const id = at(); if (id === 'find') S.found ||= null; const next = () => { S.busy = false; go(); };
  if (id === 'ease' && !S.free) { S.forced = true; S.tears += 2; S.busy = true; const f0 = S.f, z0 = S.zs; say('You forced it. The lining tore on the way out.', true); sfx.ouch(); sfx.slice(1, true); return tween(.6, t => { S.f = lerp(f0, 1, ease(t)); S.T = 0; zip(lerp(z0, .3, ease(t))); }, () => { sfx.quiet(); S.free = S.frayed = true; S.home = S.zs - MOUTH; showThreads(); loose.forEach((_, n) => thread(n)); next(); }); }
  if (id === 'open' && S.zs < DOWN - .5) { S.busy = true; const z0 = S.zs; return tween(.5, t => zip(lerp(z0, DOWN, ease(t))), next); } go();
}
$('next').onclick = () => { if (S.busy || !ready) return; endAct(true); if (S.busy) return; leave(() => S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1)); };
function reset() {
  tweens.length = 0; act = null; Object.assign(S, { step: 0, busy: false, zs: 0, f: 0, T: .12, tuck: 0, hx: 0, hz: 0, home: -MOUTH, swing: T.REST, free: false, frayed: false, found: false, forced: false, yanks: 0, deep: 0, dry: 0, nudges: 0, tears: 0, out: [false, false, false], bump: [false, false, false], laps: 0, again: 0, jam: false, goal: null, auto: null, fast: 0, lead: [new Float32Array(110), new Float32Array(110)] });
  for (const k of [0, 1]) for (let i = 0; i < 100; i++) T.shade(k, i, 0); pencil.visible = tweezers.visible = hint.visible = false; showThreads(); dress();
}
function begin(guided) { if (!ready) return; sfx.wake(); reset(); S.guided = guided; S.before = snap(.5, .22, .62, -.8); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { const v = STEPS[S.step].view; Math.abs(cam.tAz - v.az) > .5 ? view(v.t, v.az, cam.tz, ...cam.to.toArray()) : view(.95, .85, cam.tz, ...cam.to.toArray()); };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Zip whisperer', 'Not a stitch out of place.'], [75, 'Smooth operator', 'The jacket lives, and so does the lining.'], [55, 'Mostly unstuck', 'It works. Just zip up slowly.'], [35, 'Still a bit snaggy', 'Maybe wear it open for now.'], [0, 'Poncho season', 'No zips on a poncho.']]; let result;
function verdict() {
  S.time = (performance.now() - S.t0) / 1000; const g = Math.min(1, rubbed() / .75), n = S.out.filter(Boolean).length, stuck = S.laps < 1, bumps = S.bump.filter(Boolean).length;
  const parts = { find: Math.round((S.found ? 10 : 0) * Math.max(0, 1 - S.yanks * .3)), rub: Math.round(20 * g), ease: Math.round(S.forced ? 0 : Math.max(5, 30 - S.tears * 9 - Math.max(0, S.dry - 1) * 2)), pick: n * 5, tuck: Math.round(10 * S.tuck * (S.again ? .4 : 1)), run: Math.round(Math.max(0, Math.min(3, S.laps) * 5 - bumps * 2 - S.again * 3)) };
  let total = Object.values(parts).reduce((a, b) => a + b); if (stuck) total = Math.min(total, 54); const rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1], stuck };
  hint.visible = pencil.visible = tweezers.visible = false; S.goal = S.auto = null; S.T = 0; $('coach').hidden = true; show('verdict'); $('verdict').scrollTop = 0; dress(); view(.55, .3, portrait() ? .85 : .95, 0, 0, clamp(S.zs + 2.4, -7, 2)); $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const rows = [
    ['find', 'Finding the snag', 10, !S.found ? 'You never looked at what was caught.' : S.yanks ? `Found it, after ${S.yanks} yank${S.yanks > 1 ? 's' : ''} that packed more cloth in.` : 'You looked before you pulled.'],
    ['rub', 'Pencil on the teeth', 20, g < .1 ? 'The teeth stayed dry, so everything dragged.' : g < .95 ? 'Some teeth got graphite. The rest still drag.' : 'Every tooth near the slider is slippery.'],
    ['ease', 'Easing it out', 30, S.forced ? 'You forced it, and the lining tore.' : S.tears ? `Out, but you pulled too hard ${S.tears > 1 ? S.tears + ' times' : 'once'} and left a hole.` : `Out in ${S.nudges} gentle nudge${S.nudges > 1 ? 's' : ''}, with no holes.`],
    ['pick', 'Loose threads', 15, n === 3 ? 'All three picked out.' : `${3 - n} left in the teeth, waiting to catch.`],
    ['tuck', 'Lining out of the way', 10, S.again ? 'The same fold got caught again.' : S.tuck < .8 ? 'Still lying over the teeth.' : 'Flat, and clear of the teeth.'],
    ['run', 'Test runs', 15, S.laps >= 3 ? bumps ? 'Three runs, with a snag on the way.' : 'Up, down and up, with no sticking.' : S.laps ? `Only ${S.laps} of 3 runs.` : 'The zip never made it to the top.']];
  $('parts').innerHTML = rows.map(([k, a, x, t]) => `<div class="part"><b>${a}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { find: S.found ? 'Next time, let go of the pull as soon as it sticks.' : 'Next time, look at the mouth of the slider first.', rub: 'Next time, rub pencil on both rows of teeth, above and below the slider.', ease: S.tears ? 'Next time, stop pulling as soon as the cloth is tight.' : 'Next time, pull the cloth tight before you nudge the slider.', pick: 'Next time, pick out every loose thread before you zip up.', tuck: 'Next time, flatten the lining inside before you zip up.', run: 'Next time, run it up, down and up before you put it on.' };
  $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and rescue a real one.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); tween(1.3, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 freeing a stuck zip in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'zip', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap(t, az, zoom, z) { const on = hint.visible; hint.visible = false; dress(); const f = Math.tan(camera.fov * Math.PI / 360), d = 5.9 / f * zoom, s = Math.sin(t); camera.up.set(0, .35, -1).normalize(); camera.position.set(Math.sin(az) * s * d, Math.cos(t) * d, z + Math.cos(az) * s * d); camera.lookAt(0, 0, z); camera.updateMatrixWorld(); const c = photo(camera, 1200, 800); hint.visible = on; aim(); S.redraw = true; return c; }
async function makeCard() { const R = result, after = snap(.62, .34, .72, clamp(S.zs + 1.2, -8, 2)), c = await drawCard({ title: [S.free && !S.forced && !R.stuck ? 'I freed a' : 'I fought a', 'stuck zip'], after, before: S.before, rank: R.rank, lines: [S.tears ? 'One torn lining' : 'No holes in the lining', S.laps >= 3 ? 'Three smooth test runs' : `${S.laps} of 3 test runs`, `Done in ${clock(S.time)}`], total: R.total, foot: hosted ? location.host : 'Can you beat me?' }); await end.card(c, R.total); }

// ---------- every frame ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; let moving = tweens.length > 0 || S.redraw; S.redraw = false;
  for (let i = 0; i < tweens.length; i++) { const w = tweens[i]; w.t += dt / w.sec; w.fn(Math.min(1, w.t)); if (w.t >= 1) { tweens.splice(i--, 1); w.done?.(); if (!S.busy) point(); } }
  hover(); if (S.screen === 'play') { $('clock').textContent = clock((now - S.t0) / 1000); if (!S.busy && glide(dt)) S.dirty = true; if (!act && !S.busy && at() !== 'open' && at() !== 'run' && Math.abs(S.swing - T.REST) > .004) { S.swing = lerp(S.swing, T.REST, 1 - Math.exp(-dt * 9)); S.dirty = true; } if (at() === 'run') cam.to.z = clamp(S.zs * .8, -6.2, 1.4); }
  const k = 1 - Math.exp(-dt * 6); for (const [a, b] of [['az', 'tAz'], ['t', 'tt'], ['zoom', 'tz']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .004) { cam.at.lerp(cam.to, k); moving = true; } aim();
  if (S.dirty) { S.dirty = false; moving = true; dress(); if (hint.visible) { hint.quaternion.copy(camera.quaternion); hint.scale.setScalar(hint.userData.r); } } else if (moving && hint.visible) { hint.quaternion.copy(camera.quaternion); hint.scale.setScalar(hint.userData.r); }
  if (!S.dark) draw(camera, moving, dt);
}
reset(); view(.5, .16, 1.25, 0, 0, 1.4); Object.assign(cam, { t: cam.tt, az: cam.tAz, zoom: cam.tz }); cam.at.copy(cam.to); size(camera); aim();
pencil.visible = true; pencil.position.set(portrait() ? 1.5 : 2.6, .5, 4.3); pencil.quaternion.setFromUnitVectors(UP, V(.86, .085, -.5).normalize());
await renderer.compileAsync(scene, camera); ready = true; $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, cam, camera, THREE, scene, STEPS, look, tweens, setStep, leave, begin, verdict, progress, measure, view, snap, stage, T, KNOTS, root, mouth, dress, get act() { return act; } };
