import { esc, fileUrl, getCatalog, getLibrary, gradeName, local } from '../data/store.js';
import { icon } from './icons.js';
import { copy, empty, field, head, loading, options, segmented, toast } from './parts.js';
import { REPO, login, read, save, session, toBase64 } from './admin-api.js';

const LIB = 'content/library.json', QUIZ = 'content/quizzes.json', MAX_MB = 25;
const EXT = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'webp'];
const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Shid Haylak Admin')}&description=${encodeURIComponent('Shid Haylak content admin')}&target_name=${REPO.owner}&expires_in=90&contents=write`;
const KEYS = 'https://github.com/settings/personal-access-tokens';
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const btn = (attr, ico, label, cls = '') => `<button type="button" class="btn ${cls}" ${attr}>${icon(ico)}<span>${label}</span></button>`;
const input = (id, ph = '', extra = '') => `<input id="${id}" placeholder="${ph}" autocomplete="off" ${extra}>`;

export async function adminScreen() {
  return {
    title: 'لوحة الإدارة', html: `<section class="col wide admin">${loading()}</section>`,
    async mount(el) {
      const box = el.querySelector('.admin'); if (!session.get()) { gate(box); return; }
      try { panel(box, await login(session.get())); } catch (e) { if (e.status !== 0) session.clear(); gate(box, e.message); }
    },
  };
}

const steps = `<ol class="steps"><li>افتح <a href="${NEW_KEY}" target="_blank" rel="noopener">صفحة إنشاء المفتاح</a> وأنت داخل حساب GitHub المالك للموقع.</li><li>في <b dir="ltr">Repository access</b> اختر <b dir="ltr">Only select repositories</b> ثم <b dir="ltr">${esc(REPO.name)}</b>.</li><li>في <b dir="ltr">Permissions</b> تأكد أن <b dir="ltr">Contents</b> على <b dir="ltr">Read and write</b>.</li><li>اضغط <b dir="ltr">Generate token</b> وانسخ المفتاح. يظهر مرة واحدة فقط.</li></ol>`;

function gate(box, error = '') {
  document.documentElement.classList.remove('is-admin');
  box.innerHTML = `${head('لوحة الإدارة', 'الدخول للمالك ومن يسمح له فقط.')}<form class="glass panel stack">${field('مفتاح الدخول', 'k', input('k', 'github_pat_…', 'type="password" dir="ltr" required'))}
    <label class="check"><input type="checkbox" id="keep"><span>تذكرني على هذا الجهاز. لا تفعّله على جهاز غيرك.</span></label><p class="feedback bad" role="alert">${esc(error)}</p><button class="btn primary wide">${icon('lock')}<span>دخول</span></button></form>
    <details class="glass panel"><summary>كيف أحصل على مفتاح؟</summary>${steps}</details>`;
  const f = box.querySelector('form'), b = f.querySelector('button'), out = f.querySelector('.feedback');
  f.onsubmit = async (e) => {
    e.preventDefault(); const t = f.k.value.trim(); if (!t) return; b.disabled = true; out.textContent = '';
    try { const who = await login(t); session.set(t, f.keep.checked); f.k.value = ''; panel(box, who); } catch (x) { out.textContent = x.message; b.disabled = false; }
  };
}

function panel(box, who) {
  document.documentElement.classList.add('is-admin');
  const T = [['files', 'الكتب والملازم'], ['quiz', 'الأسئلة'], ['access', 'الصلاحيات']], V = { files, quiz, access };
  box.innerHTML = `${head('لوحة الإدارة', `دخلت باسم <bdi>${esc(who)}</bdi>. أي حفظ يظهر في الموقع خلال دقيقة أو دقيقتين.`)}<div class="row between">${segmented('أقسام الإدارة', T, 'files')}${btn('data-out', 'close', 'خروج', 'small')}</div><div id="adm-body" class="stack"></div>`;
  const body = box.querySelector('#adm-body'); let run = 0;
  const open = async (t) => {
    const me = ++run; body.innerHTML = loading();
    try { await V[t](body, () => me === run); } catch (e) { if (me !== run) return; if (e.status === 401) { session.clear(); gate(box, e.message); return; } body.innerHTML = empty('info', 'تعذر الفتح', esc(e.message), btn('data-r', 'refresh', 'إعادة المحاولة')); body.querySelector('[data-r]').onclick = () => open(t); }
  };
  box.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { box.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); open(b.dataset.seg); }; });
  box.querySelector('[data-out]').onclick = () => { session.clear(); gate(box); toast('خرجت من لوحة الإدارة'); }; open('files');
}

