import * as THREE from 'three';
import { AvatarConfig } from './Avatar';

/* ─────────────────────────── TUNABLE CONSTANTS ─────────────────────────── */

export const HEAD = { rx: 0.96, ry: 1.04, rz: 0.96 };
export const HEAD_Y = 0.68;          // height of head centre above pedestal/origin
export const EYE_Y = 0.04;           // height of eyes in head space

export const HAIR_THICKNESS = 0.065;
export const HAIRLINE_Y = 0.34;
export const HAIR_TILT = -0.14;

export const DEFAULT_EYE_COLOR = 0x1a1a2e;
export const DEFAULT_OUTFIT_COLOR = '#1e293b';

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
  const geo = new THREE.SphereGeometry(1, 64, 52);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    deformSkullVertex(pos.getX(i), pos.getY(i), pos.getZ(i), headShape, chinStyle, v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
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
  const pos = new THREE.Vector3(d.x * HEAD.rx, d.y * HEAD.ry, d.z * HEAD.rz);
  const normal = new THREE.Vector3(d.x / HEAD.rx, d.y / HEAD.ry, d.z / HEAD.rz).normalize();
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
  const rx = HEAD.rx + thickness;
  const ry = HEAD.ry + thickness;
  const rz = HEAD.rz + thickness;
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

export function buildHair(group: THREE.Group, style: string, color: string, accentColor = '#06b6d4') {
  clearGroup(group);
  if (style === 'bald') return;

  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  switch (style) {
    case 'short': {
      group.add(hairCap(mat));
      // Layered sculpted fringe
      const mainFringe = new THREE.Mesh(unitSphere(24, 16), mat);
      mainFringe.scale.set(0.56, 0.18, 0.16);
      placeOnFace(mainFringe, 0.14, 0.44, 0.03);
      mainFringe.rotateZ(-0.28);
      group.add(mainFringe);

      const sideTuft = new THREE.Mesh(unitSphere(18, 14), mat);
      sideTuft.scale.set(0.32, 0.13, 0.12);
      placeOnFace(sideTuft, -0.34, 0.42, 0.02);
      sideTuft.rotateZ(0.35);
      group.add(sideTuft);
      break;
    }

    case 'long': {
      group.add(hairCap(mat, HAIRLINE_Y - 0.05));
      const back = new THREE.Mesh(unitSphere(32, 24), mat);
      back.scale.set(0.98, 1.28, 0.72);
      back.position.set(0, -0.58, -0.46);
      group.add(back);

      // Soft lower wave
      const wave = new THREE.Mesh(unitSphere(24, 18), mat);
      wave.scale.set(1.06, 0.42, 0.54);
      wave.position.set(0, -1.25, -0.48);
      group.add(wave);

      // Side face-framing locks
      [-1, 1].forEach((side) => {
        const lock = new THREE.Mesh(unitSphere(20, 16), mat);
        lock.scale.set(0.18, 0.85, 0.22);
        lock.position.set(side * 0.9, -0.46, 0.18);
        lock.rotation.z = -side * 0.08;
        group.add(lock);
      });

      // Subtle side part bangs
      const bang = new THREE.Mesh(unitSphere(18, 14), mat);
      bang.scale.set(0.48, 0.16, 0.12);
      placeOnFace(bang, 0.22, 0.44, 0.03);
      bang.rotateZ(-0.22);
      group.add(bang);
      break;
    }

    case 'bun': {
      group.add(hairCap(mat));
      const bunAnchor = skullPoint(20, 180, 0.24).pos;
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 22), mat);
      bun.position.copy(bunAnchor);
      group.add(bun);

      // Hair tie ring matching aura tone
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 12, 28), accentMat);
      tie.position.copy(skullPoint(20, 180, 0.08).pos);
      tie.quaternion.setFromUnitVectors(Z_AXIS, skullPoint(20, 180, 0).normal);
      group.add(tie);

      // Soft side strands
      [-1, 1].forEach((side) => {
        const strand = new THREE.Mesh(unitSphere(14, 12), mat);
        strand.scale.set(0.08, 0.34, 0.1);
        strand.position.set(side * 0.86, 0.1, 0.42);
        strand.rotation.z = side * 0.15;
        group.add(strand);
      });
      break;
    }

    case 'twinbuns': {
      group.add(hairCap(mat));
      [-1, 1].forEach((side) => {
        const p = skullPoint(38, side * 78, 0.25);
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 20), mat);
        bun.position.copy(p.pos);
        group.add(bun);

        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 12, 24), accentMat);
        tie.position.copy(p.pos).addScaledVector(p.normal, -0.15);
        tie.quaternion.setFromUnitVectors(Z_AXIS, p.normal);
        group.add(tie);
      });

      const fringe = new THREE.Mesh(unitSphere(18, 14), mat);
      fringe.scale.set(0.55, 0.14, 0.12);
      placeOnFace(fringe, 0, 0.43, 0.02);
      group.add(fringe);
      break;
    }

    case 'curly': {
      group.add(hairCap(mat));
      const bobble = new THREE.SphereGeometry(0.25, 14, 12);
      const put = (p: SkullPoint) => {
        const m = new THREE.Mesh(bobble, mat);
        m.position.copy(p.pos);
        const s = 0.85 + Math.sin(p.pos.x * 7 + p.pos.z * 5) * 0.18;
        m.scale.setScalar(s);
        group.add(m);
      };
      skullRing(0, 1, 0, 0.12, put);
      skullRing(24, 6, 0, 0.11, put);
      skullRing(46, 9, 15, 0.11, put);
      skullRing(66, 12, 0, 0.1, put);
      break;
    }

    case 'spiky': {
      group.add(hairCap(mat));
      const sweep = new THREE.Vector3(0, 0.65, -0.2);
      const spike = (length: number, radius: number) => (p: SkullPoint) => {
        const geo = new THREE.ConeGeometry(radius, length, 10);
        geo.translate(0, length / 2, 0);
        const m = new THREE.Mesh(geo, mat);
        m.position.copy(p.pos).addScaledVector(p.normal, -0.05);
        m.quaternion.setFromUnitVectors(Y_AXIS, p.normal.clone().add(sweep).normalize());
        group.add(m);
      };
      skullRing(0, 1, 0, 0, spike(0.82, 0.22));
      skullRing(28, 5, 0, 0, spike(0.7, 0.2));
      skullRing(56, 7, 20, 0, spike(0.58, 0.18));
      skullRing(76, 8, 0, 0, spike(0.46, 0.16));

      // Front hero spikes angled outward
      [-0.3, 0.0, 0.3].forEach((x, idx) => {
        const geo = new THREE.ConeGeometry(0.14, idx === 1 ? 0.42 : 0.32, 8);
        geo.translate(0, 0.18, 0);
        const frontSpike = new THREE.Mesh(geo, mat);
        placeOnFace(frontSpike, x, 0.48, 0.0);
        frontSpike.rotateX(1.3);
        frontSpike.rotateZ(-x * 0.6);
        group.add(frontSpike);
      });
      break;
    }

    case 'afro': {
      const radius = 1.24;
      const center = new THREE.Vector3(0, 0.64, -0.25);
      const bottomY = 0.08;
      const cut = Math.acos((bottomY - center.y) / radius);
      const geo = new THREE.SphereGeometry(radius, 42, 32, 0, Math.PI * 2, 0, cut);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(center);
      group.add(mesh);

      // Soft outer texture puffs
      const puffGeo = new THREE.SphereGeometry(0.32, 14, 12);
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        const puff = new THREE.Mesh(puffGeo, mat);
        puff.position.set(
          Math.cos(angle) * 0.92,
          0.6 + Math.sin(i * 1.9) * 0.28,
          -0.25 + Math.sin(angle) * 0.72
        );
        group.add(puff);
      }
      break;
    }

    case 'ponytail': {
      group.add(hairCap(mat));
      // Tie band at back-top
      const anchor = skullPoint(42, 180, 0.08);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 12, 24), accentMat);
      tie.position.copy(anchor.pos);
      tie.quaternion.setFromUnitVectors(Z_AXIS, anchor.normal);
      group.add(tie);

      // Sweeping curved ponytail built from a TubeGeometry
      const curve = new THREE.CatmullRomCurve3([
        anchor.pos.clone(),
        anchor.pos.clone().add(new THREE.Vector3(0, 0.25, -0.45)),
        anchor.pos.clone().add(new THREE.Vector3(0, -0.32, -0.82)),
        anchor.pos.clone().add(new THREE.Vector3(0, -1.18, -0.72)),
      ]);
      const tailGeo = new THREE.TubeGeometry(curve, 24, 0.22, 14, false);
      const tail = new THREE.Mesh(tailGeo, mat);
      group.add(tail);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 14), mat);
      tip.position.copy(anchor.pos).add(new THREE.Vector3(0, -1.35, -0.7));
      tip.rotation.x = Math.PI + 0.16;
      group.add(tip);

      // Sleek swept bangs
      const bang = new THREE.Mesh(unitSphere(18, 14), mat);
      bang.scale.set(0.5, 0.15, 0.12);
      placeOnFace(bang, -0.15, 0.44, 0.03);
      bang.rotateZ(0.26);
      group.add(bang);
      break;
    }

    case 'mohawk': {
      // Shaved low sides subtle cap
      const fadeMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, transparent: true, opacity: 0.35 });
      group.add(hairCap(fadeMat, HAIRLINE_Y + 0.06, 0.015));

      // Bold sculpted mohawk ridge from forehead to nape
      for (let i = 0; i < 8; i++) {
        const polar = 8 + i * 16;
        const p = skullPoint(polar, i < 2 ? 0 : 180, -0.02);
        const h = 0.72 - Math.abs(i - 2.5) * 0.07;
        const fin = new THREE.Mesh(unitSphere(16, 12), mat);
        fin.scale.set(0.18, h * 0.55, 0.28);
        fin.position.copy(p.pos).addScaledVector(p.normal, h * 0.32);
        fin.quaternion.setFromUnitVectors(Y_AXIS, p.normal.clone().add(new THREE.Vector3(0, 0.3, -0.35)).normalize());
        group.add(fin);
      }
      // Subtle neon stripe accent at front peak
      const peak = skullPoint(10, 0, 0.48);
      const streak = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), accentMat);
      streak.scale.set(0.8, 1.4, 1.9);
      streak.position.copy(peak.pos);
      group.add(streak);
      break;
    }

    case 'dreads': {
      group.add(hairCap(mat));
      // Stylish hanging locs around sides & back
      const angles = [-165, -140, -115, -90, 90, 115, 140, 165, 180];
      angles.forEach((az, i) => {
        const start = skullPoint(62, az, 0.08).pos;
        const len = 0.9 + (i % 2) * 0.28;
        const curve = new THREE.CatmullRomCurve3([
          start,
          start.clone().add(new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(az)) * 0.14, -len * 0.48, Math.cos(THREE.MathUtils.degToRad(az)) * 0.12)),
          start.clone().add(new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(az)) * 0.08, -len, Math.cos(THREE.MathUtils.degToRad(az)) * 0.08)),
        ]);
        const loc = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.105, 8, false), mat);
        group.add(loc);

        // Metallic bead cuff on select locs
        if (i % 2 === 0) {
          const bead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 10), accentMat);
          bead.position.copy(start).add(new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(az)) * 0.1, -len * 0.65, Math.cos(THREE.MathUtils.degToRad(az)) * 0.1));
          group.add(bead);
        }
      });

      // Top short crown locs
      skullRing(28, 6, 15, 0.12, (p) => {
        const puff = new THREE.Mesh(unitSphere(12, 10), mat);
        puff.scale.set(0.14, 0.16, 0.34);
        puff.position.copy(p.pos);
        puff.quaternion.setFromUnitVectors(Z_AXIS, p.normal);
        group.add(puff);
      });
      break;
    }

    case 'bob': {
      group.add(hairCap(mat, HAIRLINE_Y - 0.06));
      // Full curved bob shell around sides and back
      const shellGeo = new THREE.CylinderGeometry(1.06, 1.12, 1.25, 36, 1, true, Math.PI * 0.38, Math.PI * 1.24);
      const doubleMat = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide });
      const shell = new THREE.Mesh(shellGeo, doubleMat);
      shell.position.set(0, -0.18, -0.05);
      group.add(shell);

      // Smooth rounded bottom rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.24, 14, 32, Math.PI * 1.25), mat);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.z = Math.PI * 0.88;
      rim.position.set(0, -0.78, -0.12);
      group.add(rim);

      // Crisp straight/angled bob fringe
      const fringe = new THREE.Mesh(unitSphere(24, 16), mat);
      fringe.scale.set(0.68, 0.17, 0.15);
      placeOnFace(fringe, 0.05, 0.44, 0.03);
      fringe.rotateZ(-0.12);
      group.add(fringe);
      break;
    }

    case 'undercut': {
      // Subtle shaved fade base
      const fadeMat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, transparent: true, opacity: 0.32 });
      group.add(hairCap(fadeMat, HAIRLINE_Y + 0.04, 0.018));

      // Swept-up sculpted quiff wave
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.96, -0.42),
        new THREE.Vector3(0.06, 1.18, 0.05),
        new THREE.Vector3(0.18, 1.16, 0.56),
        new THREE.Vector3(0.28, 0.86, 0.86),
      ]);
      const quiff = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.36, 16, false), mat);
      quiff.scale.set(1.38, 0.92, 1.0);
      group.add(quiff);

      // Tapered back volume
      const top = new THREE.Mesh(unitSphere(24, 18), mat);
      top.scale.set(0.72, 0.32, 0.86);
      top.position.set(0.02, 0.95, -0.04);
      top.rotation.x = 0.22;
      group.add(top);
      break;
    }
  }
}

