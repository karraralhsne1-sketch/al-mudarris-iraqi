import * as THREE from '../../vendor/three.bundle.min.js';
import { M } from '../engine/materials.js';
import { Kit, V, geo, archShape, archPanel, rng } from '../engine/kit.js';
import { STATIONS } from '../config.js';

export const SPACING = 30;
export const stationX = (i) => -SPACING * i;
const WALL_Z = -9.5, BAY = 7.5;
export const DOOR_BAY = 8; // فتحة في جدار المكتبة تعبر منها الكاميرا إلى عالم المادة
export const bayX = (b) => 3.75 - b * BAY;

const floorShader = {
  name: 'HallFloor',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uFog: { value: new THREE.Color() }, uBase: { value: new THREE.Color() }, uStrength: { value: 0.5 }, uDensity: { value: 0.02 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying float vD;
    void main(){ vUv = textureMatrix*vec4(position,1.); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform vec3 uFog; uniform vec3 uBase; uniform float uStrength; uniform float uDensity; varying vec4 vUv; varying vec3 vW; varying float vD;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){
      vec2 uv = vUv.xy/vUv.w; vec3 r = vec3(0.); float s = .0016 + .00012*vD;
      for(int i=-2;i<=2;i++){ r += texture2D(tDiffuse, uv+vec2(float(i)*s*.7, float(i)*s*1.8)).rgb; r += texture2D(tDiffuse, uv+vec2(float(i)*s*1.1,-float(i)*s*1.3)).rgb; } r *= .1;
      vec2 g = abs(fract(vW.xz/2.5)-.5); float px = fwidth(vW.x/2.5)+fwidth(vW.z/2.5);
      float joint = 1.-smoothstep(.0,.006+px, .5-max(g.x,g.y));
      float vein = n(vW.xz*.55+n(vW.xz*1.7)*1.6); vein = smoothstep(.46,.5,vein)*(1.-smoothstep(.5,.56,vein));
      vec3 base = uBase*(1.-.16*vein)*(1.-.28*joint)*(.96+.08*h(floor(vW.xz/2.5)));
      float grazing = clamp(vD/34.,.25,1.);
      vec3 c = mix(base, r, uStrength*mix(.55,1.,grazing)*(1.-.5*joint));
      float f = 1.-exp(-uDensity*uDensity*vD*vD); c = mix(c,uFog,f);
      gl_FragColor = vec4(c*color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createHall(tier) {
  const group = new THREE.Group();
  const xEnd = stationX(STATIONS.length - 1) - 26, xStart = 26, len = xStart - xEnd, cx = (xStart + xEnd) / 2;
  const dummy = new THREE.Object3D();
  const inst = (geometry, mat, list, cast = true) => {
    const m = new THREE.InstancedMesh(geometry, mat, list.length);
    list.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); return m;
  };

  // الأرضية
  let floor;
  if (tier.reflection) {
    const res = Math.round(Math.min(1400, innerWidth) * tier.reflection * Math.min(1.5, devicePixelRatio || 1));
    floor = new THREE.Reflector(new THREE.PlaneGeometry(len + 80, 60), { textureWidth: res, textureHeight: Math.round(res * innerHeight / innerWidth), color: 0xffffff, shader: floorShader, multisample: 0 });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(len + 80, 60), new THREE.ShadowMaterial({ color: 0x0b021a, opacity: 0.42 }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(cx, 0.012, 12); sh.receiveShadow = true; group.add(sh);
  } else {
    floor = new THREE.Mesh(new THREE.PlaneGeometry(len + 80, 60), new THREE.MeshStandardMaterial({ color: 0x5a2c98, roughness: 0.3, metalness: 0.3 }));
    floor.receiveShadow = true;
  }
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, 12); group.add(floor);

  // المسار المنحني المطعّم بالبلاتين
  const pathPts = (o) => Array.from({ length: 80 }, (_, i) => { const x = xStart - (i / 79) * len; return V(x, 0.02, 5.4 + o + Math.sin(x * 0.21) * 1.5); });
  const ribbon = (o, w, mat) => {
    const pts = pathPts(o), pos = [], idx = [];
    pts.forEach((p, i) => { pos.push(p.x, p.y, p.z - w / 2, p.x, p.y, p.z + w / 2); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.map((_, i) => idx[i - (i % 3) + (2 - (i % 3))])); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m);
  };
  ribbon(-1.1, 0.09, M.inlay); ribbon(1.1, 0.09, M.inlay); ribbon(1.45, 0.03, M.inlay);

  // الجدار: أقواس مدببة تتناوب بين رفوف كتب ونوافذ مضيئة
  const bays = []; for (let b = -3; bayX(b) > xEnd; b++) bays.push(b);
  const isDoor = (b) => b === DOOR_BAY;
  inst(geo.extrude(archShape(6.6, 9.4, 0.62, 4.6), 1.1, 0.08), M.stone, bays.map((b) => [bayX(b), 0, WALL_Z]));
  inst(geo.extrude(archShape(5.2, 8.45, 0.09, 4.5), 0.24, 0.02), M.trim, bays.map((b) => [bayX(b), 0, WALL_Z + 0.5]), false);
  // أعمدة مضلعة
  const flute = new THREE.Shape();
  for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2, r = 0.44 - 0.045 * Math.abs(Math.sin(a * 8)); i ? flute.lineTo(Math.cos(a) * r, Math.sin(a) * r) : flute.moveTo(r, 0); }
  const shaft = geo.extrude(flute, 7.6, 0); shaft.rotateX(-Math.PI / 2); shaft.translate(0, 4.5, 0);
  const cols = bays.map((b) => [bayX(b) + BAY / 2, 0, WALL_Z + 1.35]);
  inst(shaft, M.column, cols);
  const cap = new Kit();
  cap.add('stone', geo.cyl(0.62, 0.72, 0.3, 32), [0, 0.15, 0]).add('stone', geo.cyl(0.5, 0.6, 0.35, 32), [0, 0.5, 0]).add('stone', geo.cyl(0.78, 0.5, 0.55, 32), [0, 8.5, 0]).add('stone', geo.box(1.7, 0.3, 1.7), [0, 8.9, 0]);
  const capG = cap.build().children[0].geometry; inst(capG, M.stone, cols);
  const ring = new Kit(); ring.add('trim', geo.torus(0.5, 0.045, 40, 8), [0, 0.72, 0], [Math.PI / 2, 0, 0]).add('trim', geo.torus(0.5, 0.045, 40, 8), [0, 8.2, 0], [Math.PI / 2, 0, 0]);
  inst(ring.build().children[0].geometry, M.trim, cols, false);
  // إفريز وجدار علوي
  const top = new Kit();
  top.add('stone', geo.slab(len + 40, 0.5, 2.6), [cx, 9.75, WALL_Z + 0.6]).add('stone', geo.slab(len + 40, 0.28, 3), [cx, 10.15, WALL_Z + 0.7]).add('stone', geo.slab(len + 40, 8, 0.6), [cx, 14.2, WALL_Z - 0.4]);
  top.add('trim', geo.slab(len + 40, 0.06, 0.08), [cx, 9.52, WALL_Z + 1.92]);
  top.add('glowWhite', geo.slab(len + 40, 0.05, 0.06), [cx, 10.33, WALL_Z + 2.05]);
  // حشوات بين الأقواس
  bays.forEach((b) => top.add('stone', geo.slab(1.4, 9.6, 0.7), [bayX(b) + BAY / 2, 4.8, WALL_Z - 0.2]));
  group.add(top.build());

  // خلفية كل قوس
  const shelfBays = bays.filter((b) => !isDoor(b) && b % 3 !== 0), windowBays = bays.filter((b) => !isDoor(b) && b % 3 === 0);
  const winMat = new THREE.ShaderMaterial({ uniforms: { uA: { value: new THREE.Color(0xd8c0ff) }, uB: { value: new THREE.Color(0x7b36e0) }, uK: { value: 1 } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uA,uB; uniform float uK; varying vec2 v; void main(){ float t = clamp(v.y/8.4,0.,1.); vec2 g = fract(v/1.06+vec2(.5,.25))-.5; vec2 a = abs(g); float sq = max(a.x,a.y), di = (a.x+a.y)*.7071; float star = min(sq,di); float w1 = smoothstep(.012,.03,abs(star-.27)); float w2 = smoothstep(.012,.03,abs(max(sq,di)-.2)); float w3 = max(smoothstep(.27,.29,star)*0.+1.-smoothstep(.012,.026,min(a.x,a.y))*0.,0.); float ray = mix(smoothstep(.008,.022,min(abs(g.x),abs(g.y))),1.,1.-smoothstep(.27,.28,star)); float bars = w1*w2*ray*w3; vec3 c = mix(uA,uB,t)*uK*mix(.22,1.,bars); gl_FragColor = vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  inst(new THREE.ShapeGeometry(archPanel(5.3, 8.3, 4.5), 16), winMat, windowBays.map((b) => [bayX(b), 0, WALL_Z - 0.35]), false);
  inst(new THREE.ShapeGeometry(archPanel(5.4, 8.3, 4.5), 16), M.stoneDark, shelfBays.map((b) => [bayX(b), 0, WALL_Z - 0.5]), false);
  const shelfYs = [0.35, 1.65, 2.95, 4.25, 5.55];
  const shelf = new Kit(); shelfYs.forEach((y, i) => { const w = i === 4 ? 4.6 : 5.2; shelf.add('stoneDark', geo.slab(w, 0.1, 0.8), [0, y, 0]).add('stoneDark', geo.slab(w, 0.02, 0.7), [0, y - 0.06, 0]); });
  inst(shelf.build().children[0].geometry, M.stoneDark, shelfBays.map((b) => [bayX(b), 0, WALL_Z]), false);
  const strip = new Kit(); shelfYs.slice(1).forEach((y, i) => strip.add('glowWhite', geo.slab(i === 3 ? 4.4 : 5, 0.025, 0.03), [0, y - 0.075, 0.34]));
  inst(strip.build().children[0].geometry, M.glowWhite, shelfBays.map((b) => [bayX(b), 0, WALL_Z]), false);
  // حزم ضوء تنزل من الشناشيل على الأرض
  const rays = tier.name === 'low' ? null : new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uT; void main(){ float e = smoothstep(0.,.28,v.x)*smoothstep(1.,.72,v.x); float s = .72+.28*sin(v.x*31.+sin(uT*.11)*1.2); gl_FragColor = vec4(vec3(.44,.34,1.)*e*s*pow(v.y,1.35)*.2,1.); }' });
  if (rays) { const g = new THREE.PlaneGeometry(3.6, 15); g.translate(0, -7.5, 0); g.rotateX(-0.86); const m = inst(g, rays, windowBays.map((b) => [bayX(b) + 0.3, 8.3, WALL_Z + 0.4]), false); m.receiveShadow = false; m.renderOrder = 5; }
  // الكتب
  const rand = rng(77), books = [], colors = [], palette = [0x4a1a86, 0x6d34b4, 0x2d104f, 0x220a40, 0xd4c4e8, 0x8a5cc8, 0x3c1670, 0x5a2a98, 0xa686d6];
  shelfBays.forEach((b) => shelfYs.forEach((y, row) => {
    const half = row === 4 ? 1.75 : 2.45; let x = -half;
    while (x < half - 0.1) {
      const w = 0.09 + rand() * 0.12, h = 0.72 + rand() * 0.36, lean = rand() > 0.93 ? 0.14 : 0;
      if (rand() < tier.books * 0.94) { books.push([bayX(b) + x + w / 2, y + 0.05 + h / 2, WALL_Z + 0.06, 0, w, h, 0.52 + rand() * 0.12, lean]); colors.push(palette[(rand() * palette.length) | 0]); }
      x += w + 0.008 + (rand() > 0.95 ? 0.25 : 0);
    }
  }));
  const bookMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.18 }), books.length);
  const c = new THREE.Color();
  books.forEach(([x, y, z, , w, h, d, lean], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, lean); dummy.scale.set(w, h, d); dummy.updateMatrix(); bookMesh.setMatrixAt(i, dummy.matrix); bookMesh.setColorAt(i, c.set(colors[i])); });
  bookMesh.receiveShadow = true; bookMesh.computeBoundingSphere(); group.add(bookMesh);

  // بوابات زجاجية تعبرها الكاميرا بين المحطات
  const gate = new Kit();
  gate.add('stone', geo.extrude(archShape(11.6, 11, 0.7, 5.6), 0.9, 0.08), [0, 0, 0]);
  gate.add('trim', geo.extrude(archShape(10.2, 10.1, 0.1, 5.5), 1.06, 0.02), [0, 0, 0]);
  gate.add('royal', geo.extrude(archShape(12.1, 11.35, 0.16, 5.7), 0.5, 0.03), [0, 0, 0]);
  gate.add('glass', geo.extrude(archShape(9.9, 9.95, 1.35, 5.4), 0.12, 0.02), [0, 0, 0]);
  gate.add('glowViolet', geo.extrude(archShape(9.96, 9.98, 0.035, 5.45), 1.0, 0), [0, 0, 0]);
  const gateParts = gate.build().children;
  const gates = STATIONS.slice(1).map((_, i) => stationX(i) - SPACING / 2);
  gateParts.forEach((p) => { const m = inst(p.geometry, p.material, gates.map((x) => [x, 0, 9.4, Math.PI / 2]), p.castShadow); m.renderOrder = p.renderOrder; });

  // ممر من باب المكتبة إلى عوالم المواد
  const tun = new Kit(), dx = bayX(DOOR_BAY);
  for (let i = 0; i < 4; i++) tun.add('stone', geo.extrude(archShape(6.4, 8.6, 0.5, 4.4), 0.8, 0.06), [dx, 0, -15.5 - i * 6]).add('trim', geo.extrude(archShape(5.3, 7.9, 0.07, 4.3), 0.95, 0.01), [dx, 0, -15.5 - i * 6]).add('glowViolet', geo.extrude(archShape(5.44, 7.98, 0.03, 4.32), 0.86, 0), [dx, 0, -15.5 - i * 6]);
  tun.add('stoneDark', geo.slab(6, 0.1, 27), [dx, -0.05, -24.5]).add('trim', geo.slab(0.06, 0.02, 27), [dx - 1.2, 0.01, -24.5]).add('trim', geo.slab(0.06, 0.02, 27), [dx + 1.2, 0.01, -24.5]);
  group.add(tun.build());

  // غبار ضوئي هادئ
  const n = tier.dust, pos = new Float32Array(n * 3), rd = rng(5);
  for (let i = 0; i < n; i++) pos.set([xStart - rd() * len, 0.5 + rd() * 9, -7 + rd() * 18], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xe9dcff, size: 0.028, transparent: true, opacity: 0.5, depthWrite: false })); group.add(dust);

  return { group, floor, winMat, update(t) { if (rays) rays.uniforms.uT.value = t; dust.position.y = Math.sin(t * 0.15) * 0.35; } };
}
