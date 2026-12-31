import { SITE_URL } from '../config.js';
import { findQuestion, loadBank } from '../data/bank.js';
import { conf, esc, getCatalog, getLibrary, getSettings, gradeName, loadJSON, tgBlocked } from '../data/store.js';
import { DAYS, GOALS, TAGS, TASKS, accuracy, buildPlan, commit, dayIndex, mastery, me, merge, pack, setMarks, setProfile, streak, today, unpack, weekAnswers, weekDays, weekId, wipe, wrongCount } from '../data/student.js';
import { icon } from './icons.js';
import { copy, empty, field, options, segmented, toast, tgNote, waShare } from './parts.js';
import { fileTile } from './files.js';
import { meter } from './quiz.js';
import { dateName, heat, ring, trend, weekBars } from './charts.js';
import { spaceHTML, spaceMount } from './space.js';

const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'الآن' : m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : `قبل ${Math.round(m / 1440)} يوم`; };
const KIND = { subject: 'book', file: 'file', quiz: 'check' }, MODES = { short: 'قصير', full: 'شامل', unit: 'محور', errors: 'إعادة أخطاء' };
export function resumeCard() { const l = me().last; return l ? `<a class="glass tile accent resume" href="${esc(l.path)}"><span class="badge">${icon(KIND[l.kind] || 'play')}</span><span class="tile-text"><small>أكمل من حيث توقفت</small><b>${esc(l.title)}</b><small>${esc(l.sub || '')} · ${ago(l.at)}</small></span><span class="go">${icon('arrow')}</span></a>` : ''; }

// ——— أقسام مساحة الطالب
const SECS = [
  ['متابعتي', [['', 'grid', 'نظرة عامة'], ['plan', 'calendar', 'خطتي'], ['subjects', 'book', 'موادي']]],
  ['أدائي', [['tests', 'trophy', 'اختباراتي'], ['level', 'target', 'مستواي'], ['errors', 'refresh', 'أخطائي']]],
  ['مكتبتي', [['files', 'bookmark', 'ملفاتي'], ['uni', 'university', 'قبولي'], ['log', 'clock', 'نشاطي']]],
  ['حسابي', [['sync', 'send', 'النقل والمزامنة'], ['setup', 'settings', 'الإعدادات']]],
];
const shell = async (id, title, text, body, mount) => { const hide = (await getSettings()).me?.hide || [], groups = SECS.map(([g, l]) => [g, l.filter(([k]) => !hide.includes(k) || !k)]).filter(([, l]) => l.length); return { title: id ? title : 'مساحة الطالب', html: spaceHTML({ base: '#/me', id, label: 'أقسام مساحة الطالب', groups, title, text, body, cls: 'me' }), mount: async (el) => { spaceMount(el); await mount?.(el); } }; };
const box = (ico, title, body, more = '', cls = '') => `<section class="glass panel stack ${cls}"><div class="row between"><h2>${icon(ico)}${title}</h2>${more}</div>${body}</section>`;
const off = (k) => !!conf().me?.hide?.includes(k); // قسم أخفته الإدارة: لا رابط إليه من أي بطاقة
const more = (href, t) => off(href.split('/')[2]) ? '' : `<a class="link" href="${href}">${t}${icon('arrow')}</a>`;
const reload = () => dispatchEvent(new CustomEvent('shid:reload'));

