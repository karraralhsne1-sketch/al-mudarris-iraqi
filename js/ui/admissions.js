import { digits, esc, loadJSON, norm, safeUrl } from '../data/store.js';
import { icon } from './icons.js';
import { empty, failed, field, head, loading, options, segmented } from './parts.js';

export const GOVERNORATES = [['baghdad', 'بغداد'], ['basra', 'البصرة'], ['nineveh', 'نينوى'], ['erbil', 'أربيل'], ['sulaymaniyah', 'السليمانية'], ['duhok', 'دهوك'], ['halabja', 'حلبجة'], ['kirkuk', 'كركوك'], ['najaf', 'النجف'], ['karbala', 'كربلاء'], ['babylon', 'بابل'], ['wasit', 'واسط'], ['maysan', 'ميسان'], ['dhiqar', 'ذي قار'], ['muthanna', 'المثنى'], ['qadisiyah', 'القادسية'], ['diyala', 'ديالى'], ['anbar', 'الأنبار'], ['salahdin', 'صلاح الدين']];
const GOV = Object.fromEntries(GOVERNORATES), KURD = ['erbil', 'sulaymaniyah', 'duhok', 'halabja'];
const CHANNEL = { general: 'القناة العامة', gifted: 'قناة المتميزين' }, PAGE = 24;
const TABS = [['advisor', 'مساعد القبول'], ['cutoffs', 'جدول الحدود'], ['institutions', 'الجامعات والكليات'], ['channels', 'قنوات القبول']];
const date = (d) => (d ? new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { dateStyle: 'long' }).format(new Date(d)) : 'غير متاح');

export function expand(d) { return d.rows.map((r) => { const o = {}; d.columns.forEach((c, i) => { o[c] = d.lookup[c] ? d.lookup[c][r[i]] : r[i]; }); o.key = norm(`${o.uni} ${o.col} ${o.dep}`); return o; }); }
export function filterCutoffs(rows, f) {
  const words = norm(f.q).split(' ').filter(Boolean), avg = parseFloat(digits(f.avg || ''));
  return rows.filter((r) => (!f.gov || r.gov === f.gov) && (!f.uni || r.uni === f.uni) && (!f.br || r.br === f.br) && (!f.ch || r.ch === f.ch) && (!f.kind || (f.kind === 'institute') === /^المعهد|^معهد/.test(r.col)) && (!(avg > 0) || r.avg <= avg) && words.every((w) => r.key.includes(w))).sort((a, b) => b.avg - a.avg);
}

export async function admissionsScreen({ tab = 'advisor', src = '', q = '' }) {
  if (!TABS.some(([t]) => t === tab)) tab = 'advisor';
  return {
    title: 'القبولات الجامعية',
    html: `<section class="col wide">${head('القبولات الجامعية', 'اكتب معدلك وقارن خياراتك من ملفات وزارة التعليم العالي المنشورة.')}
      <div class="scroll-x">${segmented('أقسام القبولات', TABS, tab)}</div><div id="adm">${loading()}</div></section>`,
    async mount(el) {
      const box = el.querySelector('#adm'); let run = 0;
      const open = async (t) => { const me = ++run; box.innerHTML = loading(); try { await ({ advisor: async (b, a) => (await import('./advisor.js')).advisor(b, a, { src, q }), cutoffs, institutions, channels }[t])(box, () => me === run); } catch (e) { if (me !== run) return; console.warn(e); box.innerHTML = failed(); box.querySelector('[data-retry]').onclick = () => open(t); } };
      const tabs = [...el.querySelectorAll('[data-seg]')]; tabs.forEach((b) => { b.onclick = () => { tabs.forEach((x) => x.setAttribute('aria-pressed', x === b)); history.replaceState(null, '', `#/admissions/${b.dataset.seg}`); open(b.dataset.seg); }; });
      await open(tab);
    },
  };
}

