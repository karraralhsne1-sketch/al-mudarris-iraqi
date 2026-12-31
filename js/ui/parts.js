import { icon } from './icons.js';
import { HEADS } from '../config.js';
import { esc, headOf, tgBlocked } from '../data/store.js';

export const head = (title, text = '', eyebrow = '') => `<header class="head">${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h1 tabindex="-1">${title}</h1>${text ? `<p class="lead">${text}</p>` : ''}</header>`;
// عنوان قسم رئيسي: من اللوحة إن وُجد، وإلا فالأصلي
export const headFor = (id, text = '') => { const [t, s] = headOf(id, HEADS[id]); return head(esc(t), esc(s || text)); };
export const backLink = (href, label) => `<a class="back" href="${href}">${icon('back')}<span>${esc(label)}</span></a>`;
export const tile = ({ href, ico, title, text = '', cls = '', style = '', ext = false }) => `<a class="glass tile ${cls}" href="${href}" ${style ? `style="${style}"` : ''} ${ext ? 'target="_blank" rel="noopener"' : ''}><span class="badge">${icon(ico)}</span><span class="tile-text"><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</span><span class="go">${icon(ext ? 'external' : 'arrow')}</span></a>`;
export const empty = (ico, title, text, action = '') => `<div class="empty"><span class="badge">${icon(ico)}</span><b>${title}</b><p>${text}</p>${action}</div>`;
export const loading = (t = 'جارٍ التحميل') => `<div class="loading" role="status"><i></i><span>${t}</span></div>`;
export const failed = (t) => empty('info', 'تعذر تحميل البيانات', t || 'تحقق من الاتصال ثم أعد المحاولة.', `<button class="btn" data-retry>${icon('refresh')}<span>إعادة المحاولة</span></button>`);
export const options = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
export const field = (label, id, control) => `<label class="field" for="${id}"><span>${label}</span>${control}</label>`;
export const segmented = (name, list, sel) => `<div class="seg" role="group" aria-label="${esc(name)}">${list.map(([v, t]) => `<button type="button" data-seg="${esc(v)}" aria-pressed="${v === sel}">${esc(t)}</button>`).join('')}</div>`;
// تنبيه بجانب كل رابط يفتح تيليجرام ما دام محجوباً
export const tgNote = (t = 'تيليجرام محجوب في العراق حالياً، فقد لا يفتح الرابط على شبكتك.') => (tgBlocked() ? `<p class="hint tg">${icon('info')}<span>${t}</span></p>` : '');
export const waShare = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
export function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove('on'), 3000); }
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const a = document.createElement('textarea'); a.value = text; a.className = 'sr'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); return ok;
  }
}
