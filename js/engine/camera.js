import * as THREE from '../../vendor/three.bundle.min.js';
import { V } from './kit.js';

// الكاميرا لها حالة أساس تُحسب من الرحلة، ثم تضاف إليها حركة المؤشر كإزاحة مستقلة (لا تتراكم).
export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 160);
    this.pos = V(); this.look = V(0, 3, 0); this.shift = [0, 0]; this.roll = 0; this.fovKick = 0; this.scroll = 0;
    this._l = V(); this._d = V(); this._r = V();
  }
  resize(w, h, portrait) { this.w = w; this.h = h; this.camera.aspect = w / h; this.baseFov = portrait ? 48 : 36; }
  snap(view) { this.pos.set(...view.pos); this.look.set(...view.look); this.shift = [...view.shift]; this.roll = 0; this.fovKick = 0; }

  // يعيد دالة تحدّث الكاميرا لأي تقدم 0..1 بين الموضع الحالي والوجهة.
  plan(from, to) {
    const p0 = this.pos.clone(), l0 = this.look.clone(), s0 = [...this.shift], p1 = V(...to.pos), l1 = V(...to.look);
    const d0 = l0.clone().sub(p0), d1 = l1.clone().sub(p1), L0 = d0.length(), L1 = d1.length(); d0.normalize(); d1.normalize();
    const dx = p1.x - p0.x, dist = Math.abs(dx), far = Math.min(1, dist / 30), sign = Math.sign(dx) || 0;
    let curve = null;
    if (from?.room !== to.room) {
      const door = to.room ? to.x : from.x;
      const mids = [V(door, 4, -2), V(door, 3.7, -13), V(door, 3.8, -34)]; if (from?.room) mids.reverse();
      curve = new THREE.CatmullRomCurve3([p0, ...mids, p1], false, 'centripetal');
    }
    const q = new THREE.Quaternion(), up = V(0, 1, 0), dir = V();
    return (u) => {
      const bell = Math.sin(Math.PI * u);
      if (curve) {
        curve.getPointAt(u, this.pos);
        const back = from?.room; dir.copy(d0).lerp(d1, u);
        const ahead = V(0, -0.02, -1); // ننظر دائماً إلى العمق حتى عند الرجوع (تراجع سينمائي)
        dir.lerp(ahead, bell * (back ? 0.85 : 0.95)).normalize();
      } else {
        this.pos.lerpVectors(p0, p1, u);
        this.pos.z -= bell * far * Math.max(0, Math.min(p0.z, p1.z) - 9.6); this.pos.y += bell * (far * 0.35 + (dist < 1 ? 0.35 : 0));
        dir.copy(d0).lerp(d1, u).normalize();
        q.setFromAxisAngle(up, -sign * far * 0.95 * Math.pow(bell, 0.85)); dir.applyQuaternion(q);
      }
      this.look.copy(this.pos).addScaledVector(dir, L0 + (L1 - L0) * u);
      this.shift[0] = s0[0] + (to.shift[0] - s0[0]) * u; this.shift[1] = s0[1] + (to.shift[1] - s0[1]) * u;
      this.shift[0] *= 1 - 0.75 * bell * far; this.shift[1] *= 1 - 0.75 * bell * far;
      this.roll = -sign * bell * far * 0.045; this.fovKick = bell * (curve ? 12 : far * 9);
    };
  }
  apply(t, pointer, still) {
    const c = this.camera, d = this._d.copy(this.look).sub(this.pos), r = this._r.crossVectors(d, c.up).normalize();
    c.position.copy(this.pos);
    if (!still) { c.position.addScaledVector(r, pointer.x * 0.42 + Math.sin(t * 0.21) * 0.1); c.position.y += -pointer.y * 0.26 + Math.sin(t * 0.33) * 0.05; }
    c.position.y += this.scroll;
    c.lookAt(this._l.copy(this.look).setY(this.look.y + this.scroll * 0.6)); if (this.roll) c.rotateZ(this.roll);
    c.fov = this.baseFov + this.fovKick;
    c.setViewOffset(this.w, this.h, this.shift[0] * this.w, this.shift[1] * this.h, this.w, this.h); // يستدعي updateProjectionMatrix
  }
}
