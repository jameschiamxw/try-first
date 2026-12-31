// Rescue a broken wine cork: seven hands-on steps, score, share card. The set is in set.js, everything on the table in things.js.
// Every step works two ways: drag the thing itself, or hold the one button. Hit areas are wide on purpose.
import * as THREE from 'three';
import { $, V, clamp, lerp, ss, canvas, stage, scene, mesh, phys, look, contact, size, draw, photo, useGlass } from './set.js';
import { bottle, wineB, corkMain, corkLeft, cutCork, crumbGeo, corkCrumbMat, screw, handle, arm, oldHalf, spoon, napkin, wiper, decanter, wineD, funnel, paper, wineF, wineglass, wineG, stream, drip, LIP, TOP, STUB, BORE, WORM, REACH, ARM, WIDE, DLIP } from './things.js';
import { drawGlass, sunlight } from './glass.js';
import { finish, drawCard } from '../../shared/finish.js';
import { SHOPS, SHOPS_CHECKED } from './shops.js';
import { sfx } from '../../shared/sound.js';

const body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, RAD = Math.PI / 180;
const STEPS = [
  { id: 'wipe', title: 'Wipe the rim', act: 'Hold to wipe', how: 'Clear the loose crumbs so they do not fall in, and check the glass as you go. If a real rim is chipped, stop and throw the bottle away.', first: 'Rub the cloth round the rim.', solo: 'Get the rim ready.' },
  { id: 'aim', title: 'Set the point', how: 'Start beside the old hole, not in it, and lean the corkscrew a little. The screw then crosses into fresh cork.', first: 'Drag the corkscrew left or right. Use the slider to lean it.', solo: 'Choose where the point goes in, and how far it leans.' },
  { id: 'turn', title: 'Turn it in gently', act: 'Hold to turn', how: 'Turn without pushing down, or the cork slides away from you. Stop while one full twist of the screw still shows.', first: 'Hold the corkscrew, or the button, to turn it.', solo: 'Turn it in, and know when to stop.' },
  { id: 'lift', title: 'Lift it slowly', act: 'Hold to lift', how: 'The lever rests on the rim. Raise the handle slowly. If the cork creaks, ease off, because rushing tears it.', first: 'Drag the handle up slowly.', solo: 'Bring it out in one piece.' },
  { id: 'push', title: 'Push the last bit in', act: 'Hold to press', how: 'A crumbly end often stays behind. Do not dig at it. Press it in slowly with a wooden spoon handle, with a towel round the neck, as wine can spit.', first: 'Drag the spoon down slowly.', solo: 'Deal with the bit that stayed behind.' },
  { id: 'strain', title: 'Strain the wine', act: 'Hold to pour', how: 'Pour through a paper coffee filter to catch every crumb. Let go when the paper gets full, wait for it to drain, then pour again.', first: 'Hold the bottle to pour. Let go to stop.', solo: 'Get the wine out, and leave the cork behind.' },
  { id: 'glass', title: 'Pour a glass', act: 'Hold to pour', how: 'Stop at the widest part of the glass, about a third full. That leaves room for the smell.', first: 'Hold the decanter to pour. Let go at the widest part.', solo: 'Pour one proper glass.', next: 'See my score' },
];
const S = { screen: 'start', rate: 1, guided: true, step: 0, busy: false, t0: 0, time: 0, before: null }, at = () => STEPS[S.step].id, play = i => S.screen === 'play' && at() === i;
const camera = new THREE.PerspectiveCamera(20, 1, 5, 700), portrait = () => stage.clientWidth < stage.clientHeight * 1.05;

// ---------- camera ----------
const cam = { az: 0, el: .3, zoom: 1, tAz: 0, tEl: .3, tz: 1, at: V(0, 15, 0), to: V(0, 15, 0), hw: 20, hh: 20, thw: 20, thh: 20 };
function view(x, y, z, hw, hh, el, az = 0) { cam.to.set(x, y, z); cam.thw = hw; cam.thh = hh; cam.tEl = el; cam.tAz = az; cam.tz = 1; }
function aimCam() { const f = Math.tan(camera.fov * Math.PI / 360), d = Math.max(cam.hw / (f * camera.aspect), cam.hh / f) * cam.zoom + 4; camera.position.set(cam.at.x + Math.sin(cam.az) * Math.cos(cam.el) * d, Math.max(2, cam.at.y + Math.sin(cam.el) * d), cam.at.z + Math.cos(cam.az) * Math.cos(cam.el) * d); camera.lookAt(cam.at); lens(); }
function lens() { const d = camera.position.length(); camera.near = Math.max(2, d - 75); camera.far = d + 330; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); } // a tight range keeps depth exact, so the label never mixes with the glass behind it
const snapCam = () => { cam.az = cam.tAz; cam.el = cam.tEl; cam.zoom = cam.tz; cam.hw = cam.thw; cam.hh = cam.thh; cam.at.copy(cam.to); wake = 3; };
function frameStep() {
  const p = portrait(), i = S.screen === 'play' ? at() : S.screen;
  if (i === 'wipe') view(0, 29.4, 0, 4.6, 4.2, .62); else if (i === 'aim') view(1.2, 32.4, 0, 7.2, 6.6, .32); else if (i === 'turn') view(.4, 30.6, 0, p ? 5.6 : 7, 6.4, .24);
  else if (i === 'lift') view(p ? 1.2 : 1, 31.5, 0, p ? 7 : 9, 7.6, .16); else if (i === 'push') view(0, 28.2, 0, 6, 6.6, .2);
  else if (i === 'strain') p ? view(3, 20.5, 0, 14.5, 24, .3) : view(4, 20, 0, 26, 21.5, .26); else if (i === 'glass') p ? view(4, 16.5, 0, 14.5, 20, .26) : view(5, 16, 0, 24, 18, .22);
  else if (i === 'verdict') p ? view(1.2, 14.6, 0, 16, 18.4, .2) : view(0, 14, 0, 21, 18, .18); else p ? view(.5, 14.2, 0, 13.5, 18.6, .26) : view(1.5, 14.2, 0, 20, 18.6, .22);
}
let wasP = null; function layout() { if (!size(camera)) return; const p = portrait(); if (p !== wasP) { const first = wasP === null; wasP = p; if (S.ready) { place(0); frameStep(); if (first) snapCam(); } } }
new ResizeObserver(layout).observe(stage);
const tweens = [], ease = t => t * t * (3 - 2 * t), tween = (sec, fn, done) => { if (calm) sec = Math.min(sec, .2); tweens.push({ t: 0, sec, fn, done }); };
const move = (o, to, sec, hop = 0) => { const a = o.position.clone(); if (!sec || a.distanceTo(to) < .01) { o.position.copy(to); return; } tween(sec, t => { o.position.lerpVectors(a, to, ease(t)); o.position.y += Math.sin(t * Math.PI) * hop; }); };

