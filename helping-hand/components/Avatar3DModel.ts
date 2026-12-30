import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';
import { garment, sleevelessTop, tailor, footwear, cord, applyGarmentMaterial } from './AvatarWardrobe';
import { electricGuitar, trailPack, powerPack, mountedSwords, backMount } from './AvatarGear';
import { bell, complexion, noseHeight, lips, eyeMaterial, buildEyes, buildEyebrowPair } from './AvatarFace';
import { dressLeg, buildSkirt } from './AvatarLegwear';
import { sculptHair } from './AvatarHair';
import {
  PEDESTAL_TOP_Y as ANAT_PEDESTAL_TOP_Y,
  BASE_THIGH_LEN,
  BASE_SHIN_LEN,
  BASE_SHOE_SOLE_DROP,
  BASE_UPPER_ARM_LEN,
  BASE_FOREARM_LEN,
  BASE_BODY_OFFSET_Y,
  BASE_HEAD_LOCAL_Y,
  BASE_HEAD_SCALE,
  BASE_SHOULDER_X,
  BASE_SHOULDER_Y,
  BASE_HIP_X,
  getBodyProfile,
  torsoScaleAt,
  getCachedGlowTexture,
  buildSculptedHand,
  poseHand,
  sculptLimbGeometry,
  type HandPose,
} from './AvatarAnatomy';
import {
  resolveEffectiveGarments,
  attachExtraAccessory,
  attachWristAccessory,
  attachBagAccessory,
} from './AvatarOutfits';

/* ─────────────────────────── TUNABLE CONSTANTS ─────────────────────────── */

export const HEAD = { rx: 0.87, ry: 1.04, rz: 0.90 };
export const HEAD_LOCAL_Y = BASE_HEAD_LOCAL_Y;
export const BODY_OFFSET_Y = BASE_BODY_OFFSET_Y;   // torso/bodyGroup offset relative to hipGroup
export const PEDESTAL_TOP_Y = ANAT_PEDESTAL_TOP_Y; // exact top surface of pedestal deck
export const EYE_Y = 0.035;           // height of eyes in head space

export const HIP_X = BASE_HIP_X;
export const THIGH_LEN = BASE_THIGH_LEN;
export const SHIN_LEN = BASE_SHIN_LEN;
export const SHOE_SOLE_DROP = BASE_SHOE_SOLE_DROP;
export const HIP_REST_Y = PEDESTAL_TOP_Y + THIGH_LEN + SHIN_LEN + SHOE_SOLE_DROP;
export const HEAD_Y = HIP_REST_Y + BODY_OFFSET_Y + HEAD_LOCAL_Y;

export const SHOULDER_X = BASE_SHOULDER_X;
export const SHOULDER_Y = BASE_SHOULDER_Y;
export const UPPER_ARM_LEN = BASE_UPPER_ARM_LEN;
export const FOREARM_LEN = BASE_FOREARM_LEN;

export const HAIR_THICKNESS = 0.062;
export const HAIRLINE_Y = 0.34;
export const HAIR_TILT = -0.14;

export const DEFAULT_EYE_COLOR = 0x1a1a2e;
export const DEFAULT_OUTFIT_COLOR = '#1e293b';
export const DEFAULT_PANTS_COLOR = '#0f172a';

export const Y_AXIS = new THREE.Vector3(0, 1, 0);
export const Z_AXIS = new THREE.Vector3(0, 0, 1);

export type SkullPoint = { pos: THREE.Vector3; normal: THREE.Vector3 };
export type HeadShape = 'round' | 'oval' | 'square' | 'heart' | 'diamond' | 'chiseled' | string;
export type ChinStyle = 'soft' | 'pointed' | 'square' | 'cleft' | 'strong' | string;
export type NoseStyle = 'button' | 'cute' | 'pointed' | 'sculpted' | 'broad' | 'none' | string;
export type EyebrowStyle = 'arched' | 'soft' | 'bold' | 'sharp' | 'none' | string;

/** Active skull sculpting profile used by placement helpers so features hug the surface. */
const activeSkull = {
  headShape: 'oval' as HeadShape,
  chinStyle: 'soft' as ChinStyle,
};

// Anatomically balanced horizontal skull sections:
// - Rounded natural cranium extending slightly backward (no flat back!)
// - Smooth forehead, subtle temple contour, defined cheekbones, smooth jaw taper
// - NO protruding crescent-moon chin bulge in side/3-4 profile!
function section(y: number, shape: HeadShape, chin: ChinStyle) {
  const r = getHeadRadii(shape);
  const low = Math.max(0, -y);
  const high = Math.max(0, y);

  // Smooth jaw taper from mid-cheek to chin
  const jaw = THREE.MathUtils.smoothstep(low, 0.02, 0.96);
  const chinRound = THREE.MathUtils.smoothstep(low, 0.62, 1.0);
  const cheek = bell(y + 0.06, 0.28);
  const temple = bell(y - 0.34, 0.24);
  const forehead = THREE.MathUtils.smoothstep(high, 0.2, 0.85);

  let width = 1.0 - 0.028 * temple - 0.20 * jaw - 0.14 * chinRound;
  if (shape === 'round') width = 1.03 - 0.14 * jaw - 0.11 * chinRound;
  if (shape === 'oval') width = 0.98 - 0.025 * temple - 0.21 * jaw - 0.13 * chinRound;
  if (shape === 'square') width = 1.03 - 0.05 * jaw - 0.10 * chinRound;
  if (shape === 'heart') width = 1.03 + 0.04 * forehead - 0.27 * jaw - 0.16 * chinRound;
  if (shape === 'diamond') width = 0.96 - 0.05 * forehead + 0.10 * cheek - 0.27 * jaw - 0.15 * chinRound;
  if (shape === 'chiseled') width = 1.02 + 0.06 * cheek - 0.10 * jaw - 0.10 * chinRound;

  if (chin === 'square') width += 0.09 * chinRound;
  if (chin === 'pointed') width -= 0.10 * chinRound;
  if (chin === 'strong') width += 0.05 * jaw;

  // Natural profile depth: gentle cranium curve at back + subtle face projection
  const depthScale = 1.0 - 0.16 * low * low - 0.04 * high * high;
  // Tiny subtle chin forward/back offset ONLY (0.01..0.065 instead of 0.37!)
  const chinOffset =
    chin === 'strong' ? 0.065 : chin === 'square' ? 0.048 : chin === 'pointed' ? 0.036 : 0.024;
  const craniumBack = -0.055 * bell(y - 0.18, 0.56);
  const jawUnderTuck = -0.035 * THREE.MathUtils.smoothstep(low, 0.72, 1.0);

  return {
    rx: r.rx * Math.max(0.32, width),
    ry: r.ry,
    rz: r.rz * Math.max(0.45, depthScale),
    center: craniumBack + chinOffset * (low ** 2.2) + jawUnderTuck,
  };
}

function sculptZ(x: number, y: number, uz: number, ring: ReturnType<typeof section>, chin: ChinStyle, noseStyle: string) {
  const depth = ring.center + ring.rz * uz;
  if (uz <= 0.12) return depth;
  const front = THREE.MathUtils.smoothstep(uz, 0.12, 0.62);
  const ax = Math.abs(x);
  // Subtle rounded forehead brow plane, concave eye sockets, smooth cheeks, soft muzzle/chin
  const browPlane = 0.022 * bell(y - 0.30, 0.20) * bell(x, 0.52);
  const socket = bell(ax - 0.325, 0.19) * bell(y - EYE_Y, 0.138);
  const cheek = bell(ax - 0.455, 0.22) * bell(y + 0.17, 0.165);
  const muzzle = bell(x, 0.30) * bell(y + 0.355, 0.145);
  const chinPad = bell(x, 0.22) * bell(y + 0.64, 0.125);
  const cleft = chin === 'cleft' ? 0.032 * bell(x, 0.062) * bell(y + 0.73, 0.088) : 0;
  const faceFlatten = -0.032 * bell(y - 0.06, 0.55) * bell(x, 0.55);

  return (
    depth +
    front *
      (faceFlatten +
        browPlane -
        0.044 * socket +
        0.036 * cheek +
        0.028 * muzzle +
        0.024 * chinPad -
        cleft +
        noseHeight(x, y, noseStyle))
  );
}

export function deformSkullVertex(
  ux: number, uy: number, uz: number,
  shape: HeadShape = activeSkull.headShape, chin: ChinStyle = activeSkull.chinStyle,
  out = new THREE.Vector3(), noseStyle = 'button'
): THREE.Vector3 {
  const ring = section(uy, shape, chin);
  const x = ux * ring.rx, y = uy * ring.ry;
  return out.set(x, y, sculptZ(x, y, uz, ring, chin, noseStyle));
}

export function buildSkullGeometry(shape: HeadShape = 'oval', chin: ChinStyle = 'soft', cfg?: AvatarConfig) {
  // Concentrate samples around the nose and lips. Shared poles and a welded
  // longitude seam keep averaged normals continuous, including on bald heads.
  const cols = 96, rows = 72;
  const count = (rows - 1) * cols + 2;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const indices = new Uint16Array(6 * cols * (rows - 1));
  const hair = new THREE.Color(cfg?.hairColor || '#2b2118');
  const point = new THREE.Vector3();
  const tint = new THREE.Color();
  const angle = Array.from({ length: cols }, (_, i) => {
    const a = i * Math.PI * 2 / cols;
    const phi = a - 0.82 * Math.sin(a);
    return { sin: Math.sin(phi), cos: Math.cos(phi) };
  });
  const index = (row: number, col: number) => row === 0 ? 0 : row === rows ? count - 1 : 1 + (row - 1) * cols + col % cols;
  let k = 0;
  for (let row = 0; row <= rows; row++) {
    const a = Math.PI * (row / rows - 0.5);
    const latitude = a - 0.325 * Math.sin(2 * a) - 0.105 * Math.cos(a);
    const uy = Math.sin(latitude), radius = Math.cos(latitude);
    const ring = section(uy, shape, chin);
    for (let col = 0; col < cols; col++) {
      const i = index(row, col);
      if (col === 0 || (row > 0 && row < rows)) {
        const x = radius * angle[col].sin * ring.rx, y = uy * ring.ry;
        point.set(x, y, sculptZ(x, y, radius * angle[col].cos, ring, chin, cfg?.noseStyle || 'button'));
        positions.setXYZ(i, x, y, point.z);
        complexion(point, cfg?.faceDetail, hair, tint, cfg?.noseStyle, cfg?.blushEnabled !== false);
        colors.setXYZ(i, tint.r, tint.g, tint.b);
      }
      if (row === rows) continue;
      const right = index(row, col + 1), above = index(row + 1, col);
      // Mirror triangle diagonals as well as positions. This keeps the
      // area-weighted normals symmetric along the bridge and jaw.
      const next = index(row + 1, col + 1);
      const mirror = col >= cols / 2;
      if (row > 0) {
        indices[k++] = i;
        indices[k++] = right;
        indices[k++] = mirror ? next : above;
      }
      if (row < rows - 1) {
        indices[k++] = mirror ? i : right;
        indices[k++] = next;
        indices[k++] = above;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', positions);
  geo.setAttribute('color', colors);
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/** Compute warm slightly-shaded tone derived from a skin hex color (great for noses & lip/ear accents). */
export function getShadedSkinColor(skinHex: string, darkenAmount = 0.14, warmShift = 0.04): THREE.Color {
  const c = new THREE.Color(skinHex || '#f0c4a0');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(
    Math.max(0, hsl.h - warmShift * 0.25),
    THREE.MathUtils.clamp(hsl.s + 0.08, 0, 1),
    THREE.MathUtils.clamp(hsl.l - darkenAmount, 0.08, 0.92)
  );
  return c;
}

/* ───────────────────────────── HELPER FUNCTIONS ───────────────────────────── */

/** Free GPU memory of an object and everything inside it (preserving shared cached textures). */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    const disposeMat = (m: THREE.Material) => {
      if ('map' in m && m.map instanceof THREE.Texture && !m.map.userData?.shared) m.map.dispose();
      if ('bumpMap' in m && m.bumpMap instanceof THREE.Texture && !m.bumpMap.userData?.shared) m.bumpMap.dispose();
      m.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}

/** Remove (and dispose) everything inside a group. */
export function clearGroup(group: THREE.Group) {
  [...group.children].forEach((child) => {
    group.remove(child);
    disposeObject(child);
  });
}

/** Base ellipsoid rx/ry/rz scale adjustment factor for current headShape so surface features fit snugly. */
function getHeadRadii(headShape: HeadShape = activeSkull.headShape) {
  switch (headShape) {
    case 'oval':     return { rx: 0.85, ry: 1.07, rz: 0.89 };
    case 'round':    return { rx: 0.90, ry: 1.00, rz: 0.91 };
    case 'square':   return { rx: 0.91, ry: 1.02, rz: 0.91 };
    case 'heart':    return { rx: 0.89, ry: 1.05, rz: 0.90 };
    case 'diamond':  return { rx: 0.90, ry: 1.06, rz: 0.89 };
    case 'chiseled': return { rx: 0.89, ry: 1.04, rz: 0.91 };
    default:         return HEAD;
  }
}

export function headSurfaceZ(x: number, y: number, shape = activeSkull.headShape, chin = activeSkull.chinStyle, noseStyle = 'button') {
  const uy = y / getHeadRadii(shape).ry;
  const ring = section(uy, shape, chin);
  const uz = Math.sqrt(Math.max(0, 1 - (x / ring.rx) ** 2 - uy * uy));
  return sculptZ(x, y, uz, ring, chin, noseStyle);
}

// Capture the profile per avatar. Editing another preview must not move its features.
function faceSurface(cfg: AvatarConfig) {
  return (x: number, y: number) => headSurfaceZ(x, y, cfg.headShape || 'oval', cfg.chinStyle || 'soft', cfg.noseStyle || 'button');
}

/** Unit normal pointing straight out of the sculpted face/skull surface via finite differences. */
export const headNormal = (x: number, y: number, z: number) => {
  const r = getHeadRadii(activeSkull.headShape);
  if (z > 0.15) {
    const eps = 0.015;
    const z0 = headSurfaceZ(x, y);
    const zx = headSurfaceZ(x + eps, y);
    const zy = headSurfaceZ(x, y + eps);
    const n = new THREE.Vector3(-(zx - z0) / eps, -(zy - z0) / eps, 1);
    if (n.lengthSq() > 1e-6) return n.normalize();
  }
  return new THREE.Vector3(x / r.rx ** 2, y / r.ry ** 2, z / r.rz ** 2).normalize();
};

/**
 * Stick an object onto the FRONT of the face at (x, y).
 * Applies optional local Z rotation (`rotZ`) AFTER orienting to the surface normal so it never gets overwritten!
 */
export function placeOnFace(obj: THREE.Object3D, x: number, y: number, lift = 0, rotZ = 0) {
  const z = headSurfaceZ(x, y);
  const n = headNormal(x, y, z);
  obj.position.set(x, y, z).addScaledVector(n, lift);
  obj.quaternion.setFromUnitVectors(Z_AXIS, n);
  if (rotZ !== 0) obj.rotateZ(rotZ);
}

/** A point on (or offset away from) the skull described by polarDeg & azimuthDeg. */
export function skullPoint(polarDeg: number, azimuthDeg: number, offset = 0): SkullPoint {
  const t = THREE.MathUtils.degToRad(polarDeg);
  const a = THREE.MathUtils.degToRad(azimuthDeg);
  const d = new THREE.Vector3(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a));
  const pos = deformSkullVertex(d.x, d.y, d.z);
  const normal = headNormal(pos.x, pos.y, pos.z);
  return { pos: pos.addScaledVector(normal, offset), normal };
}

export const hairlineAt = (z: number) =>
  HAIRLINE_Y * Math.cos(HAIR_TILT) - Math.sin(HAIR_TILT) * z;

export function skullRing(
  polarDeg: number,
  count: number,
  azimuthOffsetDeg: number,
  offset: number,
  visit: (p: SkullPoint) => void
) {
  for (let i = 0; i < count; i++) {
    const p = skullPoint(polarDeg, azimuthOffsetDeg + (360 / count) * i, offset);
    if (p.pos.y < hairlineAt(p.pos.z) + 0.04) continue;
    visit(p);
  }
}

export function tube(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 10), mat);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(Y_AXIS, b.clone().sub(a).normalize());
  return mesh;
}

export const unitSphere = (w = 24, h = 18) => new THREE.SphereGeometry(1, w, h);

export function hairCap(mat: THREE.Material, hairlineY = HAIRLINE_Y, thickness = HAIR_THICKNESS) {
  const radii = getHeadRadii();
  const rx = radii.rx + thickness;
  const ry = radii.ry + thickness;
  const rz = radii.rz + thickness;
  const cutAngle = Math.acos(THREE.MathUtils.clamp(hairlineY / ry, -1, 1));
  const geo = new THREE.SphereGeometry(1, 44, 30, 0, Math.PI * 2, 0, cutAngle);
  geo.scale(rx, ry, rz);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = HAIR_TILT;
  return mesh;
}

/** Generate or return a cached soft radial glow CanvasTexture. */
export function createGlowTexture(innerHex = 'rgba(255,255,255,0.9)', outerHex = 'rgba(255,255,255,0)') {
  return getCachedGlowTexture(innerHex, outerHex);
}

/* ─────────────────────────────── HAIR STYLES ───────────────────────────── */

export function buildHair(group: THREE.Group, style: string, color: string, accentColor = '#06b6d4', cfg?: AvatarConfig) {
  clearGroup(group);
  group.userData.height = 1.1;
  if (style === 'bald') return;
  if (cfg) {
    activeSkull.headShape = cfg.headShape || 'oval';
    activeSkull.chinStyle = cfg.chinStyle || 'soft';
  }
  sculptHair(group, style, color, accentColor, (polar, az, lift) => skullPoint(polar, az, lift).pos,
    cfg?.hairHighlight, cfg?.accessory, cfg?.backGear);
  const bounds = new THREE.Box3();
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    child.updateMatrix();
    child.geometry.computeBoundingBox();
    bounds.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrix));
  }
  group.userData.height = bounds.max.y;
}

