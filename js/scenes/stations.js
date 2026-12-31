import * as THREE from '../../vendor/three.bundle.min.js';
import { Kit, V, geo, rng, archPanel } from '../engine/kit.js';
import { atom, closedBook, glassFrame, gradCap, molecule, openBook, pedestal, smallArch } from './props.js';
import { WORDS, plinth, statue } from './statues.js';
import { COVERS, board, cover, easel, mulzama, openGate, palm, rahla, say, star8, textPlane } from './iraq.js';

// قطعة تدور دورة كاملة عند لمسها، وتمثال تمر عليه لمعة وتظهر حكمة.
const spinner = (o, sound = 'gather') => ({ object: o, tap() { o.userData.k = 1; return { sound }; } });
const spun = (o, dt) => { if (!o.userData.k) return 0; o.userData.k = Math.max(0, o.userData.k - dt * 0.6); return o.userData.k ** 2 * Math.PI * 2; };
let turn = 0; const speaker = (f) => ({ object: f.root, tap() { f.tap(); return { say: WORDS[turn++ % WORDS.length], at: f.root, sound: 'gather' }; } });

// كل محطة: { group, update(t,dt), layout?(halfWidth, portrait), focus?(key) } والأصل عند مركزها على الأرض.

function stages() {
  const group = new THREE.Group(), items = {}, picks = [];
  const make = (key, h, fill) => {
    const g = new THREE.Group(), k = new Kit(); pedestal(k, 0, 0, 1.35, h); smallArch(k, 0, 0, -1.7, 3.9, 6.6 + h * 0.6); g.add(k.build());
    const top = new THREE.Group(); top.position.y = h; g.add(top); const update = fill(top); group.add(g); items[key] = { g, top, update, h };
  };
  make('primary', 0.7, (top) => { // رحلة الصف الأول وكتاب القراءة
    const k = new Kit(); rahla(k, [0, 0, 0.25], 0.68); top.add(k.build());
    const c = cover(1.15, 1.5, COVERS.reader); c.position.y = 2.3; top.add(c); picks.push(spinner(c, 'page'));
    return (t, dt) => { c.position.y = 2.3 + Math.sin(t) * 0.08; c.rotation.y = Math.sin(t * 0.5) * 0.3 + spun(c, dt); };
  });
  make('middle', 1.3, (top) => { // سبورة المتوسطة والذرة
    const k = new Kit(); mulzama(k, [0, 0, 0.1], 1.25, 1.5, 0.22, 'royal', 0.3); mulzama(k, [0, 0.24, 0.1], 1.15, 1.4, 0.18, 'midnight', -0.2); top.add(k.build());
    const a = atom(1.15); a.position.y = 2; top.add(a); picks.push(spinner(a, 'gather')); return (t, dt) => { a.userData.update(t); a.rotation.y = t * 0.2 + spun(a, dt); };
  });
  make('secondary', 1.9, (top) => { // رزمة ملازم السادس وقبعة التخرج
    const k = new Kit(); ['royal', 'midnight', 'violet', 'royal', 'midnight'].forEach((m, i) => mulzama(k, [0, i * 0.24, 0], 1.7 - i * 0.05, 1.35, 0.21, m, 0.3 - i * 0.17)); top.add(k.build());
    const c = gradCap(0.72); c.position.y = 1.7; c.rotation.x = 0.22; top.add(c); picks.push(spinner(c)); return (t, dt) => { c.position.y = 1.85 + Math.sin(t * 0.9) * 0.1; c.rotation.y = Math.sin(t * 0.4) * 0.5 + spun(c, dt); };
  });
  let chosen = null; const keys = ['secondary', 'middle', 'primary'];
  let half = 8, portrait = false;
  const place = () => keys.forEach((k, i) => {
    const it = items[k], sp = portrait ? half * 0.62 : half * 0.6;
    if (chosen) { it.tx = k === chosen ? 0 : (i - keys.indexOf(chosen)) * 9; it.tz = k === chosen ? 1.5 : -3; it.ts = k === chosen ? 1.15 : 0.7; }
    else { it.tx = (i - 1) * sp; it.tz = 0; it.ts = portrait ? 0.62 : 1; }
  });
  place(); keys.forEach((k) => { items[k].g.position.set(items[k].tx, 0, 0); });
  return {
    group, pickers: picks,
    layout(h, p) { half = h; portrait = p; place(); },
    focus(key) { chosen = items[key] ? key : null; place(); },
    update(t, dt) {
      const e = 1 - Math.exp(-dt * 3.2);
      for (const k of keys) { const it = items[k], g = it.g; g.position.x += (it.tx - g.position.x) * e; g.position.z += (it.tz - g.position.z) * e; g.scale.setScalar(g.scale.x + (it.ts - g.scale.x) * e); it.update(t, dt); }
    },
  };
}

