import { MINISTRY } from '../config.js';
import { esc, loadContent, loadJSON, norm, safeUrl, tgBlocked } from '../data/store.js';
import { icon } from './icons.js';
import { backLink, empty, failed, field, head, headFor, loading, options, segmented, tgNote, tile } from './parts.js';

const GRADES = { third: 'الثالث المتوسط', sixth: 'السادس الإعدادي' };
export const ROUNDS = [['1', 'الدور الأول'], ['2', 'الدور الثاني'], ['3', 'الدور الثالث']];
const Y = (y) => y.replace('-', '–');
// الأرشيف الأصلي + روابط المالك من اللوحة. رابط اللوحة يتقدم على الأصلي للدور نفسه.
export async function resultsData() {
  const [d, x] = await Promise.all([loadJSON('results.json'), loadContent('results.json')]), archive = structuredClone(d.archive);
  for (const [g, ys] of Object.entries(x?.archive || {})) for (const [y, rs] of Object.entries(ys)) for (const [r, v] of Object.entries(rs)) { if (!archive[g] || !/^https?:/.test(v?.url || '') || !/^https?:/.test(v?.source || '')) continue; const o = archive[g][y] ||= {}; delete o.status; o[r] = { type: 'central', own: true, note: `نتائج ${GRADES[g]} للعام ${Y(y)} متاحة عبر الرابط الرسمي.`, ...v }; }
  return { ...d, archive, years: [...new Set([...d.years, ...Object.values(archive).flatMap(Object.keys)])].sort().reverse() };
}
export const published = (d, g, y) => ROUNDS.some(([r]) => d.archive[g]?.[y]?.[r]);

export async function resultsScreen() {
  const d = await resultsData().catch(() => null), y = d?.years[0], text = (g) => (!d ? 'نتائج الامتحانات الوزارية' : published(d, g, y) ? `${Y(y)}: الروابط متاحة` : `${Y(y)}: لم تُنشر بعد · الأرشيف متاح`);
  return { title: 'النتائج الوزارية', html: `<section class="col">${headFor('results', 'اختر الصف، ثم السنة والدور والمحافظة للوصول إلى رابط النتائج الرسمي.')}<div class="stack">${tile({ href: '#/results/third', ico: 'chart', title: GRADES.third, text: text('third') })}${tile({ href: '#/results/sixth', ico: 'university', title: GRADES.sixth, text: text('sixth') })}</div><p class="notice">${icon('info')}<span>لا تعرض المنصة درجات الطلاب. الاستعلام يتم في المصدر الرسمي.</span></p></section>` };
}
export async function resultsGradeScreen({ grade }) {
  return {
    title: `نتائج ${GRADES[grade]}`,
    html: `<section class="col wide">${backLink('#/results', 'اختيار الصف')}${head(`نتائج ${GRADES[grade]}`)}<div id="res">${loading()}</div></section>`,
    async mount(el) {
      const box = el.querySelector('#res'); let d; try { d = await resultsData(); } catch { box.innerHTML = failed(); box.querySelector('[data-retry]').onclick = () => this.mount(el); return; }
      const s = { year: d.years[0], round: '1', q: '' }, prev = d.years.find((y) => published(d, grade, y));
      box.innerHTML = `<div class="glass panel filters">${field('العام الدراسي', 'r-year', `<select id="r-year">${options(d.years.map((y) => [y, `${Y(y)}${published(d, grade, y) ? '' : ' — لم تُنشر بعد'}`]), s.year)}</select>`)}<div data-find>${field('بحث', 'r-q', '<input id="r-q" type="search" placeholder="مثال: البصرة، الكرخ الأولى">')}</div><div class="field full" data-rounds><span>الدور</span>${segmented('الدور الامتحاني', ROUNDS, '1')}</div></div><div class="res-note"></div><div class="grid3"></div>`;
      const $ = (q) => box.querySelector(q), note = $('.res-note'), grid = $('.grid3');
      const loc = (l, link, sub) => (link ? `<a class="glass tile slim" href="${safeUrl(link)}" target="_blank" rel="noopener"><span class="tile-text"><b>${esc(l.name)}</b><small>${sub}</small></span><span class="go">${icon('external')}</span></a>` : `<div class="glass tile slim off"><span class="tile-text"><b>${esc(l.name)}</b><small>لا يوجد رابط موثق</small></span></div>`);
      const say = (ico, t) => { note.innerHTML = `<p class="notice">${icon(ico)}<span>${t}</span></p>`; grid.innerHTML = ''; };
      const draw = () => {
        const y = d.archive[grade]?.[s.year], a = y?.[s.round], match = (l) => norm(l.name).includes(norm(s.q)), any = published(d, grade, s.year); $('label[for=r-year]').classList.toggle('full', !any); $('[data-find]').hidden = $('[data-rounds]').hidden = !any;
        if (!any) { grid.innerHTML = ''; note.innerHTML = `<div class="glass panel pending">${icon('clock')}<div><h2>نتائج ${Y(s.year)} لم تُنشر بعد</h2><p>${esc(y?.message || 'لا يوجد إعلان رسمي موثق لهذه السنة.')}</p><p class="hint">أي رابط متداول قبل إعلان الوزارة غير موثوق. لا تدخل رقمك الامتحاني فيه.</p><div class="row"><a class="btn small" href="${tgBlocked() ? MINISTRY.wa : MINISTRY.tg}" target="_blank" rel="noopener">${icon('news')}<span>قناة الوزارة</span></a>${prev ? `<button class="btn small" data-prev>${icon('clock')}<span>أرشيف ${Y(prev)}</span></button>` : ''}</div></div></div>`; const b = $('[data-prev]'); if (b) b.onclick = () => { s.year = prev; $('#r-year').value = prev; draw(); }; return; }
        if (!a) { say('info', 'لا تتوفر روابط موثقة لهذا الدور. تظهر عند توفر إعلان رسمي.'); return; }
        if (a.expired) { say('info', 'حُذفت ملفات هذا الأرشيف من مصدرها، فلم تعد روابطها تعمل. راجع مديرية التربية في محافظتك.'); return; }
        note.innerHTML = `<p class="notice ok">${icon('seal')}<span>${esc(a.note)} <a href="${safeUrl(a.source)}" target="_blank" rel="noopener">مصدر الإعلان</a></span></p>${/\/\/t\.me\//.test(a.url || Object.values(a.links || {}).join()) ? tgNote('روابط هذا الأرشيف ملفات على تيليجرام، وهو محجوب في العراق حالياً. إذا لم تفتح، راجع مدرستك أو مديرية التربية.') : ''}`; const bag = d.baghdad.map((b) => ({ ...b, name: `بغداد — ${b.name}` }));
        const list = a.type === 'districts' ? [...d.locations, ...bag].map((l) => [l, a.links[l.id], 'أرشيف المديرية']) : [...d.locations, { id: 'baghdad', name: 'بغداد' }].map((l) => [l, a.url, a.type === 'central' ? (/najah\.iq/.test(a.url) ? 'منصة نجاح — حدد محافظتك' : 'الرابط الرسمي — حدد محافظتك') : 'ملفات تيليجرام']);
        const f = list.filter(([l]) => match(l)); grid.innerHTML = f.length ? f.map((x) => loc(...x)).join('') : empty('search', 'لا توجد محافظة بهذا الاسم', 'تحقق من الكتابة.');
      };
      $('#r-year').onchange = (e) => { s.year = e.target.value; draw(); }; $('#r-q').oninput = (e) => { s.q = e.target.value; draw(); };
      box.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { s.round = b.dataset.seg; box.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }; }); draw();
    },
  };
}
