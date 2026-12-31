import * as THREE from '../../vendor/three.bundle.min.js';
import { Kit, V, geo } from '../engine/kit.js';

// أشكال من يوميات الدراسة في العراق: الرحلة، السبورة، الملزمة، القراءة، جرس المدرسة، الزقورة، الملوية، النخلة، بوابة الجامعة.

// نص عربي على سطح (سبورة، غلاف، ورقة). يُعاد رسمه بعد تحميل الخط حتى لا يظهر بخط بديل.
export function textPlane(w, h, draw, { px = 220, glow = false } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = glow ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, depthWrite: false, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.renderOrder = 2;
  const paint = (fn = draw) => { draw = fn; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.scale(px, px); x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; fn(x, w, h); tex.needsUpdate = true; };
  paint(); Promise.all([document.fonts?.load('700 40px Kufi', 'شد'), document.fonts?.load('600 40px Alx', 'شد')]).then(() => paint()).catch(() => {}); m.userData.paint = paint; return m;
}
// العناوين بالكوفي، والسطور الثانوية بخط أوضح للقراءة من بعيد
export const say = (x, s, X, Y, size, color = '#fff', max, plain = false) => { x.fillStyle = color; x.font = plain ? `600 ${size}px Alx, Plex, sans-serif` : `700 ${size}px Kufi, Alx, sans-serif`; x.fillText(s, X, Y, max); };