async function cutoffs(box, alive) {
  const index = await loadJSON('admissions/index.json'); let meta, rows, shown = PAGE;
  const f = { year: index.years[0].year, gov: '', uni: '', br: '', ch: 'general', kind: '', avg: '', q: '' };
  const load = async () => { const y = index.years.find((v) => v.year === f.year); meta = await loadJSON(`admissions/${y.file}`); rows = expand(meta); };
  await load(); if (!alive()) return;
  box.innerHTML = `<div class="glass panel filters">
      ${field('معدلك', 'a-avg', '<input id="a-avg" inputmode="decimal" placeholder="مثال: 85.5" autocomplete="off">')}
      ${field('الفرع', 'a-br', `<select id="a-br">${options([['', 'كل الفروع'], ...meta.lookup.br.map((b) => [b, b])])}</select>`)}
      ${field('المحافظة', 'a-gov', `<select id="a-gov">${options([['', 'كل المحافظات'], ...GOVERNORATES])}</select>`)}
      ${field('الجامعة', 'a-uni', '<select id="a-uni"></select>')}
      ${field('قناة القبول', 'a-ch', `<select id="a-ch">${options([['', 'كل القنوات'], ...meta.lookup.ch.map((c) => [c, CHANNEL[c] || c])], f.ch)}</select>`)}
      ${field('النوع', 'a-kind', `<select id="a-kind">${options([['', 'كليات ومعاهد'], ['college', 'كليات'], ['institute', 'معاهد']])}</select>`)}
      ${field('السنة الدراسية', 'a-year', `<select id="a-year">${options(index.years.map((y) => [y.year, y.year.replace('-', '–')]))}</select>`)}
      ${field('بحث', 'a-q', '<input id="a-q" type="search" placeholder="كلية أو قسم، مثال: صيدلة">')}
    </div><div class="count" role="status"></div><div class="cut-list"></div><div class="center"><button class="btn" data-more>عرض المزيد</button></div>
    <aside class="glass source">${icon('seal')}<div><b>${esc(meta.publisher)}</b><p>الحدود الدنيا للقبول المركزي ${esc(meta.year)} · تاريخ ملف المصدر ${date(meta.publishedAt)} · أُدخلت في الموقع ${date(meta.importedAt)}</p><p>${meta.sources.map((s) => `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener">${esc(CHANNEL[s.channel])} (PDF)</a>`).join(' · ')}</p><p>هذه حدود سنة منتهية، وتتغير كل عام. لا تعني ضمان القبول. المحافظة مستنتجة من اسم الجامعة أو التشكيل.</p></div></aside>`;
  const $ = (s) => box.querySelector(s);
  const unis = () => { const list = [...new Set(rows.filter((r) => !f.gov || r.gov === f.gov).map((r) => r.uni))].sort((a, b) => a.localeCompare(b, 'ar')); if (!list.includes(f.uni)) f.uni = ''; $('#a-uni').innerHTML = options([['', 'كل الجامعات'], ...list.map((u) => [u, u])], f.uni); };
  const draw = () => {
    const r = filterCutoffs(rows, f); $('.count').textContent = `${r.length.toLocaleString('en-US')} نتيجة`;
    $('.cut-list').innerHTML = r.length ? r.slice(0, shown).map((x) => `<article class="glass cut"><div class="cut-main"><b>${esc(x.col)}</b>${x.dep ? `<span>${esc(x.dep)}</span>` : ''}<small>${esc(x.uni)} · ${esc(GOV[x.gov])}</small><small class="tags"><i>${esc(x.br)}</i>${x.g !== 'مختلط' ? `<i>${esc(x.g)}</i>` : ''}<i>${esc(CHANNEL[x.ch])}</i></small></div><div class="cut-num"><strong>${x.avg.toFixed(2)}</strong><small>المعدل</small><span>${x.min.toFixed(2)} مجموع</span></div></article>`).join('')
      : empty('search', 'لا توجد نتائج', KURD.includes(f.gov) ? 'ملف الوزارة الاتحادية لا يشمل جامعات إقليم كردستان، ولم يُربط مصدر رسمي لها بعد.' : 'جرّب توسيع البحث أو اختيار قناة أخرى.');
    $('[data-more]').hidden = r.length <= shown;
  };
  const bind = (id, key, ev = 'change') => $(id).addEventListener(ev, async (e) => { f[key] = e.target.value; shown = PAGE; if (key === 'year') { await load(); } if (key === 'gov' || key === 'year') unis(); draw(); });
  bind('#a-avg', 'avg', 'input'); bind('#a-q', 'q', 'input'); bind('#a-br', 'br'); bind('#a-gov', 'gov'); bind('#a-uni', 'uni'); bind('#a-ch', 'ch'); bind('#a-kind', 'kind'); bind('#a-year', 'year');
  $('[data-more]').onclick = () => { shown += PAGE; draw(); }; unis(); draw();
}

