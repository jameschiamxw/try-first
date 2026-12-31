// Put on a phone screen protector: the nine steps, hands-on input, score and share card. The set is in set.js, the phone and tools in phone.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, renderer, scene, size, draw, photo, look } from './set.js';
import { PW, PH, GW, GH, HX, NB, phone, grease, wet, upload, mean, rub, uOn, paintScreen, air, old, oldCurl, hinge, plate, under, glass, film, tab, filmCurl, TABX, TABZ, order, tape, speck, tools, rnd, reseed, lying } from './phone.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLAT = { t: .4, az: 0, zoom: 1.06, x: 0, z: .9 }, OPEN = { t: .4, az: 0, zoom: 1.06, x: -3.5, z: .9, wide: 1 };
const STEPS = [
  { id: 'old', title: 'Peel off the old one', tool: 'none', need: 1, view: FLAT,
    how: 'Start at a corner and keep the pull low and slow. Cracked glass holds together if you go gently, and splinters if you yank it.', first: 'Take the lifted corner and drag it slowly up and across the phone.', solo: 'Get the cracked glass off in one piece.' },
  { id: 'wet', title: 'Wipe off the grease', tool: 'wipe', need: .93, view: FLAT,
    how: 'Use the wet wipe from the kit. Glue will not hold on finger grease, and the edges and corners are where glass lifts first.', first: 'Rub the wet wipe over the whole screen, right into the corners.', solo: 'Get the screen clean.' },
  { id: 'dry', title: 'Polish it dry', tool: 'cloth', need: .95, view: FLAT,
    how: 'Rub with a dry microfibre cloth until the streaks are gone. Tissue and T-shirts shed fluff, so keep them away.', first: 'Rub the cloth over the screen until no streaks are left.', solo: 'No streaks.' },
  { id: 'dust', title: 'Lift off every speck', tool: 'sticker', need: 1, view: { t: .58, az: .14, zoom: 1.06, x: 0, z: 1 },
    how: 'One speck makes one bubble that never goes away. Dab with the dust sticker, do not wipe. At home, do this in the bathroom after a hot shower, because steam pulls dust out of the air.', first: 'Tap each speck to lift it with the sticker.', solo: 'Find all the dust. Looking along the screen helps.' },
  { id: 'line', title: 'Line it up, film still on', tool: 'none', need: 1, turn: true, view: { t: .2, az: 0, zoom: .62, x: 0, z: -3.6 },
    how: 'Nothing is sticky yet, so take your time. Get the same thin gap on the left and right, with the cut-out sitting round the camera.', first: 'Drag the glass over the phone, then straighten it with the slider.', solo: 'Same gap all round. The slider turns the glass, and arrow keys nudge it.' },
  { id: 'tape', title: 'Tape a hinge', tool: 'none', need: 1, view: { t: .4, az: 0, zoom: 1.07, x: -.8, z: .9 },
    how: 'Two bits of tape down the left side hold that perfect position. The glass now opens and shuts like a book, and lands in the same place.', first: 'Tap the two rings on the left edge to stick the tape.', solo: 'Tape it so it cannot move.' },
  { id: 'film', title: 'Peel off the backing', tool: 'none', need: 1, view: OPEN,
    how: 'The glass is open, sticky side up under the film. Pull the orange tab slowly, and never touch the sticky side.', first: 'Drag the orange tab up to peel off the film.', solo: 'Get the sticky side ready.' },
  { id: 'lay', title: 'Close it and let it spread', tool: 'sticker', need: 1, view: OPEN,
    how: 'Check once more for dust, because more lands all the time. Swing the glass shut slowly, then press the middle once and watch the glue run out to the edges.', first: 'A speck just landed. Tap it off before you close the glass.', solo: 'Close it, then press where the glue should start.' },
  { id: 'bub', title: 'Push out the bubbles', tool: 'card', need: .97, next: 'Get my verdict', view: { t: .44, az: .1, zoom: 1.05, x: 0, z: .9 },
    how: 'Start behind a bubble and push it to the nearest edge with the card. Pinpricks that stay behind fade by themselves in a day or two.', first: 'Drag the card across a bubble, all the way off the edge.', solo: 'Get the air out.' },
];
const at = () => STEPS[S.step].id, S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, mark: {}, dust: [], bub: [], tapes: [], g: { x: 0, z: 0, r: 0 }, swing: 0, fast: 0 };
let act = null;
const camera = new THREE.PerspectiveCamera(20, 1, 5, 260), goal = { pos: V(0, 0, 0), q: new THREE.Quaternion(), dip: 0 }, cam = { t: .4, az: 0, zoom: 1, tt: .4, tAz: 0, tz: 1, at: V(0, 0, 0), to: V(0, 0, 0) };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02; new ResizeObserver(() => { if (size(camera)) { S.redraw = true; if (S.screen === 'play') frameUp(); } }).observe(stage);
function aim() { // the whole phone always fits, and so does the opened glass
  const f = Math.tan(camera.fov * Math.PI / 360), d = Math.max((S.wide ? 16.4 : 9.6) / 2 / (f * camera.aspect), 9.1 / f) * cam.zoom, s = Math.sin(cam.t);
  camera.position.set(cam.at.x + Math.sin(cam.az) * s * d, Math.cos(cam.t) * d, cam.at.z + Math.cos(cam.az) * s * d); camera.up.set(0, 0, -1); if (cam.t > .02) camera.up.set(0, 1, 0); camera.lookAt(cam.at); camera.updateMatrixWorld();
}
const view = (t, az, zoom, x = 0, z = 0) => { cam.tt = t; cam.tAz = az; cam.tz = zoom; cam.to.set(x, 0, z); };
function frameUp() { const v = STEPS[S.step].view; S.wide = !!v.wide && S.swing > .3; view(v.t, v.az, v.zoom, S.wide || !v.wide ? v.x : 0, v.z ?? 0); }
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };

