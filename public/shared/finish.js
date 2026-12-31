// Everything after the score that every task shares: shops, share card buttons, friend challenge, next tasks.
import { TASKS } from '../tasks.js';
import { BRAND } from '../brand.js';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const framed = window.parent !== window && new URLSearchParams(location.search).has('in'); // opened inside the homepage
let up = null; if (framed) try { up = window.parent.claude || null; } catch {}
const claude = window.claude || up, hosted = !claude && !framed && !/claude|localhost|127\.0\.0\.1/.test(location.hostname);
const go = id => window.parent.postMessage({ learnToDo: id }, '*');
for (const a of document.querySelectorAll('.all,.homeBtn')) a.addEventListener('click', e => { if (framed) { e.preventDefault(); go('home'); } });

export function finish({ id, shops, note, caption }) {
  const saver = claude?.use?.('downloads').catch(() => null), link = () => hosted ? location.origin + location.pathname.replace(/index\.html$/, '') + '?beat=' + total : '', text = () => (caption() + ' ' + link()).trim(), say = t => { $('shareNote').textContent = t; };
  let total = 0, blob = null;
  const beat = parseInt(new URLSearchParams(location.search).get('beat')); if (beat > 0 && beat <= 100) { $('beat').textContent = `A friend scored ${beat}. Beat that.`; $('beat').hidden = false; }
  $('shareBtn').onclick = async () => {
    if (!blob) return; const name = `${id}-${total}.jpg`, file = new File([blob], name, { type: 'image/jpeg' });
    if (!claude && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file], text: text() }); return say('Shared. Now wait for the replies.'); } catch (e) { if (e.name === 'AbortError') return; }
    if (claude) { try { const d = await Promise.race([saver, new Promise(r => setTimeout(r, 3000, null))]); if (d) { await d.save({ filename: name, data: blob }); return say('Card saved. Post it anywhere.'); } } catch { return say('Not saved. You can press and hold the card to save it instead.'); } return say('Press and hold the card, or right-click it, to save it.'); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Card saved. Post it anywhere.');
  };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(text()); say('Caption copied.'); } catch { say(text()); } };
  const cards = shops.map(s => { const u = new URL(s.url); u.searchParams.set('utm_source', BRAND.toLowerCase().replace(/\W+/g, '-')); u.searchParams.set('utm_campaign', id); return `<div class="shop">${s.image ? `<img src="${esc(s.image)}" alt="${esc(s.alt || s.name)}" loading="lazy">` : ''}<b>${esc(s.name)}${s.paid ? '<em>Sponsored</em>' : ''}</b><strong>${esc(s.price)}</strong><p>${esc(s.offer)}</p><a href="${esc(u.href)}" target="_blank" rel="noopener${s.paid ? ' sponsored' : ''}">${esc(s.cta)}</a></div>`; }).join('');
  return {
    hosted,
    score(n) {
      total = n;
      $('shopList').innerHTML = cards; offer(cards, note);
      $('shopNote').textContent = note; const more = TASKS.filter(t => t.live && t.id !== id).slice(0, 3);
      $('moreList').innerHTML = more.map(t => `<a href="../${t.id}/index.html" data-id="${t.id}"><img src="../../art/${t.id}.jpg" alt=""><div><b>${esc(t.name)}</b><span>About ${t.minutes} minutes</span></div></a>`).join('');
      if (framed) for (const a of $('moreList').children) a.onclick = e => { e.preventDefault(); go(a.dataset.id); };
    },
    async card(canvas, n) {
      total = n; $('card').src = canvas.toDataURL('image/jpeg', .9); blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', .92));
      const t = encodeURIComponent(caption()), u = encodeURIComponent(link()); $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(text()); $('tg').href = `https://t.me/share/url?url=${u}&text=${t}`; $('xx').href = `https://x.com/intent/post?text=${t}` + (u ? '&url=' + u : ''); $('fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + u; $('fb').hidden = $('tg').hidden = !u;
    },
  };
}

