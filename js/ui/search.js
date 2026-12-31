import { conf, digits, esc, getCatalog, getLibrary, gradeName, loadJSON, local, norm } from '../data/store.js';
import { icon } from './icons.js';
import { play } from './sound.js';

// بحث واحد للمواد والصفوف والملازم والاختبارات والجامعات. الفهرس يُبنى عند أول فتح فقط.
const SYN = [['رياضيات', 'حساب', 'رياضه', 'math', 'maths'], ['انجليزي', 'انجليزيه', 'انكليزي', 'انكليزيه', 'انكلش', 'انجلش', 'english'], ['احياء', 'بايولوجي', 'بيولوجي', 'بايلوجي', 'biology'], ['كيمياء', 'كيميا', 'chemistry'], ['فيزياء', 'فيزيا', 'physics'], ['عربي', 'عربيه', 'قواعد', 'نحو', 'ادب', 'قراءه'], ['اسلاميه', 'اسلامي', 'دين', 'قران', 'تربيه'], ['اجتماعيات', 'وطنيه', 'اجتماعيه'], ['حاسوب', 'كمبيوتر', 'حاسبات', 'حاسبه', 'computer'], ['علوم', 'science'], ['سادس', '6', 'بكالوريا', 'وزاري'], ['خامس', '5'], ['رابع', '4'], ['ثالث', '3'], ['ثاني', '2'], ['اول', '1'], ['اعداديه', 'اعدادي', 'ثانويه'], ['ابتدائيه', 'ابتدائي'], ['متوسطه', 'متوسط'], ['ملزمه', 'ملازم', 'ملخص', 'ملخصات', 'مذكره'], ['كتاب', 'كتب', 'منهج', 'منهجي'], ['اختبار', 'اختبارات', 'امتحان', 'امتحانات', 'اسيله', 'سوال', 'كويز', 'تست'], ['درس', 'دروس', 'شرح', 'محاضره'], ['نتيجه', 'نتايج', 'درجات', 'درجتي'], ['جامعه', 'جامعات', 'كليه', 'كليات'], ['معدل', 'معدلات', 'قبول', 'قبولات', 'حدود'], ['طب', 'طبيه', 'دكتور', 'طبيب'], ['اسنان', 'سنان'], ['صيدله', 'صيدلي', 'صيدليه'], ['هندسه', 'مهندس', 'هندسيه'], ['تمريض', 'ممرض'], ['قانون', 'محاماه', 'محامي', 'حقوق'], ['اهليه', 'اهلي', 'خاصه'], ['حكوميه', 'حكومي'], ['علمي', 'علميه'], ['ادبي', 'ادبيه'], ['خبر', 'اخبار', 'منشور'], ['خطا', 'اخطاء', 'غلط']];
const STOP = new Set(['في', 'من', 'على', 'الى', 'عن', 'اريد', 'شنو', 'وين', 'مال', 'هل', 'كيف', 'او', 'مع', 'للصف', 'الصف', 'صف', 'ماده']);
const bare = (w) => { const v = w.replace(/^(?:وال|بال|كال|فال|ال)(?=.{3,})/, '').replace(/^لل(?=.{3,})/, ''); return v.replace(/[گک]/g, 'ك').replace(/چ/g, 'ج').replace(/پ/g, 'ب').replace(/ڤ/g, 'ف').replace(/ی/g, 'ي'); };
export const words = (s) => norm(digits(s)).replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean).map(bare);
const GROUP = new Map(SYN.flatMap((g) => g.map((w) => [bare(w), g.map(bare)])));
function near(a, b, max) { // مسافة تحرير محدودة: حرف ناقص أو زائد أو مبدّل
  if (Math.abs(a.length - b.length) > max) return false; let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); lo = Math.min(lo, c[j]); } if (lo > max) return false; p = c; } return p[b.length] <= max;
}
const one = (t, w) => (t === w ? 3 : w.startsWith(t) && t.length > 1 ? 2.2 : t.length > 2 && w.includes(t) ? 1.3 : 0);
export function match(entry, tokens) {
  let sum = 0;
  for (const t of tokens) {
    let best = 0; const g = GROUP.get(t);
    for (const [list, k] of [[entry.w, 1], [entry.x, 0.6]]) for (const w of list) { best = Math.max(best, one(t, w) * k); if (g?.includes(w)) best = Math.max(best, 2.7 * k); }
    if (!best && t.length > 3) for (const w of entry.w) if (w.length > 3 && near(t, w, t.length > 6 ? 2 : 1)) { best = 0.9; break; }
    if (!best) return 0; sum += best;
  }
  return (sum / tokens.length) * entry.k + Math.max(0, 0.35 - entry.w.length * 0.03);
}
const KINDS = [['all', 'الكل'], ['study', 'مواد وصفوف'], ['file', 'كتب وملازم'], ['quiz', 'اختبارات'], ['uni', 'جامعات وأقسام'], ['page', 'صفحات']];
let index = null;
export async function buildIndex() {
  if (index) return index; const L = [], add = (kind, ico, title, sub, href, extra = '', k = 1) => L.push({ kind, ico, title, sub, href, w: words(`${title} ${sub}`), x: words(extra), k });
  const [c, lib, bank] = await Promise.all([getCatalog(), getLibrary(), loadJSON('bank/index.json')]), types = Object.fromEntries(lib.types.map((t) => [t.id, t.name]));
  for (const [t, s, h, i, x] of [['الاختبارات', 'بنك الأسئلة حسب الصف والمادة', '#/tests', 'check', ''], ['المكتبة التعليمية', 'كتب وملازم وملخصات', '#/library', 'book', 'كتاب ملزمه'], ['مساعد القبول', 'خيارات معدلك وحدود السنة السابقة', '#/admissions/advisor', 'university', 'معدل قبول جامعه حدود'], ['جامعات إقليم كردستان', 'حالة المصدر الرسمي للحدود', '#/admissions/advisor/kurdistan', 'info', 'اربيل دهوك سليمانيه زانكو'], ['قنوات القبول', 'المتميزين وذوو الشهداء والموازي', '#/admissions/channels', 'university', 'موازي شهداء'], ['الجامعات والكليات', 'دليل الجامعات الحكومية والأهلية', '#/admissions/institutions', 'university', 'جامعه اهليه حكوميه'], ['نتائج الثالث المتوسط', 'حسب السنة والدور', '#/results/third', 'chart', 'نتيجه درجات'], ['نتائج السادس الإعدادي', 'حسب السنة والدور', '#/results/sixth', 'chart', 'نتيجه درجات بكالوريا'], ['أخبار التربية والتعليم', 'القناة الرسمية', '#/news', 'news', ''], ['مساحتي', 'خطتي وتقدمي ومفضلتي', '#/me', 'user', 'طالب خطه جدول مفضله'], ['سجل الأخطاء', 'أسئلتي الخاطئة', '#/me/errors', 'refresh', 'غلط مراجعه'], ['خطتي', 'خطة الأسبوع حسب المواد الأضعف', '#/me/plan', 'calendar', 'جدول مهام دراسه'], ['موادي', 'المواد التي اخترتها وتقدمي فيها', '#/me/subjects', 'book', ''], ['اختباراتي', 'نتائج الاختبارات المكتملة', '#/me/tests', 'trophy', 'درجات سجل'], ['مستواي', 'نقاط القوة والضعف حسب المحور', '#/me/level', 'target', 'ضعف قوه مراجعه تقدم'], ['ملفاتي', 'المفضلة وآخر ما فتحته', '#/me/files', 'bookmark', 'مفضله ملازم اشارات'], ['قبولي', 'معدلي وخياراتي المحفوظة', '#/me/uni', 'university', 'مفضله مقارنه'], ['نشاطي', 'سجل أيام الدراسة', '#/me/log', 'clock', ''], ['نقل التقدم', 'إرسال تقدمك إلى هاتف آخر عبر واتساب أو ملف', '#/me/sync', 'send', 'مزامنه تلكرام تليغرام واتساب واتس'], ['مشاركة المنصة', 'الرابط ورمز QR', '#/share', 'share', '']]) if (!conf().me?.hide?.includes(h.split('#/me/')[1])) add('page', i, t, s, h, x);
  for (const p of conf().pages || []) if (p.id && p.title && !p.off) add('page', 'summary', p.title, 'من المنصة', `#/page/${p.id}`, String(p.body || '').slice(0, 200));
  for (const g of c.grades) {
    const gn = gradeName(g); add('study', 'layers', gn, `${g.subjects.length} مواد`, `#/class/${g.id}`, '', 1.1);
    for (const k of g.subjects) { const n = c.subjects[k].name, u = bank.grades[g.id]?.[k]?.u || []; add('study', k, n, gn, `#/class/${g.id}/subject/${k}`, 'كتاب ملزمه درس', 1.05); add('quiz', 'check', `اختبار ${n}`, gn, `#/quiz/${g.id}/${k}`, '', 0.95); u.forEach(([id, t]) => add('quiz', 'target', t, `محور في ${n} · ${gn}`, `#/quiz/${g.id}/${k}/unit/${id}`, 'اختبار', 0.8)); }
  }
  for (const i of lib.items) { const g = c.grades.find((x) => x.id === i.grade); add('file', 'file', i.title, [types[i.type], c.subjects[i.subject]?.name, g && gradeName(g), i.source].filter(Boolean).join(' · '), /^https?:/.test(i.url) && !/google\.com/.test(i.url) ? `#/class/${i.grade}/subject/${i.subject}` : `#/read/${i.id}`, i.unit || '', 1.2); }
  index = L;
  // القبولات أكبر حجماً، فتُضاف بعد الظهور الأول
  index.more = import('./advisor.js').then(async (m) => {
    const D = await m.advisorData(), uni = new Map(), dep = new Map(), S = { central: 'حكومي', private: 'أهلي', kurdistan: 'كردستان' };
    for (const r of D.all) { const a = `${r.src}|${r.uni}`, b = `${r.src}|${norm(r.dep)}`; uni.set(a, { r, n: (uni.get(a)?.n || 0) + 1 }); if (r.dep) dep.set(b, { r, n: (dep.get(b)?.n || 0) + 1 }); }
    const to = (r, q) => `#/admissions/advisor/${r.src}/${encodeURIComponent(q)}`;
    uni.forEach(({ r, n }) => add('uni', 'university', r.uni, `${S[r.src]} · ${n} خياراً`, to(r, r.uni), 'جامعه كليه', 1)); dep.forEach(({ r, n }) => add('uni', 'target', r.dep, `قسم ${S[r.src]} · ${n > 1 ? `متاح في ${n} مواضع` : r.uni}`, to(r, r.dep), 'قسم كليه جامعه', 0.9));
  }).catch((e) => console.warn('search', e));
  return index;
}
export function find(list, q, kind = 'all') {
  let t = words(q); const f = t.filter((w) => !STOP.has(w)); if (f.length) t = f; if (!t.length) return [];
  return list.map((e) => ({ e, s: kind === 'all' || e.kind === kind ? match(e, t) : 0 })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map((r) => r.e);
}

let dlg = null;
export async function openSearch() {
  if (dlg?.open) return; if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'find'; dlg.setAttribute('aria-label', 'بحث في كل الموقع'); document.body.append(dlg); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); }
  let kind = 'all', max = 24, at = -1, hits = [];
  dlg.innerHTML = `<form class="find-top" role="search">${icon('search')}<input id="fq" type="search" autocomplete="off" enterkeyhint="search" placeholder="مادة، ملزمة، صف، جامعة…" aria-label="كلمة البحث" aria-controls="fr"><button type="button" class="btn icon" data-x aria-label="إغلاق البحث">${icon('close')}</button></form><div class="scroll-x"><div class="seg" role="group" aria-label="نوع النتائج">${KINDS.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === 'all'}">${t}</button>`).join('')}</div></div><div id="fr" class="find-list"></div>`;
  dlg.showModal(); play('tap'); const $ = (s) => dlg.querySelector(s), input = $('#fq'), out = $('#fr'); input.focus(); const list = await buildIndex();
  const suggest = async () => { const c = await getCatalog(), g = c.grades.find((x) => x.id === local.get('grade')), S = g ? [`رياضيات ${g.name}`, 'ملازم'] : ['رياضيات السادس', 'ملازم']; out.innerHTML = `<p class="hint">جرّب مثلاً</p><div class="row">${[...S, 'صيدلة', 'جامعة بغداد', 'نتائج السادس', 'انكليزي الثالث المتوسط'].map((t) => `<button type="button" class="btn small" data-try="${esc(t)}">${esc(t)}</button>`).join('')}</div>`; };
  const draw = () => {
    const q = input.value.trim(); at = -1; if (!q) { hits = []; suggest(); return; } hits = find(list, q, kind);
    out.innerHTML = hits.length ? `<p class="hint" role="status">${hits.length.toLocaleString('en-US')} نتيجة</p>${hits.slice(0, max).map((e) => `<a class="hit" href="${esc(e.href)}">${icon(e.ico)}<span><b dir="auto">${esc(e.title)}</b><small>${esc(e.sub)}</small></span></a>`).join('')}${hits.length > max ? '<button type="button" class="btn small" data-more>المزيد</button>' : ''}` : `<div class="empty"><b>لا نتائج لـ «${esc(q)}»</b><p>جرّب كلمة أقصر أو نوعاً آخر.</p></div>`;
  };
  let t = 0; input.oninput = () => { clearTimeout(t); max = 24; t = setTimeout(draw, 90); }; $('[data-x]').onclick = () => dlg.close();
  dlg.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { kind = b.dataset.k; dlg.querySelectorAll('[data-k]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }; });
  out.onclick = (e) => { const s = e.target.closest('[data-try]'), a = e.target.closest('a.hit'); if (s) { input.value = s.dataset.try; draw(); input.focus(); } else if (a) { play('tap'); dlg.close(); } else if (e.target.closest('[data-more]')) { max += 40; draw(); } };
  const move = (d) => { const l = [...out.querySelectorAll('a.hit')]; if (!l.length) return; at = (at + d + l.length) % l.length; l.forEach((x, i) => x.classList.toggle('on', i === at)); l[at].scrollIntoView({ block: 'nearest' }); };
  $('form').onsubmit = (e) => { e.preventDefault(); clearTimeout(t); if (at < 0) draw(); (out.querySelector('a.hit.on') || out.querySelector('a.hit'))?.click(); }; input.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); } };
  draw(); list.more?.then(() => { if (dlg.open && input.value.trim()) draw(); });
}