// بيانات مشتركة: الصف، المواد، والمحاور مع مستواها الفعلي
async function ctx() {
  const s = me(), [c, lib, idx, set] = await Promise.all([getCatalog(), getLibrary(), loadJSON('bank/index.json'), getSettings()]), g = c.grades.find((x) => x.id === s.profile.grade); if (!g) return null;
  const subs = (s.profile.subjects.length ? s.profile.subjects : g.subjects).filter((k) => g.subjects.includes(k)), units = [];
  for (const k of subs) { let u = (idx.grades[g.id]?.[k]?.u || []).map(([id, n]) => [id, n]); if (Object.keys(s.stats).some((q) => q.startsWith(`${g.id}|${k}|a`))) { try { u = (await loadBank(g.id, k)).units.map((x) => [x.id, x.name]); } catch { /* نكتفي بالفهرس */ } } u.forEach(([id, name]) => units.push({ k, id, name, ...mastery(g.id, k, id) })); }
  const per = subs.map((k) => { const l = units.filter((u) => u.k === k), t = l.filter((u) => u.n > 0), j = l.filter((u) => ['strong', 'mid', 'weak'].includes(u.tag)), last = s.tests.find((x) => x.grade === g.id && x.subject === k); return { k, name: c.subjects[k].name, units: l, tried: t.length, cover: Math.round((t.length / Math.max(1, l.length)) * 100), pct: j.length ? Math.round(j.reduce((a, u) => a + u.pct, 0) / j.length) : null, last, files: lib.items.filter((i) => i.grade === g.id && i.subject === k).length, wrong: Object.keys(s.wrong[`${g.id}|${k}`] || {}).length }; });
  const judged = units.filter((u) => ['strong', 'mid', 'weak'].includes(u.tag)), weak = judged.filter((u) => u.tag !== 'strong').sort((a, b) => a.pct - b.pct), strong = judged.filter((u) => u.tag === 'strong').sort((a, b) => b.pct - a.pct), tried = units.filter((u) => u.n > 0).length;
  return { s, c, lib, g, set, subs, units, per, judged, weak, strong, tried, prog: Math.round((tried / Math.max(1, units.length)) * 100), goal: s.goal || +set.me?.goal || 40 };
}
const tagOf = (p) => (p === null ? 'new' : p >= 75 ? 'strong' : p >= 50 ? 'mid' : 'weak');
const uLine = (x, u) => `<a class="unit" href="#/quiz/${x.g.id}/${u.k}/unit/${u.id}"><span><b dir="auto">${esc(u.name)}</b><small>${esc(x.c.subjects[u.k].name)} · ${TAGS[u.tag]}${u.pct === null || u.tag === 'few' ? '' : ` · ${u.pct}٪`}</small></span>${meter(u.tag === 'few' ? null : u.pct, u.tag)}</a>`;
const testRow = (x, t) => `<li><a href="#/quiz/${esc(t.grade)}/${esc(t.subject)}">${icon(t.subject)}<span class="tile-text"><b>${esc(x.c.subjects[t.subject]?.name || '')}</b><small>${MODES[t.mode] || ''} · ${ago(t.at)}</small></span><strong class="big">${t.score}<small> من ${t.total}</small></strong></a></li>`;
// أقرب امتحان: تاريخ الطالب أولاً، ثم ما يعلنه المالك لصفه مع مصدره. لا نفترض موعداً.
const daysLeft = (d) => Math.max(0, Math.round((new Date(`${d}T12:00:00`) - new Date(`${today()}T12:00:00`)) / 864e5));
// أقرب امتحان: موعد الطالب نفسه أولاً، ثم المواعيد التي يعلنها المالك لصفه
export function examOf(set, grade) { const p = me().profile.exam, l = (set.exams || []).filter((e) => e?.date >= today() && e.title && !e.off && (!e.grades?.length || e.grades.includes(grade))).sort((a, b) => a.date.localeCompare(b.date)), e = p && p >= today() ? { title: 'امتحاني', date: p } : l[0]; return e ? { ...e, days: daysLeft(e.date) } : null; }
const nextExam = (x) => examOf(x.set, x.g.id);
const task = (x, i) => `<div class="task ${i.done ? 'done' : ''}"><label class="check"><input type="checkbox" data-task="${esc(i.id)}" ${i.done ? 'checked' : ''}><span>${i.task === 'custom' ? esc(i.text) : `${esc(x.c.subjects[i.subject]?.name || '')} — ${TASKS[i.task] || ''}`}</span></label>${i.task === 'custom' ? `<button class="btn icon mini" data-drop="${esc(i.id)}" aria-label="حذف المهمة">${icon('close')}</button>` : `<a class="btn icon mini" href="${i.task === 'study' ? `#/class/${x.g.id}/subject/${esc(i.subject)}` : `#/quiz/${x.g.id}/${esc(i.subject)}`}" aria-label="افتح ${esc(x.c.subjects[i.subject]?.name || '')}">${icon('arrow')}</a>`}</div>`;
function bindTasks(el) {
  const p = me().plan;
  el.querySelectorAll('[data-plan]').forEach((b) => { b.onclick = async () => { if (p.week === weekId() && p.items.some((i) => i.done) && !confirm('إعادة التوزيع تلغي علامات الإنجاز. هل تتابع؟')) return; await buildPlan(); reload(); }; });
  el.querySelectorAll('[data-task]').forEach((b) => { b.onchange = () => { const i = p.items.find((q) => q.id === b.dataset.task); i.done = b.checked; b.closest('.task').classList.toggle('done', b.checked); commit(true); el.querySelectorAll('[data-done]').forEach((n) => { const l = p.items; n.textContent = `${l.filter((q) => q.done).length} من ${l.length} منجزة`; }); }; });
  el.querySelectorAll('[data-drop]').forEach((b) => { b.onclick = () => { p.items = p.items.filter((q) => q.id !== b.dataset.drop); commit(true); b.closest('.task').remove(); }; });
  const f = el.querySelector('.add-task'); if (f) f.onsubmit = (e) => { e.preventDefault(); const v = f.t.value.trim(); if (!v) return; if (p.week !== weekId()) { p.week = weekId(); p.items = []; } p.items.push({ id: `c${Date.now()}`, day: +(f.d?.value ?? dayIndex()), task: 'custom', text: v, done: false }); commit(true); reload(); };
}
const planOK = (s) => s.plan.week === weekId() && s.plan.items.length;
const makePlan = '<button class="btn primary" data-plan>' + icon('calendar') + '<span>أنشئ خطة هذا الأسبوع</span></button>';

