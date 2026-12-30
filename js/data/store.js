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
export async function getLibrary() { const [b, x] = await Promise.all([loadJSON('library.json'), loadContent('library.json')]); return { ...b, items: [...b.items, ...(Array.isArray(x?.items) ? x.items : [])] }; }

let catalog;
export async function getCatalog() {
  catalog ||= await loadJSON('catalog.json');
  return catalog;
}
export const gradeName = (g) => (g.track ? `${g.name} — ${g.track}` : g.name);