function star(radius: number, mat: THREE.Material) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5;
    const r = radius * (i % 2 ? 0.55 : 1);
    return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r);
  });
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: radius * 0.25, bevelThickness: radius * 0.14, bevelSize: radius * 0.09, bevelSegments: 4,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildAccessory(group: THREE.Group, accessory: string, toneColor: string, outfitColor = DEFAULT_OUTFIT_COLOR, cfg?: AvatarConfig) {
  if (cfg) {
    activeSkull.headShape = cfg.headShape || 'oval';
    activeSkull.chinStyle = cfg.chinStyle || 'soft';
  }
  const fullHair = ['curly', 'afro'].includes(cfg?.hairStyle || '');
  const thickHair = fullHair || ['long', 'bob', 'waves', 'dreads'].includes(cfg?.hairStyle || '');
  const radii = getHeadRadii();
  group.position.set(0, 0, 0);
  group.scale.setScalar(1);
  if (accessory === 'headphones') {
    const extra = fullHair ? 0.21 : thickHair ? 0.105 : 0.015;
    group.scale.set(radii.rx / HEAD.rx + extra, radii.ry / HEAD.ry + extra, 1);
  }
  if (['crown', 'tiara', 'catears', 'samurai', 'horns', 'antennas', 'hairbow', 'fedora'].includes(accessory)) {
    group.position.y = radii.ry - HEAD.ry +
      (cfg?.hairStyle === 'afro' ? 0.25 : fullHair ? 0.084 : cfg?.hairStyle === 'bald' ? -0.145 : -0.047);
  }
  if (accessory === 'goggles' || accessory === 'headband') {
    const extra = cfg?.hairStyle === 'afro' ? 0.29 : fullHair ? 0.165 : 0.033;
    group.scale.set(radii.rx / HEAD.rx + extra, 1, radii.rz / HEAD.rz + extra);
  }
  clearGroup(group);

  const glowMat = new THREE.MeshStandardMaterial({
    color: toneColor,
    emissive: toneColor,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.2,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.28, metalness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.38, metalness: 0.2 });

  switch (accessory) {
    case 'starclips': {
      for (const [polar, az, size] of [[53, 47, 0.143], [62, 61, 0.089]]) {
        const p = skullPoint(polar, az, fullHair ? (cfg?.hairStyle === 'afro' ? 0.608 : 0.34) : cfg?.hairStyle === 'bald' ? 0.02 : 0.196);
        const clip = star(size, glowMat);
        clip.position.copy(p.pos);
        clip.quaternion.setFromUnitVectors(Z_AXIS, p.normal);
        clip.rotateZ(-0.24);
        const stem = tube(skullPoint(polar, az, -0.01).pos, p.pos, 0.024, darkMetal);
        group.add(clip, stem);
      }
      break;
    }
    case 'earrings': {
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.name = 'hoop';
        pivot.position.set(side * (radii.rx + (thickHair ? 0.177 : 0.044)), -0.102, thickHair ? 0.49 : 0.074);
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), glowMat);
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.137, 0.025, 10, 32), accentMat);
        hoop.position.y = -0.136;
        hoop.rotation.y = side * 0.5;
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.063), glowMat);
        drop.position.y = -0.293;
        pivot.add(hoop, stud, drop);
        group.add(pivot);
      }
      break;
    }
    case 'glasses':
    case 'sunglasses': {
      const isSun = accessory === 'sunglasses';
      const frameMat = new THREE.MeshStandardMaterial({
        color: isSun ? 0x111827 : 0x27272a,
        roughness: 0.22,
        metalness: 0.55,
      });
      const lensMat = new THREE.MeshStandardMaterial({
        color: isSun ? 0x09090b : 0xbae6fd,
        emissive: isSun ? toneColor : 0x000000,
        emissiveIntensity: isSun ? 0.12 : 0,
        roughness: 0.08,
        metalness: isSun ? 0.65 : 0.1,
        transparent: true,
        opacity: isSun ? 0.94 : 0.14,
        depthWrite: false,
      });
      const rimGeo = new THREE.TorusGeometry(0.23, 0.032, 12, 32);
      const lensGeo = new THREE.CircleGeometry(0.22, 28);

      // Derive the bridge and temples from the actual rotated rim endpoints.
      const ends: THREE.Vector3[] = [];
      for (const side of [-1, 1]) {
        const lens = new THREE.Group();
        lens.add(new THREE.Mesh(rimGeo, frameMat), new THREE.Mesh(lensGeo, lensMat));
        const x = side * 0.348;
        lens.position.set(x, EYE_Y, headSurfaceZ(x, EYE_Y) + 0.135);
        lens.rotation.y = side * 0.25;
        lens.updateMatrix();
        group.add(lens);
        ends.push(new THREE.Vector3(-side * 0.226, 0.04, 0).applyMatrix4(lens.matrix));
        const a = new THREE.Vector3(0.23 * side, 0, 0).applyMatrix4(lens.matrix);
        const b = new THREE.Vector3(0.9 * side, 0.06, 0.48);
        const c = new THREE.Vector3((radii.rx + 0.045) * side, 0.08, 0.0);
        group.add(tube(a, b, 0.022, frameMat), tube(b, c, 0.022, frameMat));
      }
      group.add(tube(ends[0], ends[1], 0.025, frameMat));
      break;
    }

    case 'visor': {
      // Futuristic wrap-around holographic cyber visor
      const shieldMat = new THREE.MeshStandardMaterial({
        color: toneColor,
        emissive: toneColor,
        emissiveIntensity: 0.55,
        roughness: 0.06,
        metalness: 0.4,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const shieldGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.36, 40, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
      const shield = new THREE.Mesh(shieldGeo, shieldMat);
      shield.position.set(0, EYE_Y + 0.02, 0.04);
      group.add(shield);

      // Sleek top/bottom glowing rim lines
      const rimGeo = new THREE.TorusGeometry(1.07, 0.024, 10, 40, Math.PI * 0.82);
      [-0.16, 0.16].forEach((dy) => {
        const rim = new THREE.Mesh(rimGeo, darkMetal);
        rim.rotation.x = Math.PI / 2;
        rim.rotation.z = Math.PI * 0.09;
        rim.position.set(0, EYE_Y + 0.02 + dy, 0.04);
        group.add(rim);
      });

      // Side temple tech pods
      [-1, 1].forEach((side) => {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16), darkMetal);
        pod.rotation.z = Math.PI / 2;
        pod.position.set(side * 1.04, EYE_Y + 0.02, 0.06);
        group.add(pod);

        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.065, 16), glowMat);
        dot.position.set(side * 1.115, EYE_Y + 0.02, 0.06);
        dot.rotation.y = side * (Math.PI / 2);
        group.add(dot);
      });
      break;
    }

    case 'headband': {
      const geo = new THREE.TorusGeometry(0.98, 0.085, 16, 48);
      geo.rotateX(Math.PI / 2);
      const band = new THREE.Mesh(geo, glowMat);
      band.position.y = 0.44;
      band.rotation.x = HAIR_TILT;
      group.add(band);

      // Metal hero plate on forehead
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.06), darkMetal);
      placeOnFace(plate, 0, 0.44, 0.1);
      group.add(plate);

      // Trailing ribbons at the back
      [-0.14, 0.14].forEach((ox, i) => {
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56 + i * 0.12, 0.03), glowMat);
        ribbon.position.set(ox, 0.25, -1.04);
        ribbon.rotation.z = ox * 1.6;
        ribbon.rotation.x = 0.35;
        group.add(ribbon);
      });
      break;
    }

    case 'cap': {
      group.add(hairCap(accentMat, HAIRLINE_Y - 0.06, 0.12));

      const visorGeo = new THREE.CylinderGeometry(1, 1, 0.065, 28, 1, false, -Math.PI / 2, Math.PI);
      visorGeo.scale(0.74, 1, 0.56);
      const visor = new THREE.Mesh(visorGeo, accentMat);
      visor.position.set(0, 0.41, 0.92);
      visor.rotation.x = 0.18;
      group.add(visor);

      // Contrasting front emblem button
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), darkMetal);
      button.position.set(0, 1.15, -0.05);
      group.add(button);
      break;
    }

    case 'beanie': {
      group.add(hairCap(accentMat, HAIRLINE_Y - 0.08, 0.14));

      // Ribbed cuff
      const cuffMat = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.78, metalness: 0.05 });
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.13, 14, 48), cuffMat);
      cuff.rotation.x = Math.PI / 2 + HAIR_TILT;
      cuff.position.set(0, 0.42, 0.01);
      group.add(cuff);

      // Cozy pom-pom on top
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), glowMat);
      pom.position.set(0, 1.24, -0.14);
      group.add(pom);
      break;
    }

    case 'headphones': {
      // Sleek arch band over top of head
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.08, 14, 48, Math.PI), darkMetal);
      arch.position.set(0, 0.12, 0);
      group.add(arch);

      const pad = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.055, 10, 32, Math.PI * 0.5), accentMat);
      pad.rotation.z = Math.PI * 0.25;
      pad.position.set(0, 0.14, 0);
      group.add(pad);

      // Cushioned ear cups + neon LED rings
      [-1, 1].forEach((side) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 24), darkMetal);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 1.04, 0.02, 0);
        group.add(cup);

        const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.08, 12, 24), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
        cushion.rotation.y = Math.PI / 2;
        cushion.position.set(side * 0.94, 0.02, 0);
        group.add(cushion);

        const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 10, 28), glowMat);
        ledRing.rotation.y = Math.PI / 2;
        ledRing.position.set(side * 1.155, 0.02, 0);
        group.add(ledRing);
      });
      break;
    }

    case 'crown': {
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.88 });
      goldMat.side = THREE.DoubleSide;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.62, 0.32, 48, 1, true), goldMat);
      base.position.set(0, 1.12, 0);
      group.add(base);

      const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.055, 10, 32), goldMat);
      baseRim.rotation.x = Math.PI / 2;
      baseRim.position.set(0, 0.97, 0);
      group.add(baseRim);

      // 5 crown spikes + glowing gems
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 6), goldMat);
        spike.position.set(Math.cos(angle) * 0.726, 1.406, Math.sin(angle) * 0.726);
        spike.rotation.z = -Math.cos(angle) * 0.15;
        spike.rotation.x = Math.sin(angle) * 0.15;
        group.add(spike);

        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.049, 12, 10), goldMat);
        pearl.position.set(Math.cos(angle) * 0.757, 1.612, Math.sin(angle) * 0.757);
        group.add(pearl);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), glowMat);
        gem.position.set(Math.cos(angle) * 0.66, 1.12, Math.sin(angle) * 0.66);
        group.add(gem);
      }
      break;
    }

    case 'halo': {
      // Floating glowing tilted energy halo (animated gently via parent userData)
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.06, 16, 48), glowMat);
      halo.rotation.x = Math.PI / 2 - 0.12;
      halo.position.set(0, 1.42, -0.05);
      halo.name = 'floatingHalo';
      group.add(halo);

      const innerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.02, 10, 40),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })
      );
      innerHalo.rotation.x = Math.PI / 2 - 0.12;
      innerHalo.position.set(0, 1.42, -0.05);
      innerHalo.name = 'floatingHaloInner';
      group.add(innerHalo);
      break;
    }

    case 'horns': {
      [-1, 1].forEach((side) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.48, 0.85, 0.12),
          new THREE.Vector3(side * 0.78, 1.24, 0.08),
          new THREE.Vector3(side * 0.72, 1.56, -0.18),
        ]);
        const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.12, 12, false), darkMetal);
        group.add(horn);

        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 10), glowMat);
        tip.position.set(side * 0.71, 1.66, -0.22);
        tip.rotation.x = -0.35;
        tip.rotation.z = side * 0.15;
        group.add(tip);
      });
      break;
    }

    case 'catears': {
      // Sleek tech headband base + cat ears with glowing inner triangle
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.055, 12, 40, Math.PI * 0.85), darkMetal);
      band.rotation.z = Math.PI * 0.075;
      band.position.set(0, 0.18, 0.02);
      group.add(band);

      [-1, 1].forEach((side) => {
        const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 3), darkMetal);
        outer.position.set(side * 0.62, 1.04, 0.05);
        outer.rotation.z = -side * 0.35;
        outer.rotation.y = side * 0.35;
        group.add(outer);

        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 3), glowMat);
        inner.position.set(side * 0.61, 1.01, 0.14);
        inner.rotation.z = -side * 0.35;
        inner.rotation.y = side * 0.35;
        group.add(inner);
      });
      break;
    }

    case 'cybermask': {
      // Sleek half-face cyber respirator mask hugging the lower jaw & cheeks
      const maskGeo = new THREE.CylinderGeometry(0.98, 0.86, 0.56, 36, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
      const maskMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.28,
        metalness: 0.78,
        side: THREE.DoubleSide,
      });
      const mask = new THREE.Mesh(maskGeo, maskMat);
      mask.position.set(0, -0.34, 0.12);
      group.add(mask);

      // Center angular nose-bridge shield
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.18), darkMetal);
      placeOnFace(bridge, 0, -0.22, 0.08);
      group.add(bridge);

      // Twin glowing breather filters
      [-0.36, 0.36].forEach((x) => {
        const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 16), darkMetal);
        placeOnFace(filter, x, -0.34, 0.1);
        filter.rotateX(Math.PI / 2);
        group.add(filter);

        const ventRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 10, 20), glowMat);
        placeOnFace(ventRing, x, -0.34, 0.165);
        group.add(ventRing);
      });

      // Glowing neon mouth slit bars
      [-0.04, 0.04].forEach((dy) => {
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.03), glowMat);
        placeOnFace(slit, 0, -0.34 + dy, 0.145);
        group.add(slit);
      });
      break;
    }

    case 'antennas': {
      // Futuristic dual mech/alien antenna array with glowing signal tips
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.048, 12, 40, Math.PI * 0.78), darkMetal);
      band.rotation.z = Math.PI * 0.11;
      band.position.set(0, 0.2, 0.02);
      group.add(band);

      [-1, 1].forEach((side) => {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 18), darkMetal);
        pod.rotation.z = Math.PI / 2;
        pod.position.set(side * 1.0, 0.22, 0.02);
        group.add(pod);

        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 1.02, 0.26, 0.02),
          new THREE.Vector3(side * 1.12, 0.72, -0.06),
          new THREE.Vector3(side * 0.94, 1.38, -0.18),
        ]);
        const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.036, 10, false), darkMetal);
        group.add(stalk);

        const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), glowMat);
        tip.position.set(side * 0.94, 1.44, -0.19);
        tip.name = 'antennaTip';
        group.add(tip);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 8, 20), glowMat);
        ring.position.set(side * 1.08, 0.72, -0.06);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      });
      break;
    }

    case 'monocle': {
      // Crisp gold & holographic targeting monocle on right eye with dangling chain
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.88 });
      const lensMat = new THREE.MeshStandardMaterial({
        color: toneColor,
        emissive: toneColor,
        emissiveIntensity: 0.35,
        roughness: 0.06,
        metalness: 0.2,
        transparent: true,
        opacity: 0.34,
      });

      const monocle = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.032, 12, 32), goldMat);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.23, 28), lensMat);
      const reticle = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.095, 24), glowMat);
      reticle.position.z = 0.01;
      monocle.add(rim, lens, reticle);
      placeOnFace(monocle, 0.34, EYE_Y, 0.12);
      group.add(monocle);

      // Elegant curved side chain
      const chainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.58, EYE_Y - 0.08, headSurfaceZ(0.58, EYE_Y - 0.08) + 0.1),
        new THREE.Vector3(0.82, -0.28, 0.72),
        new THREE.Vector3(0.96, -0.18, 0.25),
      ]);
      const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 18, 0.014, 8, false), goldMat);
      group.add(chain);
      break;
    }

    case 'goggles': {
      // Adventurer / pilot brass & glowing-lens goggles resting on forehead
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.84 });
      const strapMat = new THREE.MeshStandardMaterial({ color: 0x3b231c, roughness: 0.72, metalness: 0.1 });
      const strapGeo = new THREE.TorusGeometry(1.01, 0.068, 12, 48);
      strapGeo.rotateX(Math.PI / 2);
      const strap = new THREE.Mesh(strapGeo, strapMat);
      strap.position.y = 0.45;
      strap.rotation.x = HAIR_TILT;
      group.add(strap);

      [-0.36, 0.36].forEach((x) => {
        const goggle = new THREE.Group();
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.16, 24), brassMat);
        barrel.rotation.x = Math.PI / 2;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.032, 10, 24), darkMetal);
        ring.position.z = 0.075;
        const glass = new THREE.Mesh(
          new THREE.CircleGeometry(0.2, 24),
          new THREE.MeshStandardMaterial({ color: toneColor, emissive: toneColor, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.5 })
        );
        glass.position.z = 0.08;
        goggle.add(barrel, ring, glass);
        placeOnFace(goggle, x, 0.524, 0.175);
        group.add(goggle);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.06), brassMat);
      placeOnFace(bridge, 0, 0.524, 0.19);
      group.add(bridge);
      break;
    }

    case 'tiara': {
      // Sleek crystalline princess/valor tiara with radiant centerpiece gem
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.94 });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 12, 40, Math.PI * 0.72), silverMat);
      arc.rotation.x = Math.PI / 2 - 0.18;
      arc.rotation.z = Math.PI * 0.14;
      arc.position.set(0, 0.68, 0.12);
      group.add(arc);

      const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glowMat);
      centerGem.scale.set(0.75, 1.35, 0.55);
      centerGem.position.set(0, 0.92, 0.78);
      group.add(centerGem);

      [-0.3, 0.3].forEach((x, idx) => {
        const sideGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), glowMat);
        sideGem.scale.set(0.7, 1.2, 0.5);
        sideGem.position.set(x, 0.85, 0.72);
        sideGem.rotation.z = idx === 0 ? 0.25 : -0.25;
        group.add(sideGem);

        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 4), silverMat);
        spike.position.set(x * 1.55, 0.86, 0.6);
        spike.rotation.z = idx === 0 ? 0.35 : -0.35;
        group.add(spike);
      });
      break;
    }

    case 'hairbow': {
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0.32, 1.02, 0.22);
      bowGroup.rotation.set(-0.2, 0.35, -0.35);
      const bowMat = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.45 });
      for (const s of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), bowMat);
        loop.scale.set(1.35, 0.72, 0.42);
        loop.position.x = s * 0.20;
        loop.rotation.z = s * 0.18;
        bowGroup.add(loop);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.26, 0.026), bowMat);
        tail.position.set(s * 0.08, -0.16, 0);
        tail.rotation.z = s * 0.35;
        bowGroup.add(tail);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), accentMat);
      knot.scale.set(0.95, 1.0, 0.75);
      bowGroup.add(knot);
      group.add(bowGroup);
      break;
    }

    case 'fedora': {
      const hatMat = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.78 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.38, 0.06, 48), hatMat);
      brim.position.set(0, 0.62, 0.02);
      brim.rotation.x = HAIR_TILT * 0.7;
      group.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.90, 0.56, 36), hatMat);
      crown.position.set(0, 0.92, -0.02);
      crown.rotation.x = HAIR_TILT * 0.7;
      group.add(crown);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.89, 0.045, 10, 40), accentMat);
      band.rotation.x = Math.PI / 2 + HAIR_TILT * 0.7;
      band.position.set(0, 0.68, -0.01);
      group.add(band);
      break;
    }

    case 'samurai': {
      // Bold stylized cyber-samurai kabuto headband with glowing V-crest (maedate)
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.01, 0.075, 12, 48), darkMetal);
      band.rotation.x = Math.PI / 2 + HAIR_TILT;
      band.position.y = 0.44;
      group.add(band);

      const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), glowMat);
      placeOnFace(center, 0, 0.52, 0.16);
      group.add(center);

      [-1, 1].forEach((side) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.54, headSurfaceZ(0, 0.54) + 0.16),
          new THREE.Vector3(side * 0.48, 0.96, 0.86),
          new THREE.Vector3(side * 0.78, 1.48, 0.66),
        ]);
        const crest = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.055, 8, false), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.9 }));
        group.add(crest);
      });
      break;
    }
  }
}

