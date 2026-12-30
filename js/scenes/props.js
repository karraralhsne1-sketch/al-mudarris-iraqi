import * as THREE from '../../vendor/three.bundle.min.js';
import { Kit, V, geo, glyphShapes, archShape, archPanel } from '../engine/kit.js';
import { GLYPHS } from '../data/glyphs.js';

// قطع قابلة لإعادة الاستخدام. كلها تضيف إلى Kit واحد لتبقى نداءات الرسم قليلة.
const at = (p, o) => [p[0] + o[0], p[1] + o[1], p[2] + o[2]];

export function closedBook(kit, p, w, h, d, mat, ry = 0, trim = 'trim') {
  const g = (m, geomt, o) => { const c = Math.cos(ry), s = Math.sin(ry); kit.add(m, geomt, at(p, [o[0] * c + o[2] * s, o[1], -o[0] * s + o[2] * c]), [0, ry, 0]); };
  g(mat, geo.box(w, h * 0.14, d, 0.02), [0, h * 0.07, 0]); g(mat, geo.box(w, h * 0.14, d, 0.02), [0, h * 0.93, 0]);
  g(mat, geo.box(0.09, h, d, 0.03), [-w / 2 + 0.03, h / 2, 0]);
  g('paper', geo.slab(w * 0.92, h * 0.74, d * 0.93), [0.02, h / 2, 0]);
  g(trim, geo.slab(0.012, h * 0.7, d * 0.5), [-w / 2 - 0.018, h / 2, 0]);
}

export function openBook(scale = 1, mat = 'royal') {
  const kit = new Kit(), W = 1.7, D = 2.2;
  const page = (side, lift, m, thick, dy = 0) => {
    const g = new THREE.BoxGeometry(W, thick, D, 24, 1, 1); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const u = (a.getX(i) + W / 2) / W; a.setY(i, a.getY(i) + Math.sin(u * Math.PI * 0.85) * 0.3 * lift + u * 0.1); a.setX(i, u * W * side); }
    if (side < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } }
    g.computeVertexNormals(); kit.add(m, g, [0, lift * 0.06 + dy, 0]);
  };
  for (const s of [-1, 1]) {
    page(s, 1, 'paper', 0.16); page(s, 0.93, mat, 0.05, -0.1);
    for (let i = 0; i < 7; i++) kit.add(i ? 'lavender' : 'trim', geo.slab(i === 6 ? 0.6 : 1.15, 0.012, 0.045), [s * 0.88, 0.435, -0.78 + i * 0.25], [0, 0, s * 0.02]);
  }
  kit.add('trim', geo.cyl(0.05, 0.05, D * 1.01, 12), [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  const g = kit.build(); g.scale.setScalar(scale); return g;
}

export function atom(R = 1.6, n = 3, nucleus = true) {
  const g = new THREE.Group(), kit = new Kit(), e = [];
  if (nucleus) [[0, 0, 0], [0.2, 0.1, 0.05], [-0.16, 0.14, 0.1], [0.04, -0.2, 0.12], [-0.08, -0.05, -0.2], [0.14, -0.06, -0.18], [-0.2, -0.12, 0.02]].forEach((p, i) => kit.add(i % 2 ? 'trim' : 'violet', geo.sphere(0.19, 20), p));
  g.add(kit.build());
  for (let i = 0; i < n; i++) {
    const orbit = new THREE.Group(); orbit.rotation.set(1.15, 0, (i * Math.PI) / n, 'ZXY');
    const k = new Kit(); k.add(i % 2 ? 'trim' : 'lavender', geo.torus(R, 0.022, 110, 8)); orbit.add(k.build(false));
    const s = new Kit(); s.add('glowWhite', geo.sphere(0.1, 18)); const el = s.build(false); orbit.add(el); g.add(orbit); e.push([el, i * 2.1, 1.3 + i * 0.25]);
  }
  g.userData.update = (t) => e.forEach(([m, o, v]) => m.position.set(Math.cos(t * v + o) * R, Math.sin(t * v + o) * R, 0));
  return g;
}

export function molecule(kit, center, scale = 1) {
  const P = [], ring = 6, map = (p) => at(center, p.map((v) => v * scale));
  for (let i = 0; i < ring; i++) { const a = (i / ring) * Math.PI * 2 + Math.PI / 6; P.push([[Math.cos(a), Math.sin(a), 0], [Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0]]); }
  P.forEach(([c, h], i) => {
    kit.add('midnight', geo.sphere(0.3 * scale, 28), map(c)).add('pearl', geo.sphere(0.19 * scale, 24), map(h));
    kit.rod('trim', map(c), map(h), 0.055 * scale);
    const n = P[(i + 1) % ring][0];
    if (i % 2) for (const z of [-0.09, 0.09]) kit.rod('lavender', map([c[0], c[1], z]), map([n[0], n[1], z]), 0.05 * scale);
    else kit.rod('lavender', map(c), map(n), 0.06 * scale);
  });
}

export function gradCap(scale = 1) {
  const k = new Kit();
  k.add('midnight', geo.cyl(0.78, 0.86, 0.5, 48), [0, 0, 0]).add('trim', geo.torus(0.86, 0.025, 48, 8), [0, -0.22, 0], [Math.PI / 2, 0, 0]);
  k.add('royal', geo.box(2.3, 0.09, 2.3, 0.03), [0, 0.3, 0], [0, Math.PI / 4, 0]).add('trim', geo.sphere(0.09), [0, 0.38, 0]);
  k.add('trim', geo.tube([V(0, 0.38, 0), V(0.7, 0.4, 0.3), V(1.18, 0.3, 0.5), V(1.24, -0.3, 0.54)], 0.024, 40, 8));
  k.add('trim', geo.cone(0.1, 0.42, 16), [1.24, -0.45, 0.54]);
  const g = k.build(); g.scale.setScalar(scale); return g;
}

export function pedestal(kit, x, z, r, h) {
  kit.add('stone', geo.cyl(r, r * 1.04, h, 64), [x, h / 2, z]).add('stone', geo.cyl(r * 1.12, r * 1.18, 0.16, 64), [x, 0.08, z])
    .add('trim', geo.torus(r * 1.005, 0.025, 72, 8), [x, h - 0.1, z], [Math.PI / 2, 0, 0]);
}

export function letter(kit, ch, mat, p, size, r = [0, 0, 0], depth = 0.2) {
  const g = geo.extrude(glyphShapes(GLYPHS[ch]), depth, 0.02, 10); g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()); g.translate(-c.x, -c.y, 0);
  kit.add(mat, g, p, r, size);
}

export function glassFrame(kit, w, h, p, r = [0, 0, 0], glass = 'glass', frame = 'trim') {
  const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath();
  const t = 0.05, o = new THREE.Path(); o.moveTo(-w / 2 + t, -h / 2 + t); o.lineTo(-w / 2 + t, h / 2 - t); o.lineTo(w / 2 - t, h / 2 - t); o.lineTo(w / 2 - t, -h / 2 + t); o.closePath(); s.holes.push(o);
  kit.add(frame, geo.extrude(s, 0.1, 0.012), p, r).add(glass, geo.box(w - 0.08, h - 0.08, 0.06, 0.02), p, r);
}

export const smallArch = (kit, x, y, z, w, h, mat = 'stone') => {
  kit.add(mat, geo.extrude(archShape(w, h, w * 0.1, h * 0.55), 0.35, 0.03), [x, y, z]).add('trim', geo.extrude(archShape(w * 0.82, h * 0.93, 0.05, h * 0.54), 0.42, 0.01), [x, y, z]);
};
export { archPanel, archShape };