function library() { // تمثال القارئة وسط رفوف الملازم
  const group = new THREE.Group(), k = new Kit(), rand = rng(9), mats = ['royal', 'midnight', 'violet', 'royal', 'midnight'];
  pedestal(k, 0, 0, 2.6, 0.5); plinth(k, 0, 0, 1.25, 1.0);
  [[-3.9, 0.9], [4.0, 0.7], [-5.0, -1.8], [5.1, -2]].forEach(([x, z], s) => { let y = 0; for (let i = 0; i < 7 - (s % 3); i++) { const h = 0.22 + rand() * 0.14, m = mats[(rand() * 5) | 0], p = [x + (rand() - 0.5) * 0.1, y, z], r = rand() * 0.4 - 0.2; if (i % 2) closedBook(k, p, 1.5 + rand() * 0.3, h, 1.1 + rand() * 0.2, m, r); else mulzama(k, p, 1.35 + rand() * 0.2, 1.1 + rand() * 0.2, h, m, r); y += h + 0.012; } });
  palm(k, [-6.8, 0, -3.4], 0.95, -0.1); palm(k, [6.9, 0, -3.4], 0.95, 0.1); group.add(k.build());
  const f = statue('readF', { size: 4.1 }); f.root.position.set(0, 1.0, 0); f.root.rotation.y = 0.22; group.add(f.root);
  const book = openBook(0.092, 'royal'); book.position.set(0, 1.19, 0.3); book.rotation.x = 0.5; f.body.add(book);
  const fly = Array.from({ length: 6 }, (_, i) => { const g = i % 2 ? cover(0.8, 1.05, COVERS.notes, 'royal', 0.14) : (() => { const q = new Kit(); closedBook(q, [0, -0.12, 0], 0.95, 0.24, 0.7, mats[i % 5]); return q.build(); })(); group.add(g); return g; });
  return { group, pickers: [speaker(f), ...fly.map((g) => spinner(g, 'page'))], update(t, dt) {
    f.update(dt);
    fly.forEach((g, i) => { const a = t * 0.1 + (i / 6) * Math.PI * 2, front = i % 2; g.position.set(Math.cos(a) * 3.7, 5.1 + Math.sin(a * 2 + i) * 0.35, Math.sin(a) * 1.9 - 0.4); g.rotation.set(front ? 0 : 0.5 + Math.sin(t * 0.4 + i) * 0.12, (front ? Math.sin(t * 0.35 + i) * 0.4 : -a) + spun(g, dt), front ? 0.05 : 0.25); });
  } };
}

