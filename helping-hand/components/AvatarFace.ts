import { dial } from '../lib/avatarConfig';
import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';

type Surface = (x: number, y: number) => number;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

/* ─────────────────────────── SCULPTED NOSE ─────────────────────────── */
// Integrated smoothly into the facial surface (zero intersecting second mesh in profile).
export function noseHeight(x: number, y: number, style: string) {
  if (style === 'none' || Math.abs(x) > 0.3 || y < -0.34 || y > 0.44) return 0;
  const pointed = style === 'pointed';
  const sculpted = style === 'sculpted';
  const cute = style === 'cute';
  const broad = style === 'broad';

  const width = broad ? 0.118 : pointed ? 0.068 : cute ? 0.078 : sculpted ? 0.084 : 0.086;
  const depth = pointed ? 0.145 : sculpted ? 0.132 : cute ? 0.086 : broad ? 0.106 : 0.104;

  // Natural gentle nasal bridge descending from between the eyes to the tip
  const bridge =
    bell(x, width * 0.62) * bell(y + 0.025, sculpted || pointed ? 0.175 : cute ? 0.105 : 0.138);
  const tipY = cute ? -0.127 : -0.155;
  const tip = bell(x, width * 0.9) * bell(y - tipY, pointed ? 0.069 : 0.081);
  // Subtle rounded alae / nostril wings
  const wingX = width * (broad ? 0.98 : 0.88);
  const wing = bell(Math.abs(x) - wingX, broad ? 0.044 : 0.036) * bell(y - (tipY - 0.022), 0.038);

  return depth * (0.4 * bridge + 0.92 * tip + 0.28 * wing);
}

/* ─────────────────────────── COMPLEXION & SHADING ─────────────────────────── */
// Soft subsurface-style warmth, eye-socket AO, cheek blush, nose-tip tint, and stubble/beard.
export function complexion(
  p: THREE.Vector3,
  detail: AvatarConfig['faceDetail'],
  hair: THREE.Color,
  c: THREE.Color,
  noseStyle?: string,
  blushEnabled = true,
) {
  const x = Math.abs(p.x);
  const y = p.y;
  const front = THREE.MathUtils.smoothstep(p.z, 0.16, 0.64);

  // Subtle AO along underside of jaw, temples, and concave eye sockets
  const underJaw = THREE.MathUtils.smoothstep(-y, 0.42, 0.98) * (1 - front * 0.35);
  const temple = THREE.MathUtils.smoothstep(x, 0.56, 0.95) * THREE.MathUtils.smoothstep(y, -0.05, 0.45);
  const socket = bell(x - 0.325, 0.205) * bell(y - 0.065, 0.135) * front;
  const underEyeCrease = bell(x - 0.32, 0.16) * bell(y + 0.045, 0.04) * front;
  const underNose =
    noseStyle === 'none'
      ? 0
      : front *
        bell(y + 0.204, 0.028) *
        (0.045 * bell(x, 0.115) + 0.17 * bell(x - (noseStyle === 'broad' ? 0.072 : 0.052), 0.022));
  const chinHollow = front * bell(x, 0.18) * bell(y + 0.51, 0.065);

  const shade =
    0.2 * underJaw + 0.13 * temple + 0.24 * socket + 0.09 * underEyeCrease + 0.16 * chinHollow + underNose;

  // Soft warm rosy cheek blush & gentle nose-tip warmth
  const cheek = blushEnabled ? bell(x - 0.46, 0.195) * bell(y + 0.185, 0.125) * front : 0;
  const noseTip =
    noseStyle === 'none' ? 0 : front * bell(x, 0.082) * bell(y + 0.115, 0.062) * (blushEnabled ? 1 : 0.45);
  const foreheadWarm = front * bell(x, 0.48) * bell(y - 0.46, 0.24);

  c.setRGB(
    1 - 0.48 * shade + 0.06 * noseTip + 0.02 * foreheadWarm,
    1 - 0.72 * shade - cheek * 0.24 - 0.06 * noseTip,
    1 - 0.86 * shade - cheek * 0.2 - 0.07 * noseTip,
  );

  // Subtle facial hair shadow / sculpted beard baked directly onto jaw & chin
  if (detail === 'stubble' || detail === 'beard') {
    const line = -0.49 + x * x * 0.52 + 0.22 * THREE.MathUtils.smoothstep(x, 0.56, 0.84);
    const edge = THREE.MathUtils.smoothstep(y, line - 0.09, line + 0.06);
    const jawMask = (1 - edge) * THREE.MathUtils.smoothstep(p.z, -0.05, 0.26);
    // Keep lip area slightly softer
    const mouthCut = bell(x, 0.21) * bell(y + 0.35, 0.085);
    const density = detail === 'beard' ? 0.9 : 0.4;
    c.lerp(hair, jawMask * (1 - mouthCut * 0.45) * density);
  }
}

