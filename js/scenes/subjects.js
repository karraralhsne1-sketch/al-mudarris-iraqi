import * as THREE from '../../vendor/three.bundle.min.js';
import { M } from '../engine/materials.js';
import { Kit, V, geo, rng, archShape } from '../engine/kit.js';
import { textPlane } from './iraq.js';
import { atom, closedBook, letter, molecule, openBook, pedestal, smallArch } from './props.js';

// عالم مستقل لكل مادة: مجسم رئيسي + محيط خاص + لوحة إضاءة. الأصل على أرض القاعة المستديرة.
// تُبنى عند الدخول وتُحرَّر عند الخروج.
const around = (n, r, from, to, fn) => { for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / Math.max(1, n - 1); fn(Math.sin(a) * r, -Math.cos(a) * r, -a, i); } };
const ARC = 1.75; // نصف زاوية المحيط المرئي خلف المجسم

function physics(g) {
  const base = new Kit(); pedestal(base, 0, 0, 2.2, 0.6); g.add(base.build());
  const a = atom(2.1, 4); a.position.y = 4; g.add(a);
  // مهد نيوتن
  const fr = new Kit(); for (const z of [-0.5, 0.5]) { fr.rod('chrome', [-1.3, 0, z], [-1.3, 2, z], 0.04).rod('chrome', [1.3, 0, z], [1.3, 2, z], 0.04).rod('chrome', [-1.3, 2, z], [1.3, 2, z], 0.04); } fr.add('midnight', geo.box(3, 0.14, 1.5, 0.04), [0, 0.02, 0]);
  const cradle = fr.build(); cradle.position.set(-4.3, 0.1, 1.6); cradle.rotation.y = 0.45; g.add(cradle);
  const balls = [-2, -1, 0, 1, 2].map((i) => { const k = new Kit(); k.add('chrome', geo.sphere(0.24, 28), [0, -1.45, 0]).rod('trim', [0, 0, -0.5], [0, -1.3, 0], 0.01, 6).rod('trim', [0, 0, 0.5], [0, -1.3, 0], 0.01, 6); const b = k.build(); b.position.set(i * 0.48, 2, 0); cradle.add(b); return b; });
  // حقل موجي من الأعمدة
  const NX = 46, NZ = 9, w = new THREE.InstancedMesh(geo.slab(0.24, 1, 0.24), M.sky, NX * NZ), d = new THREE.Object3D(); w.frustumCulled = false; g.add(w);
  const rings = [5.5, 7, 8.5].map((r, i) => { const k = new Kit(); k.add(i % 2 ? 'trim' : 'glowViolet', geo.torus(r, 0.03, 140, 8)); const o = k.build(false); o.position.set(0, 4, -6 - i); g.add(o); return o; });
  return (t) => {
    a.userData.update(t); a.rotation.y = t * 0.15;
    const s = Math.sin(t * 3.2) * 0.75; balls[0].rotation.z = Math.min(0, s); balls[4].rotation.z = Math.max(0, s);
    for (let i = 0; i < NX * NZ; i++) { const x = (i % NX) - NX / 2, z = (i / NX) | 0; const h = 0.5 + (Math.sin(x * 0.42 - t * 2) * 0.5 + 0.5) * (0.6 + z * 0.17) + 0.25 * Math.sin(x * 0.2 + z * 0.6 + t); d.position.set(x * 0.36, h / 2, -4 - z * 0.42); d.scale.set(1, Math.max(0.05, h), 1); d.updateMatrix(); w.setMatrixAt(i, d.matrix); }
    w.instanceMatrix.needsUpdate = true; rings.forEach((r, i) => { r.rotation.y = Math.sin(t * 0.3 + i) * 0.35; });
  };
}

function chemistry(g) {
  const base = new Kit(); pedestal(base, 0, 0, 2.2, 0.6);
  // رفوف القوارير المحيطة
  const mats = ['glassBlue', 'glassLilac', 'glassGreen', 'glass'], liquid = ['sky', 'trim', 'leaf', 'coral', 'violet'], r = rng(21);
  around(9, 9.5, -ARC, ARC, (x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (u, y, v = 0) => [x + u * c + v * s, y, z - u * s + v * c];
    base.add('stoneDark', geo.box(3, 0.12, 0.9, 0.02), P(0, 1.2), [0, ry, 0]).add('stoneDark', geo.box(3, 0.12, 0.9, 0.02), P(0, 3.2), [0, ry, 0]).add('stoneDark', geo.box(3, 0.12, 0.9, 0.02), P(0, 5.2), [0, ry, 0]);
    for (const u of [-1.5, 1.5]) base.add('trim', geo.cyl(0.05, 0.05, 6, 12), P(u, 3));
    for (const y of [1.26, 3.26, 5.26]) for (let i = 0; i < 4; i++) { const h = 0.6 + r() * 0.6, q = 0.2 + r() * 0.1, u = -1.05 + i * 0.7; base.add(mats[(r() * 4) | 0], geo.cyl(q, q, h, 20), P(u, y + h / 2)).add(liquid[(r() * 5) | 0], geo.cyl(q * 0.86, q * 0.86, h * 0.55, 20), P(u, y + h * 0.29)).add('trim', geo.cyl(q * 0.5, q * 0.5, 0.14, 16), P(u, y + h + 0.05)); }
  });
  g.add(base.build());
  const mk = new Kit(); molecule(mk, [0, 0, 0], 1.12); const mol = mk.build(); mol.position.y = 4; g.add(mol);
  const f = new Kit(); // دورق وأنابيب
  f.add('glassBlue', geo.lathe([[0.01, 0], [0.95, 0], [1.0, 0.1], [0.26, 1.5], [0.26, 2.15], [0.34, 2.2]])).add('violet', geo.lathe([[0.01, 0.05], [0.9, 0.05], [0.93, 0.12], [0.58, 0.85], [0.01, 0.85]]));
  const flask = f.build(); flask.position.set(-3.9, 0.05, 1.8); g.add(flask);
  const rack = new Kit(); rack.add('midnight', geo.box(3, 0.12, 0.9, 0.03), [0, 0.06, 0]).add('midnight', geo.box(3, 0.1, 0.9, 0.03), [0, 1.3, 0]); for (const x of [-1.42, 1.42]) rack.add('trim', geo.cyl(0.05, 0.05, 1.3, 12), [x, 0.68, 0]);
  liquid.slice(0, 4).forEach((m, i) => { const x = -0.98 + i * 0.65; rack.add('glass', geo.cyl(0.21, 0.21, 1.6, 24, true), [x, 1.05, 0]).add('glass', geo.sphere(0.21, 20), [x, 0.27, 0]).add(m, geo.cyl(0.17, 0.17, 0.5 + i * 0.14, 20), [x, 0.5 + i * 0.07, 0]); });
  const rk = rack.build(); rk.position.set(4, 0.02, 1.8); rk.rotation.y = -0.4; g.add(rk);
  const bubbles = new THREE.InstancedMesh(geo.sphere(0.07, 12), M.glowViolet, 18), d = new THREE.Object3D(); bubbles.frustumCulled = false; flask.add(bubbles);
  return (t) => { mol.rotation.set(Math.sin(t * 0.3) * 0.25, t * 0.35, 0); for (let i = 0; i < 18; i++) { const u = (t * 0.3 + i / 18) % 1; d.position.set(Math.sin(i * 9 + t) * 0.18, 0.8 + u * 2.6, Math.cos(i * 5) * 0.16); d.scale.setScalar((1 - u) * (0.5 + (i % 3) * 0.35)); d.updateMatrix(); bubbles.setMatrixAt(i, d.matrix); } bubbles.instanceMatrix.needsUpdate = true; };
}