// ---------- where things stand ----------
const shade = { b: contact(5.4, .5), d: contact(9.5, .22), g: contact(4.6, .22), s: contact(5, .45) };
function place(sec) {
  const p = portrait(), i = S.screen === 'play' ? at() : S.screen, late = i === 'strain', G = i === 'glass', E = i === 'verdict';
  if (!late && !G) { bottle.quaternion.identity(); move(bottle, E ? V(p ? 9 : -12, 0, p ? -13 : -5) : V(0, 0, 0), sec); } else if (G) { const q = bottle.quaternion.clone(), a = bottle.position.clone(), b = V(p ? -9 : -14, 0, p ? -16 : -9); S.tiltB = 0; tween(sec || .01, t => { bottle.position.lerpVectors(a, b, ease(t)); bottle.quaternion.copy(q).slerp(new THREE.Quaternion(), ease(t)); wineB.settle(); floatCork(); }); }
  if (late) move(screw, lay().p, sec);
  napkin.visible = true; move(napkin, late || G || E ? V(0, 0, 0) : V(0, 0, 0), 0);
  if (!G) { decanter.quaternion.identity(); move(decanter, late ? V(0, 0, 0) : E ? V(p ? -5.5 : -1.5, 0, p ? -3 : 0) : V(p ? 9 : 14, 0, p ? -17 : -11), sec, late ? 3 : 0); }
  move(wineglass, G ? V(0, 0, 0) : late ? V(p ? -9 : -15, 0, p ? -15 : -9) : E ? V(p ? 5.5 : 10.5, 0, p ? 2 : 3) : V(p ? -8.5 : -13, 0, p ? -15 : -10), sec, G ? 3 : 0);
}
const lay = () => play('strain') || play('glass') ? portrait() ? { p: V(7.6, .75, 12.4), y: 1.12 } : { p: V(9.6, .75, 8.6), y: .95 } : portrait() ? { p: V(-3.6, .75, 7.2), y: 1.12 } : { p: V(6.5, .75, 5), y: .95 }; // the corkscrew on the table
function layScrew() { const l = lay(); screw.position.copy(l.p); screw.quaternion.setFromEuler(new THREE.Euler(0, l.y, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))); handle.rotation.z = .5; arm.rotation.z = .02; }

// ---------- crumbs ----------
const MAX = 260, bits = new THREE.InstancedMesh(crumbGeo, corkCrumbMat, MAX), fly = [], M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), sc = V(0, 0, 0), rimBits = []; bits.castShadow = bits.receiveShadow = true; bits.frustumCulled = false; scene.add(bits); let nextBit = 40;
for (let i = 0; i < MAX; i++) bits.setColorAt(i, new THREE.Color().setHSL(.075 + Math.random() * .02, .5, .2 + Math.random() * .2));
const putBit = (i, p, s, r) => { bits.setMatrixAt(i, M4.compose(p, Q4.setFromEuler(r), sc.set(s, s * .8, s))); bits.instanceMatrix.needsUpdate = true; };
function toss(p, n, vel = 5, up = 6, red = false, spread = .7) { for (let i = 0; i < n; i++) { const k = nextBit; nextBit = nextBit + 1 >= MAX ? 40 : nextBit + 1; const j = fly.findIndex(o => o.i === k); if (j >= 0) fly.splice(j, 1); bits.setColorAt(k, red ? new THREE.Color('#5a0818') : new THREE.Color().setHSL(.08, .45, .3 + Math.random() * .22)); fly.push({ i: k, p: p.clone().add(V((Math.random() - .5) * spread, 0, (Math.random() - .5) * spread)), v: V((Math.random() - .5) * vel, up * (.4 + Math.random() * .7), (Math.random() - .5) * vel), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), s: (red ? .07 : .06) + Math.random() ** 2 * (red ? .1 : .13), red }); } bits.instanceColor.needsUpdate = true; }
function fall(dt) { for (let i = fly.length - 1; i >= 0; i--) { const b = fly[i]; b.v.y -= 160 * dt; b.p.addScaledVector(b.v, dt); b.r.x += dt * 7; if (b.p.y < .1) { b.p.y = .1; if (b.red) { stain(b.p, .25 + b.s * 2.4); bits.setMatrixAt(b.i, ZERO); } else putBit(b.i, b.p, b.s, b.r); bits.instanceMatrix.needsUpdate = true; fly.splice(i, 1); continue; } putBit(b.i, b.p, b.s, b.r); } return fly.length > 0; }
const spots = [], spotMat = phys({ color: '#5a0a1c', roughness: .12, transparent: true, opacity: .8, clearcoat: 1, depthWrite: false }), spotGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
function stain(p, r) { if (spots.length > 70) return; const o = mesh(spotGeo, spotMat); o.castShadow = false; o.position.set(p.x, .32 + spots.length * .0006, p.z); if (Math.hypot(p.x, p.z) > 10.5) o.position.y = .03 + spots.length * .0004; o.scale.set(r, 1, r * (.8 + Math.random() * .4)); o.renderOrder = 2; spots.push(o); }
// Cork crumbs that end up floating where they should not be.
const floaters = [...Array(16)].map((_, i) => { const o = mesh(bits.geometry, phys({ color: '#b98753', roughness: .9 })); o.scale.setScalar(.09 + (i % 4) * .025); o.a = i * 2.4; o.r = Math.sqrt((i * .618) % 1); o.visible = false; return o; });

