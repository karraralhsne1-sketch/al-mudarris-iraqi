import { QUIZ } from '../config.js';
import { conf, loadContent, loadJSON } from './store.js';
import { fromTemplate, templates } from './gen.js';
import { me, wrongOf } from './student.js';

// بنك مستقل لكل صف ومادة: محاور × ثلاثة مستويات، مع شرح. تُضاف إليه أسئلة اللوحة والأسئلة العددية المولّدة.
export const LEVELS = { 1: 'سهل', 2: 'متوسط', 3: 'متقدم' }, sizes = () => { const q = conf().quiz || {}, n = (k, a, b) => (Number.isInteger(q[k]) ? Math.max(a, Math.min(b, q[k])) : QUIZ[k]); return { short: n('short', 3, 20), unit: n('unit', 5, 30), full: n('full', 10, 60) }; };
export const qid = (q) => { let h = 5381; for (const c of String(q).replace(/\s+/g, ' ').trim()) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
export const bankIndex = () => loadJSON('bank/index.json');
const memo = new Map();
export async function loadBank(grade, subject) {
  const key = `${grade}|${subject}`; if (memo.has(key)) return memo.get(key);
  const [idx, admin] = await Promise.all([bankIndex(), loadContent('quizzes.json')]), ref = idx.grades[grade]?.[subject], own = admin?.banks?.[grade]?.[subject], replace = own && (own.mode || 'replace') === 'replace' && own.questions?.length >= 5;
  const units = [], list = [], unit = (name, id) => { let u = units.find((x) => (id ? x.id === id : x.name === name)); if (!u) { u = { id: id || `a${qid(name)}`, name }; units.push(u); } return u.id; };
  if (ref && !replace) { const b = await loadJSON(`bank/${ref.f}.json`), hidden = new Set(admin?.hidden?.[ref.f] || []); b.units.forEach((u) => { unit(u.name, u.id); u.q.forEach(([l, q, a, e]) => { const id = qid(q); if (!hidden.has(id)) list.push({ id, u: u.id, l, q, a, e }); }); }); }
  for (const q of own?.questions || []) { if (!q?.q || !Array.isArray(q.a) || q.a.length !== 4) continue; const id = qid(q.q), at = list.findIndex((x) => x.id === id), o = { id, u: unit(q.u || 'أسئلة عامة'), l: [1, 2, 3].includes(q.l) ? q.l : 2, q: q.q, a: q.a, e: q.e || '', s: q.s || '', own: true }; if (at >= 0) list[at] = o; else list.push(o); }
  const bank = { grade, subject, file: ref?.f, units: units.filter((u) => list.some((q) => q.u === u.id)), list, gen: replace ? [] : templates(ref?.f).map(([u, l], i) => ({ i, u: `u${u}`, l })), label: own?.label && replace ? own.label : idx.label, official: replace && own.status === 'official' };
  memo.set(key, bank); return bank;
}
export const findQuestion = (bank, id) => { const m = /^g(\d+)\.(\d+)$/.exec(id); return m ? fromTemplate(bank.file, +m[1], +m[2]) : bank.list.find((q) => q.id === id) || null; };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// يوزع الاختبار على المحاور والمستويات، ويقدّم ما لم يره الطالب
export function compose(bank, { mode = 'short', unit = '', level = 0 } = {}) {
  if (mode === 'errors') return shuffle(Object.keys(wrongOf(bank.grade, bank.subject)).filter((id) => findQuestion(bank, id))).slice(0, sizes().full);
  const seen = new Set(me().seen[`${bank.grade}|${bank.subject}`] || []), fit = (q) => (!unit || q.u === unit) && (!level || q.l === +level), size = sizes()[mode] || sizes().short;
  const pool = shuffle(bank.list.filter(fit)).sort((a, b) => seen.has(a.id) - seen.has(b.id)), gens = shuffle(bank.gen.filter(fit)), picked = [], used = new Set(), us = shuffle([...new Set([...pool, ...gens].map((q) => q.u))]);
  const extra = Math.min(gens.length ? Math.max(Math.round(size * 0.3), size - pool.length) : 0, gens.length * 4); let g = 0;
  const take = (q) => { if (q && !used.has(q.id)) { used.add(q.id); picked.push(q); } };
  for (let i = 0; i < 40 && g < extra && picked.length < size; i++) { const t = gens[i % gens.length], q = fromTemplate(bank.file, t.i, 1 + Math.floor(Math.random() * 9973)); if (!picked.some((p) => p.q === q.q)) { take(q); g++; } }
  for (let i = 0; picked.length < size && i < pool.length * 4 && us.length; i++) { const u = us[i % us.length], lv = level || 1 + (Math.floor(i / us.length) % 3); take(pool.find((q) => !used.has(q.id) && q.u === u && q.l === +lv) || pool.find((q) => !used.has(q.id) && q.u === u)); }
  pool.forEach((q) => { if (picked.length < size) take(q); });
  return picked.sort((a, b) => a.l - b.l || 0).map((q) => q.id);
}
