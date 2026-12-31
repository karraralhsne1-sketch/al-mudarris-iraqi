import { GATES, HOME, STATIONS } from '../../config.js';
import { esc, getCatalog, gradeName } from '../../data/store.js';
import { TONES, recolor } from '../../data/tones.js';
import { icon, LOGO } from '../icons.js';
import { live } from '../notices.js';
import { empty } from '../parts.js';
import { draft } from './draft.js';
import { btn, flip, isLink, jump, sheet, uid } from './kit.js';
import { FORMS, fieldId } from './schema.js';

const okUrl = (v) => isLink(v) || /^#\/[\w/%-]*$/.test(v), today = () => new Date().toISOString().slice(0, 10);
const D = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }), dateText = (d) => D.format(new Date(`${d}T12:00:00`));

// ——— رسم حقل واحد. v هي القيمة الحالية، وf وصف الحقل من schema.js
function control(f, v, id, grades) {
  const hint = f.h ? `<small class="fh">${f.h}</small>` : '', wrap = (c) => `<div class="field ${f.t === 'area' || f.t === 'grades' ? 'full' : ''}"><label for="${id}"><span>${f.l}</span></label>${c}${hint}</div>`, max = f.max ? `maxlength="${f.max}"` : '';
  switch (f.t) {
    case 'area': return wrap(`<textarea id="${id}" rows="${f.rows || 2}" ${max} placeholder="${esc(f.ph || '')}">${esc(v ?? '')}</textarea>`);
    case 'num': return wrap(`<input id="${id}" type="number" inputmode="numeric" min="${f.min}" max="${f.max}" value="${esc(v)}">`);
    case 'date': return wrap(`<input id="${id}" type="date" value="${esc(v || '')}">`);
    case 'range': return wrap(`<input id="${id}" type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${esc(v)}">`);
    case 'flag': return flip(`id="${id}"`, f.l, f.on ? v === f.on : !!v, f.h || '');
    case 'seg': return `<div class="field full" role="group" aria-label="${f.l}"><span>${f.l}</span><div class="seg" id="${id}">${f.of.map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${String(k) === String(v)}">${t}</button>`).join('')}</div>${hint}</div>`;
    case 'swatch': return `<div class="swatches" id="${id}" role="group" aria-label="${f.l}">${f.of.map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}"><i style="background:${recolor('linear-gradient(150deg,#a883f5,#7a4de6 38%,#3f1f86 68%,#1b0a40)', TONES[k])}"></i><span>${t}</span></button>`).join('')}</div>`;
    case 'grades': return `<fieldset class="chips full" id="${id}"><legend>${f.l}${f.h ? ` — ${f.h}` : ''}</legend><div>${grades.map((g) => `<label class="chip"><input type="checkbox" value="${g.id}" ${v?.includes(g.id) ? 'checked' : ''}><span>${esc(gradeName(g))}</span></label>`).join('')}</div></fieldset>`;
    default: return wrap(`<input id="${id}" ${f.ltr ? 'dir="ltr"' : ''} ${max} autocomplete="off" placeholder="${esc(f.ph || '')}" value="${esc(v ?? '')}">`);
  }
}
function readControl(f, el) {
  if (f.t === 'flag') return f.on ? (el.checked ? f.on : '') : el.checked; if (f.t === 'num') return Math.max(f.min, Math.min(f.max, parseInt(el.value, 10) || f.d)); if (f.t === 'range') return +el.value;
  if (f.t === 'grades') return [...el.querySelectorAll(':checked')].map((x) => x.value); const v = el.value.trim(); return f.fix ? f.fix(v) : f.t === 'area' && f.p.endsWith('title') ? v.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 2).join('\n') : v;
}
const wrong = (f, v) => (f.url && v && !okUrl(v) ? 'الرابط يبدأ بـ https:// أو #/ لصفحة داخل الموقع.' : f.check?.(v) || '');