/* ─────────────────────────────── EXPRESSIONS ───────────────────────────── */

export function buildExpression(group: THREE.Group, cfg: AvatarConfig) {
  clearGroup(group);
  const surface = faceSurface(cfg);
  lips(group, cfg.expression || 'happy', surface, cfg);
  buildEyebrowPair(group, surface, cfg);
}

export function fitEyes(parts: AvatarParts, cfg: AvatarConfig) {
  buildEyes(parts.eyes, parts.eyeMat, cfg.eyeStyle, EYE_Y, faceSurface(cfg), Boolean(cfg.eyeliner));
}

export interface ArmRig {
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
}

export interface LegRig {
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
}

export function buildTop(
  group: THREE.Group,
  clothingStyle: string,
  outfitMat: THREE.MeshStandardMaterial,
  toneMat: THREE.MeshStandardMaterial,
  ringMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  bodyStyle: AvatarConfig['bodyStyle'] = 'classic',
  extraAccessory = 'none',
  handAccessory = 'none'
): ArmRig {
  clearGroup(group);

  const profile = getBodyProfile(bodyStyle);
  applyGarmentMaterial(outfitMat, clothingStyle);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.35 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.86 });

  const blouse = clothingStyle === 'blouse' || clothingStyle === 'puff_blouse' || clothingStyle === 'floral_blouse';
  const isShortSleeve = blouse || clothingStyle === 'tshirt' || clothingStyle === 'graphic_tee' || clothingStyle === 'jersey';
  const tank = clothingStyle === 'tank' || clothingStyle === 'halter';
  const isSleeveless = tank || clothingStyle === 'vest';
  const loose = ['hoodie', 'bomber', 'sweater', 'windbreaker', 'jacket', 'cardigan', 'leather_jacket'].includes(clothingStyle);

  // Smooth sculpted neck flaring gently into trapezius/shoulders; upper end sits cleanly inside jaw.
  const neckProfile = [[0.34, 0.90], [0.275, 0.99], [0.212, 1.055], [0.188, 1.155], [0.195, 1.255], [0.245, 1.38], [0, 1.40]];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile.map(([r, y]) => new THREE.Vector2(r, y)), 32), skinMat);
  neck.name = 'neck';
  neck.position.z = -0.025;
  group.add(neck);

  if (tank) {
    sleevelessTop(group, clothingStyle === 'halter', outfitMat, toneMat, skinMat);
  } else {
    const cloth = outfitMat.clone();
    cloth.vertexColors = true;
    applyGarmentMaterial(cloth, clothingStyle);
    garment(group, cloth);
  }

  // Waist hem ribbing
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.505, tank ? 0.030 : 0.052, 10, 48), clothingStyle === 'armor' ? darkMat : outfitMat);
  hem.scale.set(1.06, 0.78, 1.0);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.04;
  group.add(hem);
  const piping = new THREE.Mesh(new THREE.TorusGeometry(tank ? 0.535 : 0.550, 0.013, 8, 48), toneMat);
  piping.scale.copy(hem.scale);
  piping.rotation.x = Math.PI / 2;
  piping.position.y = tank ? 0.06 : 0.031;
  group.add(piping);

  // Sculpted anatomical arms with natural bicep -> elbow -> tapered forearm -> wrist -> 5-finger hand!
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * SHOULDER_X, SHOULDER_Y, 0);

    const rArm = profile.armThickness;

    if (isSleeveless) {
      const upper = sculptLimbGeometry([
        [0, -UPPER_ARM_LEN - 0.075],
        [0.080 * rArm, -UPPER_ARM_LEN - 0.045],
        [0.100 * rArm, -UPPER_ARM_LEN + 0.02],
        [0.108 * rArm, -0.26],
        [0.126 * rArm, -0.15],
        [0.142 * rArm, -0.05],
        [0.140 * rArm, 0.02],
        [0.124 * rArm, 0.085],
        [0.088 * rArm, 0.132],
        [0, 0.148],
      ], 22);
      shoulder.add(new THREE.Mesh(upper, skinMat));
    } else {
      const puffR = blouse ? 0.195 : loose ? 0.168 : 0.148;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(puffR * Math.min(1.12, 0.6 + 0.4 * rArm), 24, 16), outfitMat);
      if (blouse) {
        cap.position.y = -0.06;
        cap.scale.set(1.06, 1.12, 1.04);
      } else {
        cap.scale.set(0.92, 0.96, 0.94);
      }
      const upperR = (loose ? 0.148 : 0.122) * Math.min(1.14, 0.6 + 0.4 * rArm);
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(upperR, UPPER_ARM_LEN - 0.12, 10, 22),
        outfitMat
      );
      upper.position.set(0, -UPPER_ARM_LEN * 0.5, 0);
      shoulder.add(cap, upper);
    }

    if (isShortSleeve) {
      const sleeveEnd = new THREE.Mesh(
        new THREE.TorusGeometry((blouse ? 0.144 : 0.122) * Math.min(1.12, 0.65 + 0.35 * rArm), 0.022, 10, 22),
        toneMat
      );
      sleeveEnd.rotation.x = Math.PI / 2;
      sleeveEnd.position.set(0, -0.24, 0);
      shoulder.add(sleeveEnd);
    }

    if (clothingStyle === 'bomber' || clothingStyle === 'leather_jacket') {
      const quilt = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.022, 8, 22), darkMat);
      quilt.rotation.x = Math.PI / 2;
      quilt.position.set(0, -0.18, 0);
      shoulder.add(quilt);
    }

    // Elbow pivot (forearm hangs straight down from elbow)
    const forearm = new THREE.Group();
    forearm.position.set(0, -UPPER_ARM_LEN, 0);
    shoulder.add(forearm);

    const lowerMat = outfitMat;

    if (isSleeveless || isShortSleeve) {
      const lower = sculptLimbGeometry([
        [0, -FOREARM_LEN - 0.025],
        [0.068 * rArm, -FOREARM_LEN + 0.005],
        [0.074 * rArm, -FOREARM_LEN + 0.08],
        [0.095 * rArm, -0.17],
        [0.104 * rArm, -0.075],
        [0.100 * rArm, 0.0],
        [0.086 * rArm, 0.056],
        [0.048 * rArm, 0.088],
        [0, 0.098],
      ], 20);
      forearm.add(new THREE.Mesh(lower, skinMat));
    } else if (clothingStyle === 'kimono' || clothingStyle === 'robe') {
      forearm.add(new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 16), lowerMat));
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.19, 0.30, 20), outfitMat);
      bell.position.set(0, -0.15, 0);
      forearm.add(bell);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.186, 0.022, 8, 24), toneMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.set(0, -0.29, 0);
      forearm.add(trim);
    } else {
      const fR = (loose ? 0.130 : 0.104) * Math.min(1.14, 0.62 + 0.38 * rArm);
      forearm.add(new THREE.Mesh(new THREE.SphereGeometry(fR, 20, 16), lowerMat));
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(fR * 0.94, FOREARM_LEN - 0.14, 10, 20), lowerMat);
      lower.position.set(0, -FOREARM_LEN * 0.45, 0);
      forearm.add(lower);
    }

    const cuffMat =
      clothingStyle === 'tux' || clothingStyle === 'formal_shirt' ? lightMat :
      clothingStyle === 'armor' ? metalMat :
      toneMat;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(loose ? 0.114 : 0.092, 0.020, 10, 24), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -FOREARM_LEN + 0.072, 0);
    forearm.add(cuff);
    if (loose) {
      const knit = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.106, 0.078, 28), outfitMat);
      knit.position.y = -FOREARM_LEN + 0.08;
      forearm.add(knit);
    }

    // Detailed sculpted 5-finger articulated hand!
    const handMat = clothingStyle === 'armor' ? darkMat : skinMat;
    const handScale = THREE.MathUtils.clamp(0.96 + 0.14 * rArm, 0.94, 1.22);
    const handGroup = buildSculptedHand(side, handMat, undefined, handScale);
    handGroup.position.set(0, -FOREARM_LEN + 0.01, 0.005);
    forearm.add(handGroup);

    group.add(shoulder);
    return { shoulder, forearm };
  };

  const left = makeArm(-1);
  const right = makeArm(1);

  /* ── Style-Specific Top Sculpt Details ── */
  switch (clothingStyle) {
    case 'armor': {
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.44, 0.23), metalMat);
      chest.position.set(0, 0.62, 0.35);
      group.add(chest);
      const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 12, 24), darkMat);
      coreBezel.position.set(0, 0.64, 0.475);
      group.add(coreBezel);
      const coreGlow = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), ringMat);
      coreGlow.position.set(0, 0.64, 0.48);
      group.add(coreGlow);
      [0.32, 0.20].forEach((py, i) => {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(0.54 - i * 0.06, 0.09, 0.13), darkMat);
        ab.position.set(0, py, 0.36);
        group.add(ab);
      });
      [left.shoulder, right.shoulder].forEach((pivot, idx) => {
        const side = idx === 0 ? -1 : 1;
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), metalMat);
        pauldron.position.set(side * 0.03, 0.07, 0);
        pauldron.rotation.z = -side * 0.45;
        pivot.add(pauldron);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.022, 10, 24), ringMat);
        trim.position.set(side * 0.05, -0.02, 0);
        trim.rotation.x = Math.PI / 2;
        trim.rotation.y = side * 0.45;
        pivot.add(trim);
      });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.068, 14, 28), darkMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.94;
      group.add(collar);
      break;
    }

    case 'tank':
    case 'halter':
      break;

    case 'blouse':
    case 'wrap':
    case 'jacket':
    case 'sailor':
    case 'denim':
    case 'windbreaker':
    case 'graphic_tee':
    case 'cardigan':
    case 'floral_blouse':
    case 'puff_blouse':
    case 'crop_jacket':
    case 'leather_jacket':
    case 'turtleneck':
    case 'formal_shirt':
    case 'kurti':
    case 'indian_traditional':
    case 'dungarees':
      tailor(group, clothingStyle, outfitMat, toneMat, darkMat, lightMat, metalMat);
      break;

    case 'robe': {
      // Mystic draped mantle + rune gem clasp + diagonal sash + flared lower skirt trim
      const mantle = new THREE.Mesh(
        new THREE.ConeGeometry(0.76, 0.48, 32, 1, true),
        new THREE.MeshStandardMaterial({ color: toneMat.color, roughness: 0.45, side: THREE.DoubleSide })
      );
      mantle.userData.syncColor = 'tone';
      mantle.position.set(0, 0.78, 0);
      group.add(mantle);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), ringMat);
      gem.position.set(0, 0.77, 0.48);
      group.add(gem);

      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.10), toneMat);
      sash.position.set(0, 0.42, 0.44);
      sash.rotation.z = 0.28;
      group.add(sash);
      break;
    }

    case 'jersey': {
      // Athletic chest band + crisp V-collar + sporty chest number emblem
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.065, 12, 28), lightMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.93;
      group.add(collar);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.54, 0.18, 36), toneMat);
      band.scale.set(1.07, 1.0, 0.79);
      band.position.set(0, 0.52, 0);
      group.add(band);

      const thinBand = new THREE.Mesh(new THREE.CylinderGeometry(0.568, 0.558, 0.055, 36), lightMat);
      thinBand.scale.set(1.07, 1.0, 0.79);
      thinBand.position.set(0, 0.65, 0);
      group.add(thinBand);

      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), ringMat);
      emblem.scale.set(1.0, 1.0, 0.35);
      emblem.position.set(0, 0.52, 0.46);
      group.add(emblem);
      break;
    }

    case 'tux': {
      // Crisp shirt front V + glowing bow tie + pocket square + tailored buttons
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.058, 10, 28), lightMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.93;
      group.add(collar);

      const shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 3), lightMat);
      shirtV.rotation.x = Math.PI;
      shirtV.scale.z = 0.32;
      shirtV.position.set(0, 0.62, 0.43);
      group.add(shirtV);

      // Tailored lapels
      [-1, 1].forEach((side) => {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.06), darkMat);
        lapel.position.set(side * 0.15, 0.64, 0.44);
        lapel.rotation.z = side * 0.30;
        group.add(lapel);
      });

      // Bow tie
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 4), toneMat);
        wing.rotation.z = side * (Math.PI / 2);
        wing.position.set(side * 0.085, 0.84, 0.475);
        group.add(wing);
      });
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), ringMat);
      knot.position.set(0, 0.84, 0.49);
      group.add(knot);

      // Buttons
      [0.34, 0.21].forEach((by) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), goldMat);
        btn.position.set(0, by, 0.44);
        group.add(btn);
      });

      // Pocket square
      const square = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.03), toneMat);
      square.position.set(0.28, 0.62, 0.42);
      square.rotation.y = 0.42;
      square.rotation.z = 0.14;
      group.add(square);
      break;
    }

    case 'tshirt': {
      // Clean crew neck + soft contrast stripe + minimal chest glow emblem
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.052, 10, 28), toneMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.92;
      group.add(collar);

      const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 10, 24), ringMat);
      emblem.position.set(0.22, 0.63, 0.44);
      emblem.rotation.y = 0.34;
      group.add(emblem);

      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), toneMat);
      dot.position.set(0.225, 0.63, 0.45);
      dot.rotation.y = 0.34;
      group.add(dot);
      break;
    }

    case 'trench': {
      // Detective / cyber-noir trench coat with high flared collar, belted waist & split tails!
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.38, 0.24, 28, 1, true, Math.PI * 0.28, Math.PI * 1.44),
        new THREE.MeshStandardMaterial({ color: outfitMat.color, roughness: 0.45, side: THREE.DoubleSide })
      );
      collar.userData.syncColor = 'outfit';
      collar.position.set(0, 0.99, -0.02);
      group.add(collar);

      // Lapel flaps
      [-1, 1].forEach((side) => {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.08), darkMat);
        lapel.position.set(side * 0.18, 0.71, 0.42);
        lapel.rotation.z = side * 0.25;
        group.add(lapel);
      });

      // Double-breasted buttons
      [-0.14, 0.14].forEach((bx) => {
        [0.52, 0.36].forEach((by) => {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goldMat);
          btn.position.set(bx, by, 0.44);
          group.add(btn);
        });
      });

      // Belt & glowing buckle
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.515, 0.052, 10, 32), darkMat);
      belt.scale.set(1.06, 0.79, 1.0);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.16;
      group.add(belt);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.06), ringMat);
      buckle.position.set(0, 0.16, 0.42);
      group.add(buckle);

      // Draped rear & side coat tails extending below waist
      const tailGeo = new THREE.CylinderGeometry(0.54, 0.68, 0.52, 24, 1, true, Math.PI * 0.34, Math.PI * 1.32);
      const tail = new THREE.Mesh(
        tailGeo,
        new THREE.MeshStandardMaterial({ color: outfitMat.color, roughness: 0.46, side: THREE.DoubleSide })
      );
      tail.userData.syncColor = 'outfit';
      tail.scale.set(1.06, 1.0, 0.82);
      tail.position.set(0, -0.22, -0.02);
      group.add(tail);
      break;
    }

    case 'bomber': {
      // Streetwear quilted bomber with thick ribbed collar/waist, zipper track & arm pocket
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.088, 14, 32), darkMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.93;
      group.add(collar);

      const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.84, 0.06), metalMat);
      zipTrack.position.set(0, 0.45, 0.45);
      group.add(zipTrack);

      const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.06), ringMat);
      zipPull.position.set(0, 0.74, 0.475);
      group.add(zipPull);

      // Ribbed horizontal puffer rings
      [0.62, 0.38].forEach((ry) => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.535, 0.024, 8, 32), darkMat);
        rib.scale.set(1.06, 0.79, 1.0);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = ry;
        group.add(rib);
      });

      // Sleeve utility pocket on left shoulder
      const armPocket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.12), toneMat);
      armPocket.position.set(-0.14, -0.13, 0.0);
      left.shoulder.add(armPocket);
      break;
    }

    case 'vest': {
      // Tactical tech vest over skin arms with utility chest pouches & glow buckle harness
      [-0.22, 0.22].forEach((px) => {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.10), darkMat);
        strap.position.set(px, 0.56, 0.41);
        group.add(strap);

        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 0.11), darkMat);
        pouch.position.set(px, 0.28, 0.43);
        group.add(pouch);

        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.04), ringMat);
        clasp.position.set(px, 0.33, 0.49);
        group.add(clasp);
      });

      const centerBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.08), metalMat);
      centerBuckle.position.set(0, 0.56, 0.45);
      group.add(centerBuckle);

      const coreLine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.03), ringMat);
      coreLine.position.set(0, 0.56, 0.495);
      group.add(coreLine);
      break;
    }

    case 'sweater': {
      // Cozy ribbed turtleneck sweater with woven diagonal chevron stripe
      const turtleneck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 28), outfitMat);
      turtleneck.position.y = 0.99;
      group.add(turtleneck);

      const neckRib = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.048, 12, 28), toneMat);
      neckRib.rotation.x = Math.PI / 2;
      neckRib.position.y = 1.07;
      group.add(neckRib);

      // Knit chest chevron band
      const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.565, 0.555, 0.12, 36), toneMat);
      band1.scale.set(1.07, 1.0, 0.79);
      band1.position.y = 0.62;
      group.add(band1);

      const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.545, 0.07, 36), lightMat);
      band2.scale.set(1.07, 1.0, 0.79);
      band2.position.y = 0.48;
      group.add(band2);
      break;
    }

    case 'kimono': {
      // Cyber-kimono with crossed wrap collar & wide glowing obi sash
      const leftWrap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.08), toneMat);
      leftWrap.position.set(-0.08, 0.58, 0.43);
      leftWrap.rotation.z = -0.34;
      group.add(leftWrap);

      const rightWrap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.08), lightMat);
      rightWrap.position.set(0.08, 0.58, 0.41);
      rightWrap.rotation.z = 0.34;
      group.add(rightWrap);

      // Wide obi sash belt
      const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.535, 0.525, 0.24, 36), darkMat);
      obi.scale.set(1.07, 1.0, 0.80);
      obi.position.y = 0.16;
      group.add(obi);

      const obiCord = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.025, 10, 32), ringMat);
      obiCord.scale.set(1.07, 0.80, 1.0);
      obiCord.rotation.x = Math.PI / 2;
      obiCord.position.y = 0.16;
      group.add(obiCord);

      const obiKnot = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), ringMat);
      obiKnot.scale.set(1.1, 0.8, 0.5);
      obiKnot.position.set(0, 0.16, 0.45);
      group.add(obiKnot);
      break;
    }

    default: {
      // 'hoodie' — cozy rolled hood collar, back fold, glowing drawstrings & kangaroo pocket
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.115, 16, 36), outfitMat);
      hood.rotation.x = Math.PI / 2;
      hood.position.y = 0.91;
      group.add(hood);

      const hoodBack = new THREE.Mesh(unitSphere(20, 14), outfitMat);
      hoodBack.scale.set(0.46, 0.20, 0.27);
      hoodBack.position.set(0, 0.90, -0.39);
      group.add(hoodBack);

      tailor(group, 'hoodie', outfitMat, toneMat, darkMat, lightMat, metalMat);
      break;
    }
  }

  // Fit the entire garment smoothly across ALL 10 body shapes (zero protruding ball shoulders!).
  if (bodyStyle && bodyStyle !== 'classic') {
    const point = new THREE.Vector3();
    for (const child of group.children) {
      if (child === left.shoulder || child === right.shoulder) {
        const sSign = child === left.shoulder ? -1 : 1;
        child.position.x = sSign * SHOULDER_X * THREE.MathUtils.lerp(0.95, profile.shoulderWidth, 0.88);
        child.position.y = SHOULDER_Y - profile.shoulderSlope * 0.045;
      } else if (child === neck) {
        child.scale.x = child.scale.z = profile.neckRadius;
      } else if (child instanceof THREE.Mesh) {
        child.updateMatrix();
        const inverse = child.matrix.clone().invert();
        const p = child.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          point.fromBufferAttribute(p, i).applyMatrix4(child.matrix);
          const s = torsoScaleAt(point.y, profile, loose);
          point.x *= s.sx;
          point.z *= point.z >= 0 ? s.szFront : s.szBack;
          point.applyMatrix4(inverse);
          p.setXYZ(i, point.x, point.y, point.z);
        }
        child.geometry.computeVertexNormals();
      } else {
        const s = torsoScaleAt(child.position.y, profile, loose);
        child.position.x *= s.sx;
        child.position.z *= child.position.z >= 0 ? s.szFront : s.szBack;
      }
    }
  }

  attachExtraAccessory(group, extraAccessory, '#' + toneMat.color.getHexString());
  attachWristAccessory(left.forearm, right.forearm, handAccessory, '#' + toneMat.color.getHexString());

  return {
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
  };
}

