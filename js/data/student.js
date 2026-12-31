import { getCatalog, local } from './store.js';

// مساحة الطالب: كل شيء يُحفظ على جهازه. مفتاح واحد (shid:me) حتى يسهل نقله ودمجه.
const KEY = 'me', DAY = 864e5, HAS = Object.prototype.hasOwnProperty;
const empty = () => ({ v: 1, profile: { grade: '', subjects: [], name: '' }, last: null, runs: {}, tests: [], stats: {}, seen: {}, wrong: {}, fav: [], recent: [], marks: {}, plan: { week: '', items: [] }, adm: { avg: '', br: '', saved: [], cmp: [] }, days: {}, ans: {}, goal: 0 });
let state = null; const subs = new Set();
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function me() {
  if (!state) { const s = local.get(KEY); state = { ...empty(), ...(s && typeof s === 'object' ? s : {}) }; if (!state.profile.grade && !s && local.get('grade')) state.guess = local.get('grade'); }
  return state;
}
let timer = 0;
export function commit(now = false) { state.at = Date.now(); clearTimeout(timer); const w = () => { local.set(KEY, state); subs.forEach((f) => f()); }; if (now) w(); else timer = setTimeout(w, 60); }
addEventListener('pagehide', () => { if (state) local.set(KEY, state); });
export const onChange = (f) => { subs.add(f); return () => subs.delete(f); };

// إجابات كل يوم: [عدد، صحيح]، لهدف الأسبوع والرسوم
export const GOALS = [20, 40, 70, 100];
export const weekDays = (d = new Date()) => { const a = new Date(d - dayIndex(d) * DAY); return Array.from({ length: 7 }, (_, i) => today(new Date(+a + i * DAY))); };
export const weekAnswers = () => weekDays().reduce((a, d) => a + (me().ans[d]?.[0] || 0), 0);
export function accuracy() { const v = Object.values(me().stats); const n = v.reduce((a, x) => a + x.n, 0); return n ? Math.round((v.reduce((a, x) => a + x.r, 0) / n) * 100) : null; }

export const setProfile = (p) => { Object.assign(me().profile, p); if (p.grade) local.set('grade', p.grade); tick(); commit(true); };
const tick = () => { const s = me(), d = today(); s.days[d] = (s.days[d] || 0) + 1; const k = Object.keys(s.days).sort(); while (k.length > 90) delete s.days[k.shift()]; };
export function streak() { const s = me(); let n = 0, d = new Date(); if (!s.days[today(d)]) d = new Date(d - DAY); while (s.days[today(d)]) { n++; d = new Date(d - DAY); } return n; }

// آخر محطة: { path, title, sub, kind }
export function visit(e) { const s = me(); s.last = { ...e, at: Date.now() }; s.recent = [s.last, ...s.recent.filter((r) => r.path !== e.path)].slice(0, 24); tick(); commit(); }
export const isFav = (id) => me().fav.some((f) => f.id === id);
export function toggleFav(i) { const s = me(), on = isFav(i.id); s.fav = on ? s.fav.filter((f) => f.id !== i.id) : [{ id: i.id, title: i.title, grade: i.grade, subject: i.subject, type: i.type, at: Date.now() }, ...s.fav].slice(0, 100); commit(true); return !on; }

// ——— تتبع الإجابات: لكل محور آخر 14 إجابة مع مستواها
export const unitKey = (g, s, u) => `${g}|${s}|${u}`;
export function record({ grade, subject, unit, qid, level, ok }) {
  const s = me(), k = unitKey(grade, subject, unit), st = s.stats[k] ||= { n: 0, r: 0, l: [] }; st.n++; if (ok) st.r++; st.l = [...st.l, ok ? level : -level].slice(-14); st.at = Date.now();
  const w = s.wrong[`${grade}|${subject}`] ||= {}; if (!ok) w[qid] = { n: (w[qid]?.n || 0) + 1, at: Date.now(), u: unit }; else if (w[qid]) delete w[qid];
  const seen = s.seen[`${grade}|${subject}`] ||= []; if (!seen.includes(qid)) seen.push(qid); if (seen.length > 160) seen.splice(0, seen.length - 160);
  const d = today(), a = s.ans[d] ||= [0, 0]; a[0]++; if (ok) a[1]++; const ks = Object.keys(s.ans).sort(); while (ks.length > 120) delete s.ans[ks.shift()]; tick(); commit();
}
export const wrongOf = (g, s) => me().wrong[`${g}|${s}`] || {};
export const wrongCount = () => Object.values(me().wrong).reduce((a, m) => a + Object.keys(m).length, 0);
// النتيجة موزونة بمستوى السؤال، ولا يُحكم على محور قبل أربع إجابات
export function mastery(g, s, u) { const st = me().stats[unitKey(g, s, u)]; if (!st) return { n: 0, pct: null, tag: 'new' }; const t = st.l.reduce((a, x) => a + Math.abs(x), 0), r = st.l.reduce((a, x) => a + Math.max(0, x), 0), pct = Math.round((r / t) * 100); return { n: st.n, pct, tag: st.l.length < 4 ? 'few' : pct >= 75 ? 'strong' : pct >= 50 ? 'mid' : 'weak' }; }
export const TAGS = { new: 'لم يُختبر بعد', few: 'إجابات قليلة للحكم', strong: 'قوي', mid: 'متوسط', weak: 'يحتاج مراجعة' };
export function finishTest(t) { const s = me(); s.tests = [{ ...t, at: Date.now() }, ...s.tests].slice(0, 60); commit(true); }
export const runKey = (g, s) => `${g}|${s}`;
export const getRun = (g, s) => me().runs[runKey(g, s)] || null;
export function setRun(g, s, r) { const m = me(); if (r) m.runs[runKey(g, s)] = r; else delete m.runs[runKey(g, s)]; const k = Object.keys(m.runs); if (k.length > 12) delete m.runs[k.sort((a, b) => m.runs[a].at - m.runs[b].at)[0]]; commit(true); }