// ——— معاينة مصغّرة حية للصفحة الرئيسية بجانب الإعدادات
export function mini() {
  const s = draft.cur, h = s.home || {}, cta = h.cta?.label || HOME.cta.label, gates = (h.gates?.length ? h.gates : HOME.gates).filter((g) => !s.nav?.hide?.includes(g)), t = TONES[s.look?.tone] || TONES.royal, c = (x) => recolor(x, t), hue = t === TONES.royal ? '' : `filter:hue-rotate(${t[1]}deg) saturate(${t[2]}) brightness(${t[3]})`;
  return `<div class="phone" style="--m1:${c('#3f1f86')};--m2:${c('#1b0a40')};--m3:${c('#7a4de6')}" aria-label="معاينة مصغرة"><div class="ph-s" style="${hue}"></div><header>${LOGO}<b>شد حيلك</b></header><div class="ph-c"><strong>${esc(h.title || HOME.title).replace(/\n/g, '<br>')}</strong><p>${esc(h.lead || HOME.lead)}</p><span>${esc(cta)}</span></div><div class="ph-g">${gates.map((g) => `<i>${icon(GATES[g][0])}<b>${esc(h.gateText?.[g]?.t || GATES[g][1])}</b></i>`).join('')}</div><footer>${STATIONS.filter((x) => !s.nav?.hide?.includes(x.id)).map((x, i) => `<i class="${i ? '' : 'on'}">${icon(x.icon)}</i>`).join('')}</footer></div>`;
}

