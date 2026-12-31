import { BOT, GATES, HOME, SITE_URL, STATIONS } from '../config.js';
import { esc, getCatalog, getLibrary, getSettings, gradeName, local, norm, safeUrl } from '../data/store.js';
import { icon } from './icons.js';
import { backLink, copy, empty, field, head, headFor, options, segmented, tile, toast, waShare } from './parts.js';
import { me, visit } from '../data/student.js';
import { fileTile as item } from './files.js';
import { examOf, resumeCard } from './me.js';
import { noticesFor } from './notices.js';
import { quizState } from './quiz.js';

const go = (u) => (/^#\//.test(u || '') ? `href="${esc(u)}"` : `href="${safeUrl(u)}" target="_blank" rel="noopener"`);
const shown = (id) => !STATIONS.find((x) => x.id === id)?.off;
// دليل المنصة: كل خدمة في مكانها، مجمّعة حسب ما يحتاجه الطالب
const MAP = [
  ['الدراسة', 'book', [['المراحل والصفوف', '#/stages', 'stages'], ['المكتبة والملازم', '#/library', 'library'], ['موادي', '#/me/subjects'], ['ملفاتي ومفضلتي', '#/me/files']]],
  ['الاختبارات', 'check', [['بنك الأسئلة', '#/tests', 'tests'], ['نتائج اختباراتي', '#/me/tests'], ['نقاط قوتي وضعفي', '#/me/level'], ['سجل أخطائي', '#/me/errors']]],
  ['القبول الجامعي', 'university', [['خيارات معدلي', '#/admissions/advisor', 'admissions'], ['الجامعات والكليات', '#/admissions/institutions', 'admissions'], ['قنوات القبول', '#/admissions/channels', 'admissions'], ['خياراتي المحفوظة', '#/me/uni']]],
  ['المتابعة', 'calendar', [['خطة الأسبوع', '#/me/plan'], ['النتائج الوزارية', '#/results', 'results'], ['أخبار الوزارة', '#/news', 'news'], ['نقل تقدمي إلى هاتف آخر', '#/me/sync']]],
];
export async function homeScreen() {
  const S = await getSettings(), h = S.home || {}, hide = new Set(h.hide || []), cta = { ...HOME.cta, ...(h.cta || {}) }, lines = String(h.title || HOME.title).split('\n').map(esc).join('<br>'), ex = hide.has('exam') ? null : examOf(S, me().profile.grade);
  const gates = (Array.isArray(h.gates) && h.gates.length ? h.gates : HOME.gates).filter((id) => GATES[id] && shown(id)), pages = (S.pages || []).filter((p) => p.id && p.title && !p.off), links = (S.links || []).filter((l) => l.url && l.label && !l.off), quick = ['results', 'news'].filter((id) => shown(id) && !gates.includes(id));
  return {
    title: 'شد حيلك — منصة التعليم العراقية',
    html: `<section class="home"><div class="home-copy"><h1 tabindex="-1">${lines}</h1><p class="lead">${esc(h.lead || HOME.lead)}</p>${await noticesFor('home')}${hide.has('resume') ? '' : resumeCard()}
        <div class="row"><a class="btn primary" ${go(cta.url)}><span>${esc(cta.label)}</span>${icon('arrow')}</a><a class="btn" href="#/me">${icon('user')}<span>مساحتي</span></a></div>
        ${ex ? `<a class="until" href="#/me">${icon('calendar')}<span><b>${ex.days ? `${ex.days} يوماً` : 'اليوم'}</b> ${ex.days ? 'على ' : ''}${esc(ex.title)}</span></a>` : ''}${quick.length && !hide.has('quick') ? `<nav class="quick" aria-label="روابط سريعة">${quick.map((id) => `<a href="${GATES[id][3]}">${icon(GATES[id][0])}${GATES[id][1]}</a>`).join('')}<a href="#/share">${icon('share')}شارك</a></nav>` : ''}</div>
      <nav class="gates n${gates.length}" aria-label="المداخل الرئيسية">${gates.map((id) => { const [i, t, s, u] = GATES[id], x = h.gateText?.[id] || {}; return `<a class="glass gate" href="${u}"><span class="badge">${icon(i)}</span><b>${esc(x.t || t)}</b><small>${esc(x.s || s)}</small></a>`; }).join('')}</nav></section>
      ${hide.has('map') ? '' : `<section class="glass map" aria-labelledby="map-t"><h2 id="map-t">كل ما في المنصة</h2><div class="map-g">${MAP.map(([t, i, l]) => [t, i, l.filter(([, u, id]) => (id ? shown(id) : !(S.me?.hide || []).includes(u.slice(5))))]).filter(([, , l]) => l.length).concat(pages.length ? [['من المنصة', 'summary', pages.slice(0, 6).map((p) => [p.title, `#/page/${p.id}`])]] : []).map(([t, i, l]) => `<nav aria-label="${t}"><h3>${icon(i)}${t}</h3>${l.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join('')}</nav>`).join('')}</div>${links.length ? `<div class="map-l"><span>تابعنا</span>${links.map((l) => `<a class="btn small" ${go(l.url)}>${esc(l.label)}</a>`).join('')}</div>` : ''}</section>`}`,
  };
}

export async function stagesScreen() {
  const c = await getCatalog(), ic = { primary: 'science', middle: 'physics', secondary: 'university' };
  return { title: 'المراحل الدراسية', html: `<section class="stages">${headFor('stages')}<div class="stage-row">${c.stages.map((s) => `<a class="glass stage" href="#/stages/${s.id}"><span class="badge">${icon(ic[s.id])}</span><b>${esc(s.name)}</b><small>${esc(s.tagline)}</small><span class="go">${icon('arrow')}</span></a>`).join('')}</div></section>` };
}
export async function gradesScreen({ stage }) {
  const c = await getCatalog(), s = c.stages.find((x) => x.id === stage);
  return { title: s.title, html: `<section class="col">${backLink('#/stages', 'كل المراحل')}${head(s.title, 'اختر صفك لفتح مواده ومكتبته واختباراته.')}<div class="stack">${c.grades.filter((g) => g.stage === stage).map((g) => tile({ href: `#/class/${g.id}`, ico: 'book', title: gradeName(g), text: `${g.subjects.length} مواد` })).join('')}</div></section>` };
}

const official = (lib, stage) => { const o = lib.officialSources[stage]; return `<a class="glass tile official" href="${safeUrl(o.url)}" target="_blank" rel="noopener"><span class="badge">${icon('seal')}</span><span class="tile-text"><b>${esc(o.title)}</b><small>موقع المديرية العامة للمناهج — وزارة التربية</small></span><span class="go">${icon('external')}</span></a>`; };

export async function libraryScreen() {
  const [c, lib] = await Promise.all([getCatalog(), getLibrary()]); const last = c.grades.find((g) => g.id === local.get('grade'));
  return {
    title: 'المكتبة التعليمية',
    html: `<section class="col">${headFor('library')}${last ? tile({ href: `#/class/${last.id}`, ico: 'book', title: `تابع في ${gradeName(last)}`, text: 'آخر صف فتحته', cls: 'accent' }) : ''}
      ${segmented('المرحلة', c.stages.map((s) => [s.id, s.name]), last?.stage || 'primary')}<div class="grid2" id="lib"></div><div id="off"></div></section>`,
    mount(el) {
      const draw = (st) => { el.querySelector('#lib').innerHTML = c.grades.filter((g) => g.stage === st).map((g) => { const n = lib.items.filter((i) => i.grade === g.id).length; return tile({ href: `#/class/${g.id}`, ico: 'book', title: g.name, text: [g.track, n ? `${n} ملفاً` : `${g.subjects.length} مواد`].filter(Boolean).join(' · ') }); }).join(''); el.querySelector('#off').innerHTML = official(lib, st); };
      el.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { el.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(b.dataset.seg); }; }); draw(last?.stage || 'primary');
    },
  };
}

