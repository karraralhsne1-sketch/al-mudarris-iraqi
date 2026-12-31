import { STATIONS } from './config.js';
import { getBot, getSettings, previewing } from './data/store.js';
import { TONES, retint, shiftHex } from './data/tones.js';
import { resolveRoute } from './router.js';
import { TransitionEngine } from './engine/transition.js';
import { createNav } from './ui/nav.js';
import { icon, LOGO } from './ui/icons.js';
import { play, sound } from './ui/sound.js';
import { openSearch } from './ui/search.js';

const $ = (s) => document.querySelector(s), root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let exp = null, nav = { set() {} }, tone = null;

$('#brand').innerHTML = `${LOGO}<span><b>شد حيلك</b><small>SHID HAYLAK</small></span>`;
$('#admin').innerHTML = icon('lock'); try { if (sessionStorage.getItem('shid:admin') || localStorage.getItem('shid:admin')) root.classList.add('is-admin'); } catch { /* تخزين محظور */ }
$('#share').innerHTML = icon('share'); $('#bot').innerHTML = `${icon('send')}<span>البوت</span>`; $('#me').innerHTML = `${icon('user')}<span>مساحتي</span>`;
getBot().then((b) => { $('#bot').href = b.url; }); $('#search').innerHTML = icon('search'); $('#search').onclick = () => openSearch();
addEventListener('keydown', (e) => { if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !e.target.closest?.('input,textarea,select'))) { e.preventDefault(); openSearch(); } });

// قائمة الصوت: موسيقى، مؤثرات، مستوى
const sb = $('#sound'), menu = $('#sound-menu');
const paint = () => { sb.innerHTML = icon(sound.music ? 'music' : sound.fx ? 'sound' : 'mute'); sb.classList.toggle('off', !sound.any); };
const drawMenu = () => { menu.innerHTML = `<label class="switch"><span>موسيقى هادئة</span><input type="checkbox" data-k="music" ${sound.music ? 'checked' : ''}><i></i></label><label class="switch"><span>مؤثرات الحركة</span><input type="checkbox" data-k="fx" ${sound.fx ? 'checked' : ''}><i></i></label><label class="range"><span>مستوى الموسيقى</span><input type="range" min="0.05" max="1" step="0.05" value="${sound.vol}"></label>`; menu.querySelectorAll('[data-k]').forEach((c) => { c.onchange = () => { sound.set(c.dataset.k, c.checked); paint(); }; }); menu.querySelector('[type=range]').oninput = (e) => sound.set('vol', +e.target.value); };
const openMenu = (v) => { menu.hidden = !v; sb.setAttribute('aria-expanded', v); };
sb.onclick = () => openMenu(menu.hidden);
document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('#sound-menu,#sound')) openMenu(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); sb.focus(); } }); drawMenu(); paint();