// ---------- the corkscrew's pose, all from a few numbers ----------
const up3 = () => V(Math.sin(S.lean * RAD), Math.cos(S.lean * RAD), 0), qLean = new THREE.Quaternion(), qSpin = new THREE.Quaternion(), YA = V(0, 1, 0), ZA = V(0, 0, 1);
function poseScrew() { // S.x0 where the point goes in, S.lean degrees, S.depth cm, S.spin turns, S.rise how far the cork has come up, S.boot 0 to 1 lever out
  const u = up3(), tip = V(S.x0, TOP + .06 + (S.hover || 0), 0).addScaledVector(u, -S.depth); tip.y += S.rise; const p = tip.addScaledVector(u, WORM); screw.position.copy(p); screw.quaternion.copy(qLean.setFromAxisAngle(ZA, -S.lean * RAD)).multiply(qSpin.setFromAxisAngle(YA, -S.spin * Math.PI * 2));
  if (S.boot > 0) { const L = V(-1.42, LIP - .05, 0), d = L.clone().sub(p), n = Math.min(d.length(), REACH + ARM - .05), a = Math.acos(clamp((REACH * REACH + n * n - ARM * ARM) / (2 * REACH * n), -1, 1)), th = Math.atan2(d.y, d.x) - a, E = V(p.x + Math.cos(th) * REACH, p.y + Math.sin(th) * REACH, 0), hz = Math.atan2(Math.sin(th - Math.PI), Math.cos(th - Math.PI)); handle.rotation.z = (hz + S.lean * RAD) * S.boot; const w = Math.atan2(L.y - E.y, L.x - E.x) - hz; arm.rotation.z = Math.atan2(Math.sin(w), Math.cos(w)) * S.boot; } else { handle.rotation.z = 0; arm.rotation.z = .02; }
}
const grip = () => { let h = 0; for (let i = 0; i < 20; i++) { const s = i / 20 * 2.1, x = Math.abs(S.x0 - s * Math.sin(S.lean * RAD)); h += s < .8 ? clamp(x / .38, 0, 1) : 1; } const e = S.x0 - 2.1 * Math.sin(S.lean * RAD); return clamp(.55 * clamp((h / 20 - .62) / .24, 0, 1) + .45 * clamp(Math.abs(S.x0 - e) / .5, 0, 1), 0, 1); };
const touching = () => Math.max(Math.abs(S.x0), Math.abs(S.x0 - 2.1 * Math.sin(S.lean * RAD))) + .36 > .96, goodAim = () => S.x0 > .16 && !touching() && grip() > .72;
const deep = () => S.depth > 2.62 ? 'out' : S.depth < 1.6 ? 'less' : S.depth > 2.3 ? 'more' : 'good', hold = () => clamp(.25 + .75 * S.grip * ss(.5, 1.6, S.depth), 0, 1);

// ---------- hands on ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(), fingers = new Map(); let pinch = 0, act = null, over = null, btn = 0;
const aimRay = e => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(ptr, camera); };
const front = () => { plane.setFromNormalAndCoplanarPoint(V(camera.position.x - cam.at.x, 0, camera.position.z - cam.at.z).normalize(), V(0, 0, 0)); return ray.ray.intersectPlane(plane, V(0, 0, 0)); }, flatAt = y => { plane.normal.set(0, 1, 0); plane.constant = -y; return ray.ray.intersectPlane(plane, V(0, 0, 0)); };
function near(e, a, b, px) { // is the pointer within px of the line a to b on the screen
  const r = canvas.getBoundingClientRect(), s = p => { const q = p.clone().project(camera); return [(q.x + 1) / 2 * r.width, (1 - q.y) / 2 * r.height]; }, [x1, y1] = s(a), [x2, y2] = s(b), x = e.clientX - r.left, y = e.clientY - r.top, dx = x2 - x1, dy = y2 - y1, t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - x1 - dx * t, y - y1 - dy * t) < px;
}
function touch(e) {
  const i = at(), W = o => o.localToWorld(V(0, 0, 0)), px = Math.max(70, canvas.clientWidth * .09);
  if (i === 'wipe') return near(e, V(0, LIP - 3, 0), V(0, LIP, 0), px * 1.8) || near(e, wiper.position, wiper.position, px); if (i === 'aim' || i === 'turn') return near(e, V(0, LIP - 4, 0), screw.position.clone().add(V(0, 1, 0)), px * 1.2) || near(e, screw.localToWorld(V(-4.6, .4, 0)), screw.localToWorld(V(6.2, 0, 0)), px);
  if (i === 'lift') return near(e, handle.localToWorld(V(-4.6, .4, 0)), handle.localToWorld(V(6.2, 0, 0)), px * 1.2) || near(e, V(0, LIP - 4, 0), screw.position, px * 1.2); if (i === 'push') return near(e, V(0, LIP - 6, 0), spoon.localToWorld(V(0, 26, 0)), px * 1.4);
  if (i === 'strain') return near(e, bottle.localToWorld(V(0, 1, 0)), bottle.localToWorld(V(0, 29, 0)), px * 1.3) || near(e, funnel.position, funnel.position.clone().add(V(0, 5, 0)), px * 1.4); return near(e, decanter.localToWorld(V(0, 1, 0)), decanter.localToWorld(V(0, 18, 0)), px * 1.6) || near(e, V(0, 4, 0), V(0, 20, 0), px * 1.2);
}
const Y_K = { lift: .72, push: -1.05 };
canvas.addEventListener('pointerdown', e => {
  sfx.wake(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { act = { type: 'look' }; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; } if (act) return; act = { type: 'look' }; if (S.screen !== 'play' || S.busy || e.button || !touch(e)) return;
  aimRay(e); const i = at(), p = front(); over = null;
  if (i === 'wipe') { act = { type: 'wipe' }; over = { clientX: e.clientX, clientY: e.clientY }; } else if (i === 'aim') act = { type: 'aim', dx: S.x0 - (p?.x || 0) * .8 }; else if (i === 'lift' || i === 'push') act = { type: i, y: p?.y || 0, from: i === 'lift' ? S.rise : S.press, want: 0 }; else act = { type: 'hold' };
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (f && act?.type === 'look') { const n = fingers.size; cam.tAz -= (e.clientX - f.x) * .006 / n; cam.tEl = clamp(cam.tEl + (e.clientY - f.y) * .005 / n, .02, 1.3); f.x = e.clientX; f.y = e.clientY; if (n === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tz = clamp(cam.tz * pinch / d, .5, 1.6); pinch = d; } return; }
  if (f) over = { clientX: e.clientX, clientY: e.clientY }; else if (S.screen === 'play' && !S.busy) canvas.classList.toggle('near', touch(e));
});
function follow() { if (!over || !act) return false; const e = over; over = null; aimRay(e); if (act.type === 'wipe') { act.p = flatAt(LIP + .2); } else if (act.type === 'aim') { const p = front(); if (p) { S.x0 = clamp(p.x * .8 + act.dx, -.62, .62); measure(); } } else if (act.type === 'lift' || act.type === 'push') { const p = front(); if (p) act.want = act.from + (p.y - act.y) * Y_K[act.type]; } return true; }
const drop = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (act?.type === 'look') { if (!fingers.size) act = null; return; } follow(); const a = act; act = null; if (a?.type === 'aim' && S.guided) aimWords(); letGo(); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clamp(cam.tz * Math.exp(e.deltaY * .001), .5, 1.6); }, { passive: false });
function letGo() { sfx.quiet(); if (S.screen !== 'play') return; measure(); if (S.guided && at() === 'turn') { const d = deep(); if (d === 'less' && S.depth > .2) say('A little deeper, so it grips.'); else if (d === 'more') say('Nearly through. Turn it back a bit.', true); } if (S.guided && at() === 'glass' && S.told && wineG.vol > 60) say(wineG.vol > 205 ? 'That is a big pour. Aim for the widest part next time.' : 'Lovely. That is a proper pour.', wineG.vol > 205); }
for (const [id, v] of [['act', 1], ['back', -1]]) { // hold buttons, by finger, mouse or keyboard
  const b = $(id), on = () => { if (S.busy || S.screen !== 'play') return; sfx.wake(); btn = v; b.classList.add('down'); }, off = () => { if (btn !== v) return; btn = 0; b.classList.remove('down'); letGo(); }; b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch {} on(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, off);
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) on(); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') off(); }); b.addEventListener('contextmenu', e => e.preventDefault());
}
$('depth').oninput = e => { if (!play('aim')) return; S.lean = +e.target.value; measure(); }; $('depth').onchange = () => { if (play('aim') && S.guided) aimWords(); };
function aimWords() { say(touching() ? 'The screw would scrape the glass. Bring it back a little.' : goodAim() ? 'That is it. Fresh cork all the way.' : S.x0 < .16 ? 'That is still in the old hole. Move it to the right.' : S.lean < 9 ? 'Good spot. Now lean it a little.' : 'Close. Try a touch further from the old hole.', !goodAim()); if (goodAim() && !S.told) { S.told = true; sfx.ding(); } }

