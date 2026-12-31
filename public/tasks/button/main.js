// Sew on a button: the eight steps, hands-on input, score and share card. The set is in set.js, everything on it in things.js.
import * as THREE from 'three';
import { $, V, clamp, lerp, canvas, stage, renderer, scene, size, draw, photo, look } from './set.js';
import * as T from './things.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const { coat, uni, needle, match, scissors, mark, hint, paper, HOLE, DISH, BACK, EYE, LEN, holes } = T;
const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEPS = [
  { id: 'thread', stat: 'Misses', title: 'Thread the needle', view: { t: .98, az: .1, zoom: .3 },
    how: 'A fuzzy end splits on the eye. Snip it clean first, then push it straight through.', first: 'Tap anywhere to snip the fuzzy end. Then drag the thread into the eye.', solo: 'Get the thread through the eye.' },
  { id: 'knot', stat: 'Wraps', title: 'Knot the end', view: { t: 1.02, az: .1, zoom: .56 },
    how: 'Double the thread and hold the ends against the needle. Wrap it round three or four times, then slide the wraps all the way down to the end.', first: 'Draw three or four circles anywhere to wrap. Each tap also makes one wrap.', solo: 'Make a knot that will not slip through the cloth.' },
  { id: 'place', stat: 'Off centre', title: 'Set the button and a matchstick', view: { t: .46, az: .12, zoom: .66 },
    how: 'The chalk cross marks where the old button was. The matchstick goes across the top, so your stitches stay a little long. A thick coat needs that room.', first: 'Drag the button onto the chalk cross.', solo: 'Put the button where it belongs. Think about how thick the coat is.' },
  { id: 'sew', stat: 'Stitches', title: 'Sew over the matchstick', view: { t: .5, az: .12, zoom: .39 },
    how: 'Up through one hole, over the matchstick, and down through the hole opposite. Three stitches on each side. Pull until snug, not hard.', first: 'Tap the ringed hole to bring the needle up.', solo: 'Sew it on. Use all four holes.' },
  { id: 'shank', stat: 'Wraps', title: 'Wrap a neck under the button', view: { t: 1.24, az: .16, zoom: .42 },
    how: 'Slide the matchstick out and lift the button. Then wrap the loose stitches underneath about six times. This neck gives the buttonhole room to sit.', first: 'Drag the matchstick out sideways.', solo: 'Give the button some height to stand on.' },
  { id: 'tie', stat: 'Knots', title: 'Tie off at the back', view: { t: .5, az: .12, zoom: .42 },
    how: 'Turn the coat over. Slide the needle under your stitches, then pull the loop tight. Do it twice, because one knot can work loose.', first: 'Press on the stitches, then drag away to pull the loop tight.', solo: 'Lock the thread so it cannot come undone.' },
  { id: 'snip', stat: 'Tail', title: 'Snip the thread', view: { t: .5, az: .12, zoom: .36 },
    how: 'Leave a tail of about 3 mm. Cut any closer and you can nick the knot.', first: 'Move along the thread and let go to cut. Aim for 2 to 6 mm from the knot.', solo: 'Cut the thread. Not too close.' },
  { id: 'tug', stat: 'Tugs', title: 'Give it three good tugs', next: 'Get my verdict', view: { t: .92, az: .2, zoom: .6 },
    how: 'Better it comes off now than on the train. Pull the button hard, three times.', first: 'Drag the button up and let go. Three times.', solo: 'See if it holds.' },
];
const S = { screen: 'start', guided: true, step: 0, busy: false, t0: 0, time: 0 }, at = () => STEPS[S.step].id;
const B = new THREE.Vector2(), main = new T.Rope(44), loop = new T.Rope(28), lead = new T.Strand(14), legs = holes.map(() => new T.Pair(10, coat)), wrap = new T.Pair(300, coat), coil = new T.Pair(260), tail = new T.Pair(14, coat); coil.root = new THREE.Group(); scene.add(coil.root); for (const s of [coil.a, coil.b]) coil.root.add(s.mesh);
const fray = new THREE.Group(); scene.add(fray); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, k = .1 + (i % 3) * .05, pts = []; for (let j = 0; j < 8; j++) { const t = j / 7; pts.push(V(t * (.3 + (i % 4) * .05), Math.cos(a) * k * t * t + Math.cos(a) * .012, Math.sin(a) * k * t * t + Math.sin(a) * .012)); } new T.Strand(8, .011, fray, T.yarn, 6).set(pts, 4); }
const button = T.makeButton(coat), rings = new THREE.Group(); let bits = [], act = null, ready = false;
const camera = new THREE.PerspectiveCamera(20, 1, 2, 200), cam = { t: .5, az: .1, zoom: 1, tt: .5, tAz: .1, tz: 1, at: V(0, 0, 0), to: V(0, 0, 0) };
const portrait = () => stage.clientWidth < stage.clientHeight * 1.02; new ResizeObserver(() => { if (size(camera)) S.redraw = true; }).observe(stage);
function aim() {
  const p = portrait(), f = Math.tan(camera.fov * Math.PI / 360), d = Math.max((p ? 6 : 9) / (f * camera.aspect), (p ? 7.4 : 7.4) / f) * cam.zoom, s = Math.sin(cam.t);
  camera.position.set(cam.at.x + Math.sin(cam.az) * s * d, cam.at.y + Math.cos(cam.t) * d, cam.at.z + Math.cos(cam.az) * s * d); camera.up.set(0, 0, -1); if (cam.t > .7) camera.up.set(0, 1, 0); camera.lookAt(cam.at); camera.updateMatrixWorld();
}
const view = (t, az, zoom, x = 0, y = 0, z = 0) => { cam.tt = t; cam.tAz = az; cam.tz = zoom; cam.to.set(x, y, z); };
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };

// ---------- the needle: N is where it is, G where it is going ----------
const N = { tip: V(0, 0, 0), dir: V(0, 1, 0), face: V(0, 0, 1) }, G = { tip: V(0, 0, 0), dir: V(0, 1, 0), k: 9 }, M4 = new THREE.Matrix4();
function setNeedle() { const y = N.dir.clone().normalize(), z = N.face.clone().addScaledVector(y, -N.face.dot(y)).normalize(), x = V(0, 0, 0).crossVectors(y, z); needle.quaternion.setFromRotationMatrix(M4.makeBasis(x, y, z)); needle.position.copy(N.tip); }
const eye = () => N.tip.clone().addScaledVector(N.dir.clone().normalize(), EYE);
const go = (tip, dir, snap) => { G.tip.copy(tip); G.dir.copy(dir).normalize(); if (snap) { N.tip.copy(tip); N.dir.copy(G.dir); setNeedle(); } };
const topOf = h => V(B.x + holes[h][0], S.by + DISH + .02, B.y + holes[h][1]), back = () => V(-B.x, .03, B.y);
const floorAt = (x, z) => { if (S.flip > .5) return 0; const r = Math.hypot(x - B.x, z - B.y); if (S.placed && r < 1.25 && S.tilt < .1) return S.by + (r < .85 ? DISH : .3); return T.give(x, z); };
function rest(snap) { // where the needle waits
  const p = portrait(), id = at(); canvas.classList.remove('holding'); S.hover = false; G.k = 9;
  if (id === 'thread') { N.face.set(.1, .5, .85); go(V(-1.9, -.15, .5), V(.1, 1, -.1), snap); } else if (id === 'knot') { N.face.set(.2, .1, 1); go(V(-.9, 6.1, .2), V(.3, -1, .12), snap); }
  else if (id === 'sew') go(V(B.x + (p ? .75 : 1.7), 1.5, B.y + (p ? 1.75 : .9)), p ? V(.28, .5, .8) : V(.75, .4, .42), snap); else if (id === 'tie') go(back().add(V(1.15, .5, .75)), V(.8, .32, .5), snap); else if (id === 'snip') go(back().add(V(p ? 2.5 : 3.1, .55, .55)), V(.86, .3, .4), snap);
}

