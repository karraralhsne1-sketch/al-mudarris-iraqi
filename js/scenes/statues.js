import * as THREE from '../../vendor/three.bundle.min.js';
import { M } from '../engine/materials.js';
import { Kit, V, geo } from '../engine/kit.js';

/* تماثيل الطلبة: منحوتات رخامية بنسب واقعية (لا شخصيات كرتونية)، نُحتت بمعادلات مسافة لهذا الموقع وحُفظت مضغوطة.
   كل ملف: طول الترويسة، ترويسة JSON، مواضع int16، نواظم int8، فهارس uint16. */
const cache = new Map();
export function loadStatue(name) {
  if (!cache.has(name)) cache.set(name, fetch(new URL(`../../assets/statues/${name}.bin`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`تعذر تحميل ${name}`); return r.arrayBuffer(); }).then((b) => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, o, h.v * 4), 4, true)); o += h.v * 8;
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o, h.v * 4), 4, true)); o += h.v * 4; g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, h.f * 3), 1));
    g.boundingSphere = new THREE.Sphere(V(0, 1 / h.scale, 0), 1.25 / h.scale); g.boundingBox = new THREE.Box3(V(-0.62, 0, -0.72).divideScalar(h.scale), V(0.62, 2.14, 0.62).divideScalar(h.scale)); return { g, h };
  })); return cache.get(name);
}
// لمعة ضوء تمر على الرخام عند اللمس، وحافة بنفسجية تفصل التمثال عن الخلفية.
function skin() {
  const m = M.statue.clone(), base = M.statue.onBeforeCompile; m.userData.t = { value: -1 };
  m.onBeforeCompile = (s) => { base(s); s.uniforms.uT = m.userData.t; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vY; void main() { vY = position.y;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vY; uniform float uT; void main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float fr = pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.); totalEmissiveRadiance += vec3(.30,.18,.72)*fr*.55 + vec3(.55,.42,1.)*smoothstep(.09,.0,abs(vY-uT))*.9;'); };
  m.customProgramCacheKey = () => `statue${M.statue.customProgramCacheKey()}`; return m;
}
function headgear(h) {
  const k = new Kit(); k.add('royal', geo.lathe([[0.104, -0.012], [0.106, 0.02], [0.094, 0.062], [0.06, 0.09], [0.001, 0.1]], 32)).add('trim', geo.torus(0.106, 0.0035, 40, 6), [0, -0.008, 0], [Math.PI / 2, 0, 0]);
  k.add('royal', geo.box(0.29, 0.012, 0.29, 0.004), [0, 0.1, 0], [0, Math.PI / 4, 0]).add('trim', geo.sphere(0.011, 12), [0, 0.112, 0]);
  k.add('trim', geo.tube([V(0, 0.111, 0), V(0.09, 0.112, 0.05), V(0.158, 0.1, 0.09), V(0.163, 0.02, 0.094)], 0.0032, 26, 6)).add('trim', geo.cone(0.011, 0.055, 12), [0.163, -0.01, 0.094]);
  const g = new THREE.Group(), c = k.build(); c.position.set(0, 0.052, -0.018); g.add(c); g.position.set(...h.cap); g.rotation.set(h.pitch || 0, h.yaw || 0, 0, 'YXZ'); return g;
}
function diploma(h) {
  const k = new Kit(); k.add('paper', geo.cyl(0.026, 0.026, 0.36, 20), [0, 0, 0], [0, 0, Math.PI / 2]).add('royal', geo.cyl(0.0285, 0.0285, 0.045, 20), [0.05, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.18, 0.18]) k.add('trim', geo.torus(0.024, 0.004, 20, 6), [x, 0, 0], [0, Math.PI / 2, 0]); const g = k.build(); g.position.set(...h.scroll); g.rotation.set(0, 0, 0.35 * Math.sign(h.scroll[0])); return g;
}
// يعيد مجموعة تمتلئ عند وصول الملف. size: طول التمثال بوحدات المشهد.
export function statue(name, { size = 3.9, cap = true, onReady } = {}) {
  const root = new THREE.Group(), body = new THREE.Group(), mat = skin(), s = { root, body, mat, h: null, sweep: 0, k: size / 1.8 }; root.add(body); body.scale.setScalar(s.k);
  s.ready = loadStatue(name).then(({ g, h }) => {
    s.h = h; const m = new THREE.Mesh(g, mat); m.scale.setScalar(h.scale); m.castShadow = m.receiveShadow = true; body.add(m); if (cap) body.add(headgear(h)); if (h.scroll) body.add(diploma(h)); onReady?.(s); dispatchEvent(new Event('shid:scene')); return s;
  }).catch((e) => { console.warn(e.message); return s; });
  s.tap = () => { s.sweep = 1; };
  s.at = (key, out) => (s.h ? body.localToWorld(out.set(...s.h[key])) : null);
  s.update = (dt) => { if (s.sweep > 0) s.sweep = Math.max(0, s.sweep - dt * 0.7); mat.userData.t.value = s.sweep > 0 ? (1 - s.sweep) * 1.2 - 0.05 : -1; };
  return s;
}
// قاعدة تمثال رخامية بطوق بلاتيني.
export function plinth(kit, x, z, r = 0.95, h = 0.42) {
  kit.add('stoneDark', geo.cyl(r, r * 1.03, h, 8), [x, h / 2, z], [0, Math.PI / 8, 0]).add('stone', geo.cyl(r * 1.1, r * 1.14, 0.1, 8), [x, 0.05, z], [0, Math.PI / 8, 0]).add('trim', geo.cyl(r * 1.012, r * 1.012, 0.028, 8), [x, h - 0.06, z], [0, Math.PI / 8, 0]);
}
// حِكم قصيرة رصينة تظهر عند لمس التمثال.
export const WORDS = ['من جدّ وجد، ومن زرع حصد.', 'شدّ حيلك، فالقمة لمن يصعدها.', 'العلم نور، والاجتهاد طريقه.', 'خطوة ثابتة كل يوم تصنع الفارق.', 'ما نيل المطالب بالتمني.', 'الإتقان عادة، لا مصادفة.', 'على قدر أهل العزم تأتي العزائم.', 'راجع اليوم، تطمئن غداً.'];
