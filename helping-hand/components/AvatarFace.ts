import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';

type Surface = (x: number, y: number) => number;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

// Skin shading is painted on the actual sculpt, including around the jaw and chin.
export function complexion(p: THREE.Vector3, detail: AvatarConfig['faceDetail'], hair: THREE.Color) {
  const x = Math.abs(p.x), y = p.y;
  const front = THREE.MathUtils.smoothstep(p.z, 0.1, 0.66);
  const jaw = THREE.MathUtils.smoothstep(-y, 0.22, 1.04);
  const temple = THREE.MathUtils.smoothstep(x, 0.44, 1.05);
  const cheek = bell(x - 0.516, 0.193) * bell(y + 0.168, 0.118) * front;
  const socket = bell(x - 0.331, 0.18) * bell(y - 0.158, 0.097) * front;
  const shade = 0.45 * jaw + 0.32 * temple + socket * 0.29;
  const c = new THREE.Color(1 - 0.51 * shade, 1 - 0.83 * shade - cheek * 0.41, 1 - shade - cheek * 0.34);
  if (detail === 'stubble' || detail === 'beard') {
    const line = -0.555 + x * 0.405 + 0.29 * THREE.MathUtils.smoothstep(x, 0.7, 0.95);
    const edge = THREE.MathUtils.smoothstep(y, line - 0.074, line + 0.04);
    const jawMask = (1 - edge) * THREE.MathUtils.smoothstep(p.z, -0.1, 0.26);
    const grain = 0.978 + 0.022 * Math.cos(p.x * 195 + Math.sin(y * 153));
    c.lerp(hair, grain * jawMask * (detail === 'beard' ? 0.92 : 0.46));
  }
  return c;
}

function patch(group: THREE.Group, mat: THREE.Material, cols: number, rows: number,
  point: (u: number, t: number) => THREE.Vector3) {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const q = point(p.getX(i) * 2, p.getY(i) + 0.5);
    p.setXYZ(i, q.x, q.y, q.z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  return mesh;
}

export function nose(group: THREE.Group, style: string, skin: THREE.Material, surface: Surface) {
  if (style === 'none') return;
  const broad = style === 'broad', pointed = style === 'pointed', sculpted = style === 'sculpted';
  const width = broad ? 0.096 : pointed ? 0.049 : 0.068;
  const height = sculpted || pointed ? 0.29 : style === 'cute' ? 0.11 : 0.175;
  const depth = pointed ? 0.155 : sculpted ? 0.128 : style === 'cute' ? 0.073 : 0.099;
  const bridge = (x: number, y: number) => {
    const tip = bell(x, width) * bell(y + 0.109, 0.062);
    const ridge = bell(x, width * 0.69) * bell(y + 0.047, height * 0.59);
    const wing = bell(Math.abs(x) - width, 0.036) * bell(y + 0.139, 0.034);
    return depth * (0.79 * tip + 0.37 * ridge + 0.28 * wing) - 0.003;
  };
  patch(group, skin, 36, 32, (u, t) => {
    const x = 0.19 * u, y = (height + 0.236) * t - 0.236;
    return v(x, y, surface(x, y) + bridge(x, y));
  });
  const shadow = new THREE.MeshBasicMaterial({ color: 0x4a1f19, opacity: 0.45, transparent: true });
  for (const s of [-1, 1]) {
    const x = width * s * 0.78, y = -0.151;
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), shadow);
    nostril.scale.set(width * 0.197, 0.007, 0.009);
    nostril.position.set(x, y, surface(x, y) + bridge(x, y));
    group.add(nostril);
  }
}

