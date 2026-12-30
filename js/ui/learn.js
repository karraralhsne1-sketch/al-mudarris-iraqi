import { BOT, SITE_URL } from '../config.js';
import { esc, getCatalog, gradeName, loadJSON, local, norm, safeUrl } from '../data/store.js';
import { icon } from './icons.js';
import { backLink, copy, empty, field, head, options, segmented, tile, toast } from './parts.js';
import { quizProgress } from './quiz.js';

export async function homeScreen() {
  return {
    title: 'شد حيلك — منصة التعليم العراقية',
    html: `<section class="home"><div class="home-copy"><h1 tabindex="-1">شدّ حيلك،<br>وخلّ التميّز عادتك.</h1><p class="lead">صفك وموادك واختباراتك وقبولك الجامعي في مكان واحد.</p>
        <div class="row"><a class="btn primary" href="#/stages"><span>ابدأ من مرحلتك</span>${icon('arrow')}</a></div>
        <nav class="quick" aria-label="روابط سريعة"><a href="#/results">${icon('chart')}النتائج الوزارية</a><a href="#/news">${icon('news')}أخبار الوزارة</a></nav></div>
      <nav class="gates" aria-label="المداخل الرئيسية">${[['#/stages', 'layers', 'المراحل الدراسية', '15 صفاً وفرعاً'], ['#/library', 'book', 'المكتبة التعليمية', 'كتب وملازم حسب الصف'], ['#/tests', 'check', 'الاختبارات', 'خمسة أسئلة مجانية لكل مادة'], ['#/admissions', 'university', 'القبولات الجامعية', 'الحدود الدنيا الرسمية']].map(([h, i, t, s]) => `<a class="glass gate" href="${h}"><span class="badge">${icon(i)}</span><b>${t}</b><small>${s}</small></a>`).join('')}</nav></section>`,
  };
}

export async function stagesScreen() {
  const c = await getCatalog(), ic = { primary: 'science', middle: 'physics', secondary: 'university' };
  return { title: 'المراحل الدراسية', html: `<section class="stages">${head('اختر مرحلتك')}<div class="stage-row">${c.stages.map((s) => `<a class="glass stage" href="#/stages/${s.id}"><span class="badge">${icon(ic[s.id])}</span><b>${esc(s.name)}</b><small>${esc(s.tagline)}</small><span class="go">${icon('arrow')}</span></a>`).join('')}</div></section>` };
}
export async function gradesScreen({ stage }) {
  const c = await getCatalog(), s = c.stages.find((x) => x.id === stage);
  return { title: s.title, html: `<section class="col">${backLink('#/stages', 'كل المراحل')}${head(s.title, 'اختر صفك لفتح مدونته ومكتبته.')}<div class="stack">${c.grades.filter((g) => g.stage === stage).map((g) => tile({ href: `#/class/${g.id}`, ico: 'book', title: gradeName(g), text: `${g.subjects.length} مواد` })).join('')}</div></section>` };
}

const official = (lib, stage) => { const o = lib.officialSources[stage]; return `<a class="glass tile official" href="${safeUrl(o.url)}" target="_blank" rel="noopener"><span class="badge">${icon('seal')}</span><span class="tile-text"><b>${esc(o.title)}</b><small>موقع المديرية العامة للمناهج — وزارة التربية</small></span><span class="go">${icon('external')}</span></a>`; };
const item = (i, c) => `<a class="glass tile" href="${safeUrl(i.url)}" target="_blank" rel="noopener"><span class="badge">${icon('file')}</span><span class="tile-text"><b>${esc(i.title)}</b><small>${[c.subjects[i.subject]?.name, i.year, i.source].filter(Boolean).map(esc).join(' · ')}</small></span><span class="go">${icon('external')}</span></a>`;

export async function libraryScreen() {
  const [c, lib] = await Promise.all([getCatalog(), loadJSON('library.json')]); const last = c.grades.find((g) => g.id === local.get('grade'));
  return {
    title: 'المكتبة التعليمية',
    html: `<section class="col">${head('المكتبة التعليمية', 'اختر الصف لفتح كتبه وملازمه وملخصاته ودروسه.')}${last ? tile({ href: `#/class/${last.id}`, ico: 'book', title: `تابع في ${gradeName(last)}`, text: 'آخر صف فتحته', cls: 'accent' }) : ''}
      ${segmented('المرحلة', c.stages.map((s) => [s.id, s.name]), last?.stage || 'primary')}<div class="grid2" id="lib"></div><div id="off"></div></section>`,
    mount(el) {
      const draw = (st) => { el.querySelector('#lib').innerHTML = c.grades.filter((g) => g.stage === st).map((g) => { const n = lib.items.filter((i) => i.grade === g.id).length; return tile({ href: `#/class/${g.id}`, ico: 'book', title: g.name, text: [g.track, n ? `${n} ملفاً` : `${g.subjects.length} مواد`].filter(Boolean).join(' · ') }); }).join(''); el.querySelector('#off').innerHTML = official(lib, st); };
      el.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { el.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(b.dataset.seg); }; }); draw(last?.stage || 'primary');
    },
  };
}

