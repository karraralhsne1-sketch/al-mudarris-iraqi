import * as THREE from '../../vendor/three.bundle.min.js';
import { M } from '../engine/materials.js';
import { Kit, V, geo, glyphShapes, rng } from '../engine/kit.js';
import { WORD } from '../data/wordmark.js';
import { board, bookZiggurat, easel, malwiya, palm, say } from './iraq.js';
import { openBook } from './props.js';
import { WORDS, plinth, statue } from './statues.js';

/* مشهد الافتتاح: كلمة «شد حيلك» بالخط الكوفي، يرفعها بالحبال تمثالان لطالب وطالبة بثوب التخرج،
   وخلفهما زقورة من الكتب وملوية سامراء ونخيل العراق. رخام وبلاتين وبنفسجي ملكي. */
const [X0, X1, Y0, Y1] = WORD.box, CX = (X0 + X1) / 2, CY = (Y0 + Y1) / 2, WORD_W = X1 - X0, WORD_H = Y1 - Y0, N = WORD.cells.length;
const LINES = [['العلم نور', 'والاجتهاد طريقه'], ['من جدّ وجد', 'ومن زرع حصد'], ['خطوة كل يوم', 'تصنع الفارق']];
const BOARD = LINES.map(([a, b]) => (x, w, h) => { say(x, a, w / 2, h * 0.36, h * 0.25, '#f3effb'); x.fillStyle = '#8f7ad2'; x.fillRect(w * 0.4, h * 0.56, w * 0.2, h * 0.01); say(x, b, w / 2, h * 0.74, h * 0.12, '#c9bdec', undefined, true); });

