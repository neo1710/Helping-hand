import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';
import { bell, complexion, noseHeight } from './AvatarFace';
import { dial } from '../lib/avatarConfig';
export const HEAD = { rx: 0.87, ry: 1.04, rz: 0.9 };
export const EYE_Y = 0.003;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
export type SkullPoint = { pos: THREE.Vector3; normal: THREE.Vector3 };
export type HeadShape = 'round' | 'oval' | 'square' | 'heart' | 'diamond' | 'chiseled' | string;
export type ChinStyle = 'soft' | 'pointed' | 'square' | 'cleft' | 'strong' | string;
export type NoseStyle = 'button' | 'cute' | 'pointed' | 'sculpted' | 'broad' | 'none' | string;
export type EyebrowStyle = 'arched' | 'soft' | 'bold' | 'sharp' | 'none' | string;

function section(y: number, shape: HeadShape, chin: ChinStyle, cfg?: AvatarConfig) {
  const r = getHeadRadii(shape);
  const low = Math.max(0, -y);
  const high = Math.max(0, y);

  // Smooth jaw taper from mid-cheek to chin
  const jaw = THREE.MathUtils.smoothstep(low, 0.015, 0.85);
  const chinRound = THREE.MathUtils.smoothstep(low, 0.62, 1.0);
  const cheek = bell(y + 0.06, 0.28);
  const temple = bell(y - 0.34, 0.24);
  const forehead = THREE.MathUtils.smoothstep(high, 0.2, 0.85);

  let width = 1.0 - 0.028 * temple - 0.2 * jaw - 0.14 * chinRound;
  if (shape === 'round') width = 1.03 - 0.14 * jaw - 0.11 * chinRound;
  if (shape === 'oval') width = 0.98 - 0.025 * temple - 0.255 * jaw - 0.13 * chinRound;
  if (shape === 'square') width = 1.03 - 0.05 * jaw - 0.1 * chinRound;
  if (shape === 'heart') width = 1.03 + 0.04 * forehead - 0.27 * jaw - 0.16 * chinRound;
  if (shape === 'diamond') width = 0.96 - 0.05 * forehead + 0.1 * cheek - 0.27 * jaw - 0.15 * chinRound;
  if (shape === 'chiseled') width = 1.02 + 0.06 * cheek - 0.1 * jaw - 0.1 * chinRound;

  if (shape === 'long') width = 0.93 - 0.11 * jaw - 0.14 * chinRound;
  if (shape === 'soft') width = 1 + 0.035 * cheek - 0.3 * jaw - 0.11 * chinRound;
  if (shape === 'angular') width = 0.98 + 0.065 * cheek - 0.17 * jaw - 0.13 * chinRound;
  if (chin === 'square') width += 0.09 * chinRound;
  if (chin === 'pointed') width -= 0.1 * chinRound;
  if (chin === 'strong') width += 0.05 * jaw;

  const s = cfg?.sculpt;
  width +=
    0.078 * dial(s, 'faceWidth') +
    0.115 * dial(s, 'jawWidth') * jaw +
    0.09 * dial(s, 'chin') * chinRound +
    0.045 * dial(s, 'cheeks') * cheek;
  const depthScale = 1.0 - 0.12 * low * low - 0.04 * high * high;
  const chinOffset =
    chin === 'strong' ? 0.065 : chin === 'square' ? 0.048 : chin === 'pointed' ? 0.036 : 0.024;
  const craniumBack = -0.055 * bell(y - 0.18, 0.56);
  const jawUnderTuck = -0.035 * THREE.MathUtils.smoothstep(low, 0.72, 1.0);

  return {
    rx: r.rx * Math.max(0.42, width),
    sculpt: s,
    ry: r.ry * (1 - 0.183 * THREE.MathUtils.smoothstep(low, 0.4, 1)),
    rz: r.rz * Math.max(0.45, depthScale),
    center:
      craniumBack +
      0.12 * jaw +
      0.106 * chinRound +
      0.044 * dial(s, 'chin') * chinRound +
      chinOffset * low ** 2.2 +
      jawUnderTuck,
  };
}

