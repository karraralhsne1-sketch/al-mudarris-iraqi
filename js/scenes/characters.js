import * as THREE from '../../vendor/three.bundle.min.js';
import { V, geo } from '../engine/kit.js';

// «حيل» و«شدّة»: طالبان عراقيان بالزي المدرسي. رسم كرتوني بخامة واحدة وألوان على الرؤوس وحد خارجي داكن.
const ramp = new THREE.DataTexture(new Uint8Array([105, 175, 228, 255]), 4, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
toon.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(min(outgoingLight, diffuseColor.rgb * 1.3 + 0.015), diffuseColor.rgb * 1.08, 0.55);\n#include <opaque_fragment>'); };
const line = new THREE.MeshBasicMaterial({ color: 0x240552, side: THREE.BackSide });
line.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.022;'); };

const C = { skin: 0xf0b896, skin2: 0xe5a582, hair: 0x2b1636, white: 0xffffff, shirt: 0xf7f3ff, navy: 0x4a1fb8, purple: 0x7b2ff0, lilac: 0xc9a4ff, shoe: 0x24103f, pink: 0xf59ab5, eye: 0x2a1240, mouth: 0x8e2550, sock: 0xffffff };

class Toon {
  constructor() { this.parts = []; }
  add(color, geometry, p = [0, 0, 0], r = [0, 0, 0], s = 1, outline = true) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(); geometry.dispose(); g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1');
    g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? V(...s) : V(s, s, s)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push([g, outline]); return this;
  }
  build(parent, pos = [0, 0, 0]) {
    const o = new THREE.Group(); o.position.set(...pos); parent.add(o);
    const m = new THREE.Mesh(THREE.mergeGeometries(this.parts.map(([g]) => g)), toon); m.castShadow = true; o.add(m);
    const l = this.parts.filter(([, q]) => q).map(([g]) => g); if (l.length) o.add(new THREE.Mesh(THREE.mergeGeometries(l), line));
    return o;
  }
}
const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 5, 14);