export async function classScreen({ grade: id, tab = 'subjects' }) {
  const [c, lib] = await Promise.all([getCatalog(), getLibrary()]), g = c.grades.find((x) => x.id === id); local.set('grade', id);
  const tabs = [['subjects', 'المواد'], ...lib.types.map((t) => [t.id, t.name]), ['tests', 'الاختبارات']]; if (!tabs.some(([t]) => t === tab)) tab = 'subjects';
  return {
    title: gradeName(g),
    html: `<section class="col">${backLink(`#/stages/${g.stage}`, 'صفوف المرحلة')}${head(esc(gradeName(g)), 'مواد الصف ومصادره واختباراته.')}<div class="scroll-x">${segmented('أقسام الصف', tabs, tab)}</div><div id="cls"></div></section>`,
    mount(el) {
      const box = el.querySelector('#cls');
      const draw = (t, sub = '') => {
        if (t === 'subjects') { box.innerHTML = `<div class="grid2">${g.subjects.map((k) => tile({ href: `#/class/${id}/subject/${k}`, ico: k, title: c.subjects[k].name, text: c.subjects[k].topics })).join('')}</div>`; return; }
        if (t === 'tests') { box.innerHTML = `<div class="grid2">${g.subjects.map((k) => tile({ href: `#/quiz/${id}/${k}`, ico: k, title: c.subjects[k].name, text: quizState(id, k) })).join('')}</div>`; return; }
        const type = lib.types.find((x) => x.id === t), all = lib.items.filter((i) => i.grade === id && i.type === t), list = all.filter((i) => !sub || i.subject === sub);
        box.innerHTML = `${all.length ? field('المادة', 'c-sub', `<select id="c-sub">${options([['', 'كل المواد'], ...g.subjects.map((k) => [k, c.subjects[k].name])], sub)}</select>`) : ''}<div class="stack">${list.map((i) => item(i, c)).join('')}${t === 'books' ? official(lib, g.stage) : ''}</div>${list.length ? '' : empty(type.icon, `لا توجد ${type.name.replace(/^ال/, '')} مرفوعة لهذا الصف`, t === 'books' ? 'الكتب المنهجية متاحة في الموقع الرسمي أعلاه.' : 'تظهر الملفات هنا بعد إضافتها والتحقق من مصدرها.')}`;
        const s = box.querySelector('#c-sub'); if (s) s.onchange = () => draw(t, s.value);
      };
      el.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { el.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); history.replaceState(null, '', `#/class/${id}/${b.dataset.seg}`); draw(b.dataset.seg); }; }); draw(tab);
      el.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    },
  };
}