// ——— محرر القوائم: إعلانات، صفحات، مواعيد، روابط
function listEditor(box, f, grades) {
  const all = () => draft.cur[f.p] || [], set = (l) => { draft.set(f.p, l); draw(); };
  const state = (x) => (f.p === 'notices' ? (x.off ? 'متوقف' : live(x) ? 'ظاهر الآن' : x.from > today() ? `يبدأ ${dateText(x.from)}` : 'انتهى') : f.p === 'exams' ? `${dateText(x.date)}${x.date < today() ? ' · مضى' : ''} · ${x.grades?.length ? `${x.grades.length} صفوف` : 'كل الصفوف'}` : f.p === 'links' ? x.url : `${String(x.body || '').length} حرفاً`);
  const edit = (x) => sheet(x ? `تعديل ${f.l}` : f.add, `<div class="filters">${f.fields.map((q) => control(q, x?.[q.p], `e-${q.p}`, grades)).join('')}</div>`, 'اعتماد', (root) => {
    const n = { id: x?.id || uid(), ...(x?.off ? { off: true } : {}) }; for (const q of f.fields) { const v = readControl(q, root.querySelector(`#e-${q.p}`)); if (q.req && !v) return `اكتب ${q.l}.`; const w = wrong(q, v); if (w) return w; if (Array.isArray(v) ? v.length : v) n[q.p] = v; }
    const w = f.check?.(n); if (w) return w; set(x ? all().map((o) => (o.id === n.id ? n : o)) : [n, ...all()]); return '';
  });
  function draw() {
    const l = f.sort ? [...all()].sort((a, b) => String(a[f.sort]).localeCompare(String(b[f.sort]))) : all();
    box.innerHTML = `<div class="stack">${l.length ? l.map((x, i) => `<div class="rowi ${x.off || (f.p === 'notices' && !live(x)) ? 'draft' : ''}" data-id="${esc(x.id)}">${icon(f.ic)}<span class="tile-text"><b>${esc(x.title || x.label || x.text?.slice(0, 60))}</b><small dir="auto">${esc(state(x))}</small></span><span class="row tools">${f.link ? `<button type="button" class="btn icon" data-a="copy" aria-label="نسخ رابط الصفحة">${icon('copy')}</button>` : ''}${f.sort ? '' : `<button type="button" class="btn icon" data-a="up" ${i ? '' : 'disabled'} aria-label="نقل إلى أعلى">${icon('up')}</button>`}<button type="button" class="btn icon" data-a="off" aria-pressed="${!x.off}" aria-label="إظهار">${icon('eye')}</button><button type="button" class="btn icon" data-a="edit" aria-label="تعديل">${icon('edit')}</button><button type="button" class="btn icon danger" data-a="del" aria-label="حذف">${icon('trash')}</button></span></div>`).join('') : empty(f.ic, ...f.none)}</div><div class="row">${btn('data-a="add"', 'plus', f.add, 'primary')}</div>`;
  }
  box.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('[data-id]')?.dataset.id, l = [...all()], i = l.findIndex((x) => x.id === id), a = b.dataset.a;
    if (a === 'add') edit(); else if (a === 'edit') edit(l[i]); else if (a === 'off') { const n = { ...l[i] }; if (n.off) delete n.off; else n.off = true; l[i] = n; set(l); } else if (a === 'up') { [l[i - 1], l[i]] = [l[i], l[i - 1]]; set(l); } else if (a === 'copy') { const { copy, toast } = await import('../parts.js'); toast((await copy(`${location.origin}${location.pathname}${f.link(l[i])}`)) ? 'نُسخ رابط الصفحة' : 'تعذر النسخ'); } else if (confirm(`حذف «${l[i].title || l[i].label || l[i].text?.slice(0, 30)}»؟`)) set(l.filter((x) => x.id !== id));
  };
  draw(); if (jump.add === f.p) { jump.add = ''; edit(); } return draw;
}
// ——— ترتيب المداخل الكبيرة وتسميتها
function orderEditor(box, f) {
  const cur = () => (draft.value(f.p, f.d)).filter((k) => f.of.some(([x]) => x === k)), info = Object.fromEntries(f.of.map(([k, ...r]) => [k, r]));
  const draw = () => { const on = cur(); box.innerHTML = [...on, ...f.of.map(([k]) => k).filter((k) => !on.includes(k))].map((k) => { const i = on.indexOf(k), [ic, t, s] = info[k], x = draft.cur.home?.gateText?.[k] || {}; return `<div class="rowi ${i < 0 ? 'draft' : ''}" data-id="${k}">${icon(ic)}<span class="tile-text"><b>${esc(x.t || t)}</b><small>${esc(x.s || s)}</small></span><span class="row tools"><button type="button" class="btn icon" data-a="up" ${i > 0 ? '' : 'disabled'} aria-label="نقل إلى أعلى">${icon('up')}</button><button type="button" class="btn icon" data-a="on" aria-pressed="${i >= 0}" aria-label="إظهار">${icon('eye')}</button><button type="button" class="btn icon" data-a="edit" aria-label="تعديل النص">${icon('edit')}</button></span></div>`; }).join(''); };
  box.onclick = (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const k = b.closest('[data-id]').dataset.id, l = [...cur()], i = l.indexOf(k), a = b.dataset.a, x = draft.cur.home?.gateText?.[k] || {};
    if (a === 'up') { [l[i - 1], l[i]] = [l[i], l[i - 1]]; draft.set(f.p, l, f.d); } else if (a === 'on') { if (i >= 0 && l.length < 3) { b.blur(); import('../parts.js').then((m) => m.toast('اترك مدخلين على الأقل')); return; } draft.set(f.p, i < 0 ? [...l, k] : l.filter((q) => q !== k), f.d); }
    else { const F = [{ p: 't', t: 'text', l: 'الاسم', max: 28 }, { p: 's', t: 'text', l: 'السطر الصغير', max: 44 }], d = { t: info[k][1], s: info[k][2] }; sheet('نص المدخل', F.map((q) => control(q, x[q.p] || d[q.p], `e-${q.p}`)).join(''), 'اعتماد', (r) => { for (const q of F) draft.set(`${f.text}.${k}.${q.p}`, r.querySelector(`#e-${q.p}`).value.trim(), d[q.p]); draw(); return ''; }); return; } draw();
  }; draw(); return draw;
}

