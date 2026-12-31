import { TASKS } from './tasks.js';
import { BRAND } from './brand.js';
import { learners, isSample } from './learners.js';
const $ = id => document.getElementById(id), all = (q, at = document) => [...at.querySelectorAll(q)], esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5"/></svg>';
document.title = BRAND;

// ---------- task cards ----------
const groups = ['All', ...new Set(TASKS.map(t => t.group))]; let group = 'All';
$('filters').innerHTML = '<i id="pill" aria-hidden="true"></i>' + groups.map(g => `<button type="button" aria-pressed="${g === group}">${esc(g)}</button>`).join('');
$('grid').innerHTML = [...TASKS].sort((a, b) => !!b.live - !!a.live).map(t => { const pic = `<div class="pic"><img src="art/${t.id}.jpg" width="1120" height="840" alt="" loading="lazy">${t.live && learners(t.id) ? `<span class="learned"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>${learners(t.id).toLocaleString('en-SG')} ${learners(t.id) === 1 ? 'person has' : 'people have'} learned this</span>` : ''}</div>`;
  // every card has the same four parts: picture, title, one line, then a foot
  const [title, foot] = t.live ? [`<a href="tasks/${t.id}/index.html" data-id="${t.id}">${esc(t.name)}</a>`, `<span>About ${t.minutes} minutes</span><i class="play" aria-hidden="true">Try it ${ARROW}</i>`] : [esc(t.name), '<span>Coming soon</span>'];
  return `<li${t.live ? ' class="live"' : ''} data-t="${t.id}">${pic}<h3>${title}</h3><p>${esc(t.line || '')}</p><div class="foot">${foot}</div></li>`; }).join('');
const cards = all('li', $('grid')), taskOf = li => TASKS.find(t => t.id === li.dataset.t);

function draw(move) {
  const was = move && !calm ? new Map(cards.filter(c => !c.hidden).map(c => [c, c.getBoundingClientRect()])) : null;
  const list = cards.filter(c => { const t = taskOf(c); return !(c.hidden = group !== 'All' && t.group !== group); }), live = list.filter(c => taskOf(c).live).length, soon = list.length - live;
  $('count').textContent = [live && `${live} to try right now`, soon && `${soon} on the way`].filter(Boolean).join(', ') + '.' + (list.some(c => taskOf(c).live && isSample(c.dataset.t)) ? ' The numbers of people are samples for now.' : '');
  const on = $('filters').querySelector('[aria-pressed=true]'); $('pill').style.width = on.offsetWidth + 'px'; $('pill').style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`;
  if (was) for (const c of list) { c.classList.remove('wait'); const a = was.get(c), b = c.getBoundingClientRect(), o = { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' };
    c.animate(a ? [{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.width / b.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }] : [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], o); }
}
$('filters').onclick = e => { const b = e.target.closest('button'); if (!b) return; group = b.textContent; for (const o of all('button', $('filters'))) o.setAttribute('aria-pressed', o === b); draw(true); };
draw(); addEventListener('pageshow', () => draw()); addEventListener('resize', () => draw()); document.fonts?.ready.then(() => draw());

// ---------- things that arrive as you scroll. Only what starts below the screen waits, so nothing is ever missing ----------
if (!calm && 'IntersectionObserver' in window) {
  const show = new IntersectionObserver(es => { let n = 0; for (const e of es) if (e.isIntersecting) { const el = e.target; el.style.transitionDelay = n++ * 70 + 'ms'; el.classList.remove('wait'); show.unobserve(el); setTimeout(() => { el.style.transitionDelay = ''; }, 1500); } }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of [...cards, ...all('.rise')]) if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('wait'); show.observe(el); }
}
const bar = document.querySelector('header'), links = all('nav a'), parts = links.map(a => document.querySelector(a.hash));
const place = () => { bar.classList.toggle('moved', scrollY > 8); bar.classList.toggle('off', scrollY > document.querySelector('.hero').offsetHeight - 64); let on = -1; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * .4) on = i; }); links.forEach((a, i) => a.classList.toggle('on', i === on)); };
addEventListener('scroll', place, { passive: true }); place();

// ---------- the objects at the top: they lean away from the pointer, and you can pick them up ----------
for (const el of all('.thing.live')) if (!document.querySelector(`#grid [data-id="${el.dataset.play}"]`)) { delete el.dataset.play; el.classList.remove('live'); } // not playable yet
const things = all('.thing').map(el => ({ el, k: +el.dataset.d, x: 0, y: 0, tx: 0, ty: 0, hx: 0, hy: 0 })); let px = 0, py = 0, held = null, raf = 0;
function step() {
  let busy = false; for (const t of things) {
    t.tx = -px * 26 * t.k + t.hx; t.ty = -py * 18 * t.k + t.hy; const f = t === held?.t ? .45 : .09; t.x += (t.tx - t.x) * f; t.y += (t.ty - t.y) * f;
    if (Math.abs(t.tx - t.x) + Math.abs(t.ty - t.y) > .1) busy = true; t.el.style.setProperty('--dx', t.x.toFixed(1) + 'px'); t.el.style.setProperty('--dy', t.y.toFixed(1) + 'px');
  } raf = busy ? requestAnimationFrame(step) : 0; // it stops by itself once everything is at rest
}
const wake = () => { if (!raf) raf = requestAnimationFrame(step); };
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const hero = document.querySelector('.hero');
  if (!calm) hero.addEventListener('pointermove', e => { if (held) return; px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; wake(); });
  for (const t of things) {
    t.el.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); held = { t, x: e.clientX, y: e.clientY, far: 0 }; t.el.setPointerCapture(e.pointerId); t.el.classList.add('held'); });
    t.el.addEventListener('pointermove', e => { if (held?.t !== t) return; t.hx = e.clientX - held.x; t.hy = e.clientY - held.y; held.far = Math.max(held.far, Math.hypot(t.hx, t.hy)); wake(); });
    const drop = e => { if (held?.t !== t) return; const click = e.type === 'pointerup' && held.far < 6; held = null; t.hx = t.hy = 0; t.el.classList.remove('held'); wake(); if (click && t.el.dataset.play) document.querySelector(`#grid [data-id="${t.el.dataset.play}"]`).click(); };
    t.el.addEventListener('pointerup', drop); t.el.addEventListener('pointercancel', drop);
  }
} else for (const t of things) if (t.el.dataset.play) t.el.addEventListener('click', () => document.querySelector(`#grid [data-id="${t.el.dataset.play}"]`).click());