// ---------- what each step does, every frame ----------
let creak = 0;
function strainy(kind, want, dt) { // shared by lifting and pushing: the cork follows slowly, and a big lead over it tears
  const now = kind === 'lift' ? S.rise : S.press, gap = Math.max(0, want - now), lim = kind === 'lift' ? .75 + .85 * S.hold : 1.5; S.load = lerp(S.load, gap / lim, 1 - Math.exp(-dt * 9)); const v = Math.min(gap * 1.9, kind === 'lift' ? 1.5 : 2.4); if (gap > .02) { sfx.slice(.15 + Math.min(.8, S.load * .5), true); }
  if (S.load > .8 && S.now - creak > .35) { creak = S.now; sfx.ouch(); } S.over = S.load > 1 ? S.over + dt : Math.max(0, S.over - dt * 2);
  if (S.load > .8 && S.guided && S.now - (S.warned || -9) > 4) { S.warned = S.now; say(kind === 'lift' ? 'It is creaking. Ease off.' : 'Slower. Let the air past it.', true); }
  if (S.over > .55) { S.over = -.6; navigator.vibrate?.(40); if (kind === 'lift') tear(); else spit(); if (act) { act.from = now; act.y = null; act.want = now; if (kind) act = { type: 'idle' }; } }
  return now + v * dt;
}
function tear() { S.tears++; S.left = Math.min(1.9, .6 + .42 * S.tears); const r = S.rise; cutCork(S.left); S.rise = r; corkMain.position.y = TOP + r; toss(V(0, TOP - STUB + S.left + r, 0), 14, 2, 1); toss(V(0, LIP + .3, 0), 12, 9, 10); sfx.thunk(); say('It tore. More of it stays behind now. Slower.', true); }
function spit() { S.spits++; toss(V(0, LIP, 0), 26, 26, 34, true); sfx.plop(); say('Wine spat out. Press slowly and steadily.', true); }
function working(dt) {
  if (S.screen !== 'play' || S.busy) return false; const i = at(), on = btn || (act?.type === 'hold' ? 1 : 0);
  if (i === 'wipe') {
    let p = act?.type === 'wipe' ? act.p : null; if (btn > 0) { S.auto += dt * 2.4; p = V(Math.cos(S.auto) * 1.35, 0, Math.sin(S.auto) * 1.35); }
    if (p) { const q = V(clamp(p.x, -5, 5), LIP + .75, clamp(p.z, -5, 5)); if (wiper.position.distanceTo(q) > .06) sfx.slice(.2, true); wiper.position.lerp(q, 1 - Math.exp(-dt * 22)); wiper.rotation.y = q.x * .25; let n = 0; for (const b of rimBits) if (!b.gone && Math.hypot(b.p.x - wiper.position.x, b.p.z - wiper.position.z) < 1.5) { b.gone = true; n++; bits.setMatrixAt(b.i, ZERO); } if (n) { bits.instanceMatrix.needsUpdate = true; toss(wiper.position.clone().add(V(1.6, -.5, .6)), n, 3, 1); measure(); if (progress() >= 1 && !S.told) praise('Clean, and smooth all the way round.'); } return true; }
    const q = V(3.1, LIP - .7, .4); if (wiper.position.distanceTo(q) > .02) { wiper.position.lerp(q, 1 - Math.exp(-dt * 8)); return true; } return false;
  }
  if (i === 'turn' && on) {
    const v = .36 * on * (S.depth < .3 ? .7 : 1), d0 = S.depth; S.depth = clamp(S.depth + v * dt, 0, 2.85); S.spin += (S.depth - d0) / .8; if (S.depth !== d0) sfx.slice(.3 + .2 * Math.sin(S.spin * 12), true); else sfx.quiet(); const d = deep();
    if (d === 'good' && on > 0 && !S.told) praise('One twist still shows. Stop there.'); if (d === 'more' && on > 0 && S.guided && !S.told2) { S.told2 = true; say('That is deep enough. Any more and it pokes through.', true); } if (d === 'out' && !S.poked) { S.poked = true; sfx.ouch(); toss(V(-.2, TOP - STUB - .1, 0), 12, 1, 0, false, .5); say('The point went right through. Crumbs fell into the wine.', true); } measure(); return true;
  }
  if (i === 'lift') { const w = act?.type === 'lift' ? act.want : btn > 0 ? S.rise + .62 : S.rise; if (w <= S.rise && S.load < .01) return false; S.rise = strainy('lift', w, dt); corkMain.position.y = TOP + S.rise; measure(); if (S.rise > STUB - S.left + .55) popped(); return true; }
  if (i === 'push') { const w = act?.type === 'push' ? act.want : btn > 0 ? S.press + 1.05 : S.press; if (w <= S.press && S.load < .01) return false; S.press = strainy('push', w, dt); corkLeft.position.y = TOP - S.press; measure(); if (S.press > 3.9) dropped(); return true; }
  if (i === 'strain') return pourBottle(dt, on > 0); if (i === 'glass') return pourGlass(dt, on > 0); return false;
}
const praise = t => { S.told = true; if (!S.guided) return; sfx.ding(); say(t); };
function popped() { S.busy = true; act = null; S.out = true; sfx.thunk(); sfx.plop(); S.load = 0; toss(V(0, LIP, 0), 5, 4, 5); scene.attach(corkMain); screw.attach(corkMain); const a = screw.position.clone(), q = screw.quaternion.clone(), h = handle.rotation.z, m = arm.rotation.z, b = a.clone().add(V(portrait() ? 9 : 14, 5, 3)), q2 = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.5))); measure(); if (S.guided) say(S.tears ? 'Out, with some left behind.' : 'Out it comes. Only the crumbly end is left.'); tween(1, t => { const e = ease(t); screw.position.lerpVectors(a, b, e); screw.quaternion.slerpQuaternions(q, q2, e); handle.rotation.z = h * (1 - e); arm.rotation.z = m * (1 - e); }, () => { S.busy = false; layScrew(); measure(); }); }
function dropped() { S.busy = true; act = null; S.inWine = true; S.load = 0; sfx.plop(); const y = corkLeft.position.y; tween(.45, t => { corkLeft.position.y = y - 2.6 * t * t; }, () => { S.busy = false; sfx.plop(); measure(); praise('It is in. The filter will catch it.'); const a = spoon.position.clone(); tween(.6, t => { spoon.position.y = a.y + 14 * ease(t); }, () => { spoon.visible = false; }); }); }
// Straining. The bottle tips until wine reaches its lip, so it behaves at any fill.
const lipAt = () => portrait() ? V(1.4, 27.6, 0) : V(1.6, 27.6, 0), yaw = () => portrait() ? 1.02 : .3, qa = new THREE.Quaternion(), tmp = V(0, 0, 0);
function tip(g, v, P, th, y) { g.quaternion.setFromAxisAngle(YA, y).multiply(qa.setFromAxisAngle(ZA, th)); g.position.copy(P).sub(tmp.copy(v.lip).applyQuaternion(g.quaternion)); return v.settle() - P.y; } // how far the wine stands above the lip
function flow(v, key, dt, on, max, rest) { const h = S['head' + key]; if (on) S['tilt' + key] = Math.min(2.25, S['tilt' + key] + dt * clamp((.34 - h) * 1.6, -.6, h < -2 ? 1.5 : .8)); else if (h > -1.3) S['tilt' + key] -= dt * 1.5; else if (S['tilt' + key] < rest) S['tilt' + key] = Math.min(rest, S['tilt' + key] + dt); return h > .02 ? Math.min(v.vol, Math.min(1, h / .3) * max * dt) : 0; }
const CONE = 225;
function pourBottle(dt, on) {
  if (S.strained >= 1 && S.fv < 1) return false; const P = lipAt(), done = wineB.vol < 24; let q = flow(wineB, 'B', dt, on && !done, 86, 1.1); wineB.vol -= q; S.fv += q; S.headB = tip(bottle, wineB, P, S.tiltB, yaw()); const st = bottle.quaternion; floatCork();
  const top = funnel.position.y + .4; if (S.fv > CONE) { const o = S.fv - CONE; S.fv = CONE; S.spill += o; S.leak += o; wineD.vol += o * .5; if (S.spillAt === undefined || S.now - S.spillAt > .5) { S.spillAt = S.now; S.floods++; toss(V(-5.6, 23, 1.5), 8, 9, 2, true, 2); if (S.guided || S.floods === 1) say('Over the top. Crumbs are getting past the paper. Let it drain.', true); sfx.ouch(); } }
  const out = Math.min(S.fv, dt * (26 + 34 * S.fv / CONE)); S.fv -= out; wineD.vol += out; const h = wineF.fill(S.fv); paper.u.value = Math.max(paper.u.value, h + .45); wineF.position.y = 0; wineD.settle();
  stream.visible = q > 0; if (q > 0) { stream.pour(P.clone().add(V(0, .05, 0)), V(P.x - 1.5, top + h, 0), .12 + .13 * Math.min(1, q / dt / 80), S.now); sfx.slice(.55, true); } else sfx.quiet();
  drip.visible = out > dt * 2; if (drip.visible) { const y = funnel.position.y - 3.5; drip.position.set(0, y, 0); drip.scale.set(1, Math.max(.1, y - Math.max(.8, wineD.level)), 1); }
  S.strained = clamp((S.v0 - wineB.vol - S.fv) / (S.v0 - 26), 0, 1); if (S.guided && S.fv > CONE * .72 && q > 0 && S.now - (S.warned || -9) > 5) { S.warned = S.now; say('The paper is nearly full. Let go for a moment.'); } if (done && S.fv < 8 && !S.told) praise('Every drop strained, and the cork stayed behind.'); measure(); return on || S.fv > 0 || S.headB > -1.3 || S.tiltB < 1.1 || st !== bottle.quaternion;
}
function floatCork() { if (!S.inWine) return; const u = V(0, 1, 0).applyQuaternion(bottle.quaternion), y = u.y > .25 ? clamp((wineB.level - bottle.position.y) / u.y, 2, 21.3) : clamp(16 - S.tiltB * 5, 3, 21); corkLeft.position.set(u.y > .25 ? 0 : 1.6, y + STUB - .3 - TOP + TOP, 0); corkLeft.rotation.z = .35; }
function pourGlass(dt, on) { const P = V(portrait() ? 1.6 : 1.8, 22.6, 0), q = flow(wineD, 'D', dt, on && wineG.vol < wineG.cap * .97, 46, .75); wineD.vol -= q; wineG.vol += q; S.headD = tip(decanter, wineD, P, S.tiltD, portrait() ? 1.15 : .2); wineG.settle(); stream.visible = q > 0; if (q > 0) { stream.pour(P.clone().add(V(0, .05, 0)), V(P.x - 1.7, Math.max(9.6, wineG.level), 0), .19, S.now); sfx.slice(.5, true); } else sfx.quiet(); if (S.guided && wineG.vol > S.wide * .9 && !S.told) { praise('Stop there. That is the widest part.'); } measure(); return on || q > 0 || S.headD > -1.3 || S.tiltD < .75; }

