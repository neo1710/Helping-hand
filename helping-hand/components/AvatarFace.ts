import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';

type Surface = (x: number, y: number) => number;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

/* ─────────────────────────── SCULPTED NOSE ─────────────────────────── */
// Integrated smoothly into the facial surface (zero intersecting second mesh in profile).
export function noseHeight(x: number, y: number, style: string) {
  if (style === 'none' || Math.abs(x) > 0.30 || y < -0.34 || y > 0.44) return 0;
  const pointed = style === 'pointed';
  const sculpted = style === 'sculpted';
  const cute = style === 'cute';
  const broad = style === 'broad';

  const width = broad ? 0.118 : pointed ? 0.068 : cute ? 0.078 : sculpted ? 0.084 : 0.086;
  const depth = pointed ? 0.145 : sculpted ? 0.132 : cute ? 0.086 : broad ? 0.106 : 0.104;

  // Natural gentle nasal bridge descending from between the eyes to the tip
  const bridge = bell(x, width * 0.62) * bell(y + 0.025, sculpted || pointed ? 0.175 : cute ? 0.105 : 0.138);
  const tipY = cute ? -0.105 : -0.125;
  const tip = bell(x, width * 0.90) * bell(y - tipY, pointed ? 0.056 : 0.068);
  // Subtle rounded alae / nostril wings
  const wingX = width * (broad ? 0.98 : 0.88);
  const wing = bell(Math.abs(x) - wingX, broad ? 0.044 : 0.036) * bell(y - (tipY - 0.022), 0.038);

  return depth * (0.40 * bridge + 0.92 * tip + 0.28 * wing);
}

/* ─────────────────────────── COMPLEXION & SHADING ─────────────────────────── */
// Soft subsurface-style warmth, eye-socket AO, cheek blush, nose-tip tint, and stubble/beard.
export function complexion(
  p: THREE.Vector3,
  detail: AvatarConfig['faceDetail'],
  hair: THREE.Color,
  c: THREE.Color,
  noseStyle?: string,
  blushEnabled = true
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
        bell(y + 0.175, 0.028) *
        (0.08 * bell(x, 0.115) + 0.28 * bell(x - (noseStyle === 'broad' ? 0.072 : 0.052), 0.022));
  const chinHollow = front * bell(x, 0.18) * bell(y + 0.51, 0.065);

  const shade =
    0.20 * underJaw +
    0.13 * temple +
    0.24 * socket +
    0.09 * underEyeCrease +
    0.16 * chinHollow +
    underNose;

  // Soft warm rosy cheek blush & gentle nose-tip warmth
  const cheek = blushEnabled ? bell(x - 0.46, 0.195) * bell(y + 0.185, 0.125) * front : 0;
  const noseTip =
    noseStyle === 'none'
      ? 0
      : front * bell(x, 0.082) * bell(y + 0.115, 0.062) * (blushEnabled ? 1 : 0.45);
  const foreheadWarm = front * bell(x, 0.48) * bell(y - 0.46, 0.24);

  c.setRGB(
    1 - 0.48 * shade + 0.06 * noseTip + 0.02 * foreheadWarm,
    1 - 0.72 * shade - cheek * 0.24 - 0.06 * noseTip,
    1 - 0.86 * shade - cheek * 0.20 - 0.07 * noseTip
  );

  // Subtle facial hair shadow / sculpted beard baked directly onto jaw & chin
  if (detail === 'stubble' || detail === 'beard') {
    const line = -0.49 + x * x * 0.52 + 0.22 * THREE.MathUtils.smoothstep(x, 0.56, 0.84);
    const edge = THREE.MathUtils.smoothstep(y, line - 0.09, line + 0.06);
    const jawMask = (1 - edge) * THREE.MathUtils.smoothstep(p.z, -0.05, 0.26);
    // Keep lip area slightly softer
    const mouthCut = bell(x, 0.21) * bell(y + 0.35, 0.085);
    const density = detail === 'beard' ? 0.90 : 0.40;
    c.lerp(hair, jawMask * (1 - mouthCut * 0.45) * density);
  }
}