/* ─────────────────────────────── PANTS / LEGS ──────────────────────────── */

export function buildPants(
  hipGroup: THREE.Group,
  pantsGroup: THREE.Group,
  pantsStyle: string,
  pantsMat: THREE.MeshStandardMaterial,
  toneMat: THREE.MeshStandardMaterial,
  ringMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  shoeStyle = 'auto',
  bodyStyle: AvatarConfig['bodyStyle'] = 'classic',
  bagAccessory = 'none'
): LegRig {
  clearGroup(pantsGroup);
  const profile = getBodyProfile(bodyStyle);
  const hipWidth = profile.hipWidth;
  const hipDepth = profile.hipDepth;
  pantsGroup.scale.set(hipWidth, 1, hipDepth);

  // Remove previous leg pivots from hipGroup before rebuilding
  const prevLegs = hipGroup.children.filter((c) => c.userData.isLegPivot);
  prevLegs.forEach((child) => {
    hipGroup.remove(child);
    disposeObject(child);
  });

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.3 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.86 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.28, metalness: 0.22 });

  const skirt = ['pleated', 'tiered', 'denim_skirt', 'long_skirt', 'evening', 'sundress', 'indian'].includes(pantsStyle);
  const isBareLower = pantsStyle === 'shorts' || skirt;
  const isBaggy = pantsStyle === 'baggy' || pantsStyle === 'wide_jeans' || pantsStyle === 'palazzo';
  const isCargo = pantsStyle === 'cargo';
  const isGreaves = pantsStyle === 'greaves';
  const isSlacks = pantsStyle === 'slacks';
  const isJeans = pantsStyle === 'jeans' || pantsStyle === 'skinny_jeans' || pantsStyle === 'wide_jeans';

  // Sculpted pelvis / hip seat
  const pelvis = new THREE.Mesh(
    new THREE.LatheGeometry([[0, -0.148], [0.274, -0.14], [0.385, -0.107], [0.47, -0.055], [0.49, 0.012], [0.487, 0.056], [0.469, 0.12], [0, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 48),
    pantsMat
  );
  pelvis.scale.set(1.04, 1.0, 0.78);
  pelvis.position.y = 0.08;
  pantsGroup.add(pelvis);

  if (isJeans || isSlacks || isCargo || isBaggy) {
    const beltMat = isSlacks ? leatherMat : darkMat;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 10, 36), beltMat);
    belt.scale.set(1.04, 0.78, 1.0);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.18;
    pantsGroup.add(belt);

    const buckleMat = isSlacks ? goldMat : isCargo ? ringMat : metalMat;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.05), buckleMat);
    buckle.position.set(0, 0.18, 0.39);
    pantsGroup.add(buckle);

    if (pantsStyle === 'baggy') {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.32, 0.03), toneMat);
      strap.position.set(0.24, 0.01, 0.38);
      strap.rotation.z = -0.14;
      pantsGroup.add(strap);
    }
  } else if (isGreaves) {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.046, 10, 36), metalMat);
    belt.scale.set(1.04, 0.79, 1.0);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.17;
    pantsGroup.add(belt);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.072), ringMat);
    core.scale.set(1.0, 0.9, 0.45);
    core.position.set(0, 0.17, 0.405);
    pantsGroup.add(core);
  }

  if (skirt) buildSkirt(pantsGroup, pantsMat, toneMat, pantsStyle as Parameters<typeof buildSkirt>[3]);

  const makeShoe = (): THREE.Group => {
    const foot = new THREE.Group();
    foot.position.set(0, -SHIN_LEN, 0);

    const upperMat =
      isSlacks ? leatherMat :
      isGreaves ? metalMat :
      isCargo ? darkMat :
      skirt ? darkMat :
      lightMat;
    const soleMat = isGreaves ? ringMat : isSlacks ? leatherMat : darkMat;
    const accentTrim = isSlacks ? goldMat : toneMat;

    if (isBareLower && shoeStyle !== 'flats') {
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.118, 0.112, skirt ? 0.22 : 0.15, 18),
        lightMat
      );
      sock.position.y = skirt ? 0.07 : 0.04;
      foot.add(sock);

      const sockStripe = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 18), toneMat);
      sockStripe.rotation.x = Math.PI / 2;
      sockStripe.position.y = skirt ? 0.16 : 0.095;
      foot.add(sockStripe);
    }

    footwear(foot, shoeStyle, upperMat, soleMat, accentTrim, lightMat, darkMat, SHOE_SOLE_DROP);
    return foot;
  };

  const makeLeg = (side: -1 | 1): { hip: THREE.Group; shin: THREE.Group; foot: THREE.Group } => {
    const hip = new THREE.Group();
    const legScaleX = THREE.MathUtils.lerp(0.95, profile.thighThickness, 0.85);
    hip.position.set(side * HIP_X * THREE.MathUtils.lerp(0.96, hipWidth, 0.78), 0, 0);
    hip.scale.set(legScaleX, 1, THREE.MathUtils.lerp(0.96, hipDepth, 0.65));
    hip.userData.isLegPivot = true;

    const shin = new THREE.Group();
    shin.position.set(0, -THIGH_LEN, 0);
    hip.add(shin);
    const highBoot = ['high', 'boots', 'ankle_boots', 'combat_boots', 'fantasy_boots'].includes(shoeStyle);
    dressLeg(hip, shin, side, pantsStyle, THIGH_LEN, SHIN_LEN, pantsMat, skinMat,
      toneMat, ringMat, darkMat, metalMat, lightMat, highBoot);

    const foot = makeShoe();
    shin.add(foot);

    hipGroup.add(hip);
    return { hip, shin, foot };
  };

  const left = makeLeg(-1);
  const right = makeLeg(1);

  attachBagAccessory(hipGroup, bagAccessory, '#' + toneMat.color.getHexString());

  return {
    leftLeg: left.hip,
    rightLeg: right.hip,
    leftShin: left.shin,
    rightShin: right.shin,
    leftFoot: left.foot,
    rightFoot: right.foot,
  };
}