/* ─────────────────────────────── ACCESSORIES ───────────────────────────── */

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

/* ─────────────────────────────── OUTFIT / BODY ─────────────────────────── */

export function buildOutfit(
  group: THREE.Group,
  clothingStyle: string,
  outfitMat: THREE.MeshStandardMaterial,
  toneMat: THREE.MeshStandardMaterial,
  ringMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial
): { leftArm: THREE.Group; rightArm: THREE.Group } {
  clearGroup(group);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.4 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 });

  // Core sculpted torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 1.05, 32), outfitMat);
  torso.position.y = -0.82;
  group.add(torso);

  // Rounded base hem
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 12, 32), toneMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -1.32;
  group.add(hem);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 18), skinMat);
  neck.position.y = -0.22;
  group.add(neck);

  // Arms + hands pivot groups (at shoulders for idle sway & wave emote)
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.76, -0.44, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), outfitMat);
    pivot.add(shoulder);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 8, 14), outfitMat);
    sleeve.position.set(side * 0.09, -0.28, 0.04);
    sleeve.rotation.z = side * 0.2;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.036, 10, 18), toneMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.rotation.y = -side * 0.2;
    cuff.position.set(side * 0.14, -0.5, 0.04);
    pivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
    hand.position.set(side * 0.16, -0.62, 0.06);
    pivot.add(hand);

    group.add(pivot);
    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  switch (clothingStyle) {
    case 'armor': {
      // Sculpted armored chestplate + glowing arc reactor core
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.52), metalMat);
      chest.position.set(0, -0.66, 0.36);
      group.add(chest);

      const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 12, 24), darkMat);
      coreBezel.position.set(0, -0.65, 0.63);
      group.add(coreBezel);

      const coreGlow = new THREE.Mesh(new THREE.CircleGeometry(0.145, 24), ringMat);
      coreGlow.position.set(0, -0.65, 0.635);
      group.add(coreGlow);

      // Shoulder pauldrons
      [-1, 1].forEach((side) => {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), metalMat);
        pauldron.position.set(side * 0.78, -0.34, 0);
        pauldron.rotation.z = -side * 0.45;
        group.add(pauldron);

        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 10, 24), ringMat);
        trim.position.set(side * 0.82, -0.45, 0);
        trim.rotation.x = Math.PI / 2;
        trim.rotation.y = side * 0.45;
        group.add(trim);
      });

      // Armored high collar
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 14, 28), darkMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.3;
      group.add(collar);
      break;
    }

    case 'jacket': {
      // Popped varsity collar + open front lapels + glowing inner tee stripe
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.11, 14, 32), toneMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.3;
      group.add(collar);

      const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.92, 0.16), lightMat);
      innerTee.position.set(0, -0.82, 0.68);
      group.add(innerTee);

      [-0.24, 0.24].forEach((ox) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.12), toneMat);
        stripe.position.set(ox, -0.82, 0.72);
        group.add(stripe);
      });

      // Chest badge patch
      const badge = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), ringMat);
      badge.position.set(0.38, -0.62, 0.71);
      badge.rotation.y = 0.48;
      group.add(badge);
      break;
    }

    case 'robe': {
      // Mystic draped mantle + glowing rune gem clasp + diagonal sash
      const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.56, 32, 1, true), toneMat);
      mantle.position.set(0, -0.44, 0);
      mantle.material = new THREE.MeshStandardMaterial({ color: toneMat.color, roughness: 0.45, side: THREE.DoubleSide });
      group.add(mantle);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), ringMat);
      gem.position.set(0, -0.46, 0.7);
      group.add(gem);

      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.12), toneMat);
      sash.position.set(0, -0.88, 0.72);
      sash.rotation.z = 0.28;
      group.add(sash);
      break;
    }

    case 'jersey': {
      // Athletic diagonal chest stripe + sporty number patch + neck V trim
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.085, 12, 28), lightMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.3;
      group.add(collar);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.695, 0.725, 0.2, 32), toneMat);
      band.position.set(0, -0.78, 0);
      group.add(band);

      const thinBand = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.69, 0.07, 32), lightMat);
      thinBand.position.set(0, -0.64, 0);
      group.add(thinBand);
      break;
    }

    case 'tux': {
      // Crisp shirt front V + glowing bow tie + pocket square
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 10, 28), lightMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.31;
      group.add(collar);

      const shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 3), lightMat);
      shirtV.rotation.x = Math.PI;
      shirtV.scale.z = 0.35;
      shirtV.position.set(0, -0.65, 0.67);
      group.add(shirtV);

      // Bow tie
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.19, 4), toneMat);
        wing.rotation.z = side * (Math.PI / 2);
        wing.position.set(side * 0.11, -0.4, 0.74);
        group.add(wing);
      });
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), ringMat);
      knot.position.set(0, -0.4, 0.76);
      group.add(knot);

      // Pocket square
      const square = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.04), toneMat);
      square.position.set(0.34, -0.68, 0.66);
      square.rotation.y = 0.45;
      square.rotation.z = 0.15;
      group.add(square);
      break;
    }

    default: {
      // 'hoodie' — cozy rolled hood collar, drawstrings & kangaroo pocket
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.14, 16, 36), outfitMat);
      hood.rotation.x = Math.PI / 2;
      hood.position.y = -0.31;
      group.add(hood);

      // Cozy back hood fold
      const hoodBack = new THREE.Mesh(unitSphere(20, 14), outfitMat);
      hoodBack.scale.set(0.56, 0.24, 0.32);
      hoodBack.position.set(0, -0.34, -0.58);
      group.add(hoodBack);

      // Glowing drawstrings
      [-0.14, 0.14].forEach((x) => {
        const string = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), toneMat);
        string.position.set(x, -0.62, 0.71);
        string.rotation.x = -0.1;
        group.add(string);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), ringMat);
        tip.position.set(x, -0.84, 0.73);
        group.add(tip);
      });

      // Front pocket
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.12), darkMat);
      pocket.position.set(0, -1.06, 0.72);
      group.add(pocket);
      break;
    }
  }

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
      // Two tilted gyroscopic energy rings orbiting around the character
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.025, 10, 64), neonMat);
      r1.rotation.x = Math.PI * 0.42;
      r1.rotation.y = 0.35;
      r1.position.y = -0.05;
      r1.name = 'auraRing1';
      group.add(r1);

      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.82, 0.016, 8, 64),
        new THREE.MeshBasicMaterial({ color: toneColor, transparent: true, opacity: 0.38 })
      );
      r2.rotation.x = Math.PI * 0.56;
      r2.rotation.y = -0.45;
      r2.position.y = -0.08;
      r2.name = 'auraRing2';
      group.add(r2);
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
        positions[i * 3 + 1] = -1.3 + Math.random() * 3.3;
        positions[i * 3 + 2] = Math.sin(angle) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: toneColor,
        size: 0.12,
        map: createGlowTexture() || undefined,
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
        positions[i * 3 + 1] = -1.35 + Math.random() * 2.2;
        positions[i * 3 + 2] = Math.sin(angle) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: toneColor,
        size: 0.22,
        map: createGlowTexture() || undefined,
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
      baseGlow.position.y = -1.3;
      baseGlow.name = 'auraFlameRing';
      group.add(baseGlow);
      break;
    }
  }
}