// ---------- words and numbers ----------
let hush; function say(t, bad = false) { const c = $('coach'); c.textContent = t; c.hidden = !t; c.classList.toggle('bad', bad); clearTimeout(hush); hush = setTimeout(() => { c.hidden = true; }, 5200); }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function progress(id = at()) { return id === 'wipe' ? rimBits.filter(b => b.gone).length / rimBits.length : id === 'aim' ? (goodAim() ? 1 : touching() ? .3 : .3 + .6 * clamp(grip() / .72, 0, 1) * (S.x0 > .16 ? 1 : .4)) : id === 'turn' ? S.depth < 1.6 ? S.depth / 1.6 : S.depth > 2.3 ? .8 : 1 : id === 'lift' ? S.out ? 1 : .98 * clamp(S.rise / (STUB - S.left + .55), 0, 1) : id === 'push' ? S.inWine ? 1 : .98 * clamp(S.press / 3.9, 0, 1) : id === 'strain' ? S.strained > .97 ? 1 : S.strained : clamp(wineG.vol / (S.wide * .72), 0, 1); }
function measure() {
  if (S.screen !== 'play') return; const id = at(), st = STEPS[S.step], p = clamp(progress(), 0, 1), ok = p >= 1, load = (id === 'lift' || id === 'push') && !ok, stat = { wipe: ['Crumbs left', String(rimBits.filter(b => !b.gone).length)], aim: ['Lean', S.lean + '°'], turn: ['In the cork', S.depth.toFixed(1) + ' cm'], lift: ['Strain', S.load > 1 ? 'Too much' : S.load > .7 ? 'High' : S.load > .1 ? 'Easy' : 'None'], push: ['Pressure', S.load > 1 ? 'Too much' : S.load > .7 ? 'High' : S.load > .1 ? 'Easy' : 'None'], strain: ['In the decanter', Math.round(wineD.vol / 10) * 10 + ' ml'], glass: ['In the glass', Math.round(wineG.vol / 5) * 5 + ' ml'] }[id];
  if ($('stat').textContent !== stat[1] || $('statName').textContent !== stat[0]) { $('statName').textContent = stat[0]; $('stat').textContent = stat[1]; } $('depthOut').textContent = S.lean + '°';
  $('bar').hidden = !S.guided; $('bar').classList.toggle('hot', load && S.load > .85); $('bar').firstElementChild.style.width = p * 100 + '%'; $('bar').lastElementChild.textContent = id === 'glass' && wineG.vol > S.wide * 1.35 ? 'Too full' : ok ? 'Good' : Math.floor(p * 100) + '%'; $('bar').setAttribute('aria-valuenow', Math.floor(p * 100)); const quiet = S.guided && !ok; $('next').textContent = quiet ? 'Skip ahead' : st.next || 'Next step'; $('next').classList.toggle('quiet', quiet);
}
function show(s) { S.screen = s; body.dataset.screen = s; layout(); }
function setStep(i) {
  S.step = i; queued = S.told = S.told2 = false; S.load = S.over = 0; S.warned = undefined; act = null; btn = 0; const st = STEPS[i], id = st.id; for (const b of ['act', 'back']) $(b).classList.remove('down');
  $('dots').innerHTML = STEPS.map((s, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${s.title}">${k + 1}</li>`).join(''); $('title').textContent = st.title; $('how').textContent = S.guided ? st.how : st.solo; $('act').hidden = !st.act; $('act').textContent = st.act || ''; $('back').hidden = id !== 'turn'; $('depthBox').hidden = id !== 'aim';
  frameStep(); wiper.visible = id === 'wipe'; if (id === 'wipe') wiper.position.set(7, LIP + 3, 1);
  if (id === 'aim') { S.busy = true; S.x0 = 0; S.lean = 0; $('depth').value = 0; S.depth = S.rise = S.boot = S.spin = 0; oldHalf.visible = false; tween(.8, t => { S.hover = .25 + 9 * (1 - ease(t)); }, () => { S.busy = false; }); }
  if (id === 'turn') tween(.3, t => { S.hover = .25 * (1 - t); });
  if (id === 'lift') { S.busy = true; const a = S.spin, b = Math.round(S.spin); tween(.9, t => { S.spin = lerp(a, b, ss(0, .45, t)); S.boot = ss(.45, 1, t); }, () => { S.busy = false; }); }
  if (id === 'push') { S.busy = true; S.press = 0; spoon.visible = true; tween(.7, t => { S.spoonUp = .1 + 12 * (1 - ease(t)); }, () => { S.busy = false; }); }
  if (id === 'strain') { S.busy = true; place(.8); S.v0 = wineB.vol; S.fv = S.strained = S.spill = S.leak = S.floods = 0; S.headB = -9; const a = bottle.position.clone(); funnel.visible = true; paper.visible = false; const P = lipAt(); funnel.position.set(0, 60, 0);
    tween(1, t => { funnel.position.y = 15.4 + 30 * (1 - ease(t)); }); tween(1, t => { S.tiltB = 1.1 * ease(t); tip(bottle, wineB, P, S.tiltB, yaw() * ease(t)); bottle.position.lerpVectors(a, bottle.position.clone(), ease(t)); wineB.settle(); floatCork(); }, () => { paper.visible = true; sfx.whoosh(); tween(.6, t => { paper.position.y = 14 * (1 - ease(t)); }, () => { S.busy = false; sfx.plop(); }); }); }
  if (id === 'glass') { S.busy = true; stream.visible = drip.visible = false; const f = funnel.position.clone(); tween(.6, t => { funnel.position.y = f.y + 34 * ease(t); wineF.fill(S.fv); }, () => { funnel.visible = false; }); S.headD = -9; const a = decanter.position.clone(), P = V(portrait() ? 1.6 : 1.8, 22.6, 0); place(.9); tween(1, () => {}, () => tween(.8, t => { S.tiltD = .75 * ease(t); tip(decanter, wineD, P, S.tiltD, (portrait() ? 1.15 : .2) * ease(t)); decanter.position.lerpVectors(a, decanter.position.clone(), ease(t)); wineD.settle(); }, () => { S.busy = false; })); }
  measure(); if (S.guided) say(st.first);
}
function leave() { // write down the result, then finish anything skipped so the next step can happen
  const id = at(); sfx.quiet(); if (id === 'wipe') { S.wiped = progress(); for (const b of rimBits) if (!b.gone) { b.gone = true; bits.setMatrixAt(b.i, ZERO); } bits.instanceMatrix.needsUpdate = true; }
  if (id === 'aim') { S.grip = grip() * (S.x0 < .16 ? .55 : 1); S.scrape = touching(); if (S.scrape) S.grip *= .6; S.aimed = goodAim(); }
  if (id === 'turn') { S.dp = S.depth; if (S.depth < .4) { S.noTurn = true; S.depth = 1.2; S.spin = 1.5; } S.hold = hold(); }
  if (id === 'lift' && !S.out) { S.noLift = true; S.out = true; corkMain.visible = false; layScrew(); } if (id === 'push' && !S.inWine) { S.noPush = true; S.inWine = true; spoon.visible = false; floatCork(); }
  if (id === 'strain') { S.str = S.strained; if (S.strained < 1) { const v = wineB.vol + S.fv; wineB.vol = Math.min(v, 24); if (S.strained < .97) { S.unstrained = v > 200; } wineD.vol += Math.max(0, v - 24); S.fv = 0; } }
}
let queued = false; // a press during a short animation counts once it ends
$('next').onclick = () => { if (S.busy) { queued = true; return; } queued = false; if (at() === 'aim' && S.guided && !goodAim()) return aimWords(); if (at() === 'turn' && S.guided && S.depth < 1) return say('Turn it in first. It needs something to hold.', true); leave(); S.step === STEPS.length - 1 ? verdict() : setStep(S.step + 1); };
let used = false;
function reset() {
  tweens.length = 0; act = null; btn = 0; fly.length = 0; spots.splice(0).forEach(o => o.removeFromParent()); for (let i = 0; i < MAX; i++) bits.setMatrixAt(i, ZERO); rimBits.length = 0;
  Object.assign(S, { step: 0, busy: false, x0: 0, lean: 0, depth: 0, spin: 0, rise: 0, boot: 0, hover: .25, left: .6, tears: 0, press: 0, spits: 0, load: 0, over: 0, grip: 0, hold: 0, out: false, inWine: false, poked: false, auto: 0, tiltB: 0, tiltD: 0, headB: -9, headD: -9, fv: 0, strained: 0, spill: 0, leak: 0, floods: 0, scrape: false, noTurn: false, noLift: false, noPush: false, unstrained: false, spillAt: undefined, wiped: 0, str: 0, dp: 0 });
  bottle.attach(corkMain); corkMain.visible = true; cutCork(.6); corkMain.quaternion.identity(); corkMain.scale.setScalar(1); oldHalf.visible = true; spoon.visible = wiper.visible = funnel.visible = stream.visible = drip.visible = false; paper.u.value = -1; paper.position.y = 0; S.fv = 0; wineF.fill(0); floaters.forEach(o => { o.visible = false; });
  for (let i = 0; i < 30; i++) { const a = i * 2.4, r = i % 3 ? 1.1 + (i % 5) * .08 : .85 * ((i * .37) % 1), p = V(Math.cos(a) * r, i % 3 ? LIP + .08 : TOP + .14, Math.sin(a) * r), s = .05 + (i * .29 % 1) * .09; rimBits.push({ i, p, gone: false }); putBit(i, p, s, new THREE.Euler(a, a * 2, 0)); }
  for (const o of [bottle, decanter, wineglass]) o.quaternion.identity(); bottle.position.set(0, 0, 0); decanter.position.y = wineglass.position.y = 0; wineB.vol = wineB.below(21.3); wineD.vol = wineG.vol = 0; S.wide = wineG.below(WIDE); place(0); layScrew(); wineB.settle(); wineD.settle(); wineG.settle();
}
function begin(guided) { sfx.wake(); if (used) reset(); used = true; S.guided = guided; S.before = snap(true); show('play'); S.t0 = performance.now(); setStep(0); if (!guided) say('No hints this time. Show me what you know.'); }
$('learn').onclick = () => begin(true); $('solo').onclick = () => begin(false); $('again').onclick = () => begin(S.guided); $('turn').onclick = () => { cam.tAz += Math.PI / 4; };
$('sound').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); sfx.mute(!on); };