/* ─────────────────────────── LEGACY OUTFIT WRAPPER ─────────────────────── */

export function buildOutfit(
  group: THREE.Group,
  clothingStyle: string,
  outfitMat: THREE.MeshStandardMaterial,
  toneMat: THREE.MeshStandardMaterial,
  ringMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial
): { leftArm: THREE.Group; rightArm: THREE.Group } {
  const { leftArm, rightArm } = buildTop(group, clothingStyle, outfitMat, toneMat, ringMat, skinMat);
  return { leftArm, rightArm };
}

/* ─────────────────────────────── BACK GEAR ─────────────────────────────── */

export function buildBackGear(group: THREE.Group, gear: string, toneColor: string) {
  clearGroup(group);
  if (!gear || gear === 'none') return;

  const glowMat = new THREE.MeshStandardMaterial({
    color: toneColor,
    emissive: toneColor,
    emissiveIntensity: 0.75,
    roughness: 0.15,
    metalness: 0.25,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const solidAccent = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.75 });

  switch (gear) {
    case 'star': {
      const buddy = new THREE.Group();
      buddy.name = 'starBuddy';
      const shell = star(0.31, solidAccent);
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), darkMetal);
      face.scale.z = 0.5;
      face.position.z = 0.1;
      buddy.add(shell, face);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 10), glowMat);
        eye.position.set(s * 0.055, 0.012, 0.18);
        eye.scale.y = 1.85;
        buddy.add(eye);
      }
      buddy.position.set(1.38, 0.22, -0.16);
      group.add(buddy);
      break;
    }
    case 'butterfly': {
      backMount(group, gear, darkMetal, solidAccent);
      const wing = new THREE.Shape();
      wing.moveTo(0, 0);
      wing.bezierCurveTo(0.28, 0.6, 1.47, 1.44, 1.51, 1.04);
      wing.bezierCurveTo(1.55, 0.34, 1.09, -0.02, 0.64, -0.09);
      wing.bezierCurveTo(1.65, -0.27, 0.98, -1.14, 0.53, -0.73);
      wing.quadraticCurveTo(0.23, -0.55, 0, 0);
      const geo = new THREE.ExtrudeGeometry(wing, {depth: 0.038, bevelSize: 0.018, bevelThickness: 0.014});
      const glass = new THREE.MeshStandardMaterial({ color: toneColor, emissive: toneColor,
        emissiveIntensity: 0.16, roughness: 0.32, transparent: true, opacity: 0.68 });
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.31, -0.59, -0.82);
        pivot.name = side < 0 ? 'wingLeft' : 'wingRight';
        pivot.scale.x = side;
        pivot.add(new THREE.Mesh(geo, glass));
        const outline = wing.getPoints(24).map(p => new THREE.Vector3(p.x, p.y, 0.025));
        pivot.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline), 120, 0.027, 8), glowMat));
        for (const z of [-0.021, 0.06]) {
          for (const [x, y] of [[1.42, 1.08], [1.32, 0.35], [0.97, -0.64]]) {
            cord(pivot, [new THREE.Vector3(0.02, 0, z), new THREE.Vector3(x * 0.54, y * 0.32, z),
              new THREE.Vector3(x, y, z)], 0.015, glowMat);
          }
          for (const [x,y,r] of [[1.28, 0.82, 0.088], [1.17, 0.5, 0.049], [0.84, -0.46, 0.069]]) {
            const jewel = star(r, glowMat);
            jewel.position.set(x, y, z);
            jewel.rotation.y = z < 0 ? Math.PI : 0;
            pivot.add(jewel);
          }
        }
        group.add(pivot);
      }
      break;
    }
    case 'cape': {
      // Sculpted heroic billowing cape
      const capeGeo = new THREE.CylinderGeometry(0.62, 1.05, 1.55, 24, 6, true, Math.PI * 0.65, Math.PI * 0.7);
      const cape = new THREE.Mesh(capeGeo, solidAccent);
      cape.position.set(0, -0.96, -0.22);
      cape.rotation.x = 0.24;
      cape.name = 'animatedCape';
      group.add(cape);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 10, 24, Math.PI), darkMetal);
      trim.rotation.x = Math.PI / 2;
      trim.rotation.z = Math.PI;
      trim.position.set(0, -0.32, -0.14);
      group.add(trim);
      break;
    }

    case 'wings': {
      backMount(group, gear, darkMetal, solidAccent);
      // Holographic sleek energy wings (each in a pivot group for gentle flapping)
      [-1, 1].forEach((side) => {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(side * 0.36, -0.46, -0.58);
        wingPivot.name = side === -1 ? 'wingLeft' : 'wingRight';

        // 3 layered sleek feathers per wing
        const feathers = [
          { w: 0.42, h: 1.38, ang: 0.62, y: 0.34, x: 0.56 },
          { w: 0.34, h: 1.12, ang: 1.04, y: 0.1, x: 0.68 },
          { w: 0.26, h: 0.82, ang: 1.36, y: -0.18, x: 0.54 },
        ];
        feathers.forEach((f) => {
          const feather = new THREE.Shape();
          feather.moveTo(0, -f.h * 0.5);
          feather.bezierCurveTo(-f.w * 0.58, -f.h * 0.39, -f.w * 0.46, f.h * 0.18, 0, f.h * 0.5);
          feather.bezierCurveTo(f.w * 0.31, f.h * 0.11, f.w * 0.83, -f.h * 0.37, 0, -f.h * 0.5);
          const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(feather, {
            depth: 0.037, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3,
          }), glowMat);
          const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.027, f.h * 0.92, 8), solidAccent);
          spine.position.z = -0.013;
          blade.add(spine);
          blade.position.set(side * f.x, f.y, -0.1);
          blade.rotation.z = -side * f.ang;
          blade.rotation.y = -side * 0.24;
          wingPivot.add(blade);
        });

        const joint = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), darkMetal);
        wingPivot.add(joint);

        group.add(wingPivot);
      });
      break;
    }

    case 'jetpack':
    case 'thrusters':
      powerPack(group, gear === 'thrusters', toneColor, glowMat);
      break;
    case 'backpack':
      trailPack(group, toneColor);
      break;

    case 'katana':
    case 'blades':
      mountedSwords(group, gear === 'blades', darkMetal, solidAccent, glowMat);
      break;

    case 'shield': {
      backMount(group, gear, darkMetal, solidAccent);
      // Iconic hexagonal cyber energy shield slung diagonally on back
      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(0, -0.76, -0.86);
      shieldGroup.rotation.y = Math.PI;

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.12, 6), darkMetal);
      rim.rotation.x = Math.PI / 2;
      shieldGroup.add(rim);

      const innerPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.135, 6),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.85 })
      );
      innerPlate.rotation.x = Math.PI / 2;
      shieldGroup.add(innerPlate);

      const energyRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 10, 6), glowMat);
      energyRing.position.z = 0.08;
      shieldGroup.add(energyRing);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), glowMat);
      core.scale.z = 0.55;
      core.position.z = 0.095;
      shieldGroup.add(core);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const fastener = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.04, 6), solidAccent);
        fastener.rotation.x = Math.PI / 2;
        fastener.position.set(Math.sin(a) * 0.665, Math.cos(a) * 0.665, 0.07);
        shieldGroup.add(fastener);
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.22, 0.04), solidAccent);
        spoke.position.set(Math.sin(a) * 0.32, Math.cos(a) * 0.32, 0.076);
        spoke.rotation.z = -a;
        shieldGroup.add(spoke);
      }

      group.add(shieldGroup);
      break;
    }

    case 'haloRing': {
      // Grand floating mecha/celestial sun-ring orbiting behind shoulders
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.16, -0.96);
      wheel.name = 'backHaloWheel';

      const outer = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.042, 12, 64), glowMat);
      wheel.add(outer);

      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.025, 10, 48), darkMetal);
      wheel.add(inner);

      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.05), glowMat);
        spoke.position.set(Math.cos(angle) * 1.18, Math.sin(angle) * 1.18, 0);
        spoke.rotation.z = angle - Math.PI / 2;
        wheel.add(spoke);
      }

      group.add(wheel);
      break;
    }

    case 'hoverdrone': {
      // Cute floating companion mini-drone hovering near shoulder
      const drone = new THREE.Group();
      drone.position.set(1.25, 0.85, -0.35);
      drone.name = 'hoverDrone';

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 20), darkMetal);
      body.scale.set(1.12, 0.92, 1.02);
      drone.add(body);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 14), glowMat);
      eye.position.set(0, 0.01, 0.23);
      drone.add(eye);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 10, 32), glowMat);
      ring.rotation.x = Math.PI / 2 - 0.25;
      ring.name = 'droneRing';
      drone.add(ring);

      [-1, 1].forEach((s) => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.14), solidAccent);
        ear.position.set(s * 0.31, 0.06, -0.02);
        drone.add(ear);
      });

      group.add(drone);
      break;
    }

    case 'guitar':
      electricGuitar(group, toneColor);
      break;
  }
}

/* ─────────────────────────────── AURA FX ───────────────────────────────── */

