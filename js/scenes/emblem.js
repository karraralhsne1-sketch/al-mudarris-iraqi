import * as THREE from '../../vendor/three.bundle.min.js';
import { M } from '../engine/materials.js';
import { Kit, V, geo, glyphShapes, rng } from '../engine/kit.js';
import { GLYPHS } from '../data/glyphs.js';

const RING = 26, ROWS = 3, N = RING * ROWS;
// مسارات الشعار الأصلي (viewBox 180)
const STROKES = [
  { d: [[43, 121], [56, 109, 63, 83, 81, 81], [99, 79, 105, 106, 121, 88], [129, 79, 134, 66, 140, 55]], r: 0.135, z: 0.12, mat: 'electric' },
  { d: [[47, 111], [61, 95, 69, 80, 82, 73], [97, 65, 112, 72, 126, 55]], r: 0.115, z: -0.1, mat: 'chrome' },
  { d: [[52, 139], [68, 127, 79, 116, 94, 117], [108, 118, 118, 127, 133, 111]], r: 0.055, z: 0.16, mat: 'goldThread' },
];
const DOTS = [[55, 54, 0.14], [90, 36, 0.125], [124, 47, 0.11]];
const map = (x, y, z = 0) => V((x - 90) / 38, (90 - y) / 38, z);

export function logoMark() {
  const kit = new Kit();
  for (const s of STROKES) {
    const path = new THREE.CurvePath(); let p = s.d[0];
    for (const c of s.d.slice(1)) { path.add(new THREE.CubicBezierCurve3(map(...p, s.z), map(c[0], c[1], s.z), map(c[2], c[3], s.z), map(c[4], c[5], s.z))); p = [c[4], c[5]]; }
    kit.add(s.mat, new THREE.TubeGeometry(path, 90, s.r, 16, false));
    for (const e of [path.getPoint(0), path.getPoint(1)]) kit.add(s.mat, geo.sphere(s.r, 20), e.toArray());
  }
  DOTS.forEach(([x, y, r], i) => kit.add(i === 1 ? 'gold' : 'violet', geo.sphere(r, 24), map(x, y, 0.12).toArray()));
  return kit.build();
}

