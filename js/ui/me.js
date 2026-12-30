import { SITE_URL } from '../config.js';
import { loadBank } from '../data/bank.js';
import { esc, getCatalog, getLibrary, gradeName, loadJSON } from '../data/store.js';
import { DAYS, TAGS, TASKS, buildPlan, commit, dayIndex, mastery, me, merge, pack, setProfile, streak, unpack, weekId, wipe, wrongCount } from '../data/student.js';
import { icon } from './icons.js';
import { backLink, copy, empty, field, head, options, tile, toast } from './parts.js';
import { fileTile } from './files.js';
import { meter } from './quiz.js';

const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'الآن' : m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : `قبل ${Math.round(m / 1440)} يوم`; };
const KIND = { subject: 'book', file: 'file', quiz: 'check' }, MODES = { short: 'قصير', full: 'شامل', unit: 'محور', errors: 'إعادة أخطاء' };
export function resumeCard() { const l = me().last; return l ? `<a class="glass tile accent resume" href="${esc(l.path)}"><span class="badge">${icon(KIND[l.kind] || 'play')}</span><span class="tile-text"><small>أكمل من حيث توقفت</small><b>${esc(l.title)}</b><small>${esc(l.sub || '')} · ${ago(l.at)}</small></span><span class="go">${icon('arrow')}</span></a>` : ''; }