// ---------- the light box with the three shops. It opens once per finished game, WAIT after the result shows ----------
const WAIT = 5000, body = document.body; let box = null, timer = 0, due = false;
const wait = () => { clearTimeout(timer); if (due) timer = setTimeout(open, WAIT); };
function open() {
  if (!due || body.dataset.screen !== 'verdict') return; if (document.hidden) return; // away in another tab: it starts again on return
  due = false; box.inert = true; box.showModal(); box.scrollTop = 0; setTimeout(() => { box.inert = false; box.querySelector('h2').focus({ preventScroll: true }); }, 450); // a tap meant for the page behind can't land on a shop
}
function offer(cards, note) {
  if (!box) {
    box = document.createElement('dialog'); box.className = 'offer'; box.setAttribute('aria-labelledby', 'offerTitle'); body.append(box);
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.shut')) box.close(); });
    new MutationObserver(() => { if (body.dataset.screen !== 'verdict') { due = false; clearTimeout(timer); box.close(); } }).observe(body, { attributes: true, attributeFilter: ['data-screen'] });
    document.addEventListener('visibilitychange', wait);
    for (const k of ['pointerdown', 'keydown']) document.addEventListener(k, e => { if (e.target.closest?.('.share')) wait(); else if (e.target.closest?.('#shopList a')) due = false; }); // busy sharing: hold it back. Already at a shop: no need
  }
  box.innerHTML = `<div class="in"><header><h2 id="offerTitle" tabindex="-1">Rather leave it to someone else?</h2><button class="shut" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><div class="three">${cards}</div><p class="small">${esc(note)}</p></div>`;
  due = true; wait();
}

// The picture people share. title: two lines. lines: up to three facts. Sizes are for 1080 by 1350.
export async function drawCard({ title, after, before, rank, lines, total, foot }) {
  const F = '"Funnel Display", system-ui, sans-serif', T = '"Funnel Sans", system-ui, sans-serif', INK = '#14211d', PINE = '#0f3b31', HOT = '#ff6a45';
  await document.fonts.ready; await Promise.allSettled([document.fonts.load('600 40px "Funnel Display"'), document.fonts.load('600 30px "Funnel Sans"')]);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillRect(0, 0, 1080, 1350);
  const put = (t, x, y, font, col = INK, sp = 0) => { g.font = font; g.fillStyle = col; g.letterSpacing = sp + 'px'; g.fillText(t, x, y); g.letterSpacing = '0px'; };
  title.forEach((t, i) => put(t, 64, 144 + i * 92, `600 96px ${F}`, INK, -3));
  const photo = (im, x, y, w, h) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 28); g.clip(); const s = Math.max(w / im.width, h / im.height); g.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s); g.restore(); };
  photo(after, 64, 290, 952, 640); photo(before, 64, 962, 372, 248);
  const tag = (t, x, y) => { g.font = `600 28px ${T}`; const w = g.measureText(t).width + 40; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, w, 50, 25); g.fill(); g.fillStyle = INK; g.fillText(t, x + 20, y + 35); }; tag('After', 88, 856); tag('Before', 84, 1140);
  let fs = 54; do g.font = `600 ${fs--}px ${F}`; while (g.measureText(rank).width > 540); put(rank, 476, 1020, g.font, INK, -1);
  lines.forEach((t, i) => put(t, 476, 1082 + i * 50, `400 35px ${T}`, '#50605a'));
  g.fillStyle = PINE; g.fillRect(0, 1250, 1080, 100); put(BRAND, 64, 1313, `600 40px ${F}`, '#fff', -1); g.textAlign = 'right'; put(foot, 1016, 1312, `500 32px ${T}`, '#fff');
  g.textAlign = 'center'; g.beginPath(); g.arc(858, 252, 158, 0, 7); g.fillStyle = HOT; g.fill(); put(String(total), 856, 282, `600 140px ${F}`, INK, -5); put('out of 100', 858, 332, `600 32px ${T}`);
  return c;
}
// The step text slides in when the step changes.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) new MutationObserver(() => $('title').parentElement.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' })).observe($('title'), { childList: true });