function helix(kit, H, R, turns, y0 = 0, seg = 26) {
  const A = [], B = [], n = 140;
  for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * Math.PI * 2; A.push(V(Math.cos(a) * R, y0 + u * H, Math.sin(a) * R)); B.push(V(-Math.cos(a) * R, y0 + u * H, -Math.sin(a) * R)); }
  kit.add('chrome', geo.tube(A, 0.1 * R, 220, 10)).add('trim', geo.tube(B, 0.1 * R, 220, 10));
  for (let i = 1; i < seg; i++) { const k = Math.round((i / seg) * n), a = A[k], b = B[k], m = a.clone().lerp(b, 0.5); kit.rod(i % 2 ? 'violet' : 'leaf', a.toArray(), m.toArray(), 0.055 * R, 10).rod(i % 2 ? 'coral' : 'sky', m.toArray(), b.toArray(), 0.055 * R, 10); }
}
function biology(g) {
  const base = new Kit(); pedestal(base, -1.7, 0, 1.6, 0.5); g.add(base.build());
  const h = new Kit(); helix(h, 6.6, 1.05, 2.2); const dna = h.build(); dna.position.set(-1.7, 0.7, 0); g.add(dna);
  // خلية بعضياتها
  const c = new Kit(); c.add('glassGreen', geo.sphere(1.85, 48), [0, 0, 0], [0, 0, 0], [1.15, 0.95, 1]).add('violet', geo.sphere(0.62, 32), [-0.25, 0.1, 0.2]).add('glass', geo.sphere(0.82, 32), [-0.25, 0.1, 0.2]).add('trim', geo.sphere(0.22, 20), [-0.1, 0.25, 0.7]);
  const r = rng(8); for (let i = 0; i < 7; i++) { const a = i * 0.9; const p = [Math.cos(a) * 1.3, Math.sin(a) * 1.05, (r() - 0.5) * 1.2]; c.add(i % 2 ? 'coral' : 'leaf', geo.sphere(0.2, 20), p, [r() * 3, r() * 3, 0], [1.7, 0.85, 0.85]); }
  for (let i = 0; i < 4; i++) c.add('lavender', geo.torus(0.5 + i * 0.13, 0.045, 40, 8, Math.PI * 0.7), [0.75, -0.35, 0.1], [0.3, 0.4, -0.6]);
  const cell = c.build(); cell.position.set(2.5, 3.1, 0.8); g.add(cell);
  // محيط نباتي: سيقان وأوراق منحنية
  const s = new Kit(), leaf = () => { const q = new THREE.Shape(); q.moveTo(0, 0); q.quadraticCurveTo(0.7, 0.9, 0, 2.4); q.quadraticCurveTo(-0.7, 0.9, 0, 0); return geo.extrude(q, 0.03, 0.02); };
  around(13, 9, -ARC, ARC, (x, z, ry, i) => { const H = 4 + (i % 3) * 1.6; s.add('leaf', geo.tube([V(x, 0, z), V(x + 0.3, H * 0.5, z), V(x - 0.2, H, z)], 0.07, 30, 8)); for (let j = 0; j < 5; j++) s.add(j % 2 ? 'leaf' : 'glassGreen', leaf(), [x, 0.8 + j * H * 0.19, z], [0.5, ry + j * 1.3, j % 2 ? 0.8 : -0.8], 0.75); });
  g.add(s.build());
  return (t) => { dna.rotation.y = t * 0.35; cell.rotation.set(Math.sin(t * 0.4) * 0.12, t * 0.18, 0); const k = 1 + Math.sin(t * 1.3) * 0.015; cell.scale.set(k, 2 - k, k); };
}

