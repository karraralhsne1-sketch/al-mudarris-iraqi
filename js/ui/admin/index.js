import { esc, getCatalog, getLibrary, gradeName, loadJSON, local } from '../../data/store.js';
import { icon } from '../icons.js';
import { ageText, fetchNews, freshness, when } from '../news.js';
import { empty, field, loading, toast } from '../parts.js';
import { spaceHTML } from '../space.js';
import { expiry, history, lastRun, login, read, session } from './api.js';
import { draft } from './draft.js';
import { LIB, QUIZ, btn, input, jump, saving } from './kit.js';
import { FORMS, NAMES, fieldId } from './schema.js';
import { actionName, steps } from './system.js';

// أقسام اللوحة: [المعرّف، الأيقونة، الاسم، الوصف]
export const GROUPS = [
  ['المركز', [['', 'grid', 'مركز الإدارة', '']]],
  ['المحتوى', [['files', 'book', 'الكتب والملازم', 'رفع الملفات وتعديلها وتثبيتها ومسوداتها'], ['bank', 'check', 'بنك الأسئلة', 'أسئلتك والأسئلة الأصلية لكل صف ومادة'], ['results', 'chart', 'روابط النتائج', 'رابط لكل سنة ودور مع إعلانه الرسمي'], ['admissions', 'university', 'بيانات القبول', 'استيراد الحدود الدنيا مع مصدرها'], ['news', 'news', 'الأخبار', 'حداثة الجلب، والتثبيت والإخفاء'], ['pages', 'summary', 'الصفحات الخاصة', 'صفحات تكتبها أنت وتنشرها']]],
  ['واجهة الموقع', [['home', 'home', 'الصفحة الرئيسية', 'النص والزر والمداخل وما يظهر فيها'], ['look', 'palette', 'المظهر والصوت', 'درجة البنفسجي والافتتاح والجودة والموسيقى'], ['sections', 'sliders', 'الأقسام والتنقل', 'أسماء الأقسام وظهورها وإيقافها مؤقتاً'], ['notices', 'megaphone', 'الإعلانات', 'إعلان بتاريخ بداية ونهاية'], ['links', 'send', 'البوت والتواصل', 'معرّف البوت وحساباتك']]],
  ['الطلاب والدراسة', [['grades', 'layers', 'الصفوف والمواد', 'مواد كل صف وأسماؤها ووصفها'], ['students', 'user', 'مساحة الطالب', 'رسالة وهدف أسبوعي وأقسام ظاهرة'], ['exams', 'calendar', 'مواعيد الامتحانات', 'عد تنازلي مع رابط الإعلان'], ['quiz', 'target', 'إعدادات الاختبار', 'عدد أسئلة كل نوع']]],
  ['النظام', [['health', 'shield', 'صحة الموقع', 'فحص الملفات والروابط والنشر'], ['history', 'restore', 'السجل والنسخ', 'استرجاع أي نسخة أو تنزيلها'], ['access', 'users', 'الصلاحيات', 'من يدخل ومن عدّل']]],
];
const ALLTABS = GROUPS.flatMap(([, l]) => l), LOADERS = { files: () => import('./files.js'), bank: () => import('./bank.js'), news: () => import('./feeds.js'), results: () => import('./feeds.js'), admissions: () => import('./feeds.js'), grades: () => import('./grades.js'), health: () => import('./system.js'), history: () => import('./system.js'), access: () => import('./system.js') };
let who = '', seen = {};

export async function adminScreen({ tab = '' } = {}) {
  const t = ALLTABS.find(([k]) => k === tab) || ALLTABS[0];
  return {
    title: t[0] ? `${t[2]} — لوحة الإدارة` : 'لوحة الإدارة', html: `<div class="admin">${loading()}</div>`,
    async mount(el) {
      const box = el.querySelector('.admin'); if (!session.get()) { gate(box, t); return; }
      try { if (!who) { who = await login(session.get()); await draft.load(); } panel(box, t); } catch (e) { who = ''; if (e.status !== 0) session.clear(); gate(box, t, e.message); }
    },
  };
}