// ---------- the button, its neck, and everything that hangs on it ----------
const used = h => S.st.some(s => s.i === h || s.j === h), crosses = s => holes[s.i][1] !== holes[s.j][1], count = (a, b) => S.st.filter(s => s.i === a && s.j === b || s.i === b && s.j === a).length, neck = () => S.matched && S.st.some(crosses) ? .42 : .06;
function dress() {
  button.position.set(B.x + S.sway.x, S.by + S.lift, B.y + S.sway.z); button.rotation.set(-S.tilt + S.sway.z * .35, 0, -S.sway.x * .35); button.updateMatrix(); const w = Math.min(1, S.wraps / 4), high = S.placed && !S.broken && S.by + S.lift > .12 && at() !== 'place';
  legs.forEach((g, h) => { g.visible = high && used(h); if (!g.visible) return; const [x, z] = holes[h], a = V(B.x + x * .5, T.give(B.x, B.y) - .02, B.y + z * .5), b = V(x, .03, z).applyMatrix4(button.matrix), pts = []; for (let i = 0; i < 10; i++) { const t = i / 9, q = a.clone().lerp(b, t), c = V(B.x + S.sway.x * t, q.y, B.y + S.sway.z * t); q.lerp(c, w * .55 * Math.sin(t * Math.PI)); pts.push(q); } g.set(pts); });
  wrap.visible = high && S.wraps > .15; if (wrap.visible) { const base = T.give(B.x, B.y), room = Math.max(.12, S.by + S.lift - base - .1), pitch = Math.min(.128, room / Math.max(1, S.wraps)); const p = T.helix(S.wraps, .155, pitch); for (const q of p) { const t = q.y / room; q.x += B.x + S.sway.x * t; q.y += base + .06; q.z += B.y + S.sway.z * t; } S.wrapEnd = p.at(-1).clone(); wrap.set(p); }
}
function rebuild(s) { s.pair.set(T.arc(s.i, s.j, s.slot, crosses(s) && S.matchOn ? DISH + .33 : DISH + .055, s.slack)); }
function addStitch(i, j, q) { const s = { i, j, q, slot: T.slotOf(count(i, j)), slack: q < .95 ? lerp(.7, .12, q) : 0, pair: new T.Pair(27, button) }; S.st.push(s); bits.push(s.pair); rebuild(s); return s; }
function backBar(i, j) { const n = S.bars++, a = holes[i], b = holes[j], pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, o = ((n % 5) - 2) * .035; pts.push(V(B.x + lerp(a[0], b[0], t) * .8 + o, BACK + .01 - Math.sin(t * Math.PI) ** .5 * .06 - (n % 3) * .015, B.y + lerp(a[1], b[1], t) * .8 + o * .6)); } const p = new T.Pair(13, coat).set(pts); bits.push(p); }
function lump(x, z, k) { const o = T.knot.clone(); o.visible = true; o.traverse(m => { m.frustumCulled = false; }); o.scale.setScalar(k); o.position.set(B.x + x, BACK - .05 * k, B.y + z); o.rotation.set(x * 9, z * 9, 1); coat.add(o); bits.push({ drop: () => o.removeFromParent() }); return o; }
function dropMatch(way = 1) { if (!S.matchOn) return; S.matchOn = false; const x = match.position.x; tween(.5, t => { match.position.x = x + way * 9 * ease(t); match.position.y = lerp(match.position.y, 1, t * .2); }, () => { match.visible = false; }); }

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(), fingers = new Map(), UP = V(0, 1, 0); let pinch = 0, over = null;
const rayAt = e => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); aim(); ray.setFromCamera(ptr, camera); };
const spot = (e, y = 0) => { rayAt(e); return ray.ray.intersectPlane(plane.set(UP, -y), V(0, 0, 0)) || V(99, 0, 99); };
const facing = (e, p) => { rayAt(e); return ray.ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(V(0, 0, 0)), p), V(0, 0, 0)) || p.clone(); };
const flatDist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const nearHole = p => holes.map((h, i) => [Math.hypot(p.x - B.x - h[0], p.z - B.y - h[1]), i]).sort((a, b) => a[0] - b[0])[0];
function winder() { return { n: 0, a: null, x: 0, y: 0 }; }
function wind(w, x, y) { const dx = x - w.x, dy = y - w.y; if (Math.hypot(dx, dy) < 7) return 0; const a = Math.atan2(dy, dx); let d = 0; if (w.a != null) { d = Math.atan2(Math.sin(a - w.a), Math.cos(a - w.a)); if (Math.abs(d) > 2) d = 0; w.n += d / 6.2832; } w.a = a; w.x = x; w.y = y; return d; }
const snug = d => d < 110 ? d / 110 : 1 + (d - 110) / 420, TIGHT = 1.42;

