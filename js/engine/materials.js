import * as THREE from '../../vendor/three.bundle.min.js';

const std = (o) => new THREE.MeshStandardMaterial(o);

// زجاج بحواف فرينل: شفاف من الأمام وعاكس عند الحافة، دون كلفة transmission.
function glassMaterial(color, opacity) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.07, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.7 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      `float fres = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(normal))), 2.2);
       diffuseColor.a = mix(diffuseColor.a, 0.92, fres);
       #include <opaque_fragment>`);
  };
  return m;
}

// رخام: عروق رفيعة من ضجيج ثلاثي الأبعاد في فضاء القطعة نفسها، فلا تحتاج صوراً ولا إحداثيات خامة.
export const FX = { veins: true };
const NOISE = 'varying vec3 vMp; float mh(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float mn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n';
export function marble(mat, vein, amount = 0.6, scale = 1) {
  const col = new THREE.Color(vein);
  mat.onBeforeCompile = (s) => {
    if (!FX.veins) return; s.uniforms.uVein = { value: col };
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vMp; void main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vMp = position;\n#ifdef USE_INSTANCING\n vMp += instanceMatrix[3].xyz * .37;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${NOISE} uniform vec3 uVein; void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vMp*${scale.toFixed(2)}; float w = mn(q*1.1)*2.+mn(q*2.7)*.7; float v = 1.-abs(sin((q.x*.8+q.y*1.15+q.z*.65)*1.25+w*2.6)); float hair = smoothstep(.93,1.,v), wide = smoothstep(.55,1.,v)*.35; diffuseColor.rgb = mix(diffuseColor.rgb, uVein, clamp((hair*.8+wide)*mn(q*.8+7.)*1.5,0.,1.)*${amount.toFixed(2)}); }`);
  };
  mat.customProgramCacheKey = () => `marble${FX.veins}${amount}${scale}`; return mat;
}

// لوحة الخامات: رخام بنفسجي ملكي، رخام لؤلؤي، بلاتين مصقول، وزجاج. لا أصفر ولا وردي.
export const M = {
  stone: marble(std({ color: 0x3b1c78, roughness: 0.26, metalness: 0.12 }), 0xaa84e0, 0.3, 0.9),
  stoneDark: marble(std({ color: 0x1c0b3e, roughness: 0.24, metalness: 0.16 }), 0x7b4cc0, 0.34, 0.8),
  statue: marble(std({ color: 0xf3edf8, roughness: 0.34, metalness: 0.02 }), 0x957fb4, 0.4, 3.4),
  pearl: marble(std({ color: 0xf1eaf8, roughness: 0.26, metalness: 0.03 }), 0xa28cc4, 0.45, 1.6),
  royal: std({ color: 0x55209a, roughness: 0.24, metalness: 0.62 }),
  violet: std({ color: 0x803fd0, roughness: 0.26, metalness: 0.5 }),
  midnight: std({ color: 0x1e0a38, roughness: 0.2, metalness: 0.72 }),
  lavender: std({ color: 0xc0a4e6, roughness: 0.26, metalness: 0.55 }),
  trim: std({ color: 0xdacfe9, roughness: 0.2, metalness: 0.96 }),
  column: marble(std({ color: 0x4a2a8e, roughness: 0.22, metalness: 0.14 }), 0xbd9af0, 0.32, 1.1),
  electric: std({ color: 0x8635ea, roughness: 0.16, metalness: 0.45, emissive: 0x6614d0, emissiveIntensity: 0.35 }),
  thread: std({ color: 0xece4f6, roughness: 0.2, metalness: 0.9, emissive: 0xae86e8, emissiveIntensity: 0.12 }),
  white: std({ color: 0xf5f1fa, roughness: 0.28, metalness: 0.04 }),
  board: std({ color: 0x1a0a30, roughness: 0.5, metalness: 0.1 }),
  chrome: std({ color: 0xe7dff0, roughness: 0.1, metalness: 1 }),
  paper: std({ color: 0xf3eefa, roughness: 0.8, metalness: 0 }),
  clay: marble(std({ color: 0xa68bc8, roughness: 0.6, metalness: 0.04 }), 0x654690, 0.35, 1.4),
  leaf: std({ color: 0x6fae9f, roughness: 0.36, metalness: 0.35 }),
  frond: std({ color: 0x9c7ad2, roughness: 0.28, metalness: 0.72, side: THREE.DoubleSide }),
  sky: std({ color: 0x5b86dc, roughness: 0.22, metalness: 0.45 }),
  coral: std({ color: 0xb88cf0, roughness: 0.28, metalness: 0.35 }),
  glass: glassMaterial(0xdbc9f6, 0.14),
  glassLilac: glassMaterial(0xe7d8fb, 0.2),
  glassBlue: glassMaterial(0xb2c8f4, 0.18),
  glassGreen: glassMaterial(0xb0dccf, 0.18),
  glowViolet: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.42, 1.55) }),
  glowWhite: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.15, 1.6) }),
  inlay: std({ color: 0xddd2ec, roughness: 0.24, metalness: 0.85, emissive: 0x8e5ae0, emissiveIntensity: 0.18 }),
};
M.glow = M.glowWhite;

// خريطة بيئة مولّدة برمجياً: سقف ناعم وشرائط إضاءة بنفسجية وبيضاء.
export function createEnvironment(renderer) {
  const scene = new THREE.Scene();
  const owned = [];
  const panel = (color, k, w, h, p, look = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...p); mesh.lookAt(...look); scene.add(mesh); owned.push(mesh);
  };
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float t = smoothstep(-.7,.9,p.y); vec3 c = mix(vec3(.030,.016,.085), vec3(.34,.27,.62), t); gl_FragColor = vec4(c,1.); }',
  }));
  scene.add(room); owned.push(room);
  panel(0xffffff, 7, 14, 4, [0, 13, 4]);
  panel(0xf5ecff, 7, 2.0, 14, [-13, 3, 5]);
  panel(0xeee0ff, 8, 1.4, 12, [13, 2, 3]);
  panel(0x9155f0, 6, 9, 2, [4, 1, -14]);
  for (const x of [-7, -2.4, 2.4, 7]) panel(0xffffff, 3.2, 0.5, 9, [x, 6, 13]);
  panel(0x190a2c, 1, 7, 7, [2, 0, 15]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  owned.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  return rt;
}