// ---------- verdict ----------
const ranks = [[90, 'Cork whisperer', 'The table never knew there was a problem.'], [75, 'Calm host', 'A few crumbs, no drama. Well poured.'], [55, 'Saved, just about', 'It is wine, and it is in a glass.'], [35, 'Bits in the wine', 'Drinkable, if you use your teeth as a sieve.'], [0, 'The cork won', 'Order a beer, then try again.']]; let result;
function verdict() {
  S.time = (performance.now() - S.t0) / 1000; act = null; btn = 0; const v = wineG.vol, w = v / S.wide, soft = (x, a, b) => clamp((x - a) / (b - a), 0, 1), chew = S.leak > 6 || S.unstrained;
  const parts = { wipe: Math.round(10 * S.wiped), aim: Math.round(20 * (S.scrape ? .35 : clamp(S.grip / .8, 0, 1))), turn: S.noTurn ? 0 : Math.round(15 * (S.poked ? .3 : S.dp < 1.6 ? soft(S.dp, .4, 1.6) : 1 - .5 * soft(S.dp, 2.35, 2.6))), lift: S.noLift ? 0 : Math.max(3, 20 - 7 * S.tears), push: S.noPush ? 0 : Math.max(2, 10 - 4 * S.spits), strain: Math.max(0, Math.round(15 * soft(S.str, 0, .97)) - Math.min(10, S.floods * 2 + Math.round(S.spill / 20))), glass: Math.round(10 * (w < .72 ? soft(w, 0, .72) : 1 - soft(w, 1.25, 2.2))) };
  const total = Object.values(parts).reduce((a, b) => a + b), rank = ranks.find(k => total >= k[0]); result = { total, parts, rank: rank[1], chew }; tweens.length = 0; sfx.quiet(); show('verdict'); $('verdict').scrollTop = 0; $('coach').hidden = true;
  spoon.visible = wiper.visible = funnel.visible = stream.visible = drip.visible = false; place(0); decanter.quaternion.identity(); S.tiltD = S.tiltB = 0; floatCork(); wineB.settle(); wineD.settle(); wineG.settle(); layScrew(); S.showCork = S.out && !S.noLift;
  const l = endLay(); screw.position.copy(l); floaters.forEach((o, i) => { o.visible = chew || S.poked && S.unstrained; const g = i % 2 ? wineG : wineD, R = i % 2 ? 3.4 : 2.2; if (g.vol < 5) o.visible = false; o.position.set(g.g.position.x + Math.cos(o.a) * R * o.r, g.level + .03, g.g.position.z + Math.sin(o.a) * R * o.r); }); frameStep(); snapCam();
  $('rank').textContent = rank[1]; $('line').textContent = rank[2];
  const rows = [
    ['wipe', 'Rim', 10, S.wiped > .95 ? 'Clean, and checked for chips.' : 'You left crumbs on the rim, ready to fall in.'], ['aim', 'Where the point went', 20, S.scrape ? 'The screw scraped the glass. Never let it do that.' : S.aimed ? 'Off centre, slight lean, fresh cork.' : 'It went back into the old hole, or in too straight, so it had little to grip.'],
    ['turn', 'Depth', 15, S.noTurn ? 'You skipped this one.' : S.poked ? 'Right through the cork, so crumbs fell in.' : S.dp < 1.6 ? `Only ${S.dp.toFixed(1)} cm in. Too shallow to hold.` : S.dp > 2.35 ? `${S.dp.toFixed(1)} cm in. A little too deep.` : `${S.dp.toFixed(1)} cm in, with one twist showing.`], ['lift', 'Lifting it out', 20, S.noLift ? 'You skipped this one.' : S.tears ? `It tore ${S.tears === 1 ? 'once' : S.tears + ' times'}. Slower next time.` : 'Slow and steady, in one piece.'],
    ['push', 'The last bit', 10, S.noPush ? 'You skipped this one.' : S.spits ? 'Pushed in too fast, so the wine spat.' : 'Eased in without a splash.'], ['strain', 'Straining', 15, S.str < .97 ? 'Some wine never went through the paper.' : S.floods ? 'You overfilled the paper, and crumbs got past.' : 'All through the paper, nothing over the top.'], ['glass', 'The pour', 10, w < .4 ? 'Hardly a taste.' : w < .72 ? 'A little short.' : w > 1.25 ? 'Generous. Too full to swirl.' : 'To the widest part of the glass.']];
  $('parts').innerHTML = rows.map(([k, n, x, t]) => `<div class="part"><b>${n}</b><b>${parts[k]}/${x}</b><i style="--w:${parts[k] / x * 100}%"></i><span>${t}</span></div>`).join('');
  const worst = rows.map(([k, , x]) => [k, parts[k] / x]).sort((a, b) => a[1] - b[1])[0], tips = { wipe: 'Next time, wipe all the way round the rim before you start.', aim: 'Next time, start to the right of the old hole and lean about 15 to 20 degrees.', turn: 'Next time, stop turning while one full twist of the screw still shows.', lift: 'Next time, lift slowly. When it creaks, ease off, then carry on.', push: 'Next time, press the last bit in slowly, so air can get past it.', strain: 'Next time, let go before the wine reaches the top of the paper, and let it drain.', glass: 'Next time, stop pouring at the widest part of the glass.' }; $('fix').textContent = worst[1] > .88 ? 'Nothing to fix. Cheers.' : tips[worst[0]];
  if (calm) $('score').textContent = total; else tween(1.1, t => { $('score').textContent = Math.round(total * ease(t)); }); sfx.ding(); end.score(total); $('card').removeAttribute('src'); tween(.9, () => {}, makeCard);
}
const endLay = () => portrait() ? V(-1, .75, 12.6) : V(-1.5, .75, 13.2);

