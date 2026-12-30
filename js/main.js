import { STATIONS } from './config.js';
import { local } from './data/store.js';
import { resolveRoute } from './router.js';
import { TransitionEngine } from './engine/transition.js';
import { createNav } from './ui/nav.js';
import { icon, LOGO } from './ui/icons.js';
import { chime, setSound, soundOn } from './ui/sound.js';

const $ = (s) => document.querySelector(s), root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let exp = null;

$('#brand').innerHTML = `${LOGO}<span><b>شد حيلك</b><small>SHID HAYLAK</small></span>`;
$('#admin').innerHTML = icon('lock'); try { if (sessionStorage.getItem('shid:admin') || localStorage.getItem('shid:admin')) root.classList.add('is-admin'); } catch { /* تخزين محظور */ }
$('#share').innerHTML = icon('share'); $('#bot').innerHTML = `${icon('send')}<span>البوت</span>`;
const sb = $('#sound'), paint = () => { sb.innerHTML = icon(soundOn() ? 'sound' : 'mute'); sb.setAttribute('aria-pressed', soundOn()); }; paint(); sb.onclick = () => { setSound(!soundOn()); paint(); };

const engine = new TransitionEngine({
  view: $('#view'), reduced, resolve: resolveRoute, getExperience: () => exp,
  onStart: (r) => { nav.set(r.nav); chime(); },
  onArrive: (r) => { nav.set(r.nav); root.dataset.view = r.view; root.dataset.tone = r.view === 'subject' ? 'dark' : STATIONS.find((s) => s.id === r.nav).tone; },
});
const nav = createNav($('#nav'), () => engine.busy);
// أثناء الرحلة لا تُقبل ضغطات جديدة على الروابط الداخلية
if (new URLSearchParams(location.search).has('debug')) window.__resolve = resolveRoute;
document.addEventListener('click', (e) => { if (e.target.closest('a[href^="#/"]') && engine.busy) { e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener('hashchange', () => engine.go(location.hash));
$('.skip').onclick = (e) => { e.preventDefault(); $('#view h1')?.focus(); };

function noWebGL(reason) { console.info('العرض ثلاثي الأبعاد غير متاح:', reason); root.classList.add('no-3d'); root.classList.remove('has-3d'); }

async function start() {
  const route = await resolveRoute(location.hash), home = route.view === 'home', seen = local.get('intro');
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 غير مدعوم');
    const [{ Experience }, { detectTier }] = await Promise.all([import('./engine/experience.js'), import('./engine/quality.js')]);
    const tier = detectTier(); root.dataset.quality = tier.name;
    exp = new Experience($('#world'), tier, { reduced, onLost: () => root.classList.add('no-3d'), onRestored: () => root.classList.remove('no-3d') });
    exp.show(route.view, { subject: route.subject, stage: route.stage }); root.classList.add('has-3d'); window.__shid = exp;
  } catch (e) { exp = null; noWebGL(e.message || e); }
  $('#boot').classList.add('out'); setTimeout(() => $('#boot').remove(), 700);
  if (exp) {
    const onMove = (e) => { exp.pointer.tx = (e.clientX / innerWidth - 0.5) * 2; exp.pointer.ty = (e.clientY / innerHeight - 0.5) * 2; };
    if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', onMove, { passive: true });
    addEventListener('scroll', () => { exp.rig.scroll = -Math.min(1.6, scrollY / innerHeight * 1.1); if (reduced) exp.renderStill(); }, { passive: true });
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => exp.resize(), 120); });
    exp.start(); exp.warmStations();
  }
  if (home && exp && !reduced) {
    root.classList.add('intro'); const skip = () => exp.skipIntro(); addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true });
    let text; await exp.intro(!!seen, () => { text = engine.go(location.hash, { first: true }); root.classList.remove('intro'); }); await text; local.set('intro', 1); removeEventListener('pointerdown', skip); removeEventListener('keydown', skip);
  } else await engine.go(location.hash, { first: true });
}
start().catch((e) => { console.error(e); $('#boot')?.remove(); noWebGL(e); engine.go(location.hash, { first: true }); });