async function institutions(box, alive) {
  const d = await loadJSON('admissions/institutions.json'); if (!alive()) return;
  box.innerHTML = `<div class="glass panel filters">${field('المحافظة', 'i-gov', `<select id="i-gov">${options([['', 'كل المحافظات'], ...GOVERNORATES])}</select>`)}${field('النوع', 'i-kind', `<select id="i-kind">${options([['', 'حكومية وأهلية'], ['public', 'حكومية'], ['private', 'أهلية']])}</select>`)}${field('بحث', 'i-q', '<input id="i-q" type="search" placeholder="اسم الجامعة أو الكلية">')}</div><div class="count" role="status"></div><div class="grid2"></div>
    <aside class="glass source">${icon('seal')}<div><b>${esc(d.publisher)}</b><p>دليل الجامعات في موقع الوزارة · أُخذت النسخة في ${date(d.fetchedAt)}</p><p>${d.sources.map((s, i) => `<a href="${safeUrl(s)}" target="_blank" rel="noopener">${i ? 'الجامعات الأهلية' : 'الجامعات الحكومية'}</a>`).join(' · ')}</p></div></aside>`;
  const $ = (s) => box.querySelector(s), draw = () => {
    const g = $('#i-gov').value, k = $('#i-kind').value, q = norm($('#i-q').value), r = d.items.filter((x) => (!g || x.gov === g) && (!k || x.kind === k) && norm(x.name).includes(q));
    $('.count').textContent = `${r.length.toLocaleString('en-US')} مؤسسة`;
    $('.grid2').innerHTML = r.length ? r.map((x) => { const body = `<span class="badge">${icon('university')}</span><span class="tile-text"><b>${esc(x.name)}</b><small>${x.kind === 'public' ? 'حكومية' : 'أهلية'} · ${esc(GOV[x.gov] || x.location)}</small></span>`; return x.url ? `<a class="glass tile" href="${safeUrl(x.url)}" target="_blank" rel="noopener">${body}<span class="go">${icon('external')}</span></a>` : `<div class="glass tile flat">${body}</div>`; }).join('') : empty('search', 'لا توجد نتائج', KURD.includes(g) ? 'دليل الوزارة الاتحادية لا يتضمن جامعات إقليم كردستان.' : 'غيّر المحافظة أو النوع.');
  };
  ['#i-gov', '#i-kind'].forEach((s) => $(s).addEventListener('change', draw)); $('#i-q').addEventListener('input', draw); draw();
}

async function channels(box, alive) {
  const d = await loadJSON('admissions/channels.json'); if (!alive()) return;
  box.innerHTML = `<div class="grid2 top">${d.groups.map((g) => `<article class="glass panel chan"><span class="badge">${icon(g.icon)}</span><h2>${esc(g.title)}</h2><small>${esc(g.chapter)} من الدليل</small><ul>${g.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></article>`).join('')}</div>
    <aside class="glass source">${icon('seal')}<div><b>${esc(d.publisher)} · ${esc(d.year)}</b><p>${esc(d.note)}</p><p>${d.sources.map((s) => `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join(' · ')}</p><p>${esc(d.kurdistan)}</p></div></aside>`;
}