const H = { // what a press does in each step. Anything else turns the camera
  thread(e) { if (S.threaded) return null; return { type: 'thread', from: facing(e, S.end), start: S.end.clone() }; },
  knot(e) { if (S.knotted) return null; return { type: 'knot', w: { ...winder(), x: e.clientX, y: e.clientY }, base: S.turns, slide0: S.slide }; },
  place(e) {
    const p = spot(e, .2), db = flatDist(p, button.position), dm = Math.max(0, Math.abs(p.x - match.position.x) - 2.1) + Math.abs(p.z - match.position.z); if (S.matchOn) return null;
    if (S.placed && dm < 1.8 && !(db < 1.2 && dm > .7)) return { type: 'match', from: p, start: match.position.clone() }; if (db < 2.1) { S.placed = false; return { type: 'button', from: p, start: button.position.clone() }; } return null;
  },
  sew(e) {
    const p = spot(e, S.by + DISH), [d, h] = nearHole(p); if (S.open) return { type: 'pull', h, near: d < .75, base: S.open.t, more: true, ready: true };
    if (d > 1.5) return null; if (S.side === 'below') { needleUp(h); return { type: 'idle' }; } if (h === S.last) { if (S.guided) say('That is the hole you came up through. Use the one opposite.', true); else sfx.ouch(); return { type: 'idle' }; } const a = { type: 'pull', h, ready: false, base: 0 }; needleDown(h, a); return a;
  },
  shank(e) { if (S.matchOn) return flatDist(spot(e, .4), V(B.x, 0, B.y)) < 4.6 ? { type: 'out', x0: match.position.x } : null; if (!S.lifted) return null; return { type: 'wrap', w: { ...winder(), x: e.clientX, y: e.clientY }, base: S.wraps }; },
  tie(e) { if (S.open) return { type: 'pull', base: S.open.t, more: true, ready: true }; if (flatDist(spot(e), back()) > 2 || S.knots >= 4) return null; const a = { type: 'pull', ready: false, base: 0 }; needleUnder(a); return a; },
  snip(e) { if (S.cut != null) return null; return { type: 'snip' }; },
  tug(e) { const p = spot(e, .5); if (S.broken || S.tugs >= 3 || flatDist(p, V(B.x, 0, B.y)) > 2.6) return null; return { type: 'tug' }; },
};
canvas.addEventListener('pointerdown', e => {
  if (!ready) return; sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { endAct(); act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
  if (S.busy || act) return; act = { type: 'look' }; if (S.screen !== 'play' || e.button) return;
  act = H[at()](e) || act; act.x = act.px = e.clientX; act.y = act.py = e.clientY; act.far = 0; if (act.type === 'snip') jaws(e);
});
canvas.addEventListener('pointermove', e => {
  if (!ready) return; const f = fingers.get(e.pointerId);
  if (f && act?.type === 'look') { const n = fingers.size; cam.tAz = clamp(cam.tAz - (e.clientX - f.x) * .006 / n, -1.3, 1.3); cam.tt = clamp(cam.tt - (e.clientY - f.y) * .004 / n, .12, 1.3); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .2, 1.1); pinch = d; } return; }
  if (act && f) { const list = e.getCoalescedEvents?.() || []; for (const ev of act.w && list.length ? list : [e]) drag(ev); } else if (!act && S.screen === 'play' && e.pointerType === 'mouse') over = { clientX: e.clientX, clientY: e.clientY };
});
function drag(e) {
  const a = act, d = Math.hypot(e.clientX - a.x, e.clientY - a.y); a.far = Math.max(a.far, d); S.dirty = true;
  if (a.type === 'thread') { S.end.copy(a.start).add(facing(e, a.start).sub(a.from)); const c = eye(); S.end.x = clamp(S.end.x, c.x - 2, c.x + 1.6); S.end.y = clamp(S.end.y, c.y - 2, c.y + 1.6); a.near = Math.min(a.near ?? 9, S.end.distanceTo(c)); if (S.fuzzy) { if (S.end.distanceTo(c) < .34) { S.tries++; endAct(true); sfx.ouch(); say('The fuzzy end splits on the eye. Tap to snip it clean.', true); springBack(); measure(); } } else if (S.end.distanceTo(c) < (S.guided ? .42 : .24)) through(); }
  else if (a.type === 'knot') {
    const r = wind(a.w, e.clientX, e.clientY); if (!a.pull && S.turns >= (S.guided ? 2.4 : 1) && d > 80 && Math.abs(a.w.n) < .1) a.pull = true;
    if (a.pull) { S.slide = clamp(a.slide0 + Math.max(0, d - 60) / 100, 0, 1); sfx.slice(.25, true); if (S.slide >= 1) knotDone(); } else if (!S.slide) { S.turns = Math.min(8, a.base + Math.abs(a.w.n)); if (r) sfx.slice(.15, true); measure(); }
  }
  else if (a.type === 'button' || a.type === 'match') { const p = spot(e, .2), o = a.type === 'button' ? button : match; o.position.x = clamp(a.start.x + p.x - a.from.x, -4.6, 3); o.position.z = clamp(a.start.z + p.z - a.from.z, -4, 5); if (o === button) { B.set(o.position.x, o.position.z); } canvas.classList.add('holding'); measure(); }
  else if (a.type === 'pull') { const t = Math.max(a.t ?? a.base, a.base * (a.more ? 1 : 0) + snug(d)); if (d > 6 && t > (a.t ?? 0) + .02) sfx.slice(clamp(t * .4, .1, .6), true); a.t = Math.min(t, 1.8); if (a.ready) tighten(a); }
  else if (a.type === 'out') { match.position.x = a.x0 + (e.clientX - a.x) / stage.clientWidth * 9; if (Math.abs(e.clientX - a.x) > 60) { const w = Math.sign(e.clientX - a.x); act = { type: 'idle' }; freeMatch(w); } }
  else if (a.type === 'wrap') { if (wind(a.w, e.clientX, e.clientY)) sfx.slice(.15, true); S.wraps = clamp(a.base + Math.abs(a.w.n), 0, 12); measure(); }
  else if (a.type === 'snip') jaws(e);
  else if (a.type === 'tug') { S.pull = clamp(d / 130, 0, 1.15); a.dx = e.clientX - a.x; }
}
function endAct(cancel) {
  const a = act; act = null; if (!a) return; sfx.quiet(); if (a.type === 'look' || a.type === 'idle') return; const tap = a.far < 12 && !cancel, id = at(); S.dirty = true;
  if (a.type === 'thread') { if (cancel || S.threaded) return; if (tap) { if (S.fuzzy) return trim(); return S.guided && say('Clean end. Now drag it into the eye of the needle.'); } if (a.near < 1.1) { S.tries++; if (S.guided) say('Close. Slide it right over the gold eye.'); } springBack(); }
  else if (a.type === 'knot') { if (tap && !S.slide) { const b = S.turns; tween(.3, t => { S.turns = Math.min(8, b + ease(t)); S.dirty = true; }, () => { sfx.slice(.3, true); measure(); wrapsTalk(); }); } else wrapsTalk(); }
  else if (a.type === 'button') { const d = Math.hypot(B.x, B.y); if (S.guided && d < .6) B.multiplyScalar(.08); S.placed = true; S.by = .02; sfx.thunk(); if (d > 2.2) { if (S.guided) say('A bit further. Drop it on the chalk cross.'); } else { mark.visible = Math.hypot(B.x, B.y) > .9; if (S.guided) say('Good spot. Now lay the matchstick across the top.'); } }
  else if (a.type === 'match') { if (Math.abs(match.position.z - B.y) < 1.15 && Math.abs(match.position.x - B.x) < 2.4) { S.matchOn = S.matched = true; match.position.set(B.x + clamp(match.position.x - B.x, -.4, .4), .42, B.y); sfx.thunk(); if (S.guided) { sfx.ding(); say('That keeps the stitches a little long. Ready to sew.'); } } else { match.position.y = .1; if (S.guided) say('Lay it right across the button.'); } }
  else if (a.type === 'pull') { if (a.more && tap && id === 'sew' && a.near) { closeStitch(); return needleUp(a.h); } if (a.ready) settle(a); else a.gone = true; }
  else if (a.type === 'out') { if (tap || Math.abs(match.position.x - a.x0) > .4) freeMatch(1); }
  else if (a.type === 'wrap') { const talk = () => { if (S.guided && !S.told && S.wraps >= 5) { S.told = true; sfx.ding(); say('A firm little neck. That is enough.'); } else if (S.wraps > 9 && !S.over) { S.over = true; say('That is plenty. Any more and it gets lumpy.', true); } }; if (tap) { const b = S.wraps; tween(.35, t => { S.wraps = Math.min(12, b + ease(t)); S.dirty = true; }, () => { sfx.slice(.3, true); measure(); talk(); }); } else talk(); }
  else if (a.type === 'snip') { if (!cancel && S.jaw) cutThread(); }
  else if (a.type === 'tug') tugged();
  measure();
}
const up = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; } else endAct(e.type !== 'pointerup'); if (e.pointerType !== 'mouse') canvas.classList.remove('holding'); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerleave', () => { over = null; if (!act && ready && S.screen === 'play' && !S.busy && S.hover) rest(); if (at() === 'snip' && !act && S.cut == null) jaws(null); });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .2, 1.1); }, { passive: false });
function hover() { // with a mouse the needle and scissors sit under the pointer
  if (!over || act || S.busy || S.screen !== 'play') { over = null; return; } const id = at(), e = over; over = null; canvas.classList.remove('holding');
  if (id === 'sew' && S.side === 'above' && !S.open) { const p = spot(e, S.by + .5); if (flatDist(p, V(B.x, 0, B.y)) < 2.4) { S.hover = true; G.k = 40; go(p, portrait() ? V(.28, .8, .55) : V(.5, .8, .3)); canvas.classList.add('holding'); } else if (S.hover) rest(); }
  else if (id === 'snip' && S.cut == null) { jaws(e); canvas.classList.toggle('holding', !!S.jaw); }
}