// ---------- rings that show where to put your finger (guided only) ----------
const P3 = V(0, 0, 0); let rings = [];
function hints() {
  const want = []; if (S.screen === 'play' && !S.busy && !act) { const id = at();
    if (S.guided) { if (id === 'old' && !S.oldOff) want.push(old.m.localToWorld(V(...oldCurl.at(GW / 2 - .5, GH / 2 - .5))).toArray()); if (id === 'dust') for (const d of S.dust) want.push([d.x, 0, d.z, 1]); if (id === 'line' && err() > 6) want.push([S.g.x, 0, S.g.z - 3.4]); if (id === 'tape') for (const z of [-3.8, 3.8]) if (!S.tapes.some(t => Math.abs(t.z - z) < 1.6)) want.push([HX + .1, 0, z]); if (id === 'film' && !S.filmOff) want.push(tabPos());
      if (id === 'lay') { if (S.swing > .1) S.dust.length ? S.dust.forEach(d => want.push([d.x, 0, d.z, 1])) : want.push(farEdge()); else if (!S.pressed) want.push([0, 0, 0]); } } }
  const box = $('rings'); while (box.children.length < want.length) box.append(document.createElement('i')); while (box.children.length > want.length) box.lastChild.remove();
  want.forEach(([x, y, z, s], i) => { P3.set(x, y, z).project(camera); const e = box.children[i]; e.className = s ? 'small' : ''; e.style.left = (P3.x + 1) / 2 * stage.clientWidth + 'px'; e.style.top = (1 - P3.y) / 2 * stage.clientHeight + 'px'; });
}
const tabPos = () => film.m.localToWorld(V(...filmCurl.at(TABX, TABZ))).toArray(), farEdge = () => hinge.localToWorld(V(GW - .8, 0, 2)).toArray();