// ---------- share ----------
const caption = () => `The cork broke and I scored ${result.total}/100 saving the wine in 3D. ${result.rank}. Can you beat me?`;
const end = finish({ id: 'cork', shops: SHOPS, note: `Example listings. These shops have not paid or partnered with us. Prices seen ${SHOPS_CHECKED}.`, caption }), hosted = end.hosted;
function shades() { shade.b.under(bottle.position, Math.abs(S.tiltB) < .05); shade.d.under(decanter.position, S.tiltD < .05); shade.g.under(wineglass.position); shade.s.under(screw.position, screw.position.y < 3 && screw.visible); }
function snap(before) { shades(); sunlight(true); if (before) { camera.position.set(6, 44, 24); camera.lookAt(0, 28.2, 0); } else { camera.position.set(4, 26, 118); camera.lookAt(-.5, 13.2, 0); } lens(); const c = photo(camera, 960, 640); aimCam(); return c; }
async function makeCard() { const p = [bottle, decanter, wineglass].map(o => o.position.clone()); bottle.position.set(-12, 0, -5); decanter.position.set(-1.5, 0, 0); wineglass.position.set(10.5, 0, 3); const f = floaters.map(o => o.position.clone()); floaters.forEach((o, i) => { const g = i % 2 ? 2 : 1, d = [bottle, decanter, wineglass][g].position; o.position.x += d.x - p[g].x; o.position.z += d.z - p[g].z; }); const after = snap(false); [bottle, decanter, wineglass].forEach((o, i) => o.position.copy(p[i])); floaters.forEach((o, i) => o.position.copy(f[i])); shades();
  const c = await drawCard({ title: ['I saved', 'the wine'], after, before: S.before, rank: result.rank, total: result.total, foot: hosted ? location.host : 'Rescue a cork in 3D', lines: [`Done in ${clock(S.time)}`, result.chew ? 'A few bits in the glass' : 'Not a crumb in the glass', 'Can you beat me?'] }); end.card(c, result.total); }

