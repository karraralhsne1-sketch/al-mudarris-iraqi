import { BOT } from '../config.js';
import { esc, getCatalog, gradeName, loadContent, loadJSON, local } from '../data/store.js';
import { icon } from './icons.js';
import { backLink, copy, failed, toast } from './parts.js';

const PREVIEW = 5;
const keyOf = (g, s) => `quiz:1:${g}:${s}`;
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
function shuffled(n, seed) { const a = [...Array(n).keys()]; let s = seed || 1; for (let i = n - 1; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ملف خاص بالصف والمادة إن وُجد (catalog.grades[].quizzes)، وإلا بنك المرحلة.
async function loadQuestions(grade, subject) {
  const mine = (await loadContent('quizzes.json'))?.banks?.[grade.id]?.[subject]; if (mine?.questions?.length >= PREVIEW) return { label: mine.label, official: false, list: mine.questions, rev: `:${hash(JSON.stringify(mine.questions.slice(0, PREVIEW)))}` };
  const own = grade.quizzes?.[subject]; const bank = await loadJSON(own || `quizzes/${grade.bank}.json`);
  return { label: bank.label, official: bank.status === 'official', list: (own ? bank.questions : bank.subjects?.[subject]) || [] };
}
export const quizProgress = (g, s) => local.get(keyOf(g, s));

// تلخيص التقدم في رمز قصير ينتقل مع الطالب إلى البوت.
function handoff(grade, subject, name, st, total) {
  const code = `v1-${grade.id}-${subject}-${st.score}of${total}-${st.answers.map((a) => 'ABCD'[a] ?? 'X').join('')}`.slice(0, 64);
  const text = `مرحباً، أكملت معاينة ${name} — ${gradeName(grade)} في موقع شد حيلك.\nالنتيجة: ${st.score} من ${total}\nأريد إكمال الاختبار.\nرمز التقدم: ${code}`;
  const url = BOT.kind === 'bot' ? `${BOT.url}?start=${encodeURIComponent(code)}` : `${BOT.url}?text=${encodeURIComponent(text)}`;
  return { code, text, url };
}

export async function quizScreen({ grade: gid, subject }) {
  const cat = await getCatalog(), grade = cat.grades.find((g) => g.id === gid), sub = cat.subjects[subject];
  const out = `#/tests/${gid}`;
  return {
    title: `اختبار ${sub.name}`,
    html: `<section class="col">${backLink(out, 'اختبارات الصف')}<div class="glass panel" id="quiz" aria-live="polite"></div></section>`,
    async mount(el) {
      const box = el.querySelector('#quiz'); let data;
      try { data = await loadQuestions(grade, subject); } catch { box.innerHTML = failed(); box.querySelector('[data-retry]').onclick = () => this.mount(el); return; }
      const qs = data.list.slice(0, PREVIEW), k = keyOf(gid, subject);
      if (!qs.length) { box.innerHTML = `<p>لا توجد أسئلة منشورة لهذه المادة بعد.</p>`; return; }
      const fresh = () => ({ answers: [], score: 0, rev: data.rev || '', seed: hash(`${gid}${subject}${Date.now()}`), at: Date.now() });
      let st = local.get(k); if (!st || (st.rev || '') !== (data.rev || '') || !Array.isArray(st.answers) || st.answers.length > qs.length) st = fresh();
      const save = () => local.set(k, st);
      const notice = `<p class="notice ${data.official ? 'ok' : ''}">${icon(data.official ? 'seal' : 'info')}<span>${esc(data.label)}</span></p>`;
      const draw = (picked = null) => {
        const i = picked === null ? st.answers.length : st.answers.length - 1;
        if (i >= qs.length) { finish(); return; }
        const q = qs[i], order = shuffled(4, hash(`${st.seed}${i}`));
        box.innerHTML = `<div class="q-top"><span>${esc(sub.name)} · ${esc(gradeName(grade))}</span><b>${i + 1} / ${qs.length}</b></div>
          <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${i + 1}"><i style="width:${((i + (picked === null ? 0 : 1)) / qs.length) * 100}%"></i></div>
          <h1 class="q" tabindex="-1" dir="auto">${esc(q.q)}</h1>
          <div class="answers">${order.map((o, n) => `<button class="answer ${picked !== null && o === 0 ? 'right' : ''} ${picked === o && o !== 0 ? 'wrong' : ''}" data-a="${o}" ${picked !== null ? 'disabled' : ''}><i>${'أبجد'[n]}</i><span dir="auto">${esc(q.a[o])}</span></button>`).join('')}</div>
          <p class="feedback">${picked === null ? '' : picked === 0 ? 'إجابة صحيحة.' : `الإجابة الصحيحة: ${esc(q.a[0])}`}</p>
          ${picked === null ? '' : `<button class="btn primary" data-next><span>${i === qs.length - 1 ? 'عرض النتيجة' : 'السؤال التالي'}</span>${icon('arrow')}</button>`}${notice}`;
        box.querySelectorAll('.answer:not([disabled])').forEach((b) => { b.onclick = () => { const a = +b.dataset.a; st.answers.push(a); if (a === 0) st.score++; st.at = Date.now(); save(); draw(a); box.querySelector('[data-next]')?.focus({ preventScroll: true }); }; });
        const nx = box.querySelector('[data-next]'); if (nx) nx.onclick = () => { draw(); box.querySelector('.q')?.focus({ preventScroll: true }); };
      };
      const finish = () => {
        const h = handoff(grade, subject, sub.name, st, qs.length);
        box.innerHTML = `<p class="eyebrow">انتهت المعاينة المجانية</p><h1 tabindex="-1">${st.score} من ${qs.length}</h1><p class="lead">أكملت الأسئلة الخمسة المجانية في ${esc(sub.name)}. تابع بقية الاختبار في تيليجرام.</p>
          <a class="btn primary wide" href="${h.url}" target="_blank" rel="noopener">${icon('send')}<span>أكمل الاختبار في تيليجرام</span></a>
          <div class="code"><div><small>رمز تقدمك</small><code dir="ltr">${esc(h.code)}</code></div><button class="btn small" data-copy>${icon('copy')}<span>نسخ</span></button></div>
          <p class="hint">يُكتب الرمز في رسالتك تلقائياً. إن لم يظهر، انسخه وأرسله. تقدمك محفوظ أيضاً على هذا الجهاز.</p>
          <div class="row"><button class="btn" data-again>${icon('refresh')}<span>إعادة المعاينة</span></button><a class="btn" href="${out}"><span>مادة أخرى</span></a></div>${notice}`;
        box.querySelector('[data-copy]').onclick = async () => toast((await copy(h.text)) ? 'نُسخت الرسالة مع رمز التقدم' : 'تعذر النسخ. حدد الرمز وانسخه يدوياً');
        box.querySelector('[data-again]').onclick = () => { st = fresh(); save(); draw(); };
      };
      draw();
    },
  };
}