export function buildAuraEffect(group: THREE.Group, effect: string, toneColor: string) {
  clearGroup(group);
  if (!effect || effect === 'none') return;

  const neonMat = new THREE.MeshBasicMaterial({
    color: toneColor,
    transparent: true,
    opacity: 0.72,
  });

  switch (effect) {
    case 'ring': {
      // Orbit at the feet so even bright accents leave the silhouette clear.
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.014, 8, 96, Math.PI * 0.78), neonMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = PEDESTAL_TOP_Y + (side > 0 ? 0.12 : 0.21);
        ring.name = side > 0 ? 'auraRing1' : 'auraRing2';
        group.add(ring);
      }
      break;
    }

    case 'orbs': {
      // 4 glowing spirit orbs orbiting in 3D space
      const orbGroup = new THREE.Group();
      orbGroup.name = 'auraOrbs';
      const coreGeo = new THREE.SphereGeometry(0.11, 16, 14);
      const haloTex = createGlowTexture();

      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const radius = 1.55;
        const orb = new THREE.Group();
        orb.position.set(Math.cos(angle) * radius, (i % 2 === 0 ? 0.35 : -0.45), Math.sin(angle) * radius);

        const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        orb.add(core);

        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), new THREE.MeshBasicMaterial({ color: toneColor, transparent: true, opacity: 0.45 }));
        orb.add(shell);

        if (haloTex) {
          const spriteMat = new THREE.SpriteMaterial({ map: haloTex, color: toneColor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.scale.set(0.65, 0.65, 1);
          orb.add(sprite);
        }

        orbGroup.add(orb);
      }
      group.add(orbGroup);
      break;
    }

    case 'sparkles': {
      // Rising starlight dust particle field
      const count = 48;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r = 1.0 + Math.random() * 1.15;
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = -1.8 + Math.random() * 4.4;
        positions[i * 3 + 2] = Math.sin(angle) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: toneColor,
        size: 0.12,
        map: createGlowTexture(),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      pts.name = 'auraSparkles';
      group.add(pts);
      break;
    }

    case 'flames': {
      // Warm pulsing energy embers rising from the base ring
      const count = 32;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r = 1.2 + Math.random() * 0.55;
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = -1.85 + Math.random() * 2.6;
        positions[i * 3 + 2] = Math.sin(angle) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: toneColor,
        size: 0.22,
        map: createGlowTexture(),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      pts.name = 'auraFlames';
      group.add(pts);

      const baseGlow = new THREE.Mesh(
        new THREE.TorusGeometry(1.52, 0.06, 12, 48),
        new THREE.MeshBasicMaterial({ color: toneColor, transparent: true, opacity: 0.6 })
      );
      baseGlow.rotation.x = Math.PI / 2;
      baseGlow.position.y = -1.82;
      baseGlow.name = 'auraFlameRing';
      group.add(baseGlow);
      break;
    }
  }
}

/* ─────────────────────────────── THE CHARACTER ─────────────────────────── */

export interface AvatarParts {
  root: THREE.Group;
  stridePhase: number;
  hipGroup: THREE.Group;
  bodyGroup: THREE.Group;
  topGroup: THREE.Group;
  pantsGroup: THREE.Group;
  headGroup: THREE.Group;
  skullMesh: THREE.Mesh;
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  eyes: THREE.Group;
  expression: THREE.Group;
  hair: THREE.Group;
  accessory: THREE.Group;
  backGear: THREE.Group;
  aura: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  noseMat: THREE.MeshStandardMaterial;
  toneMat: THREE.MeshStandardMaterial;
  outfitMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.ShaderMaterial;
  floorGlowMat?: THREE.MeshBasicMaterial;
  glowHover?: THREE.Mesh;
}

export interface BuildAvatarOptions {
  withPedestal?: boolean;
  withHoverRing?: boolean;
  withAura?: boolean;
}

export interface AvatarAnimateOptions {
  expression?: string;
  celebrating?: boolean;
  celebrateProgress?: number; // 0..1 optional normalized progress for anticipation/jump/landing
  dancing?: boolean;
  pose?: 'Idle' | 'Walk' | 'Run' | 'Wave' | 'Jump' | 'Celebrate' | 'Victory' | 'Determined' | 'Dance' | string;
  waving?: boolean;
  waveTime?: number;
  blinkOpen?: boolean;
  blinkAmount?: number;       // 0 = fully open, 1 = fully closed (smooth curved blink)
  travelSpeed?: number;       // 0 = idle, 0..1 = walk/run cycle intensity
  lookX?: number;             // -1..1 subtle pointer gaze tracking
  lookY?: number;             // -1..1 subtle pointer gaze tracking
}

// Evaluate the low edge of the tilted sole in the local stage frame.
const ankle = new THREE.Matrix4();
function lowestSole(hip: THREE.Group, leg: THREE.Group, shin: THREE.Group, foot: THREE.Group) {
  leg.updateMatrix();
  shin.updateMatrix();
  foot.updateMatrix();
  const m = ankle.makeRotationFromQuaternion(hip.quaternion)
    .multiply(leg.matrix).multiply(shin.matrix).multiply(foot.matrix).elements;
  return m[13] - m[5] * SHOE_SOLE_DROP - Math.abs(m[1]) * 0.125 + m[9] * (m[9] < 0 ? 0.31 : -0.135);
}

const damp = (cur: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));

