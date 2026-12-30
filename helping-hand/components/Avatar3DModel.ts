import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';
import { garment, tailor, footwear, cord } from './AvatarWardrobe';
import { sculptHair } from './AvatarHair';

/* ─────────────────────────── TUNABLE CONSTANTS ─────────────────────────── */

export const HEAD = { rx: 0.96, ry: 1.04, rz: 0.96 };
export const HEAD_Y = 1.15;          // world height of head centre above origin (full body w/ legs)
export const HEAD_LOCAL_Y = 1.96;    // head centre relative to bodyGroup
export const HIP_REST_Y = -0.97;     // hip pivot world Y (feet sit flush at -1.90 on pedestal)
export const BODY_OFFSET_Y = 0.16;   // torso/bodyGroup offset relative to hipGroup
export const PEDESTAL_TOP_Y = -1.90; // exact top surface of pedestal deck
export const EYE_Y = 0.04;           // height of eyes in head space

export const HIP_X = 0.255;
export const THIGH_LEN = 0.38;
export const SHIN_LEN = 0.38;
export const SHOE_SOLE_DROP = 0.17;

export const SHOULDER_X = 0.65;
export const SHOULDER_Y = 0.78;
export const UPPER_ARM_LEN = 0.34;
export const FOREARM_LEN = 0.33;

export const HAIR_THICKNESS = 0.065;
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
  headShape: 'round' as HeadShape,
  chinStyle: 'soft' as ChinStyle,
};

/** Compute a sculpted skull vertex position from unit sphere coordinates. */
export function deformSkullVertex(
  ux: number,
  uy: number,
  uz: number,
  headShape: HeadShape = activeSkull.headShape,
  chinStyle: ChinStyle = activeSkull.chinStyle,
  out = new THREE.Vector3()
): THREE.Vector3 {
  let sx = HEAD.rx;
  let sy = HEAD.ry;
  let sz = HEAD.rz;

  let x = ux;
  let y = uy;
  let z = uz;

  const lower = THREE.MathUtils.clamp(-y, 0, 1); // 0 at equator -> 1 at chin bottom
  const upper = THREE.MathUtils.clamp(y, 0, 1);
  const absX = Math.abs(x);

  // Subtle natural face plane flatness slightly on front cheeks so features read crisp
  const frontMask = THREE.MathUtils.clamp(z, 0, 1);

  switch (headShape) {
    case 'oval':
      sx = 0.9;
      sy = 1.1;
      sz = 0.92;
      // Gentle lower taper
      x *= 1 - lower * lower * 0.14;
      break;
    case 'square':
      sx = 0.98;
      sy = 1.02;
      sz = 0.95;
      // Broaden jaw corners smoothly
      if (y < 0.05 && y > -0.88) {
        const jawBand = Math.sin(THREE.MathUtils.clamp((0.05 - y) / 0.93, 0, 1) * Math.PI);
        x *= 1 + jawBand * 0.12;
        z *= 1 + jawBand * 0.03 * frontMask;
      }
      // Slightly flatten top & sides
      y = Math.sign(y) * Math.pow(Math.abs(y), 0.94);
      break;
    case 'heart':
      sx = 0.99;
      sy = 1.04;
      sz = 0.94;
      // Wider temples/cheekbones, gracefully narrow jaw
      x *= 1 + upper * 0.08 - lower * lower * 0.24;
      y -= Math.max(0, lower - 0.55) * 0.06;
      break;
    case 'diamond':
      sx = 0.95;
      sy = 1.08;
      sz = 0.93;
      // Pronounced cheekbones, tapered crown & jaw
      const cheekBand = Math.exp(-((y + 0.02) ** 2) / 0.16);
      x *= 0.92 + cheekBand * 0.18 - lower * lower * 0.22 - upper * upper * 0.08;
      break;
    case 'chiseled':
      sx = 0.94;
      sy = 1.06;
      sz = 0.95;
      // Heroic sculpted cheekbones + defined jawline
      const heroCheek = Math.exp(-((y + 0.05) ** 2) / 0.14);
      x *= 0.95 + heroCheek * 0.13;
      if (y < -0.25) {
        const jaw = Math.sin(THREE.MathUtils.clamp((-0.25 - y) / 0.65, 0, 1) * Math.PI);
        x *= 1 + jaw * 0.06 - Math.pow(lower, 3) * 0.16;
      }
      // Subtle sculpted chin projection
      z += frontMask * lower * 0.04;
      break;
    default:
      // 'round' — classic vinyl-toy friendly shape
      sx = HEAD.rx;
      sy = HEAD.ry;
      sz = HEAD.rz;
      break;
  }

  // Apply chin sculpting cleanly to lower front-bottom area
  const chinMask = Math.pow(lower, 1.8);
  const chinFront = THREE.MathUtils.clamp((z + 0.15) / 1.15, 0, 1);

  switch (chinStyle) {
    case 'pointed': {
      // Sleek V-line tapered chin
      x *= 1 - chinMask * 0.24;
      y -= Math.pow(lower, 2.4) * (0.1 + 0.05 * chinFront) * Math.max(0, 1 - absX * 1.8);
      z += Math.pow(lower, 2.2) * chinFront * 0.09 * Math.max(0, 1 - absX * 1.6);
      break;
    }
    case 'square': {
      // Broader flat bottom jawline
      const centerWidth = Math.exp(-(absX * absX) / 0.25);
      x *= 1 + Math.sin(lower * Math.PI * 0.85) * 0.11;
      y += Math.pow(lower, 2.6) * 0.055 * centerWidth;
      z += Math.pow(lower, 2.0) * chinFront * 0.045;
      break;
    }
    case 'cleft': {
      // Subtle heroic chin cleft dimple right at center front
      const dimple = Math.exp(-(absX * absX) / 0.012) * Math.exp(-((y + 0.78) ** 2) / 0.025) * chinFront;
      z -= dimple * 0.075;
      z += chinMask * chinFront * 0.065;
      x *= 1 + Math.sin(lower * Math.PI * 0.85) * 0.06;
      break;
    }
    case 'strong': {
      // Bold forward-projecting superhero chin
      const chinCenter = Math.max(0, 1 - absX * 1.5);
      x *= 1 + Math.sin(lower * Math.PI * 0.88) * 0.08;
      y -= Math.pow(lower, 2.3) * 0.08 * chinCenter;
      z += Math.pow(lower, 1.9) * chinFront * 0.14 * chinCenter;
      break;
    }
    default: {
      // 'soft' — rounded cute chin
      break;
    }
  }

  return out.set(x * sx, y * sy, z * sz);
}

/** Build a smooth high-resolution sculpted skull geometry. */
export function buildSkullGeometry(headShape: HeadShape = 'round', chinStyle: ChinStyle = 'soft'): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 80, 64);
  const colors = [];
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    deformSkullVertex(pos.getX(i), pos.getY(i), pos.getZ(i), headShape, chinStyle, v);
    pos.setXYZ(i, v.x, v.y, v.z);
    const jaw = THREE.MathUtils.smoothstep(-v.y, 0.22, 1.04);
    const temple = THREE.MathUtils.smoothstep(Math.abs(v.x), 0.44, 1.05);
    const warmth = 0.45 * jaw + 0.32 * temple;
    colors.push(1 - 0.49 * warmth, 1 - 0.83 * warmth, 1 - warmth);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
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

