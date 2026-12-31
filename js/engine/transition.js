import { STATIONS } from '../config.js';

const gsap = window.gsap;
// محرك الانتقالات: idle ← leaving ← travelling ← settling ← idle.
// أثناء الرحلة تُتجاهل الضغطات، أما زر الرجوع فيُحفظ آخر طلب منه ويُنفذ بعد الوصول.
export class TransitionEngine {
  constructor({ view, getExperience, resolve, onArrive, onStart, reduced }) {
    Object.assign(this, { view, getExperience, resolve, onArrive, onStart, reduced }); this.state = 'idle'; this.current = null; this.queued = null;
  }
  get busy() { return this.state !== 'idle'; }
  async go(hash, { first = false } = {}) {
    if (this.busy) { this.queued = hash; return; }
    const route = await this.resolve(hash);
    if (this.busy) { this.queued = hash; return; }
    if (this.current?.path === route.path && !first) return;
    const prev = this.current; this.current = route; this.setState(first ? 'settling' : 'leaving');
    try {
      const screenP = route.load().catch((e) => { console.error(e); return { title: 'شد حيلك', html: `<section class="col"><div class="empty"><b>تعذر فتح هذه الصفحة</b><p>تحقق من الاتصال ثم حدّث الصفحة.</p><a class="btn" href="#/">الرئيسية</a></div></section>` }; });
      if (first) { const s = await screenP; await this.mount(s, route); return; }
      const ix = (r) => STATIONS.findIndex((x) => x.id === r?.nav), dir = Math.sign(ix(route) - ix(prev)) || 1; // التقدم نحو اليسار
      // أقسام الصفحة الواحدة (مساحة الطالب، لوحة الإدارة) تتبدل فوراً بلا رحلة كاميرا
      if (prev?.shell && prev.shell === route.shell) { const s = await screenP; if (!this.reduced) await gsap.to(this.view, { opacity: 0, duration: 0.12 }); window.scrollTo(0, 0); await this.mount(s, route, 0); return; }
      this.onStart?.(route, prev);
      if (!this.reduced) await gsap.to(this.view, { x: dir * 70, opacity: 0, duration: 0.28, ease: 'power2.in' });
      this.view.innerHTML = ''; window.scrollTo(0, 0); this.setState('travelling');
      const screen = await screenP, exp = this.getExperience(); let shown = null; const reveal = () => { shown ||= this.mount(screen, route, dir); return shown; };
      if (exp) { let mid; const passed = new Promise((r) => { mid = r; }); const trip = exp.travel(route.view, { subject: route.subject, stage: route.stage, onMid: mid }); await passed; await new Promise((r) => setTimeout(r, this.reduced ? 0 : 260)); reveal(); await trip; }
      else reveal();
      await shown;
    } finally {
      this.setState('idle'); const q = this.queued; this.queued = null; if (q !== null && q !== undefined) this.go(q);
    }
  }
  reload() { if (!this.busy) return this.go(location.hash, { first: true }); return null; }
  async mount(screen, route, dir = 1) {
    const v = this.view; v.innerHTML = screen.html; document.title = screen.title.includes('شد حيلك') ? screen.title : `${screen.title} | شد حيلك`;
    this.onArrive?.(route); const ready = Promise.resolve(screen.mount?.(v)).catch((e) => console.error(e));
    if (this.reduced) { gsap.set(v, { x: 0, opacity: 1 }); } else {
      const parts = [...v.querySelectorAll('.head, .home-copy > *, .gate, .stage, .col > :not(.head), .space-body > *')].slice(0, 14);
      gsap.set(v, { x: 0, opacity: 1 });
      await gsap.fromTo(parts, { x: -dir * 46, y: dir ? 0 : 14, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: dir ? 0.6 : 0.36, ease: 'power3.out', stagger: dir ? 0.045 : 0.03, clearProps: 'transform,opacity' });
    }
    if (this.moved) v.querySelector('h1')?.focus({ preventScroll: true }); this.moved = true; await Promise.race([ready, new Promise((r) => setTimeout(r, 50))]);
  }
  setState(s) { this.state = s; document.documentElement.dataset.transition = s; this.view.inert = s === 'leaving' || s === 'travelling'; }
}
