import { getBot } from '../data/store.js';
import { LEVELS, compose, findQuestion, loadBank, sizes } from '../data/bank.js';
import { esc, getCatalog, gradeName, local } from '../data/store.js';
import { TAGS, finishTest, getRun, mastery, me, record, setRun, visit, wrongOf } from '../data/student.js';
import { icon } from './icons.js';
import { backLink, copy, failed, head, segmented, toast, tgNote } from './parts.js';
import { play } from './sound.js';

const NAMES = { short: 'اختبار قصير', full: 'اختبار شامل', unit: 'اختبار محور', errors: 'إعادة الأخطاء' };
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
function order(seed) { const a = [0, 1, 2, 3]; let s = seed || 1; for (let i = 3; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = (s >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function quizState(g, s) {
  const r = getRun(g, s); if (r && r.i < r.ids.length) return `توقفت عند السؤال ${r.i + 1} من ${r.ids.length}`;
  const t = me().tests.find((x) => x.grade === g && x.subject === s); return t ? `آخر نتيجة ${t.score} من ${t.total}` : 'قصير · شامل · حسب المحور';
}
export const meter = (pct, tag) => `<span class="meter ${tag}" role="img" aria-label="${pct === null ? TAGS[tag] : `${pct}٪`}"><i style="width:${pct ?? 0}%"></i></span>`;

// رمز قصير ينتقل مع الطالب إلى البوت (حد تيليجرام 64 حرفاً)
function handoff(BOT, grade, subject, name, run) {
  const code = `v1-${grade.id}-${subject}-${run.score}of${run.ids.length}-${run.ans.map((a) => 'ABCD'[a] ?? 'X').join('')}`.slice(0, 64), text = `أنهيت ${NAMES[run.mode]} في ${name} — ${gradeName(grade)} على موقع شد حيلك.\nالنتيجة: ${run.score} من ${run.ids.length}\nرمز التقدم: ${code}`;
  return { code, text, url: BOT.kind === 'bot' ? `${BOT.url}?start=${encodeURIComponent(code)}` : `${BOT.url}?text=${encodeURIComponent(text)}` };
}

export async function quizScreen({ grade: gid, subject, mode, unit }) {
  const cat = await getCatalog(), grade = cat.grades.find((g) => g.id === gid), sub = cat.subjects[subject], base = `#/quiz/${gid}/${subject}`; local.set('grade', gid);
  return {
    title: `اختبار ${sub.name}`,
    html: `<section class="col">${backLink(mode === 'run' ? base : `#/tests/${gid}`, mode === 'run' ? 'خيارات الاختبار' : 'اختبارات الصف')}<div id="quiz" aria-live="polite"></div></section>`,
    async mount(el) {
      const box = el.querySelector('#quiz'); let bank;
      let bot; try { [bank, bot] = await Promise.all([loadBank(gid, subject), getBot()]); } catch (e) { console.warn(e); box.innerHTML = failed(); box.querySelector('[data-retry]').onclick = () => this.mount(el); return; }
      const run = getRun(gid, subject);
      if (mode === 'run' && run?.ids.length) runner(box, { bot, bank, run, grade, sub, subject, base }); else setup(box, { bot, bank, run, grade, sub, subject, base, unit });
    },
  };
}
const go = (h) => { if (location.hash === h) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };

function start(ctx, opt) {
  const ids = compose(ctx.bank, opt); if (!ids.length) { toast(opt.mode === 'errors' ? 'لا توجد أسئلة خاطئة محفوظة' : 'لا توجد أسئلة بهذا الاختيار'); return false; }
  setRun(ctx.grade.id, ctx.subject, { mode: opt.mode, unit: opt.unit || '', level: opt.level || 0, ids, i: 0, ans: [], score: 0, seed: (Math.random() * 1e9) | 0, at: Date.now() }); return true;
}

function setup(box, ctx) {
  const { bank, run, grade, sub, subject, base } = ctx, gid = grade.id, s = { mode: ctx.unit ? 'unit' : 'short', unit: ctx.unit || bank.units[0]?.id, level: 0 };
  if (!bank.list.length && !bank.gen.length) { box.innerHTML = `<p>لا توجد أسئلة منشورة لهذه المادة بعد.</p>`; return; }
  const wrong = Object.keys(wrongOf(gid, subject)).filter((id) => findQuestion(bank, id)).length, open = run && run.i < run.ids.length;
  box.innerHTML = `${head(esc(sub.name), esc(gradeName(grade)))}
    ${open ? `<a class="glass tile accent" href="${base}/run"><span class="badge">${icon('play')}</span><span class="tile-text"><b>أكمل من حيث توقفت</b><small>${NAMES[run.mode]} · السؤال ${run.i + 1} من ${run.ids.length}</small></span><span class="go">${icon('arrow')}</span></a>` : ''}
    <div class="glass panel stack"><div class="modes" role="radiogroup" aria-label="نوع الاختبار">${[['short', 'clock', `${sizes().short} ${sizes().short > 10 ? 'سؤالاً' : 'أسئلة'}`], ['full', 'trophy', `حتى ${sizes().full} سؤالاً`], ['unit', 'target', 'محور واحد'], ['errors', 'refresh', wrong ? `${wrong} محفوظة` : 'لا أخطاء بعد']].map(([k, ic, t]) => `<button type="button" role="radio" class="mode" data-mode="${k}" ${k === 'errors' && !wrong ? 'disabled' : ''}>${icon(ic)}<b>${NAMES[k]}</b><small>${t}</small></button>`).join('')}</div>
      <div data-lv><span class="lab">المستوى</span>${segmented('المستوى', [['0', 'متدرج'], ['1', LEVELS[1]], ['2', LEVELS[2]], ['3', LEVELS[3]]], '0')}</div>
      <div class="units" role="radiogroup" aria-label="المحور">${bank.units.map((u) => { const m = mastery(gid, subject, u.id); return `<button type="button" role="radio" class="unit" data-unit="${esc(u.id)}"><span><b dir="auto">${esc(u.name)}</b><small>${m.pct === null ? TAGS[m.tag] : `${TAGS[m.tag]}${m.tag === 'few' ? '' : ` · ${m.pct}٪`}`}</small></span>${meter(m.tag === 'few' ? null : m.pct, m.tag)}</button>`; }).join('')}</div>
      <button class="btn primary wide" data-start><span>ابدأ الاختبار</span>${icon('arrow')}</button></div>
    <p class="notice ${bank.official ? 'ok' : ''}">${icon(bank.official ? 'seal' : 'info')}<span>${esc(bank.label)}. المحاور من إعداد المنصة وقد تختلف عن عناوين فصول كتابك.</span></p>`;
  const paint = () => { box.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === s.mode)); box.querySelectorAll('[data-unit]').forEach((b) => b.setAttribute('aria-checked', s.mode === 'unit' && b.dataset.unit === s.unit)); box.querySelector('[data-lv]').hidden = s.mode === 'errors'; box.querySelector('.units').classList.toggle('dim', s.mode !== 'unit'); };
  box.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { s.mode = b.dataset.mode; play('tap'); paint(); }; });
  box.querySelectorAll('[data-unit]').forEach((b) => { b.onclick = () => { s.mode = 'unit'; s.unit = b.dataset.unit; play('tap'); paint(); }; });
  box.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { s.level = +b.dataset.seg; box.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
  box.querySelector('[data-start]').onclick = () => { if (open && !confirm('لديك اختبار لم يكتمل في هذه المادة. هل تبدأ اختباراً جديداً بدله؟')) return; if (start(ctx, { mode: s.mode, unit: s.mode === 'unit' ? s.unit : '', level: s.mode === 'errors' ? 0 : s.level })) go(`${base}/run`); }; paint();
}