function gate(box, t, error = '') {
  document.documentElement.classList.remove('is-admin');
  box.innerHTML = `<section class="col gate-in"><form class="glass panel stack"><span class="badge">${icon('shield')}</span><header><h1 tabindex="-1">لوحة الإدارة</h1><p class="lead">الدخول للمالك ومن يسمح له فقط.</p></header>${field('مفتاح الدخول', 'k', input('k', 'github_pat_…', 'type="password" dir="ltr" required'))}
    <label class="check"><input type="checkbox" id="keep"><span>تذكرني على هذا الجهاز. لا تفعّله على جهاز غيرك.</span></label><p class="feedback bad" role="alert">${esc(error)}</p><button class="btn primary wide">${icon('lock')}<span>دخول</span></button></form>
    <details class="glass panel"><summary>كيف أحصل على مفتاح؟</summary>${steps}</details></section>`;
  const f = box.querySelector('form'), b = f.querySelector('.btn'), out = f.querySelector('.feedback');
  f.onsubmit = async (e) => {
    e.preventDefault(); const k = f.k.value.trim(); if (!k) return; b.disabled = true; out.textContent = '';
    try { who = await login(k); session.set(k, f.keep.checked); f.k.value = ''; await draft.load(); panel(box, t); } catch (x) { who = ''; out.textContent = x.message; b.disabled = false; }
  };
}

function panel(box, [id, ico, title, text]) {
  document.documentElement.classList.add('is-admin');
  box.innerHTML = spaceHTML({ base: '#/admin', id, label: 'أقسام لوحة الإدارة', groups: GROUPS.map(([g, l]) => [g, l.map(([k, i, n]) => [k, i, n, badge(k)])]), title: id ? title : '', text: id ? text : '', cls: 'ctl', top: `<button type="button" class="rail-btn" aria-expanded="false">${icon(ico)}<span>${title}</span>${icon('list')}</button>`, body: '<div id="adm-body" class="stack"></div><div class="glass savebar" id="pub" hidden></div>' });
  const body = box.querySelector('#adm-body'), rail = box.querySelector('.rail'), rb = box.querySelector('.rail-btn'), alive = () => body.isConnected; body.innerHTML = loading();
  { const a = rail.querySelector('[aria-current]'), n = a.offsetTop - rail.clientHeight / 2; if (n > 0) rail.scrollTop = n; }
  rb.onclick = () => { const on = rail.classList.toggle('open'); rb.setAttribute('aria-expanded', on); };
  const run = async () => { try { const fn = !id ? overview : FORMS[id] ? async (b) => { const { settings } = await import('./form.js'); body.redraw = await settings(b, id); } : (await LOADERS[id]())[id]; body.redraw = null; await fn(body, alive); } catch (e) { if (!alive()) return; console.warn(e); if (e.status === 401) { session.clear(); who = ''; gate(box, [id, ico, title, text], e.message); return; } body.innerHTML = empty('info', 'تعذر الفتح', esc(e.message), btn('data-r', 'refresh', 'إعادة المحاولة')); body.querySelector('[data-r]').onclick = run; } };
  // لا يضيع عمل لم يُحفظ: الأسئلة تُحفظ من زرها، وبقية الإعدادات مسودة دائمة
  const guard = (e) => { if (!alive()) { document.removeEventListener('click', guard, true); return; } if (body.dataset.dirty && e.target.closest('a[href^="#/"]') && !confirm('لديك أسئلة لم تُنشر. هل تتركها؟')) { e.preventDefault(); e.stopPropagation(); } }; document.addEventListener('click', guard, true);
  publishBar(box.querySelector('#pub'), body, run); run();
}
const badge = (k) => { const n = k === 'files' ? seen.files : k === 'bank' ? seen.qs : ''; return n ? String(n) : ''; };

