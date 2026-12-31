import { STATIONS } from '../config.js';
import { esc, getSettings, safeUrl } from '../data/store.js';
import { icon } from './icons.js';
import { empty } from './parts.js';

// إعلانات المالك من لوحة الإدارة. تختفي تلقائياً بعد تاريخ انتهائها.
export const live = (n, now = Date.now()) => !!n?.text && !n.off && (!n.until || new Date(`${n.until}T23:59:59+03:00`) >= now) && (!n.from || new Date(`${n.from}T00:00:00+03:00`) <= now);
export async function noticesFor(place) {
  const s = await getSettings(), l = (s.notices || []).filter((n) => live(n) && (n.place || 'home') === place);
  return l.map((n) => `<aside class="glass announce ${n.tone === 'alert' ? 'alert' : ''}">${icon(n.tone === 'alert' ? 'alert' : 'megaphone')}<div>${n.title ? `<b>${esc(n.title)}</b>` : ''}<p>${esc(n.text)}</p>${n.url ? `<a href="${/^#\//.test(n.url) ? esc(n.url) : safeUrl(n.url)}" ${/^#\//.test(n.url) ? '' : 'target="_blank" rel="noopener"'}>${esc(n.label || 'التفاصيل')}</a>` : ''}</div></aside>`).join('');
}
export async function closedScreen(nav, msg) {
  const s = STATIONS.find((x) => x.id === nav);
  return { title: s.label, html: `<section class="col"><header class="head"><h1 tabindex="-1">${esc(s.label)}</h1></header>${empty(s.icon, 'هذا القسم متوقف مؤقتاً', esc(typeof msg === 'string' && msg.trim() ? msg : 'نحدّث محتواه الآن. عد إليه لاحقاً.'), '<a class="btn primary" href="#/"><span>الرئيسية</span></a>')}</section>` };
}

// صفحات يكتبها المالك من اللوحة: سطر فارغ يفصل الفقرات، وسطر يبدأ بـ # عنوان، وسطر يبدأ بـ - نقطة في قائمة.
export function rich(t) {
  let o = '', li = false; const end = () => { if (li) { o += '</ul>'; li = false; } };
  const link = (x) => esc(x).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener" dir="ltr">${u.replace(/^https?:\/\//, '').slice(0, 48)}</a>`);
  for (const r of String(t || '').split('\n')) { const x = r.trim(); if (/^-\s+/.test(x)) { if (!li) { o += '<ul>'; li = true; } o += `<li>${link(x.replace(/^-\s+/, ''))}</li>`; continue; } end(); if (!x) continue; o += /^#+\s+/.test(x) ? `<h2>${link(x.replace(/^#+\s+/, ''))}</h2>` : `<p>${link(x)}</p>`; } end(); return o;
}
export async function pageScreen({ id }) {
  const p = ((await getSettings()).pages || []).find((x) => x.id === id && !x.off);
  if (!p) return { title: 'صفحة غير متاحة', html: `<section class="col"><header class="head"><h1 tabindex="-1">هذه الصفحة غير متاحة</h1></header>${empty('info', 'ربما أزيلت أو تغيّر رابطها', 'عد إلى الرئيسية وابحث عمّا تريد.', '<a class="btn primary" href="#/"><span>الرئيسية</span></a>')}</section>` };
  return { title: p.title, html: `<section class="col"><header class="head"><h1 tabindex="-1">${esc(p.title)}</h1></header><article class="glass panel prose">${rich(p.body)}</article>${p.url ? `<a class="btn primary" href="${/^#\//.test(p.url) ? esc(p.url) : safeUrl(p.url)}" ${/^#\//.test(p.url) ? '' : 'target="_blank" rel="noopener"'}><span>${esc(p.label || 'فتح الرابط')}</span>${icon('arrow')}</a>` : ''}</section>` };
}