// ---------- loop ----------
let last = performance.now(), wake = 30;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000) * S.rate; last = now; S.now = now / 1000; let moving = !!act || tweens.length > 0 || S.busy || wake-- > 0;
  for (const w of [...tweens]) { w.t += dt; const t = clamp(w.t / w.sec, 0, 1); w.fn(t); if (t >= 1) { const i = tweens.indexOf(w); if (i >= 0) tweens.splice(i, 1); w.done?.(); } }
  if (queued && !S.busy && S.screen === 'play') $('next').onclick();
  if (follow()) moving = true; if (working(dt)) moving = true; if (fall(dt)) moving = true;
  if (S.screen === 'play') { const i = at(); if (['aim', 'turn', 'lift'].includes(i) && !S.out) poseScrew(); if (i === 'push' && !S.inWine) spoon.position.set(0, corkLeft.position.y - STUB + S.left + (S.busy ? S.spoonUp : .05), 0); if (i === 'wipe') screw.visible = true; }
  if (S.inWine && !['strain'].includes(at())) floatCork(); if (S.inWine && S.busy === false && play('push')) wineB.settle();
  const k = 1 - Math.exp(-dt * 5.5); for (const [a, b] of [['az', 'tAz'], ['el', 'tEl'], ['zoom', 'tz'], ['hw', 'thw'], ['hh', 'thh']]) { const d = cam[b] - cam[a]; if (Math.abs(d) > .0004) { cam[a] += d * k; moving = true; } else cam[a] = cam[b]; } if (cam.at.distanceTo(cam.to) > .005) { cam.at.lerp(cam.to, k); moving = true; } aimCam(); shades(); { const h = S.screen !== 'play' || S.step < 5; wineB.glass.u.uObj.value = 1; wineD.glass.u.uObj.value = play('strain') || S.screen === 'verdict' ? 1 : 0; wineG.glass.u.uObj.value = play('glass') || S.screen === 'verdict' ? 1 : 0; } if (sunlight(!moving)) moving = true;
  if (S.screen === 'play') $('clock').textContent = clock((now - S.t0) / 1000); if (S.blind) scene.updateMatrixWorld(); else draw(camera, moving, dt);
}
useGlass(drawGlass); S.ready = true; reset(); sunlight(true); layout(); place(0); layScrew(); frameStep(); snapCam(); aimCam(); $('load').hidden = true; requestAnimationFrame(frame);
if (/[?&]debug/.test(location.search)) window.game = { S, corkMain, cam, camera, scene, THREE, tweens, look, begin, setStep, leave, verdict, view, snapCam, progress, measure, wineB, wineD, wineG, bottle, decanter, wineglass, screw, spoon, place, grip, goodAim, get act() { return act; }, get result() { return result; } };
