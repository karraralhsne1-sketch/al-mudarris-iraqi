import { esc, getCatalog, getLibrary, gradeName, loadContent } from '../../data/store.js';
import { icon } from '../icons.js';
import { ageText, fetchNews, freshness, when } from '../news.js';
import { copy, empty, field, head, loading, toast } from '../parts.js';
import { REPO, commit, expiry, history, lastRun, login, read, restore, session } from './api.js';
import { ALL, LIB, QUIZ, RES, SET, ADM, btn, download, input, saving } from './kit.js';

const NEW_KEY = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Shid Haylak Admin')}&description=${encodeURIComponent('Shid Haylak content admin')}&target_name=${REPO.owner}&expires_in=90&contents=write`;
const KEYS = 'https://github.com/settings/personal-access-tokens';

export async function adminScreen() {
  return {
    title: 'لوحة الإدارة', html: `<section class="col wide admin">${loading()}</section>`,
    async mount(el) {
      const box = el.querySelector('.admin'); if (!session.get()) { gate(box); return; }
      try { panel(box, await login(session.get())); } catch (e) { if (e.status !== 0) session.clear(); gate(box, e.message); }
    },
  };
}
const steps = `<ol class="steps"><li>افتح <a href="${NEW_KEY}" target="_blank" rel="noopener">صفحة إنشاء المفتاح</a> وأنت داخل حساب GitHub المالك للموقع.</li><li>في <b dir="ltr">Repository access</b> اختر <b dir="ltr">Only select repositories</b> ثم <b dir="ltr">${esc(REPO.name)}</b>.</li><li>في <b dir="ltr">Permissions</b> تأكد أن <b dir="ltr">Contents</b> على <b dir="ltr">Read and write</b>.</li><li>اضغط <b dir="ltr">Generate token</b> وانسخ المفتاح. يظهر مرة واحدة فقط.</li></ol>`;

function gate(box, error = '') {
  document.documentElement.classList.remove('is-admin');
  box.innerHTML = `${head('لوحة الإدارة', 'الدخول للمالك ومن يسمح له فقط.')}<form class="glass panel stack">${field('مفتاح الدخول', 'k', input('k', 'github_pat_…', 'type="password" dir="ltr" required'))}
    <label class="check"><input type="checkbox" id="keep"><span>تذكرني على هذا الجهاز. لا تفعّله على جهاز غيرك.</span></label><p class="feedback bad" role="alert">${esc(error)}</p><button class="btn primary wide">${icon('lock')}<span>دخول</span></button></form>
    <details class="glass panel"><summary>كيف أحصل على مفتاح؟</summary>${steps}</details>`;
  const f = box.querySelector('form'), b = f.querySelector('button'), out = f.querySelector('.feedback');
  f.onsubmit = async (e) => {
    e.preventDefault(); const t = f.k.value.trim(); if (!t) return; b.disabled = true; out.textContent = '';
    try { const who = await login(t); session.set(t, f.keep.checked); f.k.value = ''; panel(box, who); } catch (x) { out.textContent = x.message; b.disabled = false; }
  };
}

const TABS = [['files', 'book', 'الكتب والملازم', 'رفع وتعديل وتثبيت ومسودات'], ['bank', 'check', 'بنك الأسئلة', 'تعديل وإخفاء واستيراد جماعي'], ['news', 'news', 'الأخبار', 'الحداثة والإخفاء والتثبيت'], ['results', 'chart', 'روابط النتائج', 'إضافة رابط سنة أو دور'], ['admissions', 'university', 'القبولات', 'استيراد حدود مع مصدرها'], ['site', 'megaphone', 'الواجهة والإعلانات', 'نصوص وإعلانات وأقسام والبوت'], ['grades', 'layers', 'الصفوف والمواد', 'أسماء وترتيب وإضافة مواد'], ['history', 'restore', 'السجل والنسخ', 'استرجاع أي نسخة سابقة'], ['access', 'users', 'الصلاحيات', 'السماح لشخص أو إلغاؤه']];
const MODULE = { files: () => import('./files.js'), bank: () => import('./bank.js'), news: () => import('./feeds.js'), results: () => import('./feeds.js'), admissions: () => import('./feeds.js'), site: () => import('./site.js'), grades: () => import('./site.js') };