function math(g) {
  const base = new Kit(); base.add('stoneDark', geo.box(7.4, 0.25, 5.4, 0.05), [0, 0.13, 0]);
  const ax = (a, b) => { base.rod('trim', a, b, 0.04); const d = V(...b).sub(V(...a)).normalize(); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); base.add('trim', geo.cone(0.13, 0.36, 20), b, [e.x, e.y, e.z]); };
  ax([-3.5, 0.35, -2.4], [3.8, 0.35, -2.4]); ax([-3.5, 0.35, -2.4], [-3.5, 6, -2.4]); ax([-3.5, 0.35, -2.4], [-3.5, 0.35, 2.9]);
  for (let i = 1; i < 7; i++) base.add('chrome', geo.slab(0.03, 0.22, 0.03), [-3.5 + i, 0.35, -2.4]).add('chrome', geo.slab(0.22, 0.03, 0.03), [-3.5, 0.35 + i * 0.8, -2.4]);
  // شبكات إحداثيات محيطة
  around(9, 9.5, -ARC, ARC, (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); base.add('glass', geo.box(2.7, 6.6, 0.06, 0.02), [x, 3.6, z], [0, ry, 0]); for (let i = 0; i < 6; i++) { base.add('lavender', geo.slab(2.7, 0.022, 0.03), [x, 0.7 + i * 1.15, z], [0, ry, 0]); const u = -1.35 + i * 0.54; base.add('lavender', geo.slab(0.022, 6.6, 0.03), [x + u * c, 3.6, z - u * s], [0, ry, 0]); } });
  g.add(base.build());
  // سطح z = f(x,y)
  const S = 44, pg = new THREE.PlaneGeometry(6.4, 4.6, S, S); pg.rotateX(-Math.PI / 2); const mat = new THREE.MeshPhysicalMaterial({ color: 0xa05cf0, roughness: 0.25, metalness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }); const surf = new THREE.Mesh(pg, mat); surf.position.set(0, 2.2, 0.1); surf.castShadow = true; g.add(surf);
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({ color: 0xeedcff, transparent: true, opacity: 0.55 })); const lines = [], L = 15;
  for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) { lines.push([i / (L - 1), j / S, i / (L - 1), (j + 1) / S], [j / S, i / (L - 1), (j + 1) / S, i / (L - 1)]); }
  const lp = new Float32Array(lines.length * 6); wire.geometry.dispose(); wire.geometry = new THREE.BufferGeometry(); wire.geometry.setAttribute('position', new THREE.BufferAttribute(lp, 3)); wire.position.copy(surf.position); wire.frustumCulled = false; g.add(wire);
  const F = (x, z, t) => 1.0 * Math.sin(x * 1.1 + t * 0.7) * Math.cos(z * 1.2) + 0.12 * x * x * 0.5 - 0.3;
  const solids = [['octa', 'trim'], ['ico', 'violet'], ['torus', 'chrome']].map(([k, m], i) => { const q = new Kit(); q.add(m, k === 'octa' ? geo.octa(0.6) : k === 'ico' ? geo.ico(0.58) : geo.torus(0.45, 0.17, 48, 18)); const o = q.build(); o.position.set(-2 + i * 2.2, 5.5 - (i % 2) * 0.6, -0.6); g.add(o); return o; });
  let last = -1;
  return (t) => {
    solids.forEach((o, i) => { o.rotation.set(t * 0.4 + i, t * 0.5, 0); });
    if (t - last < 0.033) return; last = t;
    const p = pg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, F(p.getX(i), p.getZ(i), t)); p.needsUpdate = true; pg.computeVertexNormals();
    lines.forEach(([a, b, c, d], i) => { const x = (a - 0.5) * 6.4, z = (b - 0.5) * 4.6, x2 = (c - 0.5) * 6.4, z2 = (d - 0.5) * 4.6; lp.set([x, F(x, z, t) + 0.02, z, x2, F(x2, z2, t) + 0.02, z2], i * 6); }); wire.geometry.attributes.position.needsUpdate = true;
  };
}