/* ─────────────────────────── SURFACE PATCH HELPER ─────────────────────────── */
function patch(
  group: THREE.Group,
  mat: THREE.Material,
  cols: number,
  rows: number,
  point: (u: number, t: number) => THREE.Vector3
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
export function lips(group: THREE.Group, expression: string, surface: Surface, cfg?: AvatarConfig) {
  const happy = expression === 'happy';
  const open = expression === 'excited';
  const confident = expression === 'confident';
  const chill = expression === 'chill';
  const neutral = expression === 'neutral';
  const determined = expression === 'determined' || expression === 'focused';

  const width = open ? 0.265 : happy ? 0.242 : confident ? 0.222 : chill ? 0.205 : neutral ? 0.195 : 0.210;
  const curve = open ? 0.044 : happy ? 0.048 : confident ? 0.026 : chill ? 0.024 : neutral ? 0.008 : determined ? -0.012 : 0.032;
  const mouthY = -0.358;

  const skin = new THREE.Color(cfg?.skin || '#f0c4a0');
  const hasCustomLip = cfg?.lipColor && cfg.lipColor !== 'auto' && /^#[0-9a-f]{6}$/i.test(cfg.lipColor);
  const customLip = hasCustomLip ? new THREE.Color(cfg!.lipColor!) : null;

  // Natural understated rose-terracotta lip tint harmonizing with skin tone
  const naturalLip = skin.clone().lerp(new THREE.Color(0xb86666), 0.34);
  const lipBase = customLip ? skin.clone().lerp(customLip, 0.72) : naturalLip;
  const seamColor = customLip
    ? customLip.clone().multiplyScalar(0.32)
    : skin.clone().multiplyScalar(0.28).lerp(new THREE.Color(0x5e2c2e), 0.56);

  const line = (u: number) => mouthY + curve * u * u + (confident ? u * 0.028 : 0);
  const opening = (u: number) =>
    open ? 0.125 * Math.max(0, 1 - u * u) ** 0.72 : 0.0105 * Math.max(0, 1 - u * u) ** 0.45;

  // 1. Inner lip seam (softly tinted, NOT a harsh pure-black line)
  const seamMat = new THREE.MeshBasicMaterial({
    color: open ? 0x3b181c : seamColor,
    transparent: !open,
    opacity: open ? 1 : 0.86,
  });
  patch(group, seamMat, 36, open ? 6 : 2, (u, t) => {
    const x = width * u;
    const y = line(u) - opening(u) * (1 - t);
    return v(x, y, surface(x, y) + 0.0045);
  }).name = 'mouthSeam';

  // 2. Subtle sculpted upper lip with gentle cupid's bow
  const upperLipMat = new THREE.MeshStandardMaterial({
    color: lipBase.clone().multiplyScalar(0.92),
    roughness: 0.62,
    metalness: 0.02,
    transparent: true,
    opacity: hasCustomLip ? 0.88 : 0.58,
    vertexColors: true,
  });
  const upper = patch(group, upperLipMat, 36, 5, (u, t) => {
    const x = width * u;
    const env = Math.max(0, 1 - u * u);
    const cupid = 0.010 * Math.cos(u * Math.PI * 2.2) * env;
    const height = (0.026 + cupid) * env;
    const y = line(u) + height * t;
    const relief = 0.009 * Math.sin(Math.PI * t) * env;
    return v(x, y, surface(x, y) + 0.003 + relief);
  });
  {
    const uv = upper.geometry.getAttribute('uv');
    const tint = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const f = Math.sin(uv.getY(i) * Math.PI) * (1 - (2 * uv.getX(i) - 1) ** 2);
      tint[i * 3] = 0.92 + 0.08 * f;
      tint[i * 3 + 1] = 0.90 + 0.06 * f;
      tint[i * 3 + 2] = 0.92 + 0.06 * f;
    }
    upper.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  }

  // 3. Soft rounded lower lip pillow with subtle center highlight
  const lowerLipMat = new THREE.MeshStandardMaterial({
    color: lipBase,
    roughness: hasCustomLip ? 0.44 : 0.54,
    metalness: 0.03,
    transparent: true,
    opacity: hasCustomLip ? 0.92 : 0.68,
    vertexColors: true,
  });
  const lower = patch(group, lowerLipMat, 36, 5, (u, t) => {
    const x = width * u;
    const env = Math.max(0, 1 - u * u);
    const y = line(u) - opening(u) - 0.044 * (1 - t) * env;
    const relief = 0.012 * Math.sin(Math.PI * t) * env;
    return v(x, y, surface(x, y) + relief + 0.0035 * t - 0.001);
  });
  {
    const uv = lower.geometry.getAttribute('uv');
    const tint = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const mid = 1 - (2 * uv.getX(i) - 1) ** 2;
      const plump = Math.sin(uv.getY(i) * Math.PI) * mid;
      tint[i * 3] = 0.94 + 0.14 * plump;
      tint[i * 3 + 1] = 0.88 + 0.12 * plump;
      tint[i * 3 + 2] = 0.90 + 0.14 * plump;
    }
    lower.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  }

  // 4. Clean subtle upper teeth strip on excited open smile
  if (open) {
    patch(
      group,
      new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.35 }),
      28,
      2,
      (u, t) => {
        const x = width * 0.9 * u;
        const y = line(u) - opening(u) * 0.34 * (1 - t);
        return v(x, y, surface(x, y) + 0.0075);
      }
    );
  }

  // 5. Sculpted moustache / full beard mustache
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
      const x = i < 8
        ? (i - 3.5) * 0.032
        : (i % 2 ? -1 : 1) * (0.31 + 0.24 * Math.abs(Math.cos(i * 2.39)));
      const y = i < 8
        ? -0.095 + 0.025 * Math.sin(i * 3.1)
        : -0.145 + 0.055 * Math.sin(4.8 * i);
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
      })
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
      uniform vec3 iris;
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
        vec2 p = (offset - gaze) / 0.112;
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
        vec3 white = vec3(0.985, 0.972, 0.955) * (0.68 + 0.32 * smoothstep(0., 0.18, lid));
        vec3 color = mix(white, ring, disk(r, 1.));
        color *= 1. - 0.38 * smoothstep(0.60, 0.90, lid);

        // Crisp primary & secondary catchlights
        color = mix(color, vec3(1.55), disk(length(p - vec2(-0.30, 0.35)), 0.205));
        color = mix(color, vec3(0.88), disk(length(p - vec2(0.32, -0.30)), 0.095));

        // Smooth lashline / optional eyeliner intensity
        float lashStart = mix(0.895, 0.855, liner);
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
  eyeliner = false
) {
  for (const mesh of group.children) {
    (mesh as THREE.Mesh).geometry?.dispose();
  }
  group.clear();

  mat.uniforms.liner.value = eyeliner || style === 'lash' ? 1 : 0;

  const almond = style === 'almond' || style === 'soft_almond';
  const lash = style === 'lash';
  const sharp = style === 'sharp';

  const width = sharp ? 0.188 : almond || lash ? 0.178 : 0.162;
  const height = sharp ? 0.106 : style === 'soft_almond' ? 0.118 : almond ? 0.112 : lash ? 0.124 : 0.138;
  const exponent = sharp ? 1.5 : almond ? 1.32 : 1.05;

  for (const side of [-1, 1]) {
    const cx = side * 0.328;
    const closed: number[] = [];
    const centers: number[] = [];
    const eye = patch(group, mat, 32, 12, (u, t) => {
      const dx = Math.sin((u * Math.PI) / 2);
      const f = Math.cos((u * Math.PI) / 2) ** exponent;
      const h = Math.min(1, t * 1.12);
      const lid = Math.max(0, t * 12 - 11);
      const showWing = lash || eyeliner;
      const wing = showWing ? Math.max(0, dx * side) ** 2.6 * lid : 0;
      const x = cx + width * dx + side * wing * (eyeliner ? 0.036 : 0.028);
      const tilt = sharp ? 0.022 : almond || lash ? 0.015 : 0.005;
      const mid = eyeY + tilt * dx * side;
      const edge = lid * f * (showWing ? 0.030 : 0.018) + wing * (eyeliner ? 0.030 : 0.022);
      const y = mid + height * (2 * h - 0.96) * f + edge;
      const shut = mid - 0.022 * f + edge;
      const base = 0.004 + 0.005 * f * h;
      closed.push(x, shut, surface(x, shut) + 0.004 + 0.005 * f);
      centers.push(cx - side * 0.010, eyeY + 0.012);
      return v(x, y, surface(x, y) + base + 0.034 * f * f * 4 * h * (1 - h));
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
    const focused = cfg.expression === 'focused' || cfg.expression === 'determined';
    const raised = cfg.expression === 'confident' && side > 0;
    const excited = cfg.expression === 'excited';
    const neutral = cfg.expression === 'neutral';
    const height = raised ? 0.295 : excited ? 0.312 : focused ? 0.236 : neutral ? 0.258 : 0.256;
    const tilt = focused ? 0.044 : raised ? -0.028 : neutral ? -0.006 : -0.014;
    const lifted: number[] = [];

    const brow = patch(group, mat, 24, 4, (u, t) => {
      const x = side * 0.328 + length * u;
      const s = u * side;
      const taper = (1 - s * s) ** 0.45 * (1 - 0.46 * s);
      const bend = style === 'sharp' ? 1 - Math.abs(s - 0.16) : (1 - s * s) * (1 + 0.32 * s);
      const y = height + arch * bend + tilt * s + (2 * t - 1) * thickness * taper;
      const relief = 0.004 + 0.013 * Math.sin(t * Math.PI) * taper;
      lifted.push(x, y + 0.056, surface(x, y + 0.056) + relief);
      return v(x, y, surface(x, y) + relief);
    });
    brow.geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(lifted, 3)];
    brow.updateMorphTargets();
    brow.name = 'brow';
  }
}
