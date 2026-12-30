import * as THREE from 'three';

/* ─────────────────────────── COORDINATE & RIG CONSTANTS ─────────────────────────── */
// Right-handed Y-up convention. Pedestal deck top is EXACTLY at y = -1.90.
// Proportions are calibrated for a sleek, appealing stylized humanoid (~5.2 heads tall):
// readable expressive face without an oversized bobblehead or stubby limbs.

export const PEDESTAL_TOP_Y = -1.90;
export const BASE_THIGH_LEN = 0.56;
export const BASE_SHIN_LEN = 0.56;
export const BASE_SHOE_SOLE_DROP = 0.17;
export const BASE_TORSO_HEIGHT = 1.06;
export const BASE_UPPER_ARM_LEN = 0.40;
export const BASE_FOREARM_LEN = 0.37;
export const BASE_BODY_OFFSET_Y = 0.14;
export const BASE_HEAD_LOCAL_Y = 1.98;
export const BASE_HEAD_SCALE = 0.72;
export const BASE_SHOULDER_X = 0.56;
export const BASE_SHOULDER_Y = 0.84;
export const BASE_HIP_X = 0.22;

export interface BodyProfile {
  id: string;
  label: string;
  group: 'Base' | 'Feminine' | 'Masculine' | 'Neutral';
  sub: string;
  shoulderWidth: number;   // multiplier on shoulder span & deltoid width
  chestWidth: number;      // multiplier on upper torso width
  chestDepth: number;      // multiplier on front-to-back chest depth
  bustCurve: number;       // subtle stylized sculpted front bust curve (0..1)
  waistWidth: number;      // multiplier on waist width
  waistDepth: number;      // multiplier on waist depth
  hipWidth: number;        // multiplier on pelvis & upper hip width
  hipDepth: number;        // multiplier on hip/glute depth
  armThickness: number;    // multiplier on arm radii
  thighThickness: number;  // multiplier on thigh radii
  calfThickness: number;   // multiplier on calf radii
  neckRadius: number;      // multiplier on neck thickness
  headScale: number;       // multiplier on head scale
  heightScale: number;     // gentle height multiplier (affects legs slightly more than head)
  shoulderSlope: number;   // 0 = athletic square, 1 = softer sloping shoulders
  defaultFace?: {
    headShape: string;
    chinStyle: string;
    noseStyle: string;
    eyebrowStyle: string;
    eyeStyle: string;
  };
}