const quizState = (g, s) => { const p = quizProgress(g, s); return !p?.answers?.length ? '5 أسئلة مجانية' : p.answers.length >= 5 ? `أكملتها · ${p.score} من 5` : `توقفت عند السؤال ${p.answers.length + 1}`; };

export async function classScreen({ grade: id, tab = 'subjects' }) {
  const [c, lib] = await Promise.all([getCatalog(), loadJSON('library.json')]), g = c.grades.find((x) => x.id === id); local.set('grade', id);
  const tabs = [['subjects', 'المواد'], ...lib.types.map((t) => [t.id, t.name]), ['tests', 'الاختبارات']]; if (!tabs.some(([t]) => t === tab)) tab = 'subjects';
  return {
    title: gradeName(g),
    html: `<section class="col">${backLink(`#/stages/${g.stage}`, 'صفوف المرحلة')}${head(esc(gradeName(g)), 'مدونة الصف: مواده ومصادره واختباراته.')}<div class="scroll-x">${segmented('أقسام الصف', tabs, tab)}</div><div id="cls"></div></section>`,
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
  const [c, lib] = await Promise.all([getCatalog(), loadJSON('library.json')]), g = c.grades.find((x) => x.id === id), s = c.subjects[k]; local.set('grade', id);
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
    html: `<section class="col">${head('الاختبارات', 'خمسة أسئلة تدريبية مجانية لكل مادة، ثم تكمل في تيليجرام.')}<div class="glass panel filters two">${field('المرحلة', 't-stage', `<select id="t-stage">${options(c.stages.map((s) => [s.id, s.name]), g.stage)}</select>`)}${field('الصف', 't-grade', '<select id="t-grade"></select>')}</div><div class="grid2" id="t-list"></div></section>`,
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
    html: `<section class="col">${head('شارك شد حيلك', 'أرسل الرابط لأصدقائك أو دعهم يمسحون الرمز.')}<div class="glass panel share"><img src="./share-qr.png" alt="رمز QR لفتح موقع شد حيلك" width="180" height="180"><div class="stack">${field('رابط المنصة', 's-url', `<input id="s-url" dir="ltr" readonly value="${esc(url)}">`)}<div class="row"><button class="btn primary" data-share>${icon('share')}<span>مشاركة</span></button><button class="btn" data-copy>${icon('copy')}<span>نسخ الرابط</span></button></div><div class="row"><a class="btn small" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${icon('send')}<span>تيليجرام</span></a><a class="btn small" href="./share-qr.png" download="shid-haylak-qr.png">${icon('download')}<span>تنزيل الرمز</span></a></div></div></div></section>`,
    mount(el) {
      const cp = async () => toast((await copy(url)) ? 'نُسخ الرابط' : 'تعذر النسخ. حدد الرابط وانسخه يدوياً'); el.querySelector('[data-copy]').onclick = cp;
      el.querySelector('[data-share]').onclick = async () => { if (!navigator.share) { await cp(); return; } try { await navigator.share({ title: 'منصة شد حيلك', text, url }); } catch (e) { if (e.name !== 'AbortError') await cp(); } };
    },
  };
}
export { BOT, norm };