// ——— شريط النشر: يجمع كل ما تغيّر في الإعدادات
function publishBar(bar, body, run) {
  const paint = () => {
    if (!bar.isConnected) { off(); return; } const names = [...new Set(draft.keys().map((k) => NAMES[k]).filter(Boolean))]; bar.hidden = !draft.dirty; if (bar.hidden) return;
    if (!bar.firstChild) bar.innerHTML = `<p><b>تغييرات لم تُنشر</b><small></small></p><span class="row">${btn('data-p="drop" aria-label="تجاهل التغييرات"', 'restore', 'تجاهل', 'small')}${btn('data-p="look" aria-label="معاينة قبل النشر"', 'eye', 'معاينة', 'small')}${btn('data-p="go"', 'upload', 'نشر', 'primary small')}</span>`; bar.querySelector('small').textContent = names.join('، ');
  };
  bar.onclick = async (e) => {
    const b = e.target.closest('[data-p]'); if (!b) return; const a = b.dataset.p;
    if (a === 'look') { local.set('preview', draft.cur); window.open(`${location.pathname}?preview=1#/`, '_blank'); return; }
    if (a === 'drop') { if (confirm('تجاهل كل التغييرات غير المنشورة؟')) { draft.drop(); if (body.redraw) body.redraw(); else run(); } return; }
    if (await saving(b, bar.querySelector('small'), () => draft.publish(draft.keys().join(',')))) toast('نُشرت التغييرات. تظهر للطلاب خلال دقيقة أو دقيقتين');
  };
  const off = draft.onChange(paint); paint();
}