function runner(box, ctx) {
  const { bank, grade, sub, subject, base } = ctx, gid = grade.id, run = ctx.run, name = (id) => bank.units.find((u) => u.id === id)?.name || '';
  run.ids = run.ids.filter((id, i) => i < run.i || findQuestion(bank, id)); const total = run.ids.length, save = () => { run.at = Date.now(); setRun(gid, subject, run); };
  visit({ path: `${base}/run`, title: `${NAMES[run.mode]} · ${sub.name}`, sub: gradeName(grade), kind: 'quiz' }); box.className = 'glass panel quiz';
  const draw = (picked = null) => {
    const i = run.i - (picked === null ? 0 : 1); if (i >= total) { finish(); return; } const q = findQuestion(bank, run.ids[i]);
    box.innerHTML = `<div class="q-top"><span>${esc(sub.name)} · ${esc(gradeName(grade))}</span><b>${i + 1} من ${total}</b></div>
      <div class="bar" role="progressbar" aria-label="تقدم الاختبار" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${i + 1}"><i style="width:${(run.i / total) * 100}%"></i></div>
      <div class="q-meta"><i class="lv l${q.l}">${LEVELS[q.l]}</i><span dir="auto">${esc(name(q.u))}</span></div>
      <h1 class="q" tabindex="-1" dir="auto">${esc(q.q)}</h1>${q.s ? `<small class="hint">المصدر: ${esc(q.s)}</small>` : ''}
      <div class="answers">${order(hash(`${run.seed}${i}`)).map((o, n) => `<button class="answer ${picked !== null && o === 0 ? 'right' : ''} ${picked === o && o !== 0 ? 'wrong' : ''}" data-a="${o}" ${picked !== null ? 'disabled' : ''}><i>${picked !== null && o === 0 ? icon('check2') : picked === o ? icon('close') : 'أبجد'[n]}</i><span dir="auto">${esc(q.a[o])}</span></button>`).join('')}</div>
      ${picked === null ? '' : `<div class="why ${picked === 0 ? 'ok' : 'no'}" role="status">${icon(picked === 0 ? 'bulb' : 'info')}<div><b>${picked === 0 ? 'إجابة صحيحة' : `الصحيح: <bdi>${esc(q.a[0])}</bdi>`}</b>${q.e ? `<p dir="auto">${esc(q.e)}</p>` : ''}${picked === 0 ? '' : '<small>أضفناه إلى سجل أخطائك لتعيده لاحقاً.</small>'}</div></div><button class="btn primary wide" data-next><span>${run.i >= total ? 'عرض النتيجة' : 'السؤال التالي'}</span>${icon('arrow')}</button>`}`;
    box.querySelectorAll('.answer:not([disabled])').forEach((b) => { b.onclick = () => { const a = +b.dataset.a, ok = a === 0; run.ans.push(a); run.i++; if (ok) run.score++; record({ grade: gid, subject, unit: q.u, qid: q.id, level: q.l, ok }); save(); play(ok ? 'right' : 'wrong'); draw(a); const nx = box.querySelector('[data-next]'); nx.focus({ preventScroll: true }); nx.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; });
    const nx = box.querySelector('[data-next]'); if (nx) nx.onclick = () => { draw(); const h = box.querySelector('h1'); h?.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest' }); };
  };
  const finish = () => {
    const pct = Math.round((run.score / total) * 100), per = new Map(); run.ids.forEach((id, i) => { const u = findQuestion(bank, id)?.u; if (!u) return; const p = per.get(u) || [0, 0]; p[1]++; if (run.ans[i] === 0) p[0]++; per.set(u, p); });
    if (!run.done) { run.done = 1; finishTest({ grade: gid, subject, mode: run.mode, unit: run.unit, score: run.score, total }); save(); play(pct >= 50 ? 'win' : 'form'); }
    const h = handoff(ctx.bot, grade, subject, sub.name, run), weak = [...per].filter(([, [r, n]]) => r / n < 0.6).map(([u]) => u), left = Object.keys(wrongOf(gid, subject)).length;
    box.innerHTML = `<div class="score"><div class="ring" style="--p:${pct}"><b>${pct}٪</b></div><div><p class="eyebrow">${NAMES[run.mode]}</p><h1 tabindex="-1">${run.score} من ${total}</h1><p class="lead">${pct >= 85 ? 'عفية عليك! مستوى قوي.' : pct >= 60 ? 'زين! راجع أخطاءك وترتفع أكثر.' : 'بداية طبيعية. راجع الشرح وأعد الأخطاء.'}</p></div></div>
      <div class="stack">${[...per].map(([u, [r, n]]) => `<div class="unit flat"><span><b dir="auto">${esc(name(u))}</b><small>${r} من ${n}</small></span>${meter(Math.round((r / n) * 100), r / n >= 0.75 ? 'strong' : r / n >= 0.5 ? 'mid' : 'weak')}</div>`).join('')}</div>
      <div class="row">${left ? `<button class="btn primary" data-err>${icon('refresh')}<span>إعادة الأخطاء فقط (${left})</span></button>` : ''}${weak.length ? `<button class="btn ${left ? '' : 'primary'}" data-weak>${icon('target')}<span>تدرّب على أضعف محور</span></button>` : ''}<a class="btn" href="${base}">${icon('list')}<span>اختبار آخر</span></a><a class="btn" href="#/me">${icon('user')}<span>مستواي</span></a></div>
      <details><summary>تابع مع بوت تيليجرام</summary><p class="hint">يستلم البوت رمز نتيجتك تلقائياً عند فتحه.</p><div class="row"><a class="btn" href="${h.url}" target="_blank" rel="noopener">${icon('send')}<span>فتح البوت</span></a><button class="btn" data-copy>${icon('copy')}<span>نسخ النتيجة</span></button></div>${tgNote()}</details>`;
    const re = (sel, o) => { const b = box.querySelector(sel); if (b) b.onclick = () => { if (start(ctx, o)) { ctx.run = getRun(gid, subject); runner(box, ctx); box.scrollIntoView({ block: 'nearest' }); } }; }; re('[data-err]', { mode: 'errors' }); re('[data-weak]', { mode: 'unit', unit: weak[0] });
    box.querySelector('[data-copy]').onclick = async () => toast((await copy(h.text)) ? 'نُسخت النتيجة' : 'تعذر النسخ');
  };
  draw();
}