export const BODY_PROFILES: Record<string, BodyProfile> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    group: 'Base',
    sub: 'Balanced hero',
    shoulderWidth: 1.0,
    chestWidth: 1.0,
    chestDepth: 1.0,
    bustCurve: 0.0,
    waistWidth: 0.96,
    waistDepth: 0.95,
    hipWidth: 1.0,
    hipDepth: 1.0,
    armThickness: 1.0,
    thighThickness: 1.0,
    calfThickness: 1.0,
    neckRadius: 1.0,
    headScale: 1.0,
    heightScale: 1.0,
    shoulderSlope: 0.35,
    defaultFace: { headShape: 'oval', chinStyle: 'soft', noseStyle: 'button', eyebrowStyle: 'arched', eyeStyle: 'round' },
  },
  female: {
    id: 'female',
    label: 'Feminine',
    group: 'Feminine',
    sub: 'Soft hourglass',
    shoulderWidth: 0.87,
    chestWidth: 0.90,
    chestDepth: 0.98,
    bustCurve: 0.58,
    waistWidth: 0.72,
    waistDepth: 0.80,
    hipWidth: 1.12,
    hipDepth: 1.09,
    armThickness: 0.84,
    thighThickness: 1.02,
    calfThickness: 0.92,
    neckRadius: 0.84,
    headScale: 0.98,
    heightScale: 0.96,
    shoulderSlope: 0.72,
    defaultFace: { headShape: 'heart', chinStyle: 'soft', noseStyle: 'cute', eyebrowStyle: 'soft', eyeStyle: 'lash' },
  },
  male: {
    id: 'male',
    label: 'Masculine',
    group: 'Masculine',
    sub: 'Broad & strong',
    shoulderWidth: 1.14,
    chestWidth: 1.10,
    chestDepth: 1.06,
    bustCurve: 0.0,
    waistWidth: 0.94,
    waistDepth: 0.96,
    hipWidth: 0.96,
    hipDepth: 0.98,
    armThickness: 1.10,
    thighThickness: 1.04,
    calfThickness: 1.05,
    neckRadius: 1.12,
    headScale: 1.0,
    heightScale: 1.03,
    shoulderSlope: 0.14,
    defaultFace: { headShape: 'chiseled', chinStyle: 'strong', noseStyle: 'sculpted', eyebrowStyle: 'bold', eyeStyle: 'almond' },
  },
  slim: {
    id: 'slim',
    label: 'Slim',
    group: 'Neutral',
    sub: 'Lean & tall',
    shoulderWidth: 0.88,
    chestWidth: 0.86,
    chestDepth: 0.86,
    bustCurve: 0.08,
    waistWidth: 0.78,
    waistDepth: 0.80,
    hipWidth: 0.88,
    hipDepth: 0.88,
    armThickness: 0.82,
    thighThickness: 0.84,
    calfThickness: 0.82,
    neckRadius: 0.88,
    headScale: 0.97,
    heightScale: 1.04,
    shoulderSlope: 0.45,
  },
  athletic: {
    id: 'athletic',
    label: 'Athletic',
    group: 'Neutral',
    sub: 'Toned V-frame',
    shoulderWidth: 1.10,
    chestWidth: 1.08,
    chestDepth: 1.05,
    bustCurve: 0.15,
    waistWidth: 0.83,
    waistDepth: 0.88,
    hipWidth: 0.96,
    hipDepth: 1.0,
    armThickness: 1.08,
    thighThickness: 1.08,
    calfThickness: 1.08,
    neckRadius: 1.06,
    headScale: 0.98,
    heightScale: 1.02,
    shoulderSlope: 0.18,
  },
  broad: {
    id: 'broad',
    label: 'Broad',
    group: 'Masculine',
    sub: 'Powerful stance',
    shoulderWidth: 1.22,
    chestWidth: 1.18,
    chestDepth: 1.12,
    bustCurve: 0.0,
    waistWidth: 1.06,
    waistDepth: 1.04,
    hipWidth: 1.04,
    hipDepth: 1.02,
    armThickness: 1.18,
    thighThickness: 1.12,
    calfThickness: 1.12,
    neckRadius: 1.18,
    headScale: 1.01,
    heightScale: 1.04,
    shoulderSlope: 0.12,
  },
  tapered: {
    id: 'tapered',
    label: 'Tapered',
    group: 'Masculine',
    sub: 'Wide to trim',
    shoulderWidth: 1.15,
    chestWidth: 1.09,
    chestDepth: 1.03,
    bustCurve: 0.0,
    waistWidth: 0.78,
    waistDepth: 0.82,
    hipWidth: 0.90,
    hipDepth: 0.93,
    armThickness: 1.02,
    thighThickness: 0.95,
    calfThickness: 0.94,
    neckRadius: 1.04,
    headScale: 0.98,
    heightScale: 1.02,
    shoulderSlope: 0.16,
  },
  curvy: {
    id: 'curvy',
    label: 'Curvy',
    group: 'Feminine',
    sub: 'Full hourglass',
    shoulderWidth: 0.88,
    chestWidth: 0.96,
    chestDepth: 1.06,
    bustCurve: 0.82,
    waistWidth: 0.74,
    waistDepth: 0.84,
    hipWidth: 1.24,
    hipDepth: 1.18,
    armThickness: 0.93,
    thighThickness: 1.16,
    calfThickness: 1.0,
    neckRadius: 0.86,
    headScale: 0.98,
    heightScale: 0.96,
    shoulderSlope: 0.76,
    defaultFace: { headShape: 'round', chinStyle: 'soft', noseStyle: 'cute', eyebrowStyle: 'arched', eyeStyle: 'lash' },
  },
  petite: {
    id: 'petite',
    label: 'Petite',
    group: 'Feminine',
    sub: 'Compact & light',
    shoulderWidth: 0.82,
    chestWidth: 0.84,
    chestDepth: 0.89,
    bustCurve: 0.34,
    waistWidth: 0.73,
    waistDepth: 0.79,
    hipWidth: 0.96,
    hipDepth: 0.96,
    armThickness: 0.80,
    thighThickness: 0.90,
    calfThickness: 0.84,
    neckRadius: 0.84,
    headScale: 1.03,
    heightScale: 0.89,
    shoulderSlope: 0.68,
    defaultFace: { headShape: 'heart', chinStyle: 'soft', noseStyle: 'cute', eyebrowStyle: 'soft', eyeStyle: 'round' },
  },
  fuller: {
    id: 'fuller',
    label: 'Fuller',
    group: 'Neutral',
    sub: 'Soft & grounded',
    shoulderWidth: 1.08,
    chestWidth: 1.16,
    chestDepth: 1.18,
    bustCurve: 0.28,
    waistWidth: 1.18,
    waistDepth: 1.20,
    hipWidth: 1.20,
    hipDepth: 1.18,
    armThickness: 1.16,
    thighThickness: 1.20,
    calfThickness: 1.14,
    neckRadius: 1.14,
    headScale: 1.01,
    heightScale: 0.98,
    shoulderSlope: 0.56,
  },
};

