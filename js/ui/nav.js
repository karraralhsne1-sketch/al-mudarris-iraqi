import { STATIONS } from '../config.js';
import { icon } from './icons.js';
import { play } from './sound.js';

const PATHS = { home: '#/', stages: '#/stages', library: '#/library', tests: '#/tests', admissions: '#/admissions', results: '#/results', news: '#/news' };
const STAR = '<svg class="star" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="ns" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#dcc3ff"/></linearGradient></defs><g fill="url(#ns)"><rect x="12" y="12" width="40" height="40" rx="8"/><rect x="12" y="12" width="40" height="40" rx="8" transform="rotate(45 32 32)"/></g></svg>';
/* «حبل شد حيلك»: الأقسام بطاقات معلّقة على حبل مشدود، ونجمة ثمانية تشدّه نحو القسم الحالي.
   الحبل محاكاة وتر حقيقية: يهتز عند الانتقال، ويمكن سحب النجمة عليه، ولكل قسم نغمة من سلّم واحد. الروابط تبقى روابط عادية. */
export function createNav(el, isBusy) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.innerHTML = `<svg class="rope" aria-hidden="true"><path/><path/><path/></svg><div class="dock">${STATIONS.map((s) => `<a href="${PATHS[s.id]}" data-id="${s.id}"><span class="tag">${icon(s.icon)}</span><b>${s.label}</b></a>`).join('')}</div><i class="handle" aria-hidden="true">${STAR}<em></em></i>`;
  const dock = el.querySelector('.dock'), rope = el.querySelector('.rope'), paths = [...rope.children], hd = el.querySelector('.handle'), face = hd.querySelector('em'), links = [...dock.querySelectorAll('a')], tags = links.map((a) => a.firstElementChild);
  const N = 72, y = new Float32Array(N), v = new Float32Array(N), BASE = 15, DIP = 17; let W = 1, xs = [], active = 0, shown = -1, c = 0, cv = 0, goal = 0, drag = null, raf = 0, last = 0, hidden = false;
  const measure = () => { const r = el.getBoundingClientRect(); W = r.width || innerWidth; xs = links.map((a) => { const q = a.getBoundingClientRect(); return q.left - r.left + q.width / 2; }); rope.setAttribute('viewBox', `0 0 ${W} 70`); goal = xs[active] ?? W / 2; if (still || !c) c = goal; wake(); };
  const line = (x) => { const e = Math.max(0, 1 - Math.abs(x - c) / (x < c ? Math.max(60, c) : Math.max(60, W - c))), i = (x / W) * (N - 1), k = Math.min(N - 2, Math.max(0, i | 0)), f = i - k; return BASE + Math.sin((x / W) * Math.PI) * 3 + DIP * Math.pow(e, 6) + y[k] * (1 - f) + y[k + 1] * f; };
  const kick = (x, p) => { const k = Math.round((x / W) * (N - 1)); for (let i = -4; i <= 4; i++) if (k + i > 0 && k + i < N - 1) v[k + i] += p * Math.cos((i / 5) * 1.57); wake(); };
  function draw() {
    let d = ''; const step = W / 60; for (let i = 0; i <= 60; i++) d += `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${line(i * step).toFixed(2)}`; paths.forEach((p) => p.setAttribute('d', d));
    hd.style.transform = `translate(${(c - 29).toFixed(1)}px,${(line(c) - 26).toFixed(1)}px) rotate(${Math.max(-26, Math.min(26, cv * 0.028)).toFixed(1)}deg)`;
    let near = 0, nd = 1e9; xs.forEach((x, i) => { const q = Math.abs(x - c); if (q < nd) { nd = q; near = i; } const s = (line(x + 7) - line(x - 7)) / 14, o = Math.min(1, Math.max(0, (q - 16) / 26)); tags[i].style.cssText = `transform:translateY(${(line(x) - BASE).toFixed(1)}px) rotate(${(s * 34).toFixed(1)}deg) scale(${(0.6 + 0.4 * o).toFixed(2)});opacity:${o.toFixed(2)}`; links[i].classList.toggle('near', i === near); });
    if (near !== shown) { if (shown >= 0 && drag?.moved) play('note', near); shown = near; face.innerHTML = icon(STATIONS[near].icon); }
  }
  function frame(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016); last = now; let en = 0;
    if (!drag?.moved) { cv += ((goal - c) * 95 - cv * 13) * dt; c += cv * dt; } en += Math.abs(cv) + Math.abs(goal - c);
    for (let s = 0; s < 3; s++) { for (let i = 1; i < N - 1; i++) v[i] += ((y[i - 1] + y[i + 1] - 2 * y[i]) * 5200 - y[i] * 260 - v[i] * 5.5) * (dt / 3); for (let i = 1; i < N - 1; i++) { v[i] = Math.max(-900, Math.min(900, v[i])); y[i] = Math.max(-13, Math.min(13, y[i] + v[i] * (dt / 3))); } } for (let i = 0; i < N; i++) en += Math.abs(v[i]) * 0.2;
    draw(); raf = en > 1.2 || drag ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (hidden) return; if (still) { c = goal; cv = 0; y.fill(0); draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!hidden) { raf = 0; wake(); } });

  const go = (i) => { i = Math.max(0, Math.min(links.length - 1, i)); if (!isBusy() && i !== active) location.hash = links[i].getAttribute('href'); };
  const nearest = (x) => xs.reduce((b, q, i) => (Math.abs(q - x) < Math.abs(xs[b] - x) ? i : b), 0);
  const local = (e) => e.clientX - el.getBoundingClientRect().left;
  el.addEventListener('pointerdown', (e) => { if (!e.isPrimary || isBusy()) return; const x = local(e); if (Math.abs(x - c) > 34) return; drag = { id: e.pointerId, x, moved: false }; });
  addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const x = local(e); if (!drag.moved && Math.abs(x - drag.x) > 8) { drag.moved = true; el.classList.add('dragging'); wake(); } if (drag.moved) { const nx = Math.max(xs.reduce((a, b) => Math.min(a, b)), Math.min(xs.reduce((a, b) => Math.max(a, b)), x)); cv = (nx - c) * 14; kick(c, (nx - c) * 2.2); c = nx; } });
  const end = (e) => { if (!drag) return; const m = drag.moved; drag = null; el.classList.remove('dragging'); if (!m) return; const n = nearest(c); el.addEventListener('click', (q) => q.preventDefault(), { once: true, capture: true }); if (n === active || e.type === 'pointercancel') { kick(c, 260); wake(); } else go(n); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end); el.addEventListener('dragstart', (e) => e.preventDefault());
  if (matchMedia('(hover: hover)').matches) links.forEach((a, i) => a.addEventListener('pointerenter', () => { if (i !== active) kick(xs[i], 190); }));

  // لمس: سحب أفقي على المشهد (إلا داخل عالم المادة حيث يدوّر المجسم). لوحة مفاتيح: الأسهم. الاتجاه عربي: اليسار = التالي.
  let sw = null;
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && document.documentElement.dataset.view !== 'subject' && !e.target.closest('#nav,button,input,select,textarea,.scroll-x,.sheet,.pdf')) sw = { x: e.clientX, y: e.clientY, t: Date.now() }; }, { passive: true });
  addEventListener('pointerup', (e) => { if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Date.now() - sw.t < 700 && Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.6) go(active + (dx > 0 ? 1 : -1)); sw = null; }, { passive: true });
  addEventListener('pointercancel', () => { sw = null; });
  addEventListener('keydown', (e) => { if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.('input,select,textarea,[role=group],dialog,.pdf')) return; if (e.key === 'ArrowLeft') go(active + 1); if (e.key === 'ArrowRight') go(active - 1); });
  let acc = 0, wt = 0;
  addEventListener('wheel', (e) => {
    if (isBusy() || e.ctrlKey || document.querySelector('dialog[open]') || document.documentElement.scrollHeight > innerHeight + 4) { acc = 0; return; }
    const now = Date.now(); if (now - wt > 350) acc = 0; wt = now; acc += e.deltaY; if (Math.abs(acc) > 220) { go(active + Math.sign(acc)); acc = 0; }
  }, { passive: true });
  addEventListener('resize', measure); if (window.ResizeObserver) new ResizeObserver(measure).observe(dock); document.fonts?.ready.then(measure); measure();
  return { set(id) { const n = Math.max(0, STATIONS.findIndex((s) => s.id === id)), moved = n !== active; active = n; links.forEach((a, i) => { a.classList.toggle('on', i === active); if (i === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); goal = xs[active] ?? goal; if (moved) { kick(c, 420); play('nav', n); } wake(); } };
}