// ——— ١ نظرة عامة
async function homeSec() {
  const x = await ctx(); if (!x) return setupSec(); const { s } = x, n = weekAnswers(), ex = nextExam(x), acc = accuracy(), d0 = dayIndex(), t = s.tests[0], lastSub = s.recent.find((r) => r.kind === 'subject'), lastFile = s.recent.find((r) => r.kind === 'file'), wc = wrongCount(), stage = x.c.stages.find((q) => q.id === x.g.stage), favs = s.fav.length;
  const day = planOK(s) ? s.plan.items.filter((i) => i.day === d0) : null, name = s.profile.name, row = (ico, label, r, none) => `<li>${r ? `<a href="${esc(r.path)}">` : '<div class="it">'}${icon(ico)}<span class="tile-text"><small>${label}</small><b>${r ? esc(r.title) : none}</b>${r ? `<small>${esc(r.sub || '')} · ${ago(r.at)}</small>` : ''}</span>${r ? `<span class="go">${icon('arrow')}</span></a>` : '</div>'}</li>`;
  const secs = [['plan', 'calendar', 'خطتي', planOK(s) ? `${s.plan.items.filter((i) => !i.done).length} مهام متبقية` : 'لم تُنشأ بعد'], ['subjects', 'book', 'موادي', `${x.subs.length} مواد`], ['tests', 'trophy', 'اختباراتي', `${s.tests.length} مكتملة`], ['level', 'target', 'مستواي', x.weak.length ? `${x.weak.length} محاور للمراجعة` : `${x.strong.length} نقاط قوة`], ['errors', 'refresh', 'أخطائي', wc ? `${wc} أسئلة للمراجعة` : 'لا أخطاء محفوظة'], ['files', 'bookmark', 'ملفاتي', `${favs} في المفضلة`], ['uni', 'university', 'قبولي', `${s.adm.saved.length} خيارات محفوظة`], ['log', 'clock', 'نشاطي', `${Object.keys(s.days).length} أيام مسجلة`]].filter(([k]) => !(x.set.me?.hide || []).includes(k));
  return shell('', '', '', `
    <section class="glass idcard"><div class="id-mark" aria-hidden="true"><b>${esc((name || 'ش').trim()[0])}</b></div><div class="id-main"><p class="eyebrow">مساحة الطالب</p><h1 tabindex="-1">${name ? esc(name) : 'مرحباً بك'}</h1><p>${esc(gradeName(x.g))} · ${esc(stage?.name || '')}</p></div>
      ${ex ? `<div class="id-exam"><b>${ex.days || 'اليوم'}</b><small>${ex.days ? 'يوماً على' : ''} ${esc(ex.title)}</small></div>` : `<a class="id-exam add" href="#/me/setup">${icon('calendar')}<small>أضف موعد امتحانك</small></a>`}
      <div class="id-subs">${x.per.map((p) => `<a href="#/class/${x.g.id}/subject/${p.k}">${icon(p.k)}${esc(p.name)}</a>`).join('')}</div></section>
    ${x.set.me?.message ? `<aside class="glass announce">${icon('megaphone')}<div><p>${esc(x.set.me.message)}</p></div></aside>` : ''}
    ${resumeCard() || `<a class="glass tile accent" href="#/class/${x.g.id}"><span class="badge">${icon('play')}</span><span class="tile-text"><b>ابدأ أول جلسة دراسة</b><small>افتح مادة من صفك، وسنتذكر أين توقفت</small></span><span class="go">${icon('arrow')}</span></a>`}
    <div class="kpis"><div class="glass">${ring(x.prog, 'التقدم')}<p><b>${x.tried} من ${x.units.length}</b><small>محاور اختبرت نفسك فيها</small></p></div><div class="glass">${ring(Math.min(100, Math.round((n / x.goal) * 100)), 'الهدف')}<p><b>${n} من ${x.goal}</b><small>إجابة هذا الأسبوع</small></p></div><div class="glass">${ring(acc, 'الدقة')}<p><b>${s.tests.length} اختباراً</b><small>${streak()} أيام متتالية</small></p></div></div>
    <div class="duo">
      ${box('calendar', 'مهام اليوم', day ? day.length ? `<div class="stack">${day.map((i) => task(x, i)).join('')}</div>` : '<p class="lead">لا مهام اليوم. وقت مناسب للراحة أو لإعادة أخطائك.</p>' : `<p class="lead">نوزّع موادك على أيام الأسبوع ونعطي الأضعف وقتاً أكثر.</p>${makePlan}`, planOK(s) ? more('#/me/plan', 'الخطة كاملة') : '')}
      ${box('target', 'يحتاج مراجعة', x.weak.length ? `<div class="units">${x.weak.slice(0, 3).map((u) => uLine(x, u)).join('')}</div>` : `<p class="lead">${x.judged.length ? 'لا توجد محاور ضعيفة الآن.' : 'أجب عن أربعة أسئلة على الأقل في أي محور لنعرف مستواك فيه.'}</p><a class="btn" href="#/tests/${x.g.id}">${icon('check')}<span>إلى الاختبارات</span></a>`, x.judged.length ? more('#/me/level', 'مستواي') : '')}
      ${box('chart', 'أسبوعك', weekBars(weekDays().map((d) => ({ d, v: s.ans[d]?.[0] || 0 }))), more('#/me/log', 'نشاطي'))}
      ${box('clock', 'آخر ما فتحته', `<ul class="recent">${row('book', 'آخر مادة', lastSub, 'لم تفتح مادة بعد')}<li>${t ? `<a href="${off('tests') ? '#/tests' : '#/me/tests'}">${icon('trophy')}<span class="tile-text"><small>آخر اختبار مكتمل</small><b>${esc(x.c.subjects[t.subject]?.name || '')} — ${MODES[t.mode] || ''}</b><small>${ago(t.at)}</small></span><strong class="big">${t.score}<small> من ${t.total}</small></strong></a>` : `<div class="it">${icon('trophy')}<span class="tile-text"><small>آخر اختبار مكتمل</small><b>لم تكمل اختباراً بعد</b></span></div>`}</li>${row('file', 'آخر ملف', lastFile, 'لم تفتح ملفاً بعد')}</ul>`)}
    </div>
    <nav class="only-m" aria-label="كل الأقسام"><h2>كل الأقسام</h2><div class="grid2">${secs.filter(([k]) => !x.set.me?.hide?.includes(k)).map(([k, i, t2, d]) => `<a class="glass tile" href="#/me/${k}"><span class="badge">${icon(i)}</span><span class="tile-text"><b>${t2}</b><small>${d}</small></span></a>`).join('')}</div></nav>
    <p class="notice">${icon('lock')}<span>تقدمك محفوظ على هذا الجهاز فقط ولا يراه أحد.</span></p>`, bindTasks);
}