const scroll = (kit, x, y, z, w, h, ry, lines = 6) => {
  const c = Math.cos(ry), s = Math.sin(ry), P = (u, v, d = 0) => [x + u * c + d * s, y + v, z - u * s + d * c];
  kit.add('paper', geo.box(w, h, 0.04, 0.01), P(0, 0), [0, ry, 0]); for (const v of [h / 2, -h / 2]) kit.add('clay', geo.cyl(0.11, 0.11, w * 1.12, 18), P(0, v), [0, ry, Math.PI / 2]).add('trim', geo.sphere(0.13, 16), P(w * 0.58, v)).add('trim', geo.sphere(0.13, 16), P(-w * 0.58, v));
  for (let i = 0; i < lines; i++) kit.add(i ? 'midnight' : 'trim', geo.slab(w * (i % 3 === 2 ? 0.5 : 0.76), i ? 0.035 : 0.07, 0.02), P(w * (i % 3 === 2 ? 0.13 : 0), h * 0.36 - i * h * 0.13, 0.03), [0, ry, 0]);
};
function arabic(g) {
  const k = new Kit(); pedestal(k, 0, 0, 2.3, 0.6); k.add('clay', geo.box(2.2, 0.16, 1.7, 0.04), [0, 1.65, 0.1], [0.42, 0, 0]).add('clay', geo.cyl(0.14, 0.3, 1.1, 24), [0, 1.1, 0]);
  around(9, 8.8, -ARC, ARC, (x, z, ry, i) => scroll(k, x, 3.6 + (i % 2) * 0.5, z, 2.1, 4.6, ry, 7));
  k.add('midnight', geo.lathe([[0.01, 0], [0.5, 0], [0.62, 0.35], [0.4, 0.75], [0.22, 0.82], [0.3, 0.95]]), [3.4, 0, 1.8]).add('trim', geo.torus(0.29, 0.035, 32, 8), [3.4, 0.95, 1.8], [Math.PI / 2, 0, 0]);
  k.rod('clay', [3.4, 0.6, 1.8], [4.1, 3.1, 1.3], 0.07); scroll(k, -3.6, 0.95, 1.8, 1.5, 1.8, 0.5, 5); g.add(k.build());
  const b = openBook(1); b.position.set(0, 1.85, 0.15); b.rotation.x = 0.42; g.add(b);
  const L = [['ض', 'trim', 2.1], ['ع', 'royal', 1.8], ['ن', 'violet', 1.8], ['ب', 'chrome', 1.6]].map(([c, m, s], i) => { const q = new Kit(); letter(q, c, m, [0, 0, 0], s, [0, 0, 0], 0.16); const o = q.build(); o.userData = { a: i * 1.57 }; g.add(o); return o; });
  return (t) => { b.position.y = 1.9 + Math.sin(t * 0.8) * 0.04; L.forEach((o, i) => { const a = o.userData.a + Math.sin(t * 0.25) * 0.3; o.position.set([0, -2.5, 2.4, 0.2][i], [4.8, 4, 4.1, 6.4][i] + Math.sin(t * 0.8 + i) * 0.12, [0.3, 0, 0, -1.6][i]); o.rotation.y = Math.sin(a + t * 0.35) * 0.35; }); };
}
// قاعة قراءة: ألواح رخام منقوشة بمهارات اللغة، وكتب مجلدة، وحرف A منحوت كقطعة متحف.
function english(g) {
  const k = new Kit(); pedestal(k, 0, 0, 2.5, 0.5); let y = 0.5; [['royal', 3.5], ['pearl', 3.2], ['midnight', 2.9]].forEach(([m, w], i) => { closedBook(k, [0, y, 0], w, 0.42, 2.3, m, 0.1 - i * 0.1); y += 0.43; });
  const words = ['Speaking', 'Reading', 'Grammar', 'Literature', 'Vocabulary', 'Writing', 'Listening'], spines = ['royal', 'midnight', 'violet', 'pearl', 'royal'];
  around(7, 9, -ARC, ARC, (x, z, ry, i) => {
    const s = Math.sin(ry), c = Math.cos(ry), at = (u, v, w) => [x + u * c + w * s, v, z - u * s + w * c]; k.add('stoneDark', geo.box(3.1, 0.5, 1.5, 0.05), at(0, 0.25, 0), [0, ry, 0]).add('trim', geo.box(2.72, 5.9, 0.3, 0.03), at(0, 3.45, -0.06), [0, ry, 0]).add('stone', geo.box(2.6, 5.78, 0.42, 0.04), at(0, 3.45, 0), [0, ry, 0]).add('trim', geo.box(1.5, 0.025, 0.02, 0.005), at(0, 3.75, 0.23), [0, ry, 0]);
    for (let j = 0; j < 5; j++) k.add(spines[(i + j) % 5], geo.box(0.34, 1.05 + ((i * 3 + j) % 3) * 0.12, 0.8, 0.03), at(-0.8 + j * 0.4, 1.05 + ((i * 3 + j) % 3) * 0.06, 0.62), [0, ry, 0]).add('trim', geo.box(0.345, 0.03, 0.81, 0.005), at(-0.8 + j * 0.4, 1.32, 0.62), [0, ry, 0]);
    const p = textPlane(2.4, 1.5, (q, W, H) => { q.direction = 'ltr'; q.fillStyle = '#f3ecff'; q.font = '600 0.44px Georgia, "Times New Roman", serif'; q.fillText(words[i], W / 2, H * 0.36, W * 0.94); q.fillStyle = '#c3aef0'; q.font = '400 0.2px Georgia, "Times New Roman", serif'; q.fillText('English Language', W / 2, H * 0.76, W * 0.9); }, { px: 170 }); p.position.set(...at(0, 4.05, 0.235)); p.rotation.y = ry; g.add(p);
  });
  k.add('midnight', geo.cyl(0.055, 0.07, 2.7, 20), [3.5, 1.36, 1.3], [0, 0, -0.3]).add('trim', geo.cyl(0.074, 0.074, 0.12, 20), [3.5, 1.36, 1.3], [0, 0, -0.3]).add('trim', geo.cone(0.06, 0.34, 16), [3.07, -0.05, 1.3], [0, 0, Math.PI - 0.3]); g.add(k.build());
  const q = new Kit(); letter(q, 'A', 'pearl', [0, 0, 0], 3, [0, 0, 0], 0.42); letter(q, 'A', 'trim', [0, 0, -0.06], 3.06, [0, 0, 0], 0.3); const o = q.build(); g.add(o);
  return (t) => { o.position.set(0, 3.65 + Math.sin(t * 0.6) * 0.08, 0.1); o.rotation.y = Math.sin(t * 0.3) * 0.45; };
}

function star8(R, r) { const s = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + Math.PI / 8, q = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; }
const starRing = (R, k = 0.765, t = 0.1) => { const s = star8(R, R * k); const h = new THREE.Path(star8(R - t, (R - t) * k).getPoints().reverse()); s.holes.push(h); return s; };
function islamic(g) {
  const k = new Kit(); pedestal(k, 0, 0, 2.4, 0.5);
  around(7, 9.2, -ARC, ARC, (x, z, ry) => { k.add('stone', geo.extrude(archShape(3.7, 7.2, 0.42, 3.6), 0.7, 0.05), [x, 0, z], [0, ry, 0]).add('trim', geo.extrude(archShape(2.8, 6.6, 0.07, 3.5), 0.82, 0.01), [x, 0, z], [0, ry, 0]).add('stoneDark', geo.box(2.7, 5.4, 0.1, 0.02), [x + Math.sin(ry) * -0.4, 2.7, z - Math.cos(ry) * 0.4], [0, ry, 0]); for (const y of [1.3, 3, 4.7]) k.add('trim', geo.extrude(starRing(0.62, 0.765, 0.06), 0.06, 0.008), [x - Math.sin(ry) * 0.3, y, z - Math.cos(ry) * 0.3], [0, ry, 0]); });
  g.add(k.build());
  const q = new Kit(); [2.35, 1.75, 1.15].forEach((R, i) => q.add(['trim', 'royal', 'chrome'][i], geo.extrude(starRing(R, 0.765, 0.14), 0.2, 0.025), [0, 0, i * 0.12], [0, 0, i * 0.39])); q.add('violet', geo.extrude(star8(0.5, 0.38), 0.24, 0.04), [0, 0, 0.3]).add('glassLilac', geo.extrude(star8(2.2, 1.68), 0.04, 0), [0, 0, -0.1]);
  const star = q.build(); star.position.y = 4; g.add(star);
  const lamps = [-3.6, 3.6].map((x) => { const l = new Kit(); l.add('trim', geo.cyl(0.015, 0.015, 6, 6), [0, 4.2, 0]).add('trim', geo.cone(0.42, 0.55, 8), [0, 1.1, 0]).add('glassLilac', geo.cyl(0.42, 0.34, 0.9, 8), [0, 0.4, 0]).add('glowWhite', geo.sphere(0.17, 16), [0, 0.4, 0]).add('trim', geo.cyl(0.34, 0.12, 0.22, 8), [0, -0.15, 0]); const o = l.build(); o.position.set(x, 3.2, 1); g.add(o); return o; });
  return (t) => { star.rotation.y = Math.sin(t * 0.3) * 0.35; star.children.forEach((m, i) => { m.rotation.z = Math.sin(t * 0.12 + i) * 0.06; }); lamps.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.8 + i) * 0.03; }); };
}

