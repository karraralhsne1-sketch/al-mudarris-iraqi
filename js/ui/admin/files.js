import { esc, fileUrl, getCatalog, getLibrary, gradeName, local, norm } from '../../data/store.js';
import { icon } from '../icons.js';
import { empty, field, options, segmented, toast } from '../parts.js';
import { read, save, toBase64 } from './api.js';
import { DONE, LIB, btn, flip, gName, input, isLink, jump, lastPick, pickers, saving, selects, uid } from './kit.js';

const MAX_MB = 25, EXT = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'webp'], nameOf = (f) => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
export async function files(body, alive) {
  const [c, base, saved] = await Promise.all([getCatalog(), getLibrary(), read(LIB)]); if (!alive()) return;
  let items = saved?.items || [], edit = null, mode = 'file', shown = 30; const types = Object.fromEntries(base.types.map((t) => [t.id, t.name])), flt = { grade: '', type: '', state: '' };
  body.innerHTML = `<form class="glass panel stack"><h2></h2><div class="filters">${selects}${field('القسم', 'f-type', `<select id="f-type">${options(base.types.map((t) => [t.id, t.name]), 'booklets')}</select>`)}</div>
      ${segmented('مصدر الملف', [['file', 'رفع ملفات'], ['link', 'رابط خارجي']], 'file')}
      <label class="drop" for="f-file">${icon('upload')}<b>اختر ملفاً أو عدة ملفات</b><small>PDF أو Word أو PowerPoint أو صورة، حتى ${MAX_MB} ميغابايت للملف</small><input class="sr" type="file" id="f-file" multiple accept="${EXT.map((x) => `.${x}`).join(',')}"></label>
      <label class="field" for="f-url" hidden><span>الرابط (Google Drive يُعرض داخل الموقع)</span>${input('f-url', 'https://', 'type="url" dir="ltr"')}</label>
      <div data-one>${field('العنوان', 'f-title', input('f-title', 'مثال: ملزمة الفصل الأول', 'maxlength="140"'))}</div><div data-many class="stack" hidden></div>
      <details data-extra><summary>تفاصيل اختيارية</summary><div class="filters">${field('الفصل أو الوحدة', 'f-unit', input('f-unit', 'الفصل الأول', 'maxlength="60"'))}${field('السنة', 'f-year', input('f-year', '2026-2027'))}${field('المؤلف أو المصدر', 'f-source', input('f-source', 'اسم الأستاذ أو الجهة', 'maxlength="120"'))}</div></details>
      ${flip('id="f-pin"', 'تثبيت في أعلى القائمة', false)}${flip('id="f-draft"', 'حفظ كمسودة', false, 'لا يظهر للطلاب حتى تنشره')}
      <p class="feedback" role="status"></p><div class="row"><button class="btn primary" data-save>${icon('check')}<span></span></button>${btn('data-cancel hidden', 'close', 'إلغاء التعديل')}</div></form>
    <div class="row between"><h2>الملفات المضافة</h2><span class="count"></span></div>
    <div class="filters">${field('بحث', 'f-find', input('f-find', 'العنوان أو المادة', 'type="search"'))}${field('الصف', 'l-grade', `<select id="l-grade">${options([['', 'كل الصفوف'], ...c.grades.map((g) => [g.id, gradeName(g)])])}</select>`)}${field('القسم', 'l-type', `<select id="l-type">${options([['', 'كل الأقسام'], ...base.types.map((t) => [t.id, t.name])])}</select>`)}${field('الحالة', 'l-state', `<select id="l-state">${options([['', 'الكل'], ['live', 'منشور'], ['draft', 'مسودة'], ['pin', 'مثبّت']])}</select>`)}</div><div class="stack" data-list></div>`;
  const f = body.querySelector('form'), $ = (s) => body.querySelector(s), out = $('.feedback'), drop = $('.drop'), urlBox = f.querySelector('label[for=f-url]'), many = $('[data-many]'), say = (t, bad = false) => { out.textContent = t; out.classList.toggle('bad', bad); };
  const picks = () => [...$('#f-file').files];
  const setMode = (m) => { mode = m; f.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.seg === m)); drop.hidden = m !== 'file'; urlBox.hidden = m !== 'link'; picked(); };
  const picked = () => { const l = mode === 'file' ? picks() : [], multi = l.length > 1; drop.querySelector('b').textContent = multi ? `${l.length} ملفات` : l[0] ? l[0].name : edit && !isLink(edit.url) ? 'الملف الحالي محفوظ. اختر ملفاً لاستبداله' : 'اختر ملفاً أو عدة ملفات'; if (l.length === 1 && !$('#f-title').value) $('#f-title').value = nameOf(l[0]); $('[data-one]').hidden = multi; many.hidden = !multi; many.innerHTML = multi ? `<span class="lab">عناوين الملفات</span>${l.map((x, i) => `<input data-t="${i}" maxlength="140" aria-label="عنوان الملف ${i + 1}" value="${esc(nameOf(x))}">`).join('')}` : ''; };
  const reset = (i = null) => {
    edit = i; f.reset(); pickers(f, c, i || lastPick()); say(''); $('#f-type').value = i?.type || local.get('admin-pick', {}).type || 'booklets'; $('#f-file').multiple = !i;
    if (i) { $('#f-title').value = i.title; $('#f-year').value = i.year || ''; $('#f-source').value = i.source || ''; $('#f-unit').value = i.unit || ''; $('#f-pin').checked = !!i.pin; $('#f-draft').checked = !!i.draft; if (isLink(i.url)) $('#f-url').value = i.url; $('[data-extra]').open = !!(i.year || i.source || i.unit); }
    setMode(i && isLink(i.url) ? 'link' : 'file'); f.querySelector('h2').textContent = i ? 'تعديل ملف' : 'إضافة ملفات'; $('[data-save] span').textContent = i ? 'حفظ التعديل' : 'نشر'; $('[data-cancel]').hidden = !i;
  };
  f.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => setMode(b.dataset.seg); }); $('#f-file').onchange = picked; $('[data-cancel]').onclick = () => reset();
  const line = (i) => [gName(c, i.grade), c.subjects[i.subject]?.name || i.subject, types[i.type] || i.type, i.unit].filter(Boolean).join(' · ');
  const list = () => {
    const q = norm($('#f-find').value), all = [...items].reverse().filter((i) => (!q || norm(`${i.title} ${line(i)} ${i.source || ''}`).includes(q)) && (!flt.grade || i.grade === flt.grade) && (!flt.type || i.type === flt.type) && (!flt.state || (flt.state === 'live' ? !i.draft : i[flt.state]))), l = all.slice(0, shown); $('.count').textContent = all.length === items.length ? `${items.length} ملف` : `${all.length} من ${items.length}`;
    $('[data-list]').innerHTML = l.length ? l.map((i) => `<div class="glass tile flat ${i.draft ? 'draft' : ''}"><span class="badge">${icon(i.pin ? 'pin' : 'file')}</span><span class="tile-text"><b>${esc(i.title)}</b><small>${i.draft ? 'مسودة · ' : ''}${esc(line(i))}</small></span><span class="row tools"><a class="btn icon" href="${fileUrl(i.url)}" target="_blank" rel="noopener" aria-label="فتح ${esc(i.title)}">${icon('external')}</a><button class="btn icon" data-flag="pin" data-id="${esc(i.id)}" aria-pressed="${!!i.pin}" aria-label="تثبيت ${esc(i.title)}">${icon('pin')}</button><button class="btn icon" data-flag="draft" data-id="${esc(i.id)}" aria-pressed="${!i.draft}" aria-label="إظهار ${esc(i.title)} للطلاب">${icon('eye')}</button><button class="btn icon" data-edit="${esc(i.id)}" aria-label="تعديل ${esc(i.title)}">${icon('edit')}</button><button class="btn icon danger" data-del="${esc(i.id)}" aria-label="حذف ${esc(i.title)}">${icon('trash')}</button></span></div>`).join('') + (all.length > shown ? '<button type="button" class="btn" data-more>عرض المزيد</button>' : '') : empty('book', items.length ? 'لا توجد نتائج' : 'لم تضف ملفات بعد', items.length ? 'غيّر البحث أو التصفية.' : 'أول ملف تنشره يظهر هنا وفي صفحة الصف.');
  };
  const owned = (i) => (i && /^content\/files\//.test(i.url) ? [i.url] : []), put = (d, l) => ({ ...(d || {}), schema: 1, items: l });
  $('[data-list]').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.more !== undefined) { shown += 30; list(); return; } const i = items.find((x) => x.id === (b.dataset.edit || b.dataset.del || b.dataset.id)); if (!i) return;
    if (b.dataset.edit) { reset(i); f.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (b.dataset.flag) { const k = b.dataset.flag, r = await saving(b, null, () => save({ path: LIB, message: `admin: update ${i.id}`, update: (d) => put(d, (d?.items || []).map((x) => { if (x.id !== i.id) return x; const y = { ...x }; if (y[k]) delete y[k]; else y[k] = true; return y; })) })); if (r) { items = r.items; list(); } return; }
    if (!confirm(`حذف «${i.title}» من الموقع؟ يمكنك استرجاعه لاحقاً من السجل.`)) return; const r = await saving(b, null, () => save({ path: LIB, message: `admin: delete ${i.id}`, remove: owned(i), update: (d) => put(d, (d?.items || []).filter((x) => x.id !== i.id)) })); if (r) { items = r.items; if (edit?.id === i.id) reset(); list(); }
  };
  f.onsubmit = async (e) => {
    e.preventDefault(); const V = (s) => $(s).value.trim(), g = V('#f-grade'), k = V('#f-subject'), type = V('#f-type'), opt = { year: V('#f-year'), source: V('#f-source'), unit: V('#f-unit'), pin: $('#f-pin').checked, draft: $('#f-draft').checked };
    const make = (id, title, url) => { const o = { id, grade: g, subject: k, type, title, url, addedAt: edit?.addedAt || new Date().toISOString() }; for (const [a, v] of Object.entries(opt)) if (v) o[a] = v; return o; };
    const l = mode === 'file' ? picks() : [], titles = l.length > 1 ? [...many.querySelectorAll('[data-t]')].map((x) => x.value.trim()) : [V('#f-title')], uploads = [], add = []; let remove = [];
    if (titles.some((t) => !t)) { say('اكتب عنوان كل ملف.', true); return; }
    if (mode === 'link') { if (!isLink(V('#f-url'))) { say('اكتب رابطاً كاملاً يبدأ بـ https://', true); return; } add.push(make(edit?.id || uid(), titles[0], V('#f-url'))); } else if (l.length) for (const [n, file] of l.entries()) {
      const x = file.name.split('.').pop().toLowerCase(); if (!EXT.includes(x)) { say(`«${file.name}» نوعه غير مدعوم. استخدم PDF أو Word أو PowerPoint أو صورة.`, true); return; } if (!file.size) { say(`«${file.name}» فارغ.`, true); return; } if (file.size > MAX_MB * 1048576) { say(`«${file.name}» حجمه ${(file.size / 1048576).toFixed(0)} ميغابايت. الحد ${MAX_MB}. ارفعه إلى Google Drive وأضفه كرابط.`, true); return; }
      const url = `content/files/${g}/${k}/${uid()}.${x}`; uploads.push({ path: url, file }); add.push(make(edit?.id || uid(), titles[n], url));
    } else if (edit && !isLink(edit.url)) add.push(make(edit.id, titles[0], edit.url)); else { say('اختر ملفاً أو أضف رابطاً.', true); return; }
    if (edit && edit.url !== add[0].url) remove = owned(edit);
    const r = await saving($('[data-save]'), out, async (tell) => { for (const [n, u] of uploads.entries()) { tell(`جارٍ تجهيز الملف ${n + 1} من ${uploads.length}. لا تغلق الصفحة.`); u.base64 = await toBase64(u.file); } tell(uploads.length ? 'جارٍ الرفع. لا تغلق الصفحة.' : 'جارٍ الحفظ.'); return save({ path: LIB, uploads, remove, message: add.length > 1 ? `admin: files ${add.length}` : `admin: ${edit ? 'update' : 'add'} ${add[0].id}`, update: (d) => { const cur = d?.items || [], ids = new Set(add.map((a) => a.id)); return put(d, edit && cur.some((q) => ids.has(q.id)) ? cur.map((q) => (ids.has(q.id) ? add[0] : q)) : [...cur, ...add]); } }); });
    if (r) { items = r.items; local.set('admin-pick', { grade: g, subject: k, type }); reset(); list(); say(DONE); }
  };
  $('#f-find').oninput = () => { shown = 30; list(); }; for (const k of ['grade', 'type', 'state']) $(`#l-${k}`).onchange = (e) => { flt[k] = e.target.value; shown = 30; list(); }; if (jump.filter) for (const k of ['grade', 'type', 'state']) if (jump.filter[k]) { flt[k] = jump.filter[k]; $(`#l-${k}`).value = flt[k]; } reset(); jump.filter = null; list();
}