// ——— ٢ الخطة
async function planSec() {
  const x = await ctx(); if (!x) return setupSec(); const { s } = x, ok = planOK(s), d0 = dayIndex(), done = s.plan.items.filter((i) => i.done).length;
  return shell('plan', 'خطة الأسبوع', 'تبدأ السبت وتنتهي الجمعة، والمادة الأضعف تأخذ حصتين.', ok ? `
    <div class="glass panel plan-top">${ring(Math.round((done / s.plan.items.length) * 100), 'منجز', 's')}<p><b data-done>${done} من ${s.plan.items.length} منجزة</b><small>أنشأناها من نتائج اختباراتك</small></p><button class="btn small" data-plan>${icon('refresh')}<span>إعادة التوزيع</span></button></div>
    <div class="week">${DAYS.map((d, i) => { const l = s.plan.items.filter((q) => q.day === i); return `<section class="glass day ${i === d0 ? 'now' : ''}"><h2>${d}${i === d0 ? '<small>اليوم</small>' : ''}</h2>${l.length ? l.map((q) => task(x, q)).join('') : '<p class="hint">بلا مهام</p>'}</section>`; }).join('')}</div>
    <form class="glass panel stack add-task"><h2>${icon('plus')}أضف مهمة</h2><div class="add-row"><input name="t" maxlength="80" aria-label="المهمة" placeholder="مثال: حل تمارين الفصل الثاني" required><select name="d" aria-label="اليوم">${options(DAYS.map((d, i) => [String(i), d]), String(d0))}</select><button class="btn primary"><span>إضافة</span></button></div></form>` : empty('calendar', s.plan.items.length ? 'انتهت خطة الأسبوع الماضي' : 'لا توجد خطة بعد', 'نوزّع موادك على الأيام خلال ثانية، ثم عدّلها كما تريد.', makePlan), bindTasks);
}

// ——— ٣ موادي
async function subjectsSec() {
  const x = await ctx(); if (!x) return setupSec();
  return shell('subjects', 'موادي', `${gradeName(x.g)} — ${x.subs.length} مواد اخترتها.`, `<div class="subs">${x.per.map((p) => `<article class="glass sub"><header><span class="badge">${icon(p.k)}</span><div><h2>${esc(p.name)}</h2><small>${p.pct === null ? 'لم يُحدد مستواك بعد' : `${TAGS[tagOf(p.pct)]} · ${p.pct}٪`}</small></div></header>
    <dl><div><dt>المحاور التي جرّبتها</dt><dd>${p.tried} من ${p.units.length}</dd></div>${meter(p.cover, 'strong')}<div><dt>آخر نتيجة</dt><dd>${p.last ? `${p.last.score} من ${p.last.total}` : '—'}</dd></div><div><dt>أخطاء للمراجعة</dt><dd>${p.wrong}</dd></div><div><dt>ملفات متاحة</dt><dd>${p.files}</dd></div></dl>
    <div class="row"><a class="btn small primary" href="#/quiz/${x.g.id}/${p.k}"><span>اختبر نفسك</span></a><a class="btn small" href="#/class/${x.g.id}/subject/${p.k}"><span>افتح المادة</span></a></div></article>`).join('')}</div><a class="btn" href="#/me/setup">${icon('settings')}<span>تعديل موادي</span></a>`);
}

// ——— ٤ اختباراتي
async function testsSec() {
  const x = await ctx(); if (!x) return setupSec(); const { s } = x, l = s.tests, pc = (t) => Math.min(100, Math.round((t.score / Math.max(1, t.total)) * 100)), open = Object.entries(s.runs).filter(([, r]) => r.i < r.ids.length).map(([k, r]) => ({ k: k.split('|'), r })).filter(({ k }) => x.c.subjects[k[1]]);
  const avg = l.length ? Math.round(l.reduce((a, t) => a + pc(t), 0) / l.length) : null, best = l.length ? Math.max(...l.map(pc)) : null, tr = l.slice(0, 12).reverse();
  return shell('tests', 'اختباراتي', 'كل اختبار أكملته ونتيجته، وما توقفت عنده.', `
    ${open.length ? box('play', 'لم تكتمل بعد', `<ul class="recent">${open.map(({ k, r }) => `<li><a href="#/quiz/${esc(k[0])}/${esc(k[1])}/run">${icon(k[1])}<span class="tile-text"><b>${esc(x.c.subjects[k[1]].name)}</b><small>السؤال ${r.i + 1} من ${r.ids.length}</small></span><span class="go">${icon('arrow')}</span></a></li>`).join('')}</ul>`) : ''}
    ${l.length ? `<div class="stats three"><div class="glass"><b>${l.length}</b><small>اختباراً مكتملاً</small></div><div class="glass"><b>${avg}٪</b><small>متوسط النتائج</small></div><div class="glass"><b>${best}٪</b><small>أفضل نتيجة</small></div></div>
    ${tr.length > 1 ? box('chart', `تطور آخر ${tr.length} اختباراً`, trend(tr.map((t) => ({ v: pc(t), t: `${x.c.subjects[t.subject]?.name || ''}، ${dateName(t.at)}` })))) : ''}
    ${box('list', 'السجل', `${field('المادة', 'mt-s', `<select id="mt-s">${options([['', 'كل المواد'], ...[...new Set(l.map((t) => t.subject))].map((k) => [k, x.c.subjects[k]?.name || k])], '')}</select>`)}<ul class="recent" data-l>${l.map((t) => testRow(x, t)).join('')}</ul>`)}` : empty('trophy', 'لم تكمل اختباراً بعد', 'ابدأ باختبار قصير من خمسة أسئلة. منه نعرف نقاط قوتك وما يحتاج مراجعة.', `<a class="btn primary" href="#/tests/${x.g.id}"><span>اختر مادة</span></a>`)}`,
  (el) => { const f = el.querySelector('#mt-s'); if (f) f.onchange = () => { el.querySelector('[data-l]').innerHTML = l.filter((t) => !f.value || t.subject === f.value).map((t) => testRow(x, t)).join(''); }; });
}