function ziggurat(k, p, s, mat = 'clay') {
  const lv = [[6.4, 1.5, 4.6], [4.7, 1.05, 3.4], [3.1, 0.85, 2.3]]; let y = p[1];
  lv.forEach(([w, h, d], i) => { k.add(mat, geo.cyl(0.5 * 1.414 * 0.92, 0.5 * 1.414, 1, 4), [p[0], y + (h * s) / 2, p[2]], [0, Math.PI / 4, 0], [w * s, h * s, d * s]); for (let b = 0; b < 8 - i * 2; b++) { const u = (b / (7 - i * 2) - 0.5) * w * 0.86; k.add(mat, geo.slab(0.18 * s, h * s * 0.98, 0.16 * s), [p[0] + u * s, y + (h * s) / 2, p[2] + (d * s) / 2 - 0.02]); } y += h * s; });
  for (let i = 0; i < 16; i++) k.add(mat, geo.slab(0.95 * s, 0.17 * s * (i + 1) * 0.94, 0.17 * s), [p[0], p[1] + (0.17 * s * (i + 1) * 0.94) / 2, p[2] + (2.3 + 2.55 - i * 0.17) * s]);
  k.add('royal', geo.box(1.3 * s, 0.75 * s, 1 * s, 0.03), [p[0], y + 0.37 * s, p[2]]).add('trim', geo.box(1.45 * s, 0.09 * s, 1.15 * s, 0.02), [p[0], y + 0.78 * s, p[2]]);
}
function tablet(k, p, w, h, ry, seed) { const r = rng(seed), c = Math.cos(ry), s = Math.sin(ry); k.add('clay', geo.box(w, h, 0.34, 0.14), p, [0, ry, 0]); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) if (r() > 0.22) { const u = (x / 8 - 0.5) * w * 0.78, v = (0.5 - y / 7) * h * 0.78; k.add('stoneDark', geo.cone(0.045, 0.17, 3), [p[0] + u * c + 0.175 * s, p[1] + v, p[2] - u * s + 0.175 * c], [0, ry, r() > 0.5 ? Math.PI : Math.PI / 2 + r()]); } }
function history(g) {
  const k = new Kit(); ziggurat(k, [0, 0.05, -0.8], 1);
  around(9, 9.4, -ARC, ARC, (x, z, ry, i) => { const H = 5 + (i % 2) * 1.3; k.add(i % 2 ? 'royal' : 'clay', geo.box(2.7, H, 0.9, 0.04), [x, H / 2, z], [0, ry, 0]); for (let j = -2; j <= 2; j++) k.add(i % 2 ? 'royal' : 'clay', geo.box(0.36, 0.42, 0.9, 0.02), [x + j * 0.56 * Math.cos(ry), H + 0.2, z - j * 0.56 * Math.sin(ry)], [0, ry, 0]); for (const y of [0.35, 0.72]) k.add('trim', geo.slab(2.72, y > 0.5 ? 0.08 : 0.14, 0.93), [x, H * y, z], [0, ry, 0]); });
  // خط الزمن
  k.add('trim', geo.tube([V(-5, 0.3, 4), V(-2, 0.45, 4.6), V(2, 0.45, 4.6), V(5, 0.3, 4)], 0.035, 80, 8)); for (let i = 0; i < 7; i++) { const u = i / 6 * 2 - 1; k.add(i % 2 ? 'violet' : 'chrome', geo.sphere(0.13, 20), [u * 4.6, 0.33 + 0.12 * (1 - u * u), 4.05 + 0.55 * (1 - u * u)]); }
  g.add(k.build());
  const T = [[-3.9, 2.7, 2, 0.45, 3], [3.9, 2.7, 2, -0.45, 14]].map(([x, y, z, ry, s]) => { const q = new Kit(); tablet(q, [0, 0, 0], 1.6, 2.2, 0, s); const o = q.build(); o.position.set(x, y, z); o.rotation.y = ry; o.userData = { y, ry }; g.add(o); return o; });
  return (t) => T.forEach((o, i) => { o.position.y = o.userData.y + Math.sin(t * 0.7 + i * 2) * 0.12; o.rotation.y = o.userData.ry + Math.sin(t * 0.4 + i) * 0.14; });
}

