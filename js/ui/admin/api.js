import { SITE_URL } from '../../config.js';

// اتصال لوحة الإدارة بمستودع GitHub. لا يوجد مفتاح في الكود: كل مشرف يدخل بمفتاحه الخاص،
// وGitHub هو من يقبل الحفظ أو يرفضه.
const API = 'https://api.github.com', KEY = 'shid:admin';
export const BRANCH = 'main';
export const REPO = (() => {
  const u = /\.github\.io$/.test(location.hostname) ? location : new URL(SITE_URL), name = u.pathname.split('/').filter(Boolean)[0] || u.hostname;
  return { owner: u.hostname.split('.')[0], name };
})();

const store = (s) => { try { return s(); } catch { return null; } };
export const session = {
  get: () => store(() => sessionStorage.getItem(KEY) || localStorage.getItem(KEY)),
  set: (t, keep) => store(() => (keep ? localStorage : sessionStorage).setItem(KEY, t)),
  clear: () => { store(() => sessionStorage.removeItem(KEY)); store(() => localStorage.removeItem(KEY)); },
};

const MESSAGES = { 401: 'المفتاح غير صحيح أو انتهت مدته.', 403: 'هذا المفتاح لا يملك صلاحية الكتابة على المستودع.', 404: 'المفتاح لا يصل إلى مستودع الموقع. تأكد من اختيار المستودع عند إنشائه.', 413: 'الملف أكبر مما يقبله GitHub.' };
let expires = null;
async function call(path, { method = 'GET', body, token = session.get() } = {}) {
  let r;
  try {
    r = await fetch(`${API}${path}`, { method, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  } catch { throw Object.assign(new Error('تعذر الاتصال بـ GitHub. تحقق من الإنترنت.'), { status: 0 }); }
  if (!r.ok) throw Object.assign(new Error(MESSAGES[r.status] || `رفض GitHub الطلب (${r.status}).`), { status: r.status });
  expires = r.headers.get('github-authentication-token-expiration') || expires;
  return r.status === 204 ? null : r.json();
}
const repo = `/repos/${REPO.owner}/${REPO.name}`;
const blob = (content, encoding, token) => call(`${repo}/git/blobs`, { method: 'POST', body: { content, encoding }, token });

// إنشاء blob غير مرتبط بأي commit يثبت صلاحية الكتابة دون تغيير الموقع.
export async function login(token) {
  await call(repo, { token }); await blob('shid-haylak access check', 'utf-8', token);
  try { return (await call('/user', { token })).login; } catch { return REPO.owner; }
}

const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
async function readAt(path, ref) {
  try { const f = await call(`${repo}/contents/${path}?ref=${ref}`); return JSON.parse(f.content ? decode(f.content) : decode((await call(`${repo}/git/blobs/${f.sha}`)).content)); } catch (e) { if (e.status === 404) return null; throw e; }
}
const head = async () => (await call(`${repo}/git/ref/heads/${BRANCH}`)).object.sha;
export const read = async (path) => readAt(path, await head());

export const toBase64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('تعذرت قراءة الملف من جهازك.')); r.readAsDataURL(file); });

// حفظ عدة ملفات JSON في commit واحد. كل دالة تستقبل أحدث نسخة من ملفها، فلا يمحو مشرفٌ تعديل مشرف آخر.
export async function commit({ files = {}, message, uploads = [], remove = [], entries = [] }) {
  const up = []; for (const u of uploads) up.push({ path: u.path, mode: '100644', type: 'blob', sha: (await blob(u.base64, 'base64')).sha });
  for (let n = 0; ; n++) {
    const parent = await head(), base = (await call(`${repo}/git/commits/${parent}`)).tree.sha, out = {}, json = [];
    for (const [path, update] of Object.entries(files)) { out[path] = update(await readAt(path, parent)); json.push({ path, mode: '100644', type: 'blob', content: `${JSON.stringify(out[path], null, 2)}\n` }); }
    const gone = []; for (const p of remove) { try { await call(`${repo}/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${parent}`); gone.push({ path: p, mode: '100644', type: 'blob', sha: null }); } catch (e) { if (e.status !== 404) throw e; } }
    const tree = await call(`${repo}/git/trees`, { method: 'POST', body: { base_tree: base, tree: [...up, ...gone, ...entries, ...json] } });
    const c = await call(`${repo}/git/commits`, { method: 'POST', body: { message, tree: tree.sha, parents: [parent] } });
    try { await call(`${repo}/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: c.sha, force: false } }); return out; } catch (e) { if (e.status !== 422 || n >= 3) throw e; }
  }
}
export const save = async ({ path, update, ...o }) => (await commit({ ...o, files: { [path]: update } }))[path];

// السجل والاسترجاع: كل نسخة سابقة من مجلد content محفوظة في تاريخ GitHub
export const history = (n = 25) => call(`${repo}/commits?sha=${BRANCH}&path=content&per_page=${n}`);
async function contentTree(ref) { const t = await call(`${repo}/git/trees/${(await call(`${repo}/git/commits/${ref}`)).tree.sha}?recursive=1`); return new Map(t.tree.filter((x) => x.type === 'blob' && x.path.startsWith('content/')).map((x) => [x.path, x.sha])); }
export async function restore(sha, label) {
  const [old, now] = [await contentTree(sha), await contentTree(await head())], entries = [];
  old.forEach((s, path) => { if (now.get(path) !== s) entries.push({ path, mode: '100644', type: 'blob', sha: s }); }); now.forEach((s, path) => { if (!old.has(path)) entries.push({ path, mode: '100644', type: 'blob', sha: null }); });
  if (!entries.length) return 0; await commit({ entries, message: `admin: restore ${label}` }); return entries.length;
}
// حالة آخر نشر. المستودع عام، فتُقرأ دون المفتاح (المفتاح لا يحمل صلاحية Actions).
export async function lastRun() { try { const r = await fetch(`${API}${repo}/actions/runs?per_page=1`, { cache: 'no-store' }); return r.ok ? (await r.json()).workflow_runs?.[0] || null : null; } catch { return null; } }
export const expiry = () => expires;
