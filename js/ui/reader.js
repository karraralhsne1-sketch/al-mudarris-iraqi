import { esc, fileUrl, getCatalog, getLibrary, gradeName } from '../data/store.js';
import { marksOf, setMarks, visit } from '../data/student.js';
import { driveId, kindOf } from './files.js';
import { icon } from './icons.js';
import { backLink, empty, loading, toast } from './parts.js';

let lib = null;
const pdfjs = async () => { if (!lib) { lib = await import('../../vendor/pdfjs/pdf.min.js'); lib.GlobalWorkerOptions.workerSrc = new URL('../../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href; } return lib; };

// قارئ داخل الموقع: تمرير متصل، تكبير، إشارات مرجعية، وتذكّر آخر صفحة لكل ملف على جهاز الطالب.
export async function readerScreen({ id }) {
  const [c, l] = await Promise.all([getCatalog(), getLibrary()]), i = l.items.find((x) => x.id === id);
  if (!i) return { title: 'الملف غير متاح', html: `<section class="col">${backLink('#/library', 'المكتبة')}${empty('file', 'هذا الملف لم يعد متاحاً', 'ربما حُذف أو تغيّر رابطه. ابحث عنه في المكتبة.')}</section>` };
  const g = c.grades.find((x) => x.id === i.grade), kind = kindOf(i), url = fileUrl(i.url), back = `#/class/${i.grade}/subject/${i.subject}`;
  return {
    title: i.title,
    html: `<section class="pdf" aria-label="${esc(i.title)}"><header><a class="btn icon" href="${back}" aria-label="رجوع إلى المادة">${icon('back')}</a><div class="pdf-t"><b>${esc(i.title)}</b><small>${esc(c.subjects[i.subject]?.name || '')} · ${esc(g ? gradeName(g) : '')}</small></div><a class="btn icon" href="${url}" target="_blank" rel="noopener" aria-label="فتح الملف الأصلي">${icon('external')}</a></header>
      <div class="pdf-body" tabindex="0">${loading('جارٍ فتح الملف')}</div>
      <footer><button class="btn icon" data-z="-1" aria-label="تصغير">${icon('minus')}</button><button class="btn icon" data-z="1" aria-label="تكبير">${icon('plus')}</button><label class="pg"><span class="sr">الصفحة</span><input inputmode="numeric" value="1" aria-label="رقم الصفحة"><span data-n>/ –</span></label><button class="btn icon" data-mark aria-pressed="false" aria-label="إشارة على هذه الصفحة">${icon('bookmark')}</button><button class="btn icon" data-list aria-expanded="false" aria-label="إشاراتي">${icon('list')}</button></footer><div class="pdf-marks glass" hidden></div></section>`,
    async mount(el) {
      visit({ path: `#/read/${i.id}`, title: i.title, sub: `${c.subjects[i.subject]?.name || ''} · ${g ? gradeName(g) : ''}`, kind: 'file' });
      const root = el.querySelector('.pdf'), body = el.querySelector('.pdf-body'), num = el.querySelector('.pg input'), tot = el.querySelector('[data-n]'), mark = el.querySelector('[data-mark]'), listB = el.querySelector('[data-list]'), sheet = el.querySelector('.pdf-marks'), $z = [...el.querySelectorAll('[data-z]')];
      let page = marksOf(i.id).page || 1, pages = 0, jump = () => {};
      const paint = () => { const m = marksOf(i.id).m, on = m.includes(page); num.value = page; mark.setAttribute('aria-pressed', on); mark.innerHTML = icon(on ? 'marked' : 'bookmark'); sheet.innerHTML = `<b>إشاراتي</b>${m.length ? m.map((p) => `<button class="btn small" data-p="${p}">${icon('marked')}<span>صفحة ${p}</span></button>`).join('') : '<p>اضغط علامة الشريط لحفظ الصفحة هنا.</p>'}`; sheet.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { sheet.hidden = true; listB.setAttribute('aria-expanded', false); jump(+b.dataset.p); }; }); };
      mark.onclick = () => { const m = marksOf(i.id).m, on = m.includes(page); setMarks(i.id, { m: on ? m.filter((p) => p !== page) : [...m, page].sort((a, b) => a - b) }); toast(on ? 'أُزيلت الإشارة' : `وُضعت إشارة على صفحة ${page}`); paint(); }; listB.onclick = () => { sheet.hidden = !sheet.hidden; listB.setAttribute('aria-expanded', !sheet.hidden); };
      num.onchange = () => { const p = Math.max(1, Math.min(pages || 9999, parseInt(num.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10) || 1)); jump(p); }; paint();
      if (kind !== 'pdf') { // Drive وصور: عرض مباشر، ورقم الصفحة يحفظه الطالب بنفسه
        $z.forEach((b) => { b.hidden = true; }); if (kind === 'image') { body.innerHTML = `<img src="${url}" alt="${esc(i.title)}">`; root.querySelector('footer').hidden = true; } else if (kind === 'drive') { body.innerHTML = `<iframe title="${esc(i.title)}" src="https://drive.google.com/file/d/${driveId(i.url)}/preview" allow="fullscreen" referrerpolicy="no-referrer"></iframe>`; tot.textContent = 'صفحتي'; jump = (p) => { page = p; setMarks(i.id, { page: p }); paint(); toast(`حفظنا أنك عند صفحة ${p}`); }; } else { body.innerHTML = empty('external', 'هذا الملف يُفتح خارج الموقع', 'نوعه لا يدعم المعاينة هنا.', `<a class="btn primary" href="${url}" target="_blank" rel="noopener"><span>فتح الملف</span></a>`); root.querySelector('footer').hidden = true; } return;
      }
      let doc, zoom = 1, ratio = 1.414, io, dead = false; const live = new Map();
      try { const P = await pdfjs(); doc = await P.getDocument({ url: `./${i.url}`, isEvalSupported: false, disableAutoFetch: true, standardFontDataUrl: new URL('../../vendor/pdfjs/fonts/', import.meta.url).href }).promise; } catch (e) { console.warn('pdf', e); if (body.isConnected) body.innerHTML = empty('info', 'تعذر عرض الملف هنا', 'جرّب فتحه مباشرة، أو تحقق من الاتصال.', `<a class="btn primary" href="${url}" target="_blank" rel="noopener"><span>فتح الملف</span></a>`); return; }
      if (!root.isConnected) { doc.destroy(); return; }
      pages = doc.numPages; tot.textContent = `/ ${pages}`; page = Math.min(page, pages); const v1 = (await doc.getPage(1)).getViewport({ scale: 1 }); ratio = v1.height / v1.width;
      body.innerHTML = Array.from({ length: pages }, (_, k) => `<div class="pg-box" data-k="${k + 1}" style="aspect-ratio:${1 / ratio}"></div>`).join(''); const boxes = [...body.children];
      const free = (k) => { const o = live.get(k); if (!o) return; o.task?.cancel(); live.delete(k); boxes[k - 1].innerHTML = ''; };
      const render = async (k) => {
        if (live.has(k) || dead) return; const o = {}; live.set(k, o); const pg = await doc.getPage(k); if (!live.has(k) || dead) return; const b = boxes[k - 1], v = pg.getViewport({ scale: 1 }); b.style.aspectRatio = v.width / v.height; const w = b.clientWidth, s = Math.min((w / v.width) * Math.min(2, devicePixelRatio || 1), Math.sqrt(5e6 / (v.width * v.height))), vp = pg.getViewport({ scale: s }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `صفحة ${k}`);
        try { o.task = pg.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: vp }); await o.task.promise; if (live.get(k) === o) b.replaceChildren(cv); } catch (e) { if (e?.name !== 'RenderingCancelledException') { console.warn(e); live.delete(k); } }
      };
      const watch = () => { io?.disconnect(); io = new IntersectionObserver((es) => es.forEach((e) => { const k = +e.target.dataset.k; if (e.isIntersecting) render(k); else free(k); }), { root: body, rootMargin: '900px 0px' }); boxes.forEach((b) => io.observe(b)); };
      jump = (p) => { const b = boxes[p - 1]; if (b) { body.scrollTop = b.offsetTop - 8; page = p; setMarks(i.id, { page, pages }); paint(); } };
      let st = 0; body.addEventListener('scroll', () => { if (st) return; st = requestAnimationFrame(() => { st = 0; const y = body.scrollTop + body.clientHeight * 0.4; let a = 0, z = boxes.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (boxes[m].offsetTop <= y) a = m; else z = m - 1; } if (a + 1 !== page) { page = a + 1; setMarks(i.id, { page, pages }); paint(); } }); }, { passive: true });
      const setZoom = (z) => { const keep = page; zoom = Math.max(1, Math.min(3, z)); body.style.setProperty('--z', zoom); [...live.keys()].forEach(free); watch(); requestAnimationFrame(() => jump(keep)); }; $z.forEach((b) => { b.onclick = () => setZoom(zoom + 0.35 * +b.dataset.z); });
      body.addEventListener('keydown', (e) => { if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); jump(Math.max(1, Math.min(pages, page + (e.key === 'PageDown' ? 1 : -1)))); } });
      const start = page; watch(); jump(start); if (start > 1) toast(`تابعنا من صفحة ${start}`); setMarks(i.id, { page: start, pages });
      const gone = new MutationObserver(() => { if (!root.isConnected) { dead = true; gone.disconnect(); io.disconnect(); [...live.keys()].forEach((k) => live.get(k)?.task?.cancel()); doc.destroy(); } }); gone.observe(document.getElementById('view'), { childList: true });
    },
  };
}