// قائمتا الصف والمادة، مشتركتان بين الكتب والأسئلة
function pickers(root, c, start, onChange) {
  const G = root.querySelector('[data-grade]'), S = root.querySelector('[data-subject]');
  G.innerHTML = c.stages.map((s) => `<optgroup label="${esc(s.name)}">${options(c.grades.filter((g) => g.stage === s.id).map((g) => [g.id, gradeName(g)]), start.grade)}</optgroup>`).join('');
  const subs = (sel) => { const g = c.grades.find((x) => x.id === G.value); S.innerHTML = options(g.subjects.map((k) => [k, c.subjects[k].name]), g.subjects.includes(sel) ? sel : g.subjects[0]); };
  subs(start.subject); G.onchange = () => { subs(S.value); onChange?.(); }; S.onchange = () => onChange?.();
}
const selects = `${field('الصف', 'f-grade', '<select id="f-grade" data-grade></select>')}${field('المادة', 'f-subject', '<select id="f-subject" data-subject></select>')}`;
const lastPick = () => ({ grade: local.get('grade') || 's6-sci', ...local.get('admin-pick', {}) });

async function files(body, alive) {
  const [c, base, saved] = await Promise.all([getCatalog(), getLibrary(), read(LIB)]); if (!alive()) return;
  let items = saved?.items || [], edit = null;
  const types = Object.fromEntries(base.types.map((t) => [t.id, t.name]));
  body.innerHTML = `<form class="glass panel stack"><h2></h2><div class="filters">${selects}${field('القسم', 'f-type', `<select id="f-type">${options(base.types.map((t) => [t.id, t.name]), 'booklets')}</select>`)}${field('السنة (اختياري)', 'f-year', input('f-year', '2026-2027'))}</div>
      ${field('العنوان', 'f-title', input('f-title', 'مثال: ملزمة الفصل الأول', 'required maxlength="140"'))}${field('المؤلف أو المصدر (اختياري)', 'f-source', input('f-source', 'اسم الأستاذ أو الجهة', 'maxlength="120"'))}
      ${segmented('مصدر الملف', [['file', 'رفع ملف'], ['link', 'رابط خارجي']], 'file')}
      <label class="drop" for="f-file">${icon('download')}<b>اختر ملفاً من جهازك</b><small>PDF أو Word أو PowerPoint أو صورة، حتى ${MAX_MB} ميغابايت</small><input class="sr" type="file" id="f-file" accept="${EXT.map((x) => `.${x}`).join(',')}"></label>
      <label class="field" for="f-url" hidden><span>الرابط</span>${input('f-url', 'https://', 'type="url" dir="ltr"')}</label>
      <p class="feedback" role="status"></p><div class="row"><button class="btn primary" data-save>${icon('check')}<span></span></button>${btn('data-cancel hidden', 'close', 'إلغاء التعديل')}</div></form>
    <div class="row between"><h2>الملفات المضافة</h2><span class="count"></span></div>${input('f-find', 'ابحث بالعنوان أو الصف أو المادة', 'type="search" aria-label="بحث في الملفات"')}<div class="stack" data-list></div>`;
  const f = body.querySelector('form'), $ = (s) => body.querySelector(s), out = $('.feedback'), drop = $('.drop'), urlBox = f.querySelector('label[for=f-url]'); let mode = 'file';
  const say = (t, bad = false) => { out.textContent = t; out.classList.toggle('bad', bad); };
  const setMode = (m) => { mode = m; f.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.seg === m)); drop.hidden = m !== 'file'; urlBox.hidden = m !== 'link'; };
  const picked = () => { const x = $('#f-file').files[0]; drop.querySelector('b').textContent = x ? x.name : edit && !/^https?:/.test(edit.url) ? 'الملف الحالي محفوظ. اختر ملفاً لاستبداله' : 'اختر ملفاً من جهازك'; if (x && !$('#f-title').value) $('#f-title').value = x.name.replace(/\.[^.]+$/, ''); };
  const reset = (i = null) => {
    edit = i; f.reset(); pickers(f, c, i || lastPick()); say(''); $('#f-type').value = i?.type || local.get('admin-pick', {}).type || 'booklets';
    if (i) { $('#f-title').value = i.title; $('#f-year').value = i.year || ''; $('#f-source').value = i.source || ''; if (/^https?:/.test(i.url)) $('#f-url').value = i.url; }
    setMode(i && /^https?:/.test(i.url) ? 'link' : 'file'); picked(); f.querySelector('h2').textContent = i ? 'تعديل ملف' : 'إضافة ملف جديد'; $('[data-save] span').textContent = i ? 'حفظ التعديل' : 'نشر الملف'; $('[data-cancel]').hidden = !i;
  };
  f.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => setMode(b.dataset.seg); }); $('#f-file').onchange = picked; $('[data-cancel]').onclick = () => reset();
  const gName = (id) => { const g = c.grades.find((x) => x.id === id); return g ? gradeName(g) : id; };
  const line = (i) => `${gName(i.grade)} · ${c.subjects[i.subject]?.name || i.subject} · ${types[i.type] || i.type}`;
  const list = () => {
    const q = $('#f-find').value.trim(), l = [...items].reverse().filter((i) => !q || `${i.title} ${line(i)} ${i.source || ''}`.includes(q)); $('.count').textContent = `${items.length} ملف`;
    $('[data-list]').innerHTML = l.length ? l.map((i) => `<div class="glass tile flat"><span class="badge">${icon('file')}</span><span class="tile-text"><b>${esc(i.title)}</b><small>${esc(line(i))}</small></span><span class="row tools"><a class="btn icon" href="${fileUrl(i.url)}" target="_blank" rel="noopener" aria-label="فتح ${esc(i.title)}">${icon('external')}</a><button class="btn icon" data-edit="${esc(i.id)}" aria-label="تعديل ${esc(i.title)}">${icon('edit')}</button><button class="btn icon danger" data-del="${esc(i.id)}" aria-label="حذف ${esc(i.title)}">${icon('trash')}</button></span></div>`).join('') : empty('book', q ? 'لا توجد نتائج' : 'لم تضف ملفات بعد', q ? 'غيّر كلمة البحث.' : 'أول ملف تنشره يظهر هنا وفي صفحة الصف.');
    body.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => { reset(items.find((i) => i.id === b.dataset.edit)); f.scrollIntoView({ block: 'center' }); }; });
    body.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => del(items.find((i) => i.id === b.dataset.del), b); });
  };
  const owned = (i) => (i && /^content\/files\//.test(i.url) ? [i.url] : []);
  const del = async (i, b) => {
    if (!confirm(`حذف «${i.title}» من الموقع؟`)) return; b.disabled = true;
    try { items = (await save({ path: LIB, message: `admin: delete ${i.id}`, remove: owned(i), update: (d) => ({ schema: 1, items: (d?.items || []).filter((x) => x.id !== i.id) }) })).items; if (edit?.id === i.id) reset(); list(); toast('حُذف الملف'); } catch (e) { b.disabled = false; toast(e.message); }
  };
  f.onsubmit = async (e) => {
    e.preventDefault(); const file = $('#f-file').files[0], link = $('#f-url').value.trim(), it = { id: edit?.id || uid(), grade: $('#f-grade').value, subject: $('#f-subject').value, type: $('#f-type').value, title: $('#f-title').value.trim(), url: edit?.url || '', addedAt: edit?.addedAt || new Date().toISOString() };
    const y = $('#f-year').value.trim(), s = $('#f-source').value.trim(); if (y) it.year = y; if (s) it.source = s;
    if (!it.title) { say('اكتب عنوان الملف.', true); return; }
    const uploads = []; let remove = [];
    if (mode === 'link') { if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(link)) { say('اكتب رابطاً كاملاً يبدأ بـ https://', true); return; } it.url = link; } else if (file) {
      const x = file.name.split('.').pop().toLowerCase(); if (!EXT.includes(x)) { say('نوع الملف غير مدعوم. استخدم PDF أو Word أو PowerPoint أو صورة.', true); return; }
      if (!file.size) { say('الملف فارغ.', true); return; } if (file.size > MAX_MB * 1048576) { say(`حجم الملف ${(file.size / 1048576).toFixed(0)} ميغابايت. الحد ${MAX_MB}. ارفعه إلى Google Drive وأضفه كرابط.`, true); return; }
      it.url = `content/files/${it.grade}/${it.subject}/${uid()}.${x}`; uploads.push({ path: it.url, file });
    } else if (!it.url || /^https?:/.test(it.url)) { say('اختر ملفاً أو أضف رابطاً.', true); return; }
    if (edit && edit.url !== it.url) remove = owned(edit);
    const b = $('[data-save]'); b.disabled = true; say(uploads.length ? 'جارٍ رفع الملف. لا تغلق الصفحة.' : 'جارٍ الحفظ.');
    try {
      for (const u of uploads) u.base64 = await toBase64(u.file);
      items = (await save({ path: LIB, uploads, remove, message: `admin: ${edit ? 'update' : 'add'} ${it.id}`, update: (d) => { const l = d?.items || [], n = l.findIndex((q) => q.id === it.id); return { schema: 1, items: n < 0 ? [...l, it] : l.map((q, k) => (k === n ? it : q)) }; } })).items;
      local.set('admin-pick', { grade: it.grade, subject: it.subject, type: it.type }); reset(); list(); say('تم الحفظ. يظهر للطلاب بعد اكتمال النشر.'); toast('تم الحفظ');
    } catch (x) { say(x.message, true); } finally { b.disabled = false; }
  };
  $('#f-find').oninput = list; reset(); list();
}

