import { esc } from '../data/store.js';
import { today } from '../data/student.js';

// رسوم خفيفة بلا مكتبات: لون واحد، قيم تُقرأ باللمس أو المؤشر أو لوحة المفاتيح، وجدول بديل لقارئ الشاشة.
const D = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' }), W = new Intl.DateTimeFormat('ar-IQ', { weekday: 'long' });
const day = (k) => new Date(`${k}T12:00:00`);
export const dayName = (k) => W.format(day(k)), dateName = (k) => D.format(typeof k === 'string' ? day(k) : new Date(k));

export function weekBars(rows, unit = 'إجابة') { // rows: [{ d, v }]
  const max = Math.max(5, ...rows.map((r) => r.v)), t = today();
  return `<figure class="bars" aria-label="إجابات هذا الأسبوع">${rows.map((r) => `<div class="bar-c ${r.d === t ? 'now' : ''}" tabindex="0" data-tip="${dayName(r.d)}: ${r.v} ${unit}" aria-label="${dayName(r.d)}: ${r.v} ${unit}"><em>${r.v || ''}</em><i style="height:${r.v ? Math.max(4, (r.v / max) * 100) : 0}%"></i><small>${dayName(r.d).replace(/^ال/, '')}</small></div>`).join('')}</figure>`;
}
export function trend(points) { // points: الأقدم أولاً [{ v: 0-100, t: نص }]. الزمن يسير مع القراءة: الأقدم يميناً.
  const n = points.length, X = (i) => (n === 1 ? 50 : 100 - (i / (n - 1)) * 100), Y = (v) => 100 - v;
  return `<figure class="trend" aria-label="تطور نتائج الاختبارات"><div class="trend-y" aria-hidden="true"><span>100٪</span><span>50</span><span>0</span></div><div class="trend-p"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="M${points.map((p, i) => `${X(i)} ${Y(p.v)}`).join('L')}L${X(n - 1)} 100L${X(0)} 100Z"/><path class="ln" d="M${points.map((p, i) => `${X(i)} ${Y(p.v)}`).join('L')}"/></svg>${points.map((p, i) => `<b class="dot ${X(i) > 70 ? 'e' : X(i) < 30 ? 's' : ''}" tabindex="0" style="left:${X(i)}%;top:${Y(p.v)}%" data-tip="${esc(p.t)}: ${p.v}٪" aria-label="${esc(p.t)}: ${p.v}٪"></b>`).join('')}</div></figure>`;
}
export function heat(count, weeks = 15) { // نشاط آخر الأسابيع، كل عمود أسبوع يبدأ السبت
  const now = new Date(), start = new Date(now - (((now.getDay() + 1) % 7) + (weeks - 1) * 7) * 864e5), cells = [];
  for (let i = 0; i < weeks * 7; i++) { const d = new Date(+start + i * 864e5), k = today(d), v = count(k), f = d > now; cells.push(`<i class="${f ? 'f' : ''} l${v === 0 ? 0 : v < 6 ? 1 : v < 16 ? 2 : v < 36 ? 3 : 4}" ${f ? '' : `tabindex="-1" data-tip="${dateName(k)}: ${v || 'لا'} نشاط"`}></i>`); }
  return `<figure class="heat-w"><div class="heat" style="--w:${weeks}" role="img" aria-label="خريطة نشاط آخر ${weeks} أسبوعاً">${cells.join('')}</div><figcaption><span>أقل</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>أكثر</span></figcaption></figure>`;
}
export const ring = (p, label = '', cls = '') => `<div class="ring ${cls}" style="--p:${p ?? 0}" role="img" aria-label="${label} ${p === null ? 'لا بيانات بعد' : `${p}٪`}"><div><b>${p === null ? '—' : `${p}٪`}</b>${label ? `<small>${label}</small>` : ''}</div></div>`;