// ---------- tools ----------
const toolName = () => at() === 'lay' && (S.swing < 1 || !S.dust.length) ? 'none' : STEPS[S.step].tool, tool = () => tools[toolName()];
let yaw = 0; const E3 = new THREE.Euler(0, 0, 0, 'YXZ');
function hold(p, lift = 0) { const n = toolName(); if (n === 'none') return; goal.pos.set(p.x, lift + (n === 'sticker' ? .12 : n === 'card' ? .07 : .02), p.z); goal.q.setFromEuler(n === 'card' ? E3.set(-.62, yaw, 0) : E3.set(0, n === 'sticker' ? 0 : yaw, 0)); if (!goal.follow) { goal.follow = performance.now(); canvas.classList.add('holding'); } }
function restTool() { goal.follow = 0; canvas.classList.remove('holding'); const n = toolName(), p = portrait(); if (n === 'none') return; const x = p ? 2.7 : 7.1; goal.pos.set(x, p ? .3 : -.8, 5.2); if (n === 'card') { goal.pos.set(p ? 1.4 : 7, p ? .1 : -.8, 7.2); goal.q.setFromEuler(E3.set(-Math.PI / 2 + .04, p ? 0 : .15, 0)); } else goal.q.setFromEuler(E3.set(0, .15, 0)); if (n === 'sticker') goal.pos.y += .1; }
const HALF = { wipe: [2.4, 2.2, 0], cloth: [2.6, 2.4, 0], sticker: [1.6, 2.4, .3], card: [2.8, 1.9, -1.8] };
function clear(T, n) { // on its way to or from its resting place a tool goes over the phone's edge and the kit, never through them
  const [w, d, o] = HALF[n], a = E3.setFromQuaternion(T.quaternion).y, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hx = c * w + s * d, hz = c * d + s * w, x = T.position.x + Math.sin(a) * o, z = T.position.z + Math.cos(a) * o;
  for (const [bx, bz, bw, bd, top] of lying) { const gap = Math.max(Math.abs(x - bx) - bw - hx, Math.abs(z - bz) - bd - hz); if (gap < .4) T.position.y = Math.max(T.position.y, lerp(-.8, top + (n === 'sticker' ? .1 : .02), Math.min(1, 1 - gap / .4))); }
}
function showTool() { for (const k in tools) tools[k].visible = k === toolName(); }

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0), fingers = new Map(); let pinch = 0, trail = [], over = null;
function spot(e, y = 0) { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); aim(); ray.setFromCamera(ptr, camera); plane.constant = -y; return ray.ray.intersectPlane(plane, V()); }
const near = (p, m = 1.3) => p && Math.abs(p.x) < PW / 2 + m && Math.abs(p.z) < PH / 2 + m;
const pull = (c, m) => (e, y) => { const p = m.worldToLocal(spot(e, m.localToWorld(V(0, y, 0)).y)); return p.x * c.dx + p.z * c.dz; }, oldPull = pull(oldCurl, old.m), filmPull = pull(filmCurl, film.m);
canvas.addEventListener('pointerdown', e => {
  sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return; const p = spot(e), id = at(); if (!p) return;
  if (id === 'old') { if (!S.oldOff && near(p, 2.2)) { const [a, y] = oldCurl.tip(); act = { type: 'peel', c: oldCurl, pull: oldPull, y, off: a - oldPull(e, y), last: null }; } return; }
  if (id === 'film') { if (!S.filmOff && p.x < 1 && Math.abs(p.z) < 10) { const [a, y] = filmCurl.tip(); act = { type: 'peel', c: filmCurl, pull: filmPull, y, off: a - filmPull(e, y), last: null }; } return; }
  if (id === 'dust') { if (near(p, 2)) dab(p); return; }
  if (id === 'line') { if (Math.abs(p.x - S.g.x) < GW / 2 + 1.2 && Math.abs(p.z - S.g.z) < GH / 2 + 1.2 || near(p)) act = { type: 'line', dx: S.g.x - p.x, dz: S.g.z - p.z }; return; }
  if (id === 'tape') { if (p.x > HX - 3 && p.x < 1.6 && Math.abs(p.z) < PH / 2 + .6) stick(p.z); return; }
  if (id === 'lay') { if (S.swing > .1) { if (p.x > HX && S.swing > 1.6 && S.dust.length && near(p)) return dab(p); if (near(p, 2) || p.x < HX) act = { type: 'swing', a0: S.swing, x0: p.x, t: performance.now() }; return; } if (!S.pressed && near(p)) press(p); return; }
  if (near(p, 2.6)) { act = { type: id, last: null }; work(e); }
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') { const n = fingers.size; cam.tAz = clamp(cam.tAz - (e.clientX - f.x) * .006 / n, -1.2, 1.2); cam.tt = clamp(cam.tt - (e.clientY - f.y) * .004 / n, .06, 1.25); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .4, 1.4); pinch = d; } return; }
  if (act && f) for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) trail.push({ clientX: ev.clientX, clientY: ev.clientY });
  else if (!act && S.screen === 'play' && e.pointerType === 'mouse') over = { clientX: e.clientX, clientY: e.clientY };
});
function follow() { // moves are handled once per drawn frame
  if (trail.length && act) { const n = Math.min(10, trail.length), t = trail; trail = []; for (let i = 1; i <= n && act; i++) work(t[Math.round(i * t.length / n) - 1]); }
  if (over && !act && S.screen === 'play' && !S.busy) { const p = spot(over), id = at(); canvas.classList.toggle('grab', near(p, 2) || S.swing > .3 && p.x < 0); if (toolName() !== 'none') near(p, 2.4) && !(id === 'lay' && p.x < HX) ? hold(p, .5) : goal.follow && restTool(); } over = null;
}
function work(e) {
  const id = act.type;
  if (id === 'peel') { const u = act.pull(e, act.y) + act.off, now = performance.now(); act.want = Math.max(act.c.s, act.c.reach(Math.max(-act.c.D, Math.min(u, act.c.D)))); return; }
  if (id === 'swing') { const p = spot(e, 0); act.want = swingAt(p.x, act); return; }
  const p = spot(e); if (!p) return;
  if (id === 'line') { S.g.x = clamp(p.x + act.dx, -6, 7); S.g.z = clamp(p.z + act.dz, -6, 7); act.dirty = true; return; }
  if (!act.last) { act.last = p.clone(); hold(p); act.dirty = true; if (id !== 'bub') rubAt(id, p, .5); return; }
  const dx = p.x - act.last.x, dz = p.z - act.last.z, d = Math.hypot(dx, dz); if (d < .04) return; const n = Math.max(1, Math.ceil(d / .35));
  if (id === 'bub') { const q = Math.atan2(-dx, -dz), k = Math.atan2(Math.sin(q - yaw), Math.cos(q - yaw)); yaw += k * (1 - Math.exp(-d * (act.len ? 1.4 : 9))); }
  for (let i = 1; i <= n; i++) { const x = act.last.x + dx * i / n, z = act.last.z + dz * i / n; if (id === 'bub') shove(x, z, dx / n, dz / n); else rubAt(id, { x, z }, d / n); }
  act.last.copy(p); hold(p); act.dirty = true; act.len = (act.len || 0) + d; sfx.slice(clamp(d * .3, .05, .5), true);
}
// Where the glass has to be for its free edge to sit under the pointer, starting from where you grabbed it
const swingAt = (x, a) => { const r = 7.0, u0 = clamp((a.x0 - HX) / r, -1, 1), off = Math.cos(a.a0) - u0, c = clamp((x - HX) / r + off, -1, 1); return clamp(Math.acos(c), 0, a.a0 > Math.PI ? Math.PI + .1 : a.a0 + 1); };
const rubAt = (id, p, d) => { if (id === 'wet') rub(p.x, p.z, 2.15, d, (i, k) => { grease[i] *= Math.exp(-k * .42); wet[i] = Math.min(1, wet[i] + k * .8); }); else rub(p.x, p.z, 2.3, d, (i, k) => { wet[i] *= Math.exp(-k * .75); grease[i] *= Math.exp(-k * .02); }); S.up = true; };