/* ─────────────────────────────── THE CHARACTER ─────────────────────────── */

export interface AvatarParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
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
  skinMat: THREE.MeshPhysicalMaterial;
  noseMat: THREE.MeshStandardMaterial;
  toneMat: THREE.MeshStandardMaterial;
  outfitMat: THREE.MeshStandardMaterial;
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
  waving?: boolean;
  waveTime?: number;
  blinkOpen?: boolean;
  travelSpeed?: number; // 0 = idle, >0 = moving forward along roadmap
  lookX?: number;       // -1..1 subtle pointer gaze tracking
  lookY?: number;       // -1..1 subtle pointer gaze tracking
}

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
  buildHair(parts.hair, cfg.hairStyle, cfg.hairColor, cfg.tone);
  buildAccessory(parts.accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR);
}

/** Shared full-character animation loop used in Studio, Profile, and 3D Journey Roadmap. */
export function animateAvatarParts(
  parts: AvatarParts,
  t: number,
  delta: number,
  opts: AvatarAnimateOptions = {}
) {
  const {
    expression = 'happy',
    celebrating = false,
    waving = false,
    waveTime = 0,
    blinkOpen = true,
    travelSpeed = 0,
    lookX = 0,
    lookY = 0,
  } = opts;

  const moveBoost = Math.min(1, Math.max(0, travelSpeed));

  // Blink (with slightly relaxed eyelids for 'chill') + subtle gaze tracking
  const openScale = expression === 'chill' ? 0.74 : 1;
  const eyeScaleY = blinkOpen ? openScale : 0.12;
  parts.eyes.children.forEach((eye) => {
    eye.scale.y = eyeScaleY;
    const gaze = eye.getObjectByName('eyeGaze');
    if (gaze) {
      gaze.position.x = THREE.MathUtils.clamp(lookX * 0.036, -0.04, 0.04);
      gaze.position.y = THREE.MathUtils.clamp(lookY * 0.028, -0.03, 0.03);
    }
  });

  // Gentle head breathing tilt + interactive pointer look-at
  const targetYaw = THREE.MathUtils.clamp(lookX * 0.24, -0.28, 0.28);
  const targetPitch = THREE.MathUtils.clamp(-lookY * 0.14, -0.18, 0.18);
  const headBlend = 1 - Math.exp(-8 * delta);
  parts.headGroup.rotation.y += (targetYaw - parts.headGroup.rotation.y) * headBlend;
  parts.headGroup.rotation.z = Math.sin(t * (1.3 + moveBoost * 1.4)) * (0.03 + moveBoost * 0.025);
  parts.headGroup.rotation.x +=
    ((Math.sin(t * (0.9 + moveBoost * 2.2)) * 0.022 + moveBoost * 0.06 + targetPitch) - parts.headGroup.rotation.x) *
    headBlend;

  // Arm motion: celebration raise, wave emote, active travel pump, or calm idle sway
  if (celebrating) {
    parts.leftArm.rotation.z = -2.35 + Math.sin(t * 10) * 0.16;
    parts.rightArm.rotation.z = 2.35 - Math.sin(t * 10) * 0.16;
    parts.leftArm.rotation.x = 0;
    parts.rightArm.rotation.x = 0;
  } else if (waving) {
    parts.rightArm.rotation.z = 2.2 + Math.sin(waveTime * 14) * 0.35;
    parts.leftArm.rotation.z = Math.sin(t * 2.0) * 0.06;
    parts.leftArm.rotation.x = 0;
    parts.rightArm.rotation.x = 0;
  } else if (moveBoost > 0.04) {
    const stride = Math.sin(t * 9.5) * 0.52 * moveBoost;
    parts.leftArm.rotation.x = stride;
    parts.rightArm.rotation.x = -stride;
    parts.leftArm.rotation.z = -0.12 * moveBoost + Math.sin(t * 2.0) * 0.04;
    parts.rightArm.rotation.z = 0.12 * moveBoost - Math.sin(t * 2.0) * 0.04;
  } else {
    parts.leftArm.rotation.x *= 0.85;
    parts.rightArm.rotation.x *= 0.85;
    parts.leftArm.rotation.z = Math.sin(t * 1.8) * 0.06;
    parts.rightArm.rotation.z = -Math.sin(t * 1.8) * 0.06;
  }

  // Forward lean during travel
  parts.bodyGroup.rotation.x = moveBoost * 0.14;
  parts.backGear.rotation.x = moveBoost * 0.16;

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

  // Holo wings flap faster when traveling or celebrating
  const wingLeft = parts.backGear.getObjectByName('wingLeft');
  const wingRight = parts.backGear.getObjectByName('wingRight');
  if (wingLeft && wingRight) {
    const flapSpeed = celebrating ? 9.0 : 3.2 + moveBoost * 4.5;
    const flapAmp = celebrating ? 0.34 : 0.14 + moveBoost * 0.16;
    const flap = Math.sin(t * flapSpeed) * flapAmp;
    wingLeft.rotation.y = flap;
    wingRight.rotation.y = -flap;
  }

  // Cape billows back stronger while moving
  const cape = parts.backGear.getObjectByName('animatedCape');
  if (cape) {
    cape.rotation.x = 0.24 + moveBoost * 0.32 + Math.sin(t * (2.4 + moveBoost * 5.0)) * (0.065 + moveBoost * 0.08);
  }

  // Jetpack / thruster flames flare dramatically during travel or cheer
  parts.backGear.children.forEach((child) => {
    if (child.name === 'jetFlame') {
      const base = celebrating ? 1.45 : 0.82 + moveBoost * 0.85;
      child.scale.y = base + Math.sin(t * 24 + child.position.x * 5) * 0.3;
    }
  });

  // Back halo sun-ring rotation
  const backHaloWheel = parts.backGear.getObjectByName('backHaloWheel');
  if (backHaloWheel) {
    backHaloWheel.rotation.z = t * (0.45 + moveBoost * 0.9);
  }

  // Hover drone orbits gently near the right shoulder
  const hoverDrone = parts.backGear.getObjectByName('hoverDrone');
  if (hoverDrone) {
    hoverDrone.position.y = 0.88 + Math.sin(t * 2.8) * 0.14;
    hoverDrone.position.x = 1.24 + Math.cos(t * 1.4) * 0.12;
    hoverDrone.position.z = -0.32 + Math.sin(t * 1.4) * 0.16;
    hoverDrone.rotation.y = Math.sin(t * 1.1) * 0.35;
    const droneRing = hoverDrone.getObjectByName('droneRing');
    if (droneRing) droneRing.rotation.z = t * 2.4;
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
  if (auraRing1) auraRing1.rotation.z = t * (0.85 + moveBoost * 1.2);
  if (auraRing2) auraRing2.rotation.z = -t * (0.65 + moveBoost * 1.1);

  const auraOrbs = parts.aura.getObjectByName('auraOrbs');
  if (auraOrbs) {
    auraOrbs.rotation.y = t * (1.1 + moveBoost * 1.5);
    auraOrbs.children.forEach((orb, idx) => {
      orb.position.y = (idx % 2 === 0 ? 0.35 : -0.45) + Math.sin(t * 2.8 + idx * 1.5) * 0.22;
    });
  }

  const sparkles = parts.aura.getObjectByName('auraSparkles') as THREE.Points | undefined;
  if (sparkles) {
    sparkles.rotation.y = t * (0.25 + moveBoost * 0.6);
    const pos = sparkles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let py = pos.getY(i) + delta * (0.52 + moveBoost * 0.65);
      if (py > 2.0) py = -1.35;
      pos.setY(i, py);
    }
    pos.needsUpdate = true;
  }

  const flames = parts.aura.getObjectByName('auraFlames') as THREE.Points | undefined;
  if (flames) {
    flames.rotation.y = t * (0.65 + moveBoost * 0.8);
    const pos = flames.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let py = pos.getY(i) + delta * (1.05 + moveBoost * 0.9);
      if (py > 1.05) py = -1.35;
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
  const outfitMat = new THREE.MeshStandardMaterial({ color: cfg.outfitColor || DEFAULT_OUTFIT_COLOR, roughness: 0.44, metalness: 0.18 });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: cfg.skin,
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
    sheen: 0.22,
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
    // Sleek multi-tier holographic showcase pedestal
    const outerBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.62, 1.88, 0.22, 64),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.82 })
    );
    outerBase.position.y = -1.58;
    root.add(outerBase);

    const innerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.54, 0.1, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.72 })
    );
    innerDeck.position.y = -1.43;
    root.add(innerDeck);

    // Dual glowing neon trim rings
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.04, 16, 64), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.42;
    root.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.018, 10, 48),
      new THREE.MeshBasicMaterial({ color: cfg.tone, transparent: true, opacity: 0.55 })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -1.375;
    root.add(innerRing);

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
      const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), floorGlowMat);
      floorGlow.rotation.x = -Math.PI / 2;
      floorGlow.position.y = -1.69;
      root.add(floorGlow);
    }
  } else if (withHoverRing) {
    // Stylized glowing energy disc below feet/torso for traveling characters on the journey map
    const hoverGeo = new THREE.RingGeometry(0.3, 0.95, 32);
    hoverGeo.rotateX(-Math.PI / 2);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: cfg.tone,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    glowHover = new THREE.Mesh(hoverGeo, hoverMat);
    glowHover.position.y = -1.42;
    root.add(glowHover);

    const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 12, 36), ringMat);
    hoverRing.rotation.x = Math.PI / 2;
    hoverRing.position.y = -1.42;
    root.add(hoverRing);
  }

  /* ── Body & Outfit ── */
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const { leftArm, rightArm } = buildOutfit(
    bodyGroup,
    cfg.clothingStyle || 'hoodie',
    outfitMat,
    toneMat,
    ringMat,
    skinMat
  );

  /* ── Back Gear ── */
  const backGear = new THREE.Group();
  root.add(backGear);
  buildBackGear(backGear, cfg.backGear || 'none', cfg.tone);

  /* ── Aura FX ── */
  const aura = new THREE.Group();
  root.add(aura);
  buildAuraEffect(aura, showAura ? (cfg.auraEffect || 'ring') : 'none', cfg.tone);

  /* ── Head (Sculpted Skull + Chin) ── */
  const headGroup = new THREE.Group();
  headGroup.position.y = HEAD_Y;
  root.add(headGroup);

  const skullMesh = new THREE.Mesh(
    buildSkullGeometry(activeSkull.headShape, activeSkull.chinStyle),
    skinMat
  );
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
  const irisRingGeo = new THREE.SphereGeometry(0.112, 24, 20);
  const irisGeo = new THREE.SphereGeometry(0.1, 24, 20);
  const pupilCoreGeo = new THREE.SphereGeometry(0.054, 18, 16);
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
  buildHair(hair, cfg.hairStyle, cfg.hairColor, cfg.tone);

  const accessory = new THREE.Group();
  headGroup.add(accessory);
  buildAccessory(accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor || DEFAULT_OUTFIT_COLOR);

  return {
    root,
    bodyGroup,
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
    skinMat,
    noseMat,
    toneMat,
    outfitMat,
    ringMat,
    eyeMat,
    floorGlowMat,
    glowHover,
  };
}
