import * as THREE from '../../vendor/three.bundle.min.js';
import { Kit, V, geo, glyphShapes, rng } from '../engine/kit.js';
import { WORD } from '../data/wordmark.js';
import { CHEERS, createCharacter } from './characters.js';
import { COVERS, bell, board, bookZiggurat, cover, easel, malwiya, mulzama, palm, rahla, say } from './iraq.js';
import { openBook } from './props.js';

// ساحة المدرسة: «حيل» و«شدّة» يشدّان الحبل فترتفع كلمة «شد حيلك» فوق زقورة الكتب.
const N = WORD.cells.length, [X0, X1, Y0, Y1] = WORD.box, CX = (X0 + X1) / 2, CY = (Y0 + Y1) / 2;
export const WORD_W = X1 - X0;
const BOARD = [
  (x, w, h) => { say(x, 'شدّ حيلك', w / 2, h * 0.33, h * 0.32); say(x, 'اليوم أحسن من باچر', w / 2, h * 0.72, h * 0.15, '#d9b8ff'); },
  (x, w, h) => { say(x, 'دار · دور · نار', w / 2, h * 0.32, h * 0.22); say(x, 'أول حروفنا', w / 2, h * 0.7, h * 0.16, '#d9b8ff'); },
  (x, w, h) => { x.direction = 'ltr'; say(x, 'x² + 2x + 1 = 0', w / 2, h * 0.32, h * 0.2); say(x, 'x = −1', w / 2, h * 0.7, h * 0.2, '#d9b8ff'); x.direction = 'rtl'; },
  (x, w, h) => { say(x, 'العلمُ نورٌ', w / 2, h * 0.34, h * 0.28); say(x, 'مبتدأ وخبر', w / 2, h * 0.74, h * 0.15, '#d9b8ff'); },
];