// ——— مركز الإدارة
const QUICK = [['files', 'upload', 'رفع ملزمة'], ['bank', 'plus', 'سؤال جديد', 'q'], ['notices', 'megaphone', 'إعلان جديد', 'notices'], ['exams', 'calendar', 'موعد امتحان', 'exams'], ['results', 'chart', 'رابط نتائج']];
async function overview(body, alive) {
  const [c, L, Q, N, run, base, idx, log] = await Promise.all([getCatalog(), read(LIB), read(QUIZ), fetchNews().catch(() => null), lastRun(), getLibrary(), loadJSON('bank/index.json'), history(6).catch(() => [])]); if (!alive()) return;
  const S = draft.cur, items = L?.items || [], live = items.filter((i) => !i.draft), qs = Object.values(Q?.banks || {}).flatMap(Object.values).reduce((n, b) => n + (b.questions?.length || 0), 0), drafts = items.length - live.length, al = []; seen = { files: items.length, qs };
  const f = N && freshness(N.items, N.status, +S.newsDays || 7), exp = expiry(), days = exp ? Math.ceil((new Date(exp.replace(' UTC', 'Z').replace(' ', 'T')) - Date.now()) / 864e5) : null, off = Object.keys(S.closed || {}).length;
  if (!f) al.push(['alert', 'تعذر فحص الأخبار', 'ملف الأخبار لا يفتح.', 'news']); else { if (f.sync === 'failed') al.push(['alert', 'آخر محاولة لجلب الأخبار فشلت', esc(f.error || 'تعذر الوصول إلى تيليجرام.'), 'news']); if (f.sync === 'stopped') al.push(['alert', 'توقف الجلب التلقائي', `آخر فحص ${when(f.checked)}. قد يكون GitHub أوقف الجدولة.`, 'news']); if (f.stale) al.push([f.sync === 'ok' ? 'info' : 'alert', `قناة الوزارة على تيليجرام متوقفة ${ageText(f.age).replace('قبل', 'منذ')}`, f.sync === 'ok' ? (f.press ? `الجلب يعمل، وآخر خبر من الوكالات ${when(f.press)}.` : 'الجلب يعمل، والقناة الرسمية نفسها لم تنشر.') : 'راجع حالة المصادر.', 'news']); }
  if (run?.status === 'completed' && !['success', 'cancelled'].includes(run.conclusion)) al.push(['alert', 'آخر نشر لم يكتمل', `<a href="${esc(run.html_url)}" target="_blank" rel="noopener">افتح السبب في GitHub</a>`, 'health']);
  if (days !== null && days < 14) al.push(['key', `مفتاحك ينتهي خلال ${days} يوماً`, 'أنشئ مفتاحاً جديداً قبل ذلك.', 'access']); if (off) al.push(['info', off > 1 ? `${off} أقسام متوقفة مؤقتاً` : 'قسم متوقف مؤقتاً', 'الطلاب لا يرون محتواها الآن.', 'sections']); if (drafts) al.push(['info', `${drafts} ملف مسودة`, 'لا يراها الطلاب حتى تنشرها.', 'files', { state: 'draft' }]);
  const st = !run ? ['—', 'حالة النشر غير متاحة'] : run.status !== 'completed' ? ['قيد النشر', 'تظهر التغييرات بعد قليل'] : run.conclusion === 'success' ? ['يعمل', `آخر نشر ${when(run.updated_at)}`] : run.conclusion === 'cancelled' ? ['يعمل', 'استُبدل آخر نشر بأحدث منه'] : ['فشل آخر نشر', when(run.updated_at)];
  const has = c.grades.filter((g) => live.some((i) => i.grade === g.id)).length, all = [...new Map(Object.values(idx.grades).flatMap(Object.values).map((x) => [x.f, x.n || 0])).values()].reduce((n, x) => n + x, 0), cell = (g, t) => live.filter((i) => i.grade === g && i.type === t).length, own = (g) => Object.values(Q?.banks?.[g] || {}).reduce((a, b) => a + (b.questions?.length || 0), 0), lvl = (n) => (n > 9 ? 4 : n > 4 ? 3 : n > 1 ? 2 : n);
  body.innerHTML = `<section class="glass idcard ctl-id"><div class="id-mark"><b>ش</b></div><div class="id-main"><p class="eyebrow">مركز الإدارة</p><h1 tabindex="-1">أهلاً <bdi>${esc(who)}</bdi></h1><p>${st[0] === 'يعمل' ? 'الموقع يعمل' : st[0]} · ${esc(st[1])}</p></div><div class="row"><a class="btn small" href="#/">${icon('home')}<span>الموقع</span></a>${btn('data-out', 'close', 'خروج', 'small')}</div>
      <div class="ctl-find"><label class="sr" for="c-find">ابحث عن إعداد</label><span>${icon('search')}</span><input id="c-find" type="search" autocomplete="off" placeholder="ابحث عن أي إعداد: موسيقى، عنوان، امتحان…"><div class="glass" id="c-hits" hidden></div></div></section>
    <div class="quicks">${QUICK.map(([k, i, t, a]) => `<a class="glass" href="#/admin/${k}" ${a ? `data-add="${a}"` : ''}>${icon(i)}<span>${t}</span></a>`).join('')}</div>
    <div class="stats"><a class="glass" href="#/admin/files"><small>ملفات منشورة</small><b>${live.length}</b><small>${drafts ? `${drafts} مسودة` : 'لا مسودات'}</small></a><a class="glass" href="#/admin/bank"><small>أسئلة من إضافتك</small><b>${qs.toLocaleString('en-US')}</b><small>${all ? `والأصلية ${all.toLocaleString('en-US')}` : ''}</small></a><a class="glass" href="#/admin/news"><small>آخر خبر رسمي</small><b class="txt">${f ? ageText(f.age) : '—'}</b><small>${f?.sync === 'ok' ? 'الجلب يعمل' : 'راجع الجلب'}</small></a><a class="glass" href="#/admin/files"><small>صفوف فيها ملفات</small><b>${has}<i>/${c.grades.length}</i></b><span class="meter ${has === c.grades.length ? '' : 'mid'}"><i style="width:${Math.round((has / c.grades.length) * 100)}%"></i></span></a></div>
    <div class="duo"><section class="glass panel stack"><h2>${icon('alert')}يحتاج انتباهك</h2>${al.length ? `<ul class="recent">${al.map(([ic, t, d, go, flt]) => `<li><div class="it">${icon(ic)}<span><b>${t}</b><small>${d}</small></span><a class="link go" href="#/admin/${go}" ${flt ? `data-flt='${JSON.stringify(flt)}'` : ''}>فتح</a></div></li>`).join('')}</ul>` : `<p class="notice ok">${icon('check2')}<span>لا يوجد شيء معلّق. كل الأقسام تعمل.</span></p>`}</section>
      <section class="glass panel stack"><div class="row between"><h2>${icon('clock')}آخر التعديلات</h2><a class="link" href="#/admin/history">السجل</a></div>${log.length ? `<ul class="recent">${log.slice(0, 5).map((h) => `<li><div class="it"><span><b>${esc(actionName(h.commit.message))}</b><small><bdi>${esc(h.author?.login || h.commit.author?.name || '')}</bdi> · ${when(h.commit.author?.date)}</small></span></div></li>`).join('')}</ul>` : '<p class="lead">لا توجد تعديلات بعد.</p>'}</section></div>
    <section class="glass panel stack"><h2>${icon('grid')}خريطة المحتوى</h2><p class="hint">عدد ملفاتك وأسئلتك لكل صف. اضغط الخانة لفتحها أو الإضافة إليها.</p><div class="matrix-w"><table class="matrix"><thead><tr><th scope="col">الصف</th>${base.types.map((t) => `<th scope="col">${esc(t.name)}</th>`).join('')}<th scope="col">أسئلتك</th></tr></thead><tbody>${c.grades.map((g) => `<tr><th scope="row">${esc(gradeName(g))}</th>${base.types.map((t) => { const n = cell(g.id, t.id); return `<td><a class="l${lvl(n)}" href="#/admin/files" data-flt='{"grade":"${g.id}","type":"${t.id}"}' aria-label="${esc(gradeName(g))}، ${esc(t.name)}: ${n}">${n || '·'}</a></td>`; }).join('')}<td><a class="l${lvl(Math.ceil(own(g.id) / 5))}" href="#/admin/bank" data-flt='{"grade":"${g.id}"}' aria-label="${esc(gradeName(g))}، أسئلتك: ${own(g.id)}">${own(g.id) || '·'}</a></td></tr>`).join('')}</tbody></table></div></section>
    <section class="only-m">${GROUPS.slice(1).map(([g, l]) => `<h2>${g}</h2><div class="grid2">${l.map(([k, i, t, d]) => `<a class="glass tile" href="#/admin/${k}"><span class="badge">${icon(i)}</span><span class="tile-text"><b>${t}</b><small>${d}</small></span></a>`).join('')}</div>`).join('')}</section>`;
  body.querySelector('[data-out]').onclick = () => { if (draft.dirty && !confirm('لديك تغييرات لم تُنشر. تبقى محفوظة على هذا الجهاز. هل تخرج؟')) return; session.clear(); who = ''; document.documentElement.classList.remove('is-admin'); dispatchEvent(new Event('shid:reload')); toast('خرجت من لوحة الإدارة'); };
  body.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#/admin"]'); if (!a) return; if (a.dataset.flt) jump.filter = JSON.parse(a.dataset.flt); if (a.dataset.add) jump.add = a.dataset.add; if (a.dataset.focus) jump.focus = a.dataset.focus; });
  finder(body.querySelector('#c-find'), body.querySelector('#c-hits'));
}
// البحث في كل الإعدادات بأسمائها
async function finder(inp, out) {
  const { find, words } = await import('../search.js'), L = [], add = (t, s, tab, focus = '') => L.push({ t, s, tab, focus, kind: 'set', k: 1, w: words(t), x: words(s) });
  for (const [k, , t, d] of ALLTABS) if (k) add(t, d, k); for (const [tab, S] of Object.entries(FORMS)) for (const [g, h, fs] of S.groups) for (const f of fs) { const n = ALLTABS.find(([k]) => k === tab)[2]; add(f.l, `${n} · ${g} ${f.h || h || ''}`, tab, fieldId(f)); (f.of || []).forEach((o) => { if (['set', 'order'].includes(f.t)) add(f.t === 'order' ? o[2] : o[1], `${n} · ${g}`, tab, fieldId(f)); }); }
  const draw = () => { const l = find(L, inp.value).slice(0, 7); out.hidden = !inp.value.trim(); out.innerHTML = l.length ? l.map((e) => `<a class="hit" href="#/admin/${e.tab}" data-focus="${e.focus}"><span><b>${e.t}</b><small>${esc(e.s.slice(0, 70))}</small></span></a>`).join('') : '<p class="hint">لا يوجد إعداد بهذا الاسم.</p>'; };
  inp.oninput = draw; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); out.querySelector('a')?.click(); } if (e.key === 'Escape') { inp.value = ''; draw(); } };
}