export function lips(group: THREE.Group, expression: string, surface: Surface, cfg?: AvatarConfig) {
  const smile = expression === 'happy', open = expression === 'excited';
  const confident = expression === 'confident', chill = expression === 'chill';
  const width = open ? 0.222 : smile ? 0.201 : chill ? 0.142 : 0.173;
  const curve = open ? 0.042 : smile ? 0.084 : confident || chill ? 0.035 : 0.002;
  const tint = new THREE.Color(cfg?.skin || '#f0c4a0').multiplyScalar(0.47).lerp(new THREE.Color(0xba4145), 0.44);
  const top = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.68 });
  const lower = new THREE.MeshStandardMaterial({ color: tint.clone().multiplyScalar(1.32), roughness: 0.49 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x451e22 });
  const line = (u: number) => -0.331 + curve * u * u + (confident ? u * 0.043 : 0);
  const opening = (u: number) => (open ? 0.127 : 0.014) * (1 - u * u);
  for (const s of [-1, 1]) {
    patch(group, s > 0 ? top : lower, 44, 8, (u, t) => {
      const x = u * width;
      const f = s > 0 ? t : 1 - t;
      const h = s > 0 ? 0.024 + 0.012 * bell(Math.abs(u) - 0.27, 0.2) : 0.039;
      const y = line(u) - (s < 0 ? opening(u) : 0) + s * f * h * (1 - u * u);
      return v(x, y, surface(x, y) + (1 - u * u) * (0.017 + 0.013 * Math.sin(Math.PI * f) - 0.016 * f));
    });
  }
  patch(group, dark, 40, 5, (u, t) => {
    const x = width * u, y = line(u) - opening(u) * (1 - t);
    return v(x, y, surface(x, y) + 0.018 * (1 - u * u));
  });
  if (open) patch(group, new THREE.MeshStandardMaterial({color: 0xfffaf2}), 36, 3, (u, t) => {
    const x = width * u, y = line(u) - opening(u) * 0.35 * (1 - t);
    return v(x, y, surface(x, y) + 0.021 * (1 - u * u));
  });
  if (cfg?.faceDetail === 'moustache' || cfg?.faceDetail === 'beard') {
    const hair = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.84 });
    patch(group, hair, 50, 8, (u, t) => {
      const x = u * 0.22;
      const y = -0.234 - (open ? 0.146 : 0.084) * Math.abs(u) ** 2 + (t - 0.5) * (0.066 - 0.043 * Math.abs(u) ** 5);
      return v(x, y, surface(x, y) + 0.008 + 0.022 * Math.sin(Math.PI * t));
    });
  }
  if (cfg?.faceDetail === 'freckles') {
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x6d321f, opacity: 0.52, transparent: true }), 38);
    for (let i = 0; i < dots.count; i++) {
      const x = (i % 2 ? -1 : 1) * (0.45 + 0.188 * Math.cos(i * 2.39));
      const y = -0.165 + 0.053 * Math.sin(4.8 * i);
      const r = 0.009 + 0.004 * Math.sin(i * 7.5);
      dots.setMatrixAt(i, new THREE.Matrix4().makeScale(r, r, r).setPosition(x, y, surface(x, y) + 0.002));
    }
    group.add(dots);
  }
}

export function lids(eye: THREE.Group, side: number, mat: THREE.Material) {
  for (const upper of [true, false]) {
    const lid = patch(eye, mat, 40, 5, (u, t) => {
      const f = Math.sqrt(1 - u * u);
      const y = (upper ? 0.149 : -0.13) * f + (t - 0.5) * (upper ? 0.034 : 0.012) * f;
      return v(0.175 * u, y, 0.038 * f);
    });
    lid.name = upper ? 'upperLid' : 'lowerLid';
  }
  const lash = patch(eye, mat, 12, 3, (u, t) => {
    const f = (1 + u * side) * 0.5;
    return v(side * (0.114 + 0.119 * f), 0.094 - 0.015 * Math.sin(Math.PI * f) + 0.049 * f ** 3 + t * 0.029 * (1 - f), 0.042);
  });
  lash.name = 'flick';
}

export function fitEyes(eyes: THREE.Group, style: AvatarConfig['eyeStyle'] = 'round') {
  for (const eye of eyes.children) {
    const side = Math.sign(eye.position.x);
    const flick = eye.getObjectByName('flick');
    if (flick) flick.visible = style === 'lash';
    eye.userData.openness = style === 'almond' ? 0.81 : style === 'lash' ? 0.91 : 1;
    eye.scale.x = style === 'round' ? 1 : 1.11;
    const slant = side * (style === 'round' ? 0 : 0.085);
    eye.rotateZ(slant - (eye.userData.slant || 0));
    eye.userData.slant = slant;
    const gaze = eye.getObjectByName('eyeGaze');
    if (gaze) gaze.scale.set(1 / eye.scale.x, Math.min(1.075, 1 / eye.userData.openness), 1);
  }
}