/** Free GPU memory of an object and everything inside it. */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
        m.dispose();
      });
    } else if (mat) {
      if ('map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose();
      mat.dispose();
    }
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
    case 'oval': return { rx: 0.9, ry: 1.1, rz: 0.92 };
    case 'square': return { rx: 0.98, ry: 1.02, rz: 0.95 };
    case 'heart': return { rx: 0.99, ry: 1.04, rz: 0.94 };
    case 'diamond': return { rx: 0.95, ry: 1.08, rz: 0.93 };
    case 'chiseled': return { rx: 0.94, ry: 1.06, rz: 0.95 };
    default: return HEAD;
  }
}

/** z of the sculpted head surface at (x, y) via quick radial approximation. */
export const headSurfaceZ = (x: number, y: number, headShape = activeSkull.headShape, chinStyle = activeSkull.chinStyle) => {
  const r = getHeadRadii(headShape);
  const ny = THREE.MathUtils.clamp(y / r.ry, -0.99, 0.99);
  const nx = THREE.MathUtils.clamp(x / r.rx, -0.99, 0.99);
  const baseZ = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
  const v = deformSkullVertex(nx, ny, baseZ, headShape, chinStyle);
  // One refinement pass so (v.x, v.y) closely matches (x, y)
  const scaleBackX = Math.abs(v.x) > 0.001 ? x / v.x : 1;
  const rx2 = THREE.MathUtils.clamp(nx * scaleBackX, -0.98, 0.98);
  const z2 = Math.sqrt(Math.max(0.01, 1 - rx2 * rx2 - ny * ny));
  return deformSkullVertex(rx2, ny, z2, headShape, chinStyle).z;
};

/** Unit vector pointing straight out of the head at a surface point. */
export const headNormal = (x: number, y: number, z: number) => {
  const r = getHeadRadii(activeSkull.headShape);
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

/** Generate a soft radial glow CanvasTexture (used for studio floor glow & particles). */
export function createGlowTexture(innerHex = 'rgba(255,255,255,0.9)', outerHex = 'rgba(255,255,255,0)') {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, outerHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/* ─────────────────────────────── HAIR STYLES ───────────────────────────── */

export function buildHair(group: THREE.Group, style: string, color: string, accentColor = '#06b6d4', cfg?: AvatarConfig) {
  clearGroup(group);
  if (style === 'bald') return;
  if (cfg) {
    activeSkull.headShape = cfg.headShape || 'round';
    activeSkull.chinStyle = cfg.chinStyle || 'soft';
  }
  sculptHair(group, style, color, accentColor, (polar, az, lift) => skullPoint(polar, az, lift).pos,
    cfg?.hairHighlight, cfg?.accessory);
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

export function buildAccessory(group: THREE.Group, accessory: string, toneColor: string, outfitColor = DEFAULT_OUTFIT_COLOR) {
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
        const p = skullPoint(polar, az, 0.235);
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
        pivot.position.set(side * (getHeadRadii().rx + 0.044), -0.102, 0.074);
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
        opacity: isSun ? 0.92 : 0.38,
      });
      const rimGeo = new THREE.TorusGeometry(0.23, 0.032, 12, 32);
      const lensGeo = new THREE.CircleGeometry(0.22, 28);

      [-0.34, 0.34].forEach((x) => {
        const lens = new THREE.Group();
        lens.add(new THREE.Mesh(rimGeo, frameMat), new THREE.Mesh(lensGeo, lensMat));
        placeOnFace(lens, x, EYE_Y, 0.12);
        group.add(lens);
      });

      const bz = headSurfaceZ(0, EYE_Y) + 0.135;
      group.add(
        tube(new THREE.Vector3(-0.16, EYE_Y + 0.04, bz), new THREE.Vector3(0.16, EYE_Y + 0.04, bz), 0.025, frameMat)
      );

      [-1, 1].forEach((s) => {
        const a = new THREE.Vector3(0.6 * s, EYE_Y, 0.92);
        const b = new THREE.Vector3(0.9 * s, 0.06, 0.48);
        const c = new THREE.Vector3(1.02 * s, 0.08, 0.0);
        group.add(tube(a, b, 0.022, frameMat), tube(b, c, 0.022, frameMat));
      });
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
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.62, 0.32, 28, 1, true), goldMat);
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
        spike.position.set(Math.cos(angle) * 0.62, 1.4, Math.sin(angle) * 0.62);
        spike.rotation.z = -Math.cos(angle) * 0.15;
        spike.rotation.x = Math.sin(angle) * 0.15;
        group.add(spike);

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
        placeOnFace(goggle, x, 0.45, 0.11);
        group.add(goggle);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.06), brassMat);
      placeOnFace(bridge, 0, 0.45, 0.14);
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

/**
 * Build sculpted 3D nose based on noseStyle, tinted smoothly from the character's skin color.
 */
function buildNose(group: THREE.Group, noseStyle: NoseStyle, noseMat: THREE.MeshStandardMaterial, skinMat: THREE.Material) {
  if (noseStyle === 'none') return;

  const ny = -0.105;
  switch (noseStyle) {
    case 'cute': {
      // Tiny upturned anime/vinyl nose tip
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), noseMat);
      tip.scale.set(1.25, 0.72, 0.78);
      placeOnFace(tip, 0, ny + 0.015, 0.024);
      tip.rotateX(-0.22);
      group.add(tip);
      break;
    }

    case 'pointed': {
      // Crisp sculpted triangular bridge + refined tip
      const noseGroup = new THREE.Group();
      const bridge = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 14), skinMat);
      bridge.scale.set(0.86, 1.0, 0.82);
      bridge.rotation.x = Math.PI * 0.24;
      bridge.position.set(0, 0.02, 0.01);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), noseMat);
      tip.position.set(0, -0.028, 0.055);
      noseGroup.add(bridge, tip);
      placeOnFace(noseGroup, 0, ny + 0.03, 0.022);
      group.add(noseGroup);
      break;
    }

    case 'sculpted': {
      // Defined vertical bridge + soft tip + subtle nostril wings
      const noseGroup = new THREE.Group();
      const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.13, 8, 14), skinMat);
      bridge.rotation.x = -0.32;
      bridge.position.set(0, 0.045, 0.018);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 14), noseMat);
      tip.scale.set(1.05, 0.84, 0.92);
      tip.position.set(0, -0.03, 0.048);
      noseGroup.add(bridge, tip);

      [-0.06, 0.06].forEach((ox) => {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), noseMat);
        wing.scale.set(0.95, 0.72, 0.75);
        wing.position.set(ox, -0.048, 0.02);
        noseGroup.add(wing);
      });
      placeOnFace(noseGroup, 0, ny + 0.035, 0.012);
      group.add(noseGroup);
      break;
    }

    case 'broad': {
      // Friendly rounded broad button nose with soft nostrils
      const noseGroup = new THREE.Group();
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 14), noseMat);
      center.scale.set(1.22, 0.82, 0.82);
      center.position.set(0, -0.01, 0.02);
      noseGroup.add(center);
      [-0.078, 0.078].forEach((ox) => {
        const side = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), noseMat);
        side.scale.set(0.95, 0.75, 0.72);
        side.position.set(ox, -0.025, 0.004);
        noseGroup.add(side);
      });
      placeOnFace(noseGroup, 0, ny + 0.01, 0.018);
      group.add(noseGroup);
      break;
    }

    default: {
      // 'button' — polished subtle 3D vinyl button nose (replaces old dark smudge)
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.064, 18, 14), noseMat);
      tip.scale.set(1.12, 0.84, 0.85);
      placeOnFace(tip, 0, ny + 0.01, 0.025);
      group.add(tip);
      break;
    }
  }
}

