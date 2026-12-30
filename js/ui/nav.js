import { STATIONS } from '../config.js';
import { icon } from './icons.js';

const PATHS = { home: '#/', stages: '#/stages', library: '#/library', tests: '#/tests', admissions: '#/admissions', results: '#/results', news: '#/news' };
// شريط السلسلة السفلي: روابط عادية + مقبض يُسحب وينتقل عند الإفلات فقط.
export function createNav(el, isBusy) {
  el.innerHTML = `<div class="dock glass"><div class="track" aria-hidden="true"></div>${STATIONS.map((s) => `<a href="${PATHS[s.id]}" data-id="${s.id}"><span>${icon(s.icon)}</span><b>${s.label}</b></a>`).join('')}<i class="orb" aria-hidden="true"></i></div>`;
  const dock = el.firstElementChild, orb = dock.querySelector('.orb'), links = [...dock.querySelectorAll('a')]; let active = 0, drag = null;
  const center = (a) => a.offsetLeft + a.offsetWidth / 2, place = () => { orb.style.transform = `translateX(${center(links[active]) - orb.offsetWidth / 2}px)`; };
  const go = (i) => { i = Math.max(0, Math.min(links.length - 1, i)); if (!isBusy() && i !== active) location.hash = links[i].getAttribute('href'); };
  const nearest = (x) => { const r = dock.getBoundingClientRect(); let b = 0, d = 1e9; links.forEach((a, i) => { const q = Math.abs(r.left + center(a) - x); if (q < d) { d = q; b = i; } }); return b; };
  dock.addEventListener('pointerdown', (e) => { if (!e.isPrimary || isBusy() || e.target.closest('a') !== links[active]) return; drag = { id: e.pointerId, x: e.clientX, moved: false }; });
  addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; if (Math.abs(e.clientX - drag.x) > 8) { drag.moved = true; dock.classList.add('dragging'); } if (drag.moved) { const r = dock.getBoundingClientRect(); orb.style.transform = `translateX(${Math.max(6, Math.min(r.width - orb.offsetWidth - 6, e.clientX - r.left - orb.offsetWidth / 2))}px)`; const n = nearest(e.clientX); links.forEach((a, i) => a.classList.toggle('near', i === n)); } });
  const end = (e) => { if (!drag) return; const m = drag.moved; drag = null; dock.classList.remove('dragging'); links.forEach((a) => a.classList.remove('near')); if (m) { const n = nearest(e.clientX); if (n === active || e.type === 'pointercancel') place(); else go(n); dock.addEventListener('click', (c) => c.preventDefault(), { once: true, capture: true }); setTimeout(place, 60); } };
  addEventListener('pointerup', end); addEventListener('pointercancel', end); dock.addEventListener('dragstart', (e) => e.preventDefault());

  // لمس: سحب أفقي على المشهد. لوحة مفاتيح: الأسهم. الاتجاه عربي (اليسار = التالي).
  let sw = null;
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !e.target.closest('.dock,button,input,select,textarea,.scroll-x')) sw = { x: e.clientX, y: e.clientY, t: Date.now() }; }, { passive: true });
  addEventListener('pointerup', (e) => { if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Date.now() - sw.t < 700 && Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.6) go(active + (dx > 0 ? 1 : -1)); sw = null; }, { passive: true });
  addEventListener('pointercancel', () => { sw = null; });
  addEventListener('keydown', (e) => { if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input,select,textarea,[role=group]')) return; if (e.key === 'ArrowLeft') go(active + 1); if (e.key === 'ArrowRight') go(active - 1); });
  // عجلة الماوس تتابع الرحلة عندما لا يوجد ما يُمرَّر في الصفحة
  let acc = 0, wt = 0;
  addEventListener('wheel', (e) => {
    if (isBusy() || e.ctrlKey || document.documentElement.scrollHeight > innerHeight + 4) { acc = 0; return; }
    const now = Date.now(); if (now - wt > 350) acc = 0; wt = now; acc += e.deltaY; if (Math.abs(acc) > 220) { go(active + Math.sign(acc)); acc = 0; }
  }, { passive: true });
  addEventListener('resize', place); if (window.ResizeObserver) new ResizeObserver(place).observe(dock); document.fonts?.ready.then(place);
  return { set(id) { active = Math.max(0, STATIONS.findIndex((s) => s.id === id)); links.forEach((a, i) => { a.classList.toggle('on', i === active); if (i === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); place(); } };
}