export function wordmark() {
  const g = geo.extrude(glyphShapes({ c: WORD.c }), 0.26, 0.03, 12); g.translate(-CX, -CY, 0);
  const side = new THREE.MeshStandardMaterial({ color: 0x7a1bff, roughness: 0.22, metalness: 0.3, emissive: 0x5a10e0, emissiveIntensity: 0.5, fog: false });
  const face = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.8, fog: false });
  // لمعة تعبر الكلمة بهدوء
  face.onBeforeCompile = (s) => { s.uniforms.uT = face.userData.t = { value: 0 }; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vX; void main() { vX = position.x + position.y * .5;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vX; uniform float uT; void main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float sh = smoothstep(.32,.0,abs(vX - uT)); totalEmissiveRadiance += vec3(.75,.35,1.)*sh*.75;'); };
  const m = new THREE.Mesh(g, [face, side]); m.castShadow = true; m.userData.face = face; return m;
}

export function createEmblem() {
  const group = new THREE.Group(), yard = new THREE.Group(); group.add(yard);
  // ——— الخلفية: زقورة الكتب والملوية والنخيل
  const k = new Kit(); k.add('stone', geo.cyl(6.4, 6.6, 0.2, 96), [0, 0.1, 0.4]).add('trim', geo.torus(6.42, 0.035, 128, 8), [0, 0.2, 0.4], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 2; i++) { const s = new THREE.Shape(), r = 3.5; [[-r, -r], [r, -r], [r, r], [-r, r]].forEach(([x, y], j) => (j ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const h = new THREE.Path(), q = r - 0.09; [[-q, -q], [-q, q], [q, q], [q, -q]].forEach(([x, y], j) => (j ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); k.add('inlay', geo.extrude(s, 0.02, 0), [0, 0.215, 0.9], [-Math.PI / 2, 0, i * Math.PI / 4]); }
  bookZiggurat(k, [0, 0.2, -2.4], 0.92); yard.add(k.build());
  const far = new Kit(); malwiya(far, [-6.1, 0, -4.2], 0.98); palm(far, [6.0, 0, -3.8], 1.12, -0.1); palm(far, [7.7, 0, -2.4], 0.86, 0.12); palm(far, [-8.2, 0, -2.6], 0.84, -0.14); const back = far.build(); yard.add(back);
  // ——— السبورة والجرس والرحلة
  const side = new THREE.Group(); yard.add(side); const ez = new Kit(); easel(ez, 0, 2.1, 0, 1.9); side.add(ez.build());
  const bd = board(2.9, 1.8, BOARD[0]); bd.position.set(0, 2.15, 0); side.add(bd); side.position.set(5.1, 0, 0.2); side.rotation.y = -0.42;
  const bl = bell(); bl.position.set(-5.2, 0, 0.8); yard.add(bl);
  const desk = new THREE.Group(); yard.add(desk); const dk = new Kit(); rahla(dk, [0, 0.2, 0], 0.72); mulzama(dk, [0.62, 1.09, 0.02], 0.5, 0.64, 0.1, 'electric', 0.15); mulzama(dk, [0.6, 1.2, 0.02], 0.48, 0.62, 0.08, 'violet', -0.1); dk.add('white', geo.cyl(0.02, 0.02, 0.42, 8), [0.2, 1.14, 0.2], [Math.PI / 2, 0, 0.5]); desk.add(dk.build());
  const reader = cover(0.62, 0.8, COVERS.reader); reader.position.set(-0.68, 1.45, -0.05); reader.rotation.x = -0.18; desk.add(reader);
  const ob = openBook(0.22); ob.position.set(-0.08, 1.14, 0.1); ob.rotation.x = 0.12; desk.add(ob); desk.position.set(0, 0, 3.1);
  // ——— الشخصيتان والحبل
  const boy = createCharacter('boy'), girl = createCharacter('girl'); yard.add(boy.root, girl.root);
  const strand = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => V(Math.cos(i * 0.9) * 0.035, i / 89, Math.sin(i * 0.9) * 0.035))), 260, 0.034, 6);
  const ropeM = new THREE.MeshStandardMaterial({ color: 0xe9dcff, roughness: 0.55, emissive: 0x7a3ff0, emissiveIntensity: 0.3 });
  const ropes = [boy, girl].map((c) => { const r = new THREE.Mesh(strand, ropeM), t = new THREE.Mesh(strand, ropeM); r.castShadow = true; yard.add(r, t); return { c, r, t }; });
  // ——— الكلمة: مكعبات تتجمع ثم تذوب في حروف صلبة
  const word = new THREE.Group(); group.add(word); const solid = wordmark(); word.add(solid);
  const cubes = new THREE.InstancedMesh(geo.box(WORD.s * 0.96, WORD.s * 0.96, 0.2, 0.014), new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.2, emissive: 0x7a3ff0, emissiveIntensity: 0.22 }), N); cubes.frustumCulled = false; cubes.castShadow = true; word.add(cubes);
  const rand = rng(41), col = new THREE.Color(), tones = [0xffffff, 0xffffff, 0xeadcff, 0xc79bff, 0x9a3dff, 0x6a08e8], from = [], orbit = [], spin = [], delay = [];
  WORD.cells.forEach(([x], i) => {
    const a = rand() * 6.283, r = 2.2 + rand() * 3.2; from.push(V(Math.cos(a) * r, Math.sin(a) * r * 0.62, -2.6 + rand() * 4.6)); orbit.push([a, 0.75 + rand() * 0.7, (rand() - 0.5) * 1.1]); spin.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)));
    delay.push((1 - (x - X0) / WORD_W) * 0.42 + rand() * 0.1); // تُكتب من اليمين إلى اليسار
    cubes.setColorAt(i, col.set(tones[(rand() * tones.length) | 0]));
  });
  const state = { gather: 1, melt: 1, lift: 1, cast: 1, burst: 0 }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), id = new THREE.Quaternion(), p = V(), o = V(), s = V(), a = V(), b = V(), up = V(0, 1, 0), d = V();
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); }, back2 = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return x * x * (2.4 * x + 1.4) + 1; };
  let half = 8, tall = false, scale = 2, base = 6, bx = 3.6, n = 0, ring = 0, bq = 0;
  const pickers = [
    { object: solid, tap() { state.burst = 1; return { sound: 'gather' }; } }, { object: boy.root, tap() { boy.react(); return { say: CHEERS[n++ % CHEERS.length], at: boy.root, sound: 'hop' }; } }, { object: girl.root, tap() { girl.react(); return { say: CHEERS[(n++ * 3 + 1) % CHEERS.length], at: girl.root, sound: 'hop' }; } },
    { object: bl, tap() { ring = 1; return { sound: 'bell' }; } }, { object: side, tap() { bq = (bq + 1) % BOARD.length; bd.userData.paint(BOARD[bq]); return { sound: 'chalk' }; } }, { object: desk, tap() { reader.userData.spin = 1; return { sound: 'page' }; } },
  ];
  return {
    group, state, pickers,
    layout(h, portrait) {
      half = h; tall = portrait; scale = portrait ? Math.min(2.35, (h * 1.8) / WORD_W) : Math.min(3.1, (h * 1.12) / WORD_W); base = portrait ? 6.35 : 6.75; word.scale.set(scale, scale, scale * 1.25); word.position.x = portrait ? 0 : 0.1;
      const ys = portrait ? 0.84 : 1; yard.scale.setScalar(ys); bx = portrait ? Math.min(3.3, (h * 0.7) / ys) : 4.05;
      boy.root.position.set(bx, 0.2, 2.7); girl.root.position.set(-bx, 0.2, 2.7); boy.root.scale.setScalar(portrait ? 1.12 : 1.06); girl.root.scale.setScalar(portrait ? 1.08 : 1.02); boy.root.rotation.y = -1.02; girl.root.rotation.y = 1.02;
      side.visible = bl.visible = !portrait; desk.scale.setScalar(portrait ? 0.92 : 1);
    },
    update(t, dt, pointer) {
      if (state.burst > 0) state.burst = Math.max(0, state.burst - dt * 0.42);
      const bu = state.burst > 0 ? Math.sin(Math.min(1, state.burst) * Math.PI) : 0, melt = state.burst > 0 ? Math.max(0, 1 - bu * 6) : state.melt, live = melt < 0.999;
      cubes.visible = live; solid.visible = melt > 0.001; solid.scale.set(1, 1, Math.max(0.001, melt)); solid.position.z = 0; const face = solid.userData.face; if (face.userData.t) face.userData.t.value = -3 + ((t * 0.55) % 1.9) * 3.6;
      if (live) {
        const zoom = 1 / scale * 2.2;
        for (let i = 0; i < N; i++) {
          const c = WORD.cells[i], g = state.gather * 1.52 - delay[i], u = smooth(g), or = orbit[i], ang = or[0] + t * 0.35 * or[1] + (1 - u) * 1.8 * u * 3;
          p.set(c[0] - CX, c[1] - CY, 0); const r = Math.hypot(from[i].x, from[i].y) * zoom; o.set(Math.cos(ang) * r, Math.sin(ang) * r * 0.62 + Math.sin(t * 0.8 + i) * 0.05, from[i].z * zoom * 0.8);
          o.lerp(p, u); if (bu) { o.addScaledVector(d.set(from[i].x, from[i].y, from[i].z * 0.8), bu * 0.17); }
          q.copy(spin[i]).slerp(id, Math.min(1, u * 1.15)); if (bu) q.slerp(spin[i], bu * 0.5);
          const pop = 1 + Math.max(0, 1 - Math.abs(g - 0.98) * 9) * 0.35; // نبضة عند استقرار المكعب
          m.compose(o, q, s.setScalar((0.9 + 0.1 * u) * pop * (1 - melt * 0.55))); cubes.setMatrixAt(i, m);
        }
        cubes.instanceMatrix.needsUpdate = true;
      }
      const cast = back2(state.cast), tug = Math.pow(Math.max(0, Math.sin(t * 2.1)), 2) * state.lift;
      word.position.y = base - (1 - state.lift) * (tall ? 1.15 : 1.5) + tug * 0.1 + Math.sin(t * 0.7) * 0.03; word.position.z = 2.2; word.rotation.y = (tall ? 0 : -0.07) + pointer.x * 0.1; word.rotation.x = -pointer.y * 0.04 + tug * 0.015;
      for (const c of [boy, girl]) { c.pose = state.cast > 0.98 && state.lift > 0 ? 'pull' : 'idle'; c.root.visible = state.cast > 0.01; c.root.position.y = 0.2 + (1 - cast) * -3.2; c.update(t, dt); }
      // الحبلان: من طرف الكلمة إلى اليدين، ثم ذيل يتدلى إلى الأرض
      yard.updateMatrixWorld(true); word.updateMatrixWorld(true);
      ropes.forEach(({ c, r, t: tail }, i) => {
        const on = state.cast > 0.9; r.visible = tail.visible = on; if (!on) return; const sx = i ? -1 : 1;
        a.set(sx * WORD_W * (tall ? 0.36 : 0.33), -0.2, 0); word.localToWorld(a); yard.worldToLocal(a); c.grip(yard, b); d.copy(a).sub(b); r.position.copy(b); r.scale.set(1.25, d.length(), 1.25); r.quaternion.setFromUnitVectors(up, d.normalize());
        a.set(b.x + sx * 0.55, 0.24, b.z - 0.7); d.copy(b).sub(a); tail.position.copy(a); tail.scale.set(1.25, d.length(), 1.25); tail.quaternion.setFromUnitVectors(up, d.normalize());
      });
      if (ring > 0) ring = Math.max(0, ring - dt * 0.45); bl.userData.swing.rotation.x = Math.sin(t * 9) * 0.6 * ring + Math.sin(t * 0.8) * 0.03;
      if (reader.userData.spin > 0) reader.userData.spin = Math.max(0, reader.userData.spin - dt * 0.8); const sp = reader.userData.spin || 0; reader.rotation.y = 0.16 + sp * sp * Math.PI * 4; reader.position.y = 1.45 + Math.sin(sp * Math.PI) * 0.6;
      back.position.x = -pointer.x * 0.15;
    },
  };
}