// ---------- peeling ----------
function peel(dt) {
  if (act?.type !== 'peel') return false; const c = act.c, s0 = c.s; c.s = lerp(s0, act.want ?? s0, 1 - Math.exp(-dt * 16)); act.y = c.tip()[1]; act.speed = lerp(act.speed || 0, (c.s - s0) / Math.max(dt, .004), .25); if (c.s - s0 > .01) sfx.slice(.25, true); curl(c);
  if (c === oldCurl && act.speed > 22 && !S.snapped && c.s > 1.8) { S.snapped = true; sfx.ouch(); navigator.vibrate?.(40); say('Too fast. The glass is splintering. Slow down.', true); }
  if (c.s > c.D * .8) lift(c); return true;
}
const curl = c => { if (c === oldCurl) old.curl(c); else { film.curl(c); tab.curl(c); } };
function lift(c) { // past half way it lets go by itself and leaves
  const isOld = c === oldCurl, o = isOld ? [old.m] : [film.m, tab.m]; act = null; trail = []; S.busy = true; sfx.whoosh(); const s0 = c.s, y0 = o[0].position.y; if (isOld) S.oldOff = true; else S.filmOff = true;
  tween(.95, t => { c.s = lerp(s0, c.D * 1.9, Math.min(1, t * 1.7)); curl(c); const k = ease(clamp((t - .25) / .75, 0, 1)); for (const m of o) { m.position.set((isOld ? -5 : 5) * k, y0 + 13 * k, -20 * k); } }, () => { o.forEach(m => { m.visible = false; }); S.busy = false; measure(); sfx.ding(); if (S.guided) say(isOld ? (S.snapped ? 'Off, with splinters. Go slower on a real phone.' : 'Off in one piece. Now you can see the grease it was hiding.') : 'Clean and sticky. Do not touch it.'); });
}

// ---------- dust ----------
function drop(x, z, small) { const m = speck(small); m.position.set(x, .005, z); scene.add(m); const d = { x, z, m }; S.dust.push(d); return d; }
const clearDust = () => { for (const d of S.dust) { scene.remove(d.m); d.m.geometry.dispose(); } S.dust = []; };
function sprinkle(n) { reseed(1 + Math.floor(Math.random() * 1e6)); let k = 0; while (S.dust.length < n && k++ < 400) { const x = (rnd() - .5) * 5.8, z = (rnd() - .5) * 13.4; if (S.dust.every(d => Math.hypot(d.x - x, d.z - z) > 1.9)) drop(x, z, !S.guided && rnd() < .5); } }
function settle(x, z) { const d = drop(x, z, false); d.m.position.y = 5; tween(1.4, t => { d.m.position.set(x + Math.sin(t * 5) * .5 * (1 - t), 5 * (1 - ease(t)) + .005, z); }); }
function dab(p) { // a generous sticker: anything under it comes up
  hold(p, .3); act = { type: 'idle' }; S.redraw = true; const got = S.dust.filter(d => Math.abs(d.x - p.x) < 1.35 && Math.abs(d.z - p.z) < 1.5), T = tools.sticker; S.busy = true; S.dabs = (S.dabs || 0) + 1; const y = goal.pos.y;
  tween(.34, t => { const k = Math.sin(t * Math.PI); goal.pos.y = lerp(y, .02, k); T.position.copy(goal.pos); if (t > .5) for (const d of got) d.m.position.y = goal.pos.y + .02; }, () => { for (const d of got) { scene.remove(d.m); S.dust.splice(S.dust.indexOf(d), 1); } S.busy = false; got.length ? sfx.plop() : sfx.slice(.05, true); measure(); if (at() === 'lay' && !S.dust.length) { showTool(); restTool(); if (S.guided) say('Clear. Now drag the glass over, slowly, like closing a book.'); } else if (at() === 'dust' && S.guided && !S.dust.length) { sfx.ding(); say('Spotless. Keep the phone still from here.'); } });
}

// ---------- lining up. Millimetres: the worst gap error anywhere along the edge ----------
const err = () => { const { x, z, r } = S.g; return (Math.max(Math.abs(x) + Math.abs(r) * 7.2, Math.abs(z) + Math.abs(r) * 3.4)) * 10; };
function place() { plate.position.set(S.g.x - HX, S.lift || 0, S.g.z); plate.rotation.y = -S.g.r; hinge.rotation.z = S.swing; order(S.swing > 1.5); air.uOff.value.set(S.g.x, S.g.z, S.g.r); }
function nudge(dx, dz) { S.g.x += dx; S.g.z += dz; S.redraw = true; place(); measure(); }
addEventListener('keydown', e => { if (S.screen !== 'play' || at() !== 'line' || S.busy) return; const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || e.target === slide && k[0]) return; e.preventDefault(); nudge(k[0] * (e.shiftKey ? .1 : .02), k[1] * (e.shiftKey ? .1 : .02)); });
const advice = () => { const { x, z, r } = S.g, a = [[Math.abs(x) * 10, x > 0 ? 'Move it left a little.' : 'Move it right a little.'], [Math.abs(z) * 10, z > 0 ? 'Move it up a little.' : 'Move it down a little.'], [Math.abs(r) * 72, 'Use the slider to straighten it.']].sort((p, q) => q[0] - p[0]); return a[0][1]; };
function settleLine() { // guided mode pulls it the last half millimetre
  const g = S.g, k = S.guided ? .07 : .02, x = Math.abs(g.x) < k ? 0 : g.x, z = Math.abs(g.z) < k ? 0 : g.z; if (x !== g.x || z !== g.z) { const a = g.x, b = g.z; tween(.18, t => { g.x = lerp(a, x, t); g.z = lerp(b, z, t); place(); }, measure); }
}