function panel(box, who) {
  document.documentElement.classList.add('is-admin');
  box.innerHTML = `${head('لوحة الإدارة', `دخلت باسم <bdi>${esc(who)}</bdi>`)}<div class="row between"><span data-back hidden>${btn('data-home', 'back', 'كل الأقسام', 'small')}</span><span></span>${btn('data-out', 'close', 'خروج', 'small')}</div><div id="adm-body" class="stack"></div>`;
  const body = box.querySelector('#adm-body'); let run = 0; const own = { history: historyView, access, home: dashboard };
  const open = async (t) => {
    if (body.dataset.dirty && !confirm('لديك تغييرات لم تُنشر. هل تتركها؟')) return; delete body.dataset.dirty;
    const me = ++run, tab = TABS.find(([k]) => k === t); box.querySelector('[data-back]').hidden = !tab; box.querySelector('h1').textContent = tab ? tab[2] : 'لوحة الإدارة'; body.innerHTML = loading(); body.dataset.tab = t;
    try { const fn = own[t] || (await MODULE[t]())[t]; await fn(body, () => me === run, open); if (t !== 'home') scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { if (me !== run) return; console.warn(e); if (e.status === 401) { session.clear(); gate(box, e.message); return; } body.innerHTML = empty('info', 'تعذر الفتح', esc(e.message), btn('data-r', 'refresh', 'إعادة المحاولة')); body.querySelector('[data-r]').onclick = () => open(t); }
  };
  box.querySelector('[data-home]').onclick = () => open('home'); box.querySelector('[data-out]').onclick = () => { session.clear(); gate(box); toast('خرجت من لوحة الإدارة'); }; open('home');
}

async function dashboard(body, alive, open) {
  const [c, L, Q, S, N, run] = await Promise.all([getCatalog(), read(LIB), read(QUIZ), read(SET), fetchNews().catch(() => null), lastRun()]); if (!alive()) return;
  const items = L?.items || [], banks = Object.values(Q?.banks || {}).flatMap(Object.values), qs = banks.reduce((n, b) => n + (b.questions?.length || 0), 0), hidden = Object.values(Q?.hidden || {}).reduce((n, h) => n + h.length, 0), drafts = items.filter((i) => i.draft).length, al = [];
  const f = N && freshness(N.items, N.status, N.days), exp = expiry(), days = exp ? Math.ceil((new Date(exp.replace(' UTC', 'Z').replace(' ', 'T')) - Date.now()) / 864e5) : null;
  if (!f) al.push(['alert', 'تعذر فحص الأخبار', 'ملف الأخبار لا يفتح.', 'news']); else { if (f.sync === 'failed') al.push(['alert', 'آخر محاولة لجلب الأخبار فشلت', esc(f.error || 'تعذر الوصول إلى تيليجرام.'), 'news']); if (f.sync === 'stopped') al.push(['alert', 'توقف الجلب التلقائي', `آخر فحص ${when(f.checked)}. قد يكون GitHub أوقف الجدولة.`, 'news']); if (f.stale) al.push(['alert', `لا أخبار جديدة ${ageText(f.age).replace('قبل', 'منذ')}`, f.sync === 'ok' ? 'الجلب يعمل، والقناة الرسمية نفسها لم تنشر.' : 'راجع حالة القناة.', 'news']); }
  if (run?.status === 'completed' && run.conclusion !== 'success' && run.conclusion !== 'cancelled') al.push(['alert', 'آخر نشر لم يكتمل', `<a href="${esc(run.html_url)}" target="_blank" rel="noopener">افتح السبب في GitHub</a>`, '']);
  if (days !== null && days < 14) al.push(['key', `مفتاحك ينتهي خلال ${days} يوماً`, 'أنشئ مفتاحاً جديداً قبل ذلك.', 'access']); if (Object.keys(S?.closed || {}).length) al.push(['info', 'توجد أقسام متوقفة مؤقتاً', 'الطلاب لا يرون محتواها الآن.', 'site']); if (drafts) al.push(['info', `${drafts} ملف مسودة`, 'لا يراه الطلاب حتى تنشره.', 'files']);
  const st = !run ? '—' : run.status !== 'completed' ? 'جارٍ النشر' : run.conclusion === 'success' ? 'منشور' : run.conclusion === 'cancelled' ? 'استُبدل بأحدث' : 'فشل';
  body.innerHTML = `<div class="stats"><div class="glass"><b>${items.length}</b><small>ملفات</small></div><div class="glass"><b>${qs}</b><small>أسئلتك</small></div><div class="glass"><b>${f?.age ?? '—'}</b><small>يوماً منذ آخر خبر</small></div><div class="glass"><b class="${st.length > 5 ? 'txt' : ''}">${st}</b><small>${run ? when(run.updated_at) : 'حالة النشر'}</small></div></div>
    ${al.map(([ic, t, d, go]) => `<aside class="glass announce ${ic === 'alert' ? 'alert' : ''}">${icon(ic)}<div><b>${t}</b><p>${d}</p>${go ? `<button type="button" class="link" data-go="${go}">افتح</button>` : ''}</div></aside>`).join('')}
    <div class="grid2">${TABS.map(([k, ic, t, d]) => `<button type="button" class="glass tile" data-go="${k}"><span class="badge">${icon(ic)}</span><span class="tile-text"><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>
    <details class="glass panel"><summary>أين ينقص المحتوى؟</summary><p class="hint">عدد ملفاتك وأسئلتك المضافة لكل صف${hidden ? `، مع ${hidden} سؤالاً أصلياً مخفياً` : ''}.</p><div class="cover">${c.grades.map((g) => { const n = items.filter((i) => i.grade === g.id && !i.draft), subs = new Set(n.map((i) => i.subject)), miss = g.subjects.filter((k) => !subs.has(k)), q = Object.values(Q?.banks?.[g.id] || {}).reduce((a, b) => a + (b.questions?.length || 0), 0); return `<div><b>${esc(gradeName(g))}</b><span class="meter ${miss.length ? 'mid' : 'strong'}"><i style="width:${Math.round(((g.subjects.length - miss.length) / g.subjects.length) * 100)}%"></i></span><small>${n.length} ملف · ${q} سؤال${miss.length && miss.length < g.subjects.length ? ` · بلا ملفات: ${miss.map((k) => esc(c.subjects[k].name)).join('، ')}` : ''}</small></div>`; }).join('')}</div></details>`;
  body.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => open(b.dataset.go); });
}

const WHAT = [[/^admin: (add|update) /, 'إضافة أو تعديل ملف'], [/^admin: delete/, 'حذف ملف'], [/^admin: files/, 'رفع مجموعة ملفات'], [/^admin: quiz/, 'تعديل الأسئلة'], [/^admin: news/, 'إعدادات الأخبار'], [/^admin: results/, 'روابط النتائج'], [/^admin: admissions/, 'بيانات القبول'], [/^admin: site/, 'الواجهة والإعلانات'], [/^admin: grades/, 'الصفوف والمواد'], [/^admin: restore/, 'استرجاع نسخة'], [/^admin: import/, 'استيراد نسخة احتياطية']];
async function historyView(body, alive) {
  const list = await history(); if (!alive()) return;
  body.innerHTML = `<div class="glass panel stack"><h2>نسخة احتياطية</h2><p class="lead">ملف واحد فيه بيانات الكتب والأسئلة والإعلانات والإعدادات. ملفات PDF نفسها تبقى في GitHub.</p><div class="row">${btn('data-exp', 'download', 'تنزيل نسخة')}<label class="btn" for="h-file">${icon('upload')}<span>استيراد نسخة</span></label><input class="sr" id="h-file" type="file" accept=".json"></div><p class="feedback" role="status"></p></div>
    <div class="glass panel stack"><h2>آخر التعديلات</h2><p class="hint">الاسترجاع يعيد كل محتوى اللوحة إلى ما كان عليه بعد ذلك التعديل، ومعه الملفات المحذوفة. ويمكن التراجع عنه أيضاً.</p>${list.length ? `<ul class="recent">${list.map((h, n) => { const m = h.commit.message.split('\n')[0], w = WHAT.find(([r]) => r.test(m)); return `<li><div class="hist"><span><b>${w ? w[1] : esc(m)}</b><small>${esc(h.author?.login || h.commit.author?.name || '')} · ${when(h.commit.author?.date)}</small></span>${n ? btn(`data-back-to="${esc(h.sha)}"`, 'restore', 'استرجاع', 'small') : '<small>الحالية</small>'}</div></li>`; }).join('')}</ul>` : '<p class="lead">لا توجد تعديلات بعد.</p>'}</div>`;
  const out = body.querySelector('.feedback');
  body.querySelector('[data-exp]').onclick = (e) => saving(e.currentTarget, out, async () => { const o = {}; for (const p of ALL) o[p] = await read(p); download(`shid-haylak-content-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ kind: 'shid-haylak-content', v: 1, at: new Date().toISOString(), files: o }, null, 2)); }, 'نُزّلت النسخة.');
  body.querySelector('#h-file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; let d; try { d = JSON.parse(await f.text()); if (d.kind !== 'shid-haylak-content' || !d.files) throw 0; } catch { out.textContent = 'هذا الملف ليس نسخة احتياطية من الموقع.'; out.classList.add('bad'); return; } if (!confirm('ستحل بيانات هذه النسخة محل البيانات الحالية. يمكنك التراجع من السجل. هل تتابع؟')) return; const files = Object.fromEntries(ALL.filter((p) => d.files[p] && typeof d.files[p] === 'object').map((p) => [p, () => d.files[p]])); saving(e.target, out, () => commit({ files, message: 'admin: import backup' })); };
  body.querySelectorAll('[data-back-to]').forEach((b) => { b.onclick = async () => { if (!confirm('استرجاع هذه النسخة من محتوى اللوحة؟')) return; const n = await saving(b, out, () => restore(b.dataset.backTo, b.dataset.backTo.slice(0, 7))); if (n && alive()) historyView(body, alive); }; });
}