// ---------- step 1 and 2: thread and knot ----------
const startEnd = () => { const c = eye(), r = V(1, 0, 0).applyQuaternion(camera.quaternion), u = V(0, 1, 0).applyQuaternion(camera.quaternion); return c.addScaledVector(r, -1.05).addScaledVector(u, -.5); };
function springBack() { const a = S.end.clone(), b = startEnd(); tween(.3, t => { S.end.lerpVectors(a, b, ease(t)); S.dirty = true; }); }
function trim() { S.busy = true; const c = S.end.clone(); scissors.visible = true; scissors.scale.setScalar(.42); scissors.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - .2, 0, -.35))); const off = V(.4, -2.2, 0).applyQuaternion(camera.quaternion), cut = c.clone().add(V(-.12, 0, 0).applyQuaternion(camera.quaternion));
  tween(.28, t => { scissors.position.copy(cut).addScaledVector(off, 1 - ease(t)); T.open(.34); }, () => tween(.14, t => T.open(.34 * (1 - t)), () => { sfx.thunk(); S.fuzzy = false; const f = fray.position.clone(); fray.visible = true; S.falling = true; tween(.4, t => { fray.position.set(f.x + t * .2, f.y - t * t * 3, f.z); scissors.position.copy(cut).addScaledVector(off, ease(t)); }, () => { fray.visible = S.falling = false; scissors.visible = false; scissors.scale.setScalar(1); S.busy = false; measure(); if (S.guided) say('Clean end. Now drag it into the eye of the needle.'); }); })); }
function through() { act = { type: 'idle' }; S.busy = true; S.threaded = true; sfx.ding(); const a = S.end.clone(), c = eye(), o = c.clone().add(V(.9, -.5, -.35)); tween(.6, t => { t < .3 ? S.end.lerpVectors(a, c, t / .3) : S.end.lerpVectors(c, o, (t - .3) / .7); S.passed = Math.max(0, (t - .3) / .7); }, () => { S.busy = false; say(S.tries ? 'Through. That took a few goes, and it always does.' : 'Straight through on the first go.'); measure(); }); }
function wrapsTalk() { if (!S.guided || S.slide) return; if (S.turns >= 2.9 && !S.told) { S.told = true; say('That will hold. Now drag one long straight line down to slide the wraps to the end.'); } else if (S.turns > 6 && !S.over) { S.over = true; say('That is a big knot. Slide it down now.', true); } }
function knotDone() { S.knotted = true; act = { type: 'idle' }; sfx.ding(); say(S.turns < 2.4 ? 'A small knot. It may slip through the cloth.' : S.turns > 6 ? 'It holds, but it makes a lump at the back.' : 'Neat knot, right at the end.', S.turns < 2.4 || S.turns > 6); measure(); }

// ---------- step 4: up and down ----------
function needleUp(h) { // from under the cloth, out through the hole
  S.busy = true; needle.visible = true; const p = topOf(h); if (S.lastDown != null) backBar(S.lastDown, h); S.last = h; sfx.plop(); N.face.set(0, 0, 1); main.len = .4; main.lay(p, p);
  tween(.5, t => { const y = lerp(-LEN - .4, .9, ease(t)); N.tip.set(p.x, p.y + LEN + y, p.z); N.dir.set(0, -1, 0); setNeedle(); const out = eye().y > p.y + .1; main.visible = out; if (out) main.len = Math.max(.5, eye().distanceTo(p) * 1.15); }, () => {
    const a = N.tip.clone(), d = N.dir.clone(); rest(); const b = G.tip.clone(), g = G.dir.clone(), l0 = main.len; tween(.42, t => { const k = ease(t); N.tip.lerpVectors(a, b, k); N.tip.y += Math.sin(k * Math.PI) * .6; N.dir.copy(d).lerp(V(.9, .1, .2), Math.sin(k * Math.PI) * .8).lerp(g, k).normalize(); setNeedle(); main.len = lerp(l0, 7, k); }, () => { S.side = 'above'; S.busy = false; measure(); if (S.guided && S.st.length < 1) say('Now press the hole opposite and keep dragging, to pull it snug.'); }); });
}
function needleDown(h, a) {
  S.busy = true; const p = topOf(h), t0 = N.tip.clone(), d0 = N.dir.clone(), from = topOf(S.last); canvas.classList.remove('holding');
  tween(.16, t => { const k = ease(t); N.tip.lerpVectors(t0, V(p.x, p.y + .25, p.z), k); N.dir.copy(d0).lerp(UP, k).normalize(); setNeedle(); }, () => { sfx.plop(); tween(.3, t => { N.tip.set(p.x, p.y + .25 - t * t * (LEN + .8), p.z); N.dir.copy(UP); setNeedle(); }, () => {
    needle.visible = main.visible = false; loop.visible = true; S.busy = false; S.side = 'below'; S.lastDown = h; S.open = { i: S.last, j: h, a: from, b: p, t: 0 }; a.ready = true; a.t ??= 0; tighten(a); if (a.gone) settle(a); measure(); }); });
}
function needleUnder(a) { // step 6: under the stitches, leaving a loop
  S.busy = true; const c = back(), t0 = N.tip.clone(), d0 = N.dir.clone(), flat = V(1, .1, .1).normalize(); tween(.22, t => { const k = ease(t); N.tip.lerpVectors(t0, c.clone().add(V(.45, .03, .02)), k); N.dir.copy(d0).lerp(flat, k).normalize(); setNeedle(); }, () => { sfx.plop(); tween(.34, t => { N.tip.copy(c).add(V(lerp(.45, -LEN - .5, ease(t)), .03 + t * .25, 0)); N.dir.copy(flat); setNeedle(); }, () => {
    loop.visible = true; loop.len = 4; for (let i = 0; i < loop.n; i++) { const q = i / (loop.n - 1) * 6.283; loop.p[i].set(c.x + .7 * (1 - Math.cos(q)) * .9, .05, c.z + .9 * Math.sin(q)); loop.o[i].copy(loop.p[i]); } go(N.tip, N.dir); S.busy = false; S.open = { a: c.clone().add(V(.02, 0, -.1)), b: c.clone().add(V(-.02, 0, .1)), t: 0 }; a.ready = true; a.t ??= 0; tighten(a); if (a.gone) settle(a); measure(); }); });
}
function tighten(a) { const o = S.open; if (!o) return; o.t = Math.max(o.t, a.t); const t = Math.min(1, o.t); loop.len = lerp(at() === 'sew' ? 4.4 : 4, at() === 'sew' ? .85 : .3, t); if (o.t >= 1 && !o.done) { o.done = true; sfx.ding(); navigator.vibrate?.(12); if (S.guided && !S.snugTold) { S.snugTold = true; say('Snug. Let go.'); } } if (o.t > TIGHT && !o.hard) { o.hard = true; sfx.ouch(); if (at() === 'sew') { S.hard++; say('Too hard. The cloth is puckering.', true); } } uni.uLift.value = at() === 'sew' && o.t > 1 ? -(o.t - 1) * .22 : 0; if (at() === 'sew') uni.uPucker.value = Math.max(uni.uPucker.value, Math.min(1, S.hard * .34)); S.dirty = true; }
function settle() { const o = S.open; uni.uLift.value = 0; if (!o) return; if (o.t >= .95) { at() === 'sew' ? closeStitch() : closeKnot(); } else if (S.guided) say(o.t < .1 ? 'Now drag in any direction to pull the thread snug.' : 'Still loose. Drag again to pull it snug.'); measure(); }
function closeStitch() { const o = S.open; S.open = null; loop.visible = false; if (!o) return; addStitch(o.i, o.j, o.t); S.dirty = true; dress(); if (!S.guided) return measure(); const n = S.st.length, l = count(0, 1), r = count(2, 3); if (!crosses(S.st.at(-1)) && S.matchOn) say('That one runs beside the matchstick. Go across it, to the hole opposite.', true); else if (n === 1) say('One stitch. Same again: up, over, down.'); else if (l >= 3 && r === 0 && !S.half) { S.half = true; say('Three on this side. Now the other two holes.'); } else if (progress() >= 1 && !S.told) { S.told = true; say('Three on each side. That will outlast the coat.'); } measure(); }
function closeKnot() { S.open = null; loop.visible = false; lump([.03, -.05, .08, 0][S.knots % 4], [-.04, .06, .03, -.08][S.knots % 4], .8); S.knots++; const a = N.tip.clone(), d = N.dir.clone(); S.busy = true; rest(); const b = G.tip.clone(), g = G.dir.clone(); tween(.5, t => { const k = ease(t); N.tip.lerpVectors(a, b, k); N.tip.y += Math.sin(k * Math.PI) * 1.6; N.dir.copy(d).lerp(g, k).normalize(); setNeedle(); }, () => { S.busy = false; measure(); if (S.guided) say(S.knots < 2 ? 'One knot. Do it once more, so it cannot slip.' : 'Locked. That is not coming undone.'); }); }