// ---------- hinge ----------
function stick(z) {
  if (S.tapes.length >= 2) return; z = clamp(z, -6, 6); if (S.guided) z = S.tapes.length ? -S.tapes[0].z : z < 0 ? -3.8 : 3.8; if (S.tapes.some(t => Math.abs(t.z - z) < 1.7)) return say('Leave a gap. Two bits, far apart, hold it better.');
  const t = tape(); t.z = z; t.b.position.z = z; scene.add(t.b); t.a.position.set(.0, .004, z); hinge.add(t.a); S.tapes.push(t); sfx.thunk(); const m = [t.a, t.b]; tween(.25, k => { for (const o of m) o.scale.z = .3 + .7 * ease(k); }); measure();
  if (S.tapes.length === 2) { S.busy = true; if (S.guided) say('Now it opens like a book.'); tween(.5, () => {}, () => openBook()); }
}
const REST = Math.PI + .108;
function openBook(done) { S.busy = true; S.wide = true; view(OPEN.t, 0, OPEN.zoom, OPEN.x, OPEN.z); const a = S.swing; tween(1.3, t => { S.swing = lerp(a, REST, ease(t)); place(); }, () => { S.busy = false; sfx.thunk(); measure(); done?.(); }); }

// ---------- closing, spreading, bubbles ----------
function swinging(dt) {
  if (act?.type !== 'swing') return false; const s0 = S.swing; S.swing = lerp(s0, act.want ?? s0, 1 - Math.exp(-dt * 14)); const v = (s0 - S.swing) / Math.max(dt, .004); act.v = lerp(act.v || 0, v, .2); if (S.swing < 1.2) S.fast = Math.max(S.fast, act.v); place(); if (S.swing < .2) shut(); return true;
}
function shut() { // the last few degrees fall by themselves
  act = null; trail = []; S.busy = true; const a = S.swing; tween(.22, t => { S.swing = a * (1 - t * t); place(); }, () => { S.swing = 0; place(); air.uLaid.value = S.filmOff ? 1 : 0; air.uPress.value.set(0, 0, -3); for (const d of S.dust) d.stuck = true; sfx.thunk(); S.busy = false; S.wide = false; frameUp(); showTool(); measure(); if (S.guided) say(S.filmOff ? 'It is floating on air. Press the middle once and let go.' : 'The film is still on, so it cannot stick.', !S.filmOff); });
}
function press(p) {
  if (!S.filmOff) return say('Nothing happens. The backing film is still on.', true); p.x = clamp(p.x, -3, 3); p.z = clamp(p.z, -7, 7); S.pressed = true; S.centre = Math.hypot(p.x, p.z); S.busy = true; sfx.thunk(); sfx.whoosh(); makeBubbles(); const y0 = 0;
  tween(3, t => { air.uPress.value.set(p.x, p.z, .3 + (16 + S.centre) * (t * .55 + t * t * .45)); hinge.position.y = .035 - .006 * Math.sin(Math.min(1, t * 5) * Math.PI); }, () => { S.busy = false; measure(); sfx.ding(); if (S.guided) say(S.bub.some(b => b.stuck) ? 'It spread, but a speck is trapped under there.' : 'That dark wave is the glue taking hold. A few bubbles are left.'); });
}
function makeBubbles() { // hurry and a crooked press trap more air
  reseed(1 + Math.floor(Math.random() * 1e6)); S.bub = S.dust.map(d => ({ x: d.x, z: d.z, r: .42, stuck: true })); const n = Math.min(NB - S.bub.length, (S.guided ? 5 : 6) + Math.round(clamp((S.fast - 4) * .8, 0, 7)) + Math.round(clamp((S.centre - 2) * .7, 0, 4))); let k = 0, m = 0;
  while (m < n && k++ < 500) { const x = (rnd() - .5) * 5.4, z = (rnd() - .5) * 12.6; if (S.bub.every(b => Math.hypot(b.x - x, b.z - z) > 1.7)) { S.bub.push({ x, z, r: .24 + rnd() * .26 }); m++; } } sync(); }
function sync() { for (let i = 0; i < NB; i++) { const b = S.bub[i], u = air.uB.value[i]; b ? u.set(b.x, b.z, b.r, 1) : u.set(0, 0, 0, 1); } S.redraw = true; }
function shove(x, z, dx, dz) { // the card pushes air ahead of it; air over a speck stays
  const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; let hit = false;
  for (const b of S.bub) { const rx = b.x - x, rz = b.z - z, f = rx * ux + rz * uz, s = Math.abs(rx * uz - rz * ux); if (s > 2.75 || f > b.r + .12 || f < -.75) continue; hit = true; if (b.stuck) { b.r = Math.max(.27, b.r - l * .03); if (f < .1 && !b.told) { b.told = true; if (S.guided) say('That one has a speck under it, so it will not move.'); } continue; } const k = b.r + .12 - f; b.x += ux * k; b.z += uz * k; }
  for (let i = 0; i < S.bub.length; i++) for (let j = i + 1; j < S.bub.length; j++) { const a = S.bub[i], b = S.bub[j]; if (a.stuck || b.stuck) continue; if (Math.hypot(a.x - b.x, a.z - b.z) < (a.r + b.r) * .75) { const w = a.r * a.r + b.r * b.r; a.x = (a.x * a.r * a.r + b.x * b.r * b.r) / w; a.z = (a.z * a.r * a.r + b.z * b.r * b.r) / w; a.r = Math.min(.8, Math.sqrt(w)); S.bub.splice(j--, 1); } }
  const n = S.bub.length; S.bub = S.bub.filter(b => b.stuck || Math.abs(b.x) < GW / 2 - .12 && Math.abs(b.z) < GH / 2 - .12); if (S.bub.length < n) { sfx.plop(); navigator.vibrate?.(12); } if (hit || S.bub.length < n) sync();
}
const loose = () => S.bub.filter(b => !b.stuck).length;

