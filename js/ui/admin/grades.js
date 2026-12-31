import { esc, getCatalog, gradeName, loadJSON, local } from '../../data/store.js';
import { icon } from '../icons.js';
import { field, options } from '../parts.js';
import { draft } from './draft.js';
import { area, btn, input } from './kit.js';

// أسماء الصفوف وموادها، ووصف كل مادة. تُحفظ في المسودة مباشرة، وما يطابق الأصل لا يُخزّن.
export async function grades(body, alive) {
  const [base, now] = await Promise.all([loadJSON('catalog.json'), getCatalog()]); if (!alive()) return;
  const subs = Object.keys(base.subjects), o = () => draft.cur.catalog || {}, sName = (k) => o().subjects?.[k]?.name || base.subjects[k].name; let g = base.grades.find((x) => x.id === local.get('admin-pick', {}).grade) || base.grades[0], s = g.subjects[0];
  body.innerHTML = `<section class="glass panel stack"><div class="row between"><h2>${icon('layers')}مواد الصف</h2>${btn('data-r="g"', 'restore', 'الأصل', 'small')}</div><div class="filters">${field('الصف', 'g-id', `<select id="g-id">${now.stages.map((t) => `<optgroup label="${esc(t.name)}">${options(base.grades.filter((x) => x.stage === t.id).map((x) => [x.id, gradeName(x)]), g.id)}</optgroup>`).join('')}</select>`)}${field('اسم الصف', 'g-n', input('g-n', '', 'maxlength="50"'))}</div><fieldset class="chips"><legend>المواد الظاهرة في هذا الصف</legend><div></div></fieldset><p class="hint" data-w></p></section>
    <section class="glass panel stack"><div class="row between"><h2>${icon('book')}وصف المادة</h2>${btn('data-r="s"', 'restore', 'الأصل', 'small')}</div><div class="filters">${field('المادة', 's-id', `<select id="s-id">${options(subs.map((k) => [k, base.subjects[k].name]), s)}</select>`)}${field('الاسم', 's-name', input('s-name', '', 'maxlength="40"'))}</div>${field('مواضيع مختصرة', 's-topics', input('s-topics', 'نحو · أدب · بلاغة', 'maxlength="60"'))}${field('الوصف', 's-desc', area('s-desc', '', 'maxlength="200"'))}</section>`;
  const $ = (q) => body.querySelector(q), chips = $('.chips div'), on = () => [...chips.querySelectorAll(':checked')].map((x) => x.value);
  const warn = () => { const n = on().filter((k) => !g.subjects.includes(k)); $('[data-w]').textContent = n.length ? `${n.map(sName).join('، ')}: لا توجد أسئلة أصلية لهذا الصف. أضفها من «بنك الأسئلة».` : 'إخفاء مادة لا يحذف ملفاتها ولا أسئلتها.'; };
  const drawG = () => { const x = o().grades?.[g.id] || {}, l = x.subjects || g.subjects; $('#g-n').value = x.name || g.name; chips.innerHTML = [...l, ...subs.filter((k) => !l.includes(k))].map((k) => `<label class="chip"><input type="checkbox" value="${k}" ${l.includes(k) ? 'checked' : ''}><span>${icon(k)}${esc(sName(k))}</span></label>`).join(''); warn(); };
  const drawS = () => { for (const k of ['name', 'topics', 'desc']) $(`#s-${k}`).value = o().subjects?.[s]?.[k] || base.subjects[s][k]; }, draw = () => { drawG(); drawS(); };
  $('#g-id').onchange = (e) => { g = base.grades.find((x) => x.id === e.target.value); drawG(); }; $('#s-id').onchange = (e) => { s = e.target.value; drawS(); };
  $('#g-n').oninput = (e) => draft.set(`catalog.grades.${g.id}.name`, e.target.value.trim(), g.name);
  chips.onchange = (e) => { if (!on().length) { e.target.checked = true; return; } draft.set(`catalog.grades.${g.id}.subjects`, on(), g.subjects); warn(); };
  for (const k of ['name', 'topics', 'desc']) $(`#s-${k}`).oninput = (e) => draft.set(`catalog.subjects.${s}.${k}`, e.target.value.trim(), base.subjects[s][k]);
  $('[data-r=g]').onclick = () => { draft.set(`catalog.grades.${g.id}`, undefined); drawG(); }; $('[data-r=s]').onclick = () => { draft.set(`catalog.subjects.${s}`, undefined); drawS(); }; body.redraw = draw; draw();
}
