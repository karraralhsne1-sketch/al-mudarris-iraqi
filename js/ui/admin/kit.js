import { esc, gradeName, local } from '../../data/store.js';
import { icon } from '../icons.js';
import { field, options, toast } from '../parts.js';

export const LIB = 'content/library.json', QUIZ = 'content/quizzes.json', SET = 'content/settings.json', RES = 'content/results.json', ADM = 'content/admissions.json', ALL = [LIB, QUIZ, SET, RES, ADM];
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const btn = (attr, ico, label, cls = '') => `<button type="button" class="btn ${cls}" ${attr}>${icon(ico)}<span>${label}</span></button>`;
export const input = (id, ph = '', extra = '') => `<input id="${id}" placeholder="${ph}" autocomplete="off" ${extra}>`;
export const area = (id, ph = '', extra = '') => `<textarea id="${id}" rows="3" placeholder="${ph}" ${extra}></textarea>`;
export const flip = (attr, label, on, hint = '') => `<label class="switch"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" ${attr} ${on ? 'checked' : ''}><i></i></label>`;
export const DONE = 'تم الحفظ. يظهر للطلاب خلال دقيقة أو دقيقتين.';
// قائمتا الصف والمادة، مشتركتان بين الكتب والأسئلة
export function pickers(root, c, start, onChange) {
  const G = root.querySelector('[data-grade]'), S = root.querySelector('[data-subject]');
  G.innerHTML = c.stages.map((s) => `<optgroup label="${esc(s.name)}">${options(c.grades.filter((g) => g.stage === s.id).map((g) => [g.id, gradeName(g)]), start.grade)}</optgroup>`).join('');
  const subs = (sel) => { const g = c.grades.find((x) => x.id === G.value); S.innerHTML = options(g.subjects.map((k) => [k, c.subjects[k].name]), g.subjects.includes(sel) ? sel : g.subjects[0]); };
  subs(start.subject); G.onchange = () => { subs(S.value); onChange?.(); }; S.onchange = () => onChange?.();
}
export const selects = `${field('الصف', 'f-grade', '<select id="f-grade" data-grade></select>')}${field('المادة', 'f-subject', '<select id="f-subject" data-subject></select>')}`;
export const lastPick = () => ({ grade: local.get('grade') || 's6-sci', ...local.get('admin-pick', {}) });
export const gName = (c, id) => { const g = c.grades.find((x) => x.id === id); return g ? gradeName(g) : id; };
// زر حفظ واحد: يمنع التكرار ويعرض النتيجة بجانبه
export async function saving(b, out, fn, done = DONE) {
  const say = (t, bad) => { if (out) { out.textContent = t; out.classList.toggle('bad', !!bad); } }; b.disabled = true; say('جارٍ الحفظ.');
  try { const r = await fn(say); say(done); toast('تم الحفظ'); return r ?? true; } catch (e) { say(e.message, true); if (!out) toast(e.message); return null; } finally { b.disabled = false; }
}
export const isLink = (u) => /^https?:\/\/[^\s]+\.[^\s]+$/.test(u || '');
export function download(name, text, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
