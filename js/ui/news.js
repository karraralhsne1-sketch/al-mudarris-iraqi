import { esc, local, safeUrl } from '../data/store.js';
import { icon } from './icons.js';
import { empty, head, loading } from './parts.js';

const CHANNEL = 'https://t.me/s/Educationiq';
const when = (v) => { const d = new Date(v); return v && !Number.isNaN(+d) ? new Intl.DateTimeFormat('ar-IQ', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Baghdad' }).format(d) : 'تاريخ غير متاح'; };
export function cleanNews(data) { // فحص البنية ومنع التكرار قبل العرض
  const seen = new Set(); if (!data || !Array.isArray(data.items)) throw new Error('news.json غير صالح');
  return data.items.filter((i) => { const id = String(i?.id ?? ''), mark = String(i?.text || '').replace(/[\s\p{P}\p{S}]+/gu, '').slice(0, 200); if (!id || !mark || !/^https:\/\/t\.me\//.test(i.url || '') || seen.has(id) || seen.has(mark)) return false; seen.add(id); seen.add(mark); return true; }).sort((a, b) => new Date(b.published_at || 0) - new Date(a.published_at || 0));
}
async function fetchNews() {
  const c = new AbortController(), k = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(`./news.json?v=${Math.floor(Date.now() / 60000)}`, { signal: c.signal }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const d = await r.json(); return { items: cleanNews(d), fetched: d.fetched_at }; } finally { clearTimeout(k); }
}
const card = (i, big) => `<a class="glass news ${big ? 'big' : ''}" href="${safeUrl(i.url)}" target="_blank" rel="noopener">${i.image ? `<img src="${safeUrl(i.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><time datetime="${esc(i.published_at)}">${when(i.published_at)}</time><h2>${esc(i.title)}</h2><p>${esc(i.excerpt || i.text)}</p><small>${icon('seal')} وزارة التربية · القناة الرسمية</small></div></a>`;

export async function newsScreen() {
  return {
    title: 'أخبار وزارة التربية',
    html: `<section class="col wide">${head('أخبار وزارة التربية', 'منشورات القناة الرسمية للوزارة، مع تاريخ النشر ورابط المنشور الأصلي.')}
      <div class="row between"><span class="status" role="status"></span><span class="row"><button class="btn small" data-refresh>${icon('refresh')}<span>تحديث</span></button><a class="btn small" href="${CHANNEL}" target="_blank" rel="noopener">${icon('external')}<span>القناة</span></a></span></div>
      <div class="news-list">${loading('جارٍ تحميل الأخبار')}</div></section>`,
    async mount(el) {
      const list = el.querySelector('.news-list'), status = el.querySelector('.status'), btn = el.querySelector('[data-refresh]');
      const draw = (d, note) => { list.innerHTML = d.items.length ? d.items.map((i, n) => card(i, n === 0)).join('') : empty('news', 'لا توجد منشورات بعد', 'تظهر الأخبار بعد أول مزامنة من GitHub Actions.'); list.querySelectorAll('img').forEach((m) => { m.onerror = () => m.remove(); }); status.textContent = note || `آخر مزامنة: ${when(d.fetched)}`; };
      const load = async () => {
        btn.disabled = true;
        try { const d = await fetchNews(); local.set('news', d); if (list.isConnected) draw(d); } catch (e) {
          console.warn('news', e); const old = local.get('news'); if (!list.isConnected) return;
          if (old?.items?.length) draw(old, `لا يوجد اتصال. تُعرض نسخة محفوظة من ${when(old.fetched)}`); else { list.innerHTML = empty('info', 'تعذر تحميل الأخبار', 'تحقق من الاتصال ثم اضغط «تحديث»، أو افتح القناة الرسمية.'); status.textContent = 'غير متصل'; }
        } finally { btn.disabled = false; }
      };
      btn.onclick = load; const back = () => (list.isConnected ? load() : removeEventListener('online', back)); addEventListener('online', back); await load();
    },
  };
}