function terrain(g, s = 1, y = 0.5) {
  const h = (x, z) => { const v = 1.9 * Math.exp(-((x + 1.6) ** 2 + (z + 1.5) ** 2) / 1.6) + 1.35 * Math.exp(-((x - 0.4) ** 2 + (z + 1.9) ** 2) / 1.1) + 0.8 * Math.exp(-((x - 2.4) ** 2 + (z + 1) ** 2) / 1.6) + 0.16 * Math.sin(x * 2.2) * Math.cos(z * 2.6) + 0.3; const r1 = Math.abs(x + 0.9 + 0.5 * Math.sin(z * 1.1) - z * 0.35), r2 = Math.abs(x - 1.1 + 0.4 * Math.sin(z * 1.4) + z * 0.32); return v * (1 - 0.95 * Math.exp(-(r1 * r1) / 0.03) * (z > -1.6)) * (1 - 0.95 * Math.exp(-(r2 * r2) / 0.03) * (z > -1.6)); };
  const S = 130, geoT = new THREE.PlaneGeometry(7, 5, S, 94); geoT.rotateX(-Math.PI / 2); const p = geoT.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), stops = [[0, 0x3c7bd9], [0.1, 0x4fa27e], [0.55, 0x9bbd7c], [1, 0xc9a673], [1.6, 0xf4eefc]].map(([a, b]) => [a, new THREE.Color(b)]);
  for (let i = 0; i < p.count; i++) { const v = h(p.getX(i), p.getZ(i)), q = Math.round(v / 0.13) * 0.13; p.setY(i, q); let j = 0; while (j < stops.length - 2 && q > stops[j + 1][0]) j++; c.copy(stops[j][1]).lerp(stops[j + 1][1], Math.min(1, Math.max(0, (q - stops[j][0]) / (stops[j + 1][0] - stops[j][0])))); if (Math.round(v / 0.13) % 4 === 0) c.multiplyScalar(0.72); c.toArray(col, i * 3); }
  geoT.setAttribute('color', new THREE.BufferAttribute(col, 3)); geoT.computeVertexNormals(); const m = new THREE.Mesh(geoT, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 })); m.castShadow = m.receiveShadow = true; m.position.y = y + 0.05; m.scale.setScalar(s);
  const k = new Kit(); k.add('stoneDark', geo.box(7.3 * s, y, 5.3 * s, 0.05), [0, y / 2, 0]).add('trim', geo.box(7.34 * s, 0.05, 5.34 * s, 0.01), [0, y, 0]); const grp = new THREE.Group(); grp.add(k.build(), m); g.add(grp); return grp;
}
function compass() { const k = new Kit(); k.add('trim', geo.torus(1.25, 0.08, 90, 14)).add('glass', geo.cyl(1.2, 1.2, 0.05, 64), [0, 0, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.add('chrome', geo.slab(0.03, i % 6 ? 0.1 : 0.24, 0.05), [Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0.05], [0, 0, -a]); } const g = k.build(); const n = new Kit(); n.add('coral', geo.cone(0.14, 0.95, 4), [0, 0.47, 0.1]).add('chrome', geo.cone(0.14, 0.95, 4), [0, -0.47, 0.1], [0, 0, Math.PI]).add('trim', geo.sphere(0.1), [0, 0, 0.12]); const needle = n.build(); g.add(needle); g.userData.needle = needle; return g; }
const strata = (k, mats) => around(15, 9, -ARC, ARC, (x, z, ry, i) => { let y = 0; const n = 3 + ((i * 5) % 4); for (let j = 0; j < n; j++) { const w = 2.6 - j * 0.3; k.add(mats[j % mats.length], geo.cyl(w * 0.62, w * 0.72, 0.8, 7), [x, y + 0.4, z], [0, i + j * 0.4, 0]); y += 0.8; } });
function geography(g) {
  const T = terrain(g, 1, 0.8), k = new Kit(); strata(k, ['clay', 'stoneDark', 'leaf', 'pearl']); g.add(k.build());
  const c = compass(); c.position.set(0, 5.3, -0.6); g.add(c);
  const l = new Kit(); [[-2, 3.6, 0.4], [1.8, 3.4, -0.6], [2.9, 3.9, 0.8]].forEach(([x, y, z]) => { for (let i = 0; i < 4; i++) l.add('pearl', geo.sphere(0.3 - Math.abs(i - 1.5) * 0.06, 16), [x + i * 0.32, y + (i % 2) * 0.1, z]); }); const clouds = l.build(); g.add(clouds);
  return (t) => { T.rotation.y = Math.sin(t * 0.15) * 0.12; c.userData.needle.rotation.z = Math.sin(t * 0.9) * 0.35 + Math.sin(t * 2.3) * 0.08; c.rotation.y = Math.sin(t * 0.4) * 0.3; clouds.position.x = Math.sin(t * 0.12) * 1.2; };
}
function social(g) {
  const T = terrain(g, 0.82, 0.6); T.position.set(0, 0, 1.3); const k = new Kit(); ziggurat(k, [0, 0.05, -4.2], 0.95); strata(k, ['clay', 'stoneDark', 'clay']); g.add(k.build());
  const c = compass(); c.scale.setScalar(0.75); c.position.set(-3.5, 4.4, 0); g.add(c); const q = new Kit(); tablet(q, [0, 0, 0], 1.5, 2, 0, 6); const o = q.build(); o.position.set(3.6, 4.1, 0); g.add(o);
  return (t) => { c.userData.needle.rotation.z = Math.sin(t) * 0.4; c.rotation.y = 0.3; o.rotation.y = -0.35 + Math.sin(t * 0.5) * 0.15; o.position.y = 4.1 + Math.sin(t * 0.8) * 0.1; };
}

function economics(g) {
  const k = new Kit(); pedestal(k, 0, 0, 3.4, 0.4); const cv = (f) => Array.from({ length: 24 }, (_, i) => { const u = i / 23; return V(-2.6 + u * 5.2, f(u), 0.8); });
  k.rod('chrome', [-2.8, 0.5, 0.8], [-2.8, 5.4, 0.8], 0.04).rod('chrome', [-2.8, 0.5, 0.8], [3, 0.5, 0.8], 0.04).add('coral', geo.tube(cv((u) => 4.9 - 3.7 * Math.pow(u, 0.7)), 0.07, 90, 12)).add('sky', geo.tube(cv((u) => 1 + 3.8 * Math.pow(u, 1.5)), 0.07, 90, 12)).add('glowWhite', geo.sphere(0.17, 24), [0.17, 2.54, 0.8]);
  around(13, 8.8, -ARC, ARC, (x, z, ry, i) => { const H = 1.5 + i * 0.42; k.add('glass', geo.box(1.25, H, 1.25, 0.06), [x, H / 2, z], [0, ry, 0]).add(i % 3 ? 'violet' : 'trim', geo.box(0.75, H * 0.9, 0.75, 0.05), [x, H * 0.46, z], [0, ry, 0]); });
  [[-4.2, 7], [-3.3, 4], [4.1, 9], [3.2, 5]].forEach(([x, n], j) => { for (let i = 0; i < n; i++) k.add(i % 4 === 3 ? 'chrome' : 'trim', geo.cyl(0.42, 0.42, 0.13, 36), [x + Math.sin(i * 3 + j) * 0.035, 0.07 + i * 0.14, 2 + (j % 2) * 0.7]); }); g.add(k.build());
  const c = new Kit(); c.add('trim', geo.cyl(0.75, 0.75, 0.14, 56), [0, 0, 0], [Math.PI / 2, 0, 0]).add('royal', geo.torus(0.58, 0.035, 48, 8), [0, 0, 0.08]).add('royal', geo.extrude(star8(0.36, 0.26), 0.06, 0.01), [0, 0, 0.09]); const coin = c.build(); coin.position.set(0, 5.6, 0); g.add(coin);
  return (t) => { coin.rotation.y = t * 0.9; coin.position.y = 5.7 + Math.sin(t) * 0.1; };
}

function computer(g) {
  const k = new Kit(), r = rng(12); k.add('midnight', geo.box(8, 0.2, 5.6, 0.05), [0, 0.12, 0]).add('stoneDark', geo.box(2.6, 0.3, 2.6, 0.05), [0, 0.38, 0]).add('chrome', geo.box(1.9, 0.18, 1.9, 0.05), [0, 0.6, 0]);
  const traces = []; for (let i = 0; i < 26; i++) { const s = i % 4, o = -1.05 + r() * 2.1, L = 1.2 + r() * 1.2, e = o + (r() - 0.5) * 1.6; const P = s < 2 ? [V((s ? 1 : -1) * 1.3, 0.24, o), V((s ? 1 : -1) * (1.3 + L * 0.5), 0.24, o), V((s ? 1 : -1) * (1.3 + L * 0.75), 0.24, e), V((s ? 1 : -1) * 3.8, 0.24, e)] : [V(o, 0.24, (s - 2.5) * 2.6), V(o, 0.24, (s - 2.5) * (2.6 + L)), V(e, 0.24, (s - 2.5) * 5.3)]; const c = new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.02); traces.push(c); k.add(i % 3 ? 'trim' : 'lavender', new THREE.TubeGeometry(c, 40, 0.022, 6)); }
  for (let i = 0; i < 12; i++) { const x = (r() > 0.5 ? 1 : -1) * (2 + r() * 1.6), z = (r() - 0.5) * 4.6; k.add(i % 2 ? 'stoneDark' : 'violet', geo.box(0.5, 0.26 + r() * 0.4, 0.4, 0.03), [x, 0.36, z]); }
  around(13, 9, -ARC, ARC, (x, z, ry, i) => { const H = 4 + ((i * 3) % 4) * 1.1, c = Math.cos(ry), s = Math.sin(ry); k.add('midnight', geo.box(1.7, H, 1.1, 0.06), [x, H / 2, z], [0, ry, 0]); for (let j = 0; j < H * 2 - 1; j++) k.add(j % 3 === 0 ? 'glowWhite' : j % 3 === 1 ? 'glowViolet' : 'lavender', geo.slab(0.5 + r() * 0.85, 0.05, 0.03), [x + 0.57 * s, 0.6 + j * 0.48, z + 0.57 * c], [0, ry, 0]); });
  g.add(k.build());
  const n = new THREE.InstancedMesh(geo.sphere(0.07, 12), M.glowWhite, traces.length * 2), d = new THREE.Object3D(); n.frustumCulled = false; g.add(n);
  const cube = new THREE.InstancedMesh(geo.box(0.5, 0.5, 0.5, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.6 }), 27); const c = new THREE.Color(); for (let i = 0; i < 27; i++) cube.setColorAt(i, c.set([0x6f2bb0, 0xe6d4ff, 0xd3b2f2][(i * 7) % 3])); cube.castShadow = true; cube.frustumCulled = false; cube.position.y = 3.6; g.add(cube);
  return (t) => { traces.forEach((q, i) => { for (let j = 0; j < 2; j++) { d.position.copy(q.getPoint((t * 0.35 + i * 0.13 + j * 0.5) % 1)); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); n.setMatrixAt(i * 2 + j, d.matrix); } }); n.instanceMatrix.needsUpdate = true; const e = 0.58 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.3; for (let i = 0; i < 27; i++) { d.position.set((i % 3 - 1) * e, (((i / 3) | 0) % 3 - 1) * e, (((i / 9) | 0) - 1) * e); d.updateMatrix(); cube.setMatrixAt(i, d.matrix); } cube.instanceMatrix.needsUpdate = true; cube.rotation.set(0.5, t * 0.35, 0.3); };
}