// الرحلة: مقعد الدراسة العراقي الذي يتقاسمه طالبان.
export function rahla(kit, p = [0, 0, 0], s = 1, ry = 0) {
  const c = Math.cos(ry), n = Math.sin(ry), at = (x, y, z) => [p[0] + (x * c + z * n) * s, p[1] + y * s, p[2] + (-x * n + z * c) * s];
  const box = (m, w, h, d, x, y, z, rx = 0) => { const g = geo.box(w, h, d, 0.03); g.rotateX(rx); kit.add(m, g, at(x, y, z), [0, ry, 0], s); };
  box('violet', 2.7, 0.09, 0.82, 0, 1.18, 0.1, 0.16); box('white', 2.74, 0.05, 0.07, 0, 1.12, 0.52, 0.16); box('royal', 2.6, 0.3, 0.05, 0, 0.98, -0.22); box('stoneDark', 2.5, 0.05, 0.5, 0, 0.86, 0.1);
  box('violet', 2.7, 0.09, 0.5, 0, 0.72, -1.05); box('violet', 2.7, 0.42, 0.07, 0, 1.18, -1.3, 0.12);
  for (const x of [-1.25, 1.25]) { box('white', 0.08, 1.16, 0.08, x, 0.58, 0.36); box('white', 0.08, 1.05, 0.08, x, 0.55, -0.24); box('white', 0.08, 1.36, 0.08, x, 0.68, -1.24); box('white', 0.08, 0.08, 1.72, x, 0.06, -0.44); box('white', 0.08, 0.08, 1.0, x, 0.66, -0.75); }
  return at;
}
// الملزمة: غلاف شفاف وحلزون معدني على الحافة.
export function mulzama(kit, p, w, h, d, mat = 'violet', ry = 0) {
  const c = Math.cos(ry), n = Math.sin(ry), at = (x, y, z) => [p[0] + x * c + z * n, p[1] + y, p[2] - x * n + z * c];
  kit.add('paper', geo.slab(w * 0.96, d * 0.8, h * 0.96), at(0, d * 0.5, 0), [0, ry, 0]).add(mat, geo.box(w, 0.035, h, 0.015), at(0, d * 0.95, 0), [0, ry, 0]).add('stoneDark', geo.box(w, 0.03, h, 0.012), at(0, 0.02, 0), [0, ry, 0]);
  kit.add('white', geo.slab(w * 0.55, 0.012, h * 0.16), at(0, d * 0.95 + 0.022, -h * 0.18), [0, ry, 0]).add('lavender', geo.slab(w * 0.38, 0.012, h * 0.05), at(0, d * 0.95 + 0.022, h * 0.06), [0, ry, 0]);
  const rings = Math.max(6, Math.round(h / 0.13)); for (let i = 0; i < rings; i++) kit.add('chrome', geo.torus(d * 0.62, 0.014, 14, 5), at(w / 2, d * 0.5, -h / 2 + ((i + 0.5) / rings) * h), [0, ry, 0]);
}
// زقورة من الكتب: طبقات صفحات بيضاء وأغلفة بنفسجية وسلّم صاعد.
export function bookZiggurat(kit, p, s = 1, tiers = 4) {
  const mats = ['royal', 'midnight', 'royal', 'midnight']; let y = 0; const at = (a, b, c) => [p[0] + a * s, p[1] + b * s, p[2] + c * s];
  for (let i = 0; i < tiers; i++) {
    const w = 7.4 - i * 1.55, d = 4.6 - i * 0.95, h = 0.78 - i * 0.06, m = mats[i % 4];
    kit.add('paper', geo.slab(w * 0.96, h * 0.72, d * 0.95), at(0.03, y + h / 2, 0), [0, 0, 0], s).add(m, geo.box(w, h * 0.14, d, 0.03), at(0, y + h * 0.07, 0), [0, 0, 0], s).add(m, geo.box(w, h * 0.14, d, 0.03), at(0, y + h * 0.93, 0), [0, 0, 0], s).add(m, geo.box(0.12, h, d, 0.04), at(-w / 2 + 0.05, y + h / 2, 0), [0, 0, 0], s);
    for (const e of [0.14, 0.86]) kit.add('trim', geo.slab(w * 1.002, h * 0.018, d * 1.002), at(0, y + h * e, 0), [0, 0, 0], s);
    for (let l = 1; l < 5; l++) kit.add('clay', geo.slab(w * 0.962, 0.008, d * 0.951), at(0.03, y + h * (0.16 + l * 0.14), 0), [0, 0, 0], s);
    y += h;
  }
  const n = 11, d0 = 4.6 / 2 + 1.35, z1 = (4.6 - (tiers - 1) * 0.95) / 2; for (let i = 0; i < n; i++) { const u = i / (n - 1), sy = (y / n) * (i + 1); kit.add('pearl', geo.slab(1.25, sy, 0.27), at(0, sy / 2, d0 - u * (d0 - z1)), [0, 0, 0], s); }
  for (const x of [-0.72, 0.72]) for (let i = 0; i < n; i += 1) { const u = i / (n - 1), sy = (y / n) * (i + 1); kit.add('stoneDark', geo.slab(0.18, sy + 0.16, 0.28), at(x, (sy + 0.16) / 2, d0 - u * (d0 - z1)), [0, 0, 0], s); }
  return y * s;
}
// ملوية سامراء بمنحدرها الحلزوني.
export function malwiya(kit, p, s = 1) {
  const at = (a, b, c) => [p[0] + a * s, p[1] + b * s, p[2] + c * s];
  kit.add('stoneDark', geo.box(3.1, 0.5, 3.1, 0.04), at(0, 0.25, 0), [0, 0, 0], s).add('column', geo.lathe([[0.01, 0.5], [1.25, 0.5], [0.42, 6.1], [0.01, 6.1]], 36), at(0, 0, 0), [0, 0, 0], s);
  const turns = 5, n = 150, pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * turns * Math.PI * 2, r = 1.42 - u * 0.86; return V(Math.cos(a) * r, 0.6 + u * 5.5, Math.sin(a) * r); });
  kit.add('stone', geo.tube(pts, 0.15, 260, 8), at(0, 0, 0), [0, 0, 0], s).add('trim', geo.tube(pts.map((q) => q.clone().setY(q.y + 0.145).multiply(V(1.03, 1, 1.03))), 0.028, 260, 6), at(0, 0, 0), [0, 0, 0], s).add('pearl', geo.cyl(0.34, 0.4, 0.9, 24), at(0, 6.5, 0), [0, 0, 0], s).add('royal', geo.sphere(0.33, 20), at(0, 6.95, 0), [0, 0, 0], s);
}
export function palm(kit, p, s = 1, lean = 0.12) {
  const at = (v) => [p[0] + v.x * s, p[1] + v.y * s, p[2] + v.z * s], H = 4.6, top = V(lean * 4, H, 0);
  for (let i = 0; i < 11; i++) { const u = i / 11; kit.add('royal', geo.cyl(0.17 - u * 0.05, 0.215 - u * 0.05, 0.44, 12), at(V(lean * 4 * u * u, 0.22 + u * H, 0)), [0, 0, -lean * u], s); }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, up = i % 2 ? 0.95 : 0.35, L = 2.1, sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.4, 0.34, L, 0); sh.quadraticCurveTo(L * 0.4, -0.34, 0, 0);
    const g = new THREE.ShapeGeometry(sh, 10), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const x = q.getX(k), y = q.getY(k), u = x / L; q.setXYZ(k, Math.cos(a) * x * 0.95 - Math.sin(a) * y, up * x - u * u * 2.2 + Math.abs(y) * -0.5, Math.sin(a) * x * 0.95 + Math.cos(a) * y); }
    g.computeVertexNormals(); const b = g.clone(), ix = b.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 2]; ix[k + 2] = t; } b.computeVertexNormals();
    kit.add('frond', g, at(top), [0, 0, 0], s).add('frond', b, at(top), [0, 0, 0], s);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; kit.add('trim', geo.sphere(0.13, 12), at(top.clone().add(V(Math.cos(a) * 0.3, -0.28, Math.sin(a) * 0.3))), [0, 0, 0], [s, s * 1.3, s]); }
}
// السبورة على حاملها. الكتابة تتغير باللمس.
export function board(w = 3.2, h = 2, draw) {
  const g = new THREE.Group(), k = new Kit();
  k.add('board', geo.box(w, h, 0.08, 0.03), [0, 0, 0]); for (const y of [-1, 1]) k.add('white', geo.box(w + 0.2, 0.12, 0.16, 0.03), [0, y * (h / 2 + 0.03), 0]); for (const x of [-1, 1]) k.add('white', geo.box(0.12, h + 0.18, 0.16, 0.03), [x * (w / 2 + 0.04), 0, 0]);
  k.add('violet', geo.box(w * 0.7, 0.06, 0.24, 0.02), [0, -h / 2 - 0.06, 0.12]).add('white', geo.cyl(0.03, 0.03, 0.24, 10), [-0.5, -h / 2 + 0.01, 0.16], [0, 0, Math.PI / 2]).add('lavender', geo.cyl(0.03, 0.03, 0.2, 10), [-0.1, -h / 2 + 0.01, 0.16], [0, 0, Math.PI / 2]);
  g.add(k.build()); const t = textPlane(w * 0.94, h * 0.9, draw); t.position.z = 0.052; g.add(t); g.userData.paint = t.userData.paint; return g;
}
export function easel(kit, x, y, z, h) { for (const s of [-1, 1]) kit.rod('royal', [x + s * 0.95, 0, z + 0.05], [x + s * 0.6, y + h / 2 + 0.3, z - 0.1], 0.05); kit.rod('royal', [x, 0, z - 1], [x, y + h / 2, z - 0.12], 0.05); }
// جرس المدرسة على حامله.
export function bell() {
  const g = new THREE.Group(), k = new Kit(); k.add('stone', geo.cyl(0.55, 0.62, 0.16, 32), [0, 0.08, 0]); for (const x of [-0.42, 0.42]) k.add('royal', geo.cyl(0.05, 0.06, 2.5, 14), [x, 1.3, 0]); k.add('royal', geo.box(1.06, 0.1, 0.14, 0.03), [0, 2.55, 0]); g.add(k.build());
  const b = new Kit(); b.add('trim', geo.lathe([[0.01, 0], [0.12, -0.02], [0.2, -0.16], [0.24, -0.42], [0.36, -0.62], [0.35, -0.66], [0.3, -0.64]], 32)).add('violet', geo.sphere(0.09, 14), [0, -0.68, 0]).add('royal', geo.torus(0.06, 0.02, 16, 6), [0, 0.05, 0]); const m = b.build(); m.position.set(0, 2.42, 0); g.add(m); g.userData.swing = m; return g;
}
// كتاب «القراءة» للصف الأول، والدفتر الامتحاني المختوم.
export function cover(w, h, draw, mat = 'royal', d = 0.16) {
  const g = new THREE.Group(), k = new Kit(); k.add('paper', geo.slab(w * 0.95, h * 0.96, d * 0.7), [0.02, 0, 0]).add(mat, geo.box(w, h, 0.05, 0.02), [0, 0, d / 2]).add(mat, geo.box(w, h, 0.05, 0.02), [0, 0, -d / 2]).add(mat, geo.box(0.06, h, d + 0.05, 0.02), [w / 2, 0, 0]); g.add(k.build());
  const t = textPlane(w * 0.96, h * 0.96, draw); t.position.z = d / 2 + 0.03; g.add(t); g.userData.paint = t.userData.paint; return g;
}
export const star8 = (x, cx, cy, r, color) => { x.strokeStyle = color; x.lineWidth = r * 0.12; for (let i = 0; i < 2; i++) { x.save(); x.translate(cx, cy); x.rotate(i * Math.PI / 4); x.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); x.restore(); } };
const leather = (x, w, h, a, b) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); };
const rules = (x, w, h, c = '#cfc6ea') => { x.strokeStyle = c; x.lineWidth = w * 0.012; x.strokeRect(w * 0.07, h * 0.055, w * 0.86, h * 0.89); x.lineWidth = w * 0.004; x.strokeRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84); };
export const COVERS = {
  reader: (x, w, h) => { leather(x, w, h, '#4a2099', '#1f0c52'); rules(x, w, h); star8(x, w / 2, h * 0.33, w * 0.2, '#cfc6ea'); say(x, 'القراءة', w / 2, h * 0.62, w * 0.19, '#f3effb'); say(x, 'المرحلة الابتدائية', w / 2, h * 0.79, w * 0.075, '#bcaee6', undefined, true); },
  exam: (x, w, h) => { leather(x, w, h, '#ffffff', '#efeaf8'); x.fillStyle = '#2a1166'; x.fillRect(0, 0, w, h * 0.2); say(x, 'الدفتر الامتحاني', w / 2, h * 0.1, w * 0.1, '#f3effb', undefined, true); x.fillStyle = '#cfc6e6'; for (let i = 0; i < 7; i++) x.fillRect(w * 0.12, h * (0.32 + i * 0.075), w * (i % 3 === 2 ? 0.5 : 0.76), h * 0.006); star8(x, w * 0.24, h * 0.88, w * 0.055, '#4a2099'); x.fillStyle = '#4a2099'; x.fillRect(w * 0.5, h * 0.88, w * 0.38, h * 0.004); },
  notes: (x, w, h) => { leather(x, w, h, '#2b1266', '#140838'); rules(x, w, h); say(x, 'ملزمة', w / 2, h * 0.4, w * 0.21, '#f3effb'); say(x, 'السادس الإعدادي', w / 2, h * 0.58, w * 0.085, '#bcaee6', undefined, true); star8(x, w / 2, h * 0.78, w * 0.075, '#cfc6ea'); },
  cert: (x, w, h) => { leather(x, w, h, '#ffffff', '#f0ebf9'); x.strokeStyle = '#3a1a86'; x.lineWidth = w * 0.014; x.strokeRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88); x.lineWidth = w * 0.004; x.strokeRect(w * 0.06, h * 0.09, w * 0.88, h * 0.82); say(x, 'وثيقة تخرّج', w / 2, h * 0.32, w * 0.105, '#2a1166'); x.fillStyle = '#cfc6e6'; for (let i = 0; i < 3; i++) x.fillRect(w * (0.22 + i * 0.05), h * (0.52 + i * 0.09), w * (0.56 - i * 0.1), h * 0.012); star8(x, w * 0.82, h * 0.78, w * 0.055, '#5b2fc4'); },
};
// بوابة جامعة مستوحاة من القوس المفتوح: جناحان يرتفعان ولا يلتقيان.
export function openGate(kit, p, s = 1) {
  const wing = (dir) => { const sh = new THREE.Shape(); sh.moveTo(dir * 3.1, 0); sh.lineTo(dir * 2.1, 0); sh.bezierCurveTo(dir * 2.0, 3.6, dir * 1.6, 5.3, dir * 0.22, 6.5); sh.lineTo(dir * 0.22, 7.35); sh.bezierCurveTo(dir * 2.4, 6.3, dir * 3.0, 3.8, dir * 3.1, 0); return geo.extrude(sh, 1.1, 0.05, 20); };
  for (const d of [-1, 1]) kit.add('pearl', wing(d), p, [0, 0, 0], s);
  for (const d of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(d * 2.04, 0); sh.bezierCurveTo(d * 1.94, 3.6, d * 1.54, 5.25, d * 0.2, 6.42); sh.lineTo(d * 0.2, 6.5); sh.bezierCurveTo(d * 1.6, 5.3, d * 2.02, 3.6, d * 2.12, 0); kit.add('glowViolet', geo.extrude(sh, 1.24, 0, 20), p, [0, 0, 0], s); }
}
