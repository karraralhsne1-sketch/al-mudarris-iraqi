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

export const M = {
  stone: std({ color: 0x5f16cc, roughness: 0.3, metalness: 0.18 }),
  stoneDark: std({ color: 0x2b0670, roughness: 0.34, metalness: 0.12 }),
  pearl: std({ color: 0xf7f3fd, roughness: 0.28, metalness: 0.05 }),
  royal: std({ color: 0x6b2cb0, roughness: 0.2, metalness: 0.88 }),
  violet: std({ color: 0x8b4be8, roughness: 0.24, metalness: 0.55 }),
  midnight: std({ color: 0x2a143e, roughness: 0.22, metalness: 0.7 }),
  lavender: std({ color: 0xc9b2f2, roughness: 0.25, metalness: 0.45 }),
  trim: std({ color: 0xf6efff, roughness: 0.2, metalness: 0.35, emissive: 0x8a5cd8, emissiveIntensity: 0.28 }),
  column: std({ color: 0x7a2be8, roughness: 0.24, metalness: 0.22 }),
  electric: std({ color: 0x9a2bff, roughness: 0.12, metalness: 0.5, emissive: 0x6a10ff, emissiveIntensity: 0.75 }),
  thread: std({ color: 0xffffff, roughness: 0.14, metalness: 0.3, emissive: 0xb58cff, emissiveIntensity: 0.55 }),
  white: std({ color: 0xffffff, roughness: 0.32, metalness: 0.04, emissive: 0x9d7be0, emissiveIntensity: 0.16 }),
  board: std({ color: 0x1d0a3f, roughness: 0.7, metalness: 0 }),
  chrome: std({ color: 0xe9e4f6, roughness: 0.12, metalness: 1 }),
  paper: std({ color: 0xfbf8ff, roughness: 0.75, metalness: 0 }),
  clay: std({ color: 0xb79ae6, roughness: 0.78, metalness: 0.02 }),
  leaf: std({ color: 0x7fdcc0, roughness: 0.4, metalness: 0.15 }),
  sky: std({ color: 0x58a8ff, roughness: 0.2, metalness: 0.4 }),
  coral: std({ color: 0xf08ad8, roughness: 0.28, metalness: 0.25 }),
  glass: glassMaterial(0xd9c8ff, 0.16),
  glassLilac: glassMaterial(0xeadbff, 0.24),
  glassBlue: glassMaterial(0xa9d4ff, 0.2),
  glassGreen: glassMaterial(0xa8f0cf, 0.2),
  glowViolet: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.75, 1.9) }),
  glowWhite: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.4, 1.8) }),
  inlay: std({ color: 0xf2e8ff, roughness: 0.3, metalness: 0.4, emissive: 0x9a6bff, emissiveIntensity: 0.5 }),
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
    fragmentShader: 'varying vec3 p; void main(){ float t = smoothstep(-.7,.9,p.y); vec3 c = mix(vec3(.10,.06,.2), vec3(.80,.74,1.0), t); gl_FragColor = vec4(c*.75,1.); }',
  }));
  scene.add(room); owned.push(room);
  panel(0xffffff, 7, 14, 4, [0, 13, 4]);
  panel(0xf6e6ff, 6, 2.2, 14, [-13, 3, 5]);
  panel(0xf0dcff, 7, 1.6, 12, [13, 2, 3]);
  panel(0xa77bff, 6, 9, 2, [4, 1, -14]);
  panel(0x140a2c, 1, 7, 7, [2, 0, 15]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  owned.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  return rt;
}
