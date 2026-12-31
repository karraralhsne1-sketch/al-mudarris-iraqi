import { BOT } from '../config.js';

// تحميل البيانات عند الحاجة مع ذاكرة مؤقتة، وحفظ محلي آمن.
const cache = new Map();
export function loadJSON(path) {
  if (!cache.has(path)) cache.set(path, fetch(`./data/${path}`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).catch((e) => { cache.delete(path); throw e; }));
  return cache.get(path);
}
export const local = {
  get(k, d = null) { try { const v = localStorage.getItem(`shid:${k}`); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`shid:${k}`, JSON.stringify(v)); } catch { /* وضع خاص أو مساحة ممتلئة */ } },
  del(k) { try { localStorage.removeItem(`shid:${k}`); } catch { /* تجاهل */ } },
};
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? esc(u) : '#');
// ملفات اللوحة محفوظة داخل الموقع في content/files
export const fileUrl = (u) => (/^(content|assets)\/files\/[\w./-]+$/.test(u || '') && !u.includes('..') ? `./${esc(u)}` : safeUrl(u));
// توحيد الألف والهاء والياء والتشكيل حتى يجد البحث «الأسنان» و«الاسنان»
export const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
export const digits = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.');

// محتوى لوحة الإدارة منفصل عن ملفات الإصدار، فلا يمحوه رفع ZIP جديد. غيابه حالة طبيعية.
const extra = new Map();
export function loadContent(name) {
  if (!extra.has(name)) extra.set(name, fetch(`./content/${name}?v=${Math.floor(Date.now() / 60000)}`).then((r) => (r.ok ? r.json() : null)).catch(() => { extra.delete(name); return null; }));
  return extra.get(name);
}
export async function getLibrary() {
  const [b, x] = await Promise.all([loadJSON('library.json'), loadContent('library.json')]), own = (Array.isArray(x?.items) ? x.items : []).filter((i) => i && i.id && i.title && !i.draft);
  return { ...b, items: [...b.items, ...own].sort((p, q) => !!q.pin - !!p.pin || (q.addedAt || '').localeCompare(p.addedAt || '')) };
}
// إعدادات المالك من اللوحة: نصوص الواجهة والأقسام والبوت. الناقص يأخذ القيمة الأصلية.
export const getBot = async () => { const n = String((await getSettings()).bot || '').replace(/^@|^https?:\/\/t\.me\//g, ''); return /^\w{5,32}$/.test(n) ? { username: n, kind: /bot$/i.test(n) ? 'bot' : 'user', url: `https://t.me/${n}` } : BOT; };
// المعاينة: لوحة الإدارة تفتح الموقع بـ ?preview=1 فيقرأ المسودة المحفوظة على جهاز المدير نفسه فقط.
export const previewing = (() => { try { return new URLSearchParams(location.search).has('preview') && !!localStorage.getItem('shid:preview'); } catch { return false; } })();
let now = {};
export const getSettings = async () => { const s = previewing ? local.get('preview') : await loadContent('settings.json'); now = s && typeof s === 'object' ? s : {}; return now; };
export const conf = () => now;
// تيليجرام محجوب في العراق منذ تشرين الثاني 2026. يغيّرها المالك من «البوت والتواصل» إذا رُفع الحجب.
export const tgBlocked = () => now.tgBlocked !== false;
export const headOf = (id, [t, s]) => { const h = now.heads?.[id] || {}; return [h.t || t, h.s || s]; };

let catalog;
// تعديلات اللوحة على الصفوف والمواد: اسم، وصف، إضافة مادة إلى صف أو إخفاؤها
export async function getCatalog() {
  if (catalog) return catalog; const [b, set] = await Promise.all([loadJSON('catalog.json'), getSettings()]), o = set.catalog || {};
  const subjects = Object.fromEntries(Object.entries(b.subjects).map(([k, s]) => [k, { ...s, ...clean(o.subjects?.[k], ['name', 'topics', 'desc']) }]));
  const grades = b.grades.map((g) => { const x = o.grades?.[g.id]; return { ...g, ...clean(x, ['name']), subjects: Array.isArray(x?.subjects) && x.subjects.some((k) => subjects[k]) ? x.subjects.filter((k) => subjects[k]) : g.subjects }; });
  catalog = { ...b, subjects, grades }; return catalog;
}
const clean = (o, keys) => Object.fromEntries(keys.filter((k) => typeof o?.[k] === 'string' && o[k].trim()).map((k) => [k, o[k].trim()]));
export const gradeName = (g) => (g.track ? `${g.name} — ${g.track}` : g.name);
