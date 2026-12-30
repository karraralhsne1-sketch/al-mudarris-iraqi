import * as THREE from '../../vendor/three.bundle.min.js';
import { V } from './kit.js';

export const PITCH = 0.6; // المسافة بين مركزي وصلتين متشابكتين طول كل منهما 1

const UP = V(0, 1, 0);

class Stadium extends THREE.Curve {
  getPoint(t, out = V()) {
    const half = 0.2, r = 0.2, P = 4 * half + 2 * Math.PI * r; let d = t * P;
    if (d < 2 * half) return out.set(-half + d, r, 0); d -= 2 * half;
    if (d < Math.PI * r) { const a = d / r; return out.set(half + r * Math.sin(a), r * Math.cos(a), 0); } d -= Math.PI * r;
    if (d < 2 * half) return out.set(half - d, -r, 0); d -= 2 * half;
    const a = d / r; return out.set(-half - r * Math.sin(a), -r * Math.cos(a), 0);
  }
}

// سلسلة حقيقية: وصلات بيضوية متعامدة بالتناوب، ترسم نافذة متحركة حول الكاميرا فقط.
export class Chain {
  constructor(points, { links, seg, scale = 1, material }) {
    this.scale = scale;
    this.count = links;
    this.curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    this.curve.arcLengthDivisions = points.length * 40;
    this.length = this.curve.getLength();
    this.total = Math.floor(this.length / (PITCH * scale));
    this.table = this.curve.getSpacedPoints(this.total + 1);
    this.mesh = new THREE.InstancedMesh(new THREE.TubeGeometry(new Stadium(), seg[0], 0.1, seg[1], true), material, links);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.head = 1; this.wave = 0; this.start = 0;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._r = new THREE.Quaternion();
    this._p = V(); this._a = V(); this._b = V(); this._t = V(); this._s = V(); this._x = V(1, 0, 0); this._y = V(); this._z = V();
  }
  nearest(p) {
    // بحث محلي حول آخر موضع، مع بحث شامل خشن عند القفزات الكبيرة
    let best = this.near ?? 0, bd = this.table[best].distanceToSquared(p);
    for (let i = 0; i < this.table.length; i += 6) { const d = this.table[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    for (let i = Math.max(0, best - 6); i < Math.min(this.table.length, best + 7); i++) { const d = this.table[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    return (this.near = best);
  }
  offset(i, time, out) {
    const w = this.wave;
    out.y += Math.sin(i * 0.21 + time * 0.7) * 0.05 + Math.sin(i * 0.34 - time * 9) * 0.34 * w;
    out.z += Math.cos(i * 0.17 + time * 0.5) * 0.05 + Math.cos(i * 0.27 - time * 7) * 0.26 * w;
    return out;
  }
  update(focus, time) {
    const n = this.nearest(focus), half = this.count >> 1, last = this.table.length - 2;
    const from = Math.max(0, Math.min(n - half, last - this.count));
    const visible = Math.min(last, this.head * last);
    let k = 0;
    for (let i = from; i < from + this.count && i <= visible; i++) {
      this.offset(i, time, this._a.copy(this.table[i]));
      this.offset(i + 1, time, this._b.copy(this.table[i + 1]));
      this._p.copy(this._a).add(this._b).multiplyScalar(0.5);
      this._t.copy(this._b).sub(this._a).normalize();
      this._z.crossVectors(this._t, UP).normalize(); this._y.crossVectors(this._z, this._t);
      this._q.setFromRotationMatrix(this._m.makeBasis(this._t, this._y, this._z));
      this._r.setFromAxisAngle(this._x, (i % 2) * Math.PI / 2 + 0.42);
      this._q.multiply(this._r);
      const grow = Math.min(1, visible - i); // الوصلة الأمامية تكبر عند دخولها
      this._s.setScalar(this.scale * grow);
      this.mesh.setMatrixAt(k++, this._m.compose(this._p, this._q, this._s));
    }
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