// ——— ٥ مستواي
async function levelSec() {
  const x = await ctx(); if (!x) return setupSec(); const few = x.units.filter((u) => u.tag === 'few'), fresh = x.units.filter((u) => u.n === 0), known = x.per.filter((p) => p.pct !== null).sort((a, b) => b.pct - a.pct);
  return shell('level', 'مستواي', 'محسوب من إجاباتك الفعلية: آخر 14 إجابة في كل محور، والسؤال المتقدم وزنه أكبر.', `
    ${x.judged.length ? `${box('chart', 'مستوى المواد', `<div class="hbars">${known.map((p) => `<a href="#/quiz/${x.g.id}/${p.k}"><span>${esc(p.name)}</span>${meter(p.pct, tagOf(p.pct))}<b>${p.pct}٪</b></a>`).join('')}</div>`)}
    <div class="duo">${box('target', 'يحتاج مراجعة', x.weak.length ? `<div class="units">${x.weak.map((u) => uLine(x, u)).join('')}</div>` : '<p class="lead">لا توجد محاور ضعيفة الآن.</p>')}${box('seal', 'نقاط القوة', x.strong.length ? `<div class="units">${x.strong.map((u) => uLine(x, u)).join('')}</div>` : '<p class="lead">تظهر هنا المحاور التي تتجاوز فيها 75٪.</p>')}</div>` : empty('target', 'لا توجد بيانات كافية', 'أجب عن أربعة أسئلة على الأقل في أي محور لتظهر نقاط القوة والضعف.', `<a class="btn primary" href="#/tests/${x.g.id}"><span>إلى الاختبارات</span></a>`)}
    ${few.length ? box('clock', 'إجابات قليلة للحكم', `<div class="units">${few.map((u) => uLine(x, u)).join('')}</div>`) : ''}
    ${fresh.length ? `<details class="glass panel errs"><summary><span class="badge">${icon('list')}</span><span class="tile-text"><b>محاور لم تختبرها</b><small>${fresh.length} محوراً في موادك</small></span></summary><div class="units">${fresh.map((u) => uLine(x, u)).join('')}</div></details>` : ''}`);
}

// ——— ٦ أخطائي
async function errorsSec() {
  const c = await getCatalog(), s = me(), rows = []; for (const [k, m] of Object.entries(s.wrong)) { const n = Object.keys(m).length, [g, sub] = k.split('|'), gr = c.grades.find((q) => q.id === g); if (n && gr?.subjects.includes(sub)) rows.push({ g, sub, gr, n }); }
  return shell('errors', 'سجل الأخطاء', 'كل سؤال أخطأت فيه يبقى هنا مع شرحه حتى تجيب عنه صحيحاً.', rows.length ? rows.map((r) => `<details class="glass panel errs" data-g="${r.g}" data-s="${r.sub}"><summary><span class="badge">${icon(r.sub)}</span><span class="tile-text"><b>${esc(c.subjects[r.sub].name)}</b><small>${esc(gradeName(r.gr))} · ${r.n} للمراجعة</small></span></summary><div class="stack"></div></details>`).join('') : empty('check', 'لا توجد أخطاء محفوظة', 'عندما تخطئ في سؤال يظهر هنا مع شرحه.', '<a class="btn primary" href="#/tests"><span>إلى الاختبارات</span></a>'), (el) => {
    el.querySelectorAll('.errs').forEach((d) => { d.ontoggle = async () => { const b = d.querySelector('.stack'); if (!d.open || b.innerHTML) return; const { g, s: sub } = d.dataset, bank = await loadBank(g, sub), qs = Object.keys(s.wrong[`${g}|${sub}`] || {}).map((id) => findQuestion(bank, id)).filter(Boolean);
      b.innerHTML = `<a class="btn primary" href="#/quiz/${g}/${sub}">${icon('refresh')}<span>أعد الاختبار بالأخطاء فقط</span></a>${qs.map((q) => `<div class="err"><b dir="auto">${esc(q.q)}</b><span class="ok" dir="auto">${esc(q.a[0])}</span>${q.e ? `<p dir="auto">${esc(q.e)}</p>` : ''}</div>`).join('') || '<p>تغيّرت أسئلة هذه المادة، فلم تعد هذه الأسئلة متاحة.</p>'}`; }; });
  });
}