function endAct() {
  follow(); const a = act; act = null; trail = []; if (!a) return; sfx.quiet(); if (a.type === 'look' || a.type === 'idle') return; const id = at(); if (S.up) { upload(); S.up = false; } if (a.type === 'line') { settleLine(); sfx.slice(.05, true); }
  if (a.type === 'swing') { const s = S.swing, b = s > 1.2 ? null : 0; if (b === 0) return shut(); if (s < REST - .1 && s > 1.2) { S.busy = true; tween(.5, t => { S.swing = lerp(s, s > 1.9 ? REST : s, ease(t)); place(); }, () => { S.busy = false; if (S.swing > .3 && S.swing <= 1.9) openBook(); if (S.guided) say('Keep hold of it until it is nearly shut.'); }); } return; }
  measure(); if (!S.guided || a.type === 'peel') return; const p = progress();
  if (p >= STEPS[S.step].need && !S.told) { S.told = true; sfx.ding(); say({ wet: 'All the grease is off. Wet streaks are left.', dry: 'Dry and clear. The rubbing left some fluff, so that is next.', line: 'Even gaps all round. Do not touch it now.', bub: 'Clear as a new screen.' }[id] || ''); } else if (id === 'line') say(advice());
  else if ((id === 'wet' || id === 'dry') && p > .72 && !S.nag && !S.told) { S.nag = true; say('Nearly. Look at the edges and corners.'); }
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else { endAct(); if (e.pointerType !== 'mouse' && !S.busy) restTool(); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerleave', () => { over = null; if (!act && S.screen === 'play' && !S.busy) restTool(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .4, 1.4); }, { passive: false });

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, plural = (n, w) => `${n || 'No'} ${w}${n === 1 ? '' : 's'}`;
function progress(id = at()) {
  if (id === 'old') return S.oldOff ? 1 : clamp((oldCurl.s - 1.5) / (oldCurl.D * .8 - 1.5), 0, .95); if (id === 'wet') return 1 - mean(grease); if (id === 'dry') return 1 - mean(wet) / Math.max(.05, S.wet0); if (id === 'dust') return 1 - S.dust.length / Math.max(1, S.dust0);
  if (id === 'line') { const e = err(); return e <= .8 ? 1 : clamp(1 - e / 40, 0, .95); } if (id === 'tape') return S.tapes.length / 2; if (id === 'film') return S.filmOff ? 1 : clamp(filmCurl.s / filmCurl.D / .8, 0, .95); if (id === 'lay') return S.swing > .1 ? .1 + .4 * (1 - S.swing / REST) : S.pressed ? 1 : .6; return S.pressed ? 1 - loose() / Math.max(1, S.bub0) : 0;
}
function measure() {
  if (S.screen !== 'play') return; const st = STEPS[S.step], id = at(); $('kg').textContent = { old: 'Cracked', wet: Math.round((1 - mean(grease)) * 100) + '% clean', dry: Math.round((1 - mean(wet)) * 100) + '% dry', dust: plural(S.dust.length, 'speck'), line: err() < .05 ? 'Spot on' : err().toFixed(1) + ' mm off', tape: plural(S.tapes.length, 'tape'), film: S.filmOff ? 'Sticky' : 'Film on', lay: S.pressed ? 'Stuck' : plural(S.dust.length, 'speck'), bub: plural(S.bub.length, 'bubble') }[id]; if (id === 'old' && S.oldOff) $('kg').textContent = 'Greasy';
  const p = clamp(progress() / st.need, 0, 1), ok = p >= .999; $('bar').hidden = !S.guided; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', ok ? 100 : Math.floor(p * 100));
  $('next').textContent = S.guided && !ok && !st.next ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok);
}
const slide = $('depth'); slide.oninput = () => { S.g.r = (Math.abs(+slide.value) < (S.guided ? .35 : .05) ? 0 : +slide.value) * Math.PI / 180; $('depthOut').textContent = S.g.r ? Math.abs(+slide.value).toFixed(1) + '° ' + (S.g.r > 0 ? 'right' : 'left') : 'Straight'; place(); S.redraw = true; measure(); }; slide.onchange = () => { if (S.guided) err() <= .8 ? S.told || (S.told = true, sfx.ding(), say('Even gaps all round. Do not touch it now.')) : say(advice()); };
function show(s) { S.screen = s; body.dataset.screen = s; if (size(camera)) S.redraw = true; }
function setStep(i) {
  S.step = i; S.told = S.nag = false; const st = STEPS[i], id = st.id; yaw = 0; showTool();
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; $('depthBox').hidden = !st.turn; document.querySelector('.ctl').classList.toggle('cutting', !st.turn);
  if (id === 'dry') S.wet0 = mean(wet); if (id === 'dust') { sprinkle(S.guided ? 7 : 9); S.dust0 = S.dust.length; }
  if (id === 'line') { const p = portrait(); plate.visible = true; S.g = { x: p ? 2 : 4.6, z: .9, r: .075 }; S.lift = .3; slide.value = 4.3; $('depthOut').textContent = '4.3° right'; const x = S.g.x; tween(.7, t => { S.g.x = x + 9 * (1 - ease(t)); place(); }, measure); }
  if (id === 'lay') { const spots = S.guided ? [[1.2, 2.2]] : [[1.6, 3.4], [-1.4, -4.2]]; spots.forEach(([x, z]) => settle(x + Math.random() * .8 - .4, z + Math.random() * 1.5)); showTool(); } if (id === 'bub') S.bub0 = loose();
  frameUp(); restTool(); const T = tool(); if (T) { T.position.copy(goal.pos); T.quaternion.copy(goal.q); T.position.y += 4; } measure(); if (S.guided) say(st.first);
}
function leave(go) { // write down the result. What you skipped stays skipped, and the phone shows it
  const id = at(), m = S.mark; if (id !== 'bub') m[id] = progress();
  if (id === 'old' && !S.oldOff) { lift(oldCurl); m.old = 0; return tween(1, () => {}, go); }
  if (id === 'dust') m.missed = S.dust.length;
  if (id === 'line') { const g = S.g, a = { ...g }, far = err() > 6; m.err = err(); if (far) say('You left it off the phone, so it lands crooked.', true); return tween(far ? .8 : .25, t => { if (far) { const k = ease(t); g.x = lerp(a.x, .17, k); g.z = lerp(a.z, .12, k); g.r = lerp(a.r, .02, k); } S.lift = .3 * (1 - t); place(); }, go); }
  if (id === 'tape' && S.tapes.length < 2) { const k = S.tapes.length ? .12 : .24; S.g.x += k; S.g.z += k * .8; S.g.r += k * .06; m.slip = true; say(S.tapes.length ? 'One bit of tape lets the glass twist.' : 'With no tape, the glass slides as you open it.', true); return openBook(go); }
  if (id === 'lay' && !S.pressed) { const fin = () => { if (S.filmOff) press(V(1.5, 0, 3)); tween(3.1, () => {}, go); }; if (S.swing > .1) { S.fast = 9; shut(); return tween(.4, () => {}, fin); } return fin(); }
  go();
}
$('next').onclick = () => { if (S.busy || tweens.length) return; endAct(); if (S.busy) return; const lock = S.step; leave(() => { if (S.step === lock && S.screen === 'play') lock === STEPS.length - 1 ? verdict() : setStep(lock + 1); }); };
let used = false;
function reset() {
  tweens.length = 0; act = null; clearDust(); for (const t of S.tapes) { scene.remove(t.b); hinge.remove(t.a); } Object.assign(S, { step: 0, busy: false, mark: {}, bub: [], tapes: [], g: { x: 0, z: 0, r: 0 }, swing: 0, fast: 0, lift: 0, oldOff: false, filmOff: false, snapped: false, pressed: false, centre: 0, wide: false, dabs: 0 }); grease.fill(1); wet.fill(0); upload(); uOn.value = 0; air.uLaid.value = 0; air.uPress.value.set(0, 0, -3); sync(); hinge.position.y = .035;
  oldCurl.s = 1.9; filmCurl.s = 0; curl(oldCurl); curl(filmCurl); old.m.visible = film.m.visible = tab.m.visible = true; old.m.position.set(0, .03, 0); film.m.position.set(0, 0, 0); tab.m.position.set(0, .012, 0); plate.visible = false; place(); for (const k in tools) tools[k].visible = false;
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; S.guided = guided; S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { if (cam.tt > .9) frameUp(); else view(1.12, .5, Math.max(.8, cam.tz), cam.to.x, 0); };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict: the screen comes on ----------
const ranks = [[92, 'Counter staff material', 'People pay for a fit like that.'], [76, 'Bubble free, almost', 'Nobody will see it unless you point.'], [56, 'Good from arm’s length', 'You will notice it. Your friends will not.'], [35, 'Fits, sort of', 'It is on. It is also bothering you already.'], [0, 'That was the spare', 'Good thing there are two in the pack.']];
let result;
function verdict() {
  const m = S.mark, soft = (v, a, b) => clamp(((v || 0) - a) / (b - a), 0, 1), pct = v => Math.round((v || 0) * 100), stuck = S.bub.filter(b => b.stuck).length, left = loose(), e = err(), on = S.filmOff && S.pressed; S.time = (performance.now() - S.t0) / 1000;
  const parts = { old: m.old ? (S.snapped ? 4 : 10) : 0, clean: Math.round(12 * soft(m.wet, .2, .92) + 8 * soft(m.wet > .1 ? m.dry : 0, .2, .94)), dust: on ? Math.round(25 * Math.pow(.62, stuck)) : 0, line: on ? Math.round(25 * clamp(1 - (e - .5) / 2.6, 0, 1)) : 0, bub: on ? Math.round(5 * clamp(1 - (S.centre - 2) / 4, 0, 1) + 15 * (1 - left / Math.max(1, S.bub.length + (S.bub0 || 0) - left))) : 0 };
  if (on) parts.bub = Math.round(5 * clamp(1 - (S.centre - 2) / 4, 0, 1) + 15 * clamp(1 - left / Math.max(5, S.bub0 || 5), 0, 1));
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1], stuck, left, e };
  show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true; for (const k in tools) tools[k].visible = false; S.wide = false; S.busy = false; view(.5, .5, portrait() ? 1.02 : 1.05, 0, 0); for (const t of S.tapes) tween(.6, k => { t.a.position.x = -k * 6; t.b.position.x = -k * 6; t.a.position.y = k * 4; t.b.position.y = k * 4; }, () => { t.a.visible = t.b.visible = false; }); tween(1.2, t => { uOn.value = ease(clamp(t * 2 - .8, 0, 1)); });
  $('rank').textContent = rank[1]; $('line').textContent = rank[2]; const no = 'The glass never stuck, because the backing film was left on.';
  const rows = [
    ['old', 'Old glass off', 10, !m.old ? 'You skipped this, so it was pulled off for you.' : S.snapped ? 'Pulled too fast, so it splintered.' : 'Slow and low. Off in one piece.'],
    ['clean', 'Clean screen', 20, `${pct(m.wet)}% of the grease wiped off, ${m.wet > .1 ? pct(m.dry) : 0}% of the streaks polished dry.`],
    ['dust', 'No dust', 25, !on ? no : stuck ? `${plural(stuck, 'speck')} trapped under the glass, for good.` : 'Not one speck got under.'],
    ['line', 'Straight', 25, !on ? no : m.slip ? `It slid without enough tape, and landed ${e.toFixed(1)} mm off.` : e < .5 ? 'Even gaps all round.' : `${e.toFixed(1)} mm off at the worst corner.`],
    ['bub', 'No bubbles', 20, !on ? no : left ? `${plural(left, 'bubble')} left behind.` : S.centre > 3 ? 'All pushed out, though you pressed far from the middle.' : 'Pressed in the middle, and every bubble pushed out.']];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { old: 'Next time, peel slower and keep the glass low.', clean: 'Next time, wipe right into the corners, then polish until no streak is left.', dust: 'Next time, look along the screen before you close the glass. Dust hides from above.', line: m.slip ? 'Next time, use two bits of tape, far apart.' : 'Next time, take longer to line it up while the film is still on.', bub: 'Next time, close it slowly, press the middle once, and push every bubble to the nearest edge.' };
  $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Go and do your real one.' : on ? tips[worst[0]] : 'Next time, peel the film off the sticky side before you close the glass.';
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); tween(1.3, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 putting on a phone screen protector in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'phone', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap() { const hide = Object.values(tools).map(o => [o, o.visible]); hide.forEach(([o]) => { o.visible = false; }); camera.up.set(0, 1, 0); camera.position.set(17, 31, 25); camera.lookAt(.2, -.6, .3); const f = camera.fov; camera.fov = 18; const c = photo(camera, 960, 640); camera.fov = f; hide.forEach(([o, v]) => { o.visible = v; }); size(camera); S.redraw = true; return c; }
async function makeCard() {
  const c = await drawCard({ title: ['I saved a', 'phone screen'], after: snap(), before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Fit one in 3D', lines: [`Fitted in ${clock(S.time)}`, result.stuck || result.left ? [result.stuck && plural(result.stuck, 'speck'), result.left && plural(result.left, 'bubble')].filter(Boolean).join(', ') : result.parts.bub ? 'No dust, no bubbles' : 'It never stuck', 'Can you beat me?'] }); end.card(c, result.total);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; let moving = !!act || tweens.length > 0 || S.busy || S.redraw; S.redraw = false;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (trail.length || over) moving = true; follow(); if (peel(dt)) moving = true; if (swinging(dt)) moving = true; if (act?.type === 'line') place(); if (S.up) { upload(); S.up = false; } if (act && now - (S.m || 0) > 90) { S.m = now; measure(); }
  const k = 1 - Math.exp(-dt * 6); for (const [a, b] of [['az', 'tAz'], ['t', 'tt'], ['zoom', 'tz']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } const wide = S.wide ? 1 : 0; if (cam.at.distanceTo(cam.to) > .004) { cam.at.lerp(cam.to, k); moving = true; } aim();
  const T = tool(); if (T && !S.busy) { if (goal.follow) { if (!T.position.equals(goal.pos)) moving = true; T.position.lerp(goal.pos, Math.min(1, (now - goal.follow) / 110)); if (T.quaternion.angleTo(goal.q) > .004) { T.quaternion.slerp(goal.q, 1 - Math.exp(-dt * 24)); moving = true; } } else if (T.position.distanceTo(goal.pos) > .01 || T.quaternion.angleTo(goal.q) > .004) { const g = 1 - Math.exp(-dt * 7); T.position.lerp(goal.pos, g); T.quaternion.slerp(goal.q, g); moving = true; } if (moving) clear(T, toolName()); }
  if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); hints(); if (!S.dark) draw(camera, moving, dt);
}
reset(); await paintScreen(); view(.5, .42, 1.12); Object.assign(cam, { t: cam.tt, az: cam.tAz, zoom: cam.tz }); size(camera); aim(); plate.visible = true; await renderer.compileAsync(scene, camera); plate.visible = false; $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { plate, grease, upload, old, oldCurl, film, tab, phone, S, tools, renderer, cam, camera, THREE, goal, scene, progress, measure, begin, setStep, leave, verdict, view, tweens, look, stage, err, place, shut, press, openBook, stick, air, uOn, get act() { return act; }, sync };