export async function meScreen() {
  const s = me(), [c, lib, idx] = await Promise.all([getCatalog(), getLibrary(), loadJSON('bank/index.json')]), g = c.grades.find((x) => x.id === s.profile.grade);
  if (!g) return setupScreen();
  const subs = (s.profile.subjects.length ? s.profile.subjects : g.subjects).filter((k) => g.subjects.includes(k)), names = {}; // محاور الصف مع مستواها
  const units = []; for (const k of subs) { let u = (idx.grades[g.id]?.[k]?.u || []).map(([id, n]) => [id, n]); if (Object.keys(s.stats).some((q) => q.startsWith(`${g.id}|${k}|a`))) { try { u = (await loadBank(g.id, k)).units.map((x) => [x.id, x.name]); } catch { /* نكتفي بالفهرس */ } } u.forEach(([id, n]) => { names[`${k}|${id}`] = n; units.push({ k, id, name: n, ...mastery(g.id, k, id) }); }); }
  const judged = units.filter((u) => ['strong', 'mid', 'weak'].includes(u.tag)), strong = judged.filter((u) => u.tag === 'strong').sort((a, b) => b.pct - a.pct).slice(0, 4), weak = judged.filter((u) => u.tag !== 'strong').sort((a, b) => a.pct - b.pct).slice(0, 5);
  const tested = units.filter((u) => u.n > 0).length, prog = Math.round((tested / Math.max(1, units.length)) * 100), t = s.tests[0], stale = s.plan.week !== weekId() || !s.plan.items.length, favs = s.fav.map((f) => lib.items.find((i) => i.id === f.id)).filter(Boolean), d0 = dayIndex(), wc = wrongCount();
  const plan = () => { const p = s.plan.items, done = p.filter((i) => i.done).length; return stale && s.plan.week !== weekId() ? `<p class="lead">خطة ${s.plan.items.length ? 'الأسبوع الماضي انتهت. ' : 'جاهزة خلال ثانية: '}نوزّع موادك على الأيام ونعطي الأضعف وقتاً أكثر.</p><button class="btn primary" data-plan>${icon('calendar')}<span>أنشئ خطة هذا الأسبوع</span></button>`
    : `<div class="row between"><small>${done} من ${p.length} منجزة</small><button class="btn small" data-plan>${icon('refresh')}<span>إعادة التوزيع</span></button></div>${meter(Math.round((done / Math.max(1, p.length)) * 100), 'strong')}<ul class="plan">${DAYS.map((d, i) => { const l = p.filter((x) => x.day === i); return l.length ? `<li class="${i === d0 ? 'now' : ''}"><b>${d}${i === d0 ? ' · اليوم' : ''}</b>${l.map((x) => `<div class="task ${x.done ? 'done' : ''}"><label class="check"><input type="checkbox" data-task="${esc(x.id)}" ${x.done ? 'checked' : ''}><span>${x.task === 'custom' ? esc(x.text) : `${esc(c.subjects[x.subject]?.name || '')} — ${TASKS[x.task] || ''}`}</span></label>${x.task === 'custom' ? `<button class="btn icon mini" data-drop="${esc(x.id)}" aria-label="حذف المهمة">${icon('close')}</button>` : `<a class="btn icon mini" href="${x.task === 'study' ? `#/class/${g.id}/subject/${esc(x.subject)}` : `#/quiz/${g.id}/${esc(x.subject)}`}" aria-label="افتح ${esc(c.subjects[x.subject]?.name || '')}">${icon('arrow')}</a>`}</div>`).join('')}</li>` : ''; }).join('')}</ul><form class="row add-task"><input name="t" maxlength="80" aria-label="مهمة جديدة" placeholder="أضف مهمة لليوم"><button class="btn icon" aria-label="إضافة">${icon('plus')}</button></form>`; };
  const uLine = (u) => `<a class="unit" href="#/quiz/${g.id}/${u.k}/unit/${u.id}"><span><b dir="auto">${esc(u.name)}</b><small>${esc(c.subjects[u.k].name)} · ${TAGS[u.tag]} · ${u.pct}٪</small></span>${meter(u.pct, u.tag)}</a>`;
  return {
    title: 'مساحة الطالب',
    html: `<section class="col me">${head(s.profile.name ? `هلا ${esc(s.profile.name)}` : 'مساحتي', esc(gradeName(g)))}
      ${resumeCard()}
      <div class="stats"><div class="glass"><b>${streak()}</b><small>أيام متتالية</small></div><div class="glass"><b>${s.tests.length}</b><small>اختبارات</small></div><div class="glass"><b>${prog}٪</b><small>محاور جرّبتها</small></div><a class="glass" href="#/me/errors"><b>${wc}</b><small>أسئلة للمراجعة</small></a></div>
      ${t ? `<a class="glass tile" href="#/quiz/${esc(t.grade)}/${esc(t.subject)}"><span class="badge">${icon('trophy')}</span><span class="tile-text"><small>آخر اختبار مكتمل · ${ago(t.at)}</small><b>${esc(c.subjects[t.subject]?.name || '')} — ${MODES[t.mode] || ''}</b></span><strong class="big">${t.score} من ${t.total}</strong></a>` : tile({ href: `#/tests/${g.id}`, ico: 'check', title: 'ابدأ أول اختبار', text: 'منه نعرف نقاط قوتك وما يحتاج مراجعة' })}
      <section class="glass panel stack"><h2>${icon('calendar')}خطة هذا الأسبوع</h2><div id="plan" class="stack">${plan()}</div></section>
      <section class="glass panel stack"><h2>${icon('target')}مستواي</h2>${judged.length ? `${weak.length ? `<h3>يحتاج مراجعة</h3>${weak.map(uLine).join('')}` : ''}${strong.length ? `<h3>نقاط قوة</h3>${strong.map(uLine).join('')}` : ''}<p class="hint">الحساب من إجاباتك الفعلية فقط: آخر 14 إجابة في كل محور، والسؤال المتقدم وزنه أكبر.</p>` : `<p class="lead">أجب عن أربعة أسئلة على الأقل في أي محور لتظهر نقاط القوة والضعف.</p>`}</section>
      <section class="glass panel stack"><h2>${icon('heart')}ملازمي المفضلة</h2><div class="stack">${favs.length ? favs.map((i) => fileTile(i, c)).join('') : '<p class="lead">اضغط علامة القلب على أي ملف لتجده هنا.</p>'}</div></section>
      ${s.recent.length ? `<section class="glass panel stack"><h2>${icon('clock')}شاهدتها مؤخراً</h2><ul class="recent">${s.recent.slice(0, 8).map((r) => `<li><a href="${esc(r.path)}">${icon(KIND[r.kind] || 'file')}<span>${esc(r.title)}<small>${esc(r.sub || '')} · ${ago(r.at)}</small></span></a></li>`).join('')}</ul></section>` : ''}
      <div class="grid2">${tile({ href: '#/me/sync', ico: 'send', title: 'انقل تقدمي', text: 'حفظ في تيليجرام أو على جهاز آخر' })}${tile({ href: '#/me/setup', ico: 'settings', title: 'صفي وموادي', text: 'تعديل الاختيارات' })}</div>
      <p class="notice">${icon('lock')}<span>تقدمك محفوظ على هذا الجهاز فقط ولا يراه أحد.</span></p></section>`,
    mount(el) {
      const box = el.querySelector('#plan');
      const bind = () => {
        const mk = box.querySelector('[data-plan]'); if (mk) mk.onclick = async () => { if (!stale && s.plan.items.some((i) => i.done) && !confirm('إعادة التوزيع تلغي علامات الإنجاز. هل تتابع؟')) return; await buildPlan(); location.hash === '#/me' && refresh(); };
        box.querySelectorAll('[data-task]').forEach((b) => { b.onchange = () => { const i = s.plan.items.find((x) => x.id === b.dataset.task); i.done = b.checked; commit(true); refresh(); }; });
        box.querySelectorAll('[data-drop]').forEach((b) => { b.onclick = () => { s.plan.items = s.plan.items.filter((x) => x.id !== b.dataset.drop); commit(true); refresh(); }; });
        const f = box.querySelector('form'); if (f) f.onsubmit = (e) => { e.preventDefault(); const v = f.t.value.trim(); if (!v) return; s.plan.items.push({ id: `c${Date.now()}`, day: d0, task: 'custom', text: v, done: false }); commit(true); refresh(); };
      };
      const refresh = async () => { const n = await meScreen(), t2 = document.createElement('div'); t2.innerHTML = n.html; box.innerHTML = t2.querySelector('#plan').innerHTML; bind(); }; bind();
    },
  };
}

export async function setupScreen() {
  const c = await getCatalog(), s = me(), start = c.grades.find((g) => g.id === (s.profile.grade || s.guess)) || c.grades.find((g) => g.id === 'm3');
  return {
    title: 'صفي وموادي',
    html: `<section class="col">${s.profile.grade ? backLink('#/me', 'مساحتي') : ''}${head(s.profile.grade ? 'صفي وموادي' : 'جهّز مساحتك', 'اختر مرحلتك وصفك والمواد التي تتابعها. لا حاجة لحساب.')}<form class="glass panel stack"><div class="filters">${field('المرحلة', 'p-stage', `<select id="p-stage">${options(c.stages.map((x) => [x.id, x.name]), start.stage)}</select>`)}${field('الصف', 'p-grade', '<select id="p-grade"></select>')}</div>${field('اسمك (اختياري)', 'p-name', `<input id="p-name" maxlength="40" autocomplete="off" value="${esc(s.profile.name)}">`)}<fieldset class="chips"><legend>المواد</legend><div></div></fieldset><p class="feedback bad" role="alert"></p><button class="btn primary wide">${icon('check')}<span>حفظ</span></button></form>${s.profile.grade ? `<button class="btn danger" data-wipe>${icon('trash')}<span>مسح كل تقدمي من هذا الجهاز</span></button>` : `<a class="btn" href="#/me/sync">${icon('restore')}<span>لدي تقدم محفوظ من جهاز آخر</span></a>`}</section>`,
    mount(el) {
      const S = el.querySelector('#p-stage'), G = el.querySelector('#p-grade'), box = el.querySelector('.chips div'); let first = true;
      const chips = () => { const g = c.grades.find((x) => x.id === G.value), on = first && s.profile.grade === g.id && s.profile.subjects.length ? s.profile.subjects : g.subjects; first = false; box.innerHTML = g.subjects.map((k) => `<label class="chip"><input type="checkbox" value="${k}" ${on.includes(k) ? 'checked' : ''}><span>${icon(k)}${esc(c.subjects[k].name)}</span></label>`).join(''); };
      const grades = (sel) => { const l = c.grades.filter((x) => x.stage === S.value); G.innerHTML = options(l.map((x) => [x.id, gradeName(x)]), l.some((x) => x.id === sel) ? sel : l[0].id); chips(); }; S.onchange = () => grades(); G.onchange = chips; grades(start.id);
      el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const subjects = [...box.querySelectorAll(':checked')].map((x) => x.value); if (!subjects.length) { el.querySelector('.feedback').textContent = 'اختر مادة واحدة على الأقل.'; return; } const changed = s.profile.grade && s.profile.grade !== G.value; setProfile({ grade: G.value, subjects, name: el.querySelector('#p-name').value.trim() }); if (changed) { s.plan = { week: '', items: [] }; commit(true); } toast('تم الحفظ'); if (location.hash === '#/me') dispatchEvent(new CustomEvent('shid:reload')); else location.hash = '#/me'; };
      const w = el.querySelector('[data-wipe]'); if (w) w.onclick = () => { if (confirm('سيُحذف كل تقدمك وخطتك ومفضلتك من هذا الجهاز نهائياً. هل أنت متأكد؟')) { wipe(); location.hash = '#/'; toast('مُسحت بياناتك من هذا الجهاز'); } };
    },
  };
}

export async function errorsScreen() {
  const c = await getCatalog(), s = me(), rows = []; for (const [k, m] of Object.entries(s.wrong)) { const n = Object.keys(m).length, [g, sub] = k.split('|'), gr = c.grades.find((x) => x.id === g); if (n && gr?.subjects.includes(sub)) rows.push({ g, sub, gr, n, k }); }
  return {
    title: 'سجل الأخطاء', html: `<section class="col">${backLink('#/me', 'مساحتي')}${head('سجل الأخطاء', 'كل سؤال أخطأت فيه يبقى هنا حتى تجيب عنه صحيحاً.')}<div class="stack">${rows.length ? rows.map((r) => `<details class="glass panel errs" data-g="${r.g}" data-s="${r.sub}"><summary><span class="badge">${icon(r.sub)}</span><span class="tile-text"><b>${esc(c.subjects[r.sub].name)}</b><small>${esc(gradeName(r.gr))} · ${r.n} للمراجعة</small></span></summary><div class="stack"></div></details>`).join('') : empty('check', 'لا توجد أخطاء محفوظة', 'عندما تخطئ في سؤال يظهر هنا مع شرحه.', '<a class="btn primary" href="#/tests"><span>إلى الاختبارات</span></a>')}</div></section>`,
    mount(el) {
      el.querySelectorAll('.errs').forEach((d) => { d.ontoggle = async () => { const b = d.querySelector('.stack'); if (!d.open || b.innerHTML) return; const { g, s: sub } = d.dataset, { findQuestion } = await import('../data/bank.js'), bank = await loadBank(g, sub), qs = Object.keys(s.wrong[`${g}|${sub}`] || {}).map((id) => findQuestion(bank, id)).filter(Boolean);
        b.innerHTML = `<a class="btn primary" href="#/quiz/${g}/${sub}">${icon('refresh')}<span>أعد الاختبار بالأخطاء فقط</span></a>${qs.map((q) => `<div class="err"><b dir="auto">${esc(q.q)}</b><span class="ok" dir="auto">${esc(q.a[0])}</span>${q.e ? `<p dir="auto">${esc(q.e)}</p>` : ''}</div>`).join('') || '<p>تغيّرت أسئلة هذه المادة، فلم تعد هذه الأسئلة متاحة.</p>'}`; }; });
    },
  };
}

export async function syncScreen({ code = '' } = {}) {
  const has = !!me().profile.grade, base = location.protocol.startsWith('http') ? location.origin + location.pathname : SITE_URL;
  return {
    title: 'نقل التقدم', html: `<section class="col">${backLink('#/me', 'مساحتي')}${head('انقل تقدمك', 'احفظ نسخة في «الرسائل المحفوظة» بتيليجرام، وافتحها من أي هاتف لتكمل.')}
      ${code ? `<div class="glass panel stack accent-box"><h2>${icon('restore')}وصلك تقدم محفوظ</h2><div data-in><p class="lead">جارٍ قراءة الرابط.</p></div></div>` : ''}
      ${has ? `<div class="glass panel stack"><h2>${icon('upload')}حفظ نسخة</h2><p class="lead" data-size></p><div class="row"><a class="btn primary" data-tg target="_blank" rel="noopener">${icon('send')}<span>حفظ في تيليجرام</span></a><button class="btn" data-file>${icon('download')}<span>ملف النسخة</span></button><button class="btn" data-cp>${icon('copy')}<span>نسخ الرابط</span></button></div></div>` : ''}
      <form class="glass panel stack"><h2>${icon('restore')}استعادة نسخة</h2>${field('الصق الرابط هنا', 'r-code', '<input id="r-code" dir="ltr" autocomplete="off" placeholder="https://…/#/me/restore/…">')}<div class="row"><button class="btn primary">${icon('check')}<span>استعادة</span></button><label class="btn" for="r-file">${icon('file')}<span>من ملف</span></label><input id="r-file" class="sr" type="file" accept=".shid,.json,.txt"></div><p class="feedback bad" role="alert"></p></form>
      <p class="notice">${icon('info')}<span>الاستعادة تدمج التقدمين ولا تحذف ما على هذا الجهاز. المزامنة ليست تلقائية: احفظ نسخة جديدة كلما أردت الانتقال إلى جهاز آخر.</span></p></section>`,
    async mount(el) {
      const out = el.querySelector('.feedback'), apply = (d) => { merge(d); toast('تمت استعادة تقدمك'); location.hash = '#/me'; };
      const ask = async (raw) => { out.textContent = ''; try { const d = await unpack(raw), c = await getCatalog(), g = c.grades.find((x) => x.id === d.profile.grade); if (confirm(`نسخة ${g ? gradeName(g) : 'بدون صف'} فيها ${d.tests.length} اختباراً. دمجها مع هذا الجهاز؟`)) apply(d); } catch (e) { out.textContent = e.message; } };
      el.querySelector('form').onsubmit = (e) => { e.preventDefault(); ask(el.querySelector('#r-code').value); }; el.querySelector('#r-file').onchange = async (e) => { const f = e.target.files[0]; if (f && f.size < 2e6) ask(await f.text()); };
      if (code) { const b = el.querySelector('[data-in]'); try { const d = await unpack(code), c = await getCatalog(), g = c.grades.find((x) => x.id === d.profile.grade); b.innerHTML = `<p class="lead">${esc(d.profile.name ? `${d.profile.name} · ` : '')}${esc(g ? gradeName(g) : '')} · ${d.tests.length} اختباراً · ${d.fav.length} ملفاً مفضلاً</p><button class="btn primary">${icon('check')}<span>ادمجه مع هذا الجهاز</span></button>`; b.querySelector('button').onclick = () => apply(d); } catch (e) { b.innerHTML = `<p class="feedback bad">${esc(e.message)}</p>`; } }
      if (has) {
        let c = await pack(); if (c.length > 3000) c = await pack(true); const url = `${base}#/me/restore/${c}`, big = url.length > 3800, tg = el.querySelector('[data-tg]'), full = JSON.stringify({ ...me(), guess: undefined });
        const file = () => new File([full], `shid-haylak-${new Date().toISOString().slice(0, 10)}.shid`, { type: 'application/json' }), save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file()); a.download = file().name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
        el.querySelector('[data-size]').textContent = big ? 'تقدمك كبير، لذلك يُحفظ كملف ترسله إلى الرسائل المحفوظة.' : 'اختر «الرسائل المحفوظة» عند فتح تيليجرام. الرابط يحمل تقدمك كله.';
        if (big) { tg.removeAttribute('target'); tg.href = '#/me/sync'; tg.onclick = async (e) => { e.preventDefault(); const f = file(); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'تقدمي في شد حيلك' }); } catch { /* أُلغي */ } } else { save(); toast('حُفظ الملف. أرسله إلى الرسائل المحفوظة'); } }; } else tg.href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('تقدمي في منصة شد حيلك. افتح الرابط من الهاتف الجديد لتكمل.')}`;
        el.querySelector('[data-file]').onclick = save; el.querySelector('[data-cp]').onclick = async () => toast((await copy(url)) ? 'نُسخ الرابط' : 'تعذر النسخ');
      }
    },
  };
}