export async function subjectScreen({ grade: id, subject: k }) {
  const [c, lib] = await Promise.all([getCatalog(), getLibrary()]), g = c.grades.find((x) => x.id === id), s = c.subjects[k]; local.set('grade', id); visit({ path: `#/class/${id}/subject/${k}`, title: s.name, sub: gradeName(g), kind: 'subject' });
  const items = lib.items.filter((i) => i.grade === id && i.subject === k);
  return {
    title: `${s.name} — ${gradeName(g)}`,
    html: `<section class="col">${backLink(`#/class/${id}`, gradeName(g))}${head(esc(s.name), esc(s.desc))}
      ${tile({ href: `#/quiz/${id}/${k}`, ico: 'check', title: 'اختبار المادة', text: quizState(id, k), cls: 'accent' })}
      <div class="grid2">${lib.types.map((t) => { const n = items.filter((i) => i.type === t.id).length; return `<button class="glass tile" data-type="${t.id}"><span class="badge">${icon(t.icon)}</span><span class="tile-text"><b>${esc(t.name)}</b><small>${n ? `${n} متاح` : t.id === 'books' ? 'الموقع الرسمي' : 'لا توجد ملفات بعد'}</small></span></button>`; }).join('')}</div><div id="sub-items" class="stack" aria-live="polite"></div></section>`,
    mount(el) {
      const box = el.querySelector('#sub-items'); el.querySelectorAll('[data-type]').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.onclick = () => {
        el.querySelectorAll('[data-type]').forEach((x) => x.setAttribute('aria-pressed', x === b)); const t = lib.types.find((x) => x.id === b.dataset.type), l = items.filter((i) => i.type === t.id);
        box.innerHTML = l.map((i) => item(i, c)).join('') + (t.id === 'books' ? official(lib, g.stage) : '') + (l.length || t.id === 'books' ? '' : empty(t.icon, `لا توجد ${t.name.replace(/^ال/, '')} مرفوعة لمادة ${esc(s.name)}`, 'تظهر الملفات هنا بعد إضافتها والتحقق من مصدرها.')); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }; });
    },
  };
}

export async function testsScreen({ grade }) {
  const c = await getCatalog(); let g = c.grades.find((x) => x.id === (grade || local.get('grade'))) || c.grades.find((x) => x.id === 'm3');
  return {
    title: 'الاختبارات',
    html: `<section class="col">${headFor('tests')}<div class="glass panel filters two">${field('المرحلة', 't-stage', `<select id="t-stage">${options(c.stages.map((s) => [s.id, s.name]), g.stage)}</select>`)}${field('الصف', 't-grade', '<select id="t-grade"></select>')}</div><div class="grid2" id="t-list"></div></section>`,
    mount(el) {
      const S = el.querySelector('#t-stage'), G = el.querySelector('#t-grade');
      const grades = () => { const l = c.grades.filter((x) => x.stage === S.value); if (g.stage !== S.value) g = l[0]; G.innerHTML = options(l.map((x) => [x.id, gradeName(x)]), g.id); };
      const draw = () => { local.set('grade', g.id); el.querySelector('#t-list').innerHTML = g.subjects.map((k) => tile({ href: `#/quiz/${g.id}/${k}`, ico: k, title: c.subjects[k].name, text: quizState(g.id, k) })).join(''); history.replaceState(null, '', `#/tests/${g.id}`); };
      S.onchange = () => { grades(); draw(); }; G.onchange = () => { g = c.grades.find((x) => x.id === G.value); draw(); }; grades(); draw();
    },
  };
}