function tests() { // قاعة الامتحان: الرحلة، والدفتر الامتحاني، وساعة رملية من البلور
  const group = new THREE.Group(), base = new Kit(); pedestal(base, 0, 0, 3.0, 0.4); rahla(base, [0, 0.4, 0.7], 1.16); easel(base, 0, 4.2, -2.3, 2.6); mulzama(base, [-0.95, 1.86, 0.92], 0.8, 0.62, 0.12, 'royal', 0.2); group.add(base.build());
  const paper = cover(1.0, 1.36, COVERS.exam, 'midnight', 0.05); paper.position.set(0.55, 1.9, 0.9); paper.rotation.set(-Math.PI / 2 + 0.18, 0, 0.12); group.add(paper);
  const pen = new Kit(); pen.add('midnight', geo.cyl(0.05, 0.045, 1.0, 20), [0, 0.1, 0]).add('trim', geo.cyl(0.052, 0.052, 0.05, 20), [0, 0.12, 0]).add('trim', geo.cyl(0.044, 0.02, 0.14, 20), [0, -0.46, 0]).add('chrome', geo.cone(0.02, 0.14, 12), [0, -0.59, 0], [Math.PI, 0, 0]); const pn = pen.build(); pn.position.set(1.0, 2.62, 1.05); pn.rotation.set(0.2, 0, -0.42); group.add(pn);
  const lines = [['الوقت أمانة', 'وزّعه على الأسئلة'], ['اقرأ السؤال مرتين', 'ثم أجب بثقة'], ['ابدأ بما تتقنه', 'وارجع إلى الأصعب'], ['راجع إجابتك', 'قبل تسليم الدفتر']].map(([a, b]) => (x, w, h) => { say(x, a, w / 2, h * 0.36, h * 0.19, '#f3effb'); x.fillStyle = '#8f7ad2'; x.fillRect(w * 0.42, h * 0.55, w * 0.16, h * 0.01); say(x, b, w / 2, h * 0.72, h * 0.1, '#c9bdec', undefined, true); });
  const bd = board(4.6, 2.5, lines[0]); bd.position.set(0, 4.5, -2.2); group.add(bd); let n = 0;
  const sheets = [-1, 1].map((o) => { const g = cover(1.5, 2.05, COVERS.exam, 'royal', 0.14); g.position.set(o * 3.7, 3.0, 0.2); g.rotation.y = -o * 0.45; group.add(g); return g; });
  const h = new Kit(), glass = [[0.02, 0], [0.1, 0.06], [0.52, 0.55], [0.55, 0.95]]; h.add('glass', geo.lathe([...glass.map(([r, y]) => [r, -y]).reverse(), ...glass]));
  h.add('lavender', geo.cone(0.4, 0.42, 32), [0, -0.72, 0]).add('lavender', geo.cyl(0.3, 0.02, 0.35, 32), [0, 0.35, 0]).add('trim', geo.cyl(0.72, 0.72, 0.1, 48), [0, 1, 0]).add('trim', geo.cyl(0.72, 0.72, 0.1, 48), [0, -1, 0]).add('midnight', geo.cyl(0.6, 0.6, 0.14, 48), [0, 1.08, 0]).add('midnight', geo.cyl(0.6, 0.6, 0.14, 48), [0, -1.08, 0]);
  for (let i = 0; i < 3; i++) h.add('trim', geo.cyl(0.035, 0.035, 2, 12), [Math.cos(i * 2.09) * 0.63, 0, Math.sin(i * 2.09) * 0.63]);
  const hour = h.build(); hour.position.set(-2.35, 1.35, 1.7); hour.scale.setScalar(0.82); group.add(hour);
  return { group, pickers: [{ object: bd, tap() { n = (n + 1) % lines.length; bd.userData.paint(lines[n]); return { sound: 'chalk' }; } }, ...sheets.map((g) => spinner(g, 'page')), spinner(hour), spinner(paper, 'page')], update(t, dt) { pn.position.y = 2.62 + Math.sin(t * 0.9) * 0.05; sheets.forEach((g, i) => { g.position.y = 3.0 + Math.sin(t * 0.6 + i * 2) * 0.07; g.rotation.y = (i ? -0.45 : 0.45) + spun(g, dt); }); spun(paper, dt); hour.rotation.y = t * 0.2 + spun(hour, dt); } };
}