/* ─────────────────────────── SURFACE PATCH HELPER ─────────────────────────── */
function patch(
  group: THREE.Group,
  mat: THREE.Material,
  cols: number,
  rows: number,
  point: (u: number, t: number) => THREE.Vector3,
) {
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

/* ─────────────────────────── SCULPTED LIPS & MOUTH ─────────────────────────── */
// Soft, natural closed-mouth smile integrated flush into the curved face surface.
// Avoids thick harsh black lines, floating geometry, and unnatural protrusions.

type Features = [span: number, smile: number, opening: number, brow: number, slope: number, skew: number];
const expressions: Record<string, Features> = {
  neutral: [0.2, 0.004, 0, 0, 0, 0],
  gentle: [0.22, 0.038, 0, 0.008, 0, 0],
  happy: [0.235, 0.055, 0.001, 0.012, -0.012, 0],
  laughing: [0.27, 0.088, 0.157, 0.034, -0.016, 0],
  excited: [0.253, 0.059, 0.114, 0.054, 0, 0],
  surprised: [0.127, 0.006, 0.155, 0.076, 0, 0],
  sad: [0.185, -0.055, 0, 0.015, -0.066, 0],
  confident: [0.225, 0.03, 0, 0, 0, 0.032],
  thinking: [0.169, -0.009, 0, -0.004, 0.026, -0.021],
  chill: [0.2, 0.021, 0, 0, -0.01, 0],
  determined: [0.213, -0.012, 0, -0.026, 0.048, 0],
  focused: [0.195, 0, 0, -0.02, 0.036, 0],
};
function features(name: string) {
  return Object.hasOwn(expressions, name) ? expressions[name] : expressions.neutral;
}

// The lip edges, teeth, oral cavity and brows sample the same moving curves.
// Only refresh these small patches while an expression is changing.
export function animateExpression(group: THREE.Group, expression: string, blend: number) {
  const current: Features = group.userData.features;
  const target = features(expression);
  if (!current || current.every((x, i) => Math.abs(x - target[i]) < 0.00001)) return;
  current.forEach((x, i) => (current[i] = THREE.MathUtils.lerp(x, target[i], blend)));
  for (const child of group.children) child.userData.reshape?.();
}

function morph(group: THREE.Group, mat: THREE.Material, point: (u: number, t: number) => THREE.Vector3) {
  const mesh = patch(group, mat, 32, 5, point);
  const { position, uv } = mesh.geometry.attributes;
  mesh.userData.reshape = () => {
    for (let i = 0; i < uv.count; i++) {
      const q = point(uv.getX(i) * 2 - 1, uv.getY(i));
      position.setXYZ(i, q.x, q.y, q.z);
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
  mesh.frustumCulled = false;
  return mesh;
}
export function lips(group: THREE.Group, expression: string, surface: Surface, cfg: AvatarConfig) {
  const f: Features = [...features(expression)];
  group.userData.features = f;
  const skin = new THREE.Color(cfg.skin);
  const natural = skin.clone().multiplyScalar(0.81).lerp(new THREE.Color('#d95759'), 0.56);
  const lip =
    cfg.lipColor && /^#[0-9a-f]{6}$/i.test(cfg.lipColor) ? new THREE.Color(cfg.lipColor) : natural;
  const fullness = 1.22 + 0.4 * dial(cfg.sculpt, 'lips');
  const seam = (u: number) => -0.39 + f[1] * u * u + f[5] * u;
  const gap = (u: number) => (0.014 + f[2]) * Math.max(0, 1 - u * u) ** 0.7;
  morph(group, new THREE.MeshBasicMaterial({ color: 0x4c212a }), (u, t) => {
    const x = f[0] * u,
      y = seam(u) - (1 - t) * gap(u);
    return v(x, y, surface(x, y) + 0.005);
  }).name = 'mouth';
  morph(group, new THREE.MeshStandardMaterial({ color: 0xfff3de }), (u, t) => {
    const a = 0.9 * u,
      x = f[0] * a;
    const y =
      seam(a) -
      (1 - t) *
        gap(a) *
        0.37 *
        THREE.MathUtils.smoothstep(f[2], 0.015, 0.06) *
        THREE.MathUtils.smoothstep(f[1], 0.01, 0.04);
    return v(x, y, surface(x, y) + 0.008);
  });
  for (const upper of [true, false]) {
    const mat = new THREE.MeshStandardMaterial({
      color: lip.clone().multiplyScalar(upper ? 0.78 : 1.08),
      roughness: 0.62,
    });
    morph(group, mat, (u, t) => {
      const env = Math.max(0, 1 - u * u) ** 0.73;
      const height = upper ? 0.029 + 0.012 * bell(Math.abs(u) - 0.29, 0.17) : 0.044;
      const x = u * f[0];
      const y = seam(u) + (upper ? 0 : -gap(u)) + height * fullness * env * (upper ? t : t - 1);
      const relief = (0.009 + 0.017 * Math.sin(t * Math.PI) * fullness) * env;
      return v(x, y, surface(x, y) + 0.004 + relief);
    });
  }
  if (cfg?.faceDetail === 'moustache' || cfg?.faceDetail === 'beard') {
    const hair = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.82 });
    patch(group, hair, 32, 5, (u, t) => {
      const x = u * 0.245;
      const y = -0.262 - 0.032 * u ** 2 + (t - 0.5) * (0.062 - 0.04 * Math.abs(u) ** 5);
      return v(x, y, surface(x, y) + 0.005 + 0.015 * Math.sin(Math.PI * t));
    });
  }

  // 6. Soft natural freckles dusted across cheeks and nose bridge
  if (cfg?.faceDetail === 'freckles') {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < 42; i++) {
      const x = i < 8 ? (i - 3.5) * 0.032 : (i % 2 ? -1 : 1) * (0.31 + 0.24 * Math.abs(Math.cos(i * 2.39)));
      const y = i < 8 ? -0.095 + 0.025 * Math.sin(i * 3.1) : -0.145 + 0.055 * Math.sin(4.8 * i);
      const radius = 0.0075 + 0.0038 * Math.abs(Math.sin(i * 7.5));
      const start = positions.length / 3;
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        const px = x + radius * Math.cos(a);
        const py = y + radius * Math.sin(a);
        positions.push(px, py, surface(px, py) + 0.0035);
        if (j > 1) indices.push(start, start + j - 1, start + j);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    const dots = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: 0x733b26,
        opacity: 0.44,
        transparent: true,
        depthWrite: false,
      }),
    );
    group.add(dots);
  }
}

