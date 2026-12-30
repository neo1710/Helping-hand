import { dial, type Sculpt } from '../lib/avatarConfig';
import * as THREE from 'three';

/* ─────────────────────────── COORDINATE & RIG CONSTANTS ─────────────────────────── */
// Right-handed Y-up convention. Pedestal deck top is EXACTLY at y = -1.90.
// The neutral rig is roughly 3.6 heads tall including hair. Keep the bone lengths independent of mesh scale.

export const PEDESTAL_TOP_Y = -1.9;
export const BASE_THIGH_LEN = 0.688;
export const BASE_SHIN_LEN = 0.668;
export const BASE_SHOE_SOLE_DROP = 0.17;
export const BASE_TORSO_HEIGHT = 1.06;
export const BASE_UPPER_ARM_LEN = 0.485;
export const BASE_FOREARM_LEN = 0.431;
export const BASE_BODY_OFFSET_Y = 0.14;
export const BASE_HEAD_LOCAL_Y = 1.298;
export const BASE_HEAD_SCALE = 0.477;
export const BASE_SHOULDER_X = 0.354;
export const BASE_SHOULDER_Y = 0.84;
export const BASE_HIP_X = 0.163;

export interface BodyProfile {
  id: string;
  label: string;
  group: 'Base' | 'Feminine' | 'Masculine' | 'Neutral';
  sub: string;
  shoulderWidth: number; // multiplier on shoulder span & deltoid width
  chestWidth: number; // multiplier on upper torso width
  chestDepth: number; // multiplier on front-to-back chest depth
  bustCurve: number; // subtle stylized sculpted front bust curve (0..1)
  waistWidth: number; // multiplier on waist width
  waistDepth: number; // multiplier on waist depth
  hipWidth: number; // multiplier on pelvis & upper hip width
  hipDepth: number; // multiplier on hip/glute depth
  armThickness: number; // multiplier on arm radii
  thighThickness: number; // multiplier on thigh radii
  calfThickness: number; // multiplier on calf radii
  neckRadius: number; // multiplier on neck thickness
  headScale: number; // multiplier on head scale
  heightScale: number; // gentle height multiplier (affects legs slightly more than head)
  shoulderSlope: number; // 0 = athletic square, 1 = softer sloping shoulders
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
    defaultFace: {
      headShape: 'oval',
      chinStyle: 'soft',
      noseStyle: 'button',
      eyebrowStyle: 'arched',
      eyeStyle: 'round',
    },
  },
  female: {
    id: 'female',
    label: 'Feminine',
    group: 'Feminine',
    sub: 'Soft hourglass',
    shoulderWidth: 0.87,
    chestWidth: 0.9,
    chestDepth: 0.98,
    bustCurve: 0.58,
    waistWidth: 0.72,
    waistDepth: 0.8,
    hipWidth: 1.12,
    hipDepth: 1.09,
    armThickness: 0.84,
    thighThickness: 1.02,
    calfThickness: 0.92,
    neckRadius: 0.84,
    headScale: 0.98,
    heightScale: 0.96,
    shoulderSlope: 0.72,
    defaultFace: {
      headShape: 'heart',
      chinStyle: 'soft',
      noseStyle: 'cute',
      eyebrowStyle: 'soft',
      eyeStyle: 'lash',
    },
  },
  male: {
    id: 'male',
    label: 'Masculine',
    group: 'Masculine',
    sub: 'Broad & strong',
    shoulderWidth: 1.14,
    chestWidth: 1.1,
    chestDepth: 1.06,
    bustCurve: 0.0,
    waistWidth: 0.94,
    waistDepth: 0.96,
    hipWidth: 0.96,
    hipDepth: 0.98,
    armThickness: 1.1,
    thighThickness: 1.04,
    calfThickness: 1.05,
    neckRadius: 1.12,
    headScale: 1.0,
    heightScale: 1.03,
    shoulderSlope: 0.14,
    defaultFace: {
      headShape: 'chiseled',
      chinStyle: 'strong',
      noseStyle: 'sculpted',
      eyebrowStyle: 'bold',
      eyeStyle: 'almond',
    },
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
    waistDepth: 0.8,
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
    shoulderWidth: 1.1,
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
    hipWidth: 0.9,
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
    defaultFace: {
      headShape: 'round',
      chinStyle: 'soft',
      noseStyle: 'cute',
      eyebrowStyle: 'arched',
      eyeStyle: 'lash',
    },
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
    armThickness: 0.8,
    thighThickness: 0.9,
    calfThickness: 0.84,
    neckRadius: 0.84,
    headScale: 0.94,
    heightScale: 0.89,
    shoulderSlope: 0.68,
    defaultFace: {
      headShape: 'heart',
      chinStyle: 'soft',
      noseStyle: 'cute',
      eyebrowStyle: 'soft',
      eyeStyle: 'round',
    },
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
    waistDepth: 1.2,
    hipWidth: 1.2,
    hipDepth: 1.18,
    armThickness: 1.16,
    thighThickness: 1.2,
    calfThickness: 1.14,
    neckRadius: 1.14,
    headScale: 1.01,
    heightScale: 0.98,
    shoulderSlope: 0.56,
  },
};