function admissions() { // بوابة الجامعة المفتوحة، وتمثال الخريجة على درجها
  const group = new THREE.Group(), k = new Kit();
  for (let i = 0; i < 6; i++) k.add('stone', geo.box(9.4 - i * 0.55, 0.2, 5.4 - i * 0.55, 0.03), [0, 0.1 + i * 0.2, -0.5 - i * 0.06]);
  openGate(k, [0, 1.2, -0.7], 0.98);
  k.add('stoneDark', geo.box(7.6, 3.0, 1.4, 0.04), [0, 2.7, -3.1]).add('trim', geo.slab(7.7, 0.07, 1.5), [0, 4.2, -3.1]).add('royal', geo.sphere(1.25, 36), [0, 4.3, -3.2], [0, 0, 0], [1, 0.92, 1]).add('trim', geo.cone(0.07, 0.8, 14), [0, 5.75, -3.2]);
  for (let i = 0; i < 7; i++) k.add(i === 3 ? 'glowWhite' : 'glowViolet', geo.extrude(archPanel(0.72, 2, 1.2), 0.04, 0), [-3 + i, 1.45, -2.36]);
  palm(k, [-5.6, 0, -1.6], 1, -0.12); palm(k, [5.6, 0, -1.6], 1, 0.12);
  for (const x of [-3.6, 3.6]) { k.add('stoneDark', geo.cyl(0.5, 0.6, 0.3, 28), [x, 0.15, 2.4]).add('trim', geo.cyl(0.05, 0.07, 2.3, 12), [x, 1.4, 2.4]).add('glowWhite', geo.sphere(0.22, 18), [x, 2.65, 2.4]); }
  const sg = textPlane(3.4, 0.62, (x, w, h) => say(x, 'جامعات العراق', w / 2, h / 2, h * 0.66, '#f3effb')); sg.position.set(0, 3.7, -1.9); group.add(k.build(), sg);
  const f = statue('gradF', { size: 3.5 }); f.root.position.set(-1.75, 1.2, 1.5); f.root.rotation.y = 0.24; group.add(f.root);
  const cap = gradCap(0.56); cap.position.set(1.75, 2.7, 1.9); group.add(cap);
  return { group, pickers: [speaker(f), spinner(cap)], update(t, dt) { f.update(dt); cap.position.y = 2.7 + Math.sin(t * 0.9) * 0.14; cap.rotation.y = t * 0.35 + spun(cap, dt); } };
}

function results() {
  const group = new THREE.Group(), k = new Kit(); pedestal(k, 0, 0, 3.1, 0.45);
  const hs = [1.2, 1.9, 1.6, 2.7, 3.5]; group.add(k.build());
  const bars = hs.map((h, i) => { const b = new Kit(); b.add('glass', geo.box(0.72, h, 0.72, 0.06), [0, h / 2, 0]).add(i === 4 ? 'trim' : 'violet', geo.box(0.4, h * 0.86, 0.4, 0.04), [0, h * 0.45, 0]).add('trim', geo.box(0.8, 0.07, 0.8, 0.02), [0, h, 0]); const g = b.build(); g.position.set(-2 + i, 0.45, 0.2); group.add(g); return g; });
  const s = new Kit(); s.add('trim', geo.tube(hs.map((h, i) => V(-2 + i, h + 1.05, 0.2)), 0.045, 80, 10)); hs.forEach((h, i) => s.add('glowWhite', geo.sphere(0.1, 18), [-2 + i, h + 1.05, 0.2])); group.add(s.build());
  const boy = statue('gradM', { size: 3.6 }), girl = statue('gradF', { size: 3.5 }), bases = [boy, girl].map((c, i) => { const q = new Kit(); plinth(q, 0, 0, 0.95, 0.4); const b = q.build(); c.root.add(b); c.body.position.y = 0.4; c.root.rotation.y = i ? 0.35 : -0.35; group.add(c.root); return b; });
  const cert = cover(2.5, 1.7, COVERS.cert, 'violet', 0.08); cert.position.set(1.6, 6.3, -0.8); group.add(cert);
  const m = new Kit(); m.add('trim', geo.cyl(0.85, 0.85, 0.16, 64), [0, 0, 0], [Math.PI / 2, 0, 0]).add('royal', geo.cyl(0.66, 0.66, 0.2, 64), [0, 0, 0], [Math.PI / 2, 0, 0]); 
  for (const x of [-1, 1]) m.add('violet', geo.box(0.34, 1.2, 0.05, 0.02), [x * 0.36, -1.2, -0.06], [0, 0, x * 0.25]);
  const medal = m.build(); const mt = textPlane(1, 1, (x) => star8(x, 0.5, 0.5, 0.36, '#efeaf8')); mt.position.z = 0.112; medal.add(mt); medal.position.set(-2.1, 4.9, 0.4); group.add(medal);
  return { group, layout(h, p) { const x = p ? Math.min(3.3, h * 0.5) : 3.5; boy.root.position.set(x, 0, p ? 1.6 : 2.0); girl.root.position.set(-x, 0, p ? 1.6 : 2.0); }, pickers: [speaker(boy), speaker(girl), spinner(medal, 'win'), spinner(cert, 'page'), ...bars.map((b, i) => ({ object: b, tap() { b.userData.k = 1; return { sound: 'note', n: i }; } }))], update(t, dt) { boy.update(dt); girl.update(dt); cert.position.y = 6.3 + Math.sin(t * 0.6) * 0.1; cert.rotation.y = -0.12 + Math.sin(t * 0.4) * 0.14 + spun(cert, dt); medal.rotation.y = Math.sin(t * 0.7) * 0.7 + spun(medal, dt); medal.position.y = 4.9 + Math.sin(t) * 0.08; bars.forEach((b, i) => { b.scale.y = 1 + Math.sin(t * 0.8 + i * 0.7) * 0.015 + Math.sin(Math.min(1, spun(b, dt) / 12.6) * Math.PI) * 0.22; }); } };
}