function head(girl) {
  const k = new Toon();
  k.add(C.skin, geo.sphere(0.6, 30), [0, 0.56, 0], [0, 0, 0], [1, 0.94, 0.94]).add(C.skin, geo.sphere(0.12, 14), [-0.6, 0.5, 0]).add(C.skin, geo.sphere(0.12, 14), [0.6, 0.5, 0]);
  k.add(C.hair, new THREE.SphereGeometry(0.645, 30, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), [0, 0.6, -0.045], [-0.42, 0, 0], [1.01, 0.98, 1]);
  if (girl) { // غرّة وضفيرتان وشرائط بيضاء
    for (const [x, y, r, z] of [[-0.3, 0.98, 0.5, 0.42], [0.02, 1.04, 0, 0.45], [0.32, 0.97, -0.5, 0.41]]) k.add(C.hair, geo.sphere(0.2, 16), [x, y, z], [0, 0, r], [1.15, 0.55, 0.62]);
    for (const s of [-1, 1]) {
      [[0.66, 0.42, 0.16], [0.74, 0.2, 0.15], [0.77, -0.02, 0.135], [0.76, -0.22, 0.11]].forEach(([x, y, r]) => k.add(C.hair, geo.sphere(r, 16), [s * x, y, -0.12]));
      for (const q of [-1, 1]) k.add(C.white, geo.sphere(0.17, 14), [s * 0.7 + q * 0.15, 0.68 + q * s * 0.02, -0.04], [0, 0, q * 0.5], [1.05, 0.72, 0.42]); k.add(C.lilac, geo.sphere(0.075, 12), [s * 0.7, 0.66, 0.02]);
    }
  } else { for (const [x, y, z, r] of [[-0.34, 1.02, 0.34, 0.2], [-0.12, 1.12, 0.38, 0.22], [0.14, 1.12, 0.38, 0.21], [0.36, 1.0, 0.32, 0.18]]) k.add(C.hair, geo.sphere(r, 14), [x, y, z], [0.3, 0, -x], [1.1, 0.72, 0.75]); for (const s of [-1, 1]) k.add(C.hair, geo.box(0.1, 0.26, 0.2, 0.04), [s * 0.59, 0.62, 0.1]); }
  for (const s of [-1, 1]) {
    k.add(C.white, geo.sphere(0.15, 20), [s * 0.215, 0.56, 0.475], [0, s * 0.35, 0], [0.86, 1.12, 0.4], false).add(C.eye, geo.sphere(0.1, 18), [s * 0.205, 0.55, 0.53], [0, s * 0.35, 0], [0.86, 1.18, 0.35], false).add(C.white, geo.sphere(0.034, 10), [s * 0.205 + 0.03, 0.605, 0.568], [0, 0, 0], 1, false);
    k.add(C.hair, cap(0.024, 0.14), [s * 0.22, 0.78, 0.5], [0.2, 0, Math.PI / 2 + s * -0.12], 1, false).add(C.pink, geo.sphere(0.09, 14), [s * 0.385, 0.385, 0.42], [0, s * 0.7, 0], [1, 0.62, 0.25], false);
    if (girl) k.add(C.eye, cap(0.014, 0.07), [s * 0.335, 0.635, 0.47], [0, 0, s * -0.9], 1, false);
  }
  k.add(C.skin2, geo.sphere(0.05, 12), [0, 0.45, 0.57], [0, 0, 0], [1, 0.8, 0.7], false);
  const smile = new THREE.Shape(); smile.moveTo(-0.13, 0); smile.quadraticCurveTo(0, -0.03, 0.13, 0); smile.quadraticCurveTo(0.1, -0.15, 0, -0.155); smile.quadraticCurveTo(-0.1, -0.15, -0.13, 0);
  k.add(C.mouth, geo.extrude(smile, 0.03, 0.008, 8), [0, 0.33, 0.535], [0.16, 0, 0], 1, false).add(C.white, geo.box(0.17, 0.034, 0.03, 0.01), [0, 0.312, 0.55], [0.16, 0, 0], 1, false);
  return k;
}