// ---------- the small trimming try-out. Sliding right brings the knife down ----------
$('trim').value = 0; $('trim').max = 22; const trim = () => { const cut = +$('trim').value, mm = 22 - cut, d = $('demo'); d.style.setProperty('--mm', mm); $('trim').style.setProperty('--p', cut / 22 * 100 + '%'); $('mm').textContent = mm + ' mm'; $('trim').setAttribute('aria-valuetext', mm + ' mm of fat left');
  d.classList.toggle('good', mm >= 5 && mm <= 7); const say = !cut ? 'Slide the knife down. Can you stop at 6 mm?' : mm > 7 ? 'Keep going. Fat this thick is a lot of chewing.' : mm >= 5 ? 'Nailed it. Enough fat to keep the meat juicy, and thin enough to melt.' : 'Too far! With this little fat, the meat dries out as it cooks. Back up a bit.'; if ($('verdict').textContent !== say) $('verdict').textContent = say; };
$('trim').oninput = trim; trim();

// On a normal website each task is its own page. In a Claude preview, one page has to hold everything, so the task opens on top of this one.
const embedded = !!window.claude || /claude/.test(location.hostname) || /[?&]embed/.test(location.search); let from = 0, late = 0;
function open(id) { const t = TASKS.find(t => t.id === id && t.live); if (!t) return; if ($('game').hidden) from = scrollY; $('game').hidden = false; $('game').innerHTML = `<iframe src="tasks/${t.id}/index.html?in=1" title="${esc(t.name)}" allow="clipboard-write; fullscreen"></iframe>`; clearTimeout(late); late = setTimeout(() => { $('site').hidden = true; }, calm ? 0 : 460); }
function close() { clearTimeout(late); const id = $('game').querySelector('iframe')?.src.match(/tasks\/(\w+)/)?.[1]; $('game').innerHTML = ''; $('game').hidden = true; $('site').hidden = false; draw(); scrollTo({ top: from, behavior: 'instant' }); document.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true }); }
if (embedded) {
  $('grid').addEventListener('click', e => { const a = e.target.closest('a[data-id]'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); open(a.dataset.id); } });
  addEventListener('message', e => { if (e.source !== $('game').querySelector('iframe')?.contentWindow) return; const id = e.data?.learnToDo; if (id === 'home') close(); else if (id) open(id); });
}