// ——— القراءة: آخر صفحة وإشارات
export const marksOf = (id) => me().marks[id] || { page: 1, pages: 0, m: [] };
export function setMarks(id, p) { const s = me(); s.marks[id] = { ...marksOf(id), ...p, at: Date.now() }; const k = Object.keys(s.marks); if (k.length > 80) delete s.marks[k.sort((a, b) => s.marks[a].at - s.marks[b].at)[0]]; commit(); }

// ——— خطة الأسبوع: تبدأ السبت، وتعطي المادة الأضعف حصتين
export const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
export const dayIndex = (d = new Date()) => (d.getDay() + 1) % 7;
export const weekId = (d = new Date()) => today(new Date(d - dayIndex(d) * DAY));
export async function subjectScore(g, s) { const v = Object.entries(me().stats).filter(([k]) => k.startsWith(`${g}|${s}|`)).flatMap(([, x]) => x.l); if (v.length < 4) return null; return v.reduce((a, x) => a + Math.max(0, x), 0) / v.reduce((a, x) => a + Math.abs(x), 0); }
export async function buildPlan() {
  const s = me(), c = await getCatalog(), g = c.grades.find((x) => x.id === s.profile.grade); if (!g) return null;
  const subs2 = (s.profile.subjects.length ? s.profile.subjects : g.subjects).filter((k) => g.subjects.includes(k)), sc = []; for (const k of subs2) sc.push([k, await subjectScore(g.id, k)]);
  sc.sort((a, b) => (a[1] ?? 0.6) - (b[1] ?? 0.6)); const items = [], weak = sc.filter(([, v]) => v !== null && v < 0.75).slice(0, 3).map(([k]) => k), order = sc.map(([k]) => k);
  const add = (day, subject, task) => items.push({ id: `${day}${subject}${items.length}`, day, subject, task, done: false });
  order.forEach((k, i) => add(i % 6, k, 'study')); (weak.length ? weak : order.slice(0, 2)).forEach((k, i) => add((i * 2 + 3) % 6, k, 'quiz')); add(6, order[0], 'errors');
  s.plan = { week: weekId(), items: items.sort((a, b) => a.day - b.day) }; commit(true); return s.plan;
}
export const TASKS = { study: 'مراجعة الدرس والملزمة', quiz: 'اختبار قصير', errors: 'إعادة أسئلتك الخاطئة', custom: '' };

