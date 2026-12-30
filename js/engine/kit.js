import * as THREE from '../../vendor/three.bundle.min.js';
import { M } from './materials.js';

const { RoundedBoxGeometry, mergeGeometries } = THREE;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const geo = {
  box: (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)),
  slab: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (a, b, h, s = 32, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open),
  sphere: (r, s = 28) => new THREE.SphereGeometry(r, s, Math.max(8, Math.round(s * 0.65))),
  torus: (R, r, a = 64, b = 10, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, b, a, arc),
  tube: (pts, r, s = 64, n = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), s, r, n, closed),
  lathe: (pts, s = 40) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s),
  extrude: (shape, depth, bevel = 0.03, seg = 12) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg });
    g.translate(0, 0, -depth / 2); return g;
  },
  octa: (r) => new THREE.OctahedronGeometry(r),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  cone: (r, h, s = 32) => new THREE.ConeGeometry(r, h, s),
};

// يجمع القطع الثابتة ذات الخامة الواحدة في Mesh واحد لتقليل Draw Calls.
export class Kit {
  constructor() { this.parts = new Map(); }
  add(mat, geometry, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const scale = Array.isArray(s) ? V(...s) : V(s, s, s);
    g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), scale));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  rod(mat, a, b, r = 0.03, seg = 12) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    return this.add(mat, geo.cyl(r, r, d.length(), seg), A.add(B).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]);
  }
  build(shadow = true) {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const mat = typeof key === 'string' ? M[key] : key;
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
      list.forEach((g) => g.dispose());
      const solid = !mat.transparent && !mat.isMeshBasicMaterial;
      mesh.castShadow = shadow && solid; mesh.receiveShadow = solid;
      if (mat.transparent) mesh.renderOrder = 3;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}

// يحرر هندسة المجموعة وأي خامة أنشئت لها حصراً (الخامات المشتركة تبقى).
const shared = new Set(Object.values(M));
export function disposeGroup(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const m of [].concat(o.material || [])) if (!shared.has(m)) { m.map?.dispose(); m.dispose(); }
  });
  root.removeFromParent();
}

// يحوّل أوامر الحروف المخزنة إلى أشكال قابلة للبثق.
export function glyphShapes(glyph) {
  const path = new THREE.ShapePath();
  for (const [op, ...a] of glyph.c) {
    if (op === 'M') path.moveTo(...a);
    else if (op === 'L') path.lineTo(...a);
    else if (op === 'Q') path.quadraticCurveTo(...a);
    else if (op === 'C') path.bezierCurveTo(...a);
  }
  return path.toShapes(false);
}

// قوس مدبب بفتحة، مستوحى من العمارة العراقية.
export function archShape(w, h, t, spring) {
  const curve = (s, hw, top, sp) => {
    s.lineTo(-hw, sp);
    s.quadraticCurveTo(-hw, sp + (top - sp) * 0.62, 0, top);
    s.quadraticCurveTo(hw, sp + (top - sp) * 0.62, hw, sp);
    s.lineTo(hw, 0);
  };
  const o = new THREE.Shape(); o.moveTo(-w / 2, 0);
  curve(o, w / 2, h, spring);
  o.lineTo(w / 2 - t, 0);
  const iw = w / 2 - t, it = h - t * 1.25;
  o.lineTo(iw, spring);
  o.quadraticCurveTo(iw, spring + (it - spring) * 0.62, 0, it);
  o.quadraticCurveTo(-iw, spring + (it - spring) * 0.62, -iw, spring);
  o.lineTo(-iw, 0); o.closePath();
  return o;
}
export function archPanel(w, h, spring) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, spring);
  s.quadraticCurveTo(-w / 2, spring + (h - spring) * 0.62, 0, h);
  s.quadraticCurveTo(w / 2, spring + (h - spring) * 0.62, w / 2, spring);
  s.lineTo(w / 2, 0); s.closePath(); return s;
}
export const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