async function access(body) {
  const link = `${location.origin}${location.pathname}#/admin`, exp = expiry();
  body.innerHTML = `<div class="glass panel stack"><h2>السماح لشخص آخر</h2><p class="lead">أنشئ له مفتاحاً منفصلاً من حسابك وسمّه باسمه، ثم أرسل له المفتاح ورابط اللوحة على الخاص.</p>${steps}<div class="row">${btn('data-link', 'copy', 'نسخ رابط اللوحة')}<a class="btn" href="${NEW_KEY}" target="_blank" rel="noopener">${icon('users')}<span>مفتاح جديد</span></a></div></div>
    <div class="glass panel stack"><h2>إلغاء صلاحية شخص</h2><p class="lead">احذف مفتاحه من GitHub، فيتوقف دخوله فوراً ولا يتأثر غيره.</p><div class="row"><a class="btn" href="${KEYS}" target="_blank" rel="noopener">${icon('lock')}<span>إدارة المفاتيح</span></a></div></div>
    <p class="notice">${icon('info')}<span>${exp ? `مفتاحك الحالي ينتهي ${esc(exp)}. ` : ''}من يملك المفتاح يستطيع تعديل كل ملفات الموقع، لا الكتب فقط. أعطه لمن تثق به، ولا تنشره في مجموعة أو صورة.</span></p>`;
  body.querySelector('[data-link]').onclick = async () => toast((await copy(link)) ? 'نُسخ رابط اللوحة' : link);
}