// ——— النقل بين الأجهزة: نص مضغوط يُرسل كرابط أو ملف، والاستعادة دمج لا استبدال
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (u8, S) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(S)).arrayBuffer());
export async function pack(lite = false) {
  const s = structuredClone(me()); delete s.guess; if (lite) { s.runs = {}; s.recent = s.recent.slice(0, 6); s.tests = s.tests.slice(0, 12); s.seen = {}; s.days = Object.fromEntries(Object.entries(s.days).slice(-20)); s.ans = Object.fromEntries(Object.entries(s.ans).slice(-14)); }
  const raw = new TextEncoder().encode(JSON.stringify(s)); return window.CompressionStream ? `z${b64(await pipe(raw, new CompressionStream('deflate-raw')))}` : `j${b64(raw)}`;
}
export async function unpack(code) {
  const t = String(code).trim(), m = t.match(/restore\/([zj][\w-]+)/) || t.match(/^([zj][\w-]+)$/); let txt = null;
  try { if (m) { const u = un64(m[1].slice(1)); txt = new TextDecoder().decode(m[1][0] === 'z' ? await pipe(u, new DecompressionStream('deflate-raw')) : u); } else if (t.startsWith('{')) txt = t; } catch { txt = null; }
  const d = txt && JSON.parse(txt); if (!d || d.v !== 1 || typeof d.profile !== 'object') throw new Error('هذا الرمز غير صالح أو ناقص. انسخه كاملاً من الرسالة.'); return clean(d);
}
// البيانات قادمة من خارج الموقع، فنأخذ الحقول المعروفة فقط وبأنواعها
function clean(d) {
  const o = empty(), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []), path = (r) => typeof r.path === 'string' && /^#\/[\w/%.-]*$/.test(r.path);
  o.profile = { grade: String(d.profile.grade || ''), name: String(d.profile.name || '').slice(0, 40), subjects: Array.isArray(d.profile.subjects) ? d.profile.subjects.map(String).slice(0, 12) : [], exam: /^\d{4}-\d\d-\d\d$/.test(d.profile.exam || '') ? d.profile.exam : '' }; o.goal = Math.max(0, Math.min(500, Number(d.goal) || 0));
  for (const [k, v] of Object.entries(obj(d.ans))) if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) o.ans[k] = [+v[0] || 0, +v[1] || 0];
  o.last = d.last && path(d.last) ? d.last : null; o.recent = arr(d.recent).filter(path); o.tests = arr(d.tests); o.fav = arr(d.fav).filter((f) => f.id); o.runs = obj(d.runs); o.marks = obj(d.marks); o.adm = { ...o.adm, ...obj(d.adm) }; o.adm.saved = Array.isArray(o.adm.saved) ? o.adm.saved.map(String).slice(0, 80) : [];
  o.adm.cmp = Array.isArray(o.adm.cmp) ? o.adm.cmp.map(String).slice(0, 4) : []; for (const k of ['stats', 'seen', 'wrong', 'days']) o[k] = obj(d[k]); for (const [k, v] of Object.entries(o.stats)) if (!Array.isArray(v?.l) || !v.l.every(Number.isFinite)) delete o.stats[k];
  if (d.plan && Array.isArray(d.plan.items)) o.plan = { week: String(d.plan.week || ''), items: arr(d.plan.items) }; o.at = Number(d.at) || 0; return o;
}
export function merge(d) {
  const s = me(), newer = (d.at || 0) > (s.at || 0), by = (a, b, k, n) => { const m = new Map(); [...a, ...b].forEach((x) => { const q = m.get(x[k]); if (!q || (x.at || 0) > (q.at || 0)) m.set(x[k], x); }); return [...m.values()].sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, n); };
  if (d.profile.grade && (newer || !s.profile.grade)) s.profile = d.profile; if ((d.last?.at || 0) > (s.last?.at || 0)) s.last = d.last;
  s.tests = by(s.tests, d.tests, 'at', 60); s.fav = by(s.fav, d.fav, 'id', 100); s.recent = by(s.recent, d.recent, 'path', 24);
  for (const k of ['stats', 'marks', 'runs']) for (const [q, v] of Object.entries(d[k])) if (!HAS.call(s[k], q) || (v.n || 0) > (s[k][q].n || 0) || (!v.n && (v.at || 0) > (s[k][q].at || 0))) s[k][q] = v;
  for (const [k, v] of Object.entries(d.wrong)) { if (v && typeof v === 'object') s.wrong[k] = { ...v, ...(s.wrong[k] || {}) }; } for (const [k, v] of Object.entries(d.seen)) if (Array.isArray(v)) s.seen[k] = [...new Set([...(s.seen[k] || []), ...v])].slice(-160); for (const [k, v] of Object.entries(d.days)) s.days[k] = Math.max(s.days[k] || 0, +v || 0); for (const [k, v] of Object.entries(d.ans || {})) if ((s.ans[k]?.[0] || 0) < v[0]) s.ans[k] = v; if (!s.goal && d.goal) s.goal = d.goal;
  if (d.plan.week && (d.plan.week > s.plan.week || !s.plan.items.length)) s.plan = d.plan; s.adm = { avg: s.adm.avg || d.adm.avg, br: s.adm.br || d.adm.br, saved: [...new Set([...s.adm.saved, ...d.adm.saved])], cmp: s.adm.cmp.length ? s.adm.cmp : d.adm.cmp }; if (s.profile.grade) local.set('grade', s.profile.grade); commit(true);
}
export function wipe() { state = empty(); local.set(KEY, state); }