const engine = new TransitionEngine({
  view: $('#view'), reduced, resolve: resolveRoute, getExperience: () => exp,
  onStart: (r) => { nav.set(r.nav); hideBubble(); exp?.setPaused(false); root.classList.remove('reading'); },
  onArrive: (r) => { nav.set(r.nav); root.classList.toggle('reading', !!r.reading); if (r.reading) setTimeout(() => { if (root.classList.contains('reading')) exp?.setPaused(true); }, 1600); root.dataset.view = r.view; root.dataset.tone = r.view === 'subject' ? 'dark' : STATIONS.find((s) => s.id === r.nav).tone; },
});
// فقاعة كلام فوق الشخصية التي لُمست
const bubble = $('#bubble'); let bt = 0;
const hideBubble = () => { clearTimeout(bt); bubble.classList.remove('on'); };
const speak = (text, x, y) => { bubble.textContent = text; const w = Math.min(innerWidth - 24, bubble.offsetWidth); bubble.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, x - w / 2))}px`; bubble.style.top = `${Math.max(74, y - bubble.offsetHeight - 14)}px`; bubble.style.setProperty('--tip', `${Math.max(18, Math.min(w - 18, x - Math.max(12, Math.min(innerWidth - w - 12, x - w / 2))))}px`); bubble.classList.add('on'); clearTimeout(bt); bt = setTimeout(hideBubble, 3200); };
// أثناء الرحلة لا تُقبل ضغطات جديدة على الروابط الداخلية
if (new URLSearchParams(location.search).has('debug')) window.__resolve = resolveRoute;
document.addEventListener('click', (e) => { if (e.target.closest('a[href^="#/"]') && engine.busy) { e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener('hashchange', () => engine.go(location.hash)); addEventListener('shid:reload', () => engine.reload());
$('.skip').onclick = (e) => { e.preventDefault(); $('#view h1')?.focus(); };

function noWebGL(reason) { console.info('العرض ثلاثي الأبعاد غير متاح:', reason); root.classList.add('no-3d'); root.classList.remove('has-3d'); }

// لمس المشهد: نقرة تحرّك القطعة، وسحب أفقي داخل عالم المادة يدوّر المجسم
const FREE = 'a,button,input,select,textarea,label,summary,dialog,.glass,.head,.home-copy,.panel,.empty,#nav,#top';
function sceneTouch() {
  let d = null; const fine = matchMedia('(pointer: fine)').matches;
  addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.target.closest?.(FREE) || engine.busy) return; d = { x: e.clientX, y: e.clientY, lx: e.clientX, m: 0 }; }, { passive: true });
  addEventListener('pointermove', (e) => { if (!d || !e.isPrimary) return; d.m = Math.max(d.m, Math.hypot(e.clientX - d.x, e.clientY - d.y)); if (root.dataset.view === 'subject') { exp.dragging = true; exp.spinBy(e.clientX - d.lx); } d.lx = e.clientX; }, { passive: true });
  const up = (e) => { if (!d) return; const tap = d.m < 9 && e.type === 'pointerup'; d = null; exp.dragging = false; if (!tap || root.classList.contains('intro')) return; const r = exp.tap(e.clientX, e.clientY); if (!r) return; if (r.sound) play(r.sound, r.n); if (r.say) speak(r.say, r.x, r.y); };
  addEventListener('pointerup', up, { passive: true }); addEventListener('pointercancel', up, { passive: true });
  if (fine) { let k = 0; addEventListener('pointermove', (e) => { const now = performance.now(); if (now - k < 120 || d) return; k = now; root.classList.toggle('can-tap', !e.target.closest?.(FREE) && !!exp.pickAt(e.clientX, e.clientY)); }, { passive: true }); }
}

// إعدادات المالك تُطبّق قبل بناء المشهد: أسماء الأقسام وما أُخفي منها، ودرجة البنفسجي، والصوت الابتدائي
function apply(s) {
  for (const x of STATIONS) { const l = s.nav?.labels?.[x.id]; if (typeof l === 'string' && l.trim()) x.label = l.trim().slice(0, 14); x.off = x.id !== 'home' && !!s.nav?.hide?.includes(x.id); }
  const t = s.look?.tone; if (t && t !== 'royal' && TONES[t]) { tone = TONES[t]; }
  $('#bot').hidden = s.showBot === false; sound.defaults(s.look); drawMenu(); paint();
  if (previewing) { const b = document.createElement('div'); b.id = 'preview'; b.innerHTML = `${icon('eye')}<span>معاينة قبل النشر. لا يراها غيرك.</span><button type="button" class="btn small">إغلاق</button>`; b.querySelector('button').onclick = () => { close(); location.replace(`${location.pathname}#/admin`); }; document.body.append(b); }
  return s.look || {};
}

async function start() {
  const look = apply(await getSettings()); nav = createNav($('#nav'), () => engine.busy); if (tone) retint(tone);
  const route = await resolveRoute(location.hash), home = route.view === 'home'; let seen = false; try { seen = !!sessionStorage.getItem('shid:intro'); } catch { /* تخزين محظور */ }
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 غير مدعوم');
    if (tone) { const { Color } = await import('../vendor/three.bundle.min.js'), set = Color.prototype.setHex; Color.prototype.setHex = function setHex(h, cs) { return set.call(this, shiftHex(h, tone), cs); }; }
    const [{ Experience }, { detectTier }] = await Promise.all([import('./engine/experience.js'), import('./engine/quality.js')]);
    const tier = detectTier(look.quality === 'light' ? 'low' : ''); root.dataset.quality = tier.name;
    exp = new Experience($('#world'), tier, { reduced, onLost: () => root.classList.add('no-3d'), onRestored: () => root.classList.remove('no-3d') });
    exp.show(route.view, { subject: route.subject, stage: route.stage }); root.classList.add('has-3d'); window.__shid = exp;
  } catch (e) { exp = null; noWebGL(e.message || e); }
  $('#boot').classList.add('out'); setTimeout(() => $('#boot').remove(), 700);
  if (exp) {
    const onMove = (e) => { exp.pointer.tx = (e.clientX / innerWidth - 0.5) * 2; exp.pointer.ty = (e.clientY / innerHeight - 0.5) * 2; };
    if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', onMove, { passive: true });
    addEventListener('scroll', () => { exp.rig.scroll = -Math.min(1.6, scrollY / innerHeight * 1.1); if (reduced) exp.renderStill(); }, { passive: true });
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => exp.resize(), 120); });
    sceneTouch(); exp.start(); exp.warmStations();
  }
  if (home && exp && !reduced && look.intro !== 'off') {
    root.classList.add('intro'); const skip = () => exp.skipIntro(); addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
    let text; await exp.intro(seen || look.intro === 'short', { onCue: (c) => play(c), onText: () => { text = engine.go(location.hash, { first: true }); root.classList.remove('intro'); } }); await text; try { sessionStorage.setItem('shid:intro', '1'); } catch { /* تخزين محظور */ } removeEventListener('pointerdown', skip); removeEventListener('keydown', skip);
  } else await engine.go(location.hash, { first: true });
}
start().catch((e) => { console.error(e); $('#boot')?.remove(); noWebGL(e); engine.go(location.hash, { first: true }); });