BODY_PROFILES.neutral = {
  ...BODY_PROFILES.classic,
  id: 'neutral',
  label: 'Neutral',
  group: 'Neutral',
  shoulderWidth: 0.94,
  chestWidth: 0.94,
  waistWidth: 0.88,
  hipWidth: 1.05,
  armThickness: 0.92,
  thighThickness: 0.96,
  shoulderSlope: 0.48,
  heightScale: 0.98,
};
BODY_PROFILES.tall = {
  ...BODY_PROFILES.slim,
  id: 'tall',
  label: 'Tall',
  shoulderWidth: 1.01,
  chestWidth: 0.98,
  waistWidth: 0.85,
  hipWidth: 0.97,
  armThickness: 0.96,
  thighThickness: 0.97,
  heightScale: 1.11,
  headScale: 1.03,
};

export const BODY_STYLE_LIST: BodyProfile[] = Object.values(BODY_PROFILES);

export function getBodyProfile(id = 'classic', s?: Sculpt) {
  const base = Object.hasOwn(BODY_PROFILES, id) ? BODY_PROFILES[id] : BODY_PROFILES.classic;
  const build = dial(s, 'build');
  const height = base.heightScale - 1 + 0.068 * dial(s, 'height');
  const length = 1 + height * 0.95 + dial(s, 'limbs') * 0.055;
  return {
    ...base,
    shoulderWidth: base.shoulderWidth + dial(s, 'shoulders') * 0.105,
    chestWidth: base.chestWidth + build * 0.09,
    chestDepth: base.chestDepth + build * 0.11,
    waistWidth: base.waistWidth + dial(s, 'waist') * 0.12 + build * 0.035,
    waistDepth: base.waistDepth + dial(s, 'waist') * 0.08 + build * 0.05,
    hipWidth: base.hipWidth + dial(s, 'hips') * 0.1,
    hipDepth: base.hipDepth + dial(s, 'hips') * 0.07,
    thighThickness: base.thighThickness + build * 0.09,
    armThickness: base.armThickness + build * 0.115,
    calfThickness: base.calfThickness + build * 0.08,
    torso: 0.73 + height * 0.42,
    thigh: BASE_THIGH_LEN * length,
    shin: BASE_SHIN_LEN * length,
    upper: BASE_UPPER_ARM_LEN * (1 + (length - 1) * 0.72),
    lower: BASE_FOREARM_LEN * (1 + (length - 1) * 0.72),
  };
}

/**
 * Evaluate smooth torso horizontal width & front/back depth multipliers at torso height y ∈ [0, 1.06].
 * Used by BOTH garments AND tailored trims so buttons, zippers, pockets, and belts never clip.
 */
export function torsoScaleAt(
  y: number,
  profile: BodyProfile,
  loose = false,
): { sx: number; szFront: number; szBack: number } {
  const t = THREE.MathUtils.clamp(y / BASE_TORSO_HEIGHT, 0, 1);
  const waistBell = Math.exp(-(((t - 0.26) / 0.24) ** 2));
  const hipBell = Math.exp(-(((t + 0.08) / 0.25) ** 2));
  const chestBell = Math.exp(-(((t - 0.68) / 0.22) ** 2));
  const shoulderBlend = THREE.MathUtils.smoothstep(t, 0.52, 0.95);

  const looseEase = loose ? 0.42 : 0.0;
  const effWaistW = THREE.MathUtils.lerp(profile.waistWidth, Math.max(profile.waistWidth, 0.92), looseEase);
  const effWaistD = THREE.MathUtils.lerp(profile.waistDepth, Math.max(profile.waistDepth, 0.92), looseEase);

  const sx =
    THREE.MathUtils.lerp(effWaistW, profile.shoulderWidth, shoulderBlend) +
    (profile.hipWidth - effWaistW) * (loose ? 0.52 : 0.38) * hipBell +
    (profile.chestWidth - effWaistW) * 0.74 * chestBell -
    (1 - effWaistW) * 0.05 * waistBell;

  const bustBump = profile.bustCurve * (loose ? 0.35 : 0.95) * Math.exp(-(((t - 0.64) / 0.16) ** 2)) * 0.24;
  const szBack =
    THREE.MathUtils.lerp(effWaistD, profile.chestDepth, shoulderBlend) +
    (profile.hipDepth - effWaistD) * 0.6 * hipBell -
    (1 - effWaistD) * 0.04 * waistBell;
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
  outerRgba = 'rgba(255,255,255,0)',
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

export function getCachedFabricBump(kind: 'cotton' | 'denim' | 'knit' | 'leather'): THREE.DataTexture {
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
        const pebble =
          Math.sin(x * 0.55 + Math.cos(y * 0.48) * 2.1) * 18 + Math.cos(y * 0.67 + x * 0.31) * 14;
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
