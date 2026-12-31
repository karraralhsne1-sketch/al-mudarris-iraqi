import { STATIONS } from '../config.js';
import { esc } from '../data/store.js';
import { icon } from './icons.js';
import { play } from './sound.js';

const PATHS = { home: '#/', stages: '#/stages', library: '#/library', tests: '#/tests', admissions: '#/admissions', results: '#/results', news: '#/news' };
/* «القوس المشدود»: خط بلاتيني واحد مشدود على عرض الشاشة، يرتفع قوساً مدبباً فوق القسم الحالي كأقواس العمارة العراقية.
   الخط وتر حقيقي: ينزلق القوس عليه بين الأقسام ويهتز بخفة، ويمكن سحبه بالإصبع، ولكل قسم نغمة من سلّم واحد. الروابط تبقى روابط عادية. */
export function createNav(el, isBusy) {
  const LIST = STATIONS.filter((s) => !s.off); // ما أخفاه المالك من «الأقسام والتنقل» لا يظهر في الشريط
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.innerHTML = `<svg class="arch" aria-hidden="true"><defs><linearGradient id="nf" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#34156f"/><stop offset=".5" stop-color="#210b4c"/><stop offset="1" stop-color="#160635"/></linearGradient><radialGradient id="nn" gradientUnits="userSpaceOnUse" cx="0" cy="40" r="64"><stop stop-color="#a27bf5" stop-opacity=".75"/><stop offset=".55" stop-color="#6d3fd4" stop-opacity=".34"/><stop offset="1" stop-color="#6d3fd4" stop-opacity="0"/></radialGradient><radialGradient id="ns" gradientUnits="userSpaceOnUse" cx="0" cy="30" r="260"><stop stop-color="#fff"/><stop offset=".3" stop-color="#cbbcf0"/><stop offset="1" stop-color="#7a5cc0" stop-opacity=".5"/></radialGradient></defs><path fill="url(#nf)"/><path fill="url(#nn)"/><path fill="none" stroke="url(#ns)" stroke-width="1.6"/><path class="key" fill="#fff"/></svg><div class="dock">${LIST.map((s) => `<a href="${PATHS[s.id]}" data-id="${s.id}"><span class="tag">${icon(s.icon)}</span><b>${esc(s.label)}</b></a>`).join('')}</div>`;
  const dock = el.querySelector('.dock'), svg = el.querySelector('.arch'), [fill, niche, stroke, key] = svg.querySelectorAll('path'), [gn, gs] = svg.querySelectorAll('radialGradient'), links = [...dock.querySelectorAll('a')], tags = links.map((a) => a.firstElementChild);
  const N = 72, y = new Float32Array(N), v = new Float32Array(N), BASE = 40; let W = 1, H = 120, R = 36, RISE = 32, xs = [], active = 0, shown = -1, c = 0, cv = 0, goal = 0, drag = null, raf = 0, last = 0, hidden = false;
  const measure = () => { const r = el.getBoundingClientRect(); if (!r.width) return; // مخفي أثناء القراءة
    W = r.width || innerWidth; H = r.height + 26; xs = links.map((a) => { const q = a.getBoundingClientRect(); return q.left - r.left + q.width / 2; }); const gap = Math.abs((xs[1] ?? 60) - (xs[0] ?? 0)); R = Math.max(1, Math.min(48, gap * 0.66)); RISE = Math.min(34, R * 0.95); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${H}px`; goal = xs[active] ?? W / 2; if (still || !c) c = goal; wake(); };
  const arch = (u) => { u = 1 - Math.min(1, Math.abs(u)); return u <= 0 ? 0 : Math.sqrt(u) * (0.68 + 0.32 * u); }; // قوس مدبب: منبع قائم وقمة حادة
  const wave = (x) => { const i = Math.max(0, Math.min(1, x / W)) * (N - 1), k = Math.min(N - 2, i | 0), f = i - k; return y[k] * (1 - f) + y[k + 1] * f; };
  const line = (x) => BASE - RISE * arch((x - c) / R) + wave(x);
  const kick = (x, p) => { const k = Math.round((x / W) * (N - 1)); for (let i = -4; i <= 4; i++) if (k + i > 0 && k + i < N - 1) v[k + i] += p * Math.cos((i / 5) * 1.57); wake(); };
  function draw() {
    const P = []; for (let i = 0; i <= 28; i++) P.push((W * i) / 28); for (let i = -14; i <= 14; i++) P.push(c + R * Math.sign(i) * (1 - (1 - Math.abs(i) / 14) ** 2)); const pts = P.filter((x) => x >= 0 && x <= W).sort((a, b) => a - b), d = pts.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${line(x).toFixed(2)}`).join(''), top = line(c);
    stroke.setAttribute('d', d); fill.setAttribute('d', `${d}L${W} ${H}L0 ${H}Z`); const near0 = pts.filter((x) => Math.abs(x - c) <= R + 0.01); if (near0.length > 1) niche.setAttribute('d', `${near0.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${line(x).toFixed(2)}`).join('')}V${H}H${near0[0].toFixed(1)}Z`);
    gn.setAttribute('cx', c); gs.setAttribute('cx', c); key.setAttribute('d', `M${c.toFixed(1)} ${(top - 7).toFixed(1)}l3.6 4.6-3.6 4.600-3.600-4.600z`);
    const near = nearest(c); xs.forEach((x, i) => { const k = arch((x - c) / R); tags[i].style.transform = `translateY(${(-k * 13 + wave(x) * 0.6).toFixed(1)}px) scale(${(1 + k * 0.16).toFixed(3)})`; links[i].style.setProperty('--k', k.toFixed(2)); links[i].classList.toggle('near', i === near); });
    if (near !== shown) { if (shown >= 0 && drag?.moved) play('note', near); shown = near; }
  }
  function frame(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016); last = now; let en = 0;
    if (!drag?.moved) { cv += ((goal - c) * 90 - cv * 17) * dt; c += cv * dt; } en += Math.abs(cv) + Math.abs(goal - c);
    for (let s = 0; s < 3; s++) { for (let i = 1; i < N - 1; i++) v[i] += ((y[i - 1] + y[i + 1] - 2 * y[i]) * 5200 - y[i] * 300 - v[i] * 7) * (dt / 3); for (let i = 1; i < N - 1; i++) { v[i] = Math.max(-500, Math.min(500, v[i])); y[i] = Math.max(-5, Math.min(5, y[i] + v[i] * (dt / 3))); } } for (let i = 0; i < N; i++) en += Math.abs(v[i]) * 0.2;
    draw(); raf = en > 1.2 || drag ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (hidden) return; if (still) { c = goal; cv = 0; y.fill(0); draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!hidden) { raf = 0; wake(); } });

  const go = (i) => { i = Math.max(0, Math.min(links.length - 1, i)); if (!isBusy() && i !== active) location.hash = links[i].getAttribute('href'); };
  const nearest = (x) => xs.reduce((b, q, i) => (Math.abs(q - x) < Math.abs(xs[b] - x) ? i : b), 0);
  const local = (e) => e.clientX - el.getBoundingClientRect().left;
  el.addEventListener('pointerdown', (e) => { if (!e.isPrimary || isBusy()) return; const x = local(e); if (Math.abs(x - c) > 34) return; drag = { id: e.pointerId, x, moved: false }; });
  addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const x = local(e); if (!drag.moved && Math.abs(x - drag.x) > 8) { drag.moved = true; el.classList.add('dragging'); wake(); } if (drag.moved) { const nx = Math.max(xs.reduce((a, b) => Math.min(a, b)), Math.min(xs.reduce((a, b) => Math.max(a, b)), x)); cv = (nx - c) * 14; kick(c, (nx - c) * 1.1); c = nx; } });
  const end = (e) => { if (!drag) return; const m = drag.moved; drag = null; el.classList.remove('dragging'); if (!m) return; const n = nearest(c); el.addEventListener('click', (q) => q.preventDefault(), { once: true, capture: true }); if (n === active || e.type === 'pointercancel') { kick(c, 120); wake(); } else go(n); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end); el.addEventListener('dragstart', (e) => e.preventDefault());
  if (matchMedia('(hover: hover)').matches) links.forEach((a, i) => a.addEventListener('pointerenter', () => { if (i !== active) kick(xs[i], 70); }));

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
  return { set(id) { const n = Math.max(0, LIST.findIndex((s) => s.id === id)), moved = n !== active; active = n; links.forEach((a, i) => { a.classList.toggle('on', i === active); if (i === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); goal = xs[active] ?? goal; if (moved) { kick(c, 180); play('nav', n); } wake(); } };
}
