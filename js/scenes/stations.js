import * as THREE from '../../vendor/three.bundle.min.js';
import { Kit, V, geo, rng, archPanel } from '../engine/kit.js';
import { atom, closedBook, glassFrame, gradCap, molecule, openBook, pedestal, smallArch } from './props.js';
import { CHEERS, createCharacter } from './characters.js';
import { COVERS, board, cover, easel, mulzama, openGate, palm, rahla, say, textPlane } from './iraq.js';

// قطعة تدور دورة كاملة عند لمسها، وشخصية تقفز وتتكلم.
const spinner = (o, sound = 'hop') => ({ object: o, tap() { o.userData.k = 1; return { sound }; } });
const spun = (o, dt) => { if (!o.userData.k) return 0; o.userData.k = Math.max(0, o.userData.k - dt * 0.75); return o.userData.k ** 2 * Math.PI * 4; };
let turn = 0; const talker = (c) => ({ object: c.root, tap() { c.react(); return { say: CHEERS[turn++ % CHEERS.length], at: c.root, sound: 'hop' }; } });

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
    const k = new Kit(); mulzama(k, [0, 0, 0.1], 1.25, 1.5, 0.22, 'violet', 0.3); mulzama(k, [0, 0.24, 0.1], 1.15, 1.4, 0.18, 'electric', -0.2); top.add(k.build());
    const a = atom(1.15); a.position.y = 2; top.add(a); picks.push(spinner(a, 'gather')); return (t, dt) => { a.userData.update(t); a.rotation.y = t * 0.2 + spun(a, dt); };
  });
  make('secondary', 1.9, (top) => { // رزمة ملازم السادس وقبعة التخرج
    const k = new Kit(); ['royal', 'electric', 'violet', 'royal', 'electric'].forEach((m, i) => mulzama(k, [0, i * 0.24, 0], 1.7 - i * 0.05, 1.35, 0.21, m, 0.3 - i * 0.17)); top.add(k.build());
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

function library() { // «شدّة» تقرأ وسط ملازم الصفوف
  const group = new THREE.Group(), k = new Kit(), rand = rng(9), mats = ['royal', 'violet', 'electric', 'lavender', 'violet'];
  pedestal(k, 0, 0, 2.5, 0.6);
  [[-3.7, 1.0], [3.8, 0.7], [-4.7, -1.8], [4.8, -2]].forEach(([x, z], s) => { let y = 0; for (let i = 0; i < 7 - (s % 3); i++) { const h = 0.22 + rand() * 0.14, m = mats[(rand() * 5) | 0], p = [x + (rand() - 0.5) * 0.12, y, z], r = rand() * 0.7 - 0.35; if (i % 2) closedBook(k, p, 1.5 + rand() * 0.3, h, 1.1 + rand() * 0.2, m, r); else mulzama(k, p, 1.35 + rand() * 0.2, 1.1 + rand() * 0.2, h, m, r); y += h + 0.012; } });
  palm(k, [-6.6, 0, -3.4], 0.95, -0.1); palm(k, [6.7, 0, -3.4], 0.95, 0.1); group.add(k.build());
  const girl = createCharacter('girl', { bag: false }); girl.root.position.set(0, 0.6, 0.35); girl.root.scale.setScalar(1.25); girl.pose = 'read'; group.add(girl.root);
  const book = openBook(0.52); girl.body.add(book); book.position.set(0, 0.32, 0.72); book.rotation.x = 0.7;
  const fly = Array.from({ length: 6 }, (_, i) => { const g = i % 2 ? cover(0.8, 1.05, COVERS.notes, 'violet', 0.14) : (() => { const f = new Kit(); closedBook(f, [0, -0.12, 0], 0.95, 0.24, 0.7, mats[i % 5]); return f.build(); })(); group.add(g); return g; });
  return { group, pickers: [talker(girl), ...fly.map((g) => spinner(g, 'page'))], update(t, dt) {
    girl.update(t, dt);
    fly.forEach((g, i) => { const a = t * 0.16 + (i / 6) * Math.PI * 2, front = i % 2; g.position.set(Math.cos(a) * 3.5, 4.7 + Math.sin(a * 2 + i) * 0.5, Math.sin(a) * 1.8 - 0.4); g.rotation.set(front ? 0 : 0.5 + Math.sin(t * 0.6 + i) * 0.2, (front ? Math.sin(t * 0.5 + i) * 0.5 : -a) + spun(g, dt), front ? 0.08 : 0.35); });
  } };
}

function tests() { // «حيل» على الرحلة أمام دفتر الامتحان
  const group = new THREE.Group(), base = new Kit(); pedestal(base, 0, 0, 3.0, 0.4); rahla(base, [0, 0.4, 0.9], 1.12); base.add('white', geo.slab(0.8, 0.02, 0.62), [0.1, 1.81, 1.05], [0.16, 0, 0]); easel(base, 0, 4, -2.3, 2.6); group.add(base.build());
  const boy = createCharacter('boy', { bag: false }); boy.root.position.set(0, 0.52, 0.02); boy.root.scale.setScalar(1.22); boy.pose = 'sit'; group.add(boy.root); const pen = new Kit(); pen.add('electric', geo.cyl(0.03, 0.03, 0.5, 8), [0, 0, 0]).add('white', geo.cone(0.03, 0.09, 8), [0, -0.29, 0], [Math.PI, 0, 0]); const pn = pen.build(); pn.position.set(0.3, 1.98, 1.02); pn.rotation.z = -0.5; group.add(pn);
  const boards = [(x, w, h) => { say(x, 'الوقت من ذهب', w / 2, h * 0.3, h * 0.18); say(x, 'اقرأ السؤال مرتين', w / 2, h * 0.64, h * 0.13, '#d9b8ff'); }, (x, w, h) => { say(x, 'ابدأ بالأسهل', w / 2, h * 0.3, h * 0.2); say(x, 'ثم ارجع للأصعب', w / 2, h * 0.64, h * 0.13, '#d9b8ff'); }, (x, w, h) => { say(x, 'راجع جوابك', w / 2, h * 0.3, h * 0.2); say(x, 'قبل تسليم الدفتر', w / 2, h * 0.64, h * 0.13, '#d9b8ff'); }];
  const bd = board(4.4, 2.5, boards[0]); bd.position.set(0, 4.3, -2.2); group.add(bd); let n = 0;
  const sheets = [-1, 1].map((o) => { const g = cover(1.5, 2.05, COVERS.exam, 'violet', 0.14); g.position.set(o * 3.4, 2.8, 0.2); g.rotation.y = -o * 0.45; group.add(g); return g; });
  const h = new Kit(), glass = [[0.02, 0], [0.1, 0.06], [0.52, 0.55], [0.55, 0.95]]; h.add('glass', geo.lathe([...glass.map(([r, y]) => [r, -y]).reverse(), ...glass]));
  h.add('electric', geo.cone(0.4, 0.42, 32), [0, -0.72, 0]).add('electric', geo.cyl(0.3, 0.02, 0.35, 32), [0, 0.35, 0]).add('white', geo.cyl(0.72, 0.72, 0.12, 40), [0, 1, 0]).add('white', geo.cyl(0.72, 0.72, 0.12, 40), [0, -1, 0]);
  for (let i = 0; i < 3; i++) h.add('trim', geo.cyl(0.035, 0.035, 2, 12), [Math.cos(i * 2.09) * 0.63, 0, Math.sin(i * 2.09) * 0.63]);
  const hour = h.build(); hour.position.set(2.35, 1.15, 2.1); hour.scale.setScalar(0.7); group.add(hour);
  return { group, pickers: [talker(boy), { object: bd, tap() { n = (n + 1) % 3; bd.userData.paint(boards[n]); return { sound: 'chalk' }; } }, ...sheets.map((g) => spinner(g, 'page')), spinner(hour)], update(t, dt) { boy.update(t, dt); pn.position.x = 0.32 + Math.sin(t * 2.4) * 0.1; sheets.forEach((g, i) => { g.position.y = 2.8 + Math.sin(t * 0.8 + i * 2) * 0.1; g.rotation.y = (i ? -0.45 : 0.45) + spun(g, dt); }); hour.rotation.y = t * 0.3 + spun(hour, dt); } };
}

function admissions() { // بوابة الجامعة المفتوحة، و«شدّة» بقبعة التخرج على الدرج
  const group = new THREE.Group(), k = new Kit();
  for (let i = 0; i < 6; i++) k.add('stone', geo.box(9.4 - i * 0.55, 0.2, 5.4 - i * 0.55, 0.03), [0, 0.1 + i * 0.2, -0.5 - i * 0.06]);
  openGate(k, [0, 1.2, -0.7], 0.98);
  k.add('stoneDark', geo.box(7.6, 3.0, 1.4, 0.04), [0, 2.7, -3.1]).add('trim', geo.slab(7.7, 0.07, 1.5), [0, 4.2, -3.1]).add('royal', geo.sphere(1.25, 36), [0, 4.3, -3.2], [0, 0, 0], [1, 0.92, 1]).add('trim', geo.cone(0.07, 0.8, 14), [0, 5.75, -3.2]);
  for (let i = 0; i < 7; i++) k.add(i === 3 ? 'glowWhite' : 'glowViolet', geo.extrude(archPanel(0.72, 2, 1.2), 0.04, 0), [-3 + i, 1.45, -2.36]);
  palm(k, [-5.6, 0, -1.6], 1, -0.12); palm(k, [5.6, 0, -1.6], 1, 0.12);
  for (const x of [-3.6, 3.6]) { k.add('stone', geo.cyl(0.5, 0.6, 0.3, 28), [x, 0.15, 2.4]).add('white', geo.cyl(0.06, 0.08, 2.3, 12), [x, 1.4, 2.4]).add('glowWhite', geo.sphere(0.22, 18), [x, 2.65, 2.4]); }
  const sg = textPlane(3.4, 0.62, (x, w, h) => say(x, 'أهلاً بطلبة الجامعة', w / 2, h / 2, h * 0.62)); sg.position.set(0, 3.7, -1.9); group.add(k.build(), sg);
  const girl = createCharacter('girl', { cap: true, bag: false }); girl.root.position.set(-1.0, 1.2, 1.35); girl.root.scale.setScalar(1.12); girl.pose = 'wave'; group.add(girl.root);
  const cap = gradCap(0.6); cap.position.set(1.7, 2.6, 1.9); group.add(cap);
  return { group, pickers: [talker(girl), spinner(cap)], update(t, dt) { girl.update(t, dt); cap.position.y = 2.7 + Math.sin(t * 0.9) * 0.14; cap.rotation.y = t * 0.35 + spun(cap, dt); } };
}

function results() {
  const group = new THREE.Group(), k = new Kit(); pedestal(k, 0, 0, 3.1, 0.45);
  const hs = [1.2, 1.9, 1.6, 2.7, 3.5]; group.add(k.build());
  const bars = hs.map((h, i) => { const b = new Kit(); b.add('glass', geo.box(0.72, h, 0.72, 0.06), [0, h / 2, 0]).add(i === 4 ? 'trim' : 'violet', geo.box(0.4, h * 0.86, 0.4, 0.04), [0, h * 0.45, 0]).add('trim', geo.box(0.8, 0.07, 0.8, 0.02), [0, h, 0]); const g = b.build(); g.position.set(-2 + i, 0.45, 0.2); group.add(g); return g; });
  const s = new Kit(); s.add('trim', geo.tube(hs.map((h, i) => V(-2 + i, h + 1.05, 0.2)), 0.045, 80, 10)); hs.forEach((h, i) => s.add('glowWhite', geo.sphere(0.1, 18), [-2 + i, h + 1.05, 0.2])); group.add(s.build());
  const boy = createCharacter('boy', { bag: false }), girl = createCharacter('girl', { bag: false }); boy.root.position.set(4.15, 0, 1.3); girl.root.position.set(-4.15, 0, 1.3); boy.root.rotation.y = -0.4; girl.root.rotation.y = 0.4; for (const c of [boy, girl]) { c.pose = 'cheer'; c.root.scale.setScalar(1.1); group.add(c.root); }
  const cert = cover(2.5, 1.7, COVERS.cert, 'violet', 0.08); cert.position.set(1.6, 6.3, -0.8); group.add(cert);
  const m = new Kit(); m.add('trim', geo.cyl(0.85, 0.85, 0.16, 64), [0, 0, 0], [Math.PI / 2, 0, 0]).add('royal', geo.cyl(0.66, 0.66, 0.2, 64), [0, 0, 0], [Math.PI / 2, 0, 0]); 
  for (const x of [-1, 1]) m.add('violet', geo.box(0.34, 1.2, 0.05, 0.02), [x * 0.36, -1.2, -0.06], [0, 0, x * 0.25]);
  const medal = m.build(); const mt = textPlane(1, 1, (x) => say(x, '100', 0.5, 0.52, 0.44)); mt.position.z = 0.112; medal.add(mt); medal.position.set(-2.1, 4.9, 0.4); group.add(medal);
  return { group, layout(h, p) { const x = p ? Math.min(3.3, h * 0.47) : 3.25; boy.root.position.x = x; girl.root.position.x = -x; boy.root.position.z = girl.root.position.z = p ? 2.7 : 2.2; }, pickers: [talker(boy), talker(girl), spinner(medal, 'win'), spinner(cert, 'page'), ...bars.map((b, i) => ({ object: b, tap() { b.userData.k = 1; return { sound: 'note', n: i }; } }))], update(t, dt) { boy.update(t, dt); girl.update(t, dt); cert.position.y = 6.3 + Math.sin(t * 0.6) * 0.1; cert.rotation.y = -0.12 + Math.sin(t * 0.4) * 0.14 + spun(cert, dt); medal.rotation.y = Math.sin(t * 0.7) * 0.7 + spun(medal, dt); medal.position.y = 4.9 + Math.sin(t) * 0.08; bars.forEach((b, i) => { b.scale.y = 1 + Math.sin(t * 0.8 + i * 0.7) * 0.015 + Math.sin(Math.min(1, spun(b, dt) / 12.6) * Math.PI) * 0.22; }); } };
}

function news() {
  const group = new THREE.Group(), base = new Kit(); pedestal(base, 0, 0, 2.7, 0.45); base.add('stoneDark', geo.cyl(0.14, 0.2, 2, 24), [0, 1.4, -0.4]); group.add(base.build());
  const boy = createCharacter('boy', { bag: false }); boy.root.position.set(-3.4, 0, 2.1); boy.root.rotation.y = 0.3; boy.root.scale.setScalar(1.15); boy.pose = 'talk'; group.add(boy.root); const mic = new Kit(); mic.add('violet', geo.cyl(0.05, 0.035, 0.36, 12), [0, -0.05, 0]).add('white', geo.sphere(0.1, 16), [0, 0.18, 0]); const mc = mic.build(); group.add(mc); const G = V();
  const pages = [0, 1, 2, 3].map((i) => {
    const k = new Kit(); glassFrame(k, 3.1, 2.1, [0, 0, 0], [0, 0, 0], i === 3 ? 'glassLilac' : 'glass', i === 3 ? 'trim' : 'lavender');
    k.add('violet', geo.box(1.15, 1.0, 0.05, 0.03), [0.75, 0.2, 0.09]).add('trim', geo.box(1.05, 0.12, 0.05, 0.02), [-0.7, 0.62, 0.09]);
    for (let j = 0; j < 4; j++) k.add('pearl', geo.box(1.05 - (j % 2) * 0.25, 0.055, 0.04, 0.02), [-0.7 + (j % 2) * 0.12, 0.3 - j * 0.2, 0.09]);
    k.add('pearl', geo.box(2.5, 0.05, 0.04, 0.02), [0.05, -0.62, 0.09]); const g = k.build(); group.add(g); return g;
  });
  const waves = [1, 2, 3].map((i) => { const k = new Kit(); k.add('trim', geo.torus(0.5 + i * 0.45, 0.03, 48, 8, Math.PI * 0.6), [0, 0, 0], [0, 0, Math.PI * 0.2]); const g = k.build(false); g.position.set(0, 4.6, -0.5); group.add(g); return g; });
  return { group, layout(h, p) { boy.root.position.x = p ? -Math.min(2.9, h * 0.54) : -3.4; }, pickers: [talker(boy), ...pages.map((g) => spinner(g, 'page'))], update(t, dt) {
    boy.update(t, dt); group.updateMatrixWorld(); mc.position.copy(boy.grip(group, G)).add({ x: -0.05, y: 0.24, z: 0.12 });
    pages.forEach((g, i) => { g.position.set((i - 1.5) * 0.55, 2.1 + i * 0.42 + Math.sin(t * 0.7 + i) * 0.05, -1.2 + i * 0.8); g.rotation.y = -0.32 + Math.sin(t * 0.3 + i * 0.4) * 0.06 + spun(g, dt); });
    waves.forEach((g, i) => g.scale.setScalar(1 + ((t * 0.35 + i * 0.33) % 1) * 0.12));
  } };
}

export const STATION_BUILDERS = { stages, library, tests, admissions, results, news };
export { molecule };
