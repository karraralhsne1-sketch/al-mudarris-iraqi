import { esc, loadJSON, norm, safeUrl } from '../data/store.js';
import { icon } from './icons.js';
import { backLink, empty, failed, field, head, loading, options, segmented, tile } from './parts.js';

const GRADES = { third: 'الثالث المتوسط', sixth: 'السادس الإعدادي' };
const ROUNDS = [['1', 'الدور الأول'], ['2', 'الدور الثاني'], ['3', 'الدور الثالث']];
export async function resultsScreen() {
  return { title: 'النتائج الوزارية', html: `<section class="col">${head('النتائج الوزارية', 'اختر الصف، ثم السنة والدور والمحافظة للوصول إلى رابط النتائج الرسمي.')}<div class="stack">${tile({ href: '#/results/third', ico: 'chart', title: GRADES.third, text: 'نتائج الامتحانات الوزارية' })}${tile({ href: '#/results/sixth', ico: 'university', title: GRADES.sixth, text: 'العلمي والأدبي وبقية الفروع حسب إعلان الوزارة' })}</div><p class="notice">${icon('info')}<span>لا تعرض المنصة درجات الطلاب. الاستعلام يتم في المصدر الرسمي.</span></p></section>` };
}
export async function resultsGradeScreen({ grade }) {
  return {
    title: `نتائج ${GRADES[grade]}`,
    html: `<section class="col wide">${backLink('#/results', 'اختيار الصف')}${head(`نتائج ${GRADES[grade]}`)}<div id="res">${loading()}</div></section>`,
    async mount(el) {
      const box = el.querySelector('#res'); let d; try { d = await loadJSON('results.json'); } catch { box.innerHTML = failed(); box.querySelector('[data-retry]').onclick = () => this.mount(el); return; }
      const s = { year: d.defaultYear, round: '1', q: '' };
      box.innerHTML = `<div class="glass panel filters">${field('العام الدراسي', 'r-year', `<select id="r-year">${options(d.years.map((y) => [y, y.replace('-', '–')]), s.year)}</select>`)}${field('بحث', 'r-q', '<input id="r-q" type="search" placeholder="مثال: البصرة، الكرخ الأولى">')}<div class="field full"><span>الدور</span>${segmented('الدور الامتحاني', ROUNDS, '1')}</div></div><div class="res-note"></div><div class="grid3"></div>`;
      const loc = (l, link, sub) => (link ? `<a class="glass tile slim" href="${safeUrl(link)}" target="_blank" rel="noopener"><span class="tile-text"><b>${esc(l.name)}</b><small>${sub}</small></span><span class="go">${icon('external')}</span></a>` : `<div class="glass tile slim off"><span class="tile-text"><b>${esc(l.name)}</b><small>لا يوجد رابط موثق</small></span></div>`);
      const draw = () => {
        const a = d.archive[grade]?.[s.year]?.[s.round], y = d.archive[grade]?.[s.year], note = box.querySelector('.res-note'), grid = box.querySelector('.grid3'), match = (l) => norm(l.name).includes(norm(s.q));
        const bag = d.baghdad.map((b) => ({ ...b, name: `بغداد — ${b.name}` }));
        if (!a) { note.innerHTML = `<p class="notice">${icon('info')}<span>${esc(y?.message || 'لا تتوفر روابط موثقة لهذا الدور. تظهر عند توفر إعلان رسمي.')}</span></p>`; grid.innerHTML = ''; return; }
        if (a.expired) { note.innerHTML = `<p class="notice">${icon('info')}<span>حُذفت ملفات هذا الأرشيف من مصدرها، فلم تعد روابطها تعمل. راجع مديرية التربية في محافظتك.</span></p>`; grid.innerHTML = ''; return; }
        note.innerHTML = `<p class="notice ok">${icon('seal')}<span>${esc(a.note)} <a href="${safeUrl(a.source)}" target="_blank" rel="noopener">مصدر الإعلان</a></span></p>`;
        const list = a.type === 'districts' ? [...d.locations, ...bag].map((l) => [l, a.links[l.id], 'أرشيف المديرية']) : [...d.locations, { id: 'baghdad', name: 'بغداد' }].map((l) => [l, a.url, a.type === 'central' ? 'منصة نجاح — حدد محافظتك' : 'ملفات تيليجرام']);
        const f = list.filter(([l]) => match(l)); grid.innerHTML = f.length ? f.map((x) => loc(...x)).join('') : empty('search', 'لا توجد محافظة بهذا الاسم', 'تحقق من الكتابة.');
      };
      box.querySelector('#r-year').onchange = (e) => { s.year = e.target.value; draw(); }; box.querySelector('#r-q').oninput = (e) => { s.q = e.target.value; draw(); };
      box.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { s.round = b.dataset.seg; box.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }; }); draw();
    },
  };
}