function science(g) {
  const k = new Kit(); pedestal(k, 0, 0, 1.7, 0.5); k.add('clay', geo.lathe([[0.01, 0], [0.7, 0], [0.95, 1.1], [1.05, 1.1], [1.05, 1.3], [0.01, 1.25]]), [0, 0.5, 0]);
  const leaf = (s) => { const q = new THREE.Shape(); q.moveTo(0, 0); q.quadraticCurveTo(0.75, 0.8, 0, 2); q.quadraticCurveTo(-0.75, 0.8, 0, 0); const e = geo.extrude(q, 0.04, 0.03); e.scale(s, s, s); return e; };
  around(11, 9, -ARC, ARC, (x, z, ry, i) => { k.add('stone', geo.cyl(0.9, 1, 1 + (i % 3) * 0.7, 40), [x, 0.5 + (i % 3) * 0.35, z]); const y = 1 + (i % 3) * 0.7; if (i % 3 === 0) { for (let j = 0; j < 6; j++) k.add('leaf', leaf(0.95), [x, y, z], [0.5, j * 1.05, 0]); } else if (i % 3 === 1) k.add('glassBlue', geo.ico(0.95, 1), [x, y + 1, z]).add('sky', geo.ico(0.5, 0), [x, y + 1, z]); else k.add('trim', geo.torus(0.7, 0.1, 48, 12), [x, y + 0.9, z], [0, ry, 0]).add('coral', geo.sphere(0.32), [x, y + 0.9, z]); });
  g.add(k.build());
  const p = new Kit(); p.add('leaf', geo.tube([V(0, 0, 0), V(0.15, 1, 0), V(-0.05, 2.2, 0.05), V(0.05, 3.1, 0)], 0.09, 50, 12)); for (let i = 0; i < 8; i++) p.add('leaf', leaf(0.75 - i * 0.045), [0.05, 0.5 + i * 0.33, 0], [0.4, i * 2.4, 0.95]); p.add('trim', geo.sphere(0.24), [0.05, 3.25, 0]); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; p.add('lavender', geo.sphere(0.24, 18), [0.05 + Math.cos(a) * 0.42, 3.25 + Math.sin(a) * 0.42, 0.02], [0, 0, a], [1.2, 0.62, 0.4]); }
  const plant = p.build(); plant.position.y = 1.7; g.add(plant);
  const u = new Kit(); u.add('coral', geo.torus(0.75, 0.24, 48, 18, Math.PI), [0, 0.6, 0]).add('coral', geo.cyl(0.24, 0.24, 0.7, 24), [0.75, 0.26, 0]).add('coral', geo.cyl(0.24, 0.24, 0.7, 24), [-0.75, 0.26, 0]).add('chrome', geo.cyl(0.245, 0.245, 0.4, 24), [0.75, -0.28, 0]).add('chrome', geo.cyl(0.245, 0.245, 0.4, 24), [-0.75, -0.28, 0]); const mag = u.build(); mag.position.set(-3.5, 2.3, 1.2); g.add(mag);
  const l = new Kit(); l.add('trim', geo.torus(0.85, 0.09, 60, 14)).add('glassBlue', geo.sphere(0.82, 36), [0, 0, 0], [0, 0, 0], [1, 1, 0.18]).add('midnight', geo.cyl(0.1, 0.13, 1.5, 20), [0, -1.65, 0]); const lens = l.build(); lens.position.set(3.4, 3, 1.4); lens.rotation.z = 0.5; g.add(lens);
  return (t) => { plant.rotation.z = Math.sin(t * 0.8) * 0.035; plant.rotation.y = Math.sin(t * 0.3) * 0.3; mag.position.y = 2.3 + Math.sin(t * 0.9) * 0.1; mag.rotation.y = 0.4 + Math.sin(t * 0.5) * 0.3; lens.position.y = 3 + Math.sin(t * 0.7 + 1) * 0.12; };
}