function sculptZ(
  x: number,
  y: number,
  uz: number,
  ring: ReturnType<typeof section>,
  chin: ChinStyle,
  noseStyle: string,
) {
  const depth = ring.center + ring.rz * uz;
  if (uz <= 0.12) return depth;
  const front = THREE.MathUtils.smoothstep(uz, 0.12, 0.62);
  const ax = Math.abs(x);
  // Subtle rounded forehead brow plane, concave eye sockets, smooth cheeks, soft muzzle/chin
  const browPlane = 0.022 * bell(y - 0.3, 0.2) * bell(x, 0.52);
  const socket = bell(ax - 0.313 - 0.038 * dial(ring.sculpt, 'spacing'), 0.19) * bell(y - EYE_Y, 0.138);
  const cheek = bell(ax - 0.455, 0.22) * bell(y + 0.17, 0.165);
  const muzzle = bell(x, 0.3) * bell(y + 0.355, 0.145);
  const chinPad = bell(x, 0.2) * bell(y + 0.58, 0.135);
  const cleft = chin === 'cleft' ? 0.032 * bell(x, 0.062) * bell(y + 0.73, 0.088) : 0;
  const faceFlatten = -0.032 * bell(y - 0.06, 0.55) * bell(x, 0.55);

  return (
    depth +
    front *
      (faceFlatten +
        browPlane -
        0.033 * socket +
        (0.043 + 0.028 * dial(ring.sculpt, 'cheeks')) * cheek +
        0.028 * muzzle +
        0.014 * chinPad -
        cleft +
        (1.02 + 0.31 * dial(ring.sculpt, 'nose')) * noseHeight(x, y, noseStyle))
  );
}

export function deformSkullVertex(
  ux: number,
  uy: number,
  uz: number,
  shape: HeadShape = 'oval',
  chin: ChinStyle = 'soft',
  out = new THREE.Vector3(),
  noseStyle = 'button',
  cfg?: AvatarConfig,
): THREE.Vector3 {
  const ring = section(uy, shape, chin, cfg);
  const x = ux * ring.rx,
    y = uy * ring.ry;
  return out.set(x, y, sculptZ(x, y, uz, ring, chin, noseStyle));
}