const smoothstep01 = (x: number) => {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Update skull shape & chin sculpting dynamically without rebuilding the entire scene. */
export function updateAvatarHeadShape(parts: AvatarParts, cfg: AvatarConfig) {
  const headShape = cfg.headShape || 'oval';
  const chinStyle = cfg.chinStyle || 'soft';
  activeSkull.headShape = headShape;
  activeSkull.chinStyle = chinStyle;

  parts.skullMesh.geometry.dispose();
  parts.skullMesh.geometry = buildSkullGeometry(headShape, chinStyle, cfg);
  parts.skullMesh.scale.set(1, 1, 1);

  const radii = getHeadRadii(headShape);
  parts.leftEar.position.set(-(radii.rx + 0.021), -0.01, -0.02);
  parts.rightEar.position.set(radii.rx + 0.021, -0.01, -0.02);

  fitEyes(parts, cfg);
  buildExpression(parts.expression, cfg);

  // Re-seat hair & accessories so glasses/visor/mask/headband match the sculpted head
  buildHair(parts.hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);
  buildAccessory(parts.accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR, cfg);
}

/** Smoothly apply body height scale with exact pedestal ground contact. */
export function applyBodyHeight(parts: AvatarParts, bodyStyle?: string) {
  const profile = getBodyProfile(bodyStyle);
  parts.hipGroup.scale.setScalar(profile.heightScale);
  parts.headGroup.scale.setScalar(BASE_HEAD_SCALE * profile.headScale);
}

/** Shared articulated full-body skeletal animation used in Studio, Profile & 3D Journey Roadmap. */
export function animateAvatarParts(
  parts: AvatarParts,
  t: number,
  delta: number,
  opts: AvatarAnimateOptions = {}
) {
  const {
    expression = 'happy',
    celebrating = false,
    celebrateProgress,
    dancing = false,
    pose,
    waving = false,
    waveTime = 0,
    blinkOpen = true,
    blinkAmount,
    travelSpeed = 0,
    lookX = 0,
    lookY = 0,
  } = opts;

  let leftHandPose: HandPose = 'relaxed';
  let rightHandPose: HandPose = 'relaxed';

  const dt = Math.min(Math.max(delta, 0.001), 0.1);
  for (const feature of parts.expression.children) {
    if (feature.name !== 'brow') continue;
    const weights = (feature as THREE.Mesh).morphTargetInfluences;
    if (!weights) continue;
    const lift = celebrating ? 0.85 : waving ? 0.65 : dancing ? 0.38 : 0.1;
    weights[0] = damp(weights[0], lift + 0.09 * Math.sin(2.1 * t), 14, dt);
  }
  const moveBoost = THREE.MathUtils.clamp(travelSpeed, 0, 1);
  const isMoving = moveBoost > 0.04;

  // Expression-driven posture signatures
  const isExcited = expression === 'excited';
  const isChill = expression === 'chill';
  const isConfident = expression === 'confident';
  const isFocused = expression === 'determined' || expression === 'focused';

  const breathFreq = isExcited ? 2.8 : isChill ? 1.5 : 2.1;
  const breath = Math.sin(t * breathFreq); // -1..1
  const breath01 = (breath + 1) * 0.5;

  /* ── 1. Eyes: Smooth curved blink + micro-saccades + gaze leads head ── */
  const openBase = isChill ? 0.72 : isExcited ? 1 : isFocused ? 0.83 : 0.925;
  const blinkAmt = blinkAmount !== undefined ? THREE.MathUtils.clamp(blinkAmount, 0, 1) : blinkOpen ? 0 : 1;
  // Crisp smile-squint when waving!
  const waveSquint = waving ? Math.sin(Math.min(waveTime / 1.9, 1) * Math.PI) * 0.18 : 0;
  const closure = 1 - (openBase - waveSquint) * (1 - blinkAmt);

  // Subtle idle saccade drift so eyes feel genuinely alive
  const saccadeX = Math.sin(t * 0.73) * Math.sin(t * 1.91) * 0.012;
  const saccadeY = Math.cos(t * 0.59) * 0.008;
  const gazeX = THREE.MathUtils.clamp(lookX * 0.046 + saccadeX * (1 - moveBoost), -0.052, 0.052);
  const gazeY = THREE.MathUtils.clamp(lookY * 0.032 + saccadeY * (1 - moveBoost), -0.038, 0.038);

  const uniforms = parts.eyeMat.uniforms;
  // Studio supplies a timed blink curve. Ease the roadmap's binary blink.
  uniforms.closure.value = blinkAmount === undefined ? damp(uniforms.closure.value, closure, 48, dt) : closure;
  const gaze: THREE.Vector2 = uniforms.gaze.value;
  gaze.x = damp(gaze.x, gazeX, 18, dt);
  gaze.y = damp(gaze.y, gazeY, 18, dt);

  // Full-body kinematics
  let hipY = HIP_REST_Y;
  let hipX = 0;
  let hipRotX = 0;
  let hipRotY = 0;
  let hipRotZ = 0;

  let bodyRotX = 0;
  let bodyRotY = 0;
  let bodyRotZ = 0;
  let bodyScaleY = 1;
  let bodyScaleXZ = 1;

  let headYaw = THREE.MathUtils.clamp(lookX * 0.28, -0.34, 0.34);
  let headPitch = THREE.MathUtils.clamp(-lookY * 0.16, -0.22, 0.22);
  let headRoll = 0;

  // Arm targets (shoulder X/Z, elbow X/Z)
  let lArmX = 0, lArmZ = -0.10, lForeX = -0.20, lForeZ = 0;
  let rArmX = 0, rArmZ = 0.10, rForeX = -0.20, rForeZ = 0;

  // Leg targets (hip X/Z, knee X [>= 0 bends backward naturally], ankle X)
  let lLegX = 0, lLegZ = -0.03, lKneeX = 0.04, lFootX = -0.04;
  let rLegX = 0, rLegZ = 0.03, rKneeX = 0.04, rFootX = -0.04;
  let lFootY = -0.09, rFootY = 0.09; // natural subtle outward toe-out

  const blend = 14; // sharp, snappy skeletal response rate

  if (celebrating) {
    // Anticipation crouch -> explosive jump -> triumphant spin tuck -> soft landing recovery
    const p = celebrateProgress !== undefined ? THREE.MathUtils.clamp(celebrateProgress, 0, 1) : (t % 1.1) / 1.1;

    if (p < 0.14) {
      // Anticipation crouch
      const c = smoothstep01(p / 0.14);
      hipY = HIP_REST_Y - 0.074 * c;
      hipRotX = 0.12 * c;
      bodyRotX = 0.18 * c;
      lLegX = -0.45 * c;
      rLegX = -0.45 * c;
      lKneeX = 0.85 * c;
      rKneeX = 0.85 * c;
      lFootX = -0.42 * c;
      rFootX = -0.42 * c;
      lArmX = 0.42 * c;
      rArmX = 0.42 * c;
      lArmZ = -0.35 * c;
      rArmZ = 0.35 * c;
      lForeX = -0.65 * c;
      rForeX = -0.65 * c;
      headPitch -= 0.12 * c;
    } else if (p < 0.78) {
      // Airborne joy pose with dynamic knee tuck & pumping arms!
      const air = (p - 0.14) / 0.64;
      const pump = Math.sin(t * 14) * 0.16;
      hipY = HIP_REST_Y + 0.06 * Math.sin(air * Math.PI);
      bodyRotX = -0.10;
      headPitch -= 0.16;
      lArmZ = -2.42 + pump;
      rArmZ = 2.42 - pump;
      lArmX = -0.25 + pump * 0.5;
      rArmX = -0.25 - pump * 0.5;
      lForeX = -0.35 + Math.abs(pump) * 0.6;
      rForeX = -0.35 + Math.abs(pump) * 0.6;
      // Dynamic mid-air tuck
      lLegX = -0.38 - Math.sin(air * Math.PI) * 0.18;
      rLegX = 0.18;
      lKneeX = 0.78;
      rKneeX = 0.48;
      lFootX = 0.25;
      rFootX = 0.32;
    } else {
      // Soft landing recovery bend
      const land = Math.sin(((p - 0.78) / 0.22) * Math.PI);
      hipY = HIP_REST_Y - 0.045 * land;
      bodyRotX = 0.12 * land;
      lLegX = -0.32 * land;
      rLegX = -0.32 * land;
      lKneeX = 0.62 * land;
      rKneeX = 0.62 * land;
      lFootX = -0.30 * land;
      rFootX = -0.30 * land;
      lArmZ = -0.85 * land - 0.18;
      rArmZ = 0.85 * land + 0.18;
      lForeX = -0.45 * land;
      rForeX = -0.45 * land;
    }
    bodyScaleY = 1.0 + Math.sin(t * 10) * 0.025;
  } else if (dancing) {
    // Two-step groove with a delayed shoulder rock and alternating heel lifts.
    const beat = t * Math.PI * 1.88;
    const step = Math.sin(beat);
    const bounce = 0.5 - 0.5 * Math.cos(beat * 2);
    const reach = Math.sin(beat - 0.42);
    hipX = step * 0.108;
    hipRotY = 0.18 * step;
    hipRotZ = -0.055 * step;
    bodyRotY = -0.38 * reach;
    bodyRotZ = 0.12 * reach;
    bodyRotX = 0.04 + 0.085 * bounce;
    headRoll = -0.18 * Math.sin(beat - 0.65);
    headPitch += 0.09 * Math.cos(beat * 2 - 0.36) - 0.12;
    headYaw += 0.16 * reach;
    lArmZ = -1.18 - 0.86 * reach;
    rArmZ = 1.18 - 0.86 * reach;
    lArmX = -0.32 + 0.38 * step;
    rArmX = -0.32 - 0.38 * step;
    lForeX = -0.84 + 0.45 * Math.cos(beat);
    rForeX = -0.84 - 0.45 * Math.cos(beat);
    lForeZ = -0.38 * Math.cos(beat * 2);
    rForeZ = -lForeZ;
    lLegZ = -0.09 - 0.11 * step;
    rLegZ = 0.09 - 0.11 * step;
    lKneeX = 0.18 + 0.52 * bounce + 0.48 * Math.max(0, step);
    rKneeX = 0.18 + 0.52 * bounce + 0.48 * Math.max(0, -step);
    lLegX = -0.5 * lKneeX;
    rLegX = -0.5 * rKneeX;
    lFootX = lLegX + 0.35 * Math.max(0, step);
    rFootX = rLegX + 0.35 * Math.max(0, -step);
  } else if (isMoving) {
    // ── Accurate Bipedal Walk / Run Cycle ──
    const strideFreq = THREE.MathUtils.lerp(6.8, 10.6, moveBoost);
    parts.stridePhase = (parts.stridePhase + strideFreq * dt) % (Math.PI * 2);
    const phase = parts.stridePhase;
    const s = Math.sin(phase);       // left leg swing
    const c = Math.cos(phase);       // passing phase

    const legAmp = THREE.MathUtils.lerp(0.52, 0.78, moveBoost);
    const kneeAmp = THREE.MathUtils.lerp(0.68, 1.12, moveBoost);

    hipX = s * 0.032 * moveBoost;
    hipRotY = -s * 0.15 * moveBoost;          // pelvis twists opposite forward leg
    hipRotZ = c * 0.042 * moveBoost;          // gentle hip drop on swing side

    // Counter-rotating torso + athletic forward lean
    bodyRotX = THREE.MathUtils.lerp(0.07, 0.18, moveBoost);
    bodyRotY = s * 0.18 * moveBoost;
    bodyRotZ = -c * 0.032 * moveBoost;
    bodyScaleY = 1.0 + Math.cos(phase * 2) * 0.015;

    // Head stabilizes forward with subtle energetic bob
    headYaw = damp(headYaw, -s * 0.06, 8, dt);
    headPitch -= 0.06 * moveBoost;
    headRoll = -c * 0.028 * moveBoost;

    // Left leg (hip pitch: negative = forward in Three.js right-handed X-axis)
    lLegX = -s * legAmp;
    // Knee ONLY bends backward (+X): peaks during forward swing & heel-lift!
    lKneeX = Math.max(0.05, (c + 0.35) * 0.65) * kneeAmp + Math.max(0, -s) * 0.18 * moveBoost;
    // Ankle: toe-off plantarflex (+X) when behind, dorsiflex (-X) when landing ahead
    lFootX = s * 0.36 * moveBoost - lKneeX * 0.22;

    // Right leg (exactly π out of phase)
    rLegX = s * legAmp;
    rKneeX = Math.max(0.05, (-c + 0.35) * 0.65) * kneeAmp + Math.max(0, s) * 0.18 * moveBoost;
    rFootX = -s * 0.36 * moveBoost - rKneeX * 0.22;

    // Arms swing OPPOSITE their respective legs with crisp bent elbows!
    const armAmp = THREE.MathUtils.lerp(0.46, 0.78, moveBoost);
    lArmX = s * armAmp;
    rArmX = -s * armAmp;
    lArmZ = -0.10 - 0.06 * moveBoost;
    rArmZ = 0.10 + 0.06 * moveBoost;
    // Elbow bends tighter on forward pump
    lForeX = -THREE.MathUtils.lerp(0.32, 0.85, moveBoost) - Math.max(0, -s) * 0.42 * moveBoost;
    rForeX = -THREE.MathUtils.lerp(0.32, 0.85, moveBoost) - Math.max(0, s) * 0.42 * moveBoost;
    lForeZ = 0.08 * moveBoost;
    rForeZ = -0.08 * moveBoost;
    lFootY = -0.04;
    rFootY = 0.04;
  } else {
    // ── Grounded Expressive Idle Stance ──
    const sway = Math.sin(t * (isExcited ? 1.8 : 0.92));
    hipX = sway * (isChill ? 0.048 : 0.028);
    hipRotZ = -sway * (isChill ? 0.036 : 0.018);
    hipRotY = Math.sin(t * 0.55) * 0.05;

    // Torso counter-tilt + chest inhale expansion
    bodyRotX = (isFocused ? 0.05 : isConfident ? -0.04 : 0) - breath * 0.024;
    bodyRotZ = sway * (isChill ? 0.042 : 0.022);
    bodyRotY = -hipRotY * 0.5;
    bodyScaleY = 1.0 + breath * 0.012;
    bodyScaleXZ = 1.0 + breath * 0.009;

    headRoll = Math.sin(t * 1.15) * (isExcited ? 0.048 : isChill ? 0.055 : 0.03) - bodyRotZ * 0.6;
    headPitch += (isConfident ? -0.07 : isFocused ? 0.05 : 0) + Math.sin(t * 0.9) * 0.022;

    // Relaxed natural arms with gentle breathing flare & soft bent elbows
    const wide = isConfident ? 0.09 : isFocused ? 0.06 : 0;
    lArmZ = -0.11 - wide - breath01 * 0.032;
    rArmZ = 0.11 + wide + breath01 * 0.032;
    lArmX = Math.sin(t * 1.05) * 0.035 + (isFocused ? -0.08 : 0);
    rArmX = -Math.sin(t * 1.05) * 0.035 + (isFocused ? -0.08 : 0);
    lForeX = isFocused ? -0.42 : isConfident ? -0.32 : -0.22 - breath01 * 0.06;
    rForeX = isFocused ? -0.42 : isConfident ? -0.32 : -0.22 - breath01 * 0.06;
    lForeZ = isConfident ? -0.08 : 0;
    rForeZ = isConfident ? 0.08 : 0;

    // Soft grounded athletic stance (subtle opposing knee ease so legs never look locked)
    const kneeEase = isExcited ? Math.abs(Math.sin(t * 3.8)) * 0.06 : breath01 * 0.028;
    lLegX = -0.03 - kneeEase * 0.5;
    rLegX = 0.02 - kneeEase * 0.5;
    lLegZ = -0.045 - hipX * 0.6;
    rLegZ = 0.045 - hipX * 0.6;
    lKneeX = 0.05 + kneeEase;
    rKneeX = 0.05 + kneeEase;
    // Keep feet planted flat on pedestal (-lLegX - lKneeX ≈ 0)!
    lFootX = -(lLegX + lKneeX);
    rFootX = -(rLegX + rKneeX);
    // Subtle cheerful toe-tap when idle & excited
    if (isExcited && Math.sin(t * 0.6) > 0.35) {
      rFootX -= Math.abs(Math.sin(t * 7.6)) * 0.14;
    }
  }

  // ── Victory & Determined Hero Poses ──
  if (!celebrating && !dancing && !isMoving && pose === 'Victory') {
    bodyRotX = -0.06;
    bodyRotZ = -0.05;
    headPitch -= 0.08;
    headRoll = -0.08;
    rArmZ = 2.08 + Math.sin(t * 2.4) * 0.06;
    rArmX = -0.22;
    rForeZ = -0.28;
    rForeX = -0.32;
    lArmZ = -0.36;
    lForeX = -0.68;
    rightHandPose = 'victory';
    leftHandPose = 'fist';
  } else if (!celebrating && !dancing && !isMoving && pose === 'Determined') {
    bodyRotX = 0.07;
    headPitch = 0.04;
    lArmZ = -0.44;
    rArmZ = 0.44;
    lForeX = -1.05;
    rForeX = -1.05;
    lForeZ = 0.42;
    rForeZ = -0.42;
    leftHandPose = 'fist';
    rightHandPose = 'fist';
  }

  // ── Sharp Two-Stage Wave Emote (overrides right arm cleanly over idle!) ──
  if (waving && !celebrating) {
    const dur = 1.9;
    const p = THREE.MathUtils.clamp(waveTime / dur, 0, 1);
    const raise = p < 0.18 ? smoothstep01(p / 0.18) : p > 0.82 ? smoothstep01((1 - p) / 0.18) : 1;
    const osc = Math.sin(waveTime * 13.5);

    bodyRotZ = THREE.MathUtils.lerp(bodyRotZ, -0.075, raise);
    headRoll = THREE.MathUtils.lerp(headRoll, -0.14, raise);
    headPitch -= 0.05 * raise;

    rArmZ = THREE.MathUtils.lerp(rArmZ, 1.92 + osc * 0.08, raise);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.28, raise);
    rForeZ = THREE.MathUtils.lerp(rForeZ, -0.25 + osc * 0.56, raise);
    rForeX = THREE.MathUtils.lerp(rForeX, -0.35, raise);
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.22, raise);
    rightHandPose = 'wave';
  }
  if (celebrating) {
    leftHandPose = 'open';
    rightHandPose = 'open';
  }
  poseHand(parts.leftForearm.getObjectByName('wrist'), leftHandPose, dt);
  poseHand(parts.rightForearm.getObjectByName('wrist'), rightHandPose, dt);

  // Apply critically-damped smooth interpolation across the entire skeleton!
  parts.hipGroup.position.x = damp(parts.hipGroup.position.x, hipX, blend, dt);
  parts.hipGroup.rotation.x = damp(parts.hipGroup.rotation.x, hipRotX, blend, dt);
  parts.hipGroup.rotation.y = damp(parts.hipGroup.rotation.y, hipRotY, blend, dt);
  parts.hipGroup.rotation.z = damp(parts.hipGroup.rotation.z, hipRotZ, blend, dt);

  parts.bodyGroup.rotation.x = damp(parts.bodyGroup.rotation.x, bodyRotX, blend, dt);
  parts.bodyGroup.rotation.y = damp(parts.bodyGroup.rotation.y, bodyRotY, blend, dt);
  parts.bodyGroup.rotation.z = damp(parts.bodyGroup.rotation.z, bodyRotZ, blend, dt);
  parts.bodyGroup.scale.y = damp(parts.bodyGroup.scale.y, bodyScaleY, 10, dt);
  const sxz = damp(parts.bodyGroup.scale.x, bodyScaleXZ, 10, dt);
  parts.bodyGroup.scale.x = sxz;
  parts.bodyGroup.scale.z = sxz;

  // Head follows with slight organic lag
  parts.headGroup.rotation.y = damp(parts.headGroup.rotation.y, headYaw, 9, dt);
  parts.headGroup.rotation.x = damp(parts.headGroup.rotation.x, headPitch, 9, dt);
  parts.headGroup.rotation.z = damp(parts.headGroup.rotation.z, headRoll, 10, dt);

  // Arms + Forearms
  parts.leftArm.rotation.x = damp(parts.leftArm.rotation.x, lArmX, blend, dt);
  parts.leftArm.rotation.z = damp(parts.leftArm.rotation.z, lArmZ, blend, dt);
  parts.rightArm.rotation.x = damp(parts.rightArm.rotation.x, rArmX, blend, dt);
  parts.rightArm.rotation.z = damp(parts.rightArm.rotation.z, rArmZ, blend, dt);

  parts.leftForearm.rotation.x = damp(parts.leftForearm.rotation.x, lForeX, 16, dt);
  parts.leftForearm.rotation.z = damp(parts.leftForearm.rotation.z, lForeZ, 18, dt);
  parts.rightForearm.rotation.x = damp(parts.rightForearm.rotation.x, rForeX, 16, dt);
  parts.rightForearm.rotation.z = damp(parts.rightForearm.rotation.z, rForeZ, 18, dt);

  // Legs + Knees + Ankles
  parts.leftLeg.rotation.x = damp(parts.leftLeg.rotation.x, lLegX, blend, dt);
  parts.leftLeg.rotation.z = damp(parts.leftLeg.rotation.z, lLegZ, blend, dt);
  parts.rightLeg.rotation.x = damp(parts.rightLeg.rotation.x, rLegX, blend, dt);
  parts.rightLeg.rotation.z = damp(parts.rightLeg.rotation.z, rLegZ, blend, dt);

  parts.leftShin.rotation.x = damp(parts.leftShin.rotation.x, lKneeX, 16, dt);
  parts.rightShin.rotation.x = damp(parts.rightShin.rotation.x, rKneeX, 16, dt);

  for (const leg of [parts.leftLeg, parts.rightLeg]) {
    const angle = leg === parts.leftLeg ? parts.leftShin.rotation.x : parts.rightShin.rotation.x;
    for (const child of leg.children) child.userData.bend?.(angle);
  }

  parts.leftFoot.rotation.x = damp(parts.leftFoot.rotation.x, lFootX, 16, dt);
  parts.leftFoot.rotation.y = damp(parts.leftFoot.rotation.y, lFootY, 10, dt);
  parts.rightFoot.rotation.x = damp(parts.rightFoot.rotation.x, rFootX, 16, dt);
  parts.rightFoot.rotation.y = damp(parts.rightFoot.rotation.y, rFootY, 10, dt);

  /* ── 3. Secondary Motion & Dynamic Gear FX ── */
  if (celebrating) {
    parts.hipGroup.position.y = damp(parts.hipGroup.position.y, hipY, blend, dt);
  } else {
    const floorLocal = Math.min(
      lowestSole(parts.hipGroup, parts.leftLeg, parts.leftShin, parts.leftFoot),
      lowestSole(parts.hipGroup, parts.rightLeg, parts.rightShin, parts.rightFoot)
    );
    const flight = isMoving && !dancing ? Math.max(0, moveBoost - 0.55) *
      Math.max(0, Math.cos(parts.stridePhase * 2)) * 0.14 : 0;
    // Account for hipGroup uniform height scale so Petite/Broad/Classic all rest flush on the deck!
    parts.hipGroup.position.y = PEDESTAL_TOP_Y - floorLocal * parts.hipGroup.scale.y + flight;
  }

  // Let loose pieces trail changes in pose, then settle back under gravity.
  const energy = celebrating ? 1 : dancing ? 0.82 : moveBoost;
  const lag = headYaw - parts.headGroup.rotation.y;
  const sway = Math.sin(t * 2.3) * 0.035 + Math.sin(t * 6.1) * energy * 0.14;
  for (const child of parts.hair.children) {
    if (child.name !== 'hairSwing') continue;
    child.rotation.z = damp(child.rotation.z, sway - headRoll * 0.66 - lag, 7, dt);
    child.rotation.x = damp(child.rotation.x, energy * 0.19 + breath * 0.03 - headPitch * 0.45, 8, dt);
  }
  for (const child of parts.accessory.children) {
    if (child.name === 'hoop') child.rotation.z = damp(child.rotation.z, sway - headRoll - bodyRotZ, 9, dt);
  }
  for (const child of parts.topGroup.children) {
    if (child.name !== 'drawstring') continue;
    child.rotation.z = damp(child.rotation.z, -0.65 * bodyRotZ + sway * 0.6, 8, dt);
    child.rotation.x = damp(child.rotation.x, -0.04 - Math.abs(sway) * 0.75, 8, dt);
  }
  const wrist = parts.rightForearm.getObjectByName('wrist');
  if (wrist) {
    const hello = waving && !celebrating ? Math.sin(Math.PI * waveTime / 1.9) : 0;
    wrist.rotation.z = damp(wrist.rotation.z, hello * Math.sin(waveTime * 13.5 - 0.65) * 0.48 + sway, 22, dt);
  }
  const buddy = parts.backGear.getObjectByName('starBuddy');
  if (buddy) {
    buddy.position.y = 0.23 + Math.sin(t * 2.8) * 0.15;
    buddy.position.x = 1.61 + Math.cos(t * 1.65) * 0.084;
    buddy.rotation.z = 0.23 * Math.sin(t * 2.2) + (celebrateProgress || 0) * Math.PI * 2;
    buddy.rotation.y = -0.3 + 0.23 * Math.cos(t * 1.8);
  }

  // Let the hem follow the walking stride.
  const skirt = parts.pantsGroup.getObjectByName('skirt');
  if (skirt) {
    skirt.rotation.x = damp(skirt.rotation.x, isMoving ? 0.10 * moveBoost + Math.sin(t * 14) * 0.04 * moveBoost : 0, 12, dt);
  }

  // Floating halo hover & counter-rotation
  const halo = parts.accessory.getObjectByName('floatingHalo');
  const haloInner = parts.accessory.getObjectByName('floatingHaloInner');
  if (halo) {
    const hy = Math.max(1.42, (parts.hair.userData.height || 1) + 0.2) + Math.sin(t * 3.0) * 0.05;
    halo.position.y = hy;
    halo.rotation.z = t * (0.6 + moveBoost * 1.4);
    if (haloInner) {
      haloInner.position.y = hy;
      haloInner.rotation.z = -t * (0.9 + moveBoost * 1.6);
    }
  }

  // Asymmetric wing flap (sharp fast power downstroke + graceful upstroke glide!)
  const wingLeft = parts.backGear.getObjectByName('wingLeft');
  const wingRight = parts.backGear.getObjectByName('wingRight');
  if (wingLeft && wingRight) {
    const flapSpeed = celebrating ? 10.5 : 3.2 + moveBoost * 5.2;
    const flapAmp = celebrating ? 0.36 : 0.14 + moveBoost * 0.18;
    const raw = (t * flapSpeed) % (Math.PI * 2);
    const wave = Math.sin(raw) + 0.25 * Math.sin(raw * 2); // asymmetric snap
    wingLeft.rotation.y = wave * flapAmp;
    wingRight.rotation.y = -wave * flapAmp;
  }

  // Cape billows back smoothly with velocity drag
  const cape = parts.backGear.getObjectByName('animatedCape');
  if (cape) {
    const capeTargetX = 0.18 + moveBoost * 0.42 + Math.sin(t * (2.6 + moveBoost * 6.5)) * (0.065 + moveBoost * 0.09);
    cape.rotation.x = damp(cape.rotation.x, capeTargetX, 10, dt);
  }

  // Jetpack / thruster flames pulse crisply during travel or cheer
  parts.backGear.children.forEach((child) => {
    if (child.name === 'jetFlame') {
      const base = celebrating ? 1.55 : 0.80 + moveBoost * 0.92;
      child.scale.y = base + Math.sin(t * 28 + child.position.x * 5) * 0.32;
    }
  });

  // Back halo sun-ring rotation
  const backHaloWheel = parts.backGear.getObjectByName('backHaloWheel');
  if (backHaloWheel) {
    backHaloWheel.rotation.z = t * (0.48 + moveBoost * 1.0);
  }

  // Hover drone orbits gently with subtle banking tilt
  const hoverDrone = parts.backGear.getObjectByName('hoverDrone');
  if (hoverDrone) {
    hoverDrone.position.y = 0.88 + Math.sin(t * 2.8) * 0.14;
    hoverDrone.position.x = 1.76 + Math.cos(t * 1.4) * 0.06;
    hoverDrone.position.z = -0.32 + Math.sin(t * 1.4) * 0.16;
    hoverDrone.rotation.y = Math.sin(t * 1.1) * 0.35;
    hoverDrone.rotation.z = -Math.sin(t * 1.4) * 0.12;
    const droneRing = hoverDrone.getObjectByName('droneRing');
    if (droneRing) droneRing.rotation.z = t * 2.6;
  }

  // Antenna tips pulse subtly
  parts.accessory.children.forEach((child) => {
    if (child.name === 'antennaTip') {
      const s = 0.92 + Math.sin(t * 4.5) * 0.16;
      child.scale.setScalar(s);
    }
  });

  // Dynamic aura FX animations
  const auraRing1 = parts.aura.getObjectByName('auraRing1');
  const auraRing2 = parts.aura.getObjectByName('auraRing2');
  if (auraRing1) auraRing1.rotation.z = t * (0.85 + moveBoost * 1.3);
  if (auraRing2) auraRing2.rotation.z = -t * (0.65 + moveBoost * 1.1);

  const auraOrbs = parts.aura.getObjectByName('auraOrbs');
  if (auraOrbs) {
    auraOrbs.rotation.y = t * (1.1 + moveBoost * 1.6);
    auraOrbs.children.forEach((orb, idx) => {
      orb.position.y = (idx % 2 === 0 ? 0.55 : -0.55) + Math.sin(t * 2.8 + idx * 1.5) * 0.24;
    });
  }

  const sparkles = parts.aura.getObjectByName('auraSparkles') as THREE.Points | undefined;
  if (sparkles) {
    sparkles.rotation.y = t * (0.25 + moveBoost * 0.65);
    const pos = sparkles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let py = pos.getY(i) + dt * (0.55 + moveBoost * 0.7);
      if (py > 2.6) py = -1.85;
      pos.setY(i, py);
    }
    pos.needsUpdate = true;
  }

  const flames = parts.aura.getObjectByName('auraFlames') as THREE.Points | undefined;
  if (flames) {
    flames.rotation.y = t * (0.65 + moveBoost * 0.85);
    const pos = flames.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let py = pos.getY(i) + dt * (1.1 + moveBoost * 0.95);
      if (py > 0.75) py = -1.85;
      pos.setY(i, py);
    }
    pos.needsUpdate = true;
  }

  const flameRing = parts.aura.getObjectByName('auraFlameRing');
  if (flameRing) {
    const pulse = 1 + Math.sin(t * 6) * 0.05 + moveBoost * 0.08;
    flameRing.scale.set(pulse, pulse, 1);
  }
}