export const BODY_STYLE_LIST: BodyProfile[] = Object.values(BODY_PROFILES);

export function getBodyProfile(bodyStyle?: string): BodyProfile {
  return BODY_PROFILES[bodyStyle || 'classic'] || BODY_PROFILES.classic;
}

/**
 * Evaluate smooth torso horizontal width & front/back depth multipliers at torso height y ∈ [0, 1.06].
 * Used by BOTH garments AND tailored trims so buttons, zippers, pockets, and belts never clip.
 */
export function torsoScaleAt(
  y: number,
  profile: BodyProfile,
  loose = false
): { sx: number; szFront: number; szBack: number } {
  const t = THREE.MathUtils.clamp(y / BASE_TORSO_HEIGHT, 0, 1);
  const waistBell = Math.exp(-(((t - 0.26) / 0.24) ** 2));
  const hipBell = Math.exp(-(((t - 0.0) / 0.22) ** 2));
  const chestBell = Math.exp(-(((t - 0.68) / 0.22) ** 2));
  const shoulderBlend = THREE.MathUtils.smoothstep(t, 0.52, 0.95);

  const looseEase = loose ? 0.42 : 0.0;
  const effWaistW = THREE.MathUtils.lerp(profile.waistWidth, Math.max(profile.waistWidth, 0.92), looseEase);
  const effWaistD = THREE.MathUtils.lerp(profile.waistDepth, Math.max(profile.waistDepth, 0.92), looseEase);

  const sx =
    THREE.MathUtils.lerp(effWaistW, profile.shoulderWidth, shoulderBlend)
    + (profile.hipWidth - effWaistW) * 0.48 * hipBell
    + (profile.chestWidth - effWaistW) * 0.14 * chestBell
    - (1 - effWaistW) * 0.05 * waistBell;

  const bustBump = profile.bustCurve * (loose ? 0.35 : 0.95) * Math.exp(-(((t - 0.64) / 0.16) ** 2)) * 0.24;
  const szBack =
    THREE.MathUtils.lerp(effWaistD, profile.chestDepth, shoulderBlend)
    + (profile.hipDepth - effWaistD) * 0.38 * hipBell
    - (1 - effWaistD) * 0.04 * waistBell;
  const szFront = szBack + bustBump;

  return { sx, szFront, szBack };
}

/** Smoothly deformed torso cross-section radius for base garments. */
export function baseTorsoRadius(y: number, profile: BodyProfile, loose = false): number {
  const t = THREE.MathUtils.clamp(y / BASE_TORSO_HEIGHT, 0, 1);
  // Subtle natural contour: gently fuller hips, defined waist, broader ribcage/shoulders
  const rib = 0.505 + 0.075 * THREE.MathUtils.smoothstep(t, 0.25, 0.85);
  const waistDip = -0.022 * Math.exp(-(((t - 0.27) / 0.2) ** 2));
  const hipFlare = 0.028 * Math.exp(-(((t - 0.0) / 0.2) ** 2));
  const ease = loose ? 0.055 : 0.0;
  // Taper softly into the neck/shoulder line at the top
  const slopeDrop = THREE.MathUtils.smoothstep(t, 0.84, 1.0) * (0.045 + profile.shoulderSlope * 0.045);
  return rib + waistDip + hipFlare + ease - slopeDrop;
}

/* ─────────────────────────── SHARED TEXTURE CACHE ─────────────────────────── */
// Prevents GPU texture leaks across avatar updates & multiple canvases.

const textureCache = new Map<string, THREE.Texture>();

export function getCachedGlowTexture(
  innerRgba = 'rgba(255,255,255,0.92)',
  outerRgba = 'rgba(255,255,255,0)'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `glow:${innerRgba}|${outerRgba}`;
  const cached = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, innerRgba.replace(/[\d.]+\)$/, '0.28)'));
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