export async function settings(body, tab) {
  const S = FORMS[tab], c = await getCatalog(), redraw = [];
  const item = (f) => { const id = fieldId(f); if (['list', 'order'].includes(f.t)) return `<div class="stack full" id="${id}" tabindex="-1"></div>`; if (f.t === 'set') { const h = draft.cur; return `<div class="full" id="${id}" tabindex="-1">${f.of.map(([k, l, s]) => flip(`data-k="${k}"`, l, !(f.p.split('.').reduce((a, q) => a?.[q], h) || []).includes(k), s)).join('')}</div>`; } if (f.t === 'in') return `<div class="full">${flip(`id="${id}"`, f.l, !draft.value(f.p, []).includes(f.v), f.h)}</div>`; if (f.t === 'closed') { const v = draft.value(f.p, false); return `<div class="full">${flip(`id="${id}"`, f.l, !!v, f.h)}<div class="field" data-msg ${v ? '' : 'hidden'}><label for="${id}-m"><span>الرسالة</span></label><input id="${id}-m" maxlength="160" placeholder="نحدّث محتواه الآن. عد إليه لاحقاً." value="${esc(typeof v === 'string' ? v : '')}"></div></div>`; } const v = draft.value(f.p, f.d); return f.t === 'flag' ? `<div class="full">${control(f, v, id)}</div>` : control(f, v, id, c.grades); };
  const group = ([t, h, l, ic, key]) => { const inner = `${h ? `<p class="hint">${h}</p>` : ''}<div class="filters">${l.map(item).join('')}</div><p class="feedback bad" role="alert"></p>`; return S.fold ? `<details class="glass panel fold" data-g="${key}"><summary>${icon(ic)}<b>${esc(t)}</b><small></small></summary>${inner}</details>` : `<section class="glass panel stack"><div class="row between"><h2>${t}</h2>${l.some((f) => f.d !== undefined) ? btn('data-reset', 'restore', 'الأصل', 'small') : ''}</div>${inner}</section>`; };
  const draw = () => {
    redraw.length = 0; body.innerHTML = S.mini ? `<div class="with-mini"><div class="stack">${S.groups.map(group).join('')}</div><aside><small>معاينة حية</small><div data-mini></div></aside></div>` : S.groups.map(group).join('');
    [...body.querySelectorAll('.panel')].forEach((box, n) => { const fs = S.groups[n][2], err = box.querySelector('.feedback'); for (const f of fs) bind(f, box, err); const r = box.querySelector('[data-reset]'); if (r) r.onclick = () => { for (const f of fs) { if (f.d !== undefined) draft.set(f.p, undefined); if (f.text) draft.set(f.text, undefined); } draw(); }; });
  };
  const status = () => { if (S.fold) for (const s of STATIONS) { const x = body.querySelector(`[data-g="${s.id}"] summary small`); if (x) x.textContent = draft.cur.nav?.hide?.includes(s.id) ? 'مخفي' : draft.cur.closed?.[s.id] ? 'متوقف مؤقتاً' : 'يعمل'; } const m = body.querySelector('[data-mini]'); if (m) m.innerHTML = mini(); };
  function bind(f, box, err) {
    const el = box.querySelector(`#${fieldId(f)}`); if (f.t === 'list') { listEditor(el, f, c.grades); return; } if (f.t === 'order') { orderEditor(el, f); return; }
    if (f.t === 'set') { el.onchange = () => draft.set(f.p, [...el.querySelectorAll('[data-k]:not(:checked)')].map((x) => x.dataset.k)); return; }
    if (f.t === 'in') { el.onchange = () => { const l = draft.value(f.p, []).filter((x) => x !== f.v); draft.set(f.p, el.checked ? l : [...l, f.v]); }; return; }
    if (f.t === 'closed') { const m = box.querySelector(`#${el.id}-m`), w = () => { m.closest('[data-msg]').hidden = !el.checked; draft.set(f.p, el.checked ? m.value.trim() || true : undefined); }; el.onchange = w; m.oninput = w; return; }
    if (f.t === 'seg' || f.t === 'swatch') { el.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; el.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draft.set(f.p, f.num ? +b.dataset.v : b.dataset.v, f.d); }; return; }
    el.addEventListener(['flag', 'num', 'date'].includes(f.t) ? 'change' : 'input', () => { const v = readControl(f, el), w = wrong(f, v); err.textContent = w; if (w) return; if (f.t === 'num') el.value = v; draft.set(f.p, v, f.d); });
  }
  draw(); status(); const off = draft.onChange(() => (body.isConnected ? status() : off()));
  if (jump.focus) { const x = body.querySelector(`#${jump.focus}`); jump.focus = ''; if (x) { const d = x.closest('details'); if (d) d.open = true; x.closest('.panel').classList.add('lit'); x.scrollIntoView({ block: 'center' }); x.focus({ preventScroll: true }); } }
  return draw;
}