// ——— ٧ ملفاتي
async function filesSec() {
  const c = await getCatalog(), lib = await getLibrary(), s = me(), by = (id) => lib.items.find((i) => i.id === id), favs = s.fav.map((f) => by(f.id)).filter(Boolean), mk = Object.entries(s.marks).map(([id, m]) => ({ i: by(id), id, ...m })).filter((m) => m.i).sort((a, b) => (b.at || 0) - (a.at || 0)), going = mk.filter((m) => m.pages > 1 && m.page > 1 && m.page < m.pages), marked = mk.filter((m) => m.m?.length), rec = s.recent.filter((r) => r.kind === 'file');
  const V = { fav: () => favs.map((i) => fileTile(i, c)).join('') || empty('heart', 'المفضلة فارغة', 'اضغط علامة القلب على أي ملف لتجده هنا.', '<a class="btn" href="#/library"><span>إلى المكتبة</span></a>'),
    going: () => going.map((m) => `<a class="glass tile" href="#/read/${esc(m.id)}"><span class="badge">${icon('file')}</span><span class="tile-text"><b>${esc(m.i.title)}</b><small>صفحة ${m.page} من ${m.pages}</small>${meter(Math.round((m.page / m.pages) * 100), 'strong')}</span><span class="go">${icon('arrow')}</span></a>`).join('') || empty('book', 'لا توجد قراءة مفتوحة', 'افتح ملف PDF داخل الموقع، ونحفظ آخر صفحة وصلت إليها.'),
    marks: () => marked.map((m) => `<div class="glass panel stack"><b>${esc(m.i.title)}</b><div class="row">${m.m.map((p) => `<button class="btn small" data-pg="${p}" data-id="${esc(m.id)}">${icon('marked')}<span>صفحة ${p}</span></button>`).join('')}</div></div>`).join('') || empty('bookmark', 'لا توجد إشارات', 'أثناء القراءة اضغط علامة الشريط لحفظ الصفحة.'),
    rec: () => (rec.length ? `<div class="glass panel"><ul class="recent">${rec.slice(0, 15).map((r) => `<li><a href="${esc(r.path)}">${icon('file')}<span class="tile-text"><b>${esc(r.title)}</b><small>${esc(r.sub || '')} · ${ago(r.at)}</small></span></a></li>`).join('')}</ul></div>` : empty('clock', 'لم تفتح ملفاً بعد', 'آخر الملفات التي تفتحها تظهر هنا.')) };
  return shell('files', 'ملفاتي', 'المفضلة، والقراءة المفتوحة، وإشاراتك داخل الملفات.', `<div class="scroll-x">${segmented('عرض', [['fav', `المفضلة ${favs.length}`], ['going', `أكمل القراءة ${going.length}`], ['marks', `الإشارات ${marked.reduce((a, m) => a + m.m.length, 0)}`], ['rec', 'آخر الملفات']], 'fav')}</div><div class="stack" data-v></div>`, (el) => {
    const v = el.querySelector('[data-v]'), draw = (k) => { v.innerHTML = V[k](); v.querySelectorAll('[data-pg]').forEach((b) => { b.onclick = () => { setMarks(b.dataset.id, { page: +b.dataset.pg }); location.hash = `#/read/${b.dataset.id}`; }; }); }; el.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { el.querySelectorAll('[data-seg]').forEach((q) => q.setAttribute('aria-pressed', q === b)); draw(b.dataset.seg); }; }); draw('fav');
  });
}

// ——— ٨ قبولي
async function uniSec() {
  const s = me(), A = s.adm, BR = ['أحيائي', 'تطبيقي', 'أدبي', 'فنون'];
  return shell('uni', 'خيارات القبول', 'الأقسام التي حفظتها من مساعد القبول مقارنةً بمعدلك.', `<div class="stats three"><div class="glass"><b>${esc(A.avg || '—')}</b><small>معدلك</small></div><div class="glass"><b class="txt">${BR[A.br] || '—'}</b><small>فرعك</small></div><div class="glass"><b>${A.saved.length}</b><small>خيارات محفوظة</small></div></div><div class="stack" data-v>${A.saved.length ? '<div class="loading"><i></i><span>جارٍ التحميل</span></div>' : empty('university', 'لم تحفظ خياراً بعد', 'اكتب معدلك في مساعد القبول واحفظ الأقسام التي تهمك.')}</div><a class="btn primary" href="#/admissions/advisor">${icon('search')}<span>افتح مساعد القبول</span></a><p class="notice">${icon('info')}<span>الحد السابق معدل آخر طالب قُبل في سنة ماضية، وليس ضماناً لقبولك هذه السنة.</span></p>`, async (el) => {
    if (!A.saved.length) return; const v = el.querySelector('[data-v]'); try {
      const { advisorData, fitOf } = await import('./advisor.js'), D = await advisorData(), a = +A.avg || 0, F = { ok: ['ضمن معدلك', 'ok'], near: ['قريب من الحد', 'near'], reach: ['أعلى من معدلك بقليل', 'reach'], eve: ['المسائي فقط', 'near'], no: ['أعلى من معدلك', 'no'] };
      const draw = () => { v.innerHTML = A.saved.map((id) => D.by.get(id)).filter(Boolean).map((r) => { const f = F[fitOf(r, a)]; return `<article class="glass cut"><div class="cut-main">${f ? `<i class="fit ${f[1]}">${f[0]}</i>` : ''}<b>${esc(r.dep)}</b><small>${esc(r.uni)}${r.col && r.col !== r.dep ? ` · ${esc(r.col)}` : ''}</small></div><div class="cut-num"><strong>${r.need ?? '—'}</strong><span>${r.src === 'private' ? 'الحد الأدنى للتقديم' : 'الحد السابق'}</span><button class="btn icon mini" data-rm="${esc(r.id)}" aria-label="إزالة ${esc(r.dep)}">${icon('close')}</button></div></article>`; }).join('') || empty('university', 'لم تحفظ خياراً بعد', 'احفظ الأقسام التي تهمك من مساعد القبول.'); v.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { A.saved = A.saved.filter((q) => q !== b.dataset.rm); commit(true); draw(); }; }); }; draw();
    } catch { v.innerHTML = empty('info', 'تعذر تحميل بيانات القبول', 'تحقق من الاتصال ثم أعد فتح القسم.'); }
  });
}