export function getCachedFabricBump(
  kind: 'cotton' | 'denim' | 'knit' | 'leather'
): THREE.DataTexture {
  const key = `bump:${kind}`;
  const cached = textureCache.get(key) as THREE.DataTexture | undefined;
  if (cached) return cached;

  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let val = 128;
      if (kind === 'denim') {
        const twill = Math.sin((x + y) * 0.95) * 42 + Math.cos((x - y * 0.25) * 1.4) * 16;
        val = 128 + twill;
      } else if (kind === 'knit') {
        const rib = Math.sin(x * 0.78) * 38 + Math.cos(y * 1.1 + Math.sin(x * 0.78) * 0.6) * 28;
        val = 128 + rib;
      } else if (kind === 'leather') {
        const pebble = Math.sin(x * 0.55 + Math.cos(y * 0.48) * 2.1) * 18 + Math.cos(y * 0.67 + x * 0.31) * 14;
        val = 128 + pebble;
      } else {
        const weave = Math.sin(x * 1.35) * 11 + Math.sin(y * 1.35) * 11;
        val = 128 + weave;
      }
      const c = Math.max(0, Math.min(255, Math.round(val)));
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = c;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'denim' ? 6 : 5, kind === 'denim' ? 6 : 5);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  textureCache.set(key, tex);
  return tex;
}

/* ─────────────────────────── SCULPTED 5-FINGER HAND ─────────────────────────── */

export type HandPose = 'relaxed' | 'open' | 'wave' | 'grip' | 'victory' | 'fist';

export function buildSculptedHand(
  side: -1 | 1,
  handMat: THREE.Material,
  nailAccentMat?: THREE.Material,
  scale = 1.0
): THREE.Group {
  const hand = new THREE.Group();
  hand.name = 'wrist';
  hand.scale.setScalar(scale);

  // Smooth wrist bridge so hand flows naturally from forearm cuff
  const wrist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.065, 14),
    handMat
  );
  wrist.scale.set(1.06, 1, 0.80);
  wrist.position.set(0, -0.015, 0);
  hand.add(wrist);

  // Sculpted trapezoidal palm (narrower at wrist, wider at knuckles, slightly cupped)
  const palmGeo = new THREE.SphereGeometry(0.095, 18, 14);
  const pp = palmGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i);
    const y = pp.getY(i);
    let z = pp.getZ(i);
    const topFactor = THREE.MathUtils.smoothstep(-y, -0.06, 0.08);
    x *= 0.78 + 0.34 * topFactor; // widens toward knuckles
    z *= 0.48; // flattened palm
    // Subtle palmar cup inward
    if (z * side < 0) z += side * 0.01 * (1 - (x / 0.09) ** 2);
    pp.setXYZ(i, x, y * 1.12, z);
  }
  palmGeo.computeVertexNormals();
  const palm = new THREE.Mesh(palmGeo, handMat);
  palm.position.set(0, -0.088, 0.005);
  // Orient palm inward toward body in relaxed pose
  palm.rotation.y = side * (Math.PI * 0.5);
  hand.add(palm);

  const fingersGroup = new THREE.Group();
  fingersGroup.name = 'fingers';
  fingersGroup.position.set(0, -0.088, 0.005);
  fingersGroup.rotation.y = side * (Math.PI * 0.5);
  hand.add(fingersGroup);

  // Four fingers: index (front), middle, ring, pinky (back)
  const specs = [
    { name: 'index',  x:  0.066, len: 0.092, r: 0.021, curl: 0.24, splay:  0.08 },
    { name: 'middle', x:  0.022, len: 0.104, r: 0.0215, curl: 0.28, splay:  0.01 },
    { name: 'ring',   x: -0.022, len: 0.095, r: 0.020, curl: 0.32, splay: -0.04 },
    { name: 'pinky',  x: -0.063, len: 0.074, r: 0.017, curl: 0.36, splay: -0.10 },
  ];

  // Adjust sign so index is always on the forward (+Z in torso frame) side
  specs.forEach((f) => {
    const fx = f.x * (-side);
    const splayZ = f.splay * (-side);
    const knucklePivot = new THREE.Group();
    knucklePivot.name = f.name;
    knucklePivot.position.set(fx, -0.086, 0.0);
    knucklePivot.rotation.z = splayZ;
    knucklePivot.rotation.x = side * f.curl;

    // Knuckle pad
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(f.r * 1.06, 10, 8), handMat);
    knucklePivot.add(knuckle);

    // Proximal phalanx
    const pLen = f.len * 0.54;
    const prox = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, pLen, 6, 10), handMat);
    prox.position.set(0, -pLen * 0.5 - 0.008, 0);
    knucklePivot.add(prox);

    // Distal phalanx pivot
    const midPivot = new THREE.Group();
    midPivot.name = `${f.name}_dist`;
    midPivot.position.set(0, -pLen - 0.012, 0);
    midPivot.rotation.x = side * (f.curl * 0.72);
    const dLen = f.len * 0.42;
    const dist = new THREE.Mesh(new THREE.CapsuleGeometry(f.r * 0.84, dLen, 6, 10), handMat);
    dist.position.set(0, -dLen * 0.5, 0);
    midPivot.add(dist);

    if (nailAccentMat) {
      const nail = new THREE.Mesh(new THREE.SphereGeometry(f.r * 0.55, 8, 6), nailAccentMat);
      nail.scale.set(0.9, 1.0, 0.4);
      nail.position.set(0, -dLen - 0.006, -side * f.r * 0.65);
      midPivot.add(nail);
    }

    knucklePivot.add(midPivot);
    knucklePivot.userData = { baseCurl: f.curl, baseSplay: splayZ, side };
    fingersGroup.add(knucklePivot);
  });

  // Opposable thumb on the index side (+X when side=-1, -X when side=1)
  const thumbPivot = new THREE.Group();
  thumbPivot.name = 'thumb';
  thumbPivot.position.set(-side * 0.082, -0.022, -side * 0.022);
  thumbPivot.rotation.z = -side * 0.62;
  thumbPivot.rotation.x = side * 0.34;
  const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), handMat);
  thenar.scale.set(0.95, 1.25, 0.85);
  thumbPivot.add(thenar);
  const tProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.056, 6, 10), handMat);
  tProx.position.set(0, -0.038, 0);
  thumbPivot.add(tProx);
  const tDist = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.044, 6, 10), handMat);
  tDist.position.set(side * 0.008, -0.082, 0);
  tDist.rotation.z = side * 0.3;
  thumbPivot.add(tDist);
  thumbPivot.userData = { baseCurl: 0.34, baseSplay: -side * 0.62, side };
  fingersGroup.add(thumbPivot);

  return hand;
}