// ---------- step 5, 7 and 8 ----------
function freeMatch(way) { dropMatch(way); sfx.whoosh(); S.busy = true; tween(.35, () => {}, liftUp); }
function liftUp() { // lift the button so you can see under it, and bring the needle up beside the stitches
  S.busy = true; const y0 = S.by; for (const s of S.st) rebuild(s); needle.visible = true; const p = V(B.x + .3, 0, B.y + .35), last = V(B.x + 2.3, .75, B.y + .2);
  tween(.5, t => { S.by = lerp(y0, .92, ease(t)); S.tilt = .5 * ease(t); dress(); }, () => { S.lifted = true; sfx.plop(); main.visible = true; main.lay(p, p); tween(.6, t => { const k = ease(t); N.tip.lerpVectors(V(p.x + .2, -.3, p.z + .3), last, k); N.dir.set(-.15, -1, -.1).lerp(V(-1, .12, .25), k).normalize(); setNeedle(); N.face.set(0, 1, 0); main.len = Math.max(.6, eye().distanceTo(p) * 1.05); }, () => { S.busy = false; if (S.guided) say('Now draw circles to wind the thread round the stitches. Each tap also makes one wrap.'); measure(); }); });
}
function flip(to, done) { S.busy = true; const a = S.flip; sfx.whoosh(); tween(.9, t => { const f = S.flip = lerp(a, to, ease(t)); coat.rotation.z = f * Math.PI; coat.position.y = lerp(0, BACK, f) + Math.sin(f * Math.PI) * 3.3; paper.position.y = lerp(BACK - .03, -1.55, Math.min(1, f * 2)); }, () => { S.busy = false; done(); }); }
const line = () => { const a = back(), b = eye(); return [a, b.sub(a)]; };
function jaws(e) { // scissors ride along the thread, wherever the pointer is
  if (S.cut != null) return; const [a, d] = line(), L = d.length(), u = d.clone().normalize(); let s = 1.5; S.jaw = false; if (e) { const p = spot(e, .15), k = (p.x - a.x) * u.x + (p.z - a.z) * u.z, off = Math.abs((p.x - a.x) * -u.z + (p.z - a.z) * u.x); s = clamp(k / Math.hypot(u.x, u.z), 0, L * .8); S.jaw = off < 1.6 && k > -.8; } S.at = s; S.jawAt = a.addScaledVector(u, s); S.dirty = true; measure();
}
function cutThread() { S.busy = true; const s = S.at, [a, d] = line(), u = d.normalize(); tween(.13, t => T.open(.3 * (1 - t)), () => { sfx.thunk(); hiss(); S.cut = s * 10; const pts = []; for (let i = 0; i < 14; i++) { const q = i / 13 * s, w = a.clone().addScaledVector(u, q); pts.push(V(-w.x, BACK - Math.max(.04, w.y * (1 - i / 13) + .05), w.z)); } tail.visible = true; tail.set(pts); main.visible = false; if (S.cut < 1) S.knots = Math.max(0, S.knots - 1);
  const n0 = N.tip.clone(), c0 = scissors.position.clone(); say(S.cut < 1 ? 'Too close. You cut into the knot.' : S.cut > 9 ? 'That tail is long. It will poke out.' : 'Clean cut, and the knot is safe.', S.cut < 1 || S.cut > 9); if (S.cut >= 1 && S.cut <= 9) sfx.ding();
  tween(.7, t => { const k = ease(t); N.tip.copy(n0).add(V(k * 9, k * 2, 0)); setNeedle(); scissors.position.copy(c0).add(V(0, k * 1.5, k * 9)); T.open(.3 * Math.min(1, t * 3)); }, () => { needle.visible = scissors.visible = false; S.busy = false; canvas.classList.remove('holding'); measure(); }); }); }