// ——— ٩ نشاطي
async function logSec() {
  const s = me(), n = (d) => Math.max(s.days[d] || 0, s.ans[d]?.[0] || 0), wk = weekDays();
  return shell('log', 'نشاطي', 'أيام دراستك وكل ما فتحته مؤخراً.', `<div class="stats three"><div class="glass"><b>${streak()}</b><small>أيام متتالية</small></div><div class="glass"><b>${Object.keys(s.days).length}</b><small>أيام دراسة مسجلة</small></div><div class="glass"><b>${Object.values(s.stats).reduce((a, q) => a + q.n, 0)}</b><small>إجابة منذ البداية</small></div></div>
    <div class="duo">${box('chart', 'هذا الأسبوع', weekBars(wk.map((d) => ({ d, v: s.ans[d]?.[0] || 0 }))))}${box('calendar', 'آخر 15 أسبوعاً', heat(n))}</div>
    ${box('clock', 'شاهدتها مؤخراً', s.recent.length ? `<ul class="recent">${s.recent.slice(0, 20).map((r) => `<li><a href="${esc(r.path)}">${icon(KIND[r.kind] || 'file')}<span class="tile-text"><b>${esc(r.title)}</b><small>${esc(r.sub || '')} · ${ago(r.at)}</small></span></a></li>`).join('')}</ul>` : '<p class="lead">لم تفتح شيئاً بعد.</p>')}`);
}

