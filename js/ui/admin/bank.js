import { esc, getCatalog, loadJSON, local, norm } from '../../data/store.js';
import { LEVELS, bankIndex, qid } from '../../data/bank.js';
import { icon } from '../icons.js';
import { empty, field, options, segmented, toast } from '../parts.js';
import { read, save } from './api.js';
import { QUIZ, area, btn, download, input, jump, lastPick, pickers, saving, selects } from './kit.js';

const LABEL = 'أسئلة تدريبية من إعداد المنصة — ليست أسئلة وزارية ولا معتمدة رسمياً', MIN = 5;
const LV = { سهل: 1, متوسط: 2, متقدم: 3, صعب: 3 };
// نص حر إلى أسئلة: كل سؤال كتلة، والإجابة الصحيحة تبدأ بنجمة (أو تكون الأولى)
export function parseQuestions(text, unit = '') {
  const ok = [], bad = []; let u = unit;
  for (const block of String(text).replace(/\r/g, '').split(/\n\s*\n/)) {
    const L = block.split('\n').map((l) => l.trim()).filter(Boolean); if (!L.length) continue; const q = { q: '', a: [], l: 2 }; let star = -1;
    for (const l of L) { let m; if ((m = l.match(/^(?:المحور|محور|الفصل|الوحدة)\s*[:：]\s*(.+)$/))) { u = m[1].trim(); continue; } if ((m = l.match(/^(?:المستوى|مستوى)\s*[:：]\s*(.+)$/))) { q.l = LV[m[1].trim()] || +m[1] || 2; continue; } if ((m = l.match(/^(?:الشرح|شرح|ش)\s*[:：]\s*(.+)$/))) { q.e = m[1].trim(); continue; } if ((m = l.match(/^(?:المصدر|مصدر)\s*[:：]\s*(.+)$/))) { q.s = m[1].trim(); continue; }
      if (!q.q) { q.q = l.replace(/^(?:س\s*\d*\s*[:：.)-]|\d+\s*[.)-])\s*/, ''); continue; } const s = /^[*✓✔]/.test(l) || /[*✓✔]$/.test(l); if (s) star = q.a.length; q.a.push(l.replace(/^[*✓✔]\s*|\s*[*✓✔]$/g, '').replace(/^(?:[أابجدھهـ]|[a-dA-D])\s*[.)-]\s*/, '').trim()); }
    if (!q.q && !q.a.length) continue; if (star > 0) q.a.unshift(q.a.splice(star, 1)[0]); if (u) q.u = u; if (![1, 2, 3].includes(q.l)) q.l = 2;
    if (q.q && q.a.length === 4 && new Set(q.a).size === 4 && q.a.every(Boolean)) ok.push(q); else bad.push(`«${(q.q || L[0]).slice(0, 40)}»: ${q.a.length !== 4 ? `فيه ${q.a.length} خيارات والمطلوب 4` : 'خياراته متكررة'}`);
  }
  return { ok, bad };
}
export async function bank(body, alive) {
  const [c, idx, saved] = await Promise.all([getCatalog(), bankIndex(), read(QUIZ)]); if (!alive()) return;
  let data = saved || {}, own = [], hidden = new Set(), base = [], units = [], mode = 'add', at = null, edit = null, shown = 20, dirty = 0; const flt = { unit: '', level: '', src: '', q: '' };
  body.innerHTML = `<div class="glass panel stack"><div class="filters" data-pick>${selects}</div>${segmented('أسئلة هذه المادة', [['add', 'أسئلتي مع الأصلية'], ['replace', 'أسئلتي فقط']], 'add')}<p class="hint" data-info></p><div class="row">${btn('data-new', 'plus', 'سؤال جديد')}${btn('data-bulk', 'list', 'استيراد جماعي')}${btn('data-exp', 'download', 'تصدير أسئلتي')}</div></div>
    <form class="glass panel stack" data-form hidden><h2></h2><div class="filters">${field('المحور', 'q-u', `${input('q-u', 'مثال: الحركة الدائرية', 'list="q-ul" maxlength="80"')}<datalist id="q-ul"></datalist>`)}${field('المستوى', 'q-l', `<select id="q-l">${options([['1', LEVELS[1]], ['2', LEVELS[2]], ['3', LEVELS[3]]], '2')}</select>`)}</div>${field('السؤال', 'q-q', area('q-q', 'نص السؤال', 'dir="auto"'))}<div class="filters">${[0, 1, 2, 3].map((k) => field(k ? `خيار خاطئ ${k}` : 'الإجابة الصحيحة', `q-${k}`, input(`q-${k}`, '', `dir="auto" ${k ? '' : 'class="right"'}`))).join('')}</div>${field('شرح الإجابة (يظهر بعد الاختيار)', 'q-e', area('q-e', 'لماذا هذه هي الإجابة؟', 'dir="auto"'))}${field('مصدر السؤال (للأسئلة الوزارية: السنة والدور)', 'q-s', input('q-s', 'اتركه فارغاً لأسئلتك', 'maxlength="120"'))}<p class="feedback bad" role="alert"></p><div class="row"><button class="btn primary">${icon('check')}<span>إضافة إلى القائمة</span></button>${btn('data-x', 'close', 'إلغاء')}</div></form>
    <div class="glass panel stack" data-imp hidden><h2>استيراد جماعي</h2><p class="lead">الصق الأسئلة، وبين كل سؤال وآخر سطر فارغ. ضع نجمة قبل الإجابة الصحيحة.</p><pre class="sample">المحور: الحركة
مستوى: سهل
ما وحدة قياس القوة؟
* نيوتن
جول
واط
باسكال
شرح: القوة = الكتلة × التعجيل، ووحدتها نيوتن.</pre><textarea id="q-bulk" rows="9" aria-label="الأسئلة"></textarea><p class="feedback" role="status"></p><div class="row">${btn('data-add-bulk', 'check', 'إضافة إلى القائمة', 'primary')}${btn('data-x2', 'close', 'إلغاء')}</div></div>
    <div class="filters">${field('المحور', 'b-u', '<select id="b-u"></select>')}${field('المستوى', 'b-l', `<select id="b-l">${options([['', 'كل المستويات'], ['1', LEVELS[1]], ['2', LEVELS[2]], ['3', LEVELS[3]]])}</select>`)}${field('النوع', 'b-s', `<select id="b-s">${options([['', 'كل الأسئلة'], ['own', 'أسئلتي'], ['base', 'الأصلية'], ['hidden', 'المخفية']])}</select>`)}${field('بحث', 'b-q', input('b-q', 'كلمة من السؤال', 'type="search"'))}</div><span class="count" role="status"></span><div class="stack" data-list></div>
    <div class="glass savebar" hidden><span></span><button type="button" class="btn primary" data-save>${icon('upload')}<span>حفظ ونشر</span></button></div>`;
  const $ = (s) => body.querySelector(s), form = $('[data-form]'), err = form.querySelector('.feedback'), imp = $('[data-imp]'), bar = $('.savebar');
  const ref = () => idx.grades[at[0]]?.[at[1]], touch = (n = 1) => { dirty += n; if (dirty) body.dataset.dirty = '1'; else delete body.dataset.dirty; bar.hidden = !dirty; bar.querySelector('span').textContent = `${dirty} تغييراً لم يُنشر`; };
  const uName = (q) => q.u || 'أسئلة عامة';
  const list = () => {
    const w = norm(flt.q), row = [...own.map((q, n) => ({ ...q, own: n, id: qid(q.q) })), ...base].filter((q) => (!flt.unit || uName(q) === flt.unit) && (!flt.level || (q.l || 2) === +flt.level) && (!w || norm(`${q.q} ${q.a.join(' ')}`).includes(w)) && (!flt.src || (flt.src === 'own' ? q.own !== undefined : flt.src === 'base' ? q.own === undefined && !hidden.has(q.id) : q.own === undefined && hidden.has(q.id))));
    $('.count').textContent = `${row.length} سؤالاً`; const names = [...new Set([...units, ...own.map(uName)])]; $('#q-ul').innerHTML = names.map((n) => `<option value="${esc(n)}">`).join(''); const sel = flt.unit; $('#b-u').innerHTML = options([['', 'كل المحاور'], ...names.map((n) => [n, n])], sel);
    $('[data-info]').textContent = `${own.length} من أسئلتك و${base.length - base.filter((q) => hidden.has(q.id)).length} سؤالاً أصلياً${mode === 'replace' ? own.length >= MIN ? '. الطلاب يرون أسئلتك فقط.' : `. «أسئلتي فقط» يعمل بعد إضافة ${MIN - own.length} أسئلة أخرى.` : '.'}`; body.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.seg === mode));
    $('[data-list]').innerHTML = row.length ? row.slice(0, shown).map((q) => { const off = q.own === undefined && hidden.has(q.id), k = q.own === undefined ? `data-b="${q.id}"` : `data-o="${q.own}"`; return `<article class="glass qrow ${off ? 'draft' : ''}"><div><div class="q-meta"><i class="lv l${q.l || 2}">${LEVELS[q.l || 2]}</i><span>${esc(uName(q))}</span><span>${q.own === undefined ? off ? 'مخفي' : 'أصلي' : 'من إضافتك'}</span></div><b dir="auto">${esc(q.q)}</b><small dir="auto">${icon('check2')}${esc(q.a[0])}</small></div><div class="row tools"><button class="btn icon" data-act="edit" ${k} aria-label="تعديل السؤال">${icon('edit')}</button>${q.own === undefined ? `<button class="btn icon" data-act="hide" ${k} aria-pressed="${!off}" aria-label="إظهار السؤال للطلاب">${icon('eye')}</button>` : `<button class="btn icon danger" data-act="del" ${k} aria-label="حذف السؤال">${icon('trash')}</button>`}</div></article>`; }).join('') + (row.length > shown ? '<button type="button" class="btn" data-more>عرض المزيد</button>' : '') : empty('check', 'لا توجد أسئلة هنا', 'غيّر التصفية أو أضف سؤالاً.');
  };
  const load = async () => {
    const g = $('#f-grade').value, s = $('#f-subject').value; at = [g, s]; const mine = data.banks?.[g]?.[s], r = ref(); own = structuredClone(mine?.questions || []); mode = mine ? mine.mode || 'replace' : 'add'; hidden = new Set(r ? data.hidden?.[r.f] || [] : []); dirty = 0; touch(0); shown = 20; flt.unit = ''; form.hidden = imp.hidden = true;
    const b = r ? await loadJSON(`bank/${r.f}.json`) : null; if (at[0] !== g || at[1] !== s) return; units = b ? b.units.map((u) => u.name) : []; base = b ? b.units.flatMap((u) => u.q.map(([l, q, a, e]) => ({ id: qid(q), u: u.name, l, q, a, e }))) : []; list();
  };
  const changed = () => { if (dirty && !confirm('لديك تغييرات لم تُنشر. هل تتركها؟')) { pickers($('[data-pick]'), c, { grade: at[0], subject: at[1] }, changed); return; } local.set('admin-pick', { ...local.get('admin-pick', {}), grade: $('#f-grade').value, subject: $('#f-subject').value }); load(); };
  const openForm = (q = null, how = null) => { edit = how; form.reset(); imp.hidden = true; form.hidden = false; err.textContent = ''; form.querySelector('h2').textContent = q ? 'تعديل سؤال' : 'سؤال جديد'; form.querySelector('.primary span').textContent = q ? 'اعتماد التعديل' : 'إضافة إلى القائمة'; if (q) { $('#q-u').value = q.u || ''; $('#q-l').value = q.l || 2; $('#q-q').value = q.q; q.a.forEach((a, k) => { $(`#q-${k}`).value = a; }); $('#q-e').value = q.e || ''; $('#q-s').value = q.s || ''; } else $('#q-u').value = flt.unit || units[0] || ''; form.scrollIntoView({ block: 'center' }); $('#q-q').focus({ preventScroll: true }); };
  form.onsubmit = (e) => {
    e.preventDefault(); const V = (s) => $(s).value.trim(), q = { q: V('#q-q'), a: [0, 1, 2, 3].map((k) => V(`#q-${k}`)), u: V('#q-u') || 'أسئلة عامة', l: +V('#q-l') }; if (V('#q-e')) q.e = V('#q-e'); if (V('#q-s')) q.s = V('#q-s');
    if (!q.q || new Set(q.a).size !== 4 || q.a.some((a) => !a)) { err.textContent = 'اكتب السؤال وأربعة خيارات مختلفة.'; return; } const id = qid(q.q); if (own.some((x, n) => qid(x.q) === id && n !== edit?.own)) { err.textContent = 'هذا السؤال موجود في أسئلتك.'; return; }
    if (edit?.own !== undefined) own[edit.own] = q; else { if (edit?.base && edit.base !== id) hidden.add(edit.base); own.unshift(q); } form.hidden = true; touch(); list(); toast('أضيف إلى القائمة. اضغط «حفظ ونشر»');
  };
  $('[data-new]').onclick = () => openForm(); $('[data-x]').onclick = () => { form.hidden = true; }; $('[data-bulk]').onclick = () => { form.hidden = true; imp.hidden = false; imp.scrollIntoView({ block: 'center' }); $('#q-bulk').focus({ preventScroll: true }); }; $('[data-x2]').onclick = () => { imp.hidden = true; };
  const review = () => { const r = parseQuestions($('#q-bulk').value), o = imp.querySelector('.feedback'); o.textContent = $('#q-bulk').value.trim() ? `${r.ok.length} سؤالاً صحيح الصيغة${r.bad.length ? `. تحتاج إصلاحاً: ${r.bad.slice(0, 3).join(' — ')}${r.bad.length > 3 ? ` و${r.bad.length - 3} غيرها` : ''}` : '.'}` : ''; o.classList.toggle('bad', !!r.bad.length); return r; }; $('#q-bulk').oninput = review;
  $('[data-add-bulk]').onclick = () => { const r = review(); if (!r.ok.length || (r.bad.length && !confirm(`ستُضاف ${r.ok.length} وتُترك ${r.bad.length} فيها خطأ. هل تتابع؟`))) return; const have = new Set(own.map((q) => qid(q.q))), n = r.ok.filter((q) => { const id = qid(q.q); if (have.has(id)) return false; have.add(id); return true; }); own = [...n.map((q) => ({ ...q, u: q.u || 'أسئلة عامة' })), ...own]; $('#q-bulk').value = ''; imp.hidden = true; if (n.length) touch(n.length); list(); toast(`أضيف ${n.length} إلى القائمة. اضغط «حفظ ونشر»`); };
  $('[data-exp]').onclick = () => { if (!own.length) { toast('لا توجد أسئلة من إضافتك هنا'); return; } download(`questions-${at.join('-')}.txt`, own.map((q) => [`المحور: ${uName(q)}`, `مستوى: ${LEVELS[q.l || 2]}`, q.q.replace(/\n+/g, ' '), ...q.a.map((a, i) => (i ? a : `* ${a}`)), q.e && `شرح: ${q.e.replace(/\n+/g, ' ')}`, q.s && `المصدر: ${q.s}`].filter(Boolean).join('\n')).join('\n\n'), 'text/plain;charset=utf-8'); };
  $('[data-list]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.more !== undefined) { shown += 30; list(); return; } const o = b.dataset.o !== undefined ? +b.dataset.o : undefined, q = o !== undefined ? own[o] : base.find((x) => x.id === b.dataset.b); if (b.dataset.act === 'edit') openForm(q, o !== undefined ? { own: o } : { base: q.id }); else if (b.dataset.act === 'hide') { if (hidden.has(q.id)) hidden.delete(q.id); else hidden.add(q.id); touch(); list(); } else if (confirm('حذف هذا السؤال من أسئلتك؟')) { own.splice(o, 1); touch(); list(); } };
  body.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { if (mode !== b.dataset.seg) { mode = b.dataset.seg; touch(); list(); } }; }); for (const [id, k, ev] of [['u', 'unit', 'change'], ['l', 'level', 'change'], ['s', 'src', 'change'], ['q', 'q', 'input']]) $(`#b-${id}`).addEventListener(ev, (e) => { flt[k] = e.target.value; shown = 20; list(); });
  $('[data-save]').onclick = async (e) => {
    const r = ref(), [g, s] = at; if (mode === 'replace' && own.length < MIN && own.length && !confirm(`لديك ${own.length} أسئلة فقط، فسيبقى الطلاب يرون الأصلية معها حتى تكتمل ${MIN}. هل تحفظ؟`)) return;
    const n = await saving(e.currentTarget, null, () => save({ path: QUIZ, message: `admin: quiz ${g}/${s}`, update: (d) => { const o = structuredClone(d || {}); o.schema = 1; o.banks ||= {}; o.hidden ||= {}; if (own.length) (o.banks[g] ||= {})[s] = { status: 'practice', label: LABEL, mode, questions: own }; else if (o.banks[g]) { delete o.banks[g][s]; if (!Object.keys(o.banks[g]).length) delete o.banks[g]; } if (r) { if (hidden.size) o.hidden[r.f] = [...hidden]; else delete o.hidden[r.f]; } return o; } })); if (n) { data = n; load(); }
  };
  pickers($('[data-pick]'), c, lastPick(), changed); jump.filter = null; await load(); if (jump.add === 'q') { jump.add = ''; openForm(); }
}