/* ─────────────────────────── EXPRESSIVE SHADER EYES ─────────────────────────── */
// Rich stylized iris with limbal ring, radial fibers, warm lower bounce, upper-lid shadow,
// crisp pupil, dual catchlights, optional eyeliner wing, and smooth morphing blink lids!
export function eyeMaterial(color: THREE.Color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      iris: { value: color },
      size: { value: 0.107 },
      gaze: { value: new THREE.Vector2() },
      closure: { value: 0 },
      liner: { value: 0 },
    },
    vertexShader: `
      uniform float closure;
      attribute vec3 closed;
      attribute vec2 center;
      varying vec2 offset;
      varying float lid;
      varying float sideX;
      void main() {
        vec3 p = mix(position, closed, closure);
        offset = p.xy - center;
        lid = uv.y;
        sideX = uv.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform vec3 iris; uniform float size;
      uniform vec2 gaze;
      uniform float liner;
      varying vec2 offset;
      varying float lid;
      varying float sideX;
      float disk(float r, float size) {
        float aa = max(fwidth(r) * 0.6, 0.0035);
        return 1. - smoothstep(size - aa, size + aa, r);
      }
      void main() {
        vec2 p = (offset - gaze) / size;
        float r = length(p);
        float angle = atan(p.y, p.x);

        // Rich multi-layer iris shading with subtle radial fibers
        float fiber = 0.08 * sin(angle * 22.) + 0.04 * cos(angle * 13.);
        float lowerGlow = smoothstep(-0.75, 0.55, -p.y);
        vec3 limbal = iris * 0.24 + vec3(0.012, 0.012, 0.018);
        vec3 body = iris * (0.62 + 1.15 * lowerGlow + fiber) + vec3(0.04, 0.045, 0.05) * lowerGlow;
        vec3 ring = mix(body, limbal, smoothstep(0.72, 0.99, r));
        ring = mix(ring, vec3(0.012, 0.010, 0.016), disk(r, 0.50));

        // Clean warm sclera with soft upper-eyelid ambient occlusion
        vec3 white = vec3(0.84, 0.83, 0.81) * (0.68 + 0.32 * smoothstep(0., 0.18, lid));
        vec3 color = mix(white, ring, disk(r, 1.));
        color *= 1. - 0.32 * smoothstep(0.60, 0.90, lid);

        // Crisp primary & secondary catchlights
        color = mix(color, vec3(1.55), disk(length(p - vec2(-0.30, 0.35)), 0.205));
        color = mix(color, vec3(0.88), disk(length(p - vec2(0.32, -0.30)), 0.095));

        // Smooth lashline / optional eyeliner intensity
        float lashStart = mix(0.876, 0.82, liner);
        vec3 lashCol = mix(vec3(0.055, 0.032, 0.032), vec3(0.018, 0.012, 0.018), liner);
        gl_FragColor = vec4(mix(color, lashCol, smoothstep(lashStart, 0.92, lid)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function buildEyes(
  group: THREE.Group,
  mat: THREE.ShaderMaterial,
  style: AvatarConfig['eyeStyle'],
  eyeY: number,
  surface: Surface,
  eyeliner = false,
  cfg?: AvatarConfig,
) {
  for (const mesh of group.children) {
    (mesh as THREE.Mesh).geometry?.dispose();
  }
  group.clear();

  mat.uniforms.liner.value = eyeliner || style === 'lash' ? 1 : 0;

  const almond = style === 'almond' || style === 'soft_almond';
  const lash = style === 'lash';
  const sharp = style === 'sharp';

  const scale = 1 + 0.14 * dial(cfg?.sculpt, 'eyeSize');
  mat.uniforms.size.value = 0.101 * scale;
  const width = sharp ? 0.188 : almond || lash ? 0.199 : 0.174;
  const height = sharp ? 0.106 : style === 'soft_almond' ? 0.118 : almond ? 0.106 : lash ? 0.106 : 0.124;
  const exponent = sharp ? 1.5 : almond || lash ? 1.32 : 1.05;

  for (const side of [-1, 1]) {
    const cx = side * (0.313 + 0.038 * dial(cfg?.sculpt, 'spacing'));
    const closed: number[] = [];
    const centers: number[] = [];
    const eye = patch(group, mat, 32, 12, (u, t) => {
      const dx = Math.sin((u * Math.PI) / 2);
      const f = Math.cos((u * Math.PI) / 2) ** exponent;
      const h = Math.min(1, t * 1.12);
      const lid = Math.max(0, t * 12 - 11);
      const showWing = lash || eyeliner;
      const wing = showWing ? Math.max(0, dx * side) ** 2.6 * lid : 0;
      const x = cx + width * scale * dx + side * wing * (eyeliner ? 0.052 : 0.032);
      const tilt = sharp ? 0.022 : almond || lash ? 0.015 : 0.005;
      const mid = eyeY + tilt * dx * side;
      const edge = lid * f * (showWing ? 0.03 : 0.018) + wing * (eyeliner ? 0.03 : 0.022);
      const y = mid + scale * height * (2 * h - 0.96) * f + edge;
      const shut = mid - 0.022 * f + edge;
      const base = 0.006 + 0.013 * f * (1 - 4 * h * (1 - h));
      closed.push(x, shut, surface(x, shut) + 0.004 + 0.005 * f);
      centers.push(cx - side * 0.01, eyeY + 0.012);
      return v(x, y, surface(x, y) + base + 0.046 * f * f * 4 * h * (1 - h));
    });
    eye.geometry.setAttribute('closed', new THREE.Float32BufferAttribute(closed, 3));
    eye.geometry.setAttribute('center', new THREE.Float32BufferAttribute(centers, 2));
  }
}

/* ─────────────────────────── SCULPTED EYEBROWS ─────────────────────────── */
export function buildEyebrowPair(group: THREE.Group, surface: Surface, cfg: AvatarConfig) {
  const style = cfg.eyebrowStyle || 'arched';
  if (style === 'none') return;
  const mat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.78 });
  const thickness = style === 'bold' ? 0.035 : style === 'soft' ? 0.021 : 0.026;
  const arch = style === 'arched' ? 0.052 : style === 'sharp' ? 0.058 : 0.038;
  const length = style === 'soft' ? 0.158 : 0.174;

  for (const side of [-1, 1]) {
    const f: Features = group.userData.features;
    morph(group, mat, (u, t) => {
      const s = u * side;
      const x = side * (0.313 + 0.038 * dial(cfg.sculpt, 'spacing')) + length * u;
      const taper = Math.max(0, 1 - s * s) ** 0.46 * (1 - 0.43 * s);
      const bend = style === 'sharp' ? 1 - Math.abs(s - 0.16) : (1 - s * s) * (1 + 0.32 * s);
      const y = 0.218 + f[3] + f[4] * s + side * f[5] + arch * bend + (2 * t - 1) * thickness * taper;
      return v(x, y, surface(x, y) + 0.006 + 0.012 * Math.sin(t * Math.PI) * taper);
    }).name = 'brow';
  }
}