export function createCharacter(kind = 'boy', { cap: grad = false, bag = true } = {}) {
  const girl = kind === 'girl', root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = 0.86;
  const t = new Toon();
  if (girl) {
    t.add(C.shirt, geo.lathe([[0.01, 0.78], [0.2, 0.76], [0.31, 0.62], [0.32, 0.3], [0.3, 0.1]], 28)).add(C.navy, geo.lathe([[0.01, 0.52], [0.29, 0.5], [0.335, 0.3], [0.33, 0.12], [0.52, -0.3], [0.5, -0.33], [0.01, -0.28]], 32));
    for (const s of [-1, 1]) t.add(C.navy, geo.box(0.1, 0.4, 0.05, 0.02), [s * 0.16, 0.58, 0.255], [-0.42, 0, 0], 1, false).add(C.white, geo.box(0.2, 0.09, 0.06, 0.02), [s * 0.11, 0.7, 0.23], [0.5, 0, s * -0.5], 1, false);
    t.add(C.lilac, geo.torus(0.335, 0.03, 32, 8), [0, 0.13, 0], [Math.PI / 2, 0, 0], 1, false);
  } else {
    t.add(C.shirt, geo.lathe([[0.01, 0.78], [0.2, 0.76], [0.33, 0.62], [0.35, 0.3], [0.33, 0.02], [0.01, 0]], 28)).add(C.navy, geo.lathe([[0.01, 0.1], [0.345, 0.08], [0.34, -0.1], [0.01, -0.14]], 28)).add(C.lilac, geo.box(0.12, 0.08, 0.05, 0.02), [0, 0.05, 0.34], [0, 0, 0], 1, false);
    for (const s of [-1, 1]) t.add(C.white, geo.box(0.21, 0.09, 0.06, 0.02), [s * 0.11, 0.7, 0.24], [0.5, 0, s * -0.5], 1, false); for (const y of [0.52, 0.36, 0.2]) t.add(C.lilac, geo.sphere(0.024, 8), [0, y, 0.345], [0, 0, 0], 1, false);
  }
  if (bag) { t.add(C.purple, geo.box(0.56, 0.66, 0.3, 0.12), [0, 0.38, -0.42]).add(C.lilac, geo.box(0.4, 0.28, 0.1, 0.05), [0, 0.26, -0.58]); for (const s of [-1, 1]) t.add(C.purple, geo.torus(0.24, 0.035, 20, 8, Math.PI), [s * 0.23, 0.5, -0.04], [0, Math.PI / 2, 0], [1.25, 1, 1], false); }
  const torso = t.build(body);
  const neck = new THREE.Group(); neck.position.y = 0.72; body.add(neck); const hd = head(girl);
  if (grad) hd.add(C.navy, geo.cyl(0.5, 0.56, 0.26, 32), [0, 1.16, -0.06]).add(C.purple, geo.box(1.36, 0.07, 1.36, 0.02), [0, 1.32, -0.06], [0, Math.PI / 4, 0]).add(C.white, geo.cyl(0.02, 0.02, 0.42, 8), [0.86, 1.12, 0.05], [0, 0, 0], 1, false).add(C.white, geo.cone(0.07, 0.2, 10), [0.86, 0.88, 0.05], [0, 0, 0], 1, false);
  hd.build(neck);
  const arm = (s) => { const k = new Toon(); k.add(C.shirt, cap(0.115, 0.2), [0, -0.14, 0]).add(C.skin, cap(0.085, 0.24), [0, -0.42, 0]).add(C.skin, geo.sphere(0.13, 16), [0, -0.64, 0]).add(C.white, geo.torus(0.112, 0.022, 20, 8), [0, -0.27, 0], [Math.PI / 2, 0, 0], 1, false); const g = k.build(body, [s * 0.38, 0.6, 0]); g.rotation.order = 'YXZ'; return g; };
  const leg = (s) => { const k = new Toon(); if (girl) k.add(C.skin, cap(0.1, 0.2), [0, -0.2, 0]).add(C.sock, geo.cyl(0.108, 0.1, 0.28, 18), [0, -0.52, 0]); else k.add(C.navy, geo.cyl(0.15, 0.13, 0.62, 18), [0, -0.3, 0]); k.add(C.shoe, geo.sphere(0.17, 18), [0, -0.74, 0.07], [0, 0, 0], [0.86, 0.62, 1.32]).add(C.white, geo.box(0.24, 0.05, 0.4, 0.02), [0, -0.835, 0.07], [0, 0, 0], 1, false); return k.build(body, [s * 0.17, 0, 0]); };
  const L = arm(-1), R = arm(1), A = leg(-1), B = leg(1);
  const st = { pose: 'idle', jump: 0, seed: girl ? 1.7 : 0, side: 1, k: 1 };
  // كل وضعية تعطي أهدافاً، والحركة تنتقل إليها بنعومة فلا يقفز المفصل
  const P = {
    idle: (t) => ({ L: [0.08, 0, -0.16 - Math.sin(t * 1.6) * 0.04], R: [0.08, 0, 0.16 + Math.sin(t * 1.6) * 0.04], b: [0, 0, 0], n: [Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.6) * 0.2, 0], a: [0, 0], y: Math.abs(Math.sin(t * 1.6)) * 0.02 }),
    wave: (t) => ({ L: [0.1, 0, -0.18], R: [0, 0, 2.55 + Math.sin(t * 7) * 0.32], b: [0, 0, 0.05], n: [0, 0.1, 0.1 + Math.sin(t * 2) * 0.05], a: [0, 0], y: Math.abs(Math.sin(t * 3)) * 0.05 }),
    pull: (t) => { const p = Math.pow(Math.max(0, Math.sin(t * 2.1)), 2); return { L: [-1.5 - p * 0.12, 0, 0.3], R: [-1.5 - p * 0.12, 0, -0.3], b: [-0.3 - p * 0.16, 0, 0], n: [0.1 + p * 0.12, 0, Math.sin(t * 2.1) * 0.04], a: [-0.62 - p * 0.05, 0.12 - p * 0.08], y: -0.1 - p * 0.05 }; },
    cheer: (t) => ({ L: [0, 0, -2.6 + Math.sin(t * 6) * 0.2], R: [0, 0, 2.6 - Math.sin(t * 6) * 0.2], b: [0, Math.sin(t * 3) * 0.12, 0], n: [-0.12, 0, Math.sin(t * 6) * 0.06], a: [0, 0], y: Math.abs(Math.sin(t * 4.4)) * 0.24 }),
    think: (t) => ({ L: [-0.9, 0, 0.55], R: [-2.1, 0, -0.42], b: [0.04, 0, 0], n: [0.06, -0.22 + Math.sin(t * 0.7) * 0.14, 0.12], a: [0, 0], y: 0 }),
    read: (t) => ({ L: [-1.15, 0, 0.32], R: [-1.15 + Math.max(0, Math.sin(t * 0.8) - 0.92) * 5, 0, -0.32], b: [0.05, 0, 0], n: [0.3 + Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.5) * 0.12, 0], a: [0, 0], y: 0 }),
    sit: (t) => ({ L: [-1.2, 0, 0.3], R: [-1.25 + Math.sin(t * 5) * 0.05, Math.sin(t * 2.4) * 0.12, -0.3], b: [0.1, 0, 0], n: [0.24, Math.sin(t * 0.7) * 0.16, Math.sin(t * 1.2) * 0.04], a: [-1.5, -1.5], y: 0 }),
    talk: (t) => ({ L: [-0.5, 0, -0.5 + Math.sin(t * 2.4) * 0.18], R: [-2.0, 0, -0.5], b: [0, Math.sin(t * 0.9) * 0.12, 0], n: [Math.sin(t * 5) * 0.04, Math.sin(t * 0.9) * 0.18, 0], a: [0, 0], y: 0 }),
  };
  const mix = (o, v, e) => { o.x += (v[0] - o.x) * e; o.y += (v[1] - o.y) * e; o.z += (v[2] - o.z) * e; };
  const hand = V();
  return {
    root, body, torso, state: st, kind,
    set pose(p) { st.pose = p; }, get pose() { return st.pose; },
    react() { st.jump = 1; },
    // موضع قبضة اليد في فضاء معيّن، لربط الحبل بها
    grip(space, out = hand) { out.set(0, -0.66, 0); R.localToWorld(out); const q = V(0, -0.66, 0); L.localToWorld(q); out.add(q).multiplyScalar(0.5); return space ? space.worldToLocal(out) : out; },
    update(t, dt) {
      const e = 1 - Math.exp(-dt * 9), v = (P[st.jump > 0 ? 'cheer' : st.pose] || P.idle)(t + st.seed); mix(L.rotation, v.L, e); mix(R.rotation, v.R, e); mix(body.rotation, v.b, e); mix(neck.rotation, v.n, e);
      A.rotation.x += (v.a[0] - A.rotation.x) * e; B.rotation.x += (v.a[1] - B.rotation.x) * e;
      let y = v.y; if (st.jump > 0) { st.jump = Math.max(0, st.jump - dt * 0.85); y += Math.abs(Math.sin(st.jump * Math.PI * 2)) * 0.62; }
      body.position.y += (0.86 + y - body.position.y) * Math.min(1, e * 2.2); const s = 1 + Math.sin(t * 2 + st.seed) * 0.008; torso.scale.set(1 / s, s, 1 / s);
    },
  };
}
export const CHEERS = ['شدّ حيلك، إنت كدها!', 'ها بطل؟ يلا نكمل.', 'خطوة خطوة ونوصل.', 'صفحة وحدة هسه أحسن من عشرة باچر.', 'عفية عليك!', 'اليوم نغلبها لهالمادة.', 'اشرب ماي وارجعلنا.', 'الغلط يعلّمك، لا توقف.', 'رتّب وقتك والباقي سهل.', 'كلنا وياك، شد حيلك!'];
