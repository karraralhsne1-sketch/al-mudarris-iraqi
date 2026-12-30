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