const hiss = () => sfx.slice(.8, true);
const strength = () => clamp(S.st.length / 6, 0, 1) * .5 + Math.min(2, S.knots) * .17 + (S.turns >= 2 ? .1 : 0) + Math.min(1, S.wraps / 4) * .06;
function tugged() { const p = S.pull; if (p > .55) { S.tugs++; sfx.slice(.5, true); if (S.tugs >= (S.st.length < 2 ? 1 : 2) && strength() < .55) return pop(); if (S.tugs >= 3) { sfx.ding(); say('Still on. That button is going nowhere.'); } else if (S.guided) say(S.tugs === 1 ? 'Holding. Twice more.' : 'Good. One more, harder.'); } else if (S.guided) say('Pull harder. Drag it further.'); const l = S.pull; tween(.35, t => { S.pull = l * (1 - t) * Math.cos(t * 9); }, () => { S.pull = 0; }); }
function pop() { S.broken = true; S.pull = 0; uni.uLift.value = 0; S.busy = true; sfx.ouch(); sfx.whoosh(); say(S.st.length ? 'It came off. The thread was not locked well enough.' : 'It came off. Nothing was holding it.', true); const a = button.position.clone(); tween(.8, t => { button.position.set(a.x - 2.3 * t, lerp(a.y, .16, t) + Math.sin(t * Math.PI) * 2.2, a.z + 1.7 * t); button.rotation.set(t * 6.283 + .02, 0, t * 6.283 * 2); }, () => { sfx.thunk(); button.position.y = .06; button.rotation.set(0, 0, 0); S.busy = false; S.off = button.position.clone(); dress2(); measure(); }); legs.forEach(l => { l.visible = false; }); wrap.visible = false; }
const dress2 = () => { if (S.off) button.position.copy(S.off); };

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, offBy = () => Math.hypot(B.x, B.y) * 10;
function progress(id = at()) {
  if (id === 'thread') return S.threaded ? 1 : S.fuzzy ? 0 : .5; if (id === 'knot') return S.knotted ? 1 : Math.min(.7, S.turns / 3 * .7) + S.slide * .25; if (id === 'place') return (S.placed && Math.hypot(B.x, B.y) < 1.5 ? .5 : 0) + (S.matchOn ? .5 : 0);
  if (id === 'sew') return Math.max((Math.min(3, count(0, 1)) + Math.min(3, count(2, 3))) / 6, (Math.min(3, count(0, 3)) + Math.min(3, count(1, 2))) / 6); if (id === 'shank') return (S.matchOn ? 0 : .15) + .85 * Math.min(1, S.wraps / 5); if (id === 'tie') return Math.min(2, S.knots + (S.open ? Math.min(.9, S.open.t) : 0)) / 2; if (id === 'snip') return S.cut == null ? 0 : 1; return S.broken ? 1 : Math.min(1, S.tugs / 3);
}
function measure() {
  if (S.screen !== 'play') return; const st = STEPS[S.step], id = at(); $('kl').textContent = st.stat; const near = S.placed || act?.type === 'button';
  $('kg').textContent = { thread: S.tries, knot: S.turns.toFixed(S.turns % 1 > .04 && S.turns % 1 < .96 ? 1 : 0), place: near && offBy() < 40 ? offBy().toFixed(0) + ' mm' : 'Not on yet', sew: S.st.length, shank: S.wraps.toFixed(0), tie: S.knots, snip: S.cut != null ? S.cut.toFixed(0) + ' mm' : S.jaw && S.guided ? (S.at * 10).toFixed(0) + ' mm' : '?', tug: S.tugs }[id];
  const p = clamp(progress(), 0, 1), ok = p >= .999; $('bar').hidden = !S.guided; $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', ok ? 100 : Math.floor(p * 100));
  $('next').textContent = S.guided && !ok && !st.next ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', S.guided && !ok); point();
}
function point() { // the white ring: only in guided mode, only when it is your turn
  hint.visible = false; if (!S.guided || S.screen !== 'play' || S.busy) return; const id = at(), put = (p, r) => { hint.visible = true; hint.position.copy(p); hint.scale.setScalar(r); hint.rotation.set(-Math.PI / 2, 0, 0); }; S.dirty = true;
  if (id === 'thread' && !S.threaded && !S.fuzzy) { put(eye(), .34); hint.quaternion.copy(camera.quaternion); } else if (id === 'place') { if (!S.placed || Math.hypot(B.x, B.y) > 1.5) put(V(0, .03, 0), 1.42); }
  else if (id === 'sew' && !S.open && progress() < 1) { const h = S.side === 'above' ? S.last ^ 1 : count(0, 1) < 3 ? 0 : 2; put(topOf(h), .22); } else if (id === 'tie' && !S.open && S.knots < 2) put(back().add(V(0, .15, 0)), .55);
}
function show(s) { S.screen = s; body.dataset.screen = s; if (size(camera)) S.redraw = true; }
const HANDS = () => { needle.visible = scissors.visible = main.visible = loop.visible = lead.visible = fray.visible = coil.visible = T.knot.visible = false; };
function setStep(i) {
  S.step = i; S.told = S.over = false; const st = STEPS[i], v = st.view, p = portrait(), id = st.id; $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; HANDS(); S.dirty = true; main.free = false;
  const put = (x, y, z, k = 1) => view(v.t, v.az, v.zoom * k, x, y, z); let hello = st.first;
  if (id === 'thread') { needle.visible = true; rest(true); const c = eye(); put(c.x - .25, c.y - .1, c.z); Object.assign(cam, { t: cam.tt, az: cam.tAz, zoom: cam.tz }); cam.at.copy(cam.to); aim(); S.end = startEnd(); main.free = false; main.len = 6.4; main.lay(S.end, V(-5, .8, 1.4)); main.visible = lead.visible = true; main.pair.b.visible = false; fray.visible = S.fuzzy; }
  if (id === 'knot') { needle.visible = main.visible = coil.visible = true; rest(); put(-.35, 3.95, .3); main.free = false; main.len = 5.6; main.lay(eye(), eye().add(V(0, -1, 0))); }
  if (id === 'place') { put(p ? .1 : -.7, 0, p ? .3 : .1, p ? .98 : .9); button.visible = match.visible = true; button.position.set(p ? -1.7 : -4.1, .02, p ? 3.1 : 1.2); match.position.set(p ? .3 : -3.6, .1, p ? -2.9 : -1.9); match.rotation.set(0, p ? .2 : .35, 0); B.set(button.position.x, button.position.z); }
  if (id === 'sew') { S.side = 'below'; put(B.x, .2, B.y + .15); G.k = 9; }
  if (id === 'shank') { put(B.x, .55, B.y); if (!S.matchOn) liftUp(); }
  if (id === 'tie') { put(-B.x + .3, 0, B.y); flip(1, () => { needle.visible = main.visible = true; rest(true); main.lay(back(), eye()); main.len = 6.3; measure(); }); }
  if (id === 'snip') { put(-B.x + .8, 0, B.y, p ? 1.05 : 1); needle.visible = main.visible = scissors.visible = true; scissors.scale.setScalar(.62); rest(true); main.lay(back(), eye()); main.len = eye().distanceTo(back()) * 1.0; T.open(.3); jaws(null); scissors.position.copy(S.jawAt).add(V(0, 0, 6)); if (!S.knots && !S.guided) hello = ''; }
  if (id === 'tug') { put(B.x, .5, B.y); flip(0, measure); }
  measure(); if (S.guided) say(hello);
}
function leave(go) { // write down what was done. Skipped things stay skipped
  hint.visible = false; const id = at(); if (S.open) { if (id === 'sew') closeStitch(); else { S.open = null; loop.visible = false; } }
  if (id === 'place') { if (!S.placed || Math.hypot(B.x, B.y) > 1.7) B.set(-.75, .5); S.placed = true; S.by = .02; mark.visible = false; if (!S.matchOn) match.visible = false; else match.rotation.y = 0; dress(); lump(.05, .1, .6 + Math.min(6, S.turns) * .08); }
  if (id === 'sew' && S.lastDown != null && S.side === 'above') S.side = 'below';
  if (id === 'shank') { dropMatch(); S.lifted = false; S.busy = true; HANDS(); const y = S.by, k = S.tilt, to = neck(); return tween(.45, t => { S.by = lerp(y, to, ease(t)); S.tilt = k * (1 - ease(t)); for (const s of S.st) if (t > .9) rebuild(s); dress(); }, () => { S.busy = false; go(); }); }
  if (id === 'snip' && S.cut == null) { S.cut = 60; const pts = []; for (let i = 0; i < 14; i++) pts.push(V(B.x - i * .22, BACK - .05, B.y + Math.sin(i * .5) * .5)); tail.visible = true; tail.set(pts); } go();
}
$('next').onclick = () => { if (S.busy || !ready) return; endAct(true); if (S.busy) return; leave(() => S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1)); };
function reset() {
  tweens.length = 0; act = null; for (const b of bits) b.drop(); bits = []; Object.assign(S, { step: 0, busy: false, tries: 0, fuzzy: true, falling: false, threaded: false, passed: 0, turns: 0, slide: 0, knotted: false, placed: false, matchOn: false, matched: false, st: [], bars: 0, by: .02, tilt: 0, lift: 0, pull: 0, sway: V(0, 0, 0), wraps: 0, side: 'below', last: null, lastDown: null, open: null, hard: 0, half: false, snugTold: false, lifted: false, flip: 0, knots: 0, cut: null, at: 1.5, jaw: false, tugs: 0, broken: false, off: null, end: V(0, 0, 0) });
  uni.uLift.value = uni.uPucker.value = 0; coat.rotation.z = 0; coat.position.y = 0; paper.position.y = BACK - .03; B.set(0, 0); mark.visible = true; button.visible = match.visible = tail.visible = wrap.visible = hint.visible = false; button.rotation.set(0, 0, 0); legs.forEach(l => { l.visible = false; }); scissors.scale.setScalar(1); HANDS();
}
function begin(guided) { if (!ready) return; sfx.wake(); reset(); S.guided = guided; S.before = snap(); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided);
$('turn').onclick = () => { const v = STEPS[S.step].view; Math.abs(cam.tAz - v.az) > .5 ? view(v.t, v.az, cam.tz, ...cam.to.toArray()) : view(1.05, .95, cam.tz, ...cam.to.toArray()); };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Savile Row called', 'That button will outlive the coat.'], [75, 'Safe pair of hands', 'It will survive the morning train.'], [55, 'Holding for now', 'Good enough for the office. Do not tug it.'], [35, 'Hanging by a thread', 'Keep a safety pin in your bag.'], [0, 'Zip it instead', 'You may be more of a zip person.']]; let result;
function verdict() {
  S.time = (performance.now() - S.t0) / 1000; const n = S.st.length, both = new Set(S.st.flatMap(s => [s.i, s.j])).size, q = n ? S.st.reduce((a, s) => a + (s.q < .95 ? s.q * .6 : s.q > TIGHT ? .45 : 1), 0) / n : 0, off = offBy(), loose = S.st.filter(s => s.q < .95).length, w = S.wraps, gone = S.broken;
  const parts = { knot: Math.round((S.threaded ? Math.max(3, 7 - Math.max(0, S.tries) * 1.5) : 0) + (!S.knotted && S.turns < 1 ? 0 : S.turns < 1.6 ? 2 : S.turns < 2.4 ? 5 : S.turns > 6 ? 5 : 8) * (S.knotted ? 1 : .5)), place: Math.round(15 * clamp(1 - (off - 1) / 8, 0, 1)), sew: Math.round(12 * Math.min(1, n / 6) + (both === 4 ? 8 : both * 1.5) * Math.min(1, n / 2) + 10 * q * Math.min(1, n / 3)), shank: Math.round((neck() > .1 ? 8 : 0) + (n ? 12 * clamp(w / 4.8, 0, 1) * (w > 9 ? .75 : 1) : 0)), end: Math.round(Math.min(2, S.knots) * 6 + (S.cut < 1 ? 0 : S.cut <= 9 ? 8 : S.cut < 20 ? 4 : 0)) };
  let total = Object.values(parts).reduce((a, b) => a + b); if (gone) total = Math.min(total, 34); const rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1], gone };
  HANDS(); S.pull = 0; hint.visible = false; $('coach').hidden = true; show('verdict'); $('verdict').scrollTop = 0; if (S.flip) flip(0, () => {}); view(.72, .32, portrait() ? .46 : .5, B.x, .2, B.y);
  $('rank').textContent = rank[1]; $('line').textContent = gone && total > 20 ? 'So close, until the tug.' : rank[2];
  const rows = [
    ['knot', 'Thread and knot', 15, !S.threaded ? 'The needle never got its thread.' : S.turns < 2.4 ? 'The knot was small enough to slip through the cloth.' : S.turns > 6 ? 'It holds, but the knot is lumpy.' : S.tries > 1 ? `Good knot. The thread missed the eye ${S.tries} times.` : 'Clean end, neat knot.'],
    ['place', 'On the mark', 15, off < 1.5 ? 'Right on the chalk cross.' : `${off.toFixed(0)} mm off the cross, so the coat will pull to one side.`],
    ['sew', 'Stitches', 30, !n ? 'There are no stitches.' : `${n} stitch${n > 1 ? 'es' : ''} through ${both} holes${loose ? `, ${loose} left loose` : S.hard ? ', with some puckered cloth' : ', all snug'}.`],
    ['shank', 'The neck', 20, neck() < .1 ? 'No matchstick, so the button sits tight against the cloth.' : w < 3 ? 'Room underneath, but it was barely wrapped.' : w > 9 ? 'Strong, but a bit bulky.' : `Wrapped ${Math.round(w)} times, so the button stands up.`],
    ['end', 'Tied and cut', 20, !S.knots ? 'Nothing locks the thread at the back.' : `${S.knots} knot${S.knots > 1 ? 's' : ''} at the back, ${S.cut < 1 ? 'and one was cut' : S.cut > 9 ? 'with a long tail left on' : `with a ${Math.max(1, Math.round(S.cut))} mm tail`}.`]];
  $('parts').innerHTML = rows.map(([k, a, x, t]) => `<div class="part"><b>${a}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { knot: S.turns < 2.4 ? 'Next time, wrap the thread round the needle three or four times before you pull.' : 'Next time, snip the end clean before you aim for the eye.', place: 'Next time, line the holes up around the cross before you let go.', sew: both < 4 ? 'Next time, use all four holes, three stitches on each side.' : loose ? 'Next time, keep pulling until the loop lies flat.' : 'Next time, stop pulling as soon as the loop lies flat.', shank: neck() < .1 ? 'Next time, lay a matchstick across the button and sew over it.' : 'Next time, wrap the neck about six times.', end: S.knots < 2 ? 'Next time, tie two knots at the back before you cut.' : 'Next time, leave a tail of about 3 mm.' };
  $('fix').textContent = gone && worst[0] !== 'end' && S.knots < 2 ? tips.end : worst[1] > .88 ? 'Nothing to fix. Go and rescue a real coat.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); tween(1.3, () => {}, makeCard);
}

// ---------- share ----------
const caption = () => `I scored ${result.total}/100 sewing on a button in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'button', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function snap(t = .62, az = .3, zoom = .4) { const k = { t: cam.t, az: cam.az, zoom: cam.zoom, at: cam.at.clone() }; const w = 1200, h = 800, a = camera.aspect; hint.visible = false; const f = Math.tan(camera.fov * Math.PI / 360), d = 7.4 / f * zoom, s = Math.sin(t); camera.up.set(0, 1, 0); camera.position.set(B.x + Math.sin(az) * s * d, Math.cos(t) * d + .2, B.y + Math.cos(az) * s * d); camera.lookAt(B.x, .2, B.y); camera.updateMatrixWorld(); const c = photo(camera, w, h); Object.assign(cam, { t: k.t, az: k.az, zoom: k.zoom }); cam.at.copy(k.at); aim(); S.redraw = true; return c; }
async function makeCard() {
  const S2 = result, after = snap(.8, .42, S2.gone ? .52 : .34), c = await drawCard({ title: ['I sewed on', 'a button'], after, before: S.before, rank: S2.rank, lines: [`${S.st.length} stitches, ${Math.round(S.wraps)} wraps`, S2.gone ? 'It came off in the tug' : 'Survived three tugs', `Done in ${clock(S.time)}`], total: S2.total, foot: hosted ? location.host : 'Can you beat me?' }); await end.card(c, S2.total);
}

// ---------- every frame ----------
let last = performance.now(); const DUST = V(0, 0, 0);
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; let moving = tweens.length > 0 || S.dirty || S.redraw; S.dirty = S.redraw = false;
  for (let i = 0; i < tweens.length; i++) { const w = tweens[i]; w.t += dt / w.sec; w.fn(Math.min(1, w.t)); if (w.t >= 1) { tweens.splice(i--, 1); w.done?.(); if (!S.busy) point(); } }
  hover(); const id = at(), k = 1 - Math.exp(-dt * 6); for (const [a, b] of [['az', 'tAz'], ['t', 'tt'], ['zoom', 'tz']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .004) { cam.at.lerp(cam.to, k); moving = true; } aim();
  if (S.screen === 'play') {
    $('clock').textContent = clock((now - S.t0) / 1000);
    if (needle.visible && !S.busy && !S.lifted && (N.tip.distanceTo(G.tip) > .003 || N.dir.distanceTo(G.dir) > .002)) { const g = 1 - Math.exp(-dt * G.k); N.tip.lerp(G.tip, g); N.dir.lerp(G.dir, g).normalize(); setNeedle(); moving = true; } else if (needle.visible && !S.busy) setNeedle();
    if (id === 'thread') { const e = S.end, r = V(1, .12, 0).applyQuaternion(camera.quaternion), through = S.threaded, c = eye(), neck = through ? c.clone() : e.clone().addScaledVector(r, -.62); lead.visible = false; if (!S.falling) { fray.position.copy(e).addScaledVector(r, -.02); fray.quaternion.copy(camera.quaternion); } fray.visible = S.fuzzy || S.falling; moving = main.step(dt, neck, V(-5, .8, 1.4), () => -9) || moving; main.pair.b.visible = false; const ctl = through ? [e, c.clone().lerp(e, .5).add(V(0, .12, 0)), c] : [e, e.clone().addScaledVector(r, -.3), neck]; for (let i = 7; i < main.n; i += 4) ctl.push(main.p[i]); main.pair.a.set(new THREE.CatmullRomCurve3(ctl, false, 'centripetal').getPoints(43)); }
    if (id === 'knot') {
      const s = S.slide, on = s < .6, ny = lerp(1.5, EYE - .3, Math.min(1, s / .6)); needle.updateMatrixWorld(); main.free = !on; const b = V(.08, ny, .02).applyMatrix4(needle.matrixWorld); moving = main.step(dt, eye(), b, () => 0) || moving; coil.visible = on && S.turns > .05; T.knot.visible = !on; if (on) { coil.root.position.setFromMatrixPosition(needle.matrixWorld).add(V(0, ny, 0).applyQuaternion(needle.quaternion)); coil.root.quaternion.copy(needle.quaternion); if (coil.visible) { const p = T.helix(S.turns, .115, .13), l = p.at(-1), a = S.turns * 6.2832, o = V(-Math.sin(a), 0, Math.cos(a)); for (let i = 1; i <= 7; i++) p.push(l.clone().addScaledVector(o, i * .09).add(V(Math.cos(a) * i * .02, -i * i * .004, Math.sin(a) * i * .02))); coil.set(p); } }
      else { const i = Math.min(main.n - 1, Math.round((s - .6) / .4 * (main.n - 1))); T.knot.position.copy(main.p[i]); T.knot.scale.setScalar(.75 + Math.min(6, S.turns) * .1); }
    }
    if (id === 'place') { const held = act?.type, y0 = button.position.y + match.position.y + match.rotation.y; button.position.y = lerp(button.position.y, held === 'button' ? .45 : .02, .3); if (held === 'button') moving = true; button.position.x = B.x; button.position.z = B.y; if (!S.matchOn) match.position.y = lerp(match.position.y, held === 'match' ? .75 : .1, .3); if (S.matchOn) { match.rotation.y = lerp(match.rotation.y, 0, .3); match.position.y = lerp(match.position.y, .42, .3); } if (Math.abs(button.position.y + match.position.y + match.rotation.y - y0) > .0005) moving = true; }
    if (id === 'sew') { if (main.visible && S.last != null) moving = main.step(dt, topOf(S.last), eye(), floorAt) || moving; if (loop.visible && S.open) { const o = S.open, k = 1 - Math.min(1, o.t); o.show = lerp(o.show ?? 1.15, k, 1 - Math.exp(-dt * 16)); if (Math.abs(o.show - k) > .003) moving = true; loop.pair.set(T.arc(o.i, o.j, T.slotOf(count(o.i, o.j)), S.matchOn && holes[o.i][1] !== holes[o.j][1] ? DISH + .33 : DISH + .055, o.show * 1.5).map((p, i, l) => p.add(V(B.x + (o.i < 2 ? -1 : 1) * o.show * .5 * Math.sin(i / (l.length - 1) * Math.PI), S.by, B.y)))); } }
    if (id === 'shank' && S.lifted) { if (!S.busy) { const a = S.wraps * 6.2832 + .1, r = 2.35, p = V(B.x + Math.cos(a) * r, .72, B.y + Math.sin(a) * r * .9), d = V(Math.sin(a), .1, -Math.cos(a)); N.tip.lerp(p, 1 - Math.exp(-dt * 14)); N.dir.lerp(d, 1 - Math.exp(-dt * 10)).normalize(); if (N.tip.distanceTo(p) > .01) moving = true; setNeedle(); dress(); } const a = S.wraps > .15 && S.wrapEnd ? S.wrapEnd : V(B.x + .16, .05, B.y); main.len = Math.max(1, eye().distanceTo(a) * 1.04); moving = main.step(dt, a, eye(), () => .0) || moving; }
    if (id === 'tie' && !S.busy || id === 'tie' && main.visible) { moving = main.step(dt, back(), eye(), () => 0) || moving; if (loop.visible && S.open) moving = loop.step(dt, S.open.a, S.open.b, () => 0) || moving; }
    if (id === 'snip' && S.cut == null) { moving = main.step(dt, back(), eye(), () => 0) || moving; const g = 1 - Math.exp(-dt * (S.jaw ? 45 : 7)); if (scissors.position.distanceTo(S.jawAt) > .004 && !S.busy) { const to = S.jaw ? S.jawAt : S.jawAt.clone().add(V(0, .4, 1.5)); if (scissors.position.distanceTo(to) > .004) { scissors.position.lerp(to, g); moving = true; } } const [, d] = line(); scissors.rotation.set(0, -Math.atan2(d.z, d.x), 0); }
    if (id === 'tug' && !S.broken && !S.busy) { const p = S.pull; uni.uLift.value = p * .5; S.lift = p * .72; S.sway.x = p * clamp((act?.dx || 0) / 240, -.5, .5); if (p) moving = true; dress(); }
  }
  uni.uAt.value.copy(B); if (S.placed && !S.broken && !['place', 'tug'].includes(id) && moving) dress(); if (S.off) dress2(); if (!S.dark) draw(camera, moving, dt);
}
reset(); view(.62, .3, .92, 0, 0, -.2); if (portrait()) cam.tz = .9; Object.assign(cam, { t: cam.tt, az: cam.tAz, zoom: cam.tz }); cam.at.copy(cam.to); size(camera); aim();
{ button.visible = true; button.position.set(-2.6, .02, 1.7); needle.visible = true; N.face.set(0, 1, .2); go(V(-.4, .12, 2.6), V(.86, .06, -.5), true); main.visible = true; main.len = 8.5; const a = eye(); main.lay(a, V(-4.2, .1, -1.6)); for (let i = 0; i < 90; i++) main.step(.033, a, V(-4.2, .1, -1.6), (x, z) => Math.hypot(x + 2.6, z - 1.7) < 1.25 ? .32 : 0); }
await renderer.compileAsync(scene, camera); ready = true; $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, B, N, G, cam, camera, THREE, scene, STEPS, main, loop, button, look, setStep, leave, begin, verdict, progress, measure, view, snap, eye, topOf, addStitch, back, stage, T, get act() { return act; } };