export function wordmark() {
  const g = geo.extrude(glyphShapes(GLYPHS['شد حيلك']), 0.17, 0.034, 10);
  g.translate(-GLYPHS['شد حيلك'].w / 2, 0, 0);
  const m = new THREE.Mesh(g, [M.electric, M.goldThread]); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// الشعار: كتل متناثرة ← مكعب معرفي ← حلقة تنفتح حول العلامة.
export function createEmblem() {
  const group = new THREE.Group();
  const body = new THREE.Group(); body.position.set(0, 5.75, 0); group.add(body);
  const blocks = new THREE.InstancedMesh(geo.box(0.6, 0.5, 0.5, 0.08), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.55 }), N);
  blocks.castShadow = true; blocks.receiveShadow = true; blocks.frustumCulled = false; body.add(blocks);
  const rand = rng(41), colors = [0x6a08e8, 0x9420ff, 0x3a0596, 0xb266ff, 0x7d12f5, 0xd9a8ff], c = new THREE.Color();
  const A = [], B = [], C = [], qA = [], delay = [];
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, r = 5 + rand() * 8;
    A.push(V(Math.cos(a) * r, Math.sin(a) * r * 0.6 + 0.5, -4 + rand() * 9));
    qA.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)));
    const s = 0.62; // شبكة 5×4×4 متراصة
    B.push(V((i % 5 - 2) * s * 1.05, (((i / 5) | 0) % 4 - 1.5) * s, (((i / 20) | 0) - 1.5) * s));
    const row = i % ROWS, k = (i / ROWS) | 0;
    C.push({ a: (k / RING) * Math.PI * 2 + (row === 1 ? Math.PI / RING : 0), r: 2.72 + (row === 1 ? 0.12 : 0), z: (row - 1) * 0.56 });
    delay.push(rand() * 0.35);
    const tone = rand(); blocks.setColorAt(i, c.set(colors[tone < 0.34 ? 0 : tone < 0.58 ? 1 : tone < 0.72 ? 2 : tone < 0.84 ? 3 : tone < 0.92 ? 4 : 5]));
  }
  const mark = logoMark(); mark.scale.setScalar(1.24); body.add(mark);
  const halo = new THREE.Mesh(geo.torus(3.42, 0.03, 120, 8), M.goldThread); body.add(halo);
  // خيط ذهبي يلتف لولبياً حول الحلقة
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 240 }, (_, i) => { const a = (i / 240) * Math.PI * 2, w = a * 13, r = 2.76 + Math.cos(w) * 0.5; return V(Math.cos(a) * r, Math.sin(a) * r, Math.sin(w) * 1.02); }), true);
  const thread = new THREE.Mesh(new THREE.TubeGeometry(helix, 960, 0.036, 6, true), M.goldThread); body.add(thread);
  const word = wordmark(); word.scale.set(2.5, 2.5, 3); word.position.set(0, 2.35, 2.7); group.add(word);
  const base = new Kit();
  base.add('stone', geo.cyl(4.9, 5.1, 0.22, 96), [0, 0.11, 0.6]).add('gold', geo.torus(4.92, 0.03, 128, 8), [0, 0.22, 0.6], [Math.PI / 2, 0, 0]);
  group.add(base.build());

  const state = { gather: 1, open: 1, mark: 1, word: 1, spin: 0, turn: 0 };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), p = V(), cp = V(), s = V(), Z = V(0, 0, 1), id = new THREE.Quaternion();
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  return {
    group, state,
    layout(half, portrait) { const k = portrait ? Math.min(2.3, half * 0.43) : Math.min(2.3, half * 0.235); word.scale.set(k, k, 3); word.position.x = portrait ? 0 : 0.25; },
    update(t, dt, pointer) {
      state.spin += dt * 0.09;
      for (let i = 0; i < N; i++) {
        const g = ease(Math.min(1, Math.max(0, (state.gather * 1.35 - delay[i]))));
        const o = ease(Math.min(1, Math.max(0, state.open * 1.35 - delay[(i * 7) % N])));
        const k = C[i], a = k.a + state.spin, r = k.r + Math.sin(t * 0.8 + i) * 0.025;
        p.copy(A[i]); p.y += Math.sin(t + i) * 0.1; p.lerp(B[i], g);
        cp.set(Math.cos(a) * r, Math.sin(a) * r, k.z);
        p.lerp(cp, o); if (o > 0 && o < 1) p.z += Math.sin(o * Math.PI) * 1.6;
        q.copy(qA[i]).slerp(id, g); qr.setFromAxisAngle(Z, a + Math.PI / 2); q.slerp(qr, o);
        const sc = Math.min(1, 0.25 + g * 0.8); m.compose(p, q, s.setScalar(sc)); blocks.setMatrixAt(i, m);
      }
      blocks.instanceMatrix.needsUpdate = true;
      const k = Math.max(0.0001, state.mark);
      mark.scale.setScalar(1.24 * k); mark.rotation.y = (1 - k) * 4 + Math.sin(t * 0.5) * 0.16 + pointer.x * 0.12;
      thread.scale.setScalar(Math.max(0.0001, state.mark)); thread.rotation.z = state.spin;
      halo.scale.setScalar(Math.max(0.0001, state.mark)); halo.rotation.set(0.12 + Math.sin(t * 0.3) * 0.08, Math.cos(t * 0.27) * 0.1, 0);
      body.rotation.y = -0.2 + state.turn + pointer.x * 0.12 + Math.sin(t * 0.35) * 0.05; body.rotation.x = -pointer.y * 0.06;
      word.position.y = 2.85 - (1 - state.word) * 4.4; word.visible = state.word > 0.01;
    },
  };
}
