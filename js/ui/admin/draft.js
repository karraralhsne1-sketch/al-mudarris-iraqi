import { SET } from './kit.js';
import { read, save } from './api.js';
import { local } from '../../data/store.js';

// مسودة واحدة لكل إعدادات الموقع: تعدّل ما تريد في أي قسم، ثم تعاين وتنشر مرة واحدة.
// تبقى على هذا الجهاز حتى لو أُغلقت الصفحة، وعند النشر تُدمج مع آخر نسخة فلا تمحو تعديل مشرف آخر.
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v), ids = (a) => Array.isArray(a) && a.every((x) => obj(x) && x.id);
export function same(a, b) { if (a === b) return true; if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i])); if (obj(a) && obj(b)) { const k = new Set([...Object.keys(a), ...Object.keys(b)]); return [...k].every((x) => same(a[x], b[x])); } return false; }
export function merge3(base, mine, theirs) {
  if (same(base, mine)) return theirs; if (same(base, theirs)) return mine;
  if (obj(mine) && obj(theirs)) { const o = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge3(base?.[k], mine[k], theirs[k]); if (v !== undefined) o[k] = v; } return o; }
  if (ids(mine) && ids(theirs) && (mine.length || theirs.length)) { const B = new Map((base || []).map((x) => [x.id, x])), T = new Map(theirs.map((x) => [x.id, x])), M = new Set(mine.map((x) => x.id)); return [...mine.filter((x) => T.has(x.id) || !same(B.get(x.id), x)).map((x) => (same(B.get(x.id), x) ? T.get(x.id) : x)), ...theirs.filter((x) => !M.has(x.id) && !B.has(x.id))]; }
  return mine;
}
export const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const blank = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (obj(v) && !Object.keys(v).length);
export function put(o, p, v) { const [k, ...r] = p.split('.'), n = { ...(obj(o) ? o : {}) }; const x = r.length ? put(n[k], r.join('.'), v) : v; if (blank(x)) delete n[k]; else n[k] = x; return n; }

const KEY = 'draft', subs = new Set(); let base = null, cur = null;
const tell = () => { if (draft.dirty) local.set(KEY, { base, cur }); else local.del(KEY); subs.forEach((f) => f()); };
export const draft = {
  get cur() { return cur || {}; }, get base() { return base || {}; }, get dirty() { return !!cur && !same(base, cur); },
  async load() { // أحدث نسخة من المستودع، مع الاحتفاظ بما لم يُنشر
    const now = (await read(SET)) || {}, old = cur ? { base, cur } : local.get(KEY); if (old?.cur && old.base) { cur = merge3(old.base, old.cur, now); base = now; } else { base = now; cur = structuredClone(now); } tell(); return cur;
  },
  value: (p, d) => { const v = get(cur, p); return v === undefined || v === null || v === '' ? d : v; },
  // القيمة المطابقة للأصل لا تُخزّن، فيبقى الإعداد تابعاً للنسخة الأصلية
  set(p, v, d) { cur = put(cur, p, d !== undefined && same(v, d) ? undefined : v); tell(); },
  drop() { cur = structuredClone(base); tell(); },
  rebase(now) { cur = merge3(base, cur, now); base = now; tell(); },
  keys() { const k = new Set([...Object.keys(base || {}), ...Object.keys(cur || {})]); return [...k].filter((x) => !same(base[x], cur[x])); },
  async publish(label) { const b = base, c = cur, r = await save({ path: SET, message: `admin: settings ${label}`, update: (d) => ({ ...merge3(b, c, d || {}), schema: 1 }) }); base = r; cur = structuredClone(r); tell(); return r; },
  onChange(f) { subs.add(f); return () => subs.delete(f); },
};