/**
 * Build curved, tapered 3D eyebrows that hug the forehead surface cleanly!
 * Fixes the old bug where placeOnFace() overwrote rotation.z and turned eyebrows vertical.
 */
function buildEyebrowPair(
  group: THREE.Group,
  eyebrowStyle: EyebrowStyle,
  browMat: THREE.MeshStandardMaterial,
  leftCfg: { y: number; tilt: number; arch: number },
  rightCfg: { y: number; tilt: number; arch: number }
) {
  if (eyebrowStyle === 'none') return;

  const thickness =
    eyebrowStyle === 'bold' ? 0.042 :
    eyebrowStyle === 'sharp' ? 0.026 :
    eyebrowStyle === 'soft' ? 0.028 :
    0.031; // 'arched'

  const halfLen =
    eyebrowStyle === 'bold' ? 0.175 :
    eyebrowStyle === 'sharp' ? 0.18 :
    eyebrowStyle === 'soft' ? 0.155 :
    0.168;

  const extraArch =
    eyebrowStyle === 'arched' ? 0.035 :
    eyebrowStyle === 'sharp' ? 0.042 :
    eyebrowStyle === 'soft' ? 0.005 :
    0.018;

  const makeSingleBrow = (side: -1 | 1, cfg: { y: number; tilt: number; arch: number }) => {
    const cx = side * 0.34;
    const totalArch = cfg.arch + extraArch;

    // 3 points in LOCAL face-tangent space (horizontal along X, curved upward along Y!)
    // Inner point sits closer to nose; outer point tapers toward temple.
    const innerX = -side * halfLen;
    const midX = side * 0.02;
    const outerX = side * halfLen;

    const p0 = new THREE.Vector3(innerX, -cfg.tilt * 0.06, -0.008);
    const p1 = new THREE.Vector3(midX, totalArch, 0.014);
    const p2 = new THREE.Vector3(outerX, cfg.tilt * 0.06 - (eyebrowStyle === 'arched' || eyebrowStyle === 'sharp' ? 0.022 : 0), -0.018);

    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    const browGeo = new THREE.TubeGeometry(curve, 14, thickness, 10, false);
    const brow = new THREE.Mesh(browGeo, browMat);

    // Rounded end caps so eyebrows never look abruptly clipped
    const capGeo = new THREE.SphereGeometry(thickness * 0.96, 10, 8);
    const cap0 = new THREE.Mesh(capGeo, browMat);
    cap0.position.copy(p0);
    const cap1 = new THREE.Mesh(capGeo, browMat);
    cap1.position.copy(p2);
    brow.add(cap0, cap1);

    // Add sharp outer flick on 'sharp' style
    if (eyebrowStyle === 'sharp') {
      const flick = new THREE.Mesh(new THREE.ConeGeometry(thickness * 0.92, 0.09, 8), browMat);
      flick.position.copy(p2).add(new THREE.Vector3(side * 0.022, -0.012, -0.008));
      flick.rotation.z = side === 1 ? -Math.PI / 2 - 0.32 : Math.PI / 2 + 0.32;
      brow.add(flick);
    }

    // Place horizontally hugging the forehead normal (NO overwritten rotation!)
    placeOnFace(brow, cx, cfg.y, 0.024);
    brow.name = 'brow';
    brow.userData.restY = brow.position.y;
    group.add(brow);
  };

  makeSingleBrow(-1, leftCfg);
  makeSingleBrow(1, rightCfg);
}

export function buildExpression(
  group: THREE.Group,
  expression: string,
  hairColor: string,
  noseStyle: NoseStyle = 'button',
  eyebrowStyle: EyebrowStyle = 'arched',
  noseMat?: THREE.MeshStandardMaterial,
  skinMat?: THREE.Material
) {
  clearGroup(group);

  const browMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.45, metalness: 0.06 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x3b231c, roughness: 0.35 });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.22 });

  // Soft healthy cheek blush
  [-0.56, 0.56].forEach((x) => {
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), blushMat);
    blush.scale.set(1.28, 0.62, 1);
    placeOnFace(blush, x, -0.14, 0.006);
    group.add(blush);
  });

  // 3D Sculpted Nose
  const effectiveNoseMat =
    noseMat || new THREE.MeshStandardMaterial({ color: getShadedSkinColor('#f0c4a0', 0.14), roughness: 0.48 });
  const effectiveSkinMat = skinMat || effectiveNoseMat;
  buildNose(group, noseStyle, effectiveNoseMat, effectiveSkinMat);

  switch (expression) {
    case 'determined': {
      buildEyebrowPair(group, eyebrowStyle, browMat, { y: 0.295, tilt: 0.85, arch: 0.015 }, { y: 0.295, tilt: 0.85, arch: 0.015 });
      const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.21, 8, 12), mouthMat);
      placeOnFace(mouth, 0, -0.29, 0.018, Math.PI / 2 + 0.06);
      group.add(mouth);
      break;
    }

    case 'focused': {
      buildEyebrowPair(group, eyebrowStyle, browMat, { y: 0.285, tilt: 1.05, arch: 0.0 }, { y: 0.285, tilt: 1.05, arch: 0.0 });
      const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.2, 8, 12), mouthMat);
      placeOnFace(mouth, 0, -0.295, 0.018, Math.PI / 2);
      group.add(mouth);
      break;
    }

    case 'chill': {
      buildEyebrowPair(group, eyebrowStyle, browMat, { y: 0.295, tilt: -0.15, arch: 0.012 }, { y: 0.295, tilt: -0.15, arch: 0.012 });
      const mouthGeo = new THREE.TorusGeometry(0.11, 0.022, 10, 24, Math.PI * 0.7);
      mouthGeo.rotateZ(Math.PI * 1.15);
      const mouth = new THREE.Mesh(mouthGeo, mouthMat);
      placeOnFace(mouth, 0, -0.275, 0.016);
      group.add(mouth);
      break;
    }

    case 'confident': {
      buildEyebrowPair(group, eyebrowStyle, browMat, { y: 0.29, tilt: 0.2, arch: 0.01 }, { y: 0.335, tilt: -0.65, arch: 0.05 });
      const mouthGeo = new THREE.TorusGeometry(0.145, 0.024, 10, 24, Math.PI * 0.78);
      mouthGeo.rotateZ(Math.PI * 1.24);
      const mouth = new THREE.Mesh(mouthGeo, mouthMat);
      placeOnFace(mouth, 0.04, -0.265, 0.016);
      group.add(mouth);
      break;
    }

    case 'excited': {
      buildEyebrowPair(group, eyebrowStyle, browMat, { y: 0.345, tilt: -0.45, arch: 0.055 }, { y: 0.345, tilt: -0.45, arch: 0.055 });
      // Wide cheerful open grin with crisp teeth rim
      const grin = new THREE.Mesh(new THREE.CircleGeometry(0.165, 24, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: 0xe11d48 }));
      placeOnFace(grin, 0, -0.25, 0.018);
      group.add(grin);
      const toothRim = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.25, 6, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      placeOnFace(toothRim, 0, -0.252, 0.024, Math.PI / 2);
      group.add(toothRim);
      break;
    }

    default: {
      // 'happy'
      buildEyebrowPair(group, eyebrowStyle, browMat, { y: 0.315, tilt: -0.25, arch: 0.032 }, { y: 0.315, tilt: -0.25, arch: 0.032 });
      const mouthGeo = new THREE.TorusGeometry(0.145, 0.025, 12, 26, Math.PI * 0.88);
      mouthGeo.rotateZ(Math.PI * 1.06);
      const mouth = new THREE.Mesh(mouthGeo, mouthMat);
      placeOnFace(mouth, 0, -0.265, 0.016);
      group.add(mouth);
      break;
    }
  }
}