function news() {
  const group = new THREE.Group(), base = new Kit(); pedestal(base, 0, 0, 2.7, 0.45); base.add('stoneDark', geo.cyl(0.14, 0.2, 2, 24), [0, 1.4, -0.4]); group.add(base.build());
  const pages = [0, 1, 2, 3].map((i) => {
    const k = new Kit(); glassFrame(k, 3.1, 2.1, [0, 0, 0], [0, 0, 0], i === 3 ? 'glassLilac' : 'glass', i === 3 ? 'trim' : 'lavender');
    k.add('violet', geo.box(1.15, 1.0, 0.05, 0.03), [0.75, 0.2, 0.09]).add('trim', geo.box(1.05, 0.12, 0.05, 0.02), [-0.7, 0.62, 0.09]);
    for (let j = 0; j < 4; j++) k.add('pearl', geo.box(1.05 - (j % 2) * 0.25, 0.055, 0.04, 0.02), [-0.7 + (j % 2) * 0.12, 0.3 - j * 0.2, 0.09]);
    k.add('pearl', geo.box(2.5, 0.05, 0.04, 0.02), [0.05, -0.62, 0.09]); const g = k.build(); group.add(g); return g;
  });
  const waves = [1, 2, 3].map((i) => { const k = new Kit(); k.add('trim', geo.torus(0.5 + i * 0.45, 0.03, 48, 8, Math.PI * 0.6), [0, 0, 0], [0, 0, Math.PI * 0.2]); const g = k.build(false); g.position.set(0, 4.6, -0.5); group.add(g); return g; });
  return { group, pickers: pages.map((g) => spinner(g, 'page')), update(t, dt) {
    pages.forEach((g, i) => { g.position.set((i - 1.5) * 0.55, 2.1 + i * 0.42 + Math.sin(t * 0.7 + i) * 0.05, -1.2 + i * 0.8); g.rotation.y = -0.32 + Math.sin(t * 0.3 + i * 0.4) * 0.06 + spun(g, dt); });
    waves.forEach((g, i) => g.scale.setScalar(1 + ((t * 0.35 + i * 0.33) % 1) * 0.12));
  } };
}

export const STATION_BUILDERS = { stages, library, tests, admissions, results, news };
export { molecule };