export async function shareScreen() {
  const url = location.protocol.startsWith('http') && !/^(localhost|127\.)/.test(location.hostname) ? location.origin + location.pathname : SITE_URL, text = 'اكتشف منصة شد حيلك التعليمية وشاركها مع أصدقائك';
  return {
    title: 'مشاركة المنصة',
    html: `<section class="col">${head('شارك شد حيلك', 'أرسل الرابط لأصدقائك أو دعهم يمسحون الرمز.')}<div class="glass panel share"><img src="./share-qr.png" alt="رمز QR لفتح موقع شد حيلك" width="180" height="180"><div class="stack">${field('رابط المنصة', 's-url', `<input id="s-url" dir="ltr" readonly value="${esc(url)}">`)}<div class="row"><button class="btn primary" data-share>${icon('share')}<span>مشاركة</span></button><button class="btn" data-copy>${icon('copy')}<span>نسخ الرابط</span></button></div><div class="row"><a class="btn small" href="${waShare(`${text}\n${url}`)}" target="_blank" rel="noopener">${icon('whatsapp')}<span>واتساب</span></a><a class="btn small" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${icon('send')}<span>تيليجرام</span></a><a class="btn small" href="./share-qr.png" download="shid-haylak-qr.png">${icon('download')}<span>تنزيل الرمز</span></a></div></div></div></section>`,
    mount(el) {
      const cp = async () => toast((await copy(url)) ? 'نُسخ الرابط' : 'تعذر النسخ. حدد الرابط وانسخه يدوياً'); el.querySelector('[data-copy]').onclick = cp;
      el.querySelector('[data-share]').onclick = async () => { if (!navigator.share) { await cp(); return; } try { await navigator.share({ title: 'منصة شد حيلك', text, url }); } catch (e) { if (e.name !== 'AbortError') await cp(); } };
    },
  };
}
export { BOT, norm };