// bg: الأفق، key: الضوء الرئيسي، rim: ضوء الحافة، chain: لون السلسلة
export const SUBJECT_WORLDS = {
  physics: { build: physics, bg: 0x3c1480, key: 0xd9e4ff, rim: 0x5aa4ff, chain: 0x9cc4ff },
  chemistry: { build: chemistry, bg: 0x43188c, key: 0xf7e2ff, rim: 0xb07bff, chain: 0xd6bcf6 },
  biology: { build: biology, bg: 0x361076, key: 0xe6fff2, rim: 0x56e0a4, chain: 0xb8f0d4 },
  math: { build: math, bg: 0x471c90, key: 0xf4ebff, rim: 0xa37bff, chain: 0xe6d4ff },
  arabic: { build: arabic, bg: 0x3e157e, key: 0xf6ecff, rim: 0xad80ff, chain: 0xefdcff },
  english: { build: english, bg: 0x3c1480, key: 0xf4f0ff, rim: 0x8aa2ff, chain: 0xcdd6ff },
  islamic: { build: islamic, bg: 0x43188c, key: 0xf8f0ff, rim: 0xb18cff, chain: 0xefdcff },
  history: { build: history, bg: 0x361076, key: 0xf3e6ff, rim: 0xa262ff, chain: 0xe2c2ff },
  geography: { build: geography, bg: 0x471c90, key: 0xf8f2ff, rim: 0x5fc8d6, chain: 0xbfe6ea },
  social: { build: social, bg: 0x3e157e, key: 0xf5ecff, rim: 0xa770ff, chain: 0xe9d0ff },
  economics: { build: economics, bg: 0x3c1480, key: 0xf7f0ff, rim: 0xe6d4ff, chain: 0xe6d4ff },
  computer: { build: computer, bg: 0x43188c, key: 0xede6ff, rim: 0x906bff, chain: 0xc1aaff },
  science: { build: science, bg: 0x361076, key: 0xf8fbff, rim: 0x7fd8a8, chain: 0xd6ecd9 },
};

export function buildSubjectRoom(key) {
  const w = SUBJECT_WORLDS[key], group = new THREE.Group();
  const k = new Kit(); k.add('stoneDark', geo.cyl(24, 24, 0.1, 96), [0, -0.05, 0]).add('trim', geo.torus(6.2, 0.03, 140, 8), [0, 0.01, 0], [Math.PI / 2, 0, 0]).add('trim', geo.torus(6.6, 0.015, 140, 8), [0, 0.01, 0], [Math.PI / 2, 0, 0]).add('trim', geo.torus(11.9, 0.04, 140, 8), [0, 0.01, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.add('trim', geo.slab(0.025, 0.01, 5.2), [Math.sin(a) * 9.2, 0.005, Math.cos(a) * 9.2], [0, a, 0]); }
  smallArch(k, 0, 0, 21, 8, 9.5); group.add(k.build());
  const update = w.build(group); return { group, update };
}