async function quiz(body, alive) {
  const [c, saved] = await Promise.all([getCatalog(), read(QUIZ)]); if (!alive()) return; let banks = saved?.banks || {}, qs = [], dirty = false;
  body.innerHTML = `<form class="glass panel stack"><h2>أسئلة المادة</h2><div class="filters">${selects}</div><p class="notice">${icon('info')}<span>يحتاج الاختبار 5 أسئلة على الأقل ليستبدل الأسئلة التدريبية الحالية. تظهر للطالب أول خمسة، والخيارات تُخلط تلقائياً.</span></p><div class="stack" data-qs></div>${btn('data-add', 'plus', 'إضافة سؤال')}<p class="feedback" role="status"></p><div class="row"><button class="btn primary" data-save>${icon('check')}<span>حفظ ونشر</span></button>${btn('data-clear', 'trash', 'العودة إلى الأسئلة الأصلية', 'danger')}</div></form>`;
  const f = body.querySelector('form'), $ = (s) => body.querySelector(s), G = $('#f-grade'), S = $('#f-subject'), out = $('.feedback'), say = (t, bad = false) => { out.textContent = t; out.classList.toggle('bad', bad); };
  const blank = () => ({ q: '', a: ['', '', '', ''] }), key = () => [G.value, S.value]; let at = null;
  const draw = () => {
    $('[data-qs]').innerHTML = qs.map((q, n) => `<fieldset class="q-edit"><legend>السؤال ${n + 1}</legend><textarea rows="2" data-q="${n}" aria-label="نص السؤال ${n + 1}" placeholder="نص السؤال">${esc(q.q)}</textarea><div class="filters">${q.a.map((a, k) => `<input data-n="${n}" data-k="${k}" class="${k ? '' : 'right'}" value="${esc(a)}" aria-label="${k ? `خيار خاطئ ${k}` : 'الإجابة الصحيحة'}" placeholder="${k ? `خيار خاطئ ${k}` : 'الإجابة الصحيحة'}">`).join('')}</div><button type="button" class="btn small danger" data-rm="${n}">${icon('trash')}<span>حذف السؤال</span></button></fieldset>`).join('');
    body.querySelectorAll('[data-q]').forEach((t) => { t.oninput = () => { qs[+t.dataset.q].q = t.value; dirty = true; }; }); body.querySelectorAll('[data-k]').forEach((t) => { t.oninput = () => { qs[+t.dataset.n].a[+t.dataset.k] = t.value; dirty = true; }; });
    body.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { qs.splice(+b.dataset.rm, 1); dirty = true; draw(); }; });
    $('[data-clear]').hidden = !banks[G.value]?.[S.value];
  };
  const load = () => { at = key(); const own = banks[at[0]]?.[at[1]]?.questions; qs = own ? structuredClone(own) : Array.from({ length: 5 }, blank); dirty = false; say(own ? `${own.length} سؤال محفوظ لهذه المادة.` : ''); draw(); };
  const changed = () => { if (dirty && !confirm('لديك أسئلة لم تُحفظ. هل تريد تركها؟')) pickers(f, c, { grade: at[0], subject: at[1] }, changed); else load(); };
  pickers(f, c, lastPick(), changed);
  $('[data-add]').onclick = () => { qs.push(blank()); dirty = true; draw(); body.querySelector(`[data-q="${qs.length - 1}"]`).focus(); };
  const store = async (next, msg) => { const [g, s] = at, b = $('[data-save]'); b.disabled = true; say('جارٍ الحفظ.'); try { banks = (await save({ path: QUIZ, message: `admin: quiz ${g}/${s}`, update: (d) => { const all = structuredClone(d?.banks || {}); all[g] ||= {}; if (next) all[g][s] = next; else delete all[g][s]; if (!Object.keys(all[g]).length) delete all[g]; return { schema: 1, banks: all }; } })).banks; load(); say(msg); toast('تم الحفظ'); } catch (e) { say(e.message, true); } finally { b.disabled = false; } };
  f.onsubmit = (e) => {
    e.preventDefault(); const list = qs.map((q) => ({ q: q.q.trim(), a: q.a.map((a) => a.trim()) })).filter((q) => q.q || q.a.some(Boolean));
    if (list.length < 5) { say(`أضف ${5 - list.length} أسئلة أخرى على الأقل.`, true); return; }
    const bad = list.findIndex((q) => !q.q || new Set(q.a).size !== 4 || q.a.some((a) => !a)); if (bad >= 0) { say(`السؤال ${bad + 1} يحتاج نصاً وأربعة خيارات مختلفة.`, true); return; }
    if (new Set(list.map((q) => q.q)).size !== list.length) { say('يوجد سؤال مكرر.', true); return; }
    store({ status: 'practice', label: 'أسئلة تدريبية من إعداد المنصة — ليست أسئلة وزارية ولا معتمدة رسمياً', questions: list }, 'تم الحفظ. تظهر الأسئلة الجديدة بعد اكتمال النشر.');
  };
  $('[data-clear]').onclick = () => { if (confirm('حذف أسئلتك لهذه المادة والعودة إلى الأسئلة الأصلية؟')) store(null, 'عادت الأسئلة الأصلية.'); }; load();
}