export function buildSkullGeometry(
  shape: HeadShape = 'oval',
  chin: ChinStyle = 'soft',
  cfg?: AvatarConfig,
) {
  // Concentrate samples around the nose and lips. Shared poles and a welded
  // longitude seam keep averaged normals continuous, including on bald heads.
  const cols = 96,
    rows = 72;
  const count = (rows - 1) * cols + 2;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const indices = new Uint16Array(6 * cols * (rows - 1));
  const hair = new THREE.Color(cfg?.hairColor || '#2b2118');
  const point = new THREE.Vector3();
  const tint = new THREE.Color();
  const angle = Array.from({ length: cols }, (_, i) => {
    const a = (i * Math.PI * 2) / cols;
    const phi = a - 0.82 * Math.sin(a);
    return { sin: Math.sin(phi), cos: Math.cos(phi) };
  });
  const index = (row: number, col: number) =>
    row === 0 ? 0 : row === rows ? count - 1 : 1 + (row - 1) * cols + (col % cols);
  let k = 0;
  for (let row = 0; row <= rows; row++) {
    const a = Math.PI * (row / rows - 0.5);
    const latitude = a - 0.325 * Math.sin(2 * a) - 0.105 * Math.cos(a);
    const uy = Math.sin(latitude),
      radius = Math.cos(latitude);
    const ring = section(uy, shape, chin, cfg);
    for (let col = 0; col < cols; col++) {
      const i = index(row, col);
      if (col === 0 || (row > 0 && row < rows)) {
        const x = radius * angle[col].sin * ring.rx,
          y = uy * ring.ry;
        point.set(x, y, sculptZ(x, y, radius * angle[col].cos, ring, chin, cfg?.noseStyle || 'button'));
        positions.setXYZ(i, x, y, point.z);
        complexion(point, cfg?.faceDetail, hair, tint, cfg?.noseStyle, cfg?.blushEnabled !== false);
        colors.setXYZ(i, tint.r, tint.g, tint.b);
      }
      if (row === rows) continue;
      const right = index(row, col + 1),
        above = index(row + 1, col);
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

function getHeadRadii(headShape: HeadShape = 'oval') {
  switch (headShape) {
    case 'long':
      return { rx: 0.86, ry: 1.12, rz: 0.9 };
    case 'oval':
      return { rx: 0.85, ry: 1.07, rz: 0.89 };
    case 'round':
      return { rx: 0.9, ry: 1.0, rz: 0.91 };
    case 'square':
      return { rx: 0.91, ry: 1.02, rz: 0.91 };
    case 'heart':
      return { rx: 0.89, ry: 1.05, rz: 0.9 };
    case 'diamond':
      return { rx: 0.9, ry: 1.06, rz: 0.89 };
    case 'chiseled':
      return { rx: 0.89, ry: 1.04, rz: 0.91 };
    default:
      return HEAD;
  }
}

export function surfaceZ(
  x: number,
  y: number,
  shape = 'oval',
  chin = 'soft',
  noseStyle = 'button',
  cfg?: AvatarConfig,
) {
  const u = y / getHeadRadii(shape).ry;
  let uy = u;
  // Invert the rounded lower jaw profile for the surface attachments.
  if (u < -0.4) for (let i = 0; i < 9; i++) uy = u / (1 - 0.183 * THREE.MathUtils.smoothstep(-uy, 0.4, 1));
  const ring = section(uy, shape, chin, cfg);
  const uz = Math.sqrt(Math.max(0, 1 - (x / ring.rx) ** 2 - uy * uy));
  return sculptZ(x, y, uz, ring, chin, noseStyle);
}

// Capture the profile per avatar. Editing another preview must not move its features.
export function faceSurface(cfg: AvatarConfig) {
  return (x: number, y: number) =>
    surfaceZ(x, y, cfg.headShape || 'oval', cfg.chinStyle || 'soft', cfg.noseStyle || 'button', cfg);
}

export function faceFrame(cfg?: AvatarConfig) {
  const shape = cfg?.headShape || 'oval',
    chin = cfg?.chinStyle || 'soft';
  const radii = getHeadRadii(shape);
  const headSurfaceZ = (x: number, y: number) =>
    surfaceZ(x, y, shape, chin, cfg?.noseStyle || 'button', cfg);
  const headNormal = (x: number, y: number, z: number) => {
    const r = radii;
    if (z > 0.15) {
      const eps = 0.015;
      const zx = headSurfaceZ(x + eps, y) - headSurfaceZ(x - eps, y);
      const zy = headSurfaceZ(x, y + eps) - headSurfaceZ(x, y - eps);
      const n = new THREE.Vector3(-zx, -zy, 2 * eps);
      if (n.lengthSq() > 1e-6) return n.normalize();
    }
    return new THREE.Vector3(x / r.rx ** 2, y / r.ry ** 2, z / r.rz ** 2).normalize();
  };

  /**
   * Stick an object onto the FRONT of the face at (x, y).
   * Applies optional local Z rotation (`rotZ`) AFTER orienting to the surface normal so it never gets overwritten!
   */
  function placeOnFace(obj: THREE.Object3D, x: number, y: number, lift = 0, rotZ = 0) {
    const z = headSurfaceZ(x, y);
    const n = headNormal(x, y, z);
    obj.position.set(x, y, z).addScaledVector(n, lift);
    obj.quaternion.setFromUnitVectors(Z_AXIS, n);
    if (rotZ !== 0) obj.rotateZ(rotZ);
  }

  /** A point on (or offset away from) the skull described by polarDeg & azimuthDeg. */
  function skullPoint(polarDeg: number, azimuthDeg: number, offset = 0): SkullPoint {
    const t = THREE.MathUtils.degToRad(polarDeg);
    const a = THREE.MathUtils.degToRad(azimuthDeg);
    const d = new THREE.Vector3(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a));
    const pos = deformSkullVertex(d.x, d.y, d.z, shape, chin, undefined, cfg?.noseStyle, cfg);
    const normal = headNormal(pos.x, pos.y, pos.z);
    return { pos: pos.addScaledVector(normal, offset), normal };
  }

  return { headSurfaceZ, placeOnFace, skullPoint, radii, earX: section(0, shape, chin, cfg).rx - 0.025 };
}