// الكلمة طبقتان: وجه لؤلؤي بحافة بلاتينية مشطوفة، وعمق بنفسجي معدني خلفه.
function wordmark() {
  const shapes = glyphShapes(WORD), g = new THREE.Group(), cut = (depth, bevel, z) => { const e = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 }); e.translate(-CX, -CY, z); return e; };
  const face = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, emissive: 0xe4d4fb, emissiveIntensity: 0.72, fog: false }), edge = new THREE.MeshStandardMaterial({ color: 0xe5dbf2, metalness: 1, roughness: 0.16, fog: false }), deep = new THREE.MeshStandardMaterial({ color: 0x6a26c4, metalness: 0.7, roughness: 0.22, emissive: 0x3c0c86, emissiveIntensity: 0.5, fog: false });
  const sweep = { value: -9 }; face.onBeforeCompile = (s) => { s.uniforms.uT = sweep; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vX; void main() { vX = position.x + position.y * .55;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vX; uniform float uT; void main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float sh = smoothstep(.34,.0,abs(vX - uT)); diffuseColor.rgb *= 1. - .16*smoothstep(-.1,-.62,vMpY); totalEmissiveRadiance += vec3(.42,.32,.72)*sh*.6;').replace('void main() {', 'varying float vMpY; void main() {'); s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vMpY; void main() { vMpY = position.y;'); };
  const front = new THREE.Mesh(cut(0.05, 0.011, 0.05), [face, edge]), back = new THREE.Mesh(cut(0.16, 0.004, -0.13), deep); front.castShadow = true; g.add(back, front); g.userData.sweep = sweep; return g;
}

export function createEmblem() {
  const group = new THREE.Group(), yard = new THREE.Group(); group.add(yard);
  // ——— المنصة والزقورة والأفق العراقي
  const k = new Kit(); k.add('stoneDark', geo.cyl(6.5, 6.7, 0.2, 96), [0, 0.1, 0.4]).add('trim', geo.torus(6.52, 0.022, 128, 8), [0, 0.2, 0.4], [Math.PI / 2, 0, 0]).add('trim', geo.torus(5.9, 0.012, 128, 6), [0, 0.206, 0.4], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 2; i++) { const s = new THREE.Shape(), r = 3.9; [[-r, -r], [r, -r], [r, r], [-r, r]].forEach(([x, y], j) => (j ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const h = new THREE.Path(), q = r - 0.05; [[-q, -q], [-q, q], [q, q], [q, -q]].forEach(([x, y], j) => (j ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); k.add('inlay', geo.extrude(s, 0.012, 0), [0, 0.21, 0.4], [-Math.PI / 2, 0, i * Math.PI / 4]); }
  const top = bookZiggurat(k, [0, 0.2, -2.2], 0.86); yard.add(k.build());
  const far = new Kit(); malwiya(far, [-6.3, 0, -4.4], 0.98); palm(far, [6.1, 0, -4.0], 1.12, -0.1); palm(far, [7.9, 0, -2.6], 0.86, 0.12); palm(far, [-8.4, 0, -2.8], 0.84, -0.14); const back = far.build(); yard.add(back);
  // ——— كتاب مفتوح يتوّج الزقورة، ونور خافت يصعد منه
  const book = openBook(0.42, 'midnight'); book.position.set(0, top + 0.42, -2.0); book.rotation.x = 0.42; yard.add(book);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.34, 3.6, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } }, vertexShader: 'varying float h; varying vec3 n, e; void main(){ h = uv.y; vec4 m = modelViewMatrix*vec4(position,1.); n = normalMatrix*normal; e = -m.xyz; gl_Position = projectionMatrix*m; }', fragmentShader: 'varying float h; varying vec3 n, e; uniform float uK; void main(){ float f = abs(dot(normalize(n),normalize(e))); gl_FragColor = vec4(vec3(.52,.40,1.)*pow(1.-h,1.6)*f*f*.34*uK,1.); }' })); beam.position.set(0, top + 2.3, -2.0); beam.renderOrder = 4; yard.add(beam);
  // ——— لوح الحكمة (على الشاشات العريضة)
  const side = new THREE.Group(); yard.add(side); const ez = new Kit(); easel(ez, 0, 2.1, 0, 1.9); side.add(ez.build());
  const bd = board(2.9, 1.8, BOARD[0]); bd.position.set(0, 2.15, 0); side.add(bd); side.position.set(6.5, 0, 0.4); side.rotation.y = -0.5; side.scale.setScalar(0.86);
  // ——— التمثالان على قاعدتيهما، والحبال
  const him = statue('pullM', { size: 3.75 }), her = statue('pullF', { size: 3.7 }), figs = [him, her], stands = figs.map(() => { const p = new Kit(); plinth(p, 0, 0, 1.02, 0.44); const g = p.build(); yard.add(g); return g; }); yard.add(him.root, her.root);
  const strand = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 150 }, (_, i) => V(Math.cos(i * 1.1) * 0.02, i / 149, Math.sin(i * 1.1) * 0.02))), 420, 0.021, 5), cable = () => { const c = new THREE.Group(), a = new THREE.Mesh(strand, M.thread), b = new THREE.Mesh(strand, M.thread); b.rotation.y = Math.PI; a.castShadow = true; c.add(a, b); yard.add(c); return c; };
  const lines = figs.map((f) => ({ f, up: cable(), mid: cable(), tail: cable(), hang: cable() }));
  // ——— مكعبات الافتتاح: قطع بلاتين ولؤلؤ وبنفسجي تصطفّ فتكتب الاسم
  const word = new THREE.Group(); group.add(word); const solid = wordmark(); word.add(solid);
  const cubes = new THREE.InstancedMesh(geo.box(WORD.s * 0.94, WORD.s * 0.94, 0.11, 0.005), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.55, emissive: 0x8048d8, emissiveIntensity: 0.16, fog: false }), N); cubes.frustumCulled = false; cubes.castShadow = true; word.add(cubes);
  const rand = rng(41), col = new THREE.Color(), tones = [0xffffff, 0xf6f0ff, 0xe5dbf2, 0xc0a4e6, 0x9050e0, 0x55209a], from = [], orbit = [], spin = [], delay = [];
  WORD.cells.forEach(([x, y], i) => {
    // مدار منتظم على حلقات متوازية لا نثر عشوائي: حركة هندسية هادئة
    const lane = i % 5, a = (i / N) * Math.PI * 10 + lane * 0.4, r = 1.7 + lane * 0.62 + rand() * 0.12; from.push(V(Math.cos(a) * r, Math.sin(a) * r * 0.5, -1.6 + lane * 0.75)); orbit.push([a, 0.55 + lane * 0.07]); spin.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 1.6 - 0.8, a, rand() * 0.8 - 0.4)));
    delay.push((1 - (x - X0) / WORD_W) * 0.44 + ((y - Y0) / WORD_H) * 0.06 + rand() * 0.03); // تُكتب من اليمين إلى اليسار
    cubes.setColorAt(i, col.set(tones[(rand() * tones.length) | 0]));
  });
  const state = { gather: 1, melt: 1, lift: 1, cast: 1, burst: 0 }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), id = new THREE.Quaternion(), p = V(), o = V(), s = V(), a = V(), b = V(), c2 = V(), up = V(0, 1, 0), d = V();
  const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const span = (c, x, y, th = 1) => { d.copy(y).sub(x); c.position.copy(x); c.scale.set(th, d.length(), th); c.quaternion.setFromUnitVectors(up, d.normalize()); };
  let half = 8, tall = false, scale = 2, base = 6, bx = 3.6, n = 0, bq = 0, leaf = 0;
  const speak = (f) => ({ object: f.root, tap() { f.tap(); return { say: WORDS[n++ % WORDS.length], at: f.root, sound: 'gather' }; } });
  const pickers = [{ object: solid, tap() { state.burst = 1; return { sound: 'gather' }; } }, speak(him), speak(her), { object: side, tap() { bq = (bq + 1) % BOARD.length; bd.userData.paint(BOARD[bq]); return { sound: 'chalk' }; } }, { object: book, tap() { leaf = 1; return { sound: 'page' }; } }];
  return {
    group, state, pickers,
    layout(h, portrait) {
      half = h; tall = portrait; scale = portrait ? Math.min(2.35, (h * 1.86) / WORD_W) : Math.min(2.5, (h * 1.08) / WORD_W); base = portrait ? 6.6 : 6.55; word.scale.setScalar(scale); word.position.x = 0;
      const ys = portrait ? 0.92 : 1; yard.scale.setScalar(ys); bx = portrait ? Math.min(3.2, (h * 0.7) / ys) : 4.1;
      figs.forEach((f, i) => { const sx = i ? -1 : 1; f.root.position.set(sx * bx, 0.62, 2.1); f.root.rotation.y = -sx * (portrait ? 1.02 : 1.12); stands[i].position.set(sx * bx, 0.2, 2.1); });
      side.visible = !portrait;
    },
    update(t, dt, pointer) {
      if (state.burst > 0) state.burst = Math.max(0, state.burst - dt * 0.36);
      const bu = state.burst > 0 ? Math.sin(Math.min(1, state.burst) * Math.PI) : 0, melt = state.burst > 0 ? Math.max(0, 1 - bu * 6) : state.melt, live = melt < 0.999;
      cubes.visible = live; solid.visible = melt > 0.001; solid.scale.set(1, 1, Math.max(0.001, melt)); solid.userData.sweep.value = 3.4 - ((t * 0.16) % 1) * 11;
      if (live) {
        const zoom = 1 / scale * 2.1;
        for (let i = 0; i < N; i++) {
          const c = WORD.cells[i], g = state.gather * 1.5 - delay[i], u = smooth(g), or = orbit[i], ang = or[0] + t * 0.42 * or[1];
          p.set(c[0] - CX, c[1] - CY, 0.02); const r = Math.hypot(from[i].x, from[i].y * 2) * zoom; o.set(Math.cos(ang) * r, Math.sin(ang) * r * 0.42, (from[i].z + Math.sin(ang) * 1.1) * zoom);
          o.lerp(p, u); if (bu) o.addScaledVector(d.set((c[0] - CX) * 0.16, (c[1] - CY) * 0.5, from[i].z * 0.5), bu);
          q.copy(spin[i]).slerp(id, Math.min(1, u * 1.1)); if (bu) q.slerp(spin[i], bu * 0.35);
          m.compose(o, q, s.setScalar((0.86 + 0.14 * u) * (1 - melt * 0.55))); cubes.setMatrixAt(i, m);
        }
        cubes.instanceMatrix.needsUpdate = true;
      }
      const cast = smooth(state.cast), tug = Math.pow(Math.max(0, Math.sin(t * 0.9)), 3) * state.lift;
      word.position.y = base - (1 - state.lift) * (tall ? 1.05 : 1.35) + tug * 0.07; word.position.z = 2.2; word.rotation.y = pointer.x * 0.08; word.rotation.x = -pointer.y * 0.03 - 0.02;
      figs.forEach((f, i) => { f.root.visible = state.cast > 0.01; stands[i].visible = f.root.visible; f.root.position.y = 0.62 - (1 - cast) * 4.6; stands[i].position.y = 0.2 - (1 - cast) * 0.7; f.body.rotation.x = -0.012 - tug * 0.022; f.update(dt); });
      yard.updateMatrixWorld(true); word.updateMatrixWorld(true);
      // الحبل: من يد التمثال صعوداً فوق الكلمة، ثم نزولاً إلى طرفها. الشدّ يرفع الاسم.
      lines.forEach(({ f, up: u, mid, tail, hang }, i) => {
        const on = state.cast > 0.92 && f.at('grip', a); u.visible = mid.visible = tail.visible = hang.visible = !!on; if (!on) return; const sx = i ? -1 : 1; yard.worldToLocal(a); f.at('low', b); yard.worldToLocal(b);
        span(mid, b, a, 1.05); c2.set(sx * (bx - (tall ? 0.5 : 0.9)), 13.5, -2.4); span(u, a, c2, 1.05); span(tail, c2.set(b.x + sx * 0.42, 0.66, b.z + 0.3), b, 1.05);
        a.set(sx * WORD_W * (sx > 0 ? 0.405 : 0.365), WORD_H * (sx > 0 ? 0.42 : 0.1), 0.02); word.localToWorld(a); yard.worldToLocal(a); span(hang, a, c2.set(a.x + sx * 0.1, 13.5, 0.6), 0.8);
      });
      if (leaf > 0) leaf = Math.max(0, leaf - dt * 0.6); book.rotation.y = leaf * leaf * Math.PI * 2; book.position.y = top + 0.42 + Math.sin(t * 0.7) * 0.03; beam.material.uniforms.uK.value = 0.85 + Math.sin(t * 0.7) * 0.15 + leaf;
      back.position.x = -pointer.x * 0.15;
    },
  };
}