// ——— ١١ الإعدادات
async function setupSec() {
  const c = await getCatalog(), s = me(), has = !!s.profile.grade, start = c.grades.find((g) => g.id === (s.profile.grade || s.guess)) || c.grades.find((g) => g.id === 'm3'), goal = s.goal || +(await getSettings()).me?.goal || 40;
  return shell('setup', has ? 'الإعدادات' : 'جهّز مساحتك', has ? 'صفك وموادك وهدفك وموعد امتحانك.' : 'اختر مرحلتك وصفك والمواد التي تتابعها. لا حاجة لحساب.', `<form class="stack">
      ${box('user', 'الطالب', `${field('اسمك (اختياري)', 'p-name', `<input id="p-name" maxlength="40" autocomplete="off" value="${esc(s.profile.name)}">`)}<div class="filters">${field('المرحلة', 'p-stage', `<select id="p-stage">${options(c.stages.map((q) => [q.id, q.name]), start.stage)}</select>`)}${field('الصف', 'p-grade', '<select id="p-grade"></select>')}</div>`)}
      ${box('book', 'المواد', '<fieldset class="chips"><legend>المواد التي تظهر في مساحتك</legend><div data-sub></div></fieldset>')}
      ${box('target', 'الهدف والامتحان', `<fieldset class="chips"><legend>هدفك من الإجابات كل أسبوع</legend><div>${[...new Set([...GOALS, goal])].sort((a, b) => a - b).map((n) => `<label class="chip"><input type="radio" name="goal" value="${n}" ${n === goal ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>${field('موعد امتحانك (اختياري)', 'p-exam', `<input id="p-exam" type="date" min="${today()}" value="${esc(s.profile.exam || '')}">`)}<p class="hint">اكتب التاريخ من جدول مدرستك أو جدول الوزارة الرسمي، ونعرض لك الأيام المتبقية.</p>`)}
      <p class="feedback bad" role="alert"></p><button class="btn primary wide">${icon('check')}<span>حفظ</span></button></form>${has ? `<button class="btn danger" data-wipe>${icon('trash')}<span>مسح كل تقدمي من هذا الجهاز</span></button>` : `<a class="btn" href="#/me/sync">${icon('restore')}<span>لدي تقدم محفوظ من جهاز آخر</span></a>`}`, (el) => {
    const S = el.querySelector('#p-stage'), G = el.querySelector('#p-grade'), sb = el.querySelector('[data-sub]'); let first = true;
    const chips = () => { const g = c.grades.find((q) => q.id === G.value), on = first && s.profile.grade === g.id && s.profile.subjects.length ? s.profile.subjects : g.subjects; first = false; sb.innerHTML = g.subjects.map((k) => `<label class="chip"><input type="checkbox" value="${k}" ${on.includes(k) ? 'checked' : ''}><span>${icon(k)}${esc(c.subjects[k].name)}</span></label>`).join(''); };
    const grades = (sel) => { const l = c.grades.filter((q) => q.stage === S.value); G.innerHTML = options(l.map((q) => [q.id, gradeName(q)]), l.some((q) => q.id === sel) ? sel : l[0].id); chips(); }; S.onchange = () => grades(); G.onchange = chips; grades(start.id);
    el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const subjects = [...sb.querySelectorAll(':checked')].map((q) => q.value); if (!subjects.length) { el.querySelector('.feedback').textContent = 'اختر مادة واحدة على الأقل.'; return; } const changed = s.profile.grade && s.profile.grade !== G.value; s.goal = +el.querySelector('[name=goal]:checked')?.value || 40; setProfile({ grade: G.value, subjects, name: el.querySelector('#p-name').value.trim(), exam: el.querySelector('#p-exam').value }); if (changed) { s.plan = { week: '', items: [] }; commit(true); } toast('تم الحفظ'); if (location.hash === '#/me') reload(); else location.hash = '#/me'; };
    const w = el.querySelector('[data-wipe]'); if (w) w.onclick = () => { if (confirm('سيُحذف كل تقدمك وخطتك ومفضلتك من هذا الجهاز نهائياً. هل أنت متأكد؟')) { wipe(); location.hash = '#/'; toast('مُسحت بياناتك من هذا الجهاز'); } };
  });
}

// ——— ١٠ النقل بين الأجهزة
const toBtn = (id, ic, t) => (cls) => `<a class="btn ${cls}" data-to="${id}" target="_blank" rel="noopener">${icon(ic)}<span>${t}</span></a>`, waBtn = toBtn('wa', 'whatsapp', 'إرسال عبر واتساب'), tgBtn = toBtn('tg', 'send', 'تيليجرام');
async function syncSec({ code = '' } = {}) {
  const has = !!me().profile.grade, base = location.protocol.startsWith('http') ? location.origin + location.pathname : SITE_URL;
  return shell('sync', 'النقل والمزامنة', `أرسل نسخة من تقدمك إلى نفسك ${tgBlocked() ? 'في واتساب' : 'في تيليجرام أو واتساب'}، وافتحها من أي هاتف لتكمل.`, `
      ${code ? `<div class="glass panel stack accent-box"><h2>${icon('restore')}وصلك تقدم محفوظ</h2><div data-in><p class="lead">جارٍ قراءة الرابط.</p></div></div>` : ''}
      ${has ? `<div class="glass panel stack"><h2>${icon('upload')}حفظ نسخة</h2><p class="lead" data-size></p><div class="row">${tgBlocked() ? waBtn('primary') + tgBtn('') : tgBtn('primary') + waBtn('')}<button class="btn" data-file>${icon('download')}<span>ملف النسخة</span></button><button class="btn" data-cp>${icon('copy')}<span>نسخ الرابط</span></button></div>${tgNote('تيليجرام محجوب في العراق حالياً. واتساب أو الملف أضمن لك.')}</div>` : ''}
      <form class="glass panel stack"><h2>${icon('restore')}استعادة نسخة</h2>${field('الصق الرابط هنا', 'r-code', '<input id="r-code" dir="ltr" autocomplete="off" placeholder="https://…/#/me/restore/…">')}<div class="row"><button class="btn primary">${icon('check')}<span>استعادة</span></button><label class="btn" for="r-file">${icon('file')}<span>من ملف</span></label><input id="r-file" class="sr" type="file" accept=".shid,.json,.txt"></div><p class="feedback bad" role="alert"></p></form>
      <p class="notice">${icon('info')}<span>الاستعادة تدمج التقدمين ولا تحذف ما على هذا الجهاز. المزامنة ليست تلقائية: احفظ نسخة جديدة كلما أردت الانتقال إلى جهاز آخر.</span></p>`, async (el) => {
      const out = el.querySelector('.feedback'), apply = (d) => { merge(d); toast('تمت استعادة تقدمك'); location.hash = '#/me'; };
      const ask = async (raw) => { out.textContent = ''; try { const d = await unpack(raw), c = await getCatalog(), g = c.grades.find((x) => x.id === d.profile.grade); if (confirm(`نسخة ${g ? gradeName(g) : 'بدون صف'} فيها ${d.tests.length} اختباراً. دمجها مع هذا الجهاز؟`)) apply(d); } catch (e) { out.textContent = e.message; } };
      el.querySelector('form').onsubmit = (e) => { e.preventDefault(); ask(el.querySelector('#r-code').value); }; el.querySelector('#r-file').onchange = async (e) => { const f = e.target.files[0]; if (f && f.size < 2e6) ask(await f.text()); };
      if (code) { const b = el.querySelector('[data-in]'); try { const d = await unpack(code), c = await getCatalog(), g = c.grades.find((x) => x.id === d.profile.grade); b.innerHTML = `<p class="lead">${esc(d.profile.name ? `${d.profile.name} · ` : '')}${esc(g ? gradeName(g) : '')} · ${d.tests.length} اختباراً · ${d.fav.length} ملفاً مفضلاً</p><button class="btn primary">${icon('check')}<span>ادمجه مع هذا الجهاز</span></button>`; b.querySelector('button').onclick = () => apply(d); } catch (e) { b.innerHTML = `<p class="feedback bad">${esc(e.message)}</p>`; } }
      if (has) {
        let c = await pack(); if (c.length > 3000) c = await pack(true); const url = `${base}#/me/restore/${c}`, big = url.length > 3800, text = 'تقدمي في منصة شد حيلك. افتح الرابط من الهاتف الجديد لتكمل.', full = JSON.stringify({ ...me(), guess: undefined });
        const file = () => new File([full], `shid-haylak-${new Date().toISOString().slice(0, 10)}.shid`, { type: 'application/json' }), save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file()); a.download = file().name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
        el.querySelector('[data-size]').textContent = big ? 'تقدمك كبير، لذلك يُرسل كملف. اختر محادثتك مع نفسك.' : 'اختر محادثتك مع نفسك في واتساب، أو «الرسائل المحفوظة» في تيليجرام. الرابط يحمل تقدمك كله.';
        el.querySelectorAll('[data-to]').forEach((b) => { if (big) { b.removeAttribute('target'); b.href = '#/me/sync'; b.onclick = async (e) => { e.preventDefault(); const f = file(); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'تقدمي في شد حيلك' }); } catch { /* أُلغي */ } } else { save(); toast('حُفظ الملف. أرسله إلى نفسك'); } }; } else b.href = b.dataset.to === 'wa' ? waShare(`${text}\n${url}`) : `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`; });
        el.querySelector('[data-file]').onclick = save; el.querySelector('[data-cp]').onclick = async () => toast((await copy(url)) ? 'نُسخ الرابط' : 'تعذر النسخ');
      }
  });
}

const ROUTES = { plan: planSec, subjects: subjectsSec, tests: testsSec, level: levelSec, errors: errorsSec, files: filesSec, uni: uniSec, log: logSec, sync: syncSec, restore: syncSec, setup: setupSec };
export function meRoute([sec, code]) { const load = Object.hasOwn(ROUTES, sec || '') ? ROUTES[sec] : homeSec, on = load !== homeSec; return { load, params: { code: sec === 'restore' ? code : '' }, path: `#/me${on ? `/${sec}${sec === 'restore' ? `/${code}` : ''}` : ''}` }; }