/* ─────────────────────────────── TOP / TORSO ───────────────────────────── */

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
  skinMat: THREE.MeshStandardMaterial
): ArmRig {
  clearGroup(group);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.35 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.86 });

  const isShortSleeve = clothingStyle === 'tshirt' || clothingStyle === 'jersey';
  const isSleeveless = clothingStyle === 'vest';
  const loose = ['hoodie', 'bomber', 'sweater', 'windbreaker', 'jacket'].includes(clothingStyle);

  const cloth = outfitMat.clone();
  cloth.vertexColors = true;
  garment(group, cloth);

  // Waist hem ribbing
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.058, 12, 64), clothingStyle === 'armor' ? darkMat : outfitMat);
  hem.scale.set(1.06, 0.78, 1.0);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.04;
  group.add(hem);
  const piping = new THREE.Mesh(new THREE.TorusGeometry(0.559, 0.014, 8, 64), toneMat);
  piping.scale.copy(hem.scale);
  piping.rotation.x = Math.PI / 2;
  piping.position.y = 0.031;
  group.add(piping);

  // Two-segment articulated arm (shoulder pivot -> upper arm -> elbow pivot -> forearm -> hand + thumb)
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * SHOULDER_X, SHOULDER_Y, 0);

    // Shoulder cap
    const shoulderMat = isSleeveless ? skinMat : outfitMat;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(loose ? 0.19 : 0.17, 24, 16), shoulderMat);
    shoulder.add(cap);

    // Upper arm segment
    const upperMat = isSleeveless ? skinMat : outfitMat;
    const upperGeo = new THREE.CapsuleGeometry(loose ? 0.174 : 0.143, 0.19, 10, 22);
    const upper = new THREE.Mesh(upperGeo, upperMat);
    upper.position.set(0, -UPPER_ARM_LEN * 0.5, 0);
    shoulder.add(upper);

    // Short sleeve cuff ring on tee/jersey
    if (isShortSleeve) {
      const sleeveEnd = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.025, 10, 20), toneMat);
      sleeveEnd.rotation.x = Math.PI / 2;
      sleeveEnd.position.set(0, -0.24, 0);
      shoulder.add(sleeveEnd);
    }

    // Bomber quilted bicep band
    if (clothingStyle === 'bomber') {
      const quilt = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.024, 8, 20), darkMat);
      quilt.rotation.x = Math.PI / 2;
      quilt.position.set(0, -0.17, 0);
      shoulder.add(quilt);
    }

    // Elbow pivot (forearm hangs straight down from elbow)
    const forearm = new THREE.Group();
    forearm.position.set(0, -UPPER_ARM_LEN, 0);
    shoulder.add(forearm);

    const lowerMat = isShortSleeve || isSleeveless ? skinMat : outfitMat;

    // Smooth elbow joint sphere
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(loose ? 0.152 : 0.118, 20, 16), lowerMat);
    forearm.add(elbow);

    // Wide draped sleeve bell for kimono/robe
    if (clothingStyle === 'kimono' || clothingStyle === 'robe') {
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.20, 0.28, 18), outfitMat);
      bell.position.set(0, -0.14, 0);
      forearm.add(bell);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.022, 8, 22), toneMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.set(0, -0.27, 0);
      forearm.add(trim);
    } else {
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(loose ? 0.149 : 0.116, 0.15, 10, 20), lowerMat);
      lower.position.set(0, -FOREARM_LEN * 0.45, 0);
      forearm.add(lower);
    }

    // Wrist cuff / sporty wristband / armor gauntlet ring
    const cuffMat =
      clothingStyle === 'tux' ? lightMat :
      clothingStyle === 'armor' ? metalMat :
      toneMat;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(loose ? 0.126 : 0.106, 0.024, 10, 24), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.255, 0);
    forearm.add(cuff);
    if (loose) {
      const knit = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.126, 0.083, 32), outfitMat);
      knit.position.y = -0.248;
      forearm.add(knit);
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.171, 0.01, 8, 28), outfitMat);
      seam.rotation.x = Math.PI / 2;
      seam.position.y = -0.132;
      shoulder.add(seam);
    }

    // Sculpted hand + thumb
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -FOREARM_LEN - 0.03, 0.01);
    handGroup.name = 'wrist';
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), clothingStyle === 'armor' ? darkMat : skinMat);
    palm.scale.set(0.95, 1.05, 0.85);
    handGroup.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.055, 6, 10), clothingStyle === 'armor' ? metalMat : skinMat);
    thumb.position.set(-side * 0.095, 0.02, 0.055);
    thumb.rotation.z = side * 0.45;
    thumb.rotation.x = 0.25;
    handGroup.add(thumb);

    forearm.add(handGroup);

    group.add(shoulder);
    return { shoulder, forearm };
  };

  const left = makeArm(-1);
  const right = makeArm(1);

  /* ── Style-Specific Top Sculpt Details ── */
  switch (clothingStyle) {
    case 'armor': {
      // Sculpted beveled chestplate + glowing arc reactor core
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.24), metalMat);
      chest.position.set(0, 0.62, 0.36);
      group.add(chest);

      const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 12, 24), darkMat);
      coreBezel.position.set(0, 0.64, 0.49);
      group.add(coreBezel);

      const coreGlow = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), ringMat);
      coreGlow.position.set(0, 0.64, 0.495);
      group.add(coreGlow);

      // Segmented abdominal armor plates
      [0.32, 0.20].forEach((py, i) => {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(0.56 - i * 0.06, 0.09, 0.14), darkMat);
        ab.position.set(0, py, 0.37);
        group.add(ab);
      });

      // Shoulder pauldrons attached directly to shoulder pivots so they animate with arms!
      [left.shoulder, right.shoulder].forEach((pivot, idx) => {
        const side = idx === 0 ? -1 : 1;
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), metalMat);
        pauldron.position.set(side * 0.04, 0.08, 0);
        pauldron.rotation.z = -side * 0.45;
        pivot.add(pauldron);

        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 10, 24), ringMat);
        trim.position.set(side * 0.06, -0.02, 0);
        trim.rotation.x = Math.PI / 2;
        trim.rotation.y = side * 0.45;
        pivot.add(trim);
      });

      // Armored high collar
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.072, 14, 28), darkMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.94;
      group.add(collar);
      break;
    }

    case 'jacket':
    case 'sailor':
    case 'denim':
    case 'windbreaker':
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
  shoeStyle = 'auto'
): LegRig {
  clearGroup(pantsGroup);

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

  const isBareLower = pantsStyle === 'shorts' || pantsStyle === 'pleated';
  const isBaggy = pantsStyle === 'baggy';
  const isCargo = pantsStyle === 'cargo';
  const isGreaves = pantsStyle === 'greaves';
  const isLeggings = pantsStyle === 'leggings';
  const isSlacks = pantsStyle === 'slacks';
  const isJeans = pantsStyle === 'jeans';

  const thighR =
    isBaggy ? 0.225 :
    isCargo ? 0.19 :
    isLeggings ? 0.15 :
    isGreaves ? 0.185 :
    0.19;
  const shinR =
    isBaggy ? 0.21 :
    isCargo ? 0.175 :
    isBareLower ? 0.118 :
    isLeggings ? 0.122 :
    isGreaves ? 0.155 :
    0.16;

  // Sculpted pelvis / hip seat
  const pelvis = new THREE.Mesh(
    new THREE.LatheGeometry([[0, -0.152], [0.325, -0.14], [0.451, -0.102], [0.505, -0.038], [0.508, 0.07], [0.49, 0.12], [0, 0.12]].map(([x,y]) => new THREE.Vector2(x,y)), 48),
    pantsMat
  );
  pelvis.scale.set(1.06, 1.0, 0.78);
  pelvis.position.y = 0.08;
  pantsGroup.add(pelvis);

  // Waistband / belt detail
  if (isJeans || isSlacks || isCargo || isBaggy) {
    const beltMat = isSlacks ? leatherMat : darkMat;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.495, 0.044, 10, 36), beltMat);
    belt.scale.set(1.06, 0.78, 1.0);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.18;
    pantsGroup.add(belt);

    const buckleMat = isSlacks ? goldMat : isCargo ? ringMat : metalMat;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.055), buckleMat);
    buckle.position.set(0, 0.18, 0.40);
    pantsGroup.add(buckle);

    // Street hanging belt strap for baggy pants
    if (isBaggy) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.03), toneMat);
      strap.position.set(0.24, 0.01, 0.39);
      strap.rotation.z = -0.14;
      pantsGroup.add(strap);
    }
  } else if (isGreaves) {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.048, 10, 36), metalMat);
    belt.scale.set(1.06, 0.79, 1.0);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.17;
    pantsGroup.add(belt);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), ringMat);
    core.scale.set(1.0, 0.9, 0.45);
    core.position.set(0, 0.17, 0.415);
    pantsGroup.add(core);
  }

  // Pleated Skirt draped smoothly around hips
  if (pantsStyle === 'pleated') {
    const skirtMat = new THREE.MeshStandardMaterial({
      color: pantsMat.color,
      roughness: 0.48,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.68, 0.46, 16, 1, true), skirtMat);
    skirt.userData.syncColor = 'pants';
    skirt.scale.set(1.06, 1.0, 0.84);
    skirt.position.y = -0.05;
    skirt.name = 'pleatedSkirt';
    pantsGroup.add(skirt);

    // Crisp pleat ridges & glowing bottom trim
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.08), pantsMat);
      fin.position.set(Math.sin(a) * 0.62, -0.06, Math.cos(a) * 0.49);
      fin.rotation.y = a;
      fin.rotation.x = -0.26;
      pantsGroup.add(fin);
    }

    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.675, 0.025, 8, 36), toneMat);
    hemTrim.scale.set(1.06, 0.84, 1.0);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = -0.27;
    pantsGroup.add(hemTrim);
  }

  // Shoe builder matching bottom style
  const makeShoe = (): THREE.Group => {
    const foot = new THREE.Group();
    foot.position.set(0, -SHIN_LEN, 0);

    const upperMat =
      isSlacks ? leatherMat :
      isGreaves ? metalMat :
      isCargo ? darkMat :
      pantsStyle === 'pleated' ? darkMat :
      lightMat;
    const soleMat = isGreaves ? ringMat : isSlacks ? leatherMat : darkMat;
    const accentTrim = isSlacks ? goldMat : toneMat;

    // Ankle collar / sock
    if (isBareLower) {
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.122, pantsStyle === 'pleated' ? 0.24 : 0.16, 18),
        lightMat
      );
      sock.position.y = pantsStyle === 'pleated' ? 0.08 : 0.04;
      foot.add(sock);

      const sockStripe = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.016, 8, 18), toneMat);
      sockStripe.rotation.x = Math.PI / 2;
      sockStripe.position.y = pantsStyle === 'pleated' ? 0.17 : 0.10;
      foot.add(sockStripe);
    }

    footwear(foot, shoeStyle, upperMat, soleMat, accentTrim, lightMat, darkMat, SHOE_SOLE_DROP);
    return foot;
  };

  // Two-segment articulated leg builder (hip pivot -> thigh -> knee pivot -> shin -> ankle pivot -> foot)
  const stripe = (parent: THREE.Group, radius: number, length: number, side: number) => {
    const points = Array.from({ length: 9 }, (_, i) => {
      const y = (i - 4) * length * 0.1;
      const end = Math.max(0, Math.abs(y) - length * 0.23);
      const r = Math.sqrt(radius ** 2 - end ** 2);
      return new THREE.Vector3(side * r * 0.87, y - length * 0.48, r * 0.46);
    });
    cord(parent, points, 0.018, isLeggings ? ringMat : toneMat);
  };
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; shin: THREE.Group; foot: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * HIP_X, 0, 0);
    hip.userData.isLegPivot = true;

    const thighMat = pantsStyle === 'pleated' ? skinMat : pantsMat;
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(thighR, THIGH_LEN * 0.48, 8, 16),
      thighMat
    );
    thigh.position.set(0, -THIGH_LEN * 0.48, 0);
    hip.add(thigh);

    // Shorts hem cuff
    if (pantsStyle === 'shorts') {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(thighR * 1.02, 0.025, 8, 22), toneMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -THIGH_LEN * 0.65, 0);
      hip.add(cuff);
    }

    // Cargo side thigh pocket
    if (isCargo) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.20, 0.20), darkMat);
      pocket.position.set(side * (thighR + 0.02), -THIGH_LEN * 0.5, 0);
      hip.add(pocket);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.21), toneMat);
      flap.position.set(side * (thighR + 0.025), -THIGH_LEN * 0.3, 0);
      hip.add(flap);
    }

    // Side athletic stripe on joggers / leggings
    if (pantsStyle === 'joggers' || isLeggings) {
      stripe(hip, thighR, THIGH_LEN, side);
    }

    // Armored thigh plate on greaves
    if (isGreaves) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.08), metalMat);
      plate.position.set(0, -THIGH_LEN * 0.46, thighR - 0.01);
      hip.add(plate);
    }

    // Knee pivot
    const shin = new THREE.Group();
    shin.position.set(0, -THIGH_LEN, 0);
    hip.add(shin);

    const kneeMat = isBareLower ? skinMat : pantsMat;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(shinR * 1.03, 14, 12), kneeMat);
    shin.add(knee);

    // Armored glowing knee guard on greaves
    if (isGreaves) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.10), darkMat);
      guard.position.set(0, 0.01, shinR * 0.82);
      shin.add(guard);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.03), ringMat);
      glow.position.set(0, 0.01, shinR * 0.82 + 0.055);
      shin.add(glow);
    }

    // Lower leg / calf
    const lowerGeo =
      isBaggy ? new THREE.CylinderGeometry(thighR * 0.94, shinR * 1.02, SHIN_LEN * 0.84, 18) :
      isSlacks ? new THREE.CylinderGeometry(shinR * 1.08, shinR * 0.95, SHIN_LEN * 0.86, 18) :
      new THREE.CapsuleGeometry(shinR, SHIN_LEN * 0.46, 8, 16);
    const lower = new THREE.Mesh(lowerGeo, kneeMat);
    lower.position.set(0, -SHIN_LEN * 0.48, 0);
    shin.add(lower);

    // Side stripe continuation on joggers / leggings
    if (pantsStyle === 'joggers' || isLeggings) {
      stripe(shin, shinR, SHIN_LEN, side);
    }

    // Ankle cuff details
    if (pantsStyle === 'joggers') {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(shinR * 0.92, 0.032, 10, 18), darkMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -SHIN_LEN + 0.04, 0);
      shin.add(cuff);
    } else if (isJeans) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(shinR * 1.04, 0.036, 10, 20), lightMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -SHIN_LEN + 0.04, 0);
      shin.add(cuff);
    } else if (isCargo) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(shinR * 1.02, 0.026, 8, 18), toneMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, -SHIN_LEN + 0.08, 0);
      shin.add(strap);
    } else if (isGreaves) {
      const shinPlate = new THREE.Mesh(new THREE.CylinderGeometry(shinR * 1.12, shinR * 1.2, 0.26, 16), metalMat);
      shinPlate.position.set(0, -SHIN_LEN * 0.56, 0.02);
      shin.add(shinPlate);
    }

    // Foot / Shoe
    const foot = makeShoe();
    shin.add(foot);

    hipGroup.add(hip);
    return { hip, shin, foot };
  };

  const left = makeLeg(-1);
  const right = makeLeg(1);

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
          const blade = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.h, 0.045), glowMat);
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

    case 'jetpack': {
      // Twin metallic thrusters + glowing exhaust flames
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.3), darkMetal);
      chassis.position.set(0, -0.68, -0.78);
      group.add(chassis);

      [-0.28, 0.28].forEach((x) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.84, 18), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.25, metalness: 0.8 }));
        tank.position.set(x, -0.68, -0.84);
        group.add(tank);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), solidAccent);
        cap.position.set(x, -0.26, -0.84);
        group.add(cap);

        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.18, 16), darkMetal);
        nozzle.position.set(x, -1.16, -0.84);
        group.add(nozzle);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.48, 12), glowMat);
        flame.rotation.x = Math.PI;
        flame.position.set(x, -1.46, -0.84);
        flame.name = 'jetFlame';
        group.add(flame);
      });
      break;
    }

    case 'backpack': {
      // Rugged explorer pack with rolled top bedroll & glowing compass clip
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.42), darkMetal);
      body.position.set(0, -0.74, -0.82);
      group.add(body);

      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.44), solidAccent);
      flap.position.set(0, -0.38, -0.82);
      group.add(flap);

      const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.88, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 }));
      bedroll.rotation.z = Math.PI / 2;
      bedroll.position.set(0, -0.18, -0.86);
      group.add(bedroll);

      const clip = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), glowMat);
      clip.position.set(0, -0.76, -1.04);
      clip.rotation.y = Math.PI;
      group.add(clip);
      break;
    }

    case 'blades': {
      // Crossed twin cyber energy blades on the back
      [-1, 1].forEach((side) => {
        const sword = new THREE.Group();
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.95, 0.04), glowMat);
        blade.position.y = 0.25;
        sword.add(blade);

        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.48, 12), darkMetal);
        hilt.position.y = 1.44;
        sword.add(hilt);

        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.09), darkMetal);
        guard.position.y = 1.22;
        sword.add(guard);

        sword.position.set(0, -0.78, -0.82);
        sword.rotation.z = side * 0.62;
        group.add(sword);
      });
      break;
    }

    case 'shield': {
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

    case 'katana': {
      // Sleek single diagonal neon katana in a glossy lacquered scabbard
      const katana = new THREE.Group();
      katana.position.set(0.08, -0.68, -0.82);
      katana.rotation.z = 0.68;

      const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.05, 0.07), darkMetal);
      scabbard.position.y = -0.05;
      katana.add(scabbard);

      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.98, 0.08), glowMat);
      edge.position.set(-0.045, -0.05, 0);
      katana.add(edge);

      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.055, 16), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.9 }));
      guard.position.y = 1.0;
      katana.add(guard);

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 12), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 }));
      hilt.position.y = 1.3;
      katana.add(hilt);

      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), glowMat);
      pommel.position.y = 1.62;
      katana.add(pommel);

      group.add(katana);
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

    case 'guitar': {
      // Stylized electric synth guitar strapped across back
      const gtr = new THREE.Group();
      gtr.position.set(-0.08, -0.78, -0.82);
      gtr.rotation.z = -0.6;

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.12, 6), solidAccent);
      body.rotation.x = Math.PI / 2;
      body.scale.set(1.05, 1.32, 1);
      body.position.y = -0.18;
      gtr.add(body);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 10, 24), glowMat);
      trim.position.set(0, -0.18, -0.075);
      gtr.add(trim);

      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 0.07), darkMetal);
      neck.position.y = 0.88;
      gtr.add(neck);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.08), solidAccent);
      head.position.set(0.03, 1.66, 0);
      head.rotation.z = -0.22;
      gtr.add(head);

      group.add(gtr);
      break;
    }

    case 'thrusters': {
      // Sleek swept mech wing-thruster pods with pulsing plasma cones
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.26), darkMetal);
      mount.position.set(0, -0.62, -0.78);
      group.add(mount);

      [-1, 1].forEach((side) => {
        const wingArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.14), darkMetal);
        wingArm.position.set(side * 0.65, -0.35, -0.82);
        wingArm.rotation.z = side * 0.38;
        group.add(wingArm);

        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.92, 16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.22, metalness: 0.88 }));
        pod.position.set(side * 1.06, -0.45, -0.88);
        pod.rotation.z = side * 0.12;
        group.add(pod);

        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 10, 20), glowMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.set(side * 1.06, -0.28, -0.88);
        group.add(stripe);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.68, 12), glowMat);
        flame.rotation.x = Math.PI;
        flame.position.set(side * 1.12, -1.24, -0.88);
        flame.name = 'jetFlame';
        group.add(flame);
      });
      break;
    }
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
  skinMat: THREE.MeshPhysicalMaterial;
  noseMat: THREE.MeshStandardMaterial;
  toneMat: THREE.MeshStandardMaterial;
  outfitMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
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
  const headShape = cfg.headShape || 'round';
  const chinStyle = cfg.chinStyle || 'soft';
  activeSkull.headShape = headShape;
  activeSkull.chinStyle = chinStyle;

  parts.skullMesh.geometry.dispose();
  parts.skullMesh.geometry = buildSkullGeometry(headShape, chinStyle);
  parts.skullMesh.scale.set(1, 1, 1);

  const radii = getHeadRadii(headShape);
  parts.leftEar.position.set(-(radii.rx + 0.015), -0.01, -0.02);
  parts.rightEar.position.set(radii.rx + 0.015, -0.01, -0.02);

  // Re-seat eyes snugly onto the sculpted head surface
  const xs = [-0.34, 0.34];
  parts.eyes.children.forEach((eye, i) => {
    placeOnFace(eye, xs[i] ?? 0, EYE_Y, 0.008);
  });

  // Update nose tone + rebuild expression so brows, nose, blush & mouth hug the new shape
  parts.noseMat.color.copy(getShadedSkinColor(cfg.skin, 0.14));
  buildExpression(
    parts.expression,
    cfg.expression || 'happy',
    cfg.hairColor,
    cfg.noseStyle || 'button',
    cfg.eyebrowStyle || 'arched',
    parts.noseMat,
    parts.skinMat
  );

  // Re-seat hair & accessories so glasses/visor/mask/headband match the sculpted head
  buildHair(parts.hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);
  buildAccessory(parts.accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR);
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
    waving = false,
    waveTime = 0,
    blinkOpen = true,
    blinkAmount,
    travelSpeed = 0,
    lookX = 0,
    lookY = 0,
  } = opts;

  const dt = Math.min(Math.max(delta, 0.001), 0.1);
  for (const feature of parts.expression.children) {
    if (feature.name !== 'brow') continue;
    const lift = celebrating ? 0.052 : waving ? 0.04 : dancing ? 0.022 : 0;
    const y = feature.userData.restY + lift + 0.008 * Math.sin(2.1 * t + feature.position.x);
    feature.position.y = damp(feature.position.y, y, 14, dt);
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
  const openBase = isChill ? 0.72 : isExcited ? 1.05 : isFocused ? 0.9 : 1.0;
  const blinkAmt = blinkAmount !== undefined ? THREE.MathUtils.clamp(blinkAmount, 0, 1) : blinkOpen ? 0 : 1;
  // Crisp smile-squint when waving!
  const waveSquint = waving ? Math.sin(Math.min(waveTime / 1.9, 1) * Math.PI) * 0.18 : 0;
  const targetEyeScaleY = THREE.MathUtils.lerp(Math.max(0.55, openBase - waveSquint), 0.08, blinkAmt);

  // Subtle idle saccade drift so eyes feel genuinely alive
  const saccadeX = Math.sin(t * 0.73) * Math.sin(t * 1.91) * 0.012;
  const saccadeY = Math.cos(t * 0.59) * 0.008;
  const gazeX = THREE.MathUtils.clamp(lookX * 0.046 + saccadeX * (1 - moveBoost), -0.052, 0.052);
  const gazeY = THREE.MathUtils.clamp(lookY * 0.032 + saccadeY * (1 - moveBoost), -0.038, 0.038);

  parts.eyes.children.forEach((eye) => {
    eye.scale.y = damp(eye.scale.y, targetEyeScaleY, 28, dt);
    const gaze = eye.getObjectByName('eyeGaze');
    if (gaze) {
      gaze.position.x = damp(gaze.position.x, gazeX - Math.sign(eye.position.x) * 0.017, 18, dt);
      gaze.position.y = damp(gaze.position.y, gazeY, 18, dt);
    }
  });

  /* ── 2. Full-Body Kinematics: Target poses per state ── */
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

  // ── Sharp Two-Stage Wave Emote (overrides right arm cleanly over idle!) ──
  if (waving && !celebrating) {
    const dur = 1.9;
    const p = THREE.MathUtils.clamp(waveTime / dur, 0, 1);
    const raise = p < 0.18 ? smoothstep01(p / 0.18) : p > 0.82 ? smoothstep01((1 - p) / 0.18) : 1;
    const osc = Math.sin(waveTime * 13.5);

    // Friendly lean + slight head tilt toward waving hand
    bodyRotZ = THREE.MathUtils.lerp(bodyRotZ, -0.075, raise);
    headRoll = THREE.MathUtils.lerp(headRoll, -0.14, raise);
    headPitch -= 0.05 * raise;

    // Crisp shoulder lift + outward elbow bend + lively forearm wave!
    rArmZ = THREE.MathUtils.lerp(rArmZ, 1.92 + osc * 0.08, raise);
    rArmX = THREE.MathUtils.lerp(rArmX, -0.28, raise);
    rForeZ = THREE.MathUtils.lerp(rForeZ, -0.25 + osc * 0.56, raise);
    rForeX = THREE.MathUtils.lerp(rForeX, -0.35, raise);
    // Slight sympathetic lift on left arm for natural balance
    lArmZ = THREE.MathUtils.lerp(lArmZ, -0.22, raise);
  }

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

  parts.leftFoot.rotation.x = damp(parts.leftFoot.rotation.x, lFootX, 16, dt);
  parts.leftFoot.rotation.y = damp(parts.leftFoot.rotation.y, lFootY, 10, dt);
  parts.rightFoot.rotation.x = damp(parts.rightFoot.rotation.x, rFootX, 16, dt);
  parts.rightFoot.rotation.y = damp(parts.rightFoot.rotation.y, rFootY, 10, dt);

  /* ── 3. Secondary Motion & Dynamic Gear FX ── */
  if (celebrating) {
    parts.hipGroup.position.y = damp(parts.hipGroup.position.y, hipY, blend, dt);
  } else {
    const floor = Math.min(
      lowestSole(parts.hipGroup, parts.leftLeg, parts.leftShin, parts.leftFoot),
      lowestSole(parts.hipGroup, parts.rightLeg, parts.rightShin, parts.rightFoot)
    );
    // Keep the supporting foot planted, with a short flight phase at running speeds.
    const flight = isMoving && !dancing ? Math.max(0, moveBoost - 0.55) *
      Math.max(0, Math.cos(parts.stridePhase * 2)) * 0.14 : 0;
    parts.hipGroup.position.y = PEDESTAL_TOP_Y - floor + flight;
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
    buddy.position.x = 1.41 + Math.cos(t * 1.65) * 0.115;
    buddy.rotation.z = 0.23 * Math.sin(t * 2.2) + (celebrateProgress || 0) * Math.PI * 2;
    buddy.rotation.y = -0.3 + 0.23 * Math.cos(t * 1.8);
  }

  // Subtle pleated skirt sway with walk stride
  const skirt = parts.pantsGroup.getObjectByName('pleatedSkirt');
  if (skirt) {
    skirt.rotation.x = damp(skirt.rotation.x, isMoving ? 0.10 * moveBoost + Math.sin(t * 14) * 0.04 * moveBoost : 0, 12, dt);
  }

  // Floating halo hover & counter-rotation
  const halo = parts.accessory.getObjectByName('floatingHalo');
  const haloInner = parts.accessory.getObjectByName('floatingHaloInner');
  if (halo) {
    const hy = 1.42 + Math.sin(t * 3.0) * 0.06;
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
    hoverDrone.position.x = 1.24 + Math.cos(t * 1.4) * 0.12;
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
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: cfg.skin,
    roughness: 0.62,
    metalness: 0.02,
    clearcoat: 0.025,
    clearcoatRoughness: 0.55,
    sheen: 0.08,
    sheenColor: new THREE.Color('#ffd6c4'),
    sheenRoughness: 0.65,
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

  // Set active skull sculpting before placing any face/hair/accessory geometry
  activeSkull.headShape = cfg.headShape || 'round';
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
  const hipGroup = new THREE.Group();
  hipGroup.position.y = HIP_REST_Y;
  root.add(hipGroup);

  const pantsGroup = new THREE.Group();
  hipGroup.add(pantsGroup);
  const { leftLeg, rightLeg, leftShin, rightShin, leftFoot, rightFoot } = buildPants(
    hipGroup,
    pantsGroup,
    cfg.pantsStyle || 'joggers',
    pantsMat,
    toneMat,
    ringMat,
    skinMat,
    cfg.shoeStyle
  );

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = BODY_OFFSET_Y;
  hipGroup.add(bodyGroup);

  // Neck stays anchored inside bodyGroup so swapping tops never flickers it
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.34, 20), skinMat);
  neck.position.y = 0.96;
  bodyGroup.add(neck);

  const topGroup = new THREE.Group();
  bodyGroup.add(topGroup);
  const { leftArm, rightArm, leftForearm, rightForearm } = buildTop(
    topGroup,
    cfg.clothingStyle || 'hoodie',
    outfitMat,
    toneMat,
    ringMat,
    skinMat
  );

  /* ── Back Gear (parented to bodyGroup so it moves, twists & leans seamlessly with torso!) ── */
  const backGear = new THREE.Group();
  backGear.position.set(0, 1.26, 0.18);
  bodyGroup.add(backGear);
  buildBackGear(backGear, cfg.backGear || 'none', cfg.tone);

  /* ── Head (Sculpted Skull + Chin, parented to bodyGroup) ── */
  const headGroup = new THREE.Group();
  headGroup.position.y = HEAD_LOCAL_Y;
  bodyGroup.add(headGroup);

  const faceMat = skinMat.clone();
  faceMat.vertexColors = true;
  const skullMesh = new THREE.Mesh(
    buildSkullGeometry(activeSkull.headShape, activeSkull.chinStyle),
    faceMat
  );
  skullMesh.userData.syncColor = 'skin';
  headGroup.add(skullMesh);

  const headRadii = getHeadRadii(activeSkull.headShape);
  const earGeo = new THREE.SphereGeometry(0.175, 22, 18);
  const earInnerGeo = new THREE.SphereGeometry(0.09, 14, 12);

  const makeEar = (side: -1 | 1) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.46, 0.96, 0.78);
    ear.position.set(side * (headRadii.rx + 0.015), -0.01, -0.02);
    const inner = new THREE.Mesh(earInnerGeo, noseMat);
    inner.position.set(side * 0.06, -0.01, 0.06);
    ear.add(inner);
    return ear;
  };
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);
  headGroup.add(leftEar, rightEar);

  /* ── Sharp Multi-Layered 3D Eyes with Gaze Tracking ── */
  const eyes = new THREE.Group();
  headGroup.add(eyes);

  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({ color: 0xfefeff, roughness: 0.08, clearcoat: 0.85, clearcoatRoughness: 0.08 });
  const irisRingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: cfg.eyesColor || DEFAULT_EYE_COLOR, roughness: 0.06, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05 });
  const pupilCoreMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 });

  const whiteGeo = new THREE.SphereGeometry(0.165, 32, 28);
  const irisRingGeo = new THREE.SphereGeometry(0.123, 32, 24);
  const irisGeo = new THREE.SphereGeometry(0.111, 32, 24);
  const pupilCoreGeo = new THREE.SphereGeometry(0.068, 24, 18);
  const shineGeo = new THREE.SphereGeometry(0.032, 14, 14);
  const shineSmallGeo = new THREE.SphereGeometry(0.016, 12, 12);
  const lashGeo = new THREE.TorusGeometry(0.162, 0.019, 10, 26, Math.PI * 0.86);

  [-0.34, 0.34].forEach((x) => {
    const eye = new THREE.Group();

    const white = new THREE.Mesh(whiteGeo, eyeWhiteMat);
    white.scale.z = 0.52;
    white.position.z = -0.018;

    const gaze = new THREE.Group();
    gaze.name = 'eyeGaze';

    const irisRing = new THREE.Mesh(irisRingGeo, irisRingMat);
    irisRing.scale.z = 0.45;
    irisRing.position.z = 0.036;

    const iris = new THREE.Mesh(irisGeo, eyeMat);
    iris.scale.z = 0.48;
    iris.position.z = 0.044;

    const pupilCore = new THREE.Mesh(pupilCoreGeo, pupilCoreMat);
    pupilCore.scale.z = 0.45;
    pupilCore.position.z = 0.072;

    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(0.044, 0.048, 0.094);

    const shineSmall = new THREE.Mesh(shineSmallGeo, shineMat);
    shineSmall.position.set(-0.038, -0.038, 0.092);

    gaze.add(irisRing, iris, pupilCore, shine, shineSmall);

    // Crisp subtle upper lash line arc
    const lash = new THREE.Mesh(lashGeo, lashMat);
    lash.rotation.z = Math.PI * 0.07;
    lash.position.set(0, 0.018, 0.056);

    eye.add(white, gaze, lash);
    placeOnFace(eye, x, EYE_Y, 0.008);
    eyes.add(eye);
  });

  /* ── Expression (brows, blush, sculpted nose, mouth) ── */
  const expression = new THREE.Group();
  headGroup.add(expression);
  buildExpression(
    expression,
    cfg.expression || 'happy',
    cfg.hairColor,
    cfg.noseStyle || 'button',
    cfg.eyebrowStyle || 'arched',
    noseMat,
    skinMat
  );

  /* ── Hair & Accessory ── */
  const hair = new THREE.Group();
  headGroup.add(hair);
  buildHair(hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);

  const accessory = new THREE.Group();
  headGroup.add(accessory);
  buildAccessory(accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR);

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