async function access(body) {
  const link = `${location.origin}${location.pathname}#/admin`;
  body.innerHTML = `<div class="glass panel stack"><h2>السماح لشخص آخر</h2><p class="lead">أنشئ له مفتاحاً منفصلاً من حسابك وسمّه باسمه، ثم أرسل له المفتاح ورابط اللوحة على الخاص.</p>${steps}<div class="row">${btn('data-link', 'copy', 'نسخ رابط اللوحة')}<a class="btn" href="${NEW_KEY}" target="_blank" rel="noopener">${icon('users')}<span>مفتاح جديد</span></a></div></div>
    <div class="glass panel stack"><h2>إلغاء صلاحية شخص</h2><p class="lead">احذف مفتاحه من GitHub، فيتوقف دخوله فوراً ولا يتأثر غيره.</p><div class="row"><a class="btn" href="${KEYS}" target="_blank" rel="noopener">${icon('lock')}<span>إدارة المفاتيح</span></a></div></div>
    <p class="notice">${icon('info')}<span>من يملك المفتاح يستطيع تعديل كل ملفات الموقع، لا الكتب فقط. أعطه لمن تثق به، ولا تنشره في مجموعة أو صورة.</span></p>`;
  body.querySelector('[data-link]').onclick = async () => toast((await copy(link)) ? 'نُسخ رابط اللوحة' : link);
}