/** Smoothly animate finger curl/splay on a hand built with buildSculptedHand. */
export function poseHand(hand: THREE.Object3D | null | undefined, pose: HandPose, dt: number) {
  if (!hand) return;
  const fg = hand.getObjectByName('fingers');
  if (!fg) return;
  const k = 1 - Math.exp(-16 * dt);

  for (const child of fg.children) {
    const { baseCurl = 0.28, baseSplay = 0, side = 1 } = child.userData as {
      baseCurl: number;
      baseSplay: number;
      side: number;
    };
    let curl = baseCurl;
    let splay = baseSplay;
    if (pose === 'open' || pose === 'wave') {
      curl = child.name === 'thumb' ? 0.14 : 0.04;
      splay = baseSplay * 1.6;
    } else if (pose === 'grip' || pose === 'fist') {
      curl = child.name === 'thumb' ? 0.85 : pose === 'fist' ? 1.48 : 1.15;
      splay = baseSplay * 0.25;
    } else if (pose === 'victory') {
      if (child.name === 'index' || child.name === 'middle') {
        curl = 0.04;
        splay = child.name === 'index' ? -side * 0.24 : side * 0.18;
      } else {
        curl = 1.38;
        splay = baseSplay * 0.2;
      }
    }
    child.rotation.x = THREE.MathUtils.lerp(child.rotation.x, side * curl, k);
    child.rotation.z = THREE.MathUtils.lerp(child.rotation.z, splay, k);
    const dist = child.getObjectByName(`${child.name}_dist`);
    if (dist) {
      dist.rotation.x = THREE.MathUtils.lerp(dist.rotation.x, side * curl * 0.72, k);
    }
  }
}

/** Generate a smooth anatomical limb LatheGeometry (no harsh cylinders!). */
export function sculptLimbGeometry(
  stops: [number, number][],
  radialSegments = 22
): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    stops.map(([r, y]) => new THREE.Vector2(r, y)),
    radialSegments
  );
}