export function buildAvatar(cfg: AvatarConfig, options: BuildAvatarOptions = { withPedestal: true }): AvatarParts {
  const root = new THREE.Group();
  const { withPedestal = true, withHoverRing = false, withAura } = options;
  const showAura = withAura ?? withPedestal;

  /* ── Shared Materials ── */
  const toneMat = new THREE.MeshStandardMaterial({ color: cfg.tone, roughness: 0.28, metalness: 0.28 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: cfg.outfitColor || DEFAULT_OUTFIT_COLOR, roughness: 0.82, metalness: 0.01 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor || DEFAULT_PANTS_COLOR, roughness: 0.88, metalness: 0.01 });
  const skinMat = new THREE.MeshStandardMaterial({
    color: cfg.skin,
    roughness: 0.81,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: getShadedSkinColor(cfg.skin, 0.14),
    roughness: 0.44,
    metalness: 0.02,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: cfg.tone,
    emissive: cfg.tone,
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.35,
  });

  // Set active skull sculpting before placing any face/hair/accessory geometry (MUST match faceSurface default!)
  activeSkull.headShape = cfg.headShape || 'oval';
  activeSkull.chinStyle = cfg.chinStyle || 'soft';

  let glowHover: THREE.Mesh | undefined;
  let floorGlowMat: THREE.MeshBasicMaterial | undefined;

  if (withPedestal) {
    // Sleek multi-tier holographic showcase pedestal (top deck sits EXACTLY at y = PEDESTAL_TOP_Y = -1.90)
    const outerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.68, 1.96, 0.22, 64),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.82 })
    );
    outerBase.position.y = PEDESTAL_TOP_Y - 0.21;
    root.add(outerBase);

    const innerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.46, 1.58, 0.1, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.72 })
    );
    innerDeck.position.y = PEDESTAL_TOP_Y - 0.05;
    root.add(innerDeck);

    // Dual glowing neon trim rings
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.60, 0.04, 16, 64), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = PEDESTAL_TOP_Y - 0.04;
    root.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.14, 0.018, 10, 48),
      new THREE.MeshBasicMaterial({ color: cfg.tone, transparent: true, opacity: 0.55 })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = PEDESTAL_TOP_Y + 0.005;
    root.add(innerRing);

    const contact = createGlowTexture('rgba(0,0,0,0.93)', 'rgba(0,0,0,0)');
    if (contact) {
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.38),
        new THREE.MeshBasicMaterial({ map: contact, color: 0x000000, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(0, PEDESTAL_TOP_Y + 0.006, 0.07);
      root.add(shadow);
    }

    // Soft radial floor halo beneath the pedestal
    const tex = createGlowTexture();
    if (tex) {
      floorGlowMat = new THREE.MeshBasicMaterial({
        map: tex,
        color: cfg.tone,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), floorGlowMat);
      floorGlow.rotation.x = -Math.PI / 2;
      floorGlow.position.y = PEDESTAL_TOP_Y - 0.33;
      root.add(floorGlow);
    }
  } else if (withHoverRing) {
    // Stylized glowing energy disc directly under feet for traveling characters on the journey map
    const hoverGeo = new THREE.RingGeometry(0.3, 0.98, 32);
    hoverGeo.rotateX(-Math.PI / 2);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: cfg.tone,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    glowHover = new THREE.Mesh(hoverGeo, hoverMat);
    glowHover.position.y = PEDESTAL_TOP_Y - 0.01;
    root.add(glowHover);

    const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.035, 12, 36), ringMat);
    hoverRing.rotation.x = Math.PI / 2;
    hoverRing.position.y = PEDESTAL_TOP_Y - 0.01;
    root.add(hoverRing);
  }

  /* ── Aura FX (root-anchored so particles surround whole character) ── */
  const aura = new THREE.Group();
  root.add(aura);
  buildAuraEffect(aura, showAura ? (cfg.auraEffect || 'ring') : 'none', cfg.tone);

  /* ── Articulated Skeletal Hierarchy: root -> hipGroup -> (pants + legs) & bodyGroup -> (top + arms + neck + backGear + headGroup) ── */
  const profile = getBodyProfile(cfg.bodyStyle);
  const eff = resolveEffectiveGarments(cfg);

  const hipGroup = new THREE.Group();
  hipGroup.position.y = HIP_REST_Y;
  hipGroup.scale.setScalar(profile.heightScale);
  root.add(hipGroup);

  const pantsGroup = new THREE.Group();
  hipGroup.add(pantsGroup);
  const { leftLeg, rightLeg, leftShin, rightShin, leftFoot, rightFoot } = buildPants(
    hipGroup,
    pantsGroup,
    eff.bottom,
    pantsMat,
    toneMat,
    ringMat,
    skinMat,
    eff.shoe,
    cfg.bodyStyle,
    cfg.bagAccessory || 'none'
  );

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = BODY_OFFSET_Y;
  hipGroup.add(bodyGroup);

  const topGroup = new THREE.Group();
  bodyGroup.add(topGroup);
  const { leftArm, rightArm, leftForearm, rightForearm } = buildTop(
    topGroup,
    eff.top,
    outfitMat,
    toneMat,
    ringMat,
    skinMat,
    cfg.bodyStyle,
    cfg.extraAccessory || 'none',
    cfg.handAccessory || 'none'
  );

  /* ── Back Gear (parented to bodyGroup so it moves, twists & leans seamlessly with torso!) ── */
  const backGear = new THREE.Group();
  backGear.position.set(0, 1.24, 0.16);
  bodyGroup.add(backGear);
  buildBackGear(backGear, cfg.backGear || 'none', cfg.tone);

  /* ── Head (Sculpted Skull + Chin, calibrated stylized scale) ── */
  const headGroup = new THREE.Group();
  headGroup.position.y = HEAD_LOCAL_Y;
  headGroup.scale.setScalar(BASE_HEAD_SCALE * profile.headScale);
  bodyGroup.add(headGroup);

  const faceMat = skinMat.clone();
  faceMat.vertexColors = true;
  const skullMesh = new THREE.Mesh(
    buildSkullGeometry(activeSkull.headShape, activeSkull.chinStyle, cfg),
    faceMat
  );
  skullMesh.userData.syncColor = 'skin';
  headGroup.add(skullMesh);

  const headRadii = getHeadRadii(activeSkull.headShape);
  const earGeo = new THREE.SphereGeometry(0.20, 24, 18);
  const earRimGeo = new THREE.TorusGeometry(0.14, 0.032, 10, 22, Math.PI * 1.35);
  const earInnerGeo = new THREE.SphereGeometry(0.095, 14, 12);

  const makeEar = (side: -1 | 1) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.42, 1.05, 0.72);
    ear.position.set(side * (headRadii.rx + 0.015), -0.02, -0.03);
    ear.rotation.z = side * 0.10;
    const rim = new THREE.Mesh(earRimGeo, skinMat);
    rim.rotation.y = side * Math.PI / 2;
    rim.rotation.z = -0.35;
    rim.position.set(side * 0.05, 0.01, -0.01);
    ear.add(rim);
    const inner = new THREE.Mesh(earInnerGeo, noseMat);
    inner.scale.set(0.48, 0.95, 0.72);
    inner.position.set(side * 0.11, -0.015, 0.04);
    ear.add(inner);
    return ear;
  };
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);
  headGroup.add(leftEar, rightEar);

  /* ── Surface-fitted eyes with gaze tracking ── */
  const eyes = new THREE.Group();
  headGroup.add(eyes);

  const eyeMat = eyeMaterial(new THREE.Color(cfg.eyesColor || DEFAULT_EYE_COLOR));
  buildEyes(eyes, eyeMat, cfg.eyeStyle, EYE_Y, faceSurface(cfg), Boolean(cfg.eyeliner));

  const expression = new THREE.Group();
  headGroup.add(expression);
  buildExpression(expression, cfg);

  const hair = new THREE.Group();
  headGroup.add(hair);
  buildHair(hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);

  const accessory = new THREE.Group();
  headGroup.add(accessory);
  buildAccessory(accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR, cfg);

  return {
    root,
    stridePhase: 0,
    hipGroup,
    bodyGroup,
    topGroup,
    pantsGroup,
    headGroup,
    skullMesh,
    leftEar,
    rightEar,
    eyes,
    expression,
    hair,
    accessory,
    backGear,
    aura,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftFoot,
    rightFoot,
    skinMat,
    noseMat,
    toneMat,
    outfitMat,
    pantsMat,
    ringMat,
    eyeMat,
    floorGlowMat,
    glowHover,
  };
}
