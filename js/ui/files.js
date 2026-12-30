import { esc, fileUrl, getLibrary } from '../data/store.js';
import { isFav, marksOf, toggleFav } from '../data/student.js';
import { icon } from './icons.js';
import { toast } from './parts.js';
import { play } from './sound.js';

const ext = (u) => (String(u).split(/[?#]/)[0].match(/\.(\w{2,4})$/) || [])[1]?.toLowerCase() || '';
export const driveId = (u) => (/^https:\/\/(?:drive|docs)\.google\.com\//.test(u || '') ? (u.match(/\/d\/([\w-]{10,})/) || u.match(/[?&]id=([\w-]{10,})/) || [])[1] : null);
// كيف يُفتح الملف: قارئ PDF داخلي، معاينة Drive، صورة، أو رابط خارجي
export function kindOf(i) { const own = /^(content|assets)\/files\//.test(i.url || ''), x = ext(i.url); if (own && x === 'pdf') return 'pdf'; if (own && ['jpg', 'jpeg', 'png', 'webp'].includes(x)) return 'image'; if (driveId(i.url)) return 'drive'; return 'link'; }
export function fileTile(i, c) {
  const inside = kindOf(i) !== 'link', fav = isFav(i.id), m = marksOf(i.id), sub = [c.subjects[i.subject]?.name, i.unit, i.year, i.source, m.pages ? `وصلت إلى ${m.page} من ${m.pages}` : ''].filter(Boolean).map(esc).join(' · ');
  return `<div class="glass tile file"><a href="${inside ? `#/read/${esc(i.id)}` : fileUrl(i.url)}" ${inside ? '' : 'target="_blank" rel="noopener"'}><span class="badge">${icon(i.pin ? 'pin' : 'file')}</span><span class="tile-text"><b>${esc(i.title)}</b><small>${sub}</small></span></a><button type="button" class="btn icon fav" data-fav="${esc(i.id)}" aria-pressed="${fav}" aria-label="المفضلة: ${esc(i.title)}">${icon(fav ? 'hearted' : 'heart')}</button></div>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-fav]'); if (!b) return; const i = (await getLibrary()).items.find((x) => x.id === b.dataset.fav); if (!i) return;
  const on = toggleFav(i); document.querySelectorAll(`[data-fav="${CSS.escape(i.id)}"]`).forEach((x) => { x.setAttribute('aria-pressed', on); x.innerHTML = icon(on ? 'hearted' : 'heart'); }); play(on ? 'right' : 'tap'); toast(on ? 'أُضيف إلى مفضلتك' : 'أُزيل من المفضلة');
});
