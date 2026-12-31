import * as THREE from '../../vendor/three.bundle.min.js';
import { STATIONS } from '../config.js';
import { Chain } from './chain.js';
import { CameraRig } from './camera.js';
import { V, disposeGroup } from './kit.js';
import { FX, M, createEnvironment } from './materials.js';
import { FrameGovernor } from './quality.js';
import { createHall, stationX, SPACING } from '../scenes/hall.js';
import { createEmblem } from '../scenes/emblem.js';
import { STATION_BUILDERS } from '../scenes/stations.js';
import { buildSubjectRoom } from '../scenes/subjects.js';
import { resolveView, ROOM } from '../scenes/views.js';

const gsap = window.gsap;
const COLORS = ['fog', 'top', 'key', 'sky', 'ground', 'rim', 'floor', 'chain'];
const NUMS = ['keyI', 'hemiI', 'env', 'rimI', 'fill', 'win', 'topK'];

// Scene Manager: يملك المشهد والإضاءة والمحطات، ويقدّم travel() لمحرك الانتقالات.
export class Experience {
  constructor(canvas, tier, { reduced, onLost, onRestored }) {
    this.tier = tier; this.reduced = reduced; this.canvas = canvas; FX.veins = tier.name !== 'low';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: tier.antialias, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.06;
    r.shadowMap.enabled = !!tier.shadows; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0xffffff, 0.021);
    this.envRT = createEnvironment(r); this.scene.environment = this.envRT.texture;
    this.rig = new CameraRig(); this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.time = 0; this.mood = null; this.stations = {}; this.room = null; this.view = null;
    this.setupLights(); this.setupSky();
    this.hall = createHall(tier); this.scene.add(this.hall.group);
    this.emblem = createEmblem(); this.emblem.group.position.x = stationX(0); this.scene.add(this.emblem.group);
    this.setupChains();
    this.resize();
    this.governor = new FrameGovernor(tier, { setPixelRatio: (d) => { r.setPixelRatio(d); r.setSize(innerWidth, innerHeight, false); }, degrade: () => this.degrade() });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; r.setAnimationLoop(null); onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false; this.envRT.dispose(); this.envRT = createEnvironment(r); this.scene.environment = this.envRT.texture; onRestored?.(); this.start();
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? r.setAnimationLoop(null) : this.start())); addEventListener('shid:scene', () => { if (this.reduced && this.view) this.renderStill(); });
  }
  get portrait() { return innerWidth < 900; }

  setupLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8877aa, 1); s.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xffffff, 2); s.add(this.key, this.key.target);
    if (this.tier.shadows) {
      this.key.castShadow = true; this.key.shadow.mapSize.setScalar(this.tier.shadows); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.035; this.key.shadow.radius = 4;
      Object.assign(this.key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -12, near: 1, far: 50 });
    }
    this.rim = new THREE.PointLight(0xffffff, 60, 30, 1.8); this.fill = new THREE.PointLight(0xe9d2ff, 60, 26, 1.8); s.add(this.rim, this.fill);
  }
  setupSky() {
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 a,b; varying vec3 p; void main(){ float t = smoothstep(-.02,.55,normalize(p).y); gl_FragColor = vec4(mix(a,b,t),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
  }
  setupChains() {
    const pts = [V(13, 3.2, 5), V(10.5, 8.2, 0.5), V(6, 10.3, -4), V(0, 9.5, -5), V(-6, 10.2, -4), V(-10.5, 7.4, 2.5)];
    for (let i = 0; i < STATIONS.length - 1; i++) {
      const g = stationX(i) - SPACING / 2; pts.push(V(g, 5.6, 7.6));
      const x = stationX(i + 1); pts.push(V(x + 9.5, 7.6, 3.6), V(x + 3, 8.1, -1.5), V(x - 4, 7.1, -1.5), V(x - 9.5, 5.4, 3));
    }
    this.chainMat = new THREE.MeshStandardMaterial({ color: 0x4a3a78, metalness: 1, roughness: 0.2, envMapIntensity: 1.5 });
    const o = { links: this.tier.chainLinks, seg: this.tier.chainSeg, material: this.chainMat };
    this.chain = new Chain(pts, { ...o, scale: 0.92 }); this.scene.add(this.chain.mesh);
    // سلسلة عالم المادة: تدخل من الممر وتلتف حول المجسم
    const R = ROOM, q = [V(R.x + 1.6, 6.2, -12), V(R.x - 1.4, 5.6, -24), V(R.x + 1.8, 5.4, -36), V(R.x + 5.5, 6.6, R.z + 14)];
    for (let i = 0; i <= 12; i++) { const a = 0.9 - (i / 12) * 5.2; q.push(V(R.x + Math.sin(a) * 6.4, 7 - i * 0.12 + Math.sin(i * 1.1) * 0.5, R.z - 0.5 + Math.cos(a) * 5.2)); }
    this.roomChain = new Chain(q, { ...o, links: Math.max(70, this.tier.chainLinks), scale: 0.8 }); this.roomChain.mesh.visible = false; this.scene.add(this.roomChain.mesh);
  }

  station(id) {
    if (id === 'home' || !STATION_BUILDERS[id]) return null;
    if (!this.stations[id]) {
      const s = this.stations[id] = STATION_BUILDERS[id](); s.group.position.x = stationX(STATIONS.findIndex((q) => q.id === id)); this.scene.add(s.group); this.layoutStations();
    }
    return this.stations[id];
  }
  warmStations() {
    // تُبنى بقية المحطات في أوقات الفراغ حتى لا يتأخر أول انتقال
    const ids = STATIONS.map((s) => s.id).filter((id) => STATION_BUILDERS[id]);
    const next = () => { const id = ids.shift(); if (!id) { this.compile(); return; } if (!this.busy) this.station(id); else ids.push(id); idle(next); };
    const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 900 }) : setTimeout(f, 180)); idle(next);
  }
  compile() { this.renderer.compileAsync?.(this.scene, this.rig.camera).catch(() => {}); }
  layoutStations() {
    const h = this.halfWidth(); this.emblem.layout(h, this.portrait); for (const s of Object.values(this.stations)) s.layout?.(h, this.portrait);
  }
  halfWidth() { const d = this.portrait ? 20 : 15.5; return d * Math.tan(THREE.MathUtils.degToRad(this.rig.baseFov / 2)) * this.rig.camera.aspect; }

  applyMood(m) {
    const L = this.hemi; this.mood = m;
    this.scene.fog.color.copy(m.fog); this.skyMat.uniforms.a.value.copy(m.fog); this.skyMat.uniforms.b.value.copy(m.top).multiplyScalar(m.topK ?? 1);
    L.color.copy(m.sky); L.groundColor.copy(m.ground); L.intensity = m.hemiI; this.key.color.copy(m.key); this.key.intensity = m.keyI;
    this.rim.color.copy(m.rim); this.rim.intensity = m.rimI; this.fill.intensity = m.fill; this.scene.environmentIntensity = m.env; this.chainMat.color.copy(m.chain); this.hall.winMat.uniforms.uK.value = m.win;
    const u = this.hall.floor.material.uniforms; if (u?.uFog) { u.uFog.value.copy(m.fog); u.uBase.value.copy(m.floor); u.uDensity.value = this.scene.fog.density; u.uStrength.value = 0.52; } else this.hall.floor.material.color.copy(m.floor).multiplyScalar(1.3);
  }
  parseMood(raw) { const o = {}; COLORS.forEach((k) => { o[k] = new THREE.Color(raw[k]); }); NUMS.forEach((k) => { o[k] = raw[k] ?? 1; }); return o; }
  blendMood(a, b, t) { const o = {}; COLORS.forEach((k) => { o[k] = a[k].clone().lerp(b[k], t); }); NUMS.forEach((k) => { o[k] = a[k] + (b[k] - a[k]) * t; }); return o; }

  loadRoom(key) {
    if (this.room?.key === key) return;
    if (this.room) disposeGroup(this.room.group);
    this.spin = this.spinV = 0; this.room = key ? { key, ...buildSubjectRoom(key) } : null;
    if (this.room) { this.room.group.position.set(ROOM.x, 0, ROOM.z); this.scene.add(this.room.group); }
  }

  show(name, { subject, stage } = {}) { // بلا رحلة: الظهور الأول أو تقليل الحركة
    const v = this.view = resolveView(name, subject, this.portrait);
    if (v.room) this.loadRoom(subject); else { this.loadRoom(null); this.station(v.station); }
    this.setLayers(v.room, !v.room); this.stations.stages?.focus(name === 'grades' ? stage : null);
    this.rig.snap(v); this.applyMood(this.parseMood(v.mood)); this.placeLights(); this.renderStill();
  }
  setLayers(room, hall) { this.hall.group.visible = hall; this.emblem.group.visible = hall; Object.values(this.stations).forEach((s) => { s.group.visible = hall; }); this.chain.mesh.visible = hall; this.roomChain.mesh.visible = room; }

  // رحلة واحدة: كاميرا + سلسلة + إضاءة. تستدعي onMid عند تبدّل العالم.
  travel(name, { subject, stage, onMid } = {}) {
    if (this.reduced || this.lost) { this.show(name, { subject, stage }); onMid?.(); return Promise.resolve(); }
    const from = this.view, to = resolveView(name, subject, this.portrait), swap = from?.room && to.room && this.room?.key !== subject;
    if (!to.room) this.station(to.station); else if (!swap) this.loadRoom(subject);
    this.setLayers(to.room || !!from?.room, !to.room || !from?.room);
    this.stations.stages?.focus(name === 'grades' ? stage : null);
    const m0 = this.mood, m1 = this.parseMood(to.mood), step = this.rig.plan(from, to), steps = Math.abs(to.pos[0] - this.rig.pos.x) / SPACING;
    const duration = from?.room !== to.room ? 1.9 : Math.min(2.1, 1.1 + steps * 0.24), p = { u: 0 };
    this.busy = true; let mid = false;
    gsap.killTweensOf(this.chain);
    gsap.timeline().to([this.chain, this.roomChain], { wave: 1, duration: duration * 0.4, ease: 'power2.in' }).to([this.chain, this.roomChain], { wave: 0, duration: duration * 0.9, ease: 'elastic.out(1,0.6)' });
    return new Promise((done) => {
      gsap.to(p, {
        u: 1, duration, ease: 'power2.inOut',
        onUpdate: () => {
          step(p.u); this.applyMood(this.blendMood(m0, m1, Math.min(1, Math.max(0, (p.u - 0.15) / 0.7))));
          if (!mid && p.u > 0.5) { mid = true; if (swap) this.loadRoom(subject); onMid?.(); }
        },
        onComplete: () => {
          this.view = to; this.rig.snap(to); this.setLayers(to.room, !to.room); if (!to.room) this.loadRoom(null);
          this.busy = false; done();
        },
      });
    });
  }

  // الافتتاح: المكعبات تدور وتكتب «شد حيلك» من اليمين ← تصير حروفاً صلبة ← الشخصيتان تشدّان الحبل فترتفع.
  intro(quick, { onText, onCue } = {}) {
    const s = this.emblem.state; if (this.reduced) { onText?.(); return Promise.resolve(); }
    Object.assign(s, { gather: 0, melt: 0, lift: 0, cast: 0 }); this.chain.head = 0; const k = quick ? 0.62 : 1, rig = this.rig, z = rig.pos.z, y = rig.pos.y, G = 3.35, home = 36 / this.chain.total; rig.pos.z = z - 3.4; rig.pos.y = y + 0.5;
    return new Promise((done) => {
      this.introTl = gsap.timeline({ onComplete: () => { this.chain.head = 1; done(); } })
        .to(s, { gather: 1, duration: G * k, ease: 'sine.inOut' }, 0.1).add(() => onCue?.('gather'), 0.15)
        .to(rig.pos, { z, y, duration: 2.6 * k, ease: 'power3.inOut' }, 1.9 * k)
        .to(s, { melt: 1, duration: 0.5 * k, ease: 'power2.out' }, (G - 0.05) * k).add(() => onCue?.('form'), (G - 0.05) * k)
        .to(s, { cast: 1, duration: 0.85 * k, ease: 'none' }, (G - 0.1) * k)
        .to(s, { lift: 1, duration: 1.15 * k, ease: 'power3.inOut' }, (G + 0.7) * k).add(() => onCue?.('lift'), (G + 0.7) * k)
        .add(() => onText?.(), (G + 0.75) * k)
        .to(this.chain, { head: home, duration: 1.3 * k, ease: 'power2.inOut' }, (G + 0.3) * k);
    });
  }
  skipIntro() { this.introTl?.progress(1); }

  // ——— تفاعل: لمس قطعة في المشهد، أو سحب عالم المادة لتدويره
  pickAt(cx, cy) {
    if (this.busy || this.lost) return null; const R = this.ray ||= new THREE.Raycaster(), list = this.room ? this.room.pickers || [] : this.view?.station === 'home' ? this.emblem.pickers : this.stations[this.view?.station]?.pickers || [];
    R.setFromCamera((this._n ||= new THREE.Vector2()).set((cx / innerWidth) * 2 - 1, 1 - (cy / innerHeight) * 2), this.rig.camera); let best = null, bd = 1e9;
    for (const p of list) { if (!p.object.visible) continue; const h = R.intersectObject(p.object, true)[0]; if (h && h.distance < bd) { bd = h.distance; best = p; } } return best;
  }
  tap(cx, cy) {
    const p = this.pickAt(cx, cy); if (!p) { if (!this.room || this.busy) return null; this.spinV = 0.11; return { sound: 'gather' }; } const r = p.tap() || {}; if (this.reduced) this.renderStill();
    if (r.at) { const v = V(0, 2.5, 0); r.at.localToWorld(v); v.project(this.rig.camera); r.x = (v.x + 1) / 2 * innerWidth; r.y = (1 - v.y) / 2 * innerHeight; } return r;
  }
  spinBy(dx) { if (this.room) { this.spinV = Math.max(-0.09, Math.min(0.09, dx * 0.006)); this.spin = (this.spin || 0) + this.spinV; if (this.reduced) { this.room.group.rotation.y = this.spin; this.renderStill(); } } }

  placeLights() {
    const f = this.rig.look, x = this.rig.pos.x * 0.35 + f.x * 0.65, z = this.rig.pos.z < -30 || f.z < -30 ? f.z : Math.max(-2, Math.min(3, f.z));
    this.key.position.set(x + 7, 17, z + 12); this.key.target.position.set(x, 2, z); this.rim.position.set(x - 6.5, 6.5, z - 3.5); this.fill.position.set(x + 6, 3.2, z + 3.5);
    this.sky.position.copy(this.rig.pos);
  }
  resize() {
    this.rig.resize(innerWidth, innerHeight, this.portrait); this.renderer.setSize(innerWidth, innerHeight, false); this.layoutStations();
    if (this.view && !this.busy) { const v = this.view = resolveView(this.view.name, this.view.subject, this.portrait); this.rig.snap(v); }
    if (this.reduced && this.view) this.renderStill();
  }
  degrade() {
    if (this.renderer.shadowMap.enabled) { this.renderer.shadowMap.enabled = false; this.key.castShadow = false; document.documentElement.dataset.quality = 'reduced'; }
    else if (this.hall.floor.isReflector && this.hall.floor.visible) {
      const old = this.hall.floor, f = new THREE.Mesh(old.geometry, new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.25 })); f.position.copy(old.position); f.rotation.copy(old.rotation);
      old.removeFromParent(); old.dispose?.(); this.hall.floor = f; this.hall.group.add(f); this.applyMood(this.mood);
    } else document.documentElement.dataset.quality = 'low';
  }
  setPaused(v) { if (this.paused === v) return; this.paused = v; if (v) this.renderer.setAnimationLoop(null); else this.start(); }
  start() { if (this.lost || this.paused) return; if (this.reduced) { this.renderStill(); return; } this.last = performance.now(); this.renderer.setAnimationLoop((now) => this.frame(now)); }
  frame(now) {
    const ms = now - this.last; this.last = now; const dt = Math.max(0, Math.min(0.05, ms / 1000)); this.time += dt; this.governor.sample(ms); this.step(dt);
    this.renderer.render(this.scene, this.rig.camera); this.frames = (this.frames || 0) + 1;
  }
  renderStill() { this.step(2); this.renderer.render(this.scene, this.rig.camera); }
  step(dt) {
    const t = this.time, p = this.pointer, e = 1 - Math.exp(-dt * 3.5); p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e;
    const cx = this.rig.pos.x;
    if (this.hall.group.visible) this.hall.update(t);
    this.emblem.group.visible = this.hall.group.visible && cx > -24; if (this.emblem.group.visible) this.emblem.update(t, dt, p);
    for (const [id, s] of Object.entries(this.stations)) { const near = this.hall.group.visible && Math.abs(s.group.position.x - cx) < 34; s.group.visible = near; if (near) s.update(t, dt); }
    if (this.room) { this.room.update(t, dt); if (!this.dragging) { this.spinV = (this.spinV || 0) * Math.exp(-dt * 3); this.spin = ((this.spin || 0) + this.spinV) * Math.exp(-dt * 0.5); } this.room.group.rotation.y = this.spin || 0; }
    if (this.chain.mesh.visible) this.chain.update(this._c = (this._c || V()).set(cx, 5, 3), t);
    if (this.roomChain.mesh.visible) this.roomChain.update((this._d = this._d || V()).set(this.rig.pos.x, 6, this.rig.pos.z - 10), t);
    this.placeLights(); this.rig.apply(t, p, this.reduced);
  }
}
export { M };
