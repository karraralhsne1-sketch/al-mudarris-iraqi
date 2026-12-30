import * as THREE from '../../vendor/three.bundle.min.js';
import { Kit, V, geo, rng, archPanel } from '../engine/kit.js';
import { atom, closedBook, glassFrame, gradCap, molecule, openBook, pedestal, smallArch, letter } from './props.js';

// كل محطة: { group, update(t,dt), layout?(halfWidth, portrait), focus?(key) } والأصل عند مركزها على الأرض.

function stages() {
  const group = new THREE.Group(), items = {};
  const make = (key, h, fill) => {
    const g = new THREE.Group(), k = new Kit(); pedestal(k, 0, 0, 1.35, h); smallArch(k, 0, 0, -1.7, 3.9, 6.6 + h * 0.6); g.add(k.build());
    const top = new THREE.Group(); top.position.y = h; g.add(top); const update = fill(top); group.add(g); items[key] = { g, top, update, h };
  };
  make('primary', 0.7, (top) => {
    const b = openBook(0.62); b.position.y = 0.35; b.rotation.set(0.35, 0, 0); top.add(b);
    const k = new Kit(); letter(k, '١', 'gold', [-0.85, 1.9, 0], 1.0); letter(k, '٢', 'violet', [0, 2.35, 0], 1.1); letter(k, '٣', 'royal', [0.85, 1.9, 0], 1.0);
    const f = k.build(); top.add(f); return (t) => { f.position.y = Math.sin(t) * 0.09; f.rotation.y = Math.sin(t * 0.5) * 0.25; };
  });
  make('middle', 1.3, (top) => { const a = atom(1.25); a.position.y = 1.75; top.add(a); return (t) => { a.userData.update(t); a.rotation.y = t * 0.2; }; });
  make('secondary', 1.9, (top) => {
    const k = new Kit(); ['royal', 'pearl', 'midnight'].forEach((m, i) => closedBook(k, [0, i * 0.3, 0], 1.7 - i * 0.12, 0.29, 1.25, m, 0.3 - i * 0.28)); top.add(k.build());
    const c = gradCap(0.72); c.position.y = 1.5; c.rotation.x = 0.22; top.add(c); return (t) => { c.position.y = 1.55 + Math.sin(t * 0.9) * 0.1; c.rotation.y = Math.sin(t * 0.4) * 0.5; };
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
    group,
    layout(h, p) { half = h; portrait = p; place(); },
    focus(key) { chosen = items[key] ? key : null; place(); },
    update(t, dt) {
      const e = 1 - Math.exp(-dt * 3.2);
      for (const k of keys) { const it = items[k], g = it.g; g.position.x += (it.tx - g.position.x) * e; g.position.z += (it.tz - g.position.z) * e; g.scale.setScalar(g.scale.x + (it.ts - g.scale.x) * e); it.update(t); }
    },
  };
}

function library() {
  const group = new THREE.Group(), k = new Kit();
  pedestal(k, 0, 0, 2.3, 0.8);
  k.add('stoneDark', geo.cyl(0.35, 0.7, 1.0, 40), [0, 1.3, 0]);
  const rand = rng(9), mats = ['royal', 'violet', 'pearl', 'midnight', 'lavender'];
  [[-3.6, 1.2], [3.7, 0.6], [-4.6, -1.8], [4.7, -2]].forEach(([x, z], s) => { let y = 0; for (let i = 0; i < 6 - (s % 3); i++) { const h = 0.26 + rand() * 0.16; closedBook(k, [x + (rand() - 0.5) * 0.12, y, z], 1.5 + rand() * 0.4, h, 1.1 + rand() * 0.25, mats[(rand() * 5) | 0], rand() * 0.7 - 0.35); y += h + 0.005; } });
  group.add(k.build());
  const book = openBook(1.35); book.position.set(0, 2.35, 0.1); book.rotation.x = 0.42; group.add(book);
  const fly = Array.from({ length: 6 }, (_, i) => { const f = new Kit(); closedBook(f, [0, -0.12, 0], 0.95, 0.24, 0.7, mats[i % 5]); const g = f.build(); group.add(g); return g; });
  return { group, update(t) {
    book.position.y = 2.4 + Math.sin(t * 0.7) * 0.07;
    fly.forEach((g, i) => { const a = t * 0.16 + (i / 6) * Math.PI * 2; g.position.set(Math.cos(a) * 3.3, 4.6 + Math.sin(a * 2 + i) * 0.45, Math.sin(a) * 1.8); g.rotation.set(0.5 + Math.sin(t * 0.6 + i) * 0.2, -a, 0.35); });
  } };
}

function tests() {
  const group = new THREE.Group(), base = new Kit(); pedestal(base, 0, 0, 2.6, 0.5); group.add(base.build());
  const sheets = [-1, 0, 1].map((o) => {
    const k = new Kit(); glassFrame(k, 2.5, 3.5, [0, 0, 0], [0, 0, 0], 'glass', o ? 'lavender' : 'gold');
    for (let i = 0; i < 5; i++) {
      const y = 1.15 - i * 0.56, on = (i + o + 3) % 3 !== 0;
      k.add('chrome', geo.torus(0.13, 0.022, 28, 8), [0.85, y, 0.09]).add('pearl', geo.box(1.35 - (i % 2) * 0.3, 0.075, 0.05, 0.02), [-0.1 + (i % 2) * 0.15, y, 0.09]);
      if (on) k.add('glowGold', geo.sphere(0.075, 16), [0.85, y, 0.1]);
    }
    const g = k.build(); g.position.set(o * 2.35, 3 - Math.abs(o) * 0.25, -Math.abs(o) * 0.9); g.rotation.y = -o * 0.42; group.add(g); return g;
  });
  const c = new Kit(); const s = new THREE.Shape(); [[-0.75, 0.05], [-0.5, 0.3], [-0.15, -0.05], [0.65, 0.78], [0.9, 0.53], [-0.15, -0.55]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  c.add('gold', geo.extrude(s, 0.22, 0.05)); const check = c.build(); check.position.set(1.5, 1.75, 1.5); check.scale.setScalar(1.05); group.add(check);
  const h = new Kit();
  const glass = [[0.02, 0], [0.1, 0.06], [0.52, 0.55], [0.55, 0.95]]; h.add('glass', geo.lathe([...glass.map(([r, y]) => [r, -y]).reverse(), ...glass]));
  h.add('gold', geo.cone(0.4, 0.42, 32), [0, -0.72, 0]).add('gold', geo.cyl(0.3, 0.02, 0.35, 32), [0, 0.35, 0]).add('royal', geo.cyl(0.72, 0.72, 0.12, 40), [0, 1, 0]).add('royal', geo.cyl(0.72, 0.72, 0.12, 40), [0, -1, 0]);
  for (let i = 0; i < 3; i++) h.add('gold', geo.cyl(0.035, 0.035, 2, 12), [Math.cos(i * 2.09) * 0.63, 0, Math.sin(i * 2.09) * 0.63]);
  const hour = h.build(); hour.position.set(-1.9, 1.62, 1.4); group.add(hour);
  return { group, update(t) { sheets.forEach((g, i) => { g.position.y = 3 - Math.abs(i - 1) * 0.25 + Math.sin(t * 0.8 + i) * 0.06; }); check.rotation.y = Math.sin(t * 0.6) * 0.4; hour.rotation.y = t * 0.3; } };
}

function admissions() {
  const group = new THREE.Group(), k = new Kit();
  for (let i = 0; i < 7; i++) k.add('stone', geo.box(8.6 - i * 0.42, 0.2, 5 - i * 0.42, 0.03), [0, 0.1 + i * 0.2, -0.6 - i * 0.06]);
  const y = 1.4;
  for (let i = 0; i < 6; i++) { const x = -2.45 + i * 0.98; k.add('pearl', geo.cyl(0.17, 0.21, 2.7, 24), [x, y + 1.45, 0.35]).add('gold', geo.cyl(0.27, 0.2, 0.2, 24), [x, y + 2.88, 0.35]).add('stone', geo.box(0.56, 0.14, 0.56), [x, y + 0.07, 0.35]); }
  k.add('stone', geo.box(5.7, 0.36, 2.9, 0.04), [0, y + 3.16, -0.75]).add('gold', geo.slab(5.75, 0.05, 2.95), [0, y + 3.0, -0.75]);
  const ped = new THREE.Shape(); ped.moveTo(-3, 0); ped.lineTo(3, 0); ped.lineTo(0, 1.25); ped.closePath();
  k.add('stone', geo.extrude(ped, 2.7, 0.05), [0, y + 3.34, -0.75]).add('stoneDark', geo.box(5.2, 2.9, 1.6, 0.03), [0, y + 1.5, -1.2]);
  k.add('glowGold', geo.extrude(archPanel(1.15, 2.2, 1.2), 0.05, 0), [0, y, -0.36]); [-1.75, 1.75].forEach((x) => k.add('glowViolet', geo.extrude(archPanel(0.7, 1.5, 0.9), 0.05, 0), [x, y + 0.45, -0.36]));
  k.add('royal', geo.sphere(0.95, 40), [0, y + 4.25, -1.4], [0, 0, 0], [1, 0.95, 1]).add('gold', geo.cone(0.07, 0.7, 16), [0, y + 5.4, -1.4]);
  // درج حلزوني على الجانبين
  for (const side of [-1, 1]) for (let i = 0; i < 22; i++) { const a = i * 0.17, r = 2.3; k.add('stone', geo.slab(1.05, 0.09, 0.42), [side * (6 - Math.cos(a) * r), 0.1 + i * 0.17, -1.6 + Math.sin(a) * r], [0, side * -a, 0]); if (i % 3 === 0) k.add('gold', geo.cyl(0.018, 0.018, 0.8, 8), [side * (6 - Math.cos(a) * (r + 0.45)), 0.5 + i * 0.17, -1.6 + Math.sin(a) * (r + 0.45)]); }
  for (const side of [-1, 1]) k.add('gold', geo.tube(Array.from({ length: 22 }, (_, i) => { const a = i * 0.17, r = 2.75; return V(side * (6 - Math.cos(a) * r), 0.92 + i * 0.17, -1.6 + Math.sin(a) * r); }), 0.03, 80, 8));
  group.add(k.build());
  const cap = gradCap(0.75); cap.position.set(0, 1.9, 2.4); group.add(cap);
  return { group, update(t) { cap.position.y = 2.5 + Math.sin(t * 0.9) * 0.12; cap.rotation.y = t * 0.35; } };
}

function results() {
  const group = new THREE.Group(), k = new Kit(); pedestal(k, 0, 0, 3.1, 0.45);
  const hs = [1.2, 1.9, 1.6, 2.7, 3.5]; group.add(k.build());
  const bars = hs.map((h, i) => { const b = new Kit(); b.add('glass', geo.box(0.72, h, 0.72, 0.06), [0, h / 2, 0]).add(i === 4 ? 'gold' : 'violet', geo.box(0.4, h * 0.86, 0.4, 0.04), [0, h * 0.45, 0]).add('gold', geo.box(0.8, 0.07, 0.8, 0.02), [0, h, 0]); const g = b.build(); g.position.set(-2 + i, 0.45, 0.2); group.add(g); return g; });
  const s = new Kit(); s.add('gold', geo.tube(hs.map((h, i) => V(-2 + i, h + 1.05, 0.2)), 0.045, 80, 10)); hs.forEach((h, i) => s.add('glowWhite', geo.sphere(0.1, 18), [-2 + i, h + 1.05, 0.2])); group.add(s.build());
  const m = new Kit(); m.add('gold', geo.cyl(0.85, 0.85, 0.16, 64), [0, 0, 0], [Math.PI / 2, 0, 0]).add('royal', geo.cyl(0.66, 0.66, 0.2, 64), [0, 0, 0], [Math.PI / 2, 0, 0]); letter(m, '١', 'gold', [0, 0, 0.12], 0.9, [0, 0, 0], 0.08);
  for (const x of [-1, 1]) m.add('violet', geo.box(0.34, 1.2, 0.05, 0.02), [x * 0.36, -1.2, -0.06], [0, 0, x * 0.25]);
  const medal = m.build(); medal.position.set(-2.1, 4.9, 0.4); group.add(medal);
  return { group, update(t) { medal.rotation.y = Math.sin(t * 0.7) * 0.7; medal.position.y = 4.9 + Math.sin(t) * 0.08; bars.forEach((b, i) => { b.scale.y = 1 + Math.sin(t * 0.8 + i * 0.7) * 0.015; }); } };
}

function news() {
  const group = new THREE.Group(), base = new Kit(); pedestal(base, 0, 0, 2.7, 0.45); base.add('stoneDark', geo.cyl(0.14, 0.2, 2, 24), [0, 1.4, -0.4]); group.add(base.build());
  const pages = [0, 1, 2, 3].map((i) => {
    const k = new Kit(); glassFrame(k, 3.1, 2.1, [0, 0, 0], [0, 0, 0], i === 3 ? 'glassGold' : 'glass', i === 3 ? 'gold' : 'lavender');
    k.add('violet', geo.box(1.15, 1.0, 0.05, 0.03), [0.75, 0.2, 0.09]).add('gold', geo.box(1.05, 0.12, 0.05, 0.02), [-0.7, 0.62, 0.09]);
    for (let j = 0; j < 4; j++) k.add('pearl', geo.box(1.05 - (j % 2) * 0.25, 0.055, 0.04, 0.02), [-0.7 + (j % 2) * 0.12, 0.3 - j * 0.2, 0.09]);
    k.add('pearl', geo.box(2.5, 0.05, 0.04, 0.02), [0.05, -0.62, 0.09]); const g = k.build(); group.add(g); return g;
  });
  const waves = [1, 2, 3].map((i) => { const k = new Kit(); k.add('gold', geo.torus(0.5 + i * 0.45, 0.03, 48, 8, Math.PI * 0.6), [0, 0, 0], [0, 0, Math.PI * 0.2]); const g = k.build(false); g.position.set(0, 4.6, -0.5); group.add(g); return g; });
  return { group, update(t) {
    pages.forEach((g, i) => { g.position.set((i - 1.5) * 0.55, 2.1 + i * 0.42 + Math.sin(t * 0.7 + i) * 0.05, -1.2 + i * 0.8); g.rotation.y = -0.32 + Math.sin(t * 0.3 + i * 0.4) * 0.06; });
    waves.forEach((g, i) => g.scale.setScalar(1 + ((t * 0.35 + i * 0.33) % 1) * 0.12));
  } };
}

export const STATION_BUILDERS = { stages, library, tests, admissions, results, news };
export { molecule };
