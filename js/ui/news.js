import { MINISTRY } from '../config.js';
import { esc, getSettings, loadContent, local, safeUrl, tgBlocked } from '../data/store.js';
import { icon } from './icons.js';
import { empty, headFor, loading, segmented } from './parts.js';

const DAY = 864e5, official = (i) => i.kind !== 'press';
export const when = (v, time = true) => { const d = new Date(v); return v && !Number.isNaN(+d) ? new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { dateStyle: 'long', ...(time ? { timeStyle: 'short' } : {}), timeZone: 'Asia/Baghdad' }).format(d) : 'تاريخ غير متاح'; };
export function cleanNews(data) { // فحص البنية ومنع التكرار قبل العرض
  const seen = new Set(); if (!data || !Array.isArray(data.items)) throw new Error('news.json غير صالح');
  return data.items.filter((i) => { const id = String(i?.id ?? ''), mark = String(i?.text || '').replace(/[\s\p{P}\p{S}]+/gu, '').slice(0, 200); if (!id || !mark || !(official(i) ? /^https:\/\/t\.me\// : /^https:\/\//).test(i.url || '') || seen.has(id) || seen.has(mark)) return false; seen.add(id); seen.add(mark); return true; }).sort((a, b) => new Date(b.published_at || 0) - new Date(a.published_at || 0));
}
// الحداثة تُقاس بتاريخ آخر منشور فعلي من الوزارة، لا بوقت تحديث الملف ولا بأخبار الوكالات. وتوقف المزامنة حالة منفصلة.
export function freshness(items, status, days = 7, now = Date.now()) {
  const last = Math.max(0, ...items.filter(official).map((i) => +new Date(i.published_at || 0) || 0)), age = last ? Math.floor((now - last) / DAY) : null, checked = status?.checked_at ? +new Date(status.checked_at) : 0;
  const sync = !checked ? 'unknown' : now - checked > 6 * 36e5 ? 'stopped' : status.ok === false ? 'failed' : 'ok';
  return { last, age, checked, sync, press: Math.max(0, ...items.filter((i) => !official(i)).map((i) => +new Date(i.published_at || 0) || 0)), sources: Array.isArray(status?.sources) ? status.sources : [], stale: age === null || age >= days, error: status?.error || '' };
}
export async function fetchNews() {
  const c = new AbortController(), k = setTimeout(() => c.abort(), 12000), v = Math.floor(Date.now() / 60000);
  try { const [r, st, set] = await Promise.all([fetch(`./news.json?v=${v}`, { signal: c.signal }), loadContent('news-status.json'), getSettings()]); if (!r.ok) throw new Error(`HTTP ${r.status}`); const off = set.newsOff || [], items = cleanNews(await r.json()).filter((i) => official(i) || !off.includes(String(i.id).split('-')[0])); return { items, status: st, days: +set.newsDays || 7, hide: set.newsHide || [], pin: set.newsPin || [] }; } finally { clearTimeout(k); }
}
const card = (i, big, pin) => `<a class="glass news ${big ? 'big' : ''}" href="${safeUrl(i.url)}" target="_blank" rel="noopener">${i.image ? `<img src="${safeUrl(i.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><time datetime="${esc(i.published_at)}">${pin ? 'مثبّت · ' : ''}${when(i.published_at)}</time><h2>${esc(i.title)}</h2>${i.excerpt || official(i) ? `<p>${esc(i.excerpt || i.text)}</p>` : ''}<small class="src">${official(i) ? `${icon('seal')} وزارة التربية · القناة الرسمية` : `${icon('news')} ${esc(i.source)}`}</small></div></a>`;
export const ageText = (n) => (n === null ? 'غير معروف' : n < 1 ? 'اليوم' : n === 1 ? 'أمس' : n === 2 ? 'قبل يومين' : n <= 10 ? `قبل ${n} أيام` : `قبل ${n} يوماً`);
const links = (tgFirst) => { const a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`, w = a(MINISTRY.wa, 'قناة الوزارة على واتساب'), t = a(MINISTRY.tg, 'القناة على تيليجرام'); return `<div class="row">${tgFirst ? t + w : w}${a(MINISTRY.fb, 'فيسبوك')}</div>`; };
const banner = (f) => {
  if (f.stale && f.sync === 'ok' && tgBlocked()) return `<aside class="glass announce" role="status">${icon('info')}<div><b>منشورات الوزارة اليومية على واتساب</b><p>تيليجرام محجوب في العراق، وتوقفت قناة الوزارة فيه${f.last ? ` منذ ${when(f.last, false)}` : ''}. تجد هنا أخبار التعليم من وكالات الأنباء، ومنشورات الوزارة نفسها في قناتها الرسمية على واتساب.</p>${links()}</div></aside>`;
  if (f.stale) return `<aside class="glass announce alert" role="status">${icon('alert')}<div><b>لا منشورات جديدة من الوزارة هنا ${f.age === null ? '' : `منذ ${when(f.last, false)}`}</b><p>${f.sync === 'ok' ? 'نفحص القناة الرسمية تلقائياً، وهي لم تنشر نصاً جديداً بعد هذا التاريخ. قد تكون الأخبار أحدث في صفحات الوزارة الأخرى.' : f.sync === 'unknown' ? 'قد تكون القناة متوقفة أو تأخر الجلب. افتح القناة للتأكد.' : 'توقف الجلب التلقائي، فقد تكون هناك أخبار أحدث في القناة.'}</p>${links(!tgBlocked())}</div></aside>`;
  if (f.sync === 'failed' || f.sync === 'stopped') return `<aside class="glass announce">${icon('info')}<div><b>الجلب التلقائي متأخر</b><p>الأخبار أدناه صحيحة، لكن قد يوجد أحدث منها في القناة.</p>${links(!tgBlocked())}</div></aside>`; return '';
};

export async function newsScreen() {
  return {
    title: 'أخبار التربية والتعليم',
    html: `<section class="col wide">${headFor('news')}
      <div class="glass news-bar row between"><span class="status" role="status"></span><span class="row"><button class="btn small" data-refresh>${icon('refresh')}<span>تحديث</span></button><a class="btn small" href="${tgBlocked() ? MINISTRY.wa : MINISTRY.tg}" target="_blank" rel="noopener">${icon('external')}<span>قناة الوزارة</span></a></span></div><div data-alert></div><div data-kinds></div>
      <div class="news-list">${loading('جارٍ تحميل الأخبار')}</div></section>`,
    async mount(el) {
      const list = el.querySelector('.news-list'), status = el.querySelector('.status'), btn = el.querySelector('[data-refresh]'), alert = el.querySelector('[data-alert]'), kinds = el.querySelector('[data-kinds]'); let kind = 'all', cur = null;
      const draw = (d, note) => { cur = [d, note];
        const hide = new Set(d.hide || []), pin = new Set(d.pin || []), all = d.items.filter((i) => !hide.has(String(i.id))), n = all.filter(official).length; if (!n || n === all.length) kind = 'all'; const l = all.filter((i) => kind === 'all' || official(i) === (kind === 'official')).sort((a, b) => pin.has(String(b.id)) - pin.has(String(a.id))), f = freshness(d.items, d.status, d.days);
        alert.innerHTML = d.items.length ? banner(f) : ''; { const t = Math.max(f.last, f.press); status.textContent = note || `آخر خبر ${ageText(t ? Math.floor((Date.now() - t) / DAY) : null)}${f.checked ? ` · آخر فحص ${when(f.checked)}` : ''}`; }
        kinds.innerHTML = n && n < all.length ? segmented('مصدر الأخبار', [['all', `الكل ${all.length}`], ['official', `الوزارة ${n}`], ['press', `وكالات الأنباء ${all.length - n}`]], kind) : ''; kinds.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { kind = b.dataset.seg; draw(...cur); kinds.querySelector('[aria-pressed=true]')?.focus(); }; });
        list.innerHTML = l.length ? l.map((i, n) => card(i, n === 0, pin.has(String(i.id)))).join('') : empty('news', 'لا توجد منشورات بعد', 'تظهر الأخبار بعد أول فحص للمصادر.'); list.querySelectorAll('img').forEach((m) => { m.onerror = () => m.remove(); });
      };
      const load = async () => {
        btn.disabled = true;
        try { const d = await fetchNews(); local.set('news', { ...d, savedAt: Date.now() }); if (list.isConnected) draw(d); } catch (e) {
          console.warn('news', e); const old = local.get('news'); if (!list.isConnected) return;
          if (old?.items?.length) draw(old, `لا يوجد اتصال. نسخة محفوظة على جهازك${old.savedAt ? ` من ${when(old.savedAt)}` : ''}`); else { list.innerHTML = empty('info', 'تعذر تحميل الأخبار', 'تحقق من الاتصال ثم اضغط «تحديث»، أو افتح القناة الرسمية.'); status.textContent = 'غير متصل'; }
        } finally { btn.disabled = false; }
      };
      btn.onclick = load; const back = () => (list.isConnected ? load() : removeEventListener('online', back)); addEventListener('online', back); await load();
    },
  };
}
